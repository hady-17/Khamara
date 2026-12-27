'use client';

import type { CategoryNode } from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { Drawer } from '@/components/ui/Drawer';
import { Link } from '@/i18n/navigation';
import { localName } from '@/lib/formatters';
import { useUiStore } from '@/stores/uiStore';
import { LocaleSwitcher } from './LocaleSwitcher';
import { SearchForm } from './SearchForm';

export function MobileNav({
  categories,
  hasBundles,
}: {
  categories: CategoryNode[];
  hasBundles: boolean;
}) {
  const t = useTranslations('Nav');
  const locale = useLocale();
  const isOpen = useUiStore((s) => s.panel === 'menu');
  const close = useUiStore((s) => s.close);

  const tree = (nodes: CategoryNode[], nested = false) => (
    <ul className={nested ? 'mb-2 border-s border-foil ps-5' : undefined}>
      {nodes.map((node) => (
        <li key={node.id}>
          <Link
            href={`/products?category=${node.slug}`}
            onClick={close}
            className={nested ? 'block py-2.5 text-lg' : 'block py-3 font-display text-2xl'}
          >
            {localName(node, locale)}
          </Link>
          {node.children.length > 0 && tree(node.children, true)}
        </li>
      ))}
    </ul>
  );

  return (
    <Drawer open={isOpen} onClose={close} title={t('menu')} side="start">
      <div className="flex grow flex-col gap-6 overflow-y-auto p-6">
        <SearchForm onSubmit={close} />
        <nav aria-label={t('menu')}>
          <Link href="/products" onClick={close} className="block py-3 font-display text-2xl">
            {t('all')}
          </Link>
          {hasBundles && (
            <Link href="/bundles" onClick={close} className="block py-3 font-display text-2xl">
              {t('bundles')}
            </Link>
          )}
          {tree(categories)}
          <Link
            href="/account"
            onClick={close}
            className="mt-3 block border-t border-foil/40 pt-5 pb-3 font-display text-2xl"
          >
            {t('account')}
          </Link>
        </nav>
        <LocaleSwitcher className="mt-auto self-start py-3 font-medium text-foil-deep underline underline-offset-4" />
      </div>
    </Drawer>
  );
}
