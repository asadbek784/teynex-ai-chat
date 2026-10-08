import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  Sparkles, Wand2, RefreshCw, Copy, Download, Monitor, Tablet, Smartphone, Eye, Code2, Layers, Globe, LayoutDashboard,
  AppWindow, Component, Hexagon, Image as ImageIcon, Share2, Presentation, History, Check, Loader2, ChevronDown, SlidersHorizontal, PanelsTopLeft,
  Maximize2, Minimize2, FileCode2, FileImage, PenTool as Figma, PanelRight, MoreHorizontal, Palette, ZoomIn, ZoomOut, Frame, ArrowLeft,
} from "lucide-react";
import { toast } from "sonner";
import { MobileMenuButton } from "@/components/layout/AppShell";
import { Button, IconButton, Textarea, Badge, Slider, Switch, Tabs, TabsList, TabsTrigger, TabsContent, Select, Tooltip } from "@/components/ui/primitives";
import { Dropdown, DropdownTrigger, DropdownContent, DropdownItem, DropdownLabel, DropdownSeparator, Drawer } from "@/components/ui/overlay";
import { CodeBlock } from "@/components/chat/Markdown";
import { cn } from "@/utils/cn";

const MODES = [
  { id: "website", label: "Website", icon: Globe }, { id: "landing", label: "Landing Page", icon: PanelsTopLeft },
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard }, { id: "mobile", label: "Mobile App", icon: AppWindow },
  { id: "component", label: "UI Component", icon: Component }, { id: "logo", label: "Logo", icon: Hexagon },
  { id: "poster", label: "Poster", icon: ImageIcon }, { id: "social", label: "Social Media", icon: Share2 },
  { id: "presentation", label: "Presentation", icon: Presentation },
] as const;
type Mode = (typeof MODES)[number]["id"];

const STYLES = {
  Minimal: { bg: "#ffffff", fg: "#0f0f12", muted: "#6b7280", card: "#f5f5f6", border: "#e5e5e7", accent: "#111111", radius: 8, font: "Inter, system-ui, sans-serif", shadow: "none" },
  Modern: { bg: "#0b0b0f", fg: "#fafafa", muted: "#9ca3af", card: "#15151b", border: "#26262e", accent: "#3b82f6", radius: 12, font: "Inter, system-ui, sans-serif", shadow: "0 10px 30px -12px rgba(0,0,0,.6)" },
  Corporate: { bg: "#f8fafc", fg: "#0f172a", muted: "#64748b", card: "#ffffff", border: "#e2e8f0", accent: "#1e40af", radius: 6, font: "system-ui, sans-serif", shadow: "0 1px 3px rgba(0,0,0,.08)" },
  Luxury: { bg: "#0f0d0a", fg: "#f3eadb", muted: "#a8998a", card: "#1a1612", border: "#3a3128", accent: "#c8a55a", radius: 2, font: "Georgia, 'Times New Roman', serif", shadow: "none" },
  Futuristic: { bg: "#05060a", fg: "#e6faff", muted: "#7aa0ad", card: "#0b1118", border: "#12303a", accent: "#22d3ee", radius: 4, font: "ui-monospace, Menlo, monospace", shadow: "0 0 24px -6px rgba(34,211,238,.35)" },
  Brutalist: { bg: "#fffdf0", fg: "#000000", muted: "#333333", card: "#ffffff", border: "#000000", accent: "#ff4d00", radius: 0, font: "'Arial Black', Arial, sans-serif", shadow: "5px 5px 0 #000" },
  Glass: { bg: "linear-gradient(135deg,#1e293b,#0f172a 45%,#1e1b4b)", fg: "#f8fafc", muted: "#cbd5e1", card: "rgba(255,255,255,.08)", border: "rgba(255,255,255,.16)", accent: "#a5b4fc", radius: 16, font: "Inter, system-ui, sans-serif", shadow: "0 8px 32px rgba(0,0,0,.3)" },
  "3D": { bg: "#eef1f7", fg: "#1f2433", muted: "#6b7285", card: "#f6f8fc", border: "#dfe4ee", accent: "#6366f1", radius: 20, font: "Inter, system-ui, sans-serif", shadow: "8px 8px 18px #c9ced9, -8px -8px 18px #ffffff" },
} as const;
type StyleKey = keyof typeof STYLES;
type Tokens = { bg: string; fg: string; muted: string; card: string; border: string; accent: string; radius: number; font: string; shadow: string };

const extract = (p: string) => {
  const brand = /(?:for|called|named)\s+(?:an?\s+)?([A-Z][\w]+)/.exec(p)?.[1] ?? "Lumen";
  const subject = p.replace(/^(create|design|make|build)\s+(an?\s+)?/i, "").split(/[.,]/)[0];
  return { brand, subject: subject.length > 4 ? subject : "AI workspace for modern teams" };
};

