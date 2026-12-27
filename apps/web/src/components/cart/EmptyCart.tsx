import { useTranslations } from 'next-intl';
import { buttonClass } from '@/components/ui/Button';
import { Link } from '@/i18n/navigation';
import { cx } from '@/lib/utils';
import { Hanger } from './Hanger';

type Props = {
  onNavigate?: () => void;
  /** On the cart page's satin, where the rail runs on to the edges of the screen. */
  dark?: boolean;
};

/** A bare hanger on the rail, still swinging. */
export function EmptyCart({ onNavigate, dark = false }: Props) {
  const t = useTranslations('Cart');
  return (
    <div className={cx('pb-16 text-center', !dark && 'overflow-x-clip')}>
      <div className="rail relative">
        <Hanger
          className={`mx-auto w-56 origin-top animate-hang ${dark ? 'text-foil-light' : 'text-foil'}`}
        />
      </div>
      <div className="mx-auto max-w-sm px-6">
        <h2 className="mt-8 font-display text-3xl leading-snug">{t('emptyTitle')}</h2>
        <p className="mt-2 mb-7">{t('emptyText')}</p>
        <Link
          href="/products"
          onClick={onNavigate}
          className={buttonClass(dark ? 'light' : 'primary')}
        >
          {t('shop')}
        </Link>
      </div>
    </div>
  );
}
