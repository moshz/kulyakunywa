import type { LoyaltyConfig, LoyaltyEarnRule } from "./print-thermal";
import type { Order } from "@/types/bar";

export interface LoyaltyLedgerEntry {
  id: string;
  tenantId: string;
  customerId: string;
  tabId?: string;
  orderId?: string;
  pointsDelta: number;
  reason: "earn" | "redeem" | "expire" | "signup" | "birthday" | "adjust";
  ruleId?: string;
  rewardId?: string;
  amountCurrency?: number;
  expiresAt?: string;
  createdAt: string;
}

export interface LoyaltyCustomer {
  id: string;
  tenantId: string;
  guestId?: string;
  name?: string;
  phone?: string;
  pointsBalance: number;
  totalSpent: number;
  visits: number;
  signupBonusAwarded: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Find first matching enabled earn-rule for an order line. Mirrors the
 * server-side `loyalty_award_points` PL/pgSQL function so client and server
 * award identical points.
 */
export function pickEarnRule(
  cfg: LoyaltyConfig,
  category: string | undefined,
  drinkId: string | undefined,
  hour: number
): LoyaltyEarnRule | null {
  for (const rule of cfg.earnRules ?? []) {
    if (rule.enabled === false) continue;
    if (rule.drinkIds?.length && drinkId && !rule.drinkIds.includes(drinkId)) continue;
    if (rule.category && rule.category !== "All" && category && rule.category !== category) continue;
    if (rule.startHour != null && rule.endHour != null) {
      if (!(hour >= rule.startHour && hour < rule.endHour)) continue;
    }
    return rule;
  }
  return null;
}

export function computeEarnedPoints(
  items: { drinkId: string; price: number; quantity: number; category?: string }[],
  cfg: LoyaltyConfig,
  when: Date = new Date()
): number {
  if (!cfg?.enabled) return 0;
  const hour = when.getHours();
  const base = Math.max(1, cfg.baseCurrencyPerPoint || 1000);
  let total = 0;
  for (const it of items) {
    const amount = it.price * it.quantity;
    const rule = pickEarnRule(cfg, it.category, it.drinkId, hour);
    const per = rule?.currencyPerPoint || base;
    const mult = rule?.multiplier ?? 1;
    total += Math.floor((amount / per) * mult);
  }
  return Math.max(0, total);
}

export function computeOrderPoints(
  order: Order,
  cfg: LoyaltyConfig,
  drinkCategoryLookup: (drinkId: string) => string | undefined,
  when: Date = new Date(order.createdAt)
): number {
  return computeEarnedPoints(
    order.items.map((i) => ({
      drinkId: i.drinkId,
      price: i.price,
      quantity: i.quantity,
      category: drinkCategoryLookup(i.drinkId),
    })),
    cfg,
    when
  );
}
