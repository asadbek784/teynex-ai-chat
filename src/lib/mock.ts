import { subDays, subHours, subMinutes, format } from "date-fns";
import type {
  ApiSlot, Conversation, FileItem, LogRow, ModelConfig, ModelId, Project,
  McpServer, ProviderKind, SearchProvider, Skill, UserRow,
} from "./types";

const now = new Date();
const iso = (d: Date) => d.toISOString();

// deterministic pseudo-random so the UI is stable between renders
let seed = 42;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
const int = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;

export const PROVIDERS: ProviderKind[] = [
  "OpenAI", "Anthropic", "Google", "Groq", "OpenRouter", "Mistral", "DeepSeek", "Together", "Cerebras", "Custom",
];

export const PROVIDER_DEFAULTS: Record<ProviderKind, { baseUrl: string; models: string[] }> = {
  OpenAI: { baseUrl: "https://api.openai.com/v1", models: ["gpt-4.1", "gpt-4o", "gpt-4o-mini", "o3-mini"] },
  Anthropic: { baseUrl: "https://api.anthropic.com/v1", models: ["claude-sonnet-4", "claude-3-7-sonnet", "claude-3-5-haiku"] },
  Google: { baseUrl: "https://generativelanguage.googleapis.com/v1beta", models: ["gemini-2.5-pro", "gemini-2.5-flash"] },
  Groq: { baseUrl: "https://api.groq.com/openai/v1", models: ["llama-3.3-70b-versatile", "qwen-qwq-32b", "llama-3.1-8b-instant"] },
  OpenRouter: { baseUrl: "https://openrouter.ai/api/v1", models: ["meta-llama/llama-3.3-70b", "deepseek/deepseek-r1", "qwen/qwen-2.5-coder-32b"] },
  Mistral: { baseUrl: "https://api.mistral.ai/v1", models: ["mistral-large-latest", "codestral-latest"] },
  DeepSeek: { baseUrl: "https://api.deepseek.com/v1", models: ["deepseek-chat", "deepseek-reasoner"] },
  Together: { baseUrl: "https://api.together.xyz/v1", models: ["meta-llama/Llama-3.3-70B-Instruct-Turbo", "Qwen/Qwen2.5-Coder-32B"] },
  Cerebras: { baseUrl: "https://api.cerebras.ai/v1", models: ["llama-3.3-70b", "llama3.1-8b"] },
  Custom: { baseUrl: "https://llm.internal.example.com/v1", models: ["custom-model"] },
};

const keyFor = (p: ProviderKind) => {
  const prefix: Record<string, string> = { OpenAI: "sk-", Anthropic: "sk-ant-", Groq: "gsk_", OpenRouter: "sk-or-", Google: "AIza", Custom: "tx_" };
  return `${prefix[p] ?? "key_"}••••••••••••${int(1000, 9999)}`;
};

let slotId = 0;
const slot = (provider: ProviderKind, opts: Partial<ApiSlot> = {}): ApiSlot => {
  slotId++;
  const enabled = opts.enabled ?? true;
  const status = opts.status ?? (enabled ? "healthy" : "disabled");
  return {
    id: `api_${slotId}`,
    name: `${provider} ${opts.name ?? "Primary"}`,
    provider,
    model: opts.model ?? PROVIDER_DEFAULTS[provider].models[0],
    baseUrl: PROVIDER_DEFAULTS[provider].baseUrl,
    keyMasked: keyFor(provider),
    enabled,
    status,
    priority: 0,
    requests: enabled ? int(1200, 48000) : int(0, 400),
    tokens: enabled ? int(300_000, 9_000_000) : int(0, 80_000),
    errors: status === "degraded" ? int(80, 400) : status === "down" ? int(400, 1200) : int(0, 60),
    latency: status === "degraded" ? int(1400, 2600) : int(180, 900),
    successRate: status === "degraded" ? 94.1 : status === "down" ? 61.4 : +(98 + rand() * 1.9).toFixed(1),
    quota: +(rand() * 0.85).toFixed(2),
    lastUsed: iso(subMinutes(now, int(1, 240))),
    ...opts,
  } as ApiSlot;
};

