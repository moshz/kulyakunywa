import { db, SyncMetadata } from "@/db";
import { TablesService } from "@/services/tables";
import { DrinksService } from "@/services/drinks";
import { OrdersService } from "@/services/orders";
import { TabsService } from "@/services/tabs";
import { ServiceRequestsService } from "@/services/service-requests";
import { VenueProfilesService } from "@/services/venue-profiles";
import { BarTable, Drink, Order, ServiceRequest, TableTab } from "@/types/bar";
import { VenueProfile } from "@/lib/print-thermal";
import { processPendingMutations } from "@/db/mutation-queue";

export interface SyncResult {
  synced: boolean;
  entitiesSynced: string[];
  mutationsProcessed: { synced: number; failed: number };
  error?: string;
}

export async function syncTenantData(tenantId: string, branchId?: string): Promise<SyncResult> {
  const result: SyncResult = {
    synced: false,
    entitiesSynced: [],
    mutationsProcessed: { synced: 0, failed: 0 },
  };

  try {
    const mutationsResult = await processPendingMutations(tenantId);
    result.mutationsProcessed = mutationsResult;

    const syncPromises = [
      syncTables(tenantId, branchId),
      syncDrinks(tenantId, branchId),
      syncTabs(tenantId),
      syncOrders(tenantId),
      syncServiceRequests(tenantId),
      syncVenueProfile(tenantId),
    ];

    const results = await Promise.allSettled(syncPromises);

    for (let i = 0; i < results.length; i++) {
      const r = results[i];
      if (r.status === "fulfilled" && r.value) {
        result.entitiesSynced.push(r.value);
      } else if (r.status === "rejected") {
        console.error(`[SyncEngine] Sync failed for entity ${i}:`, r.reason);
      }
    }

    result.synced = true;
    await updateSyncTimestamp(tenantId, "all");
  } catch (error) {
    result.error = error instanceof Error ? error.message : "Unknown sync error";
    result.synced = false;
  }

  return result;
}

async function syncTables(tenantId: string, branchId?: string): Promise<string> {
  const tables = await TablesService.getTables(tenantId, branchId);
  await db.barTables.where("tenantId").equals(tenantId).delete();
  if (tables.length > 0) {
    await db.barTables.bulkPut(tables);
  }
  await updateSyncTimestamp(tenantId, "tables");
  return "tables";
}

async function syncDrinks(tenantId: string, branchId?: string): Promise<string> {
  const drinks = await DrinksService.getDrinks(tenantId, branchId);
  await db.drinks.where("tenantId").equals(tenantId).delete();
  if (drinks.length > 0) {
    await db.drinks.bulkPut(drinks);
  }
  await updateSyncTimestamp(tenantId, "drinks");
  return "drinks";
}

async function syncTabs(tenantId: string): Promise<string> {
  const tabs = await TabsService.getOpenTabs(tenantId);
  await db.tabs.where("tenantId").equals(tenantId).delete();
  if (tabs.length > 0) {
    await db.tabs.bulkPut(tabs);
  }
  await updateSyncTimestamp(tenantId, "tabs");
  return "tabs";
}

async function syncOrders(tenantId: string): Promise<string> {
  const orders = await OrdersService.getOrders(tenantId);
  await db.orders.where("tenantId").equals(tenantId).delete();
  if (orders.length > 0) {
    await db.orders.bulkPut(orders);
  }
  await updateSyncTimestamp(tenantId, "orders");
  return "orders";
}

async function syncServiceRequests(tenantId: string): Promise<string> {
  const requests = await ServiceRequestsService.getServiceRequests(tenantId, false);
  await db.serviceRequests.where("tenantId").equals(tenantId).delete();
  if (requests.length > 0) {
    await db.serviceRequests.bulkPut(requests);
  }
  await updateSyncTimestamp(tenantId, "serviceRequests");
  return "serviceRequests";
}

async function syncVenueProfile(tenantId: string): Promise<string> {
  const profile = await VenueProfilesService.getProfile(tenantId, "");
  await db.venueProfiles.where("tenantId").equals(tenantId).delete();
  await db.venueProfiles.add({ ...profile, id: tenantId });
  await updateSyncTimestamp(tenantId, "venueProfile");
  return "venueProfile";
}

async function updateSyncTimestamp(tenantId: string, entity: string): Promise<void> {
  const metadata: SyncMetadata = {
    tenantId,
    entity,
    lastSyncAt: Date.now(),
    lastServerTimestamp: new Date().toISOString(),
  };

  const existing = await db.syncMetadata.get([tenantId, entity]);
  if (existing) {
    await db.syncMetadata.update([tenantId, entity], metadata);
  } else {
    await db.syncMetadata.add(metadata);
  }
}

export async function getLastSyncTime(tenantId: string, entity: string): Promise<number | null> {
  const metadata = await db.syncMetadata.get([tenantId, entity]);
  return metadata?.lastSyncAt ?? null;
}

export async function needsSync(tenantId: string, entity: string, maxAgeMs: number = 30000): Promise<boolean> {
  const lastSync = await getLastSyncTime(tenantId, entity);
  if (!lastSync) return true;
  return Date.now() - lastSync > maxAgeMs;
}

export async function getSyncStatus(tenantId: string): Promise<Record<string, number | null>> {
  const entities = ["tables", "drinks", "tabs", "orders", "serviceRequests", "venueProfile"];
  const status: Record<string, number | null> = {};

  for (const entity of entities) {
    status[entity] = await getLastSyncTime(tenantId, entity);
  }

  return status;
}
