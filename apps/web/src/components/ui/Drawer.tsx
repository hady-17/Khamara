'use client';

import { useEffect, useId, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/utils';
import { CloseIcon } from './icons';

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Edge it slides in from: `end` is right in English, left in Arabic. */
  side?: 'start' | 'end';
  /** Lines the heading with satin. */
  satin?: boolean;
  children: React.ReactNode;
};

/** Slide-in panel. A native modal <dialog>, so focus trapping and Esc come from the browser. */
export function Drawer({ open, onClose, title, side = 'end', satin = false, children }: Props) {
  const t = useTranslations('Nav');
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      data-side={side}
      aria-labelledby={titleId}
      onClose={onClose}
      // Only a click on the backdrop lands on the dialog element itself.
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className={cx(
        'drawer my-0 h-dvh max-h-none w-[min(27rem,100vw)] max-w-none bg-ivory text-espresso',
        side === 'end' ? 'ms-auto me-0' : 'ms-0 me-auto',
      )}
    >
      <div className="flex h-full flex-col">
        <header
          className={cx(
            'flex items-center justify-between border-b py-4 ps-6 pe-3',
            satin ? 'border-foil text-ivory bg-satin' : 'border-foil/40',
          )}
        >
          <h2 id={titleId} className="text-2xl">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className={cx(
              'rounded-full p-3',
              satin
                ? 'hover:bg-ivory/15 focus-visible:-outline-offset-4 focus-visible:outline-foil-light'
                : 'hover:bg-champagne/60',
            )}
          >
            <CloseIcon />
            <span className="sr-only">{t('close')}</span>
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