function Preview({ mode, t, prompt, device }: { mode: Mode; t: Tokens; prompt: string; device: string }) {
  const { brand, subject } = extract(prompt);
  const glass = t.card.startsWith("rgba");
  const card: CSSProperties = { background: t.card, border: `${t.border === "#000000" ? 2 : 1}px solid ${t.border}`, borderRadius: t.radius, boxShadow: t.shadow, backdropFilter: glass ? "blur(12px)" : undefined };
  const btn: CSSProperties = { background: t.accent, color: ["#111111", "#1e40af", "#6366f1", "#3b82f6", "#ff4d00"].includes(t.accent) ? "#fff" : "#000", borderRadius: t.radius, padding: "8px 16px", fontSize: 13, fontWeight: 600, border: t.border === "#000000" ? "2px solid #000" : "none" };
  const narrow = device !== "desktop";
  const root: CSSProperties = { background: t.bg, color: t.fg, fontFamily: t.font, minHeight: "100%" };

  if (mode === "logo") return (
    <div style={root} className="flex min-h-full flex-col items-center justify-center gap-4 p-10">
      <div style={{ ...card, width: 120, height: 120, display: "grid", placeItems: "center", background: t.accent }}><Hexagon size={56} color={t.bg.startsWith("#") ? t.bg : "#fff"} strokeWidth={2.4} /></div>
      <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: "0.12em" }}>{brand.toUpperCase()}</div>
      <div style={{ color: t.muted, fontSize: 13 }}>{subject}</div>
    </div>
  );
  if (mode === "poster" || mode === "social") return (
    <div style={root} className="flex min-h-full items-center justify-center p-6">
      <div style={{ ...card, aspectRatio: mode === "social" ? "1/1" : "3/4", width: "min(100%, 420px)", padding: 32, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div style={{ fontSize: 12, letterSpacing: ".2em", color: t.muted }}>{brand.toUpperCase()} · 2026</div>
        <div style={{ fontSize: mode === "social" ? 36 : 44, lineHeight: 1.02, fontWeight: 800 }}>{subject.split(" ").slice(0, 5).join(" ")}</div>
        <div className="flex items-center justify-between"><span style={btn}>Learn more</span><span style={{ width: 48, height: 48, borderRadius: 999, background: t.accent }} /></div>
      </div>
    </div>
  );
  if (mode === "presentation") return (
    <div style={root} className="flex min-h-full items-center justify-center p-6">
      <div style={{ ...card, aspectRatio: "16/9", width: "100%", maxWidth: 760, padding: "6%", display: "grid", gridTemplateColumns: narrow ? "1fr" : "1.2fr 1fr", gap: 24, alignItems: "center" }}>
        <div><div style={{ color: t.accent, fontSize: 12, fontWeight: 700, letterSpacing: ".15em" }}>01 — OVERVIEW</div><div style={{ fontSize: 30, fontWeight: 700, marginTop: 10, lineHeight: 1.1 }}>{subject}</div><p style={{ color: t.muted, fontSize: 13, marginTop: 10 }}>Key insights, strategy and next steps for {brand}.</p></div>
        {!narrow && <div className="flex h-40 items-end gap-2">{[40, 65, 50, 85, 70, 95].map((h, i) => <div key={i} style={{ flex: 1, height: `${h}%`, background: i === 5 ? t.accent : t.border, borderRadius: Math.min(t.radius, 6) }} />)}</div>}
      </div>
    </div>
  );
  if (mode === "dashboard") return (
    <div style={root} className="flex min-h-full">
      {!narrow && <div style={{ width: 180, borderRight: `1px solid ${t.border}`, padding: 16 }} className="space-y-1">
        <div style={{ fontWeight: 800, marginBottom: 16 }}>{brand}</div>
        {["Overview", "Analytics", "Customers", "Reports", "Settings"].map((x, i) => <div key={x} style={{ padding: "7px 10px", borderRadius: t.radius, fontSize: 13, background: i === 0 ? t.card : "transparent", color: i === 0 ? t.fg : t.muted }}>{x}</div>)}
      </div>}
      <div className="flex-1 space-y-4 p-5">
        <div className="flex items-center justify-between"><div style={{ fontSize: 20, fontWeight: 700 }}>Overview</div><span style={btn}>Export</span></div>
        <div className={cn("grid gap-3", narrow ? "grid-cols-2" : "grid-cols-4")}>{[["Revenue", "$48.2K"], ["Users", "12,480"], ["Churn", "2.1%"], ["NPS", "64"]].map(([k, v]) => <div key={k} style={{ ...card, padding: 14 }}><div style={{ color: t.muted, fontSize: 11 }}>{k}</div><div style={{ fontSize: 20, fontWeight: 700, marginTop: 4 }}>{v}</div></div>)}</div>
        <div style={{ ...card, padding: 16, height: 180 }} className="flex items-end gap-1.5">{Array.from({ length: 24 }, (_, i) => <div key={i} style={{ flex: 1, height: `${30 + ((i * 37) % 70)}%`, background: i > 18 ? t.accent : t.border, borderRadius: 3 }} />)}</div>
        <div style={{ ...card, padding: 0 }}>{["Acme Inc.", "Globex", "Initech", "Umbrella"].map((n, i) => <div key={n} style={{ borderTop: i ? `1px solid ${t.border}` : "none", padding: "10px 14px", fontSize: 13 }} className="flex justify-between"><span>{n}</span><span style={{ color: t.muted }}>${(12 - i * 2.4).toFixed(1)}K</span></div>)}</div>
      </div>
    </div>
  );
  if (mode === "mobile") return (
    <div style={root} className="mx-auto flex min-h-full max-w-[390px] flex-col">
      <div className="flex items-center justify-between p-5"><div><div style={{ color: t.muted, fontSize: 12 }}>Good morning</div><div style={{ fontSize: 22, fontWeight: 700 }}>{brand}</div></div><div style={{ width: 36, height: 36, borderRadius: 999, background: t.accent }} /></div>
      <div className="space-y-3 px-5">
        <div style={{ ...card, padding: 18, background: t.accent, color: btn.color }}><div style={{ fontSize: 12, opacity: .8 }}>Today</div><div style={{ fontSize: 26, fontWeight: 700 }}>{subject.split(" ").slice(0, 3).join(" ")}</div></div>
        {["Morning focus", "Team sync", "Review drafts"].map((x, i) => <div key={x} style={{ ...card, padding: 14 }} className="flex items-center gap-3"><div style={{ width: 36, height: 36, borderRadius: Math.min(t.radius, 10), background: t.border }} /><div className="flex-1"><div style={{ fontSize: 14, fontWeight: 600 }}>{x}</div><div style={{ fontSize: 12, color: t.muted }}>{9 + i * 2}:00 · 30 min</div></div></div>)}
      </div>
      <div style={{ borderTop: `1px solid ${t.border}`, marginTop: "auto" }} className="grid grid-cols-4 py-3 text-center text-[11px]">{["Home", "Search", "Inbox", "Profile"].map((x, i) => <span key={x} style={{ color: i === 0 ? t.accent : t.muted }}>{x}</span>)}</div>
    </div>
  );
  if (mode === "component") return (
    <div style={root} className="flex min-h-full items-center justify-center p-6">
      <div className={cn("grid w-full max-w-3xl gap-4", narrow ? "grid-cols-1" : "grid-cols-3")}>
        {[["Starter", "$0"], ["Pro", "$20"], ["Team", "$49"]].map(([n, p], i) => (
          <div key={n} style={{ ...card, padding: 20, outline: i === 1 ? `2px solid ${t.accent}` : "none" }}>
            <div style={{ fontSize: 13, color: t.muted }}>{n}</div><div style={{ fontSize: 30, fontWeight: 700, margin: "6px 0" }}>{p}<span style={{ fontSize: 13, color: t.muted }}>/mo</span></div>
            {["Unlimited chats", "Advanced models", "Priority support"].map((f) => <div key={f} style={{ fontSize: 13, padding: "5px 0" }} className="flex items-center gap-2"><Check size={14} color={t.accent} />{f}</div>)}
            <div style={{ ...btn, textAlign: "center", marginTop: 14, background: i === 1 ? t.accent : "transparent", color: i === 1 ? btn.color : t.fg, border: `1px solid ${t.border}` }}>Choose {n}</div>
          </div>
        ))}
      </div>
    </div>
  );
  // website / landing
  return (
    <div style={root}>
      <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: `1px solid ${t.border}` }}>
        <div style={{ fontWeight: 800, letterSpacing: ".04em" }}>{brand}</div>
        {!narrow && <div className="flex gap-6 text-[13px]" style={{ color: t.muted }}><span>Product</span><span>Pricing</span><span>Customers</span><span>Docs</span></div>}
        <span style={btn}>Get started</span>
      </div>
      <div className="px-6 py-14 text-center" style={{ maxWidth: 760, margin: "0 auto" }}>
        <span style={{ fontSize: 12, border: `1px solid ${t.border}`, borderRadius: 999, padding: "4px 12px", color: t.muted }}>New · Introducing {brand} 2.0</span>
        <h1 style={{ fontSize: narrow ? 34 : 52, lineHeight: 1.05, fontWeight: 800, marginTop: 18, letterSpacing: "-0.02em", textTransform: "capitalize" }}>{subject}</h1>
        <p style={{ color: t.muted, fontSize: 16, marginTop: 14 }}>Everything your team needs to move faster — beautifully designed, secure by default, and ready to scale.</p>
        <div className="mt-7 flex justify-center gap-3"><span style={btn}>Start free trial</span><span style={{ ...btn, background: "transparent", color: t.fg, border: `1px solid ${t.border}` }}>Book a demo</span></div>
      </div>
      <div className={cn("grid gap-4 px-6 pb-12", narrow ? "grid-cols-1" : "grid-cols-3")} style={{ maxWidth: 980, margin: "0 auto" }}>
        {[["Lightning fast", "Sub-100ms interactions everywhere."], ["Secure", "SOC 2 Type II and SSO built in."], ["Collaborative", "Real-time editing for every team."]].map(([h, d]) => (
          <div key={h} style={{ ...card, padding: 20 }}><div style={{ width: 32, height: 32, borderRadius: Math.min(t.radius, 8), background: t.accent, opacity: .9 }} /><div style={{ fontWeight: 700, marginTop: 14 }}>{h}</div><div style={{ color: t.muted, fontSize: 13, marginTop: 4 }}>{d}</div></div>
        ))}
      </div>
      {mode === "website" && <div className="flex flex-wrap items-center justify-center gap-10 px-6 pb-12 text-sm font-bold" style={{ color: t.muted, opacity: .7 }}>{["ACME", "GLOBEX", "INITECH", "HOOLI", "UMBRELLA"].map((l) => <span key={l}>{l}</span>)}</div>}
    </div>
  );
}

