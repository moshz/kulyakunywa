import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  Check, 
  Crown, 
  Zap, 
  Building2, 
  Users, 
  BarChart3, 
  Shield,
  ArrowRight,
  Sparkles,
  Clock,
  CreditCard,
  X
} from "lucide-react";
import { PLANS, PlanId, formatUgx } from "@/types/subscription";
import { cn } from "@/lib/utils";

interface SubscriptionSelectionProps {
  onSelectPlan: (planId: PlanId) => void;
  onBack?: () => void;
  businessName?: string;
  isLoading?: boolean;
}

export default function SubscriptionSelection({ 
  onSelectPlan, 
  onBack, 
  businessName = "your business",
  isLoading = false 
}: SubscriptionSelectionProps) {
  const [selectedPlan, setSelectedPlan] = useState<PlanId>("trial");
  const [showComparison, setShowComparison] = useState(false);

  const handleSelectPlan = () => {
    onSelectPlan(selectedPlan);
  };

  const getPlanIcon = (planId: PlanId) => {
    switch (planId) {
      case "trial":
        return <Zap className="h-5 w-5" />;
      case "basic":
        return <Building2 className="h-5 w-5" />;
      case "premium":
        return <Crown className="h-5 w-5" />;
    }
  };

  const getPlanColor = (planId: PlanId) => {
    switch (planId) {
      case "trial":
        return "text-green-600 bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800";
      case "basic":
        return "text-blue-600 bg-blue-50 border-blue-200 dark:bg-blue-950 dark:border-blue-800";
      case "premium":
        return "text-purple-600 bg-purple-50 border-purple-200 dark:bg-purple-950 dark:border-purple-800";
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="text-center space-y-4">
        <div className="flex items-center justify-center gap-2 mb-4">
          {onBack && (
            <Button variant="ghost" onClick={onBack} className="gap-2">
              ← Back
            </Button>
          )}
        </div>
        
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">Choose your plan</h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Select the perfect plan for <span className="font-medium text-foreground">{businessName}</span>. 
            Start with our free trial and upgrade anytime.
          </p>
        </div>

        {/* Trust indicators */}
        <div className="flex items-center justify-center gap-6 text-sm text-muted-foreground">
          <div className="flex items-center gap-1">
            <Shield className="h-4 w-4 text-green-600" />
            <span>No setup fees</span>
          </div>
          <div className="flex items-center gap-1">
            <Clock className="h-4 w-4 text-blue-600" />
            <span>Cancel anytime</span>
          </div>
          <div className="flex items-center gap-1">
            <Users className="h-4 w-4 text-purple-600" />
            <span>24/7 support</span>
          </div>
        </div>
      </div>

      {/* Plan Selection Cards */}
      <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
        {Object.values(PLANS).map((plan) => (
          <Card
            key={plan.id}
            className={cn(
              "relative p-6 cursor-pointer transition-all duration-200 hover:shadow-lg",
              selectedPlan === plan.id 
                ? "ring-2 ring-primary shadow-lg scale-105" 
                : "hover:border-primary/50",
              plan.highlight && "border-primary/30 bg-primary/5"
            )}
            onClick={() => setSelectedPlan(plan.id)}
          >
            {/* Popular badge */}
            {plan.highlight && (
              <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                <Badge className="bg-primary text-primary-foreground px-3 py-1 gap-1">
                  <Sparkles className="h-3 w-3" />
                  Most Popular
                </Badge>
              </div>
            )}

            {/* Selection indicator */}
            <div className="absolute top-4 right-4">
              <div className={cn(
                "w-5 h-5 rounded-full border-2 flex items-center justify-center",
                selectedPlan === plan.id 
                  ? "bg-primary border-primary" 
                  : "border-muted-foreground/30"
              )}>
                {selectedPlan === plan.id && (
                  <Check className="h-3 w-3 text-primary-foreground" />
                )}
              </div>
            </div>

            {/* Plan header */}
            <div className="space-y-4">
              <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center", getPlanColor(plan.id))}>
                {getPlanIcon(plan.id)}
              </div>

              <div>
                <h3 className="text-xl font-semibold">{plan.name}</h3>
                <p className="text-sm text-muted-foreground mt-1">{plan.tagline}</p>
              </div>

              {/* Pricing */}
              <div className="space-y-1">
                {plan.id === "trial" ? (
                  <div>
                    <span className="text-3xl font-bold">Free</span>
                    <span className="text-muted-foreground ml-2">for 7 days</span>
                  </div>
                ) : (
                  <div>
                    <span className="text-3xl font-bold">{formatUgx(plan.priceUgx)}</span>
                    <span className="text-muted-foreground ml-2">/month</span>
                  </div>
                )}
              </div>
            </div>

            <Separator className="my-6" />

            {/* Key features */}
            <div className="space-y-3">
              {plan.features.slice(0, 4).map((feature, index) => (
                <div key={index} className="flex items-start gap-2">
                  {feature.included ? (
                    <Check className="h-4 w-4 text-green-600 mt-0.5 shrink-0" />
                  ) : (
                    <X className="h-4 w-4 text-muted-foreground/50 mt-0.5 shrink-0" />
                  )}
                  <span className={cn(
                    "text-sm",
                    feature.included ? "text-foreground" : "text-muted-foreground line-through"
                  )}>
                    {feature.label}
                  </span>
                </div>
              ))}
              
              {plan.features.length > 4 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowComparison(true);
                  }}
                  className="text-sm text-primary hover:underline"
                >
                  +{plan.features.length - 4} more features
                </button>
              )}
            </div>

            {/* Trial highlight */}
            {plan.id === "trial" && (
              <div className="mt-6 p-3 bg-green-50 dark:bg-green-950 rounded-lg border border-green-200 dark:border-green-800">
                <div className="flex items-center gap-2 text-sm text-green-700 dark:text-green-300">
                  <Zap className="h-4 w-4" />
                  <span className="font-medium">Perfect to get started!</span>
                </div>
                <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                  Full Premium access for 7 days, then auto-converts to Basic
                </p>
              </div>
            )}
          </Card>
        ))}
      </div>

      {/* Action buttons */}
      <div className="flex flex-col items-center gap-4">
        <Button 
          onClick={handleSelectPlan}
          disabled={isLoading}
          size="lg"
          className="gap-2 px-8"
        >
          {isLoading ? (
            "Setting up..."
          ) : selectedPlan === "trial" ? (
            <>
              <Zap className="h-4 w-4" />
              Start Free Trial
            </>
          ) : (
            <>
              <CreditCard className="h-4 w-4" />
              Continue to Payment
            </>
          )}
          <ArrowRight className="h-4 w-4" />
        </Button>

        <button
          onClick={() => setShowComparison(true)}
          className="text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          Compare all features
        </button>
      </div>

      {/* Feature comparison modal */}
      {showComparison && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold">Feature Comparison</h2>
                <Button variant="ghost" size="icon" onClick={() => setShowComparison(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
            
            <div className="p-6">
              <div className="grid grid-cols-4 gap-4">
                <div className="font-medium">Feature</div>
                {Object.values(PLANS).map(plan => (
                  <div key={plan.id} className="text-center font-medium">
                    {plan.name}
                  </div>
                ))}
                
                {/* Get all unique features */}
                {Array.from(new Set(Object.values(PLANS).flatMap(p => p.features.map(f => f.label)))).map(featureLabel => (
                  <div key={featureLabel} className="contents">
                    <div className="text-sm py-2">{featureLabel}</div>
                    {Object.values(PLANS).map(plan => {
                      const feature = plan.features.find(f => f.label === featureLabel);
                      return (
                        <div key={plan.id} className="text-center py-2">
                          {feature ? (
                            feature.included ? (
                              <Check className="h-4 w-4 text-green-600 mx-auto" />
                            ) : (
                              <X className="h-4 w-4 text-muted-foreground/50 mx-auto" />
                            )
                          ) : (
                            <X className="h-4 w-4 text-muted-foreground/50 mx-auto" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Bottom info */}
      <div className="text-center space-y-2">
        <p className="text-sm text-muted-foreground">
          Questions about pricing? <a href="mailto:support@barflow.com" className="text-primary hover:underline">Contact our team</a>
        </p>
        <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
          <span>🔒 Secure payment</span>
          <span>📱 Mobile money supported</span>
          <span>🇺🇬 Local pricing in UGX</span>
        </div>
      </div>
    </div>
  );
}