'use client';

import { useState } from 'react';
import {
  PRODUCT_IMAGES,
  type ChangeGuard,
  type ProductDetail,
  type ProductImage,
} from '@abaya/shared';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { buttonClass } from '@/components/ui/Button';
import { deleteImage, updateImage, uploadImage } from '@/lib/admin';
import { cx } from '@/lib/utils';
import { colorLabel } from '@/lib/variants';
import { ConfirmDelete } from './ConfirmDelete';
import { useGuardedChange } from './useGuardedChange';

type Props = { product: ProductDetail; onChange: (product: ProductDetail) => void };

const isAccepted = (file: File) =>
  (PRODUCT_IMAGES.uploadTypes as readonly string[]).includes(file.type) &&
  file.size <= PRODUCT_IMAGES.maxUploadBytes;

export function PhotoManager({ product, onChange }: Props) {
  const t = useTranslations('Admin.products');
  const tAdmin = useTranslations('Admin');
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);

  const { id, images, variants } = product;
  const colors = [...new Set(variants.map((v) => v.color))];
  const colorOf = (image: ProductImage) =>
    variants.find((v) => v.id === image.variantId)?.color ?? '';

  const { ask, dialog } = useGuardedChange(() => setProblems([tAdmin('failed')]));

  /** Changing or removing a photo that exists needs the PIN and a reason. */
  function guarded(title: string, change: (guard: ChangeGuard) => Promise<ProductDetail>) {
    setProblems([]);
    ask({
      title,
      description: t('guard.text'),
      run: async (guard) => {
        setBusy(true);
        try {
          onChange(await change(guard));
        } finally {
          setBusy(false);
        }
      },
    });
  }

  /** One at a time, so they keep their order and one bad file doesn't stop the rest. */
  async function upload(files: File[]) {
    setBusy(true);
    const failed: string[] = [];
    for (const file of files) {
      if (!isAccepted(file)) {
        failed.push(t('badFile', { name: file.name }));
        continue;
      }
      try {
        onChange(await uploadImage(id, file));
      } catch {
        failed.push(t('uploadFailed', { name: file.name }));
      }
    }
    setProblems(failed);
    setBusy(false);
  }

  /** The main photo is the first one, so the others move down a place. */
  async function makeMain(image: ProductImage, guard: ChangeGuard) {
    let result = product;
    const order = [image, ...images.filter((i) => i !== image)];
    for (const [sortOrder, { id: imageId, sortOrder: current }] of order.entries()) {
      if (current !== sortOrder) result = await updateImage(id, imageId, { sortOrder }, guard);
    }
    return result;
  }

  return (
    <div>
      <p className="-mt-3 mb-5 text-espresso/80">{t('photosHint')}</p>
      <ul className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
        {images.map((image, index) => (
          <li key={image.id} className="flex flex-col">
            <div
              className={cx(
                'relative aspect-[5/7] overflow-hidden rounded-lg bg-champagne',
                index === 0 && 'ring-2 ring-foil ring-offset-3 ring-offset-paper',
              )}
            >
              <Image src={image.url} alt="" fill sizes="200px" className="object-cover" />
            </div>
            {index === 0 ? (
              <p className="pt-3 pb-1 font-medium">{t('main')}</p>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => guarded(t('guard.photoTitle'), (guard) => makeMain(image, guard))}
                className="self-start pt-3 pb-1 underline underline-offset-4 disabled:opacity-50"
              >
                {t('makeMain')}
              </button>
            )}
            {colors.length > 1 && (
              <select
                aria-label={t('photoColor', { n: String(index + 1) })}
                value={colorOf(image)}
                disabled={busy}
                onChange={(event) => {
                  // A photo is tied to a colour through one variant in that colour.
                  const variant = variants.find((v) => v.color === event.target.value);
                  guarded(t('guard.photoTitle'), (guard) =>
                    updateImage(id, image.id, { variantId: variant?.id ?? null }, guard),
                  );
                }}
                className="mt-1 min-h-11 w-full rounded-lg border border-espresso/35 bg-white/60 px-2"
              >
                <option value="">{t('anyColor')}</option>
                {colors.map((color) => (
                  <option key={color} value={color}>
                    {colorLabel(color, locale)}
                  </option>
                ))}
              </select>
            )}
            <div>
              <ConfirmDelete
                label={t('removePhoto', { n: String(index + 1) })}
                onConfirm={() =>
                  guarded(t('guard.photoRemoveTitle'), (guard) => deleteImage(id, image.id, guard))
                }
              />
            </div>
          </li>
        ))}
      </ul>

      {dialog}
      <div role="alert" className="mt-4 font-medium text-burgundy empty:hidden">
        {problems.map((problem) => (
          <p key={problem}>{problem}</p>
        ))}
      </div>
      {images.length < PRODUCT_IMAGES.maxPerProduct && (
        <label
          className={buttonClass(
            'outline',
            'relative mt-5 cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-foil-deep has-disabled:cursor-not-allowed has-disabled:opacity-50',
          )}
        >
          {busy ? t('uploading') : t('upload')}
          <input
            type="file"
            accept={PRODUCT_IMAGES.uploadTypes.join(',')}
            multiple
            disabled={busy}
            className="sr-only"
            onChange={(event) => {
              const files = [...(event.target.files ?? [])];
              event.target.value = ''; // so the same file can be chosen again
              void upload(files);
            }}
          />
        </label>
      )}
    </div>
  );
}
