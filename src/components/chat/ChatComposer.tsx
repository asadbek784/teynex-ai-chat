import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowUp, BarChart3, Blocks, Camera, Image as ImageIcon, Brain, ChevronDown, ChevronRight, Code2, FileText, FolderKanban, FolderOpen, Globe, ImagePlus, LayoutGrid, MessageSquare, Mic, Paperclip, PenTool, Plug, Plus,
  Settings2, Square, Upload, X,
} from "lucide-react";
import { toast } from "sonner";
import type { Attachment } from "@/lib/types";
import { services } from "@/lib/services";
import { useStore } from "@/lib/store";
import { Tooltip } from "@/components/ui/primitives";
import {
  Dropdown, DropdownTrigger, DropdownContent, DropdownItem, DropdownSeparator, DropdownSub, DropdownSubTrigger, DropdownSubContent, DropdownToggleItem,
} from "@/components/ui/overlay";
import { CustomConnectorDialog, McpLogo } from "@/components/mcp/McpManager";
import { SkillIcon, SkillUploadModal } from "@/components/skills/SkillsManager";
import { AttachmentPreview, PastedTextCard } from "./Message";
import { cn } from "@/utils/cn";
import { useIsMobile } from "@/lib/useMediaQuery";
import { haptic, useDictation, useLongPress } from "@/lib/device";
import { ModelSheet } from "./ModelSelector";
import type { ModelId } from "@/lib/types";
import { Drawer } from "@/components/ui/overlay";

/** Every composer capability lives in one place: the "+" menu. */
export const TOOLS = [
  { id: "web", label: "Web search", hint: "Ground answers in live sources", icon: Globe },
  { id: "reason", label: "Think longer", hint: "Extended step-by-step reasoning", icon: Brain },
  { id: "image", label: "Create image", hint: "Generate visuals from a prompt", icon: ImagePlus },
  { id: "code", label: "Code mode", hint: "Optimized for programming tasks", icon: Code2 },
  { id: "data", label: "Data analysis", hint: "Charts and insights from files", icon: BarChart3 },
] as const;
export type ToolId = (typeof TOOLS)[number]["id"];
const PRIMARY_TOOLS = TOOLS.filter((t) => t.id === "web" || t.id === "reason" || t.id === "image");
const MORE_TOOLS = TOOLS.filter((t) => t.id === "code" || t.id === "data");
export type ToolState = Partial<Record<ToolId, boolean>>;

export interface ComposerSubmit {
  text: string; attachments: Attachment[];
  projectId?: string | null;
  /** One-off model for this message (long-press Send on phones). */
  model?: ModelId;
  webSearch: boolean; reasoning: boolean; imageGen: boolean; codeMode: boolean; dataAnalysis: boolean;
  /** ids of MCP servers whose tools the model may call for this message */
  mcpServers: string[];
  /** ids of skills explicitly loaded for this message (others still auto-load by description) */
  skills: string[];
}

const PLACEHOLDER: Record<ToolId, string> = {
  web: "Search the web with TEYNEX…",
  reason: "Ask something that needs deeper thinking…",
  image: "Describe the image you want to create…",
  code: "Describe what you want to build…",
  data: "Ask a question about your data…",
};

const typeOf = (f: File): Attachment["type"] =>
  f.type.startsWith("image/") ? "image" : f.type === "application/pdf" ? "pdf" : /\.(csv|xlsx|json)$/i.test(f.name) ? "data"
    : /\.(ts|tsx|js|jsx|py|html|css|go|rs|java|c|cpp|sh|sql|md)$/i.test(f.name) ? "code" : "doc";

/** Pastes longer than this become an attachment card (Ctrl/Cmd+Shift+V pastes as plain text). */
const LONG_PASTE_CHARS = 2000, LONG_PASTE_LINES = 40;

function SheetSection({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-5">
      <div className="mb-1 flex items-center justify-between px-2"><h3 className="text-xs font-medium text-muted-foreground">{title}</h3>{action}</div>
      <div>{children}</div>
    </section>
  );
}

