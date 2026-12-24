import { Star } from 'lucide-react';
import { useId } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';

import { cn } from '@/lib/cn';

type Props = {
  /** What `register('rating')` returns; every star is one radio button of that field. */
  field: UseFormRegisterReturn;
  /** The chosen number of stars, 0 while nothing is chosen: fills the stars up to it. */
  value: number;
  error?: string;
};

const STARS = [1, 2, 3, 4, 5] as const;

/**
 * One to five stars as a group of radio buttons: the browser gives it arrow-key movement and a
 * screen reader reads "3 stars, radio button, 3 of 5" without any scripting of our own.
 */
export function RatingInput({ field, value, error }: Props) {
  const id = useId();
  return (
    <fieldset
      role="radiogroup"
      aria-labelledby={`${id}-label`}
      aria-required="true"
      aria-invalid={error !== undefined ? true : undefined}
      aria-describedby={error !== undefined ? `${id}-error` : undefined}
    >
      <legend id={`${id}-label`} className="mb-1.5 block text-sm font-medium text-ink-900">
        Your rating
      </legend>
      <div className="flex items-center">
        {STARS.map((star) => (
          <label key={star} className="cursor-pointer">
            <input type="radio" value={star} className="peer sr-only" {...field} />
            {/* The input itself is hidden, so the star carries the focus ring for it. */}
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-sm peer-focus-visible:shadow-[0_0_0_2px_rgb(var(--color-wine-700)),0_0_0_4px_rgb(var(--color-gold-500))]">
              <Star
                aria-hidden="true"
                className={cn(
                  'h-8 w-8',
                  star <= value ? 'fill-gold-500 text-gold-500' : 'text-line-400',
                )}
              />
            </span>
            <span className="sr-only">{star === 1 ? '1 star' : `${star} stars`}</span>
          </label>
        ))}
        {value > 0 && (
          <span aria-hidden="true" className="ml-3 text-sm text-ink-600">
            {value} of 5
          </span>
        )}
      </div>
      {error !== undefined && (
        <p id={`${id}-error`} className="mt-1.5 text-[13px] text-danger-600">
          {error}
        </p>
      )}
    </fieldset>
  );
}
