import { useTranslation } from "react-i18next";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { User } from "lucide-react";

export function ProfileCard() {
  const { t } = useTranslation();

  return (
    <Card id="profile">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <User className="h-5 w-5" />
          {t("card.profile.title")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">{t("card.profile.placeholder")}</p>
      </CardContent>
    </Card>
  );
}
