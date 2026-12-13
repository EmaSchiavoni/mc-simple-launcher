import { useTranslation } from "react-i18next";
import { Folder, Info, ExternalLink, FolderOpen } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useLauncherStore } from "@/store/launcher-store";
import { openGameDir, pickDirectory } from "@/lib/backend";

export function GameDirCard() {
  const { t } = useTranslation();
  const gameDir = useLauncherStore((s) => s.gameDir);
  const setGameDir = useLauncherStore((s) => s.setGameDir);

  const handleBrowse = async () => {
    const dir = await pickDirectory();
    if (dir) setGameDir(dir);
  };

  return (
    <Card id="game-dir">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Folder className="h-5 w-5" />
          {t("card.gameDir.title")}
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" className="inline-flex items-center text-muted-foreground hover:text-foreground transition-colors">
                <Info className="h-4 w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{t("card.gameDir.tooltip")}</p>
            </TooltipContent>
          </Tooltip>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-col gap-2">
          <Input
            value={gameDir}
            onChange={(e) => setGameDir(e.target.value)}
            placeholder="C:\\Users\\User\\AppData\\Roaming\\.minecraft"
            className="w-full font-mono text-xs"
          />
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleBrowse} className="flex-1">
              <FolderOpen className="h-4 w-4" />
              {t("common.browse")}
            </Button>
            {gameDir && (
              <Button variant="outline" onClick={() => openGameDir(gameDir)} className="flex-1">
                <ExternalLink className="h-4 w-4" />
                {t("common.openFolder")}
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}