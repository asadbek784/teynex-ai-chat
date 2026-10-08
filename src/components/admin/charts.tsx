import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend,
} from "recharts";
import { fmtNum } from "@/lib/format";

export const CHART_COLORS = ["hsl(var(--accent))", "hsl(var(--foreground))", "hsl(var(--success))", "hsl(var(--warning))", "hsl(var(--danger))", "hsl(var(--muted-foreground))"];

const axis = { stroke: "hsl(var(--muted-foreground))", fontSize: 11, tickLine: false, axisLine: false } as const;
const TooltipBox = ({ active, payload, label, fmt }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-lg">
      {label && <p className="mb-1 font-medium">{label}</p>}
      {payload.map((p: any) => (
        <p key={p.dataKey ?? p.name} className="flex items-center gap-2 text-muted-foreground">
          <span className="size-2 rounded-sm" style={{ background: p.color ?? p.payload?.fill }} />
          {p.name}: <span className="font-medium tabular-nums text-foreground">{fmt ? fmt(p.value) : fmtNum(p.value)}</span>
        </p>
      ))}
    </div>
  );
};

export function AreaTrend({ data, keys, height = 220, stacked, fmt }: { data: any[]; keys: { key: string; name: string; color?: string }[]; height?: number; stacked?: boolean; fmt?: (v: number) => string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <defs>
          {keys.map((k, i) => (
            <linearGradient key={k.key} id={`g-${k.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={k.color ?? CHART_COLORS[i]} stopOpacity={0.22} />
              <stop offset="100%" stopColor={k.color ?? CHART_COLORS[i]} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="date" {...axis} minTickGap={24} />
        <YAxis {...axis} tickFormatter={(v) => fmtNum(v)} width={48} />
        <Tooltip content={<TooltipBox fmt={fmt} />} cursor={{ stroke: "hsl(var(--border))" }} />
        {keys.map((k, i) => (
          <Area key={k.key} type="monotone" dataKey={k.key} name={k.name} stackId={stacked ? "1" : undefined} stroke={k.color ?? CHART_COLORS[i]} strokeWidth={1.75} fill={`url(#g-${k.key})`} />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function Bars({ data, dataKey, nameKey = "name", height = 220, horizontal, color, fmt }: { data: any[]; dataKey: string; nameKey?: string; height?: number; horizontal?: boolean; color?: string; fmt?: (v: number) => string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={horizontal ? "vertical" : "horizontal"} margin={{ top: 8, right: 8, left: horizontal ? 8 : -12, bottom: 0 }}>
        <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={horizontal} horizontal={!horizontal} />
        {horizontal ? (<><XAxis type="number" {...axis} tickFormatter={(v) => fmtNum(v)} /><YAxis type="category" dataKey={nameKey} {...axis} width={90} /></>)
          : (<><XAxis dataKey={nameKey} {...axis} minTickGap={12} /><YAxis {...axis} tickFormatter={(v) => fmtNum(v)} width={48} /></>)}
        <Tooltip content={<TooltipBox fmt={fmt} />} cursor={{ fill: "hsl(var(--muted))" }} />
        <Bar dataKey={dataKey} name={dataKey} fill={color ?? "hsl(var(--foreground))"} radius={horizontal ? [0, 3, 3, 0] : [3, 3, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function Lines({ data, keys, height = 220, fmt }: { data: any[]; keys: { key: string; name: string; color?: string }[]; height?: number; fmt?: (v: number) => string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="date" {...axis} minTickGap={24} />
        <YAxis {...axis} width={48} tickFormatter={(v) => fmtNum(v)} />
        <Tooltip content={<TooltipBox fmt={fmt} />} />
        {keys.map((k, i) => <Line key={k.key} type="monotone" dataKey={k.key} name={k.name} stroke={k.color ?? CHART_COLORS[i]} strokeWidth={1.75} dot={false} />)}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function Donut({ data, height = 200 }: { data: { name: string; value: number }[]; height?: number }) {
  const total = data.reduce((a, d) => a + d.value, 0);
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative w-full max-w-[180px]" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="68%" outerRadius="100%" paddingAngle={2} stroke="none">
              {data.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
            </Pie>
            <Tooltip content={<TooltipBox />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><span className="text-lg font-semibold tabular-nums">{fmtNum(total)}</span><span className="text-[10px] text-muted-foreground">total</span></div>
      </div>
      <div className="w-full flex-1 space-y-1.5">
        {data.map((d, i) => (
          <div key={d.name} className="flex items-center gap-2 text-xs">
            <span className="size-2 rounded-sm" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
            <span className="flex-1 truncate">{d.name}</span>
            <span className="tabular-nums text-muted-foreground">{((d.value / total) * 100).toFixed(1)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export { Legend };
