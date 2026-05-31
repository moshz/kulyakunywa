import { supabase } from "@/utils/supabase";
import { PlanId } from "@/types/subscription";
import { formatUgandaMsisdn, type MomoProvider } from "@/lib/momo-phone";

export interface PaymentRequest {
  planId: PlanId;
  amount: number;
  phoneNumber: string;
  paymentMethod: 'mobile_money' | 'card';
  tenantId: string;
  momoProvider?: MomoProvider;
}

export interface PaymentResponse {
  success: boolean;
  referenceId?: string;
  externalId?: string;
  status?: string;
  paymentId?: string;
  sandboxNote?: string;
  isSandbox?: boolean;
  error?: string;
  details?: string;
}

export interface PaymentStatus {
  referenceId: string;
  status: 'PENDING' | 'SUCCESSFUL' | 'FAILED' | 'TIMEOUT';
  /** Raw status from MTN/Airtel API (e.g. SUCCESSFUL, PENDING). */
  providerStatus?: string;
  statusMessage?: string;
  isSandbox?: boolean;
  amount?: string;
  currency?: string;
  financialTransactionId?: string;
  externalId?: string;
  reason?: {
    code: string;
    message: string;
  };
}

class SubscriptionPaymentService {
  private baseUrl: string;

  constructor() {
    // Use your Supabase edge function URL
    this.baseUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`;
  }

  private async getAuthHeaders() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
      throw new Error('User not authenticated');
    }
    
    const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    return {
      Authorization: `Bearer ${session.access_token}`,
      ...(anonKey ? { apikey: anonKey } : {}),
      'Content-Type': 'application/json',
    };
  }

  async initiateSubscriptionPayment(request: PaymentRequest): Promise<PaymentResponse> {
    try {
      const headers = await this.getAuthHeaders();
      
      const formattedPhone = formatUgandaMsisdn(request.phoneNumber);

      const payload = {
        tenant_id: request.tenantId,
        plan_id: request.planId,
        payment_amount: request.amount,
        phone_number: formattedPhone,
        payment_method: request.paymentMethod,
        momo_provider: request.momoProvider ?? 'mtn',
        payer_message: `Subscription to ${request.planId} plan`,
        payee_note: `BarFlow ${request.planId} subscription payment`,
        invoice_number: `SUB-${request.tenantId}-${Date.now()}`,
      };

      console.log('Initiating payment request:', {
        ...payload,
        phone_number: '***masked***',
        baseUrl: this.baseUrl
      });

      const response = await fetch(`${this.baseUrl}/subscription-payment`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      const result = await response.json();
      
      console.log('Payment response:', {
        status: response.status,
        ok: response.ok,
        result: result
      });

      if (!response.ok) {
        // Enhanced error handling for better debugging
        let errorMessage = 'Payment initiation failed';
        
        if (result.details) {
          errorMessage = `${result.error || 'Error'}: ${result.details}`;
        } else if (result.error) {
          errorMessage = result.error;
        }

        // Add specific handling for authentication errors
        if (response.status === 401 || errorMessage.includes('invalid subscription key')) {
          errorMessage = 'MTN MoMo authentication failed. Please check your API credentials in Supabase Edge Function secrets or configure them in Settings → Subscription payments.';
        } else if (response.status === 403) {
          errorMessage = 'Access denied. Please ensure you have the necessary permissions to manage billing for this workspace.';
        } else if (response.status === 500) {
          errorMessage = `Server error: ${errorMessage}. Please try again or contact support if the issue persists.`;
        }

        throw new Error(errorMessage);
      }

      return {
        success: true,
        referenceId: result.data?.reference_id,
        externalId: result.data?.external_id,
        status: result.data?.status,
        paymentId: result.data?.payment_id,
        sandboxNote: result.data?.sandbox_note,
        isSandbox: result.data?.is_sandbox === true,
      };
    } catch (error) {
      console.error('Payment initiation error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  }

  async checkPaymentStatus(referenceId: string): Promise<PaymentStatus> {
    try {
      const headers = await this.getAuthHeaders();
      
      const response = await fetch(`${this.baseUrl}/subscription-payment/status/${referenceId}`, {
        method: 'GET',
        headers,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to check payment status');
      }

      const rawStatus = result.data.status as PaymentStatus['status'];
      const normalized =
        rawStatus === 'SUCCESSFUL' || rawStatus === 'FAILED' || rawStatus === 'PENDING'
          ? rawStatus
          : 'PENDING';

      return {
        referenceId: result.data.reference_id,
        status: normalized,
        providerStatus: result.data.mtn_status ?? result.data.status,
        statusMessage: result.data.status_message,
        isSandbox: result.data.is_sandbox === true,
        amount: result.data.amount,
        currency: result.data.currency,
        financialTransactionId: result.data.financial_transaction_id,
        externalId: result.data.external_id,
        reason: result.data.reason,
      };
    } catch (error) {
      console.error('Payment status check error:', error);
      throw error;
    }
  }

  async testAirtelConnection(credentials: {
    clientId: string;
    clientSecret: string;
    targetEnvironment?: string;
    baseUrl?: string;
  }): Promise<{ success: boolean; error?: string }> {
    try {
      const headers = await this.getAuthHeaders();
      const response = await fetch(`${this.baseUrl}/subscription-payment/test-airtel`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          client_id: credentials.clientId,
          client_secret: credentials.clientSecret,
          target_environment: credentials.targetEnvironment || 'production',
          base_url: credentials.baseUrl || 'https://openapi.airtel.africa',
        }),
      });
      const result = await response.json();
      return { success: !!result.success, error: result.details || result.error };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Connection test failed',
      };
    }
  }

  async testMTNConnection(credentials: {
    subscriptionKey: string;
    apiUserId: string;
    apiKey: string;
    targetEnvironment?: string;
    baseUrl?: string;
  }): Promise<{ success: boolean; error?: string; balance?: any }> {
    try {
      const headers = await this.getAuthHeaders();
      
      const response = await fetch(`${this.baseUrl}/subscription-payment/test`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          subscription_key: credentials.subscriptionKey,
          api_user_id: credentials.apiUserId,
          api_key: credentials.apiKey,
          target_environment:
            credentials.targetEnvironment === 'production'
              ? 'mtnuganda'
              : credentials.targetEnvironment === 'sandbox'
                ? 'sandbox'
                : credentials.targetEnvironment || 'mtnuganda',
          base_url: credentials.baseUrl || 'https://proxy.momoapi.mtn.com',
        }),
      });

      const result = await response.json();
      return result;
    } catch (error) {
      console.error('MTN connection test error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Connection test failed',
      };
    }
  }

  // Poll payment status until completion or timeout
  async pollPaymentStatus(
    referenceId: string, 
    onStatusUpdate?: (status: PaymentStatus) => void,
    timeoutMs: number = 300000 // 5 minutes
  ): Promise<PaymentStatus> {
    const startTime = Date.now();
    const pollInterval = 2000; // 2 seconds — faster UX after customer approves on phone

    return new Promise((resolve, reject) => {
      const poll = async () => {
        try {
          const status = await this.checkPaymentStatus(referenceId);
          
          if (onStatusUpdate) {
            onStatusUpdate(status);
          }

          // Check if payment is complete
          if (status.status === 'SUCCESSFUL' || status.status === 'FAILED') {
            resolve(status);
            return;
          }

          // Check timeout
          if (Date.now() - startTime > timeoutMs) {
            resolve({ ...status, status: 'TIMEOUT' });
            return;
          }

          // Continue polling
          setTimeout(poll, pollInterval);
        } catch (error) {
          reject(error);
        }
      };

      poll();
    });
  }
}

export const subscriptionPaymentService = new SubscriptionPaymentService();