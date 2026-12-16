'use client';

import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';

export default function StoreError({ retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations('Errors');
  return (
    <div className="page py-28 text-center">
      <h1 className="text-4xl">{t('title')}</h1>
      <p className="mt-3 mb-8">{t('text')}</p>
      <Button onClick={() => retry()}>{t('retry')}</Button>
    </div>
  );
}
