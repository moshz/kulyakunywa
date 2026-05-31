import { useState, useEffect, useCallback, useMemo } from 'react';
import type { BarTable, Drink, Order, OrderItem, TableTab } from '@/types/bar';
import { OrdersService } from '@/services/orders';
import { TabsService } from '@/services/tabs';
import { ServiceRequestsService } from '@/services/service-requests';
import { unbilledChargeRevenue } from '@/lib/chargeable-services';
import type { ServiceRequest } from '@/services/service-requests';

/** Resolved unit cost: line snapshot first, then current menu `costPrice`. */
function effectiveUnitCost(item: OrderItem, drinkCostById: Map<string, number>): number | null {
  if (item.unitCost != null && item.unitCost >= 0) return item.unitCost;
  const c = drinkCostById.get(item.drinkId);
  if (c != null && c >= 0) return c;
  return null;
}

function drinkCostMap(drinks: Drink[] | undefined): Map<string, number> {
  const m = new Map<string, number>();
  for (const d of drinks ?? []) {
    if (d.costPrice != null && d.costPrice >= 0) {
      m.set(d.id, d.costPrice);
    }
  }
  return m;
}

interface ReportsMetrics {
  totalRevenue: number;
  totalOrders: number;
  totalItems: number;
  averageTicket: number;
  todayRevenue: number;
  todayOrders: number;
  todayTabs: number;
  todayCovers: number;
  /** Distinct tab sessions with at least one served order in the selected date range. */
  periodDistinctTabs: number;
  /** Sum of party sizes for those tabs (from tab records, default 1 if unknown). */
  periodCovers: number;
  /** Sum of (unit cost × qty) for lines where cost is known (snapshot or menu). */
  todayCogsKnown: number;
  /** Revenue − COGS on those lines only. */
  todayGrossProfitKnown: number;
  /** Line revenue for today served orders where unit cost was known. */
  todayRevenueWithKnownCost: number;
  /** Line revenue for all items on today served orders (denominator for coverage). */
  todayLineRevenue: number;
  /** Gross profit ÷ revenue on costed lines (0 if none). */
  todayMarginOnCostedSalesPercent: number;
  /** Share of today’s line revenue that had a resolvable unit cost. */
  todayCostCoveragePercent: number;
  /** Served-order metrics for the full selected date range */
  periodRevenue: number;
  periodOrders: number;
  periodCogsKnown: number;
  periodGrossProfitKnown: number;
  periodMarginOnCostedSalesPercent: number;
  periodCostCoveragePercent: number;
  /** Charged water / extras not yet on order lines (legacy rows). */
  periodChargeRevenue: number;
  periodWaterRevenue: number;
  periodWaterBottles: number;
  hourlyBreakdown: Array<{ hour: number; revenue: number; orders: number }>;
  categoryBreakdown: Array<{
    category: string;
    revenue: number;
    quantity: number;
    orders: number;
    cogsKnown: number;
    grossProfitKnown: number;
  }>;
  topItems: Array<{
    name: string;
    quantity: number;
    revenue: number;
    category: string;
    cogsKnown: number;
    grossProfitKnown: number;
  }>;
  zoneSummary: Array<{ zone: string; orders: number; covers: number; revenue: number }>;
  peakHours: Array<{ hour: number; orderCount: number; revenue: number }>;
  dailyTrends: Array<{ date: string; revenue: number; orders: number; covers: number }>;
}

interface UseReportsDataOptions {
  tenantId: string;
  dateRange: {
    start: Date;
    end: Date;
  };
  enabled?: boolean;
  /** Current menu (for `costPrice` when order lines omit `unitCost`). */
  drinks?: Drink[];
  /** Floor tables (for zone attribution — same source as Orders). */
  tables?: BarTable[];
  /** Label for water lines in reports (from venue settings). */
  waterLabel?: string;
}

interface UseReportsDataReturn {
  metrics: ReportsMetrics;
  orders: Order[];
  tabs: TableTab[];
  serviceRequests: ServiceRequest[];
  loading: boolean;
  error: string | null;
  refreshData: () => Promise<void>;
  exportData: (format: 'csv' | 'json' | 'pdf') => Promise<void>;
  generateWhatsAppReport: () => string;
}

