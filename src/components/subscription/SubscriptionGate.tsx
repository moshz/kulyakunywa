import { ReactNode } from "react";
import { useSubscription } from "@/context/SubscriptionContext";
import { useTenant } from "@/context/TenantContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { Crown, Lock, AlertTriangle, Zap, Users, LayoutGrid, MapPin } from "lucide-react";

interface SubscriptionGateProps {
  children: ReactNode;
  feature?: 'happy_hour' | 'membership_tiers' | 'cover_minspend' | 'split_bill_print' | 'zone_xreport' | 'live_status';
  limit?: 'tables' | 'staff' | 'zones';
  currentCount?: number;
  fallback?: ReactNode;
  showUpgrade?: boolean;
}

interface FeatureBlockProps {
  feature: string;
  description: string;
  requiredPlan: string;
  icon: React.ComponentType<{ className?: string }>;
}

function FeatureBlock({ feature, description, requiredPlan, icon: Icon }: FeatureBlockProps) {
  return (
    <Card className="p-6 text-center border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
      <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
        <Icon className="h-6 w-6 text-primary" />
      </div>
      <h3 className="text-lg font-semibold text-foreground mb-2">{feature}</h3>
      <p className="text-sm text-muted-foreground mb-4">{description}</p>
      <div className="flex items-center justify-center gap-2 mb-4">
        <Crown className="h-4 w-4 text-warning" />
        <span className="text-sm font-medium text-foreground">Requires {requiredPlan} Plan</span>
      </div>
      <Button asChild className="w-full">
        <Link to="/billing">Upgrade Now</Link>
      </Button>
    </Card>
  );
}

interface LimitBlockProps {
  limitType: string;
  current: number;
  max: number;
  requiredPlan: string;
  icon: React.ComponentType<{ className?: string }>;
}

function LimitBlock({ limitType, current, max, requiredPlan, icon: Icon }: LimitBlockProps) {
  return (
    <Card className="p-6 text-center border-warning/20 bg-gradient-to-br from-warning/5 to-transparent">
      <div className="h-12 w-12 rounded-xl bg-warning/10 flex items-center justify-center mx-auto mb-4">
        <Icon className="h-6 w-6 text-warning" />
      </div>
      <h3 className="text-lg font-semibold text-foreground mb-2">Limit Reached</h3>
      <p className="text-sm text-muted-foreground mb-4">
        You've reached the maximum {limitType} limit for your current plan ({current}/{max}).
      </p>
      <div className="flex items-center justify-center gap-2 mb-4">
        <AlertTriangle className="h-4 w-4 text-warning" />
        <span className="text-sm font-medium text-foreground">Upgrade to {requiredPlan} for unlimited access</span>
      </div>
      <Button asChild className="w-full">
        <Link to="/billing">Upgrade Plan</Link>
      </Button>
    </Card>
  );
}

export function SubscriptionGate({ 
  children, 
  feature, 
  limit, 
  currentCount = 0, 
  fallback,
  showUpgrade = true 
}: SubscriptionGateProps) {
  const { hasFeature, withinLimit, plan, isLocked } = useSubscription();
  const { isSuperAdmin } = useTenant();

  // Super admins bypass all restrictions
  if (isSuperAdmin) {
    return <>{children}</>;
  }

  // If subscription is locked (expired/past due), show upgrade prompt
  if (isLocked && showUpgrade) {
    return (
      <Card className="p-6 text-center border-destructive/20 bg-gradient-to-br from-destructive/5 to-transparent">
        <div className="h-12 w-12 rounded-xl bg-destructive/10 flex items-center justify-center mx-auto mb-4">
          <Lock className="h-6 w-6 text-destructive" />
        </div>
        <h3 className="text-lg font-semibold text-foreground mb-2">Subscription Required</h3>
        <p className="text-sm text-muted-foreground mb-4">
          Your subscription has expired. Renew to continue using this feature.
        </p>
        <Button asChild variant="destructive" className="w-full">
          <Link to="/billing">Renew Subscription</Link>
        </Button>
      </Card>
    );
  }

  // Check feature restrictions
  if (feature && !hasFeature(feature)) {
    if (fallback) return <>{fallback}</>;
    
    if (!showUpgrade) return null;

    const featureConfig = {
      happy_hour: {
        name: "Happy Hour Scheduling",
        description: "Set up time-based pricing and promotional periods for your drinks.",
        icon: Zap,
        requiredPlan: "Premium"
      },
      membership_tiers: {
        name: "Loyalty & Membership Tiers",
        description: "Create customer loyalty programs with points, rewards, and VIP tiers.",
        icon: Crown,
        requiredPlan: "Premium"
      },
      cover_minspend: {
        name: "Cover Charge & Minimum Spend",
        description: "Set entry fees and minimum spending requirements for events.",
        icon: Users,
        requiredPlan: "Premium"
      },
      split_bill_print: {
        name: "Split Bill Printing",
        description: "Print separate receipts for customers splitting their bill.",
        icon: Users,
        requiredPlan: "Premium"
      },
      zone_xreport: {
        name: "Zone-Based Reports",
        description: "Generate detailed shift reports grouped by venue zones.",
        icon: MapPin,
        requiredPlan: "Premium"
      },
      live_status: {
        name: "Live Order Tracking",
        description: "Real-time order status updates for customers.",
        icon: Zap,
        requiredPlan: "Premium"
      }
    };

    const config = featureConfig[feature];
    return (
      <FeatureBlock
        feature={config.name}
        description={config.description}
        requiredPlan={config.requiredPlan}
        icon={config.icon}
      />
    );
  }

  // Check limit restrictions
  if (limit && !withinLimit(limit, currentCount)) {
    if (fallback) return <>{fallback}</>;
    
    if (!showUpgrade) return null;

    const limitConfig = {
      tables: {
        name: "tables",
        icon: LayoutGrid,
        requiredPlan: "Premium"
      },
      staff: {
        name: "staff members",
        icon: Users,
        requiredPlan: "Premium"
      },
      zones: {
        name: "zones",
        icon: MapPin,
        requiredPlan: "Premium"
      }
    };

    const config = limitConfig[limit];
    const maxLimit = plan.maxTables || plan.maxStaff || plan.maxZones || 0;

    return (
      <LimitBlock
        limitType={config.name}
        current={currentCount}
        max={maxLimit}
        requiredPlan={config.requiredPlan}
        icon={config.icon}
      />
    );
  }

  // All checks passed, render children
  return <>{children}</>;
}

// Convenience components for common use cases
export function RequirePremium({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  return (
    <SubscriptionGate feature="happy_hour" fallback={fallback}>
      {children}
    </SubscriptionGate>
  );
}

export function RequireUnlimited({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const { plan } = useSubscription();
  
  if (plan.id === 'premium') {
    return <>{children}</>;
  }
  
  return fallback ? <>{fallback}</> : null;
}