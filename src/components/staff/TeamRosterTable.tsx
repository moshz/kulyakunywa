import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useTenant } from "@/context/TenantContext";
import { useSubscription } from "@/context/SubscriptionContext";
import {
  Invitation,
  Member,
  ROLE_LABEL,
  Role,
  TenantRole,
} from "@/types/tenant";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  buildJoinInviteUrl,
  buildWhatsAppInviteShareUrl,
  buildWhatsAppInviteShareUrlForPhone,
} from "@/services/invitations";
import { dispatchStaffInviteEmail, InviteEmailDispatchResult } from "@/services/invitation-email";
import {
  CheckCircle2,
  Clock3,
  Copy,
  ExternalLink,
  Loader2,
  Mail,
  MessageCircle,
  MoreHorizontal,
  Trash2,
  UserCheck,
  Crown,
} from "lucide-react";

const SHIFT_OPTIONS: NonNullable<Member["shift"]>[] = ["Morning", "Evening", "Night"];

const ROLE_BADGE: Record<Role, string> = {
  admin: "bg-primary/15 text-primary border-primary/30",
  manager: "bg-warning/15 text-warning border-warning/30",
  bartender: "bg-success/15 text-success border-success/30",
  waiter: "bg-secondary text-secondary-foreground border-border",
  cashier: "bg-muted text-muted-foreground border-border",
  super_admin: "bg-foreground/10 text-foreground border-foreground/20",
};

type RosterFilter = "all" | "joined" | "pending";

type RosterRow =
  | { kind: "member"; member: Member }
  | { kind: "invite"; invitation: Invitation };

async function copyText(text: string, successMessage: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(successMessage);
  } catch {
    toast.error("Could not copy to clipboard");
  }
}

interface TeamRosterTableProps {
  isManager: boolean;
}

export function TeamRosterTable({ isManager }: TeamRosterTableProps) {
  const {
    currentTenant,
    tenantMembers,
    tenantInvitations,
    updateMember,
    removeMember,
    revokeInvitation,
  } = useTenant();

  const { plan } = useSubscription();

  const [filter, setFilter] = useState<RosterFilter>("all");
  const [emailSendingId, setEmailSendingId] = useState<string | null>(null);

  const tenantName = currentTenant?.name ?? "your workspace";

  const rows = useMemo((): RosterRow[] => {
    const invites: RosterRow[] = tenantInvitations.map((invitation) => ({
      kind: "invite",
      invitation,
    }));
    const members: RosterRow[] = tenantMembers.map((member) => ({
      kind: "member",
      member,
    }));
    return [...invites, ...members];
  }, [tenantInvitations, tenantMembers]);

  const filtered = useMemo(() => {
    if (filter === "joined") return rows.filter((r) => r.kind === "member");
    if (filter === "pending") return rows.filter((r) => r.kind === "invite");
    return rows;
  }, [rows, filter]);

  const shareWhatsApp = (invitation: Invitation) => {
    const joinUrl = invitation.token ? buildJoinInviteUrl(invitation.token) : "";
    if (!joinUrl) {
      toast.error("This invite has no join link. Create a new invitation.");
      return;
    }
    const wa =
      buildWhatsAppInviteShareUrlForPhone(
        invitation.phone ?? "",
        joinUrl,
        tenantName,
        invitation.name
      ) ?? buildWhatsAppInviteShareUrl(joinUrl, tenantName, invitation.name);
    window.open(wa, "_blank", "noopener,noreferrer");
  };

  const resendEmail = async (invitation: Invitation) => {
    setEmailSendingId(invitation.id);
    try {
      const mail = await dispatchStaffInviteEmail(invitation.id);
      
      if (!mail.ok) {
        // When ok is false, message is guaranteed to exist
        toast.error((mail as { ok: false; message: string }).message ?? "Could not send email");
        return;
      }
      
      if (mail.sent) {
        toast.success(`Email sent to ${invitation.email}`);
      } else {
        // When ok is true and sent is false, message might exist
        const failedMail = mail as { ok: true; sent: false; reason: string; message?: string };
        toast.message("Email not configured", {
          description: failedMail.message ?? "Use copy link or WhatsApp instead.",
        });
      }
    } finally {
      setEmailSendingId(null);
    }
  };

  const emptyMessage =
    filter === "pending"
      ? "No pending invitations. Invite someone and they will appear here until they join."
      : filter === "joined"
        ? "No one has joined yet. Pending invites will move here after they accept."
        : "Your team roster is empty. Invite your first staff member.";

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 border-b border-border bg-muted/20">
        <div className="flex items-center gap-2">
          <UserCheck className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">Team roster</h2>
        </div>
        <Tabs value={filter} onValueChange={(v) => setFilter(v as RosterFilter)}>
          <TabsList className="h-8">
            <TabsTrigger value="all" className="text-xs px-3">
              All ({rows.length})
            </TabsTrigger>
            <TabsTrigger value="joined" className="text-xs px-3">
              Joined ({tenantMembers.length})
            </TabsTrigger>
            <TabsTrigger value="pending" className="text-xs px-3">
              Pending ({tenantInvitations.length})
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 text-center text-sm text-muted-foreground">{emptyMessage}</div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead className="hidden md:table-cell">Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead className="hidden lg:table-cell">Shift</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden sm:table-cell">Date</TableHead>
              <TableHead className="min-w-[200px]">Invite link & share</TableHead>
              {isManager && <TableHead className="text-right w-[100px]">More</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((row) =>
              row.kind === "invite" ? (
                <InviteTableRow
                  key={`inv-${row.invitation.id}`}
                  invitation={row.invitation}
                  isManager={isManager}
                  isPremium={plan.id === "premium"}
                  emailSending={emailSendingId === row.invitation.id}
                  onCopy={(url) => void copyText(url, "Join link copied")}
                  onWhatsApp={() => shareWhatsApp(row.invitation)}
                  onEmail={() => void resendEmail(row.invitation)}
                  onRevoke={async () => {
                    try {
                      await revokeInvitation(row.invitation.id);
                      toast.success("Invitation cancelled");
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : "Unable to revoke");
                    }
                  }}
                />
              ) : (
                <MemberTableRow
                  key={`mem-${row.member.id}`}
                  member={row.member}
                  isManager={isManager}
                  onUpdateRole={async (role) => {
                    await updateMember(row.member.id, { role });
                    toast.success("Role updated");
                  }}
                  onUpdateShift={async (shift) => {
                    await updateMember(row.member.id, { shift });
                    toast.success(`${shift} shift saved`);
                  }}
                  onClearShift={async () => {
                    await updateMember(row.member.id, { shift: undefined });
                    toast.success("Shift cleared");
                  }}
                  onRemove={async () => {
                    await removeMember(row.member.id);
                    toast.success("Removed from team");
                  }}
                />
              )
            )}
          </TableBody>
        </Table>
      )}
    </Card>
  );
}

