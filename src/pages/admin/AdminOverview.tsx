import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTenant } from "@/context/TenantContext";
import {
  loadAllTenantSnapshots,
  computePlatformMetrics,
  mergeSnapshotsWithSubscriptions,
} from "@/lib/superadmin-store";
import { loadAllSubscriptionsFromDb } from "@/lib/subscription-analytics";
import { summarizeTenantsByDrinks } from "@/lib/superadmin-catalog";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Building2,
  TrendingUp,
  Users,
  Package,
  ClipboardList,
  Crown,
  Wallet,
  AlertCircle,
  BarChart3,
  ArrowRight,
} from "lucide-react";
import { formatUgx, PLANS } from "@/types/subscription";

export default function AdminOverview() {
  const { allTenants, allMembers } = useTenant();
  const [dbSubs, setDbSubs] = useState<Awaited<ReturnType<typeof loadAllSubscriptionsFromDb>>>([]);

  useEffect(() => {
    void loadAllSubscriptionsFromDb().then(setDbSubs);
  }, []);

  const { metrics, snaps, drinkLeaders } = useMemo(() => {
    const raw = loadAllTenantSnapshots();
    const snaps = mergeSnapshotsWithSubscriptions(
      raw,
      dbSubs.map((r) => ({ tenantId: r.tenantId, subscription: r.sub }))
    );
    const staffCounts: Record<string, number> = {};
    for (const m of allMembers) {
      staffCounts[m.tenantId] = (staffCounts[m.tenantId] ?? 0) + 1;
    }
    const drinkLeaders = summarizeTenantsByDrinks(allTenants, snaps).slice(0, 5);
    return { metrics: computePlatformMetrics(snaps, staffCounts), snaps, drinkLeaders };
  }, [allMembers, allTenants, dbSubs]);

  const conversionDenom = metrics.trialActive + metrics.trialExpired + metrics.paidActive + metrics.pastDue;
  const conversion = conversionDenom > 0
    ? Math.round(((metrics.paidActive + metrics.pastDue) / conversionDenom) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Platform Overview</h1>
        <p className="text-sm text-muted-foreground mt-1">
          System-wide metrics across all registered bars and restaurants.
        </p>
      </header>

      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        <Stat icon={Building2} label="Tenants" value={metrics.totalTenants} sub={`${metrics.activeTenants} active`} />
        <Stat icon={Wallet} label="MRR" value={formatUgx(metrics.mrrUgx)} sub={`ARR ${formatUgx(metrics.arrUgx)}`} />
        <Stat icon={TrendingUp} label="Trial → Paid" value={`${conversion}%`} sub={`${metrics.paidActive} paying`} />
        <Stat icon={ClipboardList} label="Orders" value={metrics.totalOrders.toLocaleString()} sub={`${formatUgx(metrics.totalRevenueUgx)} GMV`} />
        <Stat icon={Users} label="Staff seats" value={metrics.totalStaff} />
        <Stat icon={Package} label="Tables tracked" value={metrics.totalTables} />
        <Stat icon={Crown} label="Loyalty members" value={metrics.totalLoyaltyMembers} />
        <Stat icon={AlertCircle} label="Past due" value={metrics.pastDue} sub={`${metrics.trialExpired} trial expired`} />
      </section>

      <section className="flex flex-col sm:flex-row gap-4 items-start justify-between rounded-xl border border-border bg-card p-4 sm:p-5">
        <div className="flex gap-3">
          <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-foreground">Menu & pricing intelligence</h2>
            <p className="text-xs text-muted-foreground mt-1 max-w-xl">
              See which venues carry the largest menus, find the cheapest list prices, and audit
              margin coverage (cost price) across the platform.
            </p>
            <ul className="mt-3 space-y-1.5 text-xs text-muted-foreground">
              {drinkLeaders.length === 0 ? (
                <li>No menu snapshots yet — open each venue once to sync local data.</li>
              ) : (
                drinkLeaders.map((d, i) => (
                  <li key={d.tenantId} className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-muted-foreground w-4">{i + 1}.</span>
                    <span className="text-foreground font-medium">{d.tenantName}</span>
                    <span className="text-muted-foreground">
                      · {d.drinkCount} drinks · {d.itemsWithCostPrice}/{d.drinkCount} with cost
                    </span>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
        <Button asChild variant="secondary" className="shrink-0 gap-2">
          <Link to="/admin/menu-insights">
            Open insights
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </section>

      <section>
        <h2 className="text-sm font-semibold text-foreground mb-2">Tenants by plan</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(["trial", "basic", "premium"] as const).map((p) => {
            const count = snaps.filter((s) => s.subscription?.planId === p).length;
            return (
              <Card key={p} className="p-4">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">{PLANS[p].name}</p>
                <p className="text-2xl font-bold text-foreground mt-1">{count}</p>
                <p className="text-xs text-muted-foreground mt-1">{formatUgx(PLANS[p].priceUgx)}/mo</p>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function Stat({
  icon: Icon, label, value, sub,
}: { icon: React.ComponentType<{ className?: string }>; label: string; value: string | number; sub?: string }) {
  return (
    <Card className="p-3 sm:p-4">
      <div className="flex items-center gap-2 text-muted-foreground text-xs">
        <Icon className="h-3.5 w-3.5" />
        <span className="truncate">{label}</span>
      </div>
      <p className="mt-1 text-lg sm:text-xl font-bold text-foreground truncate">{value}</p>
      {sub && <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{sub}</p>}
    </Card>
  );
}