const genCode = (mode: Mode, style: StyleKey, t: Tokens, prompt: string) => `// Generated by TEYNEX Design · ${mode} · ${style}
// Prompt: ${prompt.slice(0, 80)}
export default function ${mode[0].toUpperCase() + mode.slice(1)}() {
  return (
    <main className="min-h-screen" style={{ background: "${t.bg.startsWith("linear") ? "#0f172a" : t.bg}", color: "${t.fg}" }}>
      <nav className="flex items-center justify-between px-6 py-4 border-b">
        <span className="font-extrabold">${extract(prompt).brand}</span>
        <button style={{ background: "${t.accent}", borderRadius: ${t.radius} }} className="px-4 py-2 text-sm font-semibold">
          Get started
        </button>
      </nav>
      <section className="mx-auto max-w-3xl px-6 py-16 text-center">
        <h1 className="text-5xl font-extrabold tracking-tight">${extract(prompt).subject}</h1>
        <p className="mt-4 opacity-70">Everything your team needs to move faster.</p>
      </section>
    </main>
  );
}`;

const STYLE_KEYS = Object.keys(STYLES) as StyleKey[];
const DEVICES = [
  { id: "desktop", icon: Monitor, label: "Desktop", w: 1440 },
  { id: "tablet", icon: Tablet, label: "Tablet", w: 768 },
  { id: "mobile", icon: Smartphone, label: "Mobile", w: 375 },
] as const;
const STEPS = ["Understanding prompt", "Planning layout", "Generating components", "Applying style tokens", "Rendering preview"];

