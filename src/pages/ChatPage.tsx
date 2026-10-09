import { lazy, Suspense, useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  PenLine, BookOpen, ListTodo, Share2, SquarePen, MoreHorizontal, Pencil, Trash2, Archive, Download, ArrowDown, Loader2, GripVertical,
} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { services } from "@/lib/services";
import { TeynexMark } from "@/lib/format";
import { CURRENT_USER } from "@/lib/mock";

const greeting = () => { const h = new Date().getHours(); return h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };
import type { Conversation, Message, MessageVersion } from "@/lib/types";
import { MobileMenuButton } from "@/components/layout/AppShell";
import { ModelSelector } from "@/components/chat/ModelSelector";
import { ChatComposer, type ComposerSubmit, type ToolId } from "@/components/chat/ChatComposer";
import { AssistantMessage, UserMessage } from "@/components/chat/Message";
import { IconButton, Skeleton } from "@/components/ui/primitives";
import { ide, useIde, PANEL_MIN } from "@/ide/store";
import { haptic, shareContent } from "@/lib/device";
import { hasKey } from "@/lib/openrouter";
import { extractFiles, artifactTitle } from "@/ide/artifacts";
import { Dropdown, DropdownTrigger, DropdownContent, DropdownItem, DropdownSeparator, ConfirmDialog, Drawer } from "@/components/ui/overlay";
import { cn } from "@/utils/cn";

const QUICK: { icon: typeof PenLine; label: string; prompt: string }[] = [
  { icon: PenLine, label: "Write something", prompt: "Help me write a clear, thoughtful message about…" },
  { icon: BookOpen, label: "Learn a topic", prompt: "Explain a topic I want to understand in simple terms…" },
  { icon: ListTodo, label: "Make a plan", prompt: "Help me make a practical plan for…" },
];
const submitOf = (text: string, tool?: ToolId): ComposerSubmit => ({
  text, attachments: [], webSearch: tool === "web", reasoning: tool === "reason", imageGen: tool === "image", codeMode: tool === "code", dataAnalysis: tool === "data", mcpServers: [], skills: [],
});

function synthesize(c: Conversation): Message[] {
  const t = new Date(c.updatedAt);
  return [
    { id: crypto.randomUUID(), role: "user", content: c.title, createdAt: t.toISOString() },
    { id: crypto.randomUUID(), role: "assistant", model: c.model, createdAt: t.toISOString(), feedback: null,
      content: `Sure — here's an overview of **${c.title.toLowerCase()}**.\n\n1. **Context** — what problem we're solving and the constraints.\n2. **Approach** — the recommended path and why.\n3. **Next steps** — concrete actions you can take today.\n\nLet me know which part you'd like to expand on.` },
  ];
}

/** The editor for AI-created files — loaded only when a reply actually creates files. */
const IdeWorkbench = lazy(() => import("@/ide/IdeWorkbench"));

/** Opens the files an assistant reply created in the editor panel. */
async function openCreation(conversationId: string, conversationTitle: string | undefined, m: { id: string; content: string }, focus?: string, view?: "code" | "preview") {
  const files = extractFiles(m.content).filter((f) => !f.partial);
  if (!files.length) return false;
  const { openArtifact } = await import("@/ide/controller");
  return openArtifact({ id: `${conversationId}-${m.id}`, title: artifactTitle(conversationTitle), files, focus, view });
}

function PanelResizer() {
  const start = useRef<{ x: number; w: number } | null>(null);
  const clampW = (w: number) => Math.min(Math.max(PANEL_MIN, w), Math.max(PANEL_MIN, window.innerWidth - 380));
  return (
    <div role="separator" aria-orientation="vertical" aria-label="Resize editor panel" tabIndex={0}
      onPointerDown={(e: RPointerEvent<HTMLDivElement>) => { e.preventDefault(); start.current = { x: e.clientX, w: ide.get().panelWidth }; e.currentTarget.setPointerCapture?.(e.pointerId); document.body.style.userSelect = "none"; }}
      onPointerMove={(e) => { if (start.current) ide.set({ panelWidth: clampW(start.current.w - (e.clientX - start.current.x)) }); }}
      onPointerUp={(e) => { start.current = null; e.currentTarget.releasePointerCapture?.(e.pointerId); document.body.style.userSelect = ""; }}
      onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); ide.set((st) => ({ panelWidth: clampW(st.panelWidth + (e.key === "ArrowLeft" ? 40 : -40)) })); } }}
      className="group relative z-10 hidden w-3 shrink-0 cursor-col-resize lg:block">
      <span aria-hidden className="absolute left-1/2 top-1/2 flex h-8 w-3 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded text-muted-foreground/60 transition-colors group-hover:text-foreground group-focus-visible:text-foreground">
        <GripVertical className="size-3.5" />
      </span>
    </div>
  );
}

