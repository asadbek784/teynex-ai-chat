import { useSyncExternalStore } from "react";
import type { RootKind } from "./fs/service";

export interface Tab { path: string; preview: boolean }
export type Editing =
  | { mode: "rename"; path: string }
  | { mode: "new-file" | "new-folder"; parent: string }
  | null;
export interface IdeSettings { showHidden: boolean; hideExcluded: boolean; autoSave: boolean; wordWrap: boolean }
export interface ConfirmAction { id: string; label: string; tone?: "primary" | "danger" | "outline" | "ghost" }
export interface ConfirmRequest { title: string; description: string; actions: ConfirmAction[]; resolve: (id: string) => void }
export type MdMode = "edit" | "split" | "preview";
/** A snapshot of a creation's text files. */
export interface Version { id: string; n: number; label: string; time: number; files: Record<string, string>; skipped: number; published?: boolean }
export interface Published { html: string; entry: string; time: number; n: number | null; size: number }

export interface IdeState {
  status: "idle" | "loading" | "ready" | "error";
  error: string | null;
  /** The open AI creation: `id` is its folder, `name` its title. */
  root: { id: string; name: string; kind: RootKind } | null;
  panelOpen: boolean;
  panelMaximized: boolean;
  panelWidth: number;
  panelView: "code" | "preview";
  previewPage: string | null;
  searchOpen: boolean;
  versions: Version[];
  published: Published | null;
  publishOpen: boolean;
  expanded: Set<string>;
  selected: string | null;
  tabs: Tab[];
  active: string | null;
  dirty: Set<string>;
  conflicts: Set<string>;
  deleted: Set<string>;
  closed: string[];
  recent: string[];
  treeVersion: number;
  fileTicks: Record<string, number>;
  editing: Editing;
  clipboard: { op: "copy" | "cut"; path: string } | null;
  search: string;
  searchMode: "name" | "content";
  explorerVisible: boolean;
  explorerWidth: number;
  terminalVisible: boolean;
  terminalHeight: number;
  quickOpen: boolean;
  palette: boolean;
  settings: IdeSettings;
  mdMode: MdMode;
  cursor: { line: number; col: number; selected: number };
  eol: Record<string, "LF" | "CRLF">;
  jump: { path: string; line: number; col: number; tick: number } | null;
  statusMessage: { text: string; tick: number } | null;
  confirm: ConfirmRequest | null;
  docVersion: number;
  focusSearchTick: number;
  revealTick: number;
  asText: Set<string>;
}

const LAYOUT_KEY = "tx-ide-layout";
export const EXPLORER_MIN = 180, EXPLORER_MAX = 500, EXPLORER_DEFAULT = 220;
export const PANEL_MIN = 420, PANEL_DEFAULT = 720;

function loadLayout(): Partial<IdeState> {
  try {
    const raw = JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? "{}");
    const narrow = typeof window !== "undefined" && window.innerWidth < 768;
    return {
      explorerWidth: clamp(Number(raw.explorerWidth) || EXPLORER_DEFAULT, EXPLORER_MIN, EXPLORER_MAX),
      explorerVisible: narrow ? false : raw.explorerVisible ?? true,
      terminalVisible: !!raw.terminalVisible,
      panelWidth: Math.max(PANEL_MIN, Number(raw.panelWidth) || PANEL_DEFAULT),
      terminalHeight: clamp(Number(raw.terminalHeight) || 220, 100, 600),
      mdMode: raw.mdMode === "split" || raw.mdMode === "preview" ? raw.mdMode : "edit",
      settings: { showHidden: true, hideExcluded: false, autoSave: false, wordWrap: false, ...(raw.settings ?? {}) },
    };
  } catch { return {}; }
}

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

let state: IdeState = {
  status: "idle", error: null, root: null, panelOpen: false, panelMaximized: false, panelWidth: PANEL_DEFAULT,
  panelView: "code", previewPage: null, searchOpen: false, versions: [], published: null, publishOpen: false,
  expanded: new Set(), selected: null, tabs: [], active: null,
  dirty: new Set(), conflicts: new Set(), deleted: new Set(), closed: [], recent: [],
  treeVersion: 0, fileTicks: {}, editing: null, clipboard: null, search: "", searchMode: "name",
  explorerVisible: true, explorerWidth: EXPLORER_DEFAULT, terminalVisible: false, terminalHeight: 220,
  quickOpen: false, palette: false,
  settings: { showHidden: true, hideExcluded: false, autoSave: false, wordWrap: false },
  mdMode: "edit", cursor: { line: 1, col: 1, selected: 0 }, eol: {}, jump: null, statusMessage: null,
  confirm: null, docVersion: 0, focusSearchTick: 0, revealTick: 0, asText: new Set(),
  ...loadLayout(),
};

const subs = new Set<() => void>();
let persistTimer: ReturnType<typeof setTimeout> | null = null;

export const ide = {
  get: () => state,
  set(patch: Partial<IdeState> | ((s: IdeState) => Partial<IdeState>)) {
    const next = typeof patch === "function" ? patch(state) : patch;
    state = { ...state, ...next };
    subs.forEach((f) => f());
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(persistLayout, 250);
  },
  subscribe(fn: () => void) { subs.add(fn); return () => { subs.delete(fn); }; },
};

function persistLayout() {
  const { explorerWidth, explorerVisible, terminalVisible, terminalHeight, mdMode, settings, panelWidth } = state;
  try { localStorage.setItem(LAYOUT_KEY, JSON.stringify({ explorerWidth, explorerVisible, terminalVisible, terminalHeight, mdMode, settings, panelWidth })); } catch { /* storage full or disabled */ }
}

/** Subscribe to a slice of IDE state. Selectors must return stored references or primitives. */
export function useIde<T>(selector: (s: IdeState) => T): T {
  return useSyncExternalStore(ide.subscribe, () => selector(state), () => selector(state));
}

export const setWith = <T,>(s: Set<T>, v: T, on: boolean) => { const n = new Set(s); if (on) n.add(v); else n.delete(v); return n; };
