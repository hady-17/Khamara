'use client';

import { useState } from 'react';
import { createProductSchema } from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { LoadState } from '@/components/account/LoadState';
import { Button } from '@/components/ui/Button';
import { useFormErrors } from '@/hooks/useFormErrors';
import { useLoad } from '@/hooks/useLoad';
import { useRouter } from '@/i18n/navigation';
import { createProduct, getAdminCategories } from '@/lib/admin';
import { ApiRequestError } from '@/lib/api';
import { emptyGrid, gridVariants, type GridState } from '@/lib/variant-grid';
import { AdminPage, Sheet } from './AdminPage';
import { ProductFields, readProductFields } from './ProductFields';
import { VariantGrid } from './VariantGrid';

export function NewProduct() {
  const t = useTranslations('Admin');
  const { data: categories, failed, reload } = useLoad(getAdminCategories);
  const { check, clearOnInput, field } = useFormErrors();
  const router = useRouter();
  const [grid, setGrid] = useState<GridState>(emptyGrid);
  const [status, setStatus] = useState<
    'idle' | 'saving' | 'failed' | 'duplicate' | 'pick' | 'nothing' | 'quantity'
  >('idle');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = readProductFields(form);
    const made = gridVariants(fields.slug, grid);
    const input = check(
      createProductSchema,
      {
        ...fields,
        // Hidden until it has photos.
        isActive: false,
        // With nothing to make yet, a stand-in lets the other fields be checked at the same time.
        variants:
          'variants' in made
            ? made.variants
            : [{ color: '-', size: '-', sku: '-', initialStock: 0 }],
      },
      form,
    );
    if ('problem' in made) {
      setStatus(made.problem);
      if (made.problem === 'quantity') document.getElementById(`qty-${made.cell}`)?.focus();
      return;
    }
    if (!input) return setStatus('idle');

    setStatus('saving');
    try {
      const { id } = await createProduct(input);
      router.replace(`/admin/products/${id}`);
    } catch (error) {
      const isTaken = error instanceof ApiRequestError && error.status === 409;
      setStatus(isTaken ? 'duplicate' : 'failed');
    }
  }

  return (
    <AdminPage
      title={t('products.newTitle')}
      permission="products:write"
      back={{ href: '/admin/products', label: t('nav.products') }}
    >
      {!categories ? (
        <LoadState failed={failed} onRetry={reload} />
      ) : (
        <form
          onSubmit={(event) => void submit(event)}
          noValidate
          onInput={clearOnInput}
          className="max-w-4xl space-y-7"
        >
          <Sheet title={t('products.details')}>
            <ProductFields categories={categories} field={field} />
          </Sheet>
          <Sheet title={t('products.variants')}>
            <VariantGrid
              grid={grid}
              onChange={(next) => {
                setGrid(next);
                setStatus('idle');
              }}
              problem={
                status === 'pick'
                  ? t('products.pickOne')
                  : status === 'nothing'
                    ? t('products.noQuantities')
                    : status === 'quantity'
                      ? t('products.badQuantity')
                      : undefined
              }
            />
          </Sheet>
          <div>
            <p className="mb-3">{t('products.newText')}</p>
            <p role="alert" className="mb-3 font-medium text-burgundy empty:hidden">
              {status === 'duplicate' && t('products.duplicate')}
              {status === 'failed' && t('failed')}
            </p>
            <Button type="submit" disabled={status === 'saving'}>
              {status === 'saving' ? t('orders.working') : t('products.create')}
            </Button>
          </div>
        </form>
      )}
    </AdminPage>
  );
}
