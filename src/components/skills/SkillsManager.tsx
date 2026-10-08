import { useEffect, useMemo, useRef, useState } from "react";
import {
  Blocks, Plus, Upload, Search, Download, Check, Star, Trash2, Pencil, Eye, RefreshCw, FileText, Code2, BarChart3, Palette, PenLine, Zap,
  MoreHorizontal, FileCode, AlertTriangle, UploadCloud, Loader2, ShieldCheck, Folder,
} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { SKILL_CATALOG, skillMarkdown } from "@/lib/mock";
import { fmtNum } from "@/lib/format";
import type { Skill, SkillCategory } from "@/lib/types";
import { Badge, Button, EmptyState, Field, IconButton, Input, Select, Switch, Tabs, TabsList, TabsTrigger, Textarea } from "@/components/ui/primitives";
import { ConfirmDialog, Dropdown, DropdownContent, DropdownItem, DropdownSeparator, DropdownTrigger, Modal } from "@/components/ui/overlay";
import { CodeBlock } from "@/components/chat/Markdown";
import { cn } from "@/utils/cn";

const CATEGORIES: SkillCategory[] = ["Documents", "Code", "Data", "Design", "Writing", "Productivity"];
const CAT_META: Record<SkillCategory, { icon: typeof FileText; color: string }> = {
  Documents: { icon: FileText, color: "#3b82f6" },
  Code: { icon: Code2, color: "#10b981" },
  Data: { icon: BarChart3, color: "#f59e0b" },
  Design: { icon: Palette, color: "#ec4899" },
  Writing: { icon: PenLine, color: "#8b5cf6" },
  Productivity: { icon: Zap, color: "#06b6d4" },
};

export function SkillIcon({ category, className }: { category: SkillCategory; className?: string }) {
  const { icon: I } = CAT_META[category];
  return (
    <span aria-hidden className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg border bg-muted/60 text-foreground/75", className)}>
      <I className="size-4" />
    </span>
  );
}

const SOURCE_LABEL = { builtin: "Built-in", marketplace: "Community", custom: "Custom" } as const;
const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);

