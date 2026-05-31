import { useBar } from "@/context/BarContext";
import { useTenant } from "@/context/TenantContext";
import { useSubscription } from "@/context/SubscriptionContext";
import { RequireFeature } from "@/components/subscription/RequireFeature";
import { useReportsData } from "@/hooks/use-reports-data";
import { PeakHoursHeatmap } from "@/components/reports/PeakHoursHeatmap";
import { RevenueChart } from "@/components/reports/RevenueChart";
import { StaffPerformance } from "@/components/reports/StaffPerformance";
import {
  TrendingUp,
  DollarSign,
  ShoppingBag,
  Printer,
  Sparkles,
  MapPin,
  Download,
  BarChart3,
  Clock,
  Target,
  Zap,
  RefreshCw,
  MessageCircle,
  AlertCircle,
  Activity,
  TrendingDown,
  Award,
  Eye,
  Package,
} from "lucide-react";
import { toast } from "sonner";
import { printShiftReport } from "@/lib/print-thermal";
import { useState, useMemo } from "react";
import { getReportsDateRange, timeframeLabel, type ReportTimeframe } from "@/lib/reports-date-range";
export default function Reports() {
  const { formatPrice, tables, venueProfile, currency, drinks } = useBar();
  const { currentTenant } = useTenant();
  const { hasFeature } = useSubscription();
  const canZoneReport = hasFeature("zone_xreport");
  const [isExporting, setIsExporting] = useState(false);
  const [selectedTimeframe, setSelectedTimeframe] = useState<ReportTimeframe>("today");
  const dateRange = useMemo(() => getReportsDateRange(selectedTimeframe), [selectedTimeframe]);
  const periodLabel = timeframeLabel(selectedTimeframe);

  const {
    metrics,
    orders,
    tabs,
    loading,
    error,
    refreshData,
    exportData,
    generateWhatsAppReport
  } = useReportsData({
    tenantId: currentTenant?.id || '',
    dateRange,
    enabled: !!currentTenant?.id,
    drinks,
    tables,
    waterLabel: venueProfile.waterLabel ?? 'Bottled water',
  });

  // Lookup tables for the X-report helper
  const tableZoneById = useMemo(
    () => Object.fromEntries(tables.map((t) => [t.id, t.zone])),
    [tables]
  );

  // Enhanced analytics calculations
  const analytics = useMemo(() => {
    const servedOrders = orders.filter(o => o.status === 'served');
    const totalRevenue = metrics.periodRevenue;
    
    // Performance indicators
    const avgOrderValue = servedOrders.length > 0 ? totalRevenue / servedOrders.length : 0;
    const totalItems = servedOrders.reduce((sum, o) => 
      sum + o.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0
    );
    
    // Growth calculations (comparing with previous period)
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    const todayOrders = orders.filter(o => 
      new Date(o.createdAt).toDateString() === today.toDateString() && o.status === 'served'
    );
    const yesterdayOrders = orders.filter(o => 
      new Date(o.createdAt).toDateString() === yesterday.toDateString() && o.status === 'served'
    );
    
    const todayRevenue = todayOrders.reduce((sum, o) => sum + o.total, 0);
    const yesterdayRevenue = yesterdayOrders.reduce((sum, o) => sum + o.total, 0);
    
    const revenueGrowth = yesterdayRevenue > 0 ? 
      ((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100 : 0;
    
    const orderGrowth = yesterdayOrders.length > 0 ? 
      ((todayOrders.length - yesterdayOrders.length) / yesterdayOrders.length) * 100 : 0;
    
    // Peak performance analysis
    const hourlyRevenue = new Map<number, number>();
    servedOrders.forEach(order => {
      const hour = new Date(order.createdAt).getHours();
      hourlyRevenue.set(hour, (hourlyRevenue.get(hour) || 0) + order.total);
    });
    
    const peakHour = Array.from(hourlyRevenue.entries())
      .sort(([,a], [,b]) => b - a)[0];
    
    // Tables that had at least one served order in the loaded period (same spirit as Orders).
    const activeTablesCount = new Set(servedOrders.map((o) => o.tableId)).size;
    const tableUtilization = tables.length > 0 ? (activeTablesCount / tables.length) * 100 : 0;
    
    return {
      avgOrderValue,
      totalItems,
      revenueGrowth,
      orderGrowth,
      peakHour: peakHour ? { hour: peakHour[0], revenue: peakHour[1] } : null,
      tableUtilization,
      totalTables: tables.length,
      activeTables: activeTablesCount
    };
  }, [orders, tables, metrics.periodRevenue]);

  const handlePrintShiftReport = () => {
    if (!currentTenant?.id) {
      toast.error("No tenant selected");
      return;
    }
    if (!canZoneReport) {
      toast.error("Zone shift reports require Premium");
      return;
    }

    try {
      const ok = printShiftReport({
        venue: venueProfile,
        formatPrice,
        currencyCode: currency.code,
        orders: orders,
        tabs: tabs,
        tableZoneById,
        drinkCategoryById: {},
        shiftLabel: "Today",
      });
      if (ok) toast.success("Shift X-report sent to printer");
      else toast.error("Could not open print window. Allow pop-ups for this site and try again.");
    } catch (error) {
      toast.error("Failed to print report");
      console.error('Print error:', error);
    }
  };

  const handleExport = async (format: 'csv' | 'json' | 'pdf') => {
    try {
      setIsExporting(true);
      await exportData(format);
      toast.success(`Report exported as ${format.toUpperCase()}`);
    } catch (error) {
      toast.error("Failed to export report");
      console.error('Export error:', error);
    } finally {
      setIsExporting(false);
    }
  };

  const handleWhatsAppShare = () => {
    try {
      const report = generateWhatsAppReport();
      const encodedReport = encodeURIComponent(report);
      const whatsappUrl = `https://wa.me/?text=${encodedReport}`;
      window.open(whatsappUrl, '_blank');
      toast.success("WhatsApp report ready to send");
    } catch (error) {
      toast.error("Failed to generate WhatsApp report");
      console.error('WhatsApp error:', error);
    }
  };

  const hasCostInsight = metrics.periodCostCoveragePercent > 0;

  const stats = [
    {
      label: `${periodLabel} revenue`,
      value: formatPrice(metrics.periodRevenue),
      icon: DollarSign,
      color: "text-green-600",
      bg: "bg-green-50 dark:bg-green-900/20",
      change: selectedTimeframe === "today" ? analytics.revenueGrowth : 0,
      changeLabel: selectedTimeframe === "today" ? "vs yesterday" : `${metrics.periodOrders} served orders`,
    },
    {
      label: "Gross profit",
      value: formatPrice(metrics.periodGrossProfitKnown),
      icon: TrendingUp,
      color: "text-emerald-600",
      bg: "bg-emerald-50 dark:bg-emerald-900/20",
      change: 0,
      changeLabel: hasCostInsight
        ? `${metrics.periodMarginOnCostedSalesPercent.toFixed(1)}% margin on costed lines`
        : "Add cost price on menu items to track profit",
    },
    {
      label: "COGS (est.)",
      value: formatPrice(metrics.periodCogsKnown),
      icon: Package,
      color: "text-amber-700",
      bg: "bg-amber-50 dark:bg-amber-900/20",
      change: 0,
      changeLabel: hasCostInsight
        ? `${metrics.periodCostCoveragePercent.toFixed(0)}% of line sales have unit cost`
        : "Uses line snapshot or current menu cost",
    },
    {
      label: "Orders served",
      value: String(metrics.periodOrders),
      icon: ShoppingBag,
      color: "text-blue-600",
      bg: "bg-blue-50 dark:bg-blue-900/20",
      change: selectedTimeframe === "today" ? analytics.orderGrowth : 0,
      changeLabel: selectedTimeframe === "today" ? "vs yesterday" : `${metrics.periodDistinctTabs} tabs · ${metrics.periodCovers} covers`,
    },
    {
      label: "Avg Order Value",
      value: formatPrice(analytics.avgOrderValue),
      icon: Target,
      color: "text-purple-600",
      bg: "bg-purple-50 dark:bg-purple-900/20",
      change: 0,
      changeLabel: "",
    },
    {
      label: "Table Utilization",
      value: `${Math.round(analytics.tableUtilization)}%`,
      icon: Activity,
      color: "text-orange-600",
      bg: "bg-orange-50 dark:bg-orange-900/20",
      change: 0,
      changeLabel: `${analytics.activeTables}/${analytics.totalTables} tables`,
    },
  ];

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-foreground">Reports & Analytics</h1>
            <p className="text-sm text-muted-foreground">Loading real-time data from database...</p>
          </div>
        </div>
        <div className="flex items-center justify-center py-12">
          <div className="flex items-center gap-3 text-muted-foreground">
            <RefreshCw className="h-4 w-4 animate-spin" />
            <span className="text-sm">Fetching reports data...</span>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-px bg-border rounded-lg overflow-hidden">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="p-4 bg-card">
              <div className="h-9 w-9 rounded-lg bg-muted animate-pulse mb-3" />
              <div className="h-8 bg-muted animate-pulse rounded mb-2" />
              <div className="h-4 bg-muted animate-pulse rounded w-2/3" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-foreground">Reports & Analytics</h1>
            <p className="text-xs text-destructive flex items-center gap-1.5 mt-0.5">
              <AlertCircle className="h-3.5 w-3.5" />
              Database connection error: {error}
            </p>
          </div>
          <button onClick={refreshData} className="inline-flex items-center gap-1.5 text-[13px] font-medium h-8 px-3 rounded-md border border-border bg-background hover:bg-accent transition-colors">
            <RefreshCw className="h-3.5 w-3.5" />
            Retry Connection
          </button>
        </div>
        <div className="border border-border rounded-lg p-8 text-center">
          <AlertCircle className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <h3 className="text-sm font-semibold mb-1.5">Unable to Load Reports</h3>
          <p className="text-xs text-muted-foreground mb-4 max-w-xs mx-auto">
            There was an issue connecting to the database. Please check your connection and try again.
          </p>
          <button onClick={refreshData} className="inline-flex items-center gap-1.5 text-[13px] font-medium h-8 px-3 rounded-md border border-border bg-background hover:bg-accent transition-colors">
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-3">
          <div>
            <h1 className="text-xl font-semibold text-foreground">Reports & Analytics</h1>
            <p className="text-[13px] text-muted-foreground">
              {periodLabel} · {dateRange.start.toLocaleDateString()} – {dateRange.end.toLocaleDateString()}
            </p>
          </div>
          <div className="flex items-center gap-4 border-b border-border">
            {(["today", "week", "month", "all"] as const).map((tf) => (
              <button
                key={tf}
                onClick={() => setSelectedTimeframe(tf)}
                className={`text-[13px] font-medium pb-2 px-0.5 transition-colors border-b-2 -mb-[1px] ${
                  selectedTimeframe === tf
                    ? "text-foreground border-foreground"
                    : "text-muted-foreground border-transparent hover:text-foreground"
                }`}
              >
                {tf === "today" ? "Today" : tf === "week" ? "7 days" : tf === "month" ? "30 days" : "12 months"}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          <button onClick={refreshData} className="inline-flex items-center gap-1.5 text-[13px] font-medium h-7 px-2.5 rounded-md border border-border bg-background hover:bg-accent transition-colors">
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          {canZoneReport ? (
            <button onClick={handlePrintShiftReport} className="inline-flex items-center gap-1.5 text-[13px] font-medium h-7 px-2.5 rounded-md border border-border bg-background hover:bg-accent transition-colors">
              <Printer className="h-3.5 w-3.5" />
              X-Report
            </button>
          ) : null}
          <button onClick={() => handleExport('csv')} disabled={isExporting} className="inline-flex items-center gap-1.5 text-[13px] font-medium h-7 px-2.5 rounded-md border border-border bg-background hover:bg-accent transition-colors disabled:opacity-50">
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button onClick={() => handleExport('json')} disabled={isExporting} className="inline-flex items-center gap-1.5 text-[13px] font-medium h-7 px-2.5 rounded-md border border-border bg-background hover:bg-accent transition-colors disabled:opacity-50">
            <Download className="h-3.5 w-3.5" />
            JSON
          </button>
          <button onClick={handleWhatsAppShare} className="inline-flex items-center gap-1.5 text-[13px] font-medium h-7 px-2.5 rounded-md bg-green-600 hover:bg-green-700 text-white transition-colors">
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp
          </button>
        </div>
      </div>

      {/* Real-time Status Indicator */}
      <div className="flex items-center gap-2 text-[13px]">
        <div className="flex items-center gap-1.5">
          <div className="h-2 w-2 bg-green-500 rounded-full animate-pulse" />
          <span className="text-muted-foreground">Live data from database</span>
        </div>
        <span className="text-muted-foreground">·</span>
        <span className="text-muted-foreground">
          {orders.length} orders · {metrics.periodDistinctTabs} tab{metrics.periodDistinctTabs === 1 ? "" : "s"} with sales
          {metrics.periodCovers > 0 ? ` · ${metrics.periodCovers} covers` : ""}
        </span>
      </div>

      {/* Period Performance */}
      <div className="border border-border rounded-lg">
        <div className="flex items-center justify-between px-5 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold text-foreground">{periodLabel} performance</h2>
            <span className="inline-flex items-center text-[11px] font-medium h-5 px-2 rounded bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-300">
              Live
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <BarChart3 className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-[11px] text-muted-foreground">{new Date().toLocaleDateString()}</span>
          </div>
        </div>
        
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border">
          <div className="p-5 bg-card">
            <p className="text-[11px] text-muted-foreground">Revenue</p>
            <p className="text-xl font-semibold text-foreground mt-0.5">{formatPrice(metrics.periodRevenue)}</p>
          </div>
          <div className="p-5 bg-card">
            <p className="text-[11px] text-muted-foreground">Orders</p>
            <p className="text-xl font-semibold text-foreground mt-0.5">{metrics.periodOrders}</p>
          </div>
          <div className="p-5 bg-card">
            <p className="text-[11px] text-muted-foreground">Tabs</p>
            <p className="text-xl font-semibold text-foreground mt-0.5">{metrics.periodDistinctTabs}</p>
            <p className="text-[10px] text-muted-foreground leading-tight mt-0.5">Distinct tabs with served orders in period</p>
          </div>
          <div className="p-5 bg-card">
            <p className="text-[11px] text-muted-foreground">Covers</p>
            <p className="text-xl font-semibold text-foreground mt-0.5">{metrics.periodCovers}</p>
            <p className="text-[10px] text-muted-foreground leading-tight mt-0.5">Party size from tab data (once per tab)</p>
          </div>
        </div>
        
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border border-t border-border">
          <div className="p-5 bg-card">
            <p className="text-[11px] text-muted-foreground">COGS (est.)</p>
            <p className="text-lg font-semibold text-foreground tabular-nums mt-0.5">{formatPrice(metrics.periodCogsKnown)}</p>
          </div>
          <div className="p-5 bg-card">
            <p className="text-[11px] text-muted-foreground">Gross profit</p>
            <p className="text-lg font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">{formatPrice(metrics.periodGrossProfitKnown)}</p>
          </div>
          <div className="p-5 bg-card">
            <p className="text-[11px] text-muted-foreground">Margin (costed)</p>
            <p className="text-lg font-semibold text-foreground tabular-nums mt-0.5">{hasCostInsight ? `${metrics.periodMarginOnCostedSalesPercent.toFixed(1)}%` : "\u2014"}</p>
          </div>
          <div className="p-5 bg-card">
            <p className="text-[11px] text-muted-foreground">Cost coverage</p>
            <p className="text-lg font-semibold text-foreground tabular-nums mt-0.5">{hasCostInsight ? `${metrics.periodCostCoveragePercent.toFixed(0)}%` : "\u2014"}</p>
            <p className="text-[10px] text-muted-foreground leading-tight mt-0.5">Share of item revenue with a known unit cost</p>
          </div>
        </div>

        {/* Zone Performance (Premium) */}
        {metrics.zoneSummary.length > 0 && (
          <RequireFeature feature="zone_xreport">
          <div className="border-t border-border px-5 py-4 space-y-2">
            <div className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
              <p className="text-xs font-medium text-muted-foreground">Performance by Zone</p>
            </div>
            <div className="grid gap-1.5">
              {metrics.zoneSummary.map((z) => {
                const max = Math.max(1, ...metrics.zoneSummary.map((x) => x.revenue));
                const pct = (z.revenue / max) * 100;
                return (
                  <div key={z.zone} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">{z.zone}</span>
                      <span className="text-muted-foreground tabular-nums">
                        {z.orders} orders · {z.covers} covers · 
                        <span className="text-foreground font-semibold ml-1">{formatPrice(z.revenue)}</span>
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-primary to-warning rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          </RequireFeature>
        )}
      </div>

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-px bg-border rounded-lg overflow-hidden">
        {stats.map((s) => (
          <div key={s.label} className="p-4 bg-card">
            <div className={`h-8 w-8 rounded-md ${s.bg} flex items-center justify-center mb-2.5`}>
              <s.icon className={`h-3.5 w-3.5 ${s.color}`} />
            </div>
            <div className="flex items-end justify-between gap-2">
              <div className="min-w-0">
                <p className="text-lg font-semibold text-foreground truncate">{s.value}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{s.label}</p>
              </div>
              {s.change !== undefined && s.change !== 0 && (
                <div className={`flex items-center gap-0.5 text-xs shrink-0 ${
                  s.change > 0 ? 'text-green-600' : 'text-red-600'
                }`}>
                  {s.change > 0 ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  <span className="tabular-nums">{Math.abs(s.change).toFixed(1)}%</span>
                </div>
              )}
            </div>
            {s.changeLabel && (
              <p className="text-[10px] text-muted-foreground mt-0.5 truncate">{s.changeLabel}</p>
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2">
          <StaffPerformance />
        </div>
        <div className="xl:col-span-1">
          {analytics.peakHour && (
            <div className="border border-border rounded-lg p-5 h-full">
              <div className="flex items-center gap-3 mb-3">
                <div className="h-8 w-8 rounded-md bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center">
                  <Zap className="h-4 w-4 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Peak Performance</h3>
                  <p className="text-[11px] text-muted-foreground">Today's busiest hour</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[11px] text-muted-foreground">Peak Hour</p>
                  <p className="text-base font-bold text-blue-600">
                    {analytics.peakHour.hour}:00 – {analytics.peakHour.hour + 1}:00
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground">Revenue Generated</p>
                  <p className="text-base font-bold text-blue-600">
                    {formatPrice(analytics.peakHour.revenue)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RevenueChart 
          dailyTrends={metrics.dailyTrends} 
          formatPrice={formatPrice} 
        />
        <PeakHoursHeatmap 
          hourlyData={metrics.hourlyBreakdown} 
          formatPrice={formatPrice} 
        />
      </div>

      {/* Top Items Analysis */}
      <div className="border border-border rounded-lg">
        <div className="flex items-center justify-between px-5 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-amber-600" />
            <h2 className="text-sm font-semibold text-foreground">Top Selling Items</h2>
          </div>
          <span className="inline-flex items-center text-[11px] font-medium h-5 px-2 rounded border border-border">{metrics.topItems.length} items analyzed</span>
        </div>
        {metrics.topItems.length === 0 ? (
          <div className="text-center py-12">
            <Clock className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No sales data yet</p>
            <p className="text-xs text-muted-foreground">Analytics will appear as orders are served</p>
          </div>
        ) : (
          <div className="px-5 py-4 space-y-4">
            {metrics.topItems.map((item, index) => {
              const maxQty = Math.max(1, ...metrics.topItems.map((t) => t.quantity));
              const percentage = (item.quantity / maxQty) * 100;
              
              return (
                <div key={item.name} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold shrink-0 ${
                        index === 0 ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300' :
                        index === 1 ? 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300' :
                        index === 2 ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/50 dark:text-orange-300' :
                        'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300'
                      }`}>
                        {index + 1}
                      </span>
                      <span className="text-[13px] font-medium text-foreground truncate">{item.name}</span>
                      {item.category && (
                        <span className="inline-flex items-center text-[10px] h-4.5 px-1.5 rounded bg-muted text-muted-foreground shrink-0">{item.category}</span>
                      )}
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <span className="text-[13px] font-semibold text-foreground">{item.quantity} sold</span>
                      <span className="text-[11px] text-muted-foreground ml-1.5">· {formatPrice(item.revenue)}</span>
                      {item.cogsKnown > 0 && (
                        <span className="block text-[10px] text-emerald-700 dark:text-emerald-400 leading-tight mt-0.5">GP {formatPrice(item.grossProfitKnown)}</span>
                      )}
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div 
                      className={`h-full rounded-full transition-all duration-500 ${
                        index === 0 ? 'bg-amber-500' :
                        index === 1 ? 'bg-gray-400' :
                        index === 2 ? 'bg-orange-500' :
                        'bg-blue-500'
                      }`}
                      style={{ width: `${percentage}%` }} 
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Category Performance */}
      <div className="border border-border rounded-lg">
        <div className="flex items-center justify-between px-5 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-purple-600" />
            <h2 className="text-sm font-semibold text-foreground">Sales by Category</h2>
          </div>
          <span className="inline-flex items-center text-[11px] font-medium h-5 px-2 rounded border border-border">{metrics.categoryBreakdown.length} categories</span>
        </div>
        {metrics.categoryBreakdown.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">No category data available yet</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-border">
            {metrics.categoryBreakdown.map((cat) => (
              <div key={cat.category} className="p-4 bg-card">
                <p className="text-[11px] text-muted-foreground">{cat.category}</p>
                <p className="text-lg font-semibold text-foreground mt-0.5">{cat.quantity}</p>
                <p className="text-[11px] text-muted-foreground">{formatPrice(cat.revenue)}</p>
                {cat.cogsKnown > 0 && (
                  <p className="text-[10px] text-emerald-700 dark:text-emerald-400 mt-1">GP {formatPrice(cat.grossProfitKnown)}</p>
                )}
                <p className="text-[10px] text-muted-foreground mt-0.5">{cat.orders} orders</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Data Source Indicator */}
      <div className="border border-green-200 dark:border-green-800 rounded-lg p-4 bg-green-50 dark:bg-green-900/20">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-full bg-green-100 dark:bg-green-900/50 flex items-center justify-center">
            <Eye className="h-4 w-4 text-green-600" />
          </div>
          <div>
            <p className="text-sm font-medium text-green-800 dark:text-green-200">Real-time Database Analytics</p>
            <p className="text-xs text-green-600 dark:text-green-400">All data is fetched live from cloud services · Last updated: {new Date().toLocaleTimeString()}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
