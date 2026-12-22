import { productListQuerySchema } from '@abaya/shared';
import Image from 'next/image';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Seal } from '@/components/layout/Logo';
import { DeliveryTable } from '@/components/product/DeliveryTable';
import { Print } from '@/components/product/Print';
import { ProductCard } from '@/components/product/ProductCard';
import { FabricBackdrop } from '@/components/three/FabricBackdrop';
import { Ambient } from '@/components/ui/Ambient';
import { buttonClass } from '@/components/ui/Button';
import { Price } from '@/components/ui/Price';
import { resolveLocale } from '@/i18n/locale';
import { Link } from '@/i18n/navigation';
import { getCategories, getProducts, getShippingZones } from '@/lib/api';
import { leafCategories } from '@/lib/catalog';
import { localName } from '@/lib/formatters';
import { cx } from '@/lib/utils';

/** Brand colours for the category cards, in order. */
const SWATCHES = [
  'bg-burgundy text-ivory',
  'bg-forest text-ivory',
  'bg-espresso text-ivory',
  'bg-champagne text-espresso',
];

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = resolveLocale((await params).locale);
  setRequestLocale(locale);

  const [t, tree, newest, zones] = await Promise.all([
    getTranslations('Home'),
    getCategories(),
    getProducts(productListQuerySchema.parse({ pageSize: 6 })),
    getShippingZones(),
  ]);
  // The newest piece opens the page, the next leads "New in", and the rest follow it.
  const [opening, lead, ...others] = newest.data;

  // Each category card shows its newest product.
  const categories = await Promise.all(
    leafCategories(tree).map(async (category) => {
      const query = productListQuerySchema.parse({ category: category.slug, pageSize: 1 });
      const { data } = await getProducts(query);
      // The second photo where there is one: the first is already under "New in".
      return { category, image: data[0]?.images.at(-1) };
    }),
  );

  return (
    <>
      <section className="relative isolate z-10 bg-forest text-ivory">
        <div className="absolute inset-0 -z-10 overflow-hidden">
          <FabricBackdrop />
          {/* Keeps the words readable whatever the folds are doing */}
          <div className="absolute inset-0 bg-linear-to-t from-[#0f1c15]/85 via-[#0f1c15]/30 to-transparent" />
        </div>
        <div className="page grid gap-x-10 pt-14 sm:min-h-[min(44rem,calc(100svh-5rem))] sm:grid-cols-[1.35fr_1fr] lg:pt-16">
          <div className="sm:self-end sm:pb-16 lg:pb-20">
            <h1 className="max-w-[11ch] text-[clamp(3.25rem,8.2vw,7.5rem)] leading-[0.98] rtl:leading-[1.3]">
              {t('headline')}
            </h1>
            <p className="mt-5 max-w-md note">{t('intro')}</p>
            <Link href="/products" className={buttonClass('light', 'mt-8')}>
              {t('cta')}
            </Link>
          </div>
          {opening && (
            // Two prints of the newest piece, hanging over the edge of the satin
            <Link
              href={`/products/${opening.slug}`}
              className="group relative ms-auto mt-12 -mb-20 block w-[72%] max-w-88 self-end sm:mt-0 sm:w-full lg:-mb-28"
            >
              {opening.images[1] && (
                <Print
                  src={opening.images[1].url}
                  sizes="(min-width: 640px) 18vw, 45vw"
                  eager
                  className="absolute -start-[34%] top-[6%] w-[62%] -rotate-6 transition-transform duration-700 ease-drape group-hover:-translate-x-2 sm:max-xl:hidden rtl:rotate-6 rtl:group-hover:translate-x-2"
                />
              )}
              {opening.images[0] && (
                <Print
                  src={opening.images[0].url}
                  sizes="(min-width: 640px) 22rem, 72vw"
                  eager
                  className="relative rotate-2 transition-transform duration-700 ease-drape group-hover:rotate-1 rtl:-rotate-2 rtl:group-hover:-rotate-1"
                />
              )}
              <span className="absolute -start-8 bottom-8 block bg-kraft px-5 py-3 text-espresso shadow-feature sm:max-xl:-start-4 xl:-start-14">
                <span className="block note">{t('newIn')}</span>
                <span className="block font-display text-2xl leading-snug">
                  {localName(opening, locale)}
                </span>
                <Price amount={opening.basePrice} />
              </span>
            </Link>
          )}
        </div>
      </section>

      <section className="relative isolate z-1">
        <Ambient scene="dawn" />
        <div className="page pt-36 lg:pt-32">
          <h2 className="max-w-[9ch] text-5xl leading-none lg:text-7xl rtl:leading-[1.35]">
            {t('categories')}
          </h2>
          {/* Every other card hangs lower, and the row crosses into the next surface */}
          <ul className="mt-12 grid grid-cols-2 gap-4 lg:mt-16 lg:grid-cols-4 lg:gap-6">
            {categories.map(({ category, image }, index) => (
              <li key={category.id} className="even:mt-10 lg:even:mt-16">
                <Link
                  href={`/products?category=${category.slug}`}
                  className={cx(
                    'group foil-inset block lift rounded-3xl p-5 shadow-rest sm:p-6',
                    SWATCHES[index % SWATCHES.length],
                  )}
                >
                  <span className="relative block aspect-[4/5] overflow-hidden rounded-xl bg-champagne">
                    {image && (
                      <Image
                        src={image.url}
                        alt=""
                        fill
                        sizes="(min-width: 1024px) 22vw, 45vw"
                        className="object-cover object-top transition-transform duration-700 ease-drape group-hover:scale-104"
                      />
                    )}
                  </span>
                  <span className="mt-4 mb-1 block text-center font-display text-2xl sm:text-3xl">
                    {localName(category, locale)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="relative isolate -mt-44 bg-linear-to-b from-champagne to-ivory pt-64 pb-56 lg:-mt-56 lg:pt-88 lg:pb-72">
        <Ambient scene="dusk" />
        <div className="page grid items-start gap-x-16 gap-y-14 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <h2 className="mb-8 text-5xl leading-none lg:mb-10 lg:text-7xl rtl:leading-[1.35]">
              {t('newIn')}
            </h2>
            {lead && <ProductCard product={lead} lead />}
          </div>
          <ul className="grid grid-cols-2 items-start gap-x-4 gap-y-10 lg:gap-x-7 lg:pt-10">
            {others.map((product) => (
              <li key={product.id} className="even:mt-12">
                <ProductCard product={product} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="relative isolate pb-20 lg:pb-28">
        <div className="absolute inset-0 -z-10 bg-kraft torn-top" />
        <div className="page grid gap-x-20 gap-y-12 lg:grid-cols-[auto_1fr]">
          {/* Pressed across the torn edge */}
          <div className="-mt-32 drift lg:-mt-40">
            <Seal className="mx-auto w-64 lg:w-96" />
          </div>
          <div className="max-w-2xl lg:pt-24">
            <h2 className="text-5xl leading-[1.05] lg:text-6xl rtl:leading-snug">
              {t('deliveryTitle')}
            </h2>
            <p className="mt-4 mb-9 note">{t('deliveryText')}</p>
            <DeliveryTable zones={zones} />
          </div>
        </div>
      </section>
    </>
  );
}