const withPriority = (apis: ApiSlot[]) => apis.map((a, i) => ({ ...a, priority: i + 1 }));

const defaultFallback = { rateLimit: true, quotaExceeded: true, timeout: true, serverError: true, authError: false, modelUnavailable: true };

export const MODELS: ModelConfig[] = [
  {
    id: "teynex", name: "TEYNEX", tagline: "General AI",
    description: "Balanced everyday assistant for writing, analysis, and conversation.",
    capabilities: ["Chat", "Vision", "Files"], enabled: true, contextWindow: 128000, maxOutput: 8192, temperature: 0.7,
    requests: 48210, tokens: 12_480_000, errors: 124, autoFallback: true, routing: "automatic",
    fallbackConditions: { ...defaultFallback }, dailyTokenLimit: 5_000_000, rpmLimit: 600,
    apis: withPriority([
      slot("Groq", { model: "llama-3.3-70b-versatile" }),
      slot("OpenRouter", { name: "Backup", model: "meta-llama/llama-3.3-70b" }),
      slot("OpenAI", { model: "gpt-4o-mini" }),
      slot("Together", { name: "Secondary" }),
      slot("Custom", { name: "Self-hosted", enabled: false }),
    ]),
  },
  {
    id: "teynex-auto", name: "TEYNEX Auto", tagline: "Automatic model routing",
    description: "Routes each request to the best available model based on task and load.",
    capabilities: ["Routing", "Chat", "Code", "Vision"], enabled: true, contextWindow: 200000, maxOutput: 16384, temperature: 0.6,
    requests: 31840, tokens: 9_120_000, errors: 88, autoFallback: true, routing: "automatic",
    fallbackConditions: { ...defaultFallback }, dailyTokenLimit: 4_000_000, rpmLimit: 500,
    apis: withPriority([
      slot("OpenRouter", { model: "deepseek/deepseek-r1" }),
      slot("Google", { model: "gemini-2.5-flash" }),
      slot("Cerebras", { status: "degraded" }),
    ]),
  },
  {
    id: "teynex-pro", name: "TEYNEX Pro", tagline: "Advanced reasoning",
    description: "Deep multi-step reasoning for complex analysis, math, and research.",
    capabilities: ["Reasoning", "Research", "Vision", "Files"], enabled: true, contextWindow: 200000, maxOutput: 32768, temperature: 0.4,
    requests: 12482, tokens: 2_840_000, errors: 41, autoFallback: true, routing: "automatic",
    fallbackConditions: { ...defaultFallback }, dailyTokenLimit: 2_000_000, rpmLimit: 120,
    apis: withPriority([
      slot("Anthropic", { model: "claude-sonnet-4" }),
      slot("OpenAI", { model: "o3-mini" }),
      slot("DeepSeek", { model: "deepseek-reasoner" }),
      slot("Google", { name: "Fallback", model: "gemini-2.5-pro", enabled: false }),
    ]),
  },
  {
    id: "teynex-code", name: "TEYNEX Code", tagline: "Programming optimized",
    description: "Tuned for code generation, refactoring, debugging, and repository-scale tasks.",
    capabilities: ["Code", "Tools", "Long context"], enabled: true, contextWindow: 256000, maxOutput: 32768, temperature: 0.2,
    requests: 27315, tokens: 18_920_000, errors: 203, autoFallback: true, routing: "manual",
    fallbackConditions: { ...defaultFallback, authError: true }, dailyTokenLimit: 8_000_000, rpmLimit: 300,
    apis: withPriority([
      slot("Anthropic", { model: "claude-sonnet-4" }),
      slot("Mistral", { model: "codestral-latest" }),
      slot("OpenRouter", { model: "qwen/qwen-2.5-coder-32b" }),
      slot("Together", { model: "Qwen/Qwen2.5-Coder-32B" }),
      slot("DeepSeek", { model: "deepseek-chat" }),
      slot("Custom", { name: "Code Cluster", status: "down" }),
    ]),
  },
  {
    id: "teynex-max", name: "TEYNEX Max", tagline: "Maximum capability",
    description: "Frontier-grade quality for the hardest tasks. Higher latency and cost.",
    capabilities: ["Reasoning", "Code", "Vision", "1M context"], enabled: true, contextWindow: 1_000_000, maxOutput: 65536, temperature: 0.5,
    requests: 4120, tokens: 3_610_000, errors: 12, autoFallback: false, routing: "manual",
    fallbackConditions: { ...defaultFallback }, dailyTokenLimit: 1_000_000, rpmLimit: 60,
    apis: withPriority([
      slot("OpenAI", { model: "gpt-4.1" }),
      slot("Google", { model: "gemini-2.5-pro" }),
    ]),
  },
  {
    id: "design", name: "Design", tagline: "UI & visual generation",
    description: "Generates websites, components, and visual assets in the Design workspace.",
    capabilities: ["UI", "Image", "Code"], enabled: true, contextWindow: 128000, maxOutput: 16384, temperature: 0.8,
    requests: 8904, tokens: 6_210_000, errors: 57, autoFallback: true, routing: "automatic",
    fallbackConditions: { ...defaultFallback }, dailyTokenLimit: 3_000_000, rpmLimit: 100,
    apis: withPriority([
      slot("Anthropic", { model: "claude-sonnet-4" }),
      slot("OpenAI", { model: "gpt-4.1" }),
      slot("Google", { model: "gemini-2.5-pro" }),
      slot("Custom", { name: "Diffusion", status: "down", enabled: true }),
    ]),
  },
];

