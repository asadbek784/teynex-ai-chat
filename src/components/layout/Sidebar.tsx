import { useMemo, useState, type ReactNode } from "react";
import { NavLink, useNavigate, useMatch, useLocation } from "react-router-dom";
import {SquarePen, Search, Code2, FolderKanban, Palette, Files, Plug, Gauge, Settings, HelpCircle, PanelLeftClose, PanelLeft, MoreHorizontal, Pin, PinOff, Pencil, FolderInput, Archive, Trash2, Share2, LogOut, Shield, Sun, Moon, Monitor, ChevronsUpDown, Sparkles, ChevronDown, MessageSquare, Blocks} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { CURRENT_USER } from "@/lib/mock";
import { TeynexMark, groupByDate } from "@/lib/format";
import type { Conversation } from "@/lib/types";
import { IconButton, Kbd, Tooltip } from "@/components/ui/primitives";
import {
  Dropdown, DropdownTrigger, DropdownContent, DropdownItem, DropdownSeparator, DropdownSub, DropdownSubTrigger, DropdownSubContent, DropdownLabel,
  ContextMenu, ContextMenuTrigger, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ConfirmDialog,
} from "@/components/ui/overlay";
import { cn } from "@/utils/cn";

/* --------------------------------- NavItem -------------------------------- */
/**
 * Active state is resolved with useMatch and passed as a *string* className.
 * (A function className breaks when Radix Tooltip's Slot merges props in collapsed mode.)
 */
