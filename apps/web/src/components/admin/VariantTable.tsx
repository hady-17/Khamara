'use client';

import { useState } from 'react';
import {
  createVariantSchema,
  type ChangeGuard,
  type ProductDetail,
  type Variant,
} from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { useCan } from '@/hooks/useAuth';
import { useFormErrors } from '@/hooks/useFormErrors';
import { Link } from '@/i18n/navigation';
import { addVariant, deleteVariant, updateVariant } from '@/lib/admin';
import { ApiRequestError } from '@/lib/api';
import { ALL_SIZES } from '@/lib/catalog';
import { fieldText, parseCount, parsePrice, priceText } from '@/lib/forms';
import { cx } from '@/lib/utils';
import { COLOR_NAMES, colorHex, colorLabel, sizeLabel, skuFor } from '@/lib/variants';
import { ConfirmDelete } from './ConfirmDelete';
import { useGuardedChange } from './useGuardedChange';

type Props = { product: ProductDetail; onChange: (product: ProductDetail) => void };

export function VariantTable({ product, onChange }: Props) {
  const t = useTranslations('Admin');
  const tForms = useTranslations('Forms');
  const locale = useLocale();
  const canSeeStock = useCan()('inventory:read');
  const [status, setStatus] = useState<'idle' | 'saved' | 'failed' | 'price' | 'last'>('idle');
  const [adding, setAdding] = useState(false);
  // Bumped when a typed price is given up, so the box shows the saved price again.
  const [giveUp, setGiveUp] = useState(0);
  const { ask, dialog } = useGuardedChange(() => setStatus('failed'));

  /** Changing or removing a size or colour that exists needs the PIN and a reason. */
  function guarded(
    title: string,
    change: (guard: ChangeGuard) => Promise<ProductDetail>,
    onCancel?: () => void,
  ) {
    setStatus('idle');
    ask({
      title,
      description: t('products.guard.text'),
      run: async (guard) => {
        onChange(await change(guard));
        setStatus('saved');
      },
      onCancel,
    });
  }

  function savePrice(variant: Variant, text: string) {
    const priceOverride = text.trim() === '' ? null : parsePrice(text.trim());
    if (priceOverride === variant.priceOverride) return;
    if (Number.isNaN(priceOverride)) return setStatus('price');
    guarded(
      t('products.guard.variantTitle'),
      (guard) => updateVariant(product.id, variant.id, { priceOverride }, guard),
      () => setGiveUp((n) => n + 1),
    );
  }

  const cell = 'py-3 pe-4 text-start font-normal';
  return (
    <div>
      <p className="-mt-3 mb-4 text-espresso/80">{t('products.ownPriceHint')}</p>
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[40rem]">
          <thead>
            <tr className="border-b border-foil [&>th]:pe-4 [&>th]:pb-2.5 [&>th]:text-start [&>th]:font-medium">
              <th scope="col">{t('products.color')}</th>
              <th scope="col">{t('products.size')}</th>
              <th scope="col">{t('products.ownPrice')}</th>
              <th scope="col">{t('products.inStock')}</th>
              <th scope="col">{t('products.onSale')}</th>
              <th scope="col">
                <span className="sr-only">{t('actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {product.variants.map((variant) => {
              const name = `${colorLabel(variant.color, locale)} ${sizeLabel(variant.size, locale)}`;
              return (
                <tr key={variant.id} className="border-b border-foil/30">
                  <th scope="row" className={cell}>
                    <span className="flex items-center gap-2.5">
                      <span
                        className="size-5 shrink-0 rounded-full ring-1 ring-espresso/25"
                        style={{ backgroundColor: colorHex(variant.color) }}
                      />
                      {colorLabel(variant.color, locale)}
                    </span>
                  </th>
                  <td className={cell}>{sizeLabel(variant.size, locale)}</td>
                  <td className={cell}>
                    <input
                      // Starts again from the saved value once it changes
                      key={`${variant.priceOverride}-${giveUp}`}
                      aria-label={`${t('products.ownPrice')}, ${name}`}
                      defaultValue={
                        variant.priceOverride === null ? '' : priceText(variant.priceOverride)
                      }
                      placeholder={priceText(product.basePrice)}
                      inputMode="decimal"
                      dir="ltr"
                      onBlur={(event) => savePrice(variant, event.target.value)}
                      onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
                      className="min-h-11 w-24 rounded-lg border border-espresso/35 bg-white/60 px-3 placeholder:text-espresso/60"
                    />
                  </td>
                  <td className={cell}>
                    <span
                      className={cx(
                        'me-3 tabular-nums',
                        variant.availableQuantity === 0 && 'font-medium text-burgundy',
                      )}
                    >
                      {variant.availableQuantity}
                    </span>
                    {canSeeStock && (
                      <Link
                        href={`/admin/inventory?q=${encodeURIComponent(variant.sku)}`}
                        aria-label={`${t('products.changeStock')}, ${name}`}
                        className="underline underline-offset-4"
                      >
                        {t('products.changeStock')}
                      </Link>
                    )}
                  </td>
                  <td className={cell}>
                    <input
                      type="checkbox"
                      aria-label={`${t('products.onSale')}, ${name}`}
                      checked={variant.isActive}
                      onChange={(event) => {
                        const isActive = event.target.checked;
                        guarded(t('products.guard.variantTitle'), (guard) =>
                          updateVariant(product.id, variant.id, { isActive }, guard),
                        );
                      }}
                      className="size-5 align-middle accent-forest"
                    />
                  </td>
                  <td className="py-3 text-end">
                    <ConfirmDelete
                      label={t('categories.removeNamed', { name })}
                      onConfirm={() => {
                        if (product.variants.length === 1) return setStatus('last');
                        guarded(t('products.guard.variantRemoveTitle'), (guard) =>
                          deleteVariant(product.id, variant.id, guard),
                        );
                      }}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {dialog}
      <p role="status" className="mt-4 min-h-6 font-medium">
        {status === 'saved' && tForms('saved')}
        {status === 'failed' && <span className="text-burgundy">{t('failed')}</span>}
        {status === 'price' && <span className="text-burgundy">{tForms('errors.price')}</span>}
        {status === 'last' && <span className="text-burgundy">{t('products.lastVariant')}</span>}
      </p>
      {adding ? (
        <AddVariant
          product={product}
          onClose={() => setAdding(false)}
          onAdded={(next) => {
            onChange(next);
            setAdding(false);
            setStatus('saved');
          }}
        />
      ) : (
        <Button variant="outline" className="mt-2" onClick={() => setAdding(true)}>
          {t('products.addVariant')}
        </Button>
      )}
    </div>
  );
}

type AddProps = {
  product: ProductDetail;
  onAdded: (product: ProductDetail) => void;
  onClose: () => void;
};

function AddVariant({ product, onAdded, onClose }: AddProps) {
  const t = useTranslations('Admin');
  const tForms = useTranslations('Forms');
  const { check, clearOnInput, field } = useFormErrors();
  const [status, setStatus] = useState<'idle' | 'saving' | 'failed' | 'duplicate'>('idle');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const color = fieldText(form, 'color');
    const size = fieldText(form, 'size');
    const input = check(
      createVariantSchema,
      {
        color,
        size,
        sku: skuFor(product.slug, color, size) || '-',
        initialStock: parseCount(fieldText(form, 'initialStock')),
      },
      form,
    );
    if (!input) return setStatus('idle');
    setStatus('saving');
    try {
      onAdded(await addVariant(product.id, input));
    } catch (error) {
      const isTaken = error instanceof ApiRequestError && error.status === 409;
      setStatus(isTaken ? 'duplicate' : 'failed');
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      noValidate
      onInput={clearOnInput}
      className="mt-2"
    >
      <div className="grid items-start gap-5 sm:grid-cols-3">
        {/* Free text with suggestions: a new colour is stored by its English name. */}
        <Input
          {...field('color')}
          label={t('products.color')}
          list="known-colors"
          maxLength={32}
          autoFocus
          required
        />
        <datalist id="known-colors">
          {COLOR_NAMES.map((color) => (
            <option key={color} value={color} />
          ))}
        </datalist>
        <Input
          {...field('size')}
          label={t('products.size')}
          list="known-sizes"
          maxLength={32}
          required
        />
        <datalist id="known-sizes">
          {ALL_SIZES.map((size) => (
            <option key={size} value={size} />
          ))}
        </datalist>
        <Input
          {...field('initialStock')}
          label={t('products.initialStock')}
          defaultValue="0"
          inputMode="numeric"
          dir="ltr"
          required
        />
      </div>
      <p role="alert" className="mt-3 font-medium text-burgundy empty:hidden">
        {status === 'duplicate' && t('products.variantDuplicate')}
        {status === 'failed' && t('failed')}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button type="submit" disabled={status === 'saving'}>
          {status === 'saving' ? tForms('saving') : tForms('save')}
        </Button>
        <Button variant="outline" onClick={onClose}>
          {tForms('cancel')}
        </Button>
      </div>
    </form>
  );
}
