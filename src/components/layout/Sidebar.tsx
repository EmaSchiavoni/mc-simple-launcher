import { useTranslation } from "react-i18next";
import { Binary, Folder, Package, User, Gauge, Play, Heart } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { ThemeToggle } from "@/components/ThemeToggle";

const navItems = [
  { icon: Binary, labelKey: "nav.java" as const, href: "#java" },
  { icon: Folder, labelKey: "nav.gameDir" as const, href: "#game-dir" },
  { icon: Package, labelKey: "nav.version" as const, href: "#version" },
  { icon: User, labelKey: "nav.profile" as const, href: "#profile" },
  { icon: Gauge, labelKey: "nav.memory" as const, href: "#memory" },
  { icon: Play, labelKey: "nav.launch" as const, href: "#launch" },
];

export function Sidebar() {
  const { t } = useTranslation();

  return (
    <aside className="fixed left-0 top-0 z-40 flex h-screen w-64 flex-col border-r bg-sidebar text-sidebar-foreground">
      <div className="flex h-14 items-center px-6 font-bold text-lg tracking-tight">
        {t("app.title")}
      </div>

      <Separator />

      <nav className="flex-1 space-y-1 px-3 py-4">
        {navItems.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            <item.icon className="h-5 w-5 shrink-0" />
            {t(item.labelKey)}
          </a>
        ))}
      </nav>

      <Separator />

      <div className="space-y-1 px-3 py-4">
        <a
          href="https://schiavoni.dev/donacion/mc-simple-launcher"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          <Heart className="h-5 w-5 shrink-0 text-red-500" />
          {t("nav.donate")}
        </a>
        <ThemeToggle />
      </div>
    </aside>
  );
}
