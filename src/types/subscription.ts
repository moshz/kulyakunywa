export type PlanId = "trial" | "basic" | "premium";
export type BillingPeriod = "monthly" | "yearly";

export interface PlanFeature {
  label: string;
  included: boolean;
}

export interface Plan {
  id: PlanId;
  name: string;
  /** Monthly price in UGX. 0 for trial. */
  priceUgx: number;
  /** Yearly price in UGX (10 months worth - 2 months free). 0 for trial. */
  yearlyPriceUgx: number;
  tagline: string;
  /** Hard limits — undefined = unlimited */
  maxTables?: number;
  maxStaff?: number;
  maxZones?: number;
  maxBranches?: number;
  features: PlanFeature[];
  highlight?: boolean;
}

export const PLANS: Record<PlanId, Plan> = {
  trial: {
    id: "trial",
    name: "Free Trial",
    priceUgx: 0,
    yearlyPriceUgx: 0,
    tagline: "7 days, full Premium access",
    maxTables: 50,
    maxStaff: 20,
    maxZones: 10,
    maxBranches: 1,
    features: [
      { label: "1 branch/location", included: true },
      { label: "All Premium features unlocked", included: true },
      { label: "QR ordering + live kitchen board", included: true },
      { label: "Unlimited customer scans", included: true },
      { label: "Email support", included: true },
      { label: "Auto-converts to Basic after 7 days", included: true },
    ],
  },
  basic: {
    id: "basic",
    name: "Basic",
    priceUgx: 85_000,
    yearlyPriceUgx: 850_000, // 10 months worth (2 months free)
    tagline: "For single-venue bars",
    maxTables: 4,
    maxStaff: 3,
    maxZones: 2,
    maxBranches: 1,
    features: [
      { label: "Up to 1 branches/locations", included: true },
      { label: "Up to 4 tables, 2 zones per branch", included: true },
      { label: "QR ordering + live orders board", included: true },
      { label: "Thermal receipt & kitchen printing", included: true },
      { label: "Daily sales report", included: true },
      { label: "Happy Hour scheduling", included: false },
      { label: "Loyalty / membership tiers", included: false },
      { label: "Cover charge & minimum spend", included: false },
      { label: "Shift X-report by zone", included: false },
      { label: "Priority WhatsApp support", included: false },
    ],
  },
  premium: {
    id: "premium",
    name: "Premium",
    priceUgx: 150_000,
    yearlyPriceUgx: 1_500_000, // 10 months worth (2 months free)
    tagline: "For busy clubs & multi-location businesses",
    highlight: true,
    features: [
      { label: "Unlimited branches/locations", included: true },
      { label: "Unlimited tables, zones & staff per branch", included: true },
      { label: "Everything in Basic", included: true },
      { label: "Cross-branch reporting & analytics", included: true },
      { label: "Happy Hour & dynamic pricing", included: true },
      { label: "Loyalty / membership tiers", included: true },
      { label: "Cover charge & minimum spend rules", included: true },
      { label: "Split-bill printing (equal & by item)", included: true },
      { label: "Shift X-report grouped by zone", included: true },
      { label: "Live customer order tracking", included: true },
      { label: "Priority WhatsApp support", included: true },
    ],
  },
};

export const PLAN_ORDER: PlanId[] = ["trial", "basic", "premium"];

export interface Subscription {
  planId: PlanId;
  /** ISO date when current period started */
  startedAt: string;
  /** ISO date when trial / period ends. Trial: 7 days. Paid: 30 days from last renew. */
  renewsAt: string;
  /** Cancelled but still active until renewsAt? */
  cancelAtPeriodEnd?: boolean;
  /** Last 4 digits of card / mobile money tail (display only) */
  paymentMethodTail?: string;
  paymentMethodKind?: "card" | "mobile_money";
}

export const TRIAL_DAYS = 7;
export const BILLING_PERIOD_DAYS = 30;

export const daysBetween = (a: string, b: string) =>
  Math.ceil((new Date(b).getTime() - new Date(a).getTime()) / (1000 * 60 * 60 * 24));

export const daysRemaining = (sub: Subscription) =>
  Math.max(0, daysBetween(new Date().toISOString(), sub.renewsAt));

export const isTrialExpired = (sub: Subscription) =>
  sub.planId === "trial" && new Date(sub.renewsAt).getTime() < Date.now();

export const isPaidPastDue = (sub: Subscription) =>
  sub.planId !== "trial" && new Date(sub.renewsAt).getTime() < Date.now() && !sub.cancelAtPeriodEnd;

export const newTrial = (): Subscription => {
  const start = new Date();
  const end = new Date(start.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000);
  return {
    planId: "trial",
    startedAt: start.toISOString(),
    renewsAt: end.toISOString(),
  };
};

export const renewPaid = (planId: Exclude<PlanId, "trial">, paymentMethodTail?: string, kind?: "card" | "mobile_money"): Subscription => {
  const start = new Date();
  const end = new Date(start.getTime() + BILLING_PERIOD_DAYS * 24 * 60 * 60 * 1000);
  return {
    planId,
    startedAt: start.toISOString(),
    renewsAt: end.toISOString(),
    paymentMethodTail,
    paymentMethodKind: kind,
  };
};

/**
 * Add one full billing period after the later of "now" or current `renewsAt`.
 * Active subs gain stacked time; expired subs restart from today.
 * Clears cancel-at-period-end. Keeps plan and payment metadata.
 */
export const stackBillingPeriod = (sub: Subscription): Subscription => {
  const periodDays = sub.planId === "trial" ? TRIAL_DAYS : BILLING_PERIOD_DAYS;
  const anchorMs = Math.max(Date.now(), new Date(sub.renewsAt).getTime());
  const newEnd = new Date(anchorMs + periodDays * 24 * 60 * 60 * 1000);
  return {
    ...sub,
    renewsAt: newEnd.toISOString(),
    cancelAtPeriodEnd: false,
  };
};

export const formatUgx = (n: number) =>
  `UGX ${Math.round(n).toLocaleString()}`;

/**
 * Get the price for a plan based on billing period
 */
export const getPlanPrice = (planId: PlanId, billingPeriod: BillingPeriod): number => {
  const plan = PLANS[planId];
  return billingPeriod === "yearly" ? plan.yearlyPriceUgx : plan.priceUgx;
};

/**
 * Calculate the savings when choosing yearly billing
 */
export const getYearlySavings = (planId: PlanId): number => {
  const plan = PLANS[planId];
  const monthlyTotal = plan.priceUgx * 12;
  const yearlyPrice = plan.yearlyPriceUgx;
  return monthlyTotal - yearlyPrice;
};

/**
 * Get the discount percentage for yearly billing
 */
export const getYearlyDiscountPercent = (planId: PlanId): number => {
  const savings = getYearlySavings(planId);
  const monthlyTotal = PLANS[planId].priceUgx * 12;
  return Math.round((savings / monthlyTotal) * 100);
};
