import type { ProductCardDto } from '../types';
import { ProductCard } from './ProductCard';
import { ProductCardSkeleton } from './ProductGrid';

const rail =
  'grid snap-x snap-mandatory auto-cols-[46%] grid-flow-col gap-4 overflow-x-auto pb-2 md:auto-cols-[31%] xl:auto-cols-[calc(25%-18px)] xl:gap-6';

/** A horizontal, swipeable row of product cards (scroll snap, no script). */
export function ProductRail({ products, label }: { products: ProductCardDto[]; label: string }) {
  return (
    <ul aria-label={label} className={rail}>
      {products.map((product) => (
        <li key={product.id} className="snap-start">
          <ProductCard product={product} />
        </li>
      ))}
    </ul>
  );
}

export function ProductRailSkeleton() {
  return (
    <div role="status" aria-label="Loading products" className={rail}>
      {Array.from({ length: 4 }, (_, index) => (
        <ProductCardSkeleton key={index} />
      ))}
    </div>
  );
}
