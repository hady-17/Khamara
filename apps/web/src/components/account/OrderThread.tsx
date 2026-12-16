import type { OrderStatus } from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/utils';

const STEPS = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'] as const;

/**
 * Order progress as a thread: sewn up to the current step, then only a dashed
 * guide. Cancelled and returned orders have no progress to show.
 */
export function OrderThread({ status }: { status: OrderStatus }) {
  const t = useTranslations('Orders');
  const current = STEPS.findIndex((step) => step === status);
  if (current === -1) return null;

  return (
    <ol aria-label={t('progress')} className="flex">
      {STEPS.map((step, index) => {
        const done = index <= current;
        return (
          <li
            key={step}
            aria-current={index === current ? 'step' : undefined}
            className={cx(
              'relative flex-1 px-0.5 pt-7 text-center text-sm leading-tight sm:text-base',
              index === current ? 'font-medium' : !done && 'text-espresso/75',
              // The stretch of thread leading here from the step before
              index > 0 &&
                'before:absolute before:end-1/2 before:top-2 before:w-full before:border-t-2',
              index > 0 &&
                (done ? 'before:border-foil' : 'before:border-dashed before:border-espresso/30'),
              'after:absolute after:start-1/2 after:top-[0.1875rem] after:z-1 after:-ms-1.5 after:size-3 after:rotate-45 after:rounded-[2px] after:border-2',
              done ? 'after:border-foil after:bg-foil' : 'after:border-espresso/40 after:bg-ivory',
            )}
          >
            {t(`status.${step}`)}
            {done && index < current && <span className="sr-only">, {t('done')}</span>}
          </li>
        );
      })}
    </ol>
  );
}
