import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { setPageMeta } from '@/lib/pageMeta';
import { PublicContactActions, usePublicSchedulingUrl } from '@/components/recruiting/PublicContactActions';

interface Section {
  key: string;
  heading: string;
  fallback: string;
}

const INSTAGRAM_URL = 'https://instagram.com/trntyhq';

/**
 * Section body text. Only the Questions fallback differs: the DM SUMMIT call to
 * action becomes a link there, since that fallback tells parents to reach out
 * that way. Every other section renders its text exactly as before.
 */
function renderSectionBody(section: Section) {
  if (section.key !== 'parents_questions') return section.fallback;
  return section.fallback.split(/(DM SUMMIT on @trntyhq)/).map((part, i) =>
    part === 'DM SUMMIT on @trntyhq' ? (
      <a
        key={i}
        href={INSTAGRAM_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary hover:underline"
      >
        DM SUMMIT on @trntyhq
      </a>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

/** Honest factual defaults - the owner can replace any of these from the admin panel. */
export const PARENT_SECTIONS: Section[] = [
  {
    key: 'parents_what_it_is',
    heading: 'What the job actually is',
    fallback:
      'Trinity trains and fields door-to-door sales reps. Reps work an assigned area and sell service agreements directly to residents. It is commission-based sales work, not an hourly job, and it runs roughly from May through August. Trinity also runs a smaller fiber internet line in the winter and is starting a life insurance line.',

  },
  {
    key: 'parents_housing',
    heading: 'Housing and living arrangements',
    fallback:
      'Reps relocate to the summer sales market and live in shared housing arranged by the team, usually apartments with two to four reps per unit. Housing costs are disclosed before the season starts and are deducted from commissions rather than paid up front.',
  },
  {
    key: 'parents_safety',
    heading: 'Safety and supervision',
    fallback:
      'Reps work in daylight hours in assigned neighborhoods, are driven to and from their areas in team car groups, and check in with a manager every day. Every rep has a direct manager they meet with weekly, and there is always a manager reachable by phone while reps are in the field.',
  },
  {
    key: 'parents_pay',
    heading: 'How pay works',
    fallback:
      'Pay is commission on serviced accounts. A rep earns a percentage of the revenue their accounts generate once service is performed, and the percentage increases as total revenue increases. Because it is commission, earnings depend entirely on how much the rep sells and how many of those accounts stay serviced. There is no guaranteed income and no earnings promise.',
  },
  {
    key: 'parents_expectations',
    heading: 'What we expect from your student',
    fallback:
      'A full summer commitment, a consistent daily work schedule, attendance at weekly team meetings, and honesty with customers. Reps who follow the training and put in the hours generally finish the summer with real sales experience and savings.',
  },
  {
    key: 'parents_questions',
    heading: 'Questions',
    fallback:
      'Questions? DM SUMMIT on @trntyhq.',
  },
];

const PUBLIC_PARENT_SECTIONS: Section[] = [
  {
    key: 'parents_what_it_is',
    heading: 'What the work is',
    fallback: 'Summit Trinity is a sales organization run by Mathew. We train and field sales reps in pest control, fiber internet, and life insurance. Reps work an assigned area and sell to residents.\n\nThe main season runs through August. Starts run May through June, and late-May college starts are welcome. Fiber internet also runs in the winter. Life insurance is its own lane and requires a state license.',
  },
  {
    key: 'parents_safety',
    heading: 'Supervision',
    fallback: 'Every rep has a direct manager, meets with that manager weekly, and can reach a manager by phone while they are in the field. Weekly team meetings are part of the season.\n\nWe expect a full summer commitment and honesty with customers.',
  },
  {
    key: 'parents_questions',
    heading: 'Questions',
    fallback: 'Questions? DM SUMMIT on @trntyhq.',
  },
];

export default function Parents() {
  const bookingUrl = usePublicSchedulingUrl();

  useEffect(() => {
    setPageMeta({
      title: 'Information for parents | Summit Trinity',
      description:
        'What your student would actually do on a Summit Trinity season, how they are supervised, and how to reach the team.',
      path: '/parents',
    });
  }, []);

  return (
    <div className="gold-world min-h-screen bg-background">
      <header className="border-b border-border py-14">
        <div className="mx-auto max-w-3xl px-6">
          <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.22em] text-primary">
            For parents
          </p>
          <h1 className="text-3xl font-black tracking-tight text-foreground md:text-4xl">
            Information for parents
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
            This page is the facts on the work and how your student is looked after. Questions belong on a call, or DM SUMMIT on @trntyhq.
          </p>
        </div>
      </header>

      <main className="py-12">
        <div className="mx-auto max-w-3xl space-y-4 px-6">
          {PUBLIC_PARENT_SECTIONS.map((s) => (
            <section key={s.key} className="rounded-xl border border-border bg-card/60 p-6">
              <h2 className="text-lg font-bold text-foreground">{s.heading}</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                {renderSectionBody(s)}
              </p>
            </section>
          ))}
          <PublicContactActions bookingUrl={bookingUrl} />
        </div>
      </main>

      <footer className="border-t border-border py-8">
        <div className="mx-auto flex max-w-4xl flex-col items-center justify-between gap-4 px-6 md:flex-row">
          <span className="text-sm text-muted-foreground">Trinity © 2026</span>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link
              to="/apply/rookie"
              className="inline-flex min-h-11 items-center rounded-xl px-2 text-sm text-muted-foreground transition-colors hover:text-primary"
            >
              Start an application
            </Link>
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center rounded-xl px-2 text-sm text-muted-foreground transition-colors hover:text-primary"
            >
              DM SUMMIT on @trntyhq
            </a>
            <Link
              to="/recruiting"
              className="inline-flex min-h-11 items-center rounded-xl px-2 text-sm text-muted-foreground transition-colors hover:text-primary"
            >
              Back to the season page
            </Link>
            <Link
              to="/privacy"
              className="inline-flex min-h-11 items-center rounded-xl px-2 text-sm text-muted-foreground transition-colors hover:text-primary"
            >
              Privacy
            </Link>
            <Link
              to="/terms"
              className="inline-flex min-h-11 items-center rounded-xl px-2 text-sm text-muted-foreground transition-colors hover:text-primary"
            >
              Terms
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
