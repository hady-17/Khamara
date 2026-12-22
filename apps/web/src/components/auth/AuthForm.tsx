'use client';

import { useEffect, useState } from 'react';
import { loginSchema, registerSchema } from '@abaya/shared';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { useUser } from '@/hooks/useAuth';
import { useFormErrors } from '@/hooks/useFormErrors';
import { Link, useRouter } from '@/i18n/navigation';
import { signIn, signUp } from '@/lib/account';
import { ApiRequestError } from '@/lib/api';
import { fieldText } from '@/lib/forms';

const KNOWN_ERRORS = [
  'INVALID_CREDENTIALS',
  'EMAIL_NOT_CONFIRMED',
  'ACCOUNT_DISABLED',
  'WEAK_PASSWORD',
  'EMAIL_TAKEN',
  'SIGNUP_DISABLED',
  'TOO_MANY_REQUESTS',
] as const;

const errorKey = (error: unknown) =>
  KNOWN_ERRORS.find((code) => error instanceof ApiRequestError && error.code === code) ?? 'unknown';

type Props = {
  mode: 'login' | 'register';
  /** Where to go once signed in. */
  next: string;
};

export function AuthForm({ mode, next }: Props) {
  const t = useTranslations('Auth');
  const router = useRouter();
  const user = useUser();
  const { check, clearOnInput, field } = useFormErrors();
  const [status, setStatus] = useState<'idle' | 'sending' | ReturnType<typeof errorKey>>('idle');
  const [showPassword, setShowPassword] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);
  const isLogin = mode === 'login';

  // Covers signing in here, in another tab, and arriving already signed in.
  useEffect(() => {
    // Someone who runs the store most likely came to do that.
    const isStaff = !!user?.permissions.length;
    if (user) router.replace(isStaff && next === '/account' ? '/admin' : next);
  }, [user, router, next]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const credentials = {
      email: fieldText(form, 'email'),
      password: fieldText(form, 'password', true),
    };
    setStatus('idle');
    try {
      if (isLogin) {
        const input = check(loginSchema, credentials, form);
        if (!input) return;
        setStatus('sending');
        await signIn(input);
      } else {
        const fullName = fieldText(form, 'fullName');
        const input = check(registerSchema, { ...credentials, fullName }, form);
        if (!input) return;
        setStatus('sending');
        if ((await signUp(input)) === 'confirm-email') setConfirmEmail(input.email);
      }
    } catch (error) {
      setStatus(errorKey(error));
    }
  }

  const query = `?next=${encodeURIComponent(next)}`;
  const linkClass = 'font-medium text-foil-deep underline underline-offset-4';

  if (confirmEmail) {
    return (
      <div role="status">
        <h1 className="text-4xl leading-snug">{t('confirmTitle')}</h1>
        <p className="mt-3 mb-6 leading-relaxed">
          {t.rich('confirmText', {
            address: () => <bdi className="font-medium">{confirmEmail}</bdi>,
          })}
        </p>
        <Link href={`/auth/login${query}`} className={linkClass}>
          {t('signIn')}
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-4xl leading-snug">{isLogin ? t('signIn') : t('register')}</h1>
      <p className="mt-1">{isLogin ? t('signInText') : t('registerText')}</p>
      <form
        onSubmit={(event) => void submit(event)}
        noValidate
        onInput={clearOnInput}
        className="mt-7 space-y-5"
      >
        {!isLogin && (
          <Input
            {...field('fullName')}
            label={t('fullName')}
            autoComplete="name"
            maxLength={120}
            required
          />
        )}
        <Input
          {...field('email')}
          label={t('email')}
          type="email"
          dir="ltr"
          autoComplete="email"
          required
        />
        <div className="relative">
          <Input
            {...field('password')}
            label={t('password')}
            hint={isLogin ? undefined : t('passwordHint')}
            type={showPassword ? 'text' : 'password'}
            dir="ltr"
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            maxLength={128}
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((shown) => !shown)}
            aria-pressed={showPassword}
            aria-label={`${showPassword ? t('hide') : t('show')} ${t('password')}`}
            className="absolute end-0 top-0 underline underline-offset-4"
          >
            {showPassword ? t('hide') : t('show')}
          </button>
        </div>
        {isLogin && (
          <p className="text-end">
            <Link href="/auth/forgot-password" className={linkClass}>
              {t('forgotPassword')}
            </Link>
          </p>
        )}
        <p role="alert" className="font-medium text-burgundy empty:hidden">
          {status !== 'idle' && status !== 'sending' && t(`errors.${status}`)}
        </p>
        <Button type="submit" disabled={status === 'sending'} className="w-full">
          {status === 'sending' ? t('working') : isLogin ? t('signIn') : t('register')}
        </Button>
      </form>
      <p className="mt-6 text-center">
        {isLogin ? t('noAccount') : t('haveAccount')}{' '}
        <Link href={`/auth/${isLogin ? 'register' : 'login'}${query}`} className={linkClass}>
          {isLogin ? t('register') : t('signIn')}
        </Link>
      </p>
    </>
  );
}
