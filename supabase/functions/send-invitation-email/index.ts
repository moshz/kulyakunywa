/**
 * Staff invitation email — deploy: `supabase functions deploy send-invitation-email`
 *
 * Secrets (Dashboard → Edge Functions → send-invitation-email → Secrets):
 *   RESEND_API_KEY     — from https://resend.com (required for sending)
 *   INVITE_FROM_EMAIL  — e.g. "Bar OS <onboarding@resend.dev>" or your verified domain
 *   APP_PUBLIC_URL     — e.g. https://app.yourdomain.com (no trailing slash)
 *
 * If RESEND_API_KEY or APP_PUBLIC_URL is unset, returns { sent: false, reason: "not_configured" } (HTTP 200)
 * so the app can still save the invite and show the manual copy link.
 */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const resendKey = Deno.env.get("RESEND_API_KEY") ?? "";
    const fromEmail = Deno.env.get("INVITE_FROM_EMAIL") ?? "Bar OS <onboarding@resend.dev>";
    const appPublicUrl = (Deno.env.get("APP_PUBLIC_URL") ?? "").replace(/\/$/, "");

    if (!resendKey || !appPublicUrl) {
      return new Response(
        JSON.stringify({
          sent: false,
          reason: "not_configured",
          message:
            "Set Edge Function secrets: RESEND_API_KEY, INVITE_FROM_EMAIL, APP_PUBLIC_URL (your live app URL for join links).",
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({})) as { invitation_id?: string };
    const invitationId = body.invitation_id?.trim();
    if (!invitationId || !UUID_RE.test(invitationId)) {
      return new Response(JSON.stringify({ error: "invitation_id must be a valid UUID" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: "Invalid session" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = userData.user.id;

    const admin = createClient(supabaseUrl, serviceKey);

    const { data: inv, error: invErr } = await admin
      .from("tenant_invitations")
      .select("id, tenant_id, email, invited_name, role, status, token, expires_at")
      .eq("id", invitationId)
      .maybeSingle();

    if (invErr || !inv) {
      return new Response(JSON.stringify({ error: "Invitation not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (inv.status !== "pending") {
      return new Response(JSON.stringify({ error: "Invitation is no longer pending" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: member, error: memErr } = await admin
      .from("members")
      .select("role")
      .eq("tenant_id", inv.tenant_id)
      .eq("user_id", userId)
      .eq("status", "active")
      .maybeSingle();

    if (memErr || !member || !["admin", "manager"].includes(member.role as string)) {
      return new Response(JSON.stringify({ error: "Only workspace admins or managers can send invite emails" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: tenant, error: tenErr } = await admin
      .from("tenants")
      .select("name")
      .eq("id", inv.tenant_id)
      .maybeSingle();

    if (tenErr || !tenant?.name) {
      return new Response(JSON.stringify({ error: "Workspace not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = inv.token as string;
    if (!token || !UUID_RE.test(token)) {
      return new Response(JSON.stringify({ error: "Invitation has no valid join token" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const joinUrl = `${appPublicUrl}/join/${token}`;
    const safeName = escapeHtml(String(inv.invited_name ?? "there"));
    const safeTenant = escapeHtml(String(tenant.name));
    const safeRole = escapeHtml(String(inv.role ?? "team member"));
    const safeJoinUrl = escapeHtml(joinUrl);
    const exp = escapeHtml(new Date(inv.expires_at).toUTCString());

    const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="font-family:system-ui,Segoe UI,Roboto,sans-serif;line-height:1.55;color:#111;max-width:560px;margin:0 auto;padding:24px;">
  <p>Hi ${safeName},</p>
  <p>You’ve been invited to join <strong>${safeTenant}</strong> on Bar OS as <strong>${safeRole}</strong>.</p>
  <p style="margin:28px 0;">
    <a href="${safeJoinUrl}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:600;">Accept invitation</a>
  </p>
  <p style="font-size:13px;color:#555;">Or open this link:<br/><a href="${safeJoinUrl}" style="word-break:break-all;color:#2563eb;">${safeJoinUrl}</a></p>
  <p style="font-size:12px;color:#888;">This invitation expires on ${exp}. If you didn’t expect this email, you can ignore it.</p>
</body></html>`;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [inv.email],
        subject: `You’re invited to ${tenant.name} on Bar OS`,
        html,
      }),
    });

    const resBody = await res.json().catch(() => ({}));

    if (!res.ok) {
      console.error("Resend error:", res.status, resBody);
      return new Response(
        JSON.stringify({
          sent: false,
          reason: "provider_error",
          message: (resBody as { message?: string }).message ?? `Resend HTTP ${res.status}`,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(JSON.stringify({ sent: true, id: (resBody as { id?: string }).id }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error(e);
    return new Response(
      JSON.stringify({ sent: false, reason: "error", message: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
