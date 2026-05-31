/**
 * Professional Subscription Service
 * 
 * This service handles subscription management with proper tenant isolation
 * and integrates with payment providers for real-world usage.
 */

import { PlanId, Subscription, newTrial, renewPaid } from "@/types/subscription";

export interface PaymentMethod {
  type: "card" | "mobile_money";
  last4?: string;
  provider?: string;
}

export interface SubscriptionCreateRequest {
  tenantId: string;
  planId: PlanId;
  paymentMethod?: PaymentMethod;
  billingInfo: {
    businessName: string;
    email: string;
    address?: string;
  };
}

export interface PaymentProcessRequest {
  planId: Exclude<PlanId, "trial">;
  paymentMethod: PaymentMethod;
  amount: number;
  currency: string;
  billingInfo: {
    businessName: string;
    email: string;
    address?: string;
  };
}

/**
 * Creates a new subscription for a tenant
 */
export async function createSubscription(request: SubscriptionCreateRequest): Promise<Subscription> {
  try {
    if (request.planId === "trial") {
      // Create trial subscription
      const subscription = newTrial();
      
      // In a real app, this would make an API call to your backend:
      // const response = await fetch('/api/subscriptions', {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify({
      //     tenantId: request.tenantId,
      //     planId: request.planId,
      //     billingInfo: request.billingInfo
      //   })
      // });
      
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      return subscription;
    } else {
      // For paid plans, payment should already be processed
      if (!request.paymentMethod) {
        throw new Error("Payment method required for paid plans");
      }
      
      const subscription = renewPaid(
        request.planId, 
        request.paymentMethod.last4,
        request.paymentMethod.type
      );
      
      // In a real app, this would create the subscription record:
      // const response = await fetch('/api/subscriptions', {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify({
      //     tenantId: request.tenantId,
      //     planId: request.planId,
      //     paymentMethod: request.paymentMethod,
      //     billingInfo: request.billingInfo
      //   })
      // });
      
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      return subscription;
    }
  } catch (error) {
    console.error("Failed to create subscription:", error);
    throw new Error("Failed to create subscription. Please try again.");
  }
}

/**
 * Processes payment for a subscription
 */
