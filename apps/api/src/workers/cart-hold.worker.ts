import { prisma } from '@abaya/db';
import { logger } from '../lib/logger';
import { endExpiredHolds } from '../modules/cart/cart.holds';

const INTERVAL_MS = 60_000;
const BATCH = 500;

/**
 * Frees stock held by carts whose time ran out, once a minute. The items stay in
 * the cart. Holds also end when their cart is opened or someone else wants the item, so this
 * mostly keeps the stock shown in the store up to date. Returns a stop function.
 */
export function startCartHoldWorker(): () => void {
  const timer = setInterval(() => void sweep(), INTERVAL_MS);
  timer.unref();
  return () => clearInterval(timer);
}

let running = false;

async function sweep(): Promise<void> {
  if (running) return;
  running = true;
  try {
    let total = 0;
    let ended: number;
    do {
      ended = await endExpiredHolds(BATCH);
      total += ended;
    } while (ended === BATCH);
    // Abandoned carts. Never one that still holds stock: it would stay held forever.
    const { count: carts } = await prisma.cart.deleteMany({
      where: { expiresAt: { lt: new Date() }, items: { none: { holdExpiresAt: { not: null } } } },
    });
    if (total || carts) logger.info({ items: total, carts }, 'Released expired cart holds');
  } catch (err) {
    logger.error({ err }, 'Could not release expired cart holds, will retry');
  } finally {
    running = false;
  }
}
