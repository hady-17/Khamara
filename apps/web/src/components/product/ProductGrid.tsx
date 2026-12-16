import type { ProductSummary } from '@abaya/shared';
import { ProductCard } from './ProductCard';

type Props = {
  products: ProductSummary[];
  /** Most columns, on wide screens. */
  columns?: 3 | 4;
  /** How many cards are visible without scrolling. */
  eager?: number;
};

export function ProductGrid({ products, columns = 3, eager = 0 }: Props) {
  return (
    <ul
      className={`grid grid-cols-2 gap-x-4 gap-y-10 lg:gap-x-6 ${columns === 4 ? 'md:grid-cols-4' : 'sm:grid-cols-3'}`}
    >
      {products.map((product, index) => (
        <li key={product.id}>
          <ProductCard product={product} eager={index < eager} />
        </li>
      ))}
    </ul>
  );
}
