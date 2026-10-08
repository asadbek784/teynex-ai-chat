import { useState } from "react";
import { useParams } from "react-router-dom";
import {
  Plus, Pencil, Trash2, Power, Zap, ArrowUp, ArrowDown, Palette, Globe, Cpu, Database, HardDrive, Layers, Network, RefreshCw, Settings, Boxes, Server,
  Shield, PenTool, Mic, Files, Gauge, Bell, Wrench, Search, Copy, Inbox, Info, ChevronDown, Plug, Blocks,
} from "lucide-react";
import { toast } from "sonner";
import { useStore, ACCENTS, type AccentKey } from "@/lib/store";
import { fmtAgo, fmtNum, ModelIcon } from "@/lib/format";
import type { ApiSlot, SearchProvider } from "@/lib/types";
import { AdminPage } from "@/components/admin/AdminLayout";
import { ApiConfigModal, HealthSummary, ProviderCard, ProviderLogo, RoutingChain, testApi } from "@/components/admin/providers";
import { AreaTrend } from "@/components/admin/charts";
import { timeSeries } from "@/lib/mock";
import {
  Badge, Button, Card, CardHeader, EmptyState, Field, IconButton, Input, Kbd, PageHeader, Progress, Select, SettingsRow, SettingsSection, Skeleton, Slider,
  StatusBadge, StatusDot, Switch, Tabs, TabsContent, TabsList, TabsTrigger, Textarea, Tooltip, UsageCard,
} from "@/components/ui/primitives";
import { ConfirmDialog, Dropdown, DropdownContent, DropdownItem, DropdownTrigger, Modal, Drawer } from "@/components/ui/overlay";
import { ApiKeyDisplay, newMasked } from "@/components/ui/api-key";
import { ModelSelector } from "@/components/chat/ModelSelector";
import { AssistantMessage, ToolCallCard, ReasoningBlock, AttachmentPreview } from "@/components/chat/Message";
import { CodeBlock } from "@/components/chat/Markdown";
import { SettingsNav, VoiceSettings } from "@/pages/SettingsPage";
import { McpManager } from "@/components/mcp/McpManager";
import { SkillsManager } from "@/components/skills/SkillsManager";
import { cn } from "@/utils/cn";

