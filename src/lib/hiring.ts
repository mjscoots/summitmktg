import { UNIFIED_ROLE_LABEL } from '@/lib/unifiedRole';

export type HiringStatus = 'Sent' | 'Opened' | 'Signed' | 'Expired' | 'Cancelled';
export const HIRING_STATUSES: HiringStatus[] = ['Sent', 'Opened', 'Signed', 'Expired', 'Cancelled'];
export type HiringFilter = 'All' | HiringStatus;

export interface HiringInvite {
  id: string;
  token: string;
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

/** A link can be sent again only while it still works: sent or opened, not signed, expired or cancelled. */
export const canResend = (status: HiringStatus) => status === 'Sent' || status === 'Opened';

/** Anything not already signed or cancelled can be cancelled. */
export const canCancel = (status: HiringStatus) => status !== 'Signed' && status !== 'Cancelled';

export function inviteName(row: Pick<HiringInvite, 'first_name' | 'last_name' | 'joined_name'>): string {
  return [row.first_name, row.last_name].map((part) => part?.trim()).filter(Boolean).join(' ') || row.joined_name?.trim() || 'No name';
}

export function inviteRoleLabel(row: Pick<HiringInvite, 'role' | 'experience_level'>): string {
  return row.role === 'manager' || row.experience_level === 'veteran' ? UNIFIED_ROLE_LABEL.manager : UNIFIED_ROLE_LABEL.rookie;
}

export function statusCounts(rows: ReadonlyArray<Pick<HiringInvite, 'hiring_status'>>): Record<HiringFilter, number> {
  const counts: Record<HiringFilter, number> = { All: rows.length, Sent: 0, Opened: 0, Signed: 0, Expired: 0, Cancelled: 0 };
  for (const row of rows) if (row.hiring_status in counts) counts[row.hiring_status] += 1;
  return counts;
}

export const isValidInviteEmail = (email: string) => email.trim() === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
