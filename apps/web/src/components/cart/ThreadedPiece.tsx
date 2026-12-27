'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Price } from '@/components/ui/Price';
import { Link } from '@/i18n/navigation';
import { cx } from '@/lib/utils';
import type { CartLine } from '@/stores/cartStore';
import { QuantityStepper } from './QuantityStepper';
import { useCartLine } from './useCartLine';

type Props = { line: CartLine; onNavigate: () => void };

/** A cart line in the side panel, knotted onto a gold thread with the logo's diamond. */
export function ThreadedPiece({ line, onNavigate }: Props) {
  const t = useTranslations('Cart');
  const piece = useCartLine(line);

  return (
    <li
      onAnimationEnd={piece.onAnimationEnd}
      className={cx(
        'relative ps-8 pb-7',
        // The thread, then the knot
        'before:absolute before:start-[0.4375rem] before:top-0 before:h-full before:w-px before:bg-foil',
        'after:absolute after:start-0.5 after:top-12 after:size-3 after:rotate-45 after:rounded-[2px] after:bg-foil',
        piece.leaving && 'pointer-events-none animate-drop',
      )}
    >
      <article className="flex gap-4">
        <div className="relative aspect-[5/7] w-24 shrink-0 self-start overflow-hidden rounded-xl bg-champagne">
          {piece.image && (
            <Image src={piece.image.url} alt="" fill sizes="96px" className="object-cover" />
          )}
        </div>
        <div className="flex min-w-0 grow flex-col">
          <h3 className="text-lg leading-snug">
            <Link href={piece.href} onClick={onNavigate} className="hover:underline">
              {piece.name}
            </Link>
          </h3>
          <p className="flex justify-between gap-3">
            <span className="text-espresso/80">{piece.details}</span>
            <Price amount={piece.total} className="font-medium" />
          </p>
          {piece.shortTo !== null && (
            <p role="alert" className="mt-1 text-sm font-medium text-burgundy">
              {t('short', { count: piece.shortTo, n: String(piece.shortTo) })}
            </p>
          )}
          <div className="mt-auto flex items-center justify-between pt-2">
            <QuantityStepper line={line} name={piece.name} />
            <button
              type="button"
              onClick={piece.startRemoving}
              aria-label={t('removeItem', { name: piece.name })}
              className="py-2 underline underline-offset-4 hover:text-burgundy"
            >
              {t('remove')}
            </button>
          </div>
        </div>
      </article>
    </li>
  );
}
