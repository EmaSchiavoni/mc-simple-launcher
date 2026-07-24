import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { X } from "lucide-react";
import { Sidebar } from "@/components/layout/Sidebar";
import { MainContent } from "@/components/layout/MainContent";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { useLauncherStore } from "@/store/launcher-store";
import { DebugPanel } from "@/components/layout/DebugPanel";

export function Layout() {
  const error = useLauncherStore((s) => s.error);
  const setError = useLauncherStore((s) => s.setError);
  // DEBUG: remove after launch issues are fixed
  const [showDebug, setShowDebug] = useState(false);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 6000);
      return () => clearTimeout(timer);
    }
  }, [error, setError]);

  // DEBUG: Ctrl+D toggles debug panel — remove after launch issues are fixed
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
        <Sidebar />
        <MainContent>
          {error && (
            <div className="fade-in flex items-center gap-2 rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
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
        <DebugPanel open={showDebug} onClose={() => setShowDebug(false)} />
      </div>
    </TooltipProvider>
  );
}
