'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { pinSchema } from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Field';
import { isPinError, USE_MOCK } from '@/lib/api';

/** The same limits the API checks. */
const MIN_REASON = 3;
const MAX_REASON = 500;

type Props = {
  title: string;
  description?: string;
  /** Also asks why, and passes it on. For changes that go in the audit log with a reason. */
  askReason?: boolean;
  /** Called with the entered PIN (and the reason). Throw to show "wrong PIN" error. */
  onConfirm: (pin: string, reason: string) => Promise<void>;
  onClose: () => void;
};

/** Modal overlay that prompts for the admin PIN before a sensitive action. */
export function PinDialog({ title, description, askReason, onConfirm, onClose }: Props) {
  const t = useTranslations('Admin.pin');
  const [pin, setPin] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const result = pinSchema.safeParse(pin);
    if (!result.success) {
      setError(t('invalid'));
      return;
    }
    const why = reason.trim();
    if (askReason && (why.length < MIN_REASON || why.length > MAX_REASON)) {
      setError(t('reasonInvalid'));
      return;
    }
    setWorking(true);
    try {
      await onConfirm(result.data, why);
    } catch (err) {
      setError(isPinError(err) && err.code !== 'INVALID_PIN' ? err.message : t('wrong'));
      setWorking(false);
    }
  }

  // The dialog is opened from inside forms (their submit handler asks for the PIN), and a form
  // can't sit inside another. So it renders in <body>. React still sends events from a portal up
  // to the component that rendered it, so submit, input and change stop here: otherwise typing
  // the PIN would also run the outer form's handlers.
  return createPortal(
    <div
      role="dialog"
      aria-modal
      aria-labelledby="pin-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/40 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onSubmit={(e) => e.stopPropagation()}
      onInput={(e) => e.stopPropagation()}
      onChange={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-sm space-y-4 rounded-2xl bg-ivory p-6 shadow-feature">
        <h2 id="pin-title" className="text-xl font-medium">
          {title}
        </h2>
        {description && <p className="text-espresso/80">{description}</p>}
        {USE_MOCK && (
          <p className="rounded-lg bg-champagne/60 px-3 py-2 text-sm text-espresso/70">
            {t('mockHint')}
          </p>
        )}
        <form onSubmit={(e) => void submit(e)} className="space-y-4">
          {askReason && (
            <Textarea
              name="reason"
              label={t('reasonLabel')}
              hint={t('reasonHint')}
              rows={3}
              maxLength={MAX_REASON}
              autoFocus
              required
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError('');
              }}
            />
          )}
          <Input
            name="pin"
            label={t('label')}
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            autoFocus={!askReason}
            required
            value={pin}
            onChange={(e) => {
              setPin(e.target.value);
              setError('');
            }}
          />
          {error && (
            <p role="alert" className="font-medium text-burgundy">
              {error}
            </p>
          )}
          <div className="flex gap-3">
            <Button type="submit" disabled={working}>
              {working ? t('working') : t('confirm')}
            </Button>
            <Button type="button" variant="outline" onClick={onClose} disabled={working}>
              {t('cancel')}
            </Button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
