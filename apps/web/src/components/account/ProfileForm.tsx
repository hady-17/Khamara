'use client';

import { useState } from 'react';
import { updateProfileSchema, type Profile } from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { useFormErrors } from '@/hooks/useFormErrors';
import { updateProfile } from '@/lib/account';
import { fieldText } from '@/lib/forms';

export function ProfileForm({ user }: { user: Profile }) {
  const t = useTranslations('Account');
  const tForms = useTranslations('Forms');
  const { check, clearOnInput, field } = useFormErrors();
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setStatus('idle');
    const input = check(
      updateProfileSchema,
      {
        fullName: fieldText(form, 'fullName'),
        // The API can change a phone number but not clear it.
        phone: fieldText(form, 'phone') || (user.phone ? '' : undefined),
      },
      form,
    );
    if (!input) return;
    setStatus('saving');
    try {
      await updateProfile(input);
      setStatus('saved');
    } catch {
      setStatus('failed');
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      onChange={() => status === 'saved' && setStatus('idle')}
      noValidate
      onInput={clearOnInput}
      className="space-y-5"
    >
      <div>
        <p className="font-medium">{t('email')}</p>
        <p>
          <bdi>{user.email}</bdi>
        </p>
      </div>
      <Input
        {...field('fullName')}
        label={t('fullName')}
        defaultValue={user.fullName}
        autoComplete="name"
        maxLength={120}
        required
      />
      <Input
        {...field('phone')}
        label={t('phone')}
        hint={t('phoneHint')}
        defaultValue={user.phone ?? ''}
        type="tel"
        dir="ltr"
        autoComplete="tel"
      />
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={status === 'saving'}>
          {status === 'saving' ? tForms('saving') : tForms('save')}
        </Button>
        <p role="status" className="font-medium">
          {status === 'saved' && tForms('saved')}
          {status === 'failed' && <span className="text-burgundy">{tForms('failed')}</span>}
        </p>
      </div>
    </form>
  );
}
