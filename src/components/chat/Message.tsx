import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import {
  Brain, Check, ChevronLeft, ChevronRight, CornerDownRight, Code2, Copy, Eye, FileCode2, FileText, FlaskConical, Globe, Image as ImageIcon, Loader2,
  MoreHorizontal, Square, Pencil, RefreshCw, Share2, ThumbsDown, ThumbsUp, BookOpen, XCircle, Clock, BarChart3, Volume2, Flag, FileSpreadsheet, Blocks,
} from "lucide-react";
import { toast } from "sonner";
import type { Attachment, Citation, Message, ToolCall } from "@/lib/types";
import { useStore } from "@/lib/store";
import { ModelIcon, fmtBytes } from "@/lib/format";
import { IconButton, Button, Textarea } from "@/components/ui/primitives";
import { Dropdown, DropdownTrigger, DropdownContent, DropdownItem, DropdownSeparator, Modal, Drawer } from "@/components/ui/overlay";
import { haptic, shareContent, speak, useLongPress, useSpeaking } from "@/lib/device";
import { Markdown, ArtifactContext, type ArtifactCtx } from "./Markdown";
import { extractFiles, type ArtifactFile } from "@/ide/artifacts";
import { cn } from "@/utils/cn";

/* ------------------------------ Attachments ------------------------------ */
const attIcon = { image: ImageIcon, pdf: FileText, code: FileCode2, doc: FileText, data: FileSpreadsheet };
/** Long pasted text kept as an attachment (like ChatGPT / Claude); click to read it. */
export function PastedTextCard({ att, onRemove, onInsert }: { att: Attachment; onRemove?: () => void; onInsert?: () => void }) {
  const [open, setOpen] = useState(false);
  const text = att.text ?? "";
  const lines = text.split("\n").length;
  return (
    <>
      <div className="group/att relative flex h-[68px] w-[176px] shrink-0 flex-col rounded-xl border bg-background p-2.5 text-left transition-colors hover:border-ring/60">
        <button onClick={() => setOpen(true)} className="absolute inset-0 rounded-xl" aria-label={`View pasted text (${lines} lines)`} />
        <p className="line-clamp-2 break-all font-mono text-[10.5px] leading-snug text-muted-foreground">{text.slice(0, 160)}</p>
        <p className="mt-auto flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground/80"><FileText className="size-3" />Pasted · {lines} lines</p>
        {onRemove && (
          <button onClick={onRemove} aria-label="Remove pasted text" className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full border bg-background text-muted-foreground opacity-0 shadow-sm transition-opacity hover:text-foreground focus:opacity-100 group-hover/att:opacity-100 touch:opacity-100">
            <XCircle className="size-3.5" />
          </button>
        )}
      </div>
      <Modal open={open} onOpenChange={setOpen} size="lg" title="Pasted text" description={`${lines.toLocaleString()} lines · ${text.length.toLocaleString()} characters`}
        footer={<>
          {onInsert && <Button size="sm" variant="outline" onClick={() => { setOpen(false); onInsert(); }}>Insert into message</Button>}
          <Button size="sm" variant="outline" icon={<Copy />} onClick={() => { navigator.clipboard?.writeText(text); toast.success("Copied to clipboard"); }}>Copy</Button>
          <Button size="sm" onClick={() => setOpen(false)}>Done</Button>
        </>}>
        <pre className="scroll-thin max-h-[55vh] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-muted/50 p-3 font-mono text-xs leading-relaxed">{text}</pre>
      </Modal>
    </>
  );
}

