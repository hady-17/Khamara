'use client';

import { useState } from 'react';
import { createAddressSchema, type Address } from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { AddressFields } from '@/components/checkout/AddressFields';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { useFormErrors } from '@/hooks/useFormErrors';
import { saveAddress } from '@/lib/account';
import { fieldText } from '@/lib/forms';

type Props = {
  /** The address to change. Leave out to add one. */
  address?: Address;
  onSaved: () => void;
  onCancel: () => void;
};

export function AddressForm({ address, onSaved, onCancel }: Props) {
  const t = useTranslations('Addresses');
  const tForms = useTranslations('Forms');
  const { check, clearOnInput, field } = useFormErrors();
  const [status, setStatus] = useState<'idle' | 'saving' | 'failed'>('idle');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = check(
      createAddressSchema,
      {
        label: fieldText(form, 'label'),
        region: fieldText(form, 'region'),
        city: fieldText(form, 'city'),
        line1: fieldText(form, 'line1'),
        line2: fieldText(form, 'line2') || null,
        // The default can be moved to another address, not switched off.
        isDefault: address?.isDefault || fieldText(form, 'isDefault') === 'on',
      },
      form,
    );
    if (!input) return;
    setStatus('saving');
    try {
      await saveAddress(input, address?.id);
      onSaved();
    } catch {
      setStatus('failed');
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      noValidate
      onInput={clearOnInput}
      className="grid items-start gap-5 rounded-2xl border border-foil/30 bg-paper p-5 shadow-feature sm:grid-cols-2 sm:p-8"
    >
      <h3 className="text-2xl sm:col-span-2">{address ? t('editTitle') : t('newTitle')}</h3>
      <Input
        {...field('label')}
        label={t('label')}
        defaultValue={address?.label ?? t('defaultLabel')}
        maxLength={50}
        required
        className="sm:col-span-2"
      />
      <AddressFields initial={address} field={field} />
      {!address?.isDefault && (
        <label className="flex min-h-11 items-center gap-3 sm:col-span-2">
          <input type="checkbox" name="isDefault" className="size-5 accent-forest" />
          {t('makeDefault')}
        </label>
      )}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={status === 'saving'}>
          {status === 'saving' ? tForms('saving') : tForms('save')}
        </Button>
        <Button variant="outline" onClick={onCancel}>
          {tForms('cancel')}
        </Button>
        <p role="alert" className="font-medium text-burgundy">
          {status === 'failed' && tForms('failed')}
        </p>
      </div>
    </form>
  );
}
