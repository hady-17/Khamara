'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname, useRouter } from '@/i18n/navigation';

/** Switches language and stays on the same page, filters included. */
export function LocaleSwitcher({ className }: { className?: string }) {
  const t = useTranslations('LocaleSwitcher');
  const other = useLocale() === 'ar' ? 'en' : 'ar';
  const pathname = usePathname();
  const router = useRouter();

  return (
    <Link
      href={pathname}
      locale={other}
      lang={other}
      className={className}
      onClick={(event) => {
        const { search } = window.location;
        if (!search || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        router.replace(pathname + search, { locale: other });
      }}
    >
      {t('label')}
    </Link>
  );
}
