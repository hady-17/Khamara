'use client';

import { useState } from 'react';
import { pinSchema } from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { isPinError, USE_MOCK } from '@/lib/api';

type Props = {
  title: string;
  description?: string;
  /** Called with the entered PIN. Throw to show "wrong PIN" error. */
  onConfirm: (pin: string) => Promise<void>;
  onClose: () => void;
};

/** Modal overlay that prompts for the admin PIN before a sensitive action. */
export function PinDialog({ title, description, onConfirm, onClose }: Props) {
  const t = useTranslations('Admin.pin');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const result = pinSchema.safeParse(pin);
    if (!result.success) {
      setError(t('invalid'));
      return;
    }
    setWorking(true);
    try {
      await onConfirm(result.data);
    } catch (err) {
      setError(isPinError(err) && err.code !== 'INVALID_PIN' ? err.message : t('wrong'));
      setWorking(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal
      aria-labelledby="pin-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/40 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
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
          <Input
            name="pin"
            label={t('label')}
            type="password"
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            autoFocus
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
    </div>
  );
}
