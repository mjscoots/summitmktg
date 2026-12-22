import { useEffect } from 'react';
import { withSiteName } from '@/lib/pageTitles';

/** Names the browser tab after what the page shows, such as a lesson. Does nothing until the name is known. */
export function usePageTitle(name: string | null | undefined) {
  useEffect(() => {
    if (name?.trim()) document.title = withSiteName(name.trim());
  }, [name]);
}
