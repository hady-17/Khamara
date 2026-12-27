import { useTranslations } from 'next-intl';
import { EmptyState } from '@/components/account/EmptyState';
import { buttonClass } from '@/components/ui/Button';
import { Link } from '@/i18n/navigation';

export function NoAccess() {
  const t = useTranslations('Admin');
  return (
    <EmptyState as="h1" title={t('noAccessTitle')} text={t('noAccessText')}>
      <Link href="/" className={buttonClass()}>
        {t('viewStore')}
      </Link>
    </EmptyState>
  );
}
