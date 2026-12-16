import type { PaginationMeta } from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { ChevronIcon } from '@/components/ui/icons';
import { Link } from '@/i18n/navigation';

type Props = { meta: PaginationMeta; hrefFor: (page: number) => string };

export function Pagination({ meta: { page, totalPages }, hrefFor }: Props) {
  const t = useTranslations('Products');
  if (totalPages <= 1) return null;
  const linkClass = 'grid size-12 place-items-center rounded-full border border-forest/40';

  return (
    <nav aria-label={t('pages')} className="mt-14 flex items-center justify-center gap-5">
      {page > 1 && (
        <Link href={hrefFor(page - 1)} aria-label={t('previous')} className={linkClass}>
          <ChevronIcon className="size-5 rotate-180 rtl:rotate-0" />
        </Link>
      )}
      <span>{t('pageOf', { page: String(page), total: String(totalPages) })}</span>
      {page < totalPages && (
        <Link href={hrefFor(page + 1)} aria-label={t('next')} className={linkClass}>
          <ChevronIcon className="size-5 rtl:rotate-180" />
        </Link>
      )}
    </nav>
  );
}
