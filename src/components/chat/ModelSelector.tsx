import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { useStore } from "@/lib/store";
import { CHAT_MODEL_IDS } from "@/lib/mock";
import { ModelIcon } from "@/lib/format";
import type { ModelConfig, ModelId } from "@/lib/types";
import { Popover, PopoverTrigger, PopoverContent, Drawer } from "@/components/ui/overlay";
import { Badge, Kbd } from "@/components/ui/primitives";
import { useIsMobile } from "@/lib/useMediaQuery";
import { haptic } from "@/lib/device";
import { cn } from "@/utils/cn";

const availability = (m: ModelConfig) => {
  const activeApis = m.apis.filter((a) => a.enabled && a.status !== "down").length;
  return { activeApis, available: m.enabled && activeApis > 0 };
};

function ModelOption({ m, selected, onPick, touch }: { m: ModelConfig; selected: boolean; onPick: () => void; touch?: boolean }) {
  const { activeApis, available } = availability(m);
  return (
    <button role="option" aria-selected={selected} disabled={!m.enabled} onClick={onPick}
      className={cn("flex w-full items-start gap-3 rounded-xl text-left transition-colors disabled:opacity-50", touch ? "p-3 active:bg-muted" : "rounded-lg p-2 hover:bg-muted disabled:hover:bg-transparent", selected && "bg-muted")}>
      <ModelIcon id={m.id} boxed className={cn(touch && "size-9 [&_svg]:size-4", selected && "border-foreground/20")} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className={cn("font-semibold", touch ? "text-[15px]" : "text-[13px]")}>{m.name}</span>
          {m.id === "teynex-auto" && <Badge tone="accent">Recommended</Badge>}
          {selected && <Check className={cn("ml-auto", touch ? "size-5" : "size-3.5")} />}
        </div>
        <p className={cn("mt-0.5 text-muted-foreground", touch ? "text-[13px]" : "text-xs")}>{m.tagline}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          {m.capabilities.slice(0, 3).map((c) => <Badge key={c} tone="outline" className="h-[18px] text-[10px]">{c}</Badge>)}
          <span className="ml-auto flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className={cn("size-1.5 rounded-full", available ? "bg-success" : m.enabled ? "bg-warning" : "bg-muted-foreground/50")} />
            {m.enabled ? `${activeApis} providers` : "Unavailable"}
          </span>
        </div>
      </div>
    </button>
  );
}

/** Model list as a phone bottom sheet (used by the header picker and by long-press on Send). */
export function ModelSheet({ open, onOpenChange, current, onPick, title = "Model", note }: {
  open: boolean; onOpenChange: (v: boolean) => void; current: ModelId; onPick: (m: ModelId) => void; title?: string; note?: string;
}) {
  const { models } = useStore();
  const list = models.filter((m) => CHAT_MODEL_IDS.includes(m.id));
  return (
    <Drawer open={open} onOpenChange={onOpenChange} direction="bottom" title={title}>
      <div className="scroll-thin overflow-y-auto px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
        <p className="px-2 pb-2 text-center text-[15px] font-semibold">{title}</p>
        {note && <p className="-mt-1 px-2 pb-3 text-center text-xs text-muted-foreground">{note}</p>}
        <div role="listbox" aria-label="Select model" className="space-y-1">
          {list.map((m) => <ModelOption key={m.id} m={m} touch selected={m.id === current} onPick={() => { haptic(); onPick(m.id); onOpenChange(false); }} />)}
        </div>
      </div>
    </Drawer>
  );
}

export function ModelSelector({ compact, value, onChange, variant }: { compact?: boolean; value?: ModelId; onChange?: (m: ModelId) => void; variant?: "title" }) {
  const { models, selectedModel, setSelectedModel } = useStore();
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const current = value ?? selectedModel;
  const set = onChange ?? setSelectedModel;
  const active = models.find((m) => m.id === current);
  const list = models.filter((m) => CHAT_MODEL_IDS.includes(m.id));

  // Phones: the model name is the screen title (ChatGPT / Claude pattern) and opens a bottom sheet.
  if (isMobile) {
    return (
      <>
        <button aria-label={`Model: ${active?.name ?? "TEYNEX"}`} aria-haspopup="dialog" onClick={() => setOpen(true)}
          className={cn("inline-flex min-w-0 items-center gap-1 rounded-lg px-2.5 font-semibold transition-colors active:bg-muted", variant === "title" ? "h-10 text-[16px]" : "h-9 text-sm")}>
          <span className="truncate">{active?.name ?? "TEYNEX"}</span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
        </button>
        <ModelSheet open={open} onOpenChange={setOpen} current={current} onPick={set} />
      </>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          aria-label={`Model: ${active?.name ?? "TEYNEX"}`}
          className={cn("inline-flex items-center gap-1.5 rounded-md font-medium transition-colors hover:bg-muted data-[state=open]:bg-muted", compact ? "h-7 px-2 text-xs" : "h-8 px-2.5 text-[13px]")}
        >
          <ModelIcon id={current} className={compact ? "size-3.5" : "size-4"} />
          <span className="max-w-[120px] truncate">{active?.name ?? "TEYNEX"}</span>
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(360px,calc(100vw-16px))] p-1.5">
        <div className="flex items-center justify-between px-2 pb-1.5 pt-1">
          <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Models</span>
          <span className="flex items-center gap-1 text-[11px] text-muted-foreground"><Kbd>⌘</Kbd><Kbd>/</Kbd></span>
        </div>
        <div role="listbox" aria-label="Select model" className="space-y-0.5">
          {list.map((m) => <ModelOption key={m.id} m={m} selected={m.id === current} onPick={() => { set(m.id); setOpen(false); }} />)}
        </div>
      </PopoverContent>
    </Popover>
  );
}