export function AttachmentPreview({ att, onRemove, progress }: { att: Attachment; onRemove?: () => void; progress?: number }) {
  if (att.text !== undefined) return <PastedTextCard att={att} onRemove={onRemove} />;
  const I = attIcon[att.type];
  return (
    <div className="group/att relative flex h-11 max-w-[220px] items-center gap-2 overflow-hidden rounded-lg border bg-background pl-1.5 pr-3">
      {att.type === "image" && att.url ? (
        <img src={att.url} alt="" className="size-8 shrink-0 rounded-md object-cover" />
      ) : (
        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md", att.type === "pdf" ? "bg-danger/10 text-danger" : att.type === "code" ? "bg-accent/10 text-accent" : "bg-muted text-muted-foreground")}>
          <I className="size-4" />
        </span>
      )}
      <div className="min-w-0">
        <p className="truncate text-xs font-medium">{att.name}</p>
        <p className="text-[10px] uppercase text-muted-foreground">{progress !== undefined && progress < 100 ? `Uploading ${progress}%` : `${att.type} · ${fmtBytes(att.size)}`}</p>
      </div>
      {progress !== undefined && progress < 100 && <div className="absolute inset-x-0 bottom-0 h-0.5 bg-muted"><div className="h-full bg-accent transition-all" style={{ width: `${progress}%` }} /></div>}
      {onRemove && (
        <button onClick={onRemove} aria-label={`Remove ${att.name}`} className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-foreground text-background opacity-0 transition-opacity group-hover/att:opacity-100 focus:opacity-100 touch:opacity-100">
          <XCircle className="size-4" />
        </button>
      )}
    </div>
  );
}

