import type { Category, ProductImage } from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { filterHref } from '@/lib/catalog';
import { localName } from '@/lib/formatters';
import { Print } from './Print';

type Props = {
  title: string;
  /** Categories above this one. */
  parents?: Category[];
  /** Up to two photos, tucked into the paper's torn edge. */
  images?: ProductImage[];
  children?: React.ReactNode;
};

export function ListingHeader({ title, parents = [], images = [], children }: Props) {
  const t = useTranslations('Products');
  const locale = useLocale();
  const [front, back] = images;

  return (
    <header className="overflow-hidden bg-kraft torn-edge">
      <div className="relative page flex min-h-44 flex-col justify-end pt-12 pb-4 sm:min-h-64 lg:min-h-80 lg:pb-6">
        {back && (
          <Print
            src={back.url}
            sizes="14rem"
            eager
            className="absolute end-44 top-16 hidden w-52 -rotate-5 lg:block rtl:rotate-5"
          />
        )}
        {front && (
          <Print
            src={front.url}
            sizes="16rem"
            eager
            className="absolute end-[clamp(1.25rem,4vw,3rem)] top-8 w-28 rotate-3 sm:top-10 sm:w-48 lg:w-60 rtl:-rotate-3"
          />
        )}
        <div className="relative max-w-[60%]">
          {parents.length > 0 && (
            <nav aria-label={t('breadcrumb')} className="mb-1">
              <ol className="flex gap-2">
                {parents.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={filterHref({ category: c.slug })}
                      className="note underline decoration-foil decoration-1 underline-offset-4"
                    >
                      {localName(c, locale)}
                    </Link>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          <h1 className="text-5xl leading-[1.05] break-words sm:text-6xl lg:text-8xl rtl:leading-[1.35]">
            {title}
          </h1>
          {children}
        </div>
      </div>
    </header>
  );
}
