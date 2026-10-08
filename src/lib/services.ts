/**
 * TEYNEX service layer.
 *
 * Every UI surface talks to these interfaces only. The default export binds
 * them to in-memory mock adapters so the frontend is fully explorable without
 * a backend. To connect a real API, implement the same interfaces with fetch /
 * AI SDK calls and swap the `services` object below — no UI changes required.
 */
import type { ApiSlot, Attachment, Citation, ModelId, ToolCall } from "./types";
import { hasKey, modelFor, streamChat, OpenRouterError, type OrMessage } from "./openrouter";
import { LlmError, modelConfig, slotsForRequest, streamProviderChat, testProvider, type LlmMessage } from "./llm";

export interface StreamEvent {
  type: "status" | "tool" | "text" | "citations" | "suggestions" | "error" | "done";
  status?: string | null;
  tool?: ToolCall;
  text?: string;
  citations?: Citation[];
  suggestions?: string[];
  error?: string;
}

export interface ChatRequest {
  conversationId: string;
  model: ModelId;
  prompt: string;
  attachments: Attachment[];
  webSearch: boolean;
  reasoning: boolean;
  /** Earlier turns, so the real model has the conversation context. */
  history?: { role: "user" | "assistant"; content: string }[];
  /** MCP servers the model may call tools on for this turn */
  mcpServers?: { id: string; name: string; vendor: string; tool: string }[];
  /** skills whose SKILL.md is loaded into context for this turn */
  skills?: { slug: string; name: string; files: number; instructions?: string }[];
  signal: AbortSignal;
}

export interface ChatService {
  stream(req: ChatRequest): AsyncGenerator<StreamEvent>;
}

export interface ProviderService {
  testConnection(api: Pick<ApiSlot, "provider" | "baseUrl" | "model" | "key">): Promise<{ ok: boolean; latency: number; message: string }>;
}

export interface UploadService {
  upload(file: File, onProgress: (p: number) => void, signal: AbortSignal): Promise<{ id: string }>;
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Aborted", "AbortError"));
    const onAbort = () => { clearTimeout(t); reject(new DOMException("Aborted", "AbortError")); };
    const t = setTimeout(() => { signal?.removeEventListener("abort", onAbort); resolve(); }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });

/* ----------------------------- mock adapters ----------------------------- */

/* Demo replies. A request to *create* something returns named files (which open in the
 * editor); anything else returns prose only, so the editor is never shown for plain answers. */
const CREATE = /\b(create|build|make|generate|write|scaffold|implement|code)\b/i;

function webProject(prompt: string) {
  const brand = /\b(?:called|named|for)\s+([A-Z][\w-]+)/.exec(prompt)?.[1] ?? "Lumen";
  const subject = /\bfor\s+(?:[A-Z][\w-]+,\s*)?(?:an?\s+)?([^.]+)/i.exec(prompt)?.[1]?.trim() ?? "a modern product";
  return `I've created a small, responsive landing page for **${brand}** — three files, no build step.

FENCEhtml title="index.html"
<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${brand} — ${subject}</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <header class="nav">
    <a class="logo" href="#">${brand}</a>
    <button class="menu" aria-label="Open menu" aria-expanded="false">☰</button>
    <nav class="links">
      <a href="#features">Features</a>
      <a href="#pricing">Pricing</a>
      <a class="cta" href="#start">Get started</a>
    </nav>
  </header>

  <main>
    <section class="hero">
      <h1>${brand}, ${subject}</h1>
      <p>Capture ideas, link sources and find anything in seconds.</p>
      <a class="cta" href="#start">Start free</a>
    </section>

    <section id="features" class="features">
      <article><h3>Instant capture</h3><p>Write in plain text; structure appears as you go.</p></article>
      <article><h3>Linked sources</h3><p>Every note keeps its citations one click away.</p></article>
      <article><h3>Search that understands</h3><p>Ask a question and get the notes that answer it.</p></article>
    </section>
  </main>

  <footer>© <span id="year"></span> ${brand}</footer>
  <script src="app.js"></script>
</body>
</html>
FENCE

FENCEcss title="styles.css"
:root { --bg: #0b0b0c; --fg: #f4f4f5; --muted: #a1a1aa; --accent: #3b82f6; }
* { box-sizing: border-box; margin: 0; }
body { font-family: system-ui, sans-serif; background: var(--bg); color: var(--fg); line-height: 1.6; }
.nav { display: flex; align-items: center; justify-content: space-between; padding: 16px 24px; }
.logo { font-weight: 700; color: inherit; text-decoration: none; }
.links { display: flex; gap: 20px; align-items: center; }
.links a { color: var(--muted); text-decoration: none; }
.menu { display: none; background: none; border: 0; color: inherit; font-size: 20px; }
.cta { background: var(--accent); color: #fff !important; padding: 8px 14px; border-radius: 8px; text-decoration: none; }
.hero { max-width: 720px; margin: 72px auto; padding: 0 24px; text-align: center; }
.hero h1 { font-size: clamp(32px, 6vw, 56px); line-height: 1.1; margin-bottom: 16px; }
.hero p { color: var(--muted); margin-bottom: 28px; }
.features { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; max-width: 960px; margin: 0 auto 72px; padding: 0 24px; }
.features article { border: 1px solid #27272a; border-radius: 12px; padding: 20px; }
.features p { color: var(--muted); }
footer { text-align: center; color: var(--muted); padding: 32px; }
@media (max-width: 640px) {
  .menu { display: block; }
  .links { display: none; position: absolute; top: 56px; right: 16px; flex-direction: column; background: #18181b; padding: 16px; border-radius: 12px; }
  .links.open { display: flex; }
}
FENCE

FENCEjs title="app.js"
const menu = document.querySelector(".menu");
const links = document.querySelector(".links");

menu.addEventListener("click", () => {
  const open = links.classList.toggle("open");
  menu.setAttribute("aria-expanded", String(open));
});

document.getElementById("year").textContent = new Date().getFullYear();
FENCE

Open \`index.html\` in a browser to try it. Want a pricing section or a dark/light toggle next?`.split("FENCE").join("@@@");
}

