import type { CategoryNode } from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { CheckIcon } from '@/components/ui/icons';
import { Link } from '@/i18n/navigation';
import { filterHref, PRICE_RANGES, SIZES, type Filters as FilterValues } from '@/lib/catalog';
import { localName } from '@/lib/formatters';
import { cx } from '@/lib/utils';
import { COLOR_NAMES, colorHex, colorLabel } from '@/lib/variants';

type OptionProps = {
  href: string;
  active: boolean;
  className?: string;
  children: React.ReactNode;
};

/** Filters are links, so each state has its own URL that can be shared or bookmarked. */
function Option({ href, active, className, children }: OptionProps) {
  return (
    <Link href={href} scroll={false} aria-current={active || undefined} className={className}>
      {children}
    </Link>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-foil/40 py-5 first:pt-0">
      <h2 className="mb-3 text-lg">{title}</h2>
      {children}
    </section>
  );
}

export function Filters({ filters, tree }: { filters: FilterValues; tree: CategoryNode[] }) {
  const t = useTranslations('Products');
  const locale = useLocale();
  const textClass = (active: boolean) =>
    cx('block py-1.5 hover:text-foil-deep', active && 'font-bold text-foil-deep');

  const categoryList = (nodes: CategoryNode[], nested = false) => (
    <ul className={nested ? 'border-s border-foil/60 ps-4' : undefined}>
      {nodes.map((node) => {
        const active = filters.category === node.slug;
        return (
          <li key={node.id}>
            <Option
              href={filterHref(filters, { category: node.slug })}
              active={active}
              className={textClass(active)}
            >
              {localName(node, locale)}
            </Option>
            {node.children.length > 0 && categoryList(node.children, true)}
          </li>
        );
      })}
    </ul>
  );

  const inStock = filters.inStock === 'true';

  return (
    <>
      <Group title={t('category')}>
        <Option
          href={filterHref(filters, { category: undefined })}
          active={!filters.category}
          className={textClass(!filters.category)}
        >
          {t('allCategories')}
        </Option>
        {categoryList(tree)}
      </Group>

      <Group title={t('size')}>
        <ul className="grid max-w-xs grid-cols-4 gap-2">
          {SIZES.map((size) => {
            const active = filters.size === size;
            return (
              <li key={size}>
                <Option
                  href={filterHref(filters, { size: active ? undefined : size })}
                  active={active}
                  className={cx(
                    'grid h-11 place-items-center rounded-lg border',
                    active
                      ? 'border-forest bg-forest text-ivory'
                      : 'border-espresso/35 hover:border-forest',
                  )}
                >
                  {size}
                </Option>
              </li>
            );
          })}
        </ul>
      </Group>

      <Group title={t('color')}>
        <ul className="grid grid-cols-2 gap-x-3">
          {COLOR_NAMES.map((color) => {
            const active = filters.color === color;
            return (
              <li key={color}>
                <Option
                  href={filterHref(filters, { color: active ? undefined : color })}
                  active={active}
                  className={cx('flex items-center gap-2.5 py-1.5', active && 'font-bold')}
                >
                  <span
                    className="grid size-6 shrink-0 place-items-center rounded-full text-white ring-1 ring-espresso/25"
                    style={{ backgroundColor: colorHex(color) }}
                  >
                    {active && <CheckIcon className="size-4" />}
                  </span>
                  {colorLabel(color, locale)}
                </Option>
              </li>
            );
          })}
        </ul>
      </Group>

      <Group title={t('price')}>
        {PRICE_RANGES.map(({ key, minPrice, maxPrice }) => {
          const active = filters.minPrice === minPrice && filters.maxPrice === maxPrice;
          const range = active
            ? { minPrice: undefined, maxPrice: undefined }
            : { minPrice, maxPrice };
          return (
            <Option
              key={key}
              href={filterHref(filters, range)}
              active={active}
              className={textClass(active)}
            >
              {t(key)}
            </Option>
          );
        })}
      </Group>

      <Group title={t('availability')}>
        <Option
          href={filterHref(filters, { inStock: inStock ? undefined : 'true' })}
          active={inStock}
          className="flex items-center gap-2.5 py-1.5"
        >
          <span
            className={cx(
              'grid size-5 place-items-center rounded border',
              inStock ? 'border-forest bg-forest text-ivory' : 'border-espresso/50',
            )}
          >
            {inStock && <CheckIcon className="size-4" />}
          </span>
          {t('inStock')}
        </Option>
      </Group>
    </>
  );
}
