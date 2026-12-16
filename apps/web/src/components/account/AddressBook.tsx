'use client';

import { useState } from 'react';
import type { Address } from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { useLoad } from '@/hooks/useLoad';
import { deleteAddress, getAddresses } from '@/lib/account';
import { AddressForm } from './AddressForm';
import { EmptyState } from './EmptyState';
import { LoadState } from './LoadState';

export function AddressBook() {
  const t = useTranslations();
  const { data: addresses, failed, reload } = useLoad(getAddresses);
  // One form at a time: a new address, or the id of the one being changed.
  const [editing, setEditing] = useState<string | null>(null);

  const done = () => {
    setEditing(null);
    reload();
  };
  const form = { onSaved: done, onCancel: () => setEditing(null) };

  return (
    <div className="max-w-4xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-3xl">{t('Account.addresses')}</h2>
        {addresses && addresses.length > 0 && editing !== 'new' && (
          <Button variant="outline" onClick={() => setEditing('new')}>
            {t('Addresses.add')}
          </Button>
        )}
      </div>
      {editing === 'new' && (
        <div className="mb-6">
          <AddressForm {...form} />
        </div>
      )}
      {!addresses && <LoadState failed={failed} onRetry={reload} />}
      {addresses?.length === 0 && editing !== 'new' && (
        <EmptyState title={t('Addresses.emptyTitle')} text={t('Addresses.emptyText')}>
          <Button onClick={() => setEditing('new')}>{t('Addresses.add')}</Button>
        </EmptyState>
      )}
      <ul className="grid items-start gap-5 sm:grid-cols-2">
        {addresses?.map((address) =>
          editing === address.id ? (
            <li key={address.id} className="sm:col-span-2">
              <AddressForm address={address} {...form} />
            </li>
          ) : (
            <li key={address.id}>
              <AddressCard
                address={address}
                onEdit={() => setEditing(address.id)}
                onDeleted={reload}
              />
            </li>
          ),
        )}
      </ul>
    </div>
  );
}

type CardProps = { address: Address; onEdit: () => void; onDeleted: () => void };

function AddressCard({ address, onEdit, onDeleted }: CardProps) {
  const t = useTranslations('Addresses');
  const tForms = useTranslations('Forms');
  const tRegions = useTranslations('Regions');
  const [status, setStatus] = useState<'idle' | 'asking' | 'deleting' | 'failed'>('idle');
  const { label, line1, line2, city, region, isDefault } = address;
  const action = 'py-2 font-medium underline underline-offset-4';

  async function remove() {
    setStatus('deleting');
    try {
      await deleteAddress(address.id);
      onDeleted();
    } catch {
      setStatus('failed');
    }
  }

  return (
    <article className="rounded-2xl border border-foil/30 bg-paper p-5 shadow-rest sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xl">{label}</h3>
        {isDefault && (
          <span className="rounded-full bg-champagne px-3 py-0.5 text-sm font-medium">
            {t('isDefault')}
          </span>
        )}
      </div>
      <address className="mt-2 not-italic">
        {line1}
        {line2 && (
          <>
            <br />
            {line2}
          </>
        )}
        <br />
        {city}
        {city !== tRegions(region) && ` · ${tRegions(region)}`}
      </address>
      <div className="mt-3 flex flex-wrap items-center gap-x-5">
        {status === 'idle' || status === 'failed' ? (
          <>
            <button
              type="button"
              onClick={onEdit}
              aria-label={t('editNamed', { label })}
              className={action}
            >
              {t('edit')}
            </button>
            <button
              type="button"
              onClick={() => setStatus('asking')}
              aria-label={t('removeNamed', { label })}
              className={`${action} text-burgundy`}
            >
              {t('remove')}
            </button>
          </>
        ) : (
          <>
            <p role="status">{t('confirmRemove')}</p>
            <button
              type="button"
              key="keep"
              // Focus would otherwise be lost with the button that was just pressed.
              autoFocus
              disabled={status === 'deleting'}
              onClick={() => setStatus('idle')}
              className={action}
            >
              {t('keep')}
            </button>
            <button
              type="button"
              disabled={status === 'deleting'}
              onClick={() => void remove()}
              className={`${action} text-burgundy`}
            >
              {t('remove')}
            </button>
          </>
        )}
      </div>
      <p role="alert" className="font-medium text-burgundy">
        {status === 'failed' && tForms('failed')}
      </p>
    </article>
  );
}
