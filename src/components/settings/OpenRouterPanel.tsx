import { useEffect, useState } from "react";
import { Check, Eye, EyeOff, Plug, ShieldCheck, X, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Input, Select, SettingsRow, SettingsSection } from "@/components/ui/primitives";
import {
  DEFAULT_MODELS, getKey, hasKey, listModels, maskedKey, modelFor, setKey, setModelMapping, testKey, type OrModel,
} from "@/lib/openrouter";
import type { ModelId } from "@/lib/types";
import { ModelIcon } from "@/lib/format";
import { cn } from "@/utils/cn";

const ROUTES: { id: ModelId; label: string }[] = [
  { id: "teynex", label: "TEYNEX" },
  { id: "teynex-auto", label: "TEYNEX Auto" },
  { id: "teynex-pro", label: "TEYNEX Pro" },
  { id: "teynex-code", label: "TEYNEX Code" },
  { id: "teynex-max", label: "TEYNEX Max" },
  { id: "design", label: "Design" },
];

/**
 * OpenRouter settings: the key that powers real model replies, plus the mapping from
 * TEYNEX models to OpenRouter models. The key never leaves the browser.
 */
export function OpenRouterPanel() {
  const [key, setKeyState] = useState(getKey());
  const [reveal, setReveal] = useState(false);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [models, setModels] = useState<OrModel[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>(() => ROUTES.reduce<Record<string, string>>((a, r) => ({ ...a, [r.id]: modelFor(r.id) }), {}));
  const connected = hasKey();

  useEffect(() => {
    listModels().then(setModels).catch(() => setModels([]));
  }, []);

  const save = () => {
    setKey(key);
    setResult(null);
    toast.success(key.trim() ? "API key saved" : "API key removed", { description: key.trim() ? "Real model replies are now enabled." : "TEYNEX is back to demo replies." });
  };
  const test = async () => {
    setTesting(true);
    const r = await testKey(key);
    setTesting(false);
    setResult({ ok: r.ok, message: r.message });
    if (r.ok) toast.success(r.message);
    else toast.error("Connection failed", { description: r.message });
  };

  // OpenRouter lists hundreds of models — cap the menu so six selects stay responsive.
  const options = (current: string) => {
    const base = models.slice(0, 80).map((m) => ({ value: m.id, label: `${m.name}${m.contextLength ? ` · ${Math.round(m.contextLength / 1000)}K` : ""}` }));
    const known = models.some((m) => m.id === current);
    return current && !known ? [{ value: current, label: current }, ...base] : base;
  };

  return (
    <>
      <SettingsSection title="OpenRouter" description="Real model replies. Requests go straight from your browser to openrouter.ai."
        footer={<>
          <Button size="sm" variant="outline" onClick={test} loading={testing}>Test connection</Button>
          {connected && <Button size="sm" variant="ghost" onClick={() => { setKey(""); setKeyState(""); setResult(null); toast.success("API key removed"); }}>Remove key</Button>}
          <Button size="sm" onClick={save}>Save key</Button>
        </>}>
        <SettingsRow label="API key" description={connected ? `Connected · ${maskedKey()}` : "Not connected — TEYNEX is using demo replies"}>
          <div className="flex w-full items-center gap-1.5 sm:w-[420px]">
            <div className="relative min-w-0 flex-1">
              <Input type={reveal ? "text" : "password"} value={key} autoComplete="off" spellCheck={false} aria-label="OpenRouter API key"
                onChange={(e) => setKeyState(e.target.value)} placeholder="sk-or-v1-…" className="[&_input]:pr-9 [&_input]:font-mono [&_input]:text-xs" />
              <button type="button" onClick={() => setReveal(!reveal)} aria-label={reveal ? "Hide key" : "Show key"}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">{reveal ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}</button>
            </div>
            <Badge tone={connected ? "success" : "neutral"}>{connected ? "Connected" : "Not set"}</Badge>
          </div>
        </SettingsRow>
        {result && (
          <div className={cn("flex items-center gap-2 px-4 pb-3 text-xs", result.ok ? "text-success" : "text-danger")} role="status">
            {result.ok ? <Check className="size-3.5" /> : <X className="size-3.5" />}{result.message}
          </div>
        )}
      </SettingsSection>

      <SettingsSection title="Model routing" description="Which OpenRouter model answers for each TEYNEX model. Changes apply to the next message.">
        {ROUTES.map((r) => (
          <SettingsRow key={r.id} label={r.label} description={mapping[r.id] || DEFAULT_MODELS[r.id]}>
            <div className="flex w-full items-center gap-2 sm:w-[340px]">
              <ModelIcon id={r.id} className="size-4" />
              <Select value={mapping[r.id]} onValueChange={(v) => { setMapping((m) => ({ ...m, [r.id]: v })); setModelMapping(r.id, v); toast.success(`${r.label} → ${v}`); }}
                options={options(mapping[r.id])} label={`${r.label} model`} className="min-w-0 flex-1" />
            </div>
          </SettingsRow>
        ))}
      </SettingsSection>

      <SettingsSection title="How it works">
        <SettingsRow label="Security" description="Your key is kept in this browser's local storage and sent only to openrouter.ai. Never paste a key you don't own.">
          <ShieldCheck className="size-4 text-muted-foreground" />
        </SettingsRow>
        <SettingsRow label="Get a key" description="Create one in the OpenRouter dashboard (Keys → Create key).">
          <Button size="sm" variant="outline" icon={<ExternalLink />} onClick={() => window.open("https://openrouter.ai/keys", "_blank", "noopener")}>OpenRouter keys</Button>
        </SettingsRow>
        <SettingsRow label="Web search" description="Turn on the globe in the composer to ground answers with live web results and citations.">
          <Plug className="size-4 text-muted-foreground" />
        </SettingsRow>
      </SettingsSection>
    </>
  );
}
