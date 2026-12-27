'use client';

import { useEffect } from 'react';
import { useCartStore } from '@/stores/cartStore';

/**
 * Keeps the cart on screen in step with the server: loads it, and asks again whenever the
 * tab comes back, since holds run out while it is away.
 */
export function CartSync() {
  const refresh = useCartStore((s) => s.refresh);

  useEffect(() => {
    void refresh();
    const onVisible = () => document.visibilityState === 'visible' && void refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refresh]);

  return null;
}
