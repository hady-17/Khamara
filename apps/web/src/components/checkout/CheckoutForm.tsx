'use client';

import { useState } from 'react';
import {
  guestCheckoutSchema,
  LEBANON_REGIONS,
  type Address,
  type Order,
  type Profile,
  type ShippingZone,
} from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { EmptyCart } from '@/components/cart/EmptyCart';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Field';
import { useUser } from '@/hooks/useAuth';
import { useFormErrors } from '@/hooks/useFormErrors';
import { useLoad } from '@/hooks/useLoad';
import { Link } from '@/i18n/navigation';
import { getAddresses, placeOrder, updateProfile } from '@/lib/account';
import { ApiRequestError, placeGuestOrder, USE_MOCK } from '@/lib/api';
import { fieldText } from '@/lib/forms';
import { cx } from '@/lib/utils';
import { subtotalOf, useCartStore } from '@/stores/cartStore';
import { AddressFields } from './AddressFields';
import { OrderConfirmation } from './OrderConfirmation';
import { OrderSummary } from './OrderSummary';

export function CheckoutForm({ zones }: { zones: ShippingZone[] }) {
  const t = useTranslations('Checkout');
  const user = useUser();
  const isEmpty = useCartStore((s) => s.lines.length === 0);
  const ready = useCartStore((s) => s.ready);
  const [order, setOrder] = useState<Order | null>(null);

  if (order) return <OrderConfirmation order={order} inAccount={!!user} />;
  if (user === undefined || !ready) return null; // the saved cart and session aren't known yet
  if (isEmpty) {
    return (
      <>
        {/* The page needs a heading even when there is nothing to check out. */}
        <h1 className="sr-only">{t('title')}</h1>
        <EmptyCart />
      </>
    );
  }
  return user ? (
    <MemberCheckout key={user.id} user={user} zones={zones} onPlaced={setOrder} />
  ) : (
    <CheckoutFields user={null} addresses={[]} zones={zones} onPlaced={setOrder} />
  );
}

type Props = { zones: ShippingZone[]; onPlaced: (order: Order) => void };

/** Waits for the saved addresses, so the form starts filled in. Without them it still works. */
function MemberCheckout({ user, ...props }: Props & { user: Profile }) {
  const { data, failed } = useLoad(getAddresses);
  if (!data && !failed) return null;
  return <CheckoutFields user={user} addresses={data ?? []} {...props} />;
}

