import { useState, type CSSProperties } from 'react';
import { Loader2 } from 'lucide-react';
import { Markdown } from '@/components/portal/Markdown';
import { Checkbox } from '@/components/ui/checkbox';
import { DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export const LOCKED_ONBOARDING_CLASS =
  'z-[120] border-white/10 bg-[#0F0F0F] text-white [&>button.absolute]:hidden';

/** Dark tokens scoped to the locked dialog, so shared pieces inside it match in any appearance setting. */
export const LOCKED_ONBOARDING_STYLE = {
  '--background': '0 0% 6%',
  '--foreground': '0 0% 100%',
  '--card': '0 0% 9%',
  '--card-foreground': '0 0% 100%',
  '--muted': '0 0% 14%',
  '--muted-foreground': '0 0% 65%',
  '--border': '0 0% 16%',
  '--input': '0 0% 20%',
  '--primary': '25 100% 50%',
  '--primary-foreground': '0 0% 4%',
  '--ring': '25 100% 50%',
} as CSSProperties;

const block = (event: { preventDefault: () => void }) => event.preventDefault();
export const LOCKED_ONBOARDING_HANDLERS = {
  onPointerDownOutside: block,
  onInteractOutside: block,
  onEscapeKeyDown: block,
};

interface AgreementGateStepProps {
  title: string;
  bodyMd: string;
  onSign: (typedName: string) => Promise<void>;
  onBack?: () => void;
  /** Signing never blocks the app: this lets the rep through without signing. */
  onSkip?: () => void;
}

/** Step 2 of the first-access gate: the rep reads the active paperwork and signs it, or skips it for now. */
export function AgreementGateStep({ title, bodyMd, onSign, onBack, onSkip }: AgreementGateStepProps) {
  const [agreed, setAgreed] = useState(false);
  const [typedName, setTypedName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = agreed && Boolean(typedName.trim());

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!ready || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSign(typedName.trim());
    } catch {
      setError('Your paperwork did not save. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <DialogHeader className="space-y-1.5 text-left">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#FF6A00]">Step 2 of 2</p>
        <DialogTitle className="text-xl text-white">Your paperwork</DialogTitle>
        <DialogDescription className="text-white/60">
          Read your paperwork below, then sign. You can also skip this for now.
        </DialogDescription>
      </DialogHeader>

      <div
        className="max-h-[45dvh] overflow-y-auto rounded-lg border border-white/10 bg-[#161616] p-4 text-sm leading-relaxed text-white"
        tabIndex={0}
        aria-label={title}
      >
        {!bodyMd.trimStart().startsWith('# ') && (
          <h3 className="mb-3 text-base font-semibold text-white">{title}</h3>
        )}
        <Markdown source={bodyMd} />
      </div>

      <label htmlFor="gate-agreement-read" className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm text-white">
        <Checkbox
          id="gate-agreement-read"
          checked={agreed}
          onCheckedChange={value => setAgreed(value === true)}
          disabled={saving}
          className="!h-5 !w-5 !min-h-0 !min-w-0 shrink-0 rounded-[4px] border-white/40 data-[state=checked]:border-[#FF6A00] data-[state=checked]:bg-[#FF6A00] data-[state=checked]:text-[#0A0A0A]"
        />
        I have read and agree
      </label>

      <div>
        <label htmlFor="gate-agreement-name" className="mb-1.5 block text-sm font-medium text-white/80">Type your full name</label>
        <input
          id="gate-agreement-name"
          autoComplete="name"
          autoCapitalize="words"
          value={typedName}
          onChange={e => setTypedName(e.target.value)}
          className="min-h-[48px] w-full rounded-lg border border-white/10 bg-[#161616] px-3 text-base text-white focus:border-[#FF6A00] focus:outline-none disabled:opacity-60"
          required
          disabled={saving}
        />
      </div>

      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}

      <div className="space-y-2">
        <button
          type="submit"
          disabled={!ready || saving}
          className="flex min-h-[52px] w-full items-center justify-center rounded-lg bg-[#FF6A00] px-4 text-base font-semibold text-[#0A0A0A] transition hover:brightness-95 disabled:opacity-50"
        >
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Sign &amp; continue
        </button>
        {onSkip && (
          <button
            type="button"
            onClick={onSkip}
            disabled={saving}
            className="min-h-[48px] w-full rounded-lg border border-white/15 text-sm font-semibold text-white transition hover:bg-white/5 disabled:opacity-50"
          >
            Skip for now
          </button>
        )}
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            disabled={saving}
            className="min-h-[44px] w-full rounded-lg text-sm font-medium text-white/60 transition hover:text-white disabled:opacity-50"
          >
            Back to your info
          </button>
        )}
      </div>
    </form>
  );
}
