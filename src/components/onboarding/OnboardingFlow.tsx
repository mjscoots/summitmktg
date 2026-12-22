import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { GuidedSetup } from '@/components/onboarding/GuidedSetup';
import { GuidedTour } from '@/components/onboarding/GuidedTour';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { parseEmbedUrl } from '@/lib/videoUtils';
import { toast } from 'sonner';

const PROFILE_FIELDS = 'tour_completed, full_name, nickname, phone, avatar_url, hometown, organization, shirt_size, emergency_contact_name, emergency_contact_phone, referred_by, onboarding_status, years_in_industry, years_self_set_at';

function webUrl(value: string | null | undefined): URL | null {
  try {
    const url = new URL(value ?? '');
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url : null;
  } catch { return null; }
}

function WelcomeVideo({ value }: { value?: string }) {
  const url = webUrl(value);
  if (url && /\.mp4$/i.test(url.pathname)) {
    return <video controls playsInline preload="metadata" src={url.href} className="aspect-video w-full rounded-lg bg-muted" aria-label="Welcome from Mathew" />;
  }
  let embed: string | null = null;
  if (url && ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'vimeo.com', 'www.vimeo.com', 'player.vimeo.com'].includes(url.hostname)) {
    embed = parseEmbedUrl(url.href);
  } else if (url?.hostname === 'drive.google.com') {
    const id = url.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]+)/)?.[1] ?? url.searchParams.get('id');
    if (id && /^[A-Za-z0-9_-]+$/.test(id)) embed = `https://drive.google.com/file/d/${id}/preview`;
  }
  if (embed) {
    return <iframe title="Welcome from Mathew" src={embed} className="aspect-video w-full rounded-lg border-0" allow="fullscreen; picture-in-picture" allowFullScreen />;
  }
  return <div className="flex aspect-video items-center justify-center rounded-lg border border-border bg-muted p-5 text-center text-sm text-muted-foreground">Welcome video from Mathew coming soon</div>;
}

export function OnboardingFlow() {
  const { user, isLoading: authLoading, isViewingAs, refreshProfile, realRole } = useAuth();
  // Only the owner may skip setup; everyone else needs a name, phone and photo.
  const canSkip = realRole === 'owner';
  const { pathname } = useLocation();
  const [screen, setScreen] = useState<'welcome' | 'setup' | 'tour' | null>(null);
  const [initial, setInitial] = useState<Record<string, any>>({});
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loadedUser, setLoadedUser] = useState<string | null>(null);
  const [finishedUser, setFinishedUser] = useState<string | null>(null);
  const userId = user?.id;
  const key = userId ? `onboarding_done_${userId}` : null;

  useEffect(() => {
    if (authLoading || !userId || !key || isViewingAs || pathname !== '/app') return;
    setScreen(null);
    try { if (localStorage.getItem(key)) return; } catch { /* Device storage may be unavailable. */ }
    let alive = true;
    Promise.all([
      supabase.from('profiles').select(PROFILE_FIELDS).eq('user_id', userId).maybeSingle(),
      supabase.from('app_settings').select('key, value').in('key', ['onboarding_welcome_video_url', 'onboarding_whatsapp_link']),
    ]).then(([profileResult, settingsResult]) => {
      if (!alive || profileResult.error || !profileResult.data || profileResult.data.tour_completed === true) return;
      setInitial(profileResult.data);
      setSettings(Object.fromEntries((settingsResult.data ?? []).map(row => [row.key, row.value ?? ''])));
      setLoadedUser(userId);
      setScreen('welcome');
    }).catch(() => { /* A failed read must not block home. */ });
    return () => { alive = false; };
  }, [userId, key, authLoading, isViewingAs, pathname]);

  const done = useCallback(() => {
    setScreen(null);
    if (!userId || !key || isViewingAs) return;
    setFinishedUser(userId);
    try { localStorage.setItem(key, '1'); } catch { /* The profile flag also keeps the flow closed. */ }
    void (async () => {
      const { error } = await supabase.from('profiles').update({ tour_completed: true }).eq('user_id', userId);
      if (error) toast.error('Could not save your welcome preference. Please try again later.');
      else await refreshProfile();
    })();
  }, [userId, key, isViewingAs, refreshProfile]);

  if (!screen || loadedUser !== userId || finishedUser === userId || pathname !== '/app' || isViewingAs) return null;
  if (screen === 'tour') return <GuidedTour onDone={done} />;
  const basics = Boolean(initial.full_name?.trim() && initial.phone?.trim() && initial.avatar_url);
  const whatsapp = webUrl(settings.onboarding_whatsapp_link);

  return (
    <Dialog open onOpenChange={open => { if (!open && (canSkip || basics)) done(); }}>
      <DialogContent className="w-[calc(100%-2rem)] max-h-[90dvh] overflow-y-auto rounded-lg bg-card p-5">
        {screen === 'welcome' ? (
          <>
            <DialogTitle>Welcome to Trinity</DialogTitle>
            <DialogDescription>Here is how to get set up. It takes about two minutes.</DialogDescription>
            <WelcomeVideo value={settings.onboarding_welcome_video_url} />
            {whatsapp && <Button asChild variant="outline" className="min-h-11"><a href={whatsapp.href} target="_blank" rel="noopener noreferrer">Join the team WhatsApp</a></Button>}
            <div className="flex items-center justify-between gap-3">
              <Button className="min-h-11" onClick={() => setScreen(basics ? 'tour' : 'setup')}>Get started</Button>
              {canSkip && <Button variant="ghost" className="min-h-11" onClick={done}>Skip</Button>}
            </div>
          </>
        ) : (
          <>
            <DialogTitle className="sr-only">Profile setup</DialogTitle>
            <DialogDescription className="sr-only">Profile setup</DialogDescription>
            <div className="[&>div]:min-h-0 [&>div]:px-0 [&>div]:py-0">
              <GuidedSetup initial={initial} onDone={() => setScreen('tour')} onSkipAll={() => setScreen('tour')} allowSkip={canSkip} />
            </div>
            {canSkip && <Button variant="ghost" className="min-h-11" onClick={done}>Skip</Button>}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}