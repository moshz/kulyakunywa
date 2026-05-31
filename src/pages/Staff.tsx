import { useState } from "react";
import { toast } from "sonner";
import { useTenant } from "@/context/TenantContext";
import { Invitation, Member, MANAGEMENT_ROLES, TenantRole } from "@/types/tenant";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { UpgradePrompt } from "@/components/billing/UpgradePrompt";
import { TeamRosterTable } from "@/components/staff/TeamRosterTable";
import { Plus, Lock, X } from "lucide-react";
import { useSubscription } from "@/context/SubscriptionContext";
import {
  buildJoinInviteUrl,
  buildWhatsAppInviteShareUrl,
  buildWhatsAppInviteShareUrlForPhone,
} from "@/services/invitations";
import { dispatchStaffInviteEmail } from "@/services/invitation-email";

export default function Staff() {
  const { isManager, isSuperAdmin, inviteMember, tenantInvitations, tenantMembers } = useTenant();
  const canInvite = isManager || isSuperAdmin;
  const { withinLimit } = useSubscription();
  const [showInvite, setShowInvite] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);

  const activeMembers = tenantMembers.filter((m) => m.status === "active").length;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Team</h1>
          <p className="text-sm text-muted-foreground">
            {tenantMembers.length} joined · {activeMembers} active · {tenantInvitations.length} pending invite
            {tenantInvitations.length === 1 ? "" : "s"}
          </p>
        </div>
        {canInvite ? (
          <Button
            onClick={() => {
              if (!isSuperAdmin && !withinLimit("staff", tenantMembers.length + tenantInvitations.length)) {
                setShowUpgrade(true);
                return;
              }
              setShowInvite(true);
            }}
            className="gap-2"
          >
            <Plus className="h-4 w-4" /> Invite member
          </Button>
        ) : (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground px-3 py-1.5 rounded-md bg-muted/50 border border-border">
            <Lock className="h-3 w-3" /> Only admins and managers can invite
          </div>
        )}
      </div>

      <TeamRosterTable isManager={canInvite} />

      {showInvite && canInvite && <InviteDialog onClose={() => setShowInvite(false)} onInvite={inviteMember} />}

      <UpgradePrompt
        open={showUpgrade}
        onClose={() => setShowUpgrade(false)}
        attemptedAction="invite more team members"
        limit="staff"
      />
    </div>
  );
}

function InviteDialog({
  onClose,
  onInvite,
}: {
  onClose: () => void;
  onInvite: (input: {
    email: string;
    name: string;
    role: TenantRole;
    phone?: string;
    shift?: Member["shift"];
  }) => Promise<Invitation>;
}) {
  const { currentTenant } = useTenant();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<TenantRole>("waiter");
  const [shift, setShift] = useState<Member["shift"]>("Evening");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<Invitation | null>(null);

  const joinUrl = created?.token ? buildJoinInviteUrl(created.token) : "";
  const tenantName = currentTenant?.name ?? "your workspace";

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!email.trim() || !name.trim()) {
      toast.error("Name and email are required");
      return;
    }

    setBusy(true);
    try {
      const inv = await onInvite({
        email: email.trim(),
        name: name.trim(),
        role,
        phone: phone.trim() || undefined,
        shift,
      });
      setCreated(inv);

      const trimmed = email.trim();
      const mail = await dispatchStaffInviteEmail(inv.id);
      if (mail.ok && mail.sent) {
        toast.success(`Invitation emailed to ${trimmed}`);
      } else if (mail.ok && !mail.sent) {
        toast.success(`Invitation created for ${trimmed}`, {
          description: "Use Copy link or WhatsApp in the roster table to share.",
        });
      } else {
        toast.success(`Invitation created for ${trimmed}`, {
          description: "Share the link from the team table below.",
        });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to invite that teammate");
    } finally {
      setBusy(false);
    }
  };

  const copyLink = () => {
    if (!joinUrl) {
      toast.error("No join link on this invite yet.");
      return;
    }
    void navigator.clipboard.writeText(joinUrl).then(
      () => toast.success("Join link copied"),
      () => toast.error("Could not copy")
    );
  };

  const shareWhatsApp = () => {
    if (!joinUrl || !created) return;
    const wa =
      buildWhatsAppInviteShareUrlForPhone(created.phone ?? phone, joinUrl, tenantName, created.name) ??
      buildWhatsAppInviteShareUrl(joinUrl, tenantName, created.name);
    window.open(wa, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-5 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">
            {created ? "Invitation created" : "Invite team member"}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        {created ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{created.name}</span> is on the roster as{" "}
              <span className="font-medium text-foreground">Pending</span>. Share the link below or from the table.
            </p>
            {joinUrl ? (
              <div className="space-y-2">
                <p className="text-[11px] font-mono text-muted-foreground break-all bg-muted/40 p-2 rounded-md border border-border">
                  {joinUrl}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button type="button" variant="secondary" className="gap-2" onClick={copyLink}>
                    Copy link
                  </Button>
                  <Button type="button" variant="outline" className="gap-2 text-[#25D366] border-[#25D366]/40" onClick={shareWhatsApp}>
                    WhatsApp
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-md p-2">
                No join token returned — run database migrations, then create a new invite.
              </p>
            )}
            <Button type="button" className="w-full" onClick={onClose}>
              Done — view in team table
            </Button>
          </div>
        ) : (
          <form onSubmit={(e) => void submit(e)} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="text-xs text-muted-foreground">Full name</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Doe" autoFocus />
              </div>
              <div className="col-span-2">
                <label className="text-xs text-muted-foreground">Email</label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jane@bar.com" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as TenantRole)}
                  className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="manager">Manager</option>
                  <option value="bartender">Bartender</option>
                  <option value="waiter">Waiter / Waitress</option>
                  <option value="cashier">Cashier</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Shift</label>
                <select
                  value={shift}
                  onChange={(e) => setShift(e.target.value as Member["shift"])}
                  className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option>Morning</option>
                  <option>Evening</option>
                  <option>Night</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="text-xs text-muted-foreground">Phone (optional, for WhatsApp)</label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+256700000000" />
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground bg-muted/50 rounded-md p-2 leading-snug">
              {MANAGEMENT_ROLES.includes(role)
                ? "Managers can invite staff and change venue settings."
                : "Staff can run orders and day-to-day operations after they join."}
            </p>
            <div className="flex gap-2 justify-end pt-1">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Creating…" : "Create invite"}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}
