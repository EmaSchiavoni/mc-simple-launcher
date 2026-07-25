import { useEffect, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Package, PackagePlus, Loader2 } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useLauncherStore } from "@/store/launcher-store";
import { InstallVersionModal } from "@/components/modals/InstallVersionModal";

export function VersionCard() {
  const { t } = useTranslation();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const selectedVersion = useLauncherStore((s) => s.selectedVersion);
  const setSelectedVersion = useLauncherStore((s) => s.setSelectedVersion);
  const installedVersions = useLauncherStore((s) => s.installedVersions);
  const availableVersions = useLauncherStore((s) => s.availableVersions);
  const versionInInstallation = useLauncherStore((s) => s.versionInInstallation);
  const installProgress = useLauncherStore((s) => s.installProgress);
  const availableVersionMap = useMemo(
    () => new Map(availableVersions.map((v) => [v.id, v.url])),
    [availableVersions],
  );
  const fetchAvailableVersions = useLauncherStore((s) => s.fetchAvailableVersions);
  const refreshInstalledVersions = useLauncherStore((s) => s.refreshInstalledVersions);
  const gameDir = useLauncherStore((s) => s.gameDir);

  useEffect(() => {
    if (availableVersions.length === 0) {
      fetchAvailableVersions();
    }
  }, [availableVersions.length, fetchAvailableVersions]);

  useEffect(() => {
    if (gameDir && installedVersions.length === 0) {
      refreshInstalledVersions();
    }
  }, [gameDir, installedVersions.length, refreshInstalledVersions]);

  return (
    <Card id="version">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Package className="h-5 w-5" />
          {t("card.version.title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-col gap-2">
          <Select
            value={selectedVersion || undefined}
            onValueChange={(id) => setSelectedVersion(id, availableVersionMap.get(id) || null)}
          >
            <SelectTrigger className="flex-1">
              <SelectValue placeholder={t("card.version.selectPlaceholder")} />
            </SelectTrigger>
            <SelectContent>
              {installedVersions.length === 0 ? (
                <SelectItem value="_none" disabled>
                  {t("card.version.noVersions")}
                </SelectItem>
              ) : (
                installedVersions.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.id}
                  </SelectItem>
                ))
              )}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={() => setIsModalOpen(true)} className="flex-1">
            {versionInInstallation ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackagePlus className="h-4 w-4" />}
            {versionInInstallation
              ? t("card.version.installingVersion", { id: versionInInstallation, progress: installProgress })
              : t("card.version.install")}
          </Button>
        </div>
      </CardContent>
      <InstallVersionModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
      />
    </Card>
  );
}
