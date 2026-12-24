import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { PUBLIC_PARENT_SECTIONS } from '@/pages/Parents';

/**
 * Landing overhaul, Dec 16 2026. The three sections under the hero. Copy is
 * owner supplied; nothing here states a number, a pay figure or a claim that
 * was not given.
 */

const INSTAGRAM_DM_URL = 'https://instagram.com/trntyhq';
const DM_TEXT = 'DM SUMMIT on @trntyhq';

/** Swipe row on phones with dots that follow the card in view; a grid from md up. */
function Carousel({ label, columns, children }: { label: string; columns: 3 | 4; children: ReactNode }) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(0);
  const items = Children.toArray(children);

  const scrollToSlide = (index: number) => {
    const track = trackRef.current;
    const slide = track?.children[index] as HTMLElement | undefined;
    if (!track || !slide) return;
    const left = slide.getBoundingClientRect().left - track.getBoundingClientRect().left
      + track.scrollLeft + slide.offsetWidth / 2 - track.clientWidth / 2;
    track.scrollTo({ left, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  const read = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const center = track.scrollLeft + track.clientWidth / 2;
    let best = 0;
    let bestDistance = Infinity;
    Array.from(track.children).forEach((child, i) => {
      const el = child as HTMLElement;
      const distance = Math.abs(el.offsetLeft - track.offsetLeft + el.offsetWidth / 2 - center);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = i;
      }
    });
    setActive(best);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        read();
      });
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      track.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [read]);

  return (
    <div className="landing-carousel" data-columns={columns}>
      <div ref={trackRef} className="landing-track" role="list" aria-label={label}>
        {items.map((item, i) => (
          <div key={i} role="listitem" className="landing-slide" data-active={i === active ? 'true' : 'false'}>
            {item}
          </div>
        ))}
      </div>
      <div className="landing-carousel-controls" role="group" aria-label={`${label} slides`}>
        <button type="button" className="landing-carousel-arrow" aria-label={`Previous ${label} slide`} disabled={active === 0} onClick={() => scrollToSlide(active - 1)}>
          <ChevronLeft aria-hidden="true" />
        </button>
        <div className="landing-dots">
          {items.map((_, i) => (
            <button key={i} type="button" className="landing-dot-button" aria-label={`${label}: slide ${i + 1} of ${items.length}`} aria-current={i === active ? 'true' : undefined} onClick={() => scrollToSlide(i)}>
              <span className="landing-dot" data-active={i === active ? 'true' : 'false'} />
            </button>
          ))}
        </div>
        <button type="button" className="landing-carousel-arrow" aria-label={`Next ${label} slide`} disabled={active === items.length - 1} onClick={() => scrollToSlide(active + 1)}>
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

const STEPS = [
  { title: 'Train', body: 'Training from day one.' },
  { title: 'Fly out', body: 'Reps relocate to the summer sales market.' },
  { title: 'Knock', body: 'Work an assigned area and sell to residents.' },
  { title: 'Retreat', body: 'Details on your call with the team.' },
] as const;

export function Timeline() {
  return (
    <section id="how-it-works" className="landing-section" data-landing-section="how-it-works">
      <h2 className="landing-title" data-lr>How the summer works</h2>
      <Carousel label="How the summer works" columns={4}>
        {STEPS.map((step, i) => (
          <article key={step.title} className="landing-card" data-lr>
            <p className="landing-step-number">{String(i + 1).padStart(2, '0')}</p>
            <h3 className="landing-card-title">{step.title}</h3>
            <p className="landing-card-body">{step.body}</p>
          </article>
        ))}
      </Carousel>
    </section>
  );
}

function FounderVideo() {
  const [playing, setPlaying] = useState(false);
  return (
    <div className="landing-video">
      {playing ? (
        <iframe
          src="https://www.youtube-nocookie.com/embed/TTQe2NKXHYQ?autoplay=1"
          title="Hear From One Of Our Founders"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      ) : (
        <button type="button" onClick={() => setPlaying(true)} aria-label="Play Hear From One Of Our Founders">
          <img src="https://i.ytimg.com/vi/TTQe2NKXHYQ/hqdefault.jpg" alt="" width={480} height={360} loading="lazy" decoding="async" />
          <span className="landing-video-shade" />
          <span className="landing-video-play">
            <Play className="ml-1 h-6 w-6 fill-current" aria-hidden="true" />
          </span>
        </button>
      )}
    </div>
  );
}

export function ProofCards() {
  return (
    <section id="proof" className="landing-section" data-landing-section="proof">
      <h2 className="landing-title" data-lr>Why Trinity</h2>
      <Carousel label="Why Trinity" columns={3}>
        <article className="landing-card landing-card-media" data-lr>
          <FounderVideo />
          <h3 className="landing-card-title">From the founders</h3>
        </article>
        <article className="landing-card" data-lr>
          <h3 className="landing-card-title">Supervision</h3>
          <p className="landing-card-body">
            Every rep has a direct manager, meets with that manager weekly, and can reach a manager by phone while
            they are in the field.
          </p>
        </article>
        <article className="landing-card" data-lr>
          <h3 className="landing-card-title">Not for everyone</h3>
          <p className="landing-card-body">
            This is hard work. If you want something that asks very little of you, this is probably not it.
          </p>
        </article>
      </Carousel>
    </section>
  );
}

function parentBody(key: string, text: string): ReactNode {
  if (key !== 'parents_questions') return text;
  return text.split(DM_TEXT).flatMap((part, i) =>
    i === 0
      ? [part]
      : [
          <a key={i} href={INSTAGRAM_DM_URL} target="_blank" rel="noopener noreferrer" className="landing-inline-link">
            {DM_TEXT}
          </a>,
          part,
        ],
  );
}

export function ParentsFaq() {
  return (
    <section id="parents" className="landing-section landing-section-narrow" data-landing-section="parents">
      <h2 className="landing-title" data-lr>For parents</h2>
      <div data-lr>
        <Accordion type="single" collapsible className="landing-accordion">
          {PUBLIC_PARENT_SECTIONS.map((section) => (
            <AccordionItem key={section.key} value={section.key} className="landing-accordion-item">
              <AccordionTrigger className="landing-accordion-trigger">{section.heading}</AccordionTrigger>
              <AccordionContent className="landing-accordion-body">
                {parentBody(section.key, section.fallback)}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        <Link to="/parents" className="landing-text-link">Full parent page</Link>
      </div>
    </section>
  );
}
