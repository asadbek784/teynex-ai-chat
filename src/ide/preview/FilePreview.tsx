import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ZoomIn, ZoomOut, Scan, Download, FileText, Loader2, AlertCircle, Table2, Code2, ChevronLeft, ChevronRight, File as FileGlyph } from "lucide-react";
import { useIde } from "../store";
import * as C from "../controller";
import { getService, currentState, type Doc } from "../controller";
import { blobBytes, mimeFor } from "../fs/service";
import { extname } from "../fs/path";
import { cn } from "@/utils/cn";

const fmtBytes = (b: number) => (b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : b >= 1e3 ? `${(b / 1e3).toFixed(1)} KB` : `${b} B`);
const toolBtn = "flex h-6 items-center gap-1 rounded-md px-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40 [&_svg]:size-3.5";

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex h-full items-center justify-center p-6 text-center">{children}</div>;
}
function ErrorState({ message }: { message: string }) {
  return <Centered><div className="max-w-sm space-y-2"><AlertCircle className="mx-auto size-6 text-danger" /><p className="text-sm font-medium">Couldn't open this file</p><p className="text-xs text-muted-foreground">{message}</p></div></Centered>;
}

/* ---------------------------------- images ---------------------------------- */
export function ImagePreview({ path }: { path: string }) {
  const tick = useIde((s) => s.fileTicks[path] ?? 0);
  const [src, setSrc] = useState<string | null>(null);
  const [size, setSize] = useState(0);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState<"fit" | number>("fit");
  const [error, setError] = useState<string | null>(null);
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let url: string | null = null; let live = true;
    setError(null);
    getService()?.readFile(path).then((f) => {
      if (!live) return;
      url = URL.createObjectURL(f.type ? f : new Blob([f], { type: mimeFor(path) }));
      setSrc(url); setSize(f.size);
    }).catch((e) => live && setError(C.errMsg(e)));
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [path, tick]);

  const fitScale = useMemo(() => {
    const el = frame.current;
    if (!dims || !el) return 1;
    return Math.min(1, (el.clientWidth - 48) / dims.w, (el.clientHeight - 48) / dims.h) || 1;
  }, [dims, zoom]);
  const scale = zoom === "fit" ? fitScale : zoom;
  const step = (dir: 1 | -1) => setZoom((z) => { const cur = z === "fit" ? fitScale : z; return Math.min(16, Math.max(0.05, +(cur * (dir > 0 ? 1.25 : 0.8)).toFixed(3))); });

  if (error) return <ErrorState message={error} />;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-9 shrink-0 items-center gap-1 border-b px-3 text-xs text-muted-foreground">
        <span className="tabular-nums">{dims ? `${dims.w} × ${dims.h} px` : "—"}</span>
        <span className="mx-1 text-border">|</span>
        <span className="tabular-nums">{fmtBytes(size)}</span>
        <span className="mx-1 text-border">|</span>
        <span className="uppercase">{extname(path)}</span>
        <div className="ml-auto flex items-center gap-0.5">
          <button className={toolBtn} aria-label="Zoom out" onClick={() => step(-1)}><ZoomOut /></button>
          <span className="w-12 text-center tabular-nums" aria-live="polite">{Math.round(scale * 100)}%</span>
          <button className={toolBtn} aria-label="Zoom in" onClick={() => step(1)}><ZoomIn /></button>
          <button className={cn(toolBtn, zoom === "fit" && "bg-muted text-foreground")} onClick={() => setZoom("fit")} aria-pressed={zoom === "fit"}><Scan />Fit</button>
          <button className={cn(toolBtn, zoom === 1 && "bg-muted text-foreground")} onClick={() => setZoom(1)} aria-pressed={zoom === 1}>100%</button>
          {extname(path) === "svg" && <button className={toolBtn} onClick={() => void C.openAsText(path)}><Code2 />Edit source</button>}
          <button className={toolBtn} aria-label="Download" onClick={() => void C.downloadFile(path)}><Download /></button>
        </div>
      </div>
      <div ref={frame} className="relative min-h-0 flex-1 overflow-auto bg-[conic-gradient(hsl(var(--muted))_25%,transparent_0_50%,hsl(var(--muted))_0_75%,transparent_0)] bg-[length:16px_16px]"
        onWheel={(e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); step(e.deltaY < 0 ? 1 : -1); } }}>
        {!src ? <Centered><Loader2 className="size-5 animate-spin text-muted-foreground" /></Centered> : (
          <div className="flex min-h-full min-w-full items-center justify-center p-6">
            <img src={src} alt={path} draggable={false}
              onLoad={(e) => setDims({ w: e.currentTarget.naturalWidth || 0, h: e.currentTarget.naturalHeight || 0 })}
              style={dims ? { width: dims.w * scale, height: dims.h * scale, maxWidth: "none" } : undefined}
              className="shadow-[0_0_0_1px_hsl(var(--border))] [image-rendering:auto]" />
          </div>
        )}
      </div>
    </div>
  );
}

