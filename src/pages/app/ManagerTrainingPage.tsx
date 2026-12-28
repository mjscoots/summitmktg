import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, ClipboardList, MessagesSquare, Users } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { supabase } from '@/integrations/supabase/client';
import { MANAGER_TRAINING_COURSES } from '@/lib/trainingAccess';
import { ManagerVideoCard } from '@/components/training/ManagerVideoCard';

/** How many active lessons each manager course holds, so an empty one says so instead of opening to nothing. */
async function loadLessonCounts(): Promise<Record<string, number>> {
  const { data, error } = await supabase
    .from('training_courses')
    .select('slug, training_modules(is_active, training_lessons(is_active))')
    .in('slug', MANAGER_TRAINING_COURSES)
    .eq('is_active', true);
  if (error) throw error;
  const counts: Record<string, number> = {};
  for (const course of (data ?? []) as { slug: string; training_modules: { is_active: boolean; training_lessons: { is_active: boolean }[] }[] }[]) {
    counts[course.slug] = (course.training_modules ?? [])
      .filter((module) => module.is_active)
      .reduce((sum, module) => sum + (module.training_lessons ?? []).filter((lesson) => lesson.is_active).length, 0);
  }
  return counts;
}

const lessonLine = (count: number | undefined, fallback: string) =>
  count === undefined ? fallback : count === 0 ? 'No lessons yet' : `${count} ${count === 1 ? 'lesson' : 'lessons'}`;

function GroupLink({ to, title, description, icon: Icon }: { to: string; title: string; description: string; icon: typeof BookOpen }) {
  return (
    <Link to={to} className="flex min-h-[76px] items-center gap-4 rounded-[var(--radius)] border border-border bg-card p-4 shadow-[0_6px_18px_rgba(0,0,0,0.28)] transition-colors hover:bg-secondary [&.bg-card]:!border-[rgba(255,106,0,0.18)]">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius)] bg-primary/15 text-primary"><Icon className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-foreground">{title}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{description}</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

/**
 * The manager part of Learn. It only links to courses and guides that already exist;
 * who may open it is decided by ManagerTrainingGate on the route.
 */
export default function ManagerTrainingPage() {
  // The project reads data with plain effects; without the counts each card keeps its plain line.
  const [counts, setCounts] = useState<Record<string, number>>();
  useEffect(() => {
    let active = true;
    loadLessonCounts().then((next) => { if (active) setCounts(next); }, () => undefined);
    return () => { active = false; };
  }, []);

  return (
    <AppLayout>
      <div className="mx-auto min-h-full max-w-3xl bg-[#0D0A08] px-4 py-6">
        <PageBackButton to="/app/training" label="Learn" />
        <PageHeader title="Manager training" context="For managers. First-year reps do not see this part of Learn." className="mb-6" />

        <ManagerVideoCard className="mb-6" />

        <section aria-label="Courses">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Courses</h2>
          <div className="space-y-3">
            <GroupLink to="/app/training/manager-manual" title="Manager Manual" description={lessonLine(counts?.['manager-manual'], 'Open the chapter list')} icon={BookOpen} />
            <GroupLink to="/app/training/management-basics" title="Recruiting Resources" description={lessonLine(counts?.['management-basics'], 'Open the module list')} icon={Users} />
          </div>
        </section>

        <section className="mt-8" aria-label="Interview and 1-on-1 guides">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Interview and 1-on-1 guides</h2>
          <div className="space-y-3">
            <GroupLink to="/app/interview-process?from=learn" title="Interview process" description="Intro call script, first call, and recruiting call practice" icon={MessagesSquare} />
            <GroupLink to="/app/manage" title="Interview forms" description="Interview 1, 2 and 3" icon={ClipboardList} />
            <GroupLink to="/app/manage?section=weekly-1on1s" title="Weekly 1:1 forms" description="Rookie and manager weekly check-ins" icon={ClipboardList} />
            <GroupLink to="/app/one-on-ones/prep" title="1:1 prep" description="Get ready for your Monday 1:1" icon={ClipboardList} />
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
