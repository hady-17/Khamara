import {
  MAX_CART_ITEM_QUANTITY,
  type Cart,
  type ProductSummary,
  type Variant,
} from '@abaya/shared';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ApiRequestError, USE_MOCK } from '../lib/api';
import { callCart, mergeGuestCart } from '../lib/cart';
import { useAuthStore } from './authStore';

export type CartLine = {
  variant: Variant;
  product: ProductSummary;
  quantity: number;
  /** The line on the server. Not there on mock data. */
  itemId?: string;
  /**
   * When the stock held for this line is let go. null: it has been, so the pieces may sell
   * out. Not there on mock data, which has no holds.
   */
  holdExpiresAt?: string | null;
};

/** What happened: done, or the API's error code (OUT_OF_STOCK, CART_LIMIT, …). */
export type CartResult = { ok: true } | { ok: false; code: string };

type CartState = {
  lines: CartLine[];
  /** A guest's cart on the server. Customers' carts are found by who they are. */
  sessionId: string | null;
  /** False until the server has been asked, so an empty cart isn't shown by mistake. */
  ready: boolean;
  /** Asks the server for the cart. It also lets go of holds that ran out. */
  refresh: () => Promise<void>;
  /** Adds units of a variant. */
  add: (product: ProductSummary, variant: Variant, quantity?: number) => Promise<CartResult>;
  setQuantity: (variantId: string, quantity: number) => Promise<CartResult>;
  remove: (variantId: string) => Promise<void>;
  /** Forgets the cart here, after an order was placed from it. */
  clear: () => void;
  afterSignIn: () => Promise<void>;
  afterSignOut: () => void;
};

/** Pieces of this line that can be bought: what's free, plus what its own hold keeps. */
export const stockFor = (variant: Variant, line?: CartLine) =>
  variant.availableQuantity + (line?.holdExpiresAt ? line.quantity : 0);

/** Most units of a variant one cart can hold. */
export const maxQuantity = (variant: Variant, line?: CartLine) =>
  Math.min(stockFor(variant, line), MAX_CART_ITEM_QUANTITY);

/** A line whose hold ran out, and not enough is left. Checkout would refuse it. */
export const isShort = ({ variant, quantity, holdExpiresAt }: CartLine) =>
  holdExpiresAt === null && variant.availableQuantity < quantity;

export const unitPrice = ({ product, variant }: CartLine) =>
  variant.priceOverride ?? product.basePrice;

export const countItems = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity, 0);

export const subtotalOf = (lines: CartLine[]) =>
  lines.reduce((sum, line) => sum + unitPrice(line) * line.quantity, 0);

const done: CartResult = { ok: true };
const failed = (error: unknown): CartResult => ({
  ok: false,
  code: error instanceof ApiRequestError ? error.code : 'UNKNOWN',
});

/** One change at a time, in the order they were made: two quick taps must not make two carts. */
let queue: Promise<unknown> = Promise.resolve();
const inOrder = <T>(task: () => Promise<T>): Promise<T> => {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
};

const toLines = (cart: Cart): CartLine[] =>
  cart.items.map((item) => ({
    itemId: item.id,
    quantity: item.quantity,
    holdExpiresAt: item.holdExpiresAt,
    variant: item.variant,
    product: item.product,
  }));

/**
 * On mock data the cart lives in this browser. Otherwise it lives on the server, which
 * holds the stock for a while; this is a copy of it, and a guest's session id.
 */
