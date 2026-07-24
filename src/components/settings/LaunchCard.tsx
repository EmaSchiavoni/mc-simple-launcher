import { useTranslation } from "react-i18next";
import { Play, Loader2 } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLauncherStore } from "@/store/launcher-store";

export function LaunchCard() {
  const { t } = useTranslation();
  const javaPath = useLauncherStore((s) => s.javaPath);
  const gameDir = useLauncherStore((s) => s.gameDir);
  const selectedVersion = useLauncherStore((s) => s.selectedVersion);
  const isLaunching = useLauncherStore((s) => s.isLaunching);
  const launch = useLauncherStore((s) => s.launch);

  const canLaunch = !!(javaPath && gameDir && selectedVersion && !isLaunching);

  const getDisabledReason = () => {
    if (!javaPath) return t("common.noJava");
    if (!gameDir) return t("common.noGameDir");
    if (!selectedVersion) return t("common.noVersion");
    return null;
  };

  const disabledReason = getDisabledReason();

  return (
    <Card id="launch">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Play className="h-5 w-5" />
          {t("card.launch.title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <Button
          size="lg"
          className="w-full h-12 text-lg font-semibold"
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
        {!canLaunch && disabledReason && (
          <p className="text-xs text-muted-foreground text-center">
            {disabledReason}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
