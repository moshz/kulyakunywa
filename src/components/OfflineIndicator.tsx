import { useState, useEffect } from "react";
import { useNetworkStatus } from "@/hooks/use-network-status";
import { Wifi, WifiOff, Loader2, AlertTriangle, CheckCircle2, X } from "lucide-react";

export function OfflineIndicator() {
  const { isOnline, isSyncing, syncError, pendingTasks } = useNetworkStatus();
  const [visible, setVisible] = useState(!isOnline);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!isOnline) {
      setVisible(true);
      setDismissed(false);
    } else if (isSyncing || pendingTasks > 0) {
      setVisible(true);
      setDismissed(false);
    } else if (syncError) {
      setVisible(true);
      setDismissed(false);
    } else {
      const timer = setTimeout(() => setVisible(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [isOnline, isSyncing, pendingTasks, syncError]);

  if (!visible || dismissed) return null;

  if (!isOnline) {
    return (
      <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-border bg-background/95 px-3 py-2 text-sm shadow-lg backdrop-blur-sm">
        <WifiOff className="h-4 w-4 text-muted-foreground" />
        <span className="text-muted-foreground">You are offline. Changes will sync when connected.</span>
      </div>
    );
  }

  if (isSyncing || pendingTasks > 0) {
    return (
      <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-border bg-background/95 px-3 py-2 text-sm shadow-lg backdrop-blur-sm">
        <Loader2 className="h-4 w-4 animate-spin text-primary" />
        <span className="text-muted-foreground">
          {pendingTasks > 0 ? `Syncing ${pendingTasks} pending change${pendingTasks > 1 ? "s" : ""}...` : "Syncing..."}
        </span>
      </div>
    );
  }

  if (syncError) {
    return (
      <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm shadow-lg">
        <AlertTriangle className="h-4 w-4 text-destructive" />
        <span className="text-destructive">{syncError}</span>
        <button onClick={() => setDismissed(true)} className="ml-1 text-destructive/60 hover:text-destructive">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-success/30 bg-success/5 px-3 py-2 text-sm shadow-lg">
      <CheckCircle2 className="h-4 w-4 text-success" />
      <span className="text-success">All changes synced</span>
    </div>
  );
}
