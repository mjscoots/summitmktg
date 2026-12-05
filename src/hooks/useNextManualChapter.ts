import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { isHiddenLesson } from '@/lib/hiddenTraining';

interface ManualLesson {
  id: string;
  title: string;
  display_order: number;
}

interface ManualModule {
  id: string;
  title: string;
  display_order: number;
  training_lessons: ManualLesson[] | null;
}

interface ManualCourse {
  training_modules: ManualModule[] | null;
}

export interface NextManualChapter {
  title: string;
  route: string;
}

export function useNextManualChapter() {
  const { user } = useAuth();
  const [next, setNext] = useState<NextManualChapter | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;

    const load = async () => {
      const { data: course } = await supabase
        .from('training_courses')
        .select(`training_modules (
          id, title, display_order,
          training_lessons (id, title, display_order)
        )`)
        .eq('slug', 'summer-sales-manual')
        .eq('is_active', true)
        .eq('training_modules.is_active', true)
        .eq('training_modules.training_lessons.is_active', true)
        .order('display_order', { referencedTable: 'training_modules' })
        .maybeSingle();

      if (!course) {
        if (active) setNext(null);
        return;
      }

      const modules = ((course as unknown as ManualCourse).training_modules ?? [])
        .slice()
        .sort((a, b) => a.display_order - b.display_order);
      const lessonIds = modules.flatMap((module) =>
        (module.training_lessons ?? []).filter((lesson) => !isHiddenLesson(lesson.id)).map((lesson) => lesson.id),
      );
      const { data: completed } = lessonIds.length
        ? await supabase
            .from('lesson_progress')
            .select('lesson_id')
            .eq('user_id', user.id)
            .in('lesson_id', lessonIds)
            .not('completed_at', 'is', null)
        : { data: [] };
      const done = new Set((completed ?? []).map((row) => row.lesson_id));

      for (const module of modules) {
        const lesson = (module.training_lessons ?? [])
          .filter((candidate) => !isHiddenLesson(candidate.id))
          .sort((a, b) => a.display_order - b.display_order)
          .find((candidate) => !done.has(candidate.id));
        if (lesson && active) {
          setNext({ title: lesson.title, route: `/app/training/summer-sales-manual/${lesson.id}` });
          return;
        }
      }
      if (active) setNext(null);
    };

    void load();
    return () => {
      active = false;
    };
  }, [user?.id]);

  return next;
}