/** Full-width touch row with a switch (≥48px tall). */
function SheetSwitch({ icon, label, hint, checked, onChange }: { icon: React.ReactNode; label: string; hint?: string; checked: boolean; onChange: () => void }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label} onClick={onChange}
      className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors active:bg-muted/60">
      <span className="flex size-7 shrink-0 items-center justify-center text-muted-foreground">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px]">{label}</span>
        {hint && <span className="block truncate text-xs text-muted-foreground">{hint}</span>}
      </span>
      <span aria-hidden className={cn("flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors", checked ? "bg-foreground" : "bg-input")}>
        <span className={cn("size-5 rounded-full shadow-sm transition-transform", checked ? "translate-x-4 bg-background" : "bg-white")} />
      </span>
    </button>
  );
}

export function ChatComposer({ onSubmit, onStop, streaming, placeholder = "Give TEYNEX a task to work on", autoFocus, initialTools, initialProjectId, onEditLast }: {
  onSubmit: (s: ComposerSubmit) => void; onStop?: () => void; streaming?: boolean; placeholder?: string; autoFocus?: boolean; initialTools?: ToolState; initialProjectId?: string | null;
  /** ↑ in an empty input: edit the previous message. */
  onEditLast?: () => void;
}) {
  const navigate = useNavigate();
  const { projects, mcpServers, skills, selectedModel } = useStore();
  const [text, setText] = useState("");
  const [projectId, setProjectId] = useState<string | null>(initialProjectId ?? null);
  const [mcp, setMcp] = useState<string[]>([]);
  const [connectOpen, setConnectOpen] = useState(false);
  const [skillSel, setSkillSel] = useState<string[]>([]);
  const [skillUpload, setSkillUpload] = useState(false);
  const [atts, setAtts] = useState<(Attachment & { progress: number; ctrl?: AbortController })[]>([]);
  const [tools, setTools] = useState<ToolState>(initialTools ?? {});
  const [dragging, setDragging] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);
  const plainPaste = useRef(false);
  // Real speech-to-text: the transcript streams into the input while you speak.
  const dictBase = useRef("");
  const dictation = useDictation((finalText, interim) => {
    const base = dictBase.current;
    setText(base + (base && !/\s$/.test(base) ? " " : "") + finalText + interim);
  });
  const toggleDictation = () => {
    if (dictation.listening) { dictation.stop(); haptic(); return; }
    dictBase.current = text;
    dictation.start();
  };
  const [sendModelSheet, setSendModelSheet] = useState(false);
  const sendPress = useLongPress(() => { if (canSend && !streaming) setSendModelSheet(true); }, { enabled: !!onSubmit });
  const isMobile = useIsMobile();
  const [sheet, setSheet] = useState(false);
  const cameraInput = useRef<HTMLInputElement>(null);
  const [suggestionIndex, setSuggestionIndex] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const imgInput = useRef<HTMLInputElement>(null);

  useEffect(() => { if (initialTools) setTools(initialTools); }, [JSON.stringify(initialTools)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setProjectId(initialProjectId ?? null); }, [initialProjectId]);
  useEffect(() => {
    const el = ta.current; if (!el) return;
    el.style.height = "0px"; el.style.height = Math.min(el.scrollHeight, 60) + "px";
  }, [text]);

  const active = TOOLS.filter((t) => tools[t.id]);
  const selectedProject = projects.find((p) => p.id === projectId);
  const toggle = (id: ToolId) => setTools((p) => ({ ...p, [id]: !p[id] }));
  const availableMcp = mcpServers.filter((m) => m.enabled && m.status === "connected");
  const activeMcp = availableMcp.filter((m) => mcp.includes(m.id));
  const unavailableMcp = mcpServers.length - availableMcp.length;
  const enabledSkills = skills.filter((k) => k.enabled);
  const activeSkills = enabledSkills.filter((k) => skillSel.includes(k.id));
  const toggleSkill = (id: string) => setSkillSel((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const toggleMcp = (id: string) => setMcp((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const addFiles = (files: FileList | File[]) => {
    Array.from(files).slice(0, 10).forEach((f) => {
      const id = crypto.randomUUID();
      const ctrl = new AbortController();
      const isImage = f.type.startsWith("image/");
      // The original File (and, for images, a data URL) travels with the attachment so a
      // real model can read it — the demo service ignores it.
      setAtts((a) => [...a, { id, name: f.name, size: f.size, type: typeOf(f), url: isImage ? URL.createObjectURL(f) : undefined, file: f, progress: 0, ctrl }]);
      if (isImage && f.size < 4_000_000) {
        const reader = new FileReader();
        reader.onload = () => setAtts((a) => a.map((x) => (x.id === id ? { ...x, dataUrl: String(reader.result) } : x)));
        reader.readAsDataURL(f);
      }
      services.uploads.upload(f, (p) => setAtts((a) => a.map((x) => (x.id === id ? { ...x, progress: p } : x))), ctrl.signal).catch(() => {});
    });
  };

  // / opens enabled skills; @ opens connected MCP servers.
  const skillTrigger = /(?:^|\s)\/([\w-]*)$/.exec(text);
  const mcpTrigger = /(?:^|\s)@([\w ._-]*)$/.exec(text);
  const mentionKind = skillTrigger ? "skill" : mcpTrigger ? "mcp" : null;
  const mentionQuery = skillTrigger?.[1] ?? mcpTrigger?.[1] ?? "";
  const suggestions = mentionKind === "skill"
    ? enabledSkills.filter((k) => `${k.name} ${k.slug} ${k.category} ${k.description}`.toLowerCase().includes(mentionQuery.toLowerCase()))
        .map((k) => ({ id: k.id, name: k.name, detail: `${k.category} · ${k.description}` }))
    : mentionKind === "mcp"
      ? availableMcp.filter((m) => `${m.name} ${m.vendor} ${m.description}`.toLowerCase().includes(mentionQuery.toLowerCase()))
          .map((m) => ({ id: m.id, name: m.name, detail: `${m.vendor} · ${m.tools.filter((t) => t.enabled).length} tools` }))
      : [];
  const suggestionsOpen = mentionKind !== null;
  useEffect(() => setSuggestionIndex(0), [mentionKind, mentionQuery]);
  const pickSuggestion = (id: string) => {
    if (mentionKind === "skill") {
      setSkillSel((items) => items.includes(id) ? items : [...items, id]);
      setText((value) => value.replace(/(^|\s)\/[\w-]*$/, "$1"));
    } else if (mentionKind === "mcp") {
      setMcp((items) => items.includes(id) ? items : [...items, id]);
      setText((value) => value.replace(/(^|\s)@[\w ._-]*$/, "$1"));
    }
    requestAnimationFrame(() => ta.current?.focus());
  };

  const addPasted = (content: string) =>
    setAtts((a) => [...a, { id: crypto.randomUUID(), name: "Pasted text", size: content.length, type: "doc", text: content, progress: 100 }]);
  const insertPasted = (id: string) => {
    const att = atts.find((x) => x.id === id);
    if (!att?.text) return;
    setAtts((x) => x.filter((y) => y.id !== id));
    setText((t) => (t ? `${t}\n\n${att.text}` : att.text!));
    requestAnimationFrame(() => ta.current?.focus());
  };

  const canSend = (text.trim().length > 0 || atts.length > 0) && atts.every((a) => a.progress >= 100);
  const submit = (model?: ModelId) => {
    if (streaming || !canSend) return;
    if (dictation.listening) dictation.stop();
    haptic();
    onSubmit({
      model,
      projectId,
      text: text.trim(), attachments: atts.map(({ progress: _p, ctrl: _c, ...a }) => a),
      webSearch: !!tools.web, reasoning: !!tools.reason, imageGen: !!tools.image, codeMode: !!tools.code, dataAnalysis: !!tools.data,
      mcpServers: mcp,
      skills: skillSel,
    });
    setText(""); setAtts([]);
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.shiftKey && e.key.toLowerCase() === "v") { plainPaste.current = true; setTimeout(() => (plainPaste.current = false), 500); return; }
    if (suggestionsOpen) {
      if (suggestions.length && e.key === "ArrowDown") { e.preventDefault(); setSuggestionIndex((i) => (i + 1) % suggestions.length); return; }
      if (suggestions.length && e.key === "ArrowUp") { e.preventDefault(); setSuggestionIndex((i) => (i - 1 + suggestions.length) % suggestions.length); return; }
      if (suggestions.length && (e.key === "Enter" || e.key === "Tab")) { e.preventDefault(); pickSuggestion(suggestions[suggestionIndex]?.id ?? suggestions[0].id); return; }
      if (e.key === "Escape") {
        e.preventDefault();
        setText((value) => value.replace(mentionKind === "skill" ? /(^|\s)\/[\w-]*$/ : /(^|\s)@[\w ._-]*$/, "$1"));
        return;
      }
    }
    if (e.key === "Escape" && streaming) { e.preventDefault(); onStop?.(); return; }
    if (e.key === "ArrowUp" && !text && !atts.length && onEditLast && !mod && !e.shiftKey) { e.preventDefault(); onEditLast(); return; }
    // Phones: Enter inserts a newline (like the ChatGPT/Claude apps); send with the button.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && !isMobile) { e.preventDefault(); submit(); }
  };
  const onPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (e.clipboardData.files.length) { e.preventDefault(); addFiles(e.clipboardData.files); return; }
    const pasted = e.clipboardData.getData("text/plain");
    if (plainPaste.current) { plainPaste.current = false; return; }
    if (pasted.length > LONG_PASTE_CHARS || pasted.split("\n").length > LONG_PASTE_LINES) {
      e.preventDefault();
      addPasted(pasted);
      toast("Pasted text added as an attachment", { description: "Tip: Ctrl+Shift+V pastes it as plain text instead." });
    }
  };

  return (
    <>
      <div className="mb-2 flex h-8 items-center justify-between gap-2 px-3">
        <div className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-border/60 bg-card/60 px-2.5 text-xs font-medium text-muted-foreground">
          <MessageSquare className="size-3.5" /> Chat
        </div>
        <Dropdown>
          <DropdownTrigger asChild>
            <button aria-label="Choose project" className="inline-flex h-7 max-w-[65%] items-center gap-1.5 rounded-lg border border-border/60 bg-card/60 px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[state=open]:bg-muted">
              {selectedProject
                ? <span className="size-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: selectedProject.color }} />
                : <FolderKanban className="size-3.5 shrink-0" />}
              <span className="truncate">{selectedProject?.name ?? "Choose project"}</span>
              <ChevronDown className="size-3.5 shrink-0 opacity-60" />
            </button>
          </DropdownTrigger>
          <DropdownContent align="end" side="bottom" className="w-60">
            <DropdownItem onSelect={() => setProjectId(null)}><FolderOpen />No project</DropdownItem>
            <DropdownSeparator />
            {projects.length === 0 && <DropdownItem disabled><FolderKanban />No projects yet</DropdownItem>}
            {projects.map((p) => (
              <DropdownItem key={p.id} onSelect={() => setProjectId(p.id)}>
                <span className="!size-2.5 shrink-0 rounded-sm" style={{ background: p.color }} />
                <span className="truncate">{p.name}</span>
                <span className="ml-auto text-[11px] text-muted-foreground">{p.chats}</span>
              </DropdownItem>
            ))}
            <DropdownSeparator />
            <DropdownItem onSelect={() => navigate("/projects")}><FolderKanban />Manage projects</DropdownItem>
          </DropdownContent>
        </Dropdown>
      </div>
      <div
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
      onDrop={(e) => { e.preventDefault(); setDragging(false); if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files); }}
      className={cn(
        "relative rounded-[20px] border bg-card transition-colors",
        "shadow-[0_2px_16px_-6px_rgba(0,0,0,.10)] focus-within:border-ring/70",
        dragging && "border-accent",
      )}
    >
      {suggestionsOpen && (
        <div id="tx-mention-menu" role="listbox" aria-label={mentionKind === "skill" ? "Skills" : "Connected MCP servers"}
          className="absolute bottom-full left-3 z-30 mb-2 max-h-72 w-80 max-w-[calc(100vw-24px)] animate-scale-in overflow-y-auto rounded-xl border bg-popover p-1 shadow-[0_12px_40px_-12px_rgba(0,0,0,.25)]">
          <div className="flex h-8 items-center justify-between px-2.5">
            <p className="text-[11px] font-medium text-muted-foreground">{mentionKind === "skill" ? "Skills" : "Connected MCP servers"}</p>
            {mentionQuery && <span className="text-[10px] text-muted-foreground">{suggestions.length} found</span>}
          </div>
          {suggestions.length ? suggestions.map((item, i) => (
            <button key={item.id} role="option" aria-selected={i === suggestionIndex} onMouseEnter={() => setSuggestionIndex(i)} onMouseDown={(e) => { e.preventDefault(); pickSuggestion(item.id); }}
              className={cn("flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left", i === suggestionIndex && "bg-muted")}>
              {mentionKind === "skill" ? <Blocks className="size-4 shrink-0 text-muted-foreground" /> : <Plug className="size-4 shrink-0 text-muted-foreground" />}
              <span className="flex min-w-0 flex-1 flex-col leading-tight"><span className="truncate text-[13px]">{item.name}</span><span className="truncate text-[10px] text-muted-foreground">{item.detail}</span></span>
              {i === suggestionIndex && <kbd className="shrink-0 rounded border px-1 text-[10px] text-muted-foreground">↵</kbd>}
            </button>
          )) : <p className="px-2.5 py-3 text-xs text-muted-foreground">{mentionKind === "skill" ? (enabledSkills.length ? "No matching skills." : "No enabled skills yet. Add skills from the Skills menu.") : (availableMcp.length ? "No matching MCP servers." : "No connected MCP servers yet. Add one from Connections.")}</p>}
        </div>
      )}
      {dragging && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center gap-2 rounded-[20px] bg-accent/5 text-sm font-medium text-accent">
          <Upload className="size-4" /> Drop files to attach
        </div>
      )}

      {(atts.length > 0 || active.length > 0 || activeMcp.length > 0 || activeSkills.length > 0) && (
        <div className="flex flex-wrap items-center gap-1.5 px-3 pt-3">
          {activeSkills.map((k) => (
            <button key={k.id} onClick={() => toggleSkill(k.id)} aria-label={`Remove skill ${k.name}`}
              className="inline-flex h-7 items-center gap-1.5 rounded-full bg-muted pl-2 pr-1.5 text-xs font-medium transition-colors hover:bg-muted/70">
              <Blocks className="size-3.5 text-muted-foreground" />{k.name}<X className="size-3 opacity-50" />
            </button>
          ))}
          {activeMcp.map((m) => (
            <button key={m.id} onClick={() => toggleMcp(m.id)} aria-label={`Disconnect ${m.name} for this message`}
              className="inline-flex h-7 items-center gap-1.5 rounded-full bg-muted pl-1.5 pr-1.5 text-xs font-medium transition-colors hover:bg-muted/70">
              <McpLogo vendor={m.vendor} size="xs" />{m.name}<X className="size-3 opacity-50" />
            </button>
          ))}
          {active.map((t) => (
            <button key={t.id} onClick={() => toggle(t.id)} aria-label={`Disable ${t.label}`}
              className="inline-flex h-7 items-center gap-1.5 rounded-full bg-accent/10 pl-2.5 pr-1.5 text-xs font-medium text-accent transition-colors hover:bg-accent/15">
              <t.icon className="size-3.5" />{t.label}<X className="size-3 opacity-60" />
            </button>
          ))}
          {atts.map((a) => (a.text !== undefined
            ? <PastedTextCard key={a.id} att={a} onRemove={() => setAtts((x) => x.filter((y) => y.id !== a.id))} onInsert={() => insertPasted(a.id)} />
            : <AttachmentPreview key={a.id} att={a} progress={a.progress} onRemove={() => { a.ctrl?.abort(); setAtts((x) => x.filter((y) => y.id !== a.id)); }} />))}
        </div>
      )}

        <textarea
          ref={ta} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey}
          onPaste={onPaste} aria-autocomplete="list" aria-expanded={suggestionsOpen} aria-controls={suggestionsOpen ? "tx-mention-menu" : undefined}
          rows={1} autoFocus={autoFocus && !isMobile} aria-label="Message TEYNEX" enterKeyHint={isMobile ? "enter" : "send"}
          placeholder={active.length === 1 ? PLACEHOLDER[active[0].id] : placeholder}
          className="block max-h-[60px] min-h-[40px] w-full resize-none overflow-y-auto bg-transparent px-4 pb-1 pt-2 text-base leading-6 outline-none md:max-h-[60px] md:min-h-[40px] md:pt-2 md:text-[15px] placeholder:text-muted-foreground focus-visible:outline-none"
        />

      <div className="flex items-center gap-1 px-2.5 pb-2.5 pt-0.5">
        {/* All composer functions live in this single menu (a bottom sheet on phones) */}
        {isMobile ? (
          <button aria-label="Add attachments and tools" aria-haspopup="dialog" onClick={() => setSheet(true)}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors active:bg-muted">
            <Plus className="size-5" />
          </button>
        ) : (
        <Dropdown>
          <DropdownTrigger asChild>
            <button aria-label="Add attachments and tools"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[state=open]:bg-muted data-[state=open]:text-foreground md:size-8">
              <Plus className="size-5 md:size-4" />
            </button>
          </DropdownTrigger>
          <DropdownContent align="start" side="bottom" className="w-64">
            {/* Attach */}
            <DropdownItem onSelect={() => fileInput.current?.click()}><Paperclip />Add photos & files</DropdownItem>
            <DropdownSub>
              <DropdownSubTrigger><FolderOpen />Add from project<ChevronRight className="ml-auto" /></DropdownSubTrigger>
              <DropdownSubContent>
                {projects.length === 0 && <DropdownItem disabled><FileText />No projects yet</DropdownItem>}
                {projects.map((p) => (
                  <DropdownItem key={p.id} onSelect={() => toast(`Browsing ${p.name}`, { description: `${p.files} files in this project` })}>
                    <span className="!size-2.5 shrink-0 rounded-sm" style={{ background: p.color }} /><span className="truncate">{p.name}</span>
                    <span className="ml-auto text-[11px] text-muted-foreground">{p.files}</span>
                  </DropdownItem>
                ))}
              </DropdownSubContent>
            </DropdownSub>

            {/* Primary tools — inline switches keep the menu open */}
            <DropdownSeparator />
            {PRIMARY_TOOLS.map((t) => (
              <DropdownToggleItem key={t.id} checked={!!tools[t.id]} onCheckedChange={() => toggle(t.id)}>
                <t.icon className={cn(tools[t.id] && "!text-accent")} />{t.label}
              </DropdownToggleItem>
            ))}
            <DropdownSub>
              <DropdownSubTrigger>
                <LayoutGrid />More tools
                {MORE_TOOLS.some((t) => tools[t.id]) && <span className="size-1.5 rounded-full bg-accent" />}
                <ChevronRight className="ml-auto" />
              </DropdownSubTrigger>
              <DropdownSubContent>
                {MORE_TOOLS.map((t) => (
                  <DropdownToggleItem key={t.id} checked={!!tools[t.id]} onCheckedChange={() => toggle(t.id)}>
                    <t.icon className={cn(tools[t.id] && "!text-accent")} />{t.label}
                  </DropdownToggleItem>
                ))}
                <DropdownSeparator />
                <DropdownItem onSelect={() => navigate("/design")}><PenTool />Open Canvas</DropdownItem>
              </DropdownSubContent>
            </DropdownSub>

            {/* Skills + MCP connections */}
            <DropdownSeparator />
            <DropdownSub>
              <DropdownSubTrigger>
                <Blocks />Skills
                <span className={cn("ml-auto rounded px-1.5 text-[11px] tabular-nums", activeSkills.length ? "bg-accent/15 text-accent" : "text-muted-foreground")}>
                  {activeSkills.length ? `${activeSkills.length} on` : enabledSkills.length}
                </span>
                <ChevronRight />
              </DropdownSubTrigger>
              <DropdownSubContent className="w-64">
                <p className="px-2.5 pb-0.5 pt-1.5 text-[11px] text-muted-foreground">Auto-loaded when relevant · switch on to force</p>
                {enabledSkills.length === 0 && <p className="px-2.5 py-2 text-xs text-muted-foreground">No skills enabled yet.</p>}
                {enabledSkills.slice(0, 6).map((k) => (
                  <DropdownToggleItem key={k.id} checked={skillSel.includes(k.id)} onCheckedChange={() => toggleSkill(k.id)}>
                    <SkillIcon category={k.category} className="!size-5 [&_svg]:!size-3" />
                    <span className="truncate">{k.name}</span>
                  </DropdownToggleItem>
                ))}
                <DropdownSeparator />
                <DropdownItem onSelect={() => setSkillUpload(true)}><Upload />Upload skill</DropdownItem>
                <DropdownItem onSelect={() => navigate("/skills?tab=browse")}>
                  <LayoutGrid />Browse skills
                  {enabledSkills.length > 6 && <span className="ml-auto text-[11px] text-muted-foreground">+{enabledSkills.length - 6}</span>}
                </DropdownItem>
              </DropdownSubContent>
            </DropdownSub>
            <DropdownSub>
              <DropdownSubTrigger>
                <Plug />Connections
                <span className={cn("ml-auto rounded px-1.5 text-[11px] tabular-nums", activeMcp.length ? "bg-accent/15 text-accent" : "text-muted-foreground")}>
                  {activeMcp.length ? `${activeMcp.length} on` : availableMcp.length}
                </span>
                <ChevronRight />
              </DropdownSubTrigger>
              <DropdownSubContent className="w-64">
                {availableMcp.length === 0 && <p className="px-2.5 py-2 text-xs text-muted-foreground">No MCP servers connected yet.</p>}
                {availableMcp.map((m) => (
                  <DropdownToggleItem key={m.id} checked={mcp.includes(m.id)} onCheckedChange={() => toggleMcp(m.id)}>
                    <McpLogo vendor={m.vendor} size="sm" />
                    <span className="truncate">{m.name}</span>
                    <span className="ml-auto shrink-0 pl-2 text-[11px] tabular-nums text-muted-foreground">{m.tools.filter((t) => t.enabled).length}</span>
                  </DropdownToggleItem>
                ))}
                {unavailableMcp > 0 && (
                  <p className="px-2.5 pb-1 pt-0.5 text-[11px] text-muted-foreground">{unavailableMcp} unavailable · check Connections</p>
                )}
                <DropdownSeparator />
                <DropdownItem onSelect={() => navigate("/connections?tab=browse")}><LayoutGrid />Browse connectors</DropdownItem>
                <DropdownItem onSelect={() => setConnectOpen(true)}><Plus />Add custom connector</DropdownItem>
                <DropdownItem onSelect={() => navigate("/connections")}><Settings2 />Manage connections</DropdownItem>
              </DropdownSubContent>
            </DropdownSub>
          </DropdownContent>
        </Dropdown>
        )}
        <input ref={fileInput} type="file" multiple hidden accept=".pdf,.txt,.docx,.csv,.json,.js,.ts,.tsx,.html,.css,.py,.md,image/*" onChange={(e) => { e.target.files && addFiles(e.target.files); e.target.value = ""; }} />
        <ModelSheet open={sendModelSheet} onOpenChange={setSendModelSheet} current={selectedModel} title="Send with…" note="Uses this model for one message only"
          onPick={(m) => submit(m)} />
        <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { e.target.files && addFiles(e.target.files); e.target.value = ""; }} />
        {isMobile && (
          <Drawer open={sheet} onOpenChange={setSheet} direction="bottom" title="Add to message">
            <div className="scroll-thin overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3" aria-label="Add to message">
              <div className="grid grid-cols-3 gap-2">
                {([["Camera", Camera, cameraInput], ["Photos", ImageIcon, imgInput], ["Files", Paperclip, fileInput]] as const).map(([label, I, ref]) => (
                  <button key={label} onClick={() => { setSheet(false); setTimeout(() => ref.current?.click(), 50); }}
                    className="flex h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl bg-muted/70 text-[13px] font-medium transition-colors active:bg-muted">
                    <I className="size-5" />{label}
                  </button>
                ))}
              </div>
              <SheetSection title="Tools">
                {TOOLS.map((t) => <SheetSwitch key={t.id} icon={<t.icon className="size-5" />} label={t.label} hint={t.hint} checked={!!tools[t.id]} onChange={() => toggle(t.id)} />)}
              </SheetSection>
              {enabledSkills.length > 0 && (
                <SheetSection title="Skills" action={<button onClick={() => { setSheet(false); navigate("/skills?tab=browse"); }} className="text-xs font-medium text-muted-foreground">Browse</button>}>
                  {enabledSkills.slice(0, 5).map((k) => <SheetSwitch key={k.id} icon={<SkillIcon category={k.category} className="!size-7" />} label={k.name} checked={skillSel.includes(k.id)} onChange={() => toggleSkill(k.id)} />)}
                </SheetSection>
              )}
              <SheetSection title="Connections" action={<button onClick={() => { setSheet(false); navigate("/connections?tab=browse"); }} className="text-xs font-medium text-muted-foreground">Browse</button>}>
                {availableMcp.map((m) => <SheetSwitch key={m.id} icon={<McpLogo vendor={m.vendor} size="sm" className="!size-7" />} label={m.name} hint={`${m.tools.filter((t) => t.enabled).length} tools`} checked={mcp.includes(m.id)} onChange={() => toggleMcp(m.id)} />)}
                <button onClick={() => { setSheet(false); setConnectOpen(true); }} className="flex h-12 w-full items-center gap-3 rounded-xl px-2 text-left text-[15px] active:bg-muted/60">
                  <span className="flex size-7 items-center justify-center rounded-lg border"><Plus className="size-4" /></span>Add custom connector
                </button>
              </SheetSection>
              {projects.length > 0 && (
                <SheetSection title="Add from project">
                  <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
                    {projects.map((p) => (
                      <button key={p.id} onClick={() => { setSheet(false); toast(`Browsing ${p.name}`, { description: `${p.files} files in this project` }); }}
                        className="flex h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm active:bg-muted">
                        <span className="size-2.5 rounded-sm" style={{ background: p.color }} />{p.name}
                      </button>
                    ))}
                  </div>
                </SheetSection>
              )}
            </div>
          </Drawer>
        )}
        <input ref={imgInput} type="file" multiple hidden accept="image/*" onChange={(e) => { e.target.files && addFiles(e.target.files); e.target.value = ""; }} />
        <CustomConnectorDialog open={connectOpen} onOpenChange={setConnectOpen} />
        <SkillUploadModal open={skillUpload} onOpenChange={setSkillUpload} />


        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Tooltip content={dictation.listening ? "Stop dictation" : "Dictate"}>
            <button aria-label={dictation.listening ? "Stop dictation" : "Voice input"} aria-pressed={dictation.listening} onClick={toggleDictation}
              className={cn("inline-flex size-9 items-center justify-center rounded-full transition-colors md:size-8",
                dictation.listening ? "bg-danger/10 text-danger" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
              {dictation.listening ? <span className="relative flex size-4 items-center justify-center"><span className="absolute size-4 animate-ping rounded-full bg-danger/30" /><Mic className="relative size-4" /></span> : <Mic className="size-4" />}
            </button>
          </Tooltip>
          {streaming ? (
            <Tooltip content="Stop generating">
              <button aria-label="Stop generating" onClick={onStop} className="inline-flex size-9 items-center justify-center rounded-full bg-foreground text-background md:size-8"><Square className="size-3 fill-current" /></button>
            </Tooltip>
          ) : (
            <Tooltip content="Send (Enter)">
              <button aria-label="Send message" onClick={() => { if (!sendPress.fired.current) submit(); }} disabled={!canSend}
                onTouchStart={sendPress.onTouchStart} onTouchMove={sendPress.onTouchMove} onTouchEnd={sendPress.onTouchEnd} onTouchCancel={sendPress.onTouchCancel} onContextMenu={sendPress.onContextMenu}
                className="inline-flex size-9 items-center justify-center rounded-full bg-foreground text-background transition-opacity disabled:opacity-25 md:size-8"><ArrowUp className="size-4" /></button>
            </Tooltip>
          )}
        </div>
      </div>
    </div>
    </>
  );
}
