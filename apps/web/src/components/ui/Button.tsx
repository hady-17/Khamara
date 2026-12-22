import { cx } from '@/lib/utils';

const VARIANTS = {
  primary: 'bg-forest text-ivory hover:bg-[#2a4a38]',
  outline: 'border border-forest/40 text-forest hover:border-forest hover:bg-forest/5',
  light: 'bg-ivory text-forest hover:bg-champagne',
  danger: 'bg-burgundy text-ivory hover:bg-[#642833]',
};

/** Button styling, for links that look like buttons. */
export const buttonClass = (variant: keyof typeof VARIANTS = 'primary', className?: string) =>
  cx(
    'inline-flex min-h-12 items-center justify-center rounded-full px-8 py-2.5 text-center font-medium transition active:translate-y-px',
    'disabled:cursor-not-allowed disabled:bg-espresso/15 disabled:text-espresso/70',
    VARIANTS[variant],
    className,
  );

type Props = React.ComponentProps<'button'> & { variant?: keyof typeof VARIANTS };

export function Button({ variant, className, type = 'button', ...props }: Props) {
  return <button type={type} className={buttonClass(variant, className)} {...props} />;
}
