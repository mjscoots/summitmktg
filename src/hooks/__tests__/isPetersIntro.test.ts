import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null, isLoading: false }) }));

import { isPetersIntro, type DayOneItem } from '@/hooks/useRecruitGate';

const item = (title: string, video_url: string | null): DayOneItem => ({
  position: 1, video_id: 'v', title, category: null, video_url, done: false,
});

describe('first path keeps only Peter\'s Intro', () => {
  it('matches by video link or by title', () => {
    expect(isPetersIntro(item('Welcome', 'https://vimeo.com/1093368864?fl=pl&fe=vl'))).toBe(true);
    expect(isPetersIntro(item("Peter's Intro", null))).toBe(true);
  });

  it('skips the other five day-one videos', () => {
    for (const title of ['David PATP', 'Mason PATP', 'Setting an Effective Goal', 'Understanding Objections', 'Inspection Close']) {
      expect(isPetersIntro(item(title, 'https://vimeo.com/1'))).toBe(false);
    }
  });
});