export const CHAT_MODEL_IDS: ModelId[] = ["teynex", "teynex-auto", "teynex-pro", "teynex-code", "teynex-max"];

const convoTitles = [
  "Refactor auth middleware to Express 5", "Landing page copy for fintech app", "Explain Rust ownership with examples",
  "SQL query optimization for analytics", "Q3 marketing plan outline", "Debug React hydration mismatch",
  "Compare vector databases", "Kubernetes HPA configuration", "Summarize research paper on RAG",
  "Write unit tests for payment service", "Brand name ideas for coffee shop", "Convert CSV to JSON schema",
  "Tailwind dashboard layout", "Python async scraping script", "Explain transformer attention",
  "Weekly team standup template",
];

const hoursAgo = [0.2, 1, 3, 5, 26, 30, 50, 80, 110, 150, 200, 260, 400, 600, 900, 1200];

export const SEED_CONVERSATIONS: Conversation[] = convoTitles.map((title, i) => ({
  id: `c${i + 1}`,
  title,
  model: CHAT_MODEL_IDS[i % 5],
  updatedAt: iso(subHours(now, hoursAgo[i])),
  pinned: i === 2,
  projectId: i % 4 === 0 ? "p1" : i % 5 === 0 ? "p2" : null,
  messages: [],
}));

