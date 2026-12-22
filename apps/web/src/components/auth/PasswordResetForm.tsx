'use client';

import { useEffect, useState } from 'react';
import { emailSchema, resetPasswordSchema } from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { useUser } from '@/hooks/useAuth';
import { useFormErrors } from '@/hooks/useFormErrors';
import { Link, useRouter } from '@/i18n/navigation';
import { requestPasswordReset, resetPassword } from '@/lib/account';
import { ApiRequestError } from '@/lib/api';
import { fieldText } from '@/lib/forms';

const KNOWN_ERRORS = [
  'INVALID_RESET_LINK',
  'WEAK_PASSWORD',
  'SAME_PASSWORD',
  'ACCOUNT_DISABLED',
  'TOO_MANY_REQUESTS',
] as const;

const errorKey = (error: unknown) =>
  KNOWN_ERRORS.find((code) => error instanceof ApiRequestError && error.code === code) ?? 'unknown';

const emailForm = z.object({ email: emailSchema });
const linkClass = 'font-medium text-foil-deep underline underline-offset-4';

type Props =
  | { mode: 'request' }
  /** tokenHash is the code in the reset email's link; null if the link had none. */
  | { mode: 'reset'; tokenHash: string | null };

/** Asking for the reset email, and choosing the new password from its link. */
export function PasswordResetForm(props: Props) {
  const t = useTranslations('Auth');
  const locale = useLocale();
  const router = useRouter();
  const user = useUser();
  const { check, clearOnInput, field } = useFormErrors();
  const [status, setStatus] = useState<'idle' | 'sending' | ReturnType<typeof errorKey>>('idle');
  const [showPassword, setShowPassword] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const isReset = props.mode === 'reset';

  // Resetting signs the customer in, here or in another tab.
  useEffect(() => {
    if (isReset && user) router.replace(user.permissions.length ? '/admin' : '/account');
  }, [isReset, user, router]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setStatus('idle');
    try {
      if (props.mode === 'reset') {
        const input = check(
          resetPasswordSchema,
          { tokenHash: props.tokenHash ?? '', password: fieldText(form, 'password', true) },
          form,
        );
        if (!input) return;
        setStatus('sending');
        await resetPassword(input.tokenHash, input.password);
      } else {
        const input = check(emailForm, { email: fieldText(form, 'email') }, form);
        if (!input) return;
        setStatus('sending');
        await requestPasswordReset(input.email, locale);
        setSentTo(input.email);
      }
    } catch (error) {
      setStatus(errorKey(error));
    }
  }

  if (sentTo) {
    return (
      <div role="status">
        <h1 className="text-4xl leading-snug">{t('sentTitle')}</h1>
        <p className="mt-3 mb-6 leading-relaxed">
          {t.rich('sentText', { address: () => <bdi className="font-medium">{sentTo}</bdi> })}
        </p>
        <Link href="/auth/login" className={linkClass}>
          {t('backToSignIn')}
        </Link>
      </div>
    );
  }

  if (props.mode === 'reset' && !props.tokenHash) {
    return (
      <div role="alert">
        <h1 className="text-4xl leading-snug">{t('invalidLinkTitle')}</h1>
        <p className="mt-3 mb-6 leading-relaxed">{t('invalidLinkText')}</p>
        <Link href="/auth/forgot-password" className={linkClass}>
          {t('requestNewLink')}
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-4xl leading-snug">{isReset ? t('resetTitle') : t('forgotTitle')}</h1>
      <p className="mt-1">{isReset ? t('resetText') : t('forgotText')}</p>
      <form
        onSubmit={(event) => void submit(event)}
        noValidate
        onInput={clearOnInput}
        className="mt-7 space-y-5"
      >
        {isReset ? (
          <div className="relative">
            <Input
              {...field('password')}
              label={t('newPassword')}
              hint={t('passwordHint')}
              type={showPassword ? 'text' : 'password'}
              dir="ltr"
              autoComplete="new-password"
              maxLength={128}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((shown) => !shown)}
              aria-pressed={showPassword}
              aria-label={`${showPassword ? t('hide') : t('show')} ${t('newPassword')}`}
              className="absolute end-0 top-0 underline underline-offset-4"
            >
              {showPassword ? t('hide') : t('show')}
            </button>
          </div>
        ) : (
          <Input
            {...field('email')}
            label={t('email')}
            type="email"
            dir="ltr"
            autoComplete="email"
            required
          />
        )}
        <p role="alert" className="font-medium text-burgundy empty:hidden">
          {status !== 'idle' && status !== 'sending' && t(`errors.${status}`)}
          {status === 'INVALID_RESET_LINK' && (
            <>
              {' '}
              <Link href="/auth/forgot-password" className={linkClass}>
                {t('requestNewLink')}
              </Link>
            </>
          )}
        </p>
        <Button type="submit" disabled={status === 'sending'} className="w-full">
          {status === 'sending' ? t('working') : isReset ? t('setPassword') : t('sendLink')}
        </Button>
      </form>
      <p className="mt-6 text-center">
        <Link href="/auth/login" className={linkClass}>
          {t('backToSignIn')}
        </Link>
      </p>
    </>
  );
}
