'use client';

import { useTranslations } from 'next-intl';
import { AccountIcon, BagIcon, MenuIcon } from '@/components/ui/icons';
import { Link } from '@/i18n/navigation';
import { countItems, useCartStore } from '@/stores/cartStore';
import { useUiStore } from '@/stores/uiStore';

export function MenuButton() {
  const t = useTranslations('Nav');
  const open = useUiStore((s) => s.open);
  return (
    <button type="button" onClick={() => open('menu')} className="-ms-3 p-3 lg:hidden">
      <MenuIcon />
      <span className="sr-only">{t('menu')}</span>
    </button>
  );
}

export function CartButton() {
  const t = useTranslations('Nav');
  const open = useUiStore((s) => s.open);
  const count = useCartStore((s) => countItems(s.lines));
  return (
    <button
      type="button"
      onClick={() => open('cart')}
      aria-label={t('cartCount', { count, n: String(count) })}
      className="relative -me-3 p-3"
    >
      <BagIcon />
      {count > 0 && (
        <span className="absolute end-1 top-1 grid h-5 min-w-5 place-items-center rounded-full bg-burgundy px-1 text-xs font-bold text-ivory">
          {count}
        </span>
      )}
    </button>
  );
}

/** Goes to the account, which asks for sign-in if needed. */
export function AccountLink() {
  const t = useTranslations('Nav');
  return (
    <Link href="/account" aria-label={t('account')} className="p-3">
      <AccountIcon />
    </Link>
  );
}
