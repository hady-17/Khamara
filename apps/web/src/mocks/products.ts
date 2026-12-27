import type { ProductDetail, ProductImage, ProductSummary, Variant } from '@abaya/shared';
import { categories } from './categories';

type ColorSpec = {
  color: string;
  /** File prefix in public/images/products, and how many photos there are. */
  photos: [prefix: string, count: number];
  /** Units per size, in the order of `sizes`. */
  stock: number[];
};

type Spec = {
  slug: string;
  category: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  /** USD cents */
  price: number;
  sizes?: string[];
  /** Price by size where it differs, in cents. */
  sizePrices?: Record<string, number>;
  colors: ColorSpec[];
};

const SIZES = ['52', '54', '56', '58'];

/** Newest first. */
const SPECS: Spec[] = [
  {
    slug: 'ivory-panel-abaya',
    category: 'open-abayas',
    nameEn: 'Ivory Panel Abaya',
    nameAr: 'عباية بحاشية عاجية',
    descriptionEn:
      'An open abaya in black satin with a wide ivory panel down each side and full sleeves gathered at the cuff. Wear it over a slip dress or a plain set.',
    descriptionAr:
      'عباية مفتوحة من الساتان الأسود بحاشية عاجية عريضة على الجانبين وأكمام واسعة مزمومة عند المعصم. تُلبس فوق فستان ناعم أو طقم سادة.',
    price: 9500,
    colors: [{ color: 'Black', photos: ['ivory-panel', 4], stock: [6, 8, 2, 0] }],
  },
  {
    slug: 'navy-satin-abaya',
    category: 'occasion',
    nameEn: 'Navy Satin Abaya',
    nameAr: 'عباية ساتان كحلية',
    descriptionEn:
      'Midnight navy satin with a soft sheen, finished with beadwork along the front edge.',
    descriptionAr: 'ساتان كحلي بلمعة ناعمة، مع تطريز خرز على طول الحافة الأمامية.',
    price: 12000,
    sizePrices: { '58': 12800 },
    colors: [{ color: 'Navy', photos: ['navy-satin', 4], stock: [3, 6, 6, 4] }],
  },
  {
    slug: 'emerald-tiered-abaya',
    category: 'occasion',
    nameEn: 'Emerald Tiered Abaya',
    nameAr: 'عباية زمردية بكشكش',
    descriptionEn:
      'A closed satin abaya in deep emerald, with a tiered hem and flared cuffs that move as you walk.',
    descriptionAr:
      'عباية مغلقة من الساتان بلون زمردي غامق، بذيل متدرّج وأساور واسعة تتحرّك مع خطواتكِ.',
    price: 11000,
    colors: [{ color: 'Emerald', photos: ['emerald', 2], stock: [4, 5, 5, 3] }],
  },
  {
    slug: 'amber-trim-abaya',
    category: 'open-abayas',
    nameEn: 'Amber Trim Abaya',
    nameAr: 'عباية بحاشية كهرمانية',
    descriptionEn:
      'A black open abaya edged from neckline to hem in amber satin, with the same trim at the sleeves.',
    descriptionAr:
      'عباية سوداء مفتوحة بحاشية من الساتان الكهرماني من الياقة حتى الذيل، وعلى الأكمام أيضاً.',
    price: 8500,
    colors: [{ color: 'Black', photos: ['amber-trim', 4], stock: [5, 7, 7, 5] }],
  },
  {
    slug: 'chiffon-hijab',
    category: 'hijabs',
    nameEn: 'Chiffon Hijab',
    nameAr: 'حجاب شيفون',
    descriptionEn: 'A light chiffon hijab that drapes softly and stays in place.',
    descriptionAr: 'حجاب شيفون خفيف ينسدل بنعومة ويبقى ثابتاً.',
    price: 800,
    sizes: ['One size'],
    colors: [
      { color: 'Sand', photos: ['hijab-sand', 1], stock: [24] },
      { color: 'Blush', photos: ['hijab-blush', 1], stock: [12] },
      { color: 'Burgundy', photos: ['hijab-burgundy', 1], stock: [3] },
    ],
  },
  {
    slug: 'lace-evening-abaya',
    category: 'occasion',
    nameEn: 'Lace Evening Abaya',
    nameAr: 'عباية سهرة دانتيل',
    descriptionEn:
      'Sheer embroidered lace over a full black lining, cut wide so the hem opens out when you turn.',
    descriptionAr: 'دانتيل مطرّز شفاف فوق بطانة سوداء كاملة، بقصّة واسعة ينفتح ذيلها مع كل حركة.',
    price: 13500,
    colors: [{ color: 'Black', photos: ['lace-evening', 4], stock: [0, 0, 0, 0] }],
  },
  {
    slug: 'classic-crepe-abaya',
    category: 'everyday',
    nameEn: 'Classic Crepe Abaya',
    nameAr: 'عباية كريب كلاسيكية',
    descriptionEn:
      'The one you reach for every morning: matte black crepe that resists creasing, with a light chiffon hem.',
    descriptionAr:
      'العباية التي تختارينها كل صباح: كريب أسود مطفي لا يتجعّد بسهولة، مع ذيل خفيف من الشيفون.',
    price: 4500,
    colors: [{ color: 'Black', photos: ['black-crepe', 3], stock: [15, 18, 18, 12] }],
  },
  {
    slug: 'two-tone-satin-abaya',
    category: 'everyday',
    nameEn: 'Two-Tone Satin Abaya',
    nameAr: 'عباية ساتان بلونين',
    descriptionEn:
      'A navy top that falls into a sky blue satin skirt, with feathered cuffs and a button front.',
    descriptionAr:
      'قسم علوي كحلي ينسدل إلى تنورة ساتان بلون السماء، مع أساور من الريش وأزرار أمامية.',
    price: 7800,
    colors: [{ color: 'Sky Blue', photos: ['sky-satin', 4], stock: [4, 4, 1, 0] }],
  },
  {
    slug: 'beaded-edge-abaya',
    category: 'open-abayas',
    nameEn: 'Beaded Edge Abaya',
    nameAr: 'عباية بحافة من الخرز',
    descriptionEn:
      'A fluid black open abaya with a fine line of silver beading along the front and cuffs.',
    descriptionAr: 'عباية سوداء مفتوحة وانسيابية، بخط رفيع من الخرز الفضي على الواجهة والأساور.',
    price: 6900,
    colors: [{ color: 'Black', photos: ['beaded-trim', 4], stock: [8, 10, 9, 6] }],
  },
  {
    slug: 'olive-satin-abaya',
    category: 'occasion',
    nameEn: 'Olive Satin Abaya',
    nameAr: 'عباية ساتان زيتية',
    descriptionEn:
      'Full-skirted satin in soft olive, gathered at the waist for weddings and long evenings.',
    descriptionAr: 'ساتان زيتي ناعم بتنورة واسعة مزمومة عند الخصر، للأعراس والسهرات الطويلة.',
    price: 11500,
    colors: [{ color: 'Olive', photos: ['olive-gown', 1], stock: [2, 3, 3, 2] }],
  },
];

