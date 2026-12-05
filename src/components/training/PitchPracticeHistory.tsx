import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Loader2, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LoadingList } from '@/components/shared/LoadingList';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

interface AttemptRow {
  id: string;
  user_id: string;
  storage_path: string;
  media_kind: string;
  score: number | null;
  passed: boolean;
  created_at: string;
  pitch_steps: { title: string } | { title: string }[] | null;
}

export function PitchPracticeHistory({ userId }: { userId?: string }) {
    const { user } = useAuth();
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [isLoading, setIsLoading] = useState(true);
  const [signingId, setSigningId] = useState<string | null>(null);
  const [playback, setPlayback] = useState<{ id: string; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    const load = async () => {
      setIsLoading(true);
      let query = supabase
        .from('pitch_step_attempts')
        .select('id, user_id, storage_path, media_kind, score, passed, created_at, pitch_steps(title)')
        .order('created_at', { ascending: false })
        .limit(100);
      if (userId) query = query.eq('user_id', userId);
      const { data, error: loadError } = await query;
      if (!active) return;
      if (loadError) {
        setError('Pitch practice attempts could not load.');
        setAttempts([]);
        setIsLoading(false);
        return;
        }
      const rows = (data ?? []) as unknown as AttemptRow[];
      setAttempts(rows);
      const ids = [...new Set(rows.map((row) => row.user_id))];
      if (ids.length) {
        const { data: profiles } = await supabase.from('profiles').select('user_id, full_name').in('user_id', ids);
        if (active) setNames(new Map((profiles ?? []).map((profile) => [profile.user_id, profile.full_name])));
      }
      if (active) setIsLoading(false);
    };
    void load();
    return () => {
      active = false;
    };
  }, [user?.id, userId]);

  const play = async (attempt: AttemptRow) => {
    setSigningId(attempt.id);
    setError(null);
    const { data, error: signError } = await supabase.storage
      .from('pitch-practice')
      .createSignedUrl(attempt.storage_path, 3600);
    setSigningId(null);
    if (signError || !data?.signedUrl) {
      setError('This recording could not be opened.');
      return;
    }
    setPlayback({ id: attempt.id, url: data.signedUrl });
  };

  if (isLoading) return <LoadingList rows={3} />;
  if (!attempts.length) return <p className="rounded-[var(--radius)] border border-dashed border-border p-5 text-sm text-muted-foreground">No pitch practice attempts yet.</p>;

  return (
    <div className="space-y-3">
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {attempts.map((attempt) => {
        const relation = Array.isArray(attempt.pitch_steps) ? attempt.pitch_steps[0] : attempt.pitch_steps;
        return (
          <article key={attempt.id} className="rounded-[var(--radius)] border border-border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-foreground">{names.get(attempt.user_id) ?? 'Rep'}</h3>
                <p className="mt-0.5 text-sm text-muted-foreground">{relation?.title ?? 'Pitch step'}</p>
                <p className="mt-1 text-xs text-muted-foreground">{format(new Date(attempt.created_at), 'MMM d, yyyy h:mm a')}</p>
              </div>
              <div className="text-right">
                <p className={cn('text-sm font-bold', attempt.passed ? 'text-success' : 'text-warning')}>{attempt.passed ? 'PASS' : 'TRY AGAIN'}</p>
                <p className="text-sm tabular-nums text-muted-foreground">Score: {attempt.score ?? 'Not available'}</p>
              </div>
            </div>
            <Button type="button" variant="outline" size="sm" className="mt-3 min-h-11" disabled={signingId === attempt.id} onClick={() => void play(attempt)}>
              {signingId === attempt.id ? <Loader2 className="animate-spin" /> : <Play />}
              Play recording
            </Button>
            {playback?.id === attempt.id && <audio src={playback.url} controls className="mt-3 w-full" aria-label="Pitch practice recording" />}
          </article>
        );
      })}
    </div>
  );
}
