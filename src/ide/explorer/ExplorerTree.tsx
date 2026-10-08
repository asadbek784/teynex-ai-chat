import { useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode } from "react";
import * as CM from "@radix-ui/react-context-menu";
import { ChevronRight, Loader2 } from "lucide-react";
import { ide, useIde, type Editing, type IdeSettings } from "../store";
import * as C from "../controller";
import { getService } from "../controller";
import { EXCLUDED, compareEntries, type FsEntry } from "../fs/service";
import { ancestors, basename, dirname, isInside, isSameOrInside, nameError } from "../fs/path";
import { FileIcon, FolderIcon } from "../fileTypes";
import { cn } from "@/utils/cn";

const ROW = 30;
const INDENT = 16;
const PAD = 16;

type Row =
  | { type: "entry"; entry: FsEntry; depth: number; expanded: boolean; excluded: boolean }
  | { type: "input"; mode: "new-file" | "new-folder"; parent: string; depth: number }
  | { type: "status"; depth: number; key: string; text: string; spinner?: boolean };

const hidden = (e: FsEntry, s: IdeSettings) => !s.showHidden && e.name.startsWith(".");

function buildTreeRows(expanded: Set<string>, editing: Editing, settings: IdeSettings, missing: string[]): Row[] {
  const svc = getService();
  if (!svc) return [];
  const rows: Row[] = [];
  const walk = (dir: string, depth: number) => {
    if (editing && editing.mode !== "rename" && editing.parent === dir) rows.push({ type: "input", mode: editing.mode, parent: dir, depth });
    const list = svc.cached(dir);
    if (!list) { missing.push(dir); rows.push({ type: "status", depth, key: `l:${dir}`, text: "Loading…", spinner: true }); return; }
    for (const e of list) {
      if (hidden(e, settings)) continue;
      const excluded = e.kind === "directory" && EXCLUDED.has(e.name);
      if (excluded && settings.hideExcluded) continue;
      const open = e.kind === "directory" && expanded.has(e.path);
      rows.push({ type: "entry", entry: e, depth, expanded: open, excluded });
      if (open) walk(e.path, depth + 1);
    }
    if (depth > 0 && !list.length && !(editing && editing.mode !== "rename" && editing.parent === dir)) rows.push({ type: "status", depth, key: `e:${dir}`, text: "Empty folder" });
  };
  walk("", 0);
  return rows;
}

function buildSearchRows(index: FsEntry[], query: string, settings: IdeSettings): Row[] {
  const q = query.toLowerCase();
  const include = new Set<string>();
  for (const e of index) {
    if (!settings.showHidden && e.path.split("/").some((s) => s.startsWith("."))) continue;
    if (e.name.toLowerCase().includes(q)) { include.add(e.path); ancestors(e.path).forEach((a) => include.add(a)); }
  }
  const children = new Map<string, FsEntry[]>();
  for (const e of index) if (include.has(e.path)) { const d = dirname(e.path); if (!children.has(d)) children.set(d, []); children.get(d)!.push(e); }
  const rows: Row[] = [];
  const walk = (dir: string, depth: number) => {
    for (const e of (children.get(dir) ?? []).sort(compareEntries)) {
      rows.push({ type: "entry", entry: e, depth, expanded: e.kind === "directory", excluded: false });
      if (e.kind === "directory") walk(e.path, depth + 1);
    }
  };
  walk("", 0);
  return rows;
}

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  const i = text.toLowerCase().indexOf(query.toLowerCase());
  if (i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<mark className="rounded-[2px] bg-accent/25 text-foreground">{text.slice(i, i + query.length)}</mark>{text.slice(i + query.length)}</>;
}

