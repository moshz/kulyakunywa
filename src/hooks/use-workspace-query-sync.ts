import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useTenant } from "@/context/TenantContext";

/**
 * When the URL contains ?workspace=slug or ?tenant=slug (same as customer QR flows),
 * switch the staff app to that tenant if the user is a member.
 */
export function useWorkspaceQuerySync() {
  const [params] = useSearchParams();
  const { myTenants, currentTenant, switchTenant } = useTenant();
  const slugRaw = params.get("workspace") ?? params.get("tenant");
  const slug = slugRaw?.trim().toLowerCase() ?? null;
  const lastAppliedSlug = useRef<string | null>(null);

  useEffect(() => {
    if (!slug) {
      lastAppliedSlug.current = null;
      return;
    }
    const match = myTenants.find((t) => t.slug.toLowerCase() === slug);
    if (!match) return;
    if (lastAppliedSlug.current === slug && currentTenant?.id === match.id) return;
    lastAppliedSlug.current = slug;
    if (currentTenant?.id !== match.id) switchTenant(match.id);
  }, [slug, myTenants, currentTenant?.id, switchTenant]);
}
