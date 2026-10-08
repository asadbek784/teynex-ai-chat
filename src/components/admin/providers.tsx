import { useEffect, useState, type DragEvent } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  MoreHorizontal, Pencil, Power, Trash2, Zap, GripVertical, ArrowUp, ArrowDown, ChevronDown, Eye, EyeOff, CheckCircle2, XCircle, Loader2, Activity, Clock,
  ArrowDown as ArrowDownIcon, Plug,
} from "lucide-react";
import { toast } from "sonner";
import type { ApiSlot, ProviderKind } from "@/lib/types";
import { PROVIDERS, PROVIDER_DEFAULTS } from "@/lib/mock";
import { services } from "@/lib/services";
import { fmtAgo, fmtNum } from "@/lib/format";
import { Badge, Button, Card, Field, IconButton, Input, Progress, Select, StatusBadge, StatusDot, Switch } from "@/components/ui/primitives";
import { ConfirmDialog, Dropdown, DropdownContent, DropdownItem, DropdownSeparator, DropdownTrigger, Modal } from "@/components/ui/overlay";
import { ApiKeyDisplay, newMasked } from "@/components/ui/api-key";
import { cn } from "@/utils/cn";

export function ProviderLogo({ provider, className }: { provider: string; className?: string }) {
  return <span aria-hidden className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg border bg-muted/60 text-[11px] font-semibold text-foreground/75", className)}>{provider.slice(0, 2)}</span>;
}

export async function testApi(api: Pick<ApiSlot, "provider" | "baseUrl" | "model" | "name" | "key">) {
  const id = toast.loading(`Testing ${api.name}…`);
  const r = await services.providers.testConnection(api);
  if (r.ok) toast.success("API connected", { id, description: `${r.message} · ${r.latency}ms` });
  else toast.error("API connection failed", { id, description: r.message });
  return r;
}

/* ------------------------------- Provider card ----------------------------- */
export function ProviderCard({ api, index, onEdit, onToggle, onDelete, onMove, total }: {
  api: ApiSlot; index: number; total: number; onEdit: () => void; onToggle: () => void; onDelete: () => void; onMove?: (dir: -1 | 1) => void;
}) {
  const [testing, setTesting] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const stats = [
    ["Requests", fmtNum(api.requests)], ["Tokens", fmtNum(api.tokens)], ["Errors", fmtNum(api.errors)],
    ["Latency", api.enabled ? `${api.latency}ms` : "—"], ["Success", api.enabled ? `${api.successRate}%` : "—"], ["Last used", fmtAgo(api.lastUsed).replace(" ago", "")],
  ];
  return (
    <Card className={cn("flex flex-col", !api.enabled && "opacity-70")}>
      <div className="flex items-start gap-3 p-3.5">
        <ProviderLogo provider={api.provider} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-muted-foreground">API #{index + 1}</span>
            {index === 0 && api.enabled && <Badge tone="accent">Primary</Badge>}
            {index > 0 && api.enabled && <Badge tone="outline">Fallback {index}</Badge>}
          </div>
          <p className="truncate text-[13px] font-semibold">{api.name}</p>
          <p className="truncate font-mono text-[11px] text-muted-foreground">{api.provider} · {api.model}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <StatusBadge status={api.enabled ? api.status : "disabled"} />
          {api.enabled && (!api.key
            ? <Badge tone="warning">Needs key</Badge>
            : <Badge tone="success">Ready</Badge>)}
          <Dropdown>
            <DropdownTrigger asChild><IconButton size="xs" label="API actions" tooltip={false}><MoreHorizontal /></IconButton></DropdownTrigger>
            <DropdownContent>
              <DropdownItem onSelect={onEdit}><Pencil />Edit</DropdownItem>
              <DropdownItem onSelect={async () => { setTesting(true); await testApi(api); setTesting(false); }}><Zap />Test connection</DropdownItem>
              <DropdownItem onSelect={onToggle}><Power />{api.enabled ? "Disable" : "Enable"}</DropdownItem>
              {onMove && <><DropdownItem disabled={index === 0} onSelect={() => onMove(-1)}><ArrowUp />Move up</DropdownItem><DropdownItem disabled={index === total - 1} onSelect={() => onMove(1)}><ArrowDown />Move down</DropdownItem></>}
              <DropdownSeparator />
              <DropdownItem danger onSelect={() => setConfirm(true)}><Trash2 />Delete</DropdownItem>
            </DropdownContent>
          </Dropdown>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-px border-y bg-border">
        {stats.map(([k, v]) => (
          <div key={k} className="bg-card px-3 py-2"><p className="text-[10px] text-muted-foreground">{k}</p><p className={cn("text-xs font-medium tabular-nums", k === "Errors" && api.errors > 100 && "text-danger")}>{v}</p></div>
        ))}
      </div>
      <div className="space-y-2.5 p-3.5">
        <div><div className="mb-1 flex justify-between text-[11px] text-muted-foreground"><span>Quota used</span><span className="tabular-nums">{Math.round(api.quota * 100)}%</span></div><Progress value={api.quota * 100} tone={api.quota > 0.8 ? "warning" : "primary"} /></div>
        <ApiKeyDisplay masked={api.keyMasked} compact onRotate={() => {}} />
        <div className="flex gap-1.5">
          <Button size="sm" variant="outline" className="flex-1" icon={<Pencil />} onClick={onEdit}>Edit</Button>
          <Button size="sm" variant="outline" className="flex-1" icon={<Zap />} loading={testing} onClick={async () => { setTesting(true); await testApi(api); setTesting(false); }}>Test</Button>
          <Button size="sm" variant="outline" className="flex-1" icon={<Power />} onClick={onToggle}>{api.enabled ? "Disable" : "Enable"}</Button>
        </div>
      </div>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={`Delete ${api.name}?`} description="This API slot will be removed from routing immediately." onConfirm={onDelete} />
    </Card>
  );
}

