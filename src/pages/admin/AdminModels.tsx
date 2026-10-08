import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Plus, Settings2, Power, Trash2, AlertTriangle, ArrowLeft, Server, Activity, Coins, XCircle, Gauge, Route, LayoutGrid, SlidersHorizontal, BarChart3, Shield, LayoutList, Zap,
} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { timeSeries } from "@/lib/mock";
import { fmtAgo, fmtNum, ModelIcon } from "@/lib/format";
import type { ApiSlot, FallbackConditions, ModelConfig, ModelId } from "@/lib/types";
import { AdminPage } from "@/components/admin/AdminLayout";
import { ApiConfigModal, FallbackChain, HealthSummary, ProviderCard, ProviderLogo, RoutingChain, testApi } from "@/components/admin/providers";
import { AreaTrend, Bars } from "@/components/admin/charts";
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, PageHeader, SettingsRow, SettingsSection, Slider, StatusBadge, StatusDot, Switch, Tabs, TabsContent, TabsList, TabsTrigger, Textarea, UsageCard, Select, Progress, IconButton } from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/ui/overlay";
import { cn } from "@/utils/cn";

export function ModelToggle({ model }: { model: ModelConfig }) {
  const { updateModel } = useStore();
  return <Switch checked={model.enabled} label={`${model.name} enabled`} onCheckedChange={(v) => { updateModel(model.id, { enabled: v }); v ? toast.success(`${model.name} enabled`) : toast.warning("Model disabled", { description: `${model.name} is no longer available to users.` }); }} />;
}

function DisabledWarning({ model }: { model: ModelConfig }) {
  if (model.enabled) return null;
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-warning/30 bg-warning/5 px-3.5 py-2.5 text-[13px] text-warning" role="alert">
      <AlertTriangle className="size-4 shrink-0" /><span><strong className="font-semibold">{model.name} is currently disabled.</strong> Users can't select it and requests will be rejected.</span>
    </div>
  );
}

