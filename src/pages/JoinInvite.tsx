import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Beer, Building2, Check, Link2, Loader2, Lock, LogIn, Mail, Moon, Sun } from "lucide-react";
import { useTheme } from "@/hooks/use-theme";
import { useTenant } from "@/context/TenantContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ROLE_LABEL } from "@/types/tenant";
import {
  buildJoinInviteUrl,
  fetchJoinInvitationPreview,
  fetchPendingInvitationByEmail,
  parseJoinTokenFromInput,
  type JoinInvitationPreview,
} from "@/services/invitations";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export default function JoinInvite() {
  const { token: tokenParam } = useParams<{ token?: string }>();
  const token = tokenParam?.trim() ?? "";
  const navigate = useNavigate();
  const { theme, toggle } = useTheme();
  const {
    currentUser,
    isAuthLoading,
    acceptInvitation,
    signUpWithEmail,
    signInWithGoogle,
    signOut,
  } = useTenant();

  const [preview, setPreview] = useState<JoinInvitationPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);

  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const tokenOk = useMemo(() => UUID_RE.test(token), [token]);

  const loadPreview = useCallback(async () => {
    if (!tokenOk) return;
    setPreviewLoading(true);
    setPreviewFailed(false);
    try {
      const row = await fetchJoinInvitationPreview(token);
      setPreview(row);
      setPreviewFailed(!row);
      if (row) setName(row.invitedName?.trim() || "");
    } finally {
      setPreviewLoading(false);
    }
  }, [token, tokenOk]);

  useEffect(() => {
    void loadPreview();
  }, [loadPreview]);

  const emailMatches = useMemo(() => {
    if (!preview || !currentUser?.email) return false;
    return normalizeEmail(currentUser.email) === normalizeEmail(preview.email);
  }, [preview, currentUser?.email]);

  const finishJoin = useCallback(
    async (invitationId: string, tenantSlug: string) => {
      const tenant = await acceptInvitation(invitationId);
      toast.success(`Welcome to ${tenant.name}`);
      navigate(`/dashboard?workspace=${encodeURIComponent(tenantSlug)}`, { replace: true });
    },
    [acceptInvitation, navigate]
  );

  const handleJoinAsCurrentUser = async () => {
    if (!preview || !emailMatches) return;
    setBusy(true);
    try {
      await finishJoin(preview.invitationId, preview.tenantSlug);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not join this workspace");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAccount = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!preview) return;
    if (!name.trim()) {
      toast.error("Enter your name");
      return;
    }
    if (password.length < 8) {
      toast.error("Use at least 8 characters for your password");
      return;
    }
    if (password !== confirm) {
      toast.error("Passwords do not match");
      return;
    }
    setBusy(true);
    try {
      const result = await signUpWithEmail({
        email: preview.email,
        password,
        name: name.trim(),
      });
      if (result.needsEmailVerification || !result.user) {
        toast.success("Check your email to verify your account, then open this invite link again to finish joining.");
        return;
      }
      await finishJoin(preview.invitationId, preview.tenantSlug);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Sign-up failed");
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    if (!tokenOk) return;
    try {
      await signInWithGoogle(`/join/${token}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Google sign-in failed");
    }
  };

  if (!token) {
    return <JoinByEmailOrLink theme={theme} onToggleTheme={toggle} />;
  }

  if (!tokenOk) {
    return (
      <JoinShell theme={theme} onToggleTheme={toggle}>
        <Card className="w-full max-w-md p-8 space-y-3 text-center">
          <h1 className="text-lg font-semibold text-foreground">Invalid invite link</h1>
          <p className="text-sm text-muted-foreground">
            This URL does not look like a valid invitation. Check for typos or request a new invite.
          </p>
          <Button asChild variant="outline" className="w-full">
            <Link to="/join">Try with your email</Link>
          </Button>
          <Button asChild variant="ghost" className="w-full">
            <Link to="/login">Sign in</Link>
          </Button>
        </Card>
      </JoinShell>
    );
  }

  return (
    <JoinShell theme={theme} onToggleTheme={toggle}>
      <Card className="w-full max-w-lg p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-4">
          <div className="h-11 w-11 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
            <Building2 className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Workspace invite</p>
            <h1 className="text-lg font-semibold text-foreground leading-tight">
              {previewLoading ? "Loading…" : preview?.tenantName ?? "Invitation"}
            </h1>
          </div>
        </div>

        {previewLoading && (
          <div className="flex justify-center py-10">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        )}

        {!previewLoading && previewFailed && (
          <div className="rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            This invitation is no longer valid. It may have expired, been revoked, or already used.
          </div>
        )}

        {!previewLoading && preview && (
          <>
            <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Workspace</span>
                <span className="font-medium text-foreground text-right">{preview.tenantName}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Role</span>
                <span className="font-medium text-foreground">{ROLE_LABEL[preview.role]}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Invited email</span>
                <span className="font-medium text-foreground text-right break-all">{preview.email}</span>
              </div>
              <div className="flex justify-between gap-3 text-xs pt-1 border-t border-border/60">
                <span className="text-muted-foreground">Expires</span>
                <span className="text-foreground">{new Date(preview.expiresAt).toLocaleString()}</span>
              </div>
            </div>

            {isAuthLoading ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
              </div>
            ) : currentUser ? (
              <div className="space-y-4">
                {!emailMatches ? (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm space-y-3">
                    <p>
                      You are signed in as <strong className="text-foreground">{currentUser.email}</strong>, but this
                      invite is for <strong className="text-foreground">{preview.email}</strong>.
                    </p>
                    <Button type="button" variant="outline" className="w-full" onClick={() => void signOut()}>
                      Sign out and use the invited email
                    </Button>
                  </div>
                ) : (
                  <>
                    <p className="text-sm text-muted-foreground flex items-start gap-2">
                      <Check className="h-4 w-4 text-success shrink-0 mt-0.5" />
                      Signed in as the invited address. Join to open the staff app for this workspace.
                    </p>
                    <Button className="w-full gap-2" disabled={busy} onClick={() => void handleJoinAsCurrentUser()}>
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                      Join {preview.tenantName}
                    </Button>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-5">
                <p className="text-sm text-muted-foreground">
                  Create your password for{" "}
                  <span className="font-medium text-foreground">{preview.email}</span>. After joining you can sign in at{" "}
                  <Link className="text-primary underline-offset-2 hover:underline" to="/login">
                    /login
                  </Link>
                  .
                </p>
                <form onSubmit={(e) => void handleCreateAccount(e)} className="space-y-3">
                  <div>
                    <label className="text-xs text-muted-foreground">Your name</label>
                    <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground flex items-center gap-1">
                      <Lock className="h-3 w-3" /> Password
                    </label>
                    <Input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Confirm password</label>
                    <Input
                      type="password"
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      autoComplete="new-password"
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={busy}>
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    Create account & join
                  </Button>
                </form>
                <div className="relative py-2">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-border" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-card px-2 text-muted-foreground">Or</span>
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Button type="button" variant="outline" className="w-full gap-2" onClick={() => void handleGoogle()}>
                    Continue with Google
                  </Button>
                  <Button asChild variant="outline" className="w-full gap-2">
                    <Link to="/login" state={{ joinToken: token }}>
                      <LogIn className="h-4 w-4" />
                      Sign in with password
                    </Link>
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>
    </JoinShell>
  );
}

function JoinByEmailOrLink({
  theme,
  onToggleTheme,
}: {
  theme: "light" | "dark";
  onToggleTheme: () => void;
}) {
  const navigate = useNavigate();
  const [workEmail, setWorkEmail] = useState("");
  const [pasteLink, setPasteLink] = useState("");
  const [lookupBusy, setLookupBusy] = useState(false);

  const handleEmailContinue = async (event: React.FormEvent) => {
    event.preventDefault();
    const email = workEmail.trim().toLowerCase();
    if (!email.includes("@")) {
      toast.error("Enter the work email your manager invited");
      return;
    }
    setLookupBusy(true);
    try {
      const pending = await fetchPendingInvitationByEmail(email);
      if (!pending) {
        toast.error("No pending invitation for that email. Check spelling or ask your manager for a new invite.");
        return;
      }
      navigate(`/join/${pending.joinToken}`, { replace: true });
    } finally {
      setLookupBusy(false);
    }
  };

  const handlePasteContinue = () => {
    const parsed = parseJoinTokenFromInput(pasteLink);
    if (!parsed) {
      toast.error("Paste the full invite link from your manager (email or WhatsApp)");
      return;
    }
    navigate(`/join/${parsed}`, { replace: true });
  };

  return (
    <JoinShell theme={theme} onToggleTheme={onToggleTheme}>
      <Card className="w-full max-w-md p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <Building2 className="h-6 w-6 text-primary" />
            </div>
          </div>
          <h1 className="text-xl font-semibold text-foreground">Join your workspace</h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Enter the email you were invited with, then create your password. You will land in the correct business
            automatically.
          </p>
        </div>

        <form onSubmit={(e) => void handleEmailContinue(e)} className="space-y-3">
          <div>
            <label className="text-xs text-muted-foreground">Work email</label>
            <Input
              type="email"
              value={workEmail}
              onChange={(e) => setWorkEmail(e.target.value)}
              placeholder="you@venue.com"
              autoComplete="email"
              autoFocus
            />
          </div>
          <Button type="submit" className="w-full gap-2" disabled={lookupBusy}>
            {lookupBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
            Continue
          </Button>
        </form>

        <div className="relative py-1">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-card px-2 text-muted-foreground">Or paste invite link</span>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs text-muted-foreground flex items-center gap-1">
            <Link2 className="h-3 w-3" /> From email or WhatsApp
          </label>
          <Input value={pasteLink} onChange={(e) => setPasteLink(e.target.value)} placeholder="https://…/join/…" />
          <Button type="button" variant="outline" className="w-full" onClick={handlePasteContinue}>
            Open invitation
          </Button>
        </div>

        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/login" className="text-primary font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </JoinShell>
  );
}

function JoinShell({
  children,
  theme,
  onToggleTheme,
}: {
  children: React.ReactNode;
  theme: "light" | "dark";
  onToggleTheme: () => void;
}) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 flex flex-col">
      <header className="flex items-center justify-between px-4 py-3 border-b border-border/60 bg-card/40 backdrop-blur-sm">
        <Link to="/" className="flex items-center gap-2 text-foreground font-semibold">
          <Beer className="h-6 w-6 text-primary" />
          <span>Bar OS</span>
        </Link>
        <button
          type="button"
          onClick={onToggleTheme}
          className="p-2 rounded-lg border border-border bg-background hover:bg-muted transition-colors"
          aria-label="Toggle theme"
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </header>
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6">{children}</div>
    </div>
  );
}
