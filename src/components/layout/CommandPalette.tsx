import { useEffect, useState, type ReactNode } from "react";
import { Command } from "cmdk";
import * as DialogP from "@radix-ui/react-dialog";
import { useNavigate } from "react-router-dom";
import { Keyboard, SquarePen, MessageSquare, FolderKanban, Palette, Files, Settings, Shield, Sun, Moon, Monitor, Gauge, FileText, Search, Boxes, Server, ScrollText, Mic, Globe, Plug, Blocks, Upload} from "lucide-react";
import { useStore } from "@/lib/store";
import { CHAT_MODEL_IDS } from "@/lib/mock";
import { ModelIcon } from "@/lib/format";
import { Kbd } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/overlay";

/** One source of truth for the shortcuts panel (Ctrl+/) and the Help page. */
export const SHORTCUT_GROUPS: { title: string; items: [string, string[]][] }[] = [
  { title: "General", items: [["Search & commands", ["Ctrl", "K"]], ["New chat", ["Ctrl", "⇧", "O"]], ["Toggle sidebar", ["Ctrl", "B"]], ["Settings", ["Ctrl", ","]], ["Keyboard shortcuts", ["Ctrl", "/"]]] },
  { title: "Chat", items: [["Send message", ["Enter"]], ["New line", ["⇧", "Enter"]], ["Edit last message", ["↑"]], ["Stop generating", ["Esc"]], ["Tools menu", ["/"]], ["Paste long text as plain text", ["Ctrl", "⇧", "V"]]] },
  { title: "Code editor", items: [["Save", ["Ctrl", "S"]], ["Go to file", ["Ctrl", "P"]], ["Command palette", ["Ctrl", "⇧", "P"]], ["Find / replace", ["Ctrl", "F"]], ["Toggle terminal", ["Ctrl", "`"]], ["Close tab", ["Alt", "W"]]] },
];

