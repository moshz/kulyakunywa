import { useMemo, useState, useCallback, useEffect } from "react";
import { useTenant } from "@/context/TenantContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  PLANS,
  PlanId,
  Subscription,
  isTrialExpired,
  isPaidPastDue,
  daysRemaining,
  formatUgx,
  TRIAL_DAYS,
  BILLING_PERIOD_DAYS,
} from "@/types/subscription";
import {
  fetchAllTenantSubscriptions,
  adminSetTenantPlan,
  adminStackTenantRenewal,
  type TenantSubscriptionRow,
} from "@/services/subscriptions";
import { toast } from "sonner";
import { CalendarClock, Loader2, RefreshCw, Sparkles } from "lucide-react";

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

export default function AdminSubscriptions() {
  const { allTenants } = useTenant();
  const [rows, setRows] = useState<TenantSubscriptionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmStack, setConfirmStack] = useState<{
    tenantId: string;
    tenantName: string;
    sub: Subscription;
    nextRenewsAt: string;
  } | null>(null);
  const [confirmTrial, setConfirmTrial] = useState<{ tenantId: string; tenantName: string } | null>(null);
  const [acting, setActing] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAllTenantSubscriptions();
      setRows(data);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load subscriptions");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const subByTenant = useMemo(() => {
    const map = new Map<string, Subscription>();
    for (const r of rows) map.set(r.tenantId, r.subscription);
    return map;
  }, [rows]);

  const tableRows = useMemo(() => {
    return allTenants.map((t) => {
      const sub = subByTenant.get(t.id);
      const expired = sub ? isTrialExpired(sub) || isPaidPastDue(sub) : false;
      return { tenant: t, sub, expired };
    });
  }, [allTenants, subByTenant]);

  const applyChangePlan = async (tenantId: string, planId: PlanId) => {
    setActing(`${tenantId}:plan`);
    try {
      await adminSetTenantPlan(tenantId, planId);
      await load();
      toast.success(`Plan updated to ${PLANS[planId].name}`, {
        description: "Billing period restarted from today.",
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to update plan");
    } finally {
      setActing(null);
    }
  };

  const applyStackRenewal = async () => {
    if (!confirmStack) return;
    setActing(`${confirmStack.tenantId}:renew`);
    try {
      const updated = await adminStackTenantRenewal(confirmStack.tenantId);
      setConfirmStack(null);
      await load();
      toast.success("Subscription renewed", {
        description: updated
          ? `New period end: ${formatDate(updated.renewsAt)}`
          : undefined,
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to renew");
    } finally {
      setActing(null);
    }
  };

  const applyGrantTrial = async () => {
    if (!confirmTrial) return;
    setActing(`${confirmTrial.tenantId}:trial`);
    try {
      await adminSetTenantPlan(confirmTrial.tenantId, "trial");
      setConfirmTrial(null);
      await load();
      toast.success("Trial granted", {
        description: `${confirmTrial.tenantName} has a fresh ${TRIAL_DAYS}-day trial.`,
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to grant trial");
    } finally {
      setActing(null);
    }
  };

  const openStackConfirm = (tenantId: string, tenantName: string, sub: Subscription) => {
    const periodDays = sub.planId === "trial" ? TRIAL_DAYS : BILLING_PERIOD_DAYS;
    const anchorMs = Math.max(Date.now(), new Date(sub.renewsAt).getTime());
    const nextRenewsAt = new Date(anchorMs + periodDays * 24 * 60 * 60 * 1000).toISOString();
    setConfirmStack({ tenantId, tenantName, sub, nextRenewsAt });
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Billing operations
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">Subscriptions</h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Manage venue plans and renewals. Changes are saved to the database and apply across all devices.
            Card payments via Stripe update subscriptions automatically through the webhook.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading} className="gap-2 shrink-0">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Refresh
        </Button>
      </header>

      <Card className="overflow-hidden border-border/80 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[880px]">
            <thead className="bg-muted/60 text-muted-foreground text-xs uppercase tracking-wider border-b border-border">
              <tr>
                <th className="text-left p-3 font-semibold">Tenant</th>
                <th className="text-left p-3 font-semibold">Plan</th>
                <th className="text-left p-3 font-semibold">Status</th>
                <th className="text-right p-3 font-semibold">Period ends</th>
                <th className="text-right p-3 font-semibold">Days left</th>
                <th className="text-right p-3 font-semibold">Price</th>
                <th className="text-right p-3 font-semibold">Renew</th>
                <th className="text-right p-3 font-semibold">Change plan</th>
              </tr>
            </thead>
            <tbody>
              {loading && tableRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-muted-foreground">
                    <Loader2 className="h-5 w-5 animate-spin inline-block mr-2" />
                    Loading subscriptions…
                  </td>
                </tr>
              ) : (
                tableRows.map((r) => {
                  const busy = acting?.startsWith(r.tenant.id) ?? false;
                  return (
                    <tr
                      key={r.tenant.id}
                      className="border-t border-border hover:bg-muted/40 transition-colors"
                    >
                      <td className="p-3 font-medium text-foreground">{r.tenant.name}</td>
                      <td className="p-3">
                        {r.sub ? (
                          <span className="text-foreground">{PLANS[r.sub.planId].name}</span>
                        ) : (
                          <span className="text-muted-foreground">No subscription</span>
                        )}
                      </td>
                      <td className="p-3">
                        {!r.sub ? (
                          <Badge variant="outline">Not set</Badge>
                        ) : r.expired ? (
                          <Badge variant="destructive">Expired / past due</Badge>
                        ) : r.sub.cancelAtPeriodEnd ? (
                          <Badge variant="secondary">Cancelling</Badge>
                        ) : (
                          <Badge className="bg-emerald-600/12 text-emerald-800 dark:text-emerald-300 border-emerald-600/25">
                            Active
                          </Badge>
                        )}
                      </td>
                      <td className="p-3 text-right text-muted-foreground tabular-nums text-xs">
                        {r.sub ? formatDate(r.sub.renewsAt) : "—"}
                      </td>
                      <td className="p-3 text-right tabular-nums">
                        {r.sub ? (
                          <span className={r.expired ? "text-destructive font-medium" : "text-muted-foreground"}>
                            {daysRemaining(r.sub)}d
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="p-3 text-right text-muted-foreground tabular-nums">
                        {r.sub ? formatUgx(PLANS[r.sub.planId].priceUgx) : "—"}
                      </td>
                      <td className="p-3 text-right">
                        {r.sub ? (
                          <Button
                            size="sm"
                            variant="default"
                            className="gap-1.5"
                            disabled={busy}
                            onClick={() => openStackConfirm(r.tenant.id, r.tenant.name, r.sub!)}
                          >
                            {busy && acting === `${r.tenant.id}:renew` ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CalendarClock className="h-3.5 w-3.5" />
                            )}
                            Renew
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="secondary"
                            className="gap-1.5"
                            disabled={busy}
                            onClick={() =>
                              setConfirmTrial({ tenantId: r.tenant.id, tenantName: r.tenant.name })
                            }
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            Start trial
                          </Button>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <Select
                          value={r.sub?.planId}
                          disabled={busy}
                          onValueChange={(v) => void applyChangePlan(r.tenant.id, v as PlanId)}
                        >
                          <SelectTrigger className="w-[132px] h-9 text-xs ml-auto">
                            <SelectValue placeholder="Set plan…" />
                          </SelectTrigger>
                          <SelectContent align="end">
                            <SelectItem value="trial">Trial</SelectItem>
                            <SelectItem value="basic">Basic</SelectItem>
                            <SelectItem value="premium">Premium</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-muted-foreground px-4 py-3 border-t border-border bg-muted/20">
          <strong>Renew</strong> adds {BILLING_PERIOD_DAYS} days after the current period end for paid plans, or{" "}
          {TRIAL_DAYS} days for trials. <strong>Change plan</strong> replaces the subscription and starts a new
          period from today.
        </p>
      </Card>

      <AlertDialog open={!!confirmStack} onOpenChange={(o) => !o && setConfirmStack(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Renew subscription?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>
                  <span className="font-medium text-foreground">{confirmStack?.tenantName}</span> — current plan:{" "}
                  {confirmStack?.sub ? PLANS[confirmStack.sub.planId].name : ""}.
                </p>
                <p>
                  New period end:{" "}
                  <span className="font-mono text-foreground">
                    {confirmStack ? formatDate(confirmStack.nextRenewsAt) : ""}
                  </span>
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void applyStackRenewal()} disabled={!!acting}>
              Confirm renewal
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!confirmTrial} onOpenChange={(o) => !o && setConfirmTrial(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Grant free trial?</AlertDialogTitle>
            <AlertDialogDescription>
              Start a {TRIAL_DAYS}-day trial for{" "}
              <span className="font-medium text-foreground">{confirmTrial?.tenantName}</span>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void applyGrantTrial()} disabled={!!acting}>
              Grant trial
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
