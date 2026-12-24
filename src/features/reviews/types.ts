import { z } from 'zod';

import type { PageMeta } from '@/types/api';

export type ReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

/** One row of `GET /me/reviews` (ecommerce-api `reviews.service.ts`, `listMine`). */
export type MyReview = {
  id: string;
  product: { id: string; name: string; slug: string };
  rating: number;
  title: string | null;
  body: string | null;
  status: ReviewStatus;
  /** The API keeps no reason on the review yet and always sends null. */
  rejectionReason: string | null;
  createdAt: string;
  moderatedAt: string | null;
};

export type MyReviewsPage = { items: MyReview[]; meta: PageMeta | undefined };

/** Answer of `POST /products/:productId/reviews`: PENDING unless the shop publishes at once. */
export type CreatedReview = { id: string; status: ReviewStatus; message: string };

const RATING_MISSING = 'Choose a rating from 1 to 5 stars.';

/** Mirrors the API's `CreateReviewBody` (ecommerce-api `reviews.schemas.ts`). */
export const reviewSchema = z.object({
  // The value of the chosen radio button: a whole number from 1 to 5 once it is sent. The form
  // library reports "nothing chosen" as null, hence the message for a wrong type as well.
  rating: z.string({ error: RATING_MISSING }).regex(/^[1-5]$/, RATING_MISSING),
  title: z
    .string()
    .trim()
    .max(100, 'Use at most 100 characters.')
    .refine(
      (value) => value === '' || value.length >= 3,
      'Use at least 3 characters, or leave the title empty.',
    ),
  body: z
    .string()
    .trim()
    .min(10, 'Write at least 10 characters.')
    .max(2000, 'Use at most 2,000 characters.'),
});
export type ReviewValues = z.infer<typeof reviewSchema>;

export const EMPTY_REVIEW: ReviewValues = { rating: '', title: '', body: '' };

/** What the customer is about to review, as named in the address of `/account/reviews`. */
export type ReviewTarget = {
  productId: string;
  /** The order the customer came from: gives the product's name and the purchased item. */
  orderNumber: string | null;
  /** The product page the customer came from: gives the product's name. */
  productSlug: string | null;
};

const productIdParam = z.uuid();
const ORDER_NUMBER = /^ORD-\d{6}-\d{5}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLUG_MAX_LENGTH = 160;

/**
 * Reads `?productId=<uuid>&order=<ORD-…>&product=<slug>`. The values come from the address bar,
 * so each is checked before it reaches a request: no `productId` means no form (null), a
 * malformed one is 'invalid', and a malformed optional value is left out.
 */
export function readReviewTarget(params: URLSearchParams): ReviewTarget | 'invalid' | null {
  const productId = params.get('productId');
  if (productId === null) return null;
  if (!productIdParam.safeParse(productId).success) return 'invalid';
  const order = params.get('order');
  const slug = params.get('product');
  return {
    productId,
    orderNumber: order !== null && ORDER_NUMBER.test(order) ? order : null,
    productSlug: slug !== null && slug.length <= SLUG_MAX_LENGTH && SLUG.test(slug) ? slug : null,
  };
}

/** The link to the review form. Give the order number or the product slug when one is known. */
export function writeReviewPath(input: {
  productId: string;
  orderNumber?: string;
  productSlug?: string;
}): string {
  const params = new URLSearchParams({ productId: input.productId });
  if (input.orderNumber !== undefined) params.set('order', input.orderNumber);
  if (input.productSlug !== undefined) params.set('product', input.productSlug);
  return `/account/reviews?${params.toString()}`;
}

const STATUS_LABELS: Record<ReviewStatus, string> = {
  PENDING: 'Awaiting approval',
  APPROVED: 'Published',
  REJECTED: 'Not published',
};

/** A status the storefront does not know yet is shown as the API named it, in plain words. */
export function reviewStatusLabel(status: string): string {
  return (
    (STATUS_LABELS as Record<string, string | undefined>)[status] ??
    status.charAt(0) + status.slice(1).toLowerCase().replaceAll('_', ' ')
  );
}
