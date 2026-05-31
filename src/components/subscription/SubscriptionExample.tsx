// Example usage of SubscriptionGate in various components

import { SubscriptionGate, RequirePremium } from "./SubscriptionGate";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useBar } from "@/context/BarContext";
import { useTenant } from "@/context/TenantContext";

// Example 1: Feature-based restriction (Happy Hour)
export function HappyHourSettings() {
  return (
    <SubscriptionGate feature="happy_hour">
      <Card className="p-4">
        <h3 className="font-semibold mb-2">Happy Hour Configuration</h3>
        <p className="text-sm text-muted-foreground mb-4">
          Set up time-based pricing for your drinks during specific hours.
        </p>
        <Button>Configure Happy Hour</Button>
      </Card>
    </SubscriptionGate>
  );
}

// Example 2: Limit-based restriction (Tables)
export function AddTableButton() {
  const { tables } = useBar();
  
  return (
    <SubscriptionGate 
      limit="tables" 
      currentCount={tables.length}
      fallback={
        <Button variant="outline" disabled>
          Table limit reached
        </Button>
      }
    >
      <Button>Add New Table</Button>
    </SubscriptionGate>
  );
}

// Example 3: Staff limit restriction
export function InviteStaffButton() {
  const { allMembers } = useTenant();
  
  return (
    <SubscriptionGate 
      limit="staff" 
      currentCount={allMembers.length}
      fallback={
        <Button variant="outline" disabled>
          Staff limit reached
        </Button>
      }
    >
      <Button>Invite Staff Member</Button>
    </SubscriptionGate>
  );
}

// Example 4: Premium feature with custom fallback
export function LoyaltyProgram() {
  return (
    <SubscriptionGate 
      feature="membership_tiers"
      fallback={
        <Card className="p-4 border-dashed border-2 border-muted-foreground/20">
          <div className="text-center text-muted-foreground">
            <p className="text-sm">Loyalty programs are available on Premium plans</p>
          </div>
        </Card>
      }
    >
      <Card className="p-4">
        <h3 className="font-semibold mb-2">Customer Loyalty Program</h3>
        <p className="text-sm text-muted-foreground mb-4">
          Reward your regular customers with points and exclusive perks.
        </p>
        <Button>Manage Loyalty Program</Button>
      </Card>
    </SubscriptionGate>
  );
}

// Example 5: Using convenience component
export function PremiumOnlyFeature() {
  return (
    <RequirePremium>
      <div className="p-4 bg-gradient-to-r from-primary/10 to-primary/5 rounded-lg">
        <h3 className="font-semibold text-primary">Premium Feature</h3>
        <p className="text-sm text-muted-foreground">
          This advanced feature is only available to Premium subscribers.
        </p>
      </div>
    </RequirePremium>
  );
}

// Example 6: Zone-based restriction
export function ZoneManagement() {
  const { tables } = useBar();
  const zones = [...new Set(tables.map(t => t.zone))];
  
  return (
    <SubscriptionGate 
      limit="zones" 
      currentCount={zones.length}
      showUpgrade={false} // Don't show upgrade prompt, just hide
    >
      <Button>Add New Zone</Button>
    </SubscriptionGate>
  );
}