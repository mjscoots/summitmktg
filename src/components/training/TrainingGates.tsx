import { useEffect, useState, type ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Loader2, Lock } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { usePitchTrack } from '@/hooks/usePitchTrack';
import { isManagerOrAbove } from '@/lib/roles';
import { supabase } from '@/integrations/supabase/client';

const MANAGER_CATEGORIES = ['Advanced Training', 'Manager Training', 'Zoom Trainings'];

function GateLoading() {
  return <div className="flex min-h-[50vh] items-center justify-center bg-background"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>;
}

function LockedVideos() {
  return (
    <AppLayout>
      <div className="mx-auto max-w-2xl px-4 py-10 text-center">
        <Lock className="mx-auto mb-4 h-9 w-9 text-muted-foreground" />
        <PageHeader title="Videos locked" context="Complete Learn Your Pitch to unlock" className="mb-6 text-left" />
        <Button asChild className="min-h-11"><Link to="/app/training/pitch">Go to Learn Your Pitch</Link></Button>
      </div>
    </AppLayout>
  );
}

export function PitchVideoLibraryGate({ children }: { children: ReactNode }) {
  const { complete, bypass: leaderBypass, viewAll, isLoading } = usePitchTrack();
  // The owner/admin "View all" switch opens the videos for viewing; it marks nothing passed.
  const bypass = leaderBypass || viewAll;
  if (isLoading) return <GateLoading />;
  if (!complete && !bypass) return <LockedVideos />;
  return <>{children}</>;
}

export function PitchVideoPlayerGate({ children }: { children: ReactNode }) {
  const { videoId } = useParams();
  const { profile } = useAuth();
  const { complete, bypass: leaderBypass, viewAll, isLoading } = usePitchTrack();
  // The owner/admin "View all" switch opens the videos for viewing; it marks nothing passed.
  const bypass = leaderBypass || viewAll;
  const [managerVideo, setManagerVideo] = useState(false);
  const [categoryLoading, setCategoryLoading] = useState(profile?.experience === 'veteran' && !bypass);
  const isVeteran = profile?.experience === 'veteran';

  useEffect(() => {
    if (!isVeteran || bypass || !videoId) {
      setCategoryLoading(false);
      return;
    }
    let active = true;
    setCategoryLoading(true);
    void supabase.from('training_videos').select('category').eq('id', videoId).maybeSingle().then(({ data }) => {
      if (!active) return;
      setManagerVideo(Boolean(data?.category && MANAGER_CATEGORIES.includes(data.category)));
      setCategoryLoading(false);
    });
    return () => {
      active = false;
    };
  }, [videoId, isVeteran, bypass]);

  if (isLoading || categoryLoading) return <GateLoading />;
  if (!complete && !bypass && !(isVeteran && managerVideo)) return <LockedVideos />;
  return <>{children}</>;
}

export function ManageAccessGate({ children }: { children: ReactNode }) {
  const { role, profile, isLoading } = useAuth();
  const allowed = isManagerOrAbove(role) || profile?.experience === 'veteran';
  if (isLoading) return <GateLoading />;
  if (!allowed) return <Navigate to="/app" replace />;
  return <>{children}</>;
}

export function BlueprintGate({ children }: { children: ReactNode }) {
  return <ManageAccessGate>{children}</ManageAccessGate>;
}
