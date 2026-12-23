import { Link } from 'react-router';

import { formatDate } from '@/lib/dates';
import { formatINR } from '@/lib/money';

import type { OrderListItem } from '../types';
import { StatusBadge } from './OrderParts';

export function OrderList({ orders }: { orders: OrderListItem[] }) {
  return (
    <ul aria-label="Your orders" className="divide-y divide-line-200 border-y border-line-200">
      {orders.map((order) => (
        <li key={order.orderNumber} className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4">
          <div className="min-w-0 flex-1">
            <Link
              to={`/orders/${order.orderNumber}`}
              className="font-medium text-ink-900 underline-offset-4 hover:underline"
            >
              Order {order.orderNumber}
            </Link>
            <p className="text-sm text-ink-600">
              {formatDate(order.placedAt)} · {order.itemCount}{' '}
              {order.itemCount === 1 ? 'item' : 'items'}
            </p>
          </div>
          <StatusBadge status={order.status} />
          <span className="text-base font-semibold tabular-nums">
            {formatINR(order.grandTotal)}
          </span>
        </li>
      ))}
    </ul>
  );
}
