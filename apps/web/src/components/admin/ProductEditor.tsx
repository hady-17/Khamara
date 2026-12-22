'use client';

import { useCallback, useState } from 'react';
import { updateProductSchema, type CategoryNode, type ProductDetail } from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { LoadState } from '@/components/account/LoadState';
import { Button } from '@/components/ui/Button';
import { useCan } from '@/hooks/useAuth';
import { useFormErrors } from '@/hooks/useFormErrors';
import { useLoad } from '@/hooks/useLoad';
import { useRouter } from '@/i18n/navigation';
import { deleteProduct, getAdminCategories, getAdminProduct, updateProduct } from '@/lib/admin';
import { ApiRequestError } from '@/lib/api';
import { localName } from '@/lib/formatters';
import { fieldText } from '@/lib/forms';
import { AdminPage, Sheet } from './AdminPage';
import { ConfirmDelete } from './ConfirmDelete';
import { PhotoManager } from './PhotoManager';
import { ProductFields, readProductFields } from './ProductFields';
import { VariantTable } from './VariantTable';

export function ProductEditor({ id }: { id: string }) {
  const t = useTranslations('Admin');
  const locale = useLocale();
  const canWrite = useCan()('products:write');
  const load = useCallback(
    () => Promise.all([getAdminProduct(id), getAdminCategories()] as const),
    [id],
  );
  const { data, failed, reload } = useLoad(load);
  // Every change answers with the whole product, which replaces the one that was loaded.
  const [changed, setChanged] = useState<ProductDetail>();
  const product = changed ?? data?.[0];

  return (
    <AdminPage
      permission="products:read"
      back={{ href: '/admin/products', label: t('nav.products') }}
      title={product ? localName(product, locale) : t('nav.products')}
    >
      {!data || !product ? (
        <LoadState failed={failed} onRetry={reload} />
      ) : (
        // Without write access the page can be read, but nothing in it responds.
        <fieldset disabled={!canWrite} className="min-w-0 space-y-7">
          <Sheet title={t('products.photos')}>
            <PhotoManager product={product} onChange={setChanged} />
          </Sheet>
          <Sheet title={t('products.details')}>
            <Details product={product} categories={data[1]} onChange={setChanged} />
          </Sheet>
          <Sheet title={t('products.variants')}>
            <VariantTable product={product} onChange={setChanged} />
          </Sheet>
          {canWrite && <DeleteProduct id={id} />}
        </fieldset>
      )}
    </AdminPage>
  );
}

type DetailsProps = {
  product: ProductDetail;
  categories: CategoryNode[];
  onChange: (product: ProductDetail) => void;
};

function Details({ product, categories, onChange }: DetailsProps) {
  const t = useTranslations('Admin');
  const tForms = useTranslations('Forms');
  const { check, clearOnInput, field } = useFormErrors();
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'failed' | 'duplicate'>(
    'idle',
  );

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const isActive = fieldText(form, 'isActive') === 'on';
    const input = check(updateProductSchema, { ...readProductFields(form), isActive }, form);
    if (!input) return setStatus('idle');
    setStatus('saving');
    try {
      onChange(await updateProduct(product.id, input));
      setStatus('saved');
    } catch (error) {
      const isTaken = error instanceof ApiRequestError && error.status === 409;
      setStatus(isTaken ? 'duplicate' : 'failed');
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      onChange={() => status === 'saved' && setStatus('idle')}
      noValidate
      onInput={clearOnInput}
      className="space-y-6"
    >
      <ProductFields product={product} categories={categories} field={field} />
      <label className="flex min-h-11 w-fit items-center gap-3 text-lg">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={product.isActive}
          className="size-5 accent-forest"
        />
        {t('products.show')}
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={status === 'saving'}>
          {status === 'saving' ? tForms('saving') : tForms('save')}
        </Button>
        <p role="status" className="font-medium">
          {status === 'saved' && tForms('saved')}
          {status === 'failed' && <span className="text-burgundy">{t('failed')}</span>}
          {status === 'duplicate' && (
            <span className="text-burgundy">{t('products.duplicate')}</span>
          )}
        </p>
      </div>
    </form>
  );
}

function DeleteProduct({ id }: { id: string }) {
  const t = useTranslations('Admin.products');
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  return (
    <section className="px-5 sm:px-7">
      <h2 className="text-xl">{t('delete')}</h2>
      <p className="mt-1 max-w-prose">{t('deleteText')}</p>
      <p role="alert" className="mt-2 font-medium text-burgundy empty:hidden">
        {failed && t('deleteFailed')}
      </p>
      <ConfirmDelete
        label={t('delete')}
        onConfirm={async () => {
          setFailed(false);
          try {
            await deleteProduct(id);
            router.replace('/admin/products');
          } catch {
            setFailed(true);
          }
        }}
      />
    </section>
  );
}
