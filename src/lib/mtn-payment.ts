/** MTN global sandbox virtual numbers (partyId MSISDN) — simulate outcomes without a real USSD prompt. */
export const MTN_SANDBOX_TEST_MSISDNS = [
  { msisdn: "46733123454", outcome: "PENDING", label: "Stays pending" },
  { msisdn: "56733123453", outcome: "SUCCESSFUL", label: "Simulates success" },
  { msisdn: "46733123451", outcome: "FAILED", label: "Simulates rejected" },
  { msisdn: "46733123450", outcome: "FAILED", label: "Simulates failed" },
  { msisdn: "46733123452", outcome: "TIMEOUT", label: "Simulates timeout" },
] as const;

export type PaymentUiStatus = "PENDING" | "SUCCESSFUL" | "FAILED" | "TIMEOUT";

export function paymentStatusTitle(status: PaymentUiStatus): string {
  switch (status) {
    case "SUCCESSFUL":
      return "Payment Successful! 🎉";
    case "FAILED":
      return "Payment Failed";
    case "TIMEOUT":
      return "Payment Timed Out";
    default:
      return "Processing Payment...";
  }
}

export function paymentStatusDescription(
  status: PaymentUiStatus,
  opts?: { mtnStatus?: string; statusMessage?: string; isSandbox?: boolean }
): string {
  // Use custom status message if provided
  if (opts?.statusMessage) return opts.statusMessage;
  
  // Sandbox-specific messages
  if (opts?.isSandbox) {
    switch (status) {
      case "PENDING":
        return "MTN sandbox mode: No real USSD prompt will be sent. Use virtual test numbers above to simulate different outcomes, or switch to production for real payments.";
      case "SUCCESSFUL":
        return "Sandbox payment simulation completed successfully! In production, this would be a real transaction.";
      case "FAILED":
        return "Sandbox payment simulation failed. In production, this could be due to insufficient funds, cancelled by user, or network issues.";
      case "TIMEOUT":
        return "Sandbox payment simulation timed out. In production, this means the user didn't respond to the USSD prompt within the time limit.";
    }
  }
  
  // Production messages
  switch (status) {
    case "PENDING":
      return "Please check your phone for a Mobile Money prompt and enter your PIN to complete the payment. This may take a few moments to appear.";
    case "SUCCESSFUL":
      return "Your payment has been processed successfully! Your subscription is now active and you can access all premium features.";
    case "FAILED":
      return "The payment could not be completed. This might be due to insufficient funds, network issues, or the payment was cancelled. Please try again.";
    case "TIMEOUT":
      return "The payment request expired because no response was received within the time limit. You can try again or contact support if the issue persists.";
    default:
      return "Processing your payment request...";
  }
}

export function getPaymentStatusAdvice(status: PaymentUiStatus, isSandbox?: boolean): string {
  if (isSandbox) {
    switch (status) {
      case "PENDING":
        return "Try using test number 56733123453 for a successful payment simulation.";
      case "FAILED":
        return "This is a simulated failure. Try a different test number or switch to production.";
      default:
        return "";
    }
  }
  
  switch (status) {
    case "PENDING":
      return "If you don't see a prompt, check your phone's network connection and try again.";
    case "FAILED":
      return "Ensure you have sufficient Mobile Money balance and try again. Contact your mobile operator if issues persist.";
    case "TIMEOUT":
      return "Make sure to respond to the Mobile Money prompt quickly when it appears on your phone.";
    default:
      return "";
  }
}
