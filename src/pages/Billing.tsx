import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useSubscription } from "@/context/SubscriptionContext";
import { useTenant } from "@/context/TenantContext";
import { useBar } from "@/context/BarContext";
import { PLANS, PLAN_ORDER, PlanId, formatUgx, BillingPeriod, getPlanPrice, getYearlySavings } from "@/types/subscription";
import { subscriptionPaymentService, PaymentStatus } from "@/lib/subscription-payment";
import { buildStripeCheckoutUrl } from "@/lib/stripe-billing";
import {
  Check, X, Crown, Sparkles, Clock, AlertTriangle,
  CreditCard, Smartphone, ShieldCheck, Zap, Users, LayoutGrid, MapPin,
  Loader2, CheckCircle, XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  formatUgandaMsisdn,
  isValidUgandaMsisdn,
  detectMomoProviderFromPhone,
  providerLabel,
  type MomoProvider,
} from "@/lib/momo-phone";
import { Link } from "react-router-dom";
import {
  MTN_SANDBOX_TEST_MSISDNS,
  paymentStatusDescription,
  paymentStatusTitle,
} from "@/lib/mtn-payment";
import MTNCredentialsTest from "@/components/debug/MTNCredentialsTest";

type PayStep = "method" | "momo_provider" | "phone";

