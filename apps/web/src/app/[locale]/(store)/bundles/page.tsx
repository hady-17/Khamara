import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { BundleCard } from '@/components/bundle/BundleCard';
import { ListingHeader } from '@/components/product/ListingHeader';
import { buttonClass } from '@/components/ui/Button';
import { resolveLocale } from '@/i18n/locale';
import { Link } from '@/i18n/navigation';
import { getBundles } from '@/lib/api';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = resolveLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'Bundles' });
  return { title: t('title'), description: t('description') };
}

export default async function BundlesPage({ params }: Props) {
  setRequestLocale(resolveLocale((await params).locale));
  const [t, tNav, bundles] = await Promise.all([
    getTranslations('Bundles'),
    getTranslations('Nav'),
    getBundles(),
  ]);
  // The header's photos are the first pieces of the first bundles.
  const photos = bundles.flatMap(({ items }) => items.flatMap((i) => i.product.images.slice(0, 1)));

  return (
    <>
      <ListingHeader title={t('title')} images={photos.slice(0, 2)} />
      <div className="page pt-8 pb-16 lg:pb-24">
        {bundles.length > 0 ? (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
            {bundles.map((bundle, index) => (
              <li key={bundle.id}>
                <BundleCard bundle={bundle} eager={index < 4} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="py-20 text-center">
            <p className="font-display text-2xl">{t('emptyTitle')}</p>
            <p className="mt-2 mb-7">{t('emptyText')}</p>
            <Link href="/products" className={buttonClass('outline')}>
              {tNav('all')}
            </Link>
          </div>
        )}
      </div>
    </>
  );
}
