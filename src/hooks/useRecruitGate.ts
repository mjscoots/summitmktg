import { useAuth } from '@/hooks/useAuth';
import { useUserResource } from '@/hooks/useUserResource';
import { EMPTY_RECRUIT_GATE, recruitGateResource, type DayOneItem, type RecruitGateState } from '@/lib/entryChecks';

export type { DayOneItem, RecruitGateState };

/** The one day-one video a new rep watches on the first path. */
export function isPetersIntro(item: DayOneItem): boolean {
  return !!item.video_url?.includes('1093368864') || /peter/i.test(item.title);
}

/**
 * Pass 119 - the day-one watch course gate. Derived from the database: a recruit is
 * locked only while onboarding is pending and the course is unfinished. The result is
 * shared by every screen and read again in the background, with no device storage and
 * no data rewrites.
 */
export function useRecruitGate() {
  const { user, isLoading: authLoading } = useAuth();
  const read = useUserResource(recruitGateResource, user?.id);
  // Never trap someone behind a failed read.
  const state = read.error || !read.data ? EMPTY_RECRUIT_GATE : read.data;
  return { ...state, isLoading: authLoading || read.isLoading, refresh: read.refresh };
}
