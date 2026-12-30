import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, ClipboardList, ExternalLink, PhoneCall, Video } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { ManageForms } from '@/components/manage/ManageForms';
import { ManageRepAnalytics } from '@/components/manage/ManageRepAnalytics';
import { UserPlus } from 'lucide-react';
import { PitchPracticeHistory } from '@/components/training/PitchPracticeHistory';
import { useAuth } from '@/hooks/useAuth';
import { isManagerOrAbove } from '@/lib/roles';
import { supabase } from '@/integrations/supabase/client';

interface ManagerVideo {
  id: string;
  title: string;
  category: string | null;
}

/** Dec 16: manager videos are rookie training and live in the main Videos library. Kept, not rendered. */
const SHOW_MANAGER_VIDEOS = false;

/** Dec 22 2026: training material lives only on Learn. The old Learn block is kept, not rendered. */
const SHOW_MANAGE_LEARN = false;

/** Dec 22 2026: the tool cards are gone; Interviews and Weekly 1-on-1s are toggles on this page. Kept, not rendered. */
const SHOW_MANAGE_TOOLS = false;

const TOOLS = [
  { label: 'Forms & 1:1s', to: '/app/forms', icon: ClipboardList, description: 'Interviews and weekly 1-on-1s', managerOnly: false },
  { label: 'Leads', to: '/app/leads', icon: PhoneCall, description: 'Coming soon', managerOnly: true },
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
  const { role } = useAuth();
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
      <main className="relative mx-auto min-h-full max-w-5xl bg-[#0D0A08] px-4 py-8 sm:px-6">
        <PageBackButton to="/app" label="Home" />
        <PageHeader
          title="Manage"
          context="Interview forms and weekly check-ins."
          action={
            <a
              href="https://www.gethawx.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden min-h-11 items-center gap-2 rounded border border-border px-4 text-sm font-medium text-muted-foreground hover:text-foreground sm:flex"
            >
              <span>Hawx portal</span>
              <ExternalLink className="h-4 w-4" />
            </a>
          }
          className="mb-8"
        />

        <ManageForms />

        {/* Dec 30 2026: Hiring (interview forms and onboarding links) lives under Manage. */}
        <Link to="/app/hiring" data-manage-hiring className="mt-4 flex min-h-[64px] items-center gap-4 rounded-[var(--radius)] border border-border bg-card p-4 transition-colors hover:bg-secondary">
          <span className="flex h-10 w-10 items-center justify-center rounded-[var(--radius)] bg-primary/15 text-primary"><UserPlus className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-foreground">Hiring</span>
            <span className="mt-0.5 block text-sm text-muted-foreground">Interview forms and onboarding links</span>
          </span>
          <ArrowRight className="h-4 w-4 text-muted-foreground" />
        </Link>

        <ManageRepAnalytics />

        {SHOW_MANAGE_LEARN && <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-manage">Learn</h2>
          <div className="space-y-3">
            {<ManageLink to="/app/training/manager-manual" title="The Blueprint" description="Open the chapter list" icon={BookOpen} />}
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
        </section>}

        {SHOW_MANAGE_TOOLS && <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-manage">Tools</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {TOOLS.filter((tool) => manager || !tool.managerOnly).map((tool) => <ManageLink key={tool.to} to={tool.to} title={tool.label} description={tool.description} icon={tool.icon} />)}
          </div>
        </section>}

        {manager && (
          <>

            <section className="mt-10">
              <h2 className="mb-1 text-lg font-semibold text-foreground">Pitch practice</h2>
              <p className="mb-4 text-sm text-muted-foreground">Read-only attempts from your downline.</p>
              <PitchPracticeHistory />
            </section>
          </>
        )}
      </main>
    </AppLayout>
  );
}