function NavItem({ to, icon, label, collapsed, onClick, badge, shortcut, activeOverride }: {
  to?: string; icon: ReactNode; label: string; collapsed?: boolean; onClick?: () => void; badge?: ReactNode; shortcut?: ReactNode; activeOverride?: boolean;
}) {
  const matchPath = to?.split("?")[0];
  const match = useMatch({ path: matchPath ? `${matchPath}/*` : "/__never__", end: false });
  const active = activeOverride ?? (!!to && !!match);
  const cls = cn(
    "group relative flex h-10 w-full items-center gap-2.5 rounded-lg px-2 text-[14px] font-medium transition-colors md:h-8 md:text-[13px]",
    "[&>svg]:size-4 [&>svg]:shrink-0",
    active ? "bg-muted text-foreground [&>svg]:text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground [&>svg]:text-muted-foreground hover:[&>svg]:text-foreground",
    collapsed && "size-9 justify-center px-0 md:size-9",
  );
  const body = (
    <>
      {icon}
      {!collapsed && <span className="min-w-0 flex-1 truncate text-left">{label}</span>}
      {!collapsed && badge}
      {!collapsed && shortcut}
      {collapsed && badge && <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-danger" />}
    </>
  );
  const el = to
    ? <NavLink to={to} onClick={onClick} className={cls} aria-label={collapsed ? label : undefined} aria-current={active ? "page" : undefined}>{body}</NavLink>
    : <button onClick={onClick} className={cls} aria-label={collapsed ? label : undefined}>{body}</button>;
  return collapsed ? <Tooltip content={label} side="right">{el}</Tooltip> : el;
}

/* ---------------------------- Conversation item --------------------------- */
function shortAgo(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  if (m < 1440) return `${Math.round(m / 60)}h`;
  if (m < 10080) return `${Math.round(m / 1440)}d`;
  return `${Math.round(m / 10080)}w`;
}
const Count = ({ n }: { n: number }) => <span className="text-[11px] tabular-nums text-muted-foreground/60">{n}</span>;
function ConversationItem({ c, active, onNavigate }: { c: Conversation; active: boolean; onNavigate?: () => void }) {
  const { updateConversation, deleteConversation, projects } = useStore();
  const navigate = useNavigate();
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(c.title);
  const [confirm, setConfirm] = useState(false);
  const project = projects.find((p) => p.id === c.projectId);

  const actions = {
    rename: () => { setTitle(c.title); setRenaming(true); },
    pin: () => { updateConversation(c.id, { pinned: !c.pinned }); toast.success(c.pinned ? "Unpinned" : "Pinned to top"); },
    archive: () => { updateConversation(c.id, { archived: true }); toast.success("Conversation archived"); },
    share: () => { navigator.clipboard?.writeText(`${location.origin}/#/chat/${c.id}`); toast.success("Share link copied"); },
    move: (pid: string) => { updateConversation(c.id, { projectId: pid }); toast.success(`Moved to ${projects.find((p) => p.id === pid)?.name}`); },
    del: () => { deleteConversation(c.id); toast.success("Conversation deleted"); if (active) navigate("/chat"); },
  };
  const commit = () => { setRenaming(false); if (title.trim() && title !== c.title) { updateConversation(c.id, { title: title.trim() }); toast.success("Conversation renamed"); } };

  if (renaming) {
    return (
      <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onBlur={commit}
        onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") setRenaming(false); }}
        className="my-px h-8 w-full rounded-lg border border-ring bg-background px-2 text-[13px] outline-none" aria-label="Rename conversation" />
    );
  }

  const menu = (
    <>
      <DropdownItem onSelect={actions.rename}><Pencil />Rename</DropdownItem>
      <DropdownItem onSelect={actions.pin}>{c.pinned ? <PinOff /> : <Pin />}{c.pinned ? "Unpin" : "Pin"}</DropdownItem>
      <DropdownSub>
        <DropdownSubTrigger><FolderInput />Move to project</DropdownSubTrigger>
        <DropdownSubContent>
          {projects.map((p) => <DropdownItem key={p.id} onSelect={() => actions.move(p.id)}><span className="!size-2.5 rounded-sm" style={{ background: p.color }} />{p.name}</DropdownItem>)}
        </DropdownSubContent>
      </DropdownSub>
      <DropdownItem onSelect={actions.share}><Share2 />Share</DropdownItem>
      <DropdownItem onSelect={actions.archive}><Archive />Archive</DropdownItem>
      <DropdownSeparator />
      <DropdownItem danger onSelect={() => setConfirm(true)}><Trash2 />Delete</DropdownItem>
    </>
  );

  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <div className={cn("group/item relative flex h-10 items-center rounded-lg transition-colors md:h-8", active ? "bg-muted" : "hover:bg-muted/60 active:bg-muted/60")}>
            <NavLink to={`/chat/${c.id}`} onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-2 pl-2.5 pr-8 text-[13px]">
              {project && <span className="size-1.5 shrink-0 rounded-full" style={{ background: project.color }} aria-hidden />}
              <span className={cn("truncate", active ? "font-medium text-foreground" : "text-foreground/75 group-hover/item:text-foreground")}>{c.title}</span>
            </NavLink>
            <time dateTime={c.updatedAt} className="pointer-events-none absolute right-2 text-[11px] tabular-nums text-muted-foreground/60 transition-opacity group-hover/item:opacity-0 group-focus-within/item:opacity-0 touch:hidden">{shortAgo(c.updatedAt)}</time>
            <Dropdown>
              <DropdownTrigger asChild>
                <button aria-label={`Options for ${c.title}`}
                  className="absolute right-1 flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-background hover:text-foreground focus:opacity-100 group-hover/item:opacity-100 data-[state=open]:opacity-100 touch:opacity-100">
                  <MoreHorizontal className="size-4" />
                </button>
              </DropdownTrigger>
              <DropdownContent align="start" className="w-48">{menu}</DropdownContent>
            </Dropdown>
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onSelect={actions.rename}><Pencil />Rename</ContextMenuItem>
          <ContextMenuItem onSelect={actions.pin}>{c.pinned ? <PinOff /> : <Pin />}{c.pinned ? "Unpin" : "Pin"}</ContextMenuItem>
          <ContextMenuItem onSelect={actions.share}><Share2 />Share</ContextMenuItem>
          <ContextMenuItem onSelect={actions.archive}><Archive />Archive</ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem danger onSelect={() => setConfirm(true)}><Trash2 />Delete</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Delete conversation?" description={<>“{c.title}” will be permanently deleted. This can’t be undone.</>} onConfirm={actions.del} />
    </>
  );
}

