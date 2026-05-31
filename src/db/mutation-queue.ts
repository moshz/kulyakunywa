import { db, MutationRecord, MutationType } from "@/db";
import { TablesService } from "@/services/tables";
import { DrinksService } from "@/services/drinks";
import { OrdersService } from "@/services/orders";
import { TabsService } from "@/services/tabs";
import { ServiceRequestsService } from "@/services/service-requests";
import { VenueProfilesService } from "@/services/venue-profiles";

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 2000;

export async function enqueueMutation(
  tenantId: string,
  type: MutationType,
  entity: string,
  entityId: string,
  payload: unknown
): Promise<number | undefined> {
  const record: Omit<MutationRecord, "id"> = {
    tenantId,
    type,
    entity,
    entityId,
    payload,
    timestamp: Date.now(),
    status: "pending",
    retryCount: 0,
  };

  const id = await db.mutations.add(record);
  return id;
}

export async function getPendingMutations(tenantId: string): Promise<MutationRecord[]> {
  return db.mutations
    .where("[tenantId+status]")
    .equals([tenantId, "pending"])
    .sortBy("timestamp");
}

export async function processPendingMutations(tenantId: string): Promise<{ synced: number; failed: number }> {
  const pending = await getPendingMutations(tenantId);
  let synced = 0;
  let failed = 0;

  for (const mutation of pending) {
    if (!mutation.id) continue;

    try {
      await db.mutations.update(mutation.id, { status: "syncing" });
      await executeMutation(mutation);
      await db.mutations.update(mutation.id, { status: "synced" });
      await db.mutations.delete(mutation.id);
      synced++;
    } catch (error) {
      const retryCount = (mutation.retryCount || 0) + 1;
      if (retryCount >= MAX_RETRIES) {
        await db.mutations.update(mutation.id, {
          status: "failed",
          retryCount,
          error: error instanceof Error ? error.message : "Unknown error",
        });
        failed++;
      } else {
        await db.mutations.update(mutation.id, {
          status: "pending",
          retryCount,
        });
        await new Promise((r) => setTimeout(r, RETRY_DELAY_MS * Math.pow(2, retryCount - 1)));
      }
    }
  }

  return { synced, failed };
}

async function executeMutation(mutation: MutationRecord): Promise<void> {
  const { type, tenantId, payload, entityId } = mutation;

  switch (type) {
    case "add_table":
      await TablesService.createTable(tenantId, payload as Parameters<typeof TablesService.createTable>[1]);
      break;
    case "update_table":
      await TablesService.updateTable(tenantId, entityId, payload as Partial<Parameters<typeof TablesService.updateTable>[2]>);
      break;
    case "delete_table":
      await TablesService.deleteTable(tenantId, entityId);
      break;
    case "add_drink":
      await DrinksService.createDrink(tenantId, payload as Parameters<typeof DrinksService.createDrink>[1]);
      break;
    case "update_drink":
      await DrinksService.updateDrink(tenantId, entityId, payload as Partial<Parameters<typeof DrinksService.updateDrink>[2]>);
      break;
    case "delete_drink":
      await DrinksService.deleteDrink(tenantId, entityId);
      break;
    case "add_order":
      await OrdersService.createOrder(tenantId, payload as Parameters<typeof OrdersService.createOrder>[1]);
      break;
    case "update_order":
      await OrdersService.updateOrderStatus(tenantId, entityId, payload as Parameters<typeof OrdersService.updateOrderStatus>[2]);
      break;
    case "add_tab":
      await TabsService.createTab(tenantId, payload as Parameters<typeof TabsService.createTab>[1]);
      break;
    case "update_tab":
      await TabsService.updateTab(tenantId, entityId, payload as Partial<Parameters<typeof TabsService.updateTab>[2]>);
      break;
    case "close_tab":
      await TabsService.closeTab(tenantId, entityId);
      break;
    case "add_service_request":
      await ServiceRequestsService.createServiceRequest(tenantId, payload as Parameters<typeof ServiceRequestsService.createServiceRequest>[1]);
      break;
    case "acknowledge_service_request":
      await ServiceRequestsService.acknowledgeServiceRequest(tenantId, entityId);
      break;
    case "resolve_service_request":
      await ServiceRequestsService.resolveServiceRequest(tenantId, entityId);
      break;
    case "update_venue_profile":
      await VenueProfilesService.upsertProfile(tenantId, payload as Parameters<typeof VenueProfilesService.upsertProfile>[1], "");
      break;
    default:
      console.warn(`[MutationQueue] Unknown mutation type: ${type}`);
  }
}

export async function markMutationSynced(mutationId: number): Promise<void> {
  await db.mutations.delete(mutationId);
}

export async function getFailedMutations(tenantId: string): Promise<MutationRecord[]> {
  return db.mutations
    .where("[tenantId+status]")
    .equals([tenantId, "failed"])
    .sortBy("timestamp");
}

export async function retryFailedMutations(tenantId: string): Promise<void> {
  const failed = await getFailedMutations(tenantId);
  for (const mutation of failed) {
    if (mutation.id) {
      await db.mutations.update(mutation.id, {
        status: "pending",
        retryCount: 0,
        error: undefined,
      });
    }
  }
}

export async function getPendingMutationCount(tenantId: string): Promise<number> {
  return db.mutations
    .where("[tenantId+status]")
    .equals([tenantId, "pending"])
    .count();
}
