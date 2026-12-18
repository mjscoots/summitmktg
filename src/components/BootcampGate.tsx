import { ReactNode, useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useBootcamp } from '@/hooks/useBootcamp';
import { useAuth } from '@/hooks/useAuth';
import { ProfileCompletionGate } from '@/components/ProfileCompletionGate';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useRecruitGate } from '@/hooks/useRecruitGate';
import { useAgreementGate } from '@/hooks/useAgreementGate';
import { usesNewRepFlow } from '@/lib/onboardingAgreement';

interface BootcampGateProps {
  children: ReactNode;
}

/**
 * Wraps protected app routes to enforce:
 * 1. Rejected users get signed out immediately
 * 2. Summer Checklist completion for rookies
 * 3. Admin approval AFTER checklist completion
 * 4. Active paperwork acceptance for reps
 * Managers/admins bypass checklist and approval automatically.
 */
export function BootcampGate({ children }: BootcampGateProps) {
  const { isLocked, isLoading, isBypassed, progress } = useBootcamp();
  const { profile, session, signOut, isLoading: authLoading, role, refreshProfile, user, realRole, isViewingAs } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const recruitGate = useRecruitGate();
  const agreementGate = useAgreementGate();
  const rosterInvited = session?.user.app_metadata?.roster_invited === true;
  const [isMarkingApprovalRequired, setIsMarkingApprovalRequired] = useState(false);
  const approvalInitAttemptedRef = useRef(false);

  // Step 0: If user was rejected, sign them out and redirect to homepage
  useEffect(() => {
    if (!isLoading && profile?.status === 'rejected') {
      signOut().then(() => {
        navigate('/login?reason=declined', { replace: true });
      });
    }
  }, [isLoading, profile?.status, signOut, navigate]);

  // Imported placeholder reps use approved = null until they actually log in.
  // On first rookie session, switch to approved = false so normal approval flow applies.
  useEffect(() => {
    if (isLoading || authLoading || rosterInvited || !profile || role !== 'rookie' || profile.approved !== null || approvalInitAttemptedRef.current) {
      return;
    }

    approvalInitAttemptedRef.current = true;
    let cancelled = false;

    const markApprovalRequired = async () => {
      setIsMarkingApprovalRequired(true);

      const { error } = await supabase
        .from('profiles')
        .update({ approved: false })
        .eq('user_id', profile.user_id);

      if (error) {
        console.error('Failed to initialize approval state for rookie:', error);
      } else {
        await refreshProfile();
      }

      if (!cancelled) {
        setIsMarkingApprovalRequired(false);
      }
    };

    markApprovalRequired();

    return () => {
      cancelled = true;
    };
  }, [isLoading, authLoading, rosterInvited, profile, role, refreshProfile]);

  // Don't gate Summer Checklist routes themselves
  if (location.pathname.startsWith('/bootcamp') || location.pathname.startsWith('/summer-checklist')) {
    return <>{children}</>;
  }

  // Pass 119 - the day-one watch course owns the whole app for a new recruit.
  if (location.pathname.startsWith('/recruit-course')) {
    return <>{children}</>;
  }

  if (isLoading || authLoading || isMarkingApprovalRequired || profile?.status === 'rejected' || recruitGate.isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // A locked recruit sees the first path and nothing else, until it is finished.
  if (recruitGate.locked && !progress?.bootcamp_completed) {
    return <Navigate to="/recruit-course" replace />;
  }

  // Require admin approval (only for rookies)
  if (role === 'rookie' && !isBypassed && !rosterInvited && profile && profile.approved === false) {
    return <Navigate to="/pending-approval" replace />;
  }

  // New reps sign in FirstAccessEntryGate, so they never get this second paperwork stop.
  if (agreementGate.required && !usesNewRepFlow(user?.created_at, realRole, isViewingAs) && location.pathname !== '/app/agreement') {
    return <Navigate to="/app/agreement" replace />;
  }

  // Optional setup never blocks an app page, including while paperwork loads.
  return <ProfileCompletionGate>{children}</ProfileCompletionGate>;
}

/**
 * The Summer Checklist page stays as the full list. Rookies are no longer
 * redirected to it: their first week now shows as a card on Pest Home.
 */
export function PestChecklistGate({ children }: BootcampGateProps) {
  return <>{children}</>;
}
