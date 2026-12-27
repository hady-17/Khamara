'use client';

import { useState } from 'react';
import {
  MAX_BUNDLE_PRODUCTS,
  createBundleSchema,
  type AdminBundle,
  type AdminProductSummary,
  type CreateBundleInput,
  type DiscountType,
} from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { EmptyState } from '@/components/account/EmptyState';
import { LoadState } from '@/components/account/LoadState';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Field';
import { Price } from '@/components/ui/Price';
import { useCan } from '@/hooks/useAuth';
import { useFormErrors } from '@/hooks/useFormErrors';
import { useLoad } from '@/hooks/useLoad';
import { deleteBundle, listAdminProducts, listBundles, saveBundle } from '@/lib/admin';
import { ApiRequestError } from '@/lib/api';
import { formatMoney, localName } from '@/lib/formatters';
import { fieldText, parseCount, parsePrice, priceText, toSlug } from '@/lib/forms';
import { cx } from '@/lib/utils';
import { AdminPage, Sheet } from './AdminPage';
import { ConfirmDelete } from './ConfirmDelete';

const isStatus = (error: unknown, status: number) =>
  error instanceof ApiRequestError && error.status === status;

/** Every product, for choosing pieces. The API sends them 100 at a time. */
async function loadProducts(): Promise<AdminProductSummary[]> {
  const first = await listAdminProducts({ page: 1, pageSize: 100 });
  const rest = await Promise.all(
    Array.from({ length: first.meta.totalPages - 1 }, (_, i) =>
      listAdminProducts({ page: i + 2, pageSize: 100 }),
    ),
  );
  return [first, ...rest].flatMap((page) => page.data);
}

export function BundleManager() {
  const t = useTranslations('Admin');
  const canWrite = useCan()('bundles:write');
  const { data: bundles, failed, reload } = useLoad(listBundles);
  // Loaded with the page, but only the form needs it, and the page works without it.
  const { data: products, failed: productsFailed } = useLoad(loadProducts);
  // One form at a time: a new bundle, or the one being changed.
  const [editing, setEditing] = useState<AdminBundle | 'new' | null>(null);
  const [problem, setProblem] = useState<{ id: string; text: string } | null>(null);

  async function remove(bundle: AdminBundle) {
    setProblem(null);
    try {
      await deleteBundle(bundle.id);
      reload();
    } catch {
      setProblem({ id: bundle.id, text: t('failed') });
    }
  }

  const form = editing && (
    <BundleForm
      key={editing === 'new' ? 'new' : editing.id}
      bundle={editing === 'new' ? undefined : editing}
      products={products}
      productsFailed={productsFailed}
      onCancel={() => setEditing(null)}
      onSaved={() => {
        setEditing(null);
        reload();
      }}
    />
  );

  return (
    <AdminPage
      title={t('nav.bundles')}
      permission="bundles:read"
      action={
        canWrite &&
        editing !== 'new' && <Button onClick={() => setEditing('new')}>{t('bundles.add')}</Button>
      }
    >
      <div className="max-w-4xl space-y-7">
        <p className="max-w-2xl text-espresso/80">{t('bundles.intro')}</p>
        <p className="max-w-2xl rounded-xl bg-champagne/60 px-4 py-3">{t('bundles.cartNotice')}</p>
        {editing === 'new' && <Sheet title={t('bundles.newTitle')}>{form}</Sheet>}
        {!bundles ? (
          <LoadState failed={failed} onRetry={reload} />
        ) : bundles.length === 0 ? (
          <EmptyState title={t('bundles.emptyTitle')} text={t('bundles.emptyText')} />
        ) : (
          <Sheet>
            <ul>
              {bundles.map((bundle) =>
                editing !== 'new' && editing?.id === bundle.id ? (
                  <li key={bundle.id} className="py-4">
                    {form}
                  </li>
                ) : (
                  <BundleRow
                    key={bundle.id}
                    bundle={bundle}
                    canWrite={canWrite}
                    problem={problem?.id === bundle.id ? problem.text : undefined}
                    onEdit={() => setEditing(bundle)}
                    onRemove={() => remove(bundle)}
                  />
                ),
              )}
            </ul>
          </Sheet>
        )}
      </div>
    </AdminPage>
  );
}

type RowProps = {
  bundle: AdminBundle;
  canWrite: boolean;
  problem: string | undefined;
  onEdit: () => void;
  onRemove: () => Promise<void>;
};

