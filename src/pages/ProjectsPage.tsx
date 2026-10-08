import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FolderKanban, Clock, Plus, MoreHorizontal, Pencil, Trash2, MessageSquare, Files, Coins, LayoutGrid, BookOpen, Settings, ArrowLeft, SquarePen, Search, FileText } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { fmtAgo, fmtBytes, fmtNum, ModelIcon } from "@/lib/format";
import { Page } from "@/components/layout/AppShell";
import {Button, Card, CardHeader, EmptyState, Field, Input, PageHeader, Skeleton, Textarea, UsageCard, Progress, SettingsSection, SettingsRow, Switch, Select} from "@/components/ui/primitives";
import { Modal, ConfirmDialog, Dropdown, DropdownTrigger, DropdownContent, DropdownItem, DropdownSeparator } from "@/components/ui/overlay";
import { FileDropzone, FileTypeIcon } from "@/components/files/FileDropzone";
import { cn } from "@/utils/cn";

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#71717a"];
const schema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(48, "Keep it under 48 characters"),
  description: z.string().max(200, "Max 200 characters").optional(),
  instructions: z.string().max(4000).optional(),
  color: z.string(),
});
type FormValues = z.infer<typeof schema>;

function ProjectForm({ open, onOpenChange, initial, onSubmit, title }: { open: boolean; onOpenChange: (v: boolean) => void; initial?: Partial<FormValues>; onSubmit: (v: FormValues) => void; title: string }) {
  const { register, handleSubmit, formState: { errors }, watch, setValue, reset } = useForm<FormValues>({
    resolver: zodResolver(schema), defaultValues: { name: "", description: "", instructions: "", color: COLORS[0], ...initial },
  });
  useEffect(() => { if (open) reset({ name: "", description: "", instructions: "", color: COLORS[0], ...initial }); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const color = watch("color");
  return (
    <Modal open={open} onOpenChange={onOpenChange} title={title} description="Projects group chats, files, and instructions."
      footer={<><Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cancel</Button><Button size="sm" onClick={handleSubmit((v) => { onSubmit(v); onOpenChange(false); })}>Save project</Button></>}>
      <form className="space-y-4" onSubmit={handleSubmit((v) => { onSubmit(v); onOpenChange(false); })}>
        <Field label="Name" htmlFor="p-name" error={errors.name?.message}><Input id="p-name" {...register("name")} invalid={!!errors.name} placeholder="e.g. Atlas API" autoFocus /></Field>
        <Field label="Description" htmlFor="p-desc" error={errors.description?.message} hint="Optional"><Input id="p-desc" {...register("description")} placeholder="What is this project about?" /></Field>
        <Field label="Custom instructions" htmlFor="p-ins" hint="Applied to every chat"><Textarea id="p-ins" rows={4} {...register("instructions")} placeholder="Tone, conventions, context the AI should always know…" /></Field>
        <Field label="Color">
          <div className="flex gap-2">
            {COLORS.map((c) => (
              <button type="button" key={c} onClick={() => setValue("color", c)} aria-label={`Color ${c}`} className={cn("size-6 rounded-md ring-offset-2 ring-offset-background", color === c && "ring-2 ring-foreground")} style={{ background: c }} />
            ))}
          </div>
        </Field>
      </form>
    </Modal>
  );
}

export function ProjectsPage() {
  const { projects, addProject, deleteProject, updateProject } = useStore();
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  useEffect(() => { const t = setTimeout(() => setLoading(false), 450); return () => clearTimeout(t); }, []);
  const list = projects.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));
  const editingP = projects.find((p) => p.id === editing);

  return (
    <Page>
      <PageHeader title="Projects" description="Organize chats, files, and instructions by workstream." icon={<FolderKanban />}
        actions={<><Input icon={<Search />} placeholder="Search projects…" value={q} onChange={(e) => setQ(e.target.value)} className="w-full sm:w-56" aria-label="Search projects" /><Button icon={<Plus />} onClick={() => setCreating(true)}>New project</Button></>} />
      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-lg" />)}</div>
      ) : list.length === 0 ? (
        <EmptyState icon={<FolderKanban />} title={q ? "No projects match your search" : "No projects yet"} description="Create a project to keep related chats and files together." action={<Button icon={<Plus />} onClick={() => setCreating(true)}>Create project</Button>} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => (
            <Card key={p.id} className="group relative flex flex-col overflow-hidden p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-ring/50 hover:shadow-[0_8px_24px_-12px_rgba(0,0,0,.18)]">
              <span aria-hidden className="absolute inset-x-0 top-0 h-0.5 opacity-80" style={{ background: p.color }} />
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl text-[15px] font-semibold text-white shadow-[inset_0_-1px_0_rgba(0,0,0,.15)]" style={{ background: p.color }}>{p.name[0]}</span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <Link to={`/projects/${p.id}`} className="block truncate text-[14px] font-semibold tracking-tight after:absolute after:inset-0">{p.name}</Link>
                  <p className="mt-0.5 line-clamp-2 min-h-[2lh] text-xs leading-relaxed text-muted-foreground">{p.description || "No description"}</p>
                </div>
                <Dropdown>
                  <DropdownTrigger asChild><button aria-label="Project options" className="relative z-10 -mr-1 -mt-1 rounded-md p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground focus:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100 touch:opacity-100"><MoreHorizontal className="size-4" /></button></DropdownTrigger>
                  <DropdownContent>
                    <DropdownItem onSelect={() => navigate(`/projects/${p.id}`)}><FolderKanban />Open</DropdownItem>
                    <DropdownItem onSelect={() => setEditing(p.id)}><Pencil />Rename / edit</DropdownItem>
                    <DropdownSeparator />
                    <DropdownItem danger onSelect={() => setDeleting(p.id)}><Trash2 />Delete</DropdownItem>
                  </DropdownContent>
                </Dropdown>
              </div>
              <div className="mt-5 flex items-center gap-4 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5" title="Chats"><MessageSquare className="size-3.5" /><span className="tabular-nums text-foreground/80">{p.chats}</span> chats</span>
                <span className="flex items-center gap-1.5" title="Files"><Files className="size-3.5" /><span className="tabular-nums text-foreground/80">{p.files}</span> files</span>
                <span className="ml-auto">{fmtAgo(p.updatedAt)}</span>
              </div>
            </Card>
          ))}
          <button onClick={() => setCreating(true)} className="flex min-h-[132px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed text-[13px] text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground">
            <Plus className="size-5" />New project
          </button>
        </div>
      )}
      <ProjectForm open={creating} onOpenChange={setCreating} title="Create project" onSubmit={(v) => {
        const id = `p${Date.now()}`;
        addProject({ id, name: v.name, description: v.description ?? "", instructions: v.instructions ?? "", color: v.color, updatedAt: new Date().toISOString(), files: 0, chats: 0, tokens: 0 });
        toast.success("Project created", { description: v.name });
        navigate(`/projects/${id}`);
      }} />
      <ProjectForm open={!!editingP} onOpenChange={(o) => !o && setEditing(null)} title="Edit project" initial={editingP} onSubmit={(v) => { updateProject(editing!, v); toast.success("Project updated"); }} />
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title="Delete project?" description="Chats will be kept but unassigned. Project files and instructions will be removed." onConfirm={() => { deleteProject(deleting!); toast.success("Project deleted"); }} />
    </Page>
  );
}

