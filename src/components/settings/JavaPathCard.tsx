import { useTranslation } from "react-i18next";
import { Binary, Info, ExternalLink, FolderOpen } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useLauncherStore } from "@/store/launcher-store";
import { openGameDir, pickFile } from "@/lib/backend";

export function JavaPathCard() {
  const { t } = useTranslation();
  const javaPath = useLauncherStore((s) => s.javaPath);
  const setJavaPath = useLauncherStore((s) => s.setJavaPath);

  const handleBrowse = async () => {
    const file = await pickFile();
    if (file) setJavaPath(file);
  };

  const handleOpenFolder = () => {
    if (javaPath) {
      const dir = javaPath.split("\\").slice(0, -1).join("\\") || javaPath.split("/").slice(0, -1).join("/");
      openGameDir(dir || javaPath);
    }
  };

  return (
    <Card id="java">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Binary className="h-5 w-5" />
          {t("card.java.title")}
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" className="inline-flex items-center text-muted-foreground hover:text-foreground transition-colors">
                <Info className="h-4 w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{t("card.java.tooltip")}</p>
            </TooltipContent>
          </Tooltip>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-col gap-2">
          <Input
            value={javaPath}
            onChange={(e) => setJavaPath(e.target.value)}
            placeholder="C:\\Program Files\\Java\\bin\\java.exe"
            className="w-full font-mono text-xs"
          />
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleBrowse} className="flex-1">
              <FolderOpen className="h-4 w-4" />
              {t("common.browse")}
            </Button>
            {javaPath && (
              <Button variant="outline" onClick={handleOpenFolder} className="flex-1">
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