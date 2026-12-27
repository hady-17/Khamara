'use client';

import { useCallback, useState } from 'react';
import { inventoryListQuerySchema, updateInventorySchema, type InventoryItem } from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { EmptyState } from '@/components/account/EmptyState';
import { LoadState } from '@/components/account/LoadState';
import { Pagination } from '@/components/product/Pagination';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Field';
import { useCan } from '@/hooks/useAuth';
import { useFormErrors } from '@/hooks/useFormErrors';
import { useLoad } from '@/hooks/useLoad';
import { listInventory, updateInventory } from '@/lib/admin';
import { ApiRequestError } from '@/lib/api';
import { LOW_STOCK } from '@/lib/catalog';
import { localName } from '@/lib/formatters';
import { fieldText, parseCount } from '@/lib/forms';
import { cx } from '@/lib/utils';
import { colorLabel, sizeLabel } from '@/lib/variants';
import { AdminPage } from './AdminPage';
import { AdminTable, cellClass } from './AdminTable';
import { listHref, ListSearch, ListTabs, type ListParams } from './ListTools';
import { usePinGate } from './usePinGate';

export function InventoryList({ params }: { params: ListParams }) {
  const t = useTranslations('Admin');
  return (
    <AdminPage title={t('nav.inventory')} permission="inventory:read">
      <div className="mb-6 space-y-4">
        <ListSearch params={params} label={t('inventory.searchLabel')} />
        <ListTabs
          params={params}
          name="show"
          label={t('nav.inventory')}
          tabs={[
            { value: undefined, label: t('all') },
            { value: 'low', label: t('inventory.low') },
            { value: 'out', label: t('inventory.soldOut') },
          ]}
        />
      </div>
      <Results params={params} />
    </AdminPage>
  );
}

const MAX_AVAILABLE: Record<string, number> = { low: LOW_STOCK, out: 0 };

function Results({ params }: { params: ListParams }) {
  const t = useTranslations('Admin.inventory');
  const tAdmin = useTranslations('Admin');
  const locale = useLocale();
  const canWrite = useCan()('inventory:write');
  const { q, show, page } = params;
  const load = useCallback(() => {
    const maxAvailable = show ? MAX_AVAILABLE[show] : undefined;
    const parsed = inventoryListQuerySchema.safeParse({ q, page, maxAvailable });
    return listInventory(parsed.data ?? inventoryListQuerySchema.parse({}));
  }, [q, show, page]);
  const { data: result, failed, reload } = useLoad(load);
  const [editing, setEditing] = useState<string | null>(null);

  if (!result || failed) return <LoadState failed={failed} onRetry={reload} />;
  if (result.data.length === 0) return <EmptyState title={t('emptyTitle')} text={t('emptyText')} />;

  return (
    <>
      <AdminTable
        label={tAdmin('nav.inventory')}
        columns={[
          { key: 'item', label: t('item') },
          { key: 'shelf', label: t('shelf'), end: true, wide: true },
          { key: 'held', label: t('held'), end: true, wide: true },
          { key: 'left', label: t('left'), end: true },
          { key: 'change', label: tAdmin('actions'), end: true, srOnly: true },
        ]}
      >
        {result.data.map((item) => {
          const name = localName(item.product, locale);
          const details = `${colorLabel(item.color, locale)} · ${sizeLabel(item.size, locale)}`;
          const isOpen = editing === item.variantId;
          return [
            <tr key={item.variantId} className={cx(isOpen && 'border-b-0! bg-champagne/30')}>
              <th scope="row" className={cx(cellClass(), 'text-start font-normal')}>
                <span className="font-medium">{name}</span>
                <span className="block">
                  {details}
                  {!item.isActive && <span className="ms-2 text-espresso/75">({t('hidden')})</span>}
                </span>
              </th>
              <td className={cellClass({ end: true, wide: true })}>{item.quantity}</td>
              <td className={cellClass({ end: true, wide: true })}>{item.reservedQuantity}</td>
              <td className={cellClass({ end: true })}>
                <span
                  className={cx(
                    'text-lg',
                    item.availableQuantity <= LOW_STOCK && 'font-bold text-burgundy',
                  )}
                >
                  {item.availableQuantity}
                </span>
              </td>
              <td className={cellClass({ end: true })}>
                {canWrite && (
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-label={t('changeNamed', { name: `${name}, ${details}` })}
                    onClick={() => setEditing(isOpen ? null : item.variantId)}
                    className="py-2 font-medium underline underline-offset-4"
                  >
                    {t('change')}
                  </button>
                )}
              </td>
            </tr>,
            isOpen && (
              <tr key={`${item.variantId}-form`} className="bg-champagne/30">
                <td colSpan={5} className="px-5 pb-6">
                  <StockForm
                    item={item}
                    onCancel={() => setEditing(null)}
                    onSaved={() => {
                      setEditing(null);
                      reload();
                    }}
                  />
                </td>
              </tr>
            ),
          ];
        })}
      </AdminTable>
      <Pagination
        meta={result.meta}
        hrefFor={(n) => listHref('/admin/inventory', params, { page: String(n) })}
      />
    </>
  );
}

type StockFormProps = { item: InventoryItem; onSaved: () => void; onCancel: () => void };

function StockForm({ item, onSaved, onCancel }: StockFormProps) {
  const t = useTranslations('Admin.inventory');
  const tAdmin = useTranslations('Admin');
  const tForms = useTranslations('Forms');
  const { check, clearOnInput, field } = useFormErrors();
  const [mode, setMode] = useState<'add' | 'take' | 'count'>('add');
  const [status, setStatus] = useState<'idle' | 'failed' | 'held'>('idle');
  // Changing a stock count needs the admin's PIN. Anything but a wrong PIN closes the dialog.
  const { ask, dialog } = usePinGate(
    (error) =>
      setStatus(error instanceof ApiRequestError && error.status === 409 ? 'held' : 'failed'),
    onSaved,
  );
  // The API takes a change or a new total. The field is named after the one it sends.
  const name = mode === 'count' ? 'quantity' : 'adjustment';

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const amount = parseCount(fieldText(form, name));
    const input = check(
      updateInventorySchema,
      {
        [name]: mode === 'take' ? -amount : amount,
        reason: fieldText(form, 'reason') || undefined,
      },
      form,
    );
    setStatus('idle');
    if (!input) return;
    ask({
      title: t('pinTitle'),
      description: t('pinText'),
      run: async (pin) => {
        await updateInventory(item.variantId, input, pin);
      },
    });
  }

  return (
    <form onSubmit={submit} noValidate onInput={clearOnInput}>
      <div className="grid items-start gap-5 sm:grid-cols-[12rem_8rem_1fr]">
        <Select
          name="mode"
          label={t('mode')}
          value={mode}
          onChange={(event) => setMode(event.target.value as typeof mode)}
          autoFocus
        >
          <option value="add">{t('add')}</option>
          <option value="take">{t('take')}</option>
          <option value="count">{t('count')}</option>
        </Select>
        <Input
          {...field(name)}
          key={name}
          label={t('amount')}
          defaultValue={mode === 'count' ? String(item.quantity) : undefined}
          inputMode="numeric"
          dir="ltr"
          required
        />
        <Input name="reason" label={t('reason')} maxLength={200} />
      </div>
      <p role="alert" className="mt-3 font-medium text-burgundy empty:hidden">
        {status === 'held' && t('held_error')}
        {status === 'failed' && tAdmin('failed')}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button type="submit">{tForms('save')}</Button>
        <Button variant="outline" onClick={onCancel}>
          {tForms('cancel')}
        </Button>
      </div>
      {dialog}
    </form>
  );
}
