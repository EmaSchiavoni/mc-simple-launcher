import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Folder } from "lucide-react";

export function GameDirCard() {
  return (
    <Card id="game-dir">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Folder className="h-5 w-5" />
          Game Directory
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">Game directory settings coming soon.</p>
      </CardContent>
    </Card>
  );
}
