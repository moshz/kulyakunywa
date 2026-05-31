import { supabase } from "@/utils/supabase";
import type { TenantRole } from "@/types/tenant";

export interface JoinInvitationPreview {
  invitationId: string;
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  email: string;
  invitedName: string;
  role: TenantRole;
  expiresAt: string;
}

type RpcRow = {
  invitation_id: string;
  join_token?: string;
  tenant_id: string;
  tenant_name: string;
  tenant_slug: string;
  invite_email: string;
  invited_name: string;
  role: string;
  expires_at: string;
};

function mapPreview(row: RpcRow): JoinInvitationPreview | null {
  if (!row?.invitation_id) return null;
  return {
    invitationId: row.invitation_id,
    tenantId: row.tenant_id,
    tenantName: row.tenant_name,
    tenantSlug: row.tenant_slug,
    email: row.invite_email,
    invitedName: row.invited_name,
    role: mapRole(row.role),
    expiresAt: row.expires_at,
  };
}

function mapPreviewWithToken(row: RpcRow): (JoinInvitationPreview & { joinToken: string }) | null {
  const preview = mapPreview(row);
  const joinToken = row.join_token;
  if (!preview || !joinToken) return null;
  return { ...preview, joinToken };
}

const TENANT_ROLES: TenantRole[] = ["admin", "manager", "bartender", "waiter", "cashier"];

function mapRole(raw: string): TenantRole {
  return TENANT_ROLES.includes(raw as TenantRole) ? (raw as TenantRole) : "waiter";
}

/** Load invitation details for the public join page (anon or authenticated). */
export async function fetchJoinInvitationPreview(token: string): Promise<JoinInvitationPreview | null> {
  const { data, error } = await supabase.rpc("get_invitation_by_join_token", { p_token: token });
  if (error) {
    console.warn("fetchJoinInvitationPreview:", error.message);
    return null;
  }
  const row = (Array.isArray(data) ? data[0] : data) as RpcRow | null | undefined;
  return row ? mapPreview(row) : null;
}

/** Find the newest pending invite for this work email (used at /join without a link). */
export async function fetchPendingInvitationByEmail(
  email: string
): Promise<(JoinInvitationPreview & { joinToken: string }) | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !normalized.includes("@")) return null;

  const { data, error } = await supabase.rpc("get_pending_invitation_by_email", {
    p_email: normalized,
  });
  if (error) {
    console.warn("fetchPendingInvitationByEmail:", error.message);
    return null;
  }
  const row = (Array.isArray(data) ? data[0] : data) as RpcRow | null | undefined;
  return row ? mapPreviewWithToken(row) : null;
}

export function buildJoinInviteUrl(token: string): string {
  const base = (import.meta.env.VITE_APP_URL || window.location.origin).replace(/\/$/, "");
  return `${base}/join/${token}`;
}

/** Opens WhatsApp with a pre-filled invite message (manager shares link manually — no Business API). */
export function buildWhatsAppInviteShareUrl(joinUrl: string, tenantName: string, inviteeName?: string): string {
  const greeting = inviteeName?.trim() ? `Hi ${inviteeName.trim()},` : "Hi,";
  const text = `${greeting} you've been invited to join ${tenantName} on Bar OS. Tap to set your password and join your workspace:\n\n${joinUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** If the venue captured the invitee's mobile, open chat with that number (digits only, with country code). */
export function buildWhatsAppInviteShareUrlForPhone(
  phone: string,
  joinUrl: string,
  tenantName: string,
  inviteeName?: string
): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 9) return null;
  const greeting = inviteeName?.trim() ? `Hi ${inviteeName.trim()},` : "Hi,";
  const text = `${greeting} you've been invited to join ${tenantName} on Bar OS. Set your password here:\n\n${joinUrl}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

const UUID_IN_TEXT =
  /[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i;

/** Extract join token from a pasted invite URL or raw token string. */
export function parseJoinTokenFromInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^[0-9a-f-]{36}$/i.test(trimmed)) return trimmed;
  const match = trimmed.match(UUID_IN_TEXT);
  return match ? match[0] : null;
}