/** Minimal SKILL.md frontmatter parser (name + description are required by the format). */
export function parseSkillMd(text: string): { ok: true; slug: string; description: string; body: string } | { ok: false; error: string } {
  const m = /^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/.exec(text.trim());
  if (!m) return { ok: false, error: "Missing YAML frontmatter (--- name / description ---)" };
  const field = (k: string) => new RegExp(`^${k}:\\s*(.+)$`, "m").exec(m[1])?.[1].trim().replace(/^["']|["']$/g, "");
  const slug = field("name"), description = field("description");
  if (!slug) return { ok: false, error: "Frontmatter is missing `name`" };
  if (!/^[a-z0-9-]{1,64}$/.test(slug)) return { ok: false, error: "`name` must be lowercase letters, numbers and dashes" };
  if (!description) return { ok: false, error: "Frontmatter is missing `description`" };
  return { ok: true, slug, description, body: m[2] };
}

/* ------------------------------ Upload modal ------------------------------ */
export function SkillUploadModal({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { installSkill, skills } = useStore();
  const [drag, setDrag] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [parsed, setParsed] = useState<ReturnType<typeof parseSkillMd> | null>(null);
  const [text, setText] = useState("");
  const [scope, setScope] = useState<"workspace" | "personal">("personal");
  const [category, setCategory] = useState<SkillCategory>("Productivity");
  const [progress, setProgress] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { if (open) { setFile(null); setParsed(null); setText(""); setProgress(null); } }, [open]);

  const read = (f: File) => {
    setFile(f); setProgress(null);
    if (/\.zip$/i.test(f.name)) {
      // A real backend unzips and validates; here we derive the manifest from the archive name.
      const slug = slugify(f.name.replace(/\.zip$/i, ""));
      setParsed(slug ? { ok: true, slug, description: `Uploaded skill package (${(f.size / 1024).toFixed(0)} KB)`, body: "" } : { ok: false, error: "Archive name is not a valid skill name" });
      setText(skillMarkdown({ slug, name: slug, description: "Uploaded skill package" }));
      return;
    }
    if (!/\.md$/i.test(f.name)) { setParsed({ ok: false, error: "Upload a SKILL.md file or a .zip skill folder" }); return; }
    const r = new FileReader();
    r.onload = () => { const t = String(r.result ?? ""); setText(t); setParsed(parseSkillMd(t)); };
    r.readAsText(f);
  };

  const exists = parsed?.ok && skills.some((s) => s.slug === parsed.slug);
  const install = () => {
    if (!parsed?.ok || !file) return;
    setProgress(0);
    const t = setInterval(() => setProgress((p) => {
      const n = Math.min(100, (p ?? 0) + 18);
      if (n >= 100) {
        clearInterval(t);
        const name = parsed.slug.split("-").map((w) => w[0]?.toUpperCase() + w.slice(1)).join(" ");
        installSkill({
          id: `sk_${Date.now()}`, slug: parsed.slug, name, description: parsed.description, category, author: "You", version: "1.0.0",
          source: "custom", enabled: true, scope, instructions: text, files: /\.zip$/i.test(file.name) ? ["SKILL.md", "…"] : ["SKILL.md"],
          triggers: [], uses: 0, updatedAt: new Date().toISOString(),
        });
        toast.success(exists ? "Skill updated" : "Skill installed", { description: `${parsed.slug} · ${scope}` });
        setTimeout(() => onOpenChange(false), 150);
      }
      return n;
    }), 110);
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} size="lg" title="Upload skill"
      description="A skill is a folder with a SKILL.md file (name + description frontmatter) and optional scripts or reference files."
      footer={<>
        <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button size="sm" icon={<Download />} disabled={!parsed?.ok || progress !== null} loading={progress !== null && progress < 100} onClick={install}>
          {exists ? "Replace skill" : "Install skill"}
        </Button>
      </>}>
      <div className="space-y-4">
        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) read(f); }}
          onClick={() => input.current?.click()} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
          role="button" tabIndex={0} aria-label="Choose a skill file"
          className={cn("flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-6 py-8 text-center transition-colors hover:bg-muted/50", drag && "border-accent bg-accent/5")}
        >
          <UploadCloud className={cn("mb-2 size-6 text-muted-foreground", drag && "text-accent")} />
          <p className="text-[13px] font-medium">{file ? file.name : <>Drop <span className="font-mono">SKILL.md</span> or a <span className="font-mono">.zip</span> here</>}</p>
          <p className="mt-1 text-xs text-muted-foreground">{file ? `${(file.size / 1024).toFixed(1)} KB · click to choose another` : "or click to browse · max 10 MB"}</p>
          <input ref={input} type="file" accept=".md,.zip" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) read(f); e.target.value = ""; }} />
        </div>

        {parsed && !parsed.ok && (
          <div className="flex items-center gap-2 rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-xs text-danger" role="alert"><AlertTriangle className="size-4" />{parsed.error}</div>
        )}

        {parsed?.ok && (
          <div className="animate-fade-in space-y-3">
            <div className="flex items-start gap-3 rounded-lg border bg-subtle p-3">
              <SkillIcon category={category} />
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[13px] font-semibold">{parsed.slug}</p>
                <p className="text-xs text-muted-foreground">{parsed.description}</p>
              </div>
              <Badge tone={exists ? "warning" : "success"}>{exists ? "Will replace" : <><Check className="size-3" />Valid</>}</Badge>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Category"><Select value={category} onValueChange={(v) => setCategory(v as SkillCategory)} label="Category" options={CATEGORIES.map((c) => ({ value: c, label: c }))} /></Field>
              <Field label="Available to"><Select value={scope} onValueChange={(v) => setScope(v as "workspace" | "personal")} label="Scope" options={[{ value: "personal", label: "Only me" }, { value: "workspace", label: "Whole workspace" }]} /></Field>
            </div>
            {text && <CodeBlock code={text.slice(0, 1200)} lang="markdown" className="my-0 max-h-56 overflow-auto" />}
            <p className="flex items-start gap-2 text-[11px] text-muted-foreground"><ShieldCheck className="mt-px size-3.5 shrink-0" />Skills can include scripts. Only install skills from sources you trust.</p>
          </div>
        )}
        {progress !== null && (
          <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-accent transition-all" style={{ width: `${progress}%` }} /></div>
        )}
      </div>
    </Modal>
  );
}