// A rich sample conversation for c1
SEED_CONVERSATIONS[0].messages = [
  {
    id: "m1", role: "user", createdAt: iso(subMinutes(now, 14)),
    content: "Refactor our auth middleware to Express 5 and add proper async error handling. Also check what changed in Express 5 routing.",
    attachments: [{ id: "a1", name: "auth.middleware.ts", size: 4210, type: "code" }],
  },
  {
    id: "m2", role: "assistant", model: "teynex-code", createdAt: iso(subMinutes(now, 13)), feedback: null,
    tools: [
      { id: "t1", kind: "search", title: "Searched the web", detail: "express 5 migration guide async errors", status: "completed", durationMs: 1240, output: ["expressjs.com — Migrating to Express 5", "github.com — expressjs/express releases", "developer.mozilla.org — async functions", "blog.logrocket.com — Express 5 overview"] },
      { id: "t2", kind: "read", title: "Read 4 sources", status: "completed", durationMs: 2310 },
      { id: "t3", kind: "code", title: "Wrote code", detail: "auth.middleware.ts", status: "completed", durationMs: 3820 },
      { id: "t4", kind: "test", title: "Ran tests", detail: "12 passed · 0 failed", status: "completed", durationMs: 1650, output: ["✓ rejects missing token", "✓ rejects expired token", "✓ attaches user to request", "… 9 more"] },
    ],
    citations: [
      { id: 1, title: "Migrating to Express 5", url: "https://expressjs.com/en/guide/migrating-5.html", domain: "expressjs.com" },
      { id: 2, title: "Express 5.0 release notes", url: "https://github.com/expressjs/express/releases", domain: "github.com" },
      { id: 3, title: "async function — JavaScript", url: "https://developer.mozilla.org/", domain: "developer.mozilla.org" },
    ],
    content: `Here's the refactored middleware. The biggest win in **Express 5** is that rejected promises in handlers are now forwarded to the error handler automatically [1], so the \`try/catch\` wrappers can go.

### What changed in Express 5

| Area | Express 4 | Express 5 |
| --- | --- | --- |
| Async errors | Manual \`next(err)\` | Automatic |
| Path syntax | \`/user/:id?\` | \`/user{/:id}\` |
| \`req.param()\` | Supported | Removed |
| Node.js | ≥ 0.10 | ≥ 18 |

### Refactored middleware

\`\`\`typescript title="src/middleware/auth.ts"
import type { Request, Response, NextFunction } from "express";
import { verifyToken } from "../lib/jwt";
import { HttpError } from "../lib/errors";

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    throw new HttpError(401, "Missing bearer token");
  }

  const payload = await verifyToken(header.slice(7));
  if (payload.exp * 1000 < Date.now()) {
    throw new HttpError(401, "Token expired");
  }

  req.user = { id: payload.sub, role: payload.role };
  next();
}
\`\`\`

A few notes:

1. Errors thrown inside \`requireAuth\` now reach your global error handler — no wrapper needed [2].
2. Keep the error handler **last** with the 4-argument signature.
3. The token-expiry check uses $t_{exp} \\cdot 1000 < t_{now}$ since JWT \`exp\` is in seconds.

All 12 existing tests pass against the new implementation.`,
  },
];

export const SEED_PROJECTS: Project[] = [
  { id: "p1", name: "Atlas API", description: "Backend platform for the Atlas payments product.", color: "#3b82f6", instructions: "Use TypeScript strict mode. Prefer functional patterns. Follow the repository's ESLint config.", updatedAt: iso(subHours(now, 2)), files: 24, chats: 18, tokens: 3_420_000 },
  { id: "p2", name: "Marketing Site v3", description: "Next-gen marketing site redesign and copy.", color: "#10b981", instructions: "Brand voice: confident, concise, human. Avoid jargon.", updatedAt: iso(subDays(now, 1)), files: 11, chats: 9, tokens: 980_000 },
  { id: "p3", name: "Research: RAG Eval", description: "Evaluating retrieval strategies for internal docs.", color: "#f59e0b", instructions: "Cite sources for every claim. Summaries under 200 words.", updatedAt: iso(subDays(now, 4)), files: 37, chats: 6, tokens: 5_120_000 },
  { id: "p4", name: "Mobile Onboarding", description: "iOS/Android onboarding flow experiments.", color: "#ef4444", instructions: "", updatedAt: iso(subDays(now, 12)), files: 5, chats: 4, tokens: 210_000 },
];

const fileNames = [
  ["api-spec.yaml", "YAML"], ["q3-report.pdf", "PDF"], ["users-export.csv", "CSV"], ["schema.json", "JSON"],
  ["index.ts", "TS"], ["main.py", "Python"], ["landing.html", "HTML"], ["theme.css", "CSS"], ["contract-draft.docx", "DOCX"],
  ["notes.txt", "TXT"], ["hero-mockup.png", "Image"], ["logo-dark.svg", "Image"], ["utils.js", "JS"], ["rag-benchmark.pdf", "PDF"],
  ["metrics-2025.csv", "CSV"], ["wireframe.jpg", "Image"],
];
export const SEED_FILES: FileItem[] = fileNames.map(([name, type], i) => ({
  id: `f${i + 1}`, name, type, size: int(2_000, 8_400_000), uploadedAt: iso(subHours(now, int(1, 900))),
  projectId: i % 3 === 0 ? "p1" : i % 3 === 1 ? "p3" : null,
}));

