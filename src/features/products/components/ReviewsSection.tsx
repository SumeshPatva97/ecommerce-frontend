import { useState } from 'react';
import { Link } from 'react-router';

import { ErrorState } from '@/components/feedback/ErrorState';
import { Button, buttonClasses } from '@/components/ui/Button';
import { Stars } from '@/components/ui/Rating';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatDate } from '@/lib/dates';
import { loginUrl } from '@/lib/returnTo';
import { useSessionStore } from '@/stores/sessionStore';

import { useProduct, useReviews } from '../api/productsQueries';

/**
 * The way to the review form, which lives in the account (`/account/reviews`). The storefront
 * cannot know who may review — the API decides when the review is sent — so the entry is offered
 * to everyone, with the rule beside it. An anonymous visitor signs in first and lands on the form.
 */
function WriteReviewEntry({ slug }: { slug: string }) {
  const status = useSessionStore((state) => state.status);
  // The product page has loaded this product already: the cached answer gives its id.
  const productId = useProduct(slug).data?.id;
  // Nothing while the session is still being restored: the label would flip under the visitor.
  if (productId === undefined || status === 'unknown') return null;
  const form = `/account/reviews?${new URLSearchParams({ productId, product: slug }).toString()}`;
  return (
    <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2">
      <Link
        to={status === 'authenticated' ? form : loginUrl(form)}
        className={buttonClasses({ variant: 'secondary', size: 'sm' })}
      >
        {status === 'authenticated' ? 'Write a review' : 'Sign in to write a review'}
      </Link>
      <p className="text-sm text-ink-600">
        Only customers who have received this piece can review it.
      </p>
    </div>
  );
}

/** Published reviews of a product, with the way to write one. */
export function ReviewsSection({ slug }: { slug: string }) {
  const [page, setPage] = useState(1);
  const reviews = useReviews(slug, page);
  const summary = reviews.data?.meta?.summary;
  const totalPages = reviews.data?.meta?.totalPages ?? 0;

  return (
    <section id="reviews" aria-labelledby="reviews-title" className="scroll-mt-40 py-12">
      <h2 id="reviews-title" className="mb-6">
        Customer reviews
      </h2>
      <WriteReviewEntry slug={slug} />
      {reviews.isPending ? (
        <Skeleton className="h-24 w-full max-w-xl" />
      ) : reviews.isError ? (
        <ErrorState
          title="We could not load the reviews."
          error={reviews.error}
          onRetry={() => void reviews.refetch()}
        />
      ) : summary === undefined || summary.count === 0 ? (
        <p className="text-sm text-ink-600">There are no reviews for this piece yet.</p>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
          <div>
            <p className="flex items-center gap-3">
              <span className="font-display text-5xl font-semibold">
                {Number(summary.average).toFixed(1)}
              </span>
              <span>
                <Stars rating={Number(summary.average)} />
                <span className="block text-sm text-ink-600">
                  Based on {summary.count} {summary.count === 1 ? 'review' : 'reviews'}
                </span>
              </span>
            </p>
            <ul className="mt-4 space-y-1 text-sm">
              {[5, 4, 3, 2, 1].map((stars) => {
                const n = summary.distribution[String(stars)] ?? 0;
                return (
                  <li key={stars} className="grid grid-cols-[3rem_1fr_2rem] items-center gap-2">
                    <span>{stars} star</span>
                    <span className="h-2 overflow-hidden rounded-full bg-line-200">
                      <span
                        className="block h-full bg-gold-500"
                        style={{ width: `${summary.count === 0 ? 0 : (n / summary.count) * 100}%` }}
                      />
                    </span>
                    <span className="text-right text-ink-600">{n}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          <div>
            <ul className="divide-y divide-line-200">
              {(reviews.data?.items ?? []).map((review) => (
                <li key={review.id} className="py-4 first:pt-0">
                  <Stars rating={review.rating} />
                  {review.title && (
                    <h3 className="mt-1 font-body text-base font-semibold">{review.title}</h3>
                  )}
                  {review.body && <p className="mt-1 whitespace-pre-line text-sm">{review.body}</p>}
                  <p className="mt-2 text-xs text-ink-600">
                    {review.authorName}
                    {review.isVerifiedPurchase && ' · Verified purchase'}
                    {formatDate(review.createdAt) !== '' && ` · ${formatDate(review.createdAt)}`}
                    {review.variantName && ` · ${review.variantName}`}
                  </p>
                </li>
              ))}
            </ul>
            {totalPages > 1 && (
              <div className="mt-4 flex items-center gap-3">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  Previous
                </Button>
                <span className="text-sm text-ink-600">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
