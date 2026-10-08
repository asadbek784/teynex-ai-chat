import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Users, UserCheck, Activity, Coins, Server, AlertTriangle, Boxes, Palette, Download, MoreHorizontal, Eye, Ban, Trash2, CheckCircle2, DollarSign,
  ArrowDownToLine, ArrowUpFromLine, RefreshCw, CalendarDays, UserPlus, ScrollText,
} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { SEED_LOGS, timeSeries } from "@/lib/mock";
import { fmtAgo, fmtDate, fmtNum, ModelIcon } from "@/lib/format";
import type { LogRow, UserRow } from "@/lib/types";
import { AdminPage } from "@/components/admin/AdminLayout";
import { AreaTrend, Bars, Donut, Lines } from "@/components/admin/charts";
import { ProviderLogo } from "@/components/admin/providers";
import { DataTable } from "@/components/ui/data-table";
import { Badge, Button, Card, CardHeader, IconButton, PageHeader, Tabs, TabsList, TabsTrigger, UsageCard, StatusDot, Input, Progress } from "@/components/ui/primitives";
import { ConfirmDialog, Dropdown, DropdownContent, DropdownItem, DropdownSeparator, DropdownTrigger, Modal, Popover, PopoverContent, PopoverTrigger } from "@/components/ui/overlay";
import { cn } from "@/utils/cn";

function useFakeLoad(dep?: unknown) {
  const [loading, setLoading] = useState(true);
  useEffect(() => { setLoading(true); const t = setTimeout(() => setLoading(false), 400); return () => clearTimeout(t); }, [dep]);
  return loading;
}