/** Compact swatch used in the style picker and variation grid. */
function StyleSwatch({ s, size = "sm" }: { s: StyleKey; size?: "sm" | "md" }) {
  const st = STYLES[s];
  return (
    <span className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded border", size === "sm" ? "size-4" : "size-5")} style={{ background: st.bg }}>
      <span className="size-1.5 rounded-full" style={{ background: st.accent }} />
    </span>
  );
}

export default function DesignPage() {
  const [prompt, setPrompt] = useState("Create a landing page for Lumen, an AI note-taking app for research teams");
  const [mode, setMode] = useState<Mode>("landing");
  const [style, setStyle] = useState<StyleKey>("Modern");
  // Phones open on the mobile preview of the design instead of a shrunken desktop layout.
  const [device, setDevice] = useState<string>(() => (typeof window !== "undefined" && window.innerWidth < 768 ? "mobile" : "desktop"));
  const [view, setView] = useState("preview");
  const [status, setStatus] = useState<"idle" | "generating" | "done">("done");
  const [step, setStep] = useState(0);
  const [versions, setVersions] = useState([{ id: 1, label: "Initial generation", mode: "landing" as Mode, style: "Modern" as StyleKey }]);
  const [active, setActive] = useState(1);
  const [accent, setAccent] = useState<string | null>(null);
  const [radius, setRadius] = useState<number | null>(null);
  const [density, setDensity] = useState(50);
  const [showGrid, setShowGrid] = useState(true);
  // layout state — everything collapses so the canvas can own the screen
  const [inspector, setInspector] = useState(true);
  const [focus, setFocus] = useState(false);
  const [mobileInspector, setMobileInspector] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [inspectorTab, setInspectorTab] = useState("properties");
  const promptRef = useRef<HTMLTextAreaElement>(null);

  const tokens: Tokens = useMemo(() => ({ ...STYLES[style], accent: accent ?? STYLES[style].accent, radius: radius ?? STYLES[style].radius }), [style, accent, radius]);
  const modeMeta = MODES.find((m) => m.id === mode)!;
  const busy = status === "generating";

  const generate = (label: string) => {
    if (!prompt.trim()) { toast.error("Describe what you want to design first"); promptRef.current?.focus(); return; }
    setStatus("generating"); setStep(0); setFocus(false);
    STEPS.forEach((_, i) => setTimeout(() => setStep(i + 1), (i + 1) * 380));
    setTimeout(() => {
      setStatus("done");
      const id = versions.length + 1;
      setVersions((v) => [{ id, label, mode, style }, ...v]); setActive(id);
      toast.success(`${label} ready`, { description: `v${id} · ${style} ${modeMeta.label}` });
    }, STEPS.length * 380 + 200);
  };
  const variation = (s: StyleKey) => { setStyle(s); setAccent(null); setRadius(null); generate("Variation"); };

  // keyboard: F = focus mode, I = inspector, Esc leaves focus
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || e.metaKey || e.ctrlKey) {
        if (e.key === "Escape" && focus) setFocus(false);
        return;
      }
      if (e.key.toLowerCase() === "f") { e.preventDefault(); setFocus((v) => !v); }
      else if (e.key.toLowerCase() === "i") { e.preventDefault(); setInspector((v) => !v); }
      else if (e.key === "Escape" && focus) setFocus(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focus]);

  const deviceMeta = DEVICES.find((d) => d.id === device)!;
  const frameW = device === "desktop" ? "100%" : `${deviceMeta.w}px`;

  /* --------------------------- compact mode rail --------------------------- */
  const rail = (
    <div className="flex h-full w-11 shrink-0 flex-col items-center gap-0.5 border-r bg-subtle py-2">
      {MODES.map((m) => (
        <Tooltip key={m.id} content={m.label} side="right">
          <button onClick={() => setMode(m.id)} aria-pressed={mode === m.id} aria-label={m.label}
            className={cn("flex size-8 items-center justify-center rounded-md transition-colors",
              mode === m.id ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
            <m.icon className="size-4" />
          </button>
        </Tooltip>
      ))}
      <div className="my-1 h-px w-5 bg-border" />
      <Dropdown>
        <DropdownTrigger asChild>
          <button aria-label="Style presets" title="Style presets" className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground data-[state=open]:bg-muted">
            <Palette className="size-4" />
          </button>
        </DropdownTrigger>
        <DropdownContent align="start" side="right" className="w-44">
          <DropdownLabel>Style</DropdownLabel>
          {STYLE_KEYS.map((s) => (
            <DropdownItem key={s} onSelect={() => { setStyle(s); setAccent(null); setRadius(null); }}>
              <StyleSwatch s={s} />{s}{style === s && <Check className="ml-auto !text-accent" />}
            </DropdownItem>
          ))}
        </DropdownContent>
      </Dropdown>
    </div>
  );

  /* ------------------------------- inspector ------------------------------- */
  const inspectorBody = (
    <Tabs value={inspectorTab} onValueChange={setInspectorTab} className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 border-b p-2">
        <TabsList className="w-full">
          <TabsTrigger value="properties" className="flex-1">Style</TabsTrigger>
          <TabsTrigger value="variations" className="flex-1">Variants</TabsTrigger>
          <TabsTrigger value="history" className="flex-1">History</TabsTrigger>
        </TabsList>
      </div>
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-3">
        <TabsContent value="properties" className="space-y-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Preset</span>
            <Dropdown>
              <DropdownTrigger asChild>
                <button className="inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium hover:bg-muted"><StyleSwatch s={style} />{style}<ChevronDown className="size-3 text-muted-foreground" /></button>
              </DropdownTrigger>
              <DropdownContent align="end" className="w-40">
                {STYLE_KEYS.map((s) => <DropdownItem key={s} onSelect={() => { setStyle(s); setAccent(null); setRadius(null); }}><StyleSwatch s={s} />{s}{style === s && <Check className="ml-auto !text-accent" />}</DropdownItem>)}
              </DropdownContent>
            </Dropdown>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Accent</span>
            <div className="flex gap-1">
              {["#3b82f6", "#10b981", "#f97316", "#e11d48", "#a855f7", "#111111"].map((c) => (
                <button key={c} onClick={() => setAccent(c)} aria-label={`Accent ${c}`} className={cn("size-5 rounded border", tokens.accent === c && "ring-2 ring-foreground ring-offset-1 ring-offset-background")} style={{ background: c }} />
              ))}
            </div>
          </div>
          <div><div className="mb-1.5 flex justify-between"><span className="text-muted-foreground">Corner radius</span><span className="tabular-nums">{tokens.radius}px</span></div><Slider value={tokens.radius} onChange={setRadius} max={24} label="Corner radius" /></div>
          <div><div className="mb-1.5 flex justify-between"><span className="text-muted-foreground">Density</span><span className="tabular-nums">{density < 34 ? "Compact" : density < 67 ? "Comfortable" : "Spacious"}</span></div><Slider value={density} onChange={setDensity} label="Density" /></div>
          <div className="flex items-center justify-between gap-2"><span className="text-muted-foreground">Font</span><Select value={tokens.font.split(",")[0].replace(/'/g, "")} onValueChange={() => toast("Font override applied")} options={["Inter", "Georgia", "system-ui", "ui-monospace", "Arial Black"].map((f) => ({ value: f, label: f }))} className="h-7 w-32 text-xs" label="Font" /></div>
          <div className="flex items-center justify-between"><span className="text-muted-foreground">Canvas grid</span><Switch size="sm" checked={showGrid} onCheckedChange={setShowGrid} label="Canvas grid" /></div>
          <div className="rounded-md border bg-subtle p-2.5 text-[11px] text-muted-foreground">Model <span className="font-medium text-foreground">Design</span> · 3 providers active</div>
        </TabsContent>

        <TabsContent value="variations" className="grid grid-cols-2 gap-2">
          {STYLE_KEYS.filter((s) => s !== style).map((s) => {
            const st = STYLES[s];
            return (
              <button key={s} onClick={() => variation(s)} disabled={busy} className="group overflow-hidden rounded-md border text-left transition-colors hover:border-ring disabled:opacity-50">
                <div className="flex h-14 flex-col justify-between p-2" style={{ background: st.bg, fontFamily: st.font }}>
                  <div className="h-1.5 w-7 rounded-full" style={{ background: st.fg, opacity: .8 }} />
                  <div className="space-y-1"><div className="h-1.5 w-14 rounded-sm" style={{ background: st.fg }} /><div className="h-2.5 w-6" style={{ background: st.accent, borderRadius: Math.min(st.radius, 6) }} /></div>
                </div>
                <div className="flex items-center justify-between border-t px-2 py-1 text-[11px]"><span className="truncate">{s}</span><Sparkles className="size-3 shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100 touch:opacity-100" /></div>
              </button>
            );
          })}
        </TabsContent>

        <TabsContent value="history" className="space-y-0.5">
          {versions.map((v) => (
            <button key={v.id} onClick={() => { setActive(v.id); setMode(v.mode); setStyle(v.style); }}
              className={cn("flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs", active === v.id ? "bg-muted" : "hover:bg-muted/60")}>
              <Badge tone={active === v.id ? "accent" : "outline"}>v{v.id}</Badge>
              <span className="min-w-0 flex-1 truncate">{v.label}</span>
              <StyleSwatch s={v.style} />
            </button>
          ))}
        </TabsContent>
      </div>
    </Tabs>
  );

  /* ---------------------------- floating prompt ---------------------------- */
  const promptBar = (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="pointer-events-auto w-full max-w-2xl rounded-2xl border bg-popover/95 shadow-[0_8px_40px_-12px_rgba(0,0,0,.35)] backdrop-blur">
        <Textarea
          ref={promptRef} value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={1}
          placeholder="Describe what you want to design…" aria-label="Design prompt"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); generate("Generation"); } }}
          className="max-h-24 min-h-0 resize-none border-0 bg-transparent px-3.5 pb-1 pt-3 text-[13px] leading-relaxed focus:ring-0"
        />
        <div className="flex items-center gap-1 px-2 pb-2">
          <Dropdown>
            <DropdownTrigger asChild>
              <button className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground data-[state=open]:bg-muted">
                <modeMeta.icon className="size-3.5" /><span className="hidden sm:inline">{modeMeta.label}</span><ChevronDown className="size-3" />
              </button>
            </DropdownTrigger>
            <DropdownContent align="start" side="top" className="w-48">
              <DropdownLabel>Design mode</DropdownLabel>
              {MODES.map((m) => <DropdownItem key={m.id} onSelect={() => setMode(m.id)}><m.icon />{m.label}{mode === m.id && <Check className="ml-auto !text-accent" />}</DropdownItem>)}
            </DropdownContent>
          </Dropdown>
          <Dropdown>
            <DropdownTrigger asChild>
              <button className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground data-[state=open]:bg-muted">
                <StyleSwatch s={style} /><span className="hidden sm:inline">{style}</span><ChevronDown className="size-3" />
              </button>
            </DropdownTrigger>
            <DropdownContent align="start" side="top" className="w-40">
              <DropdownLabel>Style</DropdownLabel>
              {STYLE_KEYS.map((s) => <DropdownItem key={s} onSelect={() => { setStyle(s); setAccent(null); setRadius(null); }}><StyleSwatch s={s} />{s}{style === s && <Check className="ml-auto !text-accent" />}</DropdownItem>)}
            </DropdownContent>
          </Dropdown>

          <div className="ml-auto flex shrink-0 items-center gap-1">
            <Dropdown>
              <DropdownTrigger asChild>
                <button aria-label="More design actions" className="inline-flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground data-[state=open]:bg-muted"><MoreHorizontal className="size-4" /></button>
              </DropdownTrigger>
              <DropdownContent align="end" side="top" className="w-52">
                <DropdownItem onSelect={() => generate("Improvement")}><Wand2 />Improve this design</DropdownItem>
                <DropdownItem onSelect={() => generate("Regeneration")}><RefreshCw />Regenerate</DropdownItem>
                <DropdownItem onSelect={() => variation(STYLE_KEYS[(STYLE_KEYS.indexOf(style) + 1) % STYLE_KEYS.length])}><Layers />Create variation</DropdownItem>
                <DropdownSeparator />
                <DropdownItem onSelect={() => { setInspectorTab("history"); setInspector(true); setMobileInspector(true); }}><History />Version history</DropdownItem>
                <DropdownItem onSelect={() => { navigator.clipboard?.writeText(genCode(mode, style, tokens, prompt)); toast.success("Code copied"); }}><Copy />Copy code</DropdownItem>
              </DropdownContent>
            </Dropdown>
            <Button size="sm" className="rounded-full px-3" icon={<Sparkles />} loading={busy} onClick={() => generate("Generation")}>Generate</Button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden">
      {/* single compact top bar */}
      <header className={cn("flex h-11 shrink-0 items-center gap-1.5 border-b px-2 transition-[height,opacity]", focus && "h-0 overflow-hidden border-b-0 opacity-0")}>
        <MobileMenuButton />
        <span className="hidden text-[13px] font-semibold sm:inline">Design</span>
        <span className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
          <Badge tone="outline" className="shrink-0">v{active}</Badge>
          <span className="hidden truncate md:inline">{modeMeta.label} · {style}</span>
        </span>

        <div className="ml-auto flex items-center gap-1">
          <Tabs value={view} onValueChange={setView}>
            <TabsList className="h-7">
              <TabsTrigger value="preview"><Eye /><span className="hidden sm:inline">Preview</span></TabsTrigger>
              <TabsTrigger value="code"><Code2 /><span className="hidden sm:inline">Code</span></TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="hidden items-center rounded-md border p-0.5 sm:flex">
            {DEVICES.map((d) => <IconButton key={d.id} size="xs" label={`${d.label} preview`} active={device === d.id} onClick={() => setDevice(d.id)}><d.icon /></IconButton>)}
          </div>
          <IconButton size="sm" label="Focus mode (F)" onClick={() => setFocus(true)}><Maximize2 /></IconButton>
          <IconButton size="sm" label={inspector ? "Hide inspector (I)" : "Show inspector (I)"} active={inspector} className="hidden lg:inline-flex" onClick={() => setInspector(!inspector)}><PanelRight /></IconButton>
          <IconButton size="sm" label="Inspector" className="lg:hidden" onClick={() => setMobileInspector(true)}><SlidersHorizontal /></IconButton>
          <Dropdown>
            <DropdownTrigger asChild><Button size="sm" icon={<Download />}><span className="hidden sm:inline">Export</span><ChevronDown /></Button></DropdownTrigger>
            <DropdownContent>
              <DropdownItem onSelect={() => toast.success("Exported React component")}><FileCode2 />React + Tailwind</DropdownItem>
              <DropdownItem onSelect={() => toast.success("Exported HTML")}><Code2 />HTML / CSS</DropdownItem>
              <DropdownItem onSelect={() => toast.success("PNG download started")}><FileImage />PNG image</DropdownItem>
              <DropdownItem onSelect={() => toast("Figma export", { description: "Connect Figma in settings" })}><Figma />Send to Figma</DropdownItem>
            </DropdownContent>
          </Dropdown>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {!focus && <div className="hidden md:block">{rail}</div>}

        {/* canvas owns everything that is left */}
        <section className={cn("relative min-h-0 min-w-0 flex-1", showGrid && view === "preview" && "bg-dots")}>
          {view === "code" ? (
            <div className="scroll-thin h-full overflow-auto p-3 md:p-5">
              <div className="mx-auto max-w-3xl"><CodeBlock code={genCode(mode, style, tokens, prompt)} lang="tsx" className="my-0" /></div>
            </div>
          ) : (
            <>
              {/* canvas controls float over the artboard */}
              <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-2">
                <span className="pointer-events-auto flex h-7 items-center gap-1.5 rounded-full border bg-popover/90 px-2.5 font-mono text-[10px] tabular-nums text-muted-foreground backdrop-blur">
                  <Frame className="size-3" />{device === "desktop" ? "Responsive" : `${deviceMeta.w}px`}{zoom !== 100 && ` · ${zoom}%`}
                </span>
                <div className="pointer-events-auto flex items-center gap-1">
                  <div className="flex items-center rounded-full border bg-popover/90 p-0.5 backdrop-blur">
                    <IconButton size="xs" label="Zoom out" disabled={zoom <= 50} onClick={() => setZoom((z) => Math.max(50, z - 25))}><ZoomOut /></IconButton>
                    <button onClick={() => setZoom(100)} className="px-1 font-mono text-[10px] tabular-nums text-muted-foreground hover:text-foreground" aria-label="Reset zoom">{zoom}%</button>
                    <IconButton size="xs" label="Zoom in" disabled={zoom >= 150} onClick={() => setZoom((z) => Math.min(150, z + 25))}><ZoomIn /></IconButton>
                  </div>
                  {focus && (
                    <div className="flex items-center rounded-full border bg-popover/90 p-0.5 backdrop-blur">
                      {DEVICES.map((d) => <IconButton key={d.id} size="xs" label={`${d.label} preview`} active={device === d.id} onClick={() => setDevice(d.id)}><d.icon /></IconButton>)}
                      <IconButton size="xs" label="Exit focus mode (Esc)" onClick={() => setFocus(false)}><Minimize2 /></IconButton>
                    </div>
                  )}
                </div>
              </div>

              <div className="scroll-thin h-full overflow-auto p-3 pb-24 md:p-5 md:pb-24">
                <div
                  className="mx-auto h-full min-h-[420px] overflow-hidden rounded-xl border bg-background shadow-[0_20px_60px_-24px_rgba(0,0,0,.35)] transition-[max-width] duration-300"
                  style={{ maxWidth: frameW, width: zoom === 100 ? undefined : `${zoom}%`, transformOrigin: "top center" }}
                >
                  <div className="flex h-7 shrink-0 items-center gap-1.5 border-b bg-muted/60 px-3">
                    <span className="size-2 rounded-full bg-border" /><span className="size-2 rounded-full bg-border" /><span className="size-2 rounded-full bg-border" />
                    <span className="mx-auto truncate rounded bg-background px-3 py-0.5 font-mono text-[10px] text-muted-foreground">{extract(prompt).brand.toLowerCase()}.teynex.app</span>
                  </div>
                  <div className="relative h-[calc(100%-28px)] overflow-auto">
                    {busy ? (
                      <div className="flex h-full min-h-[380px] flex-col items-center justify-center gap-4 p-8">
                        <div className="w-full max-w-md space-y-3 opacity-60"><div className="skeleton h-8 w-1/3 rounded" /><div className="skeleton h-24 rounded" /><div className="grid grid-cols-3 gap-2"><div className="skeleton h-20 rounded" /><div className="skeleton h-20 rounded" /><div className="skeleton h-20 rounded" /></div></div>
                        <div className="w-full max-w-xs space-y-1.5 text-xs" role="status" aria-live="polite">
                          {STEPS.map((s, i) => <div key={s} className={cn("flex items-center gap-2", i > step && "text-muted-foreground/50")}>{i < step ? <Check className="size-3.5 text-success" /> : i === step ? <Loader2 className="size-3.5 animate-spin" /> : <span className="size-3.5" />}{s}</div>)}
                        </div>
                      </div>
                    ) : (
                      <div className="h-full animate-fade-in" style={{ fontSize: 14 - (50 - density) / 50 }}>
                        <Preview mode={mode} t={tokens} prompt={prompt} device={device} />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {view === "preview" && !focus && promptBar}
          {focus && (
            <button onClick={() => setFocus(false)} className="absolute bottom-3 left-1/2 z-20 flex h-8 -translate-x-1/2 items-center gap-1.5 rounded-full border bg-popover/90 px-3 text-xs font-medium backdrop-blur hover:bg-muted">
              <ArrowLeft className="size-3.5" />Exit focus
            </button>
          )}
        </section>

        {!focus && inspector && <aside className="hidden w-[248px] shrink-0 border-l bg-subtle lg:block">{inspectorBody}</aside>}
      </div>

      {/* mobile: modes live in the prompt bar's mode picker; the inspector is a drawer */}
      <Drawer open={mobileInspector} onOpenChange={setMobileInspector} direction="bottom" title="Design inspector">
        <div className="h-[70dvh]">{inspectorBody}</div>
      </Drawer>
    </div>
  );
}