/* --------------------------------- markdown --------------------------------- */
/** Raw HTML is never rendered (react-markdown escapes it) and unsafe URLs are stripped. */
export function MarkdownPreview({ path }: { path: string }) {
  useIde((s) => s.docVersion);
  const text = currentState(path)?.doc.toString() ?? "";
  return (
    <div className="scroll-thin h-full overflow-y-auto" aria-label="Markdown preview">
      <article className="prose-tx mx-auto max-w-3xl px-8 py-8">
        <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml components={{
          a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
          pre: ({ children }) => <pre className="scroll-thin overflow-x-auto rounded-lg border bg-subtle p-3 font-mono text-[12.5px] leading-relaxed">{children}</pre>,
          table: ({ children }) => <div className="scroll-thin overflow-x-auto"><table>{children}</table></div>,
          input: ({ checked, type }) => (type === "checkbox" ? <input type="checkbox" checked={!!checked} readOnly className="mr-1.5 align-middle" /> : null),
        }}>{text}</ReactMarkdown>
      </article>
    </div>
  );
}

/* ------------------------------------ SQLite ------------------------------------ */
const SQL_CDN = "https://cdn.jsdelivr.net/npm/sql.js@1.10.3/dist";
interface SqlDb { exec(sql: string): { columns: string[]; values: unknown[][] }[]; close(): void }
let sqlEngine: Promise<{ Database: new (data: Uint8Array) => SqlDb }> | null = null;
function loadSqlEngine() {
  if (!sqlEngine) {
    sqlEngine = new Promise<(o: object) => Promise<{ Database: new (d: Uint8Array) => SqlDb }>>((resolve, reject) => {
      const w = window as unknown as { initSqlJs?: (o: object) => Promise<{ Database: new (d: Uint8Array) => SqlDb }> };
      if (w.initSqlJs) return resolve(w.initSqlJs);
      const s = document.createElement("script");
      s.src = `${SQL_CDN}/sql-wasm.js`; s.async = true; s.crossOrigin = "anonymous";
      s.onload = () => (w.initSqlJs ? resolve(w.initSqlJs) : reject(new Error("The SQLite engine failed to initialise.")));
      s.onerror = () => reject(new Error("Couldn't download the SQLite engine. The database viewer needs an internet connection."));
      document.head.appendChild(s);
    }).then((init) => init({ locateFile: (f: string) => `${SQL_CDN}/${f}` }));
    sqlEngine.catch(() => { sqlEngine = null; });
  }
  return sqlEngine;
}
type Column = { name: string; type: string; notnull: boolean; pk: boolean; dflt: unknown };
type TableData = { count: number; columns: Column[]; rows: unknown[][]; names: string[] } | { error: string };
const qi = (name: string) => `"${name.replace(/"/g, '""')}"`;
const PAGE = 100;

