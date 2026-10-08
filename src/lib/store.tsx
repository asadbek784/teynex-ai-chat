import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { ApiSlot, Conversation, FileItem, McpServer, ModelConfig, ModelId, Project, SearchProvider, Skill, UserRow } from "./types";
import { MODELS, SEED_CONVERSATIONS, SEED_FILES, SEED_MCP, SEED_PROJECTS, SEED_SEARCH_PROVIDERS, SEED_SKILLS, SEED_USERS } from "./mock";
import { syncModels } from "./llm";

/** Model + API configuration is saved in this browser so added keys survive reloads. */
const MODELS_KEY = "tx-admin-models";
function loadModels(): ModelConfig[] {
  try {
    const raw = JSON.parse(localStorage.getItem(MODELS_KEY) ?? "null") as ModelConfig[] | null;
    if (!Array.isArray(raw) || !raw.length) return MODELS;
    return MODELS.map((seed) => {
      const saved = raw.find((m) => m?.id === seed.id);
      return saved ? { ...seed, ...saved, name: seed.name, tagline: seed.tagline, capabilities: seed.capabilities } : seed;
    });
  } catch { return MODELS; }
}

export type ThemeMode = "light" | "dark" | "system";
export const ACCENTS = {
  blue: "217 91% 55%",
  emerald: "158 64% 40%",
  orange: "24 94% 52%",
  rose: "346 77% 52%",
  cyan: "189 85% 42%",
  mono: "240 5% 50%",
} as const;
export type AccentKey = keyof typeof ACCENTS;

interface Store {
  theme: ThemeMode; setTheme: (t: ThemeMode) => void; resolvedTheme: "light" | "dark";
  accent: AccentKey; setAccent: (a: AccentKey) => void;
  sidebarCollapsed: boolean; setSidebarCollapsed: (v: boolean) => void;
  mobileNavOpen: boolean; setMobileNavOpen: (v: boolean) => void;
  commandOpen: boolean; setCommandOpen: (v: boolean) => void;
  selectedModel: ModelId; setSelectedModel: (m: ModelId) => void;

  conversations: Conversation[];
  upsertConversation: (c: Conversation) => void;
  updateConversation: (id: string, patch: Partial<Conversation> | ((c: Conversation) => Partial<Conversation>)) => void;
  deleteConversation: (id: string) => void;

  projects: Project[];
  addProject: (p: Project) => void;
  updateProject: (id: string, patch: Partial<Project>) => void;
  deleteProject: (id: string) => void;

  files: FileItem[];
  addFiles: (f: FileItem[]) => void;
  deleteFile: (id: string) => void;

  models: ModelConfig[];
  updateModel: (id: ModelId, patch: Partial<ModelConfig>) => void;
  setModelApis: (id: ModelId, apis: ApiSlot[]) => void;
  deleteModel: (id: ModelId) => void;

  searchProviders: SearchProvider[];
  setSearchProviders: (s: SearchProvider[]) => void;

  mcpServers: McpServer[];
  addMcpServer: (s: McpServer) => void;
  updateMcpServer: (id: string, patch: Partial<McpServer>) => void;
  deleteMcpServer: (id: string) => void;
  toggleMcpTool: (serverId: string, tool: string) => void;

  skills: Skill[];
  installSkill: (s: Skill) => void;
  updateSkill: (id: string, patch: Partial<Skill>) => void;
  uninstallSkill: (id: string) => void;

  users: UserRow[];
  setUsers: (u: UserRow[]) => void;
}

const Ctx = createContext<Store | null>(null);

