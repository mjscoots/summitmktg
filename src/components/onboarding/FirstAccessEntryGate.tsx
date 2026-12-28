import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useAgreementGate } from '@/hooks/useAgreementGate';
import { isPaperworkExempt, usesNewRepFlow } from '@/lib/onboardingAgreement';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { RepInfoStep } from '@/components/onboarding/RepInfoStep';
import { ContractGateScreen, ContractSignForm } from '@/components/contracts/ContractSignForm';
import {
  LOCKED_ONBOARDING_CLASS,
  LOCKED_ONBOARDING_HANDLERS,
  LOCKED_ONBOARDING_STYLE,
} from '@/components/onboarding/AgreementGateStep';

/**
 * Owner rule, Dec 28 2026: everyone except the owner signs the active paperwork before any
 * other screen, with no skip and no account-age cutoff. New reps confirm their info first.
 * Sign out is always on screen, and a View-as preview is never gated.
 */
export function FirstAccessEntryGate({ children }: { children: ReactNode }) {
  const { user, realRole, isViewingAs, refreshProfile } = useAuth();
  const gate = useAgreementGate();
  const navigate = useNavigate();
  const [step, setStep] = useState<'info' | 'paperwork'>('info');

  if (isPaperworkExempt(realRole) || isViewingAs) return <>{children}</>;

  if (gate.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0A0A0A]">
        <Loader2 className="h-8 w-8 animate-spin text-[#FF6A00]" aria-label="Loading" />
      </div>
    );
  }

  // The paperwork could not be read: nobody gets in unsigned on a failed check, but they can retry or leave.
  if (gate.error) {
    return (
      <ContractGateScreen title="Sign your contract" intro={gate.error}>
        <button
          type="button"
          onClick={() => void gate.refresh()}
          className="flex min-h-[52px] w-full items-center justify-center rounded-lg bg-[#FF6A00] px-4 text-base font-semibold text-[#0A0A0A] transition hover:brightness-95"
        >
          Try again
        </button>
      </ContractGateScreen>
    );
  }

  const version = gate.version;
  if (!gate.required || !version) return <>{children}</>;

  const newRep = usesNewRepFlow(user?.created_at, realRole, isViewingAs);

  if (newRep && step === 'info') {
    return (
      <div className="min-h-screen bg-[#0A0A0A]">
        <Dialog open>
          <DialogContent
            className={`${LOCKED_ONBOARDING_CLASS} max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto rounded-lg p-5`}
            style={LOCKED_ONBOARDING_STYLE}
            {...LOCKED_ONBOARDING_HANDLERS}
          >
            <RepInfoStep onContinue={() => setStep('paperwork')} />
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  async function signed() {
    await gate.refresh();
    await refreshProfile();
    navigate('/app', { replace: true });
  }

  return (
    <ContractGateScreen
      eyebrow={newRep ? 'Step 2 of 2' : 'Required'}
      title="Sign your contract"
      intro="Read your paperwork, confirm your name and sign below. You need to sign before you can use the app."
    >
      <ContractSignForm
        key={version.id}
        version={version}
        onSigned={signed}
        footer={newRep ? (
          <button
            type="button"
            onClick={() => setStep('info')}
            className="min-h-[44px] w-full rounded-lg text-sm font-medium text-white/60 transition hover:text-white"
          >
            Back to your info
          </button>
        ) : undefined}
      />
    </ContractGateScreen>
  );
}
