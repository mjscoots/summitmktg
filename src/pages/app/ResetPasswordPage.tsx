import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { setPageMeta } from "@/lib/pageMeta";
import { Button } from "@/components/ui/button";

const ResetPasswordPage = () => {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isRecovery, setIsRecovery] = useState(false);
  const [isInvite, setIsInvite] = useState(false);
  const [checked, setChecked] = useState(false);
  const codeExchange = useRef<ReturnType<typeof supabase.auth.exchangeCodeForSession> | null>(null);
  const recoveryEvent = useRef(false);

  useEffect(() => {
    setPageMeta({
      title: "Reset your password - Trinity Sales",
      description: "Choose a new password for your Trinity account.",
      path: "/reset-password",
    });
  }, []);

  useEffect(() => {
    let alive = true;
    const query = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const type = [hash.get('type'), query.get('type')].find(value => ['invite', 'recovery', 'signup', 'magiclink'].includes(value ?? ''));
    const invite = ['invite', 'signup', 'magiclink'].includes(type ?? '');
    const recovery = type === 'recovery';
    const code = query.get('code');
    setIsInvite(invite);
    setIsRecovery(invite || recovery);

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!alive || !session || (event !== 'PASSWORD_RECOVERY' && event !== 'SIGNED_IN')) return;
      if (event === 'PASSWORD_RECOVERY') recoveryEvent.current = true;
      setIsRecovery(true);
      setIsInvite(invite || (!recovery && !recoveryEvent.current));
      if (!code) setChecked(true);
    });

    void (async () => {
      try {
        if (code) {
          codeExchange.current ??= supabase.auth.exchangeCodeForSession(code);
          const { data, error } = await codeExchange.current;
          if ('redirectType' in data && data.redirectType === 'recovery') recoveryEvent.current = true;
          if (alive && !error && data.session) {
            setIsRecovery(true);
            setIsInvite(invite || (!recovery && !recoveryEvent.current));
          }
        }
        const { data: { user }, error } = await supabase.auth.getUser();
        if (alive && !error && user) {
          setIsRecovery(true);
          setIsInvite(invite || (!recovery && !recoveryEvent.current));
        }
      } catch { /* Keep the sign-in fallback when there is no usable session. */ }
      finally { if (alive) setChecked(true); }
    })();
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    setIsLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setIsLoading(false);
    if (error) {
      toast.error("Failed to reset password", { description: error.message });
    } else {
      toast.success("Password updated");
      navigate(isInvite ? "/app" : "/login", { replace: true });
    }
  };

  if (!checked) return null;

  if (!isRecovery) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="text-center max-w-md">
          <p className="text-muted-foreground mb-4">
            This page is used to set a new password after clicking a reset link in your email.
          </p>
          <Button onClick={() => navigate("/login")} className="btn-primary">
            Go to Sign In
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md animate-fade-in">
        <Button variant="ghost"
          onClick={() => navigate("/login")}
          className="flex items-center text-muted-foreground hover:text-foreground transition-colors mb-8"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Sign In
        </Button>

        <div className="text-center mb-6">
          <h1 className="text-2xl font-semibold text-foreground mb-2">{isInvite ? 'Set your password' : 'Set New Password'}</h1>
          <p className="text-muted-foreground text-sm">{isInvite ? 'Pick a password for your Trinity account. You will use it with your email to sign in.' : 'Enter your new password below.'}</p>
        </div>

        <form onSubmit={handleReset} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">New Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input-field"
              required
              minLength={6}
              disabled={isLoading}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">Confirm Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className="input-field"
              required
              minLength={6}
              disabled={isLoading}
            />
          </div>
          <Button type="submit" disabled={isLoading} className="btn-primary w-full mt-6">
            {isLoading ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Updating...</>
            ) : (
              isInvite ? "Set password" : "Update Password"
            )}
          </Button>
        </form>
      </div>
    </div>
  );
};

export default ResetPasswordPage;
