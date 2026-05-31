import { useMemo, useState } from "react";
import { useTenant } from "@/context/TenantContext";
import { useBar } from "@/context/BarContext";
import { loadAllTenantSnapshots } from "@/lib/superadmin-store";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, AlertTriangle } from "lucide-react";

export default function AdminInventory() {
  const { allTenants } = useTenant();
  const { formatPrice } = useBar();
  const snaps = useMemo(() => loadAllTenantSnapshots(), []);
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const out: Array<{
      tenantId: string;
      tenantName: string;
      drinkId: string;
      name: string;
      category: string;
      price: number;
      costPrice: number | null;
      marginPct: number | null;
      stock: number;
    }> = [];
    for (const t of allTenants) {
      const snap = snaps.find((s) => s.tenantId === t.id);
      if (!snap) continue;
      for (const d of snap.drinks) {
        const price = d.price ?? 0;
        const c = d.costPrice;
        const costNum = c != null && c >= 0 ? c : null;
        const marginPct =
          costNum != null && price > 0 ? ((price - costNum) / price) * 100 : null;
        out.push({
          tenantId: t.id,
          tenantName: t.name,
          drinkId: d.id,
          name: d.name,
          category: d.category ?? "—",
          price,
          costPrice: costNum,
          marginPct,
          stock: (d as { stock?: number }).stock ?? 0,
        });
      }
    }
    const term = q.toLowerCase();
    return term
      ? out.filter((r) => r.name.toLowerCase().includes(term) || r.tenantName.toLowerCase().includes(term) || r.category.toLowerCase().includes(term))
      : out;
  }, [allTenants, snaps, q]);

  const lowStock = rows.filter((r) => r.stock > 0 && r.stock <= 5).length;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Catalog</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">Inventory</h1>
          <p className="text-sm text-muted-foreground">Menu items, list price, cost, and margin across every tenant.</p>
        </div>
        <div className="relative">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Search items, tenants…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9 w-72" />
        </div>
      </header>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatBox label="Total items" value={rows.length} />
        <StatBox label="Tenants" value={new Set(rows.map((r) => r.tenantId)).size} />
        <StatBox label="Low stock" value={lowStock} warn={lowStock > 0} />
        <StatBox label="Categories" value={new Set(rows.map((r) => r.category)).size} />
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[680px]">
            <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wider">
              <tr>
                <th className="text-left p-3">Item</th>
                <th className="text-left p-3">Tenant</th>
                <th className="text-left p-3">Category</th>
                <th className="text-right p-3">List</th>
                <th className="text-right p-3">Cost</th>
                <th className="text-right p-3">Margin</th>
                <th className="text-right p-3">Stock</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-muted-foreground">
                    No items found.
                  </td>
                </tr>
              )}
              {rows.map((r) => (
                <tr key={`${r.tenantId}-${r.drinkId}`} className="border-t border-border hover:bg-muted/30">
                  <td className="p-3 text-foreground font-medium">{r.name}</td>
                  <td className="p-3 text-muted-foreground">{r.tenantName}</td>
                  <td className="p-3">
                    <Badge variant="secondary">{r.category}</Badge>
                  </td>
                  <td className="p-3 text-right tabular-nums">{formatPrice(r.price)}</td>
                  <td className="p-3 text-right tabular-nums text-muted-foreground">
                    {r.costPrice != null ? formatPrice(r.costPrice) : "—"}
                  </td>
                  <td className="p-3 text-right tabular-nums text-muted-foreground">
                    {r.marginPct != null ? `${r.marginPct.toFixed(0)}%` : "—"}
                  </td>
                  <td className={"p-3 text-right tabular-nums " + (r.stock > 0 && r.stock <= 5 ? "text-amber-600" : "text-muted-foreground")}>
                    {r.stock > 0 && r.stock <= 5 ? (
                      <span className="inline-flex items-center gap-1 justify-end w-full">
                        <AlertTriangle className="h-3 w-3" />
                        {r.stock}
                      </span>
                    ) : (
                      r.stock
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function StatBox({ label, value, warn }: { label: string; value: number | string; warn?: boolean }) {
  return (
    <Card className="p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={"text-xl font-bold mt-1 " + (warn ? "text-warning" : "text-foreground")}>{value}</p>
    </Card>
  );
}
