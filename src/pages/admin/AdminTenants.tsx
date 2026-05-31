import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useTenant } from "@/context/TenantContext";
import { loadAllTenantSnapshots } from "@/lib/superadmin-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ArrowRightLeft, Building2, Search, Trash2 } from "lucide-react";
import { PLANS } from "@/types/subscription";

export default function AdminTenants() {
  const { allMembers, allTenants, deleteTenant, switchTenant } = useTenant();
  const [q, setQ] = useState("");

  const snaps = useMemo(() => loadAllTenantSnapshots(), []);

  const rows = useMemo(() => {
    return allTenants
      .map((tenant) => {
        const snap = snaps.find((item) => item.tenantId === tenant.id);
        const staff = allMembers.filter((member) => member.tenantId === tenant.id);
        const adminMember = staff.find((member) => member.role === "admin");

        return {
          tenant,
          adminMember,
          staffCount: staff.length,
          plan: snap?.subscription?.planId ?? "—",
          tables: snap?.tables.length ?? 0,
          orders: snap?.orders.length ?? 0,
          revenue:
            snap?.orders.filter((order) => order.status === "served").reduce((sum, order) => sum + (order.total ?? 0), 0) ?? 0,
        };
      })
      .filter((row) =>
        !q
          ? true
          : row.tenant.name.toLowerCase().includes(q.toLowerCase()) ||
            row.adminMember?.email.toLowerCase().includes(q.toLowerCase())
      );
  }, [allMembers, allTenants, q, snaps]);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Tenants</h1>
          <p className="text-sm text-muted-foreground">All registered bars and restaurants.</p>
        </div>
        <div className="relative">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search tenants..."
            value={q}
            onChange={(event) => setQ(event.target.value)}
            className="pl-9 w-64"
          />
        </div>
      </header>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[720px]">
            <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wider">
              <tr>
                <th className="text-left p-3">Tenant</th>
                <th className="text-left p-3">Admin</th>
                <th className="text-left p-3">Plan</th>
                <th className="text-right p-3">Staff</th>
                <th className="text-right p-3">Tables</th>
                <th className="text-right p-3">Orders</th>
                <th className="text-right p-3">Revenue</th>
                <th className="text-right p-3"></th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-muted-foreground">
                    No tenants found.
                  </td>
                </tr>
              )}
              {rows.map((row) => (
                <tr key={row.tenant.id} className="border-t border-border hover:bg-muted/30">
                  <td className="p-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm font-semibold text-primary">{row.tenant.logo || "BAR"}</span>
                      <div className="min-w-0">
                        <p className="font-medium text-foreground truncate">{row.tenant.name}</p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {row.tenant.countryCode} · {new Date(row.tenant.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="p-3 text-muted-foreground">
                    {row.adminMember ? (
                      <>
                        <div className="text-foreground">{row.adminMember.name}</div>
                        <div className="text-xs">{row.adminMember.email}</div>
                      </>
                    ) : (
                      "â€”"
                    )}
                  </td>
                  <td className="p-3">
                    {row.plan !== "â€”" ? (
                      <Badge variant="secondary">{PLANS[row.plan as keyof typeof PLANS]?.name ?? row.plan}</Badge>
                    ) : (
                      <span className="text-muted-foreground">â€”</span>
                    )}
                  </td>
                  <td className="p-3 text-right">{row.staffCount}</td>
                  <td className="p-3 text-right">{row.tables}</td>
                  <td className="p-3 text-right">{row.orders}</td>
                  <td className="p-3 text-right text-muted-foreground">UGX {row.revenue.toLocaleString()}</td>
                  <td className="p-3 text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        title="Impersonate / switch"
                        onClick={() => {
                          switchTenant(row.tenant.id);
                          toast.success(`Switched to ${row.tenant.name}`);
                        }}
                      >
                        <ArrowRightLeft className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        title="Delete tenant"
                        onClick={async () => {
                          if (confirm(`Delete tenant "${row.tenant.name}"? This cannot be undone.`)) {
                            try {
                              await deleteTenant(row.tenant.id);
                              toast.success("Tenant deleted");
                            } catch (error) {
                              toast.error(error instanceof Error ? error.message : "Unable to delete that tenant");
                            }
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <p className="text-xs text-muted-foreground flex items-center gap-1.5">
        <Building2 className="h-3 w-3" /> {rows.length} of {allTenants.length} tenants shown.
      </p>
    </div>
  );
}
