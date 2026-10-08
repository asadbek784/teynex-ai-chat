import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes, type HTMLAttributes } from "react";
import * as SwitchP from "@radix-ui/react-switch";
import * as SliderP from "@radix-ui/react-slider";
import * as TabsP from "@radix-ui/react-tabs";
import * as TooltipP from "@radix-ui/react-tooltip";
import * as SelectP from "@radix-ui/react-select";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import { cn } from "@/utils/cn";
import type { HealthStatus } from "@/lib/types";

/* --------------------------------- Button -------------------------------- */
type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "accent";
type Size = "xs" | "sm" | "md" | "lg";
const variants: Record<Variant, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-primary/90",
  accent: "bg-accent text-accent-foreground hover:bg-accent/90",
  secondary: "bg-muted text-foreground hover:bg-muted/70",
  outline: "border border-border bg-transparent hover:bg-muted/70",
  ghost: "hover:bg-muted text-foreground",
  danger: "bg-danger text-white hover:bg-danger/90",
};
const sizes: Record<Size, string> = {
  xs: "h-6 px-2 text-xs gap-1 rounded-md",
  sm: "h-7 px-2.5 text-xs gap-1.5 rounded-lg",
  md: "h-8 px-3 text-[13px] gap-2 rounded-lg",
  lg: "h-10 px-4 text-sm gap-2 rounded-xl",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant; size?: Size; loading?: boolean; icon?: ReactNode;
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", loading, icon, children, disabled, ...p }, ref) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap font-medium transition-[background-color,color,opacity] active:opacity-80 disabled:opacity-40 [&_svg]:size-3.5",
        variants[variant], sizes[size], className,
      )}
      {...p}
    >
      {loading ? <Loader2 className="animate-spin" /> : icon}
      {children}
    </button>
  ),
);
Button.displayName = "Button";

export const IconButton = forwardRef<HTMLButtonElement, ButtonProps & { label: string; tooltip?: boolean; active?: boolean }>(
  ({ className, label, size = "sm", variant = "ghost", tooltip = true, active, children, ...p }, ref) => {
    const btn = (
      <button
        ref={ref}
        aria-label={label}
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40",
          variant === "ghost" && "hover:bg-muted",
          variant === "outline" && "border hover:bg-muted",
          active && "bg-muted text-foreground",
          size === "xs" ? "size-6 [&_svg]:size-3.5" : size === "sm" ? "size-7 [&_svg]:size-4" : "size-8 [&_svg]:size-4",
          className,
        )}
        {...p}
      >
        {children}
      </button>
    );
    return tooltip ? <Tooltip content={label}>{btn}</Tooltip> : btn;
  },
);
IconButton.displayName = "IconButton";

/* --------------------------------- Inputs -------------------------------- */
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { icon?: ReactNode; invalid?: boolean }>(
  ({ className, icon, invalid, ...p }, ref) => (
    <div className={cn("relative flex items-center", className)}>
      {icon && <span className="pointer-events-none absolute left-2.5 text-muted-foreground [&_svg]:size-3.5">{icon}</span>}
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(
          "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-[13px] outline-none transition-[border-color,box-shadow] hover:border-ring/60 focus:border-ring focus-visible:outline-none focus:ring-[3px] focus:ring-foreground/[0.06]",
          icon && "pl-8", invalid && "border-danger/70 focus:ring-danger/10",
        )}
        {...p}
      />
    </div>
  ),
);
Input.displayName = "Input";

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => (
  <textarea
    ref={ref}
    className={cn("w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-[13px] outline-none transition-[border-color,box-shadow] hover:border-ring/60 focus:border-ring focus:ring-[3px] focus:ring-foreground/[0.06] focus-visible:outline-none", className)}
    {...p}
  />
));
Textarea.displayName = "Textarea";

