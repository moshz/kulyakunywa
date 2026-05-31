import type { PlanId } from "@/types/subscription";

/** Stripe Payment Link (test) — Premium checkout by default. */
export const STRIPE_PAYMENT_LINK_PREMIUM =
  import.meta.env.VITE_STRIPE_PAYMENT_LINK_PREMIUM ??
  "https://buy.stripe.com/test_9B600j7FE90x6t61f14gg00";

/** Optional separate Basic link; falls back to premium link if unset. */
export const STRIPE_PAYMENT_LINK_BASIC =
  import.meta.env.VITE_STRIPE_PAYMENT_LINK_BASIC ?? STRIPE_PAYMENT_LINK_PREMIUM;

const PAYMENT_LINKS: Record<Exclude<PlanId, "trial">, string> = {
  basic: STRIPE_PAYMENT_LINK_BASIC,
  premium: STRIPE_PAYMENT_LINK_PREMIUM,
};

/**
 * Build a Stripe Payment Link URL with tenant + plan encoded in client_reference_id.
 * Webhook parses `{tenantId}:{planId}` to activate the correct plan.
 */
export function buildStripeCheckoutUrl(options: {
  tenantId: string;
  planId: Exclude<PlanId, "trial">;
  customerEmail?: string;
  returnPath?: string;
}): string {
  const base = PAYMENT_LINKS[options.planId];
  const url = new URL(base);

  url.searchParams.set("client_reference_id", `${options.tenantId}:${options.planId}`);

  if (options.customerEmail?.trim()) {
    url.searchParams.set("prefilled_email", options.customerEmail.trim());
  }

  const appOrigin =
    (import.meta.env.VITE_APP_URL as string | undefined)?.replace(/\/$/, "") ||
    (typeof window !== "undefined" ? window.location.origin : "");

  if (appOrigin) {
    const returnTo = options.returnPath ?? "/dashboard?stripe=success";
    url.searchParams.set(
      "redirect_url",
      `${appOrigin.replace(/\/$/, "")}${returnTo.startsWith("/") ? returnTo : `/${returnTo}`}`
    );
  }

  return url.toString();
}

export function parseStripeClientReference(ref: string | null | undefined): {
  tenantId: string;
  planId: Exclude<PlanId, "trial">;
} | null {
  if (!ref?.trim()) return null;
  const [tenantId, planId] = ref.split(":");
  if (!tenantId || (planId !== "basic" && planId !== "premium")) return null;
  return { tenantId, planId };
}
