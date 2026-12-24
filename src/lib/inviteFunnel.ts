export interface InviteFunnel {
  sent: number;
  opened: number;
  joined: number;
}

/**
 * Invite counts as a funnel: every invite that was not revoked counts as sent,
 * an opened or joined one as opened, and only a joined one as joined.
 */
export function inviteFunnel(rows: ReadonlyArray<{ status?: string | null }> | null | undefined): InviteFunnel {
  const funnel: InviteFunnel = { sent: 0, opened: 0, joined: 0 };
  for (const row of rows ?? []) {
    if (!row || row.status === 'Revoked') continue;
    funnel.sent += 1;
    if (row.status === 'Opened' || row.status === 'Joined') funnel.opened += 1;
    if (row.status === 'Joined') funnel.joined += 1;
  }
  return funnel;
}

export type PhotoFilter = 'with' | 'missing' | 'all';

export const hasProfilePhoto = (avatarUrl: string | null | undefined) => Boolean(avatarUrl?.trim());

/** Active Roster filter: accounts with no photo are kept apart from the roster unless asked for. */
export function filterByPhoto<T extends { avatar_url: string | null }>(people: T[], filter: PhotoFilter): T[] {
  if (filter === 'all') return people;
  return people.filter((person) => hasProfilePhoto(person.avatar_url) === (filter === 'with'));
}
