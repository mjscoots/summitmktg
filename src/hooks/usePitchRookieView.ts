import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { isManagerOrAbove } from '@/lib/roles';
import { isFirstYearRep } from '@/lib/trainingAccess';

const STORAGE_KEY = 'trinity_pitch_rookie_view';
const CHANGE_EVENT = 'trinity-pitch-rookie-view';

function readFlag() {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Who gets the Rookie view switch: managers and up on their real role (manager, president,
 * admin, owner) while what they are looking at is open. Returning reps who are not managers
 * and first-year reps never get it; someone already viewing as a first-year rep is locked anyway.
 */
export function canUsePitchRookieView(
  realRole: string | null | undefined,
  role: string | null | undefined,
  experience: string | null | undefined,
): boolean {
  return isManagerOrAbove(realRole) && !isFirstYearRep(role, experience);
}

/**
 * "Rookie view" for Learn Your Pitch: a manager sees the map and lessons locked exactly as a
 * first-year rep with the same video checks would. It lives only in this browser tab's
 * session, writes no data and marks nothing passed or unpassed. It changes Learn Your Pitch
 * only: the Sales Manual and Videos stay open for the manager.
 */
export function usePitchRookieView() {
  const { realRole, role, profile } = useAuth();
  const canRookieView = canUsePitchRookieView(realRole, role, profile?.experience);
  const [on, setOn] = useState(readFlag);

  // The map and every lesson on screen follow one change.
  useEffect(() => {
    const sync = () => setOn(readFlag());
    window.addEventListener(CHANGE_EVENT, sync);
    return () => window.removeEventListener(CHANGE_EVENT, sync);
  }, []);

  const setRookieView = useCallback((next: boolean) => {
    setOn(next);
    try {
      if (next) sessionStorage.setItem(STORAGE_KEY, '1');
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage can be unavailable; the switch then lasts for this page only.
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return { canRookieView, rookieView: canRookieView && on, setRookieView };
}
