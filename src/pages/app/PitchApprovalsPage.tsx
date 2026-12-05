import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Loader2, Play, Search } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { PageHeader } from '@/components/layout/PageHeader';
import { LoadingList } from '@/components/shared/LoadingList';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';

interface PitchVideo {
  id: string;
  user_id: string;
  lesson_id: string | null;
  video_url: string;
  submitted_at: string;
}

export default function PitchApprovalsPage() {
  const [videos, setVideos] = useState<PitchVideo[]>([]);
  const [repNames, setRepNames] = useState<Map<string, string>>(new Map());
  const [lessonTitles, setLessonTitles] = useState<Map<string, string>>(new Map());
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [signingId, setSigningId] = useState<string | null>(null);
  const [playback, setPlayback] = useState<{ id: string; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      const { data, error: loadError } = await supabase
        .from('pitch_approval_requests')
        .select('id, user_id, lesson_id, video_url, submitted_at')
        .order('submitted_at', { ascending: false });
      if (loadError) {
        setError('Pitch videos could not load.');
        setIsLoading(false);
        return;
      }
      const rows = (data ?? []) as PitchVideo[];
      setVideos(rows);
      const userIds = [...new Set(rows.map((row) => row.user_id))];
      const lessonIds = [...new Set(rows.map((row) => row.lesson_id).filter((id): id is string => Boolean(id)))];
      const [profilesResult, lessonsResult] = await Promise.all([
        userIds.length ? supabase.from('profiles').select('user_id, full_name').in('user_id', userIds) : Promise.resolve({ data: [] }),
        lessonIds.length ? supabase.from('training_lessons').select('id, title').in('id', lessonIds) : Promise.resolve({ data: [] }),
      ]);
      setRepNames(new Map((profilesResult.data ?? []).map((profile) => [profile.user_id, profile.full_name])));
      setLessonTitles(new Map((lessonsResult.data ?? []).map((lesson) => [lesson.id, lesson.title])));
      setIsLoading(false);
    };
    void load();
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return videos;
    return videos.filter((video) => (repNames.get(video.user_id) ?? '').toLowerCase().includes(term));
  }, [videos, repNames, search]);

  const play = async (video: PitchVideo) => {
    if (playback?.id === video.id) {
      setPlayback(null);
      return;
    }
    setSigningId(video.id);
    setError(null);
    const { data, error: signError } = await supabase.storage
      .from('pitch-approval-videos')
      .createSignedUrl(video.video_url, 3600);
    setSigningId(null);
    if (signError || !data?.signedUrl) {
      setError('This video could not be opened.');
      return;
    }
    setPlayback({ id: video.id, url: data.signedUrl });
  };

  return (
    <AppLayout>
      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <PageBackButton to="/app/manage" label="Manage" />
        <PageHeader title="Pitch videos" context="Watch recorded pitches." className="mb-5" />

        <div className="relative mb-5">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by rep name" className="min-h-11 pl-9" />
        </div>
        {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}

        {isLoading ? <LoadingList rows={5} /> : filtered.length === 0 ? (
          <div className="rounded-[var(--radius)] border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            {videos.length ? 'No pitch videos found.' : 'No pitch videos yet.'}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((video) => (
              <article key={video.id} className="rounded-[var(--radius)] border border-border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-semibold text-foreground">{repNames.get(video.user_id) ?? 'Rep'}</h2>
                    <p className="mt-0.5 text-sm text-muted-foreground">{video.lesson_id ? lessonTitles.get(video.lesson_id) ?? 'Pitch lesson' : 'Pitch practice'}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{format(new Date(video.submitted_at), 'MMM d, yyyy')}</p>
                  </div>
                  <Button type="button" variant="outline" className="min-h-11" disabled={signingId === video.id} onClick={() => void play(video)}>
                    {signingId === video.id ? <Loader2 className="animate-spin" /> : <Play />}
                    {playback?.id === video.id ? 'Close' : 'Play'}
                  </Button>
                </div>
                {playback?.id === video.id && (
                  <video src={playback.url} controls playsInline preload="none" className="mt-4 aspect-video w-full rounded-lg bg-muted" aria-label="Recorded pitch" />
                )}
              </article>
            ))}
          </div>
        )}
      </main>
    </AppLayout>
  );
}