const firsts = ["Ava", "Liam", "Noah", "Mia", "Lucas", "Emma", "Mateo", "Sofia", "Elias", "Aria", "Leon", "Yara", "Omar", "Nina", "Ivan", "Zoe", "Kai", "Lena", "Arjun", "Hana", "Diego", "Maya", "Felix", "Ines"];
const lasts = ["Chen", "Novak", "Silva", "Kovac", "Weber", "Haddad", "Sato", "Müller", "Rossi", "Patel", "Jensen", "Moreau"];
export const SEED_USERS: UserRow[] = Array.from({ length: 48 }, (_, i) => {
  const f = firsts[i % firsts.length], l = pick(lasts);
  return {
    id: `u${i + 1}`, name: `${f} ${l}`, email: `${f.toLowerCase()}.${l.toLowerCase().replace("ü", "u")}@${pick(["acme.io", "northwind.com", "gmail.com", "globex.dev", "initech.co"])}`,
    plan: pick(["Free", "Free", "Pro", "Pro", "Team", "Enterprise"]),
    status: i % 11 === 3 ? "disabled" : i % 13 === 5 ? "invited" : "active",
    messages: int(0, 9800), tokens: int(0, 12_000_000),
    createdAt: iso(subDays(now, int(3, 400))), lastActive: iso(subMinutes(now, int(2, 20000))),
  } as UserRow;
});

export const SEED_LOGS: LogRow[] = Array.from({ length: 120 }, (_, i) => {
  const type = pick(["success", "success", "success", "success", "success", "warning", "error", "rate_limit"] as const);
  const m = pick(MODELS);
  const status = type === "success" ? 200 : type === "rate_limit" ? 429 : type === "warning" ? 200 : pick([500, 502, 503, 401]);
  return {
    id: `l${i}`, time: iso(subMinutes(now, i * 3 + int(0, 2))), type, model: m.id, provider: pick(m.apis).provider,
    status, latency: type === "error" ? int(3000, 30000) : int(140, 2200), user: pick(SEED_USERS).email,
    requestId: `req_${Math.floor(rand() * 1e12).toString(36)}${Math.floor(rand() * 1e6).toString(36)}`,
  };
});


export const SEED_SEARCH_PROVIDERS: SearchProvider[] = [
  { id: "s1", name: "Tavily", keyMasked: "tvly-••••••••••••8812", enabled: true, status: "healthy", priority: 1, requests: 18420, latency: 640, successRate: 99.4, quota: 0.42 },
  { id: "s2", name: "Brave", keyMasked: "BSA••••••••••••2291", enabled: true, status: "healthy", priority: 2, requests: 9210, latency: 410, successRate: 99.1, quota: 0.31 },
  { id: "s3", name: "Serper", keyMasked: "srp_••••••••••••0473", enabled: true, status: "degraded", priority: 3, requests: 2840, latency: 1820, successRate: 93.8, quota: 0.77 },
  { id: "s4", name: "Google", keyMasked: "AIza••••••••••••5530", enabled: false, status: "disabled", priority: 4, requests: 0, latency: 0, successRate: 0, quota: 0 },
];

// Time series for charts
export const timeSeries = (days: number) =>
  Array.from({ length: days }, (_, i) => {
    const d = subDays(now, days - 1 - i);
    const base = 3200 + i * 40 + Math.sin(i / 2) * 600;
    return {
      date: format(d, days > 30 ? "MMM d" : "MMM d"),
      requests: Math.round(base + rand() * 900),
      input: Math.round((base * 180 + rand() * 90000)),
      output: Math.round((base * 95 + rand() * 60000)),
      errors: Math.round(10 + rand() * 40 + (i % 9 === 0 ? 60 : 0)),
      latency: Math.round(420 + rand() * 260),
      users: Math.round(820 + i * 6 + rand() * 90),
      cost: +(38 + i * 0.6 + rand() * 12).toFixed(2),
    };
  });

