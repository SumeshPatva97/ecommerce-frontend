import { Skeleton } from '@/components/ui/Skeleton';
import { formatDateTime } from '@/lib/dates';

import { useTracking } from '../api/ordersQueries';
import { statusLabel } from '../types';

/** Where the parcels are: the courier's events as the API recorded them. */
export function TrackingPanel({ orderNumber }: { orderNumber: string }) {
  const tracking = useTracking(orderNumber, true);
  return (
    <section aria-labelledby="tracking-title" className="mt-8">
      <h2 id="tracking-title" className="mb-2 text-xl">
        Delivery tracking
      </h2>
      {tracking.isPending && <Skeleton className="h-20 w-full" />}
      {tracking.isError && (
        <p className="text-sm text-ink-600">
          Tracking details could not be loaded just now.{' '}
          <button
            type="button"
            onClick={() => void tracking.refetch()}
            className="text-wine-700 underline underline-offset-4"
          >
            Try again
          </button>
        </p>
      )}
      {tracking.data?.shipments.map((shipment) => (
        <div key={shipment.shipmentNumber} className="mb-4 border border-line-200 bg-white p-4">
          <p className="text-sm text-ink-900">
            <span className="font-medium">{statusLabel(shipment.status)}</span>
            {shipment.courier && <span className="text-ink-600"> · {shipment.courier}</span>}
            {shipment.awb && <span className="text-ink-600"> · AWB {shipment.awb}</span>}
          </p>
          {shipment.trackingUrl && (
            <a
              href={shipment.trackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-block text-sm text-wine-700 underline underline-offset-4"
            >
              Track on the courier&rsquo;s site
            </a>
          )}
          {shipment.events.length === 0 ? (
            <p className="mt-2 text-sm text-ink-600">No courier updates yet.</p>
          ) : (
            <ol className="mt-3 space-y-2">
              {[...shipment.events].reverse().map((event) => (
                <li key={`${event.at}-${event.status}`} className="text-sm">
                  <span className="text-ink-900">{statusLabel(event.status)}</span>
                  {event.description && (
                    <span className="block text-ink-600">{event.description}</span>
                  )}
                  <span className="block text-xs text-ink-600">
                    {formatDateTime(event.at)}
                    {event.location && ` · ${event.location}`}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      ))}
    </section>
  );
}
