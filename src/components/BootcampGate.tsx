import { ReactNode, useEffect } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useBootcamp } from '@/hooks/useBootcamp';
import { useAuth } from '@/hooks/useAuth';
import { ProfileCompletionGate } from '@/components/ProfileCompletionGate';
import { SelectManagerPrompt } from '@/components/onboarding/SelectManagerPrompt';
import { Loader2 } from 'lucide-react';
import { useRecruitGate } from '@/hooks/useRecruitGate';
import { useAgreementGate } from '@/hooks/useAgreementGate';
import { usesNewRepFlow } from '@/lib/onboardingAgreement';

interface BootcampGateProps {
  children: ReactNode;
}

/**
 * Wraps protected app routes to enforce:
 * 1. Rejected users get signed out immediately
 * 2. The first path for new recruits
 * 3. Active paperwork acceptance for reps
 * Managers/admins bypass the checklist automatically.
 */
export function BootcampGate({ children }: BootcampGateProps) {
  const { isLoading, progress } = useBootcamp();
  const { profile, signOut, isLoading: authLoading, user, realRole, isViewingAs } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const recruitGate = useRecruitGate();
  const agreementGate = useAgreementGate();

  // Step 0: If user was rejected, sign them out and redirect to homepage
  useEffect(() => {
    if (!isLoading && profile?.status === 'rejected') {
      signOut().then(() => {
        navigate('/login?reason=declined', { replace: true });
      });
    }
  }, [isLoading, profile?.status, signOut, navigate]);

  if (isLoading || authLoading || profile?.status === 'rejected' || recruitGate.isLoading || agreementGate.isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // New reps sign in FirstAccessEntryGate, so they never get this second paperwork stop.
  if (agreementGate.required && !usesNewRepFlow(user?.created_at, realRole, isViewingAs) && location.pathname !== '/app/agreement') {
    return <Navigate to="/app/agreement" replace />;
  }

  // Don't gate Summer Checklist routes themselves
  if (location.pathname.startsWith('/bootcamp') || location.pathname.startsWith('/summer-checklist')) {
    return <>{children}</>;
  }

  // Pass 119 - the day-one watch course owns the whole app for a new recruit.
  if (location.pathname.startsWith('/recruit-course')) {
    return <>{children}</>;
  }

  // A locked recruit sees the first path and nothing else, until it is finished.
  if (recruitGate.locked && !progress?.bootcamp_completed) {
    return <Navigate to="/recruit-course" replace />;
  }

  // Optional setup and manager selection never block an app page.
  return (
    <ProfileCompletionGate>
      {children}
      <SelectManagerPrompt />
    </ProfileCompletionGate>
  );
}

/**
 * The Summer Checklist page stays as the full list. Rookies are no longer
 * redirected to it: their first week now shows as a card on Pest Home.
 */
export function PestChecklistGate({ children }: BootcampGateProps) {
  return <>{children}</>;
}
