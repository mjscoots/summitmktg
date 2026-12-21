import { useState, useEffect } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { Wordmark } from '@/components/brand/Wordmark';
import { MountainRange } from '@/components/brand/MountainRange';
import { Eye, EyeOff, Loader2, ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { CheckCircle } from "lucide-react";
import { setPageMeta } from '@/lib/pageMeta';
import { Button } from '@/components/ui/button';
import type { TablesUpdate } from '@/integrations/supabase/types';

const SIGNUP_REF_KEY = 'trinity_signup_ref';
const SIGNUP_REQUEST_KEY = 'trinity_signup_request';

function readSignupStorage(key: string): string {
  try {
    return sessionStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

const AuthPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const declinedReason = searchParams.get("reason") === "declined";
  const { signIn, isAuthenticated } = useAuth();
  
  const [mode, setMode] = useState<'signin' | 'forgot'>('signin');
  // Old sign-up links land here. New accounts come only from an invite link.
  const inviteOnlyNotice = searchParams.get('mode') === 'signup' || searchParams.has('ref');
  const [profileSaveFailed, setProfileSaveFailed] = useState(false);
  const [redirectRetry, setRedirectRetry] = useState(0);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSent, setForgotSent] = useState(false);
  
  // Sign In state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [awaitingAuthRedirect, setAwaitingAuthRedirect] = useState(false);

  useEffect(() => {
    setPageMeta({
      title: "Sign in | Summit Trinity",
      description: "Sign in to Trinity.",
      path: "/login",
    });
  }, []);

  // Pass 209 - honour the path the person was trying to reach. Internal paths
  // only: one leading slash, never two, so no off-site bounce is possible.
  const resolveRedirect = (): string => {
    const from = (location.state as { from?: unknown } | null)?.from;
    const candidate =
      typeof from === 'string'
        ? from
        : from && typeof from === 'object' && typeof (from as { pathname?: unknown }).pathname === 'string'
          ? `${(from as { pathname: string }).pathname}${(from as { search?: string }).search ?? ''}${(from as { hash?: string }).hash ?? ''}`
          : null;
    if (!candidate) return '/app';
    if (!candidate.startsWith('/') || candidate.startsWith('//')) return '/app';
    return candidate;
  };

  // Finish only this browser's new OTP account before the existing gates run.
  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    const finish = async () => {
      setIsLoading(true);
      setProfileSaveFailed(false);
      try {
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (cancelled) return;
        if (userError) throw userError;
        if (!user) throw new Error('Please sign in again.');
        const requestId = readSignupStorage(SIGNUP_REQUEST_KEY);
        if (requestId && user.user_metadata.self_signup_request === requestId) {
          const metadata = user.user_metadata;
          const ref = typeof metadata.ref_code === 'string' ? metadata.ref_code.trim() : '';
          const isPillarsRef = ref.toLowerCase() === 'pillars';
          const updates: TablesUpdate<'profiles'> = {
            phone: typeof metadata.phone === 'string' ? metadata.phone : null,
            ...(ref ? {
              referred_by: ref,
              ...(!isPillarsRef ? { recruiter: ref, recruited_by_name: ref } : {}),
            } : {}),
          };
          const { error: profileError } = await supabase.from('profiles')
            .update(updates).eq('user_id', user.id).select('user_id').single();
          if (profileError) throw profileError;
          if (cancelled) return;
          sessionStorage.removeItem(SIGNUP_REQUEST_KEY);
          sessionStorage.removeItem(SIGNUP_REF_KEY);
        }
        if (cancelled) return;
        setAwaitingAuthRedirect(false);
        setIsLoading(false);
        navigate(resolveRedirect(), { replace: true });
      } catch {
        if (cancelled) return;
        setAwaitingAuthRedirect(false);
        setIsLoading(false);
        setProfileSaveFailed(true);
        setError('We could not finish your account details. Please try again.');
      }
    };
    void finish();
    return () => { cancelled = true; };
  }, [isAuthenticated, navigate, redirectRetry]);

  // Safety net: never leave the button stuck on "Signing in"
  useEffect(() => {
    if (!awaitingAuthRedirect || isAuthenticated) return;

    const timeout = window.setTimeout(() => {
      setAwaitingAuthRedirect(false);
      setIsLoading(false);
      toast.error("Login timed out", { description: "Please try again." });
    }, 8000);

    return () => window.clearTimeout(timeout);
  }, [awaitingAuthRedirect, isAuthenticated]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return; // Prevent double-click rapid-fire logins
    setAwaitingAuthRedirect(false);
    setError("");
    setIsLoading(true);
    
    const { error } = await signIn(email, password);
    
    if (error) {
      setError(error.message);
      toast.error("Login failed", { description: error.message });
      setIsLoading(false);
      return;
    }

    setAwaitingAuthRedirect(true);
  };

  return (
    <div className="gold-world public-auth min-h-screen flex items-center justify-center px-5 py-10 sm:px-6 sm:py-12">
      {/* The range sits behind the sign in card, bottom aligned. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-1/2" aria-hidden="true">
        <MountainRange />
      </div>
      <main className="relative z-10 w-full max-w-md animate-fade-in">
        <button
          onClick={() => navigate("/")}
          className="flex min-h-11 items-center text-muted-foreground hover:text-foreground transition-colors mb-6 -ml-1 px-1"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </button>

        {/* Header */}
        <div className="text-center mb-7">
          <div className="mx-auto mb-5 flex w-full max-w-[280px] justify-center">
            <Wordmark variant="heroMono" height={84} />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-foreground mb-1">
            Welcome back
          </h1>
          <p className="text-muted-foreground text-sm">
            Sign in to Trinity.
          </p>
        </div>

        {declinedReason && (
          <div className="mb-6 p-4 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
            Sorry, your logins are no longer valid. Please go back and repeat the sign-up process and your logins will be granted.
          </div>
        )}

        {inviteOnlyNotice && mode === 'signin' && (
          <div className="mb-6 rounded-lg border border-border bg-muted/30 p-4 text-sm text-foreground">
            Don't have an account? Ask your direct manager for your team onboarding link.
          </div>
        )}

        {error && (
          <div className="mb-6 p-4 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
            {error}
          </div>
        )}

        {/* SIGN IN */}
        {profileSaveFailed ? (
          <Button className="w-full min-h-11" onClick={() => { setError(''); setRedirectRetry((value) => value + 1); }}>
            Try again
          </Button>
        ) : mode === 'signin' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Email address</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="input-field" required disabled={isLoading} />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Password</label>
              <div className="relative">
                <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="input-field pr-12" required disabled={isLoading} />
                <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)} className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-muted-foreground hover:text-foreground transition-colors" disabled={isLoading}>
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={isLoading} className="btn-primary w-full mt-6">
              {isLoading ? (<><Loader2 className="w-4 h-4 animate-spin" /> Signing in</>) : "Sign in"}
            </button>
            <button
              type="button"
              onClick={() => setMode('forgot')}
              className="w-full min-h-11 text-center text-sm text-ice hover:text-ice/80 transition-colors mt-2"
            >
              Forgot your password?
            </button>
          </form>
        )}

        {mode === 'signin' && (
          <p className="mt-5 rounded-lg border border-white/[0.06] bg-muted/20 px-4 py-3 text-center text-sm text-muted-foreground">
            Don't have an account? Ask your direct manager for your team onboarding link.
          </p>
        )}

        {/* FORGOT PASSWORD */}
        {mode === 'forgot' && (
          <div className="space-y-4">
            {forgotSent ? (
              <div className="text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                  <CheckCircle className="w-6 h-6 text-primary" />
                </div>
                <p className="text-foreground font-medium">Check your email</p>
                <p className="text-muted-foreground text-sm">
                  If an account exists for <span className="font-medium text-foreground">{forgotEmail}</span>, we've sent a password reset link.
                </p>
                <button
                  onClick={() => { setMode('signin'); setForgotSent(false); setForgotEmail(''); }}
                  className="text-primary hover:text-primary/80 text-sm font-medium transition-colors"
                >
                  Back to sign in
                </button>
              </div>
            ) : (
              <form onSubmit={async (e) => {
                e.preventDefault();
                setIsLoading(true);
                setError('');
                const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail.trim(), {
                  redirectTo: `${window.location.origin}/reset-password`,
                });
                setIsLoading(false);
                if (error) {
                  setError(error.message);
                } else {
                  setForgotSent(true);
                }
              }} className="space-y-4">
                <p className="text-muted-foreground text-sm">
                  Enter your email address and we'll send you a link to reset your password.
                </p>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">Email address</label>
                  <input type="email" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} placeholder="you@example.com" className="input-field" required disabled={isLoading} />
                </div>
                <button type="submit" disabled={isLoading} className="btn-primary w-full min-h-12">
                  {isLoading ? (<><Loader2 className="w-4 h-4 animate-spin" /> Sending...</>) : "Send reset link"}
                </button>
                <button type="button" onClick={() => { setMode('signin'); setError(''); }} className="w-full min-h-11 text-center text-sm text-muted-foreground hover:text-foreground transition-colors">
                  Back to sign in
                </button>
              </form>
            )}
          </div>
        )}

      </main>

    </div>
  );
};

export default AuthPage;
