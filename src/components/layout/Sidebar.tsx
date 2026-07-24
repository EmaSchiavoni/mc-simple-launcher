import { useTranslation } from "react-i18next";
import { Binary, Folder, Package, User, Gauge, Play, Heart, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

const navItems = [
  { icon: Binary, labelKey: "nav.java" as const, href: "#java" },
  { icon: Folder, labelKey: "nav.gameDir" as const, href: "#game-dir" },
  { icon: Package, labelKey: "nav.version" as const, href: "#version" },
  { icon: User, labelKey: "nav.profile" as const, href: "#profile" },
  { icon: Gauge, labelKey: "nav.memory" as const, href: "#memory" },
  { icon: Play, labelKey: "nav.launch" as const, href: "#launch" },
];

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const { t } = useTranslation();

  return (
    <aside className={`fixed left-0 top-0 z-40 flex h-screen flex-col border-r bg-sidebar text-sidebar-foreground transition-all duration-300 ${collapsed ? 'w-16' : 'w-64'}`}>
      <div className="flex h-14 items-center justify-between px-3">
        {!collapsed && (
          <span className="font-bold text-lg tracking-tight px-2 truncate">
            {t("app.title")}
          </span>
        )}
        <Button variant="ghost" size="icon" onClick={onToggle} className="shrink-0">
          {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
        </Button>
      </div>

      <Separator />

      <nav className="flex-1 space-y-1 px-2 py-4">
        {navItems.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="flex items-center justify-center gap-3 rounded-md px-2 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
            title={collapsed ? t(item.labelKey) : undefined}
          >
            <item.icon className="h-5 w-5 shrink-0" />
            {!collapsed && <span className="truncate flex-1">{t(item.labelKey)}</span>}
          </a>
        ))}
      </nav>

      <Separator />

      <div className="px-2 py-3 space-y-1">
        <ThemeToggle collapsed={collapsed} />
        <a
          href="https://schiavoni.dev/donacion/mc-simple-launcher"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 rounded-md px-2 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
          title={collapsed ? t("nav.donate") : undefined}
        >
          <Heart className="h-5 w-5 shrink-0 text-red-500" />
          {!collapsed && <span className="truncate">{t("nav.donate")}</span>}
        </a>
      </div>
    </aside>
  );
}