import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  CreditCard, 
  Smartphone, 
  Shield, 
  Lock, 
  ArrowLeft,
  Check,
  AlertCircle,
  Building2,
  Calendar,
  User
} from "lucide-react";
import { PLANS, PlanId, formatUgx } from "@/types/subscription";
import { processPayment, validatePaymentMethod, PaymentMethod } from "@/lib/subscription-service";
import { cn } from "@/lib/utils";

interface PaymentSetupProps {
  planId: Exclude<PlanId, "trial">;
  businessName: string;
  onBack: () => void;
  onPaymentComplete: (paymentMethod: PaymentMethod) => void;
  isProcessing?: boolean;
}

export default function PaymentSetup({ 
  planId, 
  businessName, 
  onBack, 
  onPaymentComplete,
  isProcessing = false 
}: PaymentSetupProps) {
  const [paymentType, setPaymentType] = useState<"card" | "mobile_money">("mobile_money");
  const [formData, setFormData] = useState({
    // Card fields
    cardNumber: "",
    expiryDate: "",
    cvv: "",
    cardName: "",
    // Mobile money fields
    phoneNumber: "",
    provider: "mtn", // mtn, airtel
    // Billing info
    businessName: businessName,
    email: "",
    address: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const plan = PLANS[planId];
  const monthlyPrice = plan.priceUgx;
  const setupFee = 0; // No setup fee
  const total = monthlyPrice + setupFee;

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.email) {
      newErrors.email = "Email is required";
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = "Please enter a valid email";
    }

    if (!formData.businessName.trim()) {
      newErrors.businessName = "Business name is required";
    }

    if (paymentType === "card") {
      if (!formData.cardNumber || formData.cardNumber.replace(/\s/g, "").length < 16) {
        newErrors.cardNumber = "Please enter a valid card number";
      }
      if (!formData.expiryDate || !/^\d{2}\/\d{2}$/.test(formData.expiryDate)) {
        newErrors.expiryDate = "Please enter expiry date (MM/YY)";
      }
      if (!formData.cvv || formData.cvv.length < 3) {
        newErrors.cvv = "Please enter CVV";
      }
      if (!formData.cardName.trim()) {
        newErrors.cardName = "Cardholder name is required";
      }
    } else {
      if (!formData.phoneNumber || formData.phoneNumber.length < 10) {
        newErrors.phoneNumber = "Please enter a valid phone number";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    const paymentMethod: PaymentMethod = {
      type: paymentType,
      last4: paymentType === "card" 
        ? formData.cardNumber.slice(-4)
        : formData.phoneNumber.slice(-4),
      provider: paymentType === "mobile_money" ? formData.provider : undefined
    };

    // Validate payment method details
    const validationErrors = validatePaymentMethod(paymentMethod, formData);
    if (validationErrors.length > 0) {
      setErrors({ general: validationErrors.join(", ") });
      return;
    }

    try {
      // Process payment using the subscription service
      const paymentResult = await processPayment({
        planId,
        paymentMethod,
        amount: total,
        currency: "UGX",
        billingInfo: {
          businessName: formData.businessName,
          email: formData.email,
          address: formData.address,
        }
      });

      if (paymentResult.success) {
        onPaymentComplete(paymentMethod);
      } else {
        throw new Error("Payment was not successful");
      }
    } catch (error) {
      console.error("Payment failed:", error);
      setErrors({ 
        general: error instanceof Error ? error.message : "Payment processing failed. Please try again." 
      });
    }
  };

  const formatCardNumber = (value: string) => {
    const v = value.replace(/\s+/g, "").replace(/[^0-9]/gi, "");
    const matches = v.match(/\d{4,16}/g);
    const match = matches && matches[0] || "";
    const parts = [];
    for (let i = 0, len = match.length; i < len; i += 4) {
      parts.push(match.substring(i, i + 4));
    }
    if (parts.length) {
      return parts.join(" ");
    } else {
      return v;
    }
  };

  const formatExpiryDate = (value: string) => {
    const v = value.replace(/\D/g, "");
    if (v.length >= 2) {
      return v.substring(0, 2) + "/" + v.substring(2, 4);
    }
    return v;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={onBack} className="gap-2">
          <ArrowLeft className="h-4 w-4" />
          Back to plans
        </Button>
        <div>
          <h1 className="text-2xl font-bold">Complete your subscription</h1>
          <p className="text-muted-foreground">
            Secure payment for <span className="font-medium">{businessName}</span>
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        {/* Payment Form */}
        <div className="space-y-6">
          {/* Payment Method Selection */}
          <Card className="p-6">
            <h3 className="font-semibold mb-4">Payment Method</h3>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setPaymentType("mobile_money")}
                className={cn(
                  "p-4 rounded-lg border-2 transition-all text-left",
                  paymentType === "mobile_money"
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/50"
                )}
              >
                <div className="flex items-center gap-3">
                  <Smartphone className="h-5 w-5 text-primary" />
                  <div>
                    <div className="font-medium">Mobile Money</div>
                    <div className="text-xs text-muted-foreground">MTN, Airtel</div>
                  </div>
                </div>
              </button>
              
              <button
                onClick={() => setPaymentType("card")}
                className={cn(
                  "p-4 rounded-lg border-2 transition-all text-left",
                  paymentType === "card"
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/50"
                )}
              >
                <div className="flex items-center gap-3">
                  <CreditCard className="h-5 w-5 text-primary" />
                  <div>
                    <div className="font-medium">Credit Card</div>
                    <div className="text-xs text-muted-foreground">Visa, Mastercard</div>
                  </div>
                </div>
              </button>
            </div>
          </Card>

          {/* Payment Details Form */}
          <Card className="p-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <h3 className="font-semibold mb-4">
                {paymentType === "card" ? "Card Details" : "Mobile Money Details"}
              </h3>

              {errors.general && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
                  <div className="flex items-center gap-2 text-red-700">
                    <AlertCircle className="h-4 w-4" />
                    <span className="text-sm font-medium">Payment Error</span>
                  </div>
                  <p className="text-sm text-red-600 mt-1">{errors.general}</p>
                </div>
              )}

              {paymentType === "card" ? (
                <>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Card Number</label>
                    <Input
                      value={formData.cardNumber}
                      onChange={(e) => setFormData(prev => ({ 
                        ...prev, 
                        cardNumber: formatCardNumber(e.target.value) 
                      }))}
                      placeholder="1234 5678 9012 3456"
                      maxLength={19}
                      className={errors.cardNumber ? "border-red-500" : ""}
                    />
                    {errors.cardNumber && (
                      <p className="text-sm text-red-500">{errors.cardNumber}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Expiry Date</label>
                      <Input
                        value={formData.expiryDate}
                        onChange={(e) => setFormData(prev => ({ 
                          ...prev, 
                          expiryDate: formatExpiryDate(e.target.value) 
                        }))}
                        placeholder="MM/YY"
                        maxLength={5}
                        className={errors.expiryDate ? "border-red-500" : ""}
                      />
                      {errors.expiryDate && (
                        <p className="text-sm text-red-500">{errors.expiryDate}</p>
                      )}
                    </div>
                    
                    <div className="space-y-2">
                      <label className="text-sm font-medium">CVV</label>
                      <Input
                        value={formData.cvv}
                        onChange={(e) => setFormData(prev => ({ 
                          ...prev, 
                          cvv: e.target.value.replace(/\D/g, "").substring(0, 4) 
                        }))}
                        placeholder="123"
                        maxLength={4}
                        className={errors.cvv ? "border-red-500" : ""}
                      />
                      {errors.cvv && (
                        <p className="text-sm text-red-500">{errors.cvv}</p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Cardholder Name</label>
                    <Input
                      value={formData.cardName}
                      onChange={(e) => setFormData(prev => ({ 
                        ...prev, 
                        cardName: e.target.value 
                      }))}
                      placeholder="John Doe"
                      className={errors.cardName ? "border-red-500" : ""}
                    />
                    {errors.cardName && (
                      <p className="text-sm text-red-500">{errors.cardName}</p>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Mobile Money Provider</label>
                    <select
                      value={formData.provider}
                      onChange={(e) => setFormData(prev => ({ 
                        ...prev, 
                        provider: e.target.value 
                      }))}
                      className="w-full px-3 py-2 border border-border rounded-md bg-background"
                    >
                      <option value="mtn">MTN Mobile Money</option>
                      <option value="airtel">Airtel Money</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Phone Number</label>
                    <Input
                      value={formData.phoneNumber}
                      onChange={(e) => setFormData(prev => ({ 
                        ...prev, 
                        phoneNumber: e.target.value 
                      }))}
                      placeholder="+256 700 000 000"
                      className={errors.phoneNumber ? "border-red-500" : ""}
                    />
                    {errors.phoneNumber && (
                      <p className="text-sm text-red-500">{errors.phoneNumber}</p>
                    )}
                  </div>
                </>
              )}

              <Separator />

              {/* Billing Information */}
              <h4 className="font-medium">Billing Information</h4>
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Business Name</label>
                  <Input
                    value={formData.businessName}
                    onChange={(e) => setFormData(prev => ({ 
                      ...prev, 
                      businessName: e.target.value 
                    }))}
                    className={errors.businessName ? "border-red-500" : ""}
                  />
                  {errors.businessName && (
                    <p className="text-sm text-red-500">{errors.businessName}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Email Address</label>
                  <Input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData(prev => ({ 
                      ...prev, 
                      email: e.target.value 
                    }))}
                    placeholder="billing@business.com"
                    className={errors.email ? "border-red-500" : ""}
                  />
                  {errors.email && (
                    <p className="text-sm text-red-500">{errors.email}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Address (Optional)</label>
                  <Input
                    value={formData.address}
                    onChange={(e) => setFormData(prev => ({ 
                      ...prev, 
                      address: e.target.value 
                    }))}
                    placeholder="Business address"
                  />
                </div>
              </div>

              <Button 
                type="submit" 
                className="w-full gap-2" 
                size="lg"
                disabled={isProcessing}
              >
                {isProcessing ? (
                  "Processing Payment..."
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    Pay {formatUgx(total)}
                  </>
                )}
              </Button>
            </form>
          </Card>

          {/* Security Notice */}
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Shield className="h-4 w-4 text-green-600" />
            <span>Your payment information is encrypted and secure</span>
          </div>
        </div>

        {/* Order Summary */}
        <div className="space-y-6">
          <Card className="p-6">
            <h3 className="font-semibold mb-4">Order Summary</h3>
            
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Building2 className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <div className="font-medium">{plan.name} Plan</div>
                  <div className="text-sm text-muted-foreground">{plan.tagline}</div>
                </div>
              </div>

              <Separator />

              <div className="space-y-2">
                <div className="flex justify-between">
                  <span>Monthly subscription</span>
                  <span>{formatUgx(monthlyPrice)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Setup fee</span>
                  <span className="text-green-600">Free</span>
                </div>
                <Separator />
                <div className="flex justify-between font-semibold">
                  <span>Total</span>
                  <span>{formatUgx(total)}</span>
                </div>
              </div>

              <div className="bg-muted/50 rounded-lg p-3">
                <div className="flex items-center gap-2 text-sm">
                  <Calendar className="h-4 w-4 text-primary" />
                  <span>Billed monthly • Cancel anytime</span>
                </div>
              </div>
            </div>
          </Card>

          {/* Plan Features */}
          <Card className="p-6">
            <h3 className="font-semibold mb-4">What's Included</h3>
            <div className="space-y-2">
              {plan.features.filter(f => f.included).slice(0, 6).map((feature, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-green-600 shrink-0" />
                  <span className="text-sm">{feature.label}</span>
                </div>
              ))}
              {plan.features.filter(f => f.included).length > 6 && (
                <div className="text-sm text-muted-foreground">
                  +{plan.features.filter(f => f.included).length - 6} more features
                </div>
              )}
            </div>
          </Card>

          {/* Support Info */}
          <Card className="p-6 bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800">
            <div className="flex items-start gap-3">
              <User className="h-5 w-5 text-blue-600 mt-0.5" />
              <div>
                <h4 className="font-medium text-blue-900 dark:text-blue-100">Need help?</h4>
                <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                  Our team is here to help you get started. Contact us at support@barflow.com
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}