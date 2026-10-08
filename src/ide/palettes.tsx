import { useEffect, useMemo, useState, type ReactNode } from "react";
import * as DialogP from "@radix-ui/react-dialog";
import { Command } from "cmdk";
import { Search, Command as CommandIcon } from "lucide-react";
import { ide, useIde } from "./store";
import * as C from "./controller";
import { getService, docs } from "./controller";
import type { FsEntry } from "./fs/service";
import { basename, dirname } from "./fs/path";
import { FileIcon, isMarkdown } from "./fileTypes";
import { useStore } from "@/lib/store";
import { Kbd } from "@/components/ui/primitives";

/* ------------------------------ fuzzy matching ------------------------------ */
export function fuzzyScore(query: string, path: string): { score: number; hits: number[] } | null {
  const q = query.toLowerCase(), p = path.toLowerCase(), name = basename(p), offset = p.length - name.length;
  const range = (from: number, n: number) => Array.from({ length: n }, (_, i) => from + i);
  const bi = name.indexOf(q);
  if (bi >= 0) return { score: 2000 - bi * 10 - name.length + (bi === 0 ? 300 : 0) + (name === q ? 500 : 0), hits: range(offset + bi, q.length) };
  const pi = p.indexOf(q);
  if (pi >= 0) return { score: 1200 - pi - p.length * 0.5, hits: range(pi, q.length) };
  const hits: number[] = []; let score = 500, last = -2, j = 0;
  for (let i = 0; i < p.length && j < q.length; i++) {
    if (p[i] !== q[j]) continue;
    const boundary = i === 0 || "/._- ".includes(p[i - 1]);
    score += (i === last + 1 ? 12 : 0) + (boundary ? 14 : 0) + (i >= offset ? 6 : 0) - (last >= 0 && i - last > 1 ? Math.min(i - last, 10) : 0);
    hits.push(i); last = i; j++;
  }
  return j < q.length ? null : { score: score - p.length * 0.3, hits };
}

function Highlighted({ text, hits, offset }: { text: string; hits: Set<number>; offset: number }) {
  return <>{[...text].map((ch, i) => (hits.has(i + offset) ? <mark key={i} className="bg-transparent font-semibold text-accent">{ch}</mark> : <span key={i}>{ch}</span>))}</>;
}

function PaletteShell({ open, onOpenChange, label, children }: { open: boolean; onOpenChange: (v: boolean) => void; label: string; children: ReactNode }) {
  return (
    <DialogP.Root open={open} onOpenChange={onOpenChange}>
      <DialogP.Portal>
        <DialogP.Overlay className="fixed inset-0 z-50 bg-black/25" />
        <DialogP.Content onCloseAutoFocus={(e) => e.preventDefault()}
          className="fixed left-1/2 top-[10vh] z-50 w-[calc(100vw-24px)] max-w-[600px] -translate-x-1/2 animate-scale-in overflow-hidden rounded-xl border bg-popover shadow-2xl outline-none">
          <DialogP.Title className="sr-only">{label}</DialogP.Title>
          <DialogP.Description className="sr-only">{label}</DialogP.Description>
          {children}
        </DialogP.Content>
      </DialogP.Portal>
    </DialogP.Root>
  );
}
const itemCls = "flex h-8 cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-[13px] data-[selected=true]:bg-accent/15 data-[disabled=true]:cursor-default data-[disabled=true]:opacity-40";

