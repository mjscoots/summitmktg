import { useCallback, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';

const STORAGE_KEY = 'trinity_pitch_view_all';

function readFlag() {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Owner and admin "View all" switch for Learn Your Pitch. It lives only in this
 * browser tab, follows the real role (never the view-as role) and writes no data:
 * it opens locked content for viewing and marks nothing passed.
 */
export function usePitchViewAll() {
  const { realRole } = useAuth();
  const canViewAll = realRole === 'owner' || realRole === 'admin';
  const [on, setOn] = useState(readFlag);

  const setViewAll = useCallback((next: boolean) => {
    setOn(next);
    try {
      if (next) window.sessionStorage.setItem(STORAGE_KEY, '1');
      else window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage can be unavailable; the switch then lasts for this page only.
    }
  }, []);

  return { canViewAll, viewAll: canViewAll && on, setViewAll };
}
