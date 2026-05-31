import type { TenantSnapshot } from "@/lib/superadmin-store";
import type { Tenant } from "@/types/tenant";

export interface TenantDrinkSummary {
  tenantId: string;
  tenantName: string;
  drinkCount: number;
  avgPrice: number;
  minPrice: number;
  maxPrice: number;
  itemsWithCostPrice: number;
}

export interface FlatMenuItem {
  tenantId: string;
  tenantName: string;
  drinkId: string;
  name: string;
  category: string;
  price: number;
  costPrice: number | null;
  /** Gross margin % on selling price, when cost is known. */
  marginPct: number | null;
}

/** Rank venues by menu size and basic price stats (from local snapshots). */
export function summarizeTenantsByDrinks(
  tenants: Tenant[],
  snaps: TenantSnapshot[]
): TenantDrinkSummary[] {
  const snapById = new Map(snaps.map((s) => [s.tenantId, s]));
  return tenants
    .map((t) => {
      const drinks = snapById.get(t.id)?.drinks ?? [];
      const prices = drinks.map((d) => d.price).filter((p) => typeof p === "number" && p >= 0);
      const sum = prices.reduce((a, b) => a + b, 0);
      const withCost = drinks.filter((d) => d.costPrice != null && (d.costPrice as number) >= 0).length;
      return {
        tenantId: t.id,
        tenantName: t.name,
        drinkCount: drinks.length,
        avgPrice: prices.length ? sum / prices.length : 0,
        minPrice: prices.length ? Math.min(...prices) : 0,
        maxPrice: prices.length ? Math.max(...prices) : 0,
        itemsWithCostPrice: withCost,
      };
    })
    .sort((a, b) => b.drinkCount - a.drinkCount);
}

/** Flatten every menu item for cross-tenant pricing views. */
export function flattenMenuItemsAcrossTenants(
  tenants: Tenant[],
  snaps: TenantSnapshot[]
): FlatMenuItem[] {
  const snapById = new Map(snaps.map((s) => [s.tenantId, s]));
  const out: FlatMenuItem[] = [];
  for (const t of tenants) {
    const drinks = snapById.get(t.id)?.drinks ?? [];
    for (const d of drinks) {
      const price = typeof d.price === "number" ? d.price : 0;
      const c = d.costPrice;
      const costNum = c != null && c >= 0 ? c : null;
      const marginPct =
        costNum != null && price > 0 ? ((price - costNum) / price) * 100 : null;
      out.push({
        tenantId: t.id,
        tenantName: t.name,
        drinkId: d.id,
        name: d.name,
        category: String(d.category ?? "—"),
        price,
        costPrice: costNum,
        marginPct,
      });
    }
  }
  return out;
}
