import { useRef, type ReactNode } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { Menu, SquarePen } from "lucide-react";
import { useStore } from "@/lib/store";
import { Drawer } from "@/components/ui/overlay";
import { IconButton } from "@/components/ui/primitives";
import { Sidebar } from "./Sidebar";
import { cn } from "@/utils/cn";
import { useIsMobile, useVisualViewportHeight } from "@/lib/useMediaQuery";
import { haptic } from "@/lib/device";

export function MobileMenuButton() {
  const { setMobileNavOpen } = useStore();
  return <IconButton label="Open menu" className="size-10 md:hidden [&_svg]:size-5" onClick={() => { haptic(); setMobileNavOpen(true); }} tooltip={false}><Menu /></IconButton>;
}

const TITLES: Record<string, string> = {
  code: "Code", projects: "Projects", files: "Files", skills: "Skills", connections: "Connections", usage: "Usage", settings: "Settings", help: "Help",
};

/**
 * Swipe right to open the drawer (ChatGPT / Claude / Gemini apps). Ignored when the gesture starts in
 * something that scrolls sideways (code, tables, chip rows), in a text field, or inside an open sheet.
 */
function useSwipeToOpen(open: () => void, enabled: boolean) {
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  return enabled ? {
    onTouchStart: (e: React.TouchEvent) => {
      const t = e.touches[0];
      const target = e.target as HTMLElement;
      if (e.touches.length !== 1 || t.clientX > window.innerWidth * 0.45) { start.current = null; return; }
      for (let el: HTMLElement | null = target; el && el !== e.currentTarget; el = el.parentElement) {
        if (el.matches("input, textarea, [contenteditable], .cm-editor, [role=dialog], [data-vaul-drawer]")) { start.current = null; return; }
        const ox = getComputedStyle(el).overflowX;
        if ((ox === "auto" || ox === "scroll") && el.scrollWidth > el.clientWidth + 2) { start.current = null; return; }
      }
      start.current = { x: t.clientX, y: t.clientY, t: Date.now() };
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const s = start.current; start.current = null;
      if (!s) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - s.x, dy = Math.abs(t.clientY - s.y);
      if (dx > 70 && dy < dx * 0.5 && Date.now() - s.t < 600 && !window.getSelection()?.toString()) { haptic(); open(); }
    },
  } : {};
}

export function AppShell() {
  useVisualViewportHeight();
  const { mobileNavOpen, setMobileNavOpen } = useStore();
  const isMobile = useIsMobile();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const ownHeader = pathname.startsWith("/chat") || pathname.startsWith("/design") || pathname === "/code";
  const section = pathname.split("/")[1] || "chat";
  const swipe = useSwipeToOpen(() => setMobileNavOpen(true), isMobile && !mobileNavOpen);

  return (
    <div className="flex h-[var(--app-height,100dvh)] w-full overflow-hidden pt-[env(safe-area-inset-top)]">
      <div className="hidden md:block"><Sidebar /></div>
      <Drawer open={mobileNavOpen} onOpenChange={setMobileNavOpen} title="Navigation">
        <Sidebar mobile onNavigate={() => setMobileNavOpen(false)} />
      </Drawer>
      {/* Phones use drawer navigation only — no bottom tab bar (ChatGPT, Claude and Gemini apps). */}
      <main className="flex min-w-0 flex-1 flex-col" {...swipe}>
        {!ownHeader && (
          <header className="relative flex h-14 shrink-0 items-center border-b px-1.5 md:hidden">
            <MobileMenuButton />
            <p className="absolute left-1/2 max-w-[55%] -translate-x-1/2 truncate text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">{TITLES[section] ?? section[0]?.toUpperCase() + section.slice(1)}</p>
            <IconButton label="New chat" className="ml-auto size-10 [&_svg]:size-5" onClick={() => { haptic(); navigate("/chat"); }} tooltip={false}><SquarePen /></IconButton>
          </header>
        )}
        <div key={section} className="min-h-0 flex-1 animate-fade-in">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

export function Page({ children, className, wide }: { children: ReactNode; className?: string; wide?: boolean }) {
  return (
    <div className="scroll-thin h-full overflow-y-auto overflow-x-hidden">
      <div className={cn("mx-auto w-full space-y-7 px-4 pb-10 pt-6 md:px-8 md:pt-10", wide ? "max-w-7xl" : "max-w-5xl", className)}>{children}</div>
    </div>
  );
}
