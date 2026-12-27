'use client';

import { useTranslations } from 'next-intl';
import { MinusIcon, PlusIcon } from '@/components/ui/icons';
import { maxQuantity, useCartStore, type CartLine } from '@/stores/cartStore';

export function QuantityStepper({ line, name }: { line: CartLine; name: string }) {
  const t = useTranslations('Cart');
  const setQuantity = useCartStore((s) => s.setQuantity);
  const { variant, quantity } = line;
  const step = 'grid size-11 place-items-center disabled:opacity-35';

  return (
    <div
      role="group"
      aria-label={t('quantity', { name })}
      className="inline-flex items-center rounded-full border border-espresso/35"
    >
      <button
        type="button"
        className={step}
        aria-label={t('decrease')}
        disabled={quantity <= 1}
        onClick={() => void setQuantity(variant.id, quantity - 1)}
      >
        <MinusIcon className="size-4" />
      </button>
      <span aria-live="polite" className="min-w-5 text-center">
        {quantity}
      </span>
      <button
        type="button"
        className={step}
        aria-label={t('increase')}
        disabled={quantity >= maxQuantity(variant, line)}
        onClick={() => void setQuantity(variant.id, quantity + 1)}
      >
        <PlusIcon className="size-4" />
      </button>
    </div>
  );
}
