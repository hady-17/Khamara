'use client';

import { useState } from 'react';
import { useLocale } from 'next-intl';
import { localName } from '@/lib/formatters';
import { colorLabel, sizeLabel } from '@/lib/variants';
import { isShort, unitPrice, useCartStore, type CartLine } from '@/stores/cartStore';

/** What both cart views show for a line, and removing it once its exit animation ends. */
export function useCartLine(line: CartLine) {
  const locale = useLocale();
  const remove = useCartStore((s) => s.remove);
  const [leaving, setLeaving] = useState(false);
  const { product, variant, quantity } = line;

  return {
    name: localName(product, locale),
    details: `${colorLabel(variant.color, locale)} · ${sizeLabel(variant.size, locale)}`,
    image: product.images[0],
    href: `/products/${product.slug}`,
    total: unitPrice(line) * quantity,
    /** How many are left, when that is fewer than the cart holds. */
    shortTo: isShort(line) ? variant.availableQuantity : null,
    leaving,
    startRemoving: () => setLeaving(true),
    /** Animations inside the element also end here, so only its own counts. */
    onAnimationEnd: (event: React.AnimationEvent) => {
      if (leaving && event.target === event.currentTarget) void remove(variant.id);
    },
  };
}
