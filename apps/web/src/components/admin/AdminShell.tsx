'use client';

import { useEffect } from 'react';
import type { Permission } from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { LocaleSwitcher } from '@/components/layout/LocaleSwitcher';
import { Logo } from '@/components/layout/Logo';
import { Drawer } from '@/components/ui/Drawer';
import { MenuIcon } from '@/components/ui/icons';
import { useCan, useUser } from '@/hooks/useAuth';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { signOut } from '@/lib/account';
import { cx } from '@/lib/utils';
import { useUiStore } from '@/stores/uiStore';
import { NoAccess } from './NoAccess';

const PAGES = [
  { href: '/admin', key: 'overview', permission: 'dashboard:read' },
  { href: '/admin/orders', key: 'orders', permission: 'orders:read' },
  { href: '/admin/customers', key: 'customers', permission: 'customers:read' },
  { href: '/admin/products', key: 'products', permission: 'products:read' },
  { href: '/admin/bundles', key: 'bundles', permission: 'bundles:read' },
  { href: '/admin/categories', key: 'categories', permission: 'categories:read' },
  { href: '/admin/inventory', key: 'inventory', permission: 'inventory:read' },
  { href: '/admin/shipping', key: 'shipping', permission: 'shipping:read' },
  { href: '/admin/settings', key: 'settings', permission: 'settings:read' },
  { href: '/admin/audit-log', key: 'audit', permission: 'audit:read' },
  { href: '/admin/staff', key: 'staff', permission: 'users:read' },
  { href: '/admin/roles', key: 'roles', permission: 'roles:read' },
  { href: '/admin/security', key: 'security', permission: null },
] as const satisfies { href: string; key: string; permission: Permission | null }[];

/** The page an address belongs to: /admin/orders/123 is under Orders. */
const isCurrent = (href: string, pathname: string) =>
  href === '/admin' ? pathname === href : pathname.startsWith(href);

type NavProps = { onNavigate?: () => void; drawer?: boolean };

function Navigation({ onNavigate, drawer = false }: NavProps) {
  const t = useTranslations('Admin');
  const tAccount = useTranslations('Account');
  const pathname = usePathname();
  const can = useCan();
  const user = useUser();
  const focus = drawer ? undefined : 'focus-visible:outline-foil-light';

  return (
    <>
      <nav aria-label={t('title')} className="grow">
        <ul className={drawer ? undefined : 'space-y-1 ps-4'}>
          {PAGES.filter(({ permission }) => !permission || can(permission)).map(({ href, key }) => {
            const current = isCurrent(href, pathname);
            return (
              <li key={key}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={current ? 'page' : undefined}
                  className={cx(
                    'block py-3',
                    drawer ? 'font-display text-2xl' : 'rounded-s-xl ps-5 text-lg',
                    focus,
                    // The open page is a tab that joins onto the sheet beside it.
                    !drawer && (current ? 'bg-ivory text-espresso' : 'hover:bg-ivory/10'),
                    current && 'font-medium',
                  )}
                >
                  {t(`nav.${key}`)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className={cx('flex flex-col items-start gap-1', !drawer && 'px-9')}>
        <p className="mb-1 opacity-85">{user?.fullName}</p>
        <Link href="/" className={cx('py-2 underline-offset-4 hover:underline', focus)}>
          {t('viewStore')}
        </Link>
        <LocaleSwitcher className={cx('py-2 underline-offset-4 hover:underline', focus)} />
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            void signOut();
          }}
          className={cx('py-2 underline-offset-4 hover:underline', focus)}
        >
          {tAccount('signOut')}
        </button>
      </div>
    </>
  );
}

/**
 * Frame around the admin pages. Sends visitors to sign in and back. This only
 * decides what to show: the API checks the permission on every call.
 */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations('Admin');
  const tNav = useTranslations('Nav');
  const user = useUser();
  const pathname = usePathname();
  const router = useRouter();
  const menuOpen = useUiStore((s) => s.panel === 'menu');
  const openPanel = useUiStore((s) => s.open);
  const close = useUiStore((s) => s.close);

  useEffect(() => {
    if (user === null) router.replace(`/auth/login?next=${encodeURIComponent(pathname)}`);
  }, [user, pathname, router]);

  if (!user) return <div className="min-h-dvh" />;
  if (user.permissions.length === 0) {
    return (
      <main className="grid min-h-dvh place-items-center">
        <NoAccess />
      </main>
    );
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15.5rem_1fr]">
      <a
        href="#content"
        className="sr-only z-40 bg-forest px-4 py-3 text-ivory focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
      >
        {tNav('skip')}
      </a>

      <aside className="sticky top-0 hidden h-dvh flex-col gap-8 overflow-y-auto bg-forest py-8 text-ivory lg:flex">
        <Link href="/admin" className="mx-9 text-foil-light focus-visible:outline-foil-light">
          <Logo className="h-16" />
          <span className="sr-only">{t('title')}</span>
        </Link>
        <Navigation />
      </aside>

      <header className="sticky top-0 z-30 flex h-16 items-center justify-between bg-forest px-5 text-ivory lg:hidden">
        <button
          type="button"
          onClick={() => openPanel('menu')}
          className="-ms-3 p-3 focus-visible:outline-foil-light"
        >
          <MenuIcon />
          <span className="sr-only">{tNav('menu')}</span>
        </button>
        <Logo className="h-10 text-foil-light" />
        {/* Keeps the logo in the middle */}
        <span className="w-9" />
      </header>
      <Drawer open={menuOpen} onClose={close} title={t('title')} side="start">
        <div className="flex grow flex-col gap-6 overflow-y-auto p-6">
          <Navigation onNavigate={close} drawer />
        </div>
      </Drawer>

      <main id="content" className="min-w-0 px-5 py-8 sm:px-8 lg:px-12 lg:py-11">
        {children}
      </main>
    </div>
  );
}
