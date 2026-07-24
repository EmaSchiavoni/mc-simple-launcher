import { useTranslation } from "react-i18next";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Gauge } from "lucide-react";

export function MemoryCard() {
  const { t } = useTranslation();

  return (
    <Card id="memory">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Gauge className="h-5 w-5" />
          {t("card.memory.title")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">{t("card.memory.placeholder")}</p>
      </CardContent>
    </Card>
  );
}
