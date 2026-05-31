import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTenant } from "@/context/TenantContext";
import { useBar } from "@/context/BarContext";
import { loadAllTenantSnapshots } from "@/lib/superadmin-store";
import {
  flattenMenuItemsAcrossTenants,
  summarizeTenantsByDrinks,
} from "@/lib/superadmin-catalog";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Search, Wine, TrendingDown, Building2, ArrowUpDown } from "lucide-react";

type SortKey = "price" | "margin" | "name";

export default function AdminMenuInsights() {
  const { allTenants } = useTenant();
  const { formatPrice } = useBar();
  const snaps = useMemo(() => loadAllTenantSnapshots(), []);
  const [qVenues, setQVenues] = useState("");
  const [qItems, setQItems] = useState("");
  const [sortItems, setSortItems] = useState<SortKey>("price");

  const tenantSummaries = useMemo(
    () => summarizeTenantsByDrinks(allTenants, snaps),
    [allTenants, snaps]
  );

  const filteredVenues = useMemo(() => {
    const t = qVenues.trim().toLowerCase();
    if (!t) return tenantSummaries;
    return tenantSummaries.filter((row) => row.tenantName.toLowerCase().includes(t));
  }, [tenantSummaries, qVenues]);

  const flatItems = useMemo(
    () => flattenMenuItemsAcrossTenants(allTenants, snaps),
    [allTenants, snaps]
  );

  const maxDrinks = useMemo(
    () => Math.max(1, ...tenantSummaries.map((r) => r.drinkCount)),
    [tenantSummaries]
  );

  const cheapestItems = useMemo(() => {
    const term = qItems.trim().toLowerCase();
    let rows = term
      ? flatItems.filter(
          (r) =>
            r.name.toLowerCase().includes(term) ||
            r.tenantName.toLowerCase().includes(term) ||
            r.category.toLowerCase().includes(term)
        )
      : [...flatItems];
    if (sortItems === "price") {
      rows.sort((a, b) => a.price - b.price);
    } else if (sortItems === "margin") {
      rows.sort((a, b) => {
        const ma = a.marginPct ?? -1;
        const mb = b.marginPct ?? -1;
        return ma - mb;
      });
    } else {
      rows.sort((a, b) => a.name.localeCompare(b.name));
    }
    return rows.slice(0, 40);
  }, [flatItems, qItems, sortItems]);

  const avgMenuDepth =
    tenantSummaries.length > 0
      ? tenantSummaries.reduce((s, r) => s + r.drinkCount, 0) / tenantSummaries.length
      : 0;

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Catalog intelligence
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Menus & pricing
        </h1>
        <p className="text-sm text-muted-foreground max-w-2xl">
          Cross-venue view of menu size and list prices from synced snapshots. Use it to spot thin
          menus, bargain SKUs, and venues that still need{" "}
          <span className="text-foreground font-medium">cost price</span> for margin tracking.
        </p>
      </header>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <MiniStat label="Venues" value={allTenants.length} />
        <MiniStat label="Menu items" value={flatItems.length} />
        <MiniStat label="Avg items / venue" value={avgMenuDepth.toFixed(1)} />
        <MiniStat
          label="Items with cost"
          value={flatItems.filter((i) => i.costPrice != null).length}
        />
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            <div>
              <h2 className="text-base font-semibold text-foreground">Largest menus</h2>
              <p className="text-xs text-muted-foreground">Bars ranked by drink count</p>
            </div>
          </div>
          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Filter venues…"
              value={qVenues}
              onChange={(e) => setQVenues(e.target.value)}
              className="pl-9 w-56"
            />
          </div>
        </div>

        <Card className="overflow-hidden divide-y divide-border">
          {filteredVenues.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground text-center">No venues match your filter.</p>
          ) : (
            filteredVenues.map((row, idx) => (
              <div
                key={row.tenantId}
                className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 hover:bg-muted/40 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="text-xs font-mono text-muted-foreground w-6 tabular-nums">
                    #{idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-foreground truncate">{row.tenantName}</p>
                    <p className="text-xs text-muted-foreground">
                      Avg list {formatPrice(row.avgPrice)} · min {formatPrice(row.minPrice)} · max{" "}
                      {formatPrice(row.maxPrice)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 sm:w-[200px] shrink-0">
                  <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary/80"
                      style={{ width: `${(row.drinkCount / maxDrinks) * 100}%` }}
                    />
                  </div>
                  <Badge variant="secondary" className="tabular-nums shrink-0">
                    {row.drinkCount} drinks
                  </Badge>
                </div>
                <div className="text-xs text-muted-foreground sm:w-28 shrink-0 text-right">
                  {row.itemsWithCostPrice}/{row.drinkCount} with cost
                </div>
              </div>
            ))
          )}
        </Card>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex items-center gap-2">
            <TrendingDown className="h-5 w-5 text-amber-600" />
            <div>
              <h2 className="text-base font-semibold text-foreground">Lowest list prices</h2>
              <p className="text-xs text-muted-foreground">
                Cheapest SKUs platform-wide (watch for loss-leaders)
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search item, venue, category…"
                value={qItems}
                onChange={(e) => setQItems(e.target.value)}
                className="pl-9 w-64"
              />
            </div>
            <div className="flex rounded-md border border-border p-0.5 bg-muted/30">
              {(
                [
                  ["price", "Price"],
                  ["margin", "Margin %"],
                  ["name", "Name"],
                ] as const
              ).map(([key, label]) => (
                <Button
                  key={key}
                  type="button"
                  size="sm"
                  variant={sortItems === key ? "secondary" : "ghost"}
                  className="h-8 text-xs"
                  onClick={() => setSortItems(key)}
                >
                  {key === "price" && <ArrowUpDown className="h-3 w-3 mr-1 opacity-60" />}
                  {label}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[760px]">
              <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wider">
                <tr>
                  <th className="text-left p-3">Item</th>
                  <th className="text-left p-3">Venue</th>
                  <th className="text-left p-3">Category</th>
                  <th className="text-right p-3">List price</th>
                  <th className="text-right p-3">Cost</th>
                  <th className="text-right p-3">Margin</th>
                </tr>
              </thead>
              <tbody>
                {cheapestItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-muted-foreground">
                      No menu items in snapshots yet.
                    </td>
                  </tr>
                ) : (
                  cheapestItems.map((r) => (
                    <tr key={`${r.tenantId}-${r.drinkId}`} className="border-t border-border hover:bg-muted/30">
                      <td className="p-3">
                        <span className="text-foreground font-medium">{r.name}</span>
                      </td>
                      <td className="p-3 text-muted-foreground">{r.tenantName}</td>
                      <td className="p-3">
                        <Badge variant="outline" className="text-[10px]">
                          {r.category}
                        </Badge>
                      </td>
                      <td className="p-3 text-right tabular-nums font-medium">{formatPrice(r.price)}</td>
                      <td className="p-3 text-right tabular-nums text-muted-foreground">
                        {r.costPrice != null ? formatPrice(r.costPrice) : "—"}
                      </td>
                      <td className="p-3 text-right tabular-nums">
                        {r.marginPct != null ? (
                          <span
                            className={
                              r.marginPct < 25
                                ? "text-amber-700 dark:text-amber-400"
                                : "text-emerald-700 dark:text-emerald-400"
                            }
                          >
                            {r.marginPct.toFixed(0)}%
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
        <p className="text-[11px] text-muted-foreground flex items-center gap-2">
          <Wine className="h-3.5 w-3.5 shrink-0" />
          Showing top 40 rows for the current sort. Full inventory grid lives under{" "}
          <Link to="/admin/inventory" className="text-primary hover:underline">
            Inventory
          </Link>
          .
        </p>
      </section>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <Card className="p-3">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="text-xl font-bold text-foreground tabular-nums mt-0.5">{value}</p>
    </Card>
  );
}
