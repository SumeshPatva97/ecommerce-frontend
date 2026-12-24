import { Link } from 'react-router';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { buttonClasses } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import { Stars } from '@/components/ui/Rating';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/dates';

import { useMyReviews } from '../api/reviewsQueries';
import { reviewStatusLabel, type MyReview } from '../types';

function StatusChip({ status }: { status: MyReview['status'] }) {
  return (
    <span
      className={cn(
        'inline-block rounded-full px-3 py-1 text-xs font-semibold',
        status === 'APPROVED'
          ? 'bg-success-50 text-success-800'
          : status === 'PENDING'
            ? 'bg-warning-50 text-warning-700'
            : 'bg-line-200 text-ink-900',
      )}
    >
      {reviewStatusLabel(status)}
    </span>
  );
}

/** What the status means for the customer; nothing to add once the review is published. */
function StatusNote({ review }: { review: MyReview }) {
  if (review.status === 'PENDING') {
    return <p>It will appear on the product page once it is approved.</p>;
  }
  if (review.status === 'REJECTED') {
    return (
      <p>
        This review was not approved, so it is not shown on the product page.
        {review.rejectionReason !== null && ` Reason: ${review.rejectionReason}`}
      </p>
    );
  }
  return null;
}

function ReviewCard({ review }: { review: MyReview }) {
  const date = formatDate(review.createdAt);
  return (
    <li className="border border-line-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="font-body text-base font-semibold">
          <Link to={`/p/${review.product.slug}`}>{review.product.name}</Link>
        </h3>
        <StatusChip status={review.status} />
      </div>
      <Stars rating={review.rating} className="mt-2" />
      {/* Customer-written text: always rendered as text, never as HTML. */}
      {review.title && <p className="mt-2 text-sm font-semibold text-ink-900">{review.title}</p>}
      {review.body && (
        <p className="mt-1 whitespace-pre-line text-sm text-ink-900">{review.body}</p>
      )}
      <div className="mt-3 space-y-1 text-xs text-ink-600">
        {date !== '' && <p>Written on {date}</p>}
        <StatusNote review={review} />
      </div>
    </li>
  );
}

type Props = { page: number; hrefFor: (page: number) => string };

/** Every review the customer wrote, newest first, with where each one stands. */
export function MyReviewsList({ page, hrefFor }: Props) {
  const reviews = useMyReviews(page);

  if (reviews.isPending) {
    return (
      <div aria-busy="true" className="space-y-4">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
    );
  }
  if (reviews.isError) {
    return (
      <ErrorState
        title="We could not load your reviews."
        error={reviews.error}
        onRetry={() => void reviews.refetch()}
      />
    );
  }

  const { items, meta } = reviews.data;
  if (items.length === 0) {
    // The API answers a page past the last one with an empty list, not with an error.
    return (meta?.totalItems ?? 0) > 0 ? (
      <EmptyState
        title="There is nothing on this page"
        action={
          <Link to={hrefFor(1)} className={buttonClasses({ variant: 'secondary' })}>
            Go to the first page
          </Link>
        }
      />
    ) : (
      <EmptyState
        title="No reviews yet"
        action={
          <Link to="/account/orders" className={buttonClasses({ variant: 'secondary' })}>
            Go to your orders
          </Link>
        }
      >
        Review pieces from your delivered orders.
      </EmptyState>
    );
  }

  return (
    <>
      <ul
        aria-label="Your reviews"
        className={cn('space-y-4', reviews.isPlaceholderData && 'opacity-60')}
      >
        {items.map((review) => (
          <ReviewCard key={review.id} review={review} />
        ))}
      </ul>
      <Pagination page={page} totalPages={meta?.totalPages ?? 1} hrefFor={hrefFor} />
    </>
  );
}
