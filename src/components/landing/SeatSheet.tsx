import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Loader2, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useApplicationSource } from '@/components/apply/IndustryStep';
import {
  pillarTokenFromSearch,
  referralFromSearch,
  saveApplicationSuccessContact,
} from '@/lib/applicationHandoff';
import { WELCOME_CLIP_URL, landingTrack } from '@/lib/landingTracking';
import { utmStoryLines } from '@/lib/utm';
import './landing.css';

/**
 * Landing overhaul, Dec 16 2026. The slide-up seat sheet.
 *
 * It saves through the same path as ApplyFlow: capture_apply_partial keyed by
 * 'trnty_apply_key', then the submit-application function. No new tables or
 * columns. A custom panel is used instead of the vaul drawer so the open
 * motion has the requested spring and the same markup can sit as a centred
 * panel on desktop.
 */

export type SeatType = 'rookie' | 'veteran';

const KEY_STORAGE = 'trnty_apply_key';
const CONTACT_STORAGE = 'trnty_apply_contact';
const OPEN_MS = 420;
const CLOSE_MS = 220;

/** Same wording as CONTACT_NOTE in ApplyFlow. */
const CONTACT_NOTE =
  'We save your name and number now, so someone from Trinity can call you even if you stop before the end.';

const emailOk = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

/** Same key format and storage as ApplyFlow, so one visit is one row. */
function applyKey(): string {
  try {
    const held = localStorage.getItem(KEY_STORAGE);
    if (held && held.length >= 8) return held;
    const made = `ak_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(KEY_STORAGE, made);
    return made;
  } catch {
    return `ak_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  }
}

/** Up to ten digits, with a leading country 1 dropped. */
export function phoneDigits(value: string): string {
  return value.replace(/\D/g, '').replace(/^1+/, '').slice(0, 10);
}

