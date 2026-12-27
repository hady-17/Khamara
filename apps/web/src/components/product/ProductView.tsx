'use client';

import { useState } from 'react';
import type { ProductDetail } from '@abaya/shared';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Price } from '@/components/ui/Price';
import { LOW_STOCK } from '@/lib/catalog';
import { localName } from '@/lib/formatters';
import { maxQuantity, useCartStore } from '@/stores/cartStore';
import { useUiStore } from '@/stores/uiStore';
import { ProductGallery } from './ProductGallery';
import { VariantSelector } from './VariantSelector';

type Props = {
  product: ProductDetail;
  /** Delivery details, shown under the button. */
  children?: React.ReactNode;
};

export function ProductView({ product, children }: Props) {
  const t = useTranslations('Product');
  const locale = useLocale();
  const name = localName(product, locale);

  const colors = [...new Set(product.variants.map((v) => v.color))];
  const [color, setColor] = useState(colors[0] ?? '');
  const [size, setSize] = useState<string | null>(null);
  const [askForSize, setAskForSize] = useState(false);

  const variants = product.variants.filter((v) => v.color === color);
  // With a single size there's nothing to choose.
  const picked = variants.length === 1 ? variants[0] : variants.find((v) => v.size === size);
  const selected = picked && picked.availableQuantity > 0 ? picked : undefined;
  const soldOut = variants.every((v) => v.availableQuantity === 0);

  // Photos of the chosen colour, plus any that aren't tied to one.
  const ids = new Set(variants.map((v) => v.id));
  const images = product.images.filter((i) => !i.variantId || ids.has(i.variantId));

  const add = useCartStore((s) => s.add);
  const line = useCartStore((s) => s.lines.find((l) => l.variant.id === selected?.id));
  const inCart = line?.quantity ?? 0;
  // What went wrong with the last try, for the piece it was about.
  const [problem, setProblem] = useState<{ variantId: string; code: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const openPanel = useUiStore((s) => s.open);
  const isFull = selected !== undefined && inCart >= maxQuantity(selected, line);

  async function addToCart() {
    if (!selected) {
      setAskForSize(true);
      return;
    }
    const { id, slug, nameEn, nameAr, basePrice, categoryId, inStock } = product;
    setAdding(true);
    setProblem(null);
    const result = await add(
      // The cart shows the photo of the colour that was chosen.
      { id, slug, nameEn, nameAr, basePrice, categoryId, inStock, images: images.slice(0, 2) },
      selected,
    );
    setAdding(false);
    if (result.ok) openPanel('cart');
    else setProblem({ variantId: selected.id, code: result.code });
  }

  function note() {
    if (problem && problem.variantId === selected?.id) {
      if (problem.code === 'CART_LIMIT') return t('maxInCart');
      return problem.code === 'OUT_OF_STOCK' ? t('notEnough') : t('addFailed');
    }
    if (isFull) return t('maxInCart');
    if (!selected) return askForSize && !soldOut ? t('chooseSize') : null;
    const left = selected.availableQuantity;
    return left <= LOW_STOCK ? t('lowStock', { count: left, n: String(left) }) : null;
  }

  return (
    <div className="grid gap-x-14 gap-y-8 lg:grid-cols-[1.15fr_1fr]">
      <ProductGallery key={color} images={images} name={name} />

      <div className="flex flex-col gap-7 lg:sticky lg:top-28 lg:self-start">
        <div>
          <h1 className="text-5xl leading-[1.05] lg:text-6xl rtl:leading-snug">{name}</h1>
          <p className="mt-3 font-display text-3xl">
            <Price amount={selected?.priceOverride ?? product.basePrice} />
          </p>
        </div>
        <p className="max-w-prose leading-relaxed">
          {locale === 'ar' ? product.descriptionAr : product.descriptionEn}
        </p>
        <VariantSelector
          colors={colors}
          color={color}
          onColor={setColor}
          variants={variants}
          selected={selected}
          onSelect={(variant) => setSize(variant.size)}
        />
        <div>
          <p aria-live="polite" className="mb-3 min-h-6 font-medium text-burgundy">
            {note()}
          </p>
          <Button
            onClick={() => void addToCart()}
            disabled={soldOut || isFull || adding}
            className="w-full"
          >
            {soldOut ? t('soldOut') : t('add')}
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}
