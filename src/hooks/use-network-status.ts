import { useEffect, useState, useRef, useCallback } from "react";
import { syncManager } from "@/lib/sync-manager";

interface NetworkStatus {
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncAt: Date | null;
  pendingTasks: number;
  syncError: string | null;
  isSlowConnection: boolean;
}

export function useNetworkStatus(): NetworkStatus {
  const [status, setStatus] = useState<NetworkStatus>(() => {
    const syncState = syncManager.getState();
    return {
      isOnline: syncState.isOnline,
      isSyncing: syncState.isSyncing,
      lastSyncAt: syncState.lastSyncAt,
      pendingTasks: syncState.pendingTasks,
      syncError: syncState.syncError,
      isSlowConnection: checkSlowConnection(),
    };
  });

  useEffect(() => {
    return syncManager.subscribe((syncState) => {
      setStatus((prev) => ({
        ...prev,
        isOnline: syncState.isOnline,
        isSyncing: syncState.isSyncing,
        lastSyncAt: syncState.lastSyncAt,
        pendingTasks: syncState.pendingTasks,
        syncError: syncState.syncError,
      }));
    });
  }, []);

  useEffect(() => {
    const nav = navigator as Navigator & { connection?: { effectiveType?: string; saveData?: boolean; downlink?: number; rtt?: number; addEventListener?: (e: string, cb: () => void) => void; removeEventListener?: (e: string, cb: () => void) => void } };
    const conn = nav.connection;
    if (!conn) return;

    const update = () => setStatus((prev) => ({ ...prev, isSlowConnection: checkSlowConnection() }));
    conn.addEventListener?.("change", update);
    return () => conn.removeEventListener?.("change", update);
  }, []);

  return status;
}

export function useSyncTrigger(syncFn: () => Promise<void>, deps: unknown[] = []) {
  const syncFnRef = useRef(syncFn);
  syncFnRef.current = syncFn;

  const trigger = useCallback(() => {
    return syncManager.triggerFullSync(() => syncFnRef.current());
  }, []);

  useEffect(() => {
    const cleanup = syncManager.on("sync:online", () => {
      void syncManager.triggerFullSync(() => syncFnRef.current());
    });
    return cleanup;
  }, []);

  return trigger;
}

function checkSlowConnection(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { connection?: { effectiveType?: string; saveData?: boolean; downlink?: number; rtt?: number } };
  const conn = nav.connection;
  if (!conn) return false;

  const eff = conn.effectiveType || "";
  return (
    conn.saveData === true ||
    eff === "slow-2g" ||
    eff === "2g" ||
    (typeof conn.downlink === "number" && conn.downlink > 0 && conn.downlink < 0.5) ||
    (typeof conn.rtt === "number" && conn.rtt > 1000)
  );
}