export const CURRENT_USER = { name: "Alex Morgan", email: "alex@teynex.ai", plan: "Pro", initials: "AM", role: "admin" as const };

/* ---------------------------------- MCP ---------------------------------- */
const mcpTool = (name: string, description: string, calls = 0, enabled = true) => ({ name, description, enabled, calls });


export const SEED_MCP: McpServer[] = [
  {
    id: "mcp_1", name: "GitHub", vendor: "GitHub", description: "Repositories, issues, pull requests and code search.",
    transport: "http", endpoint: "https://mcp.github.com/v1", status: "connected", enabled: true,
    keyMasked: "ghp_••••••••••••4417", scope: "workspace", autoApprove: false, resources: 128, prompts: 4,
    calls: 8421, errors: 12, latency: 240, lastSync: iso(subMinutes(now, 4)), version: "1.4.2",
    tools: [
      mcpTool("search_code", "Search code across repositories", 3120),
      mcpTool("create_issue", "Open a new issue", 412),
      mcpTool("get_pull_request", "Read a pull request and its diff", 2841),
      mcpTool("review_pull_request", "Leave review comments", 188, false),
      mcpTool("list_commits", "List recent commits on a branch", 1860),
    ],
  },
  {
    id: "mcp_2", name: "Production DB", vendor: "Postgres", description: "Read-only access to the analytics replica.",
    transport: "stdio", endpoint: "npx -y @mcp/postgres --readonly", status: "connected", enabled: true,
    keyMasked: "pg_••••••••••••9021", scope: "workspace", autoApprove: false, resources: 42, prompts: 2,
    calls: 3184, errors: 3, latency: 410, lastSync: iso(subMinutes(now, 11)), version: "0.9.8",
    tools: [mcpTool("run_query", "Execute a read-only SQL query", 2410), mcpTool("describe_table", "Inspect a table schema", 640), mcpTool("list_tables", "List tables in a schema", 134)],
  },
  {
    id: "mcp_3", name: "Linear", vendor: "Linear", description: "Issues, projects and cycles for product teams.",
    transport: "sse", endpoint: "https://mcp.linear.app/sse", status: "connected", enabled: true,
    keyMasked: "lin_••••••••••••7734", scope: "workspace", autoApprove: true, resources: 64, prompts: 3,
    calls: 1942, errors: 0, latency: 180, lastSync: iso(subMinutes(now, 2)), version: "2.1.0",
    tools: [mcpTool("list_issues", "List issues by team or cycle", 980), mcpTool("create_issue", "Create a new issue", 612), mcpTool("update_issue", "Update status or assignee", 350)],
  },
  {
    id: "mcp_4", name: "Filesystem", vendor: "Filesystem", description: "Read and write files in an allowed directory.",
    transport: "stdio", endpoint: "npx -y @mcp/filesystem ./workspace", status: "connected", enabled: true,
    keyMasked: null, scope: "personal", autoApprove: false, resources: 310, prompts: 0,
    calls: 5120, errors: 41, latency: 45, lastSync: iso(subMinutes(now, 1)), version: "1.0.4",
    tools: [mcpTool("read_file", "Read a file from the workspace", 3010), mcpTool("write_file", "Create or overwrite a file", 1240), mcpTool("list_directory", "List directory contents", 870)],
  },
  {
    id: "mcp_5", name: "Sentry", vendor: "Sentry", description: "Errors, releases and performance issues.",
    transport: "http", endpoint: "https://mcp.sentry.io/v1", status: "error", enabled: true,
    keyMasked: "sn_••••••••••••2280", scope: "workspace", autoApprove: false, resources: 0, prompts: 1,
    calls: 618, errors: 214, latency: 4200, lastSync: iso(subHours(now, 6)), version: "1.1.0",
    tools: [mcpTool("list_issues", "List unresolved issues", 410), mcpTool("get_event", "Fetch a specific error event", 208)],
  },
  {
    id: "mcp_6", name: "Notion", vendor: "Notion", description: "Pages, databases and workspace search.",
    transport: "http", endpoint: "https://mcp.notion.so/v1", status: "disconnected", enabled: false,
    keyMasked: "ntn_••••••••••••6653", scope: "workspace", autoApprove: false, resources: 0, prompts: 0,
    calls: 240, errors: 2, latency: 0, lastSync: iso(subDays(now, 3)), version: "1.2.1",
    tools: [mcpTool("search_pages", "Search workspace pages", 180), mcpTool("create_page", "Create a page in a database", 60)],
  },
];

