import { useEffect, useRef, useState } from "react";
import { Trash2, X, SquareTerminal } from "lucide-react";
import { ide, useIde } from "./store";
import * as C from "./controller";
import { getService } from "./controller";
import { runLine, complete, type Line } from "./shell";
import { cn } from "@/utils/cn";

const TONE: Record<NonNullable<Line["tone"]>, string> = {
  error: "text-danger", muted: "text-muted-foreground", dir: "text-accent", ok: "text-success", cmd: "text-foreground",
};

export function TerminalPanel({ visible }: { visible: boolean }) {
  const root = useIde((s) => s.root);
  const [lines, setLines] = useState<Line[]>([{ text: 'Workspace shell — type "help" for commands. Changes here update the explorer and editor.', tone: "muted" }]);
  const [cwd, setCwd] = useState("");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const history = useRef<string[]>([]);
  const hIndex = useRef(-1);
  const out = useRef<HTMLDivElement>(null);
  const inp = useRef<HTMLInputElement>(null);
  const prompt = `${root?.name ?? "workspace"}${cwd ? `/${cwd}` : ""} $`;

  useEffect(() => { if (visible) inp.current?.focus(); }, [visible]);
  useEffect(() => { out.current?.scrollTo?.({ top: out.current.scrollHeight }); if (out.current) out.current.scrollTop = out.current.scrollHeight; }, [lines]);
  useEffect(() => {
    setCwd("");
    if (root) setLines((l) => (l.length > 1 ? [...l, { text: `Workspace: ${root.name}`, tone: "muted" }] : l));
  }, [root?.name, root?.kind]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async () => {
    const line = input;
    setInput(""); hIndex.current = -1;
    if (!line.trim()) { setLines((l) => [...l, { text: prompt, tone: "cmd" }]); return; }
    history.current.push(line);
    setLines((l) => [...l, { text: `${prompt} ${line}`, tone: "cmd" }]);
    const svc = getService();
    if (!svc) { setLines((l) => [...l, { text: "No workspace is open.", tone: "error" }]); return; }
    setBusy(true);
    try {
      const r = await runLine(line, { svc, cwd, open: (p) => C.openFile(p) }, history.current);
      setCwd(r.cwd);
      setLines((l) => (r.clear ? [] : [...l, ...r.lines].slice(-2000)));
    } catch (e) {
      setLines((l) => [...l, { text: C.errMsg(e), tone: "error" }]);
    } finally {
      setBusy(false);
      requestAnimationFrame(() => inp.current?.focus());
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-background" aria-label="Terminal">
      <div className="flex h-8 shrink-0 items-center gap-2 border-b px-3">
        <SquareTerminal className="size-3.5 text-muted-foreground" />
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Terminal</span>
        <span className="truncate font-mono text-[11px] text-muted-foreground/80">/{cwd}</span>
        <div className="ml-auto flex items-center gap-0.5">
          <button aria-label="Clear terminal" title="Clear (Ctrl+L)" onClick={() => setLines([])} className="flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"><Trash2 className="size-3.5" /></button>
          <button aria-label="Close terminal" title="Close (Ctrl+`)" onClick={() => ide.set({ terminalVisible: false })} className="flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-3.5" /></button>
        </div>
      </div>
      <div ref={out} role="log" aria-live="polite" onClick={() => { if (!window.getSelection?.()?.toString()) inp.current?.focus(); }}
        className="scroll-thin min-h-0 flex-1 overflow-y-auto px-3 py-2 font-mono text-[12.5px] leading-[1.55]">
        {lines.map((l, i) => <div key={i} className={cn("whitespace-pre-wrap break-words", l.tone && TONE[l.tone])}>{l.text || "\u00a0"}</div>)}
        <div className="flex items-center gap-2">
          <span className="shrink-0 text-success">{prompt}</span>
          <input
            ref={inp} value={input} disabled={busy} spellCheck={false} autoComplete="off" aria-label="Terminal input"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={async (e) => {
              e.stopPropagation();
              if (e.key === "Enter") { e.preventDefault(); void run(); }
              else if (e.key === "ArrowUp") { e.preventDefault(); const h = history.current; if (!h.length) return; hIndex.current = hIndex.current < 0 ? h.length - 1 : Math.max(0, hIndex.current - 1); setInput(h[hIndex.current]); }
              else if (e.key === "ArrowDown") { e.preventDefault(); const h = history.current; if (hIndex.current < 0) return; hIndex.current += 1; if (hIndex.current >= h.length) { hIndex.current = -1; setInput(""); } else setInput(h[hIndex.current]); }
              else if (e.key === "Tab") { e.preventDefault(); const svc = getService(); if (svc) setInput(await complete(input, cwd, svc)); }
              else if (e.ctrlKey && e.key.toLowerCase() === "l") { e.preventDefault(); setLines([]); }
              else if (e.ctrlKey && e.key.toLowerCase() === "c" && !window.getSelection?.()?.toString()) { e.preventDefault(); setLines((l) => [...l, { text: `${prompt} ${input}^C`, tone: "cmd" }]); setInput(""); }
            }}
            className="min-w-0 flex-1 bg-transparent font-mono text-[12.5px] outline-none disabled:opacity-60"
          />
        </div>
      </div>
    </div>
  );
}