/* ------------------------------ Editor modal ------------------------------ */
export function SkillEditorModal({ open, onOpenChange, initial }: { open: boolean; onOpenChange: (v: boolean) => void; initial?: Skill | null }) {
  const { installSkill, updateSkill, skills } = useStore();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<SkillCategory>("Productivity");
  const [triggers, setTriggers] = useState("");
  const [body, setBody] = useState("");
  const [scope, setScope] = useState<"workspace" | "personal">("personal");

  useEffect(() => {
    if (!open) return;
    setName(initial?.name ?? ""); setDescription(initial?.description ?? ""); setCategory(initial?.category ?? "Productivity");
    setTriggers(initial?.triggers.join("\n") ?? ""); setScope(initial?.scope ?? "personal");
    setBody(initial ? (parseSkillMd(initial.instructions) as { body?: string }).body ?? "" : "1. \n2. \n3. ");
  }, [open, initial]);

  const slug = initial?.slug ?? slugify(name);
  const clash = !initial && skills.some((s) => s.slug === slug);
  const valid = name.trim().length >= 2 && description.trim().length >= 10 && !clash;
  const md = skillMarkdown({ slug: slug || "my-skill", name: name || "My skill", description: description || "…", triggers: triggers.split("\n").map((t) => t.trim()).filter(Boolean), body: body.trim() || undefined });

  const save = () => {
    const tr = triggers.split("\n").map((t) => t.trim()).filter(Boolean);
    if (initial) {
      updateSkill(initial.id, { name, description, category, triggers: tr, scope, instructions: md, version: bump(initial.version), updatedAt: new Date().toISOString() });
      toast.success("Skill saved", { description: `${slug} · v${bump(initial.version)}` });
    } else {
      installSkill({ id: `sk_${Date.now()}`, slug, name, description, category, author: "You", version: "1.0.0", source: "custom", enabled: true, scope, instructions: md, files: ["SKILL.md"], triggers: tr, uses: 0, updatedAt: new Date().toISOString() });
      toast.success("Skill created", { description: slug });
    }
    onOpenChange(false);
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} size="xl" title={initial ? `Edit ${initial.name}` : "Create skill"}
      description="Describe when the skill applies and what TEYNEX should do. The description decides when the model loads it."
      footer={<><Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>Cancel</Button><Button size="sm" disabled={!valid} onClick={save}>{initial ? "Save skill" : "Create skill"}</Button></>}>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3.5">
          <Field label="Name" htmlFor="sk-name" hint={slug && <span className="font-mono">{slug}</span>} error={clash ? "A skill with this name is already installed" : undefined}>
            <Input id="sk-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Release notes" autoFocus invalid={clash} />
          </Field>
          <Field label="Description" htmlFor="sk-desc" hint={`${description.length}/200`}>
            <Textarea id="sk-desc" rows={2} maxLength={200} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What it does and when to use it (min. 10 characters)" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category"><Select value={category} onValueChange={(v) => setCategory(v as SkillCategory)} label="Category" options={CATEGORIES.map((c) => ({ value: c, label: c }))} /></Field>
            <Field label="Available to"><Select value={scope} onValueChange={(v) => setScope(v as "workspace" | "personal")} label="Scope" options={[{ value: "personal", label: "Only me" }, { value: "workspace", label: "Workspace" }]} /></Field>
          </div>
          <Field label="Triggers" htmlFor="sk-trig" hint="one per line">
            <Textarea id="sk-trig" rows={3} value={triggers} onChange={(e) => setTriggers(e.target.value)} placeholder={"write release notes\nsummarize merged PRs"} />
          </Field>
          <Field label="Instructions" htmlFor="sk-body" hint="Markdown">
            <Textarea id="sk-body" rows={7} value={body} onChange={(e) => setBody(e.target.value)} className="font-mono text-xs leading-relaxed" />
          </Field>
        </div>
        <div className="min-w-0">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium"><FileCode className="size-3.5" />SKILL.md preview</p>
          <CodeBlock code={md} lang="markdown" className="my-0" />
        </div>
      </div>
    </Modal>
  );
}
const bump = (v: string) => { const p = v.split(".").map(Number); p[2] = (p[2] ?? 0) + 1; return p.join("."); };

/* ------------------------------ Detail modal ------------------------------ */
function SkillDetailModal({ skill, onOpenChange }: { skill: Skill | null; onOpenChange: (v: boolean) => void }) {
  return (
    <Modal open={!!skill} onOpenChange={onOpenChange} size="lg" title={skill?.name} description={skill?.description}
      footer={<Button size="sm" onClick={() => onOpenChange(false)}>Done</Button>}>
      {skill && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            {[["Version", `v${skill.version}`], ["Source", SOURCE_LABEL[skill.source]], ["Author", skill.author], ["Used", `${fmtNum(skill.uses)}×`]].map(([k, v]) => (
              <div key={k} className="rounded-md border p-2"><p className="text-[10px] text-muted-foreground">{k}</p><p className="truncate font-medium">{v}</p></div>
            ))}
          </div>
          <div>
            <p className="mb-1.5 text-xs font-medium">Files</p>
            <div className="divide-y rounded-lg border">
              {skill.files.map((f) => (
                <div key={f} className="flex items-center gap-2 px-3 py-1.5 font-mono text-xs">
                  {f.includes("/") ? <Folder className="size-3.5 text-muted-foreground" /> : <FileText className="size-3.5 text-muted-foreground" />}
                  <span className="text-muted-foreground">{skill.slug}/</span>{f}
                </div>
              ))}
            </div>
          </div>
          <CodeBlock code={skill.instructions} lang="markdown" className="my-0" />
        </div>
      )}
    </Modal>
  );
}

