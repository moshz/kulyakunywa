import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
  ReactNode,
  useRef,
} from "react";
import { supabase } from "@/utils/supabase";
import { useTenant } from "./TenantContext";
import { useSync } from "./SyncContext";
import { syncManager } from "@/lib/sync-manager";
import {
  PLANS,
  Plan,
  PlanId,
  Subscription,
  newTrial,
  renewPaid,
  daysRemaining,
  isTrialExpired,
  isPaidPastDue,
} from "@/types/subscription";
import {
  fetchTenantSubscription,
  setCancelAtPeriodEnd,
} from "@/services/subscriptions";

interface SubscriptionContextType {
  subscription: Subscription;
  plan: Plan;
  /** Alias for plan — used by branch components */
  currentPlan: Plan;
  daysLeft: number;
  isTrial: boolean;
  isExpired: boolean;
  isPastDue: boolean;
  isLocked: boolean;
  isLoading: boolean;
  hasFeature: (feature: PremiumFeature) => boolean;
  withinLimit: (limit: PlanLimit, current: number) => boolean;
  refreshSubscription: () => Promise<void>;
  startTrial: () => void;
  upgrade: (planId: Exclude<PlanId, "trial">, paymentMethodTail?: string, kind?: "card" | "mobile_money") => void;
  applySubscription: (sub: Subscription) => void;
  cancelAtPeriodEnd: () => Promise<void>;
  resumeSubscription: () => Promise<void>;
}

export type PremiumFeature =
  | "happy_hour"
  | "membership_tiers"
  | "cover_minspend"
  | "split_bill_print"
  | "zone_xreport"
  | "live_status";

export type PlanLimit = "tables" | "staff" | "zones";

const PREMIUM_FEATURES: PremiumFeature[] = [
  "happy_hour",
  "membership_tiers",
  "cover_minspend",
  "split_bill_print",
  "zone_xreport",
  "live_status",
];

const SubscriptionContext = createContext<SubscriptionContextType | null>(null);

const lsKey = (tenantId: string) => `bar-os:${tenantId}:subscription`;
const trialStartedKey = (tenantId: string) => `bar-os:${tenantId}:trial-started`;

const loadCache = (tenantId: string): Subscription | null => {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(lsKey(tenantId));
    if (raw) return JSON.parse(raw) as Subscription;
  } catch {
    /* noop */
  }
  return null;
};

const saveCache = (tenantId: string, sub: Subscription) => {
  try {
    localStorage.setItem(lsKey(tenantId), JSON.stringify(sub));
  } catch {
    /* noop */
  }
};

const wasTrialStarted = (tenantId: string): boolean => {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(trialStartedKey(tenantId)) === "true";
  } catch {
    return false;
  }
};

const markTrialStarted = (tenantId: string) => {
  try {
    localStorage.setItem(trialStartedKey(tenantId), "true");
  } catch {
    /* noop */
  }
};

const getInitialSubscription = (tenantId: string): Subscription => {
  const cached = loadCache(tenantId);
  if (cached) return cached;
  if (wasTrialStarted(tenantId)) return newTrial();
  const trial = newTrial();
  markTrialStarted(tenantId);
  return trial;
};

