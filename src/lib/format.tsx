import { formatDistanceToNowStrict, format, isToday, isYesterday, differenceInDays } from "date-fns";
import { Sparkles, Zap, Brain, Code2, Crown, Palette } from "lucide-react";
import type { ModelId } from "./types";
import { cn } from "@/utils/cn";

export const fmtNum = (n: number) =>
  n >= 1e9 ? `${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 1 : 2)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K` : `${n}`;

export const fmtBytes = (b: number) =>
  b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : b >= 1e3 ? `${(b / 1e3).toFixed(0)} KB` : `${b} B`;

export const fmtAgo = (iso: string) => formatDistanceToNowStrict(new Date(iso), { addSuffix: true });
export const fmtDate = (iso: string, f = "MMM d, yyyy") => format(new Date(iso), f);

export function groupByDate<T extends { updatedAt: string }>(items: T[]) {
  const groups: Record<string, T[]> = { Today: [], Yesterday: [], "Previous 7 days": [], Older: [] };
  for (const it of items) {
    const d = new Date(it.updatedAt);
    if (isToday(d)) groups.Today.push(it);
    else if (isYesterday(d)) groups.Yesterday.push(it);
    else if (differenceInDays(new Date(), d) <= 7) groups["Previous 7 days"].push(it);
    else groups.Older.push(it);
  }
  return Object.entries(groups).filter(([, v]) => v.length);
}

const ICONS: Record<ModelId, typeof Sparkles> = {
  teynex: Sparkles, "teynex-auto": Zap, "teynex-pro": Brain, "teynex-code": Code2, "teynex-max": Crown, design: Palette,
};

export function ModelIcon({ id, className, boxed }: { id: ModelId; className?: string; boxed?: boolean }) {
  const I = ICONS[id] ?? Sparkles;
  if (!boxed) return <I className={cn("size-4", className)} aria-hidden />;
  return (
    <span className={cn("inline-flex size-7 shrink-0 items-center justify-center rounded-md border bg-subtle text-foreground", className)}>
      <I className="size-3.5" aria-hidden />
    </span>
  );
}

export function TeynexMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden fill="none">
      <rect x="1" y="1" width="22" height="22" rx="6" className="fill-foreground" />
      <path d="M7 8h10M12 8v9" className="stroke-background" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="17" cy="16" r="1.6" className="fill-accent" />
    </svg>
  );
}