/* ------------------------------- Installed row ---------------------------- */
function InstalledSkill({ s, onView, onEdit }: { s: Skill; onView: () => void; onEdit: () => void }) {
  const { updateSkill, uninstallSkill } = useStore();
  const [del, setDel] = useState(false);
  return (
    <div className="group flex items-center gap-3 px-3.5 py-2.5">
      <button onClick={onView} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`View ${s.name}`}>
        <SkillIcon category={s.category} className={cn(!s.enabled && "opacity-50")} />
        <span className="min-w-0">
          <span className="flex items-center gap-2">
            <span className={cn("truncate text-[13.5px] font-medium", !s.enabled && "text-muted-foreground")}>{s.name}</span>
            <span className={cn("shrink-0 text-[11px]", s.source === "custom" ? "text-accent" : "text-muted-foreground")}>{SOURCE_LABEL[s.source]}</span>
            {s.scope === "personal" && <span className="shrink-0 text-[11px] text-muted-foreground">· Only me</span>}
          </span>
          <span className="block truncate text-xs text-muted-foreground">{s.description}</span>
        </span>
      </button>
      <span className="hidden shrink-0 text-[11px] tabular-nums text-muted-foreground/70 md:block">{fmtNum(s.uses)} uses</span>
      <Switch checked={s.enabled} label={`${s.name} enabled`} onCheckedChange={(v) => { updateSkill(s.id, { enabled: v }); toast.success(v ? "Skill enabled" : "Skill disabled", { description: s.name }); }} />
      <Dropdown>
        <DropdownTrigger asChild><IconButton size="sm" label={`${s.name} actions`} tooltip={false}><MoreHorizontal /></IconButton></DropdownTrigger>
        <DropdownContent className="w-48">
          <DropdownItem onSelect={onView}><Eye />View SKILL.md</DropdownItem>
          {s.source === "custom" && <DropdownItem onSelect={onEdit}><Pencil />Edit</DropdownItem>}
          {s.source !== "custom" && <DropdownItem onSelect={() => { updateSkill(s.id, { version: bump(s.version), updatedAt: new Date().toISOString() }); toast.success("Skill updated", { description: `${s.name} · v${bump(s.version)}` }); }}><RefreshCw />Check for update</DropdownItem>}
          <DropdownItem onSelect={() => { const blob = new Blob([s.instructions], { type: "text/markdown" }); const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `${s.slug}-SKILL.md` }); a.click(); toast.success("SKILL.md downloaded"); }}><Download />Download</DropdownItem>
          <DropdownSeparator />
          <DropdownItem danger onSelect={() => setDel(true)}><Trash2 />Uninstall</DropdownItem>
        </DropdownContent>
      </Dropdown>
      <ConfirmDialog open={del} onOpenChange={setDel} title={`Uninstall ${s.name}?`} description="TEYNEX will stop using this skill in new conversations." confirmLabel="Uninstall"
        onConfirm={() => { uninstallSkill(s.id); toast.success("Skill uninstalled", { description: s.name }); }} />
    </div>
  );
}

/* ------------------------------- Catalog card ----------------------------- */
function CatalogSkill({ s, installed, onView }: { s: Skill; installed: boolean; onView: () => void }) {
  const { installSkill } = useStore();
  const [busy, setBusy] = useState(false);
  const install = () => {
    setBusy(true);
    setTimeout(() => {
      installSkill({ ...s, id: `sk_${Date.now()}`, enabled: true, uses: 0, updatedAt: new Date().toISOString() });
      setBusy(false);
      toast.success("Skill installed", { description: `${s.name} is now available in the + menu` });
    }, 900);
  };
  return (
    <div className="flex items-start gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-ring/50">
      <SkillIcon category={s.category} />
      <div className="min-w-0 flex-1">
        <button onClick={onView} className="block max-w-full truncate text-left text-[13.5px] font-medium hover:underline">{s.name}</button>
        <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{s.description}</p>
        <p className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground/80">
          <span>{s.author}</span>
          {s.rating && <span className="flex items-center gap-0.5"><Star className="size-3 fill-warning text-warning" />{s.rating}</span>}
          {s.installs && <span>{fmtNum(s.installs)} installs</span>}
        </p>
      </div>
      {installed
        ? <span className="flex h-7 shrink-0 items-center gap-1 text-xs font-medium text-success"><Check className="size-3.5" />Installed</span>
        : <Button size="sm" variant="outline" disabled={busy} icon={busy ? <Loader2 className="animate-spin" /> : undefined} onClick={install}>{busy ? "Installing" : "Install"}</Button>}
    </div>
  );
}

