import type { ProductSummary } from '@abaya/shared';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { Price } from '@/components/ui/Price';
import { Link } from '@/i18n/navigation';
import { localName } from '@/lib/formatters';
import { cx } from '@/lib/utils';

type Props = {
  product: ProductSummary;
  /** Set for cards visible without scrolling, so their photos aren't lazy. */
  eager?: boolean;
  /** The leading piece of a group: larger, with its name on a label laid over the photo. */
  lead?: boolean;
};

export function ProductCard({ product, eager, lead = false }: Props) {
  const t = useTranslations('Products');
  const name = localName(product, useLocale());
  const [main, hover] = product.images;
  const sizes = lead
    ? '(min-width: 1024px) 40vw, 100vw'
    : '(min-width: 1024px) 24vw, (min-width: 640px) 33vw, 50vw';

  return (
    <article
      className={cx(
        'group relative',
        // On the lead piece the photo itself is the card; the rest are paper cards holding one.
        lead
          ? 'transition-[translate] duration-400 ease-drape motion-safe:hover:-translate-y-1'
          : 'h-full lift rounded-2xl border border-white/70 bg-paper p-1.5 pb-4 shadow-rest sm:p-2 sm:pb-5',
      )}
    >
      <div
        className={cx(
          'relative aspect-[5/7] overflow-hidden rounded-xl bg-champagne',
          lead && 'shadow-feature',
        )}
      >
        {main && (
          <Image
            src={main.url}
            alt=""
            fill
            sizes={sizes}
            loading={eager ? 'eager' : 'lazy'}
            className="object-cover"
          />
        )}
        {hover && (
          <Image
            src={hover.url}
            alt=""
            fill
            sizes={sizes}
            className="object-cover opacity-0 transition-opacity duration-500 [@media(hover:hover)]:group-hover:opacity-100"
          />
        )}
        {!product.inStock && (
          <span className="absolute start-3 top-3 rounded-full bg-ivory px-3 py-1 text-sm font-medium">
            {t('soldOut')}
          </span>
        )}
      </div>
      <div
        className={
          lead
            ? 'isolate ms-5 me-10 -mt-16 bg-paper px-6 pt-5 pb-4 shadow-feature sm:ms-8 sm:me-24'
            : 'mt-3 px-1.5 sm:px-2'
        }
      >
        <h3 className={cx('leading-snug', lead ? 'text-3xl' : 'text-xl')}>
          {/* The whole card is the link's click area */}
          <Link
            href={`/products/${product.slug}`}
            className="underline decoration-transparent decoration-1 underline-offset-4 transition-colors group-hover:decoration-foil after:absolute after:inset-0"
          >
            {name}
          </Link>
        </h3>
        <p className={cx('text-espresso/85', lead && 'mt-1 text-lg')}>
          <Price amount={product.basePrice} />
        </p>
      </div>
    </article>
  );
}