/* -------------------------------- User menu ------------------------------- */
export function UserMenu({ collapsed }: { collapsed?: boolean }) {
  const { theme, setTheme } = useStore();
  const navigate = useNavigate();
  const avatar = (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-zinc-600 to-zinc-900 text-[11px] font-semibold text-white dark:from-zinc-300 dark:to-zinc-500 dark:text-zinc-900">
      {CURRENT_USER.initials}
    </span>
  );
  return (
    <Dropdown>
      <DropdownTrigger asChild>
        <button className={cn("flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors hover:bg-muted data-[state=open]:bg-muted", collapsed && "justify-center p-0.5")} aria-label="Account menu">
          {avatar}
          {!collapsed && (
            <>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium leading-tight">{CURRENT_USER.name}</p>
                <p className="truncate text-[11px] text-muted-foreground">{CURRENT_USER.plan} plan</p>
              </div>
              <ChevronsUpDown className="size-3.5 text-muted-foreground" />
            </>
          )}
        </button>
      </DropdownTrigger>
      <DropdownContent align="start" side="top" className="w-60">
        <DropdownLabel>{CURRENT_USER.email}</DropdownLabel>
        <DropdownItem onSelect={() => navigate("/settings")} shortcut="Ctrl ,"><Settings />Settings</DropdownItem>
        <DropdownItem onSelect={() => navigate("/usage")}><Gauge />Usage</DropdownItem>
        <DropdownItem onSelect={() => navigate("/connections")}><Plug />Connections</DropdownItem>
        <DropdownSub>
          <DropdownSubTrigger>{theme === "dark" ? <Moon /> : theme === "light" ? <Sun /> : <Monitor />}Theme</DropdownSubTrigger>
          <DropdownSubContent>
            <DropdownItem onSelect={() => setTheme("light")}><Sun />Light</DropdownItem>
            <DropdownItem onSelect={() => setTheme("dark")}><Moon />Dark</DropdownItem>
            <DropdownItem onSelect={() => setTheme("system")}><Monitor />System</DropdownItem>
          </DropdownSubContent>
        </DropdownSub>
        <DropdownSeparator />
        <DropdownItem onSelect={() => navigate("/admin")}><Shield />Admin panel</DropdownItem>
        <DropdownItem onSelect={() => navigate("/help")}><HelpCircle />Help & shortcuts</DropdownItem>
        <DropdownItem onSelect={() => toast("Upgrade", { description: "Plans & billing coming soon" })}><Sparkles />Upgrade plan</DropdownItem>
        <DropdownSeparator />
        <DropdownItem onSelect={() => navigate("/login")}><LogOut />Log out</DropdownItem>
      </DropdownContent>
    </Dropdown>
  );
}