/* ------------------------------- Tool calls ------------------------------- */
const toolIcon = { search: Globe, read: BookOpen, code: Code2, test: FlaskConical, think: Brain, image: ImageIcon, analyze: BarChart3, skill: Blocks };
const fmtDur = (ms?: number) => (ms === undefined ? "" : ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`);

/** One step of the tool timeline: status node on a vertical rail, expandable output. */
export function ToolCallCard({ tool, last = true }: { tool: ToolCall; last?: boolean }) {
  const [open, setOpen] = useState(false);
  const I = toolIcon[tool.kind];
  const expandable = !!tool.output?.length || !!tool.detail;
  const running = tool.status === "running";
  return (
    <li className="relative flex gap-3">
      {!last && <span aria-hidden className="absolute bottom-0 left-[11px] top-6 w-px bg-border" />}
      <span className={cn(
        "relative z-[1] mt-0.5 flex size-[23px] shrink-0 items-center justify-center rounded-full border bg-background",
        tool.status === "failed" ? "border-danger/40 text-danger" : running ? "border-foreground/30 text-foreground" : "text-muted-foreground",
      )}>
        {running ? <Loader2 className="size-3 animate-spin" /> : tool.status === "failed" ? <XCircle className="size-3" /> : tool.status === "queued" ? <Clock className="size-3" /> : <I className="size-3" />}
      </span>
      <div className="min-w-0 flex-1 pb-3">
        <button
          onClick={() => expandable && setOpen(!open)} aria-expanded={expandable ? open : undefined} disabled={!expandable}
          className={cn("group/step flex min-h-6 w-full items-center gap-2 text-left text-[13px] disabled:cursor-default", expandable && "cursor-pointer")}
        >
          <span className={cn("truncate font-medium", running ? "animate-shimmer bg-gradient-to-r from-muted-foreground via-foreground to-muted-foreground bg-[length:200%_100%] bg-clip-text text-transparent" : "text-foreground/90")}>{tool.title}</span>
          {tool.detail && !open && <span className="hidden min-w-0 truncate text-muted-foreground sm:inline">{tool.detail}</span>}
          <span className="ml-auto flex shrink-0 items-center gap-1.5 text-[11px] tabular-nums text-muted-foreground">
            {tool.status === "completed" && <Check className="size-3 text-success" aria-label="Completed" />}
            {fmtDur(tool.durationMs)}
            {expandable && <ChevronRight className={cn("size-3.5 opacity-60 transition-transform group-hover/step:opacity-100", open && "rotate-90")} />}
          </span>
        </button>
        {open && (
          <div className="mt-1.5 animate-fade-in space-y-0.5 rounded-lg bg-muted/50 px-3 py-2 font-mono text-[11.5px] leading-relaxed text-muted-foreground">
            {tool.detail && <p className="text-foreground/80">{tool.detail}</p>}
            {tool.output?.map((o, i) => <p key={i} className="truncate">{o}</p>)}
          </div>
        )}
      </div>
    </li>
  );
}

export function ToolTimeline({ tools }: { tools: ToolCall[] }) {
  const running = tools.some((t) => t.status === "running" || t.status === "queued");
  const [open, setOpen] = useState(running);
  const failed = tools.some((t) => t.status === "failed");
  const total = tools.reduce((a, t) => a + (t.durationMs ?? 0), 0);
  const show = running || open;
  return (
    <div className="text-[13px]">
      {!running && (
        <button onClick={() => setOpen(!open)} aria-expanded={open}
          className="group/tl -ml-1 flex items-center gap-2 rounded-md px-1 py-0.5 text-muted-foreground transition-colors hover:text-foreground">
          <span className="flex -space-x-1" aria-hidden>
            {tools.slice(0, 4).map((t) => { const I = toolIcon[t.kind]; return <span key={t.id} className="flex size-5 items-center justify-center rounded-full border bg-background"><I className="size-2.5" /></span>; })}
          </span>
          <span>{failed ? "Finished with errors" : "Worked"} · {tools.length} step{tools.length > 1 ? "s" : ""} · <span className="tabular-nums">{fmtDur(total)}</span></span>
          <ChevronRight className={cn("size-3.5 transition-transform", open && "rotate-90")} />
        </button>
      )}
      {show && (
        <ol className={cn("animate-fade-in", !running && "mt-2.5")} aria-label="Steps">
          {tools.map((t, i) => <ToolCallCard key={t.id} tool={t} last={i === tools.length - 1} />)}
        </ol>
      )}
    </div>
  );
}

/** Short status only — never exposes private chain-of-thought. */
export function ReasoningBlock({ status }: { status: string }) {
  return (
    <div className="flex items-center gap-2 text-[13px] text-muted-foreground" role="status" aria-live="polite">
      <span className="relative flex size-4 items-center justify-center">
        <span className="absolute size-4 animate-ping rounded-full bg-accent/20" />
        <Brain className="relative size-3.5 text-accent" />
      </span>
      <span className="bg-gradient-to-r from-muted-foreground via-foreground to-muted-foreground bg-[length:200%_100%] bg-clip-text text-transparent animate-shimmer">{status}</span>
    </div>
  );
}

export function SourceCitations({ citations }: { citations: Citation[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {citations.map((c) => (
        <a key={c.id} id={`cite-${c.id}`} href={c.url} target="_blank" rel="noreferrer"
          className="group/src flex max-w-[260px] items-center gap-2 rounded-full border bg-background py-1 pl-1 pr-3 text-xs transition-colors hover:border-ring/60 hover:bg-muted/50">
          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold uppercase text-foreground/70">{c.domain[0]}</span>
          <span className="truncate font-medium">{c.title}</span>
          <span className="shrink-0 text-muted-foreground">{c.domain.replace(/^www\./, "")}</span>
          <span className="shrink-0 font-mono text-[10px] text-muted-foreground/70">[{c.id}]</span>
        </a>
      ))}
    </div>
  );
}

/* -------------------------------- Creations -------------------------------- */
/** Summary of the files a reply created, with Code / Preview entry points (opens the right-side window). */
function CreationCard({ files, onOpen }: { files: ArtifactFile[]; onOpen: (focus?: string, view?: "code" | "preview") => void }) {
  const html = files.find((f) => /\.html?$/i.test(f.path));
  const title = (html && /<title>([^<]{1,80})<\/title>/i.exec(html.content)?.[1]?.trim()) || (files.length === 1 ? files[0].path : "Generated project");
  const names = files.map((f) => f.path.split("/").pop()).slice(0, 3).join(", ") + (files.length > 3 ? ` +${files.length - 3}` : "");
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card p-2.5 pl-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted"><Code2 className="size-4" /></span>
      <button onClick={() => onOpen(undefined, "code")} className="min-w-0 flex-1 text-left">
        <p className="truncate text-[13px] font-medium">{title}</p>
        <p className="truncate text-xs text-muted-foreground">{files.length} file{files.length > 1 ? "s" : ""} · {names}</p>
      </button>
      <Button size="sm" variant="outline" icon={<Code2 />} onClick={() => onOpen(undefined, "code")}>Code</Button>
      {html && <Button size="sm" icon={<Eye />} onClick={() => onOpen(undefined, "preview")}>Preview</Button>}
    </div>
  );
}

/* -------------------------------- Messages -------------------------------- */
const fmtTime = (iso: string) => { try { return format(new Date(iso), "HH:mm"); } catch { return ""; } };
export function UserMessage({ message, onEdit, editRequest }: { message: Message; onEdit: (content: string) => void; editRequest?: number }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const [sheet, setSheet] = useState(false);
  // ↑ in an empty composer edits the last message (ChatGPT convention).
  useEffect(() => { if (editRequest) { setDraft(message.content); setEditing(true); } }, [editRequest]); // eslint-disable-line react-hooks/exhaustive-deps
  // Phones: long-press your own bubble for Copy / Edit (ChatGPT). Answers keep native text selection.
  const { fired: _fired, ...press } = useLongPress(() => setSheet(true));
  return (
    <div className="group/msg flex flex-col items-end gap-1">
      {message.attachments?.length ? <div className="flex flex-wrap justify-end gap-1.5">{message.attachments.map((a) => <AttachmentPreview key={a.id} att={a} />)}</div> : null}
      {editing ? (
        <div className="w-full max-w-[85%] space-y-2 rounded-xl border bg-card p-2">
          <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} className="border-0 focus:ring-0" autoFocus aria-label="Edit message"
            onFocus={(e) => { const el = e.currentTarget; el.setSelectionRange(el.value.length, el.value.length); }}
            onKeyDown={(e) => {
              if (e.key === "Escape") { e.preventDefault(); setEditing(false); setDraft(message.content); }
              else if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && draft.trim()) { e.preventDefault(); setEditing(false); onEdit(draft); }
            }} />
          <div className="flex justify-end gap-1.5">
            <Button size="sm" variant="ghost" onClick={() => { setEditing(false); setDraft(message.content); }}>Cancel</Button>
            <Button size="sm" onClick={() => { setEditing(false); onEdit(draft); }}>Save & resend</Button>
          </div>
        </div>
      ) : (
        <div {...press} className="max-w-[85%] whitespace-pre-wrap break-words rounded-[20px] rounded-br-md bg-muted px-4 py-2.5 text-[15px] leading-relaxed text-foreground transition-transform touch:select-none touch:[-webkit-touch-callout:none] touch:active:scale-[0.98] sm:max-w-[75%]">{message.content}</div>
      )}
      {!editing && (
        <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover/msg:opacity-100 focus-within:opacity-100 touch:hidden">
          <time dateTime={message.createdAt} className="mr-1.5 text-[11px] tabular-nums text-muted-foreground">{fmtTime(message.createdAt)}</time>
          <IconButton size="xs" label="Edit message" onClick={() => setEditing(true)}><Pencil /></IconButton>
          <IconButton size="xs" label="Copy message" onClick={() => { navigator.clipboard?.writeText(message.content); toast.success("Copied to clipboard"); }}><Copy /></IconButton>
        </div>
      )}
      <Drawer open={sheet} onOpenChange={setSheet} direction="bottom" title="Message options">
        <div className="px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
          <p className="line-clamp-3 px-3 pb-3 text-center text-[13px] text-muted-foreground">{message.content}</p>
          {([
            [Copy, "Copy", () => { navigator.clipboard?.writeText(message.content); toast.success("Copied to clipboard"); }],
            [Pencil, "Edit", () => { setDraft(message.content); setEditing(true); }],
            [Share2, "Share", () => void shareContent({ text: message.content })],
          ] as const).map(([I, label, run]) => (
            <button key={label} onClick={() => { setSheet(false); setTimeout(run, 120); }} className="flex h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] active:bg-muted">
              <I className="size-5 opacity-80" />{label}
            </button>
          ))}
          <p className="pt-1 text-center text-[11px] tabular-nums text-muted-foreground">{fmtTime(message.createdAt)}</p>
        </div>
      </Drawer>
    </div>
  );
}

/** Markdown → readable plain text for "Copy". */
const toPlain = (md: string) => md.replace(/```\w*\n?/g, "").replace(/`([^`]+)`/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\[(\d+)\]/g, "").replace(/^#{1,6}\s+/gm, "").trim();

export function MessageActions({ message, onRegenerate, onFeedback }: { message: Message; onRegenerate: () => void; onFeedback: (f: "up" | "down" | null) => void }) {
  const [copied, setCopied] = useState(false);
  const speaking = useSpeaking(message.id);
  const copy = (text: string) => { navigator.clipboard?.writeText(text); haptic(); setCopied(true); setTimeout(() => setCopied(false), 1400); };
  // Touch: 36px targets (ChatGPT keeps these actions visible under each answer).
  const tb = "touch:size-9 touch:[&_svg]:size-[18px]";
  return (
    <div className="-ml-1.5 flex items-center gap-0.5" role="toolbar" aria-label="Message actions">
      <IconButton size="xs" className={tb} label={copied ? "Copied" : "Copy"} onClick={() => copy(toPlain(message.content))}>
        {copied ? <Check className="text-success" /> : <Copy />}
      </IconButton>
      <IconButton size="xs" className={cn(tb, speaking && "text-foreground")} label={speaking ? "Stop reading" : "Read aloud"} aria-pressed={speaking} onClick={() => speak(message.id, message.content)}>
        {speaking ? <Square className="fill-current !size-3" /> : <Volume2 />}
      </IconButton>
      <IconButton size="xs" className={tb} label="Regenerate" onClick={onRegenerate}><RefreshCw /></IconButton>
      <span aria-hidden className="mx-1 h-3.5 w-px bg-border touch:hidden" />
      <IconButton size="xs" label="Good response" aria-pressed={message.feedback === "up"} className={cn(tb, message.feedback === "up" && "text-foreground [&_svg]:fill-current")} onClick={() => { haptic(); onFeedback(message.feedback === "up" ? null : "up"); if (message.feedback !== "up") toast("Thanks for the feedback"); }}><ThumbsUp /></IconButton>
      <IconButton size="xs" label="Bad response" aria-pressed={message.feedback === "down"} className={cn(tb, message.feedback === "down" && "text-foreground [&_svg]:fill-current")} onClick={() => { haptic(); onFeedback(message.feedback === "down" ? null : "down"); }}><ThumbsDown /></IconButton>
      <span aria-hidden className="mx-1 h-3.5 w-px bg-border touch:hidden" />
      <IconButton size="xs" className={cn(tb, "touch:hidden")} label="Share" onClick={() => void shareContent({ text: toPlain(message.content) })}><Share2 /></IconButton>
      <Dropdown>
        <DropdownTrigger asChild><IconButton size="xs" className={tb} label="More" tooltip={false}><MoreHorizontal /></IconButton></DropdownTrigger>
        <DropdownContent align="start">
          <DropdownItem onSelect={() => void shareContent({ text: toPlain(message.content) })}><Share2 />Share</DropdownItem>
          <DropdownItem onSelect={() => { navigator.clipboard?.writeText(message.content); toast.success("Copied as Markdown"); }}><FileText />Copy as Markdown</DropdownItem>
          <DropdownSeparator />
          <DropdownItem onSelect={() => toast("Report submitted", { description: "Thanks — this helps improve TEYNEX." })}><Flag />Report</DropdownItem>
        </DropdownContent>
      </Dropdown>
    </div>
  );
}

function VersionNav({ index, total, onChange }: { index: number; total: number; onChange: (i: number) => void }) {
  return (
    <div className="flex items-center text-xs text-muted-foreground" role="group" aria-label="Response versions">
      <IconButton size="xs" label="Previous response" disabled={index === 0} onClick={() => onChange(index - 1)}><ChevronLeft /></IconButton>
      <span className="min-w-[2.5rem] text-center tabular-nums" aria-live="polite">{index + 1} / {total}</span>
      <IconButton size="xs" label="Next response" disabled={index === total - 1} onClick={() => onChange(index + 1)}><ChevronRight /></IconButton>
    </div>
  );
}

function FollowUps({ items, onPick }: { items: string[]; onPick: (q: string) => void }) {
  return (
    <div className="animate-fade-in pt-1" aria-label="Suggested follow-ups">
      <p className="mb-1.5 text-xs font-medium text-muted-foreground">Follow up</p>
      <div className="flex flex-col items-start gap-1">
        {items.map((q) => (
          <button key={q} onClick={() => onPick(q)}
            className="group/fu flex max-w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13.5px] text-foreground/80 transition-colors hover:bg-muted hover:text-foreground">
            <CornerDownRight className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover/fu:text-foreground" />
            <span className="truncate">{q}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function AssistantMessage({ message, onRegenerate, onFeedback, isLast, onOpenArtifact, onVersion, onSuggestion }: {
  message: Message; onRegenerate: () => void; onFeedback: (f: "up" | "down" | null) => void; isLast?: boolean;
  onVersion?: (index: number) => void;
  /** Present only on the latest answer: sends a suggested follow-up. */
  onSuggestion?: (q: string) => void;
  /** Provided by the chat page: opens the files this reply created in the editor panel. */
  onOpenArtifact?: (focus?: string, view?: "code" | "preview") => void;
}) {
  const { models } = useStore();
  const files = useMemo(() => (onOpenArtifact ? extractFiles(message.content) : []), [message.content, onOpenArtifact]);
  const artifact = useMemo<ArtifactCtx | null>(
    () => (files.length && onOpenArtifact ? { files, streaming: !!message.streaming, open: (p) => onOpenArtifact(p) } : null),
    [files, message.streaming, onOpenArtifact],
  );
  const model = models.find((m) => m.id === message.model);
  return (
    <div className="group/msg flex gap-3.5">
      <span className="mt-0.5 hidden size-7 shrink-0 items-center justify-center rounded-full border bg-background text-foreground shadow-[0_1px_2px_rgba(0,0,0,.05)] sm:flex">
        <ModelIcon id={message.model ?? "teynex"} className="size-3.5" />
      </span>
      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex h-7 items-center gap-2 text-xs">
          <span className="font-semibold text-foreground">{model?.name ?? "TEYNEX"}</span>
          <time dateTime={message.createdAt} className="tabular-nums text-muted-foreground opacity-0 transition-opacity group-hover/msg:opacity-100 touch:opacity-100">{fmtTime(message.createdAt)}</time>
        </div>
        {message.tools?.length ? <ToolTimeline tools={message.tools} /> : null}
        {message.reasoningStatus && <ReasoningBlock status={message.reasoningStatus} />}
        {message.content && (
          <ArtifactContext.Provider value={artifact}>
            <Markdown content={message.content} streaming={message.streaming} />
          </ArtifactContext.Provider>
        )}
        {artifact && !message.streaming && onOpenArtifact && <CreationCard files={files} onOpen={onOpenArtifact} />}
        {message.citations?.length && !message.streaming ? <SourceCitations citations={message.citations} /> : null}
        {!message.streaming && message.content && (
          <div className={cn("transition-opacity", !isLast && "opacity-0 group-hover/msg:opacity-100 focus-within:opacity-100 touch:opacity-100")}>
            <div className="flex flex-wrap items-center gap-x-1">
              {message.versions && message.versions.length > 1 && onVersion && (
                <><VersionNav index={message.versionIndex ?? message.versions.length - 1} total={message.versions.length} onChange={onVersion} /><span aria-hidden className="mx-1 h-3.5 w-px bg-border" /></>
              )}
              <MessageActions message={message} onRegenerate={onRegenerate} onFeedback={onFeedback} />
            </div>
          </div>
        )}
        {onSuggestion && !message.streaming && message.suggestions?.length ? <FollowUps items={message.suggestions} onPick={onSuggestion} /> : null}
      </div>
    </div>
  );
}