const uuid = (prefix: string, n: number) =>
  `${prefix}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const categoryIds = new Map(
  categories.flatMap((c) => [c, ...c.children]).map((c) => [c.slug, c.id]),
);

function build(spec: Spec, index: number): ProductDetail {
  const sizes = spec.sizes ?? SIZES;
  const variants: Variant[] = [];
  const images: ProductImage[] = [];

  for (const [c, { color, photos, stock }] of spec.colors.entries()) {
    const base = index * 100 + c * 10;
    for (const [s, size] of sizes.entries()) {
      variants.push({
        id: uuid('e', base + s),
        sku: `${spec.slug}-${color}-${size}`.toUpperCase().replace(/[^A-Z0-9]+/g, '-'),
        size,
        color,
        priceOverride: spec.sizePrices?.[size] ?? null,
        isActive: true,
        availableQuantity: stock[s] ?? 0,
      });
    }
    const [prefix, count] = photos;
    for (let i = 0; i < count; i++) {
      images.push({
        id: uuid('d', base + i),
        url: `/images/products/${prefix}-${i + 1}.jpg`,
        altEn: spec.nameEn,
        altAr: spec.nameAr,
        sortOrder: images.length,
        // A photo tied to a variant stands for that variant's colour.
        variantId: spec.colors.length > 1 ? uuid('e', base) : null,
      });
    }
  }

  const createdAt = new Date(Date.UTC(2026, 11, 10 - index)).toISOString();
  return {
    id: uuid('b', index + 1),
    slug: spec.slug,
    nameEn: spec.nameEn,
    nameAr: spec.nameAr,
    descriptionEn: spec.descriptionEn,
    descriptionAr: spec.descriptionAr,
    basePrice: spec.price,
    categoryId: categoryIds.get(spec.category) ?? '',
    images,
    inStock: variants.some((v) => v.availableQuantity > 0),
    isActive: true,
    variants,
    createdAt,
    updatedAt: createdAt,
  };
}

export const products: ProductDetail[] = SPECS.map(build);

/** A product as a card or a list shows it: the first two photos, none of the detail. */
export const toProductSummary = (p: ProductDetail): ProductSummary => ({
  id: p.id,
  slug: p.slug,
  nameEn: p.nameEn,
  nameAr: p.nameAr,
  basePrice: p.basePrice,
  categoryId: p.categoryId,
  images: p.images.slice(0, 2),
  inStock: p.inStock,
});
