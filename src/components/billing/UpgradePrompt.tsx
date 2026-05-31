import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Crown, X, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { PLANS } from "@/types/subscription";
import { useSubscription } from "@/context/SubscriptionContext";

interface Props {
  open: boolean;
  onClose: () => void;
  /** What the user tried to do, e.g. "add a 16th table". */
  attemptedAction: string;
  /** Limit name for messaging. */
  limit: "tables" | "staff" | "zones";
}

const LIMIT_LABEL: Record<Props["limit"], string> = {
  tables: "tables",
  staff: "staff seats",
  zones: "zones",
};

export function UpgradePrompt({ open, onClose, attemptedAction, limit }: Props) {
  const { plan } = useSubscription();
  if (!open) return null;

  const cap = limit === "tables" ? plan.maxTables
    : limit === "staff" ? plan.maxStaff
    : plan.maxZones;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-foreground/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <Card className="w-full max-w-md p-6 space-y-4 relative" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="absolute right-3 top-3 p-1 rounded-md hover:bg-muted">
          <X className="h-4 w-4 text-muted-foreground" />
        </button>
        <div className="h-12 w-12 rounded-xl bg-primary/15 text-primary flex items-center justify-center">
          <Crown className="h-6 w-6" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-foreground">You've reached your {LIMIT_LABEL[limit]} limit</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Your <span className="font-medium text-foreground">{plan.name}</span> plan
            {cap !== undefined && <> includes up to <span className="font-medium text-foreground">{cap} {LIMIT_LABEL[limit]}</span></>}.
            Upgrade to <span className="font-medium text-foreground">Premium</span> to {attemptedAction} and unlock unlimited capacity.
          </p>
        </div>
        <div className="rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground space-y-1.5">
          <div className="flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5 text-primary" /> Unlimited tables, zones &amp; staff</div>
          <div className="flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5 text-primary" /> Happy Hour, loyalty &amp; cover charges</div>
          <div className="flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5 text-primary" /> Shift X-report grouped by zone</div>
        </div>
        <div className="flex gap-2 justify-end">
          <Button variant="ghost" onClick={onClose}>Not now</Button>
          <Button asChild>
            <Link to="/billing">
              <Crown className="h-4 w-4 mr-1.5" /> Upgrade — {PLANS.premium.priceUgx.toLocaleString()} UGX/mo
            </Link>
          </Button>
        </div>
      </Card>
    </div>
  );
}
