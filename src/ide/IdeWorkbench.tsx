import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import * as DialogP from "@radix-ui/react-dialog";
import { openSearchPanel } from "@codemirror/search";
import {
  Search, Command as CommandIcon, AlertCircle, FilePlus, SquareTerminal, Check, Eye, Pencil, Columns2, Download, Maximize2, Minimize2, X,
  Loader2, Code2, History, MoreHorizontal, FolderPlus, FileSearch, ExternalLink, Copy, RotateCcw, GripVertical, Rocket, Save,
} from "lucide-react";
import { formatDistanceToNowStrict } from "date-fns";
import { ide, useIde, clamp, EXPLORER_MIN, EXPLORER_MAX, EXPLORER_DEFAULT, type ConfirmAction, type Version } from "./store";
import * as C from "./controller";
import { docs } from "./controller";
import { editorBridge, openReplace } from "./editor/setup";
import { FileExplorer } from "./explorer/FileExplorer";
import { EditorTabs } from "./editor/EditorTabs";
import { CodeEditor } from "./editor/CodeEditor";
import { ImagePreview, MarkdownPreview, DatabaseViewer, BinaryNotice } from "./preview/FilePreview";
import { QuickOpen, IdeCommandPalette } from "./palettes";
import { TerminalPanel } from "./Terminal";
import { isMarkdown } from "./fileTypes";
import { SitePreview, useHtmlPages } from "./preview/SitePreview";
import { basename } from "./fs/path";
import { Kbd, Tooltip, Button } from "@/components/ui/primitives";
import { Modal, Popover, PopoverTrigger, PopoverContent, Dropdown, DropdownTrigger, DropdownContent, DropdownItem, DropdownSeparator, DropdownLabel, DropdownCheckbox } from "@/components/ui/overlay";
import { cn } from "@/utils/cn";

/* ------------------------------- resizers ------------------------------- */
function useDrag(onMove: (dx: number, dy: number) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onPointerDown: (e: RPointerEvent<HTMLDivElement>) => {
      e.preventDefault(); start.current = { x: e.clientX, y: e.clientY };
      e.currentTarget.setPointerCapture?.(e.pointerId);
      document.body.style.userSelect = "none";
    },
    onPointerMove: (e: RPointerEvent<HTMLDivElement>) => { if (start.current) onMove(e.clientX - start.current.x, e.clientY - start.current.y); },
    onPointerUp: (e: RPointerEvent<HTMLDivElement>) => { start.current = null; e.currentTarget.releasePointerCapture?.(e.pointerId); document.body.style.userSelect = ""; },
  };
}

function ExplorerResizer() {
  const width = useIde((s) => s.explorerWidth);
  const base = useRef(width);
  const drag = useDrag((dx) => ide.set({ explorerWidth: clamp(base.current + dx, EXPLORER_MIN, EXPLORER_MAX) }));
  return (
    <div role="separator" aria-orientation="vertical" aria-label="Resize explorer" tabIndex={0}
      aria-valuenow={width} aria-valuemin={EXPLORER_MIN} aria-valuemax={EXPLORER_MAX}
      {...drag} onPointerDown={(e) => { base.current = ide.get().explorerWidth; drag.onPointerDown(e); }}
      onDoubleClick={() => ide.set({ explorerWidth: EXPLORER_DEFAULT })}
      onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); ide.set({ explorerWidth: clamp(width + (e.key === "ArrowRight" ? 16 : -16), EXPLORER_MIN, EXPLORER_MAX) }); } }}
      className="group relative z-10 -mx-[3px] hidden w-[6px] shrink-0 cursor-col-resize @3xl:block">
      <span className="absolute inset-y-0 left-[2px] w-px bg-border transition-colors group-hover:bg-accent/70 group-focus-visible:bg-accent" />
      <span aria-hidden className="absolute left-1/2 top-1/2 flex h-6 w-3 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-sm bg-background text-muted-foreground/60 group-hover:text-foreground">
        <GripVertical className="size-3" />
      </span>
    </div>
  );
}

