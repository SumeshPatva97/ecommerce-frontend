import { Link, Navigate, useParams, useSearchParams } from 'react-router';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Container } from '@/components/layout/Container';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { buttonClasses } from '@/components/ui/Button';
import { Media } from '@/components/ui/Media';
import { Pagination } from '@/components/ui/Pagination';
import { Seo } from '@/components/ui/Seo';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  CancelOrder,
  Invoices,
  OrderList,
  OrderTotalsList,
  SnapshotAddress,
  StatusBadge,
  statusLabel,
  TrackingPanel,
  useOrder,
  useOrders,
  historyInOrder,
} from '@/features/orders';
import { writeReviewPath } from '@/features/reviews';
import { isNotFound } from '@/lib/apiClient';
import { formatDate, formatDateTime } from '@/lib/dates';
import { formatINR } from '@/lib/money';

import { NotFoundContent } from './NotFoundPage';

/** `/account/orders` — the customer's orders, newest first, ten to a page (`?page=`). */
export function OrdersPage() {
  const [searchParams] = useSearchParams();
  const requested = Number(searchParams.get('page') ?? '1');
  const page = Number.isInteger(requested) && requested >= 1 ? requested : 1;
  const orders = useOrders(page);
  return (
    <>
      <Seo title="Your orders" noindex />
      <h1 className="mb-6 text-[clamp(1.75rem,3vw,2.25rem)]">Your orders</h1>
      {orders.isPending && <Skeleton className="h-40 w-full" />}
      {orders.isError && (
        <ErrorState
          title="We could not load your orders."
          error={orders.error}
          onRetry={() => void orders.refetch()}
        />
      )}
      {orders.data &&
        (orders.data.orders.length === 0 ? (
          <EmptyState
            title="No orders yet"
            action={
              <Link to="/" className={buttonClasses({ variant: 'secondary' })}>
                Start shopping
              </Link>
            }
          >
            When you place an order it appears here.
          </EmptyState>
        ) : (
          <>
            <OrderList orders={orders.data.orders} />
            {(orders.data.meta?.totalPages ?? 1) > 1 && (
              <div className="mt-6">
                <Pagination
                  page={page}
                  totalPages={orders.data.meta?.totalPages ?? 1}
                  hrefFor={(n) => (n === 1 ? '/account/orders' : `/account/orders?page=${n}`)}
                />
              </div>
            )}
          </>
        ))}
    </>
  );
}

/** `/account/orders/:orderNumber` is an alias of `/orders/:orderNumber` (routing rule 3). */
export function OrderAliasRedirect() {
  const { orderNumber = '' } = useParams();
  return <Navigate to={`/orders/${orderNumber}`} replace />;
}

