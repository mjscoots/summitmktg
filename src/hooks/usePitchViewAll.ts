import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { isManagerOrAbove } from '@/lib/roles';

const STORAGE_KEY = 'trinity_pitch_view_all';
const CHANGE_EVENT = 'trinity-pitch-view-all';

function readFlag() {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

/** Owner and managers (manager, president, admin, owner) may use View all. Regular reps never can. */
export function canUsePitchViewAll(realRole: string | null | undefined): boolean {
  return isManagerOrAbove(realRole);
}

/**
 * Owner and manager "View all" switch for Learn Your Pitch. It lives only in this
 * browser tab, follows the real role (never the view-as role) and writes no data:
 * it opens locked content for viewing and marks nothing passed.
 */
export function usePitchViewAll() {
  const { realRole } = useAuth();
  const canViewAll = canUsePitchViewAll(realRole);
  const [on, setOn] = useState(readFlag);

  // Every place that reads the switch on the same screen follows one change.
  useEffect(() => {
    const sync = () => setOn(readFlag());
    window.addEventListener(CHANGE_EVENT, sync);
    return () => window.removeEventListener(CHANGE_EVENT, sync);
  }, []);

  const setViewAll = useCallback((next: boolean) => {
    setOn(next);
    try {
      if (next) window.sessionStorage.setItem(STORAGE_KEY, '1');
      else window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage can be unavailable; the switch then lasts for this page only.
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return { canViewAll, viewAll: canViewAll && on, setViewAll };
}
