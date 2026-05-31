import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useTenant } from "@/context/TenantContext";
import { useSubscription } from "@/context/SubscriptionContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Building2, CreditCard, Shield, Users } from "lucide-react";
import { Link } from "react-router-dom";

interface AuthGuardProps {
  children: ReactNode;
  requireTenant?: boolean;
  requireActiveSubscription?: boolean;
  allowedRoles?: Array<'admin' | 'manager' | 'bartender' | 'waiter' | 'cashier' | 'super_admin'>;
  fallbackPath?: string;
}

interface AuthStatusProps {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: {
    label: string;
    path: string;
  };
}

function AuthStatusCard({ icon: Icon, title, description, action }: AuthStatusProps) {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background">
      <Card className="w-full max-w-md p-8 text-center">
        <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
          <Icon className="h-6 w-6 text-primary" />
        </div>
        <h2 className="text-xl font-semibold text-foreground mb-2">{title}</h2>
        <p className="text-sm text-muted-foreground mb-6">{description}</p>
        {action && (
          <Button asChild className="w-full">
            <Link to={action.path}>{action.label}</Link>
          </Button>
        )}
      </Card>
    </div>
  );
}

export function AuthGuard({ 
  children, 
  requireTenant = true, 
  requireActiveSubscription = true,
  allowedRoles,
  fallbackPath = "/onboarding"
}: AuthGuardProps) {
  const { 
    currentUser, 
    currentTenant, 
    currentRole, 
    isAuthLoading, 
    myTenants,
    isSuperAdmin 
  } = useTenant();
  const { isLocked, isExpired, isPastDue, isTrial, daysLeft } = useSubscription();
  const location = useLocation();

  // Show loading state
  if (isAuthLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  // 1. Authentication Check
  if (!currentUser) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // 2. Super Admin Override (bypass all other checks)
  if (isSuperAdmin) {
    return <>{children}</>;
  }

  // 3. Tenant/Business Check
  if (requireTenant) {
    if (!currentTenant) {
      return <Navigate to={fallbackPath} state={{ from: location }} replace />;
    }

    // Verify user still belongs to current tenant
    const stillMember = myTenants.some((t) => t.id === currentTenant.id);
    if (!stillMember) {
      return (
        <AuthStatusCard
          icon={Building2}
          title="Access Revoked"
          description="You no longer have access to this workspace. Please contact your administrator or join a different workspace."
          action={{
            label: "Go to Workspaces",
            path: "/onboarding"
          }}
        />
      );
    }
  }

  // 4. Role-Based Access Control
  if (allowedRoles && (!currentRole || !allowedRoles.includes(currentRole))) {
    return (
      <AuthStatusCard
        icon={Shield}
        title="Insufficient Permissions"
        description={`This section requires ${allowedRoles.join(' or ')} access. Your current role is ${currentRole}.`}
        action={{
          label: "Back to Dashboard",
          path: "/dashboard"
        }}
      />
    );
  }

  // 5. Subscription Status Check
  if (requireActiveSubscription && currentTenant) {
    // Trial expired
    if (isTrial && isExpired) {
      return (
        <AuthStatusCard
          icon={CreditCard}
          title="Trial Expired"
          description="Your 7-day trial has ended. Upgrade to continue using all features."
          action={{
            label: "View Billing",
            path: "/billing"
          }}
        />
      );
    }

    // Paid subscription past due
    if (!isTrial && isPastDue) {
      return (
        <AuthStatusCard
          icon={AlertTriangle}
          title="Payment Required"
          description="Your subscription payment is overdue. Please update your payment method to restore access."
          action={{
            label: "Update Payment",
            path: "/billing"
          }}
        />
      );
    }

    // Trial warning (last 3 days)
    if (isTrial && daysLeft <= 3 && daysLeft > 0) {
      // Show warning but allow access
      return (
        <div className="min-h-screen bg-background">
          <div className="bg-warning/10 border-b border-warning/20 p-3">
            <div className="max-w-6xl mx-auto flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-warning" />
                <span className="text-sm font-medium text-foreground">
                  Trial expires in {daysLeft} day{daysLeft !== 1 ? 's' : ''}
                </span>
              </div>
              <Button size="sm" asChild>
                <Link to="/billing">Upgrade Now</Link>
              </Button>
            </div>
          </div>
          {children}
        </div>
      );
    }
  }

  // 6. All checks passed - render children
  return <>{children}</>;
}

// Convenience components for specific use cases
export function RequireAuth({ children, requireTenant = true }: { children: ReactNode; requireTenant?: boolean }) {
  return (
    <AuthGuard requireTenant={requireTenant} requireActiveSubscription={false}>
      {children}
    </AuthGuard>
  );
}

export function RequireManager({ children }: { children: ReactNode }) {
  return (
    <AuthGuard allowedRoles={['admin', 'manager']}>
      {children}
    </AuthGuard>
  );
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  return (
    <AuthGuard allowedRoles={['admin']}>
      {children}
    </AuthGuard>
  );
}

export function RequireActiveSubscription({ children }: { children: ReactNode }) {
  return (
    <AuthGuard requireActiveSubscription={true}>
      {children}
    </AuthGuard>
  );
}