export function Label({ children, htmlFor, hint, className }: { children: ReactNode; htmlFor?: string; hint?: ReactNode; className?: string }) {
  return (
    <label htmlFor={htmlFor} className={cn("flex items-center justify-between text-xs font-medium text-foreground/90", className)}>
      <span>{children}</span>
      {hint && <span className="font-normal text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function Field({ label, htmlFor, error, hint, children, className }: { label: string; htmlFor?: string; error?: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor} hint={hint}>{label}</Label>
      {children}
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </div>
  );
}

/* --------------------------------- Badge --------------------------------- */
type BadgeTone = "neutral" | "success" | "warning" | "danger" | "accent" | "outline";
const tones: Record<BadgeTone, string> = {
  neutral: "bg-muted text-muted-foreground border-transparent",
  outline: "border-border text-muted-foreground",
  success: "bg-success/10 text-success border-transparent",
  warning: "bg-warning/10 text-warning border-transparent",
  danger: "bg-danger/10 text-danger border-transparent",
  accent: "bg-accent/10 text-accent border-transparent",
};
export function Badge({ tone = "neutral", className, children }: { tone?: BadgeTone; className?: string; children: ReactNode }) {
  return <span className={cn("inline-flex h-5 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-1.5 text-[11px] font-medium", tones[tone], className)}>{children}</span>;
}

const dot: Record<HealthStatus | "active", string> = {
  healthy: "bg-success", active: "bg-success", degraded: "bg-warning", down: "bg-danger", disabled: "bg-muted-foreground/50",
};
export function StatusDot({ status, pulse, className }: { status: HealthStatus | "active"; pulse?: boolean; className?: string }) {
  return (
    <span className={cn("relative inline-flex size-2 shrink-0", className)} aria-hidden>
      {pulse && status === "healthy" && <span className="absolute inset-0 animate-ping rounded-full bg-success/50" />}
      <span className={cn("relative inline-flex size-2 rounded-full", dot[status])} />
    </span>
  );
}
export function StatusBadge({ status }: { status: HealthStatus }) {
  const label = { healthy: "Healthy", degraded: "Degraded", down: "Down", disabled: "Disabled" }[status];
  const tone = ({ healthy: "success", degraded: "warning", down: "danger", disabled: "neutral" } as const)[status];
  return <Badge tone={tone}><StatusDot status={status} className="size-1.5 [&>span]:size-1.5" />{label}</Badge>;
}

/* ---------------------------------- Card --------------------------------- */
export function Card({ className, ...p }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-xl border bg-card", className)} {...p} />;
}
export function CardHeader({ title, description, actions, className }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-3 border-b border-border/60 px-4 py-3", className)}>
      <div className="min-w-0">
        <h3 className="truncate text-[13px] font-medium">{title}</h3>
        {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
    </div>
  );
}

export const Kbd = ({ children, className }: { children: ReactNode; className?: string }) => (
  <kbd className={cn("inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[5px] border px-1 text-[10px] font-medium text-muted-foreground", className)}>{children}</kbd>
);
export const Skeleton = ({ className }: { className?: string }) => <div className={cn("skeleton rounded-md", className)} aria-hidden />;
export const Separator = ({ className, vertical }: { className?: string; vertical?: boolean }) => (
  <div role="separator" className={cn(vertical ? "h-4 w-px" : "h-px w-full", "shrink-0 bg-border", className)} />
);
export function Progress({ value, className, tone = "accent" }: { value: number; className?: string; tone?: "accent" | "success" | "warning" | "danger" | "primary" }) {
  const c = { accent: "bg-accent", success: "bg-success", warning: "bg-warning", danger: "bg-danger", primary: "bg-foreground" }[tone];
  return (
    <div className={cn("h-1 w-full overflow-hidden rounded-full bg-muted", className)} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full transition-all", c)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

/* ------------------------------ Radix wrappers ---------------------------- */
export function Switch({ checked, onCheckedChange, label, disabled, size = "md" }: { checked: boolean; onCheckedChange: (v: boolean) => void; label?: string; disabled?: boolean; size?: "sm" | "md" }) {
  return (
    <SwitchP.Root
      checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} aria-label={label}
      className={cn(
        "relative inline-flex shrink-0 items-center rounded-full border border-transparent bg-input transition-colors data-[state=checked]:bg-foreground disabled:opacity-40",
        size === "sm" ? "h-4 w-7" : "h-5 w-9",
      )}
    >
      <SwitchP.Thumb className={cn("block rounded-full bg-white shadow-sm transition-transform data-[state=checked]:bg-background", size === "sm" ? "size-3 translate-x-0.5 data-[state=checked]:translate-x-3.5" : "size-4 translate-x-0.5 data-[state=checked]:translate-x-4")} />
    </SwitchP.Root>
  );
}

export function Slider({ value, onChange, min = 0, max = 100, step = 1, label }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; label?: string }) {
  return (
    <SliderP.Root value={[value]} onValueChange={(v) => onChange(v[0])} min={min} max={max} step={step} className="relative flex h-4 w-full touch-none select-none items-center">
      <SliderP.Track className="relative h-1 grow overflow-hidden rounded-full bg-muted">
        <SliderP.Range className="absolute h-full bg-foreground" />
      </SliderP.Track>
      <SliderP.Thumb aria-label={label} className="block size-3.5 rounded-full border-2 border-foreground bg-background shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40" />
    </SliderP.Root>
  );
}

export const Tabs = TabsP.Root;
export const TabsContent = TabsP.Content;
export function TabsList({ className, children, variant = "pill" }: { className?: string; children: ReactNode; variant?: "pill" | "line" }) {
  return (
    <TabsP.List className={cn(
      "no-scrollbar flex max-w-full items-center overflow-x-auto",
      variant === "pill" ? "h-8 gap-0.5 rounded-lg bg-muted/70 p-0.5" : "gap-5 border-b",
      className,
    )} data-variant={variant}>
      {children}
    </TabsP.List>
  );
}
export function TabsTrigger({ value, children, className, variant = "pill" }: { value: string; children: ReactNode; className?: string; variant?: "pill" | "line" }) {
  return (
    <TabsP.Trigger
      value={value}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-medium text-muted-foreground transition-colors hover:text-foreground [&_svg]:size-3.5",
        variant === "pill" ? "h-full rounded-md px-2.5 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-[0_1px_2px_rgba(0,0,0,.08)]" : "-mb-px h-9 border-b-2 border-transparent data-[state=active]:border-foreground data-[state=active]:text-foreground",
        className,
      )}
    >
      {children}
    </TabsP.Trigger>
  );
}

