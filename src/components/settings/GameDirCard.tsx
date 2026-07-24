import { useTranslation } from "react-i18next";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Folder } from "lucide-react";

export function GameDirCard() {
  const { t } = useTranslation();

  return (
    <Card id="game-dir">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Folder className="h-5 w-5" />
          {t("card.gameDir.title")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">{t("card.gameDir.placeholder")}</p>
      </CardContent>
    </Card>
  );
}
