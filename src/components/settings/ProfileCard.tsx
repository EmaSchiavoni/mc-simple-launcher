import { useTranslation } from "react-i18next";
import { User } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLauncherStore } from "@/store/launcher-store";

export function ProfileCard() {
  const { t } = useTranslation();
  const username = useLauncherStore((s) => s.username);
  const setUsername = useLauncherStore((s) => s.setUsername);

  return (
    <Card id="profile">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <User className="h-5 w-5" />
          {t("card.profile.title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1">
          <Label htmlFor="username">{t("common.username")}</Label>
          <Input
            id="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder={t("card.profile.usernamePlaceholder")}
          />
        </div>
      </CardContent>
    </Card>
  );
}