export const TooltipProvider = TooltipP.Provider;
export function Tooltip({ content, children, side = "top" }: { content: ReactNode; children: ReactNode; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <TooltipP.Root>
      <TooltipP.Trigger asChild>{children}</TooltipP.Trigger>
      <TooltipP.Portal>
        <TooltipP.Content side={side} sideOffset={6} className="z-[100] animate-fade-in rounded-lg bg-foreground px-2.5 py-1 text-[11px] font-medium text-background shadow-lg">
          {content}
        </TooltipP.Content>
      </TooltipP.Portal>
    </TooltipP.Root>
  );
}

export function Select({ value, onValueChange, options, placeholder, className, label, id }: {
  value: string; onValueChange: (v: string) => void; options: { value: string; label: ReactNode }[]; placeholder?: string; className?: string; label?: string; id?: string;
}) {
  return (
    <SelectP.Root value={value} onValueChange={onValueChange}>
      <SelectP.Trigger id={id} aria-label={label} className={cn("inline-flex h-8 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-input bg-transparent px-2.5 text-[13px] outline-none transition-colors hover:border-ring/60 focus:ring-[3px] focus:ring-foreground/[0.06]", className)}>
        <span className="truncate"><SelectP.Value placeholder={placeholder} /></span>
        <SelectP.Icon><ChevronDown className="size-3.5 text-muted-foreground" /></SelectP.Icon>
      </SelectP.Trigger>
      <SelectP.Portal>
        <SelectP.Content position="popper" sideOffset={4} className="z-[100] max-h-72 min-w-[var(--radix-select-trigger-width)] animate-scale-in overflow-hidden rounded-xl border bg-popover p-1 shadow-lg">
          <SelectP.Viewport>
            {options.map((o) => (
              <SelectP.Item key={o.value} value={o.value} className="relative flex h-8 cursor-pointer select-none items-center rounded-lg pl-2.5 pr-7 text-[13px] outline-none data-[highlighted]:bg-muted">
                <SelectP.ItemText>{o.label}</SelectP.ItemText>
                <SelectP.ItemIndicator className="absolute right-2"><Check className="size-3.5" /></SelectP.ItemIndicator>
              </SelectP.Item>
            ))}
          </SelectP.Viewport>
        </SelectP.Content>
      </SelectP.Portal>
    </SelectP.Root>
  );
}

/* ------------------------------ Layout helpers ---------------------------- */
export function PageHeader({ title, description, actions, className }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; icon?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        <h1 className="truncate text-[22px] font-semibold leading-tight tracking-tight">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon, title, description, action, className }: { icon: ReactNode; title: string; description?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-xl px-6 py-16 text-center", className)}>
      <div className="mb-4 flex items-center justify-center text-muted-foreground/50 [&_svg]:size-7 [&_svg]:stroke-[1.5]">{icon}</div>
      <p className="text-sm font-medium">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Thin wrapper over Card + CardHeader so settings surfaces stay consistent. */
export function SettingsSection({ title, description, children, footer, actions }: { title: string; description?: string; children: ReactNode; footer?: ReactNode; actions?: ReactNode }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader title={title} description={description} actions={actions} />
      <div className="divide-y">{children}</div>
      {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-border/60 px-4 py-3">{footer}</div>}
    </Card>
  );
}
export function SettingsRow({ label, description, children }: { label: string; description?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <p className="text-[13px] font-medium">{label}</p>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2 sm:max-w-[60%]">{children}</div>
    </div>
  );
}

export function UsageCard({ label, value, delta, icon, hint, loading }: { label: string; value: ReactNode; delta?: number; icon?: ReactNode; hint?: ReactNode; loading?: boolean }) {
  return (
    <Card className="flex h-full flex-col justify-between p-4">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="truncate">{label}</span>
        {icon && <span className="text-muted-foreground/40 [&_svg]:size-3.5">{icon}</span>}
      </div>
      {loading ? <Skeleton className="mt-2.5 h-7 w-20" /> : <div className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{value}</div>}
      <div className="mt-1 flex items-center gap-1.5 text-[11px]">
        {delta !== undefined && (
          <span className={cn("font-medium tabular-nums", delta >= 0 ? "text-success" : "text-danger")}>{delta >= 0 ? "↑" : "↓"} {Math.abs(delta)}%</span>
        )}
        {hint && <span className="truncate text-muted-foreground">{hint}</span>}
      </div>
    </Card>
  );
}
