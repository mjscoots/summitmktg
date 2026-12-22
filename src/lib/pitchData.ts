import { supabase } from '@/integrations/supabase/client';
import { createUserResource } from '@/lib/userResource';
import type { Database } from '@/integrations/supabase/types';

export type PitchStep = Database['public']['Tables']['pitch_steps']['Row'];

export interface PitchStepProgress {
  step_id: string;
  passed: boolean;
  best_score: number | null;
  attempts: number;
  last_feedback: string | null;
}

export type PitchChapterCheck = Pick<
  Database['public']['Tables']['pitch_chapter_checks']['Row'],
  'chapter' | 'score' | 'passed' | 'feedback' | 'created_at'
>;

const MINUTE = 60_000;

/**
 * Learn, the pitch map and every lesson share these three reads, so moving between
 * them shows the last copy at once instead of loading again. Lesson text changes
 * rarely; progress and video checks are re-read in the background after 30 seconds
 * and straight after a video check is graded.
 */
export const pitchStepsResource = createUserResource<PitchStep[]>(async () => {
  const { data, error } = await supabase
    .from('pitch_steps')
    .select('*')
    .eq('is_active', true)
    .eq('vertical', 'Pest')
    .order('display_order');
  if (error) throw error;
  return data ?? [];
}, 10 * MINUTE);

export const pitchProgressResource = createUserResource<PitchStepProgress[]>(async () => {
  const { data, error } = await supabase.rpc('my_pitch_progress');
  if (error) throw error;
  return (data ?? []) as PitchStepProgress[];
}, MINUTE / 2);

export const pitchChecksResource = createUserResource<PitchChapterCheck[]>(async (userId) => {
  const { data, error } = await supabase
    .from('pitch_chapter_checks')
    .select('chapter, score, passed, feedback, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}, MINUTE / 2);
