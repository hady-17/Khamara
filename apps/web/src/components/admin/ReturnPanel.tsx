'use client';

import { useCallback, useState } from 'react';
import { type Return } from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Field';
import { useLoad } from '@/hooks/useLoad';
import { createReturn, listReturns, updateReturn, type AdminOrder } from '@/lib/admin';
import { ApiRequestError, isPinError } from '@/lib/api';
import { localName } from '@/lib/formatters';
import { fieldText } from '@/lib/forms';
import { PinDialog } from './PinDialog';

type Props = { order: AdminOrder };

/** Shows existing returns and lets the admin log new ones. Available on DELIVERED orders. */
export function ReturnPanel({ order }: Props) {
  const t = useTranslations('Admin.orders');
  const load = useCallback(() => listReturns(order.id), [order.id]);
  const { data: returns, reload } = useLoad(load);
  const [adding, setAdding] = useState(false);

  const list = returns ?? [];

  return (
    <div className="space-y-5">
      {list.length === 0 && !adding && <p className="text-espresso/70">{t('returnNone')}</p>}

      {list.map((ret) => (
        <ReturnRow key={ret.id} ret={ret} order={order} onUpdate={reload} />
      ))}

      {adding ? (
        <LogReturnForm
          order={order}
          onDone={() => {
            setAdding(false);
            reload();
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <Button variant="outline" onClick={() => setAdding(true)}>
          {t('returnLog')}
        </Button>
      )}
    </div>
  );
}

// ---------- One return row ----------

function ReturnRow({
  ret,
  order,
  onUpdate,
}: {
  ret: Return;
  order: AdminOrder;
  onUpdate: () => void;
}) {
  const t = useTranslations('Admin.orders');
  const locale = useLocale();
  const [pinFor, setPinFor] = useState<'approve' | 'refund' | null>(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [error, setError] = useState('');

  const item = order.items.find((i) => i.id === ret.orderItemId);
  const name = item ? localName(item.productSnapshot, locale) : ret.orderItemId;

  async function move(toStatus: Exclude<Return['status'], 'REQUESTED'>, pin?: string) {
    setError('');
    try {
      await updateReturn(ret.id, {
        status: toStatus,
        pin,
        refundAmount:
          toStatus === 'REFUNDED' ? Math.round(parseFloat(refundAmount) * 100) : undefined,
      });
      setPinFor(null);
      onUpdate();
    } catch (err) {
      if (isPinError(err)) throw err; // the PIN dialog shows it
      setPinFor(null);
      setError(err instanceof ApiRequestError ? err.message : 'Error');
    }
  }

  return (
    <div className="space-y-2 rounded-xl border border-foil/30 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-medium">{name}</p>
          <p className="text-sm text-espresso/70">
            <bdi dir="ltr">× {ret.quantity}</bdi> · {t(`returnStatus.${ret.status}`)}
          </p>
          <p className="text-sm text-espresso/70">{ret.reason}</p>
        </div>
        {ret.refundAmount != null && (
          <p className="text-sm font-medium">
            <bdi dir="ltr">${(ret.refundAmount / 100).toFixed(2)}</bdi>
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm font-medium text-burgundy">
          {error}
        </p>
      )}

      {ret.status === 'REQUESTED' && (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setPinFor('approve')}>
            {t('returnApprove')}
          </Button>
          <Button variant="danger" onClick={() => void move('REJECTED')}>
            {t('returnReject')}
          </Button>
        </div>
      )}

      {ret.status === 'APPROVED' && (
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-32">
            <Input
              name="refundAmount"
              label={t('returnAmount')}
              type="number"
              min="0"
              step="0.01"
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
            />
          </div>
          <Button variant="outline" onClick={() => setPinFor('refund')}>
            {t('returnRefund')}
          </Button>
        </div>
      )}

      {pinFor && (
        <PinDialog
          title={pinFor === 'approve' ? t('returnApprove') : t('returnRefund')}
          onConfirm={(pin) => move(pinFor === 'approve' ? 'APPROVED' : 'REFUNDED', pin)}
          onClose={() => setPinFor(null)}
        />
      )}
    </div>
  );
}

// ---------- Log return form ----------

function LogReturnForm({
  order,
  onDone,
  onCancel,
}: {
  order: AdminOrder;
  onDone: () => void;
  onCancel: () => void;
}) {
  const t = useTranslations('Admin.orders');
  const tPin = useTranslations('Admin.pin');
  const locale = useLocale();
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const orderItemId = fieldText(form, 'orderItemId');
    const quantity = parseInt(fieldText(form, 'quantity'), 10);
    const reason = fieldText(form, 'reason');
    if (!orderItemId || !reason || !quantity || quantity < 1) return;
    setWorking(true);
    setError('');
    try {
      await createReturn({ orderId: order.id, orderItemId, quantity, reason });
      onDone();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Error');
      setWorking(false);
    }
  }

  return (
    <form
      onSubmit={(e) => void submit(e)}
      className="space-y-4 rounded-xl border border-foil/30 p-4"
    >
      <h3 className="font-medium">{t('returnLog')}</h3>
      <Select name="orderItemId" label={t('returnItemLabel')} required>
        <option value="" />
        {order.items.map((item) => (
          <option key={item.id} value={item.id}>
            {localName(item.productSnapshot, locale)} × {item.quantity}
          </option>
        ))}
      </Select>
      <Input
        name="quantity"
        label={t('returnQty')}
        type="number"
        min="1"
        required
        defaultValue="1"
      />
      <Textarea name="reason" label={t('returnReason')} required maxLength={500} />
      {error && (
        <p role="alert" className="font-medium text-burgundy">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <Button type="submit" disabled={working}>
          {t('returnSubmit')}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          {tPin('cancel')}
        </Button>
      </div>
    </form>
  );
}
