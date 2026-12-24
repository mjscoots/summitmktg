import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Camera, X } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { hasProfilePhoto } from '@/lib/inviteFunnel';

const DISMISS_KEY = 'photo-banner-dismissed';

function dismissedThisSession() {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

/** One quiet line across the top of the app for a signed-in person with no profile photo. Dismissed for the session only. */
export function ProfilePhotoBanner() {
  const { profile } = useAuth();
  const location = useLocation();
  const [dismissed, setDismissed] = useState(dismissedThisSession);

  // Nothing while the account is still loading, and nothing on the screen where the photo is added.
  if (!profile || hasProfilePhoto(profile.avatar_url) || dismissed || location.pathname === '/app/profile') return null;

  return (
    <div role="status" data-photo-banner className="flex items-center gap-3 border-b border-white/[0.08] bg-[#111113] px-4 py-2 lg:px-8 [.light_&]:border-border [.light_&]:bg-card">
      <Camera className="h-4 w-4 shrink-0 text-[#FF6A00]" strokeWidth={1.75} aria-hidden="true" />
      <p className="min-w-0 flex-1 text-[13px] leading-snug text-foreground">Add a profile photo to show up on the Active Roster</p>
      <Link to="/app/profile" className="inline-flex min-h-11 shrink-0 items-center rounded-lg bg-[#FF6A00] px-3 text-[13px] font-semibold text-white transition-colors hover:bg-[#FF7A1A]">
        Upload Photo
      </Link>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => {
          try { sessionStorage.setItem(DISMISS_KEY, '1'); } catch { /* private mode */ }
          setDismissed(true);
        }}
        className="flex h-11 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
