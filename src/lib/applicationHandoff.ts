export const APPLICATION_SUCCESS_CONTACT_KEY = 'trnty_apply_success_contact';

export interface ApplicationSuccessContact {
  fullName: string;
  email: string;
}

export function applicationReferralPath(
  search: string,
  referral: { code?: string; pillarToken?: string },
): string {
  const params = new URLSearchParams(search);
  const code = referral.code?.trim().slice(0, 60);
  const pillarToken = referral.pillarToken?.trim().slice(0, 80);

  if (code) {
    params.set('ref', code);
    params.set('referral', code);
  }
  if (pillarToken) {
    params.set('pillar', pillarToken);
    params.set('referral', pillarToken);
  }

  const query = params.toString();
  return `/apply/rookie${query ? `?${query}` : ''}`;
}

export function referralFromSearch(search: string): string {
  const params = new URLSearchParams(search);
  return (params.get('referral') || params.get('ref') || '').trim().slice(0, 80);
}

export function pillarTokenFromSearch(search: string): string {
  return (new URLSearchParams(search).get('pillar') || '').trim().slice(0, 80);
}

export function saveApplicationSuccessContact(contact: ApplicationSuccessContact): void {
  try {
    sessionStorage.setItem(APPLICATION_SUCCESS_CONTACT_KEY, JSON.stringify({
      fullName: contact.fullName.trim().slice(0, 120),
      email: contact.email.trim().slice(0, 254),
    }));
  } catch {
    // The embed still renders without prefill when browser storage is unavailable.
  }
}

export function readApplicationSuccessContact(): ApplicationSuccessContact {
  try {
    const held = JSON.parse(sessionStorage.getItem(APPLICATION_SUCCESS_CONTACT_KEY) || 'null') as
      | { fullName?: unknown; email?: unknown }
      | null;
    return {
      fullName: typeof held?.fullName === 'string' ? held.fullName.slice(0, 120) : '',
      email: typeof held?.email === 'string' ? held.email.slice(0, 254) : '',
    };
  } catch {
    return { fullName: '', email: '' };
  }
}

export function calendlyEmbedUrl(baseUrl: string, contact: ApplicationSuccessContact): string {
  const url = new URL(baseUrl);
  const fullName = contact.fullName.trim();
  const email = contact.email.trim();
  if (fullName) url.searchParams.set('name', fullName);
  if (email) url.searchParams.set('email', email);
  return url.toString();
}
