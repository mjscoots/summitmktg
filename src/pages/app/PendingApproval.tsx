import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Clock, LogOut, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { setPageMeta } from "@/lib/pageMeta";
import { FirstAccessEntryGate } from "@/components/onboarding/FirstAccessEntryGate";

const PendingApproval = () => {
  const navigate = useNavigate();
  const { isAuthenticated, profile, signOut, isLoading, role, user } = useAuth();
  const [isDeleting, setIsDeleting] = useState(false);
  const [liveApproved, setLiveApproved] = useState(false);

  useEffect(() => {
    setPageMeta({
      title: "Pending approval - Trinity Sales",
      description: "Your Trinity account is waiting for approval.",
      path: "/pending-approval",
    });
  }, []);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate("/login", { replace: true });
    }
    // Non-rookies should never be stuck on this page
    if (!isLoading && (role !== 'rookie' || profile?.approved)) {
      navigate("/app", { replace: true });
    }
  }, [isLoading, isAuthenticated, profile, role, navigate]);

  // Live approval status - poll so the page reflects reality without a reload
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;

    const check = async () => {
      const { data } = await supabase
        .from('profiles')
        .select('approved')
        .eq('user_id', user.id)
        .maybeSingle();
      if (!cancelled && data?.approved) setLiveApproved(true);
    };

    check();
    const timer = setInterval(check, 20000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [user?.id]);


  const handleSignOut = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  const handleDeleteMyAccount = async () => {
    if (!window.confirm("Delete your account permanently and sign up again?")) return;
    setIsDeleting(true);
    try {
      const { error } = await supabase.functions.invoke("self-delete-account");
      if (error) throw error;
      await signOut();
      toast.success("Account deleted. You can re-sign up now.");
      navigate("/login", { replace: true });
    } catch (err) {
      console.error(err);
      toast.error("Could not delete account right now.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <FirstAccessEntryGate>
    <div className="min-h-screen bg-background flex items-center justify-center px-6">
      <div className="text-center max-w-md">
        <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
          <Clock className="w-8 h-8 text-primary" />
        </div>
        <h1 className="text-2xl font-bold text-foreground mb-3">Awaiting Approval</h1>
        <p className="text-muted-foreground mb-2">
          Once your paperwork is signed, your account is waiting for approval to unlock full access.
        </p>
        <p className="text-muted-foreground text-sm mb-8">
          Keep this page open. It checks your status every 20 seconds and tells you when you are approved.
        </p>
        {liveApproved && (
          <div className="mb-8 rounded-2xl border border-primary/40 bg-primary/10 p-4">
            <p className="text-sm font-semibold text-foreground">You're approved.</p>
            <button
              onClick={() => window.location.assign('/app')}
              className="mt-3 min-h-10 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              Enter the app
            </button>
          </div>
        )}
        <button
          onClick={handleSignOut}
          className="flex items-center gap-2 mx-auto text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
        <button
          onClick={handleDeleteMyAccount}
          disabled={isDeleting}
          className="flex items-center gap-2 mx-auto mt-3 text-sm text-destructive hover:text-destructive/80 transition-colors disabled:opacity-60"
        >
          <Trash2 className="w-4 h-4" />
          {isDeleting ? 'Deleting...' : 'Delete Account & Re-sign Up'}
        </button>
      </div>
    </div>
    </FirstAccessEntryGate>
  );
};

export default PendingApproval;