function BundleRow({ bundle, canWrite, problem, onEdit, onRemove }: RowProps) {
  const t = useTranslations('Admin');
  const locale = useLocale();
  const name = localName(bundle, locale);
  const count = bundle.items.reduce((sum, { quantity }) => sum + quantity, 0);
  const status = bundle.isVisible ? 'inShop' : bundle.isActive ? 'notShown' : 'off';

  return (
    <li className="border-b border-foil/30 py-4 last:border-b-0">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p>
            <span className="font-display text-2xl">{name}</span>
            <span className="ms-3 text-espresso/75">
              <bdi>{locale === 'ar' ? bundle.nameEn : bundle.nameAr}</bdi>
            </span>
          </p>
          <p className="mt-1 text-espresso/80">
            {t('bundles.count', { count, n: String(count) })}:{' '}
            {bundle.items.map(({ quantity, product }, index) => (
              <span key={product.id}>
                {index > 0 && ', '}
                <bdi>{localName(product, locale)}</bdi>
                {quantity > 1 && <bdi dir="ltr"> × {quantity}</bdi>}
              </span>
            ))}
          </p>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1">
            <span>
              {t('bundles.together')} <Price amount={bundle.subtotal} />
            </span>
            <span className="font-medium">
              {t('bundles.setPrice')} <Price amount={bundle.total} />
            </span>
            <span
              className={cx(
                'font-medium',
                status === 'inShop' && 'text-forest',
                status === 'notShown' && 'text-burgundy',
                status === 'off' && 'text-espresso/75',
              )}
            >
              {t(`bundles.${status}`)}
            </span>
          </p>
        </div>
        {canWrite && (
          <div className="flex items-center gap-5">
            <button
              type="button"
              aria-label={t('bundles.editNamed', { name })}
              onClick={onEdit}
              className="py-2 font-medium underline underline-offset-4"
            >
              {t('edit')}
            </button>
            <ConfirmDelete label={t('bundles.removeNamed', { name })} onConfirm={onRemove} />
          </div>
        )}
      </div>
      {problem && (
        <p role="alert" className="mt-2 font-medium text-burgundy">
          {problem}
        </p>
      )}
    </li>
  );
}

type Piece = { key: number; productId: string; quantity: string };

type FormProps = {
  /** The bundle to change. Leave out to add one. */
  bundle?: AdminBundle;
  products: AdminProductSummary[] | undefined;
  productsFailed: boolean;
  onSaved: () => void;
  onCancel: () => void;
};

type Status = 'idle' | 'saving' | 'failed' | 'duplicate' | 'refused' | 'pieces' | 'discount';

/** Whether the pieces are what's wrong with a bundle, which has no single field to mark. */
const piecesAreWrong = (values: unknown) =>
  createBundleSchema.safeParse(values).error?.issues.some((issue) => issue.path[0] === 'items') ??
  false;

