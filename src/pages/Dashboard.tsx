import { useState, useEffect, useMemo } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { useBar } from "@/context/BarContext";
import { useTenant } from "@/context/TenantContext";
import { useBranch } from "@/context/BranchContext";
import { useSubscription } from "@/context/SubscriptionContext";
import { Card } from "@/components/ui/card";
import { 
  Beer, 
  ClipboardList, 
  LayoutGrid, 
  DollarSign, 
  TrendingUp, 
  Clock, 
  BellRing, 
  FileText, 
  AlertTriangle, 
  Crown, 
  Settings, 
  Users,
  Building2,
  MapPin,
  Phone,
  Mail,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Activity,
  UserCheck,
  AlertCircle,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useInitialLoad } from "@/hooks/use-initial-load";
import { StatCardSkeleton } from "@/components/skeletons/OrdersSkeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { ShiftHandoverModal } from "@/components/dashboard/ShiftHandoverModal";
import { ServiceRequestsPanel } from "@/components/dashboard/ServiceRequestsPanel";
import { OnboardingChecklist } from "@/components/dashboard/OnboardingChecklist";
import { OwnerMetricsDashboard } from "@/components/billing/OwnerMetricsDashboard";
import { BusinessMetricsDashboard } from "@/components/billing/BusinessMetricsDashboard";

const COLORS = ["hsl(var(--chart-1))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"];

