import { useId } from 'react';
import { cx } from '@/lib/utils';
import { INITIAL_PATH, LATIN_PATH, SWASH_PATH } from './logo-paths';

/** Polished rose gold: light catches the metal in bands rather than one smooth fade. */
function Foil({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="0.6">
      <stop offset="0" stopColor="#c08a66" />
      <stop offset="0.22" stopColor="#d9a583" />
      <stop offset="0.4" stopColor="#b97f5e" />
      <stop offset="0.62" stopColor="#e6bb9c" />
      <stop offset="0.8" stopColor="#c08a66" />
      <stop offset="1" stopColor="#d9a583" />
    </linearGradient>
  );
}

/** The wordmark. Flat by default (it takes the text colour); `foil` is for large sizes. */
export function Logo({ foil = false, className }: { foil?: boolean; className?: string }) {
  const id = useId();
  return (
    <svg viewBox="28 -12 542 244" className={className} aria-hidden="true">
      {foil && (
        <defs>
          <Foil id={id} />
        </defs>
      )}
      <g fill={foil ? `url(#${id})` : 'currentColor'}>
        <path d={INITIAL_PATH} />
        <path d={LATIN_PATH} />
        <path d={SWASH_PATH} />
      </g>
    </svg>
  );
}

/** The wordmark in foil, pressed into a round leather-brown seal with a double gold ring. */
export function Seal({ className }: { className?: string }) {
  return (
    <div
      className={cx(
        'grid aspect-square place-items-center rounded-full bg-[#6d4a35] shadow-[inset_0_3px_10px_rgb(30_16_8/0.6),0_1px_0_rgb(255_255_255/0.5)] outline-2 outline-offset-4 outline-foil',
        'ring-1 ring-foil ring-inset',
        className,
      )}
    >
      <Logo foil className="w-3/4 drop-shadow-[0_1px_1px_rgb(30_16_8/0.7)]" />
    </div>
  );
}