function BundleForm({ bundle, products, productsFailed, onSaved, onCancel }: FormProps) {
  const t = useTranslations('Admin');
  const tForms = useTranslations('Forms');
  const locale = useLocale();
  const { check, clearOnInput, field } = useFormErrors();
  const [status, setStatus] = useState<Status>('idle');
  const [type, setType] = useState<DiscountType>(bundle?.discountType ?? 'PERCENTAGE');
  // A new bundle's address follows its English name until someone types their own.
  const [slug, setSlug] = useState(bundle?.slug ?? '');
  const [ownSlug, setOwnSlug] = useState(bundle !== undefined);
  const [pieces, setPieces] = useState<Piece[]>(() =>
    bundle
      ? bundle.items.map(({ quantity, product }, key) => ({
          key,
          productId: product.id,
          quantity: String(quantity),
        }))
      : [0, 1].map((key) => ({ key, productId: '', quantity: '1' })),
  );
  const [nextKey, setNextKey] = useState(pieces.length);

  const change = (key: number, changes: Partial<Piece>) =>
    setPieces((all) => all.map((piece) => (piece.key === key ? { ...piece, ...changes } : piece)));
  const chosen = new Set(pieces.map((piece) => piece.productId));

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const text = fieldText(form, 'discountValue');
    const values = {
      slug: fieldText(form, 'slug'),
      nameEn: fieldText(form, 'nameEn'),
      nameAr: fieldText(form, 'nameAr'),
      discountType: type,
      discountValue: type === 'FIXED' ? parsePrice(text) : parseCount(text),
      isActive: new FormData(form).get('isActive') === 'on',
      items: pieces.map(({ productId, quantity }) => ({
        productId,
        quantity: parseCount(quantity),
      })),
    } satisfies CreateBundleInput;
    const input = check(createBundleSchema, values, form);
    if (!input) return setStatus(piecesAreWrong(values) ? 'pieces' : 'idle');

    // The API checks this too. Saying so here saves a trip, and names the problem.
    const price = new Map(products?.map((product) => [product.id, product.basePrice]));
    const subtotal = input.items.reduce(
      (sum, item) => sum + (price.get(item.productId) ?? 0) * item.quantity,
      0,
    );
    if (input.discountType === 'FIXED' && price.size > 0 && input.discountValue >= subtotal) {
      return setStatus('discount');
    }

    setStatus('saving');
    try {
      await saveBundle(input, bundle?.id);
      onSaved();
    } catch (error) {
      setStatus(isStatus(error, 409) ? 'duplicate' : isStatus(error, 400) ? 'refused' : 'failed');
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      noValidate
      onInput={clearOnInput}
      className="grid items-start gap-5 sm:grid-cols-2"
    >
      <Input
        {...field('nameEn')}
        label={t('products.nameEn')}
        defaultValue={bundle?.nameEn}
        dir="ltr"
        lang="en"
        maxLength={120}
        onChange={(event) => !ownSlug && setSlug(toSlug(event.target.value))}
        autoFocus
        required
      />
      <Input
        {...field('nameAr')}
        label={t('products.nameAr')}
        defaultValue={bundle?.nameAr}
        dir="rtl"
        lang="ar"
        maxLength={120}
        required
      />
      <Select
        name="discountType"
        label={t('bundles.discountType')}
        value={type}
        onChange={(event) => setType(event.target.value as DiscountType)}
      >
        <option value="PERCENTAGE">{t('bundles.percentage')}</option>
        <option value="FIXED">{t('bundles.fixed')}</option>
      </Select>
      <Input
        // Starts over when the kind of discount changes, as "10" and "10.00" mean different things.
        key={type}
        {...field('discountValue')}
        label={type === 'FIXED' ? t('bundles.valueFixed') : t('bundles.valuePercent')}
        defaultValue={
          bundle?.discountType === type
            ? type === 'FIXED'
              ? priceText(bundle.discountValue)
              : String(bundle.discountValue)
            : undefined
        }
        inputMode="decimal"
        dir="ltr"
        required
      />
      <Input
        {...field('slug')}
        label={t('products.slug')}
        hint={t('bundles.slugHint')}
        value={slug}
        onChange={(event) => {
          setSlug(event.target.value);
          setOwnSlug(event.target.value !== '');
        }}
        dir="ltr"
        maxLength={120}
        required
        className="sm:col-span-2"
      />

      <fieldset className="sm:col-span-2">
        <legend className="font-medium">{t('bundles.pieces')}</legend>
        <p className="mt-1 text-espresso/80">{t('bundles.piecesHint')}</p>
        {productsFailed && (
          <p role="alert" className="mt-3 font-medium text-burgundy">
            {t('bundles.productsFailed')}
          </p>
        )}
        <ul className="mt-3 space-y-3">
          {pieces.map((piece, index) => (
            <li key={piece.key} className="grid items-end gap-3 sm:grid-cols-[1fr_7rem_auto]">
              <Select
                name={`piece-${piece.key}`}
                label={t('bundles.product')}
                value={piece.productId}
                onChange={(event) => change(piece.key, { productId: event.target.value })}
              >
                <option value="">{t('bundles.chooseProduct')}</option>
                {products?.map((product) => (
                  // A product can be in a bundle once, so one that's taken is greyed out.
                  <option
                    key={product.id}
                    value={product.id}
                    disabled={chosen.has(product.id) && piece.productId !== product.id}
                  >
                    {localName(product, locale)} · {formatMoney(product.basePrice)}
                    {!product.isActive && ` (${t('bundles.productHidden')})`}
                  </option>
                ))}
              </Select>
              <Input
                name={`quantity-${piece.key}`}
                label={t('bundles.quantity')}
                value={piece.quantity}
                onChange={(event) => change(piece.key, { quantity: event.target.value })}
                inputMode="numeric"
                dir="ltr"
                maxLength={2}
              />
              <button
                type="button"
                aria-label={t('bundles.removePiece', { n: index + 1 })}
                disabled={pieces.length <= 2}
                onClick={() => setPieces((all) => all.filter(({ key }) => key !== piece.key))}
                className="min-h-11 py-2 font-medium text-burgundy underline underline-offset-4 disabled:opacity-40"
              >
                {t('remove')}
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          disabled={pieces.length >= MAX_BUNDLE_PRODUCTS}
          onClick={() => {
            setPieces((all) => [...all, { key: nextKey, productId: '', quantity: '1' }]);
            setNextKey(nextKey + 1);
          }}
          className="mt-3 py-2 font-medium underline underline-offset-4 disabled:opacity-40"
        >
          {t('bundles.addPiece')}
        </button>
      </fieldset>

      <label className="flex min-h-11 w-fit items-center gap-3 text-lg sm:col-span-2">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={bundle?.isActive ?? true}
          className="size-5 accent-forest"
        />
        {t('bundles.show')}
      </label>

      <p role="alert" className="font-medium text-burgundy empty:hidden sm:col-span-2">
        {status === 'pieces' && t('bundles.piecesError')}
        {status === 'discount' && t('bundles.discountTooBig')}
        {status === 'duplicate' && t('bundles.duplicate')}
        {status === 'refused' && t('bundles.refused')}
        {status === 'failed' && t('failed')}
      </p>
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <Button type="submit" disabled={status === 'saving'}>
          {status === 'saving' ? tForms('saving') : tForms('save')}
        </Button>
        <Button variant="outline" onClick={onCancel}>
          {tForms('cancel')}
        </Button>
      </div>
    </form>
  );
}