function RangeFilter({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [from, setFrom] = useState(""); const [to, setTo] = useState("");
  return (
    <div className="flex items-center gap-1.5">
      <Tabs value={value} onValueChange={onChange}>
        <TabsList>
          <TabsTrigger value="1">Today</TabsTrigger><TabsTrigger value="7">7 days</TabsTrigger><TabsTrigger value="30">30 days</TabsTrigger><TabsTrigger value="90">90 days</TabsTrigger>
        </TabsList>
      </Tabs>
      <Popover>
        <PopoverTrigger asChild><Button variant={value === "custom" ? "primary" : "outline"} icon={<CalendarDays />}>Custom</Button></PopoverTrigger>
        <PopoverContent align="end" className="w-64 space-y-3 p-3">
          <p className="text-xs font-medium">Custom range</p>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
          <Button size="sm" className="w-full" disabled={!from || !to} onClick={() => { onChange("custom"); toast.success("Custom range applied", { description: `${from} → ${to}` }); }}>Apply</Button>
        </PopoverContent>
      </Popover>
    </div>
  );
}

/* -------------------------------- Dashboard ------------------------------- */
export function AdminDashboard() {
  const { models, users } = useStore();
  const navigate = useNavigate();
  const [range, setRange] = useState("30");
  const loading = useFakeLoad(range);
  const days = range === "custom" ? 30 : Math.max(+range, 7);
  const series = useMemo(() => timeSeries(days), [days]);
  const allApis = models.flatMap((m) => m.apis);
  const providerUsage = Object.entries(allApis.reduce<Record<string, number>>((a, x) => ({ ...a, [x.provider]: (a[x.provider] ?? 0) + x.requests }), {})).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  const modelUsage = models.map((m) => ({ name: m.name.replace("TEYNEX ", ""), requests: m.requests }));
  const totalReq = series.reduce((a, s) => a + s.requests, 0);

  return (
    <AdminPage>
      <PageHeader title="Dashboard" description="Platform health and usage at a glance." actions={<><RangeFilter value={range} onChange={setRange} /><Button variant="outline" icon={<Download />} onClick={() => toast.success("Report exported", { description: "teynex-report.csv" })}>Export</Button></>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <UsageCard loading={loading} label="Total users" value={fmtNum(users.length * 262)} icon={<Users />} delta={12.4} hint="vs prev." />
        <UsageCard loading={loading} label="Active users" value={fmtNum(series.at(-1)!.users)} icon={<UserCheck />} delta={8.1} hint="daily" />
        <UsageCard loading={loading} label="Total requests" value={fmtNum(totalReq)} icon={<Activity />} delta={18.2} />
        <UsageCard loading={loading} label="Tokens used" value={fmtNum(series.reduce((a, s) => a + s.input + s.output, 0))} icon={<Coins />} delta={21.7} />
        <UsageCard loading={loading} label="API providers" value={`${allApis.filter((a) => a.enabled).length}/${allApis.length}`} icon={<Server />} hint="enabled" />
        <UsageCard loading={loading} label="Errors" value={fmtNum(series.reduce((a, s) => a + s.errors, 0))} icon={<AlertTriangle />} delta={-6.3} hint="lower is better" />
        <UsageCard loading={loading} label="Models online" value={`${models.filter((m) => m.enabled).length}/${models.length}`} icon={<Boxes />} />
        <UsageCard loading={loading} label="Design requests" value={fmtNum(models.find((m) => m.id === "design")?.requests ?? 0)} icon={<Palette />} delta={34.0} />
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader title="Requests over time" description={`${fmtNum(totalReq)} requests`} /><div className="p-3">{!loading && <AreaTrend data={series} keys={[{ key: "requests", name: "Requests" }]} />}</div></Card>
        <Card><CardHeader title="Provider usage" description="Share of requests" /><div className="p-4">{!loading && <Donut data={providerUsage.slice(0, 6)} />}</div></Card>
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        <Card><CardHeader title="Token usage" description="Input vs output" /><div className="p-3">{!loading && <AreaTrend data={series} height={200} stacked keys={[{ key: "input", name: "Input" }, { key: "output", name: "Output", color: "hsl(var(--foreground))" }]} />}</div></Card>
        <Card><CardHeader title="Model usage" description="Requests by model" /><div className="p-3">{!loading && <Bars data={modelUsage} dataKey="requests" height={200} horizontal />}</div></Card>
        <Card><CardHeader title="Errors" description="Failed requests per day" /><div className="p-3">{!loading && <Bars data={series} dataKey="errors" nameKey="date" height={200} color="hsl(var(--danger))" />}</div></Card>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader title="Model status" actions={<Button size="sm" variant="ghost" onClick={() => navigate("/admin/models")}>Manage</Button>} />
          <div className="divide-y">{models.map((m) => {
            const active = m.apis.filter((a) => a.enabled && a.status !== "down").length;
            return (
              <button key={m.id} onClick={() => navigate(`/admin/models/${m.id}`)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/50">
                <ModelIcon id={m.id} boxed /><span className="flex-1 text-[13px] font-medium">{m.name}</span>
                <span className="text-xs tabular-nums text-muted-foreground">{active}/{m.apis.length} APIs</span>
                <Badge tone={m.enabled ? "success" : "neutral"}>{m.enabled ? "Online" : "Disabled"}</Badge>
              </button>
            );
          })}</div>
        </Card>
        <Card>
          <CardHeader title="Recent errors" actions={<Button size="sm" variant="ghost" icon={<ScrollText />} onClick={() => navigate("/admin/logs")}>All logs</Button>} />
          <div className="divide-y">{SEED_LOGS.filter((l) => l.type !== "success").slice(0, 6).map((l) => (
            <div key={l.id} className="flex items-center gap-3 px-4 py-2.5 text-xs">
              <StatusDot status={l.type === "error" ? "down" : "degraded"} />
              <span className="font-mono">{l.status}</span>
              <span className="min-w-0 flex-1 truncate text-muted-foreground">{l.provider} · {l.model}</span>
              <span className="shrink-0 text-muted-foreground">{fmtAgo(l.time)}</span>
            </div>
          ))}</div>
        </Card>
      </div>
    </AdminPage>
  );
}

/* ---------------------------------- Usage --------------------------------- */
export function AdminUsage() {
  const { models } = useStore();
  const [range, setRange] = useState("30");
  const loading = useFakeLoad(range);
  const days = range === "custom" ? 30 : Math.max(+range, 7);
  const series = useMemo(() => timeSeries(days), [days]);
  const input = series.reduce((a, s) => a + s.input, 0), output = series.reduce((a, s) => a + s.output, 0);
  const apis = models.flatMap((m) => m.apis.map((a) => ({ ...a, modelName: m.name })));
  const provider = Object.entries(apis.reduce<Record<string, number>>((a, x) => ({ ...a, [x.provider]: (a[x.provider] ?? 0) + x.tokens }), {})).map(([name, tokens]) => ({ name, tokens })).sort((a, b) => b.tokens - a.tokens);

  return (
    <AdminPage>
      <PageHeader title="Usage" description="Token consumption, requests and cost across the platform." actions={<RangeFilter value={range} onChange={setRange} />} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <UsageCard loading={loading} label="Total tokens" value={fmtNum(input + output)} icon={<Coins />} delta={16} />
        <UsageCard loading={loading} label="Input tokens" value={fmtNum(input)} icon={<ArrowDownToLine />} />
        <UsageCard loading={loading} label="Output tokens" value={fmtNum(output)} icon={<ArrowUpFromLine />} />
        <UsageCard loading={loading} label="Requests" value={fmtNum(series.reduce((a, s) => a + s.requests, 0))} icon={<Activity />} delta={9} />
        <UsageCard loading={loading} label="Est. cost" value={`$${fmtNum(Math.round(series.reduce((a, s) => a + s.cost, 0)))}`} icon={<DollarSign />} delta={4} />
      </div>
      <Card><CardHeader title="Token usage" description="Input and output tokens per day" /><div className="p-3">{!loading && <AreaTrend data={series} height={260} keys={[{ key: "input", name: "Input" }, { key: "output", name: "Output", color: "hsl(var(--foreground))" }]} />}</div></Card>
      <div className="grid gap-3 lg:grid-cols-2">
        <Card><CardHeader title="Provider usage" description="Tokens by provider" /><div className="p-3">{!loading && <Bars data={provider} dataKey="tokens" horizontal height={260} />}</div></Card>
        <Card><CardHeader title="Cost & latency" description="Daily cost (USD) and p50 latency (ms)" /><div className="p-3">{!loading && <Lines data={series} height={260} keys={[{ key: "cost", name: "Cost" }, { key: "latency", name: "Latency", color: "hsl(var(--warning))" }]} />}</div></Card>
      </div>
      <Card>
        <CardHeader title="Model usage" />
        <div className="divide-y">{models.map((m) => {
          const share = (m.tokens / models.reduce((a, x) => a + x.tokens, 0)) * 100;
          return (
            <div key={m.id} className="grid grid-cols-[1fr_auto] items-center gap-3 px-4 py-2.5 sm:grid-cols-[180px_1fr_90px_90px]">
              <span className="flex items-center gap-2 text-[13px] font-medium"><ModelIcon id={m.id} />{m.name}</span>
              <div className="order-last col-span-2 sm:order-none sm:col-span-1"><Progress value={share} tone="primary" /></div>
              <span className="text-right text-xs tabular-nums">{fmtNum(m.tokens)}</span>
              <span className="hidden text-right text-xs tabular-nums text-muted-foreground sm:block">{fmtNum(m.requests)} req</span>
            </div>
          );
        })}</div>
      </Card>
      <Card>
        <CardHeader title="API usage" description="Per API slot" />
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="text-xs text-muted-foreground"><tr className="border-b">{["API", "Model", "Requests", "Tokens", "Errors", "Quota"].map((h) => <th key={h} className="h-9 whitespace-nowrap px-4 text-left font-medium">{h}</th>)}</tr></thead>
            <tbody>{apis.sort((a, b) => b.tokens - a.tokens).slice(0, 10).map((a) => (
              <tr key={a.id} className="border-b last:border-0">
                <td className="whitespace-nowrap px-4 py-2"><span className="flex items-center gap-2"><ProviderLogo provider={a.provider} className="size-6 text-[9px]" />{a.name}</span></td>
                <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">{a.modelName}</td>
                <td className="px-4 py-2 tabular-nums">{fmtNum(a.requests)}</td><td className="px-4 py-2 tabular-nums">{fmtNum(a.tokens)}</td>
                <td className={cn("px-4 py-2 tabular-nums", a.errors > 100 && "text-danger")}>{fmtNum(a.errors)}</td>
                <td className="w-32 px-4 py-2"><Progress value={a.quota * 100} tone={a.quota > 0.8 ? "warning" : "primary"} /></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
    </AdminPage>
  );
}

/* ---------------------------------- Users --------------------------------- */
export function AdminUsers() {
  const { users, setUsers } = useStore();
  const loading = useFakeLoad();
  const [view, setView] = useState<UserRow | null>(null);
  const [del, setDel] = useState<UserRow | null>(null);
  const [plan, setPlan] = useState("all");
  const data = users.filter((u) => plan === "all" || u.plan === plan);
  const toggle = (u: UserRow) => { setUsers(users.map((x) => (x.id === u.id ? { ...x, status: x.status === "disabled" ? "active" : "disabled" } : x))); toast.success(u.status === "disabled" ? `${u.name} enabled` : `${u.name} disabled`); };
  const statusBadge = (s: UserRow["status"]) => <Badge tone={s === "active" ? "success" : s === "disabled" ? "danger" : "warning"}>{s}</Badge>;
  const actions = (u: UserRow) => (
    <Dropdown>
      <DropdownTrigger asChild><IconButton size="xs" label="User actions" tooltip={false} onClick={(e) => e.stopPropagation()}><MoreHorizontal /></IconButton></DropdownTrigger>
      <DropdownContent>
        <DropdownItem onSelect={() => setView(u)}><Eye />View</DropdownItem>
        <DropdownItem onSelect={() => toggle(u)}>{u.status === "disabled" ? <CheckCircle2 /> : <Ban />}{u.status === "disabled" ? "Enable" : "Disable"}</DropdownItem>
        <DropdownSeparator />
        <DropdownItem danger onSelect={() => setDel(u)}><Trash2 />Delete</DropdownItem>
      </DropdownContent>
    </Dropdown>
  );
  const avatar = (u: UserRow) => <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold">{u.name.split(" ").map((x) => x[0]).join("")}</span>;
  const columns: ColumnDef<UserRow, any>[] = [
    { accessorKey: "name", header: "User", enableHiding: false, cell: ({ row }) => <span className="flex items-center gap-2.5">{avatar(row.original)}<span className="font-medium">{row.original.name}</span></span> },
    { accessorKey: "email", header: "Email", cell: ({ getValue }) => <span className="text-muted-foreground">{getValue()}</span> },
    { accessorKey: "plan", header: "Plan", cell: ({ getValue }) => <Badge tone={getValue() === "Enterprise" ? "accent" : "outline"}>{getValue()}</Badge> },
    { accessorKey: "status", header: "Status", cell: ({ getValue }) => statusBadge(getValue()) },
    { accessorKey: "messages", header: "Messages", cell: ({ getValue }) => <span className="tabular-nums">{fmtNum(getValue())}</span> },
    { accessorKey: "tokens", header: "Tokens", cell: ({ getValue }) => <span className="tabular-nums">{fmtNum(getValue())}</span> },
    { accessorKey: "createdAt", header: "Created", cell: ({ getValue }) => <span className="text-muted-foreground">{fmtDate(getValue())}</span> },
    { accessorKey: "lastActive", header: "Last active", cell: ({ getValue }) => <span className="text-muted-foreground">{fmtAgo(getValue())}</span> },
    { id: "actions", header: "", enableHiding: false, cell: ({ row }) => <div className="flex justify-end">{actions(row.original)}</div> },
  ];
  return (
    <AdminPage>
      <PageHeader title="Users" description={`${users.length} users · ${users.filter((u) => u.status === "active").length} active`} actions={<Button icon={<UserPlus />} onClick={() => toast.success("Invitation sent")}>Invite user</Button>} />
      <DataTable data={data} columns={columns} loading={loading} searchPlaceholder="Search users…" onRowClick={setView}
        toolbar={<Tabs value={plan} onValueChange={setPlan}><TabsList>{["all", "Free", "Pro", "Team", "Enterprise"].map((p) => <TabsTrigger key={p} value={p}>{p === "all" ? "All plans" : p}</TabsTrigger>)}</TabsList></Tabs>}
        renderMobile={(u) => (
          <Card className="flex items-center gap-3 p-3">{avatar(u)}<div className="min-w-0 flex-1"><p className="truncate text-[13px] font-medium">{u.name}</p><p className="truncate text-xs text-muted-foreground">{u.email}</p><div className="mt-1 flex gap-1">{statusBadge(u.status)}<Badge tone="outline">{u.plan}</Badge></div></div>{actions(u)}</Card>
        )} />
      <Modal open={!!view} onOpenChange={(o) => !o && setView(null)} title={view?.name} description={view?.email}
        footer={view && <><Button variant="outline" size="sm" onClick={() => { toggle(view); setView(null); }}>{view.status === "disabled" ? "Enable user" : "Disable user"}</Button><Button size="sm" onClick={() => setView(null)}>Done</Button></>}>
        {view && <div className="grid grid-cols-2 gap-3 text-[13px]">
          {[["Plan", view.plan], ["Status", statusBadge(view.status)], ["Messages", fmtNum(view.messages)], ["Tokens", fmtNum(view.tokens)], ["Created", fmtDate(view.createdAt)], ["Last active", fmtAgo(view.lastActive)]].map(([k, v]) => (
            <div key={k as string} className="rounded-md border p-2.5"><p className="text-[11px] text-muted-foreground">{k}</p><div className="mt-0.5 font-medium">{v}</div></div>
          ))}
        </div>}
      </Modal>
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title="Delete user?" description={<>{del?.name}'s account, chats and files will be permanently deleted.</>} onConfirm={() => { setUsers(users.filter((u) => u.id !== del!.id)); toast.success("User deleted"); }} />
    </AdminPage>
  );
}

/* ---------------------------------- Logs ---------------------------------- */
const LOG_TONE = { success: "success", error: "danger", warning: "warning", rate_limit: "accent" } as const;
export function AdminLogs() {
  const loading = useFakeLoad();
  const [type, setType] = useState("all");
  const [logs, setLogs] = useState(SEED_LOGS);
  const data = logs.filter((l) => type === "all" || l.type === type);
  const counts = { success: logs.filter((l) => l.type === "success").length, error: logs.filter((l) => l.type === "error").length, warning: logs.filter((l) => l.type === "warning").length, rate_limit: logs.filter((l) => l.type === "rate_limit").length };
  const columns: ColumnDef<LogRow, any>[] = [
    { accessorKey: "time", header: "Time", cell: ({ getValue }) => <span className="font-mono text-xs text-muted-foreground">{fmtDate(getValue(), "MMM d HH:mm:ss")}</span> },
    { accessorKey: "type", header: "Type", cell: ({ getValue }) => <Badge tone={LOG_TONE[getValue() as LogRow["type"]]}>{String(getValue()).replace("_", " ")}</Badge> },
    { accessorKey: "model", header: "Model", cell: ({ getValue }) => <span className="flex items-center gap-1.5"><ModelIcon id={getValue()} className="size-3.5" />{getValue()}</span> },
    { accessorKey: "provider", header: "Provider" },
    { accessorKey: "status", header: "Status", cell: ({ getValue }) => <span className={cn("font-mono text-xs", getValue() >= 400 ? "text-danger" : "text-success")}>{getValue()}</span> },
    { accessorKey: "latency", header: "Latency", cell: ({ getValue }) => <span className={cn("tabular-nums", getValue() > 3000 && "text-warning")}>{fmtNum(getValue())}ms</span> },
    { accessorKey: "user", header: "User", cell: ({ getValue }) => <span className="text-muted-foreground">{getValue()}</span> },
    { accessorKey: "requestId", header: "Request ID", cell: ({ getValue }) => <button className="font-mono text-[11px] text-muted-foreground hover:text-foreground" onClick={() => { navigator.clipboard?.writeText(getValue()); toast.success("Request ID copied"); }}>{getValue()}</button> },
  ];
  return (
    <AdminPage>
      <PageHeader title="Logs" description="Request-level logs across models and providers." actions={<><Button variant="outline" icon={<RefreshCw />} onClick={() => { setLogs([...SEED_LOGS].sort(() => Math.random() - 0.5)); toast.success("Logs refreshed"); }}>Refresh</Button><Button variant="outline" icon={<Download />} onClick={() => toast.success("Logs exported")}>Export</Button></>} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(Object.keys(counts) as (keyof typeof counts)[]).map((k) => (
          <button key={k} onClick={() => setType(type === k ? "all" : k)} className={cn("flex items-center justify-between rounded-xl border bg-card px-3 py-2.5 text-left transition-colors hover:bg-muted/50", type === k && "border-foreground")}>
            <span className="text-xs capitalize text-muted-foreground">{k.replace("_", " ")}</span><Badge tone={LOG_TONE[k]}>{counts[k]}</Badge>
          </button>
        ))}
      </div>
      <DataTable data={data} columns={columns} loading={loading} pageSize={15} dense searchPlaceholder="Search by request ID, user, provider…"
        toolbar={<Tabs value={type} onValueChange={setType}><TabsList><TabsTrigger value="all">All</TabsTrigger><TabsTrigger value="success">Success</TabsTrigger><TabsTrigger value="error">Error</TabsTrigger><TabsTrigger value="warning">Warning</TabsTrigger><TabsTrigger value="rate_limit">Rate limit</TabsTrigger></TabsList></Tabs>}
        renderMobile={(l) => (
          <Card className="space-y-1.5 p-3 text-xs">
            <div className="flex items-center justify-between"><Badge tone={LOG_TONE[l.type]}>{l.type.replace("_", " ")}</Badge><span className="font-mono text-muted-foreground">{fmtDate(l.time, "HH:mm:ss")}</span></div>
            <div className="flex justify-between"><span>{l.model} · {l.provider}</span><span className={cn("font-mono", l.status >= 400 ? "text-danger" : "text-success")}>{l.status} · {l.latency}ms</span></div>
            <p className="truncate font-mono text-[11px] text-muted-foreground">{l.requestId}</p>
          </Card>
        )} />
    </AdminPage>
  );
}
