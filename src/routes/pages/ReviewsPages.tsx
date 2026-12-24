import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { FormAlert } from '@/components/feedback/FormAlert';
import { Seo } from '@/components/ui/Seo';
import {
  MyReviewsList,
  readReviewTarget,
  WriteReview,
  type CreatedReview,
} from '@/features/reviews';

/** The parameters that open the form; `page` belongs to the list below it. */
const FORM_PARAMS = ['productId', 'order', 'product'] as const;

function readPage(raw: string | null): number {
  return raw !== null && /^[1-9]\d{0,5}$/.test(raw) ? Number(raw) : 1;
}

/** Says what the API did with the review: held for approval, or published at once. */
function sentMessage(created: CreatedReview): string {
  if (created.status === 'PENDING') {
    return 'Thank you. Your review has been received and will appear on the product page once it is approved.';
  }
  if (created.status === 'APPROVED') {
    return 'Thank you. Your review is now published on the product page.';
  }
  return created.message;
}

/**
 * `/account/reviews` — the customer's reviews, and the form for a new one when the address names
 * a product: `?productId=<uuid>`, with `&order=<ORD-…>` or `&product=<slug>` to show its name.
 */
export function MyReviewsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [sent, setSent] = useState<CreatedReview | null>(null);
  const sentRef = useRef<HTMLDivElement>(null);
  const target = readReviewTarget(searchParams);
  const page = readPage(searchParams.get('page'));

  // The form is gone once the review is sent: move the focus to what replaced it.
  const shownSent = target === null ? sent : null;
  useEffect(() => {
    if (shownSent !== null) sentRef.current?.focus();
  }, [shownSent]);

  const hrefFor = (next: number): string => {
    const params = new URLSearchParams(searchParams);
    if (next <= 1) params.delete('page');
    else params.set('page', String(next));
    const query = params.toString();
    return query === '' ? '/account/reviews' : `/account/reviews?${query}`;
  };

  const onSent = (created: CreatedReview): void => {
    setSent(created);
    // Close the form in the address too, so a reload does not offer the same review again,
    // and go back to the first page, where the new review is listed.
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current);
        for (const name of [...FORM_PARAMS, 'page']) params.delete(name);
        return params;
      },
      { replace: true },
    );
  };

  return (
    <>
      <Seo title="Your reviews" noindex />
      <h1 className="mb-6 text-[32px] leading-tight md:text-[40px]">Your reviews</h1>
      <div className="space-y-6">
        {target === 'invalid' && (
          <FormAlert>
            This review link is not valid. Open the order from{' '}
            <Link to="/account/orders">your orders</Link> and choose the piece you want to review.
          </FormAlert>
        )}
        {target !== null && target !== 'invalid' && (
          <section
            aria-labelledby="write-review-title"
            className="border border-line-200 bg-white p-5 md:p-8"
          >
            <h2 id="write-review-title" className="mb-5 text-2xl">
              Write a review
            </h2>
            <WriteReview target={target} onSent={onSent} />
          </section>
        )}
        {shownSent !== null && (
          <div ref={sentRef} tabIndex={-1}>
            <FormAlert tone="success">{sentMessage(shownSent)}</FormAlert>
          </div>
        )}
        <section aria-labelledby="my-reviews-title">
          {/* Needed as a visible heading only while the form stands above the list. */}
          <h2 id="my-reviews-title" className={target === null ? 'sr-only' : 'mb-5 text-2xl'}>
            Reviews you have written
          </h2>
          <MyReviewsList page={page} hrefFor={hrefFor} />
        </section>
      </div>
    </>
  );
}
