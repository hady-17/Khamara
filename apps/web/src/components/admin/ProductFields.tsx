'use client';

import { useState } from 'react';
import type { CategoryNode, ProductDetail } from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { Input, Select, Textarea } from '@/components/ui/Field';
import type { useFormErrors } from '@/hooks/useFormErrors';
import { fieldText, parsePrice, priceText, toSlug } from '@/lib/forms';
import { localName } from '@/lib/formatters';

/** Reads what ProductFields renders. The result still has to pass the API's schema. */
export const readProductFields = (form: HTMLFormElement) => ({
  nameEn: fieldText(form, 'nameEn'),
  nameAr: fieldText(form, 'nameAr'),
  descriptionEn: fieldText(form, 'descriptionEn'),
  descriptionAr: fieldText(form, 'descriptionAr'),
  categoryId: fieldText(form, 'categoryId'),
  basePrice: parsePrice(fieldText(form, 'basePrice')),
  slug: fieldText(form, 'slug'),
});

/** Categories as options, children indented under their parent. */
export function CategoryOptions({ nodes, depth = 0 }: { nodes: CategoryNode[]; depth?: number }) {
  const locale = useLocale();
  return nodes.map((node) => [
    <option key={node.id} value={node.id}>
      {' '.repeat(depth)}
      {localName(node, locale)}
    </option>,
    <CategoryOptions key={`${node.id}-children`} nodes={node.children} depth={depth + 1} />,
  ]);
}

type Props = {
  /** The product being changed. Leave out for a new one. */
  product?: ProductDetail;
  categories: CategoryNode[];
  field: ReturnType<typeof useFormErrors>['field'];
};

/** Name, description, category, price and web address. Shared by the new and edit pages. */
export function ProductFields({ product, categories, field }: Props) {
  const t = useTranslations('Admin.products');
  // A new product's address follows its English name until someone types their own.
  const [slug, setSlug] = useState(product?.slug ?? '');
  const [ownSlug, setOwnSlug] = useState(product !== undefined);

  return (
    <div className="grid items-start gap-5 sm:grid-cols-2">
      <Input
        {...field('nameEn')}
        label={t('nameEn')}
        defaultValue={product?.nameEn}
        dir="ltr"
        lang="en"
        maxLength={200}
        onChange={(event) => !ownSlug && setSlug(toSlug(event.target.value))}
        required
      />
      <Input
        {...field('nameAr')}
        label={t('nameAr')}
        defaultValue={product?.nameAr}
        dir="rtl"
        lang="ar"
        maxLength={200}
        required
      />
      <Textarea
        {...field('descriptionEn')}
        label={t('descriptionEn')}
        defaultValue={product?.descriptionEn}
        dir="ltr"
        lang="en"
        rows={5}
        maxLength={5000}
      />
      <Textarea
        {...field('descriptionAr')}
        label={t('descriptionAr')}
        defaultValue={product?.descriptionAr}
        dir="rtl"
        lang="ar"
        rows={5}
        maxLength={5000}
      />
      <Select
        {...field('categoryId')}
        label={t('category')}
        defaultValue={product?.categoryId ?? ''}
        required
      >
        <option value="" disabled>
          {t('chooseCategory')}
        </option>
        <CategoryOptions nodes={categories} />
      </Select>
      <Input
        {...field('basePrice')}
        label={t('priceLabel')}
        defaultValue={product && priceText(product.basePrice)}
        inputMode="decimal"
        dir="ltr"
        required
      />
      <Input
        {...field('slug')}
        label={t('slug')}
        hint={t('slugHint', { slug: slug || '…' })}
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
    </div>
  );
}
