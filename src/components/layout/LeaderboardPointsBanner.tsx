import { useState } from 'react';
import { Trophy, X } from 'lucide-react';

const KEY = 'lb-points-jan1-dismissed';

function dismissed(): boolean {
  try {
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

/** Dec 30 2026 (Mathew): one short line on every signed-in screen. Dismissed for this session only. No messages are sent. */
export function LeaderboardPointsBanner() {
  const [hidden, setHidden] = useState(dismissed);
  if (hidden) return null;
  return (
    <div role="status" data-points-banner className="flex items-center gap-2 border-b border-[#FFD700]/25 bg-[#FFD700]/10 px-4 py-1.5 lg:px-8">
      <Trophy className="h-3.5 w-3.5 shrink-0 text-[#FFD700]" strokeWidth={1.75} aria-hidden="true" />
      <p className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-foreground">Leaderboard points start January 1</p>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => {
          try { sessionStorage.setItem(KEY, '1'); } catch { /* private mode */ }
          setHidden(true);
        }}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
