import { memo, useState, createContext, useContext } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { Highlight, themes } from "prism-react-renderer";
import { Check, ChevronRight, Copy, Download, Loader2, WrapText } from "lucide-react";
import type { ArtifactFile } from "@/ide/artifacts";
import { FileIcon } from "@/ide/fileTypes";
import { useStore } from "@/lib/store";
import { IconButton } from "@/components/ui/primitives";
import { cn } from "@/utils/cn";
import { toast } from "sonner";

/**
 * Set on an assistant message whose reply created files. Code blocks that are files
 * render as compact rows that open the editor; everything else stays a normal code block.
 */
export interface ArtifactCtx { files: ArtifactFile[]; streaming: boolean; open: (path: string) => void }
export const ArtifactContext = createContext<ArtifactCtx | null>(null);

const EXT: Record<string, string> = { typescript: "ts", ts: "ts", tsx: "tsx", javascript: "js", js: "js", python: "py", py: "py", html: "html", css: "css", json: "json", bash: "sh", sql: "sql", rust: "rs", go: "go", yaml: "yaml" };

const LANG_LABEL: Record<string, string> = { ts: "TypeScript", typescript: "TypeScript", tsx: "TSX", js: "JavaScript", javascript: "JavaScript", jsx: "JSX", py: "Python", python: "Python", sh: "Shell", bash: "Bash", zsh: "Shell", json: "JSON", html: "HTML", css: "CSS", sql: "SQL", yaml: "YAML", yml: "YAML", md: "Markdown", markdown: "Markdown", rust: "Rust", go: "Go", text: "Text" };
const COLLAPSE_AT = 28;

