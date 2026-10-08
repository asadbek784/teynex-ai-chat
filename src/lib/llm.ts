import type { ApiSlot, ModelConfig, ModelId, ProviderKind } from "./types";

/* ============================== provider registry ============================ */
/**
 * The API slots configured in the admin panel. `services.chat` picks the first
 * enabled slot with a real key (by priority) and falls back to the next on failure.
 */
let registry: Record<string, ModelConfig> = {};
export function syncModels(models: ModelConfig[]) {
  registry = Object.fromEntries(models.map((m) => [m.id, m]));
}
export const modelConfig = (id: ModelId) => registry[id];
/** Enabled slots that actually have a key, in priority order. */
export function usableSlots(id: ModelId): ApiSlot[] {
  return (registry[id]?.apis ?? [])
    .filter((a) => a.enabled && !!a.key)
    .sort((a, b) => a.priority - b.priority);
}
export const hasAnyApi = (id: ModelId) => usableSlots(id).length > 0;

const MODEL_ORDER: ModelId[] = ["teynex", "teynex-auto", "teynex-pro", "teynex-code", "teynex-max", "design"];

/**
 * Slots for a request: the model's own first, then any other configured API.
 * So a key added in the admin panel is used even when the chat is on another model.
 */
export function slotsForRequest(id: ModelId): ApiSlot[] {
  const own = usableSlots(id);
  return own.length ? own : MODEL_ORDER.flatMap((m) => (m === id ? [] : usableSlots(m)));
}

/* ================================ llm client =============================== */
export interface LlmMessage { role: "system" | "user" | "assistant"; content: string }
export type LlmEvent = { type: "text"; text: string } | { type: "done" };

export class LlmError extends Error {
  constructor(message: string, public status?: number) { super(message); this.name = "LlmError"; }
}

const trimSlash = (u: string) => u.replace(/\/+$/, "");
export const isAnthropic = (p: ProviderKind) => p === "Anthropic";

/** Endpoint for a provider. Google is called through its OpenAI-compatible route. */
export function requestUrl(provider: ProviderKind, baseUrl: string): string {
  let base = trimSlash(baseUrl);
  if (/generativelanguage\.googleapis\.com/.test(base) && !/\/openai$/.test(base)) base += "/openai";
  return isAnthropic(provider) ? `${base}/messages` : `${base}/chat/completions`;
}

const describe = (status: number, body: string) => {
  let apiMsg = "";
  try { apiMsg = (JSON.parse(body) as { error?: { message?: string; type?: string } }).error?.message ?? ""; } catch { /* not json */ }
  if (apiMsg) return apiMsg;
  switch (status) {
    case 401: return "Invalid API key (401).";
    case 402: return "Payment required (402) — the provider account is out of credit.";
    case 403: return "Access denied (403) — the key can't use this model.";
    case 404: return "Model or endpoint not found (404). Check the model name and base URL.";
    case 429: return "Rate limited (429) — too many requests or quota exhausted.";
    default: return `Provider returned ${status}.`;
  }
};

/**
 * Streams a completion from any configured provider.
 * OpenAI-compatible endpoints (OpenAI, Groq, Mistral, DeepSeek, Together, Cerebras,
 * OpenRouter, Google, custom) and Anthropic are supported.
 */
export async function* streamProviderChat(opts: {
  provider: ProviderKind;
  baseUrl: string;
  apiKey: string;
  model: string;
  messages: LlmMessage[];
  temperature?: number;
  signal: AbortSignal;
}): AsyncGenerator<LlmEvent> {
  const anthropic = isAnthropic(opts.provider);
  const system = opts.messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const rest = opts.messages.filter((m) => m.role !== "system");
  const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "text/event-stream" };
  if (anthropic) {
    headers["x-api-key"] = opts.apiKey;
    headers["anthropic-version"] = "2023-06-01";
    // Anthropic only allows direct browser calls with this opt-in header.
    headers["anthropic-dangerous-direct-browser-access"] = "true";
  } else {
    headers["Authorization"] = `Bearer ${opts.apiKey}`;
  }
  const payload = anthropic
    ? {
        model: opts.model, max_tokens: 8192, stream: true, temperature: opts.temperature ?? 0.7,
        ...(system ? { system } : {}),
        messages: rest.map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content })),
      }
    : { model: opts.model, stream: true, temperature: opts.temperature ?? 0.7, messages: opts.messages };

  let res: Response;
  try {
    res = await fetch(requestUrl(opts.provider, opts.baseUrl), {
      method: "POST", headers, body: JSON.stringify(payload), signal: opts.signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new LlmError("Network/CORS error — this provider may block browser requests. OpenRouter, Groq and Mistral usually work directly.", 0);
  }
  if (!res.ok || !res.body) throw new LlmError(describe(res.status, await res.text().catch(() => "")), res.status);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith(":") || !trimmed.startsWith("data:")) continue;
      const payloadText = trimmed.slice(5).trim();
      if (!payloadText || payloadText === "[DONE]") continue;
      let chunk: {
        choices?: { delta?: { content?: string } }[];
        delta?: { text?: string; type?: string };
        type?: string;
        error?: { message?: string };
      };
      try { chunk = JSON.parse(payloadText); } catch { continue; }
      if (chunk.type === "error" || chunk.error?.message) throw new LlmError(chunk.error?.message ?? "Provider stream error.");
      const text = chunk.choices?.[0]?.delta?.content ?? chunk.delta?.text;
      if (typeof text === "string" && text) yield { type: "text", text };
    }
  }
  yield { type: "done" };
}

/** A 1-token completion — validates key, model and endpoint in one round trip. */
export async function testProvider(api: { provider: ProviderKind; baseUrl: string; model: string; key?: string }): Promise<{ ok: boolean; latency: number; message: string }> {
  if (!api.key?.trim()) return { ok: false, latency: 0, message: "Enter an API key first." };
  const started = Date.now();
  try {
    for await (const ev of streamProviderChat({
      provider: api.provider, baseUrl: api.baseUrl, apiKey: api.key.trim(), model: api.model,
      messages: [{ role: "user", content: "ping" }], temperature: 0,
      signal: typeof AbortController === "undefined" ? (undefined as never) : new AbortController().signal,
    })) {
      if (ev.type === "text") return { ok: true, latency: Date.now() - started, message: `Connected to ${api.provider} · ${api.model}` };
      if (ev.type === "done") break;
    }
    return { ok: true, latency: Date.now() - started, message: `Connected to ${api.provider} · ${api.model} (empty response)` };
  } catch (e) {
    return { ok: false, latency: Date.now() - started, message: e instanceof LlmError ? e.message : String((e as Error).message || e) };
  }
}
