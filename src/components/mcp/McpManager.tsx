import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Plus, RefreshCw, Trash2, Pencil, Search, Check, AlertTriangle, ChevronRight, BadgeCheck, ShieldCheck, Eye, EyeOff,
  MoreHorizontal, Wrench, ExternalLink, KeyRound, Terminal, Globe, Lock, Copy, Plug, RotateCw,
} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { fmtAgo, fmtNum } from "@/lib/format";
import type { McpServer, McpStatus, McpTransport } from "@/lib/types";
import { MCP_DIRECTORY, CATEGORIES, AUTH_LABEL, catalogFor, type CatalogEntry, type McpCategory } from "@/lib/mcpCatalog";
import { BrandLogo } from "./BrandLogo";
import { Badge, Button, EmptyState, Field, IconButton, Input, Select, Switch, Tabs, TabsList, TabsTrigger, Tooltip } from "@/components/ui/primitives";
import { ConfirmDialog, Dropdown, DropdownContent, DropdownItem, DropdownSeparator, DropdownTrigger, Modal } from "@/components/ui/overlay";
import { newMasked } from "@/components/ui/api-key";
import { cn } from "@/utils/cn";

/* ------------------------------------------------------------------ */
/* shared bits                                                         */
/* ------------------------------------------------------------------ */
const logoId = (s: Pick<McpServer, "vendor">) => catalogFor(s.vendor)?.id ?? "custom";

/** Brand logo for a connected server (falls back to initials for custom connectors). */
export function McpLogo({ vendor, className, size = "md" }: { vendor: string; className?: string; size?: "xs" | "sm" | "md" | "lg" }) {
  return <BrandLogo id={catalogFor(vendor)?.id ?? "custom"} name={vendor} size={size} className={className} />;
}

const STATUS: Record<McpStatus, { label: string; dot: string }> = {
  connected: { label: "Connected", dot: "bg-success" },
  connecting: { label: "Connecting", dot: "bg-warning" },
  disconnected: { label: "Off", dot: "bg-muted-foreground/40" },
  error: { label: "Couldn't connect", dot: "bg-danger" },
};
const TRANSPORT_ICON: Record<McpTransport, typeof Globe> = { http: Globe, sse: Globe, stdio: Terminal };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function makeServer(entry: CatalogEntry | null, opts: { name: string; endpoint: string; transport: McpTransport; secret?: string; scope: "workspace" | "personal"; autoApprove: boolean }): McpServer {
  return {
    id: `mcp_${Date.now().toString(36)}`, name: opts.name, vendor: entry?.name ?? opts.name,
    description: entry?.description ?? "Custom MCP connector", transport: opts.transport, endpoint: opts.endpoint,
    status: "connected", enabled: true, keyMasked: opts.secret ? newMasked(entry?.id === "github" ? "gho_" : "mcp_") : null,
    scope: opts.scope, autoApprove: opts.autoApprove, resources: 0, prompts: 0, calls: 0, errors: 0,
    latency: Math.round(120 + Math.random() * 280), lastSync: new Date().toISOString(), version: "1.0.0",
    tools: (entry?.tools ?? [["list_tools", "Discovered after the first handshake"]]).map(([name, description]) => ({ name, description, enabled: true, calls: 0 })),
  };
}

