import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useTenant } from "@/context/TenantContext";
import { useTheme } from "@/hooks/use-theme";
import { useBar } from "@/context/BarContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ROLE_LABEL } from "@/types/tenant";
import { CURRENCIES } from "@/types/inventory";
import QuickSetup from "@/components/onboarding/QuickSetup";
import ProductCatalogImport from "@/components/onboarding/ProductCatalogImport";
import SubscriptionSelection from "@/components/onboarding/SubscriptionSelection";
import PaymentSetup from "@/components/onboarding/PaymentSetup";
import { DrinkCategory } from "@/types/bar";
import { PlanId } from "@/types/subscription";
import {
  Beer,
  Building2,
  ChevronRight,
  LogOut,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  UserPlus,
  Zap,
} from "lucide-react";

const LOGOS = ["SKY", "BAR", "LOFT", "CLUB", "TAP", "VIP", "NITE", "GRDN"];

const COUNTRY_OPTIONS: { code: string; label: string }[] = [
  { code: "UG", label: "Uganda (USh)" },
  { code: "KE", label: "Kenya (KSh)" },
  { code: "TZ", label: "Tanzania (TSh)" },
  { code: "RW", label: "Rwanda (FRw)" },
  { code: "NG", label: "Nigeria (NGN)" },
  { code: "GH", label: "Ghana (GHS)" },
  { code: "ZA", label: "South Africa (ZAR)" },
  { code: "ET", label: "Ethiopia (ETB)" },
  { code: "US", label: "United States (USD)" },
  { code: "GB", label: "United Kingdom (GBP)" },
  { code: "EU", label: "Eurozone (EUR)" },
  { code: "AE", label: "UAE (AED)" },
  { code: "IN", label: "India (INR)" },
];

