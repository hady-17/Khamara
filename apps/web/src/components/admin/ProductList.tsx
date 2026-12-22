'use client';

import { useCallback } from 'react';
import { adminProductListQuerySchema } from '@abaya/shared';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { EmptyState } from '@/components/account/EmptyState';
import { LoadState } from '@/components/account/LoadState';
import { Pagination } from '@/components/product/Pagination';
import { buttonClass } from '@/components/ui/Button';
import { Price } from '@/components/ui/Price';
import { useCan } from '@/hooks/useAuth';
import { useLoad } from '@/hooks/useLoad';
import { Link } from '@/i18n/navigation';
import { getAdminCategories, listAdminProducts } from '@/lib/admin';
import { flattenCategories } from '@/lib/catalog';
import { localName } from '@/lib/formatters';
import { AdminPage } from './AdminPage';
import { AdminTable, cellClass } from './AdminTable';
import { listHref, ListSearch, ListTabs, type ListParams } from './ListTools';

export function ProductList({ params }: { params: ListParams }) {
  const t = useTranslations('Admin');
  const canWrite = useCan()('products:write');
  return (
    <AdminPage
      title={t('nav.products')}
      permission="products:read"
      action={
        canWrite && (
          <Link href="/admin/products/new" className={buttonClass()}>
            {t('products.add')}
          </Link>
        )
      }
    >
      <div className="mb-6 space-y-4">
        <ListSearch params={params} label={t('products.searchLabel')} />
        <ListTabs
          params={params}
          name="isActive"
          label={t('products.status')}
          tabs={[
            { value: undefined, label: t('all') },
            { value: 'true', label: t('products.visible') },
            { value: 'false', label: t('products.hidden') },
          ]}
        />
      </div>
      <Results params={params} />
    </AdminPage>
  );
}

function Results({ params }: { params: ListParams }) {
  const t = useTranslations('Admin.products');
  const tAdmin = useTranslations('Admin');
  const locale = useLocale();
  const { q, isActive, page } = params;
  const load = useCallback(async () => {
    const parsed = adminProductListQuerySchema.safeParse({ q, isActive, page });
    const [products, tree] = await Promise.all([
      listAdminProducts(parsed.data ?? adminProductListQuerySchema.parse({})),
      // Only for the names. Someone without access to categories still gets their products.
      getAdminCategories().catch(() => []),
    ]);
    return { ...products, categories: flattenCategories(tree) };
  }, [q, isActive, page]);
  const { data: result, failed, reload } = useLoad(load);

  if (!result || failed) return <LoadState failed={failed} onRetry={reload} />;
  if (result.data.length === 0) return <EmptyState title={t('emptyTitle')} text={t('emptyText')} />;

  return (
    <>
      <AdminTable
        label={tAdmin('nav.products')}
        columns={[
          { key: 'product', label: t('product') },
          { key: 'category', label: t('category'), wide: true },
          { key: 'status', label: t('status') },
          { key: 'price', label: t('price'), end: true },
        ]}
      >
        {result.data.map((product) => {
          const category = result.categories.find((c) => c.id === product.categoryId);
          const image = product.images[0];
          return (
            <tr key={product.id} className="relative hover:bg-champagne/30">
              <td className={cellClass()}>
                <div className="flex items-center gap-4">
                  <div className="relative aspect-[5/7] w-11 shrink-0 overflow-hidden rounded-md bg-champagne">
                    {image && (
                      <Image src={image.url} alt="" fill sizes="44px" className="object-cover" />
                    )}
                  </div>
                  <Link
                    href={`/admin/products/${product.id}`}
                    className="font-medium after:absolute after:inset-0"
                  >
                    {localName(product, locale)}
                  </Link>
                </div>
              </td>
              <td className={cellClass({ wide: true })}>
                {category && localName(category, locale)}
              </td>
              <td className={cellClass()}>
                {product.isActive ? (
                  t('visible')
                ) : (
                  <span className="opacity-75">{t('hidden')}</span>
                )}
                {!product.inStock && (
                  <span className="block text-sm font-medium text-burgundy">{t('soldOut')}</span>
                )}
              </td>
              <td className={cellClass({ end: true })}>
                <Price amount={product.basePrice} />
              </td>
            </tr>
          );
        })}
      </AdminTable>
      <Pagination
        meta={result.meta}
        hrefFor={(n) => listHref('/admin/products', params, { page: String(n) })}
      />
    </>
  );
}
