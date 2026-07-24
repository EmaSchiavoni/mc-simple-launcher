import { useTranslation } from "react-i18next";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Binary } from "lucide-react";

export function JavaPathCard() {
  const { t } = useTranslation();

  return (
    <Card id="java">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Binary className="h-5 w-5" />
          {t("card.java.title")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">{t("card.java.placeholder")}</p>
      </CardContent>
    </Card>
  );
}
