import { useState, useEffect, useRef, useCallback } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useTheme } from "@/hooks/use-theme";
import { useTenant } from "@/context/TenantContext";
import { Button } from "@/components/ui/button";
import ForgotPassword from "@/components/auth/ForgotPassword";
import { ArrowLeft, Beer, Building2, Mail, Moon, ShieldCheck, Sun, Users, AlertCircle } from "lucide-react";
import { checkEmailInUse } from "@/services/auth-email";

const JOIN_TOKEN_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, toggle } = useTheme();
  const { signInWithEmail, signInWithGoogle, signUpWithEmail } = useTenant();
  const [isSignUp, setIsSignUp] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  /** Sign-up: duplicate email check (RPC when migration applied). */
  const [emailAvailability, setEmailAvailability] = useState<
    "idle" | "checking" | "available" | "taken" | "unknown"
  >("idle");
  const emailCheckTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleEmailCheck = useCallback((raw: string) => {
    if (emailCheckTimer.current) clearTimeout(emailCheckTimer.current);
    if (!isSignUp) {
      setEmailAvailability("idle");
      return;
    }
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed || !trimmed.includes("@") || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailAvailability("idle");
      return;
    }
    setEmailAvailability("checking");
    emailCheckTimer.current = setTimeout(async () => {
      try {
        const { inUse, unavailable } = await checkEmailInUse(trimmed);
        if (unavailable) {
          setEmailAvailability("unknown");
          return;
        }
        setEmailAvailability(inUse ? "taken" : "available");
      } catch {
        setEmailAvailability("unknown");
      }
    }, 450);
  }, [isSignUp]);

  useEffect(() => {
    scheduleEmailCheck(email);
    return () => {
      if (emailCheckTimer.current) clearTimeout(emailCheckTimer.current);
    };
  }, [email, scheduleEmailCheck]);

  useEffect(() => {
    if (!isSignUp) setEmailAvailability("idle");
  }, [isSignUp]);

  const locationState = (location.state ?? null) as {
    from?: { pathname?: string };
    joinToken?: string;
  } | null;
  const from = locationState?.from?.pathname;
  const pendingJoinToken = locationState?.joinToken?.trim();

  const finishSignIn = (signedInEmail: string, hasTenants: boolean) => {
    if (signedInEmail === "moshjs63@gmail.com") {
      navigate("/admin");
      return;
    }

    if (pendingJoinToken && JOIN_TOKEN_RE.test(pendingJoinToken)) {
      navigate(`/join/${pendingJoinToken}`, { replace: true });
      return;
    }

    if (hasTenants) {
      navigate("/dashboard", { replace: true });
    } else {
      navigate("/onboarding", { replace: true });
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!email.trim() || !password.trim()) {
      toast.error("Please fill in your email and password");
      return;
    }

    if (isSignUp) {
      if (!name.trim()) {
        toast.error("Tell us who is creating the account");
        return;
      }
      if (emailAvailability === "taken") {
        toast.error("This email is already registered. Sign in instead.");
        return;
      }
      if (password.length < 8) {
        toast.error("Use at least 8 characters for your password");
        return;
      }
      if (password !== confirmPassword) {
        toast.error("Passwords do not match");
        return;
      }
    }

    setIsSubmitting(true);

    try {
      if (isSignUp) {
        const result = await signUpWithEmail({
          email: email.trim(),
          password,
          name: name.trim(),
        });

        if (result.needsEmailVerification || !result.user) {
          toast.success("Account created. Check your email to verify it before signing in.");
          setIsSignUp(false);
          setPassword("");
          setConfirmPassword("");
          return;
        }

        toast.success("Account created. Let's set up your business.");
        navigate("/onboarding");
        return;
      }

      const { user, hasTenants } = await signInWithEmail(email.trim(), password);
      toast.success("Welcome back.");
      finishSignIn(user.email, hasTenants);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to continue");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setIsSubmitting(true);
    try {
      const redirectPath =
        pendingJoinToken && JOIN_TOKEN_RE.test(pendingJoinToken) ? `/join/${pendingJoinToken}` : "/app";
      await signInWithGoogle(redirectPath);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to continue with Google");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-background">
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-primary/5 items-center justify-center p-12">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)/0.15)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.15)_1px,transparent_1px)] bg-[size:3rem_3rem]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-primary/8 blur-[100px]" />
        <div className="relative z-10 max-w-md space-y-8">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center">
              <Beer className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="text-2xl font-bold text-foreground tracking-tight">KulyaKunywa</span>
          </div>
          <div className="space-y-4">
            <h1 className="text-4xl font-bold text-foreground tracking-tight leading-tight">
              Multi-tenant access for every venue you run.
            </h1>
            <p className="text-muted-foreground leading-relaxed">
              Sign in with email or Google, pick an invited workspace, or create a new business and become its admin automatically.
            </p>
          </div>
          <div className="space-y-3">
            <Feature icon={Mail} text="Email and Google account entry points" />
            <Feature icon={Building2} text="Business creation before the first dashboard visit" />
            <Feature icon={Users} text="Pending invites handled before workspace access" />
            <Feature icon={ShieldCheck} text="The business creator is assigned the Admin role by default" />
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col">
        <div className="flex items-center justify-between p-4 sm:p-6">
          <Link
            to="/"
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Back</span>
          </Link>
          <Button variant="ghost" size="icon" onClick={toggle} className="text-muted-foreground">
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </div>

        <div className="flex-1 flex items-center justify-center px-6 pb-12">
          <div className="w-full max-w-sm space-y-7">
            {showForgotPassword ? (
              <ForgotPassword onBack={() => setShowForgotPassword(false)} />
            ) : (
              <>
                <div className="text-center space-y-2">
                  <div className="lg:hidden inline-flex items-center justify-center h-10 w-10 rounded-xl bg-primary text-primary-foreground mb-2">
                    <Beer className="h-5 w-5" />
                  </div>
                  <h2 className="text-2xl font-bold text-foreground tracking-tight">
                    {isSignUp ? "Create your account" : "Welcome back"}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {isSignUp
                      ? "Use your email, then create or join a business in onboarding."
                      : "Sign in to continue into your workspace or pending invites."}
                  </p>
                  {pendingJoinToken && JOIN_TOKEN_RE.test(pendingJoinToken) && (
                    <p className="rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-xs text-foreground leading-relaxed">
                      You are finishing a <span className="font-semibold">team invitation</span>. After sign-in you
                      will return to set your password or join the workspace.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleGoogle}
                  disabled={isSubmitting}
                  className="w-full flex items-center justify-center gap-3 rounded-lg border border-border bg-card px-4 py-3 text-sm font-medium text-foreground hover:bg-muted/50 transition-colors disabled:opacity-60"
                >
                  <img 
                    src="https://upload.wikimedia.org/wikipedia/commons/c/c1/Google_%22G%22_logo.svg" 
                    alt="Google" 
                    className="h-5 w-5"
                  />
                  Continue with Google
                </button>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-border" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-background px-3 text-muted-foreground">or continue with email</span>
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  {isSignUp && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Full name</label>
                      <input
                        type="text"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        className="w-full px-3 py-2.5 text-sm rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring/50"
                        placeholder="Jane Manager"
                        disabled={isSubmitting}
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">Email</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      className={
                        "w-full px-3 py-2.5 text-sm rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring/50 " +
                        (isSignUp && emailAvailability === "taken"
                          ? "border-destructive"
                          : "border-border")
                      }
                      placeholder="you@gmail.com"
                      autoFocus
                      disabled={isSubmitting}
                      autoComplete={isSignUp ? "email" : "username"}
                    />
                    {isSignUp && emailAvailability === "checking" && (
                      <p className="text-[11px] text-muted-foreground">Checking email…</p>
                    )}
                    {isSignUp && emailAvailability === "taken" && (
                      <p className="text-[11px] text-destructive flex items-center gap-1.5">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        This email is already in use. Sign in or use a different address.
                      </p>
                    )}
                    {isSignUp && emailAvailability === "available" && (
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400">Email is available.</p>
                    )}
                    {isSignUp && emailAvailability === "unknown" && email.trim().includes("@") && (
                      <p className="text-[11px] text-muted-foreground">
                        Could not verify uniqueness upfront — if sign up fails, the address may already exist.
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-muted-foreground">Password</label>
                      {!isSignUp && (
                        <button
                          type="button"
                          onClick={() => setShowForgotPassword(true)}
                          className="text-xs text-primary hover:underline"
                          disabled={isSubmitting}
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <input
                      type="password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className="w-full px-3 py-2.5 text-sm rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring/50"
                      placeholder="Minimum 8 characters"
                      disabled={isSubmitting}
                    />
                  </div>

                  {isSignUp && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Confirm password</label>
                      <input
                        type="password"
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                        className="w-full px-3 py-2.5 text-sm rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring/50"
                        placeholder="Repeat your password"
                        disabled={isSubmitting}
                      />
                    </div>
                  )}

                  <Button
                    type="submit"
                    className="w-full rounded-lg h-11"
                    disabled={
                      isSubmitting || (isSignUp && (emailAvailability === "taken" || emailAvailability === "checking"))
                    }
                  >
                    {isSignUp ? "Create account" : "Sign in"}
                  </Button>
                </form>

                <p className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs leading-5 text-muted-foreground">
                  After sign-in, users with an existing workspace go straight into the app. Users without one are sent to onboarding to create a business or accept an invitation.
                </p>

                <p className="text-center text-sm text-muted-foreground">
                  {isSignUp ? "Already have an account?" : "Need a new account?"}{" "}
                  <button
                    onClick={() => setIsSignUp((value) => !value)}
                    className="text-primary font-medium hover:underline"
                    disabled={isSubmitting}
                  >
                    {isSignUp ? "Sign in" : "Sign up"}
                  </button>
                </p>
                <p className="text-center text-sm text-muted-foreground">
                  <Link to="/join" className="text-primary font-medium hover:underline">
                    Have an invite link?
                  </Link>{" "}
                  <span className="text-muted-foreground">(open the URL from your email, or paste it after /join/)</span>
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Feature({
  icon: Icon,
  text,
}: {
  icon: typeof Mail;
  text: string;
}) {
  return (
    <div className="flex items-center gap-3 text-sm text-muted-foreground">
      <div className="h-9 w-9 rounded-lg bg-background/80 border border-border flex items-center justify-center">
        <Icon className="h-4 w-4 text-primary" />
      </div>
      <span>{text}</span>
    </div>
  );
}
