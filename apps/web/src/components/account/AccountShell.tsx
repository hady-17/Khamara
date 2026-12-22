'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Ambient } from '@/components/ui/Ambient';
import { useUser } from '@/hooks/useAuth';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { signOut } from '@/lib/account';
import { cx } from '@/lib/utils';

const TABS = [
  { href: '/account', key: 'overview' },
  { href: '/account/orders', key: 'orders' },
  { href: '/account/addresses', key: 'addresses' },
  { href: '/account/loyalty', key: 'points' },
] as const;

/**
 * Heading and navigation around the account pages. Sends visitors to sign in and
 * back. This only decides what to show: the API checks the session on every call.
 */
export function AccountShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations('Account');
  const user = useUser();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (user === null) router.replace(`/auth/login?next=${encodeURIComponent(pathname)}`);
  }, [user, pathname, router]);

  if (!user) return <div className="min-h-[60vh]" />;

  return (
    <>
      <header className="text-ivory bg-satin">
        <div className="page pt-12 lg:pt-16">
          <div className="flex items-start justify-between gap-6">
            <h1 className="text-4xl lg:text-5xl rtl:leading-snug">
              {t('hello', { name: user.fullName })}
            </h1>
            <div className="flex flex-wrap justify-end gap-x-6">
              {user.permissions.length > 0 && (
                <Link
                  href="/admin"
                  className="-mt-1 py-3 whitespace-nowrap underline underline-offset-4 focus-visible:outline-foil-light"
                >
                  {t('admin')}
                </Link>
              )}
              <button
                type="button"
                onClick={() => void signOut()}
                className="-mt-1 py-3 whitespace-nowrap underline underline-offset-4 focus-visible:outline-foil-light"
              >
                {t('signOut')}
              </button>
            </div>
          </div>
          <nav aria-label={t('title')} className="mt-8 flex items-end gap-1 overflow-x-auto">
            {TABS.map(({ href, key }) => (
              <Link
                key={key}
                href={href}
                aria-current={pathname === href ? 'page' : undefined}
                className={cx(
                  'rounded-t-xl px-4 py-3 whitespace-nowrap focus-visible:-outline-offset-4 sm:px-6',
                  pathname === href
                    ? 'bg-ivory font-medium text-espresso'
                    : 'hover:bg-ivory/15 focus-visible:outline-foil-light',
                )}
              >
                {t(key)}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <div className="relative isolate">
        <Ambient scene="hush" />
        <div className="page py-10 lg:py-14">{children}</div>
      </div>
    </>
  );
}