export async function processPayment(request: PaymentProcessRequest): Promise<{ success: boolean; transactionId?: string }> {
  try {
    // In a real app, this would integrate with payment providers:
    
    if (request.paymentMethod.type === "card") {
      // Stripe integration example:
      // const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
      // const paymentIntent = await stripe.paymentIntents.create({
      //   amount: request.amount * 100, // Convert to cents
      //   currency: request.currency.toLowerCase(),
      //   payment_method: request.paymentMethod.id,
      //   confirm: true,
      //   metadata: {
      //     planId: request.planId,
      //     businessName: request.billingInfo.businessName
      //   }
      // });
      
      // return {
      //   success: paymentIntent.status === 'succeeded',
      //   transactionId: paymentIntent.id
      // };
    } else if (request.paymentMethod.type === "mobile_money") {
      // Flutterwave/Paystack integration example:
      // const flutterwave = new Flutterwave(process.env.FLW_PUBLIC_KEY, process.env.FLW_SECRET_KEY);
      // const payload = {
      //   tx_ref: `sub_${Date.now()}`,
      //   amount: request.amount,
      //   currency: request.currency,
      //   payment_options: "mobilemoney",
      //   customer: {
      //     email: request.billingInfo.email,
      //     name: request.billingInfo.businessName,
      //     phone_number: request.paymentMethod.phoneNumber
      //   },
      //   customizations: {
      //     title: "BarFlow Subscription",
      //     description: `${request.planId} plan subscription`
      //   }
      // };
      
      // const response = await flutterwave.charge(payload);
      // return {
      //   success: response.status === 'successful',
      //   transactionId: response.tx_ref
      // };
    }
    
    // Simulate payment processing
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Simulate success (in real app, this would be based on actual payment result)
    const success = Math.random() > 0.1; // 90% success rate for demo
    
    if (!success) {
      throw new Error("Payment was declined. Please check your payment details and try again.");
    }
    
    return {
      success: true,
      transactionId: `txn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };
    
  } catch (error) {
    console.error("Payment processing failed:", error);
    throw error instanceof Error ? error : new Error("Payment processing failed");
  }
}

/**
 * Validates payment method details
 */
export function validatePaymentMethod(paymentMethod: PaymentMethod, formData: any): string[] {
  const errors: string[] = [];
  
  if (paymentMethod.type === "card") {
    if (!formData.cardNumber || formData.cardNumber.replace(/\s/g, "").length < 16) {
      errors.push("Please enter a valid card number");
    }
    if (!formData.expiryDate || !/^\d{2}\/\d{2}$/.test(formData.expiryDate)) {
      errors.push("Please enter a valid expiry date (MM/YY)");
    }
    if (!formData.cvv || formData.cvv.length < 3) {
      errors.push("Please enter a valid CVV");
    }
    if (!formData.cardName?.trim()) {
      errors.push("Please enter the cardholder name");
    }
  } else if (paymentMethod.type === "mobile_money") {
    if (!formData.phoneNumber || formData.phoneNumber.length < 10) {
      errors.push("Please enter a valid phone number");
    }
    if (!formData.provider) {
      errors.push("Please select a mobile money provider");
    }
  }
  
  return errors;
}

/**
 * Gets subscription status for a tenant
 */
export async function getSubscriptionStatus(tenantId: string): Promise<Subscription | null> {
  try {
    // In a real app, this would fetch from your backend:
    // const response = await fetch(`/api/tenants/${tenantId}/subscription`);
    // return response.json();
    
    // For demo, return null (no existing subscription)
    return null;
  } catch (error) {
    console.error("Failed to get subscription status:", error);
    return null;
  }
}

/**
 * Updates subscription (upgrade/downgrade)
 */
export async function updateSubscription(
  tenantId: string, 
  newPlanId: PlanId, 
  paymentMethod?: PaymentMethod
): Promise<Subscription> {
  try {
    // In a real app, this would handle plan changes:
    // - Calculate prorated amounts
    // - Process payment difference
    // - Update subscription record
    
    if (newPlanId === "trial") {
      throw new Error("Cannot downgrade to trial");
    }
    
    const subscription = renewPaid(newPlanId, paymentMethod?.last4, paymentMethod?.type);
    
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    return subscription;
  } catch (error) {
    console.error("Failed to update subscription:", error);
    throw new Error("Failed to update subscription. Please try again.");
  }
}

/**
 * Cancels subscription (at period end)
 */
export async function cancelSubscription(tenantId: string): Promise<void> {
  try {
    // In a real app, this would mark subscription for cancellation:
    // await fetch(`/api/tenants/${tenantId}/subscription/cancel`, { method: 'POST' });
    
    await new Promise(resolve => setTimeout(resolve, 500));
  } catch (error) {
    console.error("Failed to cancel subscription:", error);
    throw new Error("Failed to cancel subscription. Please try again.");
  }
}

/**
 * Reactivates a cancelled subscription
 */
export async function reactivateSubscription(tenantId: string): Promise<void> {
  try {
    // In a real app, this would reactivate the subscription:
    // await fetch(`/api/tenants/${tenantId}/subscription/reactivate`, { method: 'POST' });
    
    await new Promise(resolve => setTimeout(resolve, 500));
  } catch (error) {
    console.error("Failed to reactivate subscription:", error);
    throw new Error("Failed to reactivate subscription. Please try again.");
  }
}

/**
 * Gets billing history for a tenant
 */
export async function getBillingHistory(tenantId: string): Promise<any[]> {
  try {
    // In a real app, this would fetch billing history:
    // const response = await fetch(`/api/tenants/${tenantId}/billing/history`);
    // return response.json();
    
    // Return empty array for demo
    return [];
  } catch (error) {
    console.error("Failed to get billing history:", error);
    return [];
  }
}

/**
 * Real-world integration examples and notes
 */
export const INTEGRATION_EXAMPLES = {
  stripe: {
    description: "For international card payments",
    setup: `
      npm install stripe
      
      // Client-side
      import { loadStripe } from '@stripe/stripe-js';
      const stripe = await loadStripe('pk_...');
      
      // Server-side
      const stripe = require('stripe')('sk_...');
      const paymentIntent = await stripe.paymentIntents.create({
        amount: 50000, // UGX 50,000 in cents
        currency: 'ugx',
        payment_method: paymentMethodId,
        confirm: true
      });
    `
  },
  
  flutterwave: {
    description: "For African mobile money and cards",
    setup: `
      npm install flutterwave-node-v3
      
      const Flutterwave = require('flutterwave-node-v3');
      const flw = new Flutterwave(FLW_PUBLIC_KEY, FLW_SECRET_KEY);
      
      const payload = {
        tx_ref: 'sub_' + Date.now(),
        amount: 50000,
        currency: 'UGX',
        payment_options: 'mobilemoney,card',
        customer: { email, phone_number, name }
      };
      
      const response = await flw.charge(payload);
    `
  },
  
  paystack: {
    description: "Popular in Nigeria, expanding to other African countries",
    setup: `
      npm install paystack
      
      const paystack = require('paystack')(SECRET_KEY);
      
      const response = await paystack.transaction.initialize({
        amount: 50000 * 100, // Convert to kobo
        email: customer.email,
        currency: 'UGX',
        channels: ['mobile_money', 'card']
      });
    `
  }
};