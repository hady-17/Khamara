import { useTranslations } from 'next-intl';
import { buttonClass } from '@/components/ui/Button';
import { Link } from '@/i18n/navigation';

export default function NotFound() {
  const t = useTranslations();
  return (
    <div className="page py-28 text-center">
      <h1 className="text-4xl">{t('Errors.notFoundTitle')}</h1>
      <p className="mt-3 mb-8">{t('Errors.notFoundText')}</p>
      <Link href="/products" className={buttonClass()}>
        {t('Cart.shop')}
      </Link>
    </div>
  );
}