function tsModule(prompt: string) {
  const debounce = /debounce/i.test(prompt);
  const name = debounce ? "debounceAsync" : "withRetry";
  const impl = debounce
    ? `/**
 * Debounces an async function. Only the last call in a burst runs; earlier callers
 * receive the same promise, and pending calls can be cancelled.
 */
export function debounceAsync<A extends unknown[], R>(fn: (...args: A) => Promise<R>, wait = 300) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: { resolve: (v: R) => void; reject: (e: unknown) => void }[] = [];

  const debounced = (...args: A) =>
    new Promise<R>((resolve, reject) => {
      pending.push({ resolve, reject });
      clearTimeout(timer);
      timer = setTimeout(async () => {
        const waiting = pending;
        pending = [];
        try {
          const value = await fn(...args);
          waiting.forEach((p) => p.resolve(value));
        } catch (err) {
          waiting.forEach((p) => p.reject(err));
        }
      }, wait);
    });

  debounced.cancel = () => {
    clearTimeout(timer);
    pending.forEach((p) => p.reject(new Error("cancelled")));
    pending = [];
  };
  return debounced;
}`
    : `export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

/** Retries an async operation with exponential backoff. */
export async function withRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<Result<T>> {
  for (let i = 0; i < attempts; i++) {
    try {
      return { ok: true, value: await fn() };
    } catch (err) {
      if (i === attempts - 1) return { ok: false, error: String(err) };
      await new Promise((r) => setTimeout(r, 2 ** i * 250));
    }
  }
  return { ok: false, error: "unreachable" };
}`;
  const test = debounce
    ? `import { describe, expect, it, vi } from "vitest";
import { debounceAsync } from "./debounceAsync";

describe("debounceAsync", () => {
  it("runs only the last call in a burst", async () => {
    vi.useFakeTimers();
    const fn = vi.fn(async (x: number) => x * 2);
    const d = debounceAsync(fn, 100);
    const results = Promise.all([d(1), d(2), d(3)]);
    await vi.advanceTimersByTimeAsync(100);
    expect(await results).toEqual([6, 6, 6]);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});`
    : `import { expect, it } from "vitest";
import { withRetry } from "./withRetry";

it("retries until the operation succeeds", async () => {
  let calls = 0;
  const result = await withRetry(async () => (++calls < 3 ? Promise.reject("busy") : "ok"));
  expect(result).toEqual({ ok: true, value: "ok" });
  expect(calls).toBe(3);
});`;
  return `Here's \`${name}\` with a test.

@@@ts title="src/${name}.ts"
${impl}
@@@

@@@ts title="src/${name}.test.ts"
${test}
@@@

Run the test with \`npx vitest run\`.`;
}

