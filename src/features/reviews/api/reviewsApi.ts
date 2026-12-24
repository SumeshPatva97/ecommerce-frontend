import { api } from '@/lib/apiClient';
import type { PageMeta } from '@/types/api';

import type { CreatedReview, MyReview, MyReviewsPage, ReviewValues } from '../types';

export const MY_REVIEWS_PAGE_SIZE = 10;

export async function getMyReviews(page: number, signal?: AbortSignal): Promise<MyReviewsPage> {
  const result = await api.get<MyReview[], PageMeta>('/me/reviews', {
    params: { page, limit: MY_REVIEWS_PAGE_SIZE },
    signal,
  });
  return { items: result.data, meta: result.meta };
}

export type NewReview = {
  productId: string;
  values: ReviewValues;
  /** The delivered order item the review is about; without it the API picks the latest one. */
  orderItemId?: string;
};

/** The API refuses unknown keys and an empty title, so only what was filled in is sent. */
export async function createReview({
  productId,
  values,
  orderItemId,
}: NewReview): Promise<CreatedReview> {
  const body = {
    rating: Number(values.rating),
    ...(values.title === '' ? {} : { title: values.title }),
    body: values.body,
    ...(orderItemId === undefined ? {} : { orderItemId }),
  };
  return (await api.post<CreatedReview>(`/products/${productId}/reviews`, body)).data;
}
