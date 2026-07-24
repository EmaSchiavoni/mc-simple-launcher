import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Binary } from "lucide-react";

export function JavaPathCard() {
  return (
    <Card id="java">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Binary className="h-5 w-5" />
          Java
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">Java path settings coming soon.</p>
      </CardContent>
    </Card>
  );
}
