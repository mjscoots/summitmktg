import { useCallback, useEffect, useLayoutEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, LogIn } from 'lucide-react';
import { MountainScene } from '@/components/brand/MountainScene';
import { ReferrerLine } from '@/components/recruiting/ReferrerLine';
import { useCoverMedia } from '@/hooks/useCoverMedia';
import { SeatSheet, type SeatType } from '@/components/landing/SeatSheet';
import { ParentsFaq, ProofCards, Timeline } from '@/components/landing/LandingSections';
import { landingTrack } from '@/lib/landingTracking';
import { captureUtm } from '@/lib/utm';
import '@/components/landing/landing.css';

/**
 * Landing overhaul, Dec 16 2026 (approved by Mathew). The public front door.
 * Index.tsx and every cover file are unchanged; RootRoute decides which one
 * renders. All styles live in landing.css under .landing-root.
 */

const PAGE_BLACK = '#0A0A0A';

/** The range reads these from its nearest .public-world, so it stays dark for every visitor. */
const SCENE_VARS = {
  '--background': '0 0% 4%',
  '--range-1': '#4E5868',
  '--range-2': '#3B4352',
  '--range-3': '#2A303B',
  '--range-4': '#1B1F27',
  '--range-5': '#0F1116',
} as CSSProperties;

/**
 * Two clear doors, so a signed rep never fills in the application by mistake:
 * apply for a seat, or log in to the rep portal.
 */
function SeatPaths({ onApply, reveal = false }: { onApply: () => void; reveal?: boolean }) {
  return (
    <div className="landing-paths" {...(reveal ? { 'data-lr': '' } : {})}>
      <div className="landing-path">
        <button type="button" className="landing-cta landing-cta-apply" onClick={onApply}>
          Request a Seat
          <ArrowRight aria-hidden="true" />
        </button>
        <p className="landing-path-note">New to Summit? Apply for a 2027 pest control seat.</p>
      </div>
      <div className="landing-path">
        <Link to="/login" className="landing-cta landing-cta-login">
          <LogIn aria-hidden="true" />
          Signed Rep Login
        </Link>
        <p className="landing-path-note">Already signed? Log in to your rep portal.</p>
      </div>
    </div>
  );
}

export default function Landing() {
  const media = useCoverMedia();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetType, setSheetType] = useState<SeatType>('rookie');

  // Drop the static first screen before paint and paint the page behind the
  // app black, so there is no white flash and no white overscroll. The
  // previous values come back when this page leaves.
  useLayoutEffect(() => {
    document.getElementById('boot-cover')?.remove();
    const html = document.documentElement;
    const body = document.body;
    const previousHtml = html.style.backgroundColor;
    const previousBody = body.style.backgroundColor;
    html.style.backgroundColor = PAGE_BLACK;
    body.style.backgroundColor = PAGE_BLACK;
    return () => {
      html.style.backgroundColor = previousHtml;
      body.style.backgroundColor = previousBody;
    };
  }, []);

  useEffect(() => {
    captureUtm();
    landingTrack('landing_view');
  }, []);

  // Fade and rise, and one section_view per section. The observer uses the
  // viewport, which is correct even though #root is the scroll container.
  useEffect(() => {
    const root = document.querySelector('.landing-root');
    if (!root) return;
    const reveals = Array.from(root.querySelectorAll<HTMLElement>('[data-lr]'));
    const sections = Array.from(root.querySelectorAll<HTMLElement>('[data-landing-section]'));
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || typeof IntersectionObserver === 'undefined') {
      reveals.forEach((el) => el.classList.add('is-in'));
      if (typeof IntersectionObserver === 'undefined') return;
    }
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-in');
          revealObserver.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    if (!reduce) reveals.forEach((el) => revealObserver.observe(el));
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const name = (entry.target as HTMLElement).dataset.landingSection || '';
          landingTrack('section_view', { section: name });
          sectionObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.25 },
    );
    sections.forEach((el) => sectionObserver.observe(el));
    return () => {
      revealObserver.disconnect();
      sectionObserver.disconnect();
    };
  }, []);

  const openSheet = useCallback((type: SeatType) => {
    setSheetType(type);
    setSheetOpen(true);
    landingTrack('seat_open', { type });
  }, []);

  const toParents = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById('parents')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <div className="landing-root">
      <main>
        <section className="landing-hero">
          <div className="landing-backdrop gold-world public-world" style={SCENE_VARS} aria-hidden="true">
            {media.video ? (
              <video className="landing-media" src={media.video} autoPlay muted loop playsInline />
            ) : media.image ? (
              <img className="landing-media" src={media.image} alt="" />
            ) : null}
            {(media.video || media.image) && <div className="landing-scrim" />}
            <MountainScene pointerParallax />
            <div className="landing-backdrop-fade" />
          </div>

          <div className="landing-hero-content">
            <p className="landing-eyebrow">Summit Trinity · Pest control</p>
            <h1 className="landing-headline">Get paid to sell. Travel. Lead.</h1>
            <ReferrerLine />
            <p className="landing-proof-line">Summer 2027 pest control. Every rep has a direct manager.</p>
            <SeatPaths onApply={() => openSheet('rookie')} />
            <div className="landing-hero-links">
              <button type="button" className="landing-text-link" onClick={toParents}>For parents</button>
              <button type="button" className="landing-text-link" onClick={() => openSheet('veteran')}>
                Veteran seat
              </button>
            </div>
            <p className="landing-small">Starts run May through June. Late-May college starts welcome.</p>
          </div>
        </section>

        <Timeline />
        <ProofCards />
        <ParentsFaq />

        <section className="landing-final">
          <SeatPaths onApply={() => openSheet('rookie')} reveal />
        </section>
      </main>

      <footer className="landing-footer">
        <p className="landing-footer-brand">Summit Trinity</p>
        <nav className="landing-footer-links" aria-label="Footer">
          <Link to="/parents">For parents</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/login">Signed Rep Login</Link>
          <a href="https://www.instagram.com/summitmktgsales/" target="_blank" rel="noopener noreferrer">
            @summitmktgsales
          </a>
        </nav>
      </footer>

      <SeatSheet open={sheetOpen} initialType={sheetType} onClose={() => setSheetOpen(false)} />
    </div>
  );
}
