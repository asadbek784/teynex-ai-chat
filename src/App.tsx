import { lazy, Suspense, type ReactNode } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { StoreProvider, useStore } from "@/lib/store";
import { useIsMobile } from "@/lib/useMediaQuery";
import { TooltipProvider, Skeleton } from "@/components/ui/primitives";
import { AppShell } from "@/components/layout/AppShell";
import { CommandPalette } from "@/components/layout/CommandPalette";
import ChatPage from "@/pages/ChatPage";
import { ProjectsPage, ProjectDetailPage } from "@/pages/ProjectsPage";
import { FilesPage, UserUsagePage, HelpPage, ConnectionsPage, SkillsPage } from "@/pages/WorkspacePages";
import SettingsPage from "@/pages/SettingsPage";
import { LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordPage, ErrorPage } from "@/pages/AuthPages";
import { AdminLayout, AdminFallback } from "@/components/admin/AdminLayout";

// Lazy-loaded heavy areas: Design editor and admin (charts, tables, advanced dialogs)
const DesignPage = lazy(() => import("@/pages/DesignPage"));
const CodePage = lazy(() => import("@/pages/CodePage"));
const analytics = () => import("@/pages/admin/AdminAnalytics");
const modelsMod = () => import("@/pages/admin/AdminModels");
const config = () => import("@/pages/admin/AdminConfig");
const AdminDashboard = lazy(() => analytics().then((m) => ({ default: m.AdminDashboard })));
const AdminUsage = lazy(() => analytics().then((m) => ({ default: m.AdminUsage })));
const AdminUsers = lazy(() => analytics().then((m) => ({ default: m.AdminUsers })));
const AdminLogs = lazy(() => analytics().then((m) => ({ default: m.AdminLogs })));
const AdminModels = lazy(() => modelsMod().then((m) => ({ default: m.AdminModels })));
const AdminModelDetail = lazy(() => modelsMod().then((m) => ({ default: m.AdminModelDetail })));
const AdminProviders = lazy(() => modelsMod().then((m) => ({ default: m.AdminProviders })));
const AdminDesign = lazy(() => config().then((m) => ({ default: m.AdminDesign })));
const AdminWebSearch = lazy(() => config().then((m) => ({ default: m.AdminWebSearch })));
const AdminSystem = lazy(() => config().then((m) => ({ default: m.AdminSystem })));
const AdminSettings = lazy(() => config().then((m) => ({ default: m.AdminSettings })));
const AdminComponents = lazy(() => config().then((m) => ({ default: m.AdminComponents })));
const AdminMcp = lazy(() => config().then((m) => ({ default: m.AdminMcp })));
const AdminSkills = lazy(() => config().then((m) => ({ default: m.AdminSkills })));

const DesignFallback = () => (
  <div className="grid h-full gap-0 lg:grid-cols-[280px_1fr_260px]" aria-label="Loading design workspace">
    <div className="hidden space-y-3 border-r p-3 lg:block"><Skeleton className="h-28" /><Skeleton className="h-8" /><Skeleton className="h-40" /></div>
    <div className="p-6"><Skeleton className="h-full min-h-[400px]" /></div>
    <div className="hidden space-y-3 border-l p-3 lg:block"><Skeleton className="h-40" /><Skeleton className="h-32" /></div>
  </div>
);
const S = ({ children }: { children: ReactNode }) => <Suspense fallback={<AdminFallback />}>{children}</Suspense>;

function Toasts() {
  const { resolvedTheme } = useStore();
  const isMobile = useIsMobile();
  return (
    <Toaster
      // Phones: top, so toasts never cover the bottom-pinned input.
      theme={resolvedTheme} position={isMobile ? "top-center" : "bottom-right"} closeButton={!isMobile} offset={isMobile ? 12 : undefined}
      toastOptions={{ classNames: { toast: "!rounded-xl !border !border-border !bg-popover !text-foreground !shadow-lg !text-[13px]", description: "!text-muted-foreground !text-xs" } }}
    />
  );
}

export default function App() {
  return (
    <StoreProvider>
      <TooltipProvider delayDuration={300}>
        <HashRouter>
          <CommandPalette />
          <Routes>
            <Route path="/" element={<Navigate to="/chat" replace />} />
            <Route element={<AppShell />}>
              <Route path="/chat" element={<ChatPage />} />
              <Route path="/chat/:id" element={<ChatPage />} />
              <Route path="/code" element={<S><CodePage /></S>} />
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/projects/:id" element={<ProjectDetailPage />} />
              <Route path="/design" element={<Suspense fallback={<DesignFallback />}><DesignPage /></Suspense>} />
              <Route path="/files" element={<FilesPage />} />
              <Route path="/skills" element={<SkillsPage />} />
              <Route path="/connections" element={<ConnectionsPage />} />
              <Route path="/usage" element={<UserUsagePage />} />
              <Route path="/help" element={<HelpPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/settings/:section" element={<SettingsPage />} />
            </Route>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<S><AdminDashboard /></S>} />
              <Route path="models" element={<S><AdminModels /></S>} />
              <Route path="models/:model" element={<S><AdminModelDetail /></S>} />
              <Route path="providers" element={<S><AdminProviders /></S>} />
              <Route path="mcp" element={<S><AdminMcp /></S>} />
              <Route path="skills" element={<S><AdminSkills /></S>} />
              <Route path="usage" element={<S><AdminUsage /></S>} />
              <Route path="users" element={<S><AdminUsers /></S>} />
              <Route path="design" element={<S><AdminDesign /></S>} />
              <Route path="web-search" element={<S><AdminWebSearch /></S>} />
              <Route path="system" element={<S><AdminSystem /></S>} />
              <Route path="logs" element={<S><AdminLogs /></S>} />
              <Route path="settings" element={<S><AdminSettings /></S>} />
              <Route path="settings/:section" element={<S><AdminSettings /></S>} />
              <Route path="components" element={<S><AdminComponents /></S>} />
            </Route>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/403" element={<ErrorPage kind="403" />} />
            <Route path="/500" element={<ErrorPage kind="500" />} />
            <Route path="/network-error" element={<ErrorPage kind="network" />} />
            <Route path="/api-error" element={<ErrorPage kind="api" />} />
            <Route path="*" element={<ErrorPage kind="404" />} />
          </Routes>
          <Toasts />
        </HashRouter>
      </TooltipProvider>
    </StoreProvider>
  );
}
