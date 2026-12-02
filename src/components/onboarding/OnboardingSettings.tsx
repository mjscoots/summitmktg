import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const FIELDS = [
  { key: 'onboarding_welcome_video_url', label: 'Welcome video URL' },
  { key: 'onboarding_whatsapp_link', label: 'Team WhatsApp invite link' },
] as const;

export function OnboardingSettings() {
  const { realRole, isViewingAs } = useAuth();
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const owner = realRole === 'owner' && !isViewingAs;

  useEffect(() => {
    if (!owner) return;
    let alive = true;
    supabase.from('app_settings').select('key, value').in('key', FIELDS.map(field => field.key)).then(({ data, error }) => {
      if (!alive) return;
      setFailed(Boolean(error));
      setValues(Object.fromEntries((data ?? []).map(row => [row.key, row.value ?? ''])));
      setLoading(false);
    });
    return () => { alive = false; };
  }, [owner]);

  async function save() {
    if (!owner || loading || failed || saving) return;
    for (const field of FIELDS) {
      const value = values[field.key]?.trim();
      if (!value) continue;
      try {
        const url = new URL(value);
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error();
      } catch {
        toast.error(`Add a valid web link for ${field.label.toLowerCase()}.`);
        return;
      }
    }
    setSaving(true);
    try {
      const { error } = await supabase.from('app_settings').upsert(
        FIELDS.map(field => ({ key: field.key, value: values[field.key]?.trim() ?? '' })),
        { onConflict: 'key' },
      );
      if (error) throw error;
      toast.success('Onboarding links saved');
    } catch {
      toast.error('Could not save the onboarding links.');
    } finally { setSaving(false); }
  }

  if (!owner) return null;
  return (
    <section className="space-y-4 rounded-lg border border-border bg-card p-4">
      <h3 className="text-sm font-bold">Onboarding</h3>
      {failed && <p className="text-sm text-muted-foreground">Could not load the onboarding links. Refresh to try again.</p>}
      {FIELDS.map(field => (
        <div key={field.key} className="space-y-2">
          <Label htmlFor={field.key}>{field.label}</Label>
          <Input id={field.key} type="url" value={values[field.key] ?? ''} onChange={event => setValues(current => ({ ...current, [field.key]: event.target.value }))} disabled={loading || failed || saving} />
        </div>
      ))}
      <Button onClick={() => void save()} disabled={loading || failed || saving}>
        {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save
      </Button>
    </section>
  );
}