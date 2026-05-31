import { PLANS, PlanId, Subscription, isTrialExpired, isPaidPastDue } from "@/types/subscription";
import { fetchAllTenantSubscriptions } from "@/services/subscriptions";

export interface TenantSubSnapshot {
  tenantId: string;
  sub: Subscription;
  active: boolean;
  expired: boolean;
}

/** Load every tenant subscription from Supabase (super-admin analytics). */
export async function loadAllSubscriptionsFromDb(): Promise<TenantSubSnapshot[]> {
  const rows = await fetchAllTenantSubscriptions();
  return rows.map(({ tenantId, subscription: sub }) => {
    const expired = isTrialExpired(sub) || isPaidPastDue(sub);
    return { tenantId, sub, active: !expired, expired };
  });
}

/** @deprecated Use loadAllSubscriptionsFromDb — localStorage fallback for offline demos */
export function loadAllSubscriptions(): TenantSubSnapshot[] {
  if (typeof window === "undefined") return [];
  const out: TenantSubSnapshot[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;
    const m = key.match(/^bar-os:(.+):subscription$/);
    if (!m) continue;
    try {
      const sub = JSON.parse(localStorage.getItem(key) || "") as Subscription;
      const expired = isTrialExpired(sub) || isPaidPastDue(sub);
      out.push({ tenantId: m[1], sub, active: !expired, expired });
    } catch {
      /* noop */
    }
  }
  return out;
}

export interface SubscriptionMetrics {
  total: number;
  activeByPlan: Record<PlanId, number>;
  totalByPlan: Record<PlanId, number>;
  trialActive: number;
  trialExpired: number;
  trialConverted: number;
  trialConversionRate: number;
  mrrUgx: number;
  arrUgx: number;
  pastDue: number;
  cancelling: number;
}

export function computeMetrics(snaps: TenantSubSnapshot[]): SubscriptionMetrics {
  const totalByPlan: Record<PlanId, number> = { trial: 0, basic: 0, premium: 0 };
  const activeByPlan: Record<PlanId, number> = { trial: 0, basic: 0, premium: 0 };
  let trialActive = 0,
    trialExpired = 0,
    trialConverted = 0,
    pastDue = 0,
    cancelling = 0;
  let mrrUgx = 0;

  for (const s of snaps) {
    totalByPlan[s.sub.planId]++;
    if (s.active) activeByPlan[s.sub.planId]++;
    if (s.sub.planId === "trial") {
      if (s.expired) trialExpired++;
      else trialActive++;
    } else {
      trialConverted++;
      if (s.active) mrrUgx += PLANS[s.sub.planId].priceUgx;
      else pastDue++;
      if (s.sub.cancelAtPeriodEnd) cancelling++;
    }
  }

  const conversionDenom = trialConverted + trialExpired + trialActive;
  const trialConversionRate =
    conversionDenom > 0 ? (trialConverted / conversionDenom) * 100 : 0;

  return {
    total: snaps.length,
    activeByPlan,
    totalByPlan,
    trialActive,
    trialExpired,
    trialConverted,
    trialConversionRate,
    mrrUgx,
    arrUgx: mrrUgx * 12,
    pastDue,
    cancelling,
  };
}
