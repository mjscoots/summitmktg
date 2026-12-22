import { isManagerOrAbove } from '@/lib/roles';

/**
 * Who has to pass the course (owner rule, Dec 21 2026): only first-year reps.
 * A first-year rep is someone whose role is not manager, president, admin or owner
 * and whose profile is not marked veteran. Everyone else has all of training open
 * without passing anything, and video checks are optional practice for them.
 */
export function isFirstYearRep(role: string | null | undefined, experience: string | null | undefined): boolean {
  return !isManagerOrAbove(role) && experience !== 'veteran';
}

/**
 * Who sees the manager part of Learn (Manager Manual, Recruiting Resources, interview
 * and 1-on-1 guides). Owner rule, Dec 22 2026: everyone who is not a first-year rep.
 * 'managers' narrows it back to managers and up. First-year reps never see it under either setting.
 */
export type ManagerTrainingAudience = 'managers' | 'non-first-years';
export const MANAGER_TRAINING_AUDIENCE: ManagerTrainingAudience = 'non-first-years';

export function canSeeManagerTraining(
  role: string | null | undefined,
  experience: string | null | undefined,
  audience: ManagerTrainingAudience = MANAGER_TRAINING_AUDIENCE,
): boolean {
  if (isFirstYearRep(role, experience)) return false;
  return audience === 'non-first-years' || isManagerOrAbove(role);
}

/** Courses that belong to the manager part of Learn. Their pages follow canSeeManagerTraining. */
export const MANAGER_TRAINING_COURSES = ['manager-manual', 'management-basics'];
