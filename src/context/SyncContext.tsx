import { createContext, useContext, ReactNode, useCallback, useEffect, useState } from "react";
import { syncManager } from "@/lib/sync-manager";
import { syncTenantData, SyncResult } from "@/db/sync-engine";
import { useTenant } from "./TenantContext";

type SyncFunction = () => Promise<void>;

interface SyncContextType {
  registerSync: (label: string, fn: SyncFunction) => string;
  triggerSync: (branchId?: string) => Promise<SyncResult | null>;
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncAt: Date | null;
  lastSyncResult: SyncResult | null;
}

const SyncContext = createContext<SyncContextType | null>(null);

export function SyncProvider({ children }: { children: ReactNode }) {
  const { currentTenant } = useTenant();
  const [syncFns, setSyncFns] = useState<Map<string, { label: string; fn: SyncFunction }>>(new Map());
  const [state, setState] = useState(() => syncManager.getState());
  const [lastSyncResult, setLastSyncResult] = useState<SyncResult | null>(null);

  useEffect(() => {
    return syncManager.subscribe((s) => setState(s));
  }, []);

  const registerSync = useCallback((label: string, fn: SyncFunction): string => {
    const id = `sync_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    setSyncFns((prev) => new Map(prev).set(id, { label, fn }));
    return id;
  }, []);

  const triggerSync = useCallback(async (branchId?: string): Promise<SyncResult | null> => {
    if (!currentTenant?.id) return null;

    const result = await syncManager.triggerFullSync(async () => {
      const syncResult = await syncTenantData(currentTenant.id, branchId);
      setLastSyncResult(syncResult);

      const fns = Array.from(syncFns.values());
      if (fns.length > 0) {
        await Promise.allSettled(fns.map(({ label, fn }) =>
          fn().catch((err) => console.error(`[SyncProvider] Sync "${label}" failed:`, err))
        ));
      }
    });

    return lastSyncResult;
  }, [currentTenant?.id, syncFns, lastSyncResult]);

  useEffect(() => {
    const cleanup = syncManager.on("sync:online", () => {
      void triggerSync();
    });
    return cleanup;
  }, [triggerSync]);

  return (
    <SyncContext.Provider
      value={{
        registerSync,
        triggerSync,
        isOnline: state.isOnline,
        isSyncing: state.isSyncing,
        lastSyncAt: state.lastSyncAt,
        lastSyncResult,
      }}
    >
      {children}
    </SyncContext.Provider>
  );
}

export function useSync() {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error("useSync must be used within SyncProvider");
  return ctx;
}