export default function Onboarding() {
  const navigate = useNavigate();
  const { theme, toggle } = useTheme();
  const { addDrink } = useBar();
  const {
    acceptInvitation,
    allTenants,
    createTenant,
    currentUser,
    declineInvitation,
    myInvitations,
    myTenants,
    signOut,
    switchTenant,
  } = useTenant();

  const [name, setName] = useState("");
  const [country, setCountry] = useState("UG");
  const [logo, setLogo] = useState("SKY");
  const [businessEmail, setBusinessEmail] = useState(currentUser?.email ?? "");
  const [phone, setPhone] = useState("");
  const [currentStep, setCurrentStep] = useState<"business" | "subscription" | "payment" | "products">("business");
  const [selectedPlan, setSelectedPlan] = useState<PlanId | null>(null);
  const [setupMode, setSetupMode] = useState<"quick" | "custom" | null>(null);
  const [createdTenantId, setCreatedTenantId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const summary = useMemo(() => {
    if (!currentUser) return null;
    return `${currentUser.authProvider === "google" ? "Google" : "Email"} account`;
  }, [currentUser]);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      toast.error("Give your business a name");
      return;
    }

    setIsProcessing(true);
    try {
      const tenant = await createTenant({
        name: name.trim(),
        countryCode: country,
        logo,
        businessEmail: businessEmail.trim() || currentUser?.email,
        phone: phone.trim() || undefined,
      });
      
      setCreatedTenantId(tenant.id);
      setCurrentStep("subscription");
      toast.success(`"${tenant.name}" is ready! Now choose your plan.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create the business");
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePlanSelection = async (planId: PlanId) => {
    setSelectedPlan(planId);
    
    if (planId === "trial") {
      // For trial, skip payment and go directly to product setup
      setIsProcessing(true);
      try {
        // Create trial subscription (this would typically be handled by your backend)
        toast.success("Trial started! Let's set up your menu.");
        setCurrentStep("products");
      } catch (error) {
        toast.error("Failed to start trial");
      } finally {
        setIsProcessing(false);
      }
    } else {
      // For paid plans, go to payment
      setCurrentStep("payment");
    }
  };

  const handlePaymentComplete = async (paymentMethod: any) => {
    setIsProcessing(true);
    try {
      // Process payment and create subscription (backend integration)
      // This would typically involve:
      // 1. Process payment with Stripe/Flutterwave/Paystack
      // 2. Create subscription record
      // 3. Update tenant with subscription info
      
      toast.success("Payment successful! Let's set up your menu.");
      setCurrentStep("products");
    } catch (error) {
      toast.error("Payment failed. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleProductImport = async (products: Array<{
    name: string;
    category: DrinkCategory;
    price: number;
    costPrice?: number;
    description: string;
    image: string;
    abv?: number;
    available: boolean;
    popular: boolean;
  }>) => {
    try {
      // Add products to the menu
      for (const product of products) {
        await addDrink({
          name: product.name,
          category: product.category,
          price: product.price,
          ...(product.costPrice != null ? { costPrice: product.costPrice } : {}),
          description: product.description,
          image: product.image,
          abv: product.abv,
          available: product.available,
          popular: product.popular,
        });
      }
      
      toast.success(`Added ${products.length} products to your menu!`);
      navigate("/dashboard");
    } catch (error) {
      toast.error("Failed to import products");
      console.error(error);
    }
  };

  const handleSkipProductSetup = () => {
    navigate("/dashboard");
  };

  const handlePick = (tenantId: string) => {
    switchTenant(tenantId);
    navigate("/dashboard");
  };

  const handleAcceptInvite = async (invitationId: string) => {
    try {
      const tenant = await acceptInvitation(invitationId);
      toast.success(`Joined ${tenant.name}`);
      navigate("/dashboard");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to accept the invitation");
    }
  };

  const handleDeclineInvite = async (invitationId: string) => {
    try {
      await declineInvitation(invitationId);
      toast.success("Invitation declined");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to decline the invitation");
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="h-14 px-6 flex items-center justify-between border-b border-border">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <Beer className="h-4 w-4 text-primary" />
          </div>
          <span className="text-sm font-semibold text-foreground">Bar OS</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden sm:block text-right">
            <p className="text-xs font-medium text-foreground">{currentUser?.email}</p>
            <p className="text-[11px] text-muted-foreground">{summary}</p>
          </div>
          <Button variant="ghost" size="icon" onClick={toggle}>
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={async () => {
              await signOut();
              navigate("/login");
            }}
            className="gap-1.5 text-muted-foreground"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10 space-y-6">
        {currentStep === "subscription" && (
          <SubscriptionSelection
            onSelectPlan={handlePlanSelection}
            onBack={() => setCurrentStep("business")}
            businessName={name}
            isLoading={isProcessing}
          />
        )}

        {currentStep === "payment" && selectedPlan && selectedPlan !== "trial" && (
          <PaymentSetup
            planId={selectedPlan}
            businessName={name}
            onBack={() => setCurrentStep("subscription")}
            onPaymentComplete={handlePaymentComplete}
            isProcessing={isProcessing}
          />
        )}

        {currentStep === "products" && (
          <div className="space-y-6">
            <div className="flex items-center gap-2 mb-6">
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setCurrentStep("subscription")}
                className="gap-2"
              >
                ← Back to subscription
              </Button>
            </div>
            
            {setupMode === null && (
              <QuickSetup
                onImport={handleProductImport}
                onCustomSetup={() => setSetupMode("custom")}
              />
            )}
            
            {setupMode === "custom" && (
              <ProductCatalogImport
                onImport={handleProductImport}
                onSkip={handleSkipProductSetup}
              />
            )}
          </div>
        )}

        {currentStep === "business" && (
          <>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Workspace onboarding</p>
              <h1 className="text-3xl font-semibold tracking-tight text-foreground">
                Create a business, accept an invite, or jump back into an existing workspace.
              </h1>
              <p className="text-sm text-muted-foreground max-w-3xl">
                Real-world tenant setup starts here: the person who creates a business becomes its Admin automatically, while invited users can join before landing in the dashboard.
              </p>
            </div>

        <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-6">
            <Card className="p-5 border-primary/20 bg-primary/5">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-sm font-semibold text-foreground">How access works now</h2>
                  <p className="text-sm text-muted-foreground">
                    Any business created from this screen assigns your account the <span className="text-foreground font-medium">Admin</span> role immediately, so you can manage staff, settings, billing, and additional workspaces without another approval step.
                  </p>
                </div>
              </div>
            </Card>

            {/* Quick Setup Highlight */}
            <Card className="p-5 border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-green-600 text-white flex items-center justify-center">
                  <Zap className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-sm font-semibold text-foreground">New: Instant Menu Setup</h2>
                  <p className="text-sm text-muted-foreground">
                    After creating your business, you'll be able to import from our catalog of popular Ugandan products with suggested pricing. Get your menu ready in under a minute!
                  </p>
                </div>
              </div>
            </Card>

            <section className="space-y-3">
              <div className="flex items-start gap-2">
                <Mail className="h-4 w-4 text-primary shrink-0 mt-1" />
                <div className="space-y-1 min-w-0">
                  <h2 className="text-lg font-semibold text-foreground">Pending invitations</h2>
                  <p className="text-xs text-muted-foreground max-w-xl leading-relaxed">
                    Prefer the join link from your email: it opens a dedicated page where you can set your password.
                    You can still accept here after you sign in with the invited address.
                  </p>
                </div>
              </div>

              {myInvitations.length === 0 ? (
                <Card className="p-6 text-sm text-muted-foreground">
                  No pending workspace invitations for {currentUser?.email}.
                </Card>
              ) : (
                <div className="space-y-3">
                  {myInvitations.map((invitation) => {
                    const workspace = allTenants.find((tenant) => tenant.id === invitation.tenantId);
                    const tenantName = workspace?.name ?? invitation.tenantId.replace(/^tn-?/, "").replace(/[-_]/g, " ");

                    return (
                      <Card key={invitation.id} className="p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <p className="text-sm font-semibold text-foreground">{tenantName}</p>
                            <p className="text-sm text-muted-foreground">
                              You were invited as {ROLE_LABEL[invitation.role]}.
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Invited on {new Date(invitation.invitedAt).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <Button variant="outline" onClick={() => handleDeclineInvite(invitation.id)}>
                              Decline
                            </Button>
                            <Button className="gap-1.5" onClick={() => handleAcceptInvite(invitation.id)}>
                              Accept invite <ChevronRight className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                <h2 className="text-lg font-semibold text-foreground">Your workspaces</h2>
              </div>

              {myTenants.length === 0 ? (
                <Card className="p-6 text-sm text-muted-foreground">
                  You do not have an active workspace yet. Create one on the right, or accept an invitation above.
                </Card>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {myTenants.map((tenant) => (
                    <button
                      key={tenant.id}
                      onClick={() => handlePick(tenant.id)}
                      className="w-full rounded-xl border border-border bg-card p-4 text-left hover:border-primary/40 hover:shadow-sm transition-all"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center text-sm font-semibold text-primary">
                          {tenant.logo || "BAR"}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">{tenant.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {CURRENCIES[tenant.countryCode]?.name || tenant.countryCode} · /{tenant.slug}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>

          <Card className="p-6 h-fit">
            <div className="flex items-center gap-3 mb-6">
              <div className="h-10 w-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center">
                <UserPlus className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-foreground tracking-tight">Create your business</h2>
                <p className="text-sm text-muted-foreground">
                  This provisions the workspace and assigns your account the Admin role.
                </p>
              </div>
            </div>

            <form onSubmit={handleCreate} className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Business name</label>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoFocus
                  className="w-full px-3 py-2.5 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-ring/50"
                  placeholder="Skyline Lounge"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Business email</label>
                  <input
                    type="email"
                    value={businessEmail}
                    onChange={(event) => setBusinessEmail(event.target.value)}
                    className="w-full px-3 py-2.5 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-ring/50"
                    placeholder="ops@business.com"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Phone</label>
                  <input
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    className="w-full px-3 py-2.5 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-ring/50"
                    placeholder="+256 700 000 000"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Country / currency</label>
                <select
                  value={country}
                  onChange={(event) => setCountry(event.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-ring/50"
                >
                  {COUNTRY_OPTIONS.map((option) => (
                    <option key={option.code} value={option.code}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Workspace badge</label>
                <div className="grid grid-cols-4 gap-2">
                  {LOGOS.map((token) => (
                    <button
                      key={token}
                      type="button"
                      onClick={() => setLogo(token)}
                      className={`h-12 rounded-lg border text-sm font-semibold transition-all ${
                        logo === token
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border hover:border-primary/40"
                      }`}
                    >
                      {token}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-border bg-muted/30 px-3 py-3 text-xs leading-5 text-muted-foreground">
                After creation, Bar OS will open the new workspace, place you in the Admin role, and let you invite managers, bartenders, waiters, and cashiers from the Team page.
              </div>

              <Button type="submit" className="w-full gap-1.5" disabled={isProcessing}>
                {isProcessing ? "Creating..." : "Create business"} <ChevronRight className="h-4 w-4" />
              </Button>
            </form>
          </Card>
        </div>
          </>
        )}
      </main>
    </div>
  );
}
