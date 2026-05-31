import { supabase } from "@/utils/supabase";
import type { PlanId, Subscription } from "@/types/subscription";

type SubscriptionRow = {
  planId: PlanId;
  startedAt: string;
  renewsAt: string;
  cancelAtPeriodEnd?: boolean;
  paymentMethodTail?: string;
  paymentMethodKind?: "card" | "mobile_money";
};

function parseSubscriptionJson(raw: unknown): Subscription | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as SubscriptionRow;
  if (!o.planId || !o.startedAt || !o.renewsAt) return null;
  return {
    planId: o.planId,
    startedAt: o.startedAt,
    renewsAt: o.renewsAt,
    cancelAtPeriodEnd: o.cancelAtPeriodEnd,
    paymentMethodTail: o.paymentMethodTail,
    paymentMethodKind: o.paymentMethodKind,
  };
}

export async function fetchTenantSubscription(tenantId: string): Promise<Subscription | null> {
  const { data, error } = await supabase.rpc("get_tenant_subscription", {
    _tenant_id: tenantId,
  });

  if (error) {
    if (
      error.message?.toLowerCase().includes('authenticat') ||
      error.code === 'PGRST301' ||
      error.code === 'PGRST302'
    ) {
      console.error("fetchTenantSubscription - AUTH ERROR:", error);
      throw error;
    }
    console.error("fetchTenantSubscription:", error);
    return null;
  }

  return parseSubscriptionJson(data);
}

export interface TenantSubscriptionRow {
  tenantId: string;
  subscription: Subscription;
}

export async function fetchAllTenantSubscriptions(): Promise<TenantSubscriptionRow[]> {
  const { data, error } = await supabase.rpc("list_all_tenant_subscriptions");

  if (error) {
    console.error("fetchAllTenantSubscriptions:", error);
    return [];
  }

  return (data ?? [])
    .map((row: { tenant_id: string; subscription: unknown }) => {
      const sub = parseSubscriptionJson(row.subscription);
      if (!sub) return null;
      return { tenantId: row.tenant_id, subscription: sub };
    })
    .filter((r): r is TenantSubscriptionRow => r !== null);
}

export async function adminSetTenantPlan(tenantId: string, planId: PlanId): Promise<Subscription | null> {
  const { data, error } = await supabase.rpc("admin_set_tenant_subscription_plan", {
    _tenant_id: tenantId,
    _plan_id: planId,
  });

  if (error) {
    console.error("adminSetTenantPlan:", error);
    throw new Error(error.message);
  }

  return parseSubscriptionJson(data);
}

export async function adminStackTenantRenewal(tenantId: string): Promise<Subscription | null> {
  const { data, error } = await supabase.rpc("admin_stack_tenant_subscription", {
    _tenant_id: tenantId,
  });

  if (error) {
    console.error("adminStackTenantRenewal:", error);
    throw new Error(error.message);
  }

  return parseSubscriptionJson(data);
}

export async function setCancelAtPeriodEnd(
  tenantId: string,
  cancel: boolean
): Promise<Subscription | null> {
  const { data, error } = await supabase.rpc("set_subscription_cancel_at_period_end", {
    _tenant_id: tenantId,
    _cancel: cancel,
  });

  if (error) {
    console.error("setCancelAtPeriodEnd:", error);
    throw new Error(error.message);
  }

  return parseSubscriptionJson(data);
}