export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} size="lg" title={<span className="flex items-center gap-2"><Keyboard className="size-4" />Keyboard shortcuts</span>} description="On macOS use ⌘ instead of Ctrl.">
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {SHORTCUT_GROUPS.map((g) => (
          <section key={g.title} className={g.title === "Code editor" ? "sm:col-span-2" : undefined}>
            <h3 className="mb-1.5 text-xs font-medium text-muted-foreground">{g.title}</h3>
            <div className={g.title === "Code editor" ? "grid gap-x-8 sm:grid-cols-2" : undefined}>
              {g.items.map(([label, keys]) => (
                <div key={label} className="flex items-center justify-between gap-4 border-b border-border/60 py-2 text-[13px] last:border-0">
                  <span>{label}</span><span className="flex shrink-0 gap-1">{keys.map((k) => <Kbd key={k}>{k}</Kbd>)}</span>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Modal>
  );
}
import { toast } from "sonner";

function Item({ children, onSelect, icon, hint, value }: { children: ReactNode; onSelect: () => void; icon: ReactNode; hint?: ReactNode; value?: string }) {
  return (
    <Command.Item value={value} onSelect={onSelect} className="flex h-12 cursor-pointer items-center gap-3 rounded-lg px-3 text-[15px] data-[selected=true]:bg-muted sm:h-9 sm:gap-2.5 sm:rounded-md sm:px-2.5 sm:text-[13px] [&_svg]:size-4 [&_svg]:text-muted-foreground">
      {icon}<span className="truncate">{children}</span>
      {hint && <span className="ml-auto shrink-0 text-[11px] text-muted-foreground">{hint}</span>}
    </Command.Item>
  );
}
const groupCls = "px-1.5 pb-1 [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground";

export function CommandPalette() {
  const [shortcuts, setShortcuts] = useState(false);
  const { commandOpen, setCommandOpen, conversations, projects, files, models, setSelectedModel, setTheme, setSidebarCollapsed, sidebarCollapsed } = useStore();
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "/") { e.preventDefault(); setShortcuts((v) => !v); return; }
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "k") { e.preventDefault(); setCommandOpen(!commandOpen); }
      // Inside the generated-files editor, Ctrl+B toggles its file explorer instead.
      else if (mod && e.key.toLowerCase() === "b" && !(e.target as Element | null)?.closest?.("[data-ide-root]")) { e.preventDefault(); setSidebarCollapsed(!sidebarCollapsed); }
      else if (mod && e.shiftKey && e.key.toLowerCase() === "o") { e.preventDefault(); navigate("/chat"); }
      else if (mod && e.key === ",") { e.preventDefault(); navigate("/settings"); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [commandOpen, sidebarCollapsed, navigate, setCommandOpen, setSidebarCollapsed]);

  const run = (fn: () => void) => { fn(); setCommandOpen(false); };

  return (
    <>
    <ShortcutsDialog open={shortcuts} onOpenChange={setShortcuts} />
    <DialogP.Root open={commandOpen} onOpenChange={setCommandOpen}>
      <DialogP.Portal>
        <DialogP.Overlay className="fixed inset-0 z-50 animate-fade-in bg-black/40" />
        {/* Phones: full-screen search (like the apps). Desktop: floating palette. */}
        <DialogP.Content className="fixed inset-0 z-50 flex animate-fade-in flex-col overflow-hidden bg-popover pt-[env(safe-area-inset-top)] outline-none sm:inset-auto sm:left-1/2 sm:top-[12vh] sm:block sm:w-[calc(100vw-24px)] sm:max-w-xl sm:-translate-x-1/2 sm:animate-scale-in sm:rounded-xl sm:border sm:pt-0 sm:shadow-2xl">
          <DialogP.Title className="sr-only">Command palette</DialogP.Title>
          <DialogP.Description className="sr-only">Search chats, projects, files, models and settings</DialogP.Description>
          <Command loop className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center gap-2 border-b px-3.5">
              <Search className="size-4 text-muted-foreground" />
              <Command.Input autoFocus placeholder="Search chats, projects, files, models, settings…" className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:h-12 sm:text-sm" />
              <Kbd className="hidden sm:inline-flex">Esc</Kbd>
              <DialogP.Close className="rounded-lg px-2 py-1.5 text-sm font-medium text-muted-foreground active:bg-muted sm:hidden">Cancel</DialogP.Close>
            </div>
            <Command.List className="scroll-thin min-h-0 flex-1 overflow-y-auto py-1 sm:max-h-[min(420px,60vh)] sm:flex-none">
              <Command.Empty className="py-10 text-center text-sm text-muted-foreground">No results found.</Command.Empty>
              <Command.Group heading="Actions" className={groupCls}>
                <Item icon={<SquarePen />} onSelect={() => run(() => navigate("/chat"))} hint="Ctrl ⇧ O">New chat</Item>
                <Item icon={<Palette />} onSelect={() => run(() => navigate("/design"))}>Open Design workspace</Item>
                <Item icon={<FolderKanban />} onSelect={() => run(() => navigate("/projects"))}>Open projects</Item>
                <Item icon={<Files />} onSelect={() => run(() => navigate("/files"))}>Open files</Item>
                <Item icon={<Blocks />} onSelect={() => run(() => navigate("/skills"))}>Open skills</Item>
                <Item icon={<Upload />} onSelect={() => run(() => navigate("/skills?tab=browse"))}>Install a skill</Item>
                <Item icon={<Plug />} onSelect={() => run(() => navigate("/connections"))}>Open connections</Item>
                <Item icon={<Gauge />} onSelect={() => run(() => navigate("/usage"))}>View usage</Item>
              </Command.Group>
              <Command.Group heading="Chats" className={groupCls}>
                {conversations.filter((c) => !c.archived).slice(0, 8).map((c) => (
                  <Item key={c.id} value={`chat ${c.title}`} icon={<MessageSquare />} onSelect={() => run(() => navigate(`/chat/${c.id}`))}>{c.title}</Item>
                ))}
              </Command.Group>
              <Command.Group heading="Projects" className={groupCls}>
                {projects.map((p) => (
                  <Item key={p.id} value={`project ${p.name}`} icon={<span className="!size-2.5 rounded-sm" style={{ background: p.color }} />} onSelect={() => run(() => navigate(`/projects/${p.id}`))}>{p.name}</Item>
                ))}
              </Command.Group>
              <Command.Group heading="Files" className={groupCls}>
                {files.slice(0, 6).map((f) => (
                  <Item key={f.id} value={`file ${f.name}`} icon={<FileText />} hint={f.type} onSelect={() => run(() => navigate("/files"))}>{f.name}</Item>
                ))}
              </Command.Group>
              <Command.Group heading="Switch model" className={groupCls}>
                {models.filter((m) => CHAT_MODEL_IDS.includes(m.id)).map((m) => (
                  <Item key={m.id} value={`model ${m.name}`} icon={<ModelIcon id={m.id} />} hint={m.tagline} onSelect={() => run(() => { setSelectedModel(m.id); toast.success(`Switched to ${m.name}`); })}>{m.name}</Item>
                ))}
              </Command.Group>
              <Command.Group heading="Settings" className={groupCls}>
                <Item icon={<Settings />} onSelect={() => run(() => navigate("/settings"))} hint="Ctrl ,">Open settings</Item>
                <Item icon={<Keyboard />} onSelect={() => run(() => setShortcuts(true))} hint="Ctrl /">Keyboard shortcuts</Item>
                <Item icon={<Boxes />} onSelect={() => run(() => navigate("/settings/models"))}>Model preferences</Item>
                <Item icon={<Plug />} onSelect={() => run(() => navigate("/connections"))}>MCP connections</Item>
                <Item icon={<Mic />} onSelect={() => run(() => navigate("/settings/voice"))}>Voice settings</Item>
                <Item icon={<Globe />} onSelect={() => run(() => navigate("/settings/web-search"))}>Web search settings</Item>
              </Command.Group>
              <Command.Group heading="Admin" className={groupCls}>
                <Item icon={<Shield />} onSelect={() => run(() => navigate("/admin"))}>Open admin dashboard</Item>
                <Item icon={<Boxes />} onSelect={() => run(() => navigate("/admin/models"))}>Manage models</Item>
                <Item icon={<Server />} onSelect={() => run(() => navigate("/admin/providers"))}>Manage providers</Item>
                <Item icon={<Plug />} onSelect={() => run(() => navigate("/admin/mcp"))}>Manage MCP connections</Item>
                <Item icon={<Blocks />} onSelect={() => run(() => navigate("/admin/skills"))}>Manage workspace skills</Item>
                <Item icon={<ScrollText />} onSelect={() => run(() => navigate("/admin/logs"))}>View logs</Item>
              </Command.Group>
              <Command.Group heading="Theme" className={groupCls}>
                <Item icon={<Sun />} onSelect={() => run(() => setTheme("light"))}>Light theme</Item>
                <Item icon={<Moon />} onSelect={() => run(() => setTheme("dark"))}>Dark theme</Item>
                <Item icon={<Monitor />} onSelect={() => run(() => setTheme("system"))}>System theme</Item>
              </Command.Group>
            </Command.List>
            <div className="hidden items-center gap-3 border-t bg-subtle px-3.5 py-2 text-[11px] text-muted-foreground sm:flex">
              <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> navigate</span>
              <span className="flex items-center gap-1"><Kbd>↵</Kbd> select</span>
            </div>
          </Command>
        </DialogP.Content>
      </DialogP.Portal>
    </DialogP.Root>
    </>
  );
}