export default function ChatPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { conversations, upsertConversation, updateConversation, deleteConversation, selectedModel, setSelectedModel, mcpServers, skills } = useStore();
  const convo = conversations.find((c) => c.id === id);
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const panelOpen = useIde((st) => st.panelOpen);
  const maximized = useIde((st) => st.panelMaximized);
  const panelWidth = useIde((st) => st.panelWidth);
  const convsRef = useRef(conversations);
  convsRef.current = conversations;
  const idRef = useRef(id);
  idRef.current = id;
  const [confirmDel, setConfirmDel] = useState(false);
  const [atBottom, setAtBottom] = useState(true);
  const connected = hasKey();
  const [scrolled, setScrolled] = useState(false);
  const [chatSheet, setChatSheet] = useState(false);
  const renameChat = () => { if (!convo) return; const t = prompt("Rename conversation", convo.title); if (t?.trim()) { updateConversation(convo.id, { title: t.trim() }); toast.success("Renamed"); } };
  useEffect(() => setScrolled(false), [id]);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const tool = params.get("tool") as ToolId | null;
  const initialTools = tool ? { [tool]: true } : undefined;

  // Simulated fetch of message history for conversations we only have metadata for.
  useEffect(() => {
    if (convo && convo.messages.length === 0 && !streaming) {
      setLoading(true);
      const t = setTimeout(() => { updateConversation(convo.id, { messages: synthesize(convo) }); setLoading(false); }, 450);
      return () => clearTimeout(t);
    }
    setLoading(false);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (convo) setSelectedModel(convo.model); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  // The editor belongs to the conversation that created the files: close it when switching.
  useEffect(() => { ide.set({ panelOpen: false, panelMaximized: false }); }, [id]);
  const closeEditor = useCallback(() => ide.set({ panelOpen: false, panelMaximized: false }), []);
  const openers = useRef(new Map<string, (focus?: string, view?: "code" | "preview") => void>());
  useEffect(() => { openers.current.clear(); }, [convo?.id, convo?.title]);
  const openerFor = (m: Message) => {
    let fn = openers.current.get(m.id);
    if (!fn) {
      fn = (focus?: string, view?: "code" | "preview") => {
        const c = convsRef.current.find((x) => x.id === idRef.current);
        const msg = c?.messages.find((x) => x.id === m.id);
        if (c && msg) void openCreation(c.id, c.title, msg, focus, view);
      };
      openers.current.set(m.id, fn);
    }
    return fn;
  };


  const scrollToBottom = (smooth = true) => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  useEffect(() => { if (atBottom) scrollToBottom(false); }, [convo?.messages, atBottom]);

  const runStream = useCallback(async (cid: string, prompt: string, opts: Pick<ComposerSubmit, "webSearch" | "reasoning" | "attachments" | "model"> & { mcpServers?: string[]; skills?: string[]; context?: Message[]; prior?: MessageVersion[] }) => {
    const model = opts.model ?? selectedModel;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setStreaming(true);
    const aid = crypto.randomUUID();
    let full = "";
    const patchA = (fn: (m: Message) => Message) =>
      updateConversation(cid, (c) => ({ messages: c.messages.map((m) => (m.id === aid ? fn(m) : m)) }));
    updateConversation(cid, (c) => ({
      messages: [...c.messages, { id: aid, role: "assistant", model, content: "", createdAt: new Date().toISOString(), streaming: true, reasoningStatus: "Thinking…", feedback: null, versions: opts.prior }],
    }));
    // Streaming text is committed in ~60ms batches: re-parsing markdown for every
    // token stalls long answers, especially on phones.
    let pending = "";
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    const flush = () => {
      if (!pending) return;
      const chunk = pending;
      pending = "";
      patchA((m) => ({ ...m, content: m.content + chunk }));
    };
    try {
      const mcp = (opts.mcpServers ?? []).flatMap((id) => {
        const srv = mcpServers.find((m) => m.id === id);
        const tool = srv?.tools.find((t) => t.enabled);
        return srv && tool ? [{ id: srv.id, name: srv.name, vendor: srv.vendor, tool: tool.name }] : [];
      });
      const sk = (opts.skills ?? []).flatMap((id) => {
        const k = skills.find((x) => x.id === id && x.enabled);
        return k ? [{ slug: k.slug, name: k.name, files: k.files.length, instructions: k.instructions }] : [];
      });
      // Earlier turns, so a real model answers in the context of the conversation.
      // Built from the messages that precede this prompt (passed in by the caller), never from
      // convsRef, which lags one render behind and used to drop/duplicate turns.
      const history = (opts.context ?? []).filter((m) => m.content && !m.streaming).slice(-14)
        .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
      for await (const ev of services.chat.stream({ conversationId: cid, model, prompt, signal: ctrl.signal, ...opts, history, mcpServers: mcp, skills: sk })) {
        if (ev.type === "status") patchA((m) => ({ ...m, reasoningStatus: ev.status }));
        else if (ev.type === "tool" && ev.tool) patchA((m) => {
          const tools = m.tools ?? [];
          return { ...m, tools: tools.some((t) => t.id === ev.tool!.id) ? tools.map((t) => (t.id === ev.tool!.id ? ev.tool! : t)) : [...tools, ev.tool!] };
        });
        else if (ev.type === "citations") patchA((m) => ({ ...m, citations: ev.citations }));
        else if (ev.type === "suggestions") patchA((m) => ({ ...m, suggestions: ev.suggestions }));
        else if (ev.type === "text") {
          full += ev.text;
          pending += ev.text;
          if (!flushTimer) flushTimer = setTimeout(() => { flushTimer = null; flush(); }, 60);
        } else if (ev.type === "error") {
          flush();
          toast.error("Request failed", { description: ev.error ?? "Unknown error" });
        }
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.error("API error", { description: "The provider returned an error. Try again." });
    } finally {
      if (flushTimer) clearTimeout(flushTimer);
      flush();
      patchA((m) => {
        const content = m.content || "_Generation stopped._";
        const done: MessageVersion = { content, tools: m.tools, citations: m.citations, model: m.model, createdAt: m.createdAt };
        const versions = m.versions?.length ? [...m.versions, done] : undefined;
        return { ...m, streaming: false, reasoningStatus: null, content, versions, versionIndex: versions ? versions.length - 1 : undefined };
      });
      updateConversation(cid, { updatedAt: new Date().toISOString() });
      setStreaming(false);
      abortRef.current = null;
      // When the reply created files, open them in the editor (desktop only; on phones the file rows open it).
      const desktop = typeof window.matchMedia === "function" && window.matchMedia("(min-width: 1024px)").matches;
      if (!ctrl.signal.aborted && desktop && idRef.current === cid && extractFiles(full).some((f) => !f.partial)) {
        void openCreation(cid, convsRef.current.find((c) => c.id === cid)?.title, { id: aid, content: full });
      }
    }
  }, [selectedModel, updateConversation, mcpServers, skills]);

  const onSubmit = (s: ComposerSubmit) => {
    const { projectId = null, ...request } = s;
    let cid = id;
    const userMsg: Message = { id: crypto.randomUUID(), role: "user", content: s.text, attachments: s.attachments, createdAt: new Date().toISOString() };
    if (!cid || !convo) {
      cid = crypto.randomUUID().slice(0, 8);
      upsertConversation({ id: cid, title: s.text.slice(0, 48) || "New conversation", model: selectedModel, projectId, updatedAt: new Date().toISOString(), messages: [userMsg] });
      navigate(`/chat/${cid}`);
    } else {
      updateConversation(cid, (c) => ({ projectId, messages: [...c.messages, userMsg] }));
    }
    if (params.get("tool")) setParams({});
    setAtBottom(true);
    runStream(cid, s.text, { ...request, context: convo?.messages ?? [] });
  };

  /** Regenerates an answer, keeping the previous one as a version (like ChatGPT's ‹ 1 / 2 ›). */
  const regenerate = (mid: string) => {
    if (!convo || streaming) return;
    const idx = convo.messages.findIndex((m) => m.id === mid);
    const old = convo.messages[idx];
    const prevUser = [...convo.messages.slice(0, idx)].reverse().find((m) => m.role === "user");
    const prior: MessageVersion[] = old.versions?.length
      ? old.versions
      : [{ content: old.content, tools: old.tools, citations: old.citations, model: old.model, createdAt: old.createdAt }];
    updateConversation(convo.id, { messages: convo.messages.slice(0, idx) });
    setAtBottom(true);
    const before = convo.messages.slice(0, idx);
    const ui = prevUser ? before.lastIndexOf(prevUser) : -1;
    runStream(convo.id, prevUser?.content ?? "", { webSearch: false, reasoning: false, attachments: prevUser?.attachments ?? [], context: ui >= 0 ? before.slice(0, ui) : before, prior });
  };
  const showVersion = (mid: string, i: number) => {
    if (!convo) return;
    updateConversation(convo.id, (c) => ({
      messages: c.messages.map((m) => {
        const v = m.id === mid ? m.versions?.[i] : undefined;
        return v ? { ...m, content: v.content, tools: v.tools, citations: v.citations, model: v.model, versionIndex: i } : m;
      }),
    }));
  };
  const lastUserId = convo ? [...convo.messages].reverse().find((m) => m.role === "user")?.id : undefined;
  const [editTick, setEditTick] = useState<{ id: string; n: number } | null>(null);
  const editLast = () => { if (lastUserId && !streaming) setEditTick((t) => ({ id: lastUserId, n: (t?.n ?? 0) + 1 })); };
  const editUser = (mid: string, content: string) => {
    if (!convo || streaming) return;
    const idx = convo.messages.findIndex((m) => m.id === mid);
    updateConversation(convo.id, { messages: [...convo.messages.slice(0, idx), { ...convo.messages[idx], content }] });
    runStream(convo.id, content, { webSearch: false, reasoning: false, attachments: convo.messages[idx].attachments ?? [], context: convo.messages.slice(0, idx) });
  };

  const messages = convo?.messages ?? [];
  const empty = !convo;

  return (
    <>
      <div className="flex h-full min-h-0">
        <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col", panelOpen && maximized && "lg:hidden")}>
          <header className={cn("relative flex h-14 shrink-0 items-center gap-1 border-b px-1.5 transition-colors md:h-12 md:px-3", scrolled ? "border-border" : "border-transparent")}>
            <MobileMenuButton />
            {/* phones: model name is the centred title; desktop: picker on the left */}
            <div className="absolute left-1/2 max-w-[60%] -translate-x-1/2 md:static md:max-w-none md:translate-x-0"><ModelSelector variant="title" /></div>
            {convo && (
              <span className="ml-1 hidden min-w-0 items-center gap-2 text-[13px] lg:flex">
                <span aria-hidden className="text-border">/</span>
                <span className="truncate font-medium text-foreground/80" title={convo.title}>{convo.title}</span>
              </span>
            )}
            <div className="ml-auto flex items-center gap-0.5">
              {convo && (
                <>
                  <IconButton label="Share" className="hidden md:inline-flex" onClick={() => void shareContent({ title: convo.title, url: location.href })}><Share2 /></IconButton>
                  <Dropdown>
                    <DropdownTrigger asChild><IconButton label="More" tooltip={false} className="hidden md:inline-flex"><MoreHorizontal /></IconButton></DropdownTrigger>
                    <DropdownContent>
                      <DropdownItem onSelect={renameChat}><Pencil />Rename</DropdownItem>
                      <DropdownItem onSelect={() => toast.success("Exported as Markdown")}><Download />Export</DropdownItem>
                      <DropdownItem onSelect={() => { updateConversation(convo.id, { archived: true }); toast.success("Archived"); navigate("/chat"); }}><Archive />Archive</DropdownItem>
                      <DropdownSeparator />
                      <DropdownItem danger onSelect={() => setConfirmDel(true)}><Trash2 />Delete</DropdownItem>
                    </DropdownContent>
                  </Dropdown>
                  <IconButton label="Chat options" tooltip={false} className="size-10 md:hidden [&_svg]:size-5" onClick={() => setChatSheet(true)}><MoreHorizontal /></IconButton>
                </>
              )}
              <IconButton label="New chat" tooltip={false} className="size-10 md:hidden [&_svg]:size-5" onClick={() => { haptic(); navigate("/chat"); }}><SquarePen /></IconButton>
            </div>
          </header>
          {convo && (
            <Drawer open={chatSheet} onOpenChange={setChatSheet} direction="bottom" title="Chat options">
              <div className="px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
                <p className="truncate px-3 pb-2 text-center text-[15px] font-semibold">{convo.title}</p>
                {([
                  [Share2, "Share", () => void shareContent({ title: convo.title, url: location.href })],
                  [Pencil, "Rename", renameChat],
                  [Download, "Export", () => toast.success("Exported as Markdown")],
                  [Archive, "Archive", () => { updateConversation(convo.id, { archived: true }); toast.success("Archived"); navigate("/chat"); }],
                  [Trash2, "Delete", () => setConfirmDel(true)],
                ] as const).map(([I, label, run]) => (
                  <button key={label} onClick={() => { setChatSheet(false); setTimeout(run, 120); }}
                    className={cn("flex h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] active:bg-muted", label === "Delete" && "text-danger")}>
                    <I className="size-5 opacity-80" />{label}
                  </button>
                ))}
              </div>
            </Drawer>
          )}

          {empty ? (
            // Phones: greeting fills the space, suggestions + input sit at the bottom (thumb reach).
            // Desktop: everything centred, input above the suggestions.
            <div className="scroll-thin flex min-h-0 flex-1 flex-col overflow-y-auto px-3 md:items-center md:justify-center md:px-4 md:pb-6">
              <div className="mx-auto flex w-full max-w-3xl flex-1 animate-slide-up flex-col md:flex-none">
                <div className="flex flex-1 flex-col items-center justify-center px-2 py-8 text-center md:mb-8 md:flex-none md:py-0">
                  <TeynexMark className="mb-4 size-9 md:mb-5 md:size-10" />
                  <h1 className="text-balance text-[26px] font-semibold leading-tight tracking-[-0.02em] md:text-[30px]">{greeting()}, {CURRENT_USER.name.split(" ")[0]}</h1>
                  <p className="mt-1.5 text-[15px] text-muted-foreground md:mt-2">How can I help you today?</p>
                </div>
                {id && (
                  <div className="mb-3 rounded-lg border border-dashed px-3 py-2 text-center text-xs text-muted-foreground">This conversation no longer exists. Start a new one below.</div>
                )}
                <div className="order-last pb-[max(0.75rem,env(safe-area-inset-bottom))] md:order-none md:pb-0">
                  <ChatComposer onSubmit={onSubmit} streaming={streaming} autoFocus initialTools={initialTools} initialProjectId={null} />
                </div>
                <div className="mb-2.5 grid grid-cols-2 gap-2 md:mb-0 md:mt-5 md:grid-cols-4">
                  {QUICK.map((q) => (
                    <button key={q.label} onClick={() => onSubmit(submitOf(q.prompt))}
                      className="group/chip flex h-11 min-w-0 items-center justify-center gap-2 rounded-2xl border bg-background px-3 text-left text-sm text-foreground/80 transition-all active:scale-[0.98] active:bg-muted md:h-9 md:rounded-full md:text-[13px] md:text-foreground/75 md:hover:-translate-y-px md:hover:border-ring/60 md:hover:text-foreground md:hover:shadow-sm">
                      <q.icon className="size-4 shrink-0 text-muted-foreground transition-colors group-hover/chip:text-foreground" /><span className="truncate">{q.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div ref={scrollRef} onScroll={(e) => { const el = e.currentTarget; setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 80); setScrolled(el.scrollTop > 4); }} className="scroll-thin relative min-h-0 flex-1 overflow-y-auto">
                <div className="mx-auto w-full max-w-3xl space-y-10 px-4 pb-10 pt-6" role="log" aria-live="polite" aria-busy={streaming}>
                  {loading ? (
                    <div className="space-y-8" aria-label="Loading conversation">
                      <div className="flex justify-end"><Skeleton className="h-10 w-2/3 rounded-2xl" /></div>
                      <div className="flex gap-3"><Skeleton className="size-7" /><div className="flex-1 space-y-2"><Skeleton className="h-3 w-24" /><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-11/12" /><Skeleton className="h-3 w-3/5" /></div></div>
                    </div>
                  ) : messages.map((m, i) => (
                    <div key={m.id} className="animate-slide-up [contain-intrinsic-size:auto_160px] [content-visibility:auto]">
                      {m.role === "user"
                        ? <UserMessage message={m} onEdit={(c) => editUser(m.id, c)} editRequest={editTick?.id === m.id ? editTick.n : undefined} />
                        : <AssistantMessage message={m} isLast={i === messages.length - 1} onOpenArtifact={openerFor(m)} onRegenerate={() => regenerate(m.id)}
                            onVersion={(v) => showVersion(m.id, v)} onSuggestion={i === messages.length - 1 && !streaming ? (q) => onSubmit(submitOf(q)) : undefined} onFeedback={(f) => updateConversation(convo!.id, (c) => ({ messages: c.messages.map((x) => (x.id === m.id ? { ...x, feedback: f } : x)) }))} />}
                    </div>
                  ))}
                </div>
              </div>
              <div className="relative shrink-0 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-4 md:pb-3">
                {!atBottom && (
                  <button onClick={() => scrollToBottom()} aria-label="Scroll to bottom" className="absolute -top-12 left-1/2 flex size-8 -translate-x-1/2 animate-fade-in items-center justify-center rounded-full border bg-background shadow-[0_4px_16px_-4px_rgba(0,0,0,.15)] transition-colors hover:bg-muted"><ArrowDown className="size-4" /></button>
                )}
                <div className="mx-auto max-w-3xl">
                  <ChatComposer onSubmit={onSubmit} onStop={() => abortRef.current?.abort()} streaming={streaming} onEditLast={editLast} placeholder="Message TEYNEX" initialProjectId={convo?.projectId ?? null} />
                  <p className="mt-1.5 hidden text-center text-[11px] text-muted-foreground sm:block">
                    {connected ? "TEYNEX can make mistakes. Verify important information." : (
                      <>Demo answers · <button onClick={() => navigate("/settings/providers")} className="font-medium text-foreground underline decoration-border underline-offset-2 hover:decoration-foreground">Connect OpenRouter</button> for real models</>
                    )}{" · "}<kbd className="font-mono">Shift+Enter</kbd> for newline
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
        {panelOpen && (
          <>
            {!maximized && <PanelResizer />}
            {/* The editor opens as its own window on the right side of the chat. */}
            <section aria-label="Generated files"
              style={{ ["--panel-w" as string]: `${panelWidth}px` }}
              className={cn("fixed inset-0 z-40 flex min-h-0 bg-background lg:static lg:z-auto lg:animate-slide-up lg:bg-transparent lg:py-2 lg:pr-2", maximized ? "lg:flex-1 lg:pl-2" : "lg:w-[min(var(--panel-w),calc(100%-380px))] lg:shrink-0")}>
              <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden bg-background lg:rounded-xl lg:border lg:shadow-[0_8px_30px_-12px_rgba(0,0,0,.18)]">
                <Suspense fallback={<div className="flex flex-1 items-center justify-center gap-2 text-xs text-muted-foreground"><Loader2 className="size-4 animate-spin" />Loading editor…</div>}>
                  <IdeWorkbench onClose={closeEditor} />
                </Suspense>
              </div>
            </section>
          </>
        )}
      </div>
      {convo && <ConfirmDialog open={confirmDel} onOpenChange={setConfirmDel} title="Delete conversation?" description="This conversation will be permanently removed." onConfirm={() => { deleteConversation(convo.id); toast.success("Conversation deleted"); navigate("/chat"); }} />}
    </>
  );
}
