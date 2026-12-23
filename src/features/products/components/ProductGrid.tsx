import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';

import type { ProductCardDto } from '../types';
import { ProductCard } from './ProductCard';

const grid = 'grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4 xl:gap-6';

type Props = { products: ProductCardDto[]; dimmed?: boolean; className?: string };

export function ProductGrid({ products, dimmed = false, className }: Props) {
  return (
    <ul className={cn(grid, dimmed && 'opacity-60 transition-opacity', className)}>
      {products.map((product, index) => (
        <li key={product.id}>
          <ProductCard product={product} priority={index < 4} />
        </li>
      ))}
    </ul>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="aspect-[4/5] w-full" />
      <Skeleton className="h-4 w-4/5" />
      <Skeleton className="h-4 w-2/5" />
    </div>
  );
}

export function ProductGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading products" className={grid}>
      {Array.from({ length: count }, (_, index) => (
        <ProductCardSkeleton key={index} />
      ))}
    </div>
  );
}
