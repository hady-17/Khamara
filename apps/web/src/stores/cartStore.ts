import { MAX_CART_ITEM_QUANTITY, type ProductSummary, type Variant } from '@abaya/shared';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type CartLine = {
  variant: Variant;
  product: ProductSummary;
  quantity: number;
};

type CartState = {
  lines: CartLine[];
  /** Adds units of a variant, up to what's in stock. */
  add: (product: ProductSummary, variant: Variant, quantity?: number) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
};

/** Most units of a variant one cart can hold. */
export const maxQuantity = (variant: Variant) =>
  Math.min(variant.availableQuantity, MAX_CART_ITEM_QUANTITY);

export const unitPrice = ({ product, variant }: CartLine) =>
  variant.priceOverride ?? product.basePrice;

export const countItems = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity, 0);

export const subtotalOf = (lines: CartLine[]) =>
  lines.reduce((sum, line) => sum + unitPrice(line) * line.quantity, 0);

/**
 * The cart lives in localStorage while the store runs on mock data. Phase 4 moves
 * it to /api/cart, which also holds the stock for a limited time.
 */
export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      add: (product, variant, quantity = 1) =>
        set(({ lines }) => {
          const current = lines.find((l) => l.variant.id === variant.id);
          const next = Math.min((current?.quantity ?? 0) + quantity, maxQuantity(variant));
          if (next < 1) return { lines };
          const line = { product, variant, quantity: next };
          return {
            lines: current ? lines.map((l) => (l === current ? line : l)) : [...lines, line],
          };
        }),
      setQuantity: (variantId, quantity) =>
        set(({ lines }) => ({
          lines: lines.map((l) =>
            l.variant.id === variantId
              ? { ...l, quantity: Math.max(1, Math.min(quantity, maxQuantity(l.variant))) }
              : l,
          ),
        })),
      remove: (variantId) =>
        set(({ lines }) => ({ lines: lines.filter((l) => l.variant.id !== variantId) })),
      clear: () => set({ lines: [] }),
    }),
    { name: 'khamara-cart', version: 1 },
  ),
);
