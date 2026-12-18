import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { Wordmark } from '@/components/brand/Wordmark';
import { MountainRange } from '@/components/brand/MountainRange';
import { Eye, EyeOff, Loader2, ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { CheckCircle } from "lucide-react";
import { RidgelineMark } from '@/components/brand/RidgelineMark';
import { setPageMeta } from '@/lib/pageMeta';
import { Button } from '@/components/ui/button';
import type { TablesUpdate } from '@/integrations/supabase/types';
import { InstallAppStep } from '@/components/shared/InstallAppStep';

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
  
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>(() =>
    searchParams.get('mode') === 'signup' || searchParams.has('ref') ? 'signup' : 'signin'
  );
  const [signupRef, setSignupRef] = useState(() => searchParams.get('ref')?.trim() || readSignupStorage(SIGNUP_REF_KEY));
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [codeStep, setCodeStep] = useState(false);
  const [code, setCode] = useState('');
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
    const ref = searchParams.get('ref')?.trim();
    if (ref) {
      setSignupRef(ref);
      try {
        sessionStorage.setItem(SIGNUP_REF_KEY, ref);
      } catch {
        setError('Your browser could not keep your referral link. Please allow session storage.');
      }
    }
    if (searchParams.get('mode') === 'signup' || searchParams.has('ref')) setMode('signup');
  }, [searchParams]);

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
          const updates: TablesUpdate<'profiles'> = {
            phone: typeof metadata.phone === 'string' ? metadata.phone : null,
            ...(ref ? { referred_by: ref, recruiter: ref, recruited_by_name: ref } : {}),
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

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setError('');
    if (!firstName.trim() || !lastName.trim() || !signupEmail.trim() || !phone.trim()) {
      setError('Enter your name, email and phone.');
      return;
    }
    if (signupPassword.length < 8) {
      setError('Use a password with at least 8 characters.');
      return;
    }
    setIsLoading(true);
    try {
      const requestId = readSignupStorage(SIGNUP_REQUEST_KEY) || crypto.randomUUID();
      sessionStorage.setItem(SIGNUP_REQUEST_KEY, requestId);
      if (signupRef) sessionStorage.setItem(SIGNUP_REF_KEY, signupRef);
      const { data, error: signupError } = await supabase.auth.signUp({
        email: signupEmail.trim(),
        password: signupPassword,
        options: {
          emailRedirectTo: `${window.location.origin}/login?mode=signup`,
          data: {
            first_name: firstName.trim(),
            last_name: lastName.trim(),
            full_name: `${firstName.trim()} ${lastName.trim()}`,
            phone: phone.trim(),
            self_signup_request: requestId,
            ...(signupRef ? { ref_code: signupRef, referred_by: signupRef } : {}),
          },
        },
      });
      if (signupError) throw signupError;
      // An address that already has an account comes back with no sign-in methods.
      if (!data.session && data.user?.identities?.length === 0) {
        throw new Error('That email already has an account. Sign in, or use Forgot your password.');
      }
      setSignupPassword('');
      if (data.session) setAwaitingAuthRedirect(true);
      else setCodeStep(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create your account. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setError('');
    setIsLoading(true);
    try {
      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email: signupEmail.trim(), token: code.trim(), type: 'email',
      });
      if (verifyError) throw verifyError;
      if (!data.session) throw new Error('Please request a new code and try again.');
      setAwaitingAuthRedirect(true);
    } catch (err) {
      setIsLoading(false);
      setError(err instanceof Error ? err.message : 'Could not verify your code. Please try again.');
    }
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
          <RidgelineMark size={42} className="mx-auto mb-3 text-primary" />
          <div className="mx-auto mb-5 flex w-full max-w-[280px] justify-center">
            <Wordmark variant="heroMono" height={84} />
          </div>
          <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-foreground mb-1">
            {mode === 'signup' ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="text-muted-foreground text-sm">
            {mode === 'signup' ? 'Sign your paperwork and get right in.' : 'Sign in to Trinity.'}
          </p>
        </div>

        {declinedReason && (
          <div className="mb-6 p-4 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
            Sorry, your logins are no longer valid. Please go back and repeat the sign-up process and your logins will be granted.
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
            <Button type="button" variant="outline" disabled={isLoading} onClick={() => { setError(''); setMode('signup'); }} className="w-full min-h-11">
              Create an account
            </Button>
            <button
              type="button"
              onClick={() => setMode('forgot')}
              className="w-full min-h-11 text-center text-sm text-ice hover:text-ice/80 transition-colors mt-2"
            >
              Forgot your password?
            </button>
          </form>
        )}

        {/* SIGN UP */}
        {mode === 'signup' && !profileSaveFailed && (
          codeStep ? (
            <form onSubmit={handleVerify} className="space-y-4">
              <p className="text-sm text-muted-foreground">Check your email to confirm your account. We emailed {signupEmail} a link. Open it on this device to finish. If your email shows a code instead, enter it below.</p>
              <div>
                <label htmlFor="signup-code" className="block text-sm font-medium text-foreground mb-2">Code from the email (only if it has one)</label>
                <input id="signup-code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" className="input-field" required disabled={isLoading} />
              </div>
              <Button type="submit" disabled={isLoading} className="w-full min-h-12">
                {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                Verify email
              </Button>
              <Button type="button" variant="ghost" disabled={isLoading} onClick={() => { setCodeStep(false); setCode(''); setError(''); }} className="w-full min-h-11">
                Change details or resend the email
              </Button>
            </form>
          ) : (
            <form onSubmit={handleSignup} className="space-y-4">
              <InstallAppStep banner />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="signup-first" className="block text-sm font-medium text-foreground mb-2">First name</label>
                  <input id="signup-first" value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" className="input-field" required disabled={isLoading} />
                </div>
                <div>
                  <label htmlFor="signup-last" className="block text-sm font-medium text-foreground mb-2">Last name</label>
                  <input id="signup-last" value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" className="input-field" required disabled={isLoading} />
                </div>
              </div>
              <div>
                <label htmlFor="signup-email" className="block text-sm font-medium text-foreground mb-2">Email</label>
                <input id="signup-email" type="email" value={signupEmail} onChange={(e) => setSignupEmail(e.target.value)} autoComplete="email" className="input-field" required disabled={isLoading} />
              </div>
              <div>
                <label htmlFor="signup-phone" className="block text-sm font-medium text-foreground mb-2">Phone</label>
                <input id="signup-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" className="input-field" required disabled={isLoading} />
              </div>
              <div>
                <label htmlFor="signup-password" className="block text-sm font-medium text-foreground mb-2">Password</label>
                <div className="relative">
                  <input id="signup-password" type={showSignupPassword ? 'text' : 'password'} value={signupPassword} onChange={(e) => setSignupPassword(e.target.value)} minLength={8} autoComplete="new-password" placeholder="At least 8 characters" className="input-field pr-12" required disabled={isLoading} />
                  <button type="button" aria-label={showSignupPassword ? 'Hide password' : 'Show password'} onClick={() => setShowSignupPassword(!showSignupPassword)} className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-muted-foreground hover:text-foreground transition-colors" disabled={isLoading}>
                    {showSignupPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>
              <Button type="submit" disabled={isLoading} className="w-full min-h-12">
                {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                Create account
              </Button>
              <Button type="button" variant="ghost" disabled={isLoading} onClick={() => { setMode('signin'); setError(''); }} className="w-full min-h-11">
                Back to sign in
              </Button>
            </form>
          )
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

        {mode === 'signin' && (
          <div className="mt-8 space-y-1.5 text-center text-xs text-muted-foreground">
            <p>Have an invite? Open your link.</p>
            <p>Need an account? <Link to="/apply/rookie" className="text-primary underline underline-offset-2">Request a seat</Link>, or ask your manager for an invite.</p>
          </div>
        )}
      </main>

    </div>
  );
};

export default AuthPage;
