import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowUp, Code2, FolderOpen, MessageSquare, MoreHorizontal, PanelLeftClose, Sparkles, Terminal } from "lucide-react";
import { useStore } from "@/lib/store";
import { ide } from "@/ide/store";
import { openArtifact, toggleExplorer, toggleTerminal } from "@/ide/controller";
import { useIsMobile } from "@/lib/useMediaQuery";
import { TeynexMark } from "@/lib/format";
import { cn } from "@/utils/cn";
import { IconButton, Tooltip } from "@/components/ui/primitives";
import { Dropdown, DropdownContent, DropdownItem, DropdownTrigger } from "@/components/ui/overlay";
import type { Message } from "@/lib/types";

const IdeWorkbench = lazy(() => import("@/ide/IdeWorkbench"));
const STARTER_FILES = [
  { path: "index.html", content: "<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"UTF-8\" />\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" />\n  <title>TEYNEX Code</title>\n  <link rel=\"stylesheet\" href=\"styles.css\" />\n</head>\n<body>\n  <main class=\"card\">\n    <span class=\"eyebrow\">TEYNEX CODE</span>\n    <h1>Your next idea starts here.</h1>\n    <p>Edit this project or ask the Code assistant for help.</p>\n    <button id=\"action\">Explore the starter</button>\n  </main>\n  <script src=\"app.js\"></script>\n</body>\n</html>" },
  { path: "styles.css", content: ":root { color-scheme: light dark; font: 16px/1.5 Inter, ui-sans-serif, system-ui, sans-serif; }\n* { box-sizing: border-box; }\nbody { min-height: 100vh; margin: 0; display: grid; place-items: center; background: radial-gradient(circle at 20% 15%, #263451, #0c1018 58%); color: #f5f7fb; }\n.card { width: min(620px, calc(100% - 32px)); padding: clamp(28px, 6vw, 56px); border: 1px solid #ffffff22; border-radius: 24px; background: #141a25dd; box-shadow: 0 24px 90px #0005; }\n.eyebrow { color: #82aaff; font-size: 12px; font-weight: 700; letter-spacing: .16em; }\nh1 { margin: 14px 0 8px; font-size: clamp(32px, 7vw, 52px); line-height: 1.06; letter-spacing: -.04em; }\np { color: #aab5c7; }\nbutton { margin-top: 20px; padding: 11px 16px; border: 0; border-radius: 12px; background: #4d83f2; color: white; font: inherit; cursor: pointer; }" },
  { path: "app.js", content: "document.querySelector('#action')?.addEventListener('click', () => {\n  document.querySelector('#action').textContent = 'Nice — keep building.';\n});" },
  { path: "README.md", content: "# TEYNEX Code starter\n\nA browser-only starter project. Edit the files in the workspace; download the project to keep a copy. AI code generation requires a model connection and is not active in this frontend demo." },
];