/** Live format: (602) 555-0123. No trailing punctuation, so backspace always works. */
export function formatPhone(value: string): string {
  const d = phoneDigits(value);
  if (!d) return '';
  if (d.length <= 3) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

interface SeatSheetProps {
  open: boolean;
  initialType: SeatType;
  onClose: () => void;
}

export function SeatSheet({ open, initialType, onClose }: SeatSheetProps) {
  const { toast } = useToast();
  const { source } = useApplicationSource();

  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const [type, setType] = useState<SeatType>(initialType);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [referral, setReferral] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [done, setDone] = useState(false);
  // The toast layer sits under this sheet, so the same failure text is also shown inline.
  const [failed, setFailed] = useState(false);
  const doneRef = useRef(false);
  doneRef.current = done;
  // Rendered in the same commit as the tap that opens it, and kept while it slides away.
  const show = open || rendered;

  const panelRef = useRef<HTMLDivElement | null>(null);
  const nameRef = useRef<HTMLInputElement | null>(null);
  const phoneRef = useRef<HTMLInputElement | null>(null);
  const emailRef = useRef<HTMLInputElement | null>(null);
  const cityRef = useRef<HTMLInputElement | null>(null);
  const doneButtonRef = useRef<HTMLButtonElement | null>(null);
  const keyRef = useRef('');
  const savingRef = useRef(false);
  const pendingStageRef = useRef<string | null>(null);
  const dragRef = useRef<{ startY: number; dy: number } | null>(null);

  // ?ref= or ?referral= lands in the optional "who told you" field.
  useEffect(() => {
    const ref = referralFromSearch(window.location.search);
    if (ref) setReferral(ref);
  }, []);

  // Open and close, with the panel kept mounted while it slides away.
  useEffect(() => {
    if (open) {
      setRendered(true);
      setClosing(false);
      setType(initialType);
      return;
    }
    if (!rendered) return;
    setClosing(true);
    const timer = window.setTimeout(() => {
      setRendered(false);
      setClosing(false);
      // A finished request starts clean the next time the sheet opens.
      if (doneRef.current) {
        setFullName('');
        setPhone('');
        setEmail('');
        setCity('');
        setDone(false);
        setAttempted(false);
      }
    }, CLOSE_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialType]);

  // A refresh comes back to the same row and the same contact details.
  useEffect(() => {
    if (!open) return;
    keyRef.current = applyKey();
    try {
      const held = JSON.parse(localStorage.getItem(CONTACT_STORAGE) || 'null') as
        | { fullName?: string; phone?: string; email?: string }
        | null;
      if (held?.fullName) setFullName((v) => v || held.fullName || '');
      if (held?.phone) setPhone((v) => v || formatPhone(held.phone || ''));
      if (held?.email) setEmail((v) => v || held.email || '');
    } catch {
      /* nothing held */
    }
  }, [open]);

  // Lock the page scroller (#root) while the sheet is up and put it back after.
  useEffect(() => {
    if (!show) return;
    const root = document.getElementById('root');
    if (!root) return;
    const previousOverflow = root.style.overflow;
    const previousOverscroll = root.style.overscrollBehavior;
    root.style.overflow = 'hidden';
    root.style.overscrollBehavior = 'none';
    return () => {
      root.style.overflow = previousOverflow;
      root.style.overscrollBehavior = previousOverscroll;
    };
  }, [show]);

  // Name gets focus inside the tap that opened the sheet, which is the only
  // moment iOS will raise the keyboard, and again once the panel has settled.
  useLayoutEffect(() => {
    if (!open) return;
    nameRef.current?.focus({ preventScroll: true });
    const timer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (panel && !panel.contains(document.activeElement)) nameRef.current?.focus({ preventScroll: true });
      panel?.querySelector('.seat-scroll')?.scrollTo({ top: 0 });
    }, OPEN_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (done) doneButtonRef.current?.focus({ preventScroll: true });
  }, [done]);

  // Esc closes; Tab stays inside the sheet.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const panel = panelRef.current;
      if (!panel) return;
      const items = Array.from(
        panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([tabindex="-1"]), video[controls]'),
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Room under the fields for the on-screen keyboard, so the button can be reached.
  useEffect(() => {
    if (!show) return;
    const viewport = window.visualViewport;
    const panel = panelRef.current;
    if (!viewport || !panel) return;
    const read = () => {
      const covered = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      panel.style.setProperty('--seat-kb', `${Math.round(covered)}px`);
    };
    read();
    viewport.addEventListener('resize', read);
    viewport.addEventListener('scroll', read);
    return () => {
      viewport.removeEventListener('resize', read);
      viewport.removeEventListener('scroll', read);
    };
  }, [show]);

  const digits = phoneDigits(phone);
  const valid =
    fullName.trim() !== '' && digits.length === 10 && emailOk(email.trim()) && city.trim() !== '';

  const firstInvalidField = () => {
    if (!fullName.trim()) return nameRef.current;
    if (digits.length !== 10) return phoneRef.current;
    if (!emailOk(email.trim())) return emailRef.current;
    if (!city.trim()) return cityRef.current;
    return null;
  };

  const latest = useRef({ fullName, phone, email, city, referral, honeypot, type });
  latest.current = { fullName, phone, email, city, referral, honeypot, type };

  const buildStory = () => {
    const cur = latest.current;
    return [
      'Interested in: Pest control',
      cur.referral.trim() ? `Heard from: ${cur.referral.trim()}` : '',
      `Applying as: ${cur.type === 'veteran' ? 'veteran' : 'rookie'}`,
      ...utmStoryLines(),
      'Landing: /',
    ]
      .filter(Boolean)
      .join('\n');
  };

  const savePartial = useCallback(
    async (stage: string) => {
      const v = latest.current;
      if (v.honeypot) return;
      const name = v.fullName.trim();
      const tel = v.phone.trim();
      if (!name || phoneDigits(tel).length !== 10) return;
      if (savingRef.current) {
        pendingStageRef.current = stage;
        return;
      }
      savingRef.current = true;
      try {
        try {
          localStorage.setItem(CONTACT_STORAGE, JSON.stringify({ fullName: name, phone: tel, email: v.email.trim() }));
        } catch {
          /* private mode */
        }
        let next: string | null = stage;
        while (next) {
          const s = next;
          next = null;
          const cur = latest.current;
          try {
            await supabase.rpc('capture_apply_partial' as never, {
              _key: keyRef.current || applyKey(),
              _fields: {
                first_name: cur.fullName.trim(),
                phone: cur.phone.trim(),
                email: cur.email.trim().toLowerCase(),
                city: cur.city.trim(),
                interest_reason: 'Pest control',
                story: buildStory(),
                apply_stage: s,
                source_code: source.source_code || '',
              },
            } as never);
          } catch (err) {
            console.error('Partial capture failed:', err);
          }
          next = pendingStageRef.current;
          pendingStageRef.current = null;
        }
      } finally {
        savingRef.current = false;
      }
    },
    [source.source_code],
  );

  const pickType = (next: SeatType) => {
    if (next === type) return;
    setType(next);
    landingTrack('seat_type', { type: next });
  };

  const submit = async () => {
    if (!valid || submitting) return;
    setSubmitting(true);
    setFailed(false);
    landingTrack('seat_submit', { type });
    try {
      await savePartial('submitting');
      const cleanEmail = email.trim().toLowerCase();
      const { data, error } = await supabase.functions.invoke('submit-application', {
        body: {
          application_type: type === 'veteran' ? 'vet' : 'rookie',
          full_name: fullName.trim(),
          email: cleanEmail,
          phone: phone.trim(),
          city_state: city.trim(),
          referral_source: referral.trim(),
          interested_in: ['Pest control'],
          sales_style: null,
          earnings_goal: null,
          experience: null,
          wants_call: false,
          vertical: 'Pest',
          previous_company: null,
          years_experience: null,
          source_type: source.source_type,
          source_code: source.source_code,
          referrer_user_id: source.referrer_user_id,
          partner_id: source.partner_id,
          pillar_token: pillarTokenFromSearch(window.location.search),
          website: honeypot,
          client_key: keyRef.current || null,
        },
      });

      if (error || (data as { error?: string } | null)?.error) {
        throw new Error((data as { error?: string } | null)?.error || 'rejected');
      }
      landingTrack('lead', { type });

      saveApplicationSuccessContact({ fullName: fullName.trim(), email: cleanEmail });
      try {
        localStorage.removeItem(KEY_STORAGE);
        localStorage.removeItem(CONTACT_STORAGE);
      } catch {
        /* private mode */
      }

      supabase.functions
        .invoke('send-welcome-email', {
          body: {
            email: cleanEmail,
            firstName: fullName.trim().split(' ')[0],
            applicationType: type === 'veteran' ? 'vet' : 'rookie',
          },
        })
        .catch((emailError) => {
          console.error('Welcome email failed:', emailError);
        });

      setDone(true);
    } catch (err) {
      console.error('Application submission error:', err);
      setFailed(true);
      toast({
        title: 'Submission Failed',
        description: 'That did not go through. Check the phone and email and try again.',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const onFormKeyDown = (event: React.KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== 'Enter') return;
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.tabIndex === -1) return;
    event.preventDefault();
    if (valid) {
      void submit();
      return;
    }
    setAttempted(true);
    const fields = Array.from(
      event.currentTarget.querySelectorAll<HTMLInputElement>('input:not([tabindex="-1"])'),
    ).filter((input) => input.getClientRects().length > 0);
    const current = fields.indexOf(target);
    const next = current >= 0 ? fields[current + 1] : undefined;
    (next || firstInvalidField())?.focus();
  };

  // Pull the handle down to close.
  const onDragStart = (event: React.PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button')) return;
    dragRef.current = { startY: event.clientY, dy: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (panelRef.current) panelRef.current.style.transition = 'none';
  };
  const onDragMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || !panelRef.current) return;
    drag.dy = Math.max(0, event.clientY - drag.startY);
    panelRef.current.style.transform = `translateY(${drag.dy}px)`;
  };
  const onDragEnd = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    const panel = panelRef.current;
    if (!drag || !panel) return;
    panel.style.transition = '';
    panel.style.transform = '';
    if (drag.dy > 110) onClose();
  };

  if (!show) return null;

  return createPortal(
    <div className="seat-sheet" data-state={closing || !open ? 'closing' : 'open'}>
      <div className="seat-backdrop" onClick={onClose} aria-hidden="true" />
      <div ref={panelRef} className="seat-panel" role="dialog" aria-modal="true" aria-labelledby="seat-sheet-title">
        <div
          className="seat-grip"
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
        >
          <span className="seat-handle" aria-hidden="true" />
          <div className="seat-title-row">
            <h2 id="seat-sheet-title" className="seat-title">Request a seat</h2>
            <button type="button" className="seat-close" onClick={onClose} aria-label="Close">
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="seat-scroll">
          {done ? (
            <div className="seat-done" role="status">
              <svg className="seat-check" viewBox="0 0 64 64" aria-hidden="true">
                <circle cx="32" cy="32" r="28" />
                <path d="M20 33.5 28.5 42 45 24" />
              </svg>
              <h3 className="seat-done-title">Seat requested.</h3>
              <p className="seat-done-body">We will have someone reach out and see if you are a good fit.</p>
              {WELCOME_CLIP_URL ? (
                <video className="seat-clip" src={WELCOME_CLIP_URL} muted playsInline controls preload="metadata" />
              ) : null}
              <a
                href="https://instagram.com/trntyhq"
                target="_blank"
                rel="noopener noreferrer"
                className="seat-link"
              >
                Questions first? DM SUMMIT on @trntyhq
              </a>
              <button ref={doneButtonRef} type="button" className="seat-submit" onClick={onClose}>Done</button>
            </div>
          ) : (
            <form
              className="seat-form"
              noValidate
              onKeyDown={onFormKeyDown}
              onSubmit={(event) => {
                event.preventDefault();
                if (!valid) {
                  setAttempted(true);
                  firstInvalidField()?.focus();
                  return;
                }
                void submit();
              }}
            >
              <div className="seat-toggle" role="group" aria-label="Applying as">
                <button type="button" aria-pressed={type === 'rookie'} onClick={() => pickType('rookie')}>
                  Rookie
                </button>
                <button type="button" aria-pressed={type === 'veteran'} onClick={() => pickType('veteran')}>
                  Veteran
                </button>
              </div>
              <p className="seat-helper">Sold before? Pick Veteran.</p>

              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                className="seat-honeypot"
              />

              <label className="seat-field">
                <span>Name</span>
                <input
                  ref={nameRef}
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoComplete="name"
                  autoCapitalize="words"
                  autoCorrect="off"
                  enterKeyHint="next"
                  aria-invalid={attempted && !fullName.trim()}
                />
              </label>
              <label className="seat-field">
                <span>Phone</span>
                <input
                  ref={phoneRef}
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(formatPhone(e.target.value))}
                  onBlur={() => { void savePartial('landing_contact'); }}
                  autoComplete="tel"
                  inputMode="tel"
                  maxLength={14}
                  enterKeyHint="next"
                  aria-invalid={attempted && digits.length !== 10}
                />
              </label>
              <label className="seat-field">
                <span>Email</span>
                <input
                  ref={emailRef}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  inputMode="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="next"
                  aria-invalid={attempted && !emailOk(email.trim())}
                />
              </label>
              <label className="seat-field">
                <span>City and state</span>
                <input
                  ref={cityRef}
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  autoComplete="address-level2"
                  enterKeyHint="next"
                  aria-invalid={attempted && !city.trim()}
                />
              </label>
              <label className="seat-field">
                <span>Who told you about Trinity (optional)</span>
                <input
                  type="text"
                  value={referral}
                  maxLength={80}
                  onChange={(e) => setReferral(e.target.value.slice(0, 80))}
                  autoComplete="off"
                  enterKeyHint="done"
                />
              </label>

              <p className="seat-note">
                {CONTACT_NOTE}{' '}
                <Link to="/privacy" className="seat-note-link">Privacy Policy</Link>
              </p>

              <div className="seat-actions">
                {failed && (
                  <p className="seat-error" role="alert">
                    That did not go through. Check the phone and email and try again.
                  </p>
                )}

                <button type="submit" className="seat-submit" disabled={submitting} aria-disabled={!valid}>
                  {submitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : null}
                  Request my seat
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default SeatSheet;
