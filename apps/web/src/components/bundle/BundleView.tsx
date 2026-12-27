import type { Bundle } from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { ProductCard } from '@/components/product/ProductCard';
import { Price } from '@/components/ui/Price';
import { Link } from '@/i18n/navigation';
import { useDiscountText } from './BundleCard';

/**
 * One bundle: its set price, and the pieces in it, each linking to its own page. The cart
 * doesn't know about bundles, so the pieces are added one by one, and the note says so.
 */
export function BundleView({ bundle }: { bundle: Bundle }) {
  const t = useTranslations('Bundles');
  const { discountText, saveText } = useDiscountText();

  return (
    <div className="page pt-8 pb-16 lg:pb-24">
      <Link
        href="/bundles"
        className="mb-6 inline-block py-2 font-medium text-foil-deep underline underline-offset-4"
      >
        {t('all')}
      </Link>

      <section
        aria-label={t('setPrice')}
        className="mb-12 max-w-xl rounded-2xl border border-foil/30 bg-paper p-6 shadow-rest sm:p-7"
      >
        <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-6 gap-y-2">
          <dt className="text-espresso/80">{t('setPrice')}</dt>
          <dd>
            <Price amount={bundle.total} className="font-display text-4xl" />
          </dd>
          {bundle.discount > 0 && (
            <>
              <dt className="text-espresso/80">{t('separately')}</dt>
              <dd>
                <s>
                  <Price amount={bundle.subtotal} />
                </s>
                <span className="ms-3 font-medium text-forest">
                  {discountText(bundle)}
                  {bundle.discountType === 'PERCENTAGE' && <> · {saveText(bundle.discount)}</>}
                </span>
              </dd>
            </>
          )}
        </dl>
        {!bundle.inStock && (
          <p role="status" className="mt-4 font-medium text-burgundy">
            {t('someSoldOut')}
          </p>
        )}
        <p className="mt-4 text-espresso/80">{t('cartNote')}</p>
      </section>

      <h2 className="mb-6 text-3xl">{t('inSet')}</h2>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
        {bundle.items.map(({ quantity, product }, index) => (
          <li key={product.id} className="relative">
            <ProductCard product={product} eager={index < 4} />
            {quantity > 1 && (
              // On the photo's corner, where the card's own "sold out" badge would go.
              <span className="pointer-events-none absolute end-3.5 top-3.5 rounded-full bg-ivory px-3 py-1 text-sm font-medium sm:end-4 sm:top-4">
                <bdi dir="ltr">{t('times', { n: quantity })}</bdi>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