/** `/orders/:orderNumber` — one order: what, where, how far along, and what can be done. */
export function OrderDetailPage() {
  const { orderNumber = '' } = useParams();
  const order = useOrder(orderNumber);

  if (order.isPending) {
    return (
      <Container className="py-8">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="mt-6 h-48 w-full" />
      </Container>
    );
  }
  if (order.isError) {
    // Someone else's order answers exactly like an order that does not exist.
    return isNotFound(order.error) ? (
      <NotFoundContent title="Order not found" message="We could not find this order." />
    ) : (
      <ErrorState
        title="We could not load this order."
        error={order.error}
        onRetry={() => void order.refetch()}
      />
    );
  }

  const data = order.data;
  const { actions } = data;
  return (
    <Container className="pb-12">
      <Seo title={`Order ${data.orderNumber}`} noindex />
      <Breadcrumbs
        items={[
          { label: 'Your account', to: '/account' },
          { label: 'Orders', to: '/account/orders' },
          { label: data.orderNumber },
        ]}
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-[clamp(1.75rem,3vw,2.5rem)]">Order {data.orderNumber}</h1>
        <StatusBadge status={data.status} />
      </div>
      <p className="mt-1 text-sm text-ink-600">
        Placed on {formatDate(data.placedAt)} ·{' '}
        {/* The method only: whether it is paid is the status beside the heading. */}
        {data.paymentMethod === 'COD' ? 'Cash on delivery' : 'Online payment'}
        {data.shippingMethod && ` · ${data.shippingMethod}`}
      </p>

      {(actions.canRetryPayment || actions.canCancel || actions.canRequestCancellation) && (
        <div className="mt-5 flex flex-wrap items-start gap-3">
          {actions.canRetryPayment && data.paymentMethod === 'ONLINE' && (
            <Link
              to={`/checkout/payment-status/${data.orderNumber}`}
              className={buttonClasses({ size: 'sm' })}
            >
              Complete payment
            </Link>
          )}
          {(actions.canCancel || actions.canRequestCancellation) && (
            <CancelOrder
              orderNumber={data.orderNumber}
              mode={actions.canCancel ? 'direct' : 'request'}
            />
          )}
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <div>
          <section aria-labelledby="items-title">
            <h2 id="items-title" className="mb-2 text-xl">
              Items
            </h2>
            <ul className="divide-y divide-line-200 border-y border-line-200">
              {data.items.map((item) => (
                <li key={item.id} className="grid grid-cols-[64px_minmax(0,1fr)_auto] gap-4 py-4">
                  <Media src={item.imageUrl} alt="" sizes="64px" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink-900">{item.productName}</p>
                    <p className="text-sm text-ink-600">
                      {item.variantName.toLowerCase() !== 'default' && `${item.variantName} · `}
                      {formatINR(item.unitPrice)} × {item.quantity}
                    </p>
                    {item.quantityCancelled > 0 && (
                      <p className="text-sm text-ink-600">{item.quantityCancelled} cancelled</p>
                    )}
                    {item.quantityRefunded > 0 && (
                      <p className="text-sm text-ink-600">{item.quantityRefunded} refunded</p>
                    )}
                    {/* Offered for every piece of a delivered order; the API refuses a second review. */}
                    {actions.reviewableProductIds.includes(item.productId) && (
                      <Link
                        to={writeReviewPath({
                          productId: item.productId,
                          orderNumber: data.orderNumber,
                        })}
                        aria-label={`Write a review of ${item.productName}`}
                        className="mt-1 inline-block text-sm text-wine-700 underline underline-offset-4"
                      >
                        Write a review
                      </Link>
                    )}
                  </div>
                  <p className="text-sm font-semibold tabular-nums">{formatINR(item.lineTotal)}</p>
                </li>
              ))}
            </ul>
          </section>

          {data.statusHistory.length > 0 && (
            <section aria-labelledby="history-title" className="mt-8">
              <h2 id="history-title" className="mb-2 text-xl">
                Order history
              </h2>
              <ol className="space-y-2">
                {historyInOrder(data.statusHistory).map((entry) => (
                  <li key={`${entry.at}-${entry.status}`} className="text-sm">
                    <span className="font-medium text-ink-900">{statusLabel(entry.status)}</span>
                    <span className="text-ink-600"> · {formatDateTime(entry.at)}</span>
                    {entry.note && <span className="block text-ink-600">{entry.note}</span>}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {data.shipments.length > 0 && <TrackingPanel orderNumber={data.orderNumber} />}
          <Invoices order={data} />

          {data.refunds.length > 0 && (
            <section aria-labelledby="refunds-title" className="mt-8">
              <h2 id="refunds-title" className="mb-2 text-xl">
                Refunds
              </h2>
              <ul className="divide-y divide-line-200 border-y border-line-200">
                {data.refunds.map((refund) => (
                  <li key={refund.refundNumber} className="flex justify-between gap-4 py-3 text-sm">
                    <span>
                      {refund.refundNumber}
                      <span className="text-ink-600"> · {statusLabel(refund.status)}</span>
                    </span>
                    <span className="tabular-nums">{formatINR(refund.amount)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <section aria-labelledby="totals-title" className="rounded-sm bg-blush-50 p-5">
            <h2 id="totals-title" className="mb-2 text-xl">
              Order total
            </h2>
            <OrderTotalsList order={data} />
          </section>
          <section aria-labelledby="ship-title">
            <h2 id="ship-title" className="mb-2 text-xl">
              Delivery address
            </h2>
            <SnapshotAddress address={data.shippingAddress} />
          </section>
          {data.customerNote && (
            <section aria-labelledby="note-title">
              <h2 id="note-title" className="mb-2 text-xl">
                Your note
              </h2>
              <p className="whitespace-pre-line text-sm text-ink-900">{data.customerNote}</p>
            </section>
          )}
        </aside>
      </div>
    </Container>
  );
}
