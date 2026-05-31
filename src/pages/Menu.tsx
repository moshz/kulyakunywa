import { useDrinks } from "@/hooks/use-drinks";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import {
  X, Star, Loader2, RefreshCw, Package,
  Plus, Search, Edit, Trash2, AlertTriangle,
  Settings2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { DrinkCategory, Order } from "@/types/bar";
import { useTenant } from "@/context/TenantContext";
import { OrdersService } from "@/services/orders";
import { toast } from "sonner";

const CATEGORIES: DrinkCategory[] = ["Cocktails", "Beer", "Wine", "Spirits", "Mocktails", "Soft Drinks", "Snacks"];
const UNITS = ["Liters", "ml", "Bottles", "Cans", "Glasses", "Shots", "Pieces", "Kg", "Grams"];
const EMOJIS = ["🍹","🍸","🥃","🍷","🥂","🍾","🍺","🍶","🥤","🧃","💧","☕","🍵","🍗","🍟","🥜","🍕","🍔","🌮","🍰","🫔","🥗","🍛","🌭","🥪","🌯","🥙","🍖","🥩","🍠","🍳","🥚","🥞","🧇","🍞","🥐","🥨","🧀","🍝","🍜","🍲","🍣","🍤","🍱","🍚","🍢","🍡","🍧","🍨","🍦","🎂","🧁","🍩","🍪","🍫","🍿"];

function formatPrice(price: number, country?: string) {
  const c = country || "UG";
  const symbol = c === "UG" ? "UGX" : "$";
  return `${symbol} ${Math.round(price).toLocaleString()}`;
}

export default function Menu() {
  const { drinks, loading, error, updateDrink, addDrink, removeDrink, refreshDrinks } = useDrinks();
  const { currentTenant } = useTenant();
  const [view, setView] = useState<"menu" | "manage">("menu");
  const [filter, setFilter] = useState<string>("All");
  const [todayProfit, setTodayProfit] = useState<{ gross: number; servedOrders: number } | null>(null);

  // Management state
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: "", category: "" as DrinkCategory, price: 0, costPrice: 0,
    description: "", image: "", abv: 0, popular: false, available: true,
    unit: "", currentStock: 0, minStock: 0, sku: "",
  });

  const country = currentTenant?.countryCode;
  const tenantId = currentTenant?.id;

  const filtered = filter === "All" ? drinks : drinks.filter((d) => d.category === filter);

  const drinkCostById = useMemo(
    () => Object.fromEntries(drinks.map((d) => [d.id, d.costPrice])) as Record<string, number | undefined>,
    [drinks]
  );

  const menuEconomics = useMemo(() => {
    const withCost = drinks.filter((d) => d.costPrice != null && d.costPrice >= 0);
    const unitProfits = withCost.map((d) => d.price - (d.costPrice as number));
    const totalUnitPotential = unitProfits.reduce((s, u) => s + u, 0);
    const avgMarginPct =
      withCost.length > 0
        ? withCost.reduce((s, d) => {
            const c = d.costPrice as number;
            return s + (d.price > 0 ? ((d.price - c) / d.price) * 100 : 0);
          }, 0) / withCost.length
        : null;
    return { withCostCount: withCost.length, totalMenuItems: drinks.length, totalUnitPotential, avgMarginPct };
  }, [drinks]);

  const stockStats = useMemo(() => {
    const active = drinks.filter((d) => d.available);
    const stockValue = active.reduce((s, d) => s + ((d.currentStock ?? 0) * (d.costPrice ?? 0)), 0);
    const lowStock = active.filter((d) => (d.currentStock ?? 0) <= (d.minStock ?? 0) && (d.minStock ?? 0) > 0);
    const outOfStock = active.filter((d) => (d.currentStock ?? 0) === 0);
    return { stockValue, lowStockCount: lowStock.length, outOfStockCount: outOfStock.length, totalItems: drinks.length, availableCount: active.length };
  }, [drinks]);

  const searched = useMemo(() => {
    if (!search.trim()) return filtered;
    const q = search.toLowerCase();
    return filtered.filter((d) => d.name.toLowerCase().includes(q) || d.category.toLowerCase().includes(q) || (d.sku ?? "").toLowerCase().includes(q));
  }, [filtered, search]);

  useEffect(() => {
    if (!tenantId) {
      setTodayProfit(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const allOrders: Order[] = await OrdersService.getOrders(tenantId);
        if (cancelled) return;
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        const servedToday = allOrders.filter(
          (o) => o.status === "served" && new Date(o.createdAt) >= start
        );
        let gross = 0;
        for (const o of servedToday) {
          for (const it of o.items) {
            const unitCost = it.unitCost ?? drinkCostById[it.drinkId];
            if (unitCost == null) continue;
            gross += (it.price - unitCost) * it.quantity;
          }
        }
        setTodayProfit({ gross, servedOrders: servedToday.length });
      } catch {
        if (!cancelled) setTodayProfit(null);
      }
    })();
    return () => { cancelled = true; };
  }, [tenantId, drinkCostById]);

  const resetForm = () => {
    setForm({ name: "", category: "Cocktails" as DrinkCategory, price: 0, costPrice: 0, description: "", image: "🍹", abv: 0, popular: false, available: true, unit: "Bottles", currentStock: 0, minStock: 0, sku: "" });
    setEditId(null);
    setShowForm(false);
  };

  const openEdit = (d: typeof drinks[0]) => {
    setForm({
      name: d.name, category: d.category, price: d.price, costPrice: d.costPrice ?? 0,
      description: d.description, image: d.image, abv: d.abv ?? 0, popular: d.popular ?? false, available: d.available,
      unit: d.unit ?? "Bottles", currentStock: d.currentStock ?? 0, minStock: d.minStock ?? 0, sku: d.sku ?? "",
    });
    setEditId(d.id);
    setShowForm(true);
  };

  const openAdd = () => {
    resetForm();
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!tenantId || !form.name) return;
    setIsSubmitting(true);
    try {
      if (editId) {
        await updateDrink(editId, {
          name: form.name, category: form.category, price: form.price, costPrice: form.costPrice,
          description: form.description, image: form.image, abv: form.abv, popular: form.popular, available: form.available,
          unit: form.unit, currentStock: form.currentStock, minStock: form.minStock, sku: form.sku,
        });
        toast.success("Product updated");
      } else {
        await addDrink({
          name: form.name, category: form.category, price: form.price, costPrice: form.costPrice,
          description: form.description, image: form.image, abv: form.abv, popular: form.popular, available: form.available,
          unit: form.unit, currentStock: form.currentStock, minStock: form.minStock, sku: form.sku,
        });
        toast.success("Product added");
      }
      resetForm();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this product? This cannot be undone.")) return;
    try {
      await removeDrink(id);
      toast.success("Product deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    }
  };

  // ========== MENU VIEW ==========
  if (view === "menu") {
    if (loading) {
      return (
        <div className="space-y-6">
          <div className="flex items-center justify-center py-12">
            <div className="flex items-center gap-3 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Loading menu...</span>
            </div>
          </div>
        </div>
      );
    }

    if (error) {
      return (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-foreground">Menu</h1>
              <p className="text-sm text-muted-foreground">Customer-facing menu</p>
            </div>
            <button onClick={refreshDrinks} className="inline-flex items-center gap-1.5 text-[13px] font-medium h-8 px-3 rounded-md border border-border bg-background hover:bg-accent transition-colors">
              <RefreshCw className="h-4 w-4" /> Retry
            </button>
          </div>
          <Card className="p-6 text-center">
            <p className="text-destructive mb-4">{error}</p>
            <button onClick={refreshDrinks} className="inline-flex items-center gap-1.5 text-[13px] font-medium h-8 px-3 rounded-md border border-border bg-background hover:bg-accent transition-colors">
              Try Again
            </button>
          </Card>
        </div>
      );
    }

    if (!currentTenant) {
      return (
        <div className="space-y-6">
          <div className="flex items-center justify-center py-12">
            <Card className="p-6 text-center max-w-md">
              <h2 className="text-lg font-semibold mb-2">No Business Selected</h2>
              <p className="text-muted-foreground">Please select a business to view the menu.</p>
            </Card>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-foreground">Menu</h1>
            <p className="text-sm text-muted-foreground">{drinks.length} items · {drinks.filter((d) => d.available).length} available</p>
          </div>
          <button
            onClick={() => { setView("manage"); setSearch(""); }}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium h-8 px-3 rounded-md border border-border bg-background hover:bg-accent transition-colors"
          >
            <Settings2 className="h-4 w-4" /> Manage Products
          </button>
        </div>

        {(menuEconomics.withCostCount > 0 || todayProfit) && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {menuEconomics.withCostCount > 0 && (
              <>
                <Card className="p-4 border-border">
                  <p className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wide">Cost captured</p>
                  <p className="text-lg font-semibold text-foreground mt-1">
                    {menuEconomics.withCostCount} / {menuEconomics.totalMenuItems} items
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">Selling + cost set for margin math</p>
                </Card>
                <Card className="p-4 border-border">
                  <p className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wide">Avg. gross margin</p>
                  <p className="text-lg font-semibold text-foreground mt-1">
                    {menuEconomics.avgMarginPct != null ? `${menuEconomics.avgMarginPct.toFixed(1)}%` : "—"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">Among items with cost</p>
                </Card>
                <Card className="p-4 border-border">
                  <p className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wide">Unit profit (menu)</p>
                  <p className="text-lg font-semibold text-foreground mt-1">{formatPrice(menuEconomics.totalUnitPotential, country)}</p>
                  <p className="text-xs text-muted-foreground mt-1">Sum of (sell − cost) per line, qty 1</p>
                </Card>
              </>
            )}
            {todayProfit && (
              <Card className="p-4 border-success/30 bg-success/5">
                <p className="text-[10px] uppercase font-semibold text-success/90 tracking-wide">Today est. gross profit</p>
                <p className="text-lg font-semibold text-foreground mt-1">{formatPrice(todayProfit.gross, country)}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  From {todayProfit.servedOrders} served order{todayProfit.servedOrders !== 1 ? "s" : ""} (lines with cost)
                </p>
              </Card>
            )}
          </div>
        )}

        <div className="flex items-center gap-2 flex-wrap">
          {["All", ...CATEGORIES].map((c) => (
            <button
              key={c}
              onClick={() => setFilter(c)}
              className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${
                filter === c ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map((d) => (
            <Card key={d.id} className="p-4 hover:border-primary/40 transition-colors group">
              <div className="flex items-start justify-between mb-2">
                <div className="text-4xl">{d.image}</div>
                <div className="flex items-center gap-1">
                  {d.popular && <Star className="h-3.5 w-3.5 fill-warning text-warning" />}
                  <Switch checked={d.available} onCheckedChange={(v) => updateDrink(d.id, { available: v })} />
                </div>
              </div>
              <p className="text-sm font-semibold text-foreground truncate">{d.name}</p>
              <p className="text-[11px] text-muted-foreground mb-2">{d.category} · {d.abv ? `${d.abv}%` : "Non-alcoholic"}</p>
              <p className="text-xs text-muted-foreground line-clamp-2 min-h-[2rem]">{d.description}</p>
              <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
                <div>
                  <p className="text-sm font-semibold text-foreground">{formatPrice(d.price, country)}</p>
                  {d.costPrice != null && d.costPrice >= 0 && d.price > 0 && (
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Margin {(((d.price - d.costPrice) / d.price) * 100).toFixed(0)}% · +{formatPrice(d.price - d.costPrice, country)} / unit
                    </p>
                  )}
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => { setView("manage"); setSearch(d.name); }} className="p-1.5 rounded-md hover:bg-muted" title="Manage">
                    <Settings2 className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  // ========== MANAGEMENT VIEW ==========
  if (!currentTenant) return <div className="text-sm text-muted-foreground p-6">No business selected</div>;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Manage Products</h1>
          <p className="text-[13px] text-muted-foreground">Add, edit, and track stock for all menu items</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button onClick={() => setView("menu")} className="inline-flex items-center gap-1.5 text-[13px] font-medium h-8 px-3 rounded-md border border-border bg-background hover:bg-accent transition-colors">
            <Package className="h-4 w-4" /> Menu View
          </button>
          <button onClick={openAdd} className="inline-flex items-center gap-1.5 text-[13px] font-medium h-8 px-3 rounded-md bg-foreground text-background hover:bg-foreground/90 transition-colors">
            <Plus className="h-3.5 w-3.5" /> Add Product
          </button>
          <button onClick={refreshDrinks} disabled={loading} className="inline-flex items-center justify-center h-8 w-8 rounded-md border border-border bg-background hover:bg-accent transition-colors">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border rounded-lg overflow-hidden text-center">
        <div className="bg-card p-3">
          <p className="text-lg font-semibold text-foreground">{stockStats.totalItems}</p>
          <p className="text-[11px] text-muted-foreground">Total Products</p>
        </div>
        <div className="bg-card p-3">
          <p className="text-lg font-semibold text-foreground">{stockStats.availableCount}</p>
          <p className="text-[11px] text-muted-foreground">Available</p>
        </div>
        <div className="bg-card p-3">
          <p className="text-lg font-semibold text-foreground">{formatPrice(stockStats.stockValue, country)}</p>
          <p className="text-[11px] text-muted-foreground">Stock Value</p>
        </div>
        <div className="bg-card p-3">
          <p className="text-lg font-semibold text-amber-600">{stockStats.lowStockCount + stockStats.outOfStockCount}</p>
          <p className="text-[11px] text-muted-foreground">Low / Out of Stock</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative w-full max-w-xs">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search products..."
          className="w-full h-8 pl-8 pr-3 text-[13px] rounded-md border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-foreground/20 transition-colors"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <RefreshCw className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : searched.length === 0 ? (
        <div className="border border-border rounded-lg p-8 text-center">
          <Package className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">{search ? "No products match your search" : "No products yet"}</p>
          <button onClick={openAdd} className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium h-8 px-3 rounded-md bg-foreground text-background hover:bg-foreground/90 transition-colors">
            <Plus className="h-3.5 w-3.5" /> Add Product
          </button>
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-muted/30 text-left">
                <th className="text-[11px] font-medium text-muted-foreground px-4 py-2.5">Product</th>
                <th className="text-[11px] font-medium text-muted-foreground px-4 py-2.5">Category</th>
                <th className="text-[11px] font-medium text-muted-foreground px-4 py-2.5">Unit</th>
                <th className="text-[11px] font-medium text-muted-foreground px-4 py-2.5 text-right">In Stock</th>
                <th className="text-[11px] font-medium text-muted-foreground px-4 py-2.5 text-right">Reorder</th>
                <th className="text-[11px] font-medium text-muted-foreground px-4 py-2.5 text-right">Cost</th>
                <th className="text-[11px] font-medium text-muted-foreground px-4 py-2.5 text-right">Sell</th>
                <th className="text-[11px] font-medium text-muted-foreground px-4 py-2.5 text-right">Value</th>
                <th className="text-[11px] font-medium text-muted-foreground px-4 py-2.5 text-center">Status</th>
                <th className="w-16" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {searched.map((d) => {
                const low = (d.currentStock ?? 0) <= (d.minStock ?? 0) && (d.minStock ?? 0) > 0;
                const out = (d.currentStock ?? 0) === 0;
                const val = (d.currentStock ?? 0) * (d.costPrice ?? 0);
                return (
                  <tr key={d.id} className="hover:bg-accent/50 transition-colors group">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{d.image}</span>
                        <span className="text-[13px] font-medium text-foreground">{d.name}</span>
                        {d.sku && <span className="text-[10px] text-muted-foreground">SKU: {d.sku}</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[12px] text-muted-foreground">{d.category}</td>
                    <td className="px-4 py-3 text-[12px] text-muted-foreground">{d.unit || "—"}</td>
                    <td className="px-4 py-3 text-right">
                      <span className={`text-[13px] font-medium tabular-nums ${out ? "text-destructive" : low ? "text-amber-600" : "text-foreground"}`}>
                        {d.currentStock ?? 0}
                      </span>
                      {low && !out && <AlertTriangle className="h-3 w-3 inline ml-1 text-amber-500" />}
                    </td>
                    <td className="px-4 py-3 text-right text-[13px] text-muted-foreground tabular-nums">{d.minStock ?? 0}</td>
                    <td className="px-4 py-3 text-right text-[13px] text-foreground tabular-nums">{d.costPrice != null ? formatPrice(d.costPrice, country) : "—"}</td>
                    <td className="px-4 py-3 text-right text-[13px] text-foreground tabular-nums">{formatPrice(d.price, country)}</td>
                    <td className="px-4 py-3 text-right text-[13px] text-muted-foreground tabular-nums">{val > 0 ? formatPrice(val, country) : "—"}</td>
                    <td className="px-4 py-3 text-center">
                      <Switch checked={d.available} onCheckedChange={(v) => updateDrink(d.id, { available: v })} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => openEdit(d)} className="p-1 rounded hover:bg-muted transition-colors">
                          <Edit className="h-3.5 w-3.5 text-muted-foreground" />
                        </button>
                        <button onClick={() => handleDelete(d.id)} className="p-1 rounded hover:bg-destructive/10 transition-colors">
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Product Form Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={resetForm}>
          <div className="w-full max-w-lg bg-background border border-border rounded-xl shadow-lg max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-border">
              <h2 className="text-sm font-medium text-foreground">{editId ? "Edit Product" : "Add Product"}</h2>
              <button onClick={resetForm} className="h-7 w-7 flex items-center justify-center rounded hover:bg-secondary transition-colors">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="px-5 py-4 space-y-3 overflow-y-auto">
              <div>
                <label className="text-[11px] font-medium text-muted-foreground">Name *</label>
                <input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} placeholder="Moscow Mule" className="w-full h-8 mt-1 px-2.5 text-[13px] rounded-md border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-foreground/20" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-muted-foreground">Category</label>
                  <select value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value as DrinkCategory }))} className="w-full h-8 mt-1 px-2.5 text-[13px] rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-foreground/20">
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-medium text-muted-foreground">Icon</label>
                  <div className="flex gap-1 flex-wrap p-1.5 rounded-md border border-border mt-1 max-h-16 overflow-y-auto">
                    {EMOJIS.map((e, i) => (
                      <button key={i} onClick={() => setForm((p) => ({ ...p, image: e }))} className={`text-lg p-0.5 rounded ${form.image === e ? "bg-primary/15 ring-1 ring-primary" : "hover:bg-muted"}`}>{e}</button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-muted-foreground">Selling Price *</label>
                  <input type="number" min="0" step="0.01" value={form.price || ""} onChange={(e) => setForm((p) => ({ ...p, price: +e.target.value }))} className="w-full h-8 mt-1 px-2.5 text-[13px] rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-foreground/20" />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-muted-foreground">Cost Price</label>
                  <input type="number" min="0" step="0.01" value={form.costPrice || ""} onChange={(e) => setForm((p) => ({ ...p, costPrice: +e.target.value }))} className="w-full h-8 mt-1 px-2.5 text-[13px] rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-foreground/20" />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-medium text-muted-foreground">Description</label>
                <input value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} placeholder="Product description" className="w-full h-8 mt-1 px-2.5 text-[13px] rounded-md border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-foreground/20" />
              </div>

              {/* Stock section */}
              <div className="border-t border-border pt-3 mt-1">
                <p className="text-[11px] font-semibold text-foreground mb-2">Stock Tracking</p>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-medium text-muted-foreground">Unit</label>
                      <select value={form.unit} onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))} className="w-full h-8 mt-1 px-2.5 text-[13px] rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-foreground/20">
                        <option value="">None</option>
                        {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-muted-foreground">SKU</label>
                      <input value={form.sku} onChange={(e) => setForm((p) => ({ ...p, sku: e.target.value }))} placeholder="VOD-001" className="w-full h-8 mt-1 px-2.5 text-[13px] rounded-md border border-border bg-background text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-foreground/20" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-medium text-muted-foreground">In Stock</label>
                      <input type="number" min="0" step="1" value={form.currentStock} onChange={(e) => setForm((p) => ({ ...p, currentStock: +e.target.value }))} className="w-full h-8 mt-1 px-2.5 text-[13px] rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-foreground/20" />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-muted-foreground">Reorder at</label>
                      <input type="number" min="0" step="1" value={form.minStock} onChange={(e) => setForm((p) => ({ ...p, minStock: +e.target.value }))} className="w-full h-8 mt-1 px-2.5 text-[13px] rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-foreground/20" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-medium text-muted-foreground">ABV %</label>
                      <input type="number" min="0" max="100" step="0.1" value={form.abv} onChange={(e) => setForm((p) => ({ ...p, abv: +e.target.value }))} className="w-full h-8 mt-1 px-2.5 text-[13px] rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-foreground/20" />
                    </div>
                    <div className="flex items-end pb-1">
                      <label className="flex items-center gap-2 text-[12px] text-foreground cursor-pointer">
                        <input type="checkbox" checked={form.popular} onChange={(e) => setForm((p) => ({ ...p, popular: e.target.checked }))} className="rounded border-border" />
                        Popular <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 px-5 pb-4 pt-1 border-t border-border">
              <button onClick={resetForm} className="h-8 px-3 rounded-md text-[13px] font-medium border border-border bg-background hover:bg-accent transition-colors">Cancel</button>
              <button onClick={handleSave} disabled={!form.name || isSubmitting} className="h-8 px-4 rounded-md text-[13px] font-medium bg-foreground text-background hover:bg-foreground/90 transition-colors disabled:opacity-40">
                {isSubmitting ? "Saving..." : editId ? "Save Changes" : "Add Product"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
