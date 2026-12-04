import { useEffect } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Wordmark } from '@/components/brand/Wordmark';
import { Button } from '@/components/ui/button';
import { setPageMeta } from '@/lib/pageMeta';

export default function ApplyChooser() {
  const { search } = useLocation();

  useEffect(() => {
    setPageMeta({
      title: 'Request a seat | Summit Trinity',
      description: 'Request a seat with Summit Trinity. A short form, then a call with the team. Starts run May through June.',
      path: '/apply',
    });
  }, []);

  // Audit 2026-12-04 - the chooser was an extra tap before the form. /apply now
  // opens the rookie form, which links to the veteran form. Chooser kept behind ?choose=1.
  if (!search.includes('choose=1')) return <Navigate to={`/apply/rookie${search}`} replace />;

  return (
    <main className="gold-world flex min-h-screen items-center justify-center bg-background px-5 py-12">
      <div className="w-full max-w-md text-center">
        <Wordmark variant="hero" height={100} className="mx-auto !h-auto w-full max-w-[280px]" />
        <h1 className="mt-8 text-3xl font-black text-foreground">Choose Your Path</h1>
        <div className="mt-8 flex flex-col gap-4">
          <Button asChild className="min-h-14 w-full">
            <Link to={`/apply/rookie${search}`}>Apply as Rookie</Link>
          </Button>
          <Button asChild variant="outline" className="min-h-14 w-full border border-border-strong">
            <Link to={`/apply/veteran${search}`}>Apply as Veteran</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}