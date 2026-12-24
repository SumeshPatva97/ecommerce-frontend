import { Link } from 'react-router';

import { Skeleton } from '@/components/ui/Skeleton';
import { useOrder } from '@/features/orders';
import { useProduct } from '@/features/products';

import type { CreatedReview, ReviewTarget } from '../types';
import { ReviewForm } from './ReviewForm';

/**
 * The product's name by its slug. The slug comes from the address bar, so the name is shown only
 * when the API says that slug belongs to the product being reviewed.
 */
function ProductFromSlug({ slug, productId }: { slug: string; productId: string }) {
  const product = useProduct(slug);
  if (product.data?.id !== productId) return null;
  return (
    <p className="mb-5 text-sm text-ink-900">
      You are reviewing <Link to={`/p/${product.data.slug}`}>{product.data.name}</Link>.
    </p>
  );
}

type Props = { target: ReviewTarget; onSent: (created: CreatedReview) => void };

/**
 * The review form with what the page can find out about its product. The API has no product
 * lookup by id, so the name comes from the customer's order or from the product's page; without
 * either the form still works and only the name is missing.
 */
export function WriteReview({ target, onSent }: Props) {
  const { productId, orderNumber, productSlug } = target;
  const order = useOrder(orderNumber ?? '');
  if (orderNumber !== null && order.isPending) return <Skeleton className="h-72" />;

  // An order that cannot be read (not this customer's, or a failure) only costs the name.
  const line = order.data?.items.find((item) => item.productId === productId);
  const reviewable = order.data?.actions.reviewableProductIds.includes(productId) === true;
  return (
    <>
      {line !== undefined ? (
        <p className="mb-5 text-sm text-ink-900">
          You are reviewing <strong className="font-semibold">{line.productName}</strong> from order{' '}
          {orderNumber}.
        </p>
      ) : (
        productSlug !== null && <ProductFromSlug slug={productSlug} productId={productId} />
      )}
      <ReviewForm
        // A different product is a different review: start from an empty form.
        key={productId}
        productId={productId}
        orderItemId={line !== undefined && reviewable ? line.id : undefined}
        onSent={onSent}
      />
      <p className="mt-5 text-[13px] text-ink-600">
        Only customers who have received a piece can review it, once per piece.
      </p>
    </>
  );
}