/* --------------------------------- Sidebar -------------------------------- */
export function Sidebar({ mobile, onNavigate }: { mobile?: boolean; onNavigate?: () => void }) {
  const { sidebarCollapsed, setSidebarCollapsed, setCommandOpen, conversations, mcpServers, projects, files, skills } = useStore();
  const collapsed = !mobile && sidebarCollapsed;
  const id = useMatch("/chat/:id")?.params.id;
  const navigate = useNavigate();
  const [recentsOpen, setRecentsOpen] = useState(true);

  const visible = useMemo(() => conversations.filter((c) => !c.archived), [conversations]);
  const pinned = visible.filter((c) => c.pinned);
  const groups = groupByDate(visible.filter((c) => !c.pinned).sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt)));
  const mcpFailing = mcpServers.some((m) => m.enabled && m.status === "error");
  const go = (path: string) => { navigate(path); onNavigate?.(); };
  const location = useLocation();
  const codeWorkspace = location.pathname === "/chat" && new URLSearchParams(location.search).get("tool") === "code";
  const chatWorkspace = (location.pathname === "/chat" || location.pathname.startsWith("/chat/")) && !codeWorkspace;

  return (
    <aside className={cn("flex h-full flex-col bg-subtle", !mobile && "border-r", collapsed ? "w-[56px] items-center" : mobile ? "w-full" : "w-[264px]")} aria-label="Primary">
      {/* header */}
      <div className={cn("flex h-12 w-full shrink-0 items-center gap-2 px-3", collapsed && "justify-center px-0")}>
        {!collapsed && (
          <NavLink to="/chat" onClick={onNavigate} className="flex items-center gap-2 rounded-md px-0.5">
            <TeynexMark />
            <span className="text-[13px] font-bold tracking-[0.14em]">TEYNEX</span>
          </NavLink>
        )}
        {!mobile && (
          <IconButton label={collapsed ? "Expand sidebar (Ctrl+B)" : "Collapse sidebar (Ctrl+B)"} className={cn(!collapsed && "ml-auto")} onClick={() => setSidebarCollapsed(!collapsed)}>
            {collapsed ? <PanelLeft /> : <PanelLeftClose />}
          </IconButton>
        )}
      </div>

      {/* primary actions */}
      <div className={cn("w-full space-y-1 px-2 pb-1", collapsed && "flex flex-col items-center px-0")}>
        {collapsed ? (
          <NavItem icon={<SquarePen />} label="New chat" collapsed onClick={() => go("/chat")} />
        ) : (
          <button onClick={() => go("/chat")}
            className="flex h-10 w-full items-center gap-2.5 rounded-lg px-2 text-[14px] font-medium transition-colors hover:bg-muted active:bg-muted md:h-8 md:text-[13px]">
            <SquarePen className="size-4" />New chat
          </button>
        )}
        <NavItem icon={<Search />} label="Search" collapsed={collapsed} onClick={() => { setCommandOpen(true); onNavigate?.(); }}
          shortcut={<span className="flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 touch:hidden"><Kbd>Ctrl</Kbd><Kbd>K</Kbd></span>} />
      </div>

      {/* workspace nav */}
      <nav className={cn("w-full space-y-0.5 px-2 pt-1", collapsed && "flex flex-col items-center px-0")} aria-label="Workspace">
        {!collapsed && <p className="px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/65">Workspace</p>}
        <NavItem to="/chat" icon={<MessageSquare />} label="Chat" collapsed={collapsed} onClick={onNavigate} activeOverride={chatWorkspace} />
        <NavItem to="/chat?tool=code" icon={<Code2 />} label="Code" collapsed={collapsed} onClick={onNavigate} activeOverride={codeWorkspace} />
        <NavItem to="/projects" icon={<FolderKanban />} label="Projects" collapsed={collapsed} onClick={onNavigate} shortcut={<Count n={projects.length} />} />
        <NavItem to="/design" icon={<Palette />} label="Design" collapsed={collapsed} onClick={onNavigate} />
        <NavItem to="/files" icon={<Files />} label="Files" collapsed={collapsed} onClick={onNavigate} shortcut={<Count n={files.length} />} />
        <NavItem to="/skills" icon={<Blocks />} label="Skills" collapsed={collapsed} onClick={onNavigate} shortcut={<Count n={skills.filter((k) => k.enabled).length} />} />
        <NavItem to="/connections" icon={<Plug />} label="Connections" collapsed={collapsed} onClick={onNavigate}
          badge={mcpFailing ? <span className="size-1.5 rounded-full bg-danger" aria-label="A connection is failing" /> : undefined} />
      </nav>

      {/* recents */}
      {collapsed ? (
        <div className="flex-1" />
      ) : (
        <div className="scroll-thin mt-3 min-h-0 w-full flex-1 overflow-y-auto overflow-x-hidden px-2 pb-2">
          <button onClick={() => setRecentsOpen(!recentsOpen)} aria-expanded={recentsOpen}
            className="group flex h-7 w-full items-center gap-1 px-2 text-[11px] font-medium text-muted-foreground/80 hover:text-foreground">
            Recents
            <ChevronDown className={cn("size-3 opacity-0 transition-all group-hover:opacity-100 touch:opacity-100", !recentsOpen && "-rotate-90 opacity-100")} />
            <span className="ml-auto tabular-nums opacity-70">{visible.length}</span>
          </button>
          {recentsOpen && (
            visible.length === 0 ? (
              <div className="mx-1 mt-1 rounded-lg border border-dashed px-3 py-5 text-center text-xs text-muted-foreground">
                <MessageSquare className="mx-auto mb-2 size-4" />
                No conversations yet
                <button onClick={() => go("/chat")} className="mt-2 block w-full font-medium text-foreground hover:underline">Start new chat</button>
              </div>
            ) : (
              <div className="animate-fade-in space-y-3">
                {pinned.length > 0 && (
                  <div>
                    <p className="flex items-center gap-1 px-2.5 pb-0.5 text-[11px] text-muted-foreground/70"><Pin className="size-3" />Pinned</p>
                    {pinned.map((c) => <ConversationItem key={c.id} c={c} active={c.id === id} onNavigate={onNavigate} />)}
                  </div>
                )}
                {groups.map(([label, items]) => (
                  <div key={label}>
                    <p className="px-2.5 pb-0.5 text-[11px] text-muted-foreground/70">{label}</p>
                    {items.map((c) => <ConversationItem key={c.id} c={c} active={c.id === id} onNavigate={onNavigate} />)}
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      )}

      {/* account */}
      <div className={cn("w-full shrink-0 border-t p-2", collapsed && "flex justify-center px-0")}>
        <UserMenu collapsed={collapsed} />
      </div>
    </aside>
  );
}
