import { Suspense, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Boxes, Server, BarChart3, Users, Palette, Globe, Cpu, ScrollText, Settings, Component, ArrowLeft, Menu, Search, Bell, Shield, Plug, Blocks,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { TeynexMark } from "@/lib/format";
import { Drawer } from "@/components/ui/overlay";
import { Badge, IconButton, Kbd, Skeleton } from "@/components/ui/primitives";
import { UserMenu } from "@/components/layout/Sidebar";
import { cn } from "@/utils/cn";

const NAV = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/models", label: "Models", icon: Boxes },
  { to: "/admin/providers", label: "Providers", icon: Server },
  { to: "/admin/mcp", label: "Connections", icon: Plug },
  { to: "/admin/skills", label: "Skills", icon: Blocks },
  { to: "/admin/usage", label: "Usage", icon: BarChart3 },
  { to: "/admin/users", label: "Users", icon: Users },
  { to: "/admin/design", label: "Design", icon: Palette },
  { to: "/admin/web-search", label: "Web Search", icon: Globe },
  { to: "/admin/system", label: "System", icon: Cpu },
  { to: "/admin/logs", label: "Logs", icon: ScrollText },
  { to: "/admin/settings", label: "Settings", icon: Settings },
];

function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  const { models } = useStore();
  const failed = models.flatMap((m) => m.apis).filter((a) => a.enabled && a.status === "down").length;
  return (
    <div className="flex h-full flex-col bg-subtle">
      <div className="flex h-12 items-center gap-2 px-3">
        <TeynexMark /><span className="text-[13px] font-bold tracking-[0.14em]">TEYNEX</span>
        <Badge tone="outline" className="ml-1"><Shield className="size-2.5" />Admin</Badge>
      </div>
      <nav className="scroll-thin flex-1 space-y-0.5 overflow-y-auto px-2 py-2" aria-label="Admin navigation">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} onClick={onNavigate}
            className={({ isActive }) => cn("flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] font-medium transition-colors", isActive ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>
            <n.icon className="size-4" />{n.label}
            {n.label === "Providers" && failed > 0 && <Badge tone="danger" className="ml-auto h-4 px-1 text-[10px]">{failed}</Badge>}
          </NavLink>
        ))}
        <p className="px-2 pb-1 pt-4 text-[11px] font-medium text-muted-foreground/80">Development</p>
        <NavLink to="/admin/components" onClick={onNavigate} className={({ isActive }) => cn("flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] font-medium", isActive ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>
          <Component className="size-4" />Components
        </NavLink>
      </nav>
      <div className="space-y-1 border-t p-2">
        <NavLink to="/chat" onClick={onNavigate} className="flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] font-medium text-muted-foreground hover:bg-muted/60 hover:text-foreground"><ArrowLeft className="size-4" />Back to workspace</NavLink>
        <UserMenu />
      </div>
    </div>
  );
}

export function AdminFallback() {
  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 md:p-6" aria-label="Loading">
      <Skeleton className="h-7 w-48" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
      <Skeleton className="h-72" />
    </div>
  );
}

export function AdminLayout() {
  const [open, setOpen] = useState(false);
  const { setCommandOpen } = useStore();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const crumbs = pathname.split("/").filter(Boolean);
  return (
    <div className="flex h-[var(--app-height,100dvh)] overflow-hidden pt-[env(safe-area-inset-top)]">
      <aside className="hidden w-[232px] shrink-0 border-r md:block"><AdminNav /></aside>
      <Drawer open={open} onOpenChange={setOpen} title="Admin navigation"><AdminNav onNavigate={() => setOpen(false)} /></Drawer>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-3 md:px-5">
          <IconButton label="Open menu" className="md:hidden" onClick={() => setOpen(true)} tooltip={false}><Menu /></IconButton>
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px]">
            {crumbs.map((c, i) => (
              <span key={i} className="flex min-w-0 items-center gap-1.5">
                {i > 0 && <span className="text-muted-foreground/50">/</span>}
                <button onClick={() => navigate("/" + crumbs.slice(0, i + 1).join("/"))} className={cn("truncate capitalize", i === crumbs.length - 1 ? "font-medium" : "text-muted-foreground hover:text-foreground")}>{c.replace(/-/g, " ")}</button>
              </span>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <button onClick={() => setCommandOpen(true)} className="hidden h-8 items-center gap-2 rounded-md border bg-subtle px-2.5 text-xs text-muted-foreground hover:text-foreground sm:flex"><Search className="size-3.5" />Search…<Kbd>Ctrl K</Kbd></button>
            <IconButton label="Notifications" onClick={() => navigate("/admin/logs")}><span className="relative"><Bell /><span className="absolute -right-0.5 -top-0.5 size-1.5 rounded-full bg-danger" /></span></IconButton>
          </div>
        </header>
        <main className="scroll-thin min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
          <Suspense fallback={<AdminFallback />}>
            <div key={pathname} className="animate-fade-in"><Outlet /></div>
          </Suspense>
        </main>
      </div>
    </div>
  );
}

export function AdminPage({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-7xl space-y-7 px-4 pb-10 pt-6 md:px-8 md:pt-8", className)}>{children}</div>;
}
