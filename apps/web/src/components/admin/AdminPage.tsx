'use client';

import type { Permission } from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { ChevronIcon } from '@/components/ui/icons';
import { useCan } from '@/hooks/useAuth';
import { Link } from '@/i18n/navigation';
import { NoAccess } from './NoAccess';

type Props = {
  title: React.ReactNode;
  /** Needed to see the page at all. Without one, any admin can open it. */
  permission?: Permission;
  /** The list this page came from. */
  back?: { href: string; label: string };
  /** The page's main action, beside the title. */
  action?: React.ReactNode;
  children: React.ReactNode;
};

export function AdminPage({ title, permission, back, action, children }: Props) {
  const t = useTranslations('Admin');
  const can = useCan();
  if (permission && !can(permission)) return <NoAccess />;

  return (
    <div className="mx-auto max-w-6xl">
      {back && (
        <Link
          href={back.href}
          className="-ms-1.5 mb-2 inline-flex items-center gap-0.5 py-1.5 underline-offset-4 hover:underline"
        >
          <ChevronIcon className="size-5 rotate-180 rtl:rotate-0" />
          {t('back', { page: back.label })}
        </Link>
      )}
      <div className="mb-7 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <h1 className="text-4xl lg:text-5xl rtl:leading-snug">{title}</h1>
        {action}
      </div>
      {children}
    </div>
  );
}

/** A sheet of paper holding one part of a page. */
export function Sheet({
  title,
  children,
  className = '',
}: {
  title?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-foil/30 bg-paper p-5 shadow-rest sm:p-7 ${className}`}
    >
      {title && <h2 className="mb-5 text-2xl">{title}</h2>}
      {children}
    </section>
  );
}