export function useReportsData({ 
  tenantId, 
  dateRange,
  enabled = true,
  drinks,
  tables,
  waterLabel = 'Bottled water',
}: UseReportsDataOptions): UseReportsDataReturn {
  const [orders, setOrders] = useState<Order[]>([]);
  const [tabs, setTabs] = useState<TableTab[]>([]);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const effectiveDateRange = dateRange;

  // Load data from database
  const loadData = useCallback(async () => {
    if (!enabled || !tenantId) return;
    
    try {
      setLoading(true);
      setError(null);
      
      // Fetch orders and tabs in parallel
      const [ordersData, tabsData, requestsData] = await Promise.all([
        OrdersService.getOrders(tenantId).catch(err => {
          console.warn('Failed to fetch orders:', err);
          return [];
        }),
        TabsService.getTabs(tenantId).catch(err => {
          console.warn('Failed to fetch tabs:', err);
          return [];
        }),
        ServiceRequestsService.getServiceRequests(tenantId).catch(err => {
          console.warn('Failed to fetch service requests:', err);
          return [];
        }),
      ]);
      
      // Filter by date range
      const filteredOrders = ordersData.filter(order => {
        const orderDate = new Date(order.createdAt);
        return orderDate >= effectiveDateRange.start && orderDate <= effectiveDateRange.end;
      });
      
      // Keep all tabs for party-size lookup; tab activity in metrics is derived from orders.
      const filteredRequests = requestsData.filter((req) => {
        const d = new Date(req.createdAt);
        return d >= effectiveDateRange.start && d <= effectiveDateRange.end;
      });

      setOrders(filteredOrders);
      setTabs(tabsData);
      setServiceRequests(filteredRequests);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load reports data';
      setError(errorMessage);
      console.error('Error loading reports data:', err);
    } finally {
      setLoading(false);
    }
  }, [tenantId, enabled, effectiveDateRange]);

  // Load data on mount and when dependencies change
  useEffect(() => {
    loadData();
  }, [loadData]);

  // Calculate comprehensive metrics
  const metrics = useMemo((): ReportsMetrics => {
    // Default metrics object to prevent undefined values
    const defaultMetrics: ReportsMetrics = {
      totalRevenue: 0,
      totalOrders: 0,
      totalItems: 0,
      averageTicket: 0,
      todayRevenue: 0,
      todayOrders: 0,
      todayTabs: 0,
      todayCovers: 0,
      periodDistinctTabs: 0,
      periodCovers: 0,
      todayCogsKnown: 0,
      todayGrossProfitKnown: 0,
      todayRevenueWithKnownCost: 0,
      todayLineRevenue: 0,
      todayMarginOnCostedSalesPercent: 0,
      todayCostCoveragePercent: 0,
      periodRevenue: 0,
      periodOrders: 0,
      periodCogsKnown: 0,
      periodGrossProfitKnown: 0,
      periodMarginOnCostedSalesPercent: 0,
      periodCostCoveragePercent: 0,
      periodChargeRevenue: 0,
      periodWaterRevenue: 0,
      periodWaterBottles: 0,
      hourlyBreakdown: Array.from({ length: 24 }, (_, hour) => ({ hour, revenue: 0, orders: 0 })),
      categoryBreakdown: [],
      topItems: [],
      zoneSummary: [],
      peakHours: [],
      dailyTrends: []
    };

    // If no orders, return default metrics
    if (!orders || orders.length === 0) {
      return defaultMetrics;
    }

    const servedOrders = orders.filter(o => o.status === 'served');
    const tabById = new Map(tabs.map((t) => [t.id, t]));
    const zoneByTableId = new Map((tables ?? []).map((t) => [t.id, t.zone]));

    const partyForTab = (tabId: string): number => tabById.get(tabId)?.partySize ?? 1;
    const zoneForOrder = (o: Order): string => zoneByTableId.get(o.tableId) ?? "Other";

    const chargeBackfill = unbilledChargeRevenue(serviceRequests, orders, effectiveDateRange);
    const addChargeRevenue = (base: number) => base + chargeBackfill.total;

    const totalRevenue = addChargeRevenue(
      servedOrders.reduce((sum, order) => sum + (order.total || 0), 0)
    );
    const totalItems = servedOrders.reduce((sum, order) => 
      sum + order.items.reduce((itemSum, item) => itemSum + (item.quantity || 0), 0), 0
    );
    
    // Today's metrics
    const today = new Date();
    const todayStart = new Date(today);
    todayStart.setHours(0, 0, 0, 0);
    
    const todayOrders = orders.filter(o => new Date(o.createdAt) >= todayStart);
    const todayServedOrders = todayOrders.filter(o => o.status === 'served');
    const todayTabIds = new Set(todayServedOrders.map((o) => o.tabId));
    const todayTabs = todayTabIds.size;
    const todayCovers = [...todayTabIds].reduce((sum, tabId) => sum + partyForTab(tabId), 0);
    const todayChargeBackfill = unbilledChargeRevenue(serviceRequests, orders, {
      start: todayStart,
      end: effectiveDateRange.end,
    });
    const todayRevenue =
      todayServedOrders.reduce((sum, order) => sum + order.total, 0) + todayChargeBackfill.total;

    const drinkCostById = drinkCostMap(drinks);
    let todayCogsKnown = 0;
    let todayRevenueWithKnownCost = 0;
    let todayLineRevenue = 0;

    todayServedOrders.forEach((order) => {
      order.items.forEach((item) => {
        const qty = item.quantity || 0;
        const lineRev = (item.price || 0) * qty;
        todayLineRevenue += lineRev;
        const uc = effectiveUnitCost(item, drinkCostById);
        if (uc == null) return;
        todayCogsKnown += uc * qty;
        todayRevenueWithKnownCost += lineRev;
      });
    });
    const todayGrossProfitKnown = todayRevenueWithKnownCost - todayCogsKnown;
    const todayMarginOnCostedSalesPercent =
      todayRevenueWithKnownCost > 0
        ? (todayGrossProfitKnown / todayRevenueWithKnownCost) * 100
        : 0;
    const todayCostCoveragePercent =
      todayLineRevenue > 0 ? (todayRevenueWithKnownCost / todayLineRevenue) * 100 : 0;

    let periodCogsKnown = 0;
    let periodRevenueWithKnownCost = 0;
    let periodLineRevenue = 0;
    servedOrders.forEach((order) => {
      order.items.forEach((item) => {
        const qty = item.quantity || 0;
        const lineRev = (item.price || 0) * qty;
        periodLineRevenue += lineRev;
        const uc = effectiveUnitCost(item, drinkCostById);
        if (uc == null) return;
        periodCogsKnown += uc * qty;
        periodRevenueWithKnownCost += lineRev;
      });
    });
    const periodGrossProfitKnown = periodRevenueWithKnownCost - periodCogsKnown;
    const periodMarginOnCostedSalesPercent =
      periodRevenueWithKnownCost > 0
        ? (periodGrossProfitKnown / periodRevenueWithKnownCost) * 100
        : 0;
    const periodCostCoveragePercent =
      periodLineRevenue > 0 ? (periodRevenueWithKnownCost / periodLineRevenue) * 100 : 0;

    // Hourly breakdown
    const hourlyMap = new Map<number, { revenue: number; orders: number }>();
    for (let hour = 0; hour < 24; hour++) {
      hourlyMap.set(hour, { revenue: 0, orders: 0 });
    }
    
    servedOrders.forEach(order => {
      const hour = new Date(order.createdAt).getHours();
      const current = hourlyMap.get(hour)!;
      current.revenue += order.total || 0;
      current.orders += 1;
    });

    serviceRequests.forEach((req) => {
      const amount = req.chargedAmount ?? 0;
      if (amount <= 0) return;
      const created = new Date(req.createdAt);
      if (created < effectiveDateRange.start || created > effectiveDateRange.end) return;
      if (orders.some((o) => o.items.some((i) => i.notes?.includes(`sr:${req.id}`)))) return;
      const hour = created.getHours();
      const current = hourlyMap.get(hour)!;
      current.revenue += amount;
    });
    
    const hourlyBreakdown = Array.from(hourlyMap.entries()).map(([hour, data]) => ({
      hour,
      ...data
    }));
    
    // Category breakdown (includes COGS / gross profit where unit cost is known)
    const categoryMap = new Map<
      string,
      {
        revenue: number;
        quantity: number;
        orders: Set<string>;
        cogsKnown: number;
        grossProfitKnown: number;
      }
    >();

    servedOrders.forEach((order) => {
      order.items.forEach((item) => {
        const category = item.category || "Other";
        const current = categoryMap.get(category) || {
          revenue: 0,
          quantity: 0,
          orders: new Set<string>(),
          cogsKnown: 0,
          grossProfitKnown: 0,
        };
        const qty = item.quantity || 0;
        const lineRev = (item.price || 0) * qty;

        current.revenue += lineRev;
        current.quantity += qty;
        current.orders.add(order.id);

        const uc = effectiveUnitCost(item, drinkCostById);
        if (uc != null) {
          const cogs = uc * qty;
          current.cogsKnown += cogs;
          current.grossProfitKnown += lineRev - cogs;
        }

        categoryMap.set(category, current);
      });
    });

    // Top items
    const itemMap = new Map<
      string,
      {
        quantity: number;
        revenue: number;
        category: string;
        cogsKnown: number;
        grossProfitKnown: number;
      }
    >();

    servedOrders.forEach((order) => {
      order.items.forEach((item) => {
        const current = itemMap.get(item.name) || {
          quantity: 0,
          revenue: 0,
          category: item.category || "Other",
          cogsKnown: 0,
          grossProfitKnown: 0,
        };
        const qty = item.quantity || 0;
        const lineRev = (item.price || 0) * qty;
        current.quantity += qty;
        current.revenue += lineRev;

        const uc = effectiveUnitCost(item, drinkCostById);
        if (uc != null) {
          const cogs = uc * qty;
          current.cogsKnown += cogs;
          current.grossProfitKnown += lineRev - cogs;
        }

        itemMap.set(item.name, current);
      });
    });
    
    if (chargeBackfill.waterRevenue > 0) {
      const waterName = waterLabel;
      const current = itemMap.get(waterName) || {
        quantity: 0,
        revenue: 0,
        category: 'Extras',
        cogsKnown: 0,
        grossProfitKnown: 0,
      };
      current.quantity += chargeBackfill.waterQuantity;
      current.revenue += chargeBackfill.waterRevenue;
      itemMap.set(waterName, current);

      const cat = categoryMap.get('Extras') || {
        revenue: 0,
        quantity: 0,
        orders: new Set<string>(),
        cogsKnown: 0,
        grossProfitKnown: 0,
      };
      cat.revenue += chargeBackfill.waterRevenue;
      cat.quantity += chargeBackfill.waterQuantity;
      categoryMap.set('Extras', cat);
    }

    const categoryBreakdown = Array.from(categoryMap.entries())
      .map(([category, data]) => ({
        category,
        revenue: data.revenue,
        quantity: data.quantity,
        orders: data.orders.size,
        cogsKnown: data.cogsKnown,
        grossProfitKnown: data.grossProfitKnown,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    const topItems = Array.from(itemMap.entries())
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 10);
    
    const periodTabIds = new Set(servedOrders.map((o) => o.tabId));
    const periodDistinctTabs = periodTabIds.size;
    const periodCovers = [...periodTabIds].reduce((sum, tabId) => sum + partyForTab(tabId), 0);

    const zoneAgg = new Map<
      string,
      { orders: number; covers: number; revenue: number; tabsCounted: Set<string> }
    >();
    for (const o of servedOrders) {
      const zone = zoneForOrder(o);
      const cur = zoneAgg.get(zone) ?? { orders: 0, covers: 0, revenue: 0, tabsCounted: new Set<string>() };
      cur.orders += 1;
      cur.revenue += o.total || 0;
      if (!cur.tabsCounted.has(o.tabId)) {
        cur.tabsCounted.add(o.tabId);
        cur.covers += partyForTab(o.tabId);
      }
      zoneAgg.set(zone, cur);
    }
    const zoneSummary = Array.from(zoneAgg.entries())
      .map(([zone, v]) => ({ zone, orders: v.orders, covers: v.covers, revenue: v.revenue }))
      .sort((a, b) => b.revenue - a.revenue);
    
    // Peak hours analysis
    const peakHours = hourlyBreakdown
      .filter(h => h.orders > 0)
      .sort((a, b) => b.orders - a.orders)
      .slice(0, 6);
    
    // Daily trends across selected range (cap 90 days for chart performance)
    const dailyTrends: Array<{ date: string; revenue: number; orders: number; covers: number }> = [];
    const rangeStart = new Date(effectiveDateRange.start);
    rangeStart.setHours(0, 0, 0, 0);
    const rangeEnd = new Date(effectiveDateRange.end);
    const msPerDay = 24 * 60 * 60 * 1000;
    const totalDays = Math.max(1, Math.ceil((rangeEnd.getTime() - rangeStart.getTime()) / msPerDay) + 1);
    const trendDayCount = Math.min(totalDays, 90);
    const trendStart = new Date(rangeEnd);
    trendStart.setHours(0, 0, 0, 0);
    trendStart.setDate(trendStart.getDate() - (trendDayCount - 1));

    for (let i = 0; i < trendDayCount; i++) {
      const date = new Date(trendStart);
      date.setDate(trendStart.getDate() + i);
      const nextDay = new Date(date);
      nextDay.setDate(nextDay.getDate() + 1);

      const dayOrders = orders.filter((o) => {
        const orderDate = new Date(o.createdAt);
        return orderDate >= date && orderDate < nextDay && o.status === "served";
      });

      const dayTabIds = new Set(dayOrders.map((o) => o.tabId));
      const covers = [...dayTabIds].reduce((sum, tabId) => sum + partyForTab(tabId), 0);

      const dayCharge = unbilledChargeRevenue(serviceRequests, orders, {
        start: date,
        end: new Date(nextDay.getTime() - 1),
      });

      dailyTrends.push({
        date: date.toISOString().split("T")[0],
        revenue: dayOrders.reduce((sum, o) => sum + (o.total || 0), 0) + dayCharge.total,
        orders: dayOrders.length,
        covers,
      });
    }
    
    return {
      totalRevenue,
      totalOrders: servedOrders.length,
      totalItems,
      averageTicket: servedOrders.length > 0 ? totalRevenue / servedOrders.length : 0,
      todayRevenue,
      todayOrders: todayServedOrders.length,
      todayTabs,
      todayCovers,
      periodDistinctTabs,
      periodCovers,
      todayCogsKnown,
      todayGrossProfitKnown,
      todayRevenueWithKnownCost,
      todayLineRevenue,
      todayMarginOnCostedSalesPercent,
      todayCostCoveragePercent,
      periodRevenue: totalRevenue,
      periodOrders: servedOrders.length,
      periodCogsKnown,
      periodGrossProfitKnown,
      periodMarginOnCostedSalesPercent,
      periodCostCoveragePercent,
      periodChargeRevenue: chargeBackfill.total,
      periodWaterRevenue: chargeBackfill.waterRevenue,
      periodWaterBottles: chargeBackfill.waterQuantity,
      hourlyBreakdown,
      categoryBreakdown,
      topItems,
      zoneSummary,
      peakHours,
      dailyTrends,
    };
  }, [orders, tabs, drinks, tables, serviceRequests, waterLabel, effectiveDateRange]);

  // Export functionality
  const exportData = useCallback(async (format: 'csv' | 'json' | 'pdf') => {
    try {
      const data = {
        metrics,
        orders: orders.map(o => ({
          id: o.id,
          tableNumber: o.tableNumber,
          status: o.status,
          total: o.total,
          items: o.items.length,
          createdAt: o.createdAt,
          customerName: o.customerName
        })),
        exportedAt: new Date().toISOString()
      };
      
      if (format === 'json') {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `reports-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
      } else if (format === 'csv') {
        const csvContent = [
          'Order ID,Table,Status,Total,Items,Created At,Customer',
          ...data.orders.map(o => 
            `${o.id},${o.tableNumber},${o.status},${o.total},${o.items},${o.createdAt},${o.customerName || ''}`
          )
        ].join('\n');
        
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `reports-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      }
      // PDF export would require additional library like jsPDF
    } catch (err) {
      console.error('Export failed:', err);
      throw new Error('Failed to export data');
    }
  }, [metrics, orders]);

  // Generate WhatsApp report
  const generateWhatsAppReport = useCallback((): string => {
    const formatPrice = (price: number) => `UGX ${Math.round(price).toLocaleString()}`;
    const today = new Date().toLocaleDateString();
    
    const topSellers = metrics.topItems.slice(0, 5);
    const peakHours = metrics.peakHours.slice(0, 3);
    
    const costLines =
      metrics.todayLineRevenue > 0 && metrics.todayCostCoveragePercent > 0
        ? `
📦 *COGS* (known): ${formatPrice(metrics.todayCogsKnown)}
✨ *Gross profit* (known): ${formatPrice(metrics.todayGrossProfitKnown)}
📈 *Margin* (costed lines): ${metrics.todayMarginOnCostedSalesPercent.toFixed(1)}%
📎 *Cost data*: ${metrics.todayCostCoveragePercent.toFixed(0)}% of line sales`
        : "";

    return `📊 *Daily Sales Report - ${today}*

💰 *Revenue*: ${formatPrice(metrics.todayRevenue)}
📋 *Orders*: ${metrics.todayOrders}
👥 *Covers*: ${metrics.todayCovers}
🍽️ *Items Sold*: ${metrics.totalItems}
💳 *Avg Ticket*: ${formatPrice(metrics.averageTicket)}${costLines}

🏆 *Top Sellers*:
${topSellers.map((item, i) => 
  `${i + 1}. ${item.name} - ${item.quantity} sold (${formatPrice(item.revenue)}${
    item.cogsKnown > 0 ? `, GP ${formatPrice(item.grossProfitKnown)}` : ""
  })`
).join('\n')}

⏰ *Peak Hours*:
${peakHours.map(h => 
  `${h.hour}:00 - ${h.orderCount} orders (${formatPrice(h.revenue)})`
).join('\n')}

📈 *Performance*: ${metrics.todayRevenue > 0 ? '📈 Active' : '📉 Slow'} day

Generated by BarOS 🍺`;
  }, [metrics]);

  return {
    metrics,
    orders,
    tabs,
    serviceRequests,
    loading,
    error,
    refreshData: loadData,
    exportData,
    generateWhatsAppReport
  };
}