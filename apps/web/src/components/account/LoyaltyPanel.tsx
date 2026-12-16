'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Logo } from '@/components/layout/Logo';
import { useUser } from '@/hooks/useAuth';
import { useLoad } from '@/hooks/useLoad';
import { getLoyaltyCard } from '@/lib/account';
import { formatDate } from '@/lib/formatters';
import { LoadState } from './LoadState';

export function LoyaltyPanel() {
  const t = useTranslations('Loyalty');
  const tAccount = useTranslations('Account');
  const locale = useLocale();
  const user = useUser();
  const { data: card, failed, reload } = useLoad(getLoyaltyCard);

  return (
    <>
      <h2 className="mb-6 text-3xl">{tAccount('points')}</h2>
      {!card ? (
        <LoadState failed={failed} onRetry={reload} />
      ) : (
        <div className="grid items-start gap-x-16 gap-y-12 lg:grid-cols-[26rem_1fr]">
          <div className="foil-inset flex aspect-[8/5] w-full max-w-md flex-col justify-between rounded-3xl p-7 text-ivory shadow-feature bg-satin sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <Logo foil className="h-14 sm:h-16" />
              <p className="text-end leading-none">
                <span className="block font-display text-5xl">{card.pointsBalance}</span>
                {t('balance', { count: card.pointsBalance })}
              </p>
            </div>
            <div>
              <p className="text-lg">{user?.fullName}</p>
              <p>
                <span className="sr-only">{t('cardNumber')} </span>
                <bdi dir="ltr" className="tracking-[0.15em]">
                  {card.cardNumber.replace(/(\d{4})(?=\d)/g, '$1 ')}
                </bdi>
              </p>
            </div>
          </div>
          <section>
            <h3 className="mb-2 text-2xl">{t('history')}</h3>
            {card.transactions.length === 0 ? (
              <p>{t('empty')}</p>
            ) : (
              <ul>
                {card.transactions.map((tx) => (
                  <li
                    key={tx.id}
                    className="flex items-baseline justify-between gap-4 border-b border-foil/40 py-4"
                  >
                    <div>
                      <p className="font-medium">
                        {tx.type === 'MANUAL' && tx.points < 0
                          ? t('removed')
                          : t(`type.${tx.type}`)}
                      </p>
                      <p className="text-espresso/80">{formatDate(tx.createdAt, locale)}</p>
                    </div>
                    <bdi dir="ltr" className="text-xl font-medium">
                      {tx.points > 0 ? `+${tx.points}` : `−${Math.abs(tx.points)}`}
                    </bdi>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
}
