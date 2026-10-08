import { useEffect, useRef, useState } from "react";
import { Globe, RotateCw, ExternalLink, Loader2, AlertCircle, Code2 } from "lucide-react";
import { toast } from "sonner";
import { ide, useIde } from "../store";
import * as C from "../controller";
import { docs, getService } from "../controller";
import { buildSite, htmlEntry, isHtml, resolveRef } from "../site";
import { fileKind, isMarkdown } from "../fileTypes";
import { ImagePreview, MarkdownPreview } from "./FilePreview";
import { IconButton } from "@/components/ui/primitives";

/** HTML pages in the open creation (null while loading). */
export function useHtmlPages(): string[] | null {
  const tree = useIde((s) => s.treeVersion);
  const root = useIde((s) => s.root?.id);
  const status = useIde((s) => s.status);
  const [pages, setPages] = useState<string[] | null>(null);
  useEffect(() => {
    if (status !== "ready") return;
    let live = true;
    const svc = getService();
    if (!svc) { setPages([]); return; }
    svc.getIndex()
      .then((i) => live && setPages(i.filter((e) => e.kind === "file" && isHtml(e.path)).map((e) => e.path).sort()))
      .catch(() => live && setPages([]));
    return () => { live = false; };
  }, [tree, root, status]);
  return pages;
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="flex h-full items-center justify-center p-6 text-center">{children}</div>;
}

/**
 * Live preview of the creation. Runs in a sandboxed iframe without same-origin access,
 * so generated code can't reach this app, its storage or other creations.
 */
export function SitePreview() {
  const pages = useHtmlPages();
  const page = useIde((s) => s.previewPage);
  const docVersion = useIde((s) => s.docVersion);
  const tree = useIde((s) => s.treeVersion);
  const ticks = useIde((s) => s.fileTicks);
  const active = useIde((s) => s.active);
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const frame = useRef<HTMLIFrameElement>(null);
  const current = pages ? (page && pages.includes(page) ? page : htmlEntry(pages)) : undefined;

  useEffect(() => {
    if (!current) return;
    let live = true;
    const t = setTimeout(() => {
      buildSite(current, C.readForSite, { navHook: true })
        .then((h) => { if (live) { setHtml(h); setError(null); } })
        .catch((e) => live && setError(C.errMsg(e)));
    }, html === null ? 0 : 350);
    return () => { live = false; clearTimeout(t); };
  }, [current, docVersion, tree, ticks, reload]); // eslint-disable-line react-hooks/exhaustive-deps

  // Links between pages of the project are handled here instead of navigating the frame.
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || (e.data as { __teynex?: string })?.__teynex !== "nav" || !current || !pages) return;
      const href = String((e.data as { href: unknown }).href);
      const target = resolveRef(current, href);
      const candidates = target ? [target, `${target.replace(/\/$/, "")}/index.html`] : [];
      const hit = candidates.find((p) => pages.includes(p));
      if (hit) ide.set({ previewPage: hit });
      else toast(`“${href}” isn't a page in this project`);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [current, pages]);

  if (pages === null) return <Empty><Loader2 className="size-5 animate-spin text-muted-foreground" /></Empty>;

  if (!current) {
    const doc = active ? docs.get(active) : undefined;
    if (active && doc?.kind === "text" && isMarkdown(active)) return <MarkdownPreview path={active} />;
    if (active && fileKind(active) === "image") return <ImagePreview path={active} />;
    return (
      <Empty>
        <div className="max-w-xs space-y-3">
          <Globe className="mx-auto size-7 text-muted-foreground/50" />
          <div>
            <p className="text-sm font-medium">Nothing to preview</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Preview shows HTML pages, Markdown and images. This project has none — its files are in the code view.</p>
          </div>
          <button onClick={() => ide.set({ panelView: "code" })} className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium hover:bg-muted"><Code2 className="size-3.5" />Show code</button>
        </div>
      </Empty>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-10 shrink-0 items-center gap-2 border-b px-3">
        <Globe className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        {pages.length > 1 ? (
          <select value={current} onChange={(e) => ide.set({ previewPage: e.target.value })} aria-label="Page"
            className="h-7 min-w-0 max-w-[60%] rounded-md border border-input bg-transparent px-1.5 font-mono text-xs outline-none focus:border-ring">
            {pages.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        ) : <span className="truncate font-mono text-xs text-muted-foreground">{current}</span>}
        <div className="ml-auto flex items-center">
          <IconButton size="sm" label="Reload preview" onClick={() => setReload((r) => r + 1)}><RotateCw /></IconButton>
          <IconButton size="sm" label="Open preview in a new tab" onClick={() => void C.openPreviewInTab(current)}><ExternalLink /></IconButton>
        </div>
      </div>
      {error ? (
        <Empty><div className="max-w-sm space-y-2"><AlertCircle className="mx-auto size-6 text-danger" /><p className="text-sm font-medium">Couldn't build the preview</p><p className="text-xs text-muted-foreground">{error}</p></div></Empty>
      ) : html === null ? (
        <Empty><Loader2 className="size-5 animate-spin text-muted-foreground" /></Empty>
      ) : (
        <iframe
          ref={frame} key={reload} title={`Preview of ${current}`} srcDoc={html}
          sandbox="allow-scripts allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox"
          className="min-h-0 w-full flex-1 bg-white"
        />
      )}
    </div>
  );
}
