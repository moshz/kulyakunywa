import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { useBar } from "@/context/BarContext";
import { useTenant } from "@/context/TenantContext";
import { ROLE_LABEL } from "@/types/tenant";
import { Trophy } from "lucide-react";

export function StaffPerformance() {
  const { orders, formatPrice } = useBar();
  const { tenantMembers } = useTenant();

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const todayServedOrders = useMemo(
    () => orders.filter((o) => o.status === "served" && new Date(o.createdAt) >= todayStart),
    [orders, todayStart]
  );

  const memberMap = useMemo(
    () => new Map(tenantMembers.map((member) => [member.id, member])),
    [tenantMembers]
  );

  const rows = useMemo(() => {
    const grouped = new Map<string, { member?: { id: string; name?: string; email: string; role: string; status?: string }; orders: typeof todayServedOrders; revenue: number; tablesServed: Set<string>; serviceMinutes: number[] }>();

    todayServedOrders.forEach((order) => {
      const key = order.servedBy && memberMap.has(order.servedBy) ? order.servedBy : "__unassigned__";
      const existing = grouped.get(key) ?? {
        member: order.servedBy && memberMap.has(order.servedBy) ? memberMap.get(order.servedBy) : undefined,
        orders: [],
        revenue: 0,
        tablesServed: new Set<string>(),
        serviceMinutes: [],
      };

      existing.orders.push(order);
      existing.revenue += order.total;
      existing.tablesServed.add(order.tableId);
      if (order.updatedAt) {
        const mins = (new Date(order.updatedAt).getTime() - new Date(order.createdAt).getTime()) / 60000;
        existing.serviceMinutes.push(Math.max(0, mins));
      }

      grouped.set(key, existing);
    });

    return Array.from(grouped.entries())
      .map(([key, entry]) => {
        const avgServiceMins = entry.serviceMinutes.length
          ? entry.serviceMinutes.reduce((sum, value) => sum + value, 0) / entry.serviceMinutes.length
          : 0;

        return {
          key,
          member: entry.member,
          label: entry.member ? (entry.member.name || entry.member.email.split("@")[0]) : "Unassigned",
          role: entry.member ? ROLE_LABEL[entry.member.role as keyof typeof ROLE_LABEL] ?? entry.member.role : "Unassigned",
          ordersHandled: entry.orders.length,
          tablesServed: entry.tablesServed.size,
          avgServiceMins,
          revenue: entry.revenue,
        };
      })
      .sort((a, b) => b.revenue - a.revenue);
  }, [todayServedOrders, memberMap]);

  const maxRev = Math.max(1, ...rows.map((row) => row.revenue));

  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 mb-4">
        <Trophy className="h-4 w-4 text-warning" />
        <h2 className="text-base font-semibold text-foreground">Staff performance — today</h2>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">
          No served orders yet today. Once staff mark orders as served, performance will appear here.
        </p>
      ) : (
        <div className="space-y-3">
          {rows.map((row, index) => (
            <div key={row.key} className="space-y-1.5 p-3 rounded-lg border border-border bg-card/80">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="h-8 w-8 rounded-full bg-primary/10 text-primary text-xs font-semibold flex items-center justify-center shrink-0">
                    {row.member ? (row.member.name || row.member.email).slice(0, 2).toUpperCase() : "UA"}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {index === 0 && row.revenue > 0 && <span className="mr-1">🏆</span>}
                      {row.label}
                    </p>
                    <p className="text-[11px] text-muted-foreground capitalize">{row.role}</p>
                  </div>
                </div>
                <p className="text-sm font-semibold text-foreground tabular-nums">{formatPrice(row.revenue)}</p>
              </div>
              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                <div className="h-full bg-primary" style={{ width: `${(row.revenue / maxRev) * 100}%` }} />
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-[11px] text-muted-foreground">
                <span><span className="text-foreground font-semibold">{row.ordersHandled}</span> served orders</span>
                <span><span className="text-foreground font-semibold">{row.tablesServed}</span> tables</span>
                <span><span className="text-foreground font-semibold">{row.avgServiceMins.toFixed(1)}m</span> avg service</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
