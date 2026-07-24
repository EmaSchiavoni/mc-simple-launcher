import { useTranslation } from "react-i18next";
import { Moon, Sun } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useTheme } from "@/hooks/use-theme";
import { Label } from "@/components/ui/label";

interface ThemeToggleProps {
  collapsed?: boolean;
}

export function ThemeToggle({ collapsed }: ThemeToggleProps) {
  const { t } = useTranslation();
  const { setTheme, isDark } = useTheme();

  const handleToggle = (checked: boolean) => {
    setTheme(checked ? "dark" : "light");
  };

  if (collapsed) {
    return (
      <div className="flex items-center justify-center py-2 transition-colors hover:bg-accent rounded-md">
        <Switch
          id="theme-switch"
          checked={isDark}
          onCheckedChange={handleToggle}
        />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 px-2 py-2 rounded-md transition-colors hover:bg-accent">
      <Switch
        id="theme-switch"
        checked={isDark}
        onCheckedChange={handleToggle}
      />
      <Label htmlFor="theme-switch" className="flex items-center gap-2 text-sm font-medium cursor-pointer flex-1">
        {isDark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        {t("nav.toggleTheme")}
      </Label>
    </div>
  );
}