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
  const [visible, setVisible] = useState(true);
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(!!entry?.isIntersecting));
    observer.observe(ref.current);
    return () => observer.disconnect();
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
          <FabricCanvas still={still} paused={!visible} onReady={() => setReady(true)} />
        </HideOnError>
      </div>
    </div>
  );
}
