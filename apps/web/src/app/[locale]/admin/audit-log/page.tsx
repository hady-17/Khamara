import { setRequestLocale } from 'next-intl/server';
import { AuditLog } from '@/components/admin/AuditLog';
import { resolveLocale } from '@/i18n/locale';
import { firstValue, type SearchParams } from '@/lib/catalog';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SearchParams> };

export default async function Page({ params, searchParams }: Props) {
  setRequestLocale(resolveLocale((await params).locale));
  const { entity, admin, from, to, page } = await searchParams;
  return (
    <AuditLog
      params={{
        entity: firstValue(entity),
        admin: firstValue(admin),
        from: firstValue(from),
        to: firstValue(to),
        page: firstValue(page),
      }}
    />
  );
}
