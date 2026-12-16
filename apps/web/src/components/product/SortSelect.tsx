'use client';

import { PRODUCT_SORTS } from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { filterHref, type Filters } from '@/lib/catalog';

export function SortSelect({ filters }: { filters: Filters }) {
  const t = useTranslations('Products');
  const router = useRouter();
  return (
    <label className="flex items-center gap-2">
      <span className="max-sm:sr-only">{t('sort')}</span>
      <select
        value={filters.sort ?? 'newest'}
        onChange={(event) =>
          router.push(filterHref(filters, { sort: event.target.value }), { scroll: false })
        }
        className="min-h-11 rounded-lg border border-espresso/35 bg-transparent px-3"
      >
        {PRODUCT_SORTS.map((sort) => (
          <option key={sort} value={sort}>
            {t(`sort_${sort}`)}
          </option>
        ))}
      </select>
    </label>
  );
}
