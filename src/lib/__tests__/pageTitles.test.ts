import { describe, expect, it } from 'bun:test';
import { pageTitleForPath } from '@/lib/pageTitles';

const PUBLIC = 'Summit Trinity | Request a seat';

describe('browser tab titles', () => {
  it('names signed-in pages after the page', () => {
    expect(pageTitleForPath('/app/training', PUBLIC)).toBe('Learn | Summit Trinity');
    expect(pageTitleForPath('/app/training/pitch', PUBLIC)).toBe('Learn Your Pitch | Summit Trinity');
    expect(pageTitleForPath('/app/training/pitch/intro', PUBLIC)).toBe('Learn Your Pitch | Summit Trinity');
    expect(pageTitleForPath('/app', PUBLIC)).toBe('Home | Summit Trinity');
    expect(pageTitleForPath('/app/leaderboard/', PUBLIC)).toBe('Leaderboard | Summit Trinity');
  });
  it('never gives any address the sign-in title: only the sign-in page itself sets it', () => {
    for (const path of ['/', '/login', '/app', '/app/training', '/app/training/pitch', '/app/settings', '/admin', '/command', '/recruit-course', '/apply']) {
      expect(pageTitleForPath(path, PUBLIC)).not.toContain('Sign in');
    }
    expect(pageTitleForPath('/login', PUBLIC)).toBe(PUBLIC);
  });
});
