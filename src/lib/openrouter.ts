import type { Citation, ModelId } from "./types";

/**
 * OpenRouter client — the real model backend for TEYNEX.
 *
 * The API key is entered by the user in Settings → Providers and kept in
 * localStorage (this build has no server to hold secrets). Every request is sent
 * directly to https://openrouter.ai from the browser.
 */
const BASE = "https://openrouter.ai/api/v1";
const KEY_STORAGE = "tx-openrouter-key";
const MAP_STORAGE = "tx-openrouter-models";
const TTL = 5 * 60 * 1000;

/* --------------------------------- key --------------------------------- */
export const getKey = () => { try { return localStorage.getItem(KEY_STORAGE) ?? ""; } catch { return ""; } };
export const hasKey = () => getKey().trim().length > 8;
export const setKey = (k: string) => {
  try { k.trim() ? localStorage.setItem(KEY_STORAGE, k.trim()) : localStorage.removeItem(KEY_STORAGE); } catch { /* storage off */ }
};
export const maskedKey = (k = getKey()) => (k ? `${k.slice(0, 5)}${"•".repeat(10)}${k.slice(-4)}` : "");

/* ------------------------------ model mapping ---------------------------- */
/** Default routing: TEYNEX model → OpenRouter model id. */
export const DEFAULT_MODELS: Record<ModelId, string> = {
  teynex: "openai/gpt-4o-mini",
  "teynex-auto": "openrouter/auto",
  "teynex-pro": "anthropic/claude-sonnet-4",
  "teynex-code": "anthropic/claude-sonnet-4",
  "teynex-max": "openai/gpt-4.1",
  design: "anthropic/claude-sonnet-4",
};

export function getModelMapping(): Record<ModelId, string> {
  try {
    const raw = JSON.parse(localStorage.getItem(MAP_STORAGE) ?? "{}");
    return { ...DEFAULT_MODELS, ...(raw as Record<string, string>) };
  } catch { return { ...DEFAULT_MODELS }; }
}
export function setModelMapping(id: ModelId, value: string) {
  try { localStorage.setItem(MAP_STORAGE, JSON.stringify({ ...getModelMapping(), [id]: value })); } catch { /* storage off */ }
}
export const modelFor = (id: ModelId) => getModelMapping()[id] || DEFAULT_MODELS[id];

/* -------------------------------- models -------------------------------- */
export interface OrModel { id: string; name: string; contextLength?: number }
let cache: { at: number; models: OrModel[] } | null = null;

/** Public catalogue of models available on OpenRouter (cached 5 minutes). */
export async function listModels(signal?: AbortSignal): Promise<OrModel[]> {
  if (cache && Date.now() - cache.at < TTL) return cache.models;
  const res = await fetch(`${BASE}/models`, { signal });
  if (!res.ok) throw new Error(`OpenRouter returned ${res.status}`);
  const json = (await res.json()) as { data?: { id: string; name: string; context_length?: number }[] };
  const models = (json.data ?? []).map((m) => ({ id: m.id, name: m.name, contextLength: m.context_length }));
  cache = { at: Date.now(), models };
  return models;
}

/* ------------------------------- key info ------------------------------- */
export interface KeyInfo { label: string; usage: number; limit: number | null; isFreeTier: boolean }

/** Validates the key and returns its label/usage (GET /key). */
export async function testKey(key = getKey()): Promise<{ ok: boolean; message: string; info?: KeyInfo }> {
  if (!key.trim()) return { ok: false, message: "Enter an API key first." };
  try {
    const res = await fetch(`${BASE}/key`, { headers: { Authorization: `Bearer ${key.trim()}` } });
    if (res.status === 401) return { ok: false, message: "That API key isn't valid (401)." };
    if (!res.ok) return { ok: false, message: `OpenRouter returned ${res.status}.` };
    const json = (await res.json()) as { data?: { label?: string; usage?: number; limit?: number | null; is_free_tier?: boolean } };
    const d = json.data ?? {};
    return {
      ok: true,
      message: `Connected${d.label ? ` · ${d.label}` : ""}${d.usage != null ? ` · ${Math.round(d.usage)} credits used` : ""}`,
      info: { label: d.label ?? "API key", usage: d.usage ?? 0, limit: d.limit ?? null, isFreeTier: !!d.is_free_tier },
    };
  } catch (e) {
    return { ok: false, message: (e as Error).message || "Couldn't reach OpenRouter." };
  }
}

/* -------------------------------- streaming ------------------------------ */
export type OrEvent =
  | { type: "text"; text: string }
  | { type: "citations"; citations: Citation[] }
  | { type: "done" };

export type OrPart = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
export interface OrMessage {
  role: "system" | "user" | "assistant";
  content: string | OrPart[];
}

export class OpenRouterError extends Error {
  constructor(message: string, public status?: number) { super(message); this.name = "OpenRouterError"; }
}

const friendly = (status: number, body: string) => {
  try {
    const msg = (JSON.parse(body) as { error?: { message?: string } }).error?.message;
    if (msg) return msg;
  } catch { /* not json */ }
  if (status === 401) return "Invalid OpenRouter API key (401). Check Settings → Providers.";
  if (status === 402) return "Out of credits on OpenRouter (402).";
  if (status === 429) return "Rate limited by OpenRouter (429). Try again in a moment.";
  return `OpenRouter request failed (${status}).`;
};

/**
 * Streams a chat completion from OpenRouter. Emits text as it arrives, then any
 * url citations the model returned (web search), then `done`.
 */
export async function* streamChat(opts: {
  model: string;
  messages: OrMessage[];
  temperature?: number;
  web?: boolean;
  signal: AbortSignal;
}): AsyncGenerator<OrEvent> {
  const key = getKey();
  if (!key) throw new OpenRouterError("No OpenRouter API key is configured.");
  const res = await fetch(`${BASE}/chat/completions`, {
    method: "POST",
    signal: opts.signal,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "HTTP-Referer": typeof location !== "undefined" ? location.origin : "https://teynex.ai",
      "X-Title": "TEYNEX",
    },
    body: JSON.stringify({
      model: opts.model,
      stream: true,
      messages: opts.messages,
      temperature: opts.temperature ?? 0.7,
      ...(opts.web ? { plugins: [{ id: "web" }] } : {}),
    }),
  });
  if (!res.ok || !res.body) throw new OpenRouterError(friendly(res.status, await res.text().catch(() => "")), res.status);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const seen = new Map<string, Citation>();
  let id = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const payload = trimmed.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      let chunk: {
        choices?: { delta?: { content?: string; reasoning?: string } }[];
        annotations?: { type?: string; url_citation?: { url?: string; title?: string } }[];
      };
      try { chunk = JSON.parse(payload); } catch { continue; }
      const delta = chunk.choices?.[0]?.delta;
      if (delta?.content) yield { type: "text", text: delta.content };
      for (const a of chunk.annotations ?? []) {
        const c = a.url_citation;
        if (!c?.url) continue;
        if (seen.has(c.url)) continue;
        const cit: Citation = { id: ++id, title: c.title || safeHost(c.url), url: c.url, domain: safeHost(c.url) };
        seen.set(c.url, cit);
      }
    }
  }
  if (seen.size) yield { type: "citations", citations: [...seen.values()] };
  yield { type: "done" };
}

function safeHost(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return "source"; }
}
