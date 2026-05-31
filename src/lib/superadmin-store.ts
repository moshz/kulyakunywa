/**
 * Cross-tenant snapshots read directly from localStorage. The app stores
 * each tenant's data under `bar-os:<tenantId>:<key>`. The super admin
 * dashboard reads these snapshots without joining a tenant.
 */
import type { BarTable, Drink, Order, ServiceRequest, TableTab } from "@/types/bar";
import type { Subscription } from "@/types/subscription";
import { isPaidPastDue, isTrialExpired, PLANS } from "@/types/subscription";
import type { LoyaltyCustomer, LoyaltyLedgerEntry } from "@/lib/loyalty";

const PREFIX = "bar-os:";

export interface TenantSnapshot {
  tenantId: string;
  subscription?: Subscription;
  tables: BarTable[];
  drinks: Drink[];
  orders: Order[];
  tabs: TableTab[];
  serviceRequests: ServiceRequest[];
  loyaltyCustomers: LoyaltyCustomer[];
  loyaltyLedger: LoyaltyLedgerEntry[];
  venueName?: string;
}

const safeRead = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

export function loadAllTenantSnapshots(): TenantSnapshot[] {
  if (typeof window === "undefined") return [];
  const ids = new Set<string>();
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith(PREFIX)) continue;
    const rest = k.slice(PREFIX.length);
    const idx = rest.indexOf(":");
    if (idx > 0) ids.add(rest.slice(0, idx));
  }
  return Array.from(ids).map((id) => loadTenantSnapshot(id));
}

export function loadTenantSnapshot(tenantId: string): TenantSnapshot {
  const k = (key: string) => `${PREFIX}${tenantId}:${key}`;
  return {
    tenantId,
    subscription: safeRead<Subscription | undefined>(k("subscription"), undefined),
    tables: safeRead<BarTable[]>(k("tables"), []),
    drinks: safeRead<Drink[]>(k("drinks"), []),
    orders: safeRead<Order[]>(k("orders"), []),
    tabs: safeRead<TableTab[]>(k("tabs"), []),
    serviceRequests: safeRead<ServiceRequest[]>(k("serviceRequests"), []),
    loyaltyCustomers: safeRead<LoyaltyCustomer[]>(k("loyaltyCustomers"), []),
    loyaltyLedger: safeRead<LoyaltyLedgerEntry[]>(k("loyaltyLedger"), []),
    venueName: safeRead<string | undefined>(k("venueName"), undefined),
  };
}

export interface PlatformMetrics {
  totalTenants: number;
  activeTenants: number;
  trialActive: number;
  trialExpired: number;
  paidActive: number;
  pastDue: number;
  mrrUgx: number;
  arrUgx: number;
  totalRevenueUgx: number;
  totalOrders: number;
  totalStaff: number;
  totalTables: number;
  totalLoyaltyMembers: number;
}

export function computePlatformMetrics(
  snaps: TenantSnapshot[],
  staffCounts: Record<string, number>
): PlatformMetrics {
  let trialActive = 0, trialExpired = 0, paidActive = 0, pastDue = 0;
  let mrrUgx = 0, totalRevenueUgx = 0, totalOrders = 0;
  let totalTables = 0, totalLoyaltyMembers = 0, activeTenants = 0, totalStaff = 0;

  for (const s of snaps) {
    totalTables += s.tables.length;
    totalOrders += s.orders.length;
    totalLoyaltyMembers += s.loyaltyCustomers.length;
    totalStaff += staffCounts[s.tenantId] ?? 0;
    totalRevenueUgx += s.orders
      .filter((o) => o.status === "served")
      .reduce((sum, o) => sum + (o.total ?? 0), 0);

    const sub = s.subscription;
    if (!sub) continue;
    const expired = isTrialExpired(sub) || isPaidPastDue(sub);
    if (!expired) activeTenants++;
    if (sub.planId === "trial") {
      if (expired) trialExpired++; else trialActive++;
    } else {
      if (expired) pastDue++;
      else {
        paidActive++;
        mrrUgx += PLANS[sub.planId].priceUgx;
      }
    }
  }

  return {
    totalTenants: snaps.length,
    activeTenants,
    trialActive,
    trialExpired,
    paidActive,
    pastDue,
    mrrUgx,
    arrUgx: mrrUgx * 12,
    totalRevenueUgx,
    totalOrders,
    totalStaff,
    totalTables,
    totalLoyaltyMembers,
  };
}

/** Cache subscription locally (DB is source of truth via subscriptions service). */
export function setTenantSubscription(tenantId: string, sub: Subscription) {
  try {
    localStorage.setItem(`${PREFIX}${tenantId}:subscription`, JSON.stringify(sub));
  } catch {
    /* noop */
  }
}

/** Merge DB subscriptions into tenant snapshots for admin metrics. */
export function mergeSnapshotsWithSubscriptions(
  snaps: TenantSnapshot[],
  dbSubs: { tenantId: string; subscription: Subscription }[]
): TenantSnapshot[] {
  const byTenant = new Map(dbSubs.map((r) => [r.tenantId, r.subscription]));
  return snaps.map((s) => ({
    ...s,
    subscription: byTenant.get(s.tenantId) ?? s.subscription,
  }));
}