function TerminalResizer() {
  const h = useIde((s) => s.terminalHeight);
  const base = useRef(h);
  const drag = useDrag((_, dy) => ide.set({ terminalHeight: clamp(base.current - dy, 100, Math.max(160, window.innerHeight * 0.75)) }));
  return (
    <div role="separator" aria-orientation="horizontal" aria-label="Resize terminal" tabIndex={0}
      {...drag} onPointerDown={(e) => { base.current = ide.get().terminalHeight; drag.onPointerDown(e); }}
      onKeyDown={(e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); ide.set({ terminalHeight: clamp(h + (e.key === "ArrowUp" ? 24 : -24), 100, 700) }); } }}
      className="group relative z-10 -my-[3px] h-[6px] shrink-0 cursor-row-resize">
      <span className="absolute inset-x-0 top-[2px] h-px bg-border transition-colors group-hover:bg-accent/70 group-focus-visible:bg-accent" />
    </div>
  );
}

/* ------------------------------- editor area ------------------------------ */
function Banner({ tone, children }: { tone: "warning" | "danger"; children: React.ReactNode }) {
  return (
    <div role="alert" className={cn("flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b px-3 py-1.5 text-xs", tone === "warning" ? "bg-warning/10 text-warning" : "bg-danger/10 text-danger")}>
      <AlertCircle className="size-3.5 shrink-0" />{children}
    </div>
  );
}
const bannerBtn = "h-6 rounded-md border border-current/30 px-2 font-medium hover:bg-background/60";

function Welcome() {
  const root = useIde((s) => s.root);
  const Row = ({ icon, label, keys, onClick }: { icon: React.ReactNode; label: string; keys?: string[]; onClick: () => void }) => (
    <button onClick={onClick} className="flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-[13px] text-foreground/85 hover:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground">
      {icon}<span className="flex-1">{label}</span>{keys && <span className="flex gap-0.5">{keys.map((k) => <Kbd key={k}>{k}</Kbd>)}</span>}
    </button>
  );
  return (
    <div className="flex h-full items-center justify-center p-6">
      <div className="w-full max-w-xs">
        <p className="text-sm font-medium">No file open</p>
        <p className="mb-4 mt-1 text-xs text-muted-foreground">{root ? <>Files created for <span className="font-medium text-foreground/80">{root.name}</span></> : "Loading…"}</p>
        <Row icon={<Search />} label="Go to file" keys={["Ctrl", "P"]} onClick={() => ide.set({ quickOpen: true })} />
        <Row icon={<CommandIcon />} label="Command palette" keys={["Ctrl", "⇧", "P"]} onClick={() => ide.set({ palette: true })} />
        <Row icon={<FilePlus />} label="New file" onClick={() => void C.beginCreate("file", "")} />
        <Row icon={<Download />} label="Download project" onClick={() => void C.downloadProject()} />
        <Row icon={<SquareTerminal />} label="Toggle terminal" keys={["Ctrl", "`"]} onClick={C.toggleTerminal} />
      </div>
    </div>
  );
}

