import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const INPUT_CLASS =
  'min-h-[48px] w-full rounded-lg border border-white/10 bg-[#161616] px-3 text-base text-white placeholder:text-white/40 focus:border-[#FF6A00] focus:outline-none disabled:opacity-60';
const LABEL_CLASS = 'mb-1.5 block text-sm font-medium text-white/80';

function splitName(fullName?: string | null): [string, string] {
  const parts = (fullName ?? '').trim().split(/\s+/).filter(Boolean);
  return [parts[0] ?? '', parts.slice(1).join(' ')];
}

/** Step 1 of the first-access gate: the rep confirms their details before paperwork. */
export function RepInfoStep({ onContinue }: { onContinue: () => void }) {
  const { user, profile, refreshProfile } = useAuth();
  const [initialFirst, initialLast] = splitName(profile?.full_name);
  const [firstName, setFirstName] = useState(initialFirst);
  const [lastName, setLastName] = useState(initialLast);
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [email, setEmail] = useState(profile?.email || user?.email || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!user || saving) return;
    const first = firstName.trim();
    const last = lastName.trim();
    const cleanPhone = phone.trim();
    const cleanEmail = email.trim();
    if (!first || !last || !cleanPhone || !cleanEmail) {
      setError('Fill in your first name, last name, phone number and email.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { error: saveError } = await supabase
        .from('profiles')
        .update({ full_name: `${first} ${last}`, phone: cleanPhone, email: cleanEmail })
        .eq('user_id', user.id);
      if (saveError) throw saveError;
      await refreshProfile();
      onContinue();
    } catch {
      setError('Your info did not save. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate={false}>
      <DialogHeader className="space-y-1.5 text-left">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#FF6A00]">Step 1 of 2</p>
        <DialogTitle className="text-xl text-white">Your info</DialogTitle>
        <DialogDescription className="text-white/60">
          Confirm your details before reviewing your paperwork.
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="rep-info-first" className={LABEL_CLASS}>First name</label>
          <input id="rep-info-first" autoComplete="given-name" autoCapitalize="words" value={firstName} onChange={e => setFirstName(e.target.value)} className={INPUT_CLASS} required disabled={saving} />
        </div>
        <div>
          <label htmlFor="rep-info-last" className={LABEL_CLASS}>Last name</label>
          <input id="rep-info-last" autoComplete="family-name" autoCapitalize="words" value={lastName} onChange={e => setLastName(e.target.value)} className={INPUT_CLASS} required disabled={saving} />
        </div>
        <div>
          <label htmlFor="rep-info-phone" className={LABEL_CLASS}>Phone number</label>
          <input id="rep-info-phone" type="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} className={INPUT_CLASS} required disabled={saving} />
        </div>
        <div>
          <label htmlFor="rep-info-email" className={LABEL_CLASS}>Email</label>
          <input id="rep-info-email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={e => setEmail(e.target.value)} className={INPUT_CLASS} required disabled={saving} />
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}

      <button
        type="submit"
        disabled={saving}
        className="flex min-h-[52px] w-full items-center justify-center rounded-lg bg-[#FF6A00] px-4 text-base font-semibold text-[#0A0A0A] transition hover:brightness-95 disabled:opacity-60"
      >
        {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Continue to paperwork
      </button>
    </form>
  );
}
