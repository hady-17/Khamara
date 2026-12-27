'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/** A navigation that takes longer than this gets a progress bar. Quicker ones need none. */
const SHOW_AFTER_MS = 150;

/**
 * A thin bar under the top edge while the next page loads, so a slow click never looks
 * like nothing happened. It watches clicks on links to other pages of the store and
 * stops when the address changes.
 */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const here = `${pathname}?${search}`;
  // The address the slow click started from. The bar shows while the page is still there.
  const [leaving, setLeaving] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // When the address changes, the navigation is over.
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      setLeaving(null);
    },
    [here],
  );

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element).closest('a');
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
      const url = new URL(link.href, location.href);
      const current = location.pathname + location.search;
      if (url.origin !== location.origin || url.pathname + url.search === current) return;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setLeaving(here), SHOW_AFTER_MS);
    };
    // Capturing: Next's <Link> cancels the click, and cancelled clicks are skipped below.
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      clearTimeout(timer.current);
    };
  }, [here]);

  if (leaving !== here) return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5 origin-left animate-nav-progress bg-foil motion-reduce:scale-x-50 motion-reduce:animate-none rtl:origin-right"
    />
  );
}
