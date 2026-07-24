import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { Play, Loader2, X } from "lucide-react";
import { Sidebar } from "@/components/layout/Sidebar";
import { MainContent } from "@/components/layout/MainContent";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { useLauncherStore } from "@/store/launcher-store";
import { DebugPanel } from "@/components/layout/DebugPanel";
import { useTranslation } from "react-i18next";
import { useSettings } from "@/hooks/use-settings";

export function Layout() {
  useSettings();
  const { t } = useTranslation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem("sidebarCollapsed") === "true"
  );
  const error = useLauncherStore((s) => s.error);
  const setError = useLauncherStore((s) => s.setError);
  const javaPath = useLauncherStore((s) => s.javaPath);
  const gameDir = useLauncherStore((s) => s.gameDir);
  const selectedVersion = useLauncherStore((s) => s.selectedVersion);
  const username = useLauncherStore((s) => s.username);
  const isLaunching = useLauncherStore((s) => s.isLaunching);
  const launch = useLauncherStore((s) => s.launch);
  const [showDebug, setShowDebug] = useState(false);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("sidebarCollapsed", String(next));
      return next;
    });
  };

  const canLaunch = !!(javaPath && gameDir && selectedVersion && username && !isLaunching);

  const getDisabledReason = () => {
    if (!javaPath) return t("common.noJava");
    if (!gameDir) return t("common.noGameDir");
    if (!selectedVersion) return t("common.noVersion");
    if (!username) return "Username is required";
    return null;
  };

  const disabledReason = getDisabledReason();

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === "d") {
        e.preventDefault();
        setShowDebug((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <TooltipProvider>
      <div className="flex min-h-screen bg-background text-foreground">
        <Sidebar collapsed={sidebarCollapsed} onToggle={toggleSidebar} />
        <MainContent collapsed={sidebarCollapsed}>
          {error && (
            <div className="mb-6 fade-in flex items-center gap-2 rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              <span className="flex-1">{error}</span>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 shrink-0"
                onClick={() => setError(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          )}
          <Outlet />
        </MainContent>
        <div className={`fixed bottom-0 right-0 z-50 border-t border-border bg-card shadow-lg transition-all duration-300 ${sidebarCollapsed ? 'left-16' : 'left-64'}`}>
          <div className="mx-auto flex items-center justify-between px-6 py-3">
            <div className="flex items-center gap-4 text-sm">
              {disabledReason && (
                <span className="text-muted-foreground">{disabledReason}</span>
              )}
            </div>
            <Button
              size="lg"
              className="h-12 px-8 text-lg font-semibold cursor-pointer scale-100 hover:scale-105 transition-transform"
              onClick={launch}
              disabled={!canLaunch}
            >
              {isLaunching ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Play className="h-5 w-5" />
              )}
              {isLaunching ? t("common.launching") : t("card.launch.play")}
            </Button>
          </div>
        </div>
        <DebugPanel open={showDebug} onClose={() => setShowDebug(false)} />
      </div>
    </TooltipProvider>
  );
}
