import { useRef, useState } from "react";
import { UploadCloud, X, RotateCcw, CheckCircle2, AlertCircle, FileText, FileCode2, FileSpreadsheet, FileImage, FileJson, File as FileIcon } from "lucide-react";
import { toast } from "sonner";
import { services } from "@/lib/services";
import { fmtBytes } from "@/lib/format";
import type { FileItem } from "@/lib/types";
import { Button, IconButton, Progress } from "@/components/ui/primitives";
import { cn } from "@/utils/cn";

export function FileTypeIcon({ type, className }: { type: string; className?: string }) {
  const t = type.toUpperCase();
  const [I, c] =
    t === "PDF" || t === "DOCX" || t === "TXT" ? [FileText, "text-danger bg-danger/10"] :
    t === "CSV" ? [FileSpreadsheet, "text-success bg-success/10"] :
    t === "JSON" || t === "YAML" ? [FileJson, "text-warning bg-warning/10"] :
    t === "IMAGE" ? [FileImage, "text-accent bg-accent/10"] :
    ["JS", "TS", "HTML", "CSS", "PYTHON"].includes(t) ? [FileCode2, "text-accent bg-accent/10"] : [FileIcon, "text-muted-foreground bg-muted"];
  return <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md", c, className)}><I className="size-4" /></span>;
}

export const extType = (name: string) => {
  const e = name.split(".").pop()?.toLowerCase() ?? "";
  return ({ py: "Python", png: "Image", jpg: "Image", jpeg: "Image", gif: "Image", svg: "Image", webp: "Image", yml: "YAML" } as Record<string, string>)[e] ?? e.toUpperCase();
};

interface Upload { id: string; file: File; progress: number; status: "uploading" | "done" | "error" | "canceled"; ctrl: AbortController; }

export function FileDropzone({ onUploaded, projectId = null, compact }: { onUploaded: (f: FileItem[]) => void; projectId?: string | null; compact?: boolean }) {
  const [drag, setDrag] = useState(false);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const input = useRef<HTMLInputElement>(null);

  const start = (file: File, existingId?: string) => {
    const id = existingId ?? crypto.randomUUID();
    const ctrl = new AbortController();
    setUploads((u) => existingId ? u.map((x) => (x.id === id ? { ...x, progress: 0, status: "uploading", ctrl } : x)) : [...u, { id, file, progress: 0, status: "uploading", ctrl }]);
    services.uploads.upload(file, (p) => setUploads((u) => u.map((x) => (x.id === id ? { ...x, progress: p } : x))), ctrl.signal)
      .then(() => {
        // simulate an occasional failure so retry UI is visible
        if (file.size > 25_000_000) throw new Error("too large");
        setUploads((u) => u.map((x) => (x.id === id ? { ...x, status: "done" } : x)));
        onUploaded([{ id, name: file.name, type: extType(file.name), size: file.size, uploadedAt: new Date().toISOString(), projectId }]);
        toast.success("File uploaded", { description: file.name });
      })
      .catch((e) => {
        const canceled = (e as Error).name === "AbortError";
        setUploads((u) => u.map((x) => (x.id === id ? { ...x, status: canceled ? "canceled" : "error" } : x)));
        if (!canceled) toast.error("Upload failed", { description: `${file.name} exceeds the 25 MB limit` });
      });
  };
  const add = (files: FileList | null) => files && Array.from(files).forEach((f) => start(f));

  return (
    <div className="space-y-2">
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}
        onClick={() => input.current?.click()} role="button" tabIndex={0} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
        aria-label="Upload files"
        className={cn("flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed text-center transition-colors hover:bg-muted/50", compact ? "px-4 py-5" : "px-6 py-8", drag && "border-accent bg-accent/5")}
      >
        <UploadCloud className={cn("mb-2 size-6 text-muted-foreground", drag && "text-accent")} />
        <p className="text-[13px] font-medium">Drag files here or <span className="text-accent">browse</span></p>
        <p className="mt-1 text-xs text-muted-foreground">PDF, TXT, DOCX, CSV, JSON, JS, TS, HTML, CSS, Python, images · up to 25 MB</p>
        <input ref={input} type="file" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      </div>
      {uploads.filter((u) => u.status !== "done").map((u) => (
        <div key={u.id} className="flex items-center gap-3 rounded-xl border bg-card px-3 py-2">
          <FileTypeIcon type={extType(u.file.name)} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium">{u.file.name}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">{u.status === "uploading" ? `${u.progress}%` : u.status === "error" ? "Failed" : "Canceled"} · {fmtBytes(u.file.size)}</span>
            </div>
            <Progress value={u.progress} className="mt-1.5" tone={u.status === "error" ? "danger" : u.status === "canceled" ? "primary" : "accent"} />
          </div>
          {u.status === "uploading" && <IconButton size="xs" label="Cancel upload" onClick={() => u.ctrl.abort()}><X /></IconButton>}
          {(u.status === "error" || u.status === "canceled") && (
            <>
              <IconButton size="xs" label="Retry" onClick={() => start(u.file, u.id)}><RotateCcw /></IconButton>
              <IconButton size="xs" label="Remove" onClick={() => setUploads((x) => x.filter((y) => y.id !== u.id))}><X /></IconButton>
            </>
          )}
          {u.status === "error" && <AlertCircle className="size-4 text-danger" />}
        </div>
      ))}
      {uploads.some((u) => u.status === "done") && (
        <div className="flex items-center justify-between rounded-lg border bg-success/5 px-3 py-2 text-xs text-success">
          <span className="flex items-center gap-1.5"><CheckCircle2 className="size-3.5" />{uploads.filter((u) => u.status === "done").length} file(s) uploaded</span>
          <Button size="xs" variant="ghost" onClick={() => setUploads((u) => u.filter((x) => x.status !== "done"))}>Dismiss</Button>
        </div>
      )}
    </div>
  );
}
