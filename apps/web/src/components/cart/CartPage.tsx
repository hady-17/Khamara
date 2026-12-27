'use client';

import { useTranslations } from 'next-intl';
import { FabricBackdrop } from '@/components/three/FabricBackdrop';
import { useHydrated } from '@/hooks/useHydrated';
import { Link } from '@/i18n/navigation';
import { useCartStore } from '@/stores/cartStore';
import { CartTicket } from './CartTicket';
import { EmptyCart } from './EmptyCart';
import { HangingPiece } from './HangingPiece';

/** The cart as a wardrobe: chosen pieces hang from a gold rail in front of satin. */
export function CartPage() {
  const t = useTranslations('Cart');
  const lines = useCartStore((s) => s.lines);
  // Until the saved cart and the server have answered, an empty cart would be a guess.
  const ready = useCartStore((s) => s.ready);
  const hydrated = useHydrated() && ready;

  return (
    <section className="relative isolate min-h-[calc(100svh-5rem)] overflow-x-clip bg-forest text-ivory">
      <div className="absolute inset-0 -z-10">
        <FabricBackdrop />
        <div className="absolute inset-0 bg-[#0f1c15]/35" />
      </div>
      <div className="page pt-10 pb-20 lg:pt-14">
        <h1 className="mb-8 text-4xl lg:text-6xl rtl:leading-snug">{t('title')}</h1>
        {hydrated && lines.length === 0 && <EmptyCart dark />}
        {hydrated && lines.length > 0 && (
          <div className="grid items-start gap-x-12 gap-y-14 lg:grid-cols-[1fr_22rem]">
            <ul className="grid grid-cols-2 gap-x-4 gap-y-12 sm:grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] lg:gap-x-7">
              {lines.map((line, index) => (
                <HangingPiece key={line.variant.id} line={line} index={index} />
              ))}
            </ul>
            <aside className="relative z-20 lg:sticky lg:top-28 lg:pt-16">
              {/* The two threads it hangs by */}
              <div
                aria-hidden="true"
                className="absolute inset-x-16 top-2 hidden h-20 border-x border-foil-light lg:block"
              />
              <div className="relative drop-shadow-[0_18px_20px_rgb(5_14_9/0.5)]">
                <CartTicket className="relative bg-kraft px-7 pt-7 torn-edge" />
              </div>
              <Link
                href="/products"
                className="mt-4 block py-2 text-center underline underline-offset-4 focus-visible:outline-foil-light"
              >
                {t('continue')}
              </Link>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}
