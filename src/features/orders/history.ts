import type { OrderDetail, OrderStatus } from './types';

/** The way an order moves forward; used only to order steps recorded at the same moment. */
const FORWARD: readonly OrderStatus[] = [
  'PENDING_PAYMENT',
  'CONFIRMED',
  'PROCESSING',
  'PACKED',
  'SHIPPED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

/**
 * The history, oldest first. When a parcel is delivered without a separate "out for delivery"
 * update, the API records both steps with one time stamp and may return them in either order.
 */
export function historyInOrder(
  history: OrderDetail['statusHistory'],
): OrderDetail['statusHistory'] {
  return [...history].sort((a, b) => {
    const byTime = Date.parse(a.at) - Date.parse(b.at);
    if (byTime !== 0) return byTime;
    const from = FORWARD.indexOf(a.status);
    const to = FORWARD.indexOf(b.status);
    return from === -1 || to === -1 ? 0 : from - to;
  });
}
