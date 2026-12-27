'use client';

import { useState } from 'react';
import {
  createShippingZoneSchema,
  LEBANON_REGIONS,
  updateShippingZoneSchema,
  type AdminShippingZone,
} from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { EmptyState } from '@/components/account/EmptyState';
import { LoadState } from '@/components/account/LoadState';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { useCan } from '@/hooks/useAuth';
import { useFormErrors } from '@/hooks/useFormErrors';
import { useLoad } from '@/hooks/useLoad';
import {
  createShippingZone,
  deleteShippingZone,
  getShippingZones,
  updateShippingZone,
} from '@/lib/admin';
import { ApiRequestError } from '@/lib/api';
import { formatMoney, localName } from '@/lib/formatters';
import { fieldText, parseCount, parsePrice, priceText } from '@/lib/forms';
import { AdminPage, Sheet } from './AdminPage';
import { ConfirmDelete } from './ConfirmDelete';

/** What the API says when it refuses to switch off or remove a zone. */
const refusal = (error: unknown) =>
  error instanceof ApiRequestError && (error.code === 'LAST_ZONE' || error.code === 'ZONE_IN_USE')
    ? error.code
    : null;

export function ShippingManager() {
  const t = useTranslations('Admin');
  const tRegions = useTranslations('Regions');
  const locale = useLocale();
  const canWrite = useCan()('shipping:write');
  const { data: zones, failed, reload } = useLoad(getShippingZones);
  // One form at a time: a new zone, or the one being changed.
  const [editing, setEditing] = useState<AdminShippingZone | 'new' | null>(null);
  const [problem, setProblem] = useState<{ id: string; text: string } | null>(null);

  async function run(zone: AdminShippingZone, action: () => Promise<void>) {
    setProblem(null);
    try {
      await action();
      reload();
    } catch (error) {
      const code = refusal(error);
      setProblem({
        id: zone.id,
        text:
          code === 'LAST_ZONE' ? t('shipping.lastZone') : code ? t('shipping.inUse') : t('failed'),
      });
    }
  }

  const form = zones && editing && (
    <ZoneForm
      key={editing === 'new' ? 'new' : editing.id}
      zone={editing === 'new' ? undefined : editing}
      onCancel={() => setEditing(null)}
      onSaved={() => {
        setEditing(null);
        reload();
      }}
    />
  );

  return (
    <AdminPage
      title={t('nav.shipping')}
      permission="shipping:read"
      action={
        canWrite &&
        editing !== 'new' && <Button onClick={() => setEditing('new')}>{t('shipping.add')}</Button>
      }
    >
      <div className="max-w-4xl space-y-7">
        {editing === 'new' && <Sheet title={t('shipping.newTitle')}>{form}</Sheet>}
        {!zones ? (
          <LoadState failed={failed} onRetry={reload} />
        ) : zones.length === 0 ? (
          <EmptyState title={t('shipping.emptyTitle')} text={t('shipping.emptyText')} />
        ) : (
          <Sheet>
            <ul>
              {zones.map((zone) => {
                const name = localName(zone, locale);
                if (editing !== 'new' && editing?.id === zone.id) {
                  return (
                    <li key={zone.id} className="border-b border-foil/30 py-4 last:border-b-0">
                      {form}
                    </li>
                  );
                }
                return (
                  <li key={zone.id} className="border-b border-foil/30 py-4 last:border-b-0">
                    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
                      <div className={zone.isActive ? undefined : 'opacity-70'}>
                        <p className="font-display text-2xl">
                          {name}
                          {!zone.isActive && (
                            <span className="ms-3 align-middle font-sans text-base text-burgundy">
                              {t('shipping.off')}
                            </span>
                          )}
                        </p>
                        <p className="mt-1 text-espresso/80">
                          {zone.regions.map((region) => tRegions(region)).join(' · ')}
                        </p>
                        <p className="mt-1">
                          <bdi>{formatMoney(zone.fee)}</bdi>
                          <span aria-hidden="true"> · </span>
                          {t('shipping.days', { count: zone.estDays })}
                        </p>
                      </div>
                      {canWrite && (
                        <div className="flex flex-wrap items-center gap-x-5">
                          <button
                            type="button"
                            aria-label={t('shipping.editNamed', { name })}
                            onClick={() => setEditing(zone)}
                            className="py-2 font-medium underline underline-offset-4"
                          >
                            {t('edit')}
                          </button>
                          <button
                            type="button"
                            aria-label={
                              zone.isActive
                                ? t('shipping.switchOffNamed', { name })
                                : t('shipping.switchOnNamed', { name })
                            }
                            onClick={() =>
                              void run(zone, () =>
                                updateShippingZone(zone.id, { isActive: !zone.isActive }),
                              )
                            }
                            className="py-2 font-medium underline underline-offset-4"
                          >
                            {zone.isActive ? t('shipping.switchOff') : t('shipping.switchOn')}
                          </button>
                          <ConfirmDelete
                            label={t('shipping.removeNamed', { name })}
                            onConfirm={() => run(zone, () => deleteShippingZone(zone.id))}
                          />
                        </div>
                      )}
                    </div>
                    {problem?.id === zone.id && (
                      <p role="alert" className="pt-2 font-medium text-burgundy">
                        {problem.text}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </Sheet>
        )}
      </div>
    </AdminPage>
  );
}

type FormProps = {
  /** The zone to change. Leave out to add one. */
  zone?: AdminShippingZone;
  onSaved: () => void;
  onCancel: () => void;
};

function ZoneForm({ zone, onSaved, onCancel }: FormProps) {
  const t = useTranslations('Admin');
  const tForms = useTranslations('Forms');
  const tRegions = useTranslations('Regions');
  const { check, clearOnInput, field } = useFormErrors();
  const [status, setStatus] = useState<'idle' | 'saving' | 'failed' | 'lastZone'>('idle');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const base = {
      nameEn: fieldText(form, 'nameEn'),
      nameAr: fieldText(form, 'nameAr'),
      regions: new FormData(form).getAll('regions'),
      fee: parsePrice(fieldText(form, 'fee')),
      estDays: parseCount(fieldText(form, 'estDays')),
    };
    setStatus('saving');
    try {
      if (zone) {
        const input = check(
          updateShippingZoneSchema,
          {
            ...base,
            isActive: new FormData(form).has('isActive'),
            sortOrder: parseCount(fieldText(form, 'sortOrder')),
          },
          form,
        );
        if (!input) return setStatus('idle');
        await updateShippingZone(zone.id, input);
      } else {
        const input = check(createShippingZoneSchema, base, form);
        if (!input) return setStatus('idle');
        await createShippingZone(input);
      }
      onSaved();
    } catch (error) {
      setStatus(refusal(error) === 'LAST_ZONE' ? 'lastZone' : 'failed');
    }
  }

  const regionsError = field('regions').error;

  return (
    <form
      onSubmit={(event) => void submit(event)}
      noValidate
      onInput={clearOnInput}
      className="grid items-start gap-5 sm:grid-cols-2"
    >
      <Input
        {...field('nameEn')}
        label={t('products.nameEn')}
        defaultValue={zone?.nameEn}
        dir="ltr"
        lang="en"
        maxLength={100}
        autoFocus
        required
      />
      <Input
        {...field('nameAr')}
        label={t('products.nameAr')}
        defaultValue={zone?.nameAr}
        dir="rtl"
        lang="ar"
        maxLength={100}
        required
      />
      <Input
        {...field('fee')}
        label={t('shipping.fee')}
        hint={t('shipping.feeHint')}
        defaultValue={zone ? priceText(zone.fee) : ''}
        inputMode="decimal"
        dir="ltr"
        required
      />
      <Input
        {...field('estDays')}
        label={t('shipping.estDays')}
        hint={t('shipping.estDaysHint')}
        defaultValue={String(zone?.estDays ?? 2)}
        inputMode="numeric"
        dir="ltr"
        required
      />
      <fieldset
        className="sm:col-span-2"
        aria-describedby={regionsError ? 'regions-error' : undefined}
      >
        <legend className="mb-1.5 font-medium">{t('shipping.regions')}</legend>
        <div className="grid gap-x-6 sm:grid-cols-2">
          {LEBANON_REGIONS.map((region) => (
            <label key={region} className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                name="regions"
                value={region}
                defaultChecked={zone?.regions.includes(region)}
                aria-invalid={regionsError ? true : undefined}
                className="size-5 accent-forest"
              />
              {tRegions(region)}
            </label>
          ))}
        </div>
        {regionsError && (
          <p id="regions-error" className="mt-1.5 text-sm font-medium text-burgundy">
            {regionsError}
          </p>
        )}
      </fieldset>
      {zone && (
        <Input
          {...field('sortOrder')}
          label={t('shipping.order')}
          hint={t('shipping.orderHint')}
          defaultValue={String(zone.sortOrder)}
          inputMode="numeric"
          dir="ltr"
          required
        />
      )}
      {zone && (
        <label className="flex min-h-11 w-fit items-center gap-3 text-lg sm:col-span-2">
          <input
            type="checkbox"
            name="isActive"
            defaultChecked={zone.isActive}
            className="size-5 accent-forest"
          />
          {t('shipping.deliverHere')}
        </label>
      )}
      <p role="alert" className="font-medium text-burgundy empty:hidden sm:col-span-2">
        {status === 'lastZone' && t('shipping.lastZone')}
        {status === 'failed' && t('failed')}
      </p>
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <Button type="submit" disabled={status === 'saving'}>
          {status === 'saving' ? tForms('saving') : tForms('save')}
        </Button>
        <Button variant="outline" onClick={onCancel}>
          {tForms('cancel')}
        </Button>
      </div>
    </form>
  );
}
