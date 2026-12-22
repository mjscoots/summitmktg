/**
 * Manager and Veteran are one role, Rookie is the other; Owner stays Owner.
 * The database keeps user_roles and profiles.experience in step (set_downline_rep_role
 * and the sync_role_and_experience trigger), so screens only ever pick one of these two.
 */
export type UnifiedRole = 'manager' | 'rookie';

export const UNIFIED_ROLE_LABEL: Record<UnifiedRole, string> = {
  manager: 'Manager / Veteran',
  rookie: 'Rookie',
};

export const UNIFIED_ROLES: UnifiedRole[] = ['rookie', 'manager'];

/** The label a role shows as anywhere people are listed. */
export function roleDisplay(role: string | null | undefined): string {
  if (role === 'owner') return 'Owner';
  if (role === 'admin') return 'Admin';
  if (role === 'president') return 'President';
  return role === 'manager' ? UNIFIED_ROLE_LABEL.manager : UNIFIED_ROLE_LABEL.rookie;
}

/** What an invite link is created with for each choice. */
export function inviteSettingsFor(choice: UnifiedRole): { role: 'manager' | 'rep'; experience_level: 'veteran' | 'rookie' } {
  return choice === 'manager'
    ? { role: 'manager', experience_level: 'veteran' }
    : { role: 'rep', experience_level: 'rookie' };
}
