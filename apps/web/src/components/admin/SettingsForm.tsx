'use client';

import { useState } from 'react';
import { LOCALES, updateSettingsSchema, type StoreSettings } from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { LoadState } from '@/components/account/LoadState';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Field';
import { useCan } from '@/hooks/useAuth';
import { useFormErrors } from '@/hooks/useFormErrors';
import { useLoad } from '@/hooks/useLoad';
import { getSettings, updateSettings } from '@/lib/admin';
import { fieldText, parseCount } from '@/lib/forms';
import { AdminPage, Sheet } from './AdminPage';

export function SettingsForm() {
  const t = useTranslations('Admin');
  const { data: settings, failed, reload } = useLoad(getSettings);

  return (
    <AdminPage title={t('nav.settings')} permission="settings:read">
      <div className="max-w-3xl">
        {settings ? (
          <Sheet>
            <Form settings={settings} />
          </Sheet>
        ) : (
          <LoadState failed={failed} onRetry={reload} />
        )}
      </div>
    </AdminPage>
  );
}

function Form({ settings }: { settings: StoreSettings }) {
  const t = useTranslations('Admin.settings');
  const tForms = useTranslations('Forms');
  const tAdmin = useTranslations('Admin');
  const canWrite = useCan()('settings:write');
  const { check, clearOnInput, field } = useFormErrors();
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = check(
      updateSettingsSchema,
      {
        storeName: fieldText(form, 'storeName'),
        cartHoldMinutes: parseCount(fieldText(form, 'cartHoldMinutes')),
        loyaltyPointsPerUsd: parseCount(fieldText(form, 'loyaltyPointsPerUsd')),
        defaultLocale: fieldText(form, 'defaultLocale'),
      },
      form,
    );
    if (!input) return setStatus('idle');
    setStatus('saving');
    try {
      await updateSettings(input);
      setStatus('saved');
    } catch {
      setStatus('failed');
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      noValidate
      onInput={(event) => {
        clearOnInput(event);
        if (status === 'saved') setStatus('idle');
      }}
      className="space-y-6"
    >
      <fieldset disabled={!canWrite} className="grid items-start gap-5 sm:grid-cols-2">
        <Input
          {...field('storeName')}
          label={t('storeName')}
          defaultValue={settings.storeName}
          maxLength={100}
          required
          className="sm:col-span-2"
        />
        <Input
          {...field('cartHoldMinutes')}
          label={t('cartHold')}
          hint={t('cartHoldHint')}
          defaultValue={String(settings.cartHoldMinutes)}
          inputMode="numeric"
          dir="ltr"
          required
        />
        <Input
          {...field('loyaltyPointsPerUsd')}
          label={t('points')}
          hint={t('pointsHint')}
          defaultValue={String(settings.loyaltyPointsPerUsd)}
          inputMode="numeric"
          dir="ltr"
          required
        />
        <Select
          {...field('defaultLocale')}
          label={t('language')}
          hint={t('languageHint')}
          defaultValue={settings.defaultLocale}
        >
          {LOCALES.map((locale) => (
            <option key={locale} value={locale} lang={locale}>
              {t(`languages.${locale}`)}
            </option>
          ))}
        </Select>
      </fieldset>
      {canWrite && (
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={status === 'saving'}>
            {status === 'saving' ? tForms('saving') : tForms('save')}
          </Button>
          <p role="status" className="font-medium">
            {status === 'saved' && tForms('saved')}
            {status === 'failed' && <span className="text-burgundy">{tAdmin('failed')}</span>}
          </p>
        </div>
      )}
    </form>
  );
}
