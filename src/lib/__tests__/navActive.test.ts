import { describe, expect, it } from 'bun:test';
import { explicitBackRoute, isLearnPath, isManagePath, isTeamPath, phoneTabKey } from '@/lib/navActive';

describe('a child page keeps its parent tab lit', () => {
  it('Learn stays lit on every training page, the video library, a category and the player', () => {
    for (const path of [
      '/app/training',
      '/app/training/pitch',
      '/app/training/pitch/intro',
      '/app/training/summer-sales-manual',
      '/app/training/summer-sales-manual/lesson-1',
      '/app/training/videos',
      '/app/training/videos/abc-123',
      '/app/videos',
      '/app/videos/abc-123',
      '/app/training/manager-manual',
      '/app/training/management-basics',
      '/app/training/manager',
    ]) {
      expect(isLearnPath(path)).toBe(true);
      expect(phoneTabKey(path)).toBe('training');
    }
    expect(isLearnPath('/app/training/videos', '?group=patps')).toBe(true);
    expect(isLearnPath('/app/training/videos/abc-123', '?group=bookmarks')).toBe(true);
  });

  it('the interview guide belongs to Learn only when it was opened from Learn', () => {
    expect(isLearnPath('/app/interview-process', '?from=learn')).toBe(true);
    expect(phoneTabKey('/app/interview-process', '?from=learn')).toBe('training');
    expect(isLearnPath('/app/interview-process')).toBe(false);
    expect(isManagePath('/app/interview-process')).toBe(true);
    expect(isManagePath('/app/interview-process', '?from=learn')).toBe(false);
    expect(phoneTabKey('/app/interview-process')).toBe('more');
  });

  it('Team stays lit on a person, My tree, the war room and the team tabs', () => {
    for (const path of ['/app/team', '/app/person/u1', '/app/tree', '/app/war-room', '/app/roster/sweep']) {
      expect(isTeamPath(path)).toBe(true);
      expect(phoneTabKey(path)).toBe('more');
    }
    expect(isTeamPath('/app/training')).toBe(false);
  });

  it('Manage stays lit on forms, interviews, 1-on-1 prep and leads', () => {
    for (const path of ['/app/manage', '/app/forms', '/app/interviews/1', '/app/interviews/3', '/app/one-on-ones/prep', '/app/leads']) {
      expect(isManagePath(path)).toBe(true);
      expect(phoneTabKey(path)).toBe('more');
    }
    expect(isManagePath('/app/team')).toBe(false);
  });

  it('the phone bar always has one tab lit, and More takes every page without a tab of its own', () => {
    expect(phoneTabKey('/app')).toBe('home');
    expect(phoneTabKey('/app/chat')).toBe('chat');
    expect(phoneTabKey('/app/leaderboard')).toBe('leaderboard');
    for (const path of ['/app/more', '/app/events', '/app/ask', '/app/profile', '/app/settings', '/app/chat-look', '/app/links', '/command']) {
      expect(phoneTabKey(path)).toBe('more');
    }
  });
});

describe('Back on a cold open goes up exactly one level', () => {
  it('a video goes to its category, the category to Videos, Videos to Learn', () => {
    expect(explicitBackRoute('/app/training/videos/abc-123', '?group=patps')).toBe('/app/training/videos?group=patps');
    expect(explicitBackRoute('/app/training/videos', '?group=patps')).toBe('/app/training/videos');
    expect(explicitBackRoute('/app/training/videos', '?group=bookmarks')).toBe('/app/training/videos');
    expect(explicitBackRoute('/app/training/videos')).toBe('/app/training');
    expect(explicitBackRoute('/app/training/videos/abc-123')).toBe('/app/training/videos');
    expect(explicitBackRoute('/app/training/videos/abc-123', '?group=../../x')).toBe('/app/training/videos');
  });

  it('a nested page never jumps to Home', () => {
    expect(explicitBackRoute('/app/training/pitch/intro')).toBe('/app/training/pitch');
    expect(explicitBackRoute('/app/training/pitch')).toBe('/app/training');
    expect(explicitBackRoute('/app/training/summer-sales-manual/lesson-1')).toBe('/app/training/summer-sales-manual');
    expect(explicitBackRoute('/app/training/manager-manual')).toBe('/app/training');
    expect(explicitBackRoute('/app/training/manager')).toBe('/app/training');
    expect(explicitBackRoute('/app/interviews/2')).toBe('/app/forms');
    expect(explicitBackRoute('/app/one-on-ones/prep')).toBe('/app/forms?section=weekly-1on1s');
    expect(explicitBackRoute('/app/forms')).toBe('/app/manage');
    expect(explicitBackRoute('/app/person/u1')).toBe('/app/team');
    expect(explicitBackRoute('/app/war-room')).toBe('/app/team');
    expect(explicitBackRoute('/app/tree')).toBe('/app/team');
    expect(explicitBackRoute('/app/account')).toBe('/app/settings');
    expect(explicitBackRoute('/app/interview-process', '?from=learn')).toBe('/app/training/manager');
    expect(explicitBackRoute('/app/interview-process', '', { canManage: true })).toBe('/app/forms?section=interviews');
    expect(explicitBackRoute('/app/interview-process', '', { canManage: false })).toBe('/app');
  });
});
