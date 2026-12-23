import { cn } from '@/lib/cn';

import type { ProductDetail, ProductVariant } from '../types';
import { valueState } from '../variants';

type Props = {
  product: ProductDetail;
  variant: ProductVariant;
  onSelect: (axis: string, value: string) => void;
};

/**
 * One group of choices per attribute axis (colour, size, …). A value that is sold out or not
 * offered with the other choices stays selectable — picking it moves to the nearest variant that
 * exists — but is marked, in text for assistive technology and visually.
 */
export function VariantPicker({ product, variant, onSelect }: Props) {
  if (product.attributeAxes.length === 0) return null;
  return (
    <div className="my-5 space-y-5">
      {product.attributeAxes.map((axis) => {
        const selected = variant.options[axis.slug];
        const selectedLabel = axis.values.find((value) => value.slug === selected)?.label ?? '';
        const swatch = axis.displayType === 'SWATCH';
        return (
          <fieldset key={axis.slug}>
            <legend className="mb-2 text-sm">
              {axis.name}: <b>{selectedLabel}</b>
            </legend>
            <div className="flex flex-wrap gap-2">
              {axis.values.map((value) => {
                const state = valueState(product, variant, axis.slug, value.slug);
                const active = value.slug === selected;
                const note =
                  state === 'out-of-stock'
                    ? ' (sold out)'
                    : state === 'not-offered'
                      ? ' (not available in this combination)'
                      : '';
                return (
                  <button
                    key={value.slug}
                    type="button"
                    aria-pressed={active}
                    aria-label={`${axis.name} ${value.label}${note}`}
                    title={`${value.label}${note}`}
                    onClick={() => onSelect(axis.slug, value.slug)}
                    style={swatch && value.hex ? { backgroundColor: value.hex } : undefined}
                    className={cn(
                      swatch && value.hex
                        ? 'relative h-9 w-9 rounded-full border border-line-400'
                        : 'h-11 min-w-12 rounded-sm border border-line-400 bg-white px-3 text-sm',
                      active &&
                        (swatch && value.hex
                          ? 'ring-2 ring-wine-700 ring-offset-2 ring-offset-ivory-50'
                          : 'border-wine-700 bg-wine-50 font-medium text-wine-700'),
                      state !== 'available' &&
                        !(swatch && value.hex) &&
                        'bg-stone-100 text-ink-600 line-through',
                      state !== 'available' && swatch && value.hex && 'opacity-40',
                    )}
                  >
                    {swatch && value.hex ? (
                      <span className="sr-only">{value.label}</span>
                    ) : (
                      value.label
                    )}
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