export function DatabaseViewer({ path }: { path: string }) {
  const tick = useIde((s) => s.fileTicks[path] ?? 0);
  const [db, setDb] = useState<SqlDb | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tables, setTables] = useState<{ name: string; type: string; sql: string }[]>([]);
  const [table, setTable] = useState<string | null>(null);
  const [view, setView] = useState<"data" | "schema">("data");
  const [page, setPage] = useState(0);

  useEffect(() => {
    let live = true; let opened: SqlDb | null = null;
    setDb(null); setError(null);
    (async () => {
      const [SQL, file] = await Promise.all([loadSqlEngine(), getService()!.readFile(path)]);
      opened = new SQL.Database(await blobBytes(file));
      const res = opened.exec("SELECT name, type, sql FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' ORDER BY type, name");
      const list = (res[0]?.values ?? []).map(([name, type, sql]) => ({ name: String(name), type: String(type), sql: String(sql ?? "") }));
      if (!live) { opened.close(); return; }
      setDb(opened); setTables(list); setTable((t) => (t && list.some((x) => x.name === t) ? t : list[0]?.name ?? null));
    })().catch((e) => live && setError(C.errMsg(e) === "file is not a database" ? "This file is not a valid SQLite database." : C.errMsg(e)));
    return () => { live = false; opened?.close(); };
  }, [path, tick]);

  const data = useMemo<TableData | null>(() => {
    if (!db || !table) return null;
    try {
      const count = Number(db.exec(`SELECT COUNT(*) FROM ${qi(table)}`)[0]?.values[0][0] ?? 0);
      const info = db.exec(`PRAGMA table_info(${qi(table)})`)[0]?.values ?? [];
      const rows = db.exec(`SELECT * FROM ${qi(table)} LIMIT ${PAGE} OFFSET ${page * PAGE}`)[0];
      return { count, columns: info.map((c) => ({ name: String(c[1]), type: String(c[2] || "ANY"), notnull: !!c[3], pk: !!c[5], dflt: c[4] })), rows: rows?.values ?? [], names: rows?.columns ?? info.map((c) => String(c[1])) };
    } catch (e) { return { error: C.errMsg(e) }; }
  }, [db, table, page]);

  if (error) return <ErrorState message={error} />;
  if (!db) return <Centered><p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="size-4 animate-spin" />Opening database…</p></Centered>;
  const meta = tables.find((t) => t.name === table);
  return (
    <div className="flex h-full min-h-0">
      <aside className="scroll-thin w-52 shrink-0 overflow-y-auto border-r bg-subtle py-2" aria-label="Tables">
        <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Tables ({tables.length})</p>
        {!tables.length && <p className="px-3 text-xs text-muted-foreground">No tables.</p>}
        {tables.map((t) => (
          <button key={t.name} onClick={() => { setTable(t.name); setPage(0); }} aria-current={t.name === table}
            className={cn("flex h-7 w-full items-center gap-2 px-3 text-left text-[13px]", t.name === table ? "bg-accent/15" : "hover:bg-muted/70")}>
            <Table2 className="size-3.5 shrink-0 text-muted-foreground" /><span className="truncate">{t.name}</span>
            {t.type === "view" && <span className="ml-auto text-[10px] text-muted-foreground">view</span>}
          </button>
        ))}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-9 shrink-0 items-center gap-2 border-b px-3 text-xs">
          <span className="font-medium">{table ?? "—"}</span>
          {data && "count" in data && <span className="text-muted-foreground tabular-nums">{data.count.toLocaleString()} rows · {data.columns.length} columns</span>}
          <div className="ml-auto flex items-center gap-0.5">
            <button className={cn(toolBtn, view === "data" && "bg-muted text-foreground")} onClick={() => setView("data")} aria-pressed={view === "data"}>Data</button>
            <button className={cn(toolBtn, view === "schema" && "bg-muted text-foreground")} onClick={() => setView("schema")} aria-pressed={view === "schema"}>Schema</button>
            {view === "data" && data && "count" in data && (
              <>
                <button className={toolBtn} aria-label="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft /></button>
                <span className="tabular-nums text-muted-foreground">{data.count ? `${page * PAGE + 1}–${Math.min(data.count, (page + 1) * PAGE)}` : "0"}</span>
                <button className={toolBtn} aria-label="Next page" disabled={(page + 1) * PAGE >= data.count} onClick={() => setPage(page + 1)}><ChevronRight /></button>
              </>
            )}
          </div>
        </div>
        {!data ? <Centered><p className="text-xs text-muted-foreground">Select a table.</p></Centered>
          : "error" in data ? <ErrorState message={data.error} />
          : view === "schema" ? (
            <div className="scroll-thin min-h-0 flex-1 overflow-auto p-4">
              <table className="w-full text-[13px]">
                <thead className="text-left text-xs text-muted-foreground"><tr className="border-b">{["Column", "Type", "Not null", "Default", "Key"].map((h) => <th key={h} className="py-1.5 pr-4 font-medium">{h}</th>)}</tr></thead>
                <tbody>{data.columns.map((c) => (
                  <tr key={c.name} className="border-b border-border/60"><td className="py-1.5 pr-4 font-mono">{c.name}</td><td className="pr-4 font-mono text-muted-foreground">{c.type}</td><td className="pr-4">{c.notnull ? "yes" : ""}</td><td className="pr-4 font-mono text-muted-foreground">{c.dflt == null ? "" : String(c.dflt)}</td><td>{c.pk ? "PK" : ""}</td></tr>
                ))}</tbody>
              </table>
              {meta?.sql && <pre className="mt-4 overflow-x-auto rounded-lg border bg-subtle p-3 font-mono text-[12px] leading-relaxed">{meta.sql}</pre>}
            </div>
          ) : (
            <div className="scroll-thin min-h-0 flex-1 overflow-auto">
              <table className="text-[12.5px]">
                <thead className="sticky top-0 bg-background text-left text-xs text-muted-foreground shadow-[0_1px_0_hsl(var(--border))]">
                  <tr><th className="px-3 py-1.5 font-medium tabular-nums">#</th>{data.names.map((n) => <th key={n} className="whitespace-nowrap px-3 py-1.5 font-medium">{n}</th>)}</tr>
                </thead>
                <tbody className="font-mono">
                  {data.rows.map((r, i) => (
                    <tr key={i} className="border-b border-border/50 hover:bg-muted/40">
                      <td className="px-3 py-1 text-muted-foreground/70 tabular-nums">{page * PAGE + i + 1}</td>
                      {r.map((v, j) => (
                        <td key={j} className="max-w-[320px] truncate whitespace-nowrap px-3 py-1" title={v == null ? "NULL" : String(v)}>
                          {v == null ? <span className="text-muted-foreground/60">NULL</span> : v instanceof Uint8Array ? <span className="text-muted-foreground">BLOB ({v.length} bytes)</span> : String(v)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data.rows.length && <p className="p-4 text-xs text-muted-foreground">This table is empty.</p>}
            </div>
          )}
      </div>
    </div>
  );
}

/* ------------------------------- binary / too large ----------------------------- */
export function BinaryNotice({ path, doc }: { path: string; doc: Doc }) {
  const large = doc.kind === "too-large";
  return (
    <Centered>
      <div className="max-w-sm space-y-3">
        {large ? <FileText className="mx-auto size-7 text-muted-foreground/60" /> : <FileGlyph className="mx-auto size-7 text-muted-foreground/60" />}
        <div>
          <p className="text-sm font-medium">{large ? "This file is too large to edit" : "This file is binary"}</p>
          <p className="mt-1 text-xs text-muted-foreground">{large ? `${fmtBytes(doc.size)} — the editor opens text files up to 5 MB.` : `${fmtBytes(doc.size)} — it can't be shown as text.`}</p>
        </div>
        <div className="flex justify-center gap-2">
          <button onClick={() => void C.downloadFile(path)} className="flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium hover:bg-muted"><Download className="size-3.5" />Download</button>
          {!large && <button onClick={() => void C.openAsText(path)} className="h-7 rounded-md px-2.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground">Open as text anyway</button>}
        </div>
      </div>
    </Centered>
  );
}