export const useCartStore = create<CartState>()(
  persist(
    (set, get) => {
      /** Shows what the server says. Customers' carts need no session id. */
      const apply = (cart: Cart) =>
        set({
          lines: toLines(cart),
          sessionId: useAuthStore.getState().session ? null : cart.sessionId,
          ready: true,
        });
      const serverCall = (call: Omit<Parameters<typeof callCart>[0], 'sessionId'>) =>
        callCart({ ...call, sessionId: get().sessionId });

      return {
        lines: [],
        sessionId: null,
        ready: USE_MOCK,

        refresh: () =>
          USE_MOCK
            ? Promise.resolve()
            : inOrder(async () => {
                try {
                  apply(await serverCall({ path: '/cart' }));
                } catch {
                  // Offline, or the server is down: keep showing what we have.
                  set({ ready: true });
                }
              }),

        add: (product, variant, quantity = 1) => {
          if (USE_MOCK) {
            const { lines } = get();
            const current = lines.find((l) => l.variant.id === variant.id);
            const next = Math.min((current?.quantity ?? 0) + quantity, maxQuantity(variant));
            if (next < 1) return Promise.resolve({ ok: false, code: 'OUT_OF_STOCK' });
            const line = { product, variant, quantity: next };
            set({
              lines: current ? lines.map((l) => (l === current ? line : l)) : [...lines, line],
            });
            return Promise.resolve(done);
          }
          return inOrder(async () => {
            try {
              apply(
                await serverCall({
                  method: 'POST',
                  path: '/cart/items',
                  body: { variantId: variant.id, quantity },
                }),
              );
              return done;
            } catch (error) {
              return failed(error);
            }
          });
        },

        setQuantity: (variantId, quantity) => {
          const line = get().lines.find((l) => l.variant.id === variantId);
          if (!line) return Promise.resolve(done);
          const next = Math.max(1, Math.min(quantity, maxQuantity(line.variant, line)));
          const change = (lines: CartLine[]) =>
            lines.map((l) => (l.variant.id === variantId ? { ...l, quantity: next } : l));
          if (USE_MOCK) {
            set(({ lines }) => ({ lines: change(lines) }));
            return Promise.resolve(done);
          }
          const before = get().lines;
          set({ lines: change(before) });
          return inOrder(async () => {
            const itemId = get().lines.find((l) => l.variant.id === variantId)?.itemId;
            if (!itemId) return done;
            try {
              apply(
                await serverCall({
                  method: 'PATCH',
                  path: `/cart/items/${itemId}`,
                  body: { quantity: next },
                }),
              );
              return done;
            } catch (error) {
              // Put back what was shown, then what the server really has.
              set({ lines: before });
              void get().refresh();
              return failed(error);
            }
          });
        },

        remove: (variantId) => {
          const line = get().lines.find((l) => l.variant.id === variantId);
          set(({ lines }) => ({ lines: lines.filter((l) => l.variant.id !== variantId) }));
          if (USE_MOCK || !line?.itemId) return Promise.resolve();
          return inOrder(async () => {
            try {
              apply(await serverCall({ method: 'DELETE', path: `/cart/items/${line.itemId}` }));
            } catch {
              void get().refresh();
            }
          });
        },

        clear: () => set({ lines: [], sessionId: null }),

        afterSignIn: () => {
          if (USE_MOCK) return Promise.resolve();
          return inOrder(async () => {
            const { sessionId } = get();
            try {
              apply(
                sessionId ? await mergeGuestCart(sessionId) : await serverCall({ path: '/cart' }),
              );
            } catch {
              set({ ready: true });
            }
          });
        },

        afterSignOut: () => set({ lines: [], sessionId: null, ready: true }),
      };
    },
    {
      name: 'khamara-cart',
      version: 2,
      // On the server the cart is the server's: all that's kept here is a guest's session id.
      partialize: (state) => (USE_MOCK ? { lines: state.lines } : { sessionId: state.sessionId }),
      migrate: (persisted) => (USE_MOCK ? (persisted as object) : {}),
    },
  ),
);

// Signing in brings the guest's cart along; signing out leaves the customer's on the server.
if (typeof window !== 'undefined' && !USE_MOCK) {
  useAuthStore.subscribe((state, previous) => {
    const was = previous.session?.user.id;
    const is = state.session?.user.id;
    if (was === is) return;
    if (is) void useCartStore.getState().afterSignIn();
    else useCartStore.getState().afterSignOut();
  });
}