/* --------------------------------- inline input --------------------------------- */
function InlineInput({ initial, depth, icon, validate, onCommit, onCancel, selectStem }: {
  initial: string; depth: number; icon: ReactNode; validate: (v: string) => string | null;
  onCommit: (v: string) => Promise<string | null>; onCancel: () => void; selectStem?: boolean;
}) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    el.focus();
    const dot = initial.lastIndexOf(".");
    el.setSelectionRange(0, selectStem && dot > 0 ? dot : initial.length);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const live = value.trim() && value !== initial ? validate(value) : null;
  const shown = error ?? live;
  const commit = async () => {
    if (busy.current) return;
    if (!value.trim()) return onCancel();
    const v = validate(value);
    if (v) { setError(v); return; }
    busy.current = true;
    const err = await onCommit(value);
    busy.current = false;
    if (err) { setError(err); ref.current?.focus(); }
  };
  return (
    <div className="relative mx-1.5 flex items-center gap-2 pr-2" style={{ height: ROW, paddingLeft: PAD - 6 + depth * INDENT }}>
      {icon}
      <input
        ref={ref} value={value} spellCheck={false} aria-label="Name" aria-invalid={!!shown}
        onChange={(e) => { setValue(e.target.value); setError(null); }}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); void commit(); } else if (e.key === "Escape") { e.preventDefault(); onCancel(); } }}
        onBlur={() => { if (busy.current) return; if (value.trim() && value !== initial && !validate(value)) void commit(); else onCancel(); }}
        className={cn("h-[24px] min-w-0 flex-1 rounded-md border bg-background px-1.5 text-[13px] outline-none", shown ? "border-danger" : "border-ring")}
      />
      {shown && (
        <div role="alert" className="absolute left-0 right-2 top-full z-20 rounded-b-md border border-danger bg-popover px-2 py-1 text-[11px] leading-snug text-danger shadow-md" style={{ marginLeft: PAD + 18 + depth * INDENT }}>
          {shown}
        </div>
      )}
    </div>
  );
}

/* --------------------------------- context menus -------------------------------- */
const itemCls = "flex h-7 cursor-default select-none items-center gap-2 rounded-md px-2 text-[13px] outline-none data-[highlighted]:bg-muted data-[disabled]:pointer-events-none data-[disabled]:opacity-40";
function Item({ children, onSelect, shortcut, disabled, danger }: { children: ReactNode; onSelect: () => void; shortcut?: string; disabled?: boolean; danger?: boolean }) {
  return (
    <CM.Item onSelect={onSelect} disabled={disabled} className={cn(itemCls, danger && "text-danger data-[highlighted]:bg-danger/10")}>
      <span className="flex-1">{children}</span>
      {shortcut && <span className="pl-6 text-[11px] text-muted-foreground">{shortcut}</span>}
    </CM.Item>
  );
}
const Sep = () => <CM.Separator className="-mx-1 my-1 h-px bg-border" />;
const menuCls = "z-[70] min-w-52 animate-scale-in rounded-lg border bg-popover p-1 shadow-[0_12px_40px_-12px_rgba(0,0,0,.3)]";

function EntryMenu({ entry, onUpload }: { entry: FsEntry; onUpload: (dir: string) => void }) {
  const clip = useIde((s) => s.clipboard);
  const p = entry.path;
  if (entry.kind === "file") return (
    <CM.Content className={menuCls}>
      <Item onSelect={() => void C.openFile(p, { preview: true })}>Open</Item>
      <Item onSelect={() => void C.openFile(p)}>Open in New Tab</Item>
      <Sep />
      <Item onSelect={() => C.beginRename(p)} shortcut="F2">Rename</Item>
      <Item onSelect={() => C.setClipboard("copy", p)} shortcut="Ctrl+C">Copy</Item>
      <Item onSelect={() => C.setClipboard("cut", p)} shortcut="Ctrl+X">Cut</Item>
      <Item onSelect={() => void C.paste(dirname(p))} shortcut="Ctrl+V" disabled={!clip}>Paste</Item>
      <Item onSelect={() => void C.deletePaths([p])} shortcut="Delete" danger>Delete</Item>
      <Sep />
      <Item onSelect={() => void C.downloadFile(p)}>Download</Item>
      <Item onSelect={() => C.copyPath(p)}>Copy Path</Item>
    </CM.Content>
  );
  return (
    <CM.Content className={menuCls}>
      <Item onSelect={() => { void C.expandFolder(p); ide.set({ selected: p }); }}>Open</Item>
      <Item onSelect={() => void C.beginCreate("file", p)}>New File…</Item>
      <Item onSelect={() => void C.beginCreate("folder", p)}>New Folder…</Item>
      <Item onSelect={() => onUpload(p)}>Upload Files…</Item>
      <Sep />
      <Item onSelect={() => C.beginRename(p)} shortcut="F2">Rename</Item>
      <Item onSelect={() => C.setClipboard("copy", p)} shortcut="Ctrl+C">Copy</Item>
      <Item onSelect={() => C.setClipboard("cut", p)} shortcut="Ctrl+X">Cut</Item>
      <Item onSelect={() => void C.paste(p)} shortcut="Ctrl+V" disabled={!clip}>Paste</Item>
      <Item onSelect={() => void C.deletePaths([p])} shortcut="Delete" danger>Delete</Item>
      <Sep />
      <Item onSelect={() => C.copyPath(p)}>Copy Path</Item>
    </CM.Content>
  );
}

/* ------------------------------------ tree -------------------------------------- */
let dragPath: string | null = null;
const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
const nodeId = (p: string) => "tx-node-" + p.replace(/[^a-zA-Z0-9_-]/g, (c) => `_${c.charCodeAt(0)}`);

