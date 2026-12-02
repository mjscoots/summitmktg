import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { loadSchedulingUrl, SCHEDULING_FALLBACK } from '@/lib/scheduling';

export function usePublicSchedulingUrl() {
  const [url, setUrl] = useState(SCHEDULING_FALLBACK);

  useEffect(() => {
    let active = true;
    loadSchedulingUrl().then((loaded) => {
      if (!active || !loaded) return;
      try {
        const parsed = new URL(loaded);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') setUrl(parsed.href);
      } catch {
        // Keep the known booking URL when the setting is not a web address.
      }
    });
    return () => { active = false; };
  }, []);

  return url;
}

// #1240: Mathew's calendar link is no longer shown on public pages (his words, Dec 1 2026).
// bookingUrl is kept in the signature so callers do not change.
export function PublicContactActions({ bookingUrl: _bookingUrl, showDm = true }: { bookingUrl: string; showDm?: boolean }) {
  if (!showDm) return null;
  return (
    <div className="flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap">
      {showDm && (
        <Button asChild variant="outline" className="min-h-12 border border-border-strong px-6">
          <a href="https://instagram.com/trntyhq" target="_blank" rel="noopener noreferrer">DM SUMMIT on @trntyhq</a>
        </Button>
      )}
    </div>
  );
}