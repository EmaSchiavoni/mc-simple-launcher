import { useTranslation } from "react-i18next";
import { Bug, ExternalLink } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { openUrl } from "@/lib/backend";

interface ReportBugModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const BUG_REPORT_URL = "https://mc-simple-launcher.schiavoni.dev/bug-report";

export function ReportBugModal({ open, onOpenChange }: ReportBugModalProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bug className="h-5 w-5" />
            {t("reportBug.title")}
          </DialogTitle>
          <DialogDescription>
            {t("reportBug.description")}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <Button
            variant="outline"
            className="justify-start gap-3 h-auto py-4 px-4"
            onClick={() => openUrl(BUG_REPORT_URL)}
          >
            <ExternalLink className="h-5 w-5 shrink-0" />
            <div className="flex flex-col items-start text-left">
              <span className="text-sm font-semibold">{t("reportBug.github")}</span>
              <span className="text-xs text-muted-foreground">{t("reportBug.githubDesc")}</span>
            </div>
          </Button>
          <Button
            variant="outline"
            className="justify-start gap-3 h-auto py-4 px-4"
            onClick={() => openUrl(BUG_REPORT_URL)}
          >
            <ExternalLink className="h-5 w-5 shrink-0" />
            <div className="flex flex-col items-start text-left">
              <span className="text-sm font-semibold">{t("reportBug.form")}</span>
              <span className="text-xs text-muted-foreground">{t("reportBug.formDesc")}</span>
            </div>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