function pythonScript(prompt: string) {
  return `Here's a small, dependency-free script for: *${prompt.replace(/[*_]/g, "")}*.

@@@python title="main.py"
import argparse
import csv
import json
from pathlib import Path


def convert(src: Path, dest: Path) -> int:
    """Convert a CSV file to a JSON array of objects. Returns the row count."""
    with src.open(newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    dest.write_text(json.dumps(rows, indent=2, ensure_ascii=False), encoding="utf-8")
    return len(rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="CSV to JSON")
    parser.add_argument("src", type=Path)
    parser.add_argument("dest", type=Path)
    args = parser.parse_args()
    print(f"Wrote {convert(args.src, args.dest)} rows to {args.dest}")
@@@

Usage: \`python main.py data.csv data.json\``;
}

const sampleReply = (prompt: string, model: ModelId, web: boolean) => {
  const creating = CREATE.test(prompt) || model === "teynex-code";
  const fence = (t: string) => t.split("@@@").join("```");
  if (creating && /\b(website|landing ?page|web ?page|web ?site|homepage|portfolio|html)\b/i.test(prompt)) return fence(webProject(prompt));
  if (creating && /\bpython\b|\.py\b/i.test(prompt)) return fence(pythonScript(prompt));
  if (creating && /\b(function|typescript|javascript|code|hook|util|module|debounce|retry|api)\b/i.test(prompt)) return fence(tsModule(prompt));
  const topic = prompt.length > 60 ? prompt.slice(0, 60) + "…" : prompt;
  return `Here's a structured take on **${topic.replace(/\*/g, "")}**${web ? " based on current sources [1][2]" : ""}.

### Key points

- **Clarify the goal** — define the outcome and constraints before optimizing.
- **Start small** — ship a minimal version, then iterate with real feedback.
- **Measure** — track one primary metric so trade-offs stay visible.

| Option | Effort | Impact |
| --- | --- | --- |
| Quick win | Low | Medium |
| Structured rollout | Medium | High |
| Full rebuild | High | High |

Want me to go deeper on any of these, or turn this into a checklist?`;
};

/** Demo follow-ups; a real backend returns these from the model. */
function followUps(prompt: string): string[] {
  if (/\b(website|landing ?page|web ?page|html)\b/i.test(prompt)) return ["Add a pricing section", "Add a dark / light theme toggle", "Make the hero section more visual"];
  if (/\bpython\b/i.test(prompt)) return ["Add error handling for invalid rows", "Write tests for this script", "Explain how it works line by line"];
  if (/\b(function|typescript|javascript|code|debounce|retry|api)\b/i.test(prompt)) return ["Add JSDoc comments", "Write more edge-case tests", "Explain the trade-offs of this approach"];
  // Strip question/command words so the topic reads naturally: "Explain vector databases" → "vector databases".
  const topic = prompt.replace(/[?.!]+$/, "")
    .replace(/^(please\s+)?(explain|describe|compare|tell me about|what (is|are)|how (does|do|to)|why (is|are|does)|give me)\s+/i, "")
    .replace(/^(an?|the)\s+/i, "").trim().slice(0, 48);
  return [topic ? `Show a real-world example of ${topic}` : "Show a real-world example", "Summarize this as a checklist", "What are the common mistakes to avoid?"];
}

