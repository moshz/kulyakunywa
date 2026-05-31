import { useEffect, useRef, useCallback } from "react";
import { useTenant } from "@/context/TenantContext";
import { syncManager } from "@/lib/sync-manager";

/**
 * Automatically triggers a full data sync when the network comes back online.
 * Place this once near the root of the authenticated app tree.
 */
export function useAutoSyncOnReconnect() {
  const { currentTenant } = useTenant();
  const isSyncingRef = useRef(false);

  const performFullSync = useCallback(async () => {
    if (isSyncingRef.current || !currentTenant?.id) return;
    isSyncingRef.current = true;

    try {
      await syncManager.triggerFullSync(async () => {
        const promises: Promise<unknown>[] = [];

        // Sync bar data (orders, service requests, tables, tabs, drinks)
        try {
          const { OrdersService } = await import("@/services/orders");
          const { ServiceRequestsService } = await import("@/services/service-requests");
          const { TablesService } = await import("@/services/tables");
          const { TabsService } = await import("@/services/tabs");
          const { DrinksService } = await import("@/services/drinks");
          const { VenueProfilesService } = await import("@/services/venue-profiles");

          const tid = currentTenant.id;
          promises.push(
            OrdersService.getOrders(tid).catch((e) => console.error("Sync orders:", e)),
            ServiceRequestsService.getServiceRequests(tid, false).catch((e) => console.error("Sync service requests:", e)),
            TablesService.getTables(tid).catch((e) => console.error("Sync tables:", e)),
            TabsService.getOpenTabs(tid).catch((e) => console.error("Sync tabs:", e)),
            DrinksService.getDrinks(tid).catch((e) => console.error("Sync drinks:", e)),
            VenueProfilesService.getProfile(tid, currentTenant.name).catch((e) => console.error("Sync venue profile:", e)),
          );
        } catch (e) {
          console.error("Failed to import bar services:", e);
        }

        // Sync branches
        try {
          const { supabase } = await import("@/utils/supabase");
          promises.push(
            supabase
              .from("branches")
              .select("*")
              .eq("tenant_id", currentTenant.id)
              .eq("is_active", true)
              .then(({ data, error }) => {
                if (error) throw error;
                return data;
              })
              .catch((e) => console.error("Sync branches:", e)),
          );
        } catch (e) {
          console.error("Failed to sync branches:", e);
        }

        // Sync subscription
        try {
          const { fetchTenantSubscription } = await import("@/services/subscriptions");
          promises.push(
            fetchTenantSubscription(currentTenant.id).catch((e) => console.error("Sync subscription:", e)),
          );
        } catch (e) {
          console.error("Failed to sync subscription:", e);
        }

        await Promise.allSettled(promises);
      });
    } finally {
      isSyncingRef.current = false;
    }
  }, [currentTenant]);

  useEffect(() => {
    const cleanup = syncManager.on("sync:online", () => {
      void performFullSync();
    });
    return cleanup;
  }, [performFullSync]);

  return performFullSync;
}
