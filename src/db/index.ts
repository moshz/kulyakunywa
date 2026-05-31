import Dexie from "dexie";
import {
  BarTable,
  Drink,
  Order,
  ServiceRequest,
  TableTab,
} from "@/types/bar";
import { Branch, Tenant } from "@/types/tenant";
import { Subscription } from "@/types/subscription";
import { VenueProfile } from "@/lib/print-thermal";
import { TenantLoyaltyCustomer, TenantLoyaltyLedgerEntry } from "@/lib/tenant-loyalty";

export type MutationType =
  | "add_table"
  | "update_table"
  | "delete_table"
  | "add_drink"
  | "update_drink"
  | "delete_drink"
  | "add_order"
  | "update_order"
  | "add_tab"
  | "update_tab"
  | "close_tab"
  | "add_service_request"
  | "acknowledge_service_request"
  | "resolve_service_request"
  | "add_branch"
  | "update_branch"
  | "delete_branch"
  | "update_venue_profile"
  | "update_subscription";

export interface MutationRecord {
  id?: number;
  tenantId: string;
  type: MutationType;
  entity: string;
  entityId: string;
  payload: unknown;
  timestamp: number;
  status: "pending" | "syncing" | "synced" | "failed";
  retryCount: number;
  error?: string;
}

export interface SyncMetadata {
  tenantId: string;
  entity: string;
  lastSyncAt: number;
  lastServerTimestamp?: string;
}

export interface TenantCache {
  id: string;
  tenantId: string;
  data: unknown;
  updatedAt: number;
}

class KulyakunywaDB extends Dexie {
  barTables!: Dexie.Table<BarTable, string>;
  drinks!: Dexie.Table<Drink, string>;
  tabs!: Dexie.Table<TableTab, string>;
  orders!: Dexie.Table<Order, string>;
  serviceRequests!: Dexie.Table<ServiceRequest, string>;
  loyaltyCustomers!: Dexie.Table<TenantLoyaltyCustomer, string>;
  loyaltyLedger!: Dexie.Table<TenantLoyaltyLedgerEntry, string>;
  venueProfiles!: Dexie.Table<VenueProfile, string>;
  branches!: Dexie.Table<Branch, string>;
  subscriptions!: Dexie.Table<Subscription, string>;
  tenants!: Dexie.Table<TenantCache, string>;
  mutations!: Dexie.Table<MutationRecord, number>;
  syncMetadata!: Dexie.Table<SyncMetadata, [string, string]>;

  constructor() {
    super("kulyakunywa-db");
    this.version(1).stores({
      barTables: "id, tenantId, zone, status, branchId",
      drinks: "id, tenantId, category, available, branchId",
      tabs: "id, tenantId, tableId, roomId, openedAt, closedAt",
      orders: "id, tenantId, tabId, tableId, status, createdAt",
      serviceRequests: "id, tenantId, tabId, tableId, resolved, createdAt",
      loyaltyCustomers: "id, tenantId, guestId",
      loyaltyLedger: "id, tenantId, customerId, createdAt",
      venueProfiles: "id, tenantId",
      branches: "id, tenantId, isMainBranch, isActive",
      subscriptions: "tenantId, planId",
      tenants: "id, tenantId",
      mutations: "++id, tenantId, status, timestamp, [tenantId+status]",
      syncMetadata: "[tenantId+entity], tenantId, entity",
    });
  }
}

export const db = new KulyakunywaDB();

export async function clearTenantData(tenantId: string) {
  await Promise.all([
    db.barTables.where("tenantId").equals(tenantId).delete(),
    db.drinks.where("tenantId").equals(tenantId).delete(),
    db.tabs.where("tenantId").equals(tenantId).delete(),
    db.orders.where("tenantId").equals(tenantId).delete(),
    db.serviceRequests.where("tenantId").equals(tenantId).delete(),
    db.loyaltyCustomers.where("tenantId").equals(tenantId).delete(),
    db.loyaltyLedger.where("tenantId").equals(tenantId).delete(),
    db.venueProfiles.where("tenantId").equals(tenantId).delete(),
    db.branches.where("tenantId").equals(tenantId).delete(),
    db.subscriptions.where("tenantId").equals(tenantId).delete(),
    db.tenants.where("tenantId").equals(tenantId).delete(),
    db.mutations.where("tenantId").equals(tenantId).delete(),
    db.syncMetadata.where("tenantId").equals(tenantId).delete(),
  ]);
}