const mockChat: ChatService = {
  async *stream(req) {
    const { signal } = req;
    if (req.reasoning) {
      for (const s of ["Analyzing request…", "Planning approach…", "Preparing response…"]) {
        yield { type: "status", status: s };
        await sleep(550, signal);
      }
    } else {
      yield { type: "status", status: "Thinking…" };
      await sleep(450, signal);
    }
    if (req.webSearch) {
      const tool: ToolCall = { id: crypto.randomUUID(), kind: "search", title: "Searching the web", detail: req.prompt.slice(0, 48), status: "running" };
      yield { type: "tool", tool };
      await sleep(1100, signal);
      yield { type: "tool", tool: { ...tool, title: "Searched the web", status: "completed", durationMs: 1100, output: ["wikipedia.org", "arxiv.org", "github.com", "news.ycombinator.com"] } };
      const read: ToolCall = { id: crypto.randomUUID(), kind: "read", title: "Reading 4 sources", status: "running" };
      yield { type: "tool", tool: read };
      await sleep(900, signal);
      yield { type: "tool", tool: { ...read, title: "Read 4 sources", status: "completed", durationMs: 900 } };
      yield { type: "citations", citations: [
        { id: 1, title: "Overview and background", url: "https://en.wikipedia.org", domain: "wikipedia.org" },
        { id: 2, title: "Recent research survey", url: "https://arxiv.org", domain: "arxiv.org" },
      ] };
    }
    for (const sk of req.skills ?? []) {
      const call: ToolCall = { id: crypto.randomUUID(), kind: "skill", title: `Using skill · ${sk.name}`, detail: `${sk.slug}/SKILL.md`, status: "running" };
      yield { type: "tool", tool: call };
      await sleep(450, signal);
      yield { type: "tool", tool: { ...call, status: "completed", durationMs: 450, output: [`Loaded ${sk.slug}/SKILL.md`, `${sk.files} file(s) available to the model`] } };
    }
    for (const m of req.mcpServers ?? []) {
      const call: ToolCall = { id: crypto.randomUUID(), kind: "analyze", title: `${m.name} · ${m.tool}`, detail: `MCP · ${m.vendor}`, status: "running" };
      yield { type: "tool", tool: call };
      await sleep(700 + Math.random() * 500, signal);
      yield { type: "tool", tool: { ...call, title: `${m.name} · ${m.tool}`, status: "completed", durationMs: 820, output: [`${m.vendor} returned 3 results`, "context attached to the prompt"] } };
    }
    yield { type: "status", status: null };
    const text = sampleReply(req.prompt, req.model, req.webSearch);
    const tokens = text.match(/(\s+|[^\s]+)/g) ?? [];
    // Long answers (e.g. generated files) stream several tokens per tick so the demo stays snappy (~4s).
    const step = Math.max(1, Math.ceil(tokens.length / 260));
    for (let i = 0; i < tokens.length; i += step) {
      yield { type: "text", text: tokens.slice(i, i + step).join("") };
      await sleep(10 + Math.random() * 14, signal);
    }
    yield { type: "suggestions", suggestions: followUps(req.prompt) };
    yield { type: "done" };
  },
};

const providers: ProviderService = {
  /** A real 1-token completion — validates the key, model and endpoint together. */
  async testConnection(api) {
    return testProvider(api);
  },
};

const mockUpload: UploadService = {
  async upload(_file, onProgress, signal) {
    for (let p = 0; p <= 100; p += 8 + Math.random() * 14) {
      await sleep(120, signal);
      onProgress(Math.min(100, Math.round(p)));
    }
    onProgress(100);
    return { id: crypto.randomUUID() };
  },
};

/* ------------------------------ real adapters ----------------------------- */
const SYSTEM = `You are TEYNEX, an AI workspace assistant. Be clear and concise, use markdown for structure.
When you create files for the user, return them as fenced code blocks with a file name, e.g. \`\`\`tsx title="src/App.tsx" — the UI turns each one into a real file.`;

function systemFor(req: ChatRequest): string {
  const parts = [SYSTEM];
  if (req.reasoning) parts.push("Think the problem through step by step before answering.");
  if (req.skills?.length) {
    parts.push("## Skills in use\n" + req.skills.map((s) => `### ${s.name} (\`${s.slug}\`)\n${s.instructions ?? s.name}`).join("\n\n"));
  }
  if (req.mcpServers?.length) {
    parts.push(`## Connected tools the user can use\n${req.mcpServers.map((m) => `- ${m.name} — ${m.tool}`).join("\n")}`);
  }
  return parts.join("\n\n");
}

async function extraText(a: Attachment): Promise<string> {
  if (a.text) return `\n\n--- ${a.name} ---\n${a.text.slice(0, 14000)}`;
  if (a.file && a.type !== "image") {
    try {
      const t = await a.file.text();
      if (!t.slice(0, 4000).includes("\u0000")) return `\n\n--- ${a.name} ---\n${t.slice(0, 14000)}`;
    } catch { /* unreadable binary */ }
  }
  return "";
}

async function toMessages(req: ChatRequest): Promise<OrMessage[]> {
  const images = req.attachments.filter((a) => a.dataUrl);
  let prompt = req.prompt;
  for (const a of req.attachments.filter((x) => !x.dataUrl)) prompt += await extraText(a);
  const messages: OrMessage[] = [{ role: "system", content: systemFor(req) }];
  for (const h of (req.history ?? []).slice(-14)) messages.push({ role: h.role, content: h.content.slice(0, 16000) });
  messages.push(images.length
    ? { role: "user", content: [{ type: "text", text: prompt }, ...images.map((a) => ({ type: "image_url" as const, image_url: { url: a.dataUrl! } }))] }
    : { role: "user", content: prompt });
  return messages;
}

