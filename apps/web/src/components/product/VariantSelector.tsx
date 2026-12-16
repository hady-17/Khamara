'use client';

import { useId } from 'react';
import type { Variant } from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { cx } from '@/lib/utils';
import { colorHex, colorLabel, sizeLabel } from '@/lib/variants';

type Props = {
  colors: string[];
  color: string;
  onColor: (color: string) => void;
  /** Variants in the chosen colour, one per size. */
  variants: Variant[];
  selected: Variant | undefined;
  onSelect: (variant: Variant) => void;
};

const focusRing =
  'has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-foil-deep';

/** Colour and size as radio groups, so arrow keys and screen readers work as expected. */
export function VariantSelector({ colors, color, onColor, variants, selected, onSelect }: Props) {
  const t = useTranslations('Product');
  const locale = useLocale();
  const id = useId();

  return (
    <>
      <fieldset>
        <legend className="mb-3">
          <span className="font-medium">{t('color')}:</span> {colorLabel(color, locale)}
        </legend>
        <div className="flex flex-wrap gap-3">
          {colors.map((c) => (
            <label
              key={c}
              className={cx(
                'relative size-10 cursor-pointer rounded-full ring-offset-3 ring-offset-ivory',
                c === color ? 'ring-2 ring-forest' : 'ring-1 ring-espresso/30',
                focusRing,
              )}
              style={{ backgroundColor: colorHex(c) }}
            >
              <input
                type="radio"
                name={`${id}-color`}
                checked={c === color}
                onChange={() => onColor(c)}
                className="sr-only"
                aria-label={colorLabel(c, locale)}
              />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-3 font-medium">{t('size')}</legend>
        <div className="flex flex-wrap gap-2.5">
          {variants.map((variant) => {
            const soldOut = variant.availableQuantity === 0;
            const active = variant.id === selected?.id;
            const label = sizeLabel(variant.size, locale);
            return (
              <label
                key={variant.id}
                className={cx(
                  'relative grid h-12 min-w-16 place-items-center rounded-lg border px-4',
                  soldOut
                    ? 'cursor-not-allowed border-espresso/20 text-espresso/60 line-through'
                    : active
                      ? 'cursor-pointer border-forest bg-forest text-ivory'
                      : 'cursor-pointer border-espresso/40 hover:border-forest',
                  focusRing,
                )}
              >
                <input
                  type="radio"
                  name={`${id}-size`}
                  checked={active}
                  disabled={soldOut}
                  onChange={() => onSelect(variant)}
                  className="sr-only"
                  aria-label={soldOut ? t('unavailable', { size: label }) : label}
                />
                <span aria-hidden="true">{label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </>
  );
}
