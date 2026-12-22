import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAgreementGate } from '@/hooks/useAgreementGate';
import { useAuth } from '@/hooks/useAuth';
import { skipAgreement } from '@/lib/onboardingAgreement';
import { AppLayout } from '@/components/layout/AppLayout';
import { Markdown } from '@/components/portal/Markdown';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function AgreementPage() {
  const gate = useAgreementGate();
  const { user, isViewingAs } = useAuth();
  const navigate = useNavigate();
  const [agreed, setAgreed] = useState(false);
  const [typedName, setTypedName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAgreed(false);
    setTypedName('');
  }, [gate.version?.id]);

  async function accept(event: React.FormEvent) {
    event.preventDefault();
    if (!user || !gate.version || !agreed || !typedName.trim() || saving || isViewingAs) return;
    setSaving(true);
    try {
      const { error } = await (supabase as any).from('rep_agreement_acceptances').insert({
        version_id: gate.version.id,
        typed_name: typedName.trim(),
        user_agent: navigator.userAgent.slice(0, 400),
      });
      if (error && error.code !== '23505') throw error;
      await gate.refresh();
      navigate('/app', { replace: true });
    } catch {
      toast.error('Your paperwork did not save. Please try again.');
      await gate.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppLayout>
      <main className="mx-auto max-w-3xl space-y-6 px-5 py-8">
        {gate.isLoading ? <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Loading paperwork" /> : gate.error ? (
          <div className="space-y-4"><p>{gate.error}</p><Button onClick={() => void gate.refresh()}>Try again</Button></div>
        ) : !gate.version ? (
          <div className="space-y-4"><h1 className="text-2xl font-semibold">Nothing to sign right now.</h1><Button asChild><Link to="/app">Back to Home</Link></Button></div>
        ) : (
          <div key={gate.version.id} className="space-y-6">
            <h1 className="text-2xl font-semibold">{gate.version.title}</h1>
            <Markdown source={gate.version.body_md} />
            {gate.accepted ? <Button asChild><Link to="/app">Back to Home</Link></Button> : (
              <form onSubmit={accept} className="space-y-4 border-t border-border pt-6">
                <div className="flex items-center gap-3">
                  <Checkbox id="agreement-read" checked={agreed} onCheckedChange={value => setAgreed(value === true)} disabled={saving || isViewingAs} />
                  <Label htmlFor="agreement-read">I have read and agree</Label>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="agreement-name">Type your full name</Label>
                  <Input id="agreement-name" autoComplete="name" value={typedName} onChange={event => setTypedName(event.target.value)} required disabled={saving || isViewingAs} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" className="min-h-11" disabled={!agreed || !typedName.trim() || saving || isViewingAs}>
                    {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Accept
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11"
                    disabled={saving}
                    onClick={() => {
                      skipAgreement(user?.id, gate.version?.id);
                      navigate('/app', { replace: true });
                    }}
                  >
                    Skip for now
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </main>
    </AppLayout>
  );
}