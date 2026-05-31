import { supabase } from "@/utils/supabase";

export function normalizeAuthEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Returns whether the email is already registered (auth.users).
 * If the RPC is missing (migration not applied) or errors, `unavailable` is true — caller should still rely on signUp errors.
 */
export async function checkEmailInUse(email: string): Promise<{
  inUse: boolean;
  unavailable: boolean;
}> {
  const normalized = normalizeAuthEmail(email);
  if (!normalized || !normalized.includes("@")) {
    return { inUse: false, unavailable: false };
  }

  const { data, error } = await supabase.rpc("check_email_in_use", {
    p_email: normalized,
  });

  if (error) {
    console.warn("[check_email_in_use]", error.message);
    return { inUse: false, unavailable: true };
  }

  return { inUse: data === true, unavailable: false };
}
