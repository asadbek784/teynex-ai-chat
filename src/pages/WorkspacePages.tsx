import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import {Files, FileText, Download, Eye, Trash2, MoreHorizontal, Gauge, HelpCircle, BookOpen, MessageCircle, Keyboard, ExternalLink, Coins, MessageSquare, Zap, Search, Mail, Upload, Plug, Blocks} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { timeSeries } from "@/lib/mock";
import {fmtAgo, fmtBytes, fmtNum} from "@/lib/format";
import type { FileItem } from "@/lib/types";
import { Page } from "@/components/layout/AppShell";
import { DataTable } from "@/components/ui/data-table";
import { FileDropzone, FileTypeIcon } from "@/components/files/FileDropzone";
import { McpManager } from "@/components/mcp/McpManager";
import { SHORTCUT_GROUPS } from "@/components/layout/CommandPalette";
import { SkillsManager } from "@/components/skills/SkillsManager";
import {Badge, Button, Card, CardHeader, EmptyState, Input, IconButton, Kbd, PageHeader, Progress, UsageCard, Tabs, TabsList, TabsTrigger, Skeleton} from "@/components/ui/primitives";
import { GithubCalendar } from "@/components/ui/github-calendar";
import { ConfirmDialog, Dropdown, DropdownContent, DropdownItem, DropdownSeparator, DropdownTrigger, Modal } from "@/components/ui/overlay";
import { cn } from "@/utils/cn";

/* ---------------------------------- Files --------------------------------- */
const TYPES = ["All", "PDF", "Image", "CSV", "JSON", "TS", "JS", "Python", "HTML", "CSS", "DOCX", "TXT"];

const PREVIEW_TEXT: Record<string, string> = {
  CSV: "id,name,plan,tokens\n1,Ava Chen,Pro,1240000\n2,Liam Novak,Free,82000\n3,Mia Silva,Team,4410000\n…",
  JSON: '{\n  "$schema": "https://json-schema.org/draft/2020-12/schema",\n  "type": "object",\n  "properties": { "id": { "type": "string" } }\n}',
};

const previewText = (f: FileItem) => PREVIEW_TEXT[f.type] ?? `Preview of ${f.name}\n\nLorem ipsum dolor sit amet, consectetur adipiscing elit. This is a frontend preview placeholder; content will be streamed from the file service.`;

/** Right-hand file details: fills the page and gives the file a place to live. */
function FileDetails({ file, onAsk, onDownload, onDelete }: { file: FileItem | null; onAsk: () => void; onDownload: () => void; onDelete: () => void }) {
  const { projects } = useStore();
  const project = file ? projects.find((p) => p.id === file.projectId) : undefined;
  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <CardHeader title="Details" description={file ? undefined : "Select a file in the list"} />
      {!file ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-10 text-center">
          <FileText className="size-6 text-muted-foreground/50" />
          <p className="text-xs leading-relaxed text-muted-foreground">Click a file to see its size, type, project and preview.</p>
        </div>
      ) : (
        <>
          <div className="flex items-start gap-3 p-4">
            <FileTypeIcon type={file.type} className="size-10" />
            <div className="min-w-0">
              <p className="break-all text-[13px] font-semibold leading-snug">{file.name}</p>
              <p className="mt-1 text-xs text-muted-foreground">{file.type} · {fmtBytes(file.size)}</p>
            </div>
          </div>
          <dl className="space-y-2 px-4 pb-3 text-xs">
            {[["Uploaded", fmtAgo(file.uploadedAt)], ["Size", fmtBytes(file.size)], ["Type", file.type], ["Project", project ? project.name : "Not in a project"]].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd className="truncate font-medium">{v}</dd></div>
            ))}
          </dl>
          <div className="px-4 pb-3">
            <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Preview</p>
            {file.type === "Image" ? (
              <div className="bg-dots flex aspect-video items-center justify-center rounded-lg border"><FileTypeIcon type="Image" className="size-10" /></div>
            ) : (
              <pre className="scroll-thin max-h-40 overflow-auto rounded-lg border bg-subtle p-3 font-mono text-[11px] leading-relaxed text-muted-foreground">{previewText(file)}</pre>
            )}
          </div>
          <div className="mt-auto flex flex-wrap gap-2 border-t p-3">
            <Button size="sm" className="flex-1" icon={<MessageSquare />} onClick={onAsk}>Ask TEYNEX</Button>
            <Button size="sm" variant="outline" icon={<Download />} onClick={onDownload}>Download</Button>
            <IconButton size="sm" variant="outline" label="Delete file" className="hover:text-danger" onClick={onDelete}><Trash2 /></IconButton>
          </div>
        </>
      )}
    </Card>
  );
}

