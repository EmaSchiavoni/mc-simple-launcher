import { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, AlertCircle } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useLauncherStore } from "@/store/launcher-store";

interface InstallVersionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function InstallVersionModal({ open, onOpenChange }: InstallVersionModalProps) {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState("");
  const [showSnapshots, setShowSnapshots] = useState(false);
  const availableVersions = useLauncherStore((s) => s.availableVersions);
  const installedVersions = useLauncherStore((s) => s.installedVersions);
  const installVersion = useLauncherStore((s) => s.installVersion);
  const versionInInstallation = useLauncherStore((s) => s.versionInInstallation);
  const installProgress = useLauncherStore((s) => s.installProgress);
  const fetchAvailableVersions = useLauncherStore((s) => s.fetchAvailableVersions);

  const [fetchAttempted, setFetchAttempted] = useState(false);

  console.log("[InstallVersionModal] render: open=", open, "versions=", availableVersions.length);

  useEffect(() => {
    if (open) {
      setFetchAttempted(false);
    }
  }, [open]);

  useEffect(() => {
    console.log("[InstallVersionModal] open changed:", open, "availableVersions.length:", availableVersions.length);
    if (open && availableVersions.length === 0 && !fetchAttempted) {
      console.log("[InstallVersionModal] fetching versions...");
      setFetchAttempted(true);
      fetchAvailableVersions();
    }
  }, [open, availableVersions.length, fetchAttempted, fetchAvailableVersions]);

  const installedIds = useMemo(
    () => new Set(installedVersions.map((v) => v.id)),
    [installedVersions],
  );

  const filtered = useMemo(
    () =>
      availableVersions
        .filter((v) => {
          if (!showSnapshots && v.version_type === "snapshot") {
            return false;
          }
          return v.id.toLowerCase().includes(searchQuery.toLowerCase());
        }),
    [availableVersions, searchQuery, showSnapshots],
  );

  const handleInstall = async (v: string, url: string) => {
    await installVersion(v, url);
  };

  const hasError = fetchAttempted && availableVersions.length === 0;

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
      <DialogContent className="max-w-md h-[80vh] flex flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>{t("card.modal.install.title")}</DialogTitle>
        </DialogHeader>
        <Input
          placeholder={t("card.modal.install.searchPlaceholder")}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="mb-2"
        />
        <div className="flex items-center gap-2 mb-2">
          <Switch
            id="show-snapshots"
            checked={showSnapshots}
            onCheckedChange={setShowSnapshots}
            className="data-[state=checked]:bg-[#999]"
          />
          <Label htmlFor="show-snapshots" className="text-sm">
            {t("card.modal.install.showSnapshots")}
          </Label>
        </div>
        {hasError ? (
          <div className="flex flex-col items-center gap-2 py-4 text-sm text-destructive">
            <AlertCircle className="h-5 w-5" />
            <span>{t("card.modal.install.failed")}</span>
            <Button variant="outline" size="sm" onClick={() => fetchAvailableVersions()}>
              {t("card.modal.install.retry")}
            </Button>
          </div>
        ) : (
          <ScrollArea className="flex-1 min-h-0">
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
                      className={`flex items-center justify-between rounded-md px-2 py-2 hover:bg-accent transition-colors ${isInstalled ? "opacity-50" : ""}`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-medium truncate">
                          {v.id}
                        </span>
                        {
                          v.version_type !== "release"
                          ? 
                          <Badge variant="outline" className="shrink-0 text-xs">
                            {typeLabel(v.version_type)}
                          </Badge>
                          : <></>
                        }
                      </div>
                      {isInstalled ? (
                        <Badge variant="secondary" className="shrink-0">
                          {t("card.modal.install.installed")}
                        </Badge>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() => handleInstall(v.id, v.url)}
                          disabled={versionInInstallation !== null}
                          className="cursor-pointer hover:bg-[#99999944]"
                        >
                          {
                          versionInInstallation === v.id
                          ? <>
                              <Loader2 className="h-3 w-3 animate-spin" />
                              {installProgress}
                            </>
                          : t("common.install")
                          }
                        </Button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  );
}
