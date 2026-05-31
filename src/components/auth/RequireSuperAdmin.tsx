import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useTenant } from "@/context/TenantContext";

export function RequireSuperAdmin({ children }: { children: ReactNode }) {
  const { currentUser, isAuthLoading, isSuperAdmin } = useTenant();
  const location = useLocation();
  if (isAuthLoading) return null;
  if (!currentUser) return <Navigate to="/login" state={{ from: location }} replace />;
  if (!isSuperAdmin) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}