export default function Dashboard() {
  const { tables, orders, drinks, serviceRequests, formatPrice, venueName, venueProfile, getOpenTabsForTable, getTabById } = useBar();
  const { currentUser, currentRole, currentTenant, isManager, isSuperAdmin, isAuthLoading } = useTenant();
  const { branches, currentBranch } = useBranch();
  const { isTrial, isExpired, isPastDue, daysLeft, plan, refreshSubscription } = useSubscription();
  const [searchParams, setSearchParams] = useSearchParams();
  const [handoverSignal, setHandoverSignal] = useState(0);
  const initialLoading = useInitialLoad(300);

  if (isAuthLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  useEffect(() => {
    if (searchParams.get("stripe") !== "success") return;
    const sync = async () => {
      await refreshSubscription();
      toast.success("Payment successful — your subscription is now active.");
      setSearchParams({}, { replace: true });
    };
    void sync();
  }, [searchParams, setSearchParams, refreshSubscription]);

  const occupied = tables.filter((t) => t.status === "occupied").length;
  const available = tables.filter((t) => t.status === "available").length;
  const reserved = tables.filter((t) => t.status === "reserved").length;
  const activeOrders = orders.filter((o) => o.status !== "served" && o.status !== "cancelled");
  const servedOrders = orders.filter((o) => o.status === "served");
  const todayRevenue = servedOrders.reduce((s, o) => s + o.total, 0);
  const pendingRequests = serviceRequests.filter((r) => !r.resolved);
  const openTabs = tables.filter((t) => getOpenTabsForTable(t.id).length > 0).length;

  const lowStockItems = useMemo(() => {
    return drinks.filter((d) => d.currentStock !== undefined && d.minStock !== undefined && d.currentStock <= d.minStock);
  }, [drinks]);

  const revenueByCategory = useMemo(() => {
    const categoryMap: Record<string, number> = {};
    servedOrders.forEach((order) => {
      order.items.forEach((item) => {
        const cat = item.category || "Other";
        categoryMap[cat] = (categoryMap[cat] || 0) + (item.price * item.quantity);
      });
    });
    return Object.entries(categoryMap)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }, [servedOrders]);

  const hourlyOrders = useMemo(() => {
    const hours: Record<number, number> = {};
    const now = new Date();
    for (let i = 0; i < 24; i++) hours[i] = 0;
    servedOrders.forEach((order) => {
      const hour = new Date(order.createdAt).getHours();
      hours[hour] = (hours[hour] || 0) + 1;
    });
    return Array.from({ length: 12 }, (_, i) => {
      const hour = (now.getHours() - 11 + i + 24) % 24;
      return {
        time: `${hour === 0 ? 12 : hour > 12 ? hour - 12 : hour}${hour >= 12 ? "pm" : "am"}`,
        orders: hours[hour],
      };
    });
  }, [servedOrders]);

  const tableStatusData = useMemo(() => [
    { name: "Available", value: available, color: "hsl(var(--success))" },
    { name: "Occupied", value: occupied, color: "hsl(var(--primary))" },
    { name: "Reserved", value: reserved, color: "hsl(var(--warning))" },
  ].filter((d) => d.value > 0), [available, occupied, reserved]);

  const getSubscriptionAlert = () => {
    if (isSuperAdmin) return null;
    if (isTrial && daysLeft <= 7 && daysLeft > 0) {
      return (
        <Alert className="border-warning/50 bg-warning/5">
          <Crown className="h-4 w-4 text-warning" />
          <AlertDescription>
            <div className="flex items-center justify-between">
              <span>Your trial expires in <strong>{daysLeft} day{daysLeft !== 1 ? 's' : ''}</strong>. Upgrade to continue using all features.</span>
              <Button size="sm" asChild><Link to="/billing">Upgrade Now</Link></Button>
            </div>
          </AlertDescription>
        </Alert>
      );
    }
    if (isExpired || isPastDue) {
      return (
        <Alert className="border-destructive/50 bg-destructive/5">
          <AlertTriangle className="h-4 w-4 text-destructive" />
          <AlertDescription>
            <div className="flex items-center justify-between">
              <span>{isExpired ? 'Your trial has expired.' : 'Your subscription payment is overdue.'} Some features may be limited.</span>
              <Button size="sm" variant="destructive" asChild><Link to="/billing">Resolve Now</Link></Button>
            </div>
          </AlertDescription>
        </Alert>
      );
    }
    return null;
  };

  const getRoleGreeting = () => {
    if (isSuperAdmin) return 'Platform Overview';
    switch (currentRole) {
      case 'admin': return 'Business Command Center';
      case 'manager': return 'Operations Dashboard';
      case 'bartender': return 'Bar Station';
      case 'waiter': return 'Service Dashboard';
      case 'cashier': return 'Point of Sale';
      default: return 'Welcome back';
    }
  };

  const stats = useMemo(() => {
    const baseStats = [
      { label: "Tables Occupied", value: `${occupied}/${tables.length}`, icon: LayoutGrid, color: "text-primary", bg: "bg-primary/10", trend: `${available} free`, trendDir: occupied > 0 ? "up" : "flat" as const },
      { label: "Active Orders", value: activeOrders.length, icon: ClipboardList, color: "text-warning", bg: "bg-warning/10", trend: "Live", trendDir: "flat" as const },
    ];
    if (currentRole === 'admin' || currentRole === 'manager') {
      baseStats.push(
        { label: "Revenue Today", value: formatPrice(todayRevenue), icon: DollarSign, color: "text-success", bg: "bg-success/10", trend: `${servedOrders.length} served`, trendDir: todayRevenue > 0 ? "up" : "flat" as const }
      );
    }
    if (isManager) {
      baseStats.push(
        { label: "Open Tabs", value: openTabs, icon: UserCheck, color: "text-foreground", bg: "bg-muted", trend: `${tables.length - openTabs} idle`, trendDir: "flat" as const }
      );
    }
    return baseStats;
  }, [occupied, tables.length, available, activeOrders.length, todayRevenue, servedOrders.length, openTabs, currentRole, isManager, formatPrice]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">{getRoleGreeting()}</h1>
          <p className="text-sm text-muted-foreground flex items-center gap-2 flex-wrap">
            <span>{isSuperAdmin ? 'Platform Administration' : venueName}</span>
            {currentBranch && !isSuperAdmin && (
              <>
                <span className="text-muted-foreground/50">·</span>
                <span className="flex items-center gap-1"><Building2 className="h-3 w-3" />{currentBranch.name}</span>
              </>
            )}
            <span className="text-muted-foreground/50">·</span>
            <span>{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</span>
            {currentRole && !isSuperAdmin && (
              <span className="px-2 py-0.5 text-xs rounded-full bg-primary/10 text-primary capitalize">{currentRole}</span>
            )}
            {isSuperAdmin && (
              <span className="px-2 py-0.5 text-xs rounded-full bg-destructive/10 text-destructive">Super Admin</span>
            )}
          </p>
        </div>
        <div className="flex gap-2">
          {!isSuperAdmin && (
            <>
              <Link to="/orders" className="px-3 py-2 text-sm rounded-lg border border-border hover:bg-muted transition-colors">View orders</Link>
              {(isManager || isSuperAdmin) && (
                <Link to="/tables" className="px-3 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity">Manage tables</Link>
              )}
            </>
          )}
          {isSuperAdmin && (
            <Link to="/admin" className="px-3 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity">Admin Panel</Link>
          )}
        </div>
      </div>

      {getSubscriptionAlert()}
      {isManager && !isSuperAdmin && <OnboardingChecklist />}
      {isSuperAdmin && <OwnerMetricsDashboard />}
      {currentRole === 'admin' && !isSuperAdmin && <BusinessMetricsDashboard />}

      {!isSuperAdmin && (
        <>
          {/* Branch Context Card */}
          {currentBranch && (
            <Card className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <Building2 className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-base font-semibold text-foreground">{currentBranch.name}</h3>
                      {currentBranch.isMainBranch && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-medium h-5 px-1.5 rounded bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                          <Crown className="h-2.5 w-2.5" />Main
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                      {currentBranch.address && (
                        <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{currentBranch.address}</span>
                      )}
                      {currentBranch.phone && (
                        <span className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" />{currentBranch.phone}</span>
                      )}
                      {currentBranch.email && (
                        <span className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" />{currentBranch.email}</span>
                      )}
                    </div>
                  </div>
                </div>
                {branches.length > 1 && (
                  <Link to="/branches" className="inline-flex items-center gap-1 text-sm text-primary hover:underline shrink-0">
                    Manage branches <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            </Card>
          )}

          {/* Alert Cards */}
          {lowStockItems.length > 0 && (
            <Alert className="border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              <AlertDescription>
                <div className="flex items-center justify-between">
                  <span><strong>{lowStockItems.length}</strong> item{lowStockItems.length > 1 ? 's' : ''} running low on stock</span>
                  <Link to="/menu" className="text-sm text-amber-700 dark:text-amber-300 hover:underline">View menu</Link>
                </div>
              </AlertDescription>
            </Alert>
          )}
          {pendingRequests.length > 0 && (
            <Alert className="border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950">
              <BellRing className="h-4 w-4 text-blue-600" />
              <AlertDescription>
                <div className="flex items-center justify-between">
                  <span><strong>{pendingRequests.length}</strong> pending service request{pendingRequests.length > 1 ? 's' : ''}</span>
                  <Link to="/tables" className="text-sm text-blue-700 dark:text-blue-300 hover:underline">View requests</Link>
                </div>
              </AlertDescription>
            </Alert>
          )}

          {/* Stats Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {initialLoading
              ? [0, 1, 2, 3].map((i) => <StatCardSkeleton key={i} />)
              : stats.map((s) => (
                  <Card key={s.label} className="p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div className={`h-9 w-9 rounded-lg ${s.bg} flex items-center justify-center`}>
                        <s.icon className={`h-4 w-4 ${s.color}`} />
                      </div>
                      <span className={`text-[10px] flex items-center gap-0.5 ${s.trendDir === "up" ? "text-success" : s.trendDir === "down" ? "text-destructive" : "text-muted-foreground"}`}>
                        {s.trendDir === "up" ? <ArrowUpRight className="h-3 w-3" /> : s.trendDir === "down" ? <ArrowDownRight className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                        {s.trend}
                      </span>
                    </div>
                    <p className="text-xl sm:text-2xl font-semibold text-foreground break-words">{s.value}</p>
                    <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
                  </Card>
                ))}
          </div>

          {/* Charts Row */}
          <div className="grid lg:grid-cols-3 gap-4">
            <Card className="p-5 lg:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-foreground">Orders by Hour</h2>
                <span className="text-xs text-muted-foreground flex items-center gap-1"><Activity className="h-3 w-3" /> Last 12 hours</span>
              </div>
              {initialLoading ? (
                <Skeleton className="h-64 w-full rounded-lg" />
              ) : (
                <ResponsiveContainer width="100%" height={256}>
                  <BarChart data={hourlyOrders}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis dataKey="time" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: "hsl(var(--background))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }}
                      cursor={{ fill: "hsl(var(--muted))" }}
                    />
                    <Bar dataKey="orders" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-foreground">Table Status</h2>
                <span className="text-xs text-muted-foreground">{tables.length} total</span>
              </div>
              {initialLoading ? (
                <Skeleton className="h-64 w-full rounded-lg" />
              ) : tableStatusData.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-sm text-muted-foreground">No tables configured</div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={tableStatusData}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {tableStatusData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ backgroundColor: "hsl(var(--background))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="space-y-2 mt-2">
                    {tableStatusData.map((item) => (
                      <div key={item.name} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                          <span className="text-muted-foreground">{item.name}</span>
                        </div>
                        <span className="font-medium">{item.value}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </Card>
          </div>

          {/* Revenue by Category */}
          {revenueByCategory.length > 0 && (
            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-foreground">Revenue by Category</h2>
                <span className="text-xs text-muted-foreground flex items-center gap-1"><TrendingUp className="h-3 w-3" /> Today</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                {revenueByCategory.map((cat, i) => (
                  <div key={cat.name} className="p-3 rounded-lg border border-border">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                      <p className="text-sm font-medium text-foreground truncate">{cat.name}</p>
                    </div>
                    <p className="text-lg font-semibold text-foreground">{formatPrice(cat.value)}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Active Orders & Service Requests */}
          <div className="grid lg:grid-cols-3 gap-4">
            <Card className="p-5 lg:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-foreground">Active Orders</h2>
                <Link to="/orders" className="text-xs text-primary hover:underline">See all</Link>
              </div>
              {initialLoading ? (
                <div className="space-y-2">
                  {[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
                </div>
              ) : activeOrders.length === 0 ? (
                <div className="text-center py-12 text-sm text-muted-foreground">
                  <Clock className="h-8 w-8 mx-auto mb-2 opacity-40" />
                  No active orders. Customers can scan their table QR to start ordering.
                </div>
              ) : (
                <div className="space-y-2">
                  {activeOrders.slice(0, 5).map((o) => (
                    <div key={o.id} className="flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-muted/50">
                      <div className="h-9 w-9 rounded-md bg-primary/10 text-primary text-sm font-semibold flex items-center justify-center">T{o.tableNumber}</div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</p>
                        <p className="text-xs text-muted-foreground">{new Date(o.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-foreground">{formatPrice(o.total)}</p>
                        <p className="text-[10px] uppercase tracking-wide text-warning">{o.status}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
            <ServiceRequestsPanel />
          </div>

          {/* Top Sellers */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-foreground">Top sellers</h2>
              <span className="text-xs text-muted-foreground flex items-center gap-1"><TrendingUp className="h-3 w-3" /> Live</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {drinks.filter((d) => d.popular).slice(0, 4).map((d) => (
                <div key={d.id} className="p-3 rounded-lg border border-border hover:border-primary/40 transition-colors">
                  <div className="text-3xl mb-2">{d.image}</div>
                  <p className="text-sm font-medium text-foreground truncate">{d.name}</p>
                  <p className="text-xs text-muted-foreground">{formatPrice(d.price)}</p>
                </div>
              ))}
            </div>
          </Card>

          {/* Shift Handover */}
          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={() => setHandoverSignal((n) => n + 1)}>
              <FileText className="h-3.5 w-3.5 mr-1.5" /> Shift handover
            </Button>
          </div>
          <ShiftHandoverModal openSignal={handoverSignal} onClose={() => {}} />
        </>
      )}

      {/* Super Admin */}
      {isSuperAdmin && (
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-foreground">Platform Status</h2>
            <Link to="/admin" className="text-xs text-primary hover:underline">Detailed Analytics</Link>
          </div>
          <div className="text-center py-8 text-sm text-muted-foreground">
            <Settings className="h-12 w-12 mx-auto mb-3 opacity-40" />
            <p>You are viewing a tenant workspace as a super administrator.</p>
            <p className="mt-1">Access the full admin panel for platform-wide management.</p>
          </div>
        </Card>
      )}
    </div>
  );
}
