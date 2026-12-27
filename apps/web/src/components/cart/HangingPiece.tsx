'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Price } from '@/components/ui/Price';
import { Link } from '@/i18n/navigation';
import { cx } from '@/lib/utils';
import type { CartLine } from '@/stores/cartStore';
import { Hanger } from './Hanger';
import { QuantityStepper } from './QuantityStepper';
import { useCartLine } from './useCartLine';

/** A cart line as a piece on the rail. Part of WardrobeRail, which draws the rail itself. */
export function HangingPiece({ line, index }: { line: CartLine; index: number }) {
  const t = useTranslations('Cart');
  const piece = useCartLine(line);

  return (
    <li
      onAnimationEnd={piece.onAnimationEnd}
      className={cx('rail group relative', piece.leaving && 'pointer-events-none animate-drop')}
    >
      {/* Swings from the hook */}
      <div
        className="origin-top animate-hang"
        style={{ animationDelay: `${Math.min(index, 5) * 90}ms` }}
      >
        <div className="origin-top group-hover:animate-sway">
          <Hanger className="mx-auto w-40 max-w-full text-foil-light" />
          <article className="-mt-1.5 flex flex-col rounded-2xl bg-ivory p-2.5 text-center text-espresso shadow-satin">
            <div className="relative aspect-[5/6] overflow-hidden rounded-xl bg-champagne">
              {piece.image && (
                <Image
                  src={piece.image.url}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 18rem, 45vw"
                  className="object-cover object-top"
                />
              )}
            </div>
            <h2 className="mt-3 text-xl leading-snug">
              <Link href={piece.href} className="underline-offset-4 hover:underline">
                {piece.name}
              </Link>
            </h2>
            <p className="text-espresso/80">{piece.details}</p>
            <p className="mt-1 mb-3 text-lg font-medium">
              <Price amount={piece.total} />
            </p>
            {piece.shortTo !== null && (
              <p role="alert" className="mb-2 text-sm font-medium text-burgundy">
                {t('short', { count: piece.shortTo, n: String(piece.shortTo) })}
              </p>
            )}
            <div>
              <QuantityStepper line={line} name={piece.name} />
            </div>
            <button
              type="button"
              onClick={piece.startRemoving}
              aria-label={t('removeItem', { name: piece.name })}
              className="mx-auto mt-1 px-4 py-2 underline underline-offset-4 hover:text-burgundy"
            >
              {t('remove')}
            </button>
          </article>
        </div>
      </div>
    </li>
  );
}
