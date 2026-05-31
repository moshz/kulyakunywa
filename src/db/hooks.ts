import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/db";
import { BarTable, Drink, Order, ServiceRequest, TableTab } from "@/types/bar";
import { Branch } from "@/types/tenant";
import { Subscription } from "@/types/subscription";
import { VenueProfile } from "@/lib/print-thermal";
import { TenantLoyaltyCustomer, TenantLoyaltyLedgerEntry } from "@/lib/tenant-loyalty";
import { getPendingMutationCount } from "@/db/mutation-queue";

export function useDbTables(tenantId: string | null) {
  return useLiveQuery<BarTable[]>(
    () => (tenantId ? db.barTables.where("tenantId").equals(tenantId).toArray() : Promise.resolve([])),
    [tenantId],
    []
  );
}

export function useDbDrinks(tenantId: string | null) {
  return useLiveQuery<Drink[]>(
    () => (tenantId ? db.drinks.where("tenantId").equals(tenantId).toArray() : Promise.resolve([])),
    [tenantId],
    []
  );
}

export function useDbTabs(tenantId: string | null) {
  return useLiveQuery<TableTab[]>(
    () => (tenantId ? db.tabs.where("tenantId").equals(tenantId).toArray() : Promise.resolve([])),
    [tenantId],
    []
  );
}

export function useDbOrders(tenantId: string | null) {
  return useLiveQuery<Order[]>(
    () => (tenantId ? db.orders.where("tenantId").equals(tenantId).reverse().toArray() : Promise.resolve([])),
    [tenantId],
    []
  );
}

export function useDbServiceRequests(tenantId: string | null) {
  return useLiveQuery<ServiceRequest[]>(
    () => (tenantId ? db.serviceRequests.where("tenantId").equals(tenantId).reverse().toArray() : Promise.resolve([])),
    [tenantId],
    []
  );
}

export function useDbLoyaltyCustomers(tenantId: string | null) {
  return useLiveQuery<TenantLoyaltyCustomer[]>(
    () => (tenantId ? db.loyaltyCustomers.where("tenantId").equals(tenantId).toArray() : Promise.resolve([])),
    [tenantId],
    []
  );
}

export function useDbLoyaltyLedger(tenantId: string | null) {
  return useLiveQuery<TenantLoyaltyLedgerEntry[]>(
    () => (tenantId ? db.loyaltyLedger.where("tenantId").equals(tenantId).reverse().toArray() : Promise.resolve([])),
    [tenantId],
    []
  );
}

export function useDbVenueProfile(tenantId: string | null) {
  return useLiveQuery<VenueProfile | undefined>(
    () => (tenantId ? db.venueProfiles.where("tenantId").equals(tenantId).first() : Promise.resolve(undefined)),
    [tenantId]
  );
}

export function useDbBranches(tenantId: string | null) {
  return useLiveQuery<Branch[]>(
    () => (tenantId ? db.branches.where("tenantId").equals(tenantId).toArray() : Promise.resolve([])),
    [tenantId],
    []
  );
}

export function useDbSubscription(tenantId: string | null) {
  return useLiveQuery<Subscription | undefined>(
    () => (tenantId ? db.subscriptions.where("tenantId").equals(tenantId).first() : Promise.resolve(undefined)),
    [tenantId]
  );
}

export function useDbPendingMutationCount(tenantId: string | null) {
  return useLiveQuery<number>(
    () => (tenantId ? getPendingMutationCount(tenantId) : Promise.resolve(0)),
    [tenantId],
    0
  );
}

export async function upsertDbTable(tenantId: string, table: BarTable): Promise<void> {
  await db.barTables.put(table);
}

export async function deleteDbTable(tenantId: string, tableId: string): Promise<void> {
  await db.barTables.delete(tableId);
}

export async function upsertDbDrink(tenantId: string, drink: Drink): Promise<void> {
  await db.drinks.put(drink);
}

export async function deleteDbDrink(tenantId: string, drinkId: string): Promise<void> {
  await db.drinks.delete(drinkId);
}

export async function upsertDbTab(tenantId: string, tab: TableTab): Promise<void> {
  await db.tabs.put(tab);
}

export async function updateDbTab(tenantId: string, tabId: string, updates: Partial<TableTab>): Promise<void> {
  await db.tabs.update(tabId, updates);
}

export async function upsertDbOrder(tenantId: string, order: Order): Promise<void> {
  await db.orders.put(order);
}

export async function updateDbOrder(tenantId: string, orderId: string, updates: Partial<Order>): Promise<void> {
  await db.orders.update(orderId, updates);
}

export async function upsertDbServiceRequest(tenantId: string, request: ServiceRequest): Promise<void> {
  await db.serviceRequests.put(request);
}

export async function updateDbServiceRequest(tenantId: string, requestId: string, updates: Partial<ServiceRequest>): Promise<void> {
  await db.serviceRequests.update(requestId, updates);
}

export async function upsertDbVenueProfile(tenantId: string, profile: VenueProfile): Promise<void> {
  await db.venueProfiles.put({ ...profile, id: tenantId, tenantId });
}

export async function upsertDbBranch(tenantId: string, branch: Branch): Promise<void> {
  await db.branches.put(branch);
}

export async function deleteDbBranch(tenantId: string, branchId: string): Promise<void> {
  await db.branches.delete(branchId);
}

export async function upsertDbSubscription(tenantId: string, subscription: Subscription): Promise<void> {
  await db.subscriptions.put({ ...subscription });
}