export function CodeBlock({ code, lang = "text", className, title }: { code: string; lang?: string; className?: string; title?: string }) {
  const { resolvedTheme } = useStore();
  const [copied, setCopied] = useState(false);
  const [wrap, setWrap] = useState(false);
  const body = code.replace(/\n$/, "");
  const lineCount = body.split("\n").length;
  const [expanded, setExpanded] = useState(lineCount <= COLLAPSE_AT);
  const numbered = lineCount > 3;
  const copy = async () => {
    await navigator.clipboard?.writeText(body).catch(() => {});
    setCopied(true); setTimeout(() => setCopied(false), 1400);
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([body], { type: "text/plain" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: title?.split("/").pop() || `snippet.${EXT[lang] ?? "txt"}` });
    a.click(); URL.revokeObjectURL(url);
    toast.success("Download started", { description: a.download });
  };
  return (
    <div className={cn("group/code my-4 overflow-clip rounded-xl border bg-subtle", className)}>
      {/* sticky header: Copy stays reachable while scrolling a long block (overflow-clip keeps sticky working) */}
      <div className="sticky top-0 z-[2] flex h-9 items-center justify-between gap-2 border-b border-border/70 bg-subtle/95 pl-3.5 pr-1.5 backdrop-blur">
        <span className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground/80">{title ?? LANG_LABEL[lang.toLowerCase()] ?? lang}</span>
          {title && <span className="text-muted-foreground/70">{LANG_LABEL[lang.toLowerCase()] ?? lang}</span>}
          <span className="hidden tabular-nums text-muted-foreground/60 sm:inline">{lineCount} line{lineCount > 1 ? "s" : ""}</span>
        </span>
        <div className="flex items-center gap-0.5 opacity-70 transition-opacity group-hover/code:opacity-100 focus-within:opacity-100">
          <IconButton size="xs" label={wrap ? "Disable wrap" : "Wrap lines"} onClick={() => setWrap(!wrap)} active={wrap}><WrapText /></IconButton>
          <IconButton size="xs" label="Download" onClick={download}><Download /></IconButton>
          <button onClick={copy} aria-label={copied ? "Copied" : "Copy code"}
            className="ml-0.5 flex h-6 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground [&_svg]:size-3.5">
            {copied ? <><Check className="text-success" />Copied</> : <><Copy />Copy</>}
          </button>
        </div>
      </div>
      <div className={cn("relative", !expanded && "max-h-[420px] overflow-hidden")}>
        <Highlight code={body} language={lang === "ts" ? "typescript" : lang} theme={resolvedTheme === "dark" ? themes.vsDark : themes.github}>
          {({ tokens, getLineProps, getTokenProps }) => (
            <pre className={cn("scroll-thin overflow-x-auto py-3 font-mono text-[12.5px] leading-[1.65]", wrap && "whitespace-pre-wrap break-all")} style={{ background: "transparent" }}>
              {tokens.map((line, i) => {
                const { key: _k, ...lp } = getLineProps({ line }) as any;
                return (
                  <div key={i} {...lp} className="table-row">
                    {numbered && <span className="table-cell select-none pl-3.5 pr-4 text-right text-muted-foreground/40">{i + 1}</span>}
                    <span className={cn("table-cell pr-4", !numbered && "pl-3.5")}>
                      {line.map((token, j) => { const { key: _tk, ...tp } = getTokenProps({ token }) as any; return <span key={j} {...tp} />; })}
                    </span>
                  </div>
                );
              })}
            </pre>
          )}
        </Highlight>
        {!expanded && (
          <div className="absolute inset-x-0 bottom-0 flex h-20 items-end justify-center bg-gradient-to-t from-subtle via-subtle/90 to-transparent pb-3">
            <button onClick={() => setExpanded(true)} className="rounded-full border bg-background px-3 py-1 text-xs font-medium shadow-sm transition-colors hover:bg-muted">
              Show all {lineCount} lines
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** A file the AI created, shown in place of its code block. */
function FileRow({ file, streaming, onOpen }: { file: ArtifactFile; streaming: boolean; onOpen: () => void }) {
  const [copied, setCopied] = useState(false);
  const lines = file.content ? file.content.split("\n").length : 0;
  const writing = streaming && file.partial;
  const name = file.path.split("/").pop()!;
  const dir = file.path.slice(0, file.path.length - name.length);
  return (
    <div className="group/file my-1.5 flex items-center rounded-lg border bg-card transition-colors hover:bg-muted/40">
      <button onClick={onOpen} disabled={writing} aria-label={`Open ${file.path} in the editor`}
        className="flex min-w-0 flex-1 items-center gap-2.5 py-2 pl-3 pr-2 text-left disabled:cursor-default">
        <FileIcon path={file.path} />
        <span className="min-w-0 truncate font-mono text-[12.5px]">
          {dir && <span className="text-muted-foreground">{dir}</span>}<span className="text-foreground">{name}</span>
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-1.5 text-[11px] tabular-nums text-muted-foreground">
          {writing ? <><Loader2 className="size-3 animate-spin" />Writing… {lines} lines</> : `${lines} line${lines === 1 ? "" : "s"}`}
        </span>
      </button>
      {!writing && (
        <>
          <IconButton size="xs" label={copied ? "Copied" : `Copy ${name}`} className="opacity-0 transition-opacity group-hover/file:opacity-100 focus:opacity-100 touch:opacity-100"
            onClick={() => { navigator.clipboard?.writeText(file.content).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1400); }}>
            {copied ? <Check className="text-success" /> : <Copy />}
          </IconButton>
          <button onClick={onOpen} className="mr-1 flex h-7 items-center gap-0.5 rounded-md pl-2 pr-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
            Open<ChevronRight className="size-3.5" />
          </button>
        </>
      )}
    </div>
  );
}

type CodeProps = { className?: string; children?: React.ReactNode; node?: { data?: { meta?: string | null } } };
function MdCode({ className, children, node }: CodeProps) {
  const art = useContext(ArtifactContext);
  const text = String(children ?? "");
  if (className?.includes("math-display")) return <div className="scroll-thin my-3 overflow-x-auto rounded-md border bg-subtle px-4 py-3 text-center font-serif text-[15px] italic">{text}</div>;
  if (className?.includes("math-inline")) return <span className="rounded bg-muted px-1 font-serif italic">{text}</span>;
  const m = /language-([\w+#-]+)/.exec(className ?? "");
  if (!m && !text.includes("\n")) return <code>{children}</code>;
  if (art) {
    const body = text.replace(/\n$/, "");
    const file = art.files.find((f) => f.content === body) ?? (art.streaming ? art.files.find((f) => f.partial && body.startsWith(f.content)) : undefined);
    if (file) return <FileRow file={file} streaming={art.streaming} onOpen={() => art.open(file.path)} />;
  }
  const meta = node?.data?.meta ?? "";
  const title = /(?:title|filename|file|path)\s*=\s*"?([^"\s]+)"?/.exec(meta)?.[1];
  return <CodeBlock code={text} lang={m?.[1] ?? "text"} title={title} />;
}

const withCitations = (md: string) => md.replace(/(?<![\w\]`])\[(\d{1,2})\](?!\()/g, "[$1](#cite-$1)");

export const Markdown = memo(function Markdown({ content, streaming }: { content: string; streaming?: boolean }) {
  return (
    <div className={cn("prose-tx min-w-0 break-words", streaming && "[&>*:last-child]:after:ml-0.5 [&>*:last-child]:after:inline-block [&>*:last-child]:after:h-3.5 [&>*:last-child]:after:w-1.5 [&>*:last-child]:after:animate-blink [&>*:last-child]:after:bg-foreground [&>*:last-child]:after:align-middle [&>*:last-child]:after:content-['']")}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        components={{
          pre: ({ children }) => <>{children}</>,
          code: MdCode as never,
          a: ({ href, children }) => {
            if (href?.startsWith("#cite-")) {
              return <a href={href} onClick={(e) => { e.preventDefault(); document.getElementById(href.slice(1))?.scrollIntoView({ behavior: "smooth", block: "center" }); }} className="!no-underline mx-0.5 inline-flex h-4 min-w-4 -translate-y-px items-center justify-center rounded bg-muted px-1 align-middle font-mono text-[10px] !text-muted-foreground hover:!text-foreground" aria-label={`Source ${children}`}>{children}</a>;
            }
            return <a href={href} target="_blank" rel="noreferrer">{children}</a>;
          },
          table: ({ children }) => <div className="scroll-thin overflow-x-auto"><table>{children}</table></div>,
          img: ({ src, alt }) => <img src={typeof src === "string" ? src : undefined} alt={alt ?? ""} className="max-h-96 rounded-lg border" loading="lazy" />,
        }}
      >
        {withCitations(content)}
      </ReactMarkdown>
    </div>
  );
});
