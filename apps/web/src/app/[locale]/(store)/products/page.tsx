import type { Metadata } from 'next';
import { productListQuerySchema, productSearchQuerySchema } from '@abaya/shared';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { SearchForm } from '@/components/layout/SearchForm';
import { Filters } from '@/components/product/Filters';
import { ListingHeader } from '@/components/product/ListingHeader';
import { Pagination } from '@/components/product/Pagination';
import { ProductGrid } from '@/components/product/ProductGrid';
import { SortSelect } from '@/components/product/SortSelect';
import { Ambient } from '@/components/ui/Ambient';
import { buttonClass } from '@/components/ui/Button';
import { resolveLocale } from '@/i18n/locale';
import { Link } from '@/i18n/navigation';
import { getCategories, getProducts, searchProducts } from '@/lib/api';
import {
  categoryPath,
  filterHref,
  firstValue,
  parseFilters,
  type SearchParams,
} from '@/lib/catalog';
import { localName } from '@/lib/formatters';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SearchParams> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const locale = resolveLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'Products' });
  const { filters } = parseFilters(await searchParams, locale);
  const category = categoryPath(await getCategories(), filters.category).at(-1);
  return {
    title: category ? localName(category, locale) : t('title'),
    description: t('description'),
  };
}

function EmptyResult({ title, text, action }: { title: string; text: string; action: string }) {
  return (
    <div className="py-20 text-center">
      <p className="font-display text-2xl">{title}</p>
      <p className="mt-2 mb-7">{text}</p>
      <Link href="/products" className={buttonClass('outline')}>
        {action}
      </Link>
    </div>
  );
}

export default async function ProductsPage({ params, searchParams }: Props) {
  const locale = resolveLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations('Products');
  const search = await searchParams;
  const { filters, query } = parseFilters(search, locale);

  // Search is its own endpoint in the API, without filters or sorting.
  const parsed = productSearchQuerySchema.safeParse({ q: firstValue(search.q), page: query.page });
  if (parsed.success) {
    const { q } = parsed.data;
    const { data, meta } = await searchProducts(parsed.data);
    return (
      <>
        <ListingHeader title={t('resultsFor', { q })} />
        <div className="page pt-8 pb-16 lg:pb-24">
          <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
            <SearchForm key={q} defaultValue={q} className="w-full max-w-sm" />
            <p aria-live="polite">{t('count', { count: meta.total, n: String(meta.total) })}</p>
          </div>
          {data.length > 0 ? (
            <ProductGrid products={data} eager={4} columns={4} />
          ) : (
            <EmptyResult
              title={t('emptySearchTitle', { q })}
              text={t('emptySearchText')}
              action={t('showAll')}
            />
          )}
          <Pagination
            meta={meta}
            hrefFor={(page) =>
              `/products?${new URLSearchParams({ q, page: String(page) }).toString()}`
            }
          />
        </div>
      </>
    );
  }

  const [{ data, meta }, tree, cover] = await Promise.all([
    getProducts(query),
    getCategories(),
    // The header's photos follow the category, not the filters, so they hold still.
    getProducts(productListQuerySchema.parse({ category: filters.category, pageSize: 2 })),
  ]);
  const path = categoryPath(tree, filters.category);
  const category = path.at(-1);
  // Sorting and the category itself aren't things to clear.
  const hasFilters = ['size', 'color', 'minPrice', 'maxPrice', 'inStock'].some((k) => k in filters);
  const clearHref = filterHref({ category: filters.category, sort: filters.sort });

  const panel = (
    <>
      <Filters filters={filters} tree={tree} />
      {hasFilters && (
        <Link
          href={clearHref}
          scroll={false}
          className="mt-4 inline-block py-2 font-medium text-foil-deep underline underline-offset-4"
        >
          {t('clear')}
        </Link>
      )}
    </>
  );

  return (
    <>
      <ListingHeader
        title={category ? localName(category, locale) : t('title')}
        parents={path.slice(0, -1)}
        images={cover.data.flatMap((product) => product.images.slice(0, 1))}
      />
      <div className="relative isolate">
        <Ambient scene="shelf" />
        <div className="page grid gap-x-12 pt-8 pb-16 lg:grid-cols-[15rem_1fr] lg:pt-12 lg:pb-24">
          <aside className="max-lg:hidden">{panel}</aside>
          <div>
            <details className="mb-6 rounded-xl border border-espresso/35 lg:hidden">
              <summary className="px-4 py-3 font-medium">{t('filters')}</summary>
              <div className="px-4 pt-3 pb-5">{panel}</div>
            </details>
            <div className="mb-6 flex items-center justify-between gap-4">
              <p aria-live="polite">{t('count', { count: meta.total, n: String(meta.total) })}</p>
              <SortSelect filters={filters} />
            </div>
            {data.length > 0 ? (
              <ProductGrid products={data} eager={3} />
            ) : (
              <EmptyResult title={t('emptyTitle')} text={t('emptyText')} action={t('showAll')} />
            )}
            <Pagination
              meta={meta}
              hrefFor={(page) => filterHref(filters, { page: String(page) })}
            />
          </div>
        </div>
      </div>
    </>
  );
}
