import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { pageTitleForPath } from '@/lib/pageTitles';

// The name index.html ships with, read before any page changes it.
const PUBLIC_TITLE = typeof document === 'undefined' ? '' : document.title;

/**
 * Sets the browser tab name on every navigation. It sits above the routes, so a page
 * that names itself (sign-in on /login, a lesson, a public page) still has the last word.
 */
export function RouteTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    const title = pageTitleForPath(pathname, PUBLIC_TITLE);
    if (title) document.title = title;
  }, [pathname]);
  return null;
}