function InviteTableRow({
  invitation,
  isManager,
  isPremium,
  emailSending,
  onCopy,
  onWhatsApp,
  onEmail,
  onRevoke,
}: {
  invitation: Invitation;
  isManager: boolean;
  isPremium: boolean;
  emailSending: boolean;
  onCopy: (url: string) => void;
  onWhatsApp: () => void;
  onEmail: () => void;
  onRevoke: () => void;
}) {
  const joinUrl = invitation.token ? buildJoinInviteUrl(invitation.token) : null;
  const expiresLabel = invitation.expiresAt
    ? new Date(invitation.expiresAt).toLocaleDateString()
    : null;

  return (
    <TableRow>
      <TableCell>
        <div>
          <p className="font-medium text-foreground">{invitation.name}</p>
          <p className="text-xs text-muted-foreground md:hidden">{invitation.email}</p>
        </div>
      </TableCell>
      <TableCell className="hidden md:table-cell text-muted-foreground">{invitation.email}</TableCell>
      <TableCell>
        <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${ROLE_BADGE[invitation.role]}`}>
          {ROLE_LABEL[invitation.role]}
        </span>
      </TableCell>
      <TableCell className="hidden lg:table-cell text-muted-foreground text-xs">
        {invitation.shift ?? "—"}
      </TableCell>
      <TableCell>
        <Badge variant="outline" className="gap-1 border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300">
          <Clock3 className="h-3 w-3" />
          Pending
        </Badge>
      </TableCell>
      <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">
        <span className="block">Invited {new Date(invitation.invitedAt).toLocaleDateString()}</span>
        {expiresLabel && <span className="block text-[10px]">Expires {expiresLabel}</span>}
      </TableCell>
      <TableCell>
        {joinUrl ? (
          <div className="flex flex-col gap-1.5 min-w-0">
            <a
              href={joinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] font-mono text-primary hover:underline truncate max-w-[200px] lg:max-w-[260px]"
              title={joinUrl}
            >
              {joinUrl.replace(/^https?:\/\//, "")}
            </a>
            {isManager && (
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="h-7 gap-1 text-xs px-2"
                  onClick={() => onCopy(joinUrl)}
                >
                  <Copy className="h-3 w-3" />
                  Copy
                </Button>
                
                {isPremium ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 gap-1 text-xs px-2 text-[#128C7E] border-[#25D366]/50 hover:bg-[#25D366]/10"
                      onClick={onWhatsApp}
                    >
                      <MessageCircle className="h-3 w-3" />
                      WhatsApp
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      title="Resend email"
                      disabled={emailSending}
                      onClick={onEmail}
                    >
                      {emailSending ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Mail className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </>
                ) : (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1 text-xs px-2 opacity-50 cursor-not-allowed"
                            disabled
                          >
                            <MessageCircle className="h-3 w-3" />
                            WhatsApp
                            <Crown className="h-3 w-3 text-amber-500" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 opacity-50 cursor-not-allowed"
                            disabled
                            title="Email sharing (Premium only)"
                          >
                            <Mail className="h-3.5 w-3.5" />
                            <Crown className="h-3 w-3 text-amber-500 absolute -top-1 -right-1" />
                          </Button>
                        </div>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p className="text-xs">WhatsApp & email sharing available with Premium plan</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
                
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  title="Open link"
                  asChild
                >
                  <a href={joinUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Button>
              </div>
            )}
          </div>
        ) : (
          <span className="text-xs text-amber-700 dark:text-amber-400">No link — re-invite</span>
        )}
      </TableCell>
      {isManager && (
        <TableCell className="text-right">
          <div className="flex items-center justify-end gap-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-destructive hover:text-destructive"
              title="Cancel invitation"
              onClick={() => void onRevoke()}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </TableCell>
      )}
    </TableRow>
  );
}

function MemberTableRow({
  member,
  isManager,
  onUpdateRole,
  onUpdateShift,
  onClearShift,
  onRemove,
}: {
  member: Member;
  isManager: boolean;
  onUpdateRole: (role: TenantRole) => Promise<void>;
  onUpdateShift: (shift: Member["shift"]) => Promise<void>;
  onClearShift: () => Promise<void>;
  onRemove: () => Promise<void>;
}) {
  const canManage = isManager && member.role !== "admin";

  return (
    <TableRow>
      <TableCell>
        <div>
          <p className="font-medium text-foreground">{member.name || member.email.split("@")[0]}</p>
          <p className="text-xs text-muted-foreground md:hidden">{member.email}</p>
        </div>
      </TableCell>
      <TableCell className="hidden md:table-cell text-muted-foreground">{member.email}</TableCell>
      <TableCell>
        <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${ROLE_BADGE[member.role]}`}>
          {ROLE_LABEL[member.role]}
        </span>
      </TableCell>
      <TableCell className="hidden lg:table-cell text-muted-foreground text-xs capitalize">
        {member.shift ? `${member.shift}` : "—"}
      </TableCell>
      <TableCell>
        {member.status === "active" ? (
          <Badge variant="outline" className="gap-1 border-success/40 bg-success/10 text-success">
            <CheckCircle2 className="h-3 w-3" />
            Joined
          </Badge>
        ) : (
          <Badge variant="secondary">Off</Badge>
        )}
      </TableCell>
      <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">
        Joined {new Date(member.joinedAt).toLocaleDateString()}
      </TableCell>
      <TableCell className="text-xs text-muted-foreground">—</TableCell>
      {isManager && (
        <TableCell className="text-right">
          {canManage ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8">
                  <MoreHorizontal className="h-4 w-4" />
                  <span className="sr-only">Member actions</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuLabel className="text-xs">Change role</DropdownMenuLabel>
                {(["manager", "bartender", "waiter", "cashier"] as TenantRole[]).map((role) => (
                  <DropdownMenuItem
                    key={role}
                    onClick={() => void onUpdateRole(role)}
                    className={member.role === role ? "text-primary font-medium" : ""}
                  >
                    {ROLE_LABEL[role]}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs">Shift</DropdownMenuLabel>
                {SHIFT_OPTIONS.map((shift) => (
                  <DropdownMenuItem
                    key={shift}
                    onClick={() => void onUpdateShift(shift)}
                    className={member.shift === shift ? "text-primary font-medium" : ""}
                  >
                    {shift}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuItem onClick={() => void onClearShift()}>Clear shift</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => void onRemove()}
                >
                  <Trash2 className="h-3.5 w-3.5 mr-2" />
                  Remove
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <span className="text-[10px] text-muted-foreground">Admin</span>
          )}
        </TableCell>
      )}
    </TableRow>
  );
}
