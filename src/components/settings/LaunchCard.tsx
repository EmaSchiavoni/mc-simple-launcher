import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Play } from "lucide-react";

export function LaunchCard() {
  return (
    <Card id="launch">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Play className="h-5 w-5" />
          Launch
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">Launch game controls coming soon.</p>
      </CardContent>
    </Card>
  );
}
