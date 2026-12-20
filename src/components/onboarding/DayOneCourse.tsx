import { useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { useRecruitGate, isPetersIntro } from '@/hooks/useRecruitGate';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { celebrate } from '@/lib/celebrate';
import { RECRUIT_VIDEOS } from '@/lib/recruitTexts';

/**
 * Pass 155 - the day one welcome as an embeddable block. It uses the same
 * first-path progress record as the full page, so a pending person waiting on
 * their industry is never counted twice.
 */
export function DayOneCourse() {
  const { user } = useAuth();
  const gate = useRecruitGate();

  // The welcome uses the existing first-path progress record; other videos stay in the training library.
  const items = useMemo(() => gate.items.filter(isPetersIntro), [gate.items]);
  const total = items.length;
  const done = items.filter((i) => i.done).length;
  const current = items.find((i) => !i.done);

  const markWatched = async (videoId: string, seconds?: number) => {
    if (!user?.id) return;
    await supabase.from('video_progress').upsert(
      {
        user_id: user.id,
        video_id: videoId,
        watched: true,
        watched_at: new Date().toISOString(),
        ...(seconds ? { duration: Math.round(seconds) } : {}),
      },
      { onConflict: 'user_id,video_id' },
    );
    const wasLast = items.filter((i) => !i.done).length <= 1;
    await gate.refresh();
    if (wasLast) void celebrate('graduation');
  };

  if (gate.isLoading || total === 0) return null;

  const finished = done >= total;

  return (
    <div className="mt-8 text-left">
      <div className="rounded-2xl border border-border bg-card p-5">
        <p className="text-sm font-semibold text-foreground">
          {finished ? 'Welcome done' : 'Welcome'}
        </p>
        <div className="mt-3 space-y-2 text-sm leading-relaxed text-muted-foreground">
          <p>Hey, welcome to Trinity.</p>
          <p>Glad you're here. Next up is a short interview, then your commitment.</p>
        </div>
        <div className="mx-auto mt-4 w-full max-w-xs sm:max-w-sm aspect-[9/16] overflow-hidden rounded-xl border border-[rgba(255,106,0,0.18)] bg-black">
          <video controls playsInline preload="metadata" src={RECRUIT_VIDEOS.v1Intro!} className="h-full w-full object-contain" aria-label="Welcome to Trinity from Mathew" />
        </div>
        {!finished && current && (
          <Button className="mt-5 min-h-12 w-full" onClick={() => void markWatched(current.video_id)}>
            Continue
          </Button>
        )}
      </div>
    </div>
  );
}

export default DayOneCourse;
