import Image from 'next/image';
import { cx } from '@/lib/utils';

type Props = {
  src: string;
  sizes: string;
  /** Set when it's visible without scrolling. */
  eager?: boolean;
  className?: string;
};

/** A photo as a mounted print: paper border, thin gold line, resting above what's behind it. */
export function Print({ src, sizes, eager, className }: Props) {
  return (
    <div
      className={cx(
        'bg-ivory p-2.5 shadow-feature outline -outline-offset-[0.3125rem] outline-foil/70 sm:p-3.5 sm:-outline-offset-[0.4375rem]',
        className,
      )}
    >
      <div className="relative aspect-[5/7] overflow-hidden bg-champagne">
        <Image
          src={src}
          alt=""
          fill
          sizes={sizes}
          loading={eager ? 'eager' : 'lazy'}
          className="object-cover"
        />
      </div>
    </div>
  );
}