const realChat: ChatService = {
  async *stream(req) {
    const started = Date.now();
    const webTool = crypto.randomUUID();
    const skillTools = (req.skills ?? []).map((s) => ({
      id: crypto.randomUUID(), kind: "skill" as const, title: `Using skill · ${s.name}`, detail: `${s.slug}/SKILL.md`,
      status: "completed" as const, durationMs: 0, output: [`"${s.slug}" instructions sent to the model`],
    }));
    if (req.webSearch) yield { type: "tool", tool: { id: webTool, kind: "search", title: "Searching the web", status: "running" } };
    for (const t of skillTools) yield { type: "tool", tool: t };
    try {
      for await (const ev of streamChat({
        model: modelFor(req.model),
        messages: await toMessages(req),
        temperature: req.model === "teynex-code" ? 0.2 : req.reasoning ? 0.4 : 0.7,
        web: req.webSearch,
        signal: req.signal,
      })) {
        if (ev.type === "text") yield { type: "text", text: ev.text };
        else if (ev.type === "citations") yield { type: "citations", citations: ev.citations };
      }
      if (req.webSearch) yield { type: "tool", tool: { id: webTool, kind: "search", title: "Searched the web", status: "completed", durationMs: Date.now() - started } };
      yield { type: "suggestions", suggestions: followUps(req.prompt) };
      yield { type: "done" };
    } catch (e) {
      if (req.webSearch) yield { type: "tool", tool: { id: webTool, kind: "search", title: "Web search", status: "failed", durationMs: Date.now() - started } };
      if ((e as Error).name === "AbortError") { yield { type: "done" }; return; }
      yield { type: "error", error: e instanceof OpenRouterError ? e.message : `Request failed: ${(e as Error).message || String(e)}` };
    }
  },
};

/** Plain-text message list for provider APIs (images are noted, not sent). */
async function toLlmMessages(req: ChatRequest): Promise<LlmMessage[]> {
  const images = req.attachments.filter((a) => a.dataUrl).length;
  let prompt = req.prompt;
  for (const a of req.attachments.filter((x) => !x.dataUrl)) prompt += await extraText(a);
  if (images) prompt += `\n\n[${images} image attachment${images > 1 ? "s" : ""}]`;
  return [
    { role: "system", content: systemFor(req) },
    ...(req.history ?? []).slice(-14).map((h) => ({ role: h.role as "user" | "assistant", content: h.content.slice(0, 16000) })),
    { role: "user", content: prompt },
  ];
}

/**
 * Serves the request through the APIs configured in the admin panel, in priority
 * order. When a provider fails and fallback is enabled, the next one is tried and
 * the switch is shown in the answer's steps.
 */
const providerChat: ChatService = {
  async *stream(req) {
    const cfg = modelConfig(req.model);
    const slots = slotsForRequest(req.model);
    const messages = await toLlmMessages(req);
    const started = Date.now();
    for (const [i, slot] of slots.entries()) {
      const callId = crypto.randomUUID();
      const step = (status: "running" | "completed" | "failed", title: string, detail?: string, kind: "analyze" | "code" = "analyze") =>
        ({ type: "tool" as const, tool: { id: callId, kind, title, detail, status, durationMs: Date.now() - started } });
      try {
        yield step("running", `Answered by ${slot.provider}`, `${slot.model}${i > 0 ? ` · fallback #${i + 1}` : ""}`);
        for await (const ev of streamProviderChat({
          provider: slot.provider, baseUrl: slot.baseUrl, apiKey: slot.key!, model: slot.model,
          temperature: req.model === "teynex-code" ? 0.2 : 0.7, messages, signal: req.signal,
        })) {
          if (ev.type === "text") yield { type: "text", text: ev.text };
        }
        yield step("completed", `Answered by ${slot.provider}`, slot.model);
        yield { type: "suggestions", suggestions: followUps(req.prompt) };
        yield { type: "done" };
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") { yield { type: "done" }; return; }
        const reason = e instanceof LlmError ? e.message : String((e as Error).message || e);
        yield step("failed", `${slot.provider} failed`, reason);
        if (!cfg?.autoFallback) { yield { type: "error", error: `${slot.provider}: ${reason}` }; return; }
      }
    }
    yield {
      type: "error",
      error: slots.length
        ? "Every configured provider failed. Check the keys, models and base URLs in Admin → Models."
        : "This model has no API key. Add one in Admin → Models (or use OpenRouter in Settings → Providers).",
    };
  },
};

/** Admin APIs first, then OpenRouter, then demo replies. */
const chat: ChatService = {
  async *stream(req) {
    if (slotsForRequest(req.model).length) { yield* providerChat.stream(req); return; }
    if (hasKey()) { yield* realChat.stream(req); return; }
    yield* mockChat.stream(req);
  },
};

export const services = { chat, providers, uploads: mockUpload };
