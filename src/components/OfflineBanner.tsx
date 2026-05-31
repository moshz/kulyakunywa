import { useOnlineStatus, useSlowConnection } from "@/hooks/use-online-status";
import { useNetworkStatus } from "@/hooks/use-network-status";
import { useLang } from "@/lib/i18n";
import { WifiOff, SignalLow, Loader2, CheckCircle2 } from "lucide-react";
import { useState, useEffect } from "react";

export function OfflineBanner() {
  const online = useOnlineStatus();
  const slow = useSlowConnection();
  const { isSyncing, lastSyncAt } = useNetworkStatus();
  const { t } = useLang();
  const [showSyncComplete, setShowSyncComplete] = useState(false);

  useEffect(() => {
    if (online && lastSyncAt && !isSyncing) {
      setShowSyncComplete(true);
      const timer = setTimeout(() => setShowSyncComplete(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [online, lastSyncAt, isSyncing]);

  if (!online) {
    return (
      <div className="fixed top-0 inset-x-0 z-[90] bg-warning text-warning-foreground text-xs sm:text-sm font-medium px-3 py-2 flex items-center justify-center gap-2 shadow text-center">
        <WifiOff className="h-3.5 w-3.5 shrink-0" />
        <span>{t("offline_banner")}</span>
      </div>
    );
  }

  if (isSyncing) {
    return (
      <div className="fixed top-0 inset-x-0 z-[90] bg-primary/10 text-primary text-xs sm:text-sm font-medium px-3 py-2 flex items-center justify-center gap-2 shadow text-center">
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
        <span>Reconnecting and syncing data...</span>
      </div>
    );
  }

  if (showSyncComplete) {
    return (
      <div className="fixed top-0 inset-x-0 z-[90] bg-success/10 text-success text-xs sm:text-sm font-medium px-3 py-2 flex items-center justify-center gap-2 shadow text-center">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>All data synced successfully</span>
      </div>
    );
  }

  if (slow) {
    return (
      <div className="fixed top-0 inset-x-0 z-[90] bg-muted text-muted-foreground text-[11px] sm:text-xs font-medium px-3 py-1.5 flex items-center justify-center gap-2 border-b border-border text-center">
        <SignalLow className="h-3.5 w-3.5 shrink-0" />
        <span>Slow connection — using lightweight mode. Actions may take a moment.</span>
      </div>
    );
  }

  return null;
}
