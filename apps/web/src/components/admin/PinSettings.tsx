'use client';

import { useState } from 'react';
import { pinSchema } from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { setAdminPin } from '@/lib/admin';
import { ApiRequestError, isPinError, USE_MOCK } from '@/lib/api';
import { fieldText } from '@/lib/forms';
import { AdminPage, Sheet } from './AdminPage';

export function PinSettings() {
  const t = useTranslations('Admin.security');
  const tPin = useTranslations('Admin.pin');
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [error, setError] = useState('');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setStatus('idle');
    setError('');

    const pin = pinSchema.safeParse(fieldText(form, 'pin', true));
    const current = fieldText(form, 'currentPin', true);
    const currentPin = current ? pinSchema.safeParse(current) : null;
    if (!pin.success || (currentPin && !currentPin.success)) return setError(tPin('invalid'));
    if (pin.data !== fieldText(form, 'repeat', true)) return setError(t('mismatch'));

    setStatus('saving');
    try {
      await setAdminPin({ pin: pin.data, currentPin: currentPin?.data });
      form.reset();
      setStatus('saved');
    } catch (err) {
      setStatus('idle');
      if (isPinError(err)) setError(err.code === 'INVALID_PIN' ? tPin('wrong') : err.message);
      else setError(err instanceof ApiRequestError ? err.message : t('failed'));
    }
  }

  return (
    <AdminPage title={t('title')}>
      <Sheet title={t('pinTitle')} className="max-w-xl">
        <form onSubmit={(e) => void submit(e)} noValidate className="space-y-5">
          <p className="text-espresso/80">{t('pinHint')}</p>
          {USE_MOCK && <p className="text-sm text-espresso/70">{tPin('mockHint')}</p>}
          <Input
            name="currentPin"
            label={t('current')}
            hint={t('currentHint')}
            type="password"
            inputMode="numeric"
            dir="ltr"
            maxLength={6}
            autoComplete="off"
          />
          <Input
            name="pin"
            label={t('new')}
            type="password"
            inputMode="numeric"
            dir="ltr"
            maxLength={6}
            autoComplete="off"
            required
          />
          <Input
            name="repeat"
            label={t('confirm')}
            type="password"
            inputMode="numeric"
            dir="ltr"
            maxLength={6}
            autoComplete="off"
            required
          />
          {error && (
            <p role="alert" className="font-medium text-burgundy">
              {error}
            </p>
          )}
          {status === 'saved' && (
            <p role="status" className="font-medium text-forest">
              {t('saved')}
            </p>
          )}
          <Button type="submit" disabled={status === 'saving'}>
            {status === 'saving' ? t('saving') : t('save')}
          </Button>
        </form>
      </Sheet>
    </AdminPage>
  );
}