/* ------------------------------- Models list ------------------------------- */
export function AdminModels() {
  const { models, deleteModel, updateModel } = useStore();
  const navigate = useNavigate();
  const [view, setView] = useState<"cards" | "table">("cards");
  const [del, setDel] = useState<ModelConfig | null>(null);
  return (
    <AdminPage>
      <PageHeader title="Models" description="Configure TEYNEX models, their API slots and routing." actions={<>
        <Tabs value={view} onValueChange={(v) => setView(v as "cards" | "table")}><TabsList><TabsTrigger value="cards"><LayoutGrid />Cards</TabsTrigger><TabsTrigger value="table"><LayoutList />Table</TabsTrigger></TabsList></Tabs>
        <Button icon={<Plus />} onClick={() => toast("New model", { description: "Model creation wizard coming soon" })}>Add model</Button>
      </>} />
      {models.filter((m) => !m.enabled).map((m) => <DisabledWarning key={m.id} model={m} />)}
      {models.length === 0 ? <EmptyState icon={<Server />} title="No models configured" /> : view === "cards" ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {models.map((m) => {
            const active = m.apis.filter((a) => a.enabled && a.status !== "down");
            return (
              <Card key={m.id} className={cn("flex flex-col", !m.enabled && "opacity-75")}>
                <div className="flex items-start gap-3 p-4">
                  <ModelIcon id={m.id} boxed className="size-9" />
                  <div className="min-w-0 flex-1">
                    <Link to={`/admin/models/${m.id}`} className="text-sm font-semibold hover:underline">{m.name}</Link>
                    <p className="truncate text-xs text-muted-foreground">{m.tagline}</p>
                  </div>
                  <ModelToggle model={m} />
                </div>
                <div className="flex flex-wrap items-center gap-1.5 px-4">
                  <Badge tone={m.enabled ? "success" : "neutral"}><StatusDot status={m.enabled ? "healthy" : "disabled"} className="size-1.5 [&>span]:size-1.5" />{m.enabled ? "Enabled" : "Disabled"}</Badge>
                  <Badge tone="outline"><Server className="size-2.5" />{m.apis.length} APIs</Badge>
                  <Badge tone="outline">{active.length} active</Badge>
                </div>
                <div className="mt-3 space-y-1.5 px-4 text-xs">
                  <div className="flex justify-between"><span className="text-muted-foreground">Active provider</span><span className="flex items-center gap-1.5 font-medium">{active[0] ? <><ProviderLogo provider={active[0].provider} className="size-4 text-[7px]" />{active[0].provider}</> : "—"}</span></div>
                  <div className="flex justify-between gap-3"><span className="shrink-0 text-muted-foreground">Fallbacks</span><span className="truncate text-right">{active.slice(1).map((a) => a.provider).join(" → ") || "None"}</span></div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-px border-y bg-border">
                  {[["Requests", fmtNum(m.requests)], ["Tokens", fmtNum(m.tokens)], ["Errors", fmtNum(m.errors)]].map(([k, v]) => <div key={k} className="bg-card px-4 py-2"><p className="text-[10px] text-muted-foreground">{k}</p><p className="text-[13px] font-medium tabular-nums">{v}</p></div>)}
                </div>
                <div className="mt-auto flex gap-1.5 p-3">
                  <Button size="sm" variant="outline" className="flex-1" icon={<Settings2 />} onClick={() => navigate(`/admin/models/${m.id}`)}>Configure</Button>
                  <Button size="sm" variant="outline" icon={<Power />} onClick={() => { updateModel(m.id, { enabled: !m.enabled }); toast[m.enabled ? "warning" : "success"](m.enabled ? "Model disabled" : "Model enabled", { description: m.name }); }}>{m.enabled ? "Disable" : "Enable"}</Button>
                  <IconButton variant="outline" size="sm" label="Delete model" className="hover:text-danger" onClick={() => setDel(m)}><Trash2 /></IconButton>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="text-xs text-muted-foreground"><tr className="border-b">{["Model", "Status", "APIs", "Active provider", "Requests", "Tokens", "Errors", "Enabled", ""].map((h) => <th key={h} className="h-9 whitespace-nowrap px-3 text-left font-medium">{h}</th>)}</tr></thead>
              <tbody>{models.map((m) => {
                const active = m.apis.filter((a) => a.enabled && a.status !== "down");
                return (
                  <tr key={m.id} className="border-b last:border-0 hover:bg-muted/50">
                    <td className="whitespace-nowrap px-3 py-2"><Link to={`/admin/models/${m.id}`} className="flex items-center gap-2 font-medium"><ModelIcon id={m.id} boxed />{m.name}</Link></td>
                    <td className="px-3 py-2"><Badge tone={m.enabled ? "success" : "neutral"}>{m.enabled ? "Enabled" : "Disabled"}</Badge></td>
                    <td className="whitespace-nowrap px-3 py-2 tabular-nums">{m.apis.length} APIs <span className="text-muted-foreground">({active.length} active)</span></td>
                    <td className="whitespace-nowrap px-3 py-2">{active[0]?.provider ?? "—"}</td>
                    <td className="px-3 py-2 tabular-nums">{fmtNum(m.requests)}</td><td className="px-3 py-2 tabular-nums">{fmtNum(m.tokens)}</td><td className="px-3 py-2 tabular-nums">{fmtNum(m.errors)}</td>
                    <td className="px-3 py-2"><ModelToggle model={m} /></td>
                    <td className="px-3 py-2"><div className="flex justify-end gap-0.5"><IconButton size="xs" label="Configure" onClick={() => navigate(`/admin/models/${m.id}`)}><Settings2 /></IconButton><IconButton size="xs" label="Delete" onClick={() => setDel(m)}><Trash2 /></IconButton></div></td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        </Card>
      )}
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title={`Delete ${del?.name}?`} description="All API slots and routing configuration for this model will be removed." onConfirm={() => { deleteModel(del!.id); toast.success("Model deleted"); }} />
    </AdminPage>
  );
}

/* ------------------------------ Model settings ----------------------------- */
const settingsSchema = z.object({
  name: z.string().trim().min(2, "Required"), id: z.string().regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers and dashes"),
  description: z.string().max(300), contextWindow: z.number().int().min(1024, "Min 1,024"), maxOutput: z.number().int().min(256, "Min 256"),
  temperature: z.number().min(0).max(2), enabled: z.boolean(),
});
function ModelSettingsForm({ model }: { model: ModelConfig }) {
  const { updateModel } = useStore();
  const { register, handleSubmit, control, watch, formState: { errors, isDirty }, reset } = useForm<z.infer<typeof settingsSchema>>({
    resolver: zodResolver(settingsSchema), defaultValues: { name: model.name, id: model.id, description: model.description, contextWindow: model.contextWindow, maxOutput: model.maxOutput, temperature: model.temperature, enabled: model.enabled },
  });
  const save = handleSubmit((v) => { updateModel(model.id, { name: v.name, description: v.description, contextWindow: v.contextWindow, maxOutput: v.maxOutput, temperature: v.temperature, enabled: v.enabled }); reset(v); toast.success("Settings saved", { description: model.name }); });
  return (
    <form onSubmit={save}>
      <SettingsSection title="Model settings" description="Identity and generation defaults" footer={<><Button type="button" variant="ghost" size="sm" disabled={!isDirty} onClick={() => reset()}>Reset</Button><Button type="submit" size="sm" disabled={!isDirty}>Save changes</Button></>}>
        <div className="grid gap-4 p-4 sm:grid-cols-2">
          <Field label="Display name" htmlFor="ms-name" error={errors.name?.message}><Input id="ms-name" {...register("name")} invalid={!!errors.name} /></Field>
          <Field label="Internal ID" htmlFor="ms-id" error={errors.id?.message} hint="Immutable"><Input id="ms-id" {...register("id")} disabled className="[&_input]:font-mono [&_input]:opacity-70" /></Field>
          <Field label="Description" htmlFor="ms-desc" className="sm:col-span-2"><Textarea id="ms-desc" rows={2} {...register("description")} /></Field>
          <Field label="Context window (tokens)" htmlFor="ms-ctx" error={errors.contextWindow?.message}><Input id="ms-ctx" type="number" {...register("contextWindow", { valueAsNumber: true })} /></Field>
          <Field label="Max output (tokens)" htmlFor="ms-out" error={errors.maxOutput?.message}><Input id="ms-out" type="number" {...register("maxOutput", { valueAsNumber: true })} /></Field>
          <Field label="Temperature" hint={watch("temperature").toFixed(2)}>
            <Controller control={control} name="temperature" render={({ field }) => <div className="pt-2"><Slider value={field.value} onChange={field.onChange} min={0} max={2} step={0.05} label="Temperature" /></div>} />
          </Field>
          <Field label="Status">
            <Controller control={control} name="enabled" render={({ field }) => <label className="flex h-8 items-center justify-between rounded-md border px-3 text-[13px]">{field.value ? "Enabled" : "Disabled"}<Switch checked={field.value} onCheckedChange={field.onChange} label="Enabled" /></label>} />
          </Field>
        </div>
      </SettingsSection>
    </form>
  );
}

const CONDITIONS: [keyof FallbackConditions, string, string][] = [
  ["rateLimit", "Rate limit", "HTTP 429 responses"], ["quotaExceeded", "Quota exceeded", "Billing or quota errors"], ["timeout", "Timeout", "No response within the timeout"],
  ["serverError", "Server error", "HTTP 5xx responses"], ["authError", "Authentication error", "HTTP 401 / 403"], ["modelUnavailable", "Model unavailable", "Model not found or overloaded"],
];

/* ------------------------------- Model detail ------------------------------ */
export function AdminModelDetail() {
  const { model: mid } = useParams();
  const { models, updateModel, setModelApis } = useStore();
  const navigate = useNavigate();
  const model = models.find((m) => m.id === mid);
  const [tab, setTab] = useState("providers");
  const [editing, setEditing] = useState<ApiSlot | null>(null);
  const [adding, setAdding] = useState(false);
  const series = useMemo(() => timeSeries(30), []);
  useEffect(() => { if (!model) navigate("/404", { replace: true }); }, [model, navigate]);
  if (!model) return null;

  const apis = model.apis;
  const setApis = (a: ApiSlot[]) => setModelApis(model.id as ModelId, a);
  const enabledApis = apis.filter((a) => a.enabled);
  const primary = enabledApis[0];

  return (
    <AdminPage>
      <Link to="/admin/models" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" />All models</Link>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <ModelIcon id={model.id} boxed className="size-11 [&_svg]:size-5" />
          <div>
            <div className="flex flex-wrap items-center gap-2"><h1 className="text-lg font-semibold tracking-[0.04em]">{model.name.toUpperCase()}</h1><Badge tone={model.enabled ? "success" : "neutral"}><StatusDot status={model.enabled ? "healthy" : "disabled"} pulse className="size-1.5 [&>span]:size-1.5" />{model.enabled ? "Enabled" : "Disabled"}</Badge><Badge tone="outline">{apis.length} APIs</Badge></div>
            <p className="mt-1 max-w-xl text-[13px] text-muted-foreground">{model.description}</p>
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">id: {model.id} · ctx {fmtNum(model.contextWindow)} · max out {fmtNum(model.maxOutput)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">Enabled</span><ModelToggle model={model} /><Button icon={<Plus />} onClick={() => setAdding(true)}>Add API</Button></div>
      </div>
      <DisabledWarning model={model} />

      <Card className="p-3.5">
        <div className="mb-2.5 flex items-center justify-between"><p className="flex items-center gap-1.5 text-xs font-medium"><Route className="size-3.5" />Routing chain</p><span className="text-[11px] text-muted-foreground">{model.autoFallback ? "Automatic fallback" : "Fallback off"} · {model.routing} switching</span></div>
        <RoutingChain apis={apis} />
      </Card>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList variant="line">
          {[["providers", "API slots", Server], ["fallback", "Fallback", Route], ["usage", "Usage", BarChart3], ["limits", "Limits", Gauge], ["settings", "Settings", SlidersHorizontal], ["advanced", "Advanced", Shield]].map(([v, l, I]) => { const Icon = I as typeof Server; return <TabsTrigger key={v as string} value={v as string} variant="line"><Icon />{l as string}</TabsTrigger>; })}
        </TabsList>

        <TabsContent value="providers" className="space-y-4 pt-4">
          <HealthSummary apis={apis} />
          {apis.length === 0 ? <EmptyState icon={<Server />} title="No APIs connected" description="Add at least one API so this model can serve requests." action={<Button icon={<Plus />} onClick={() => setAdding(true)}>Add API</Button>} /> : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {apis.map((a, i) => (
                <ProviderCard key={a.id} api={a} index={i} total={apis.length}
                  onEdit={() => setEditing(a)}
                  onToggle={() => { setApis(apis.map((x) => (x.id === a.id ? { ...x, enabled: !x.enabled, status: x.enabled ? "disabled" : "healthy" } : x))); toast.success(a.enabled ? "API disabled" : "API enabled", { description: a.name }); }}
                  onDelete={() => { setApis(apis.filter((x) => x.id !== a.id)); toast.success("API deleted", { description: a.name }); }}
                  onMove={(d) => { const n = [...apis]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); setApis(n); }} />
              ))}
              <button onClick={() => setAdding(true)} className="flex min-h-[200px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed text-[13px] text-muted-foreground hover:bg-muted/50 hover:text-foreground"><Plus className="size-5" />Add API</button>
            </div>
          )}
        </TabsContent>

        <TabsContent value="fallback" className="grid gap-4 pt-4 lg:grid-cols-[1fr_340px]">
          <Card>
            <CardHeader title="Provider priority" description="Drag to reorder. Requests try providers top to bottom." actions={<Button size="sm" variant="outline" icon={<Zap />} onClick={() => primary && testApi(primary)}>Test primary</Button>} />
            <div className="p-3"><FallbackChain apis={apis} onReorder={setApis} /></div>
          </Card>
          <div className="space-y-4">
            <SettingsSection title="Switching">
              <SettingsRow label="Automatic fallback" description="Retry next provider on failure"><Switch checked={model.autoFallback} onCheckedChange={(v) => { updateModel(model.id, { autoFallback: v }); toast.success(`Automatic fallback ${v ? "on" : "off"}`); }} label="Automatic fallback" /></SettingsRow>
              <SettingsRow label="Switching mode"><Select value={model.routing} onValueChange={(v) => { updateModel(model.id, { routing: v as "automatic" | "manual" }); toast.success(`${v} switching`); }} className="w-32" label="Switching mode" options={[{ value: "automatic", label: "Automatic" }, { value: "manual", label: "Manual" }]} /></SettingsRow>
              <SettingsRow label="Primary provider">
                <Select value={primary?.id ?? ""} onValueChange={(id) => { const x = apis.find((a) => a.id === id)!; setApis([x, ...apis.filter((a) => a.id !== id)]); toast.success("Primary provider set", { description: x.name }); }} className="w-40" label="Primary provider" options={enabledApis.map((a) => ({ value: a.id, label: a.name }))} />
              </SettingsRow>
            </SettingsSection>
            <SettingsSection title="Fallback conditions" description="Which failures trigger a fallback">
              {CONDITIONS.map(([k, l, d]) => (
                <SettingsRow key={k} label={l} description={d}><Switch size="sm" checked={model.fallbackConditions[k]} disabled={!model.autoFallback} onCheckedChange={(v) => updateModel(model.id, { fallbackConditions: { ...model.fallbackConditions, [k]: v } })} label={l} /></SettingsRow>
              ))}
            </SettingsSection>
            <Card className="p-3.5"><p className="mb-3 text-xs font-medium">Visual chain</p><RoutingChain apis={apis} vertical /></Card>
          </div>
        </TabsContent>

        <TabsContent value="usage" className="space-y-4 pt-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <UsageCard label="Requests" value={fmtNum(model.requests)} icon={<Activity />} delta={11} />
            <UsageCard label="Tokens" value={fmtNum(model.tokens)} icon={<Coins />} delta={17} />
            <UsageCard label="Errors" value={fmtNum(model.errors)} icon={<XCircle />} delta={-4} />
            <UsageCard label="Avg latency" value={`${Math.round(enabledApis.reduce((a, x) => a + x.latency, 0) / Math.max(1, enabledApis.length))}ms`} icon={<Gauge />} />
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            <Card><CardHeader title="Requests (30 days)" /><div className="p-3"><AreaTrend data={series} keys={[{ key: "requests", name: "Requests" }]} /></div></Card>
            <Card><CardHeader title="Requests by API" /><div className="p-3"><Bars data={apis.map((a) => ({ name: a.provider, requests: a.requests }))} dataKey="requests" horizontal /></div></Card>
          </div>
        </TabsContent>

        <TabsContent value="limits" className="pt-4">
          <SettingsSection title="Usage limits" description="Protect budgets and upstream quotas" footer={<Button size="sm" onClick={() => toast.success("Limits saved")}>Save limits</Button>}>
            <SettingsRow label="Daily token limit" description={`${fmtNum(model.dailyTokenLimit)} tokens / day`}><Input type="number" defaultValue={model.dailyTokenLimit} onBlur={(e) => updateModel(model.id, { dailyTokenLimit: +e.target.value })} className="w-40" aria-label="Daily token limit" /></SettingsRow>
            <SettingsRow label="Requests per minute" description="Across all users"><Input type="number" defaultValue={model.rpmLimit} onBlur={(e) => updateModel(model.id, { rpmLimit: +e.target.value })} className="w-40" aria-label="RPM limit" /></SettingsRow>
            <SettingsRow label="Per-user daily messages" description="Free / Pro / Team"><div className="flex gap-1.5">{[20, 500, 2000].map((v, i) => <Input key={i} type="number" defaultValue={v} className="w-20" aria-label={`Plan limit ${i}`} />)}</div></SettingsRow>
            <SettingsRow label="Today's usage" description={`${Math.round(42)}% of daily token limit`}><div className="w-40"><Progress value={42} tone="primary" /></div></SettingsRow>
          </SettingsSection>
        </TabsContent>

        <TabsContent value="settings" className="pt-4"><ModelSettingsForm model={model} /></TabsContent>

        <TabsContent value="advanced" className="space-y-4 pt-4">
          <SettingsSection title="Advanced">
            <SettingsRow label="Stream responses"><Switch checked onCheckedChange={() => toast.success("Saved")} label="Stream" /></SettingsRow>
            <SettingsRow label="Cache identical prompts" description="Serve repeated prompts from cache for 10 minutes"><Switch checked={false} onCheckedChange={() => toast.success("Saved")} label="Cache" /></SettingsRow>
            <SettingsRow label="Log prompts" description="Store prompts for debugging (PII redacted)"><Switch checked={false} onCheckedChange={() => toast.success("Saved")} label="Log prompts" /></SettingsRow>
            <SettingsRow label="Health check interval"><Select value="60" onValueChange={() => toast.success("Saved")} className="w-32" label="Health check" options={[{ value: "30", label: "30 seconds" }, { value: "60", label: "1 minute" }, { value: "300", label: "5 minutes" }]} /></SettingsRow>
          </SettingsSection>
        </TabsContent>
      </Tabs>

      <ApiConfigModal open={adding} onOpenChange={setAdding} nextPriority={apis.length + 1} onSave={(a) => { const n = [...apis]; n.splice(Math.min(a.priority - 1, n.length), 0, a); setApis(n); }} />
      <ApiConfigModal open={!!editing} onOpenChange={(o) => !o && setEditing(null)} initial={editing} onSave={(a) => setApis(apis.map((x) => (x.id === a.id ? a : x)))} />
    </AdminPage>
  );
}

/* ------------------------------ All providers ------------------------------ */
export function AdminProviders() {
  const { models } = useStore();
  const navigate = useNavigate();
  const rows = models.flatMap((m) => m.apis.map((a) => ({ ...a, owner: m })));
  const byProvider = Object.values(rows.reduce<Record<string, { provider: string; apis: typeof rows }>>((acc, r) => { (acc[r.provider] ??= { provider: r.provider, apis: [] }).apis.push(r); return acc; }, {}));
  return (
    <AdminPage>
      <PageHeader title="Providers" description="Health of every upstream API connection across all models." />
      <HealthSummary apis={rows} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {byProvider.map(({ provider, apis }) => {
          const en = apis.filter((a) => a.enabled);
          const worst = en.some((a) => a.status === "down") ? "down" : en.some((a) => a.status === "degraded") ? "degraded" : en.length ? "healthy" : "disabled";
          const lat = Math.round(en.reduce((a, x) => a + x.latency, 0) / Math.max(1, en.length));
          const succ = en.length ? (en.reduce((a, x) => a + x.successRate, 0) / en.length).toFixed(1) : "—";
          return (
            <Card key={provider} className="p-3.5">
              <div className="flex items-center gap-2.5"><ProviderLogo provider={provider} /><div className="min-w-0 flex-1"><p className="text-[13px] font-semibold">{provider}</p><p className="text-[11px] text-muted-foreground">{apis.length} API slot{apis.length > 1 ? "s" : ""}</p></div><StatusBadge status={worst} /></div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                {[["Latency", `${lat}ms`], ["Success", `${succ}%`], ["Requests", fmtNum(apis.reduce((a, x) => a + x.requests, 0))], ["Tokens", fmtNum(apis.reduce((a, x) => a + x.tokens, 0))], ["Error rate", `${en.length ? (100 - +succ).toFixed(1) : "—"}%`], ["Quota", `${Math.round(Math.max(...apis.map((a) => a.quota)) * 100)}%`]].map(([k, v]) => (
                  <div key={k}><p className="text-[10px] text-muted-foreground">{k}</p><p className="font-medium tabular-nums">{v}</p></div>
                ))}
              </div>
            </Card>
          );
        })}
      </div>
      <Card className="overflow-hidden">
        <CardHeader title="All API slots" description="Click a row to configure it in its model" />
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="text-xs text-muted-foreground"><tr className="border-b">{["API", "Model", "Status", "Priority", "Latency", "Success", "Requests", "Tokens", "Last request"].map((h) => <th key={h} className="h-9 whitespace-nowrap px-3 text-left font-medium">{h}</th>)}</tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id} onClick={() => navigate(`/admin/models/${r.owner.id}`)} className="cursor-pointer border-b last:border-0 hover:bg-muted/50">
                <td className="whitespace-nowrap px-3 py-2"><span className="flex items-center gap-2"><ProviderLogo provider={r.provider} className="size-6 text-[9px]" /><span><span className="block font-medium">{r.name}</span><span className="block font-mono text-[10px] text-muted-foreground">{r.model} · {r.baseUrl.replace("https://", "")}</span></span></span></td>
                <td className="whitespace-nowrap px-3 py-2"><span className="flex items-center gap-1.5"><ModelIcon id={r.owner.id} className="size-3.5" />{r.owner.name}</span></td>
                <td className="px-3 py-2"><StatusBadge status={r.enabled ? r.status : "disabled"} /></td>
                <td className="px-3 py-2 tabular-nums">#{r.priority}</td>
                <td className="px-3 py-2 tabular-nums">{r.enabled ? `${r.latency}ms` : "—"}</td>
                <td className="px-3 py-2 tabular-nums">{r.enabled ? `${r.successRate}%` : "—"}</td>
                <td className="px-3 py-2 tabular-nums">{fmtNum(r.requests)}</td>
                <td className="px-3 py-2 tabular-nums">{fmtNum(r.tokens)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{fmtAgo(r.lastUsed)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
    </AdminPage>
  );
}
