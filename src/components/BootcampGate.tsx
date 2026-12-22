import { ReactNode, useEffect } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useBootcamp } from '@/hooks/useBootcamp';
import { useAuth } from '@/hooks/useAuth';
import { ProfileCompletionGate } from '@/components/ProfileCompletionGate';
import { SelectManagerPrompt } from '@/components/onboarding/SelectManagerPrompt';
import { LoadingScreen } from '@/components/brand/LoadingScreen';
import { useRecruitGate } from '@/hooks/useRecruitGate';

interface BootcampGateProps {
  children: ReactNode;
}

/**
 * Wraps protected app routes to enforce:
 * 1. Rejected users get signed out immediately
 * 2. Name, phone and profile photo for everyone except the owner
 * 3. The first path for new recruits
 * Paperwork is optional: nobody is sent to /app/agreement from here.
 * Managers/admins bypass the checklist automatically.
 */
export function BootcampGate({ children }: BootcampGateProps) {
  const { isLoading, progress } = useBootcamp();
  const { profile, signOut, isLoading: authLoading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const recruitGate = useRecruitGate();

  // Step 0: If user was rejected, sign them out and redirect to homepage
  useEffect(() => {
    if (!isLoading && profile?.status === 'rejected') {
      signOut().then(() => {
        navigate('/login?reason=declined', { replace: true });
      });
    }
  }, [isLoading, profile?.status, signOut, navigate]);

  if (isLoading || authLoading || profile?.status === 'rejected' || recruitGate.isLoading) {
    return <LoadingScreen />;
  }

  // Don't gate Summer Checklist routes themselves
  if (location.pathname.startsWith('/bootcamp') || location.pathname.startsWith('/summer-checklist')) {
    return <ProfileCompletionGate>{children}</ProfileCompletionGate>;
  }

  // Pass 119 - the day-one watch course owns the whole app for a new recruit.
  if (location.pathname.startsWith('/recruit-course')) {
    return <ProfileCompletionGate>{children}</ProfileCompletionGate>;
  }

  // A locked recruit sees the first path and nothing else, until it is finished.
  if (recruitGate.locked && !progress?.bootcamp_completed) {
    return <Navigate to="/recruit-course" replace />;
  }

  // The profile basics block every page; manager selection never does.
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
