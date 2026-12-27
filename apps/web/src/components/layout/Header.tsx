import type { CategoryNode } from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { leafCategories } from '@/lib/catalog';
import { localName } from '@/lib/formatters';
import { AccountLink, CartButton, MenuButton } from './HeaderButtons';
import { LocaleSwitcher } from './LocaleSwitcher';
import { Logo } from './Logo';
import { SearchForm } from './SearchForm';

const linkClass =
  'py-2 whitespace-nowrap underline decoration-transparent underline-offset-8 transition-colors hover:decoration-foil';

export function Header({ categories }: { categories: CategoryNode[] }) {
  const t = useTranslations('Nav');
  const locale = useLocale();

  return (
    <header className="sticky top-0 z-30 border-b border-foil/40 bg-ivory">
      <div className="page grid h-18 grid-cols-[1fr_auto_1fr] items-center gap-3 lg:h-20 lg:gap-6">
        <div className="flex items-center">
          <MenuButton />
          <nav aria-label={t('main')} className="hidden gap-4 lg:flex xl:gap-6">
            <Link href="/products" className={linkClass}>
              {t('all')}
            </Link>
            {leafCategories(categories).map((category) => (
              <Link
                key={category.id}
                href={`/products?category=${category.slug}`}
                className={linkClass}
              >
                {localName(category, locale)}
              </Link>
            ))}
          </nav>
        </div>
        <Link href="/" aria-label={t('home')} className="text-foil-deep">
          <Logo className="h-12 lg:h-14" />
        </Link>
        <div className="flex items-center justify-end gap-5">
          <SearchForm className="hidden w-32 lg:flex xl:w-40" />
          <LocaleSwitcher className={`hidden lg:block ${linkClass}`} />
          <div className="flex">
            <AccountLink />
            <CartButton />
          </div>
        </div>
      </div>
    </header>
  );
}