/* --------------------------------- Skills --------------------------------- */
export const skillMarkdown = (s: { slug: string; name: string; description: string; body?: string; triggers?: string[] }) => `---
name: ${s.slug}
description: ${s.description}
---

# ${s.name}

## When to use
${(s.triggers?.length ? s.triggers : ["the user asks for this capability"]).map((t) => `- ${t}`).join("\n")}

## Instructions
${s.body ?? "1. Read the request and any attached files.\n2. Follow the conventions below.\n3. Return the result in the requested format."}
`;

const sk = (p: Omit<Skill, "instructions" | "updatedAt"> & { body?: string; daysAgo?: number }): Skill => ({
  ...p,
  instructions: skillMarkdown({ slug: p.slug, name: p.name, description: p.description, body: p.body, triggers: p.triggers }),
  updatedAt: iso(subDays(now, p.daysAgo ?? 3)),
});

export const SEED_SKILLS: Skill[] = [
  sk({ id: "sk_1", slug: "docx", name: "Word documents", description: "Create and edit .docx files with headings, tables, tracked changes and comments.", category: "Documents", author: "TEYNEX", version: "1.3.0", source: "builtin", enabled: true, scope: "workspace", files: ["SKILL.md", "scripts/build_docx.py", "templates/report.docx"], triggers: ["create a Word document", "edit a .docx file", "add tracked changes"], uses: 4120, daysAgo: 12 }),
  sk({ id: "sk_2", slug: "pdf", name: "PDF toolkit", description: "Extract text and tables, fill forms, merge and split PDF files.", category: "Documents", author: "TEYNEX", version: "1.1.2", source: "builtin", enabled: true, scope: "workspace", files: ["SKILL.md", "scripts/extract.py", "scripts/fill_form.py", "reference.md"], triggers: ["read a PDF", "fill a PDF form", "merge PDFs"], uses: 6830, daysAgo: 20 }),
  sk({ id: "sk_3", slug: "xlsx", name: "Spreadsheets", description: "Build Excel workbooks with formulas, formatting and charts.", category: "Data", author: "TEYNEX", version: "1.2.0", source: "builtin", enabled: true, scope: "workspace", files: ["SKILL.md", "scripts/recalc.py"], triggers: ["create a spreadsheet", "add formulas", "chart this data in Excel"], uses: 2950, daysAgo: 8 }),
  sk({ id: "sk_4", slug: "code-review", name: "Code review", description: "Review diffs for bugs, security issues and style using the team checklist.", category: "Code", author: "Atlas team", version: "0.4.1", source: "marketplace", enabled: true, scope: "workspace", files: ["SKILL.md", "checklist.md"], triggers: ["review this PR", "check this diff", "find bugs in this code"], uses: 1874, installs: 12400, rating: 4.8, daysAgo: 2,
    body: "1. Summarize what the change does in one sentence.\n2. Walk through `checklist.md` item by item.\n3. Report findings as **Blocking**, **Should fix** or **Nit**, with file and line.\n4. Never approve changes that lack tests for new logic." }),
  sk({ id: "sk_5", slug: "brand-guidelines", name: "Brand guidelines", description: "Apply TEYNEX voice, colours and typography to any document or design.", category: "Design", author: "Alex Morgan", version: "1.0.0", source: "custom", enabled: true, scope: "workspace", files: ["SKILL.md", "assets/logo.svg", "assets/palette.json"], triggers: ["use our brand", "on-brand", "make this match our style"], uses: 312, daysAgo: 1,
    body: "- Voice: confident, concise, human. No jargon.\n- Colours: near-black `#0A0A0B`, white, accent blue `#2563EB`.\n- Type: Inter for UI, 1.5 line height for body copy.\n- Always write the brand name as **TEYNEX**." }),
  sk({ id: "sk_6", slug: "sql-optimizer", name: "SQL optimizer", description: "Rewrite slow queries and suggest indexes for Postgres and MySQL.", category: "Data", author: "Datakit", version: "2.0.3", source: "marketplace", enabled: false, scope: "personal", files: ["SKILL.md", "patterns.md"], triggers: ["optimize this query", "why is this SQL slow"], uses: 96, installs: 8300, rating: 4.6, daysAgo: 30 }),
];

