'use client';

import { useState } from 'react';
import { LEBANON_REGIONS, type Address, type LebanonRegion } from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { Input, Select } from '@/components/ui/Field';
import type { useFormErrors } from '@/hooks/useFormErrors';

type Props = {
  /** Filled in to start with. Use a `key` to swap in a different address. */
  initial?: Address;
  field: ReturnType<typeof useFormErrors>['field'];
  /** Governorates to offer. All of them by default. */
  regions?: LebanonRegion[];
  onRegion?: (region: string) => void;
};

/** The address inputs shared by checkout and the address book. */
export function AddressFields({ initial, field, regions = [...LEBANON_REGIONS], onRegion }: Props) {
  const t = useTranslations('Checkout');
  const tRegions = useTranslations('Regions');
  const [region, setRegion] = useState<string>(initial?.region ?? '');

  return (
    <>
      <Select
        {...field('region')}
        label={t('region')}
        value={region}
        onChange={(event) => {
          setRegion(event.target.value);
          onRegion?.(event.target.value);
        }}
        required
      >
        <option value="" disabled>
          {t('chooseRegion')}
        </option>
        {regions.map((r) => (
          <option key={r} value={r}>
            {tRegions(r)}
          </option>
        ))}
      </Select>
      <Input
        {...field('city')}
        label={t('city')}
        defaultValue={initial?.city}
        autoComplete="address-level2"
        maxLength={100}
        required
      />
      <Input
        {...field('line1')}
        label={t('line1')}
        defaultValue={initial?.line1}
        autoComplete="address-line1"
        maxLength={200}
        required
        className="sm:col-span-2"
      />
      <Input
        {...field('line2')}
        label={t('line2')}
        defaultValue={initial?.line2 ?? ''}
        autoComplete="address-line2"
        maxLength={200}
        className="sm:col-span-2"
      />
    </>
  );
}
