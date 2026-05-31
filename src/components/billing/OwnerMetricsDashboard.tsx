import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { useTenant } from "@/context/TenantContext";
import { loadAllSubscriptionsFromDb, computeMetrics } from "@/lib/subscription-analytics";
import { PLANS, formatUgx } from "@/types/subscription";
import { Crown, TrendingUp, Users, AlertTriangle, Sparkles, BarChart3 } from "lucide-react";

/**
 * Platform-wide subscription analytics dashboard
 * Only visible to super admins - shows metrics across all tenants
 */
export function OwnerMetricsDashboard() {
  const { isSuperAdmin } = useTenant();
  const [snaps, setSnaps] = useState<Awaited<ReturnType<typeof loadAllSubscriptionsFromDb>>>([]);

  useEffect(() => {
    const refresh = () => void loadAllSubscriptionsFromDb().then(setSnaps);
    refresh();
    const id = setInterval(refresh, 30_000);
    return () => clearInterval(id);
  }, []);

  const m = useMemo(() => computeMetrics(snaps), [snaps]);

  // Only show to super admins - this is platform-wide data
  if (!isSuperAdmin) return null;

  const stats = [
    { label: "Active tenants", value: m.activeByPlan.trial + m.activeByPlan.basic + m.activeByPlan.premium, icon: Users, color: "text-primary", bg: "bg-primary/10" },
    { label: "Monthly revenue", value: formatUgx(m.mrrUgx), icon: TrendingUp, color: "text-success", bg: "bg-success/10" },
    { label: "Annual run-rate", value: formatUgx(m.arrUgx), icon: BarChart3, color: "text-foreground", bg: "bg-muted" },
    { label: "Trial conversion", value: `${m.trialConversionRate.toFixed(1)}%`, icon: Sparkles, color: "text-warning", bg: "bg-warning/10" },
  ];

  const planRows = (["trial", "basic", "premium"] as const).map((id) => ({
    id,
    plan: PLANS[id],
    active: m.activeByPlan[id],
    total: m.totalByPlan[id],
  }));

  return (
    <Card className="p-5 space-y-5 border-primary/30 bg-gradient-to-br from-primary/5 to-transparent">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Crown className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">Platform Subscription Analytics</h2>
          <span className="text-[10px] uppercase font-bold text-destructive bg-destructive/10 px-1.5 py-0.5 rounded">Super Admin Only</span>
        </div>
        <p className="text-[11px] text-muted-foreground">{m.total} tenant{m.total === 1 ? "" : "s"} tracked</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="p-3 rounded-lg border border-border bg-card">
            <div className={`h-8 w-8 rounded-md ${s.bg} flex items-center justify-center mb-2`}>
              <s.icon className={`h-4 w-4 ${s.color}`} />
            </div>
            <p className="text-lg font-semibold text-foreground">{s.value}</p>
            <p className="text-[11px] text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      <div>
        <p className="text-xs font-medium text-muted-foreground mb-2">Active tenants per plan</p>
        <div className="space-y-2">
          {planRows.map((r) => {
            const pct = m.total > 0 ? (r.total / m.total) * 100 : 0;
            return (
              <div key={r.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">{r.plan.name}</span>
                  <span className="text-muted-foreground">
                    {r.active} active{r.total !== r.active && <> · {r.total - r.active} expired</>} · {r.plan.priceUgx === 0 ? "Free" : formatUgx(r.plan.priceUgx) + "/mo"}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className={`h-full ${
                      r.id === "premium" ? "bg-primary"
                        : r.id === "basic" ? "bg-success"
                        : "bg-warning"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <div className="p-2.5 rounded-md border border-border">
          <p className="text-muted-foreground">Trials active</p>
          <p className="text-base font-semibold text-foreground">{m.trialActive}</p>
        </div>
        <div className="p-2.5 rounded-md border border-border">
          <p className="text-muted-foreground">Trials expired</p>
          <p className="text-base font-semibold text-foreground">{m.trialExpired}</p>
        </div>
        <div className="p-2.5 rounded-md border border-border">
          <p className="text-muted-foreground">Converted to paid</p>
          <p className="text-base font-semibold text-success">{m.trialConverted}</p>
        </div>
        <div className="p-2.5 rounded-md border border-border">
          <p className="text-muted-foreground flex items-center gap-1"><AlertTriangle className="h-3 w-3" /> Past-due</p>
          <p className="text-base font-semibold text-destructive">{m.pastDue}</p>
        </div>
      </div>
    </Card>
  );
}