export default function Billing() {
  const {
    subscription, plan, daysLeft, isTrial, isLocked, isExpired, isPastDue,
    cancelAtPeriodEnd, resumeSubscription, refreshSubscription,
  } = useSubscription();
  const { allMembers, currentTenant, currentUser, isSuperAdmin } = useTenant();
  const { tables } = useBar();

  const [payOpen, setPayOpen] = useState<PlanId | null>(null);
  const [payStep, setPayStep] = useState<PayStep>("method");
  const [method, setMethod] = useState<"card" | "mobile_money">("card");
  const [momoProvider, setMomoProvider] = useState<MomoProvider>("mtn");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [processing, setProcessing] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | null>(null);
  const [currentReferenceId, setCurrentReferenceId] = useState<string | null>(null);
  const [paymentTracking, setPaymentTracking] = useState(false);
  const [showDebugPanel, setShowDebugPanel] = useState(false);
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>("monthly");

  // Handle Stripe success redirect
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('stripe') === 'success') {
      toast.success('Payment successful! Welcome to your new plan.', {
        description: 'Your subscription has been activated via Stripe.',
        duration: 8000,
      });
      // Clean up URL
      window.history.replaceState({}, document.title, window.location.pathname);
      // Refresh subscription data
      refreshSubscription();
    }
  }, [refreshSubscription]);

  const handleConfirm = async (planId: Exclude<PlanId, "trial">) => {
    if (!currentTenant) {
      toast.error("No tenant selected");
      return;
    }

    if (method === "mobile_money") {
      const formatted = formatUgandaMsisdn(phoneNumber);
      if (!isValidUgandaMsisdn(formatted)) {
        toast.error("Enter a valid Uganda number (e.g. 0700 000 000)");
        return;
      }
      const detected = detectMomoProviderFromPhone(formatted);
      if (detected && detected !== momoProvider) {
        toast.warning(
          `This number looks like ${providerLabel(detected)}. Consider switching provider or use a ${providerLabel(momoProvider)} number.`
        );
      }
    }

    if (method === "card") {
      const url = buildStripeCheckoutUrl({
        tenantId: currentTenant.id,
        planId,
        customerEmail: currentUser?.email,
        returnPath: "/dashboard?stripe=success",
      });
      window.location.href = url;
      return;
    }

    setProcessing(true);
    setPaymentTracking(true);
    setPaymentStatus(null);

    try {
      // Initiate payment
      const paymentResult = await subscriptionPaymentService.initiateSubscriptionPayment({
        planId,
        amount: getPlanPrice(planId, billingPeriod),
        phoneNumber,
        paymentMethod: method,
        tenantId: currentTenant.id,
        momoProvider,
      });

      if (!paymentResult.success) {
        throw new Error(paymentResult.error || "Payment initiation failed");
      }

      if (!paymentResult.referenceId) {
        throw new Error("No reference ID received");
      }

      // Redirect to payment status page for better UX
      const statusUrl = `/payment-status?ref=${paymentResult.referenceId}&plan=${planId}&amount=${getPlanPrice(planId, billingPeriod)}&provider=${momoProvider}&period=${billingPeriod}`;
      window.location.href = statusUrl;
      return;
    } catch (error) {
      console.error('Payment error:', error);
      let message = "Payment failed";
      
      if (error instanceof Error) {
        message = error.message;
        
        // Provide more helpful error messages
        if (message.includes('invalid subscription key')) {
          message = "MTN MoMo authentication failed. Please check your API credentials. Click 'Show Debug Panel' above to test your connection.";
        } else if (message.includes('Authentication failed')) {
          message = "MTN MoMo authentication failed. Your API credentials may be incorrect or expired. Use the debug panel to test your connection.";
        } else if (message.includes('User not authenticated')) {
          message = "Please sign in again to continue with the payment.";
        } else if (message.includes('Insufficient permissions')) {
          message = "You don't have permission to manage billing for this workspace. Please contact your workspace admin.";
        }
      }
      
      toast.error(message, { 
        duration: 10000,
        description: "If this issue persists, please contact support or check the debug panel for connection testing."
      });
    } finally {
      setProcessing(false);
      setPaymentTracking(false);
    }
  };

  const handleClosePaymentModal = () => {
    if (processing) {
      toast.warning("Please wait for the payment to complete");
      return;
    }
    setPayOpen(null);
    setPayStep("method");
    setMethod("card");
    setMomoProvider("mtn");
    setPhoneNumber("");
    setPaymentStatus(null);
    setCurrentReferenceId(null);
    setPaymentTracking(false);
  };

  const openPayModal = (planId: PlanId) => {
    setPayOpen(planId);
    setPayStep("method");
    setMethod("card");
    setMomoProvider("mtn");
    setPhoneNumber("");
    setPaymentStatus(null);
    setCurrentReferenceId(null);
  };

  const goBackPayStep = () => {
    if (payStep === "phone") setPayStep("momo_provider");
    else if (payStep === "momo_provider") setPayStep("method");
  };

  const continueFromMethod = () => {
    if (method === "card") {
      if (payOpen && payOpen !== "trial") void handleConfirm(payOpen);
      return;
    }
    setPayStep("momo_provider");
  };

  const continueFromProvider = () => setPayStep("phone");

  const getPaymentStatusIcon = () => {
    if (!paymentStatus) return null;
    
    switch (paymentStatus.status) {
      case 'PENDING':
        return <Loader2 className="h-5 w-5 animate-spin text-warning" />;
      case 'SUCCESSFUL':
        return <CheckCircle className="h-5 w-5 text-success" />;
      case 'FAILED':
        return <XCircle className="h-5 w-5 text-destructive" />;
      case 'TIMEOUT':
        return <Clock className="h-5 w-5 text-warning" />;
      default:
        return null;
    }
  };

  const getPaymentStatusMessage = () => {
    if (!paymentStatus) return null;
    return paymentStatusDescription(paymentStatus.status, {
      mtnStatus: paymentStatus.providerStatus,
      statusMessage: paymentStatus.statusMessage,
      isSandbox: paymentStatus.isSandbox,
    });
  };

  const renewDate = new Date(subscription.renewsAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

  // Calculate current usage
  const currentTables = tables.length;
  const currentStaff = allMembers.length;
  const currentZones = [...new Set(tables.map(t => t.zone))].length;

  // Usage data for limits
  const usageData = [
    {
      label: "Tables",
      current: currentTables,
      max: plan.maxTables,
      icon: LayoutGrid,
      color: "text-primary",
      bgColor: "bg-primary",
    },
    {
      label: "Staff Members",
      current: currentStaff,
      max: plan.maxStaff,
      icon: Users,
      color: "text-success",
      bgColor: "bg-success",
    },
    {
      label: "Zones",
      current: currentZones,
      max: plan.maxZones,
      icon: MapPin,
      color: "text-warning",
      bgColor: "bg-warning",
    },
  ];

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-foreground">Billing & Subscription</h1>
            <p className="text-sm text-muted-foreground">Manage your plan, payment method, and renewals.</p>
          </div>
          {isSuperAdmin && (
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setShowDebugPanel(!showDebugPanel)}
            >
              {showDebugPanel ? 'Hide' : 'Show'} Debug Panel
            </Button>
          )}
        </div>
      </div>

      {/* Debug Panel - Super Admin Only */}
      {isSuperAdmin && showDebugPanel && (
        <Card className="p-4 border-orange-200 bg-orange-50">
          <h3 className="text-lg font-semibold mb-4 text-orange-800">MTN MoMo Debug Panel</h3>
          <MTNCredentialsTest />
        </Card>
      )}

      {/* Current plan banner */}
      <Card className={`p-5 border ${
        isLocked ? "border-destructive/40 bg-destructive/5"
        : isTrial ? "border-warning/40 bg-warning/5"
        : "border-primary/30 bg-primary/5"
      }`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
              isLocked ? "bg-destructive/15 text-destructive"
              : isTrial ? "bg-warning/15 text-warning"
              : "bg-primary/15 text-primary"
            }`}>
              {isLocked ? <AlertTriangle className="h-5 w-5" />
                : isTrial ? <Clock className="h-5 w-5" />
                : <Crown className="h-5 w-5" />}
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground uppercase tracking-wider">Current plan</p>
              <p className="text-xl font-semibold text-foreground">{plan.name}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {isExpired ? <span className="text-destructive font-medium">Trial expired - upgrade to continue using premium features.</span>
                  : isPastDue ? <span className="text-destructive font-medium">Payment overdue - renew to restore access.</span>
                  : isTrial ? <>Trial ends in <span className="font-semibold text-foreground">{daysLeft} day{daysLeft === 1 ? "" : "s"}</span> Â· {renewDate}</>
                  : subscription.cancelAtPeriodEnd ? <>Cancels on {renewDate}. <button type="button" onClick={() => void resumeSubscription()} className="text-primary underline">Resume</button></>
                  : <>Renews on {renewDate} Â· {subscription.paymentMethodKind === "card" ? "Card" : "Mobile Money"} Â·Â·{subscription.paymentMethodTail}</>
                }
              </p>
            </div>
          </div>
          {!isTrial && !subscription.cancelAtPeriodEnd && !isLocked && (
            <Button variant="ghost" size="sm" onClick={() => void cancelAtPeriodEnd()}>
              Cancel subscription
            </Button>
          )}
        </div>
      </Card>

      {/* Usage & Limits */}
      <Card className="p-5">
        <h3 className="text-base font-semibold text-foreground mb-4">Current Usage & Limits</h3>
        <div className="grid md:grid-cols-3 gap-4">
          {usageData.map((item) => {
            const percentage = item.max ? Math.min((item.current / item.max) * 100, 100) : 0;
            const isNearLimit = item.max && item.current >= item.max * 0.8;
            const isAtLimit = item.max && item.current >= item.max;
            
            return (
              <div key={item.label} className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <item.icon className={`h-4 w-4 ${item.color}`} />
                    <span className="text-sm font-medium text-foreground">{item.label}</span>
                  </div>
                  <span className={`text-sm font-semibold ${
                    isAtLimit ? 'text-destructive' : isNearLimit ? 'text-warning' : 'text-foreground'
                  }`}>
                    {item.current}{item.max ? `/${item.max}` : ' (unlimited)'}
                  </span>
                </div>
                {item.max ? (
                  <div className="space-y-1">
                    <Progress 
                      value={percentage} 
                      className="h-2"
                    />
                    <p className="text-xs text-muted-foreground">
                      {isAtLimit ? 'Limit reached - upgrade to add more' :
                       isNearLimit ? 'Approaching limit' :
                       `${item.max - item.current} remaining`}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-success">Unlimited on Premium plan</p>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Plans grid */}
      <div className="space-y-6">
        {/* Billing Period Toggle */}
        <div className="flex justify-center">
          <div className="inline-flex items-center p-1 bg-muted rounded-lg">
            <button
              onClick={() => setBillingPeriod("monthly")}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${
                billingPeriod === "monthly"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBillingPeriod("yearly")}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-all relative ${
                billingPeriod === "yearly"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Yearly
              <span className="absolute -top-1 -right-1 bg-emerald-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                Save 17%
              </span>
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {PLAN_ORDER.map((id) => {
            const p = PLANS[id];
            const isCurrent = subscription.planId === id;
            const isHighlight = p.highlight;
            const currentPrice = getPlanPrice(id, billingPeriod);
            const savings = billingPeriod === "yearly" ? getYearlySavings(id) : 0;
            
            return (
              <Card
                key={id}
                className={`p-5 flex flex-col ${
                  isHighlight ? "border-primary shadow-lg shadow-primary/10" : "border-border"
                } ${isCurrent ? "ring-2 ring-primary/40" : ""}`}
              >
                <div className="flex items-center justify-between mb-1">
                  <h3 className="text-base font-semibold text-foreground flex items-center gap-1.5">
                    {id === "premium" && <Crown className="h-4 w-4 text-primary" />}
                    {id === "trial" && <Sparkles className="h-4 w-4 text-warning" />}
                    {p.name}
                  </h3>
                  {isHighlight && (
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                      Popular
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mb-3">{p.tagline}</p>
                
                <div className="mb-3">
                  <p className="text-3xl font-semibold text-foreground">
                    {currentPrice === 0 ? "Free" : formatUgx(currentPrice)}
                    {currentPrice > 0 && (
                      <span className="text-sm font-normal text-muted-foreground">
                        /{billingPeriod === "yearly" ? "year" : "mo"}
                      </span>
                    )}
                  </p>
                  {billingPeriod === "yearly" && savings > 0 && (
                    <p className="text-xs text-emerald-600 font-medium mt-1">
                      Save {formatUgx(savings)} per year
                    </p>
                  )}
                  {billingPeriod === "monthly" && id !== "trial" && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Or {formatUgx(p.yearlyPriceUgx)}/year (save 17%)
                    </p>
                  )}
                </div>

                {/* Plan limits */}
                {(p.maxTables || p.maxStaff || p.maxZones) && (
                  <div className="my-3 p-3 rounded-lg bg-muted/30 border border-border">
                    <p className="text-xs font-medium text-muted-foreground mb-2">Limits</p>
                    <div className="space-y-1 text-xs">
                      {p.maxTables && <div className="flex justify-between"><span>Tables</span><span>{p.maxTables}</span></div>}
                      {p.maxStaff && <div className="flex justify-between"><span>Staff</span><span>{p.maxStaff}</span></div>}
                      {p.maxZones && <div className="flex justify-between"><span>Zones</span><span>{p.maxZones}</span></div>}
                    </div>
                  </div>
                )}

                <ul className="space-y-2 my-4 text-sm flex-1">
                  {p.features.map((f) => (
                    <li key={f.label} className="flex items-start gap-2">
                      {f.included
                        ? <Check className="h-4 w-4 text-success shrink-0 mt-0.5" />
                        : <X className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />}
                      <span className={f.included ? "text-foreground" : "text-muted-foreground line-through"}>
                        {f.label}
                      </span>
                    </li>
                  ))}
                </ul>
                {isCurrent ? (
                  <Button variant="outline" disabled className="w-full">Current plan</Button>
                ) : id === "trial" ? (
                  <Button variant="outline" disabled className="w-full">Trial only for new venues</Button>
                ) : (
                  <Button
                    className="w-full"
                    variant={isHighlight ? "default" : "outline"}
                    onClick={() => openPayModal(id)}
                  >
                    {subscription.planId === "trial" ? "Upgrade to " + p.name : "Switch to " + p.name}
                  </Button>
                )}
              </Card>
            );
          })}
        </div>
      </div>

      <Card className="p-5">
        <div className="flex items-center gap-2 mb-3">
          <ShieldCheck className="h-4 w-4 text-success" />
          <h3 className="text-sm font-semibold text-foreground">Why bars choose us</h3>
        </div>
        <div className="grid sm:grid-cols-3 gap-4 text-sm">
          <div className="flex items-start gap-2">
            <Zap className="h-4 w-4 text-primary mt-0.5 shrink-0" />
            <div>
              <p className="font-medium text-foreground">No setup fees</p>
              <p className="text-xs text-muted-foreground">Cancel anytime. Keep your data on export.</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Smartphone className="h-4 w-4 text-primary mt-0.5 shrink-0" />
            <div>
              <p className="font-medium text-foreground">MTN, Airtel & Stripe</p>
              <p className="text-xs text-muted-foreground">Request-to-pay on your phone, or pay by card via Stripe.</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Crown className="h-4 w-4 text-primary mt-0.5 shrink-0" />
            <div>
              <p className="font-medium text-foreground">7-day Premium trial</p>
              <p className="text-xs text-muted-foreground">Every new venue starts with the full Premium experience.</p>
            </div>
          </div>
        </div>
      </Card>

      {/* Mock payment dialog */}
      {payOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-foreground/30 backdrop-blur-sm"
          onClick={() => !processing && handleClosePaymentModal()}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-card border border-border shadow-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-lg font-semibold text-foreground">Subscribe to {PLANS[payOpen].name}</h3>
              <p className="text-xs text-muted-foreground mt-1">
                You'll be charged {formatUgx(getPlanPrice(payOpen, billingPeriod))} now and every {billingPeriod === "yearly" ? "12 months" : "30 days"}. Cancel anytime.
              </p>
            </div>

            {/* Payment Status */}
            {paymentStatus && (
              <div className={`p-3 rounded-lg border ${
                paymentStatus.status === 'SUCCESSFUL' ? 'border-success/40 bg-success/5' :
                paymentStatus.status === 'FAILED' ? 'border-destructive/40 bg-destructive/5' :
                'border-warning/40 bg-warning/5'
              }`}>
                <div className="flex items-center gap-2 mb-2">
                  {getPaymentStatusIcon()}
                  <span className="text-sm font-medium">
                    {paymentStatusTitle(paymentStatus.status)}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {getPaymentStatusMessage()}
                </p>
                {paymentStatus.providerStatus && paymentStatus.providerStatus !== paymentStatus.status && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Provider status: <span className="font-mono">{paymentStatus.providerStatus}</span>
                  </p>
                )}
                {currentReferenceId && (
                  <p className="text-xs text-muted-foreground mt-1 font-mono break-all">
                    Reference: {currentReferenceId}
                  </p>
                )}
                {paymentStatus.financialTransactionId && (
                  <p className="text-xs text-muted-foreground mt-1 font-mono break-all">
                    MTN transaction: {paymentStatus.financialTransactionId}
                  </p>
                )}
                {paymentTracking && paymentStatus.status === "PENDING" && (
                  <p className="text-[10px] text-muted-foreground mt-2 flex items-center gap-1">
                    <Loader2 className="h-3 w-3 animate-spin" /> Checking status with MTN every few seconds...
                  </p>
                )}
                {paymentStatus.isSandbox && momoProvider === "mtn" && (
                  <div className="mt-2 p-2 rounded border border-dashed border-warning/40 bg-warning/5 text-[10px] text-muted-foreground space-y-1">
                    <p className="font-medium text-foreground">MTN sandbox (no real USSD)</p>
                    <p>Use these payer numbers to simulate outcomes:</p>
                    <ul className="list-disc pl-4">
                      {MTN_SANDBOX_TEST_MSISDNS.map((t) => (
                        <li key={t.msisdn}>
                          <span className="font-mono">{t.msisdn}</span> - {t.label}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {payStep === "method" && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMethod("mobile_money")}
                disabled={processing}
                className={`p-3 rounded-lg border text-sm flex items-center gap-2 ${
                  method === "mobile_money" ? "border-primary bg-primary/5" : "border-border"
                } ${processing ? "opacity-50 cursor-not-allowed" : ""}`}
              >
                <Smartphone className="h-4 w-4" /> Mobile Money
              </button>
              <button
                onClick={() => setMethod("card")}
                disabled={processing}
                className={`p-3 rounded-lg border text-sm flex items-center gap-2 ${
                  method === "card" ? "border-primary bg-primary/5" : "border-border"
                } ${processing ? "opacity-50 cursor-not-allowed" : ""}`}
              >
                <CreditCard className="h-4 w-4" /> Card
              </button>
            </div>
            )}

            {payStep === "momo_provider" && method === "mobile_money" && (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">Choose your mobile money network</p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setMomoProvider("mtn")} disabled={processing}
                    className={`p-4 rounded-lg border text-left ${momoProvider === "mtn" ? "border-primary bg-primary/5 ring-1 ring-primary/30" : "border-border"}`}>
                    <p className="font-semibold text-sm">MTN MoMo</p>
                    <p className="text-[10px] text-muted-foreground">077, 078, 076...</p>
                  </button>
                  <button type="button" onClick={() => setMomoProvider("airtel")} disabled={processing}
                    className={`p-4 rounded-lg border text-left ${momoProvider === "airtel" ? "border-primary bg-primary/5 ring-1 ring-primary/30" : "border-border"}`}>
                    <p className="font-semibold text-sm">Airtel Money</p>
                    <p className="text-[10px] text-muted-foreground">070, 075, 074...</p>
                  </button>
                </div>
                <p className="text-[10px] text-muted-foreground">
                  Configure {providerLabel(momoProvider)} in{" "}
                  <Link to="/settings" className="text-primary underline" onClick={() => setPayOpen(null)}>Settings</Link>.
                </p>
              </div>
            )}

            {payStep === "phone" && method === "mobile_money" && (
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground">{providerLabel(momoProvider)} phone</label>
                <Input value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder={momoProvider === "mtn" ? "077 000 0000" : "070 000 0000"} disabled={processing} autoFocus />
                <p className="text-[10px] text-muted-foreground">
                  {momoProvider === "mtn"
                    ? "Production: approve the MoMo prompt on your phone. Sandbox: use MTN virtual test numbers (shown after you pay)."
                    : "Approve the prompt on your phone with your PIN."}
                </p>
              </div>
            )}

            {method === "card" && payStep === "method" && (
              <p className="text-xs text-muted-foreground">You will be redirected to Stripe secure checkout.</p>
            )}

            <div className="flex justify-between gap-2 pt-2">
              <div className="flex gap-2">
                {payStep !== "method" && method === "mobile_money" && !processing && (
                  <Button variant="ghost" onClick={goBackPayStep}>Back</Button>
                )}
                <Button variant="ghost" onClick={handleClosePaymentModal} disabled={processing}>
                  {processing ? "Processing..." : "Cancel"}
                </Button>
              </div>
              <Button
                onClick={() => {
                  if (!payOpen || payOpen === "trial") return;
                  if (payStep === "method") continueFromMethod();
                  else if (payStep === "momo_provider") continueFromProvider();
                  else void handleConfirm(payOpen);
                }}
                disabled={processing || (payStep === "phone" && !isValidUgandaMsisdn(formatUgandaMsisdn(phoneNumber)))}
              >
                {processing ? (
                  <><Loader2 className="h-4 w-4 animate-spin mr-2" />Processing...</>
                ) : payStep === "method" ? (method === "card" ? "Continue to Stripe" : "Continue")
                  : payStep === "momo_provider" ? "Continue"
                  : `Pay ${formatUgx(getPlanPrice(payOpen, billingPeriod))}`}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
