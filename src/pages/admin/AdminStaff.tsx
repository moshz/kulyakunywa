import { useMemo, useState } from "react";
import { useTenant } from "@/context/TenantContext";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Search, Shield, ShieldOff, Users, UserSquare2 } from "lucide-react";
import { ROLE_LABEL } from "@/types/tenant";
import { toast } from "sonner";

export default function AdminStaff() {
  const { allMembers, allTenants, allUsers, superAdminUserIds, setSuperAdmin, removeMember } = useTenant();
  const [qMembers, setQMembers] = useState("");
  const [qUsers, setQUsers] = useState("");

  const tenantById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const t of allTenants) map[t.id] = t.name;
    return map;
  }, [allTenants]);

  const filteredMembers = useMemo(() => {
    const term = qMembers.toLowerCase();
    return allMembers.filter((m) =>
      !term
        ? true
        : m.name.toLowerCase().includes(term) ||
          m.email.toLowerCase().includes(term) ||
          (tenantById[m.tenantId] ?? "").toLowerCase().includes(term)
    );
  }, [allMembers, qMembers, tenantById]);

  const filteredUsers = useMemo(() => {
    const term = qUsers.toLowerCase().trim();
    if (!term) return allUsers;
    return allUsers.filter(
      (u) =>
        u.name.toLowerCase().includes(term) ||
        u.email.toLowerCase().includes(term) ||
        (u.avatarInitials ?? "").toLowerCase().includes(term)
    );
  }, [allUsers, qUsers]);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Identity & access
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">Users & access</h1>
        <p className="text-sm text-muted-foreground max-w-2xl">
          Every account on the platform, super-admin grants, and tenant memberships in one place.
        </p>
      </header>

      <Tabs defaultValue="accounts" className="space-y-4">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="accounts" className="gap-2">
            <Users className="h-4 w-4" />
            Accounts ({allUsers.length})
          </TabsTrigger>
          <TabsTrigger value="memberships" className="gap-2">
            <UserSquare2 className="h-4 w-4" />
            Memberships ({allMembers.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="accounts" className="space-y-4 mt-0">
          <div className="relative max-w-md">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search users by name or email…"
              value={qUsers}
              onChange={(e) => setQUsers(e.target.value)}
              className="pl-9"
            />
          </div>

          <Card>
            <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-foreground">Platform accounts</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  All registered users. Grant or revoke full platform (super admin) access.
                </p>
              </div>
              <Badge variant="outline" className="tabular-nums">
                {filteredUsers.length} shown
              </Badge>
            </div>
            <div className="divide-y divide-border max-h-[min(520px,70vh)] overflow-y-auto">
              {filteredUsers.length === 0 ? (
                <p className="p-6 text-sm text-muted-foreground text-center">No users match your search.</p>
              ) : (
                filteredUsers.map((u) => {
                  const isAdmin = superAdminUserIds.includes(u.id);
                  return (
                    <div key={u.id} className="flex items-center gap-3 p-3 flex-wrap hover:bg-muted/30">
                      <div className="h-9 w-9 rounded-full bg-primary/15 text-primary flex items-center justify-center text-xs font-semibold shrink-0">
                        {u.avatarInitials}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-foreground truncate font-medium">{u.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                      </div>
                      {isAdmin && (
                        <Badge className="shrink-0 bg-violet-600 hover:bg-violet-600">Super admin</Badge>
                      )}
                      <Button
                        size="sm"
                        variant={isAdmin ? "outline" : "default"}
                        className="shrink-0"
                        onClick={async () => {
                          try {
                            await setSuperAdmin(u.id, !isAdmin);
                            toast.success(isAdmin ? "Super-admin revoked" : "Super-admin granted");
                          } catch (error) {
                            toast.error(error instanceof Error ? error.message : "Unable to update that user");
                          }
                        }}
                      >
                        {isAdmin ? (
                          <>
                            <ShieldOff className="h-3.5 w-3.5 mr-1" /> Revoke
                          </>
                        ) : (
                          <>
                            <Shield className="h-3.5 w-3.5 mr-1" /> Grant
                          </>
                        )}
                      </Button>
                    </div>
                  );
                })
              )}
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="memberships" className="space-y-4 mt-0">
          <div className="relative max-w-md">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by name, email, venue…"
              value={qMembers}
              onChange={(e) => setQMembers(e.target.value)}
              className="pl-9"
            />
          </div>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[720px]">
                <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wider">
                  <tr>
                    <th className="text-left p-3">Name</th>
                    <th className="text-left p-3">Email</th>
                    <th className="text-left p-3">Tenant</th>
                    <th className="text-left p-3">Role</th>
                    <th className="text-left p-3">Status</th>
                    <th className="text-right p-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMembers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-muted-foreground">
                        No memberships match your search.
                      </td>
                    </tr>
                  ) : (
                    filteredMembers.map((m) => (
                      <tr key={m.id} className="border-t border-border hover:bg-muted/30">
                        <td className="p-3 text-foreground font-medium">{m.name}</td>
                        <td className="p-3 text-muted-foreground">{m.email}</td>
                        <td className="p-3 text-muted-foreground">{tenantById[m.tenantId] ?? "—"}</td>
                        <td className="p-3">
                          <Badge variant="secondary">{ROLE_LABEL[m.role]}</Badge>
                        </td>
                        <td className="p-3">
                          {m.status === "active" ? (
                            <Badge className="bg-emerald-600/15 text-emerald-800 dark:text-emerald-300 border-emerald-600/20">
                              Active
                            </Badge>
                          ) : (
                            <Badge variant="outline">Inactive</Badge>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive hover:text-destructive"
                            onClick={async () => {
                              if (
                                confirm(
                                  `Remove ${m.name} from ${tenantById[m.tenantId] ?? "this venue"}? They will lose access to that workspace.`
                                )
                              ) {
                                try {
                                  await removeMember(m.id);
                                  toast.success("Member removed");
                                } catch (error) {
                                  toast.error(error instanceof Error ? error.message : "Unable to remove that member");
                                }
                              }
                            }}
                          >
                            Remove
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
