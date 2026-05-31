/**
 * Stripe webhook — deploy: `supabase functions deploy stripe-webhook --no-verify-jwt`
 *
 * Secrets:
 *   STRIPE_WEBHOOK_SECRET — whsec_... from Stripe Dashboard → Webhooks
 *   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (auto-injected)
 *
 * Subscribe to: checkout.session.completed
 * Payment Link client_reference_id format: `{tenantId}:{basic|premium}`
 */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, stripe-signature",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

async function verifyStripeSignature(
  payload: string,
  signature: string | null,
  secret: string
): Promise<boolean> {
  if (!signature) return false;

  const parts = Object.fromEntries(
    signature.split(",").map((p) => {
      const [k, v] = p.split("=");
      return [k.trim(), v];
    })
  );

  const timestamp = parts.t;
  const sig = parts.v1;
  if (!timestamp || !sig) return false;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signed = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`${timestamp}.${payload}`)
  );

  const expected = Array.from(new Uint8Array(signed))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return expected === sig;
}

function parseClientReference(ref: string | null | undefined): {
  tenantId: string;
  planId: "basic" | "premium";
} | null {
  if (!ref?.trim()) return null;
  const [tenantId, planId] = ref.split(":");
  if (!tenantId || (planId !== "basic" && planId !== "premium")) return null;
  return { tenantId, planId };
}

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

  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!webhookSecret || !supabaseUrl || !serviceKey) {
    console.error("Missing STRIPE_WEBHOOK_SECRET or Supabase service credentials");
    return new Response(JSON.stringify({ error: "Server not configured" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const rawBody = await req.text();
  const stripeSignature = req.headers.get("stripe-signature");

  const valid = await verifyStripeSignature(rawBody, stripeSignature, webhookSecret);
  if (!valid) {
    return new Response(JSON.stringify({ error: "Invalid signature" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let event: { type: string; data: { object: Record<string, unknown> } };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  if (event.type !== "checkout.session.completed") {
    return new Response(JSON.stringify({ received: true, skipped: event.type }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const session = event.data.object;
  const parsed = parseClientReference(session.client_reference_id as string | undefined);

  if (!parsed) {
    console.error("Missing or invalid client_reference_id:", session.client_reference_id);
    return new Response(JSON.stringify({ error: "Invalid client_reference_id" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(supabaseUrl, serviceKey);

  const { error } = await supabase.rpc("apply_stripe_subscription_checkout", {
    _tenant_id: parsed.tenantId,
    _plan_id: parsed.planId,
    _stripe_customer_id: (session.customer as string) ?? null,
    _stripe_subscription_id: (session.subscription as string) ?? null,
    _payment_method_tail: "card",
  });

  if (error) {
    console.error("apply_stripe_subscription_checkout:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ received: true, tenantId: parsed.tenantId, planId: parsed.planId }), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
