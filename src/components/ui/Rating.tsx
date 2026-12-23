import { Star } from 'lucide-react';

import { cn } from '@/lib/cn';

type Props = { average: string; count: number; className?: string };

/** One star, the average and the number of reviews. Renders nothing while there are no reviews. */
export function Rating({ average, count, className }: Props) {
  if (count <= 0) return null;
  const value = Number(average).toFixed(1);
  return (
    <span className={cn('inline-flex items-center gap-1 text-xs text-ink-600', className)}>
      <Star aria-hidden="true" className="h-3.5 w-3.5 fill-gold-500 text-gold-500" />
      <span className="sr-only">Rated </span>
      {value}
      <span className="sr-only"> out of 5, </span>
      <span aria-hidden="true">({count})</span>
      <span className="sr-only">{count === 1 ? '1 review' : `${count} reviews`}</span>
    </span>
  );
}

/** Five stars filled up to `rating` (whole stars), with a text alternative. */
export function Stars({ rating, className }: { rating: number; className?: string }) {
  const filled = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <span
      className={cn('inline-flex items-center gap-0.5', className)}
      role="img"
      aria-label={`${filled} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          aria-hidden="true"
          className={cn('h-4 w-4', n <= filled ? 'fill-gold-500 text-gold-500' : 'text-line-400')}
        />
      ))}
    </span>
  );
}
