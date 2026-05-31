import { Card } from "@/components/ui/card";
import { useTenant } from "@/context/TenantContext";
import { useSubscription } from "@/context/SubscriptionContext";
import { useBar } from "@/context/BarContext";
import { Crown, TrendingUp, Users, Calendar, DollarSign, Clock } from "lucide-react";

/**
 * Business-specific metrics dashboard for tenant admins
 * Shows only data relevant to their own business
 */
export function BusinessMetricsDashboard() {
  const { currentRole, currentTenant } = useTenant();
  const { plan, isTrial, daysLeft } = useSubscription();
  const { tables, orders, drinks, formatPrice } = useBar();

  // Only show to tenant admins, not super admins
  if (currentRole !== "admin") return null;

  // Calculate business-specific metrics
  const todayRevenue = orders
    .filter((o) => o.status === "served" && new Date(o.createdAt).toDateString() === new Date().toDateString())
    .reduce((sum, order) => sum + order.total, 0);

  const thisWeekRevenue = orders
    .filter((o) => {
      const orderDate = new Date(o.createdAt);
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      return o.status === "served" && orderDate >= weekAgo;
    })
    .reduce((sum, order) => sum + order.total, 0);

  const totalOrders = orders.filter((o) => o.status === "served").length;
  const averageOrderValue = totalOrders > 0 ? orders
    .filter((o) => o.status === "served")
    .reduce((sum, order) => sum + order.total, 0) / totalOrders : 0;

  const stats = [
    { 
      label: "Today's Revenue", 
      value: formatPrice(todayRevenue), 
      icon: DollarSign, 
      color: "text-success", 
      bg: "bg-success/10",
      trend: "vs yesterday"
    },
    { 
      label: "This Week", 
      value: formatPrice(thisWeekRevenue), 
      icon: TrendingUp, 
      color: "text-primary", 
      bg: "bg-primary/10",
      trend: "7 days"
    },
    { 
      label: "Avg Order Value", 
      value: formatPrice(averageOrderValue), 
      icon: Users, 
      color: "text-warning", 
      bg: "bg-warning/10",
      trend: `${totalOrders} orders`
    },
    { 
      label: "Active Tables", 
      value: `${tables.filter(t => t.status === "occupied").length}/${tables.length}`, 
      icon: Calendar, 
      color: "text-foreground", 
      bg: "bg-muted",
      trend: "right now"
    },
  ];

  return (
    <Card className="p-5 space-y-5 border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Crown className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">Business Analytics</h2>
          <span className="text-[10px] uppercase font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded">
            {currentTenant?.name}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <Clock className="h-3 w-3" />
          <span>Live data</span>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="p-3 rounded-lg border border-border bg-card">
            <div className={`h-8 w-8 rounded-md ${s.bg} flex items-center justify-center mb-2`}>
              <s.icon className={`h-4 w-4 ${s.color}`} />
            </div>
            <p className="text-lg font-semibold text-foreground">{s.value}</p>
            <p className="text-[11px] text-muted-foreground">{s.label}</p>
            <p className="text-[10px] text-muted-foreground/70">{s.trend}</p>
          </div>
        ))}
      </div>

      {/* Business subscription status */}
      <div className="p-4 rounded-lg border border-border bg-card/50">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-medium text-foreground">Subscription Status</h3>
          <span className={`text-xs px-2 py-1 rounded-full ${
            isTrial ? 'bg-warning/10 text-warning' : 'bg-success/10 text-success'
          }`}>
            {plan.name}
          </span>
        </div>
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Plan</span>
            <span className="text-foreground font-medium">{plan.name}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Price</span>
            <span className="text-foreground font-medium">
              {plan.priceUgx === 0 ? 'Free' : `${formatPrice(plan.priceUgx)}/month`}
            </span>
          </div>
          {isTrial && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Trial ends</span>
              <span className="text-warning font-medium">
                {daysLeft} day{daysLeft !== 1 ? 's' : ''} remaining
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Quick business insights */}
      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="p-2.5 rounded-md border border-border">
          <p className="text-muted-foreground">Menu Items</p>
          <p className="text-base font-semibold text-foreground">
            {drinks.filter(d => d.available).length}
          </p>
          <p className="text-[10px] text-muted-foreground">{drinks.length} total</p>
        </div>
        <div className="p-2.5 rounded-md border border-border">
          <p className="text-muted-foreground">Table Capacity</p>
          <p className="text-base font-semibold text-foreground">
            {tables.reduce((sum, table) => sum + table.seats, 0)}
          </p>
          <p className="text-[10px] text-muted-foreground">{tables.length} tables</p>
        </div>
      </div>
    </Card>
  );
}