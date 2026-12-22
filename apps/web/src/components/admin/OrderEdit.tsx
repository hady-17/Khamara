'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { deleteOrderItem, updateOrderItemQty, type AdminOrder } from '@/lib/admin';
import { ApiRequestError } from '@/lib/api';
import { localName } from '@/lib/formatters';
import { colorLabel, sizeLabel } from '@/lib/variants';
import { PinDialog } from './PinDialog';
import { Price } from '../ui/Price';

type Props = { order: AdminOrder; onChange: (order: AdminOrder) => void };

type PendingAction =
  | { kind: 'delete'; itemId: string; name: string }
  | { kind: 'qty'; itemId: string; quantity: number };

/** Inline editor for order items — available on PENDING and CONFIRMED orders only. */
export function OrderEdit({ order, onChange }: Props) {
  const t = useTranslations('Admin.orders');
  const locale = useLocale();
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [error, setError] = useState('');
  const [localQty, setLocalQty] = useState<Record<string, number>>({});

  const qty = (itemId: string, original: number) => localQty[itemId] ?? original;

  async function onPinConfirm(pin: string) {
    if (!pending) return;
    setError('');
    try {
      if (pending.kind === 'delete') {
        onChange(await deleteOrderItem(order.id, pending.itemId, pin));
      } else {
        onChange(await updateOrderItemQty(order.id, pending.itemId, pending.quantity, pin));
      }
      setPending(null);
    } catch (err) {
      const isWrongPin = err instanceof ApiRequestError && err.status === 401;
      if (isWrongPin) throw err; // let PinDialog show "wrong PIN"
      setError(err instanceof ApiRequestError ? err.message : t('closed'));
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-espresso/70">{t('editHint')}</p>
      {error && (
        <p role="alert" className="font-medium text-burgundy">
          {error}
        </p>
      )}
      <ul className="space-y-4">
        {order.items.map((item) => {
          const piece = item.productSnapshot;
          const currentQty = qty(item.id, item.quantity);
          return (
            <li key={item.id} className="flex gap-4 rounded-xl border border-foil/20 p-3">
              <div className="relative aspect-[5/7] w-14 shrink-0 overflow-hidden rounded-lg bg-champagne">
                {piece.imageUrl && (
                  <Image src={piece.imageUrl} alt="" fill sizes="56px" className="object-cover" />
                )}
              </div>
              <div className="min-w-0 grow">
                <p className="leading-tight font-medium">{localName(piece, locale)}</p>
                <p className="text-sm text-espresso/70">
                  {colorLabel(piece.color, locale)} · {sizeLabel(piece.size, locale)}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  {/* Quantity stepper */}
                  <div className="flex items-center gap-1 rounded-lg border border-foil/40 px-1">
                    <button
                      type="button"
                      className="px-2 py-1 text-lg leading-none disabled:opacity-40"
                      disabled={currentQty <= 1}
                      onClick={() =>
                        setLocalQty((p) => ({ ...p, [item.id]: Math.max(1, currentQty - 1) }))
                      }
                    >
                      −
                    </button>
                    <span className="min-w-[2ch] text-center">
                      <bdi dir="ltr">{currentQty}</bdi>
                    </span>
                    <button
                      type="button"
                      className="px-2 py-1 text-lg leading-none"
                      onClick={() => setLocalQty((p) => ({ ...p, [item.id]: currentQty + 1 }))}
                    >
                      +
                    </button>
                  </div>
                  {currentQty !== item.quantity && (
                    <Button
                      variant="outline"
                      onClick={() =>
                        setPending({ kind: 'qty', itemId: item.id, quantity: currentQty })
                      }
                    >
                      {t('saveQty')}
                    </Button>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <Price amount={item.unitPrice * currentQty} />
                <button
                  type="button"
                  className="text-sm text-burgundy underline underline-offset-4"
                  onClick={() =>
                    setPending({ kind: 'delete', itemId: item.id, name: localName(piece, locale) })
                  }
                >
                  {t('deleteItem')}
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {pending && (
        <PinDialog
          title={pending.kind === 'delete' ? t('deleteItemTitle') : t('saveQty')}
          description={pending.kind === 'delete' ? t('deleteItemText') : undefined}
          onConfirm={onPinConfirm}
          onClose={() => setPending(null)}
        />
      )}
    </div>
  );
}
