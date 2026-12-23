import type { ProductDetail, ProductImage, ProductVariant } from './types';

export type Selection = Record<string, string>;

/** The variant to show first: the SKU from the URL, else the API's choice, else the default. */
export function initialVariant(product: ProductDetail, sku: string | null): ProductVariant | null {
  const wanted = sku?.trim().toUpperCase() ?? '';
  return (
    (wanted === '' ? undefined : product.variants.find((v) => v.sku.toUpperCase() === wanted)) ??
    product.variants.find((v) => v.id === product.selectedVariantId) ??
    product.variants.find((v) => v.isDefault) ??
    product.variants[0] ??
    null
  );
}

function matches(variant: ProductVariant, selection: Selection): boolean {
  return Object.entries(selection).every(([axis, value]) => variant.options[axis] === value);
}

export function findVariant(product: ProductDetail, selection: Selection): ProductVariant | null {
  const axes = product.attributeAxes.map((axis) => axis.slug);
  if (!axes.every((axis) => selection[axis] !== undefined)) return null;
  return product.variants.find((variant) => matches(variant, selection)) ?? null;
}

/**
 * The variant to move to when the visitor picks `value` on `axis`: the exact combination when it
 * exists, else the best variant that has the picked value (in stock first), so a pick never ends
 * on a combination that is not sold.
 */
export function selectValue(
  product: ProductDetail,
  current: ProductVariant,
  axis: string,
  value: string,
): ProductVariant {
  const exact = findVariant(product, { ...current.options, [axis]: value });
  if (exact !== null) return exact;
  const candidates = product.variants.filter((variant) => variant.options[axis] === value);
  return (
    candidates.find((variant) => variant.availability.status !== 'OUT_OF_STOCK') ??
    candidates[0] ??
    current
  );
}

export type ValueState = 'available' | 'out-of-stock' | 'not-offered';

/** How `value` on `axis` stands when combined with the other values now selected. */
export function valueState(
  product: ProductDetail,
  current: ProductVariant,
  axis: string,
  value: string,
): ValueState {
  const exact = findVariant(product, { ...current.options, [axis]: value });
  if (exact === null) return 'not-offered';
  return exact.availability.status === 'OUT_OF_STOCK' ? 'out-of-stock' : 'available';
}

/** Images for a variant, in the API's order (own, same swatch, shared); all images as fallback. */
export function imagesFor(product: ProductDetail, variant: ProductVariant | null): ProductImage[] {
  if (variant === null || variant.imageIds.length === 0) return product.images;
  const byId = new Map(product.images.map((image) => [image.id, image]));
  const own = variant.imageIds
    .map((id) => byId.get(id))
    .filter((image): image is ProductImage => image !== undefined);
  return own.length > 0 ? own : product.images;
}