export default function CodePage() {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { selectedModel } = useStore();
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [showFiles, setShowFiles] = useState(true);
  const [sessionMessages, setSessionMessages] = useState<Message[]>([]);
  const messageEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    ide.set({ panelOpen: true, panelMaximized: false });
    if (!ide.get().root && ide.get().status === "idle") {
      void openArtifact({ id: "teynex-code-starter", title: "TEYNEX Code", files: STARTER_FILES, focus: "index.html", view: "code" }).then((ok) => {
        if (live && ok) ide.set({ panelOpen: true, panelView: "code" });
      });
    }
    return () => { live = false; };
  }, []);
  useEffect(() => { messageEndRef.current?.scrollIntoView({ block: "end", behavior: "smooth" }); }, [sessionMessages.length]);

  const runPrompt = (text: string) => {
    const value = text.trim();
    if (!value || busy) return;
    setPrompt(""); setBusy(true);
    const now = new Date().toISOString();
    const user: Message = { id: crypto.randomUUID(), role: "user", content: value, createdAt: now };
    const assistant: Message = {
      id: crypto.randomUUID(), role: "assistant", createdAt: new Date().toISOString(), model: selectedModel,
      content: "This frontend demo doesn’t run an AI coding agent yet. You can edit the starter files directly in the code editor, use Preview, and download the project. Connect a real model/backend separately to enable generated code.",
    };
    setSessionMessages((items) => [...items, user, assistant]);
    setBusy(false);
  };
  const onForm = (e: FormEvent) => { e.preventDefault(); runPrompt(prompt); };
  const closeWorkspace = () => { ide.set({ panelOpen: false, panelMaximized: false }); navigate("/chat"); };

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-background">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b px-3">
        <div className="flex items-center gap-2 text-sm font-semibold"><TeynexMark className="size-5" /> TEYNEX</div>
        <span className="text-muted-foreground">/</span><span className="text-sm text-muted-foreground">Code</span>
        <Dropdown><DropdownTrigger asChild><button aria-label="Code workspace menu" className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"><MoreHorizontal className="size-4" /></button></DropdownTrigger><DropdownContent align="start"><DropdownItem onSelect={() => navigate("/chat")}><MessageSquare />Open chat</DropdownItem><DropdownItem onSelect={() => navigate("/projects")}><FolderOpen />Projects</DropdownItem></DropdownContent></Dropdown>
        <div className="ml-auto flex items-center gap-1">
          <Tooltip content="Toggle file explorer"><IconButton label="Toggle file explorer" onClick={toggleExplorer}><PanelLeftClose /></IconButton></Tooltip>
          <Tooltip content="Toggle terminal"><IconButton label="Toggle terminal" onClick={toggleTerminal}><Terminal /></IconButton></Tooltip>
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        <section aria-label="Code assistant" className={cn("w-full min-w-0 flex-col border-r md:flex md:w-[min(34%,460px)] md:min-w-[330px] md:max-w-[460px]", isMobile ? showFiles ? "hidden" : "flex" : "flex")}>
          <div className="flex h-11 shrink-0 items-center gap-2 border-b px-3"><Sparkles className="size-4 text-accent" /><span className="text-[13px] font-semibold">Code assistant</span><span className="ml-auto rounded-full border px-2 py-0.5 text-[10px] text-muted-foreground">Demo</span></div>
          <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-3 py-4">
            {sessionMessages.length === 0 ? <div className="flex h-full min-h-64 flex-col justify-center"><div className="mb-3 flex size-9 items-center justify-center rounded-xl border bg-muted/50"><Code2 className="size-4" /></div><h1 className="text-lg font-semibold tracking-tight">What are we building?</h1><p className="mt-1 text-sm text-muted-foreground">Describe a change or ask a coding question. Edit files in the workspace beside this panel.</p><div className="mt-5 space-y-2">{["Build a responsive landing page", "Explain the starter project", "Create a reusable React component"].map((s) => <button key={s} onClick={() => setPrompt(s)} className="flex min-h-10 w-full items-center gap-2 rounded-xl border px-3 text-left text-[13px] text-foreground/80 transition-colors hover:bg-muted"><Sparkles className="size-3.5 shrink-0 text-muted-foreground" />{s}</button>)}</div></div> : <div className="space-y-5">{sessionMessages.map((m) => <article key={m.id} className="text-[13px] leading-relaxed"><p className="mb-1 text-[11px] font-semibold text-muted-foreground">{m.role === "user" ? "You" : "TEYNEX Code · demo"}</p><p className="whitespace-pre-wrap">{m.content}</p></article>)}<div ref={messageEndRef} /></div>}
          </div>
          <form onSubmit={onForm} className="shrink-0 p-3 pt-1"><div className="rounded-2xl border bg-card shadow-sm focus-within:border-ring/70"><div className="flex items-center gap-1.5 px-3 pt-2 text-[11px] font-medium text-muted-foreground"><Code2 className="size-3.5" />Code task</div><textarea aria-label="Code task" value={prompt} onChange={(e) => setPrompt(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !isMobile) { e.preventDefault(); runPrompt(prompt); } }} placeholder="Give TEYNEX a coding task" rows={2} className="max-h-40 min-h-[68px] w-full resize-y bg-transparent px-3 pt-2 text-sm leading-relaxed outline-none placeholder:text-muted-foreground" /><div className="flex items-center justify-between px-2 pb-2"><span className="truncate px-1 text-[10px] text-muted-foreground">Browser-only demo workspace</span><button type="submit" disabled={!prompt.trim() || busy} aria-label="Send code task" className="flex size-8 items-center justify-center rounded-full bg-foreground text-background disabled:opacity-30"><ArrowUp className="size-4" /></button></div></div></form>
        </section>
        <section aria-label="Code editor" className={cn("min-w-0 flex-1 flex-col", isMobile ? showFiles ? "flex" : "hidden" : "flex")}>
          <Suspense fallback={<div className="flex h-full items-center justify-center text-xs text-muted-foreground">Loading code workspace…</div>}>
            <IdeWorkbench onClose={closeWorkspace} />
          </Suspense>
        </section>
      </div>
      {isMobile && <div className="flex h-12 shrink-0 items-center justify-around border-t bg-background"><button onClick={() => setShowFiles(false)} className={cn("flex items-center gap-1.5 text-xs", !showFiles && "font-semibold text-foreground")}><MessageSquare className="size-4" />Chat</button><button onClick={() => setShowFiles(true)} className={cn("flex items-center gap-1.5 text-xs", showFiles && "font-semibold text-foreground")}><Code2 className="size-4" />Code</button></div>}
    </div>
  );
}
