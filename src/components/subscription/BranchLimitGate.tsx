import { ReactNode } from "react";
import { useBranch } from "@/context/BranchContext";
import { useSubscription } from "@/context/SubscriptionContext";
import { 
  Building2, 
  Crown, 
  Zap, 
  ArrowRight,
  AlertTriangle 
} from "lucide-react";

interface BranchLimitGateProps {
  children: ReactNode;
  action?: "create" | "access";
  fallback?: ReactNode;
}

export default function BranchLimitGate({ 
  children, 
  action = "create",
  fallback 
}: BranchLimitGateProps) {
  const { branches, canAddBranch, branchLimit } = useBranch();
  const { currentPlan, subscription } = useSubscription();

  // If creating and can add branch, or accessing and has branches, show children
  if ((action === "create" && canAddBranch) || (action === "access" && branches.length > 0)) {
    return <>{children}</>;
  }

  // If custom fallback provided, use it
  if (fallback) {
    return <>{fallback}</>;
  }

  // Default upgrade prompt
  return (
    <div className="border border-border rounded-lg p-8 text-center max-w-md mx-auto">
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center justify-center h-14 w-14 rounded-full bg-amber-50 text-amber-600 mb-4">
            <Building2 className="h-7 w-7" />
          </div>
          
          <h3 className="text-base font-semibold text-foreground">
            {action === "create" ? "Branch Limit Reached" : "No Branches Available"}
          </h3>
          
          <p className="text-[13px] text-muted-foreground">
            {action === "create" ? (
              <>
                You've reached the limit of <strong>{branchLimit}</strong> branches 
                for your <span className="inline-flex items-center text-[11px] font-medium h-5 px-2 rounded border border-border mx-1">{currentPlan?.name}</span> plan.
              </>
            ) : (
              "You need to create at least one branch to access this feature."
            )}
          </p>
        </div>

        <div className="space-y-3">
          <div className="p-4 rounded-lg border border-primary/20 bg-primary/5">
            <div className="flex items-center gap-3">
              <Crown className="h-5 w-5 text-primary shrink-0" />
              <div className="text-left">
                <p className="text-sm font-medium text-foreground">Upgrade to Premium</p>
                <p className="text-xs text-muted-foreground">Get unlimited branches and locations</p>
              </div>
            </div>
          </div>

          <button className="w-full inline-flex items-center justify-center gap-1.5 text-[13px] font-medium h-9 px-4 rounded-md bg-foreground text-background hover:bg-foreground/90 transition-colors">
            <Zap className="h-3.5 w-3.5" />
            Upgrade Now
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="text-xs text-muted-foreground space-y-1">
          <p className="flex items-center justify-center gap-1">
            <AlertTriangle className="h-3 w-3" />
            Current plan: {currentPlan?.name}
          </p>
          <p>Branches used: {branches.length} of {branchLimit || "unlimited"}</p>
        </div>
      </div>
    </div>
  );
}