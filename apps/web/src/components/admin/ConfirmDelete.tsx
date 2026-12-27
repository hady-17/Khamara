'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

type Props = {
  /** Says what it deletes, when the visible word alone doesn't. */
  label?: string;
  /** Reports its own failures. May just open another dialog, so it needn't be async. */
  onConfirm: () => Promise<void> | void;
};

/** A delete button that asks once more before doing it. */
export function ConfirmDelete({ label, onConfirm }: Props) {
  const t = useTranslations('Admin');
  const [step, setStep] = useState<'idle' | 'asking' | 'deleting'>('idle');
  const link = 'py-2 font-medium underline underline-offset-4 disabled:opacity-50';

  if (step === 'idle') {
    return (
      <button
        key="delete"
        type="button"
        aria-label={label}
        onClick={() => setStep('asking')}
        className={`${link} text-burgundy`}
      >
        {t('remove')}
      </button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-x-4">
      <span role="status">{t('confirm')}</span>
      {/* The safe choice gets the focus that the first button had. */}
      <button
        key="keep"
        type="button"
        autoFocus
        disabled={step === 'deleting'}
        onClick={() => setStep('idle')}
        className={link}
      >
        {t('keep')}
      </button>
      <button
        type="button"
        disabled={step === 'deleting'}
        onClick={() => {
          setStep('deleting');
          void Promise.resolve(onConfirm()).finally(() => setStep('idle'));
        }}
        className={`${link} text-burgundy`}
      >
        {t('remove')}
      </button>
    </span>
  );
}
