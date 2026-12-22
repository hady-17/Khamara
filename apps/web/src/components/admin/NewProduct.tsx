'use client';

import { useState } from 'react';
import { createProductSchema } from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { LoadState } from '@/components/account/LoadState';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { useFormErrors } from '@/hooks/useFormErrors';
import { useLoad } from '@/hooks/useLoad';
import { useRouter } from '@/i18n/navigation';
import { createProduct, getAdminCategories } from '@/lib/admin';
import { ApiRequestError } from '@/lib/api';
import { ALL_SIZES } from '@/lib/catalog';
import { fieldText, parseCount } from '@/lib/forms';
import { cx } from '@/lib/utils';
import { COLOR_NAMES, colorHex, colorLabel, sizeLabel, skuFor } from '@/lib/variants';
import { AdminPage, Sheet } from './AdminPage';
import { ProductFields, readProductFields } from './ProductFields';

export function NewProduct() {
  const t = useTranslations('Admin');
  const { data: categories, failed, reload } = useLoad(getAdminCategories);
  const { check, clearOnInput, field } = useFormErrors();
  const locale = useLocale();
  const router = useRouter();
  const [colors, setColors] = useState<string[]>([]);
  const [sizes, setSizes] = useState<string[]>([]);
  const [status, setStatus] = useState<'idle' | 'saving' | 'failed' | 'duplicate' | 'pick'>('idle');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = readProductFields(form);
    const initialStock = parseCount(fieldText(form, 'initialStock'));
    const missing = colors.length === 0 || sizes.length === 0;
    const input = check(
      createProductSchema,
      {
        ...fields,
        // Hidden until it has photos.
        isActive: false,
        // Every size in every colour. With nothing picked yet, a stand-in lets the
        // other fields be checked at the same time.
        variants: (missing ? ['-'] : colors).flatMap((color) =>
          (missing ? ['-'] : sizes).map((size) => ({
            color,
            size,
            sku: skuFor(fields.slug, color, size) || '-',
            initialStock,
          })),
        ),
      },
      form,
    );
    if (missing) return setStatus('pick');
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
            <div className="space-y-6">
              <Choices
                legend={t('products.colors')}
                options={COLOR_NAMES}
                chosen={colors}
                onChange={setColors}
                render={(color) => (
                  <>
                    <span
                      className="size-5 rounded-full ring-1 ring-espresso/25"
                      style={{ backgroundColor: colorHex(color) }}
                    />
                    {colorLabel(color, locale)}
                  </>
                )}
              />
              <Choices
                legend={t('products.sizes')}
                options={ALL_SIZES}
                chosen={sizes}
                onChange={setSizes}
                render={(size) => sizeLabel(size, locale)}
              />
              <Input
                {...field('initialStock')}
                label={t('products.stockEach')}
                defaultValue="0"
                inputMode="numeric"
                dir="ltr"
                required
                className="max-w-xs"
              />
            </div>
          </Sheet>
          <div>
            <p className="mb-3">{t('products.newText')}</p>
            <p role="alert" className="mb-3 font-medium text-burgundy empty:hidden">
              {status === 'pick' && t('products.pickOne')}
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

type ChoicesProps = {
  legend: string;
  options: readonly string[];
  chosen: string[];
  onChange: (chosen: string[]) => void;
  render: (option: string) => React.ReactNode;
};

function Choices({ legend, options, chosen, onChange, render }: ChoicesProps) {
  return (
    <fieldset>
      <legend className="mb-2.5 font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2.5">
        {options.map((option) => {
          const checked = chosen.includes(option);
          return (
            <label
              key={option}
              className={cx(
                'relative flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full border px-4',
                'has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-foil-deep',
                checked
                  ? 'border-forest bg-forest text-ivory'
                  : 'border-espresso/35 hover:border-forest',
              )}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={checked}
                onChange={() =>
                  // Kept in the order they're listed, whatever order they were picked in.
                  onChange(options.filter((o) => (o === option ? !checked : chosen.includes(o))))
                }
              />
              {render(option)}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