function EditorArea() {
  const active = useIde((s) => s.active);
  const tick = useIde((s) => (s.active ? s.fileTicks[s.active] ?? 0 : 0));
  const mdMode = useIde((s) => s.mdMode);
  const conflict = useIde((s) => !!s.active && s.conflicts.has(s.active));
  const deleted = useIde((s) => !!s.active && s.deleted.has(s.active));
  if (!active) return <Welcome />;
  const doc = docs.get(active);
  if (!doc) return <Welcome />;
  if (doc.kind === "image") return <ImagePreview key={`${active}:${tick}`} path={active} />;
  if (doc.kind === "database") return <DatabaseViewer path={active} />;
  if (doc.kind !== "text") return <BinaryNotice path={active} doc={doc} />;
  const md = isMarkdown(active);
  const showEditor = !md || mdMode !== "preview";
  const showPreview = md && mdMode !== "edit";
  return (
    <div className="flex h-full min-h-0 flex-col">
      {conflict && (
        <Banner tone="warning">
          <span className="flex-1">{basename(active)} changed on disk while you have unsaved edits.</span>
          <button className={bannerBtn} onClick={() => void C.reloadFromDisk(active)}>Load disk version</button>
          <button className={bannerBtn} onClick={() => C.keepMine(active)}>Keep mine</button>
        </Banner>
      )}
      {deleted && (
        <Banner tone="danger">
          <span className="flex-1">{basename(active)} was deleted from disk. Your content is still here.</span>
          <button className={bannerBtn} onClick={() => void C.saveFile(active)}>Save to restore</button>
          <button className={bannerBtn} onClick={() => void C.closeTabs([active], { force: true })}>Close</button>
        </Banner>
      )}
      {md && (
        <div className="flex h-8 shrink-0 items-center justify-end gap-0.5 border-b px-2" role="group" aria-label="Markdown view">
          {([["edit", Pencil, "Edit"], ["split", Columns2, "Split"], ["preview", Eye, "Preview"]] as const).map(([m, I, label]) => (
            <button key={m} onClick={() => ide.set({ mdMode: m })} aria-pressed={mdMode === m}
              className={cn("flex h-6 items-center gap-1 rounded-md px-2 text-xs", mdMode === m ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>
              <I className="size-3.5" />{label}
            </button>
          ))}
        </div>
      )}
      <div className="flex min-h-0 flex-1">
        {showEditor && <div className={cn("min-w-0", showPreview ? "w-1/2 border-r" : "w-full")}><CodeEditor path={active} /></div>}
        {showPreview && <div className={cn("min-w-0", showEditor ? "w-1/2" : "w-full")}><MarkdownPreview path={active} /></div>}
      </div>
    </div>
  );
}

/* ------------------------------- top & status ----------------------------- */
const ago = (t: number) => formatDistanceToNowStrict(new Date(t), { addSuffix: true });

function HistoryButton() {
  const versions = useIde((s) => s.versions);
  const root = useIde((s) => s.root);
  const list = [...versions].reverse();
  return (
    <Popover>
      <Tooltip content="Version history">
        <PopoverTrigger asChild>
          <button aria-label="Version history" className="flex size-9 items-center justify-center rounded-lg text-foreground/80 transition-colors hover:bg-muted data-[state=open]:bg-muted [&_svg]:size-[18px]"><History /></button>
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent align="start" className="w-80 p-0">
        <div className="border-b px-3.5 py-2.5">
          <p className="text-[13px] font-semibold">Version history</p>
          <p className="truncate text-[11px] text-muted-foreground">{root?.name} · saved on create, save and publish</p>
        </div>
        <div className="scroll-thin max-h-80 overflow-y-auto p-1" role="list" aria-label="Versions">
          {!list.length && <p className="px-3 py-6 text-center text-xs text-muted-foreground">No versions yet.</p>}
          {list.map((v: Version, i) => (
            <div key={v.id} role="listitem" className="group flex items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-muted/70">
              <span className="w-7 shrink-0 font-mono text-[11px] text-muted-foreground">v{v.n}</span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-[13px]">
                  {v.label}
                  {i === 0 && <span className="rounded bg-muted px-1 text-[10px] text-muted-foreground">current</span>}
                  {v.published && <span className="rounded bg-foreground px-1 text-[10px] text-background">published</span>}
                </p>
                <p className="text-[11px] text-muted-foreground">{ago(v.time)} · {Object.keys(v.files).length} files</p>
              </div>
              <div className="flex shrink-0 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 touch:opacity-100">
                <Tooltip content="Download this version"><button aria-label={`Download version ${v.n}`} onClick={() => C.downloadVersion(v)} className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground"><Download className="size-3.5" /></button></Tooltip>
                {i > 0 && <Tooltip content="Restore this version"><button aria-label={`Restore version ${v.n}`} onClick={() => void C.restoreVersion(v)} className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground"><RotateCcw className="size-3.5" /></button></Tooltip>}
              </div>
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function MoreMenu() {
  const settings = useIde((s) => s.settings);
  const explorer = useIde((s) => s.explorerVisible);
  const terminal = useIde((s) => s.terminalVisible);
  const maximized = useIde((s) => s.panelMaximized);
  const dirty = useIde((s) => s.dirty.size);
  const closed = useIde((s) => s.closed.length);
  const tabs = useIde((s) => s.tabs.length);
  const root = useIde((s) => s.root);
  return (
    <Dropdown>
      <DropdownTrigger asChild>
        <button aria-label="More actions" className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[state=open]:bg-muted"><MoreHorizontal className="size-[18px]" /></button>
      </DropdownTrigger>
      <DropdownContent align="end" className="w-60">
        <DropdownLabel><span className="block truncate">{root?.name}</span></DropdownLabel>
        <DropdownItem onSelect={() => ide.set({ quickOpen: true, panelView: "code" })} shortcut="Ctrl P"><Search />Go to file</DropdownItem>
        <DropdownItem onSelect={() => C.focusExplorerSearch("content")} shortcut="Ctrl ⇧ F"><FileSearch />Search in files</DropdownItem>
        <DropdownItem onSelect={() => ide.set({ palette: true })} shortcut="Ctrl ⇧ P"><CommandIcon />Command palette</DropdownItem>
        <DropdownSeparator />
        <DropdownItem onSelect={() => { ide.set({ panelView: "code" }); void C.beginCreate("file"); }}><FilePlus />New file</DropdownItem>
        <DropdownItem onSelect={() => { ide.set({ panelView: "code" }); void C.beginCreate("folder"); }}><FolderPlus />New folder</DropdownItem>
        <DropdownItem onSelect={() => void C.saveAll()} disabled={!dirty} shortcut="Ctrl ⇧ S"><Save />Save all</DropdownItem>
        <DropdownItem onSelect={() => void C.reopenClosed()} disabled={!closed}><RotateCcw />Reopen closed tab</DropdownItem>
        <DropdownItem onSelect={() => void C.closeAll()} disabled={!tabs}><X />Close all tabs</DropdownItem>
        <DropdownSeparator />
        <DropdownCheckbox checked={explorer} onCheckedChange={() => { ide.set({ panelView: "code" }); C.toggleExplorer(); }}>Files sidebar</DropdownCheckbox>
        <DropdownCheckbox checked={terminal} onCheckedChange={() => { ide.set({ panelView: "code" }); C.toggleTerminal(); }}>Terminal</DropdownCheckbox>
        <DropdownCheckbox checked={settings.wordWrap} onCheckedChange={(v) => C.setSetting("wordWrap", v)}>Word wrap</DropdownCheckbox>
        <DropdownCheckbox checked={settings.autoSave} onCheckedChange={(v) => C.setSetting("autoSave", v)}>Auto save</DropdownCheckbox>
        <DropdownSeparator />
        <DropdownItem onSelect={C.togglePanelMaximized}>{maximized ? <Minimize2 /> : <Maximize2 />}{maximized ? "Restore size" : "Expand"}</DropdownItem>
      </DropdownContent>
    </Dropdown>
  );
}

function SavedNote() {
  const msg = useIde((s) => s.statusMessage);
  const [shown, setShown] = useState<string | null>(null);
  useEffect(() => { if (!msg) return; setShown(msg.text); const t = setTimeout(() => setShown(null), 2500); return () => clearTimeout(t); }, [msg?.tick]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!shown) return null;
  return <span role="status" className="hidden min-w-0 animate-fade-in items-center gap-1 truncate text-xs text-muted-foreground @lg:flex"><Check className="size-3.5 shrink-0 text-success" /><span className="truncate">{shown}</span></span>;
}

/** Toolbar: Code / Preview, history, Download, Publish. */
function TopBar({ onClose }: { onClose: () => void }) {
  const view = useIde((s) => s.panelView);
  const pages = useHtmlPages();
  const hasSite = !!pages?.length;
  const seg = "flex h-8 w-9 items-center justify-center rounded-md transition-colors [&_svg]:size-[17px]";
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b px-3">
      <div role="group" aria-label="View" className="flex items-center gap-0.5 rounded-lg border p-0.5">
        <Tooltip content="Code"><button aria-label="Code" aria-pressed={view === "code"} onClick={() => ide.set({ panelView: "code" })} className={cn(seg, view === "code" ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}><Code2 /></button></Tooltip>
        <Tooltip content="Preview"><button aria-label="Preview" aria-pressed={view === "preview"} onClick={() => ide.set({ panelView: "preview" })} className={cn(seg, view === "preview" ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}><Eye /></button></Tooltip>
      </div>
      <HistoryButton />
      <SavedNote />
      <div className="ml-auto flex shrink-0 items-center gap-1.5">
        <Button variant="outline" icon={<Download />} onClick={() => void C.downloadProject()} aria-label="Download project" className="h-9 rounded-lg px-3">
          <span className="hidden @md:inline">Download</span>
        </Button>
        <Tooltip content={hasSite ? "Bundle the site into one HTML file" : "Publishing needs an HTML page"}>
          <span><Button onClick={() => void C.publishSite()} disabled={!hasSite} className="h-9 rounded-lg px-3.5">Publish</Button></span>
        </Tooltip>
        <MoreMenu />
        <Tooltip content="Close"><button aria-label="Close editor" onClick={onClose} className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"><X className="size-[18px]" /></button></Tooltip>
      </div>
    </header>
  );
}

function PublishDialog() {
  const open = useIde((s) => s.publishOpen);
  const p = useIde((s) => s.published);
  const root = useIde((s) => s.root);
  const kb = p ? (p.size / 1024).toFixed(1) : "0";
  return (
    <Modal open={open && !!p} onOpenChange={(o) => ide.set({ publishOpen: o })}
      title={<span className="flex items-center gap-2"><Rocket className="size-4" />Published{p?.n ? ` · v${p.n}` : ""}</span>}
      description="Your site is bundled into one self-contained HTML file — styles, scripts and images included. Putting it on a public URL needs a hosting server; open, download or copy it now."
      footer={<Button size="sm" variant="ghost" onClick={() => ide.set({ publishOpen: false })}>Done</Button>}>
      {p && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2 text-xs">
            {[["Project", root?.name ?? ""], ["Entry page", p.entry], ["Size", `${kb} KB`]].map(([k, v]) => (
              <div key={k} className="min-w-0 rounded-lg border p-2.5"><p className="text-[10px] text-muted-foreground">{k}</p><p className="truncate font-medium" title={v}>{v}</p></div>
            ))}
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <Button variant="outline" icon={<ExternalLink />} onClick={C.openPublished}>Open in new tab</Button>
            <Button variant="outline" icon={<Download />} onClick={C.downloadPublished}>Download HTML</Button>
            <Button variant="outline" icon={<Copy />} onClick={C.copyPublished}>Copy HTML</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

/* --------------------------------- confirm --------------------------------- */
function ConfirmHost() {
  const req = useIde((s) => s.confirm);
  const focusRef = useRef<HTMLButtonElement>(null);
  const pick = (a: ConfirmAction) => req?.resolve(a.id);
  const focusId = req ? (req.actions.some((a) => a.tone === "danger") ? "cancel" : req.actions[req.actions.length - 1]?.id) : null;
  const tone = { primary: "bg-primary text-primary-foreground hover:bg-primary/90", danger: "bg-danger text-white hover:bg-danger/90", outline: "border hover:bg-muted", ghost: "hover:bg-muted" };
  return (
    <DialogP.Root open={!!req} onOpenChange={(o) => { if (!o) req?.resolve("cancel"); }}>
      <DialogP.Portal>
        <DialogP.Overlay className="fixed inset-0 z-[80] animate-fade-in bg-black/40" />
        <DialogP.Content onOpenAutoFocus={(e) => { e.preventDefault(); focusRef.current?.focus(); }}
          className="fixed left-1/2 top-1/2 z-[80] w-[calc(100vw-24px)] max-w-md -translate-x-1/2 -translate-y-1/2 animate-scale-in rounded-2xl border bg-popover p-5 shadow-2xl outline-none">
          <DialogP.Title className="text-[15px] font-semibold tracking-tight">{req?.title}</DialogP.Title>
          <DialogP.Description className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{req?.description}</DialogP.Description>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            {req?.actions.map((a) => (
              <button key={a.id} ref={a.id === focusId ? focusRef : undefined} onClick={() => pick(a)}
                className={cn("h-8 rounded-lg px-3 text-[13px] font-medium transition-colors", tone[a.tone ?? "outline"])}>{a.label}</button>
            ))}
          </div>
        </DialogP.Content>
      </DialogP.Portal>
    </DialogP.Root>
  );
}

/* -------------------------------- workbench -------------------------------- */
/**
 * The editor panel for files an AI reply created. Rendered next to the chat only while a
 * creation is open; keyboard shortcuts apply only while focus is inside the panel.
 */
export default function IdeWorkbench({ onClose }: { onClose: () => void }) {
  const status = useIde((s) => s.status);
  const view = useIde((s) => s.panelView);
  // Keep showing the previous project's files while the next one mounts (no spinner flash).
  const hasContent = useIde((s) => !!s.root && s.tabs.length > 0);
  const explorer = useIde((s) => s.explorerVisible);
  const width = useIde((s) => s.explorerWidth);
  const terminal = useIde((s) => s.terminalVisible);
  const termHeight = useIde((s) => s.terminalHeight);
  const [termMounted, setTermMounted] = useState(terminal);
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (terminal) setTermMounted(true); }, [terminal]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || ide.get().confirm) return;
      const t = e.target as HTMLElement;
      if (!(t instanceof Node) || !rootRef.current?.contains(t)) return;
      const s = ide.get();
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      const inEditor = !!t?.closest?.(".cm-editor");
      const typing = !inEditor && (t?.tagName === "INPUT" || t?.tagName === "TEXTAREA" || t?.isContentEditable);
      const stop = () => { e.preventDefault(); e.stopPropagation(); };
      if (mod && k === "s") { stop(); void (e.shiftKey ? C.saveAll() : C.saveFile()); return; }
      if ((mod && e.shiftKey && k === "p") || e.key === "F1") { stop(); ide.set({ palette: true, quickOpen: false }); return; }
      if (mod && !e.shiftKey && !e.altKey && k === "p") { stop(); ide.set({ quickOpen: true, palette: false }); return; }
      if ((mod || e.altKey) && e.code === "KeyW") { stop(); void (e.shiftKey ? C.closeAll() : C.closeTab()); return; }
      if ((e.altKey || mod) && e.shiftKey && e.code === "KeyT") { stop(); void C.reopenClosed(); return; }
      if (mod && !e.shiftKey && k === "b") { stop(); C.toggleExplorer(); return; }
      if (mod && e.code === "Backquote") { stop(); C.toggleTerminal(); return; }
      if (mod && e.shiftKey && k === "f") { stop(); C.focusExplorerSearch("content"); return; }
      if (mod && !e.shiftKey && k === "f" && !inEditor) {
        stop();
        if (t?.closest?.("[aria-label=Explorer]") || !editorBridge.view) C.focusExplorerSearch("name");
        else { editorBridge.view.focus(); openSearchPanel(editorBridge.view); }
        return;
      }
      if (mod && k === "h" && !inEditor && editorBridge.view) { stop(); editorBridge.view.focus(); openReplace(editorBridge.view); return; }
      if (e.altKey && e.shiftKey && e.code === "KeyF") { stop(); C.formatDocument(); return; }
      if (e.altKey && !mod && !e.shiftKey && e.code === "KeyZ") { stop(); C.setSetting("wordWrap", !s.settings.wordWrap); return; }
      if (e.key === "Escape" && !typing && !inEditor) { stop(); onClose(); return; }
      if (!typing && !inEditor && !mod && !e.altKey && s.selected) {
        if (e.key === "F2") { stop(); C.beginRename(); }
        else if (e.key === "Delete") { stop(); void C.deletePaths([s.selected]); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div ref={rootRef} data-ide-root className="@container flex h-full min-h-0 w-full flex-col bg-background" aria-label="Generated files editor">
      <TopBar onClose={onClose} />
      {status === "loading" && !hasContent ? (
        <div className="flex flex-1 items-center justify-center gap-2 text-xs text-muted-foreground" role="status"><Loader2 className="size-4 animate-spin" />Opening files…</div>
      ) : (
        <div className="relative flex min-h-0 flex-1">
          {view === "preview" ? <div className="min-w-0 flex-1"><SitePreview /></div> : <>
          {explorer && (
            <>
              <div className="absolute inset-0 z-20 bg-black/30 @3xl:hidden" onClick={C.toggleExplorer} aria-hidden />
              <aside style={{ width }} className="absolute inset-y-0 left-0 z-30 max-w-[85%] shrink-0 border-r @3xl:static @3xl:z-auto @3xl:max-w-none @3xl:border-r-0">
                <FileExplorer />
              </aside>
              <ExplorerResizer />
            </>
          )}
          <main className="flex min-w-0 flex-1 flex-col">
            <EditorTabs />
            <div className="relative min-h-0 flex-1"><EditorArea /></div>
            {termMounted && (
              <div className={cn("flex shrink-0 flex-col", !terminal && "hidden")} style={{ height: termHeight }}>
                <TerminalResizer />
                <div className="min-h-0 flex-1 border-t"><TerminalPanel visible={terminal} /></div>
              </div>
            )}
          </main>
          </>}
        </div>
      )}
      <PublishDialog />
      <QuickOpen />
      <IdeCommandPalette />
      <ConfirmHost />
    </div>
  );
}
