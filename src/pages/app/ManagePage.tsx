import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, ClipboardList, PhoneCall, Users, Video } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { PitchPracticeHistory } from '@/components/training/PitchPracticeHistory';
import { useAuth } from '@/hooks/useAuth';
import { isManagerOrAbove } from '@/lib/roles';
import { canSeeManagerTraining } from '@/lib/trainingAccess';
import { supabase } from '@/integrations/supabase/client';

interface ManagerVideo {
  id: string;
  title: string;
  category: string | null;
}

/** Dec 16: manager videos are rookie training and live in the main Videos library. Kept, not rendered. */
const SHOW_MANAGER_VIDEOS = false;

const TOOLS = [
  { label: 'Team', to: '/app/team', icon: Users },
  { label: 'New Rep Pipeline', to: '/app/rep-pipeline', icon: ClipboardList },
  { label: 'Forms & 1:1s', to: '/app/forms', icon: ClipboardList },
  { label: 'Leads', to: '/app/leads', icon: PhoneCall },
  { label: 'Pitch videos', to: '/app/pitch-approvals', icon: Video },
];

function ManageLink({ to, title, description, icon: Icon }: { to: string; title: string; description: string; icon: typeof BookOpen }) {
  return (
    <Link to={to} className="flex min-h-[76px] items-center gap-4 rounded-[var(--radius)] border border-border bg-card p-4 transition-colors hover:bg-secondary">
      <span className="flex h-10 w-10 items-center justify-center rounded-[var(--radius)] bg-manage/15 text-manage"><Icon className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-foreground">{title}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{description}</span>
      </span>
      <ArrowRight className="h-4 w-4 text-muted-foreground" />
    </Link>
  );
}

export default function ManagePage() {
  const { role, profile } = useAuth();
  const manager = isManagerOrAbove(role);
  const [videos, setVideos] = useState<ManagerVideo[]>([]);
  const [videoCount, setVideoCount] = useState(0);

  useEffect(() => {
    if (!SHOW_MANAGER_VIDEOS) return;
    const load = async () => {
      const { data, count } = await supabase
        .from('training_videos')
        .select('id, title, category', { count: 'exact' })
        .eq('is_active', true)
        .in('category', ['Advanced Training', 'Manager Training', 'Zoom Trainings'])
        .order('display_order')
        .order('created_at', { ascending: false })
        .limit(4);
      setVideos(data ?? []);
      setVideoCount(count ?? 0);
    };
    void load();
  }, []);

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl px-4 py-6">
        <PageBackButton to="/app" label="Home" />
        <PageHeader title="Manage" context={manager ? 'Learning and tools for your team.' : 'Your manager learning.'} className="mb-7" />

        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-manage">Learn</h2>
          <div className="space-y-3">
            {/* The manual follows the manager training audience, so a returning rep is not sent to a page that turns them away. */}
            {canSeeManagerTraining(role, profile?.experience) && <ManageLink to="/app/training/manager-manual" title="The Blueprint" description="Open the chapter list" icon={BookOpen} />}
            <ManageLink to="/app/interview-process" title="Interview process" description="Intro call script, first call, and recruiting call practice" icon={BookOpen} />
            {SHOW_MANAGER_VIDEOS && <ManageLink to="/app/training/manager-videos" title="Manager videos" description={videoCount ? `${videoCount} videos available` : 'No manager videos yet'} icon={Video} />}
            {SHOW_MANAGER_VIDEOS && videoCount === 0 && <p className="text-sm text-muted-foreground">No manager videos yet</p>}
            {SHOW_MANAGER_VIDEOS && videos.length > 0 && (
              <div className="rounded-[var(--radius)] border border-border bg-card p-4">
                <div className="space-y-2">
                  {videos.map((video) => (
                    <Link key={video.id} to={`/app/training/videos/${video.id}`} className="flex min-h-11 items-center justify-between gap-3 rounded px-2 text-sm text-foreground hover:bg-secondary">
                      <span className="truncate">{video.title}</span><ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {manager && (
          <>
            <section className="mt-8">
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-manage">Tools</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {TOOLS.map((tool) => <ManageLink key={tool.to} to={tool.to} title={tool.label} description={`Open ${tool.label}`} icon={tool.icon} />)}
              </div>
            </section>

            <section className="mt-8">
              <h2 className="mb-1 text-lg font-semibold text-foreground">Pitch practice</h2>
              <p className="mb-4 text-sm text-muted-foreground">Read-only attempts from your downline.</p>
              <PitchPracticeHistory />
            </section>
          </>
        )}
      </div>
    </AppLayout>
  );
}
