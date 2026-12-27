'use client';

import { useTranslations } from 'next-intl';
import { Drawer } from '@/components/ui/Drawer';
import { Link } from '@/i18n/navigation';
import { useCartStore } from '@/stores/cartStore';
import { useUiStore } from '@/stores/uiStore';
import { CartTicket } from './CartTicket';
import { EmptyCart } from './EmptyCart';
import { ThreadedPiece } from './ThreadedPiece';

export function CartDrawer() {
  const t = useTranslations('Cart');
  const lines = useCartStore((s) => s.lines);
  const ready = useCartStore((s) => s.ready);
  const isOpen = useUiStore((s) => s.panel === 'cart');
  const close = useUiStore((s) => s.close);

  return (
    <Drawer open={isOpen} onClose={close} title={t('title')} satin>
      {!ready ? null : lines.length === 0 ? (
        <div className="pt-10">
          <EmptyCart onNavigate={close} />
        </div>
      ) : (
        <>
          <ul className="grow overflow-x-clip overflow-y-auto px-6 pt-6">
            {lines.map((line) => (
              <ThreadedPiece key={line.variant.id} line={line} onNavigate={close} />
            ))}
          </ul>
          <div className="bg-kraft px-6 pt-5 pb-4">
            <CartTicket onNavigate={close} />
            <Link
              href="/cart"
              onClick={close}
              className="mt-2 block py-2 text-center underline underline-offset-4"
            >
              {t('viewAll')}
            </Link>
          </div>
        </>
      )}
    </Drawer>
  );
}
