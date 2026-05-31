import { supabase } from "@/utils/supabase";

export type InviteEmailDispatchResult =
  | { ok: true; sent: true }
  | { ok: true; sent: false; reason: "not_configured" | "provider_error"; message?: string }
  | { ok: false; message: string };

/**
 * Calls the Supabase Edge Function `send-invitation-email` (Resend) if deployed and configured.
 * Never throws — callers should treat `sent: false` as “still have the copy link”.
 */
export async function dispatchStaffInviteEmail(invitationId: string): Promise<InviteEmailDispatchResult> {
  try {
    const { data, error } = await supabase.functions.invoke("send-invitation-email", {
      body: { invitation_id: invitationId },
    });

    if (error) {
      console.warn("dispatchStaffInviteEmail:", error.message);
      return { ok: false, message: error.message };
    }

    const d = data as {
      sent?: boolean;
      reason?: string;
      message?: string;
      error?: string;
    } | null;

    if (d?.error) {
      return { ok: false, message: String(d.error) };
    }

    if (d?.sent === true) {
      return { ok: true, sent: true };
    }

    const reason = d?.reason === "provider_error" ? "provider_error" : "not_configured";
    return { ok: true, sent: false, reason, message: d?.message };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return { ok: false, message: msg };
  }
}