/* --------------------------------- Manager -------------------------------- */
export function SkillsManager({ initialTab = "installed" }: { initialTab?: "installed" | "browse" }) {
  const { skills } = useStore();
  const [tab, setTab] = useState<string>(initialTab);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<"All" | SkillCategory>("All");
  const [upload, setUpload] = useState(false);
  const [editor, setEditor] = useState<{ open: boolean; skill?: Skill | null }>({ open: false });
  const [view, setView] = useState<Skill | null>(null);
  useEffect(() => setTab(initialTab), [initialTab]);

  const match = (s: Skill) => (cat === "All" || s.category === cat) && (s.name + s.slug + s.description).toLowerCase().includes(q.trim().toLowerCase());
  const installed = useMemo(() => skills.filter(match), [skills, q, cat]); // eslint-disable-line react-hooks/exhaustive-deps
  const catalog = useMemo(() => SKILL_CATALOG.filter(match), [q, cat]); // eslint-disable-line react-hooks/exhaustive-deps
  const installedSlugs = new Set(skills.map((s) => s.slug));
  const enabledCount = skills.filter((s) => s.enabled).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={tab} onValueChange={(v) => { setTab(v); setQ(""); }}>
          <TabsList>
            <TabsTrigger value="installed">Installed <span className="tabular-nums text-muted-foreground">{skills.length}</span></TabsTrigger>
            <TabsTrigger value="browse">Browse <span className="tabular-nums text-muted-foreground">{SKILL_CATALOG.length}</span></TabsTrigger>
          </TabsList>
        </Tabs>
        <Input icon={<Search />} placeholder="Search skills…" value={q} onChange={(e) => setQ(e.target.value)} className="w-full sm:w-56" aria-label="Search skills" />
        <div className="ml-auto flex gap-2">
          <Button variant="outline" icon={<Upload />} onClick={() => setUpload(true)}>Upload</Button>
          <Button icon={<Plus />} onClick={() => setEditor({ open: true, skill: null })}>Create</Button>
        </div>
      </div>

      <div className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1">
        {(["All", ...CATEGORIES] as const).map((c) => (
          <button key={c} onClick={() => setCat(c)} aria-pressed={cat === c}
            className={cn("h-7 shrink-0 rounded-full px-3 text-xs font-medium transition-colors", cat === c ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>{c}</button>
        ))}
      </div>

      {tab === "installed" ? (
        installed.length === 0 ? (
          <EmptyState icon={<Blocks />} title={q || cat !== "All" ? "No matching skills" : "No skills installed"} description="Skills teach TEYNEX repeatable workflows — install one or upload your own."
            action={<Button onClick={() => setTab("browse")}>Browse skills</Button>} />
        ) : (
          <>
            <p className="text-xs text-muted-foreground">{enabledCount} of {skills.length} enabled · enabled skills load automatically when a request matches</p>
            <div className="divide-y divide-border/70 overflow-hidden rounded-xl border bg-card">
              {installed.map((s) => <InstalledSkill key={s.id} s={s} onView={() => setView(s)} onEdit={() => setEditor({ open: true, skill: s })} />)}
            </div>
          </>
        )
      ) : catalog.length === 0 ? <EmptyState icon={<Search />} title="No skills match" /> : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {catalog.map((s) => <CatalogSkill key={s.id} s={s} installed={installedSlugs.has(s.slug)} onView={() => setView(s)} />)}
        </div>
      )}

      <SkillUploadModal open={upload} onOpenChange={setUpload} />
      <SkillEditorModal open={editor.open} onOpenChange={(o) => setEditor({ open: o })} initial={editor.skill} />
      <SkillDetailModal skill={view} onOpenChange={(o) => !o && setView(null)} />
    </div>
  );
}
