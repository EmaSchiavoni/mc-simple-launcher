import { useTranslation } from "react-i18next";
import { Gauge } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { useLauncherStore } from "@/store/launcher-store";

export function MemoryCard() {
  const { t } = useTranslation();
  const minMemory = useLauncherStore((s) => s.minMemory);
  const maxMemory = useLauncherStore((s) => s.maxMemory);
  const recommendedMinMemory = useLauncherStore((s) => s.recommendedMinMemory);
  const recommendedMaxMemory = useLauncherStore((s) => s.recommendedMaxMemory);
  const setMinMemory = useLauncherStore((s) => s.setMinMemory);
  const setMaxMemory = useLauncherStore((s) => s.setMaxMemory);

  const hasRecommended = recommendedMinMemory > 0 && recommendedMaxMemory > 0;

  const handleSetDefaultValues = () => {
    if (hasRecommended) {
      setMinMemory(recommendedMinMemory);
      setMaxMemory(recommendedMaxMemory);
    }
  };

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
            <div className="flex items-center gap-2">
              {hasRecommended && (
                <span className="text-xs text-muted-foreground">
                  {t("common.recommended")}: {recommendedMinMemory} {t("common.mb")}
                </span>
              )}
              <span className="text-sm font-mono tabular-nums">
                {minMemory} {t("common.mb")}
              </span>
            </div>
          </div>
          <Slider
            value={[minMemory]}
            onValueChange={([v]) => {
              const newMin = v;
              const finalMin = Math.max(newMin, 512);
              if (finalMin > maxMemory) {
                setMaxMemory(finalMin);
              }
              setMinMemory(finalMin);
            }}
            min={512}
            max={8192}
            step={256}
          />
        </div>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label>{t("common.maxMemory")}</Label>
            <div className="flex items-center gap-2">
              {hasRecommended && (
                <span className="text-xs text-muted-foreground">
                  {t("common.recommended")}: {recommendedMaxMemory} {t("common.mb")}
                </span>
              )}
              <span className="text-sm font-mono tabular-nums">
                {maxMemory} {t("common.mb")}
              </span>
            </div>
          </div>
          <Slider
            value={[maxMemory]}
            onValueChange={([v]) => setMaxMemory(Math.max(v, minMemory))}
            min={1024}
            max={16384}
            step={256}
          />
        </div>
        <div className="flex justify-end">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSetDefaultValues}
            disabled={!hasRecommended}
          >
            {t("card.memory.setDefaultValues")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