export function ExplorerTree() {
  const treeVersion = useIde((s) => s.treeVersion);
  const expanded = useIde((s) => s.expanded);
  const editing = useIde((s) => s.editing);
  const settings = useIde((s) => s.settings);
  const selected = useIde((s) => s.selected);
  const dirty = useIde((s) => s.dirty);
  const clipboard = useIde((s) => s.clipboard);
  const search = useIde((s) => s.search);
  const revealTick = useIde((s) => s.revealTick);
  const [index, setIndex] = useState<FsEntry[] | null>(null);
  const [drop, setDrop] = useState<string | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [height, setHeight] = useState(600);
  const box = useRef<HTMLDivElement>(null);
  const upload = useRef<HTMLInputElement>(null);
  const uploadDir = useRef("");
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const query = search.trim();

  // search index (debounced), refreshed whenever the tree changes
  useEffect(() => {
    if (!query) { setIndex(null); return; }
    let live = true;
    const t = setTimeout(() => { getService()?.getIndex().then((i) => live && setIndex(i)).catch(() => live && setIndex([])); }, 120);
    return () => { live = false; clearTimeout(t); };
  }, [query, treeVersion]);

  const missing: string[] = [];
  const rows = useMemo(
    () => (query ? (index ? buildSearchRows(index, query, settings) : []) : buildTreeRows(expanded, editing, settings, missing)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query, index, expanded, editing, settings, treeVersion],
  );
  // lazily load folders that were expanded before their listing was cached
  useEffect(() => {
    const svc = getService(); if (!svc || !missing.length) return;
    Promise.all(missing.map((d) => svc.listDir(d).catch(() => { ide.set((s) => ({ expanded: new Set([...s.expanded].filter((p) => !isSameOrInside(d, p))) })); })))
      .then(() => ide.set((s) => ({ treeVersion: s.treeVersion + 1 })));
  }); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    setHeight(el.clientHeight || 600);
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setHeight(el.clientHeight || 600));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const entries = rows.filter((r): r is Extract<Row, { type: "entry" }> => r.type === "entry");
  const scrollToIndex = (i: number) => {
    const el = box.current; if (!el || i < 0) return;
    const top = i * ROW, bottom = top + ROW;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (bottom > el.scrollTop + el.clientHeight) el.scrollTop = bottom - el.clientHeight;
    setScrollTop(el.scrollTop);
  };
  useEffect(() => {
    if (selected == null) return;
    scrollToIndex(rows.findIndex((r) => r.type === "entry" && r.entry.path === selected));
  }, [revealTick]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the inline create/rename input on screen (it may be outside the virtualized window).
  useEffect(() => {
    if (!editing) return;
    scrollToIndex(rows.findIndex((r) => (editing.mode === "rename" ? r.type === "entry" && r.entry.path === editing.path : r.type === "input" && r.parent === editing.parent)));
  }, [editing]); // eslint-disable-line react-hooks/exhaustive-deps

  const select = (path: string) => { ide.set({ selected: path }); scrollToIndex(rows.findIndex((r) => r.type === "entry" && r.entry.path === path)); };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (ide.get().editing) return;
    const mod = e.ctrlKey || e.metaKey;
    const i = entries.findIndex((r) => r.entry.path === selected);
    const cur = entries[i];
    const handled = () => { e.preventDefault(); e.stopPropagation(); };
    switch (e.key) {
      case "ArrowDown": handled(); if (entries.length) select(entries[Math.min(entries.length - 1, i + 1)].entry.path); return;
      case "ArrowUp": handled(); if (entries.length) select(entries[Math.max(0, i - 1)].entry.path); return;
      case "Home": handled(); if (entries[0]) select(entries[0].entry.path); return;
      case "End": handled(); if (entries.length) select(entries[entries.length - 1].entry.path); return;
      case "ArrowRight": handled();
        if (cur?.entry.kind === "directory") { if (!cur.expanded) void C.expandFolder(cur.entry.path); else if (entries[i + 1]?.depth > cur.depth) select(entries[i + 1].entry.path); }
        return;
      case "ArrowLeft": handled();
        if (cur?.entry.kind === "directory" && cur.expanded && !query) C.collapseFolder(cur.entry.path);
        else if (cur && dirname(cur.entry.path)) select(dirname(cur.entry.path));
        return;
      case "Enter": handled();
        if (cur) cur.entry.kind === "directory" ? C.toggleFolder(cur.entry.path) : void C.openFile(cur.entry.path);
        return;
      case " ": handled(); if (cur?.entry.kind === "file") void C.openFile(cur.entry.path, { preview: true }); return;
      case "F2": handled(); if (selected) C.beginRename(selected); return;
      case "Delete": handled(); if (selected) void C.deletePaths([selected]); return;
      case "Backspace": if (e.metaKey && selected) { handled(); void C.deletePaths([selected]); } return;
      case "Escape": if (clipboard) { handled(); ide.set({ clipboard: null }); } return;
    }
    if (mod && !e.shiftKey && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === "c" && selected) { handled(); C.setClipboard("copy", selected); }
      else if (k === "x" && selected) { handled(); C.setClipboard("cut", selected); }
      else if (k === "v" && clipboard) { handled(); void C.paste(C.targetFolder()); }
    }
  };

  /* drag & drop */
  const dragOverTarget = (e: DragEvent, target: string, hoverFolder?: FsEntry & { expanded?: boolean }) => {
    if (dragPath) { if (isSameOrInside(dragPath, target) || dirname(dragPath) === target) { setDrop(null); return; } }
    else if (!hasFiles(e)) return;
    e.preventDefault(); e.stopPropagation();
    if (e.dataTransfer) e.dataTransfer.dropEffect = dragPath ? "move" : "copy";
    if (drop !== target) {
      setDrop(target);
      if (hoverTimer.current) clearTimeout(hoverTimer.current);
      if (hoverFolder && !ide.get().expanded.has(hoverFolder.path)) hoverTimer.current = setTimeout(() => void C.expandFolder(hoverFolder.path), 700);
    }
  };
  const dropOn = (e: DragEvent, target: string) => {
    e.preventDefault(); e.stopPropagation();
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    const src = dragPath; dragPath = null; setDrop(null);
    if (src) void C.movePath(src, target);
    else if (e.dataTransfer?.files?.length) void C.uploadFiles(target, Array.from(e.dataTransfer.files));
  };

  const onUpload = (dir: string) => { uploadDir.current = dir; upload.current?.click(); };

  const overscan = 10;
  const start = Math.max(0, Math.floor(scrollTop / ROW) - overscan);
  const end = Math.min(rows.length, Math.ceil((scrollTop + Math.max(height, 400)) / ROW) + overscan);
  const visible = rows.slice(start, end);
  const activeId = selected != null && entries.some((r) => r.entry.path === selected) ? nodeId(selected) : undefined;

  return (
    <CM.Root>
      <CM.Trigger asChild>
        <div
          ref={box} role="tree" aria-label="Files" tabIndex={0} aria-activedescendant={activeId}
          onKeyDown={onKeyDown}
          onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
          onDragOver={(e) => dragOverTarget(e, "")}
          onDragLeave={(e) => { if (e.currentTarget === e.target) setDrop(null); }}
          onDrop={(e) => dropOn(e, "")}
          onClick={(e) => { if (e.target === e.currentTarget) ide.set({ selected: null }); }}
          className={cn("scroll-thin relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-6 outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-accent/40", drop === "" && "bg-accent/[0.06]")}
        >
          {query && index === null && <p className="px-4 py-2 text-xs text-muted-foreground">Searching…</p>}
          {query && index && !rows.length && <p className="px-4 py-2 text-xs text-muted-foreground">No files or folders match “{query}”.</p>}
          <div style={{ height: rows.length * ROW, position: "relative" }}>
            <div style={{ transform: `translateY(${start * ROW}px)` }}>
              {visible.map((row) => {
                if (row.type === "status") return (
                  <div key={row.key} className="flex items-center gap-1.5 text-[12px] italic text-muted-foreground/70" style={{ height: ROW, paddingLeft: PAD + row.depth * INDENT }}>
                    {row.spinner && <Loader2 className="size-3 animate-spin" />}{row.text}
                  </div>
                );
                if (row.type === "input") {
                  const kind = row.mode === "new-file" ? "file" : "folder";
                  return (
                    <InlineInput key={`in:${row.parent}`} initial="" depth={row.depth}
                      icon={kind === "file" ? <FileIcon path="untitled" /> : <FolderIcon />}
                      validate={(v) => {
                        for (const seg of v.trim().replace(/\/+$/, "").split("/")) { const err = nameError(seg); if (err) return err; }
                        const first = v.trim().split("/")[0];
                        const clash = getService()?.cached(row.parent)?.find((e) => e.name.toLowerCase() === first.toLowerCase());
                        if (clash && (!v.includes("/") || clash.kind === "file")) return `A ${clash.kind === "file" ? "file" : "folder"} named "${clash.name}" already exists here.`;
                        return null;
                      }}
                      onCommit={(v) => C.commitCreate(row.parent, v, kind)} onCancel={C.cancelEditing}
                    />
                  );
                }
                const { entry, depth } = row;
                const p = entry.path;
                const isDir = entry.kind === "directory";
                if (editing?.mode === "rename" && editing.path === p) return (
                  <InlineInput key={`rn:${p}`} initial={entry.name} depth={depth} selectStem={!isDir}
                    icon={isDir ? <FolderIcon open={row.expanded} /> : <FileIcon path={entry.name} />}
                    validate={(v) => {
                      const err = nameError(v.trim()); if (err) return err;
                      const clash = getService()?.cached(dirname(p))?.find((e) => e.path !== p && e.name.toLowerCase() === v.trim().toLowerCase());
                      return clash ? `A ${clash.kind === "file" ? "file" : "folder"} named "${clash.name}" already exists here.` : null;
                    }}
                    onCommit={(v) => C.commitRename(p, v)} onCancel={C.cancelEditing}
                  />
                );
                const isSel = selected === p;
                const inDrop = drop !== null && drop !== "" && isSameOrInside(drop, p);
                const isCut = clipboard?.op === "cut" && isSameOrInside(clipboard.path, p);
                const hasDirty = isDir ? [...dirty].some((d) => isInside(p, d)) : dirty.has(p);
                return (
                  <CM.Root key={p}>
                    <CM.Trigger asChild>
                      <div
                        id={nodeId(p)} role="treeitem" aria-level={depth + 1} aria-selected={isSel} aria-expanded={isDir ? row.expanded : undefined}
                        title={p} draggable
                        onDragStart={(e) => { dragPath = p; e.dataTransfer?.setData("text/plain", p); if (e.dataTransfer) e.dataTransfer.effectAllowed = "copyMove"; }}
                        onDragEnd={() => { dragPath = null; setDrop(null); }}
                        onDragOver={(e) => dragOverTarget(e, isDir ? p : dirname(p), isDir ? { ...entry, expanded: row.expanded } : undefined)}
                        onDrop={(e) => dropOn(e, isDir ? p : dirname(p))}
                        onClick={(e) => { e.stopPropagation(); ide.set({ selected: p }); if (isDir) { if (!query) C.toggleFolder(p); } else void C.openFile(p, { preview: true }); }}
                        onDoubleClick={() => { if (!isDir) void C.openFile(p); }}
                        onContextMenu={() => ide.set({ selected: p })}
                        style={{ height: ROW, paddingLeft: PAD - 6 + depth * INDENT }}
                        className={cn(
                          "group relative mx-1.5 flex cursor-pointer select-none items-center gap-2 rounded-md pr-2 text-[13.5px]",
                          isSel ? "bg-muted font-semibold text-foreground" : "text-foreground/80 hover:bg-muted/60 hover:text-foreground",
                          isDir && row.expanded && !isSel && "font-medium text-foreground",
                          inDrop && "bg-accent/10", drop === p && "outline outline-1 -outline-offset-1 outline-accent/60",
                          (row.excluded || isCut) && "opacity-55",
                        )}
                      >
                        {isDir
                          ? <ChevronRight aria-hidden className={cn("size-4 shrink-0 text-muted-foreground transition-transform", row.expanded && "rotate-90")} />
                          : <FileIcon path={entry.name} />}
                        <span className="min-w-0 flex-1 truncate"><Highlight text={entry.name} query={query} /></span>
                        {hasDirty && <span aria-label="Unsaved changes" className="size-1.5 shrink-0 rounded-full bg-foreground/60" />}
                      </div>
                    </CM.Trigger>
                    <CM.Portal><EntryMenu entry={entry} onUpload={onUpload} /></CM.Portal>
                  </CM.Root>
                );
              })}
            </div>
          </div>
          <input ref={upload} type="file" multiple hidden aria-hidden onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; void C.uploadFiles(uploadDir.current, f); }} />
        </div>
      </CM.Trigger>
      <CM.Portal>
        <CM.Content className={menuCls}>
          <Item onSelect={() => void C.beginCreate("file", "")}>New File…</Item>
          <Item onSelect={() => void C.beginCreate("folder", "")}>New Folder…</Item>
          <Item onSelect={() => onUpload("")}>Upload Files…</Item>
          <Item onSelect={() => void C.paste("")} disabled={!clipboard}>Paste</Item>
          <Sep />
          <Item onSelect={() => void C.refreshExplorer()}>Refresh</Item>
          <Item onSelect={C.collapseAll}>Collapse All</Item>
        </CM.Content>
      </CM.Portal>
    </CM.Root>
  );
}

export const basenameOf = basename;
