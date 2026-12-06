import { expect, test } from 'bun:test';
import {
  applicationReferralPath,
  calendlyEmbedUrl,
  referralFromSearch,
} from '../applicationHandoff';

const BOOKING_URL = 'https://calendly.com/mathewjoyce/interviews';

test('a pillar link keeps its token, vertical and market on the rookie application', () => {
  const path = applicationReferralPath('?vertical=Pest&market=Phoenix', { pillarToken: 'pillar123' });
  const [pathname, query] = path.split('?');
  const params = new URLSearchParams(query);
  expect(pathname).toBe('/apply/rookie');
  expect(params.get('pillar')).toBe('pillar123');
  expect(params.get('referral')).toBe('pillar123');
  expect(params.get('vertical')).toBe('Pest');
  expect(params.get('market')).toBe('Phoenix');
});

test('a personal link supplies both ref and referral without dropping options', () => {
  const path = applicationReferralPath('?vertical=Pest&market=Mesa', { code: 'coltonjoyce' });
  const params = new URLSearchParams(path.split('?')[1]);
  expect(params.get('ref')).toBe('coltonjoyce');
  expect(params.get('referral')).toBe('coltonjoyce');
  expect(params.get('vertical')).toBe('Pest');
  expect(params.get('market')).toBe('Mesa');
});

test('the form accepts ref when referral is absent and prefers an explicit referral', () => {
  expect(referralFromSearch('?ref=coltonjoyce')).toBe('coltonjoyce');
  expect(referralFromSearch('?ref=other&referral=Mathew')).toBe('Mathew');
  expect(referralFromSearch('')).toBe('');
});

test('Calendly receives the saved name and email', () => {
  const url = new URL(calendlyEmbedUrl(BOOKING_URL, {
    fullName: 'Jane Recruit',
    email: 'jane@example.com',
  }));
  expect(url.origin + url.pathname).toBe(BOOKING_URL);
  expect(url.searchParams.get('name')).toBe('Jane Recruit');
  expect(url.searchParams.get('email')).toBe('jane@example.com');
});

test('Calendly still renders without prefill data', () => {
  const url = new URL(calendlyEmbedUrl(BOOKING_URL, { fullName: '', email: '' }));
  expect(url.origin + url.pathname).toBe(BOOKING_URL);
  expect(url.searchParams.has('name')).toBe(false);
  expect(url.searchParams.has('email')).toBe(false);
});
