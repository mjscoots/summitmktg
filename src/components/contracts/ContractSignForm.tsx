import { useState, type ReactNode } from 'react';
import { Loader2, LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { AgreementVersion } from '@/lib/entryChecks';
import { resetVisibleMembers } from '@/lib/contractVisibility';
import { Markdown } from '@/components/portal/Markdown';
import { Checkbox } from '@/components/ui/checkbox';
import { SignaturePad } from '@/components/contracts/SignaturePad';
import { LOCKED_ONBOARDING_STYLE } from '@/components/onboarding/AgreementGateStep';

interface ContractSignFormProps {
  version: AgreementVersion;
  /** Runs after the signed paperwork is saved. */
  onSigned: () => Promise<void> | void;
  disabled?: boolean;
  footer?: ReactNode;
}

/**
 * The one place paperwork is signed: read it, confirm the name, tick the box and draw a
 * signature. The signed PDF is built on the device and saved by submit-signed-contract.
 */
export function ContractSignForm({ version, onSigned, disabled = false, footer }: ContractSignFormProps) {
  const { user, profile } = useAuth();
  const [name, setName] = useState(profile?.full_name?.trim() ?? '');
  const [agreed, setAgreed] = useState(false);
  const [signature, setSignature] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trimmed = name.trim();
  const ready = agreed && trimmed.length >= 2 && Boolean(signature) && !disabled;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready || saving || !signature) return;
    setSaving(true);
    setError(null);
    try {
      const userAgent = navigator.userAgent.slice(0, 400);
      const { generateSignedContractPdf } = await import('@/lib/contractPdf');
      const pdf = generateSignedContractPdf({
        title: version.title,
        version: version.version,
        bodyMd: version.body_md,
        signerName: trimmed,
        signerEmail: profile?.email ?? user?.email ?? null,
        signedAtIso: new Date().toISOString(),
        signatureDataUrl: signature,
        userAgent,
      });
      const { data, error: invokeError } = await supabase.functions.invoke('submit-signed-contract', {
        body: {
          version_id: version.id,
          signer_name: trimmed,
          signature_png_base64: signature,
          pdf_base64: pdf.base64,
          user_agent: userAgent,
        },
      });
      if (invokeError) {
        const details = invokeError instanceof FunctionsHttpError ? await invokeError.context.text() : invokeError.message;
        console.error('submit-signed-contract failed:', details);
        throw invokeError;
      }
      if (!data?.ok) throw new Error('Signing was not confirmed');
      resetVisibleMembers();
      toast.success('Your paperwork is signed.');
      await onSigned();
    } catch {
      setError('Your paperwork did not save. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5 text-white" style={LOCKED_ONBOARDING_STYLE}>
      <div
        className="max-h-[46dvh] overflow-y-auto rounded-lg border border-white/[0.08] bg-[#161619] p-4 text-sm leading-relaxed text-white"
        tabIndex={0}
        aria-label={version.title}
      >
        {!version.body_md.trimStart().startsWith('# ') && (
          <h2 className="mb-3 text-base font-semibold text-white">{version.title}</h2>
        )}
        <Markdown source={version.body_md} />
      </div>

      <div>
        <label htmlFor="contract-full-name" className="mb-1.5 block text-sm font-medium text-white/80">Your full legal name</label>
        <input
          id="contract-full-name"
          autoComplete="name"
          autoCapitalize="words"
          maxLength={120}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="min-h-[48px] w-full rounded-lg border border-white/[0.08] bg-[#161619] px-3 text-base text-white focus:border-[#FF6A00] focus:outline-none disabled:opacity-60"
          required
          disabled={saving || disabled}
        />
      </div>

      <label htmlFor="contract-agree" className="flex min-h-[44px] cursor-pointer items-start gap-3 text-sm leading-snug text-white">
        <Checkbox
          id="contract-agree"
          checked={agreed}
          onCheckedChange={(value) => setAgreed(value === true)}
          disabled={saving || disabled}
          className="mt-0.5 !h-5 !w-5 !min-h-0 !min-w-0 shrink-0 rounded-[4px] border-white/40 data-[state=checked]:border-[#FF6A00] data-[state=checked]:bg-[#FF6A00] data-[state=checked]:text-[#0A0A0A]"
        />
        I have read and agree to this Independent Sales Representative Agreement
      </label>

      <div>
        <p className="mb-1.5 text-sm font-medium text-white/80">Your signature</p>
        <SignaturePad onChange={setSignature} disabled={saving || disabled} />
      </div>

      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}

      <button
        type="submit"
        disabled={!ready || saving}
        className="flex min-h-[52px] w-full items-center justify-center rounded-lg bg-[#FF6A00] px-4 text-base font-semibold text-[#0A0A0A] transition hover:brightness-95 disabled:opacity-50"
      >
        {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {saving ? 'Saving your signed copy' : 'Sign and continue'}
      </button>
      {footer}
    </form>
  );
}

/** The full-screen frame around the gate: nothing else in the app is reachable, but Sign out always is. */
export function ContractGateScreen({ eyebrow, title, intro, children }: { eyebrow?: string; title: string; intro?: string; children: ReactNode }) {
  const { signOut } = useAuth();
  return (
    <div className="fixed inset-0 z-[120] overflow-y-auto overscroll-contain bg-[#0A0A0A] text-white" style={LOCKED_ONBOARDING_STYLE}>
      <div
        className="mx-auto w-full max-w-2xl px-4 pb-10"
        style={{ paddingTop: 'max(1rem, env(safe-area-inset-top, 0px))', paddingBottom: 'max(2.5rem, env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {eyebrow && <p className="text-xs font-semibold uppercase tracking-wider text-[#FF6A00]">{eyebrow}</p>}
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h1>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-white/55 transition hover:text-white"
          >
            <LogOut className="h-4 w-4" aria-hidden />
            Sign out
          </button>
        </div>
        {intro && <p className="mt-2 text-sm text-white/60">{intro}</p>}
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}
