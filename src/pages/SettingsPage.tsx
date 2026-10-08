import { useState, type ReactNode } from "react";
import { NavLink, Navigate, useParams } from "react-router-dom";
import {
  Settings, Palette, Boxes, Server, Shield, Globe, PenTool, Mic, Files, Gauge, Bell, Sun, Moon, Monitor, Check, Play, Plus, Laptop, Smartphone, Plug,
} from "lucide-react";
import { toast } from "sonner";
import { useStore, ACCENTS, type AccentKey } from "@/lib/store";
import { CURRENT_USER, CHAT_MODEL_IDS } from "@/lib/mock";
import { ModelIcon } from "@/lib/format";
import { Page } from "@/components/layout/AppShell";
import { Button, Input, Select, SettingsRow, SettingsSection, Slider, Switch, Badge, Progress, PageHeader, Textarea } from "@/components/ui/primitives";
import { ApiKeyDisplay, newMasked } from "@/components/ui/api-key";
import { McpManager } from "@/components/mcp/McpManager";
import { OpenRouterPanel } from "@/components/settings/OpenRouterPanel";
import { cn } from "@/utils/cn";

const SECTIONS = [
  { id: "general", label: "General", icon: Settings }, { id: "appearance", label: "Appearance", icon: Palette },
  { id: "models", label: "Models", icon: Boxes }, { id: "providers", label: "Providers", icon: Server },
  { id: "connections", label: "Connections", icon: Plug },
  { id: "security", label: "Security", icon: Shield }, { id: "web-search", label: "Web Search", icon: Globe },
  { id: "design", label: "Design", icon: PenTool }, { id: "voice", label: "Voice", icon: Mic },
  { id: "files", label: "Files", icon: Files }, { id: "limits", label: "Limits", icon: Gauge },
  { id: "notifications", label: "Notifications", icon: Bell },
];

function useToggles(init: Record<string, boolean>) {
  const [s, set] = useState(init);
  return [s, (k: string) => (v: boolean) => { set((p) => ({ ...p, [k]: v })); toast.success("Settings saved"); }] as const;
}
const Save = ({ label = "Save changes" }: { label?: string }) => <Button size="sm" onClick={() => toast.success("Settings saved")}>{label}</Button>;

export function VoiceSettings() {
  const [t, on] = useToggles({ tts: true, stt: true, autoRead: false, vad: true });
  const [speed, setSpeed] = useState(1);
  const [pitch, setPitch] = useState(0);
  const [voice, setVoice] = useState("nova");
  return (
    <SettingsSection title="Voice" description="Speech input and spoken responses" footer={<Save />}>
      <SettingsRow label="Text to speech" description="Let TEYNEX read responses aloud"><Switch checked={t.tts} onCheckedChange={on("tts")} label="Text to speech" /></SettingsRow>
      <SettingsRow label="Speech to text" description="Dictate messages with the microphone"><Switch checked={t.stt} onCheckedChange={on("stt")} label="Speech to text" /></SettingsRow>
      <SettingsRow label="Voice">
        <Select value={voice} onValueChange={setVoice} className="w-40" label="Voice" options={[{ value: "nova", label: "Nova — warm" }, { value: "atlas", label: "Atlas — deep" }, { value: "ember", label: "Ember — bright" }, { value: "sage", label: "Sage — calm" }]} />
        <Button size="sm" variant="outline" icon={<Play />} onClick={() => toast(`Previewing ${voice}`)}>Preview</Button>
      </SettingsRow>
      <SettingsRow label="Speed" description={`${speed.toFixed(1)}×`}><div className="w-48"><Slider value={speed} onChange={setSpeed} min={0.5} max={2} step={0.1} label="Speed" /></div></SettingsRow>
      <SettingsRow label="Pitch" description={`${pitch > 0 ? "+" : ""}${pitch}`}><div className="w-48"><Slider value={pitch} onChange={setPitch} min={-10} max={10} label="Pitch" /></div></SettingsRow>
      <SettingsRow label="Auto-read AI answers"><Switch checked={t.autoRead} onCheckedChange={on("autoRead")} label="Auto-read" /></SettingsRow>
      <SettingsRow label="Voice provider"><Select value="default" onValueChange={() => toast.success("Voice provider updated")} className="w-44" label="Voice provider" options={[{ value: "default", label: "TEYNEX default" }, { value: "openai", label: "OpenAI TTS" }, { value: "eleven", label: "ElevenLabs" }, { value: "browser", label: "Browser (on-device)" }]} /></SettingsRow>
    </SettingsSection>
  );
}

