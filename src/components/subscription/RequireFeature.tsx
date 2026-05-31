import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useSubscription, type PremiumFeature } from "@/context/SubscriptionContext";
import { useTenant } from "@/context/TenantContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Crown, Lock } from "lucide-react";

interface RequireFeatureProps {
  feature: PremiumFeature;
  children: ReactNode;
  title?: string;
  description?: string;
}

export function RequireFeature({ feature, children, title, description }: RequireFeatureProps) {
  const { hasFeature, plan, isLocked } = useSubscription();
  const { isSuperAdmin } = useTenant();

  if (isSuperAdmin || hasFeature(feature)) {
    return <>{children}</>;
  }

  const labels: Record<PremiumFeature, { title: string; description: string }> = {
    happy_hour: {
      title: "Happy Hour",
      description: "Schedule time-based pricing rules for your venue.",
    },
    membership_tiers: {
      title: "Loyalty & membership",
      description: "Run tiered loyalty programs and member perks.",
    },
    cover_minspend: {
      title: "Cover & minimum spend",
      description: "Set cover charges and per-guest minimum spend rules.",
    },
    split_bill_print: {
      title: "Split-bill printing",
      description: "Print separate thermal receipts for split payments.",
    },
    zone_xreport: {
      title: "Zone shift reports",
      description: "Print shift X-reports grouped by floor zone.",
    },
    live_status: {
      title: "Live order tracking",
      description: "Real-time customer order status on the guest menu.",
    },
  };

  const copy = labels[feature];

  return (
    <Card className="p-6 border-dashed border-primary/30 bg-muted/20">
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
          {isLocked ? <Lock className="h-5 w-5 text-destructive" /> : <Crown className="h-5 w-5 text-primary" />}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-foreground">{title ?? copy.title}</p>
          <p className="text-sm text-muted-foreground mt-1">
            {description ?? copy.description}
          </p>
          <p className="text-xs text-muted-foreground mt-2">
            Available on Premium{isLocked ? " — renew your subscription to restore access" : ` (you're on ${plan.name})`}.
          </p>
          <Button asChild size="sm" className="mt-3">
            <Link to="/billing">{isLocked ? "Renew subscription" : "Upgrade plan"}</Link>
          </Button>
        </div>
      </div>
    </Card>
  );
}
