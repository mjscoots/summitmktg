import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { setPageMeta } from '@/lib/pageMeta';
import { PublicContactActions, usePublicSchedulingUrl } from '@/components/recruiting/PublicContactActions';
import './IndustryPage.css';

const SLUGS: Record<string, string> = { pest: 'Pest', fiber: 'Fiber' };

interface IndustryData {
  vertical: string;
  label: string;
  description: string | null;
  public_note: string | null;
  how_it_works: string[];
  ranks: { name: string; value: number | null }[];
  leads: { full_name: string | null; avatar_url: string | null; intro: string | null }[];
}

export default function IndustryPage() {
  const { slug = '' } = useParams();
  const bookingUrl = usePublicSchedulingUrl();
  const isLife = slug.toLowerCase() === 'life';
  const vertical = SLUGS[slug.toLowerCase()];
  const [, setData] = useState<IndustryData | null>(null);
  const [loading, setLoading] = useState(true);
  const isPest = vertical === 'Pest';
  const steps = ['Train', 'Work the doors', 'The install gets done'];

  useEffect(() => {
    if (!vertical) {
      setLoading(false);
      return;
    }
    (async () => {
      const { data: res } = await (supabase as any).rpc('get_public_industry', { p_vertical: vertical });
      setData(res || null);
      setLoading(false);

    })();
  }, [vertical, slug]);

  useEffect(() => {
    const meta = isLife
      ? {
          title: 'Life insurance | Summit Trinity',
          description: 'Life insurance is its own lane at Summit Trinity. It requires a state license to sell. Request a seat and a manager will walk you through that step.',
        }
      : isPest
        ? {
            title: 'Pest control | Summit Trinity',
            description: 'Pest control is the summer lane at Summit Trinity. Homes and businesses. Starts run May through June. Request a seat.',
          }
        : vertical === 'Fiber'
          ? {
              title: 'Fiber internet | Summit Trinity',
              description: 'Fiber internet is the winter lane at Summit Trinity. Sold to homes, in person, year-round. Request a seat.',
            }
          : null;
    if (meta) setPageMeta({ ...meta, path: `/industries/${slug.toLowerCase()}` });
  }, [isLife, isPest, vertical, slug]);

  if (isLife) {
    return (
      <div className="gold-world industry-page min-h-screen bg-background flex flex-col relative">
        <main className="relative z-10 mx-auto w-full max-w-4xl flex-1 px-5 pb-20 pt-8 sm:px-6">
          <Link to="/" className="mb-6 inline-flex min-h-11 items-center gap-1.5 text-sm text-text-secondary transition-colors hover:text-foreground">
            <ArrowLeft className="w-4 h-4" /> Back home
          </Link>
          <h1 className="industry-label text-foreground mb-8">Life insurance</h1>
          <p className="max-w-2xl text-base text-muted-foreground">
            Its own lane. Families. Requires a state license to sell.
          </p>
          <p className="mt-3 max-w-2xl text-base text-muted-foreground">
            Life insurance is one of our three lanes, alongside pest control and fiber internet.
          </p>
          <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
            Leave your details and a manager will walk you through the licensing step.
          </p>
          <Link
            to="/apply/rookie?vertical=Life"
            className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-8 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90"
          >
            Apply <ArrowRight className="w-4 h-4" />
          </Link>
          <div className="mt-4">
            <PublicContactActions bookingUrl={bookingUrl} />
          </div>
        </main>
      </div>
    );
  }


  if (!vertical) {
    return (
      <div className="gold-world min-h-screen bg-background flex flex-col items-center justify-center gap-4 px-6">
        <h1 className="text-xl font-bold text-foreground">Page not found</h1>
        <p className="text-muted-foreground text-sm">That industry page doesn’t exist.</p>
        <Link to="/" className="micro-label text-primary">Back home</Link>
      </div>
    );
  }

  return (
    <div className="gold-world industry-page min-h-screen bg-background flex flex-col relative">
      <main className="relative z-10 mx-auto w-full max-w-4xl flex-1 px-5 pb-20 pt-8 sm:px-6">
        <Link to="/" className="mb-6 inline-flex min-h-11 items-center gap-1.5 text-sm text-text-secondary transition-colors hover:text-foreground">
          <ArrowLeft className="w-4 h-4" /> Back home
        </Link>

        <h1 className="industry-label text-foreground mb-8">
          {isPest ? 'Pest control' : 'Fiber internet'}
        </h1>

        <p className="mb-8 max-w-2xl text-base text-muted-foreground">
          {isPest ? 'The summer product. Homes and businesses.' : 'The winter product. Homes, in person. Sells year-round.'}
        </p>
        {loading && <p className="mb-4 text-sm text-muted-foreground" role="status">Loading…</p>}
        <div className="space-y-8">
          {isPest ? (
            <div className="space-y-3 max-w-2xl text-base text-muted-foreground">
              <p>You work an assigned area and sell pest control to homes and businesses. The season runs through August. Starts run May through June, and late-May college starts are welcome.</p>
              <p>Pest control is the main season. Fiber internet and life insurance are the other two lanes on the same team.</p>
            </div>
          ) : (
            <>
              <p className="max-w-2xl text-base text-muted-foreground">Sold to homes in areas where the network has already been built. Pest is the main season. Fiber internet also runs in the winter.</p>
              <section>
                <h2 className="mb-3 text-sm font-semibold text-text-muted">How it works</h2>
                <ol className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
                  {steps.map((step, i) => (
                    <li key={step} className="flex items-center gap-2 sm:gap-3">
                      <span className="inline-flex min-h-11 items-center text-sm text-foreground">{i + 1}. {step}</span>
                      {i < steps.length - 1 && <ArrowRight className="hidden sm:block w-3.5 h-3.5 text-muted-foreground" />}
                    </li>
                  ))}
                </ol>
              </section>
            </>
          )}

            <section className="pt-2">
              <Link
                to={`/apply/rookie?vertical=${vertical}`}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-8 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90"
              >
                Apply <ArrowRight className="w-4 h-4" />
              </Link>
              <div className="mt-4">
                <PublicContactActions bookingUrl={bookingUrl} />
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Sold before?{' '}
                <Link to={`/apply/veteran?vertical=${vertical}`} className="inline-flex min-h-11 items-center text-primary hover:underline">
                  Veteran application
                </Link>
              </p>
            </section>
        </div>
      </main>
    </div>
  );
}