/* ------------------------------ API config modal --------------------------- */
const apiSchema = z.object({
  provider: z.enum(PROVIDERS as [ProviderKind, ...ProviderKind[]]),
  name: z.string().trim().min(2, "Name is required"),
  apiKey: z.string().optional(),
  baseUrl: z.string().url("Must be a valid URL"),
  model: z.string().trim().min(1, "Model is required"),
  priority: z.number().int().min(1).max(20),
  enabled: z.boolean(),
  timeout: z.number().int().min(1).max(600),
  maxRetries: z.number().int().min(0).max(10),
  rpm: z.number().int().min(0),
  headers: z.string().optional(),
});
export type ApiFormValues = z.infer<typeof apiSchema>;

export function ApiConfigModal({ open, onOpenChange, initial, onSave, nextPriority = 1, title }: {
  open: boolean; onOpenChange: (v: boolean) => void; initial?: ApiSlot | null; onSave: (api: ApiSlot) => void; nextPriority?: number; title?: string;
}) {
  const [showKey, setShowKey] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [test, setTest] = useState<null | "loading" | { ok: boolean; msg: string }>(null);
  const defaults = (): ApiFormValues => initial ? {
    provider: initial.provider, name: initial.name, apiKey: "", baseUrl: initial.baseUrl, model: initial.model, priority: initial.priority, enabled: initial.enabled, timeout: 60, maxRetries: 2, rpm: 0, headers: "",
  } : { provider: "OpenAI", name: "OpenAI Primary", apiKey: "", baseUrl: PROVIDER_DEFAULTS.OpenAI.baseUrl, model: PROVIDER_DEFAULTS.OpenAI.models[0], priority: nextPriority, enabled: true, timeout: 60, maxRetries: 2, rpm: 0, headers: "" };
  const { register, handleSubmit, control, watch, setValue, reset, setError, formState: { errors } } = useForm<ApiFormValues>({ resolver: zodResolver(apiSchema), defaultValues: defaults() });
  useEffect(() => { if (open) { reset(defaults()); setTest(null); setShowKey(false); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const provider = watch("provider");

  const submit = (v: ApiFormValues) => {
    if (!initial && !v.apiKey) { setError("apiKey", { message: "API key is required" }); return; }
    const prefix = { OpenAI: "sk-", Anthropic: "sk-ant-", Groq: "gsk_", OpenRouter: "sk-or-", Google: "AIza" }[v.provider as string] ?? "key_";
    onSave({
      ...(initial ?? { id: `api_${Date.now()}`, requests: 0, tokens: 0, errors: 0, latency: 0, successRate: 100, quota: 0, lastUsed: new Date().toISOString(), status: "healthy" as const }),
      provider: v.provider, name: v.name, baseUrl: v.baseUrl, model: v.model, priority: v.priority, enabled: v.enabled,
      keyMasked: v.apiKey ? newMasked(prefix).replace(/\d{4}$/, v.apiKey.slice(-4).padStart(4, "0")) : initial!.keyMasked,
      // The real key is kept on the slot so chat requests can be signed; the UI only shows the mask.
      key: v.apiKey ? v.apiKey.trim() : initial?.key,
      status: v.enabled ? (initial?.status === "disabled" ? "healthy" : initial?.status ?? "healthy") : "disabled",
    } as ApiSlot);
    toast.success(initial ? "API updated" : "API connected", { description: `${v.name} · ${v.model}` });
    onOpenChange(false);
  };
  const runTest = async () => {
    setTest("loading");
    const r = await services.providers.testConnection({
      provider, baseUrl: watch("baseUrl"), model: watch("model"),
      key: watch("apiKey")?.trim() || initial?.key,
    });
    setTest({ ok: r.ok, msg: r.ok ? `${r.message} · ${r.latency}ms` : r.message });
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} size="lg" title={title ?? (initial ? `Edit ${initial.name}` : "Add API")} description="Configure a provider connection. The key is kept in this browser and sent only to that provider."
      footer={<>
        <Button variant="outline" size="sm" icon={<Zap />} onClick={runTest} loading={test === "loading"} className="mr-auto">Test connection</Button>
        <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button size="sm" onClick={handleSubmit(submit)}>{initial ? "Save changes" : "Save API"}</Button>
      </>}>
      <form className="space-y-4" onSubmit={handleSubmit(submit)}>
        <div>
          <p className="mb-2 text-xs font-medium">Provider</p>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            {PROVIDERS.map((p) => (
              <button type="button" key={p} onClick={() => { setValue("provider", p); setValue("baseUrl", PROVIDER_DEFAULTS[p].baseUrl); setValue("model", PROVIDER_DEFAULTS[p].models[0]); if (!initial) setValue("name", `${p} Primary`); setTest(null); }}
                aria-pressed={provider === p} className={cn("flex items-center gap-2 rounded-md border px-2 py-1.5 text-xs transition-colors", provider === p ? "border-foreground bg-muted font-medium" : "text-muted-foreground hover:bg-muted/60")}>
                <ProviderLogo provider={p} className="size-5 text-[8px]" />{p}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="API name" htmlFor="api-name" error={errors.name?.message}><Input id="api-name" {...register("name")} invalid={!!errors.name} /></Field>
          <Field label="Model" htmlFor="api-model" error={errors.model?.message} hint="Free text or preset">
            <Input id="api-model" list="model-presets" {...register("model")} invalid={!!errors.model} className="[&_input]:font-mono" />
            <datalist id="model-presets">{PROVIDER_DEFAULTS[provider].models.map((m) => <option key={m} value={m} />)}</datalist>
          </Field>
          <Field label="API key" htmlFor="api-key" error={errors.apiKey?.message} hint={initial ? `Current: ${initial.keyMasked}` : undefined} className="sm:col-span-2">
            <div className="relative">
              <Input id="api-key" type={showKey ? "text" : "password"} autoComplete="off" placeholder={initial ? "Leave blank to keep current key" : "••••••••••••••••"} {...register("apiKey")} invalid={!!errors.apiKey} className="[&_input]:pr-9 [&_input]:font-mono" />
              <button type="button" onClick={() => setShowKey(!showKey)} aria-label={showKey ? "Hide key" : "Show key"} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">{showKey ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}</button>
            </div>
          </Field>
          <Field label="Base URL" htmlFor="api-url" error={errors.baseUrl?.message} className="sm:col-span-2"><Input id="api-url" {...register("baseUrl")} invalid={!!errors.baseUrl} className="[&_input]:font-mono" /></Field>
          <Field label="Priority" htmlFor="api-prio" hint="1 = primary"><Input id="api-prio" type="number" min={1} {...register("priority", { valueAsNumber: true })} /></Field>
          <div className="flex items-end">
            <Controller control={control} name="enabled" render={({ field }) => (
              <label className="flex h-8 w-full items-center justify-between rounded-md border px-3 text-[13px]">Enabled<Switch checked={field.value} onCheckedChange={field.onChange} label="Enabled" /></label>
            )} />
          </div>
        </div>
        <div className="rounded-lg border">
          <button type="button" onClick={() => setAdvanced(!advanced)} className="flex h-9 w-full items-center justify-between px-3 text-xs font-medium" aria-expanded={advanced}>
            Advanced settings<ChevronDown className={cn("size-3.5 transition-transform", advanced && "rotate-180")} />
          </button>
          {advanced && (
            <div className="grid gap-4 border-t p-3 sm:grid-cols-3">
              <Field label="Timeout (s)" htmlFor="api-to" error={errors.timeout?.message}><Input id="api-to" type="number" {...register("timeout", { valueAsNumber: true })} /></Field>
              <Field label="Max retries" htmlFor="api-re"><Input id="api-re" type="number" {...register("maxRetries", { valueAsNumber: true })} /></Field>
              <Field label="RPM limit" htmlFor="api-rpm" hint="0 = none"><Input id="api-rpm" type="number" {...register("rpm", { valueAsNumber: true })} /></Field>
              <Field label="Extra headers (JSON)" htmlFor="api-h" className="sm:col-span-3"><Input id="api-h" placeholder='{"X-Org": "teynex"}' {...register("headers")} className="[&_input]:font-mono" /></Field>
            </div>
          )}
        </div>
        {test && test !== "loading" && (
          <div className={cn("flex items-center gap-2 rounded-lg border px-3 py-2 text-xs", test.ok ? "border-success/30 bg-success/5 text-success" : "border-danger/30 bg-danger/5 text-danger")} role="status">
            {test.ok ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}{test.msg}
          </div>
        )}
        {test === "loading" && <div className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="size-3.5 animate-spin" />Sending test request…</div>}
      </form>
    </Modal>
  );
}

/* ------------------------------ Fallback chain ----------------------------- */
export function FallbackChain({ apis, onReorder }: { apis: ApiSlot[]; onReorder: (a: ApiSlot[]) => void }) {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= apis.length || from === to) return;
    const next = [...apis]; const [x] = next.splice(from, 1); next.splice(to, 0, x);
    onReorder(next); toast.success("Priority updated", { description: `${x.name} → position ${to + 1}` });
  };
  const onDrop = (e: DragEvent, i: number) => { e.preventDefault(); if (dragIdx !== null) move(dragIdx, i); setDragIdx(null); setOverIdx(null); };
  return (
    <ol className="space-y-1.5" aria-label="Provider priority">
      {apis.map((a, i) => (
        <li key={a.id} draggable onDragStart={() => setDragIdx(i)} onDragOver={(e) => { e.preventDefault(); setOverIdx(i); }} onDragEnd={() => { setDragIdx(null); setOverIdx(null); }} onDrop={(e) => onDrop(e, i)}
          className={cn("flex items-center gap-2.5 rounded-xl border bg-card p-2 transition-all", dragIdx === i && "opacity-40", overIdx === i && dragIdx !== i && "border-accent ring-2 ring-accent/20")}>
          <GripVertical className="size-4 shrink-0 cursor-grab text-muted-foreground active:cursor-grabbing" aria-hidden />
          <span className="flex size-5 shrink-0 items-center justify-center rounded bg-muted font-mono text-[10px] font-semibold">{i + 1}</span>
          <ProviderLogo provider={a.provider} className="size-6 text-[9px]" />
          <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-medium">{a.name}</p><p className="truncate font-mono text-[10px] text-muted-foreground">{a.model}</p></div>
          <span className="hidden text-[11px] text-muted-foreground sm:inline">{i === 0 ? "Primary" : "Fallback"}</span>
          <StatusDot status={a.enabled ? a.status : "disabled"} />
          <div className="flex">
            <IconButton size="xs" label="Move up" disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowUp /></IconButton>
            <IconButton size="xs" label="Move down" disabled={i === apis.length - 1} onClick={() => move(i, i + 1)}><ArrowDown /></IconButton>
          </div>
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------- Routing chain ----------------------------- */
export function RoutingChain({ apis, vertical }: { apis: ApiSlot[]; vertical?: boolean }) {
  return (
    <div className={cn("flex items-center gap-1.5", vertical ? "flex-col" : "flex-wrap")} aria-label="Routing chain">
      <span className="flex h-7 items-center gap-1.5 rounded-md border border-dashed px-2 text-[11px] text-muted-foreground"><Plug className="size-3" />Request</span>
      {apis.map((a) => (
        <div key={a.id} className={cn("flex items-center gap-1.5", vertical && "flex-col")}>
          <ArrowDownIcon className={cn("size-3 text-muted-foreground", !vertical && "-rotate-90")} />
          <span className={cn("flex h-7 items-center gap-1.5 rounded-md border px-2 text-[11px] font-medium", !a.enabled && "text-muted-foreground line-through decoration-muted-foreground/50")}>
            <StatusDot status={a.enabled ? a.status : "disabled"} className="size-1.5 [&>span]:size-1.5" />{a.provider}
          </span>
        </div>
      ))}
    </div>
  );
}

export function HealthSummary({ apis }: { apis: ApiSlot[] }) {
  const active = apis.filter((a) => a.enabled && a.status !== "down").length;
  const failed = apis.filter((a) => a.enabled && a.status === "down").length;
  const disabled = apis.filter((a) => !a.enabled).length;
  const items = [
    { label: "Connected", value: apis.length, icon: Plug, tone: "" },
    { label: "Active", value: active, icon: Activity, tone: "text-success" },
    { label: "Failed", value: failed, icon: XCircle, tone: failed ? "text-danger" : "" },
    { label: "Disabled", value: disabled, icon: Clock, tone: "text-muted-foreground" },
  ];
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {items.map((i) => (
        <div key={i.label} className="flex items-center gap-2.5 rounded-xl border bg-card px-3 py-2.5">
          <i.icon className={cn("size-4 text-muted-foreground", i.tone)} />
          <div><p className="text-[11px] text-muted-foreground">{i.label} APIs</p><p className={cn("text-base font-semibold tabular-nums", i.tone)}>{i.value}</p></div>
        </div>
      ))}
    </div>
  );
}

export { Select };
