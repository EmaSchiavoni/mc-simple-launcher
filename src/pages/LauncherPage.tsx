import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Heart, Bug, Sun, Moon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useLauncherStore } from "@/store/launcher-store";
import { useTheme } from "@/hooks/use-theme";
import { useSettings } from "@/hooks/use-settings";
import { ActionBar } from "@/components/layout/ActionBar";
import { DebugPanel } from "@/components/layout/DebugPanel";
import { ReportBugModal } from "@/components/modals/ReportBugModal";
import { JavaPathCard } from "@/components/settings/JavaPathCard";
import { GameDirCard } from "@/components/settings/GameDirCard";
import { VersionCard } from "@/components/settings/VersionCard";
import { ProfileCard } from "@/components/settings/ProfileCard";
import { MemoryCard } from "@/components/settings/MemoryCard";
import { openUrl } from "@/lib/backend";
import iconSrc from "@/assets/img/icon.svg";
import bannerSrc from "@/assets/img/banners/0-hq.webp";
import bannerBlur from "@/assets/img/banners/0-lq.webp";

const DONATION_URL = "https://schiavoni.dev/donacion/mc-simple-launcher";

export function LauncherPage() {
  useSettings();
  useTheme();
  const { t } = useTranslation();

  const error = useLauncherStore((s) => s.error);
  const setError = useLauncherStore((s) => s.setError);
  const theme = useLauncherStore((s) => s.theme);
  const setTheme = useLauncherStore((s) => s.setTheme);

  const [showDebug, setShowDebug] = useState(false);
  const [showBugReport, setShowBugReport] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [scrollY, setScrollY] = useState(0);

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

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > window.innerHeight - 80);
      setScrollY(y);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
  const isDark = theme === "dark" || (theme === "system" && mediaQuery.matches);

  return (
    <div className="relative min-h-screen text-foreground">
      <div
        className="fixed -inset-32 -z-10 bg-cover bg-center opacity-[0.08]"
        style={{
          backgroundImage: `url(${bannerBlur})`,
          filter: "blur(27px)",
          opacity: .15,
        }}
      />
      <header className={`fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 py-4 transition-colors duration-300 ${scrolled ? "bg-background/70 backdrop-blur-md" : ""}`}>
        <img
          src={iconSrc}
          alt={t("app.title")}
          className="h-10 w-10 transition-all duration-300"
          style={{
            filter: isDark
              ? "invert(1) drop-shadow(0 0 14px rgba(0,0,0,0.9))"
              : "drop-shadow(0 0 14px rgba(255,255,255,0.9))",
          }}
        />
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            className={`gap-2 ${scrolled ? "text-muted-foreground hover:text-foreground hover:bg-accent" : "text-white/80 hover:text-white hover:bg-white/10"}`}
            onClick={() => openUrl(DONATION_URL)}
          >
            <Heart className="h-5 w-5" />
            <span className="text-sm">{t("nav.donate")}</span>
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className={`${scrolled ? "text-muted-foreground hover:text-foreground hover:bg-accent" : "text-white/80 hover:text-white hover:bg-white/10"}`}
                onClick={() => setShowBugReport(true)}
              >
                <Bug className="h-5 w-5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t("app.reportBug")}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className={`${scrolled ? "text-muted-foreground hover:text-foreground hover:bg-accent" : "text-white/80 hover:text-white hover:bg-white/10"}`}
                onClick={() => setTheme(isDark ? "light" : "dark")}
              >
                {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t("nav.toggleTheme")}</TooltipContent>
          </Tooltip>
        </div>
      </header>

      <section className="relative h-screen overflow-hidden">
        <img
          src={bannerSrc}
          alt=""
          className="absolute inset-0 w-full h-full object-cover will-change-transform"
          style={{ transform: `translateY(${scrollY * 0.55}px)` }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60" />
        <ActionBar />
      </section>

      <section
        id="settings"
        className="relative min-h-screen pt-12 pb-20 overflow-x-hidden"
      >
        <div className="mx-auto w-full px-6">
          {error && (
            <div className="flex items-center gap-2 rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive fade-in mb-6">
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="col-span-full">
              <ProfileCard />
            </div>
            <JavaPathCard />
            <GameDirCard />
            <VersionCard />
            <MemoryCard />
          </div>
        </div>
      </section>

      <ReportBugModal open={showBugReport} onOpenChange={setShowBugReport} />
      <DebugPanel open={showDebug} onClose={() => setShowDebug(false)} />
    </div>
  );
}