/* -------------------------------- Design API ------------------------------- */
export function AdminDesign() {
  const { models, setModelApis, updateModel } = useStore();
  const design = models.find((m) => m.id === "design");
  const [editing, setEditing] = useState<ApiSlot | null>(null);
  const [adding, setAdding] = useState(false);
  const [del, setDel] = useState<ApiSlot | null>(null);
  const [testing, setTesting] = useState<string | null>(null);
  if (!design) return <AdminPage><EmptyState icon={<Palette />} title="Design model not configured" /></AdminPage>;
  const apis = design.apis;
  const setApis = (a: ApiSlot[]) => setModelApis("design", a);
  const move = (i: number, d: -1 | 1) => { const n = [...apis]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); setApis(n); toast.success("Priority updated"); };

  return (
    <AdminPage>
      <PageHeader title="Design API" description="Providers powering the Design workspace — separate from chat model routing." icon={<Palette />}
        actions={<><span className="flex items-center gap-2 text-xs text-muted-foreground">Design enabled<Switch checked={design.enabled} onCheckedChange={(v) => { updateModel("design", { enabled: v }); toast[v ? "success" : "warning"](v ? "Design enabled" : "Model disabled", { description: "Design" }); }} label="Design enabled" /></span><Button icon={<Plus />} onClick={() => setAdding(true)}>Add API</Button></>} />
      <HealthSummary apis={apis} />
      <Card className="p-3.5"><p className="mb-2.5 text-xs font-medium">Routing</p><RoutingChain apis={apis} /></Card>
      <Card className="overflow-hidden">
        <CardHeader title={`Design APIs (${apis.length})`} description="Ordered by priority. The first healthy API serves each generation." />
        {apis.length === 0 ? <div className="p-4"><EmptyState icon={<Palette />} title="No Design APIs" action={<Button icon={<Plus />} onClick={() => setAdding(true)}>Add API</Button>} /></div> : (
          <div className="divide-y">
            {apis.map((a, i) => (
              <div key={a.id} className={cn("grid gap-3 p-3.5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_120px_140px_auto] lg:items-center", !a.enabled && "opacity-70")}>
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded bg-muted font-mono text-[10px] font-semibold">{i + 1}</span>
                  <ProviderLogo provider={a.provider} />
                  <div className="min-w-0"><p className="text-[11px] text-muted-foreground">Design API #{i + 1}</p><p className="truncate text-[13px] font-semibold">{a.name}</p><p className="truncate font-mono text-[11px] text-muted-foreground">{a.provider} · {a.model}</p></div>
                </div>
                <ApiKeyDisplay masked={a.keyMasked} compact onRotate={() => setApis(apis.map((x) => (x.id === a.id ? { ...x, keyMasked: newMasked("sk-") } : x)))} />
                <StatusBadge status={a.enabled ? a.status : "disabled"} />
                <div className="text-xs"><p className="tabular-nums">{fmtNum(a.requests)} req · {fmtNum(a.tokens)} tok</p><Progress value={a.quota * 100} className="mt-1" tone={a.quota > 0.8 ? "warning" : "primary"} /></div>
                <div className="flex flex-wrap items-center gap-0.5">
                  <IconButton size="sm" label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></IconButton>
                  <IconButton size="sm" label="Move down" disabled={i === apis.length - 1} onClick={() => move(i, 1)}><ArrowDown /></IconButton>
                  <IconButton size="sm" label="Test connection" onClick={async () => { setTesting(a.id); await testApi(a); setTesting(null); }}>{testing === a.id ? <RefreshCw className="animate-spin" /> : <Zap />}</IconButton>
                  <IconButton size="sm" label="Edit" onClick={() => setEditing(a)}><Pencil /></IconButton>
                  <IconButton size="sm" label={a.enabled ? "Disable" : "Enable"} onClick={() => { setApis(apis.map((x) => (x.id === a.id ? { ...x, enabled: !x.enabled, status: x.enabled ? "disabled" : "healthy" } : x))); toast.success(a.enabled ? "API disabled" : "API enabled"); }}><Power /></IconButton>
                  <IconButton size="sm" label="Delete" className="hover:text-danger" onClick={() => setDel(a)}><Trash2 /></IconButton>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      <SettingsSection title="Generation defaults" footer={<Button size="sm" onClick={() => toast.success("Settings saved")}>Save</Button>}>
        <SettingsRow label="Max generations per user / day"><Input type="number" defaultValue={50} className="w-28" aria-label="Max generations" /></SettingsRow>
        <SettingsRow label="Image output resolution"><Select value="1024" onValueChange={() => toast.success("Saved")} className="w-36" label="Resolution" options={[{ value: "512", label: "512 × 512" }, { value: "1024", label: "1024 × 1024" }, { value: "2048", label: "2048 × 2048" }]} /></SettingsRow>
        <SettingsRow label="Allow code export"><Switch checked onCheckedChange={() => toast.success("Saved")} label="Code export" /></SettingsRow>
      </SettingsSection>
      <ApiConfigModal open={adding} onOpenChange={setAdding} nextPriority={apis.length + 1} title="Add Design API" onSave={(a) => setApis([...apis, a])} />
      <ApiConfigModal open={!!editing} onOpenChange={(o) => !o && setEditing(null)} initial={editing} onSave={(a) => setApis(apis.map((x) => (x.id === a.id ? a : x)))} />
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title={`Delete ${del?.name}?`} description="This Design API will be removed from routing." onConfirm={() => { setApis(apis.filter((x) => x.id !== del!.id)); toast.success("API deleted"); }} />
    </AdminPage>
  );
}

/* -------------------------------- Web search ------------------------------- */
const SEARCH_NAMES: SearchProvider["name"][] = ["Google", "Bing", "Brave", "Tavily", "Serper", "Custom"];
export function AdminWebSearch() {
  const { searchProviders: sp, setSearchProviders } = useStore();
  const [enabled, setEnabled] = useState(true);
  const [fallback, setFallback] = useState(true);
  const [modal, setModal] = useState<{ open: boolean; edit?: SearchProvider }>({ open: false });
  const [draft, setDraft] = useState({ name: "Brave" as SearchProvider["name"], key: "" });
  const series = timeSeries(14);
  const save = () => {
    if (!modal.edit && draft.key.length < 6) { toast.error("Enter a valid API key"); return; }
    if (modal.edit) setSearchProviders(sp.map((p) => (p.id === modal.edit!.id ? { ...p, name: draft.name, keyMasked: draft.key ? newMasked("key_") : p.keyMasked } : p)));
    else setSearchProviders([...sp, { id: `s${Date.now()}`, name: draft.name, keyMasked: newMasked("key_"), enabled: true, status: "healthy", priority: sp.length + 1, requests: 0, latency: 0, successRate: 100, quota: 0 }]);
    toast.success(modal.edit ? "Provider updated" : "API connected", { description: draft.name });
    setModal({ open: false });
  };
  const move = (i: number, d: number) => { const n = [...sp]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); setSearchProviders(n.map((p, j) => ({ ...p, priority: j + 1 }))); };

  return (
    <AdminPage>
      <PageHeader title="Web Search" description="Search providers used for grounding and citations." icon={<Globe />}
        actions={<><Badge tone={enabled ? "success" : "neutral"}>{enabled ? "Enabled" : "Disabled"}</Badge><Switch checked={enabled} onCheckedChange={(v) => { setEnabled(v); toast[v ? "success" : "warning"](`Web search ${v ? "enabled" : "disabled"}`); }} label="Web search enabled" /><Button icon={<Plus />} onClick={() => { setDraft({ name: "Brave", key: "" }); setModal({ open: true }); }}>Add provider</Button></>} />
      {!enabled && <div className="flex items-center gap-2 rounded-lg border border-warning/30 bg-warning/5 px-3.5 py-2.5 text-[13px] text-warning"><Info className="size-4" />Web search is disabled for all users.</div>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <UsageCard label="Searches (14d)" value={fmtNum(sp.reduce((a, p) => a + p.requests, 0))} icon={<Search />} delta={14} />
        <UsageCard label="Active providers" value={`${sp.filter((p) => p.enabled).length}/${sp.length}`} icon={<Server />} />
        <UsageCard label="Avg latency" value={`${Math.round(sp.filter((p) => p.enabled).reduce((a, p) => a + p.latency, 0) / Math.max(1, sp.filter((p) => p.enabled).length))}ms`} icon={<Gauge />} />
        <UsageCard label="Success rate" value="98.4%" icon={<Zap />} delta={0.6} />
      </div>
      <Card className="overflow-hidden">
        <CardHeader title="Search providers" description="Tried in priority order" />
        <div className="divide-y">
          {sp.map((p, i) => (
            <div key={p.id} className={cn("grid gap-3 p-3.5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-center", !p.enabled && "opacity-70")}>
              <div className="flex items-center gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded bg-muted font-mono text-[10px] font-semibold">{i + 1}</span>
                <ProviderLogo provider={p.name} />
                <div className="min-w-0"><div className="flex items-center gap-2"><p className="text-[13px] font-semibold">{p.name}</p><StatusBadge status={p.enabled ? p.status : "disabled"} /></div>
                  <p className="text-[11px] text-muted-foreground tabular-nums">{p.enabled ? `${p.latency}ms · ${p.successRate}% success · ${fmtNum(p.requests)} req · quota ${Math.round(p.quota * 100)}%` : "Disabled"}</p></div>
              </div>
              <ApiKeyDisplay masked={p.keyMasked} compact onRotate={() => setSearchProviders(sp.map((x) => (x.id === p.id ? { ...x, keyMasked: newMasked("key_") } : x)))} />
              <div className="flex items-center gap-0.5">
                <IconButton size="sm" label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></IconButton>
                <IconButton size="sm" label="Move down" disabled={i === sp.length - 1} onClick={() => move(i, 1)}><ArrowDown /></IconButton>
                <IconButton size="sm" label="Test" onClick={() => testApi({ provider: "Custom", baseUrl: "https://search", model: p.name, name: p.name })}><Zap /></IconButton>
                <IconButton size="sm" label="Edit" onClick={() => { setDraft({ name: p.name, key: "" }); setModal({ open: true, edit: p }); }}><Pencil /></IconButton>
                <Switch size="sm" checked={p.enabled} onCheckedChange={(v) => { setSearchProviders(sp.map((x) => (x.id === p.id ? { ...x, enabled: v, status: v ? "healthy" : "disabled" } : x))); toast.success(`${p.name} ${v ? "enabled" : "disabled"}`); }} label={`${p.name} enabled`} />
                <IconButton size="sm" label="Delete" className="hover:text-danger" onClick={() => { setSearchProviders(sp.filter((x) => x.id !== p.id)); toast.success("Provider deleted"); }}><Trash2 /></IconButton>
              </div>
            </div>
          ))}
        </div>
      </Card>
      <div className="grid gap-3 lg:grid-cols-2">
        <Card><CardHeader title="Search volume" description="Last 14 days" /><div className="p-3"><AreaTrend data={series.map((s) => ({ ...s, searches: Math.round(s.requests / 4) }))} keys={[{ key: "searches", name: "Searches" }]} height={200} /></div></Card>
        <SettingsSection title="Limits & fallback" footer={<Button size="sm" onClick={() => toast.success("Settings saved")}>Save</Button>}>
          <SettingsRow label="Automatic fallback" description="Use next provider on failure"><Switch checked={fallback} onCheckedChange={setFallback} label="Fallback" /></SettingsRow>
          <SettingsRow label="Max results per query"><Input type="number" defaultValue={8} className="w-24" aria-label="Max results" /></SettingsRow>
          <SettingsRow label="Searches per user / day"><Input type="number" defaultValue={100} className="w-24" aria-label="Per user limit" /></SettingsRow>
          <SettingsRow label="Timeout (seconds)"><Input type="number" defaultValue={10} className="w-24" aria-label="Timeout" /></SettingsRow>
        </SettingsSection>
      </div>
      <Modal open={modal.open} onOpenChange={(o) => setModal({ open: o })} title={modal.edit ? `Edit ${modal.edit.name}` : "Add search provider"} description="Frontend configuration only — keys are sent to the backend and never stored in the browser."
        footer={<><Button variant="outline" size="sm" icon={<Zap />} className="mr-auto" onClick={() => testApi({ provider: "Custom", baseUrl: "https://search", model: draft.name, name: draft.name })}>Test connection</Button><Button variant="ghost" size="sm" onClick={() => setModal({ open: false })}>Cancel</Button><Button size="sm" onClick={save}>Save</Button></>}>
        <div className="space-y-4">
          <Field label="Provider"><div className="grid grid-cols-3 gap-1.5">{SEARCH_NAMES.map((n) => <button key={n} type="button" onClick={() => setDraft({ ...draft, name: n })} className={cn("flex items-center gap-2 rounded-md border px-2 py-1.5 text-xs", draft.name === n ? "border-foreground bg-muted font-medium" : "text-muted-foreground hover:bg-muted/60")}><ProviderLogo provider={n} className="size-5 text-[8px]" />{n}</button>)}</div></Field>
          <Field label="API key" htmlFor="ws-key" hint={modal.edit ? `Current: ${modal.edit.keyMasked}` : undefined}><Input id="ws-key" type="password" value={draft.key} onChange={(e) => setDraft({ ...draft, key: e.target.value })} placeholder="••••••••••••••••" className="[&_input]:font-mono" /></Field>
          {draft.name === "Custom" && <Field label="Endpoint URL" htmlFor="ws-url"><Input id="ws-url" placeholder="https://search.example.com/v1" className="[&_input]:font-mono" /></Field>}
        </div>
      </Modal>
    </AdminPage>
  );
}

/* ---------------------------------- System --------------------------------- */
export function AdminSystem() {
  const [maintenance, setMaintenance] = useState(false);
  const services = [
    { name: "API Gateway", icon: Network, status: "healthy" as const, uptime: "99.99%", detail: "p50 38ms · 1.2k rps" },
    { name: "Database", icon: Database, status: "healthy" as const, uptime: "99.98%", detail: "CPU 34% · 128 connections" },
    { name: "Job queue", icon: Layers, status: "degraded" as const, uptime: "99.71%", detail: "412 jobs pending" },
    { name: "Vector store", icon: Boxes, status: "healthy" as const, uptime: "99.95%", detail: "18.4M vectors" },
    { name: "Object storage", icon: HardDrive, status: "healthy" as const, uptime: "100%", detail: "1.8 TB used" },
    { name: "Model router", icon: Cpu, status: "healthy" as const, uptime: "99.97%", detail: "6 models · 24 APIs" },
  ];
  return (
    <AdminPage>
      <PageHeader title="System" description="Infrastructure status and maintenance controls." icon={<Cpu />} actions={<Button variant="outline" icon={<RefreshCw />} onClick={() => toast.success("Status refreshed")}>Refresh</Button>} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {services.map((s) => (
          <Card key={s.name} className="p-3.5">
            <div className="flex items-center gap-2.5"><s.icon className="size-4 text-muted-foreground" /><span className="flex-1 text-[13px] font-semibold">{s.name}</span><StatusBadge status={s.status} /></div>
            <p className="mt-2 text-xs text-muted-foreground">{s.detail}</p>
            <div className="mt-3 flex h-6 gap-[2px]" aria-label="90 day uptime">{Array.from({ length: 45 }, (_, i) => <span key={i} className={cn("flex-1 rounded-[1px]", s.status === "degraded" && (i === 40 || i === 43) ? "bg-warning" : i === 12 && s.name === "Database" ? "bg-warning" : "bg-success/70")} />)}</div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">{s.uptime} uptime · 90 days</p>
          </Card>
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <SettingsSection title="Maintenance">
          <SettingsRow label="Maintenance mode" description="Show a maintenance banner and block new requests"><Switch checked={maintenance} onCheckedChange={(v) => { setMaintenance(v); toast[v ? "warning" : "success"](`Maintenance mode ${v ? "on" : "off"}`); }} label="Maintenance mode" /></SettingsRow>
          <SettingsRow label="Clear response cache"><Button size="sm" variant="outline" onClick={() => toast.success("Cache cleared", { description: "2.4 GB freed" })}>Clear cache</Button></SettingsRow>
          <SettingsRow label="Re-index knowledge base"><Button size="sm" variant="outline" onClick={() => toast("Re-index started")}>Start</Button></SettingsRow>
          <SettingsRow label="Run provider health checks"><Button size="sm" variant="outline" onClick={() => toast.success("All providers checked", { description: "22 healthy · 1 degraded · 2 down" })}>Run now</Button></SettingsRow>
        </SettingsSection>
        <SettingsSection title="Environment">
          {[["Version", "teynex-web 3.8.2"], ["API", "v2 · 2026-04-01"], ["Region", "eu-central-1"], ["Build", "a41f9c2 · 2 hours ago"], ["Node", "22.x"]].map(([k, v]) => <SettingsRow key={k} label={k}><code className="font-mono text-xs text-muted-foreground">{v}</code></SettingsRow>)}
        </SettingsSection>
      </div>
    </AdminPage>
  );
}

/* ------------------------------ Admin settings ----------------------------- */
const ADMIN_SECTIONS = [
  { id: "general", label: "General", icon: Settings }, { id: "appearance", label: "Appearance", icon: Palette }, { id: "models", label: "Models", icon: Boxes },
  { id: "providers", label: "Providers", icon: Server }, { id: "security", label: "Security", icon: Shield }, { id: "web-search", label: "Web Search", icon: Globe },
  { id: "design", label: "Design", icon: PenTool }, { id: "voice", label: "Voice", icon: Mic }, { id: "files", label: "Files", icon: Files },
  { id: "limits", label: "Limits", icon: Gauge }, { id: "notifications", label: "Notifications", icon: Bell },
];
export function AdminSettings() {
  const { section = "general" } = useParams();
  const { accent, setAccent, models } = useStore();
  const [sw, setSw] = useState<Record<string, boolean>>({ signup: true, google: true, sso: false, twofa: false, audit: true, fallback: true, ocr: true, alerts: true, weekly: true, byok: false });
  const t = (k: string) => ({ checked: sw[k], onCheckedChange: (v: boolean) => { setSw({ ...sw, [k]: v }); toast.success("Settings saved"); }, label: k });
  const save = <Button size="sm" onClick={() => toast.success("Settings saved")}>Save changes</Button>;
  const body = (() => {
    switch (section) {
      case "general": return <SettingsSection title="Workspace" footer={save}><SettingsRow label="Workspace name"><Input defaultValue="TEYNEX" className="w-56" aria-label="Workspace name" /></SettingsRow><SettingsRow label="Support email"><Input defaultValue="support@teynex.ai" className="w-56" aria-label="Support email" /></SettingsRow><SettingsRow label="Allow public sign-up"><Switch {...t("signup")} /></SettingsRow><SettingsRow label="Google login"><Switch {...t("google")} /></SettingsRow></SettingsSection>;
      case "appearance": return <SettingsSection title="Branding"><SettingsRow label="Default accent"><div className="flex gap-1.5">{(Object.keys(ACCENTS) as AccentKey[]).map((a) => <button key={a} onClick={() => setAccent(a)} aria-label={a} className={cn("size-6 rounded-full ring-offset-2 ring-offset-background", accent === a && "ring-2 ring-foreground")} style={{ background: `hsl(${ACCENTS[a]})` }} />)}</div></SettingsRow><SettingsRow label="Default theme"><Select value="dark" onValueChange={() => toast.success("Saved")} className="w-32" label="Default theme" options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "System" }]} /></SettingsRow></SettingsSection>;
      case "models": return <SettingsSection title="Model defaults" footer={save}><SettingsRow label="Default model for new users"><Select value="teynex-auto" onValueChange={() => toast.success("Saved")} className="w-40" label="Default model" options={models.map((m) => ({ value: m.id, label: m.name }))} /></SettingsRow><SettingsRow label="Global max output tokens"><Input type="number" defaultValue={32768} className="w-32" aria-label="Max output" /></SettingsRow></SettingsSection>;
      case "providers": return <SettingsSection title="Provider policy"><SettingsRow label="Global automatic fallback"><Switch {...t("fallback")} /></SettingsRow><SettingsRow label="Allow users to bring their own keys"><Switch {...t("byok")} /></SettingsRow><SettingsRow label="Provider timeout (s)"><Input type="number" defaultValue={60} className="w-24" aria-label="Timeout" /></SettingsRow></SettingsSection>;
      case "security": return <SettingsSection title="Security"><SettingsRow label="Require 2FA for admins"><Switch {...t("twofa")} /></SettingsRow><SettingsRow label="SAML SSO"><Switch {...t("sso")} /></SettingsRow><SettingsRow label="Audit logging"><Switch {...t("audit")} /></SettingsRow><SettingsRow label="Admin API key"><ApiKeyDisplay masked="tx_admin_••••••••••••7710" className="w-64" onRotate={() => {}} onDelete={() => {}} /></SettingsRow></SettingsSection>;
      case "web-search": return <SettingsSection title="Web search defaults" footer={save}><SettingsRow label="Default region"><Select value="auto" onValueChange={() => {}} className="w-36" label="Region" options={[{ value: "auto", label: "Automatic" }, { value: "us", label: "US" }, { value: "eu", label: "EU" }]} /></SettingsRow><SettingsRow label="Safe search"><Select value="moderate" onValueChange={() => {}} className="w-36" label="Safe search" options={[{ value: "off", label: "Off" }, { value: "moderate", label: "Moderate" }, { value: "strict", label: "Strict" }]} /></SettingsRow></SettingsSection>;
      case "design": return <SettingsSection title="Design defaults" footer={save}><SettingsRow label="Default export"><Select value="react" onValueChange={() => {}} className="w-40" label="Export" options={[{ value: "react", label: "React + Tailwind" }, { value: "html", label: "HTML/CSS" }]} /></SettingsRow><SettingsRow label="Watermark free-plan exports"><Switch checked onCheckedChange={() => toast.success("Saved")} label="Watermark" /></SettingsRow></SettingsSection>;
      case "voice": return <VoiceSettings />;
      case "files": return <SettingsSection title="Files" footer={save}><SettingsRow label="Max upload size (MB)"><Input type="number" defaultValue={25} className="w-24" aria-label="Max upload" /></SettingsRow><SettingsRow label="Allowed types"><Input defaultValue="pdf,txt,docx,csv,json,js,ts,html,css,py,png,jpg" className="w-full sm:w-72 [&_input]:font-mono [&_input]:text-xs" aria-label="Allowed types" /></SettingsRow><SettingsRow label="OCR"><Switch {...t("ocr")} /></SettingsRow></SettingsSection>;
      case "limits": return <SettingsSection title="Plan limits" footer={save}>{["Free", "Pro", "Team", "Enterprise"].map((p, i) => <SettingsRow key={p} label={`${p} — tokens / month`}><Input type="number" defaultValue={[200000, 5000000, 20000000, 0][i]} className="w-36" aria-label={`${p} limit`} /></SettingsRow>)}</SettingsSection>;
      case "notifications": return <SettingsSection title="Admin notifications"><SettingsRow label="Provider failure alerts"><Switch {...t("alerts")} /></SettingsRow><SettingsRow label="Weekly usage report"><Switch {...t("weekly")} /></SettingsRow><SettingsRow label="Alert webhook"><Input placeholder="https://hooks.slack.com/…" className="w-full sm:w-72" aria-label="Webhook" /></SettingsRow></SettingsSection>;
      default: return null;
    }
  })();
  return (
    <AdminPage>
      <PageHeader title="Settings" description="Workspace-wide configuration." icon={<Settings />} />
      <div className="flex flex-col gap-5 md:flex-row"><SettingsNav base="/admin/settings" sections={ADMIN_SECTIONS} active={section} /><div className="min-w-0 flex-1 space-y-4" key={section}>{body}</div></div>
    </AdminPage>
  );
}

/* ------------------------------ Component library -------------------------- */
function Showcase({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="space-y-2.5"><h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h2><Card className="p-4">{children}</Card></section>;
}
export function AdminComponents() {
  const { models } = useStore();
  const [sw, setSw] = useState(true);
  const [sl, setSl] = useState(40);
  const [modal, setModal] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const api = models[0].apis[0];
  return (
    <AdminPage>
      <PageHeader title="Component library" description="TEYNEX design system — internal reference for consistency." icon={<Wrench />} />
      <Showcase title="Buttons">
        <div className="flex flex-wrap items-center gap-2">
          <Button>Primary</Button><Button variant="accent">Accent</Button><Button variant="secondary">Secondary</Button><Button variant="outline">Outline</Button><Button variant="ghost">Ghost</Button><Button variant="danger">Danger</Button><Button loading>Loading</Button><Button disabled>Disabled</Button>
          <Button size="xs">XS</Button><Button size="sm">Small</Button><Button size="lg">Large</Button><IconButton label="Copy" variant="outline"><Copy /></IconButton>
        </div>
      </Showcase>
      <Showcase title="Inputs & forms">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Text input"><Input placeholder="Placeholder" /></Field>
          <Field label="With icon"><Input icon={<Search />} placeholder="Search…" /></Field>
          <Field label="Invalid" error="This field is required"><Input invalid defaultValue="bad" /></Field>
          <Field label="Select"><Select value="a" onValueChange={() => {}} options={[{ value: "a", label: "Option A" }, { value: "b", label: "Option B" }]} /></Field>
          <Field label="Textarea"><Textarea rows={2} placeholder="Multiline…" /></Field>
          <div className="space-y-3"><Field label="Switch"><Switch checked={sw} onCheckedChange={setSw} label="Demo switch" /></Field><Field label={`Slider · ${sl}`}><Slider value={sl} onChange={setSl} label="Demo slider" /></Field></div>
        </div>
      </Showcase>
      <Showcase title="Badges & status">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>Neutral</Badge><Badge tone="outline">Outline</Badge><Badge tone="accent">Accent</Badge><Badge tone="success">Success</Badge><Badge tone="warning">Warning</Badge><Badge tone="danger">Danger</Badge>
          <StatusBadge status="healthy" /><StatusBadge status="degraded" /><StatusBadge status="down" /><StatusBadge status="disabled" /><StatusDot status="healthy" pulse /><Kbd>Ctrl</Kbd><Kbd>K</Kbd>
        </div>
      </Showcase>
      <Showcase title="Cards & loading">
        <div className="grid gap-3 sm:grid-cols-3"><UsageCard label="Requests" value="12.4K" delta={8} icon={<Zap />} /><UsageCard label="Loading" value="" loading /><div className="space-y-2 rounded-lg border p-3.5"><Skeleton className="h-3 w-1/2" /><Skeleton className="h-6 w-1/3" /><Skeleton className="h-2 w-full" /></div></div>
      </Showcase>
      <Showcase title="Tabs, dropdowns, dialogs, drawers, tooltips">
        <div className="flex flex-wrap items-center gap-3">
          <Tabs defaultValue="a"><TabsList><TabsTrigger value="a">Overview</TabsTrigger><TabsTrigger value="b">Usage</TabsTrigger><TabsTrigger value="c">Settings</TabsTrigger></TabsList><TabsContent value="a" /></Tabs>
          <Dropdown><DropdownTrigger asChild><Button variant="outline">Dropdown<ChevronDown /></Button></DropdownTrigger><DropdownContent align="start"><DropdownItem><Pencil />Edit</DropdownItem><DropdownItem danger><Trash2 />Delete</DropdownItem></DropdownContent></Dropdown>
          <Button variant="outline" onClick={() => setModal(true)}>Open modal</Button>
          <Button variant="outline" onClick={() => setDrawer(true)}>Open drawer</Button>
          <Tooltip content="Helpful tooltip"><Button variant="outline">Hover me</Button></Tooltip>
          <Button variant="outline" onClick={() => toast.success("Settings saved")}>Toast</Button>
        </div>
        <Modal open={modal} onOpenChange={setModal} title="Example modal" description="Dialogs use Radix primitives with focus trapping." footer={<Button size="sm" onClick={() => setModal(false)}>Close</Button>}><p className="text-[13px] text-muted-foreground">Modal body content.</p></Modal>
        <Drawer open={drawer} onOpenChange={setDrawer} direction="bottom" title="Example drawer"><div className="p-6 text-[13px]">Vaul drawer content — swipe down to dismiss.</div></Drawer>
      </Showcase>
      <Showcase title="Empty state"><EmptyState icon={<Inbox />} title="No conversations yet" description="Start a chat to see it here." action={<Button size="sm">Start new chat</Button>} /></Showcase>
      <Showcase title="Model selector & chat components">
        <div className="space-y-4">
          <ModelSelector />
          <div className="flex flex-wrap gap-2"><AttachmentPreview att={{ id: "x", name: "report.pdf", size: 240000, type: "pdf" }} /><AttachmentPreview att={{ id: "y", name: "index.ts", size: 4200, type: "code" }} progress={62} /></div>
          <ReasoningBlock status="Analyzing request…" />
          <div className="max-w-md space-y-1.5"><ToolCallCard tool={{ id: "1", kind: "search", title: "Searching the web", status: "running" }} /><ToolCallCard tool={{ id: "2", kind: "test", title: "Ran tests", detail: "12 passed", status: "completed", durationMs: 1650, output: ["✓ all good"] }} /><ToolCallCard tool={{ id: "3", kind: "code", title: "Build failed", status: "failed", durationMs: 800 }} /></div>
          <AssistantMessage message={{ id: "m", role: "assistant", model: "teynex-pro", createdAt: new Date().toISOString(), content: "A **markdown** response with `inline code` and a list:\n\n- One\n- Two", citations: [{ id: 1, title: "Example source", url: "#", domain: "example.com" }] }} onRegenerate={() => {}} onFeedback={() => {}} isLast />
          <CodeBlock code={"const x: number = 42;\nconsole.log(x);"} lang="typescript" />
        </div>
      </Showcase>
      <Showcase title="Provider & API cards">
        <div className="grid gap-3 lg:grid-cols-2"><ProviderCard api={api} index={0} total={1} onEdit={() => {}} onToggle={() => {}} onDelete={() => {}} /><div className="space-y-3"><HealthSummary apis={models[0].apis} /><RoutingChain apis={models[0].apis} /><ApiKeyDisplay masked="sk-••••••••••••1234" onRotate={() => {}} onDelete={() => {}} /><div className="flex items-center gap-2 text-[13px]"><ModelIcon id="teynex-code" boxed />TEYNEX Code · <span className="text-muted-foreground">{fmtAgo(new Date().toISOString())}</span></div></div></div>
      </Showcase>
    </AdminPage>
  );
}

/* ----------------------------- MCP connections ---------------------------- */
export function AdminMcp() {
  const { mcpServers } = useStore();
  const calls = mcpServers.reduce((a, s) => a + s.calls, 0);
  const series = timeSeries(14).map((s) => ({ ...s, calls: Math.round(s.requests / 6) }));
  return (
    <AdminPage>
      <PageHeader title="Connections" description="Model Context Protocol servers available to every model." icon={<Plug />} />
      <McpManager />
      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader title="Tool call volume" description={`${fmtNum(calls)} calls all time`} />
          <div className="p-3"><AreaTrend data={series} keys={[{ key: "calls", name: "Tool calls" }]} height={200} /></div>
        </Card>
        <SettingsSection title="Policy" description="Workspace rules for MCP servers" footer={<Button size="sm" onClick={() => toast.success("Policy saved")}>Save policy</Button>}>
          <SettingsRow label="Allow personal servers" description="Let members connect their own MCP servers"><Switch checked onCheckedChange={() => toast.success("Policy saved")} label="Allow personal servers" /></SettingsRow>
          <SettingsRow label="Require approval for writes" description="Ask before tools that modify data run"><Switch checked onCheckedChange={() => toast.success("Policy saved")} label="Require approval" /></SettingsRow>
          <SettingsRow label="Tool call timeout (s)"><Input type="number" defaultValue={30} className="w-24" aria-label="Tool timeout" /></SettingsRow>
          <SettingsRow label="Max calls per message"><Input type="number" defaultValue={12} className="w-24" aria-label="Max calls" /></SettingsRow>
        </SettingsSection>
      </div>
    </AdminPage>
  );
}

/* --------------------------------- Skills --------------------------------- */
export function AdminSkills() {
  return (
    <AdminPage>
      <PageHeader title="Skills" description="Skills installed for the workspace and the policy for member uploads." icon={<Blocks />} />
      <SkillsManager />
      <SettingsSection title="Skill policy" footer={<Button size="sm" onClick={() => toast.success("Policy saved")}>Save policy</Button>}>
        <SettingsRow label="Members can upload skills" description="Custom skills are private to the uploader unless shared"><Switch checked onCheckedChange={() => toast.success("Policy saved")} label="Allow uploads" /></SettingsRow>
        <SettingsRow label="Allow community skills" description="Install from the public catalog"><Switch checked onCheckedChange={() => toast.success("Policy saved")} label="Community skills" /></SettingsRow>
        <SettingsRow label="Allow skills with scripts" description="Scripts run in the sandboxed code environment"><Switch checked={false} onCheckedChange={() => toast.success("Policy saved")} label="Allow scripts" /></SettingsRow>
        <SettingsRow label="Max skill size (MB)"><Input type="number" defaultValue={10} className="w-24" aria-label="Max skill size" /></SettingsRow>
      </SettingsSection>
    </AdminPage>
  );
}
