import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useSubscription } from "@/context/SubscriptionContext";
import { subscriptionPaymentService, PaymentStatus as PaymentStatusType } from "@/lib/subscription-payment";
import { PLANS, formatUgx } from "@/types/subscription";
import {
  CheckCircle, XCircle, Clock, Loader2, AlertTriangle, 
  ArrowRight, RefreshCw, Home, CreditCard, Smartphone
} from "lucide-react";
import { toast } from "sonner";
import {
  MTN_SANDBOX_TEST_MSISDNS,
  paymentStatusDescription,
  paymentStatusTitle,
  getPaymentStatusAdvice,
} from "@/lib/mtn-payment";

export default function PaymentStatus() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshSubscription } = useSubscription();
  
  const referenceId = searchParams.get('ref');
  const planId = searchParams.get('plan');
  const amount = searchParams.get('amount');
  const provider = searchParams.get('provider') || 'mtn';
  
  const [status, setStatus] = useState<PaymentStatusType | null>(null);
  const [loading, setLoading] = useState(true);
  const [polling, setPolling] = useState(false);
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [autoRedirectCountdown, setAutoRedirectCountdown] = useState<number | null>(null);
  const [showAdvice, setShowAdvice] = useState(false);

  // Auto-redirect countdown for successful payments
  useEffect(() => {
    if (status?.status === 'SUCCESSFUL' && autoRedirectCountdown === null) {
      setAutoRedirectCountdown(10);
    }
  }, [status?.status, autoRedirectCountdown]);

  useEffect(() => {
    if (autoRedirectCountdown !== null && autoRedirectCountdown > 0) {
      const timer = setTimeout(() => {
        setAutoRedirectCountdown(autoRedirectCountdown - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else if (autoRedirectCountdown === 0) {
      navigate('/dashboard');
    }
  }, [autoRedirectCountdown, navigate]);

  // Timer for elapsed time
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeElapsed(prev => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Show advice after 30 seconds for pending payments
  useEffect(() => {
    if (status?.status === 'PENDING' && timeElapsed === 30) {
      setShowAdvice(true);
    }
  }, [status?.status, timeElapsed]);

  const checkPaymentStatus = async () => {
    if (!referenceId) return;
    
    try {
      const result = await subscriptionPaymentService.checkPaymentStatus(referenceId);
      setStatus(result);
      
      // If payment is complete, stop polling
      if (result.status === 'SUCCESSFUL' || result.status === 'FAILED') {
        setPolling(false);
        if (result.status === 'SUCCESSFUL') {
          await refreshSubscription();
          // Show success toast
          toast.success('Payment successful! Welcome to your new plan.', {
            description: 'Your subscription has been activated.',
            duration: 5000,
          });
        }
      }
    } catch (error) {
      console.error('Status check error:', error);
      toast.error('Failed to check payment status');
    }
  };

  // Initial status check and polling setup
  useEffect(() => {
    if (!referenceId) {
      navigate('/billing');
      return;
    }

    const startPolling = async () => {
      setLoading(true);
      await checkPaymentStatus();
      setLoading(false);
      
      // Start polling if payment is still pending
      if (status?.status === 'PENDING' || !status) {
        setPolling(true);
      }
    };

    startPolling();
  }, [referenceId]);

  // Polling effect
  useEffect(() => {
    if (!polling || !referenceId) return;

    const pollInterval = setInterval(async () => {
      await checkPaymentStatus();
    }, 3000); // Poll every 3 seconds

    // Stop polling after 5 minutes
    const timeout = setTimeout(() => {
      setPolling(false);
      if (status?.status === 'PENDING') {
        setStatus(prev => prev ? { ...prev, status: 'TIMEOUT' } : null);
      }
    }, 300000);

    return () => {
      clearInterval(pollInterval);
      clearTimeout(timeout);
    };
  }, [polling, referenceId]);

  const handleManualRefresh = async () => {
    setLoading(true);
    await checkPaymentStatus();
    setLoading(false);
  };

  const handleRetryPayment = () => {
    navigate('/billing');
  };

  const handleGoToDashboard = () => {
    navigate('/dashboard');
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getStatusIcon = () => {
    if (loading) return <Loader2 className="h-12 w-12 animate-spin text-primary" />;
    
    switch (status?.status) {
      case 'SUCCESSFUL':
        return (
          <div className="relative">
            <CheckCircle className="h-12 w-12 text-green-600 animate-pulse" />
            <div className="absolute inset-0 h-12 w-12 rounded-full bg-green-200 animate-ping opacity-75" />
          </div>
        );
      case 'FAILED':
        return <XCircle className="h-12 w-12 text-red-600" />;
      case 'TIMEOUT':
        return <Clock className="h-12 w-12 text-orange-600" />;
      default:
        return (
          <div className="relative">
            <Smartphone className="h-12 w-12 text-blue-600 animate-bounce" />
            <div className="absolute -top-1 -right-1 h-4 w-4 bg-blue-500 rounded-full animate-pulse" />
          </div>
        );
    }
  };

  const getStatusColor = () => {
    switch (status?.status) {
      case 'SUCCESSFUL': return 'text-green-800';
      case 'FAILED': return 'text-red-800';
      case 'TIMEOUT': return 'text-orange-800';
      default: return 'text-blue-800';
    }
  };

  const getStatusBgColor = () => {
    switch (status?.status) {
      case 'SUCCESSFUL': return 'bg-green-50 border-green-200';
      case 'FAILED': return 'bg-red-50 border-red-200';
      case 'TIMEOUT': return 'bg-orange-50 border-orange-200';
      default: return 'bg-blue-50 border-blue-200';
    }
  };

  const getProgressValue = () => {
    if (status?.status === 'SUCCESSFUL') return 100;
    if (status?.status === 'FAILED') return 100;
    if (status?.status === 'TIMEOUT') return 75;
    return polling ? Math.min(50 + (timeElapsed / 300) * 25, 75) : 25;
  };

  if (!referenceId) {
    return null; // Will redirect to billing
  }

  const advice = getPaymentStatusAdvice(status?.status || 'PENDING', status?.isSandbox);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6 animate-in fade-in-50 duration-500">
        {/* Main Status Card */}
        <Card className={`p-8 text-center border-2 transition-all duration-500 ${getStatusBgColor()}`}>
          <div className="space-y-6">
            {/* Status Icon */}
            <div className="flex justify-center">
              {getStatusIcon()}
            </div>

            {/* Status Title */}
            <div className="space-y-2">
              <h1 className={`text-2xl font-bold transition-colors duration-300 ${getStatusColor()}`}>
                {loading ? 'Checking Payment...' : paymentStatusTitle(status?.status || 'PENDING')}
              </h1>
              
              {planId && amount && (
                <div className="bg-white/50 rounded-lg p-3">
                  <p className="text-sm font-medium text-gray-700">
                    {PLANS[planId as keyof typeof PLANS]?.name} Plan
                  </p>
                  <p className="text-lg font-bold text-gray-900">
                    {formatUgx(Number(amount))}
                  </p>
                </div>
              )}
            </div>

            {/* Progress Bar */}
            <div className="space-y-2">
              <Progress value={getProgressValue()} className="h-3 transition-all duration-300" />
              <div className="flex justify-between text-xs text-gray-500">
                <span>Time: {formatTime(timeElapsed)}</span>
                <span>{Math.round(getProgressValue())}%</span>
              </div>
            </div>

            {/* Status Message */}
            {status && (
              <div className="space-y-3 text-left">
                <div className="bg-white/70 rounded-lg p-4">
                  <p className="text-sm text-gray-700 leading-relaxed">
                    {paymentStatusDescription(status.status, {
                      mtnStatus: status.providerStatus,
                      statusMessage: status.statusMessage,
                      isSandbox: status.isSandbox,
                    })}
                  </p>
                </div>

                {/* Advice Section */}
                {showAdvice && advice && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 animate-in slide-in-from-top-2 duration-300">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 text-blue-600 mt-0.5 flex-shrink-0" />
                      <p className="text-xs text-blue-800">{advice}</p>
                    </div>
                  </div>
                )}

                {/* Additional Details */}
                {status.financialTransactionId && (
                  <div className="bg-white/70 rounded-lg p-3 text-xs animate-in fade-in duration-300">
                    <p className="font-medium text-gray-700 mb-1">Transaction ID</p>
                    <p className="font-mono text-gray-600 break-all bg-gray-100 p-2 rounded">
                      {status.financialTransactionId}
                    </p>
                  </div>
                )}

                {status.reason && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs animate-in slide-in-from-bottom-2 duration-300">
                    <p className="font-medium text-red-700 mb-1">Error Details</p>
                    <p className="text-red-600">{status.reason.code}: {status.reason.message}</p>
                  </div>
                )}
              </div>
            )}

            {/* Sandbox Test Numbers */}
            {status?.isSandbox && provider === 'mtn' && status.status === 'PENDING' && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-left animate-in slide-in-from-left-2 duration-500">
                <p className="font-medium text-yellow-800 mb-3 text-sm">MTN Sandbox Test Numbers</p>
                <div className="space-y-2">
                  {MTN_SANDBOX_TEST_MSISDNS.slice(0, 3).map((test) => (
                    <div key={test.msisdn} className="flex justify-between items-center bg-white/50 rounded p-2">
                      <span className="font-mono text-xs">{test.msisdn}</span>
                      <span className="text-xs text-yellow-700 font-medium">{test.label}</span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-yellow-700 mt-2 opacity-75">
                  Use these numbers in the payment form to simulate different outcomes
                </p>
              </div>
            )}

            {/* Auto-redirect countdown */}
            {autoRedirectCountdown !== null && status?.status === 'SUCCESSFUL' && (
              <div className="bg-green-100 border border-green-300 rounded-lg p-3 animate-pulse">
                <p className="text-sm text-green-800">
                  🎉 Redirecting to dashboard in <span className="font-bold">{autoRedirectCountdown}</span> seconds...
                </p>
              </div>
            )}
          </div>
        </Card>

        {/* Action Buttons */}
        <div className="space-y-3">
          {status?.status === 'SUCCESSFUL' && (
            <Button 
              onClick={handleGoToDashboard} 
              className="w-full transition-all duration-200 hover:scale-105" 
              size="lg"
            >
              <Home className="h-4 w-4 mr-2" />
              Go to Dashboard
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          )}

          {status?.status === 'FAILED' && (
            <Button 
              onClick={handleRetryPayment} 
              className="w-full transition-all duration-200 hover:scale-105" 
              size="lg"
            >
              <CreditCard className="h-4 w-4 mr-2" />
              Try Again
            </Button>
          )}

          {(status?.status === 'PENDING' || status?.status === 'TIMEOUT') && (
            <Button 
              onClick={handleManualRefresh} 
              variant="outline" 
              className="w-full transition-all duration-200 hover:scale-105" 
              disabled={loading}
              size="lg"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <RefreshCw className="h-4 w-4 mr-2" />
              )}
              Check Status
            </Button>
          )}

          <Button 
            onClick={() => navigate('/billing')} 
            variant="ghost" 
            className="w-full transition-all duration-200 hover:scale-105"
          >
            Back to Billing
          </Button>
        </div>

        {/* Reference ID */}
        <div className="text-center">
          <p className="text-xs text-gray-500">
            Reference: <span className="font-mono bg-gray-100 px-2 py-1 rounded">{referenceId}</span>
          </p>
        </div>
      </div>
    </div>
  );
}