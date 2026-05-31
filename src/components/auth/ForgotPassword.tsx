import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useTenant } from "@/context/TenantContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Mail, CheckCircle, Clock } from "lucide-react";

interface ForgotPasswordProps {
  onBack: () => void;
}

export default function ForgotPassword({ onBack }: ForgotPasswordProps) {
  const { resetPassword } = useTenant();
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEmailSent, setIsEmailSent] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!email.trim()) {
      toast.error("Please enter your email address");
      return;
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      toast.error("Please enter a valid email address");
      return;
    }

    setIsSubmitting(true);

    try {
      await resetPassword(email.trim());
      setIsEmailSent(true);
      toast.success("Password reset email sent! Check your inbox.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to send reset email");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendEmail = async () => {
    setIsSubmitting(true);
    try {
      await resetPassword(email.trim());
      toast.success("Reset email sent again!");
    } catch (error) {
      toast.error("Failed to resend email");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isEmailSent) {
    return (
      <div className="space-y-6">
        <div className="text-center space-y-4">
          <div className="inline-flex items-center justify-center h-16 w-16 rounded-full bg-green-100 text-green-600 mb-2">
            <CheckCircle className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-foreground tracking-tight">
              Check your email
            </h2>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              We've sent a password reset link to <span className="font-medium text-foreground">{email}</span>
            </p>
          </div>
        </div>

        <Card className="p-4 bg-blue-50 border-blue-200 dark:bg-blue-950 dark:border-blue-800">
          <div className="flex items-start gap-3">
            <Clock className="h-5 w-5 text-blue-600 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                What to do next
              </p>
              <div className="text-sm text-blue-700 dark:text-blue-200 space-y-1">
                <p>1. Check your email inbox (and spam folder)</p>
                <p>2. Click the "Reset Password" link in the email</p>
                <p>3. Create a new password on the reset page</p>
                <p>4. Sign in with your new password</p>
              </div>
            </div>
          </div>
        </Card>

        <div className="space-y-3">
          <p className="text-center text-sm text-muted-foreground">
            Didn't receive the email?
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              onClick={handleResendEmail}
              disabled={isSubmitting}
              className="flex-1"
            >
              Resend email
            </Button>
            <Button
              variant="outline"
              onClick={onBack}
              className="flex-1"
            >
              Try different email
            </Button>
          </div>
        </div>

        <div className="text-center">
          <button
            onClick={onBack}
            className="text-sm text-muted-foreground hover:text-foreground transition-colors inline-flex items-center gap-1"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to sign in
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-primary/10 text-primary mb-2">
          <Mail className="h-6 w-6" />
        </div>
        <h2 className="text-2xl font-bold text-foreground tracking-tight">
          Forgot your password?
        </h2>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
          No worries! Enter your email address and we'll send you a link to reset your password.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">
            Email address
          </label>
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@business.com"
            autoFocus
            disabled={isSubmitting}
            className="h-11"
          />
        </div>

        <Button 
          type="submit" 
          className="w-full h-11" 
          disabled={isSubmitting}
        >
          {isSubmitting ? "Sending..." : "Send reset link"}
        </Button>
      </form>

      <div className="text-center">
        <button
          onClick={onBack}
          className="text-sm text-muted-foreground hover:text-foreground transition-colors inline-flex items-center gap-1"
          disabled={isSubmitting}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to sign in
        </button>
      </div>

      <Card className="p-3 bg-muted/30">
        <p className="text-xs text-muted-foreground leading-relaxed">
          <strong>Security note:</strong> For your protection, we'll only send reset links to registered email addresses. 
          If you don't receive an email, the address might not be associated with an account.
        </p>
      </Card>
    </div>
  );
}