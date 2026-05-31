import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useTenant } from "@/context/TenantContext";

interface Props {
  children: ReactNode;
  requireTenant?: boolean;
}

export function RequireAuth({ children, requireTenant = true }: Props) {
  const { currentUser, currentTenant, isAuthLoading, myTenants } = useTenant();
  const location = useLocation();

  if (isAuthLoading) return null;

  if (!currentUser) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requireTenant) {
    if (!currentTenant) {
      // No tenant: route to onboarding (create or pick a workspace).
      return <Navigate to="/onboarding" state={{ from: location }} replace />;
    }
    // Sanity: ensure user actually still belongs to the current tenant.
    const stillMember = myTenants.some((t) => t.id === currentTenant.id);
    if (!stillMember) return <Navigate to="/onboarding" replace />;
  }

  return <>{children}</>;
}