export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const { currentTenant, isAuthLoading } = useTenant();
  const { registerSync } = useSync();
  const tenantId = currentTenant?.id ?? "anon";
  const tenantIdRef = useRef(tenantId);
  tenantIdRef.current = tenantId;

  const [subscription, setSubscription] = useState<Subscription>(() => getInitialSubscription(tenantId));
  const [isLoading, setIsLoading] = useState(true);

  const refreshSubscription = useCallback(async () => {
    if (!currentTenant?.id) {
      setIsLoading(false);
      return;
    }

    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session?.access_token) {
        console.warn("refreshSubscription: no valid session token, skipping");
        setIsLoading(false);
        return;
      }
    } catch (error) {
      console.warn("refreshSubscription: session check failed", error);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const remote = await fetchTenantSubscription(currentTenant.id);
      if (remote) {
        setSubscription(remote);
        saveCache(currentTenant.id, remote);
        if (remote.planId === "trial") markTrialStarted(currentTenant.id);
      } else {
        const local = getInitialSubscription(currentTenant.id);
        setSubscription(local);
        saveCache(currentTenant.id, local);
      }
    } catch (error) {
      console.error("refreshSubscription failed:", error);
      const local = getInitialSubscription(currentTenant.id);
      setSubscription(local);
      saveCache(currentTenant.id, local);
    } finally {
      setIsLoading(false);
    }
  }, [currentTenant?.id]);

  useEffect(() => {
    if (isAuthLoading) return;

    if (!currentTenant?.id) {
      setSubscription(newTrial());
      setIsLoading(false);
      return;
    }

    const cached = loadCache(currentTenant.id);
    if (cached) {
      setSubscription(cached);
    } else {
      const initial = getInitialSubscription(currentTenant.id);
      setSubscription(initial);
      saveCache(currentTenant.id, initial);
    }

    void refreshSubscription();
  }, [currentTenant?.id, refreshSubscription, isAuthLoading]);

  const syncSubscription = useCallback(async () => {
    const tid = tenantIdRef.current;
    if (!tid || tid === "anon") return;
    try {
      const remote = await fetchTenantSubscription(tid);
      if (remote) {
        setSubscription(remote);
        saveCache(tid, remote);
      }
    } catch (e) {
      console.error("Sync subscription failed:", e);
    }
  }, []);

  useEffect(() => {
    if (!currentTenant?.id) return;
    registerSync("subscription", syncSubscription);
  }, [currentTenant?.id, registerSync, syncSubscription]);

  useEffect(() => {
    if (currentTenant?.id) saveCache(currentTenant.id, subscription);
  }, [currentTenant?.id, subscription]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (!currentTenant?.id || e.key !== lsKey(currentTenant.id) || !e.newValue) return;
      try {
        setSubscription(JSON.parse(e.newValue));
      } catch {
        /* noop */
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [currentTenant?.id]);

  const plan = PLANS[subscription.planId];
  const daysLeft = daysRemaining(subscription);
  const isTrial = subscription.planId === "trial";
  const isExpired = isTrialExpired(subscription);
  const isPastDue = isPaidPastDue(subscription);
  const isLocked = isExpired || isPastDue;

  const hasFeature = (feature: PremiumFeature) => {
    if (isLocked) return false;
    if (subscription.planId === "trial") return true;
    if (subscription.planId === "premium") return true;
    return !PREMIUM_FEATURES.includes(feature);
  };

  const withinLimit = (limit: PlanLimit, current: number) => {
    const map: Record<PlanLimit, number | undefined> = {
      tables: plan.maxTables,
      staff: plan.maxStaff,
      zones: plan.maxZones,
    };
    const cap = map[limit];
    if (cap === undefined) return true;
    return current < cap;
  };

  const applySubscription = (sub: Subscription) => {
    setSubscription(sub);
    if (currentTenant?.id) saveCache(currentTenant.id, sub);
  };

  const startTrial = () => {
    const trial = newTrial();
    if (currentTenant?.id) markTrialStarted(currentTenant.id);
    applySubscription(trial);
  };

  const upgrade: SubscriptionContextType["upgrade"] = (planId, tail, kind) =>
    applySubscription(renewPaid(planId, tail, kind));

  const cancelAtPeriodEnd = async () => {
    if (!currentTenant?.id) return;
    const updated = await setCancelAtPeriodEnd(currentTenant.id, true);
    if (updated) applySubscription(updated);
  };

  const resumeSubscription = async () => {
    if (!currentTenant?.id) return;
    const updated = await setCancelAtPeriodEnd(currentTenant.id, false);
    if (updated) applySubscription(updated);
  };

  const value = useMemo<SubscriptionContextType>(
    () => ({
      subscription,
      plan,
      currentPlan: plan,
      daysLeft,
      isTrial,
      isExpired,
      isPastDue,
      isLocked,
      isLoading,
      hasFeature,
      withinLimit,
      refreshSubscription,
      startTrial,
      upgrade,
      applySubscription,
      cancelAtPeriodEnd,
      resumeSubscription,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [subscription, isLoading, plan, daysLeft, isTrial, isExpired, isPastDue, isLocked]
  );

  return <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>;
}

export function useSubscription() {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) throw new Error("useSubscription must be used within SubscriptionProvider");
  return ctx;
}