const load = <T,>(k: string, d: T): T => {
  try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; }
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(() => load("tx-theme", "dark"));
  const [accent, setAccentState] = useState<AccentKey>(() => load("tx-accent", "blue"));
  const [systemDark, setSystemDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches);
  const [sidebarCollapsed, setSidebarCollapsedState] = useState<boolean>(() => load("tx-sidebar", false));
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [selectedModel, setSelectedModel] = useState<ModelId>("teynex");
  const [conversations, setConversations] = useState<Conversation[]>(SEED_CONVERSATIONS);
  const [projects, setProjects] = useState<Project[]>(SEED_PROJECTS);
  const [files, setFiles] = useState<FileItem[]>(SEED_FILES);
  const [models, setModels] = useState<ModelConfig[]>(loadModels);
  // Keep the provider registry (used by chat) and local storage in sync.
  useEffect(() => {
    syncModels(models);
    try { localStorage.setItem(MODELS_KEY, JSON.stringify(models)); } catch { /* quota or private mode */ }
  }, [models]);
  const [searchProviders, setSearchProviders] = useState<SearchProvider[]>(SEED_SEARCH_PROVIDERS);
  const [mcpServers, setMcpServers] = useState<McpServer[]>(SEED_MCP);
  const [skills, setSkills] = useState<Skill[]>(SEED_SKILLS);
  const [users, setUsers] = useState<UserRow[]>(SEED_USERS);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const fn = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, []);

  const resolvedTheme = theme === "system" ? (systemDark ? "dark" : "light") : theme;
  useEffect(() => {
    document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
  }, [resolvedTheme]);
  useEffect(() => {
    document.documentElement.style.setProperty("--accent", ACCENTS[accent]);
  }, [accent]);

  const setTheme = (t: ThemeMode) => { setThemeState(t); localStorage.setItem("tx-theme", JSON.stringify(t)); };
  const setAccent = (a: AccentKey) => { setAccentState(a); localStorage.setItem("tx-accent", JSON.stringify(a)); };
  const setSidebarCollapsed = (v: boolean) => { setSidebarCollapsedState(v); localStorage.setItem("tx-sidebar", JSON.stringify(v)); };

  const upsertConversation = useCallback((c: Conversation) => {
    setConversations((prev) => [c, ...prev.filter((x) => x.id !== c.id)]);
  }, []);
  const updateConversation = useCallback<Store["updateConversation"]>((id, patch) => {
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, ...(typeof patch === "function" ? patch(c) : patch) } : c)));
  }, []);
  const deleteConversation = useCallback((id: string) => setConversations((p) => p.filter((c) => c.id !== id)), []);

  const value = useMemo<Store>(() => ({
    theme, setTheme, resolvedTheme, accent, setAccent,
    sidebarCollapsed, setSidebarCollapsed, mobileNavOpen, setMobileNavOpen, commandOpen, setCommandOpen,
    selectedModel, setSelectedModel,
    conversations, upsertConversation, updateConversation, deleteConversation,
    projects,
    addProject: (p) => setProjects((prev) => [p, ...prev]),
    updateProject: (id, patch) => setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p))),
    deleteProject: (id) => setProjects((prev) => prev.filter((p) => p.id !== id)),
    files,
    addFiles: (f) => setFiles((prev) => [...f, ...prev]),
    deleteFile: (id) => setFiles((prev) => prev.filter((f) => f.id !== id)),
    models,
    updateModel: (id, patch) => setModels((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m))),
    setModelApis: (id, apis) => setModels((prev) => prev.map((m) => (m.id === id ? { ...m, apis: apis.map((a, i) => ({ ...a, priority: i + 1 })) } : m))),
    deleteModel: (id) => setModels((prev) => prev.filter((m) => m.id !== id)),
    searchProviders, setSearchProviders,
    mcpServers,
    addMcpServer: (x) => setMcpServers((prev) => [x, ...prev]),
    updateMcpServer: (id, patch) => setMcpServers((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m))),
    deleteMcpServer: (id) => setMcpServers((prev) => prev.filter((m) => m.id !== id)),
    toggleMcpTool: (sid, tool) => setMcpServers((prev) => prev.map((m) => (m.id === sid ? { ...m, tools: m.tools.map((t) => (t.name === tool ? { ...t, enabled: !t.enabled } : t)) } : m))),
    skills,
    installSkill: (x) => setSkills((prev) => [x, ...prev.filter((s) => s.slug !== x.slug)]),
    updateSkill: (id, patch) => setSkills((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s))),
    uninstallSkill: (id) => setSkills((prev) => prev.filter((s) => s.id !== id)),
    users, setUsers,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [theme, resolvedTheme, accent, sidebarCollapsed, mobileNavOpen, commandOpen, selectedModel, conversations, projects, files, models, searchProviders, mcpServers, skills, users, upsertConversation, updateConversation, deleteConversation]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used within StoreProvider");
  return s;
}
