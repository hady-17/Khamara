import { getTranslations, setRequestLocale } from 'next-intl/server';
import { CartDrawer } from '@/components/cart/CartDrawer';
import { CartSync } from '@/components/cart/CartSync';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { MobileNav } from '@/components/layout/MobileNav';
import { resolveLocale } from '@/i18n/locale';
import { getCategories } from '@/lib/api';

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

/** The shop's shell. Admin sits outside this group because it has its own. */
export default async function StoreLayout({ children, params }: Props) {
  setRequestLocale(resolveLocale((await params).locale));
  const [t, categories] = await Promise.all([getTranslations('Nav'), getCategories()]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#content"
        className="sr-only z-40 bg-forest px-4 py-3 text-ivory focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
      >
        {t('skip')}
      </a>
      <Header categories={categories} />
      <main id="content" className="grow">
        {children}
      </main>
      <Footer categories={categories} />
      <MobileNav categories={categories} />
      <CartDrawer />
      <CartSync />
    </div>
  );
}