const TABS = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "chats", label: "Chats", icon: MessageSquare },
  { id: "files", label: "Files", icon: Files },
  { id: "knowledge", label: "Knowledge", icon: BookOpen },
  { id: "settings", label: "Settings", icon: Settings },
];

export function ProjectDetailPage() {
  const { id } = useParams();
  const { projects, conversations, files, addFiles, updateProject, deleteProject } = useStore();
  const navigate = useNavigate();
  const p = projects.find((x) => x.id === id);
  const [tab, setTab] = useState("overview");
  const [confirm, setConfirm] = useState(false);
  const [instructions, setInstructions] = useState(p?.instructions ?? "");
  if (!p) return <Page><EmptyState icon={<FolderKanban />} title="Project not found" description="It may have been deleted or you don't have access." action={<Button onClick={() => navigate("/projects")}>Back to projects</Button>} /></Page>;
  const chats = conversations.filter((c) => c.projectId === p.id);
  const pFiles = files.filter((f) => f.projectId === p.id);

  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row">
      <aside className="shrink-0 border-b md:w-52 md:border-b-0 md:border-r">
        <div className="p-3">
          <Link to="/projects" className="mb-3 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" />Projects</Link>
          <div className="flex items-center gap-2">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md text-xs font-semibold text-white" style={{ background: p.color }}>{p.name[0]}</span>
            <span className="truncate text-[13px] font-semibold">{p.name}</span>
          </div>
        </div>
        <nav className="no-scrollbar flex gap-0.5 overflow-x-auto px-2 pb-2 md:flex-col" aria-label="Project sections">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} aria-current={tab === t.id} className={cn("flex h-8 shrink-0 items-center gap-2 rounded-md px-2 text-[13px] font-medium", tab === t.id ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>
              <t.icon className="size-4" />{t.label}
            </button>
          ))}
        </nav>
      </aside>
      <div className="min-h-0 flex-1">
        <Page>
          <PageHeader title={p.name} description={p.description}
            actions={<><Button variant="outline" icon={<Pencil />} onClick={() => setTab("settings")}>Edit</Button><Button icon={<SquarePen />} onClick={() => navigate("/chat")}>New chat in project</Button></>} />
          {tab === "overview" && (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <UsageCard label="Chats" value={Math.max(p.chats, chats.length)} icon={<MessageSquare />} hint="all time" />
                <UsageCard label="Files" value={Math.max(p.files, pFiles.length)} icon={<Files />} hint={`${fmtBytes(pFiles.reduce((a, f) => a + f.size, 0))} indexed`} />
                <UsageCard label="Last updated" value={fmtAgo(p.updatedAt).replace(" ago", "")} icon={<Clock />} hint="ago" />
                <UsageCard label="Tokens" value={fmtNum(p.tokens)} icon={<Coins />} delta={12} hint="vs last month" />
              </div>
              <div className="grid gap-3 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                  <CardHeader title="Instructions" description="Applied to every chat in this project" actions={<Button size="sm" variant="ghost" onClick={() => setTab("settings")}>Edit</Button>} />
                  <p className="whitespace-pre-wrap p-4 text-[13px] text-muted-foreground">{p.instructions || "No instructions yet."}</p>
                </Card>
                <Card>
                  <CardHeader title="Usage this month" />
                  <div className="space-y-3 p-4 text-xs">
                    {[["Chat", 64], ["Code", 22], ["Design", 14]].map(([k, v]) => (
                      <div key={k}><div className="mb-1 flex justify-between"><span>{k}</span><span className="tabular-nums text-muted-foreground">{v}%</span></div><Progress value={+v} tone="primary" /></div>
                    ))}
                  </div>
                </Card>
              </div>
              <Card>
                <CardHeader title="Recent chats" description="Conversations in this project" actions={<Button size="sm" variant="ghost" onClick={() => setTab("chats")}>View all</Button>} />
                {chats.length ? (
                  <div className="divide-y divide-border/60">{chats.slice(0, 4).map((c) => (
                    <Link key={c.id} to={`/chat/${c.id}`} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/40">
                      <ModelIcon id={c.model} boxed /><span className="min-w-0 flex-1 truncate text-[13px] font-medium">{c.title}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{fmtAgo(c.updatedAt)}</span>
                    </Link>
                  ))}</div>
                ) : <div className="p-4"><EmptyState icon={<MessageSquare />} title="No chats yet" description="Start a chat to work with this project's context." action={<Button size="sm" variant="outline" onClick={() => navigate("/chat")}>New chat</Button>} className="py-8" /></div>}
              </Card>
            </>
          )}
          {tab === "chats" && (chats.length ? (
            <Card className="divide-y">{chats.map((c) => (
              <Link key={c.id} to={`/chat/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50"><ModelIcon id={c.model} boxed /><span className="flex-1 truncate text-[13px] font-medium">{c.title}</span><span className="shrink-0 text-xs text-muted-foreground">{fmtAgo(c.updatedAt)}</span></Link>
            ))}</Card>
          ) : <EmptyState icon={<MessageSquare />} title="No chats in this project" description="Move chats here from the sidebar, or start a new one." action={<Button onClick={() => navigate("/chat")}>Start new chat</Button>} />)}
          {tab === "files" && (
            <div className="space-y-3">
              <FileDropzone projectId={p.id} onUploaded={(f) => { addFiles(f); updateProject(p.id, { files: p.files + f.length }); }} />
              {pFiles.length ? <Card className="divide-y">{pFiles.map((f) => (
                <div key={f.id} className="flex items-center gap-3 px-4 py-2.5"><FileTypeIcon type={f.type} /><div className="min-w-0 flex-1"><p className="truncate text-[13px] font-medium">{f.name}</p><p className="text-xs text-muted-foreground">{f.type} · {fmtBytes(f.size)} · {fmtAgo(f.uploadedAt)}</p></div></div>
              ))}</Card> : <EmptyState icon={<Files />} title="No files yet" description="Upload files to give TEYNEX project context." />}
            </div>
          )}
          {tab === "knowledge" && (
            <div className="grid gap-3 md:grid-cols-2">
              <Card><CardHeader title="Knowledge base" description="Files are chunked and embedded for retrieval" />
                <div className="space-y-3 p-4 text-[13px]">
                  <div className="flex justify-between"><span className="text-muted-foreground">Indexed documents</span><span className="tabular-nums">{p.files}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Chunks</span><span className="tabular-nums">{fmtNum(p.files * 142)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Storage</span><span>{(p.files * 0.8).toFixed(1)} MB / 500 MB</span></div>
                  <Progress value={p.files * 0.16} />
                </div>
              </Card>
              <Card><CardHeader title="Sources" />
                <div className="divide-y">{[["Uploaded files", FileText, true], ["Project chats", MessageSquare, true]].map(([l, I, on]) => { const Icon = I as typeof FileText; return (
                  <SettingsRow key={l as string} label={l as string}><Icon className="size-4 text-muted-foreground" /><Switch checked={on as boolean} onCheckedChange={() => toast.success("Knowledge source updated")} label={l as string} /></SettingsRow>
                ); })}</div>
              </Card>
            </div>
          )}
          {tab === "settings" && (
            <div className="space-y-4">
              <SettingsSection title="General" footer={<Button size="sm" onClick={() => { updateProject(p.id, { instructions }); toast.success("Settings saved"); }}>Save changes</Button>}>
                <SettingsRow label="Project name"><Input defaultValue={p.name} onBlur={(e) => e.target.value.trim() && updateProject(p.id, { name: e.target.value.trim() })} className="w-full sm:w-64" aria-label="Project name" /></SettingsRow>
                <SettingsRow label="Default model"><Select value="teynex-auto" onValueChange={() => toast.success("Default model updated")} options={[{ value: "teynex", label: "TEYNEX" }, { value: "teynex-auto", label: "TEYNEX Auto" }, { value: "teynex-pro", label: "TEYNEX Pro" }, { value: "teynex-code", label: "TEYNEX Code" }]} className="w-44" label="Default model" /></SettingsRow>
                <div className="space-y-1.5 px-4 py-3"><p className="text-[13px] font-medium">Instructions</p><Textarea rows={5} value={instructions} onChange={(e) => setInstructions(e.target.value)} aria-label="Project instructions" /></div>
              </SettingsSection>
              <SettingsSection title="Danger zone">
                <SettingsRow label="Delete project" description="Permanently remove this project and its files."><Button variant="danger" size="sm" icon={<Trash2 />} onClick={() => setConfirm(true)}>Delete project</Button></SettingsRow>
              </SettingsSection>
            </div>
          )}
        </Page>
      </div>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={`Delete ${p.name}?`} description="This removes the project, its files and instructions." onConfirm={() => { deleteProject(p.id); toast.success("Project deleted"); navigate("/projects"); }} />
    </div>
  );
}
