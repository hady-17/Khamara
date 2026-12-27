'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { formatMoney, formatDay } from '@/lib/formatters';
import type { Dashboard } from '@/lib/admin';
import { cx } from '@/lib/utils';

type Day = Dashboard['days'][number];

/** Top of the scale: the next round number (1, 2, 2.5 or 5 × a power of ten) above the data. */
function scaleTop(cents: number): number {
  const dollars = Math.max(cents / 100, 1);
  const power = 10 ** Math.floor(Math.log10(dollars));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * power >= dollars) ?? 10;
  return step * power * 100;
}

/**
 * Sales per day as columns. Time runs the way the language reads, so in Arabic
 * today is on the left. The chart itself is hidden from screen readers, which
 * get the same numbers from the table underneath.
 */
export function SalesChart({ days }: { days: Day[] }) {
  const t = useTranslations('Admin.overview');
  const locale = useLocale();
  const [active, setActive] = useState<number | null>(null);

  const top = scaleTop(Math.max(...days.map((d) => d.sales)));
  const best = days.reduce((max, d, i) => (d.sales > (days[max]?.sales ?? 0) ? i : max), 0);
  const shown = active === null ? undefined : days[active];
  const ordersText = (count: number) => t('orders', { count, n: String(count) });
  // Dates under the columns. Each index once, and only those that exist, so a short run of
  // days (a new shop) doesn't repeat a label or leave an empty one.
  const labelled = [...new Set([0, 10, 20, days.length - 1])].filter(
    (i) => i >= 0 && i < days.length,
  );

  return (
    <figure>
      <figcaption className="sr-only">{t('chart')}</figcaption>
      <div aria-hidden="true" className="relative grid grid-cols-[auto_1fr] gap-x-3 pt-8">
        <div className="flex h-52 flex-col justify-between text-end text-sm text-espresso/75 tabular-nums">
          {[top, top / 2, 0].map((value) => (
            <span key={value} className="-my-2.5">
              <bdi dir="ltr">{formatMoney(value)}</bdi>
            </span>
          ))}
        </div>

        <div className="relative h-52" onPointerLeave={() => setActive(null)}>
          {[0, 50, 100].map((at) => (
            <div
              key={at}
              className={cx(
                'absolute inset-x-0 border-t',
                at === 100 ? 'border-espresso/40' : 'border-espresso/12',
              )}
              style={{ top: `${at}%` }}
            />
          ))}
          <div className="absolute inset-0 flex">
            {days.map((day, index) => (
              // The whole slot reacts, not just the column, so quiet days can be read too.
              <div
                key={day.date}
                onPointerEnter={() => setActive(index)}
                onPointerDown={() => setActive(index)}
                className="relative flex flex-1 items-end justify-center px-px"
              >
                <div
                  className={cx(
                    'w-full max-w-5 rounded-t-[4px] transition-colors',
                    active === null || active === index ? 'bg-[#1d7d55]' : 'bg-[#1d7d55]/45',
                  )}
                  style={{ height: `${(day.sales / top) * 100}%` }}
                />
                {index === best && day.sales > 0 && active === null && (
                  <span
                    className="absolute mb-1 text-sm font-medium whitespace-nowrap"
                    style={{ bottom: `${(day.sales / top) * 100}%` }}
                  >
                    <bdi dir="ltr">{formatMoney(day.sales)}</bdi>
                  </span>
                )}
              </div>
            ))}
          </div>
          {shown && active !== null && (
            <div
              className="pointer-events-none absolute -top-9 z-10 w-max rounded-lg bg-espresso px-3.5 py-2 text-ivory shadow-lift"
              // Follows the column, and is pulled back as it nears either end.
              style={{
                insetInlineStart: `${((active + 0.5) / days.length) * 100}%`,
                translate: `${(locale === 'ar' ? 1 : -1) * ((active + 0.5) / days.length) * 100}%`,
              }}
            >
              <strong className="me-2 text-lg font-medium">
                <bdi dir="ltr">{formatMoney(shown.sales)}</bdi>
              </strong>
              {formatDay(shown.date, locale)} · {ordersText(shown.orders)}
            </div>
          )}
        </div>

        <div className="col-start-2 mt-2 flex justify-between text-sm text-espresso/75">
          {labelled.map((index) => (
            <span key={index}>{formatDay(days[index]?.date ?? '', locale)}</span>
          ))}
        </div>
      </div>

      <details className="mt-4">
        <summary className="py-1.5 underline-offset-4 hover:underline">{t('table')}</summary>
        <div className="mt-2 max-h-72 overflow-y-auto">
          <table className="w-full max-w-md tabular-nums">
            <thead>
              <tr className="border-b border-foil [&>th]:py-2 [&>th]:text-start [&>th]:font-medium">
                <th scope="col">{t('day')}</th>
                <th scope="col">{t('amount')}</th>
                <th scope="col">{t('recentOrders')}</th>
              </tr>
            </thead>
            <tbody>
              {[...days].reverse().map((day) => (
                <tr key={day.date} className="border-b border-foil/30 [&>*]:py-2">
                  <th scope="row" className="text-start font-normal">
                    {formatDay(day.date, locale)}
                  </th>
                  <td>
                    <bdi dir="ltr">{formatMoney(day.sales)}</bdi>
                  </td>
                  <td>{day.orders}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
