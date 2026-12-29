import { UNIFIED_ROLE_LABEL } from '@/lib/unifiedRole';

/** Declined is history only: no offer can be declined any more, but old declined rows still show. */
export type HiringStatus = 'Sent' | 'Opened' | 'Signed' | 'Expired' | 'Cancelled' | 'Declined';
export const HIRING_STATUSES: HiringStatus[] = ['Sent', 'Opened', 'Signed', 'Expired', 'Cancelled', 'Declined'];
export type HiringFilter = 'All' | HiringStatus;

export interface HiringInvite {
  id: string;
  token: string | null;
  hiring_status: HiringStatus;
  role?: string | null;
  experience_level?: string | null;
  first_name: string | null;
  last_name: string | null;
  phone?: string | null;
  email?: string | null;
  created_at: string;
  inviter_name?: string | null;
  joined_name?: string | null;
}

export const inviteUrl = (origin: string, token: string) => `${origin}/invite/${token}`;

export function inviteText(firstName: string | null | undefined, url: string): string {
  const name = firstName?.trim();
  return `Hey${name ? ` ${name}` : ''}, here's your Summit Trinity onboarding link to create your account and sign your agreement: ${url}`;
}

/** Opens the phone's own text app with the message written. With no number, the sender picks the person there. */
export function smsHref(phone: string | null | undefined, firstName: string | null | undefined, url: string): string {
  const digits = (phone ?? '').replace(/\D/g, '');
  return `sms:${digits}?&body=${encodeURIComponent(inviteText(firstName, url))}`;
}

/**
 * A link can be sent again only while it exists and still works: sent or opened. Never once it is
 * signed, expired or cancelled, and never for an old declined offer.
 */
export const canResend = (invite: Pick<HiringInvite, 'hiring_status' | 'token'>) =>
  Boolean(invite.token) && (invite.hiring_status === 'Sent' || invite.hiring_status === 'Opened');

/** Anything not already signed, cancelled or declined can be cancelled. */
export const canCancel = (status: HiringStatus) => status !== 'Signed' && status !== 'Cancelled' && status !== 'Declined';

/**
 * The link token from what create_invite or create_manager_invite answers. Every offer, Manager or
 * Rookie, comes back with one right away; null means the answer held no link at all.
 */
export function createdInviteToken(data: unknown): string | null {
  const row = Array.isArray(data) ? data[0] : data;
  const token = typeof row === 'string' ? row : (row as { token?: unknown } | null | undefined)?.token;
  return typeof token === 'string' && token.trim() ? token.trim() : null;
}

/** The pills above the Sent list. Declined shows only when old declined rows exist. */
export function statusFilters(rows: ReadonlyArray<Pick<HiringInvite, 'hiring_status'>>): HiringFilter[] {
  const declined = rows.some((row) => row.hiring_status === 'Declined');
  return ['All', ...HIRING_STATUSES.filter((status) => status !== 'Declined' || declined)];
}

/** The database refuses a phone or email that already belongs to a rep or an open offer, and says whose. */
export const isDuplicateInviteError = (message: string | null | undefined) => /^\s*duplicate\b/i.test(message ?? '');

export function inviteName(row: Pick<HiringInvite, 'first_name' | 'last_name' | 'joined_name'>): string {
  return [row.first_name, row.last_name].map((part) => part?.trim()).filter(Boolean).join(' ') || row.joined_name?.trim() || 'No name';
}

export function inviteRoleLabel(row: Pick<HiringInvite, 'role' | 'experience_level'>): string {
  return row.role === 'manager' || row.experience_level === 'veteran' ? UNIFIED_ROLE_LABEL.manager : UNIFIED_ROLE_LABEL.rookie;
}

export function statusCounts(rows: ReadonlyArray<Pick<HiringInvite, 'hiring_status'>>): Record<HiringFilter, number> {
  const counts: Record<HiringFilter, number> = { All: rows.length, Sent: 0, Opened: 0, Signed: 0, Expired: 0, Cancelled: 0, Declined: 0 };
  for (const row of rows) if (row.hiring_status in counts) counts[row.hiring_status] += 1;
  return counts;
}

export const isValidInviteEmail = (email: string) => email.trim() === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
