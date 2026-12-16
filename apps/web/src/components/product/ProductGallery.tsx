'use client';

import { useState } from 'react';
import type { ProductImage } from '@abaya/shared';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { cx } from '@/lib/utils';

/** Give it a `key` that changes with the set of images, so it starts again from the first. */
export function ProductGallery({ images, name }: { images: ProductImage[]; name: string }) {
  const t = useTranslations('Product');
  const [index, setIndex] = useState(0);
  const current = images[index];

  return (
    <div className="flex flex-col gap-3 md:flex-row-reverse md:items-start">
      <div className="relative aspect-[5/7] grow overflow-hidden rounded-2xl bg-champagne shadow-feature">
        {current && (
          <Image
            key={current.id}
            src={current.url}
            alt={t('photoAlt', { name, n: String(index + 1) })}
            fill
            preload={index === 0}
            sizes="(min-width: 1024px) 46vw, 100vw"
            className="object-cover"
          />
        )}
      </div>
      {images.length > 1 && (
        <ul className="flex gap-3 md:w-20 md:flex-col">
          {images.map((image, i) => (
            <li key={image.id} className="w-16 md:w-full">
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-pressed={i === index}
                aria-label={t('photo', { n: String(i + 1), total: String(images.length) })}
                className={cx(
                  'relative block aspect-[5/7] w-full overflow-hidden rounded-lg transition-opacity',
                  i === index ? 'ring-2 ring-foil ring-offset-2 ring-offset-ivory' : 'opacity-75',
                  'hover:opacity-100',
                )}
              >
                <Image src={image.url} alt="" fill sizes="80px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
