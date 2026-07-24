import { useTranslation } from "react-i18next";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Play } from "lucide-react";

export function LaunchCard() {
  const { t } = useTranslation();

  return (
    <Card id="launch">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Play className="h-5 w-5" />
          {t("card.launch.title")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">{t("card.launch.placeholder")}</p>
      </CardContent>
    </Card>
  );
}
