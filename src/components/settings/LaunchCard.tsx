import { useTranslation } from "react-i18next";
import { Play, Loader2, Terminal, X } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLauncherStore } from "@/store/launcher-store";
import { ScrollArea } from "@/components/ui/scroll-area";

export function LaunchCard() {
  const { t } = useTranslation();
  const javaPath = useLauncherStore((s) => s.javaPath);
  const gameDir = useLauncherStore((s) => s.gameDir);
  const selectedVersion = useLauncherStore((s) => s.selectedVersion);
  const isLaunching = useLauncherStore((s) => s.isLaunching);
  const launch = useLauncherStore((s) => s.launch);
  const lastCommand = useLauncherStore((s) => s.lastCommand);
  const lastLaunchResult = useLauncherStore((s) => s.lastLaunchResult);
  const debugLogEntries = useLauncherStore((s) => s.debugLogEntries);
  const clearDebugLog = useLauncherStore((s) => s.clearDebugLog);

  const canLaunch = !!(javaPath && gameDir && selectedVersion && !isLaunching);

  const getDisabledReason = () => {
    if (!javaPath) return t("common.noJava");
    if (!gameDir) return t("common.noGameDir");
    if (!selectedVersion) return t("common.noVersion");
    return null;
  };

  const disabledReason = getDisabledReason();

  const hasOutput = lastCommand || lastLaunchResult || debugLogEntries.length > 0;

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
        {hasOutput && (
          <div className="border rounded-lg bg-muted/50 p-3 space-y-2 max-h-96">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                {t("card.launch.debugOutput")}
              </span>
              <Button variant="ghost" size="icon" onClick={clearDebugLog} className="h-6 w-6">
                <X className="h-3 w-3" />
              </Button>
            </div>
            {lastCommand && (
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Terminal className="h-3 w-3" />
                  <span>{t("card.launch.command")}</span>
                </div>
                <pre className="text-xs bg-background p-2 rounded overflow-x-auto whitespace-pre-wrap font-mono">
                  {lastCommand}
                </pre>
              </div>
            )}
            {lastLaunchResult && (
              <div className="space-y-1 border-t pt-2">
                {lastLaunchResult.stdout && (
                  <div className="text-xs text-green-600 dark:text-green-400">
                    <strong>{t("card.launch.stdout")}:</strong>
                    <pre className="mt-1 whitespace-pre-wrap font-mono">{lastLaunchResult.stdout}</pre>
                  </div>
                )}
                {lastLaunchResult.stderr && (
                  <div className="text-xs text-red-600 dark:text-red-400">
                    <strong>{t("card.launch.stderr")}:</strong>
                    <pre className="mt-1 whitespace-pre-wrap font-mono">{lastLaunchResult.stderr}</pre>
                  </div>
                )}
                {!lastLaunchResult.stdout && !lastLaunchResult.stderr && (
                  <div className="text-xs text-muted-foreground">
                    {t("card.launch.noOutput")}
                  </div>
                )}
              </div>
            )}
            {debugLogEntries.length > 0 && (
              <div className="space-y-1 border-t pt-2">
                <ScrollArea className="h-64">
                  <div className="text-xs font-mono space-y-0.5">
                    {debugLogEntries.map((entry, i) => (
                      <div key={i} className="text-muted-foreground">
                        {entry}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
