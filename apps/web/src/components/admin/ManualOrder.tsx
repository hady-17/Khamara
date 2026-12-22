'use client';

import { useState } from 'react';
import {
  LEBANON_REGIONS,
  type AdminProductSummary,
  type LebanonRegion,
  type Locale,
} from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Field';
import { useRouter } from '@/i18n/navigation';
import {
  adminCreateOrder,
  listCustomers,
  type CustomerSummary,
  type ManualOrderInput,
} from '@/lib/admin';
import { ApiRequestError } from '@/lib/api';
import { localName } from '@/lib/formatters';
import { fieldText } from '@/lib/forms';
import { AdminPage, Sheet } from './AdminPage';

// Shipping zones: keyed by region, resolved from mock data at runtime.
// We import shippingZones lazily to avoid circular imports.

type LineItem = {
  variantId: string;
  quantity: number;
  name: string;
  sku: string;
  imageUrl: string | null;
  unitPrice: number;
};

/** Full-page form to create an order manually from the admin. */
export function ManualOrder() {
  const t = useTranslations('Admin.orders');
  const tAdmin = useTranslations('Admin');
  const locale = useLocale();
  const router = useRouter();

  const [customerType, setCustomerType] = useState<'guest' | 'account'>('guest');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerSummary | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerResults, setCustomerResults] = useState<CustomerSummary[]>([]);
  const [region, setRegion] = useState<LebanonRegion | ''>('');
  const [shippingZones, setShippingZones] = useState<
    { id: string; nameEn: string; nameAr: string; fee: number }[]
  >([]);
  const [zoneId, setZoneId] = useState('');
  const [lines, setLines] = useState<LineItem[]>([]);
  const [showProductPicker, setShowProductPicker] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');

  async function searchCustomers(q: string) {
    setCustomerSearch(q);
    if (q.length < 2) {
      setCustomerResults([]);
      return;
    }
    const results = await listCustomers(q);
    setCustomerResults(results);
  }

  async function onRegionChange(r: LebanonRegion) {
    setRegion(r);
    setZoneId('');
    // Load shipping zones for this region
    const { shippingZones: zones } = await import('@/mocks/shipping');
    const matching = zones.filter((z) => z.regions.includes(r));
    setShippingZones(matching);
    if (matching.length === 1) setZoneId(matching[0]!.id);
  }

  function removeLine(variantId: string) {
    setLines((ls) => ls.filter((l) => l.variantId !== variantId));
  }

  function updateQty(variantId: string, quantity: number) {
    setLines((ls) => ls.map((l) => (l.variantId === variantId ? { ...l, quantity } : l)));
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!lines.length) {
      setError('No pieces');
      return;
    }
    if (!zoneId) {
      setError(t('manualNoZone'));
      return;
    }

    const form = e.currentTarget;
    const addressRegion = region as LebanonRegion;
    const city = fieldText(form, 'city');
    const line1 = fieldText(form, 'line1');
    const notes = fieldText(form, 'notes') || undefined;

    const input: ManualOrderInput = {
      address: { region: addressRegion, city, line1 },
      shippingZoneId: zoneId,
      items: lines.map(({ variantId, quantity }) => ({ variantId, quantity })),
      notes,
    };

    if (customerType === 'account' && selectedCustomer) {
      input.customerId = selectedCustomer.id;
    } else {
      const fullName = fieldText(form, 'fullName');
      const phone = fieldText(form, 'phone');
      const email = fieldText(form, 'email') || undefined;
      input.guest = { fullName, phone, email };
    }

    setWorking(true);
    setError('');
    try {
      const order = await adminCreateOrder(input);
      router.push(`/admin/orders/${order.id}`);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Error creating order');
      setWorking(false);
    }
  }

  return (
    <AdminPage
      title={t('newTitle')}
      permission="orders:write"
      back={{ href: '/admin/orders', label: tAdmin('nav.orders') }}
    >
      <form onSubmit={(e) => void submit(e)} className="space-y-7">
        {/* Customer */}
        <Sheet title={t('manualCustomer')}>
          <div className="space-y-4">
            <div className="flex gap-4">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="customerType"
                  value="guest"
                  checked={customerType === 'guest'}
                  onChange={() => {
                    setCustomerType('guest');
                    setSelectedCustomer(null);
                  }}
                />
                {t('manualGuest')}
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="customerType"
                  value="account"
                  checked={customerType === 'account'}
                  onChange={() => setCustomerType('account')}
                />
                {t('manualAccount')}
              </label>
            </div>

            {customerType === 'account' ? (
              <div className="space-y-3">
                <Input
                  name="customerSearch"
                  label={t('manualSearchCustomer')}
                  value={customerSearch}
                  onChange={(e) => void searchCustomers(e.target.value)}
                  autoComplete="off"
                />
                {customerResults.length > 0 && (
                  <ul className="divide-y divide-foil/20 rounded-xl border border-foil/30">
                    {customerResults.map((c) => (
                      <li key={c.id}>
                        <button
                          type="button"
                          className="w-full px-4 py-3 text-start hover:bg-champagne/40"
                          onClick={() => {
                            setSelectedCustomer(c);
                            setCustomerSearch(c.fullName);
                            setCustomerResults([]);
                          }}
                        >
                          <span className="font-medium">{c.fullName}</span>
                          <span className="ms-2 text-sm text-espresso/70">{c.email}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {selectedCustomer && (
                  <p className="text-sm text-espresso/80">
                    {selectedCustomer.fullName} · {selectedCustomer.email}
                  </p>
                )}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <Input name="fullName" label={t('manualName')} required />
                <Input name="phone" label={t('manualPhone')} required inputMode="tel" />
                <Input name="email" label={t('manualEmail')} type="email" />
              </div>
            )}
          </div>
        </Sheet>

        {/* Address & zone */}
        <Sheet title={tAdmin('nav.orders')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              name="region"
              label={t('manualRegion')}
              required
              value={region}
              onChange={(e) => void onRegionChange(e.target.value as LebanonRegion)}
            >
              <option value="" />
              {LEBANON_REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
            <Input name="city" label={t('manualCity')} required />
            <div className="sm:col-span-2">
              <Input name="line1" label={t('manualLine1')} required />
            </div>
            <div className="sm:col-span-2">
              {region && shippingZones.length === 0 ? (
                <p className="font-medium text-burgundy">{t('manualNoZone')}</p>
              ) : (
                <Select
                  name="zone"
                  label={t('manualZone')}
                  required
                  value={zoneId}
                  onChange={(e) => setZoneId(e.target.value)}
                >
                  <option value="" />
                  {shippingZones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {locale === 'ar' ? z.nameAr : z.nameEn}
                    </option>
                  ))}
                </Select>
              )}
            </div>
            <div className="sm:col-span-2">
              <Textarea name="notes" label={t('manualNotes')} maxLength={500} />
            </div>
          </div>
        </Sheet>

        {/* Pieces */}
        <Sheet title={t('manualPieces')}>
          <div className="space-y-4">
            {lines.map((line) => (
              <div key={line.variantId} className="flex items-center gap-3">
                <div className="relative aspect-[5/7] w-12 shrink-0 overflow-hidden rounded-lg bg-champagne">
                  {line.imageUrl && (
                    <Image src={line.imageUrl} alt="" fill sizes="48px" className="object-cover" />
                  )}
                </div>
                <div className="grow">
                  <p className="text-sm font-medium">{line.name}</p>
                  <p className="text-xs text-espresso/70">
                    <bdi dir="ltr">{line.sku}</bdi>
                  </p>
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-foil/40 px-1">
                  <button
                    type="button"
                    className="px-2 py-1 text-lg leading-none disabled:opacity-40"
                    disabled={line.quantity <= 1}
                    onClick={() => updateQty(line.variantId, Math.max(1, line.quantity - 1))}
                  >
                    −
                  </button>
                  <span className="min-w-[2ch] text-center">
                    <bdi dir="ltr">{line.quantity}</bdi>
                  </span>
                  <button
                    type="button"
                    className="px-2 py-1 text-lg leading-none"
                    onClick={() => updateQty(line.variantId, line.quantity + 1)}
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  className="text-sm text-burgundy underline underline-offset-4"
                  onClick={() => removeLine(line.variantId)}
                >
                  {t('manualRemove')}
                </button>
              </div>
            ))}

            {showProductPicker ? (
              <ProductPicker
                locale={locale}
                existingVariants={lines.map((l) => l.variantId)}
                onAdd={(line) => {
                  setLines((ls) => [...ls.filter((l) => l.variantId !== line.variantId), line]);
                  setShowProductPicker(false);
                }}
                onClose={() => setShowProductPicker(false)}
              />
            ) : (
              <Button type="button" variant="outline" onClick={() => setShowProductPicker(true)}>
                {t('manualAddPiece')}
              </Button>
            )}
          </div>
        </Sheet>

        {error && (
          <p role="alert" className="font-medium text-burgundy">
            {error}
          </p>
        )}
        <Button type="submit" disabled={working}>
          {working ? tAdmin('orders.working') : t('manualCreate')}
        </Button>
      </form>
    </AdminPage>
  );
}

// ---------- Inline product picker ----------

type PickerProps = {
  locale: Locale;
  existingVariants: string[];
  onAdd: (line: LineItem) => void;
  onClose: () => void;
};

function ProductPicker({ locale, existingVariants, onAdd, onClose }: PickerProps) {
  const t = useTranslations('Admin.orders');
  const tAdmin = useTranslations('Admin');
  const [q, setQ] = useState('');
  const [products, setProducts] = useState<AdminProductSummary[]>([]);
  const [chosen, setChosen] = useState<string>('');
  const [variants, setVariants] = useState<
    { id: string; sku: string; color: string; size: string; priceOverride: number | null }[]
  >([]);
  const [variantId, setVariantId] = useState('');

  async function search(text: string) {
    setQ(text);
    if (text.length < 2) {
      setProducts([]);
      return;
    }
    const { listAdminProducts } = await import('@/lib/admin');
    const { data } = await listAdminProducts({ q: text, page: 1, pageSize: 8 });
    setProducts(data);
  }

  async function pickProduct(id: string) {
    setChosen(id);
    setVariantId('');
    const { getAdminProduct } = await import('@/lib/admin');
    const product = await getAdminProduct(id);
    setVariants(
      product.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        color: v.color,
        size: v.size,
        priceOverride: v.priceOverride ?? null,
      })),
    );
  }

  async function addVariant() {
    if (!variantId || !chosen) return;
    const { getAdminProduct } = await import('@/lib/admin');
    const product = await getAdminProduct(chosen);
    const variant = product.variants.find((v) => v.id === variantId);
    if (!variant) return;
    onAdd({
      variantId,
      quantity: 1,
      name: localName(product, locale),
      sku: variant.sku,
      imageUrl: product.images[0]?.url ?? null,
      unitPrice: variant.priceOverride ?? product.basePrice,
    });
  }

  return (
    <div className="space-y-4 rounded-xl border border-foil/30 p-4">
      <Input
        name="productSearch"
        label={t('manualAddPiece')}
        value={q}
        onChange={(e) => void search(e.target.value)}
        autoComplete="off"
        autoFocus
      />
      {products.length > 0 && !chosen && (
        <ul className="divide-y divide-foil/20 rounded-xl border border-foil/30">
          {products.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="w-full px-4 py-3 text-start hover:bg-champagne/40"
                onClick={() => void pickProduct(p.id)}
              >
                {localName(p, locale)}
              </button>
            </li>
          ))}
        </ul>
      )}
      {chosen && variants.length > 0 && (
        <Select
          name="variantId"
          label={t('manualVariant')}
          value={variantId}
          onChange={(e) => setVariantId(e.target.value)}
        >
          <option value="" />
          {variants
            .filter((v) => !existingVariants.includes(v.id))
            .map((v) => (
              <option key={v.id} value={v.id}>
                {v.color} · {v.size} — {v.sku}
              </option>
            ))}
        </Select>
      )}
      <div className="flex gap-3">
        <Button type="button" onClick={() => void addVariant()} disabled={!variantId}>
          {tAdmin('actions')}
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          {tAdmin('pin.cancel')}
        </Button>
      </div>
    </div>
  );
}
