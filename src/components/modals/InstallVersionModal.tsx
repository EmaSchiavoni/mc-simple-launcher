import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useLauncherStore } from "@/store/launcher-store";

interface InstallVersionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function InstallVersionModal({ open, onOpenChange }: InstallVersionModalProps) {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState("");
  const availableVersions = useLauncherStore((s) => s.availableVersions);
  const installedVersions = useLauncherStore((s) => s.installedVersions);
  const installVersion = useLauncherStore((s) => s.installVersion);
  const isInstalling = useLauncherStore((s) => s.isInstalling);

  const installedIds = useMemo(
    () => new Set(installedVersions.map((v) => v.id)),
    [installedVersions],
  );

  const filtered = useMemo(
    () =>
      availableVersions.filter((v) =>
        v.id.toLowerCase().includes(searchQuery.toLowerCase()),
      ),
    [availableVersions, searchQuery],
  );

  const handleInstall = async (url: string) => {
    await installVersion(url);
    onOpenChange(false);
  };

  const typeLabel = (type: string) => {
    switch (type) {
      case "release":
        return t("card.modal.install.release");
      case "snapshot":
        return t("card.modal.install.snapshot");
      case "old_beta":
        return t("card.modal.install.oldBeta");
      case "old_alpha":
        return t("card.modal.install.oldAlpha");
      default:
        return type;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{t("card.modal.install.title")}</DialogTitle>
        </DialogHeader>
        <Input
          placeholder={t("card.modal.install.searchPlaceholder")}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="mb-2"
        />
        <ScrollArea className="flex-1 max-h-[50vh]">
          <div className="space-y-1 pr-4">
            {filtered.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">
                {availableVersions.length === 0
                  ? t("card.modal.install.loading")
                  : t("common.noResults")}
              </p>
            ) : (
              filtered.map((v) => {
                const isInstalled = installedIds.has(v.id);
                return (
                  <div
                    key={v.id}
                    className="flex items-center justify-between rounded-md px-2 py-2 hover:bg-accent transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm font-medium truncate">
                        {v.id}
                      </span>
                      <Badge variant="outline" className="shrink-0 text-xs">
                        {typeLabel(v.version_type)}
                      </Badge>
                    </div>
                    {isInstalled ? (
                      <Badge variant="secondary" className="shrink-0">
                        {t("card.modal.install.installed")}
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => handleInstall(v.url)}
                        disabled={isInstalling}
                      >
                        {isInstalling ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : null}
                        {t("common.install")}
                      </Button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
