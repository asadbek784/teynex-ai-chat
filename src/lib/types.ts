export type ModelId = "teynex" | "teynex-auto" | "teynex-pro" | "teynex-code" | "teynex-max" | "design";

export type ProviderKind =
  | "OpenAI" | "Anthropic" | "Google" | "Groq" | "OpenRouter" | "Mistral"
  | "DeepSeek" | "Together" | "Cerebras" | "Custom";

export type HealthStatus = "healthy" | "degraded" | "down" | "disabled";

export interface ApiSlot {
  id: string;
  name: string;
  provider: ProviderKind;
  model: string;
  baseUrl: string;
  keyMasked: string;
  /** The real secret, kept so requests can be signed. Never rendered in the UI. */
  key?: string;
  enabled: boolean;
  status: HealthStatus;
  priority: number;
  requests: number;
  tokens: number;
  errors: number;
  latency: number;
  successRate: number;
  quota: number; // 0..1 used
  lastUsed: string; // ISO
}

export interface FallbackConditions {
  rateLimit: boolean;
  quotaExceeded: boolean;
  timeout: boolean;
  serverError: boolean;
  authError: boolean;
  modelUnavailable: boolean;
}

export interface ModelConfig {
  id: ModelId;
  name: string;
  tagline: string;
  description: string;
  capabilities: string[];
  enabled: boolean;
  contextWindow: number;
  maxOutput: number;
  temperature: number;
  requests: number;
  tokens: number;
  errors: number;
  autoFallback: boolean;
  routing: "automatic" | "manual";
  fallbackConditions: FallbackConditions;
  dailyTokenLimit: number;
  rpmLimit: number;
  apis: ApiSlot[];
}

export type ToolStatus = "queued" | "running" | "completed" | "failed";

export interface ToolCall {
  id: string;
  kind: "search" | "read" | "code" | "test" | "think" | "image" | "analyze" | "skill";
  title: string;
  detail?: string;
  status: ToolStatus;
  durationMs?: number;
  output?: string[];
}

export interface Citation { id: number; title: string; url: string; domain: string; }

export interface Attachment {
  id: string; name: string; size: number; type: "image" | "pdf" | "code" | "doc" | "data"; url?: string;
  /** Long pasted text kept as an attachment instead of flooding the input. */
  text?: string;
  /** Original file, read at send time so real models can see its contents. */
  file?: File;
  /** Data URL for images (multimodal models can see them). */
  dataUrl?: string;
}

/** One generated answer. Regenerating keeps earlier answers as versions (‹ 1 / 2 ›). */
export interface MessageVersion { content: string; tools?: ToolCall[]; citations?: Citation[]; model?: ModelId; createdAt: string }

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  model?: ModelId;
  createdAt: string;
  tools?: ToolCall[];
  citations?: Citation[];
  attachments?: Attachment[];
  feedback?: "up" | "down" | null;
  streaming?: boolean;
  reasoningStatus?: string | null;
  /** All answers generated for this turn; `content`/`tools`/`citations` mirror `versions[versionIndex]`. */
  versions?: MessageVersion[];
  versionIndex?: number;
  /** Follow-up questions suggested after the answer. */
  suggestions?: string[];
}

export interface Conversation {
  id: string;
  title: string;
  model: ModelId;
  updatedAt: string;
  pinned?: boolean;
  archived?: boolean;
  projectId?: string | null;
  messages: Message[];
}

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string;
  instructions: string;
  updatedAt: string;
  files: number;
  chats: number;
  tokens: number;
}

export interface FileItem {
  id: string;
  name: string;
  type: string;
  size: number;
  uploadedAt: string;
  projectId: string | null;
}

export interface UserRow {
  id: string;
  name: string;
  email: string;
  plan: "Free" | "Pro" | "Team" | "Enterprise";
  status: "active" | "disabled" | "invited";
  messages: number;
  tokens: number;
  createdAt: string;
  lastActive: string;
}

export interface LogRow {
  id: string;
  time: string;
  type: "success" | "error" | "warning" | "rate_limit";
  model: ModelId;
  provider: ProviderKind;
  status: number;
  latency: number;
  user: string;
  requestId: string;
}


export interface SearchProvider {
  id: string;
  name: "Google" | "Bing" | "Brave" | "Tavily" | "Serper" | "Custom";
  keyMasked: string;
  enabled: boolean;
  status: HealthStatus;
  priority: number;
  requests: number;
  latency: number;
  successRate: number;
  quota: number;
}

/* ------------------------- MCP (Model Context Protocol) ------------------------- */
export type McpTransport = "stdio" | "sse" | "http";
export type McpStatus = "connected" | "connecting" | "disconnected" | "error";

export interface McpTool {
  name: string;
  description: string;
  enabled: boolean;
  calls: number;
}

export interface McpServer {
  id: string;
  name: string;
  vendor: string;
  description: string;
  transport: McpTransport;
  endpoint: string;
  status: McpStatus;
  enabled: boolean;
  keyMasked: string | null;
  scope: "workspace" | "personal";
  autoApprove: boolean;
  tools: McpTool[];
  resources: number;
  prompts: number;
  calls: number;
  errors: number;
  latency: number;
  lastSync: string;
  version: string;
}

/* ---------------------------------- Skills --------------------------------- */
export type SkillCategory = "Documents" | "Code" | "Data" | "Design" | "Writing" | "Productivity";
export type SkillSource = "builtin" | "marketplace" | "custom";

export interface Skill {
  id: string;
  /** folder / frontmatter name, e.g. "code-review" */
  slug: string;
  name: string;
  description: string;
  category: SkillCategory;
  author: string;
  version: string;
  source: SkillSource;
  enabled: boolean;
  scope: "workspace" | "personal";
  /** SKILL.md body */
  instructions: string;
  files: string[];
  /** phrases that make the model load this skill automatically */
  triggers: string[];
  uses: number;
  installs?: number;
  rating?: number;
  updatedAt: string;
}
