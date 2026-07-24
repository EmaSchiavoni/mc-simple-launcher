import { useTranslation } from "react-i18next";
import { Gauge } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { useLauncherStore } from "@/store/launcher-store";

export function MemoryCard() {
  const { t } = useTranslation();
  const minMemory = useLauncherStore((s) => s.minMemory);
  const maxMemory = useLauncherStore((s) => s.maxMemory);
  const setMinMemory = useLauncherStore((s) => s.setMinMemory);
  const setMaxMemory = useLauncherStore((s) => s.setMaxMemory);

  return (
    <Card id="memory">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Gauge className="h-5 w-5" />
          {t("card.memory.title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label>{t("common.minMemory")}</Label>
            <span className="text-sm font-mono tabular-nums">
              {minMemory} {t("common.mb")}
            </span>
          </div>
          <Slider
            value={[minMemory]}
            onValueChange={([v]) => setMinMemory(v)}
            min={512}
            max={8192}
            step={256}
          />
        </div>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label>{t("common.maxMemory")}</Label>
            <span className="text-sm font-mono tabular-nums">
              {maxMemory} {t("common.mb")}
            </span>
          </div>
          <Slider
            value={[maxMemory]}
            onValueChange={([v]) => setMaxMemory(Math.max(v, minMemory))}
            min={1024}
            max={16384}
            step={256}
          />
        </div>
      </CardContent>
    </Card>
  );
}