/* -------------------------------- quick open -------------------------------- */
export function QuickOpen() {
  const open = useIde((s) => s.quickOpen);
  const recent = useIde((s) => s.recent);
  const tree = useIde((s) => s.treeVersion);
  const [q, setQ] = useState("");
  const [files, setFiles] = useState<FsEntry[] | null>(null);
  useEffect(() => { if (open) setQ(""); }, [open]);
  useEffect(() => {
    if (!open) return;
    let live = true;
    getService()?.getIndex().then((i) => live && setFiles(i.filter((e) => e.kind === "file"))).catch(() => live && setFiles([]));
    return () => { live = false; };
  }, [open, tree]);

  const m = /^(.*?)(?::(\d+))?$/.exec(q.trim())!;
  const query = m[1], line = m[2] ? Number(m[2]) : undefined;
  const results = useMemo(() => {
    const all = files ?? [];
    if (!query) {
      const set = new Set(all.map((f) => f.path));
      const rec = recent.filter((p) => set.has(p));
      return [...rec, ...all.map((f) => f.path).filter((p) => !rec.includes(p))].slice(0, 50).map((p) => ({ path: p, hits: [] as number[], recent: rec.includes(p) }));
    }
    return all.map((f) => ({ path: f.path, r: fuzzyScore(query, f.path) })).filter((x) => x.r)
      .sort((a, b) => b.r!.score - a.r!.score).slice(0, 50).map((x) => ({ path: x.path, hits: x.r!.hits, recent: false }));
  }, [files, query, recent]);

  const choose = (path: string) => { ide.set({ quickOpen: false }); void C.openFile(path, { line }); };
  return (
    <PaletteShell open={open} onOpenChange={(v) => ide.set({ quickOpen: v })} label="Quick open">
      <Command shouldFilter={false} loop>
        <div className="flex items-center gap-2 border-b px-3">
          <Search className="size-4 text-muted-foreground" />
          <Command.Input value={q} onValueChange={setQ} autoFocus placeholder="Search files by name (append :line to jump)" aria-label="Search files"
            className="h-11 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          <Kbd>Esc</Kbd>
        </div>
        <Command.List className="scroll-thin max-h-[min(420px,60vh)] overflow-y-auto p-1.5">
          {files === null && <p className="px-3 py-6 text-center text-xs text-muted-foreground">Indexing files…</p>}
          {files && <Command.Empty className="px-3 py-6 text-center text-xs text-muted-foreground">No files match “{query}”.</Command.Empty>}
          {results.map((r) => {
            const name = basename(r.path), dir = dirname(r.path), hits = new Set(r.hits);
            return (
              <Command.Item key={r.path} value={r.path} onSelect={() => choose(r.path)} className={itemCls}>
                <FileIcon path={r.path} />
                <span className="shrink-0"><Highlighted text={name} hits={hits} offset={r.path.length - name.length} /></span>
                <span className="truncate text-xs text-muted-foreground"><Highlighted text={dir} hits={hits} offset={0} /></span>
                {r.recent && <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">recently opened</span>}
              </Command.Item>
            );
          })}
        </Command.List>
      </Command>
    </PaletteShell>
  );
}

/* ------------------------------ command palette ----------------------------- */
interface Cmd { id: string; label: string; shortcut?: string; run: () => unknown; enabled?: boolean }

export function IdeCommandPalette() {
  const open = useIde((s) => s.palette);
  const active = useIde((s) => s.active);
  const selected = useIde((s) => s.selected);
  const dirty = useIde((s) => s.dirty);
  const tabs = useIde((s) => s.tabs);
  const closed = useIde((s) => s.closed);
  const settings = useIde((s) => s.settings);
  const root = useIde((s) => s.root);
  const { resolvedTheme, setTheme } = useStore();
  const activeText = !!active && docs.get(active)?.kind === "text";

  const commands: Cmd[] = [
    { id: "new-file", label: "File: New File", run: () => C.beginCreate("file"), enabled: !!root },
    { id: "new-folder", label: "File: New Folder", run: () => C.beginCreate("folder"), enabled: !!root },
    { id: "save", label: "File: Save", shortcut: "Ctrl+S", run: () => C.saveFile(), enabled: activeText },
    { id: "save-all", label: "File: Save All", shortcut: "Ctrl+Shift+S", run: () => C.saveAll(), enabled: dirty.size > 0 },
    { id: "rename", label: "File: Rename", shortcut: "F2", run: () => C.beginRename(), enabled: !!selected },
    { id: "delete", label: "File: Delete", shortcut: "Delete", run: () => selected && C.deletePaths([selected]), enabled: !!selected },
    { id: "download", label: "File: Download", run: () => active && C.downloadFile(active), enabled: !!active },
    { id: "auto-save", label: `File: ${settings.autoSave ? "Disable" : "Enable"} Auto Save`, run: () => C.setSetting("autoSave", !settings.autoSave) },
    { id: "download-zip", label: "File: Download Project (.zip)", run: () => C.downloadProject(), enabled: !!root },
    { id: "quick-open", label: "Go to File…", shortcut: "Ctrl+P", run: () => ide.set({ quickOpen: true }) },
    { id: "search-files", label: "Search: Search Files by Name", run: () => C.focusExplorerSearch("name") },
    { id: "search-content", label: "Search: Find in Files", shortcut: "Ctrl+Shift+F", run: () => C.focusExplorerSearch("content") },
    { id: "refresh", label: "Explorer: Refresh", run: () => C.refreshExplorer(), enabled: !!root },
    { id: "collapse", label: "Explorer: Collapse All", run: () => C.collapseAll() },
    { id: "reveal", label: "Explorer: Reveal Active File", run: () => active && C.reveal(active), enabled: !!active },
    { id: "close-tab", label: "View: Close Tab", shortcut: "Alt+W", run: () => C.closeTab(), enabled: !!active },
    { id: "close-others", label: "View: Close Other Tabs", run: () => active && C.closeOthers(active), enabled: tabs.length > 1 },
    { id: "close-all", label: "View: Close All Tabs", shortcut: "Alt+Shift+W", run: () => C.closeAll(), enabled: tabs.length > 0 },
    { id: "reopen", label: "View: Reopen Closed Tab", shortcut: "Alt+Shift+T", run: () => C.reopenClosed(), enabled: closed.length > 0 },
    { id: "toggle-explorer", label: "View: Toggle Explorer", shortcut: "Ctrl+B", run: C.toggleExplorer },
    { id: "toggle-terminal", label: "View: Toggle Terminal", shortcut: "Ctrl+`", run: C.toggleTerminal },
    { id: "word-wrap", label: "View: Toggle Word Wrap", shortcut: "Alt+Z", run: () => C.setSetting("wordWrap", !settings.wordWrap) },
    { id: "format", label: "Editor: Format Document", shortcut: "Shift+Alt+F", run: () => C.formatDocument(), enabled: activeText },
    { id: "md-preview", label: "Markdown: Toggle Preview", run: () => ide.set((s) => ({ mdMode: s.mdMode === "preview" ? "edit" : "preview" })), enabled: !!active && isMarkdown(active) },
    { id: "md-split", label: "Markdown: Open Preview to the Side", run: () => ide.set({ mdMode: "split" }), enabled: !!active && isMarkdown(active) },
    { id: "theme", label: `Preferences: Switch to ${resolvedTheme === "dark" ? "Light" : "Dark"} Theme`, run: () => setTheme(resolvedTheme === "dark" ? "light" : "dark") },
  ];

  const run = (c: Cmd) => { ide.set({ palette: false }); setTimeout(() => void c.run(), 0); };
  return (
    <PaletteShell open={open} onOpenChange={(v) => ide.set({ palette: v })} label="Command palette">
      <Command loop>
        <div className="flex items-center gap-2 border-b px-3">
          <CommandIcon className="size-4 text-muted-foreground" />
          <Command.Input autoFocus placeholder="Type a command" aria-label="Search commands" className="h-11 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          <Kbd>Esc</Kbd>
        </div>
        <Command.List className="scroll-thin max-h-[min(420px,60vh)] overflow-y-auto p-1.5">
          <Command.Empty className="px-3 py-6 text-center text-xs text-muted-foreground">No matching commands.</Command.Empty>
          {commands.map((c) => (
            <Command.Item key={c.id} value={c.label} disabled={c.enabled === false} onSelect={() => run(c)} className={itemCls}>
              <span className="flex-1 truncate">{c.label}</span>
              {c.shortcut && <span className="shrink-0 text-[11px] text-muted-foreground">{c.shortcut}</span>}
            </Command.Item>
          ))}
        </Command.List>
      </Command>
    </PaletteShell>
  );
}
