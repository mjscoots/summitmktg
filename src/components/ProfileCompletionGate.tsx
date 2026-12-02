import { ReactNode } from 'react';

interface ProfileCompletionGateProps {
  children: ReactNode;
}

/** Profile setup is optional and belongs only to the home onboarding overlay. */
export function ProfileCompletionGate({ children }: ProfileCompletionGateProps) {
  return <>{children}</>;
}

export default ProfileCompletionGate;
