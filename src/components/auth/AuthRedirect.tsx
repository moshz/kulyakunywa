import { useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useTenant } from "@/context/TenantContext";
import { useSubscription } from "@/context/SubscriptionContext";

/**
 * Smart redirect component that routes users to the appropriate page
 * based on their authentication status, role, and subscription.
 */
export function AuthRedirect() {
  const navigate = useNavigate();
  const location = useLocation();
  const { 
    currentUser, 
    currentTenant, 
    currentRole, 
    isAuthLoading, 
    myTenants,
    isSuperAdmin 
  } = useTenant();
  const { isLocked } = useSubscription();

  const isOAuthCallback = useMemo(() => {
    const hash = window.location.hash;
    const params = new URLSearchParams(window.location.search);
    return hash.includes("access_token=") || hash.includes("error=") || params.has("code");
  }, []);

  useEffect(() => {
    if (isAuthLoading) return;

    // OAuth callback is being processed — keep showing the spinner
    // until Supabase finishes the PKCE code exchange and the
    // onAuthStateChange listener fires with SIGNED_IN.
    if (isOAuthCallback && !currentUser) {
      return;
    }

    // Not authenticated - go to login
    if (!currentUser) {
      navigate("/login", { replace: true });
      return;
    }

    // Super admin - go to admin panel
    if (isSuperAdmin) {
      navigate("/admin", { replace: true });
      return;
    }

    // No tenant - go to onboarding
    if (!currentTenant || myTenants.length === 0) {
      navigate("/onboarding", { replace: true });
      return;
    }

    // Has tenant but subscription is locked - go to billing if admin, otherwise dashboard with limited access
    if (isLocked && currentRole === 'admin') {
      navigate("/billing", { replace: true });
      return;
    }

    // Default: go to dashboard
    navigate("/dashboard", { replace: true });
  }, [
    isAuthLoading,
    currentUser,
    currentTenant,
    currentRole,
    myTenants.length,
    isSuperAdmin,
    isLocked,
    navigate,
    isOAuthCallback,
  ]);

  // Show loading while determining redirect
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
    </div>
  );
}