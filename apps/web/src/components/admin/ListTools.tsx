'use client';

import { useTranslations } from 'next-intl';
import { SearchIcon } from '@/components/ui/icons';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { cx } from '@/lib/utils';

export type ListParams = Record<string, string | undefined>;

/** Address of a list with some of its settings changed. Always goes back to page 1. */
export function listHref(path: string, params: ListParams, change: ListParams = {}): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...params, page: undefined, ...change })) {
    if (value) query.set(key, value);
  }
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}

/** Search box for an admin list. Emptying it shows everything again. */
export function ListSearch({ params, label }: { params: ListParams; label: string }) {
  const t = useTranslations('Admin');
  const router = useRouter();
  const pathname = usePathname();
  return (
    <form
      role="search"
      key={params.q}
      onSubmit={(event) => {
        event.preventDefault();
        const q = new FormData(event.currentTarget).get('q');
        router.push(listHref(pathname, params, { q: typeof q === 'string' ? q.trim() : '' }));
      }}
      className="flex w-full max-w-sm items-center rounded-full border border-espresso/35 bg-paper ps-5 pe-1 focus-within:border-forest"
    >
      <input
        type="search"
        name="q"
        defaultValue={params.q}
        maxLength={100}
        aria-label={label}
        placeholder={label}
        className="min-h-11 w-full min-w-0 bg-transparent outline-none placeholder:text-espresso/70"
      />
      <button type="submit" className="rounded-full p-2.5">
        <SearchIcon className="size-5" />
        <span className="sr-only">{t('search')}</span>
      </button>
    </form>
  );
}

type Tab = { value: string | undefined; label: string };

/** One-of-many filter as links, so every view of a list has its own address. */
export function ListTabs({
  params,
  name,
  tabs,
  label,
}: {
  params: ListParams;
  name: string;
  tabs: Tab[];
  label: string;
}) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="-mx-5 overflow-x-auto px-5 sm:-mx-8 sm:px-8 lg:mx-0 lg:px-0">
      <ul className="flex gap-x-6 border-b border-foil/50">
        {tabs.map(({ value, label: text }) => {
          const active = params[name] === value;
          return (
            <li key={text}>
              <Link
                href={listHref(pathname, params, { [name]: value })}
                aria-current={active ? 'true' : undefined}
                className={cx(
                  '-mb-px block border-b-2 py-2.5 whitespace-nowrap focus-visible:-outline-offset-2',
                  active ? 'border-foil-deep font-medium' : 'border-transparent hover:border-foil',
                )}
              >
                {text}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
