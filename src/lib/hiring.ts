import { UNIFIED_ROLE_LABEL } from '@/lib/unifiedRole';

export type HiringStatus = 'Needs owner approval' | 'Sent' | 'Opened' | 'Signed' | 'Expired' | 'Cancelled' | 'Declined';
export const HIRING_STATUSES: HiringStatus[] = ['Needs owner approval', 'Sent', 'Opened', 'Signed', 'Expired', 'Cancelled', 'Declined'];
export type HiringFilter = 'All' | HiringStatus;

export interface HiringInvite {
  id: string;
  /** Null while a Manager offer waits for the owner: there is no link until it is approved. */
  token: string | null;
  hiring_status: HiringStatus;
  approval_status?: string | null;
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
 * A link can be sent again only while it exists and still works: sent or opened. Never while a
 * Manager offer waits for the owner, after it was declined, or once signed, expired or cancelled.
 */
export const canResend = (invite: Pick<HiringInvite, 'hiring_status' | 'token'>) =>
  Boolean(invite.token) && (invite.hiring_status === 'Sent' || invite.hiring_status === 'Opened');

/** A Manager offer the owner has not answered yet. It has no link. */
export const needsOwnerApproval = (invite: Pick<HiringInvite, 'hiring_status'>) => invite.hiring_status === 'Needs owner approval';

/** Only the owner approves or declines a Manager offer. */
export const canDecideOffer = (invite: Pick<HiringInvite, 'hiring_status'>, role: string | null | undefined) =>
  needsOwnerApproval(invite) && role === 'owner';

/** Anything not already signed, cancelled or declined can be cancelled, a waiting Manager offer included. */
export const canCancel = (status: HiringStatus) => status !== 'Signed' && status !== 'Cancelled' && status !== 'Declined';

/** create_manager_invite answers this when the offer has to wait for the owner: no token comes back. */
export const isPendingOwnerResult = (data: { token?: string | null; approval_status?: string | null } | null | undefined) =>
  data?.approval_status === 'pending_owner' && !data?.token;

/** The database refuses a phone or email that already belongs to a rep or an open offer, and says whose. */
export const isDuplicateInviteError = (message: string | null | undefined) => /^\s*duplicate\b/i.test(message ?? '');

export function inviteName(row: Pick<HiringInvite, 'first_name' | 'last_name' | 'joined_name'>): string {
  return [row.first_name, row.last_name].map((part) => part?.trim()).filter(Boolean).join(' ') || row.joined_name?.trim() || 'No name';
}

export function inviteRoleLabel(row: Pick<HiringInvite, 'role' | 'experience_level'>): string {
  return row.role === 'manager' || row.experience_level === 'veteran' ? UNIFIED_ROLE_LABEL.manager : UNIFIED_ROLE_LABEL.rookie;
}

export function statusCounts(rows: ReadonlyArray<Pick<HiringInvite, 'hiring_status'>>): Record<HiringFilter, number> {
  const counts: Record<HiringFilter, number> = { All: rows.length, 'Needs owner approval': 0, Sent: 0, Opened: 0, Signed: 0, Expired: 0, Cancelled: 0, Declined: 0 };
  for (const row of rows) if (row.hiring_status in counts) counts[row.hiring_status] += 1;
  return counts;
}

export const isValidInviteEmail = (email: string) => email.trim() === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
