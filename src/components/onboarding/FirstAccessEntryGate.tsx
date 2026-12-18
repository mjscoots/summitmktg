import { useState, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useAgreementGate } from '@/hooks/useAgreementGate';
import { usesNewRepFlow } from '@/lib/onboardingAgreement';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { RepInfoStep } from '@/components/onboarding/RepInfoStep';
import {
  AgreementGateStep,
  LOCKED_ONBOARDING_CLASS,
  LOCKED_ONBOARDING_HANDLERS,
  LOCKED_ONBOARDING_STYLE,
} from '@/components/onboarding/AgreementGateStep';

/**
 * New reps confirm their info, then sign the active paperwork, before any
 * other gate or the approval wait screen. Everyone else passes straight through.
 */
export function FirstAccessEntryGate({ children }: { children: ReactNode }) {
  const { user, realRole, isViewingAs, refreshProfile } = useAuth();
  const gate = useAgreementGate();
  const [step, setStep] = useState<'info' | 'paperwork'>('info');
  const eligible = usesNewRepFlow(user?.created_at, realRole, isViewingAs);

  if (!eligible) return <>{children}</>;

  if (gate.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-label="Loading" />
      </div>
    );
  }

  const version = gate.version;
  const active = !gate.error && Boolean(version) && !gate.accepted;
  if (!active || !version) return <>{children}</>;

  async function sign(typedName: string) {
    const { error } = await (supabase as any).from('rep_agreement_acceptances').insert({
      version_id: version.id,
      typed_name: typedName,
      user_agent: navigator.userAgent.slice(0, 400),
    });
    if (error && error.code !== '23505') throw error;
    await gate.refresh();
    // A manager signup link becomes a manager account at this moment, so reload the role.
    await refreshProfile();
  }

  return (
    <div className="min-h-screen bg-[#0A0A0A]">
      <Dialog open>
        <DialogContent
          className={`${LOCKED_ONBOARDING_CLASS} max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto rounded-lg p-5`}
          style={LOCKED_ONBOARDING_STYLE}
          {...LOCKED_ONBOARDING_HANDLERS}
        >
          {step === 'info' ? (
            <RepInfoStep onContinue={() => setStep('paperwork')} />
          ) : (
            <AgreementGateStep
              key={version.id}
              title={version.title}
              bodyMd={version.body_md}
              onBack={() => setStep('info')}
              onSign={sign}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
