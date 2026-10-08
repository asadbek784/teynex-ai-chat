import { useState } from "react";
import { Eye, EyeOff, Copy, RotateCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { IconButton } from "./primitives";
import { ConfirmDialog } from "./overlay";
import { cn } from "@/utils/cn";

/**
 * Never renders a full secret. "Reveal" only shows a longer masked preview
 * that the backend would return (prefix + last 4) — keys are write-only.
 */
export function ApiKeyDisplay({ masked, onRotate, onDelete, className, compact }: { masked: string; onRotate?: () => void; onDelete?: () => void; className?: string; compact?: boolean }) {
  const [revealed, setRevealed] = useState(false);
  const [confirm, setConfirm] = useState<"rotate" | "delete" | null>(null);
  const last4 = masked.slice(-4);
  const prefix = masked.split("•")[0];
  const shown = revealed ? `${prefix}${"x".repeat(4)}…${"•".repeat(6)}${last4}` : masked;
  return (
    <div className={cn("flex min-w-0 items-center gap-0.5 rounded-md border bg-subtle pl-2.5", compact ? "h-7" : "h-8", className)}>
      <code className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground">{shown}</code>
      <IconButton size="xs" label={revealed ? "Hide" : "Reveal"} onClick={() => setRevealed(!revealed)}>{revealed ? <EyeOff /> : <Eye />}</IconButton>
      <IconButton size="xs" label="Copy key ID" onClick={() => { navigator.clipboard?.writeText(masked); toast.success("Masked key copied", { description: "Full secrets are never exposed to the browser" }); }}><Copy /></IconButton>
      {onRotate && <IconButton size="xs" label="Rotate" onClick={() => setConfirm("rotate")}><RotateCw /></IconButton>}
      {onDelete && <IconButton size="xs" label="Delete key" onClick={() => setConfirm("delete")} className="hover:text-danger"><Trash2 /></IconButton>}
      <ConfirmDialog
        open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm === "rotate" ? "Rotate API key?" : "Delete API key?"}
        description={confirm === "rotate" ? "A new key will be issued and the current one revoked after 24 hours." : "Requests using this key will fail immediately."}
        confirmLabel={confirm === "rotate" ? "Rotate key" : "Delete key"} tone={confirm === "rotate" ? "primary" : "danger"}
        onConfirm={() => { if (confirm === "rotate") { onRotate?.(); toast.success("Key rotated"); } else { onDelete?.(); toast.success("Key deleted"); } }}
      />
    </div>
  );
}

export const newMasked = (prefix = "sk-") => `${prefix}••••••••••••${Math.floor(1000 + Math.random() * 9000)}`;
