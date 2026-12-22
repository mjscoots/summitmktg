export type ProfileBasic = 'full_name' | 'phone' | 'avatar_url';

interface BasicsSource {
  full_name?: string | null;
  phone?: string | null;
  avatar_url?: string | null;
}

/** The three things every non-owner account must have before using the app. */
export function missingProfileBasics(profile: BasicsSource | null | undefined): ProfileBasic[] {
  const missing: ProfileBasic[] = [];
  if (!profile?.full_name?.trim()) missing.push('full_name');
  if (!profile?.phone?.trim()) missing.push('phone');
  if (!profile?.avatar_url?.trim()) missing.push('avatar_url');
  return missing;
}

/** Only the owner, or someone previewing another account, gets past without them. */
export function profileSetupRequired(
  profile: BasicsSource | null | undefined,
  realRole: string | null | undefined,
  isViewingAs: boolean,
): boolean {
  if (realRole === 'owner' || isViewingAs) return false;
  return missingProfileBasics(profile).length > 0;
}
