import type { CategoryNode } from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { leafCategories } from '@/lib/catalog';
import { localName } from '@/lib/formatters';
import { LocaleSwitcher } from './LocaleSwitcher';
import { Logo } from './Logo';

export function Footer({
  categories,
  hasBundles,
}: {
  categories: CategoryNode[];
  hasBundles: boolean;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const linkClass = 'inline-block py-2 hover:text-foil-light';

  return (
    <footer className="bg-espresso text-champagne">
      <div className="page flex flex-col justify-between gap-10 py-14 md:flex-row">
        <div className="max-w-sm">
          <Logo className="h-20 text-foil-light" />
          <p className="mt-6">{t('Footer.promise')}</p>
        </div>
        <nav aria-label={t('Footer.shop')}>
          <ul className="gap-x-12 sm:columns-2">
            <li>
              <Link href="/products" className={linkClass}>
                {t('Nav.all')}
              </Link>
            </li>
            {hasBundles && (
              <li>
                <Link href="/bundles" className={linkClass}>
                  {t('Nav.bundles')}
                </Link>
              </li>
            )}
            {leafCategories(categories).map((category) => (
              <li key={category.id}>
                <Link href={`/products?category=${category.slug}`} className={linkClass}>
                  {localName(category, locale)}
                </Link>
              </li>
            ))}
            <li>
              <LocaleSwitcher className={linkClass} />
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
