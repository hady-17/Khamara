import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { BundleView } from '@/components/bundle/BundleView';
import { ListingHeader } from '@/components/product/ListingHeader';
import { resolveLocale } from '@/i18n/locale';
import { getBundle } from '@/lib/api';
import { localName } from '@/lib/formatters';

type Props = { params: Promise<{ locale: string; slug: string }> };

/** Once per request, shared by the metadata and the page. */
const loadBundle = cache(getBundle);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const bundle = await loadBundle(slug);
  if (!bundle) return {};
  return {
    title: localName(bundle, resolveLocale(locale)),
    openGraph: {
      images: bundle.items.flatMap((i) => i.product.images.slice(0, 1)).map((image) => image.url),
    },
  };
}

export default async function BundlePage({ params }: Props) {
  const { locale: raw, slug } = await params;
  const locale = resolveLocale(raw);
  setRequestLocale(locale);
  const bundle = await loadBundle(slug);
  if (!bundle) notFound();
  const photos = bundle.items.flatMap(({ product }) => product.images.slice(0, 1));

  return (
    <>
      <ListingHeader title={localName(bundle, locale)} images={photos.slice(0, 2)} />
      <BundleView bundle={bundle} />
    </>
  );
}
