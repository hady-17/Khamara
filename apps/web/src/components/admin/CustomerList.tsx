'use client';

import { useCallback, useState } from 'react';
import { useTranslations } from 'next-intl';
import { EmptyState } from '@/components/account/EmptyState';
import { LoadState } from '@/components/account/LoadState';
import { useLoad } from '@/hooks/useLoad';
import { listCustomers, type CustomerSummary } from '@/lib/admin';
import { formatMoney } from '@/lib/formatters';
import { Link } from '@/i18n/navigation';
import { AdminPage } from './AdminPage';

type SortKey = 'fullName' | 'orderCount' | 'totalSpent' | 'pointsBalance';

export function CustomerList({ q: initialQ }: { q?: string }) {
  const t = useTranslations('Admin.customers');
  const [q, setQ] = useState(initialQ ?? '');
  const [sort, setSort] = useState<SortKey>('fullName');
  const [asc, setAsc] = useState(true);

  const load = useCallback(() => listCustomers(q || undefined), [q]);
  const { data, failed, reload } = useLoad(load);

  function toggleSort(key: SortKey) {
    if (sort === key) setAsc((a) => !a);
    else {
      setSort(key);
      setAsc(key === 'fullName');
    }
  }

  const rows = [...(data ?? [])].sort((a, b) => {
    const av = a[sort],
      bv = b[sort];
    const cmp = typeof av === 'string' ? av.localeCompare(bv as string) : av - (bv as number);
    return asc ? cmp : -cmp;
  });

  const th = (key: SortKey, label: string) => (
    <th
      scope="col"
      className="cursor-pointer px-3 py-3 text-start font-medium select-none hover:text-foil"
      onClick={() => toggleSort(key)}
    >
      {label} {sort === key && <span aria-hidden>{asc ? '↑' : '↓'}</span>}
    </th>
  );

  return (
    <AdminPage title={t('title')} permission="customers:read">
      <div className="mb-6">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('searchLabel')}
          className="w-full max-w-sm rounded-xl border border-foil/40 bg-paper px-4 py-2.5 text-base placeholder:text-espresso/50 focus:outline-2 focus:outline-forest"
          aria-label={t('searchLabel')}
        />
      </div>

      {!data && !failed && <LoadState failed={false} onRetry={reload} />}
      {failed && <LoadState failed onRetry={reload} />}

      {data && rows.length === 0 && <EmptyState title={t('emptyTitle')} text={t('emptyText')} />}

      {data && rows.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-foil/30 bg-paper shadow-rest">
          <table className="w-full text-sm">
            <thead className="border-b border-foil/30 bg-champagne/40 text-xs tracking-wide text-espresso/70 uppercase">
              <tr>
                {th('fullName', t('name'))}
                <th scope="col" className="px-3 py-3 text-start font-medium">
                  {t('email')}
                </th>
                <th scope="col" className="px-3 py-3 text-start font-medium">
                  {t('phone')}
                </th>
                {th('orderCount', t('orders'))}
                {th('totalSpent', t('spent'))}
                {th('pointsBalance', t('points'))}
              </tr>
            </thead>
            <tbody className="divide-y divide-foil/20">
              {rows.map((c) => (
                <CustomerRow key={c.id} customer={c} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminPage>
  );
}

function CustomerRow({ customer: c }: { customer: CustomerSummary }) {
  return (
    <tr className="transition-colors hover:bg-champagne/20">
      <td className="px-3 py-3">
        <Link
          href={`/admin/customers/${c.id}`}
          className="font-medium underline underline-offset-4"
        >
          {c.fullName}
        </Link>
      </td>
      <td className="px-3 py-3 text-espresso/80">
        <bdi dir="ltr">{c.email}</bdi>
      </td>
      <td className="px-3 py-3 text-espresso/80">
        {c.phone ? <bdi dir="ltr">{c.phone}</bdi> : '—'}
      </td>
      <td className="px-3 py-3 text-center">
        <bdi dir="ltr">{c.orderCount}</bdi>
      </td>
      <td className="px-3 py-3">
        <bdi dir="ltr">{formatMoney(c.totalSpent)}</bdi>
      </td>
      <td className="px-3 py-3 text-center">
        <bdi dir="ltr">{c.pointsBalance}</bdi>
      </td>
    </tr>
  );
}