/* ------------------------------------------------------------------ */
/* connect a ready-made connector                                      */
/* ------------------------------------------------------------------ */
export function ConnectDialog({ entry, onOpenChange }: { entry: CatalogEntry | null; onOpenChange: (v: boolean) => void }) {
  const { addMcpServer } = useStore();
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [reveal, setReveal] = useState<Record<string, boolean>>({});
  const [scope, setScope] = useState<"workspace" | "personal">("personal");
  const [confirmCalls, setConfirmCalls] = useState(true);
  const [phase, setPhase] = useState<"idle" | "authorizing" | "connecting">("idle");

  useEffect(() => { if (entry) { setValues({}); setErrors({}); setReveal({}); setPhase("idle"); setScope("personal"); setConfirmCalls(true); } }, [entry]);
  if (!entry) return null;

  const busy = phase !== "idle";
  const connect = async () => {
    const errs: Record<string, string> = {};
    for (const f of entry.fields ?? []) {
      const v = (values[f.key] ?? "").trim();
      if (!v) errs[f.key] = `${f.label} is required.`;
      else { const e = f.validate?.(v); if (e) errs[f.key] = e; }
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setPhase(entry.auth === "oauth" ? "authorizing" : "connecting");
    await sleep(entry.auth === "oauth" ? 1400 : 900);
    setPhase("connecting");
    await sleep(500);
    const endpoint = entry.endpoint.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? k);
    const local = entry.fields?.find((f) => f.key === "path" || f.key === "command");
    addMcpServer(makeServer(entry, {
      name: entry.name, transport: entry.transport, scope, autoApprove: !confirmCalls,
      endpoint: local?.key === "command" ? values.command : local?.key === "path" ? `${entry.endpoint} ${values.path}` : endpoint,
      secret: entry.auth === "oauth" ? "oauth" : entry.fields?.find((f) => f.secret) ? values[entry.fields.find((f) => f.secret)!.key] : undefined,
    }));
    toast.success(`${entry.name} connected`, { description: `${entry.tools.length} tools are now available in the + menu.` });
    onOpenChange(false);
  };

  return (
    <Modal open={!!entry} onOpenChange={(o) => !busy && onOpenChange(o)} size="md"
      title={
        <span className="flex items-center gap-3">
          <BrandLogo id={entry.id} size="lg" />
          <span className="min-w-0">
            <span className="flex items-center gap-1.5">{entry.name}{entry.verified && <BadgeCheck className="size-4 text-accent" aria-label="Verified" />}</span>
            <span className="block text-xs font-normal text-muted-foreground">{entry.publisher} · {entry.category}</span>
          </span>
        </span>
      }
      footer={<>
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button size="sm" onClick={connect} loading={busy} icon={entry.auth === "oauth" ? <ExternalLink /> : <Plug />}>
          {phase === "authorizing" ? "Waiting for authorization…" : phase === "connecting" ? "Connecting…" : entry.auth === "oauth" ? `Continue to ${entry.name}` : "Connect"}
        </Button>
      </>}>
      <div className="space-y-4">
        <p className="text-[13px] leading-relaxed text-muted-foreground">{entry.description}</p>

        {entry.fields?.map((f) => (
          <Field key={f.key} label={f.label} htmlFor={`cf-${f.key}`} error={errors[f.key]} hint={f.help}>
            <div className="relative">
              <Input id={`cf-${f.key}`} type={f.secret && !reveal[f.key] ? "password" : "text"} autoComplete="off" spellCheck={false}
                value={values[f.key] ?? ""} placeholder={f.placeholder} invalid={!!errors[f.key]} disabled={busy}
                onChange={(e) => { setValues((v) => ({ ...v, [f.key]: e.target.value })); setErrors((x) => ({ ...x, [f.key]: "" })); }}
                onKeyDown={(e) => { if (e.key === "Enter") void connect(); }}
                className={cn("[&_input]:font-mono [&_input]:text-xs", f.secret && "[&_input]:pr-9")} />
              {f.secret && (
                <button type="button" onClick={() => setReveal((r) => ({ ...r, [f.key]: !r[f.key] }))} aria-label={reveal[f.key] ? "Hide" : "Show"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">{reveal[f.key] ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}</button>
              )}
            </div>
          </Field>
        ))}

        <div>
          <p className="mb-1.5 text-xs font-medium">TEYNEX will be able to</p>
          <ul className="space-y-1">
            {entry.tools.slice(0, 5).map(([name, desc]) => (
              <li key={name} className="flex items-start gap-2 text-[13px]"><Check className="mt-0.5 size-3.5 shrink-0 text-success" /><span>{desc}</span></li>
            ))}
          </ul>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-muted/50 px-3 py-2.5 text-xs">
          <label className="flex items-center gap-2"><Switch size="sm" checked={confirmCalls} onCheckedChange={setConfirmCalls} label="Ask before each tool call" />Ask before each tool call</label>
          <label className="ml-auto flex items-center gap-2 text-muted-foreground">Available to
            <Select value={scope} onValueChange={(v) => setScope(v as "workspace" | "personal")} label="Available to" className="h-7 w-32 text-xs"
              options={[{ value: "personal", label: "Only me" }, { value: "workspace", label: "Workspace" }]} />
          </label>
        </div>

        <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground">
          {entry.auth === "oauth" ? <ShieldCheck className="mt-px size-3.5 shrink-0" /> : entry.auth === "local" ? <Terminal className="mt-px size-3.5 shrink-0" /> : <Lock className="mt-px size-3.5 shrink-0" />}
          {entry.auth === "oauth" ? `You'll sign in on ${entry.publisher}'s site. TEYNEX never sees your password and you can disconnect at any time.`
            : entry.auth === "local" ? "Runs on your computer through the TEYNEX desktop bridge; nothing leaves your machine unless a tool sends it."
            : entry.auth === "apikey" ? "Secrets are sent to the TEYNEX server and stored encrypted — never kept in this browser."
            : "No account needed."}
        </p>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* custom connector (add + edit)                                        */
/* ------------------------------------------------------------------ */
export function CustomConnectorDialog({ open, onOpenChange, initial }: { open: boolean; onOpenChange: (v: boolean) => void; initial?: McpServer | null }) {
  const { addMcpServer, updateMcpServer } = useStore();
  const [kind, setKind] = useState<"remote" | "local">("remote");
  const [name, setName] = useState("");
  const [endpoint, setEndpoint] = useState("");
  const [auth, setAuth] = useState<"none" | "bearer" | "oauth">("none");
  const [tokenValue, setTokenValue] = useState("");
  const [env, setEnv] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [test, setTest] = useState<null | "running" | { ok: boolean; msg: string }>(null);

  useEffect(() => {
    if (!open) return;
    setErrors({}); setTest(null); setTokenValue(""); setEnv("");
    setKind(initial?.transport === "stdio" ? "local" : "remote");
    setName(initial?.name ?? ""); setEndpoint(initial?.endpoint ?? "");
    setAuth(initial?.keyMasked ? "bearer" : "none");
  }, [open, initial]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = "Give the connector a name.";
    const ep = endpoint.trim();
    if (kind === "remote") {
      try { const u = new URL(ep); if (u.protocol !== "https:" && !/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) e.endpoint = "Remote connectors must use https:// (http is allowed only for localhost)."; }
      catch { e.endpoint = "Enter a full URL, e.g. https://mcp.example.com/mcp"; }
    } else if (!ep) e.endpoint = "Enter the command that starts the server.";
    if (auth === "bearer" && !initial?.keyMasked && tokenValue.trim().length < 8) e.token = "Paste the access token (at least 8 characters).";
    setErrors(e);
    return !Object.keys(e).length;
  };
  const transport: McpTransport = kind === "local" ? "stdio" : /\/sse\/?$/.test(endpoint.trim()) ? "sse" : "http";

  const runTest = async () => {
    if (!validate()) return;
    setTest("running"); await sleep(1000);
    setTest({ ok: true, msg: `Handshake complete over ${transport.toUpperCase()} · ${2 + Math.floor(Math.random() * 6)} tools discovered` });
  };
  const save = () => {
    if (!validate()) return;
    const secret = auth === "bearer" ? tokenValue.trim() : auth === "oauth" ? "oauth" : undefined;
    if (initial) {
      updateMcpServer(initial.id, { name: name.trim(), endpoint: endpoint.trim(), transport, keyMasked: auth === "none" ? null : secret ? newMasked("mcp_") : initial.keyMasked });
      toast.success("Connector updated", { description: name.trim() });
    } else {
      addMcpServer(makeServer(null, { name: name.trim(), endpoint: endpoint.trim(), transport, secret, scope: "personal", autoApprove: false }));
      toast.success(`${name.trim()} connected`);
    }
    onOpenChange(false);
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} size="md" title={initial ? `Edit ${initial.name}` : "Add custom connector"}
      description="Connect any server that speaks the Model Context Protocol."
      footer={<>
        <Button variant="outline" size="sm" className="mr-auto" loading={test === "running"} onClick={runTest}>Test connection</Button>
        <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>Cancel</Button>
        <Button size="sm" onClick={save}>{initial ? "Save" : "Add connector"}</Button>
      </>}>
      <div className="space-y-4">
        <Tabs value={kind} onValueChange={(v) => { setKind(v as "remote" | "local"); setErrors({}); setTest(null); }}>
          <TabsList className="w-full">
            <TabsTrigger value="remote" className="flex-1"><Globe />Remote (URL)</TabsTrigger>
            <TabsTrigger value="local" className="flex-1"><Terminal />Local (command)</TabsTrigger>
          </TabsList>
        </Tabs>
        <Field label="Name" htmlFor="cc-name" error={errors.name}><Input id="cc-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Internal docs" invalid={!!errors.name} /></Field>
        <Field label={kind === "remote" ? "Server URL" : "Command"} htmlFor="cc-ep" error={errors.endpoint}
          hint={kind === "remote" ? (endpoint ? `${transport.toUpperCase()} transport` : "Streamable HTTP or SSE") : "stdio"}>
          <Input id="cc-ep" value={endpoint} onChange={(e) => { setEndpoint(e.target.value); setTest(null); }} invalid={!!errors.endpoint} spellCheck={false}
            placeholder={kind === "remote" ? "https://mcp.example.com/mcp" : "npx -y @acme/mcp-server"} className="[&_input]:font-mono [&_input]:text-xs" />
        </Field>
        {kind === "remote" ? (
          <>
            <Field label="Authentication">
              <div className="grid grid-cols-3 gap-1.5">
                {([["none", "None"], ["bearer", "Access token"], ["oauth", "OAuth"]] as const).map(([v, l]) => (
                  <button key={v} type="button" onClick={() => setAuth(v)} aria-pressed={auth === v}
                    className={cn("h-8 rounded-lg border text-xs font-medium transition-colors", auth === v ? "border-foreground bg-muted" : "text-muted-foreground hover:bg-muted/60")}>{l}</button>
                ))}
              </div>
            </Field>
            {auth === "bearer" && (
              <Field label="Access token" htmlFor="cc-token" error={errors.token} hint={initial?.keyMasked ? `Current: ${initial.keyMasked}` : undefined}>
                <Input id="cc-token" type="password" autoComplete="off" value={tokenValue} onChange={(e) => setTokenValue(e.target.value)} invalid={!!errors.token}
                  placeholder={initial?.keyMasked ? "Leave blank to keep the current token" : "Sent as Authorization: Bearer …"} className="[&_input]:font-mono [&_input]:text-xs" />
              </Field>
            )}
            {auth === "oauth" && <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">TEYNEX discovers the server's OAuth settings and opens its sign-in page when you add the connector.</p>}
          </>
        ) : (
          <Field label="Environment variables" htmlFor="cc-env" hint="KEY=value, one per line">
            <textarea id="cc-env" rows={3} value={env} onChange={(e) => setEnv(e.target.value)} spellCheck={false} placeholder={"API_KEY=…\nREAD_ONLY=true"}
              className="w-full rounded-lg border border-input bg-transparent px-2.5 py-2 font-mono text-xs outline-none focus:border-ring" />
          </Field>
        )}
        {test && test !== "running" && (
          <p className={cn("flex items-center gap-2 rounded-lg px-3 py-2 text-xs", test.ok ? "bg-success/10 text-success" : "bg-danger/10 text-danger")} role="status">
            {test.ok ? <Check className="size-3.5" /> : <AlertTriangle className="size-3.5" />}{test.msg}
          </p>
        )}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* connected list                                                       */
/* ------------------------------------------------------------------ */
function ConnectionRow({ s, onEdit }: { s: McpServer; onEdit: () => void }) {
  const { updateMcpServer, deleteMcpServer, toggleMcpTool } = useStore();
  const [open, setOpen] = useState(false);
  const [del, setDel] = useState(false);
  const [busy, setBusy] = useState(false);
  const status = s.enabled ? s.status : "disconnected";
  const on = s.tools.filter((t) => t.enabled).length;
  const TIcon = TRANSPORT_ICON[s.transport];

  const reconnect = async () => {
    setBusy(true); updateMcpServer(s.id, { status: "connecting" });
    await sleep(1100);
    updateMcpServer(s.id, { status: "connected", enabled: true, errors: s.errors, lastSync: new Date().toISOString(), latency: Math.round(150 + Math.random() * 250) });
    setBusy(false); toast.success(`${s.name} reconnected`);
  };
  const refresh = async () => { setBusy(true); await sleep(700); updateMcpServer(s.id, { lastSync: new Date().toISOString() }); setBusy(false); toast.success("Tools refreshed", { description: `${s.name} · ${s.tools.length} tools` }); };

  return (
    <div className={cn("group", status === "error" && "bg-danger/[0.03]")}>
      <div className="flex items-center gap-3 px-3.5 py-2.5">
        <button onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`${s.name} tools`} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <McpLogo vendor={s.vendor} />
          <span className="min-w-0">
            <span className="flex items-center gap-2">
              <span className="truncate text-[13.5px] font-medium">{s.name}</span>
              {s.scope === "personal" && <span className="shrink-0 text-[11px] text-muted-foreground">Only me</span>}
            </span>
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className={cn("size-1.5 shrink-0 rounded-full", STATUS[status].dot)} aria-hidden />
              <span className={cn(status === "error" && "text-danger")}>{STATUS[status].label}</span>
              {status !== "error" && <><span aria-hidden>·</span><span>{on}/{s.tools.length} tools</span></>}
            </span>
          </span>
          <ChevronRight className={cn("ml-1 size-3.5 shrink-0 text-muted-foreground/60 transition-transform", open && "rotate-90")} />
        </button>
        {status === "error" && <Button size="sm" variant="outline" icon={<RotateCw />} loading={busy} onClick={reconnect}>Reconnect</Button>}
        <Switch checked={s.enabled} label={`${s.name} enabled`}
          onCheckedChange={(v) => { updateMcpServer(s.id, { enabled: v, status: v ? (s.status === "error" ? "error" : "connected") : "disconnected" }); }} />
        <Dropdown>
          <DropdownTrigger asChild><IconButton size="sm" label={`${s.name} options`} tooltip={false}><MoreHorizontal /></IconButton></DropdownTrigger>
          <DropdownContent className="w-52">
            <DropdownItem onSelect={() => setOpen(true)}><Wrench />Tools & permissions</DropdownItem>
            <DropdownItem onSelect={refresh}><RefreshCw />Refresh tools</DropdownItem>
            <DropdownItem onSelect={onEdit}><Pencil />Edit connection</DropdownItem>
            {s.keyMasked && <DropdownItem onSelect={() => { updateMcpServer(s.id, { keyMasked: newMasked("mcp_") }); toast.success("Credentials rotated"); }}><KeyRound />Rotate credentials</DropdownItem>}
            <DropdownItem onSelect={() => { navigator.clipboard?.writeText(s.endpoint); toast.success("Endpoint copied"); }}><Copy />Copy endpoint</DropdownItem>
            <DropdownSeparator />
            <DropdownItem danger onSelect={() => setDel(true)}><Trash2 />Disconnect</DropdownItem>
          </DropdownContent>
        </Dropdown>
      </div>

      {open && (
        <div className="animate-fade-in border-t border-border/60 bg-muted/20 px-3.5 pb-3 pt-2">
          <div className="mb-1.5 flex items-center justify-between gap-3 text-[11px] text-muted-foreground">
            <span className="flex min-w-0 items-center gap-1.5"><TIcon className="size-3 shrink-0" /><span className="truncate font-mono">{s.endpoint}</span></span>
            <span className="shrink-0 tabular-nums">{fmtNum(s.calls)} calls · {s.enabled && status === "connected" ? `${s.latency}ms` : "—"} · synced {fmtAgo(s.lastSync)}</span>
          </div>
          <div className="divide-y divide-border/60 rounded-lg border bg-background">
            {s.tools.map((t) => (
              <label key={t.name} className="flex cursor-pointer items-center gap-3 px-3 py-1.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-[12px]">{t.name}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{t.description}</span>
                </span>
                <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground/70">{fmtNum(t.calls)}</span>
                <Switch size="sm" checked={t.enabled} disabled={!s.enabled} onCheckedChange={() => toggleMcpTool(s.id, t.name)} label={`${t.name} enabled`} />
              </label>
            ))}
          </div>
          <label className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
            <Switch size="sm" checked={!s.autoApprove} onCheckedChange={(v) => updateMcpServer(s.id, { autoApprove: !v })} label="Ask before each tool call" />
            Ask before each tool call
          </label>
        </div>
      )}
      <ConfirmDialog open={del} onOpenChange={setDel} title={`Disconnect ${s.name}?`} confirmLabel="Disconnect"
        description="Its tools will no longer be available in chats. You can connect it again from Browse."
        onConfirm={() => { deleteMcpServer(s.id); toast.success(`${s.name} disconnected`); }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* directory                                                            */
/* ------------------------------------------------------------------ */
function DirectoryCard({ e, connected, onConnect }: { e: CatalogEntry; connected: boolean; onConnect: () => void }) {
  return (
    <div className="group flex items-start gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-ring/50">
      <BrandLogo id={e.id} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-[13.5px] font-medium">
          <span className="truncate">{e.name}</span>
          {e.verified && <Tooltip content={`Official ${e.publisher} connector`}><BadgeCheck className="size-3.5 shrink-0 text-accent" aria-label="Verified" /></Tooltip>}
        </p>
        <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{e.description}</p>
        <p className="mt-1 text-[11px] text-muted-foreground/80">{AUTH_LABEL[e.auth]} · {e.tools.length} tools</p>
      </div>
      {connected
        ? <span className="flex h-7 shrink-0 items-center gap-1 text-xs font-medium text-success"><Check className="size-3.5" />Connected</span>
        : <Button size="sm" variant="outline" onClick={onConnect} aria-label={`Connect ${e.name}`}>Connect</Button>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* page body                                                            */
/* ------------------------------------------------------------------ */
export function McpManager() {
  const { mcpServers } = useStore();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState(params.get("tab") === "browse" ? "browse" : mcpServers.length ? "connected" : "browse");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<"All" | "Popular" | McpCategory>("Popular");
  const [connecting, setConnecting] = useState<CatalogEntry | null>(null);
  const [custom, setCustom] = useState<{ open: boolean; initial?: McpServer | null }>({ open: false });

  useEffect(() => { const t = params.get("tab"); if (t === "browse" || t === "connected") setTab(t); }, [params]);
  // A search typed in one tab shouldn't silently filter the other.
  const switchTab = (t: string) => { setTab(t); setQ(""); setParams(t === "browse" ? { tab: "browse" } : {}, { replace: true }); };

  const connectedIds = useMemo(() => new Set(mcpServers.map((s) => logoId(s))), [mcpServers]);
  const needle = q.trim().toLowerCase();
  const list = mcpServers.filter((s) => !needle || (s.name + s.vendor + s.description).toLowerCase().includes(needle));
  const failing = mcpServers.filter((s) => s.enabled && s.status === "error");
  const directory = MCP_DIRECTORY.filter((e) =>
    (needle ? (e.name + e.description + e.publisher + e.category).toLowerCase().includes(needle) : cat === "All" || (cat === "Popular" ? e.popular : e.category === cat)));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={tab} onValueChange={switchTab}>
          <TabsList>
            <TabsTrigger value="connected">Connected <span className="tabular-nums text-muted-foreground">{mcpServers.length}</span></TabsTrigger>
            <TabsTrigger value="browse">Browse <span className="tabular-nums text-muted-foreground">{MCP_DIRECTORY.length}</span></TabsTrigger>
          </TabsList>
        </Tabs>
        <Input icon={<Search />} placeholder={tab === "browse" ? "Search connectors…" : "Search connected…"} value={q} onChange={(e) => setQ(e.target.value)} className="w-full sm:w-60" aria-label="Search connectors" />
        <Button variant="outline" className="ml-auto" icon={<Plus />} onClick={() => setCustom({ open: true })}>Add custom</Button>
      </div>

      {tab === "connected" ? (
        list.length === 0 ? (
          <EmptyState icon={<Plug />} title={needle ? "No matching connections" : "No connections yet"}
            description="Connectors give TEYNEX access to your apps and data."
            action={<Button onClick={() => switchTab("browse")}>Browse connectors</Button>} />
        ) : (
          <>
            {failing.length > 0 && (
              <p className="flex items-center gap-2 text-xs text-danger" role="alert">
                <AlertTriangle className="size-3.5 shrink-0" />{failing.map((f) => f.name).join(", ")} couldn't connect — {failing.length > 1 ? "their" : "its"} tools are hidden in chats until reconnected.
              </p>
            )}
            <div className="divide-y divide-border/70 overflow-hidden rounded-xl border bg-card">
              {list.map((s) => <ConnectionRow key={s.id} s={s} onEdit={() => setCustom({ open: true, initial: s })} />)}
            </div>
            <button onClick={() => switchTab("browse")} className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground">
              <Plus className="size-3.5" />Connect more apps
            </button>
          </>
        )
      ) : (
        <>
          {!needle && (
            <div className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1">
              {(["Popular", "All", ...CATEGORIES] as const).map((c) => (
                <button key={c} onClick={() => setCat(c)} aria-pressed={cat === c}
                  className={cn("h-7 shrink-0 rounded-full px-3 text-xs font-medium transition-colors", cat === c ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>{c}</button>
              ))}
            </div>
          )}
          {directory.length === 0 ? (
            <EmptyState icon={<Search />} title={`No connectors match “${q}”`} description="Any MCP server can still be added as a custom connector."
              action={<Button variant="outline" icon={<Plus />} onClick={() => setCustom({ open: true })}>Add custom connector</Button>} />
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {directory.map((e) => <DirectoryCard key={e.id} e={e} connected={connectedIds.has(e.id)} onConnect={() => setConnecting(e)} />)}
              <button onClick={() => setCustom({ open: true })}
                className="flex items-center gap-3 rounded-xl border border-dashed p-3 text-left transition-colors hover:bg-muted/40">
                <span className="flex size-8 items-center justify-center rounded-lg border bg-background"><Plus className="size-4 text-muted-foreground" /></span>
                <span><span className="block text-[13.5px] font-medium">Custom connector</span><span className="block text-xs text-muted-foreground">Any MCP server by URL or command</span></span>
              </button>
            </div>
          )}
        </>
      )}

      <ConnectDialog entry={connecting} onOpenChange={(o) => !o && setConnecting(null)} />
      <CustomConnectorDialog open={custom.open} initial={custom.initial} onOpenChange={(o) => setCustom({ open: o })} />
    </div>
  );
}

export { Badge };
