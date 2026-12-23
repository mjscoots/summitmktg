import { describe, expect, it } from 'bun:test';
import { getTeamTheme } from '@/lib/teamThemes';

describe('team themes', () => {
  it('matches a team by id, then slug, then name', () => {
    expect(getTeamTheme({ id: 'e3a80a20-eb7c-418b-8245-574386cf8d88', name: 'Renamed' })).toMatchObject({ key: 'legion', label: 'Legion', accent: '#EF4444', icon: 'shield' });
    expect(getTeamTheme({ slug: 'paper-route' })).toMatchObject({ key: 'paper-route', accent: '#10B981', icon: 'compass' });
    expect(getTeamTheme({ name: 'minions' })).toMatchObject({ key: 'minions', accent: '#FACC15', icon: 'zap' });
    expect(getTeamTheme({ name: 'The Jellies' })).toMatchObject({ key: 'the-jellies', accent: '#06B6D4', icon: 'waves' });
  });
  it("shows Sal's team label only while the team has no real name", () => {
    expect(getTeamTheme({ name: 'No Team Name' })).toMatchObject({ label: "Summit · Sal's Team", accent: '#F97316', icon: 'mountain' });
    expect(getTeamTheme({ id: '908798f9-81d4-46fb-91c7-6cd0d307785e', name: 'Avalanche' }).label).toBe('Avalanche');
  });
  it('falls back to the Summit look for unassigned reps and other teams', () => {
    expect(getTeamTheme(null)).toMatchObject({ key: 'summit', label: 'Summit', isDefault: true });
    expect(getTeamTheme({ name: 'PARKS' })).toMatchObject({ key: 'summit', label: 'PARKS', isDefault: true });
  });
});