function CheckoutFields({
  user,
  addresses,
  zones,
  onPlaced,
}: Props & { user: Profile | null; addresses: Address[] }) {
  const t = useTranslations('Checkout');
  const lines = useCartStore((s) => s.lines);
  const clearCart = useCartStore((s) => s.clear);
  const refreshCart = useCartStore((s) => s.refresh);
  const { check, clearOnInput, field, hasErrors } = useFormErrors();
  const [status, setStatus] = useState<'idle' | 'sending' | 'failed' | 'changed'>('idle');

  // The saved address the fields start from; undefined for a blank one.
  const [saved, setSaved] = useState(() => addresses.find((a) => a.isDefault) ?? addresses[0]);
  const [region, setRegion] = useState<string>(saved?.region ?? '');
  const zone = zones.find((z) => z.regions.some((r) => r === region));
  const served = LEBANON_REGIONS.filter((r) => zones.some((z) => z.regions.includes(r)));

  function choose(address: Address | undefined) {
    setSaved(address);
    setRegion(address?.region ?? '');
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const text = (name: string) => fieldText(form, name);
    const input = check(
      guestCheckoutSchema,
      {
        // A placeholder; replaced with the real server session ID before submit.
        sessionId: 'placeholder',
        shippingZoneId: zone?.id,
        contact: {
          fullName: text('fullName'),
          phone: text('phone'),
          email: text('email') || undefined,
        },
        address: {
          region: text('region'),
          city: text('city'),
          line1: text('line1'),
          line2: text('line2') || null,
        },
        notes: text('notes') || null,
      },
      form,
    );
    if (!input) {
      setStatus('idle');
      return;
    }

    setStatus('sending');
    try {
      // On mock data the order is made from these lines; on the server, from the server cart.
      const items = lines.map((l) => ({ variantId: l.variant.id, quantity: l.quantity }));
      const { contact, address, shippingZoneId, notes } = input;
      const expectedTotal = zone ? subtotalOf(lines) + zone.fee : undefined;
      let order: Order;
      if (user) {
        // Update the profile only when the user changed their name or phone.
        const { fullName, phone } = contact;
        if (fullName !== user.fullName || phone !== user.phone) {
          await updateProfile({ fullName, phone });
        }
        order = await placeOrder({ address, shippingZoneId, notes, contact, expectedTotal }, items);
      } else {
        const sessionId = USE_MOCK ? input.sessionId : useCartStore.getState().sessionId;
        if (!sessionId) throw new ApiRequestError(409, 'CART_EMPTY', 'The cart is empty');
        order = await placeGuestOrder({ ...input, sessionId, expectedTotal }, items);
      }
      onPlaced(order);
      clearCart();
      window.scrollTo({ top: 0 });
    } catch (error) {
      // Stock or a price moved while they were typing: show them the cart as it is now.
      const code = error instanceof ApiRequestError ? error.code : '';
      const changed = ['OUT_OF_STOCK', 'ITEM_UNAVAILABLE', 'TOTAL_CHANGED', 'CART_EMPTY'].includes(
        code,
      );
      if (changed) void refreshCart();
      setStatus(changed ? 'changed' : 'failed');
    }
  }

  const legend = 'mb-4 font-display text-2xl';
  const chip = (active: boolean) =>
    cx(
      'min-h-11 rounded-full border px-5',
      active ? 'border-forest bg-forest text-ivory' : 'border-espresso/40 hover:border-forest',
    );

  return (
    <>
      <h1 className="text-5xl lg:text-6xl rtl:leading-snug">{t('title')}</h1>
      {!user && (
        <p className="mt-3">
          {t('haveAccount')}{' '}
          <Link
            href="/auth/login?next=/checkout"
            className="font-medium text-foil-deep underline underline-offset-4"
          >
            {t('signIn')}
          </Link>
        </p>
      )}
      <form
        onSubmit={(event) => void submit(event)}
        noValidate
        onInput={clearOnInput}
        className="mt-8 grid items-start gap-x-16 gap-y-10 lg:grid-cols-[1fr_24rem]"
      >
        <div className="space-y-10">
          <fieldset className="grid items-start gap-5 sm:grid-cols-2">
            <legend className={legend}>{t('contact')}</legend>
            <Input
              {...field('fullName')}
              label={t('fullName')}
              defaultValue={user?.fullName}
              autoComplete="name"
              maxLength={120}
              required
              className={user ? undefined : 'sm:col-span-2'}
            />
            <Input
              {...field('phone')}
              label={t('phone')}
              hint={t('phoneHint')}
              defaultValue={user?.phone ?? ''}
              type="tel"
              dir="ltr"
              autoComplete="tel"
              required
            />
            {!user && (
              <Input
                {...field('email')}
                label={t('email')}
                type="email"
                dir="ltr"
                autoComplete="email"
              />
            )}
          </fieldset>

          <fieldset className="grid items-start gap-5 sm:grid-cols-2">
            <legend className={legend}>{t('address')}</legend>
            {addresses.length > 0 && (
              <div
                role="group"
                aria-label={t('savedAddresses')}
                className="flex flex-wrap gap-2.5 sm:col-span-2"
              >
                {addresses.map((address) => (
                  <button
                    key={address.id}
                    type="button"
                    aria-pressed={saved?.id === address.id}
                    onClick={() => choose(address)}
                    className={chip(saved?.id === address.id)}
                  >
                    {address.label}
                  </button>
                ))}
                <button
                  type="button"
                  aria-pressed={!saved}
                  onClick={() => choose(undefined)}
                  className={chip(!saved)}
                >
                  {t('newAddress')}
                </button>
              </div>
            )}
            <AddressFields
              key={saved?.id ?? 'new'}
              initial={saved}
              field={field}
              regions={served}
              onRegion={setRegion}
            />
            <Textarea
              {...field('notes')}
              label={t('notes')}
              maxLength={500}
              className="sm:col-span-2"
            />
          </fieldset>

          <section>
            <h2 className={legend}>{t('payment')}</h2>
            <div className="rounded-lg border border-forest bg-forest/5 p-4">
              <p className="font-medium">{t('cod')}</p>
              <p>{t('codText')}</p>
            </div>
          </section>
        </div>

        <aside className="drop-shadow-[0_26px_22px_rgb(59_38_24/0.16)] lg:sticky lg:top-28">
          <div className="bg-kraft px-6 pt-6 torn-edge sm:px-7">
            <OrderSummary lines={lines} zone={zone} />
            <p role="alert" className="mt-4 min-h-6 font-medium text-burgundy">
              {status === 'failed'
                ? t('failed')
                : status === 'changed'
                  ? t('cartChanged')
                  : hasErrors && t('errorSummary')}
            </p>
            <Button type="submit" disabled={status === 'sending'} className="mt-2 w-full">
              {status === 'sending' ? t('placing') : t('place')}
            </Button>
          </div>
        </aside>
      </form>
    </>
  );
}
