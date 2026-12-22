'use client';

import { useState } from 'react';
import { adminTransitions, cancelOrderSchema, isCancellable } from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Field';
import { useCan } from '@/hooks/useAuth';
import { useFormErrors } from '@/hooks/useFormErrors';
import { cancelOrder, updateOrderStatus, type AdminOrder } from '@/lib/admin';
import { ApiRequestError } from '@/lib/api';
import { fieldText } from '@/lib/forms';

type Props = { order: AdminOrder; onChange: (order: AdminOrder) => void };

/** The next step for an order, and cancelling it. Only offers what the order's status allows. */
export function OrderActions({ order, onChange }: Props) {
  const t = useTranslations('Admin');
  const can = useCan();
  const { check, clearOnInput, field } = useFormErrors();
  const [cancelling, setCancelling] = useState(false);
  const [status, setStatus] = useState<'idle' | 'working' | 'failed' | 'changed'>('idle');

  const next = adminTransitions(order.status).find((to) => to !== 'CANCELLED');
  const working = status === 'working';

  async function run(change: () => Promise<AdminOrder>) {
    setStatus('working');
    try {
      onChange(await change());
      setCancelling(false);
      setStatus('idle');
    } catch (error) {
      // 409: someone else moved the order first.
      const isStale = error instanceof ApiRequestError && error.status === 409;
      setStatus(isStale ? 'changed' : 'failed');
    }
  }

  if (order.cancelReason)
    return <p>{t('orders.cancelledBecause', { reason: order.cancelReason })}</p>;
  if (!can('orders:write')) return null;
  if (!next && !isCancellable(order.status)) return <p>{t('orders.closed')}</p>;

  const problem = (
    <p role="alert" className="font-medium text-burgundy empty:hidden">
      {status === 'failed' && t('failed')}
      {status === 'changed' && t('orders.changed')}
    </p>
  );

  if (cancelling) {
    return (
      <form
        noValidate
        onInput={clearOnInput}
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const input = check(cancelOrderSchema, { reason: fieldText(form, 'reason') }, form);
          if (input) void run(() => cancelOrder(order.id, input));
        }}
        className="space-y-4"
      >
        <h3 className="text-xl">{t('orders.cancelTitle')}</h3>
        <Textarea
          {...field('reason')}
          label={t('orders.reason')}
          hint={t('orders.reasonHint')}
          maxLength={500}
          autoFocus
          required
        />
        {problem}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" variant="danger" disabled={working}>
            {working ? t('orders.working') : t('orders.cancel')}
          </Button>
          <Button
            variant="outline"
            disabled={working}
            onClick={() => {
              setCancelling(false);
              setStatus('idle');
            }}
          >
            {t('orders.keepOrder')}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form
      // A fresh, empty note after each step
      key={order.status}
      onSubmit={(event) => {
        event.preventDefault();
        const note = fieldText(event.currentTarget, 'note') || undefined;
        if (next && next !== 'RETURNED') {
          void run(() => updateOrderStatus(order.id, { status: next, note }));
        }
      }}
      className="space-y-4"
    >
      <Input name="note" label={t('orders.note')} maxLength={500} />
      {problem}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {next && next in NEXT_LABEL && (
          <Button type="submit" disabled={working}>
            {working ? t('orders.working') : t(`orders.next.${next as NextStatus}`)}
          </Button>
        )}
        {isCancellable(order.status) && (
          <button
            type="button"
            onClick={() => setCancelling(true)}
            className="py-2 font-medium text-burgundy underline underline-offset-4"
          >
            {t('orders.cancel')}
          </button>
        )}
      </div>
    </form>
  );
}

const NEXT_LABEL = { CONFIRMED: true, PROCESSING: true, SHIPPED: true, DELIVERED: true };
type NextStatus = keyof typeof NEXT_LABEL;
