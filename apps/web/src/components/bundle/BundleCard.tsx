import type { Bundle } from '@abaya/shared';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { Price } from '@/components/ui/Price';
import { Link } from '@/i18n/navigation';
import { localName } from '@/lib/formatters';
import { cx } from '@/lib/utils';

/** The most photos a card shows side by side. */
const PHOTOS = 3;

/**
 * Words for a discount. The amount goes through Price, so a "$" stays beside its number in
 * Arabic. `discountText` is "10% off" for a percentage and "Save $15" for an amount.
 */
export function useDiscountText() {
  const t = useTranslations('Bundles');
  const saveText = (amount: number) => t.rich('save', { price: () => <Price amount={amount} /> });
  const discountText = ({ discountType, discountValue, discount }: Bundle) =>
    discountType === 'PERCENTAGE' ? t('off', { percent: discountValue }) : saveText(discount);
  return { discountText, saveText };
}

/** A bundle in the list: a strip of its pieces' photos, what's in it, and the set price. */
export function BundleCard({ bundle, eager }: { bundle: Bundle; eager?: boolean }) {
  const t = useTranslations('Bundles');
  const locale = useLocale();
  const { discountText } = useDiscountText();
  const name = localName(bundle, locale);
  const photos = bundle.items.flatMap(({ product }) => product.images.slice(0, 1)).slice(0, PHOTOS);
  const count = bundle.items.reduce((sum, { quantity }) => sum + quantity, 0);

  return (
    <article className="group relative h-full lift rounded-2xl border border-white/70 bg-paper p-1.5 pb-4 shadow-rest sm:p-2 sm:pb-5">
      <div
        className={cx(
          'relative grid aspect-[5/7] gap-0.5 overflow-hidden rounded-xl bg-champagne',
          photos.length === 2 && 'grid-cols-2',
          photos.length >= 3 && 'grid-cols-3',
        )}
      >
        {photos.map((photo) => (
          <div key={photo.id} className="relative">
            <Image
              src={photo.url}
              alt=""
              fill
              sizes="(min-width: 1024px) 12vw, (min-width: 640px) 16vw, 25vw"
              loading={eager ? 'eager' : 'lazy'}
              className="object-cover"
            />
          </div>
        ))}
        {bundle.discount > 0 && (
          <span className="absolute start-3 top-3 rounded-full bg-ivory px-3 py-1 text-sm font-medium">
            {discountText(bundle)}
          </span>
        )}
      </div>
      <div className="mt-3 px-1.5 sm:px-2">
        <h3 className="text-xl leading-snug">
          {/* The whole card is the link's click area */}
          <Link
            href={`/bundles/${bundle.slug}`}
            className="underline decoration-transparent decoration-1 underline-offset-4 transition-colors group-hover:decoration-foil after:absolute after:inset-0"
          >
            {name}
          </Link>
        </h3>
        <p className="mt-1 text-espresso/80">{t('pieces', { count, n: String(count) })}</p>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
          <Price amount={bundle.total} className="text-lg font-medium" />
          {bundle.discount > 0 && (
            <s className="text-espresso/70">
              <Price amount={bundle.subtotal} />
            </s>
          )}
        </p>
      </div>
    </article>
  );
}
