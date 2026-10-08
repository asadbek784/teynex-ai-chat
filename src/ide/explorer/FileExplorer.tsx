import { useEffect, useRef, useState } from "react";
import {
  FilePlus, FolderPlus, RefreshCw, ListCollapse, MoreHorizontal, Search, X, FileSearch, Globe, Loader2,
  ChevronRight, Check, AlertCircle, Database, Download,
} from "lucide-react";
import { ide, useIde } from "../store";
import * as C from "../controller";
import { getService } from "../controller";
import type { ContentMatch } from "../fs/service";
import { basename, dirname } from "../fs/path";
import { ExplorerTree } from "./ExplorerTree";
import { FileIcon } from "../fileTypes";
import { Tooltip } from "@/components/ui/primitives";
import { Dropdown, DropdownTrigger, DropdownContent, DropdownItem, DropdownSeparator, DropdownLabel, DropdownCheckbox } from "@/components/ui/overlay";
import { cn } from "@/utils/cn";

function HeaderButton({ label, onClick, children, disabled }: { label: string; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <Tooltip content={label}>
      <button aria-label={label} onClick={onClick} disabled={disabled}
        className="flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40 [&_svg]:size-4">
        {children}
      </button>
    </Tooltip>
  );
}

/** Explorer search: filters the tree by name, or searches inside files. */
export function ExplorerSearch() {
  const search = useIde((s) => s.search);
  const mode = useIde((s) => s.searchMode);
  const tick = useIde((s) => s.focusSearchTick);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); ref.current?.select(); }, [tick]);
  return (
    <div className="px-2 pb-2">
      <div className="flex h-7 items-center gap-1 rounded-md border border-input bg-background pl-2 pr-0.5 focus-within:border-ring">
        <Search className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <input
          ref={ref} value={search} spellCheck={false}
          onChange={(e) => ide.set({ search: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Escape") { e.stopPropagation(); if (search) ide.set({ search: "" }); else { ide.set({ searchOpen: false, searchMode: "name" }); document.querySelector<HTMLElement>("[role=tree][aria-label=Files]")?.focus(); } }
            if (e.key === "ArrowDown") { e.preventDefault(); document.querySelector<HTMLElement>("[role=tree][aria-label=Files]")?.focus(); }
          }}
          placeholder={mode === "content" ? "Search in files…" : "Search files…"}
          aria-label={mode === "content" ? "Search in files" : "Search files by name"}
          className="h-full min-w-0 flex-1 bg-transparent text-[12px] outline-none placeholder:text-muted-foreground/70"
        />
        <button aria-label="Close search" onClick={() => ide.set({ search: "", searchOpen: false, searchMode: "name" })} className={cn("flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground", search && "hidden")}><X className="size-3" /></button>
        {search && <button aria-label="Clear search" onClick={() => { ide.set({ search: "" }); ref.current?.focus(); }} className="flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-3" /></button>}
        <Tooltip content={mode === "content" ? "Searching file contents — switch to names" : "Search inside files"}>
          <button aria-label="Search inside files" aria-pressed={mode === "content"} onClick={() => { ide.set({ searchMode: mode === "content" ? "name" : "content" }); ref.current?.focus(); }}
            className={cn("flex size-5 items-center justify-center rounded", mode === "content" ? "bg-accent/15 text-accent" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
            <FileSearch className="size-3.5" />
          </button>
        </Tooltip>
      </div>
    </div>
  );
}

function ContentResults() {
  const query = useIde((s) => s.search).trim();
  const tree = useIde((s) => s.treeVersion);
  const [results, setResults] = useState<ContentMatch[] | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!query) { setResults(null); return; }
    const ctrl = new AbortController();
    setResults(null);
    const t = setTimeout(() => { getService()?.searchContent(query, { signal: ctrl.signal }).then((r) => !ctrl.signal.aborted && setResults(r)).catch(() => setResults([])); }, 300);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [query, tree]);
  if (!query) return <p className="px-4 py-3 text-xs leading-relaxed text-muted-foreground">Type to search inside every text file in the workspace. Excluded folders like node_modules are skipped.</p>;
  if (!results) return <p className="flex items-center gap-2 px-4 py-3 text-xs text-muted-foreground"><Loader2 className="size-3 animate-spin" />Searching…</p>;
  const total = results.reduce((a, r) => a + r.matches.length, 0);
  return (
    <div className="scroll-thin min-h-0 flex-1 overflow-y-auto pb-6" aria-label="Search results">
      <p className="px-4 pb-1 text-[11px] text-muted-foreground">{total ? `${total} result${total > 1 ? "s" : ""} in ${results.length} file${results.length > 1 ? "s" : ""}` : `No results for “${query}”.`}</p>
      {results.map((r) => {
        const open = !collapsed.has(r.path);
        return (
          <div key={r.path}>
            <button onClick={() => setCollapsed((c) => { const n = new Set(c); if (open) n.add(r.path); else n.delete(r.path); return n; })}
              className="flex h-[22px] w-full items-center gap-1.5 px-2 text-left text-[13px] hover:bg-muted/70" aria-expanded={open}>
              <ChevronRight className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")} />
              <FileIcon path={r.path} />
              <span className="truncate">{basename(r.path)}</span>
              <span className="truncate text-[11px] text-muted-foreground">{dirname(r.path)}</span>
              <span className="ml-auto rounded-full bg-muted px-1.5 text-[10px] tabular-nums text-muted-foreground">{r.matches.length}</span>
            </button>
            {open && r.matches.map((m) => {
              const i = m.text.toLowerCase().indexOf(query.toLowerCase());
              return (
                <button key={m.line} onClick={() => void C.openFile(r.path, { line: m.line, col: m.col })}
                  className="flex h-[22px] w-full items-center gap-2 pl-9 pr-2 text-left font-mono text-[11.5px] text-foreground/80 hover:bg-muted/70">
                  <span className="w-7 shrink-0 text-right text-muted-foreground/70 tabular-nums">{m.line}</span>
                  <span className="truncate">{i >= 0 ? <>{m.text.slice(0, i).trimStart()}<mark className="rounded-[2px] bg-warning/30 text-foreground">{m.text.slice(i, i + query.length)}</mark>{m.text.slice(i + query.length)}</> : m.text}</span>
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

const KIND_META = {
  browser: { icon: Globe, label: "Saved in this browser", hint: "Kept across reloads (Origin Private File System)" },
  memory: { icon: Database, label: "Session only", hint: "Not persisted — browser storage is unavailable" },
} as const;

export function FileExplorer() {
  const status = useIde((s) => s.status);
  const root = useIde((s) => s.root);
  const error = useIde((s) => s.error);
  const settings = useIde((s) => s.settings);
  const mode = useIde((s) => s.searchMode);
  const searchOpen = useIde((s) => s.searchOpen);
  const search = useIde((s) => s.search);
  const ready = status === "ready";
  const meta = root ? KIND_META[root.kind] : null;
  const showSearch = searchOpen || !!search;

  return (
    <div className="group/explorer relative flex h-full min-h-0 flex-col bg-background" aria-label="Explorer">
      {/* Actions appear on hover/focus so the tree stays clean, like the reference design. */}
      {ready && !showSearch && (
        <div className="absolute right-2 top-1.5 z-10 flex items-center gap-0.5 rounded-lg border bg-background/95 p-0.5 opacity-0 shadow-sm backdrop-blur transition-opacity focus-within:opacity-100 group-hover/explorer:opacity-100 touch:opacity-100">
          <HeaderButton label="New File" onClick={() => void C.beginCreate("file")}><FilePlus /></HeaderButton>
          <HeaderButton label="New Folder" onClick={() => void C.beginCreate("folder")}><FolderPlus /></HeaderButton>
          <HeaderButton label="Search Files" onClick={() => C.focusExplorerSearch("name")}><Search /></HeaderButton>
          <HeaderButton label="Refresh Explorer" onClick={() => void C.refreshExplorer()}><RefreshCw /></HeaderButton>
          <HeaderButton label="Collapse All" onClick={C.collapseAll}><ListCollapse /></HeaderButton>
          <Dropdown>
            <DropdownTrigger asChild>
              <button aria-label="Explorer settings" className="flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground data-[state=open]:bg-muted"><MoreHorizontal className="size-4" /></button>
            </DropdownTrigger>
            <DropdownContent align="end" className="w-60">
              <DropdownLabel>View</DropdownLabel>
              <DropdownCheckbox checked={settings.showHidden} onCheckedChange={(v) => C.setSetting("showHidden", v)}>Show hidden files</DropdownCheckbox>
              <DropdownCheckbox checked={settings.hideExcluded} onCheckedChange={(v) => C.setSetting("hideExcluded", v)}>Hide excluded folders</DropdownCheckbox>
              <DropdownSeparator />
              <DropdownItem onSelect={() => void C.downloadProject()}><Download />Download project (.zip)</DropdownItem>
              {meta && <p className="flex items-center gap-1.5 px-2.5 pb-1.5 pt-1 text-[11px] text-muted-foreground"><meta.icon className="size-3" />{meta.label}</p>}
            </DropdownContent>
          </Dropdown>
        </div>
      )}

      {status === "loading" || status === "idle" ? (
        <div className="space-y-2.5 px-4 py-4" aria-label="Loading files">
          {[62, 48, 70, 40, 56].map((w, i) => <div key={i} className="skeleton h-3.5 rounded" style={{ width: `${w}%` }} />)}
        </div>
      ) : status === "error" ? (
        <div className="m-3 space-y-2 rounded-lg border border-danger/30 bg-danger/5 p-3 text-[13px]" role="alert">
          <p className="flex items-center gap-1.5 font-medium text-danger"><AlertCircle className="size-4" />Couldn't open the generated files</p>
          <p className="text-xs text-muted-foreground">{error}</p>
          <button onClick={() => void C.retryArtifact()} className="h-7 rounded-md border px-2.5 text-xs font-medium hover:bg-muted">Try again</button>
        </div>
      ) : (
        <>
          {showSearch ? <div className="pt-2"><ExplorerSearch /></div> : <div className="h-2 shrink-0" />}
          {mode === "content" && showSearch ? <ContentResults /> : <ExplorerTree />}
          {root?.kind === "memory" && <p className="shrink-0 border-t px-3 py-2 text-[11px] leading-snug text-warning">Session only — download the project to keep your changes.</p>}
        </>
      )}
    </div>
  );
}

export { Check };
