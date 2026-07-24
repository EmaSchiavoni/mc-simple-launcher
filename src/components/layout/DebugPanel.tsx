import { Bug, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLauncherStore } from "@/store/launcher-store";

interface DebugPanelProps {
  open: boolean;
  onClose: () => void;
}

// DEBUG: this entire component is temporary — remove after launch issues are fixed
export function DebugPanel({ open, onClose }: DebugPanelProps) {
  const debugLogEntries = useLauncherStore((s) => s.debugLogEntries);
  const lastCommand = useLauncherStore((s) => s.lastCommand);
  const clearDebugLog = useLauncherStore((s) => s.clearDebugLog);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center pointer-events-none">
      <div className="pointer-events-auto w-full max-w-4xl mx-4 mb-4 border border-red-500/50 bg-background/95 backdrop-blur-sm rounded-lg shadow-2xl max-h-[60vh] flex flex-col">
        <div className="flex items-center justify-between px-4 py-2 border-b border-border">
          <div className="flex items-center gap-2 text-sm font-semibold text-red-500">
            <Bug className="h-4 w-4" />
            Debug Panel
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={clearDebugLog}>
              Clear
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-2 font-mono text-xs">
          {lastCommand && (
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                Last Command
              </p>
              <pre className="text-foreground break-all whitespace-pre-wrap bg-muted p-2 rounded">
                {lastCommand}
              </pre>
            </div>
          )}
          <div>
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">
              Event Log
            </p>
            {debugLogEntries.length === 0 ? (
              <p className="text-muted-foreground italic">No events logged yet</p>
            ) : (
              <pre className="text-muted-foreground whitespace-pre-wrap break-all max-h-64 overflow-y-auto">
                {debugLogEntries.join("\n")}
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}