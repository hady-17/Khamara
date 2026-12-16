import Form from 'next/form';
import { useLocale, useTranslations } from 'next-intl';
import { SearchIcon } from '@/components/ui/icons';
import { getPathname } from '@/i18n/navigation';
import { cx } from '@/lib/utils';

type Props = { defaultValue?: string; onSubmit?: () => void; className?: string };

export function SearchForm({ defaultValue, onSubmit, className }: Props) {
  const t = useTranslations('Search');
  const locale = useLocale();
  return (
    <Form
      action={getPathname({ href: '/products', locale })}
      onSubmit={onSubmit}
      role="search"
      className={cx(
        'flex items-center border-b border-espresso/40 focus-within:border-forest',
        className,
      )}
    >
      <input
        type="search"
        name="q"
        required
        maxLength={100}
        defaultValue={defaultValue}
        aria-label={t('label')}
        placeholder={t('placeholder')}
        className="min-h-11 w-full min-w-0 bg-transparent px-1 outline-none placeholder:text-espresso/70"
      />
      <button type="submit" className="p-2.5">
        <SearchIcon className="size-5" />
        <span className="sr-only">{t('submit')}</span>
      </button>
    </Form>
  );
}
