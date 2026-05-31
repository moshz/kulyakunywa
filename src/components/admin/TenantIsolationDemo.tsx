import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Building2, Users, ShoppingCart, Award, CheckCircle, XCircle } from "lucide-react";
import { useTenant } from "@/context/TenantContext";
import { useBar } from "@/context/BarContext";

/**
 * Demo component showing tenant isolation in action
 * This demonstrates how the same customer can have different loyalty accounts per business
 */
export default function TenantIsolationDemo() {
  const { currentTenant } = useTenant();
  const { drinks, loyaltyCustomers, loyaltyLedger, upsertLoyaltyCustomer, recordLoyaltyEntry } = useBar();
  const [demoCustomer, setDemoCustomer] = useState<string | null>(null);

  // Demo scenario: Create a customer that visits multiple businesses
  const createDemoCustomer = () => {
    if (!currentTenant) return;

    const guestId = `demo_customer_${Date.now()}`;
    const customer = upsertLoyaltyCustomer(guestId, {
      name: "John Demo Customer",
      phone: "+256701234567",
      email: "john@example.com",
    });

    // Award some demo points
    recordLoyaltyEntry({
      customerId: customer.id,
      pointsDelta: 100,
      reason: "earn",
      amountCurrency: 100000,
    });

    setDemoCustomer(customer.id);
  };

  const currentCustomer = demoCustomer ? loyaltyCustomers.find(c => c.id === demoCustomer) : null;
  const customerHistory = demoCustomer ? loyaltyLedger.filter(e => e.customerId === demoCustomer) : [];

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-semibold">Tenant Isolation Demo</h2>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          This demo shows how customer loyalty points are completely isolated per business.
          The same customer can have different loyalty accounts at different venues.
        </p>
      </div>

      {/* Current Tenant Info */}
      <Card className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <Building2 className="h-6 w-6 text-primary" />
          <div>
            <h3 className="font-semibold">Current Business</h3>
            <p className="text-sm text-muted-foreground">
              {currentTenant ? currentTenant.name : "No business selected"}
            </p>
          </div>
        </div>

        {currentTenant && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center p-4 bg-muted/50 rounded-lg">
              <ShoppingCart className="h-8 w-8 text-blue-600 mx-auto mb-2" />
              <div className="text-2xl font-bold">{drinks.length}</div>
              <div className="text-sm text-muted-foreground">Menu Items</div>
            </div>
            <div className="text-center p-4 bg-muted/50 rounded-lg">
              <Users className="h-8 w-8 text-green-600 mx-auto mb-2" />
              <div className="text-2xl font-bold">{loyaltyCustomers.length}</div>
              <div className="text-sm text-muted-foreground">Loyalty Customers</div>
            </div>
            <div className="text-center p-4 bg-muted/50 rounded-lg">
              <Award className="h-8 w-8 text-purple-600 mx-auto mb-2" />
              <div className="text-2xl font-bold">
                {loyaltyCustomers.reduce((sum, c) => sum + c.pointsBalance, 0)}
              </div>
              <div className="text-sm text-muted-foreground">Total Points</div>
            </div>
          </div>
        )}
      </Card>

      {/* Tenant Isolation Features */}
      <Card className="p-6">
        <h3 className="font-semibold mb-4 flex items-center gap-2">
          <CheckCircle className="h-5 w-5 text-green-600" />
          Tenant Isolation Features
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <span className="text-sm">Products isolated per business</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <span className="text-sm">Customer loyalty points separated</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <span className="text-sm">Same customer, multiple accounts</span>
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <XCircle className="h-4 w-4 text-red-600" />
              <span className="text-sm">No cross-tenant point transfers</span>
            </div>
            <div className="flex items-center gap-2">
              <XCircle className="h-4 w-4 text-red-600" />
              <span className="text-sm">No shared customer data</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <span className="text-sm">Database-level security (RLS)</span>
            </div>
          </div>
        </div>
      </Card>

      {/* Demo Customer Creation */}
      <Card className="p-6">
        <h3 className="font-semibold mb-4">Demo Customer Test</h3>
        
        {!currentTenant ? (
          <div className="text-center py-8">
            <Building2 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">Please select a business to test tenant isolation</p>
          </div>
        ) : !demoCustomer ? (
          <div className="text-center py-8">
            <Button onClick={createDemoCustomer} className="gap-2">
              <Users className="h-4 w-4" />
              Create Demo Customer for {currentTenant.name}
            </Button>
            <p className="text-sm text-muted-foreground mt-2">
              This will create a customer with 100 loyalty points in this business
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-medium">{currentCustomer?.name}</h4>
                <p className="text-sm text-muted-foreground">{currentCustomer?.phone}</p>
              </div>
              <Badge variant="secondary" className="gap-1">
                <Award className="h-3 w-3" />
                {currentCustomer?.pointsBalance} points
              </Badge>
            </div>

            <Separator />

            <div>
              <h5 className="font-medium mb-2">Loyalty History</h5>
              <div className="space-y-2">
                {customerHistory.map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between text-sm">
                    <span className="capitalize">{entry.reason}</span>
                    <span className={entry.pointsDelta > 0 ? "text-green-600" : "text-red-600"}>
                      {entry.pointsDelta > 0 ? "+" : ""}{entry.pointsDelta} points
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h5 className="font-medium text-blue-900 mb-2">Tenant Isolation in Action</h5>
              <p className="text-sm text-blue-700">
                This customer record belongs only to <strong>{currentTenant.name}</strong>. 
                If the same person visits another business using your system, they will get 
                a completely separate loyalty account with independent points.
              </p>
            </div>

            <Button 
              variant="outline" 
              onClick={() => setDemoCustomer(null)}
              className="w-full"
            >
              Reset Demo
            </Button>
          </div>
        )}
      </Card>

      {/* Real-World Example */}
      <Card className="p-6">
        <h3 className="font-semibold mb-4">Real-World Example</h3>
        <div className="space-y-4">
          <div className="bg-muted/50 rounded-lg p-4">
            <h4 className="font-medium mb-2">Customer: Sarah (+256701234567)</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white rounded-lg p-3 border">
                <div className="flex items-center gap-2 mb-2">
                  <Building2 className="h-4 w-4 text-blue-600" />
                  <span className="font-medium">Sky Lounge</span>
                </div>
                <div className="text-sm space-y-1">
                  <div>Points: 250</div>
                  <div>Tier: Gold</div>
                  <div>Total Spent: UGX 500,000</div>
                </div>
              </div>
              <div className="bg-white rounded-lg p-3 border">
                <div className="flex items-center gap-2 mb-2">
                  <Building2 className="h-4 w-4 text-green-600" />
                  <span className="font-medium">Beach Bar</span>
                </div>
                <div className="text-sm space-y-1">
                  <div>Points: 75</div>
                  <div>Tier: Bronze</div>
                  <div>Total Spent: UGX 150,000</div>
                </div>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mt-3">
              ✅ Same customer, separate loyalty accounts per business
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}