export function FilesPage() {
  const { files, projects, addFiles, deleteFile } = useStore();
  const [type, setType] = useState("All");
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<FileItem | null>(null);
  const [del, setDel] = useState<FileItem | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [selected, setSelected] = useState<FileItem | null>(null);
  useEffect(() => { const t = setTimeout(() => setLoading(false), 500); return () => clearTimeout(t); }, []);
  const data = useMemo(() => files.filter((f) => type === "All" || f.type === type), [files, type]);
  const projectName = (id: string | null) => projects.find((p) => p.id === id);

  const actions = (f: FileItem) => (
    <Dropdown>
      <DropdownTrigger asChild><IconButton size="xs" label="File actions" tooltip={false} onClick={(e) => e.stopPropagation()}><MoreHorizontal /></IconButton></DropdownTrigger>
      <DropdownContent>
        <DropdownItem onSelect={() => setPreview(f)}><Eye />Preview</DropdownItem>
        <DropdownItem onSelect={() => toast.success("Download started", { description: f.name })}><Download />Download</DropdownItem>
        <DropdownSeparator />
        <DropdownItem danger onSelect={() => setDel(f)}><Trash2 />Delete</DropdownItem>
      </DropdownContent>
    </Dropdown>
  );
  const columns: ColumnDef<FileItem, any>[] = [
    { accessorKey: "name", header: "Name", enableHiding: false, cell: ({ row }) => <div className="flex items-center gap-2.5"><FileTypeIcon type={row.original.type} className="size-7" /><span className="max-w-[260px] truncate font-medium">{row.original.name}</span></div> },
    { accessorKey: "type", header: "Type", cell: ({ getValue }) => <Badge tone="outline">{getValue()}</Badge> },
    { accessorKey: "size", header: "Size", cell: ({ getValue }) => <span className="tabular-nums text-muted-foreground">{fmtBytes(getValue())}</span> },
    { accessorKey: "uploadedAt", header: "Uploaded", cell: ({ getValue }) => <span className="text-muted-foreground">{fmtAgo(getValue())}</span> },
    { accessorKey: "projectId", header: "Project", cell: ({ getValue }) => { const p = projectName(getValue()); return p ? <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-sm" style={{ background: p.color }} />{p.name}</span> : <span className="text-muted-foreground">—</span>; } },
    { id: "actions", header: "", enableHiding: false, cell: ({ row }) => <div className="flex justify-end">{actions(row.original)}</div> },
  ];

  return (
    <Page>
      <PageHeader title="Files" description={`${files.length} files · ${fmtBytes(files.reduce((a, f) => a + f.size, 0))} of 5 GB used`} icon={<Files />}
        actions={<Button icon={<Upload />} onClick={() => setShowUpload(!showUpload)}>{showUpload ? "Hide upload" : "Upload"}</Button>} />
      {showUpload && <div className="animate-slide-up"><FileDropzone onUploaded={addFiles} /></div>}
      <div className="flex flex-col gap-5 lg:flex-row">
        <div className="min-w-0 flex-1">
      <div className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 md:mx-0 md:px-0">
        {TYPES.map((t) => (
          <button key={t} onClick={() => setType(t)} className={cn("h-7 shrink-0 rounded-full border px-3 text-xs font-medium transition-colors", type === t ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>{t}</button>
        ))}
      </div>
      {!loading && files.length === 0 ? (
        <EmptyState icon={<Files />} title="No files yet" description="Upload documents, code and images to use them in chats and projects." action={<Button onClick={() => setShowUpload(true)}>Upload files</Button>} />
      ) : (
        <DataTable data={data} columns={columns} loading={loading} searchPlaceholder="Search files…" emptyTitle="No files match"
          onRowClick={(f) => { setSelected(f); if (typeof window !== "undefined" && window.innerWidth < 1024) setPreview(f); }}
          renderMobile={(f) => (
            <Card className="flex items-center gap-3 p-3"><FileTypeIcon type={f.type} /><div className="min-w-0 flex-1"><p className="truncate text-[13px] font-medium">{f.name}</p><p className="text-xs text-muted-foreground">{f.type} · {fmtBytes(f.size)} · {fmtAgo(f.uploadedAt)}</p></div>{actions(f)}</Card>
          )} />
      )}
        </div>
        <aside className="hidden w-[300px] shrink-0 lg:block">
          <FileDetails file={selected} onAsk={() => { if (selected) toast("Sent to chat", { description: `${selected.name} attached to a new conversation` }); }}
            onDownload={() => selected && toast.success("Download started", { description: selected.name })}
            onDelete={() => selected && setDel(selected)} />
        </aside>
      </div>
      <Modal open={!!preview} onOpenChange={(o) => !o && setPreview(null)} title={preview?.name} description={preview && `${preview.type} · ${fmtBytes(preview.size)} · uploaded ${fmtAgo(preview.uploadedAt)}`} size="lg"
        footer={<><Button variant="outline" size="sm" icon={<MessageSquare />} onClick={() => { setPreview(null); toast("Attached to new chat"); }}>Ask about this file</Button><Button size="sm" icon={<Download />} onClick={() => toast.success("Download started")}>Download</Button></>}>
        {preview && (preview.type === "Image" ? (
          <div className="bg-dots flex aspect-video items-center justify-center rounded-lg border"><FileTypeIcon type="Image" className="size-14" /></div>
        ) : (
          <pre className="scroll-thin max-h-80 overflow-auto rounded-lg border bg-subtle p-4 font-mono text-xs leading-relaxed text-muted-foreground">
            {preview.type === "CSV" ? "id,name,plan,tokens\n1,Ava Chen,Pro,1240000\n2,Liam Novak,Free,82000\n3,Mia Silva,Team,4410000\n…" : preview.type === "JSON" ? '{\n  "$schema": "https://json-schema.org/draft/2020-12/schema",\n  "type": "object",\n  "properties": { "id": { "type": "string" } }\n}' : `Preview of ${preview.name}\n\nLorem ipsum dolor sit amet, consectetur adipiscing elit. This is a frontend preview placeholder; content will be streamed from the file service.`}
          </pre>
        ))}
      </Modal>
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title="Delete file?" description={<>“{del?.name}” will be removed from all projects and chats.</>} onConfirm={() => { deleteFile(del!.id); setSelected((s) => (s?.id === del!.id ? null : s)); toast.success("File deleted"); }} />
    </Page>
  );
}

/* ------------------------------ Personal usage ----------------------------- */
const GH_SCHEMA_COLORS: Record<string, string> = { green: "#10b981", blue: "#3b82f6", purple: "#a855f7", orange: "#f97316", gray: "#71717a" };

export function UserUsagePage() {
  const [range, setRange] = useState("30");
  const [ghUser, setGhUser] = useState(() => { try { return localStorage.getItem("tx-gh-user") || "torvalds"; } catch { return "torvalds"; } });
  const [ghDraft, setGhDraft] = useState("");
  const [ghSchema, setGhSchema] = useState<"green" | "blue" | "purple" | "orange" | "gray">("green");
  const [loading, setLoading] = useState(true);
  useEffect(() => { setLoading(true); const t = setTimeout(() => setLoading(false), 350); return () => clearTimeout(t); }, [range]);
  const series = useMemo(() => timeSeries(+range), [range]);
  const max = Math.max(...series.map((s) => s.requests));
  return (
    <Page>
      <PageHeader title="Usage" description="Your personal consumption across models." icon={<Gauge />}
        actions={<Tabs value={range} onValueChange={setRange}><TabsList><TabsTrigger value="7">7d</TabsTrigger><TabsTrigger value="30">30d</TabsTrigger><TabsTrigger value="90">90d</TabsTrigger></TabsList></Tabs>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <UsageCard loading={loading} label="Messages" value={fmtNum(series.length * 41)} icon={<MessageSquare />} delta={8} />
        <UsageCard loading={loading} label="Tokens" value={fmtNum(series.length * 61_200)} icon={<Coins />} delta={14} />
        <UsageCard loading={loading} label="Web searches" value={fmtNum(series.length * 6)} icon={<Search />} delta={-3} />
        <UsageCard loading={loading} label="Design generations" value={series.length * 2} icon={<Zap />} delta={22} />
      </div>
      <Card>
        <CardHeader title="Daily activity" description="Messages per day" />
        <div className="flex h-40 items-end gap-[2px] p-4">
          {loading ? <Skeleton className="h-full w-full" /> : series.map((s, i) => (
            <div key={i} className="group relative flex-1 rounded-t-sm bg-foreground/80 transition-colors hover:bg-accent" style={{ height: `${(s.requests / max) * 100}%` }} title={`${s.date}: ${s.requests}`} />
          ))}
        </div>
      </Card>
      <Card>
        <CardHeader title="GitHub activity" description="Public contributions over the last year. Search any username to compare."
          actions={
            <form className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); const v = ghDraft.trim().replace(/^@/, ""); if (v) { setGhUser(v); setGhDraft(""); } }}>
              <Input value={ghDraft} onChange={(e) => setGhDraft(e.target.value)} placeholder={ghUser} aria-label="GitHub username" className="h-7 w-32 text-xs" />
              <Button size="sm" variant="outline" type="submit">Load</Button>
            </form>
          } />
        <div className="scroll-thin overflow-x-auto p-4">
          <GithubCalendar key={ghUser} username={ghUser} colorSchema={ghSchema} onError={(m) => toast.error("GitHub activity", { description: m })} className="min-w-[700px]" />
        </div>
        <div className="flex flex-wrap items-center gap-1.5 border-t px-4 py-2">
          <span className="text-[11px] text-muted-foreground">Colour</span>
          {Object.entries(GH_SCHEMA_COLORS).map(([k, c]) => (
            <button key={k} onClick={() => setGhSchema(k as typeof ghSchema)} aria-label={`${k} colour scheme`} aria-pressed={ghSchema === k}
              className={cn("size-4 rounded-full border transition-transform hover:scale-110", ghSchema === k && "ring-2 ring-foreground ring-offset-2 ring-offset-background")}
              style={{ background: c }} />
          ))}
          <span className="ml-auto text-[11px] text-muted-foreground">Source: github-contributions-api · {ghUser}</span>
        </div>
      </Card>
      <Card>
        <CardHeader title="Plan limits" description="Pro plan · resets on the 1st" actions={<Button size="sm" variant="outline" onClick={() => toast("Plans", { description: "Billing portal coming soon" })}>Manage plan</Button>} />
        <div className="grid gap-4 p-4 md:grid-cols-2">
          {[["TEYNEX Pro messages", 312, 500], ["TEYNEX Max messages", 18, 50], ["Tokens", 1_840_000, 5_000_000], ["File storage (MB)", 412, 5000]].map(([l, u, t]) => (
            <div key={l as string}><div className="mb-1.5 flex justify-between text-xs"><span>{l}</span><span className="tabular-nums text-muted-foreground">{fmtNum(u as number)} / {fmtNum(t as number)}</span></div><Progress value={((u as number) / (t as number)) * 100} tone={(u as number) / (t as number) > 0.8 ? "warning" : "primary"} /></div>
          ))}
        </div>
      </Card>
    </Page>
  );
}

/* ---------------------------------- Help ---------------------------------- */
export function HelpPage() {
  const navigate = useNavigate();
  return (
    <Page>
      <PageHeader title="Help & resources" description="Guides, shortcuts and support." icon={<HelpCircle />} />
      <div className="grid gap-3 md:grid-cols-3">
        {[[BookOpen, "Documentation", "Guides for chat, projects, design and code."], [MessageCircle, "Community", "Ask questions and share prompts."], [Mail, "Contact support", "We typically reply within a few hours."]].map(([I, t, d]) => { const Icon = I as typeof BookOpen; return (
          <Card key={t as string} className="p-4"><Icon className="size-5 text-muted-foreground" /><p className="mt-3 text-[13px] font-semibold">{t as string}</p><p className="mt-1 text-xs text-muted-foreground">{d as string}</p><Button size="sm" variant="outline" className="mt-3" icon={<ExternalLink />} onClick={() => toast("Opening…")}>Open</Button></Card>
        ); })}
      </div>
      <Card>
        <CardHeader title="Keyboard shortcuts" description="Press Ctrl + / anywhere to see these" actions={<Keyboard className="size-4 text-muted-foreground" />} />
        <div className="grid gap-x-8 gap-y-6 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {SHORTCUT_GROUPS.map((g) => (
            <section key={g.title}>
              <h3 className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">{g.title}</h3>
              {g.items.map(([l, keys]) => (
                <div key={l} className="flex items-center justify-between gap-3 border-b border-border/60 py-2 text-[13px] last:border-0">
                  <span className="truncate">{l}</span>
                  <span className="flex shrink-0 gap-1">{keys.map((k) => <Kbd key={k}>{k}</Kbd>)}</span>
                </div>
              ))}
            </section>
          ))}
        </div>
      </Card>
      <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
        Error page previews:
        {["/404", "/403", "/500", "/network-error", "/api-error"].map((p) => <button key={p} className="underline hover:text-foreground" onClick={() => navigate(p)}>{p}</button>)}
      </div>
    </Page>
  );
}

/* ------------------------------- Connections ------------------------------ */
export function ConnectionsPage() {
  return (
    <Page>
      <PageHeader title="Connections" icon={<Plug />}
        description="Connect your apps so TEYNEX can use them in chat. Turn connectors on per message from the + menu." />
      <McpManager />
    </Page>
  );
}

/* --------------------------------- Skills --------------------------------- */
export function SkillsPage() {
  const [params] = useSearchParams();
  return (
    <Page>
      <PageHeader title="Skills" icon={<Blocks />}
        description="Reusable instructions that teach TEYNEX your workflows." />
      <SkillsManager initialTab={params.get("tab") === "browse" ? "browse" : "installed"} />
    </Page>
  );
}
