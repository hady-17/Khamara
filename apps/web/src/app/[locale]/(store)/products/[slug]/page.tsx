import { cache } from 'react';
import type { Metadata } from 'next';
import { productListQuerySchema } from '@abaya/shared';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { DeliveryTable } from '@/components/product/DeliveryTable';
import { ProductGrid } from '@/components/product/ProductGrid';
import { ProductView } from '@/components/product/ProductView';
import { Ambient } from '@/components/ui/Ambient';
import { resolveLocale } from '@/i18n/locale';
import { getCategories, getProduct, getProducts, getShippingZones } from '@/lib/api';
import { flattenCategories } from '@/lib/catalog';

type Props = { params: Promise<{ locale: string; slug: string }> };

/** Once per request, shared by the metadata and the page. */
const loadProduct = cache(getProduct);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const product = await loadProduct(slug);
  if (!product) return {};
  const isArabic = resolveLocale(locale) === 'ar';
  return {
    title: isArabic ? product.nameAr : product.nameEn,
    description: isArabic ? product.descriptionAr : product.descriptionEn,
    openGraph: { images: product.images.slice(0, 1).map((image) => image.url) },
  };
}

export default async function ProductPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(resolveLocale(locale));

  // Everything the page needs is asked for at once; only "related" waits for the category.
  const [product, t, zones, tree] = await Promise.all([
    loadProduct(slug),
    getTranslations('Product'),
    getShippingZones(),
    getCategories(),
  ]);
  if (!product) notFound();
  const category = flattenCategories(tree).find((c) => c.id === product.categoryId);
  const { data } = await getProducts(
    productListQuerySchema.parse({ category: category?.slug, pageSize: 5 }),
  );
  const related = data.filter((p) => p.id !== product.id).slice(0, 4);

  return (
    <>
      <div className="relative isolate">
        <Ambient scene="spotlight" />
        {/* The sheet the photos rest on. It runs off the page on the gallery's side. */}
        <div className="absolute start-0 top-0 -z-10 h-72 w-full bg-kraft lg:h-[calc(100%-9rem)] lg:w-[36%]" />
        <div className="page pt-6 pb-16 lg:pt-12 lg:pb-24">
          <ProductView key={product.id} product={product}>
            <details className="border-y border-foil/40">
              <summary className="py-4 font-medium">{t('delivery')}</summary>
              <p className="mb-4">{t('deliveryText')}</p>
              <div className="pb-5">
                <DeliveryTable zones={zones} />
              </div>
            </details>
          </ProductView>
        </div>
      </div>
      {related.length > 0 && (
        <section className="bg-linear-to-b from-champagne/80 to-ivory py-16 lg:py-24">
          <div className="page">
            <h2 className="mb-8 text-4xl lg:text-5xl">{t('related')}</h2>
            <ProductGrid products={related} columns={4} />
          </div>
        </section>
      )}
    </>
  );
}