function Section({ id }: { id: string }) {
  const { theme, setTheme, accent, setAccent, models, selectedModel, setSelectedModel } = useStore();
  const [t, on] = useToggles({ memory: true, suggestions: true, compact: false, reduceMotion: false, web: true, autoWeb: false, citations: true, twofa: true, email: true, product: false, usage: true, security: true, ocr: true, autoPreview: true, byok: false, safeSearch: true });
  const [keys, setKeys] = useState([{ id: "k1", name: "CLI token", masked: "tx_live_••••••••••••4821" }, { id: "k2", name: "CI pipeline", masked: "tx_live_••••••••••••0937" }]);

  switch (id) {
    case "general": return (
      <>
        <SettingsSection title="Profile" footer={<Save />}>
          <SettingsRow label="Display name"><Input defaultValue={CURRENT_USER.name} className="w-full sm:w-64" aria-label="Display name" /></SettingsRow>
          <SettingsRow label="Email"><Input defaultValue={CURRENT_USER.email} className="w-full sm:w-64" aria-label="Email" /></SettingsRow>
          <SettingsRow label="Language"><Select value="en" onValueChange={() => toast.success("Language updated")} className="w-40" label="Language" options={[{ value: "en", label: "English" }, { value: "de", label: "Deutsch" }, { value: "fr", label: "Français" }, { value: "es", label: "Español" }, { value: "ja", label: "日本語" }]} /></SettingsRow>
        </SettingsSection>
        <SettingsSection title="Personalization">
          <SettingsRow label="Memory" description="Let TEYNEX remember helpful details across chats"><Switch checked={t.memory} onCheckedChange={on("memory")} label="Memory" /></SettingsRow>
          <SettingsRow label="Follow-up suggestions"><Switch checked={t.suggestions} onCheckedChange={on("suggestions")} label="Suggestions" /></SettingsRow>
          <div className="space-y-1.5 px-4 py-3"><p className="text-[13px] font-medium">Custom instructions</p><Textarea rows={3} placeholder="How should TEYNEX respond? e.g. Be concise, use TypeScript examples." aria-label="Custom instructions" /></div>
        </SettingsSection>
      </>
    );
    case "appearance": return (
      <SettingsSection title="Appearance" description="Theme and accent color">
        <div className="grid grid-cols-3 gap-2 p-4">
          {([["light", Sun, "Light"], ["dark", Moon, "Dark"], ["system", Monitor, "System"]] as const).map(([v, I, l]) => (
            <button key={v} onClick={() => setTheme(v)} aria-pressed={theme === v} className={cn("overflow-hidden rounded-lg border text-left transition-colors", theme === v ? "border-foreground ring-1 ring-foreground" : "hover:border-ring")}>
              <div className={cn("flex h-16 gap-1 p-2", v === "light" ? "bg-white" : v === "dark" ? "bg-zinc-950" : "bg-gradient-to-r from-white to-zinc-950")}>
                <div className={cn("w-1/4 rounded-sm", v === "light" ? "bg-zinc-100" : "bg-zinc-800")} />
                <div className="flex-1 space-y-1"><div className={cn("h-1.5 w-2/3 rounded-full", v === "dark" ? "bg-zinc-700" : "bg-zinc-300")} /><div className={cn("h-1.5 w-1/2 rounded-full", v === "dark" ? "bg-zinc-800" : "bg-zinc-200")} /></div>
              </div>
              <div className="flex items-center gap-1.5 border-t px-2.5 py-1.5 text-xs font-medium"><I className="size-3.5" />{l}{theme === v && <Check className="ml-auto size-3.5" />}</div>
            </button>
          ))}
        </div>
        <SettingsRow label="Accent color" description="Used for focus, toggles and highlights">
          <div className="flex gap-1.5">{(Object.keys(ACCENTS) as AccentKey[]).map((a) => (
            <button key={a} onClick={() => setAccent(a)} aria-label={`${a} accent`} aria-pressed={accent === a} className={cn("flex size-6 items-center justify-center rounded-full ring-offset-2 ring-offset-background", accent === a && "ring-2 ring-foreground")} style={{ background: `hsl(${ACCENTS[a]})` }}>{accent === a && <Check className="size-3 text-white" />}</button>
          ))}</div>
        </SettingsRow>
        <SettingsRow label="Compact mode" description="Tighter spacing in lists and chat"><Switch checked={t.compact} onCheckedChange={on("compact")} label="Compact mode" /></SettingsRow>
        <SettingsRow label="Reduce motion"><Switch checked={t.reduceMotion} onCheckedChange={on("reduceMotion")} label="Reduce motion" /></SettingsRow>
      </SettingsSection>
    );
    case "models": return (
      <SettingsSection title="Model preferences" description="Choose your default model for new chats">
        {models.filter((m) => CHAT_MODEL_IDS.includes(m.id)).map((m) => (
          <button key={m.id} disabled={!m.enabled} onClick={() => { setSelectedModel(m.id); toast.success(`Default model: ${m.name}`); }} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/50 disabled:opacity-50">
            <ModelIcon id={m.id} boxed />
            <div className="min-w-0 flex-1"><p className="text-[13px] font-medium">{m.name}</p><p className="truncate text-xs text-muted-foreground">{m.description}</p></div>
            {!m.enabled && <Badge tone="warning">Disabled</Badge>}
            <span className={cn("flex size-4 items-center justify-center rounded-full border", selectedModel === m.id && "border-foreground bg-foreground")}>{selectedModel === m.id && <Check className="size-2.5 text-background" />}</span>
          </button>
        ))}
      </SettingsSection>
    );
    case "providers": return <OpenRouterPanel />;
    case "connections": return (
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-lg border bg-subtle px-3.5 py-3 text-[13px]">
          <Plug className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground">Model Context Protocol</span> servers extend TEYNEX with your own tools, files and data.
            Enabled servers appear under <span className="font-medium text-foreground">Connections</span> in the composer’s <span className="font-mono">+</span> menu.
          </p>
        </div>
        <McpManager />
      </div>
    );
    case "security": return (
      <>
        <SettingsSection title="Authentication">
          <SettingsRow label="Password" description="Last changed 3 months ago"><Button size="sm" variant="outline" onClick={() => toast.success("Password reset email sent")}>Change password</Button></SettingsRow>
          <SettingsRow label="Two-factor authentication" description="Authenticator app"><Badge tone={t.twofa ? "success" : "neutral"}>{t.twofa ? "Enabled" : "Off"}</Badge><Switch checked={t.twofa} onCheckedChange={on("twofa")} label="2FA" /></SettingsRow>
        </SettingsSection>
        <SettingsSection title="Personal API keys" description="Keys are shown once on creation and stored hashed" footer={<Button size="sm" icon={<Plus />} onClick={() => { setKeys((k) => [...k, { id: `k${Date.now()}`, name: "New key", masked: newMasked("tx_live_") }]); toast.success("API key created"); }}>Create key</Button>}>
          {keys.map((k) => (
            <SettingsRow key={k.id} label={k.name} description="Created Mar 12 · last used today">
              <ApiKeyDisplay masked={k.masked} className="w-full sm:w-72" onRotate={() => setKeys((x) => x.map((y) => (y.id === k.id ? { ...y, masked: newMasked("tx_live_") } : y)))} onDelete={() => setKeys((x) => x.filter((y) => y.id !== k.id))} />
            </SettingsRow>
          ))}
        </SettingsSection>
        <SettingsSection title="Active sessions">
          {[[Laptop, "MacBook Pro · Chrome", "Berlin, DE · current session"], [Smartphone, "iPhone 15 · Safari", "Berlin, DE · 2 days ago"]].map(([I, d, m], i) => { const Icon = I as typeof Laptop; return (
            <SettingsRow key={i} label={d as string} description={m as string}><Icon className="size-4 text-muted-foreground" />{i > 0 && <Button size="sm" variant="outline" onClick={() => toast.success("Session revoked")}>Revoke</Button>}</SettingsRow>
          ); })}
        </SettingsSection>
      </>
    );
    case "web-search": return (
      <SettingsSection title="Web search" description="Control when TEYNEX searches the internet" footer={<Save />}>
        <SettingsRow label="Enable web search"><Switch checked={t.web} onCheckedChange={on("web")} label="Web search" /></SettingsRow>
        <SettingsRow label="Search automatically" description="Let the model decide when a search is useful"><Switch checked={t.autoWeb} onCheckedChange={on("autoWeb")} label="Auto search" /></SettingsRow>
        <SettingsRow label="Show citations"><Switch checked={t.citations} onCheckedChange={on("citations")} label="Citations" /></SettingsRow>
        <SettingsRow label="Safe search"><Switch checked={t.safeSearch} onCheckedChange={on("safeSearch")} label="Safe search" /></SettingsRow>
        <SettingsRow label="Region"><Select value="auto" onValueChange={() => toast.success("Region updated")} className="w-40" label="Region" options={[{ value: "auto", label: "Automatic" }, { value: "us", label: "United States" }, { value: "eu", label: "Europe" }, { value: "asia", label: "Asia" }]} /></SettingsRow>
      </SettingsSection>
    );
    case "design": return (
      <SettingsSection title="Design workspace" footer={<Save />}>
        <SettingsRow label="Default mode"><Select value="landing" onValueChange={() => toast.success("Saved")} className="w-40" label="Default mode" options={[{ value: "website", label: "Website" }, { value: "landing", label: "Landing Page" }, { value: "dashboard", label: "Dashboard" }, { value: "mobile", label: "Mobile App" }]} /></SettingsRow>
        <SettingsRow label="Default style"><Select value="modern" onValueChange={() => toast.success("Saved")} className="w-40" label="Default style" options={["Minimal", "Modern", "Corporate", "Luxury", "Futuristic"].map((s) => ({ value: s.toLowerCase(), label: s }))} /></SettingsRow>
        <SettingsRow label="Export format"><Select value="react" onValueChange={() => toast.success("Saved")} className="w-40" label="Export format" options={[{ value: "react", label: "React + Tailwind" }, { value: "html", label: "HTML / CSS" }, { value: "vue", label: "Vue" }]} /></SettingsRow>
        <SettingsRow label="Live preview while generating"><Switch checked={t.autoPreview} onCheckedChange={on("autoPreview")} label="Live preview" /></SettingsRow>
      </SettingsSection>
    );
    case "voice": return <VoiceSettings />;
    case "files": return (
      <SettingsSection title="Files" description="Uploads and document processing">
        <SettingsRow label="Storage" description="412 MB of 5 GB used"><div className="w-48"><Progress value={8} tone="primary" /></div></SettingsRow>
        <SettingsRow label="OCR for images and scanned PDFs"><Switch checked={t.ocr} onCheckedChange={on("ocr")} label="OCR" /></SettingsRow>
        <SettingsRow label="Auto-delete chat attachments"><Select value="never" onValueChange={() => toast.success("Saved")} className="w-40" label="Auto-delete" options={[{ value: "never", label: "Never" }, { value: "30", label: "After 30 days" }, { value: "90", label: "After 90 days" }]} /></SettingsRow>
      </SettingsSection>
    );
    case "limits": return (
      <SettingsSection title="Plan limits" description="Pro plan · resets in 12 days">
        {[["TEYNEX Pro messages", 62], ["TEYNEX Max messages", 36], ["Design generations", 48], ["Web searches", 21]].map(([l, v]) => (
          <SettingsRow key={l as string} label={l as string} description={`${v}% used`}><div className="w-48"><Progress value={v as number} tone={(v as number) > 80 ? "warning" : "primary"} /></div></SettingsRow>
        ))}
      </SettingsSection>
    );
    case "notifications": return (
      <SettingsSection title="Notifications">
        <SettingsRow label="Email notifications"><Switch checked={t.email} onCheckedChange={on("email")} label="Email" /></SettingsRow>
        <SettingsRow label="Product updates"><Switch checked={t.product} onCheckedChange={on("product")} label="Product updates" /></SettingsRow>
        <SettingsRow label="Usage alerts" description="Notify at 80% and 100% of plan limits"><Switch checked={t.usage} onCheckedChange={on("usage")} label="Usage alerts" /></SettingsRow>
        <SettingsRow label="Security alerts"><Switch checked={t.security} onCheckedChange={on("security")} label="Security alerts" /></SettingsRow>
      </SettingsSection>
    );
    default: return null;
  }
}