export const SKILL_CATALOG: Skill[] = [
  ...SEED_SKILLS.filter((s) => s.source !== "custom"),
  sk({ id: "cat_1", slug: "pptx", name: "Presentations", description: "Generate PowerPoint decks with layouts, speaker notes and charts.", category: "Documents", author: "TEYNEX", version: "1.0.4", source: "builtin", enabled: true, scope: "workspace", files: ["SKILL.md", "scripts/build_pptx.py"], triggers: ["make a slide deck", "create a presentation"], uses: 0, installs: 21800, rating: 4.7 }),
  sk({ id: "cat_2", slug: "frontend-design", name: "Frontend design", description: "Produce distinctive, production-grade UI with strong typography and layout.", category: "Design", author: "TEYNEX", version: "1.1.0", source: "builtin", enabled: true, scope: "workspace", files: ["SKILL.md", "principles.md"], triggers: ["build a landing page", "design a UI component"], uses: 0, installs: 18900, rating: 4.9 }),
  sk({ id: "cat_3", slug: "test-writer", name: "Test writer", description: "Write unit and integration tests that match your framework and conventions.", category: "Code", author: "Devtools Co", version: "0.9.0", source: "marketplace", enabled: true, scope: "workspace", files: ["SKILL.md", "frameworks.md"], triggers: ["write tests for", "add unit tests"], uses: 0, installs: 9700, rating: 4.5 }),
  sk({ id: "cat_4", slug: "api-docs", name: "API docs writer", description: "Turn routes and schemas into clean reference documentation.", category: "Writing", author: "Docsmith", version: "1.2.1", source: "marketplace", enabled: true, scope: "workspace", files: ["SKILL.md", "template.md"], triggers: ["document this API", "write endpoint docs"], uses: 0, installs: 6100, rating: 4.4 }),
  sk({ id: "cat_5", slug: "changelog", name: "Changelog generator", description: "Summarize merged pull requests into customer-facing release notes.", category: "Writing", author: "Shipfast", version: "0.6.2", source: "marketplace", enabled: true, scope: "workspace", files: ["SKILL.md"], triggers: ["write release notes", "generate a changelog"], uses: 0, installs: 5400, rating: 4.3 }),
  sk({ id: "cat_6", slug: "meeting-notes", name: "Meeting notes", description: "Convert transcripts into decisions, owners and action items.", category: "Productivity", author: "TEYNEX", version: "1.0.0", source: "builtin", enabled: true, scope: "workspace", files: ["SKILL.md"], triggers: ["summarize this meeting", "extract action items"], uses: 0, installs: 14300, rating: 4.6 }),
  sk({ id: "cat_7", slug: "data-viz", name: "Data visualization", description: "Choose the right chart and produce clean, accessible visuals from data.", category: "Data", author: "Chartworks", version: "1.4.0", source: "marketplace", enabled: true, scope: "workspace", files: ["SKILL.md", "palettes.json"], triggers: ["chart this data", "visualize these numbers"], uses: 0, installs: 7900, rating: 4.5 }),
];
