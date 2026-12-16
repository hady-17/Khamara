'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';

/** Stands in for account data that's loading, or that couldn't be loaded. */
export function LoadState({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  const t = useTranslations('Forms');
  if (!failed)
    return <div aria-busy="true" className="h-48 animate-pulse rounded-2xl bg-champagne/60" />;
  return (
    <div role="alert" className="py-10 text-center">
      <p className="mb-5">{t('loadFailed')}</p>
      <Button variant="outline" onClick={onRetry}>
        {t('retry')}
      </Button>
    </div>
  );
}
