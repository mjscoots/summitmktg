import { beforeEach, describe, expect, it } from 'bun:test';
import { formatLastActive, isActiveNow } from '@/lib/lastActive';
import { inviteSettingsFor, roleDisplay } from '@/lib/unifiedRole';
import { missingProfileBasics, profileSetupRequired } from '@/lib/profileBasics';
import { agreementSkipKey, hasSkippedAgreement, skipAgreement } from '@/lib/onboardingAgreement';

const NOW = Date.parse('2026-12-22T12:00:00Z');
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const MIN = 60_000;

describe('last active', () => {
  it('shows relative time, and Never without a time', () => {
    expect(formatLastActive(null, NOW)).toBe('Never');
    expect(formatLastActive(ago(20_000), NOW)).toBe('Just now');
    expect(formatLastActive(ago(5 * MIN), NOW)).toBe('5m ago');
    expect(formatLastActive(ago(2 * 60 * MIN), NOW)).toBe('2h ago');
    expect(formatLastActive(ago(3 * 24 * 60 * MIN), NOW)).toBe('3d ago');
  });

  it('counts as active only within the last five minutes', () => {
    expect(isActiveNow(ago(4 * MIN), NOW)).toBe(true);
    expect(isActiveNow(ago(6 * MIN), NOW)).toBe(false);
    expect(isActiveNow(null, NOW)).toBe(false);
  });
});

describe('one role per person', () => {
  it('labels a manager as Manager / Veteran, a rookie as Rookie, and keeps Owner', () => {
    expect(roleDisplay('manager')).toBe('Manager / Veteran');
    expect(roleDisplay('rookie')).toBe('Rookie');
    expect(roleDisplay(undefined)).toBe('Rookie');
    expect(roleDisplay('owner')).toBe('Owner');
  });

  it('creates Manager / Veteran invites as manager + veteran and Rookie invites as rep + rookie', () => {
    expect(inviteSettingsFor('manager')).toEqual({ role: 'manager', experience_level: 'veteran' });
    expect(inviteSettingsFor('rookie')).toEqual({ role: 'rep', experience_level: 'rookie' });
  });
});

describe('required profile', () => {
  const full = { full_name: 'Sam Rivera', phone: '555-0100', avatar_url: 'https://x/a.jpg' };

  it('needs a name, a phone and a photo', () => {
    expect(missingProfileBasics(full)).toEqual([]);
    expect(missingProfileBasics({ ...full, avatar_url: null })).toEqual(['avatar_url']);
    expect(missingProfileBasics({ full_name: '  ', phone: '', avatar_url: '' })).toEqual(['full_name', 'phone', 'avatar_url']);
  });

  it('blocks every role except the owner, and never blocks a preview', () => {
    const noPhoto = { ...full, avatar_url: null };
    expect(profileSetupRequired(noPhoto, 'rookie', false)).toBe(true);
    expect(profileSetupRequired(noPhoto, 'manager', false)).toBe(true);
    expect(profileSetupRequired(noPhoto, 'admin', false)).toBe(true);
    expect(profileSetupRequired(noPhoto, 'owner', false)).toBe(false);
    expect(profileSetupRequired(noPhoto, 'manager', true)).toBe(false);
    expect(profileSetupRequired(full, 'rookie', false)).toBe(false);
  });
});

describe('skipping paperwork', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); },
      clear: () => store.clear(),
    };
  });

  it('remembers a skip for one person and one version only', () => {
    expect(hasSkippedAgreement('u1', 'v1')).toBe(false);
    skipAgreement('u1', 'v1');
    expect(localStorage.getItem(agreementSkipKey('u1', 'v1'))).toBe('1');
    expect(hasSkippedAgreement('u1', 'v1')).toBe(true);
    expect(hasSkippedAgreement('u1', 'v2')).toBe(false);
    expect(hasSkippedAgreement('u2', 'v1')).toBe(false);
  });
});