export function SettingsNav({ base, sections, active }: { base: string; sections: { id: string; label: string; icon: typeof Settings }[]; active: string }) {
  return (
    <nav className="no-scrollbar -mx-4 flex gap-0.5 overflow-x-auto px-4 md:mx-0 md:w-48 md:shrink-0 md:flex-col md:px-0" aria-label="Settings sections">
      {sections.map((s) => (
        <NavLink key={s.id} to={s.id === "general" ? base : `${base}/${s.id}`} className={cn("flex h-8 shrink-0 items-center gap-2 rounded-md px-2.5 text-[13px] font-medium", active === s.id ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>
          <s.icon className="size-4" />{s.label}
        </NavLink>
      ))}
    </nav>
  );
}

export default function SettingsPage({ children }: { children?: ReactNode }) {
  const { section = "general" } = useParams();
  const valid = SECTIONS.some((s) => s.id === section);
  if (!valid) return <Navigate to="/settings" replace />;
  return (
    <Page>
      <PageHeader title="Settings" description="Manage your account and preferences." icon={<Settings />} />
      <div className="flex flex-col gap-5 md:flex-row">
        <SettingsNav base="/settings" sections={SECTIONS} active={section} />
        <div className="min-w-0 flex-1 space-y-4 animate-fade-in" key={section}>{children ?? <Section id={section} />}</div>
      </div>
    </Page>
  );
}
