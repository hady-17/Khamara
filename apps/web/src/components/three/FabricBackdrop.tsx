'use client';

import { Component, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { cx } from '@/lib/utils';

// three.js is large and only draws in the browser, so it loads after the page.
const FabricCanvas = dynamic(() => import('./FabricCanvas'), { ssr: false });

/** If WebGL isn't available, the painted folds underneath stay visible. */
class HideOnError extends Component<React.PropsWithChildren, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * Forest green satin that fills its container. CSS folds show at once; the 3D
 * cloth fades in over them, stops while off screen, and holds still for people
 * who prefer reduced motion.
 */
export function FabricBackdrop() {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [armed, setArmed] = useState(false);
  const [visible, setVisible] = useState(true);
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(!!entry?.isIntersecting));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  // The painted folds are the first paint. The 3D cloth starts once the page has settled,
  // and not at all for people who asked their browser to save data.
  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } })
      .connection;
    if (connection?.saveData) return;
    const start = () => setArmed(true);
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(start, { timeout: 2500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(start, 1200);
    return () => clearTimeout(id);
  }, []);

  return (
    <div ref={ref} aria-hidden="true" className="absolute inset-0 bg-satin">
      <div
        className={cx(
          'absolute inset-0 transition-opacity duration-1000',
          ready ? 'opacity-100' : 'opacity-0',
        )}
      >
        <HideOnError>
          {armed && <FabricCanvas still={still} paused={!visible} onReady={() => setReady(true)} />}
        </HideOnError>
      </div>
    </div>
  );
}
