import { describe, expect, it } from 'vitest';

import { historyInOrder } from './history';
import type { OrderStatus } from './types';

const step = (status: OrderStatus, at: string) => ({ status, at, note: null });

describe('historyInOrder', () => {
  it('puts steps with the same time stamp in the order of the delivery path', () => {
    const at = '2026-12-25T08:03:10.000Z';
    const history = [
      step('SHIPPED', '2026-12-25T08:03:09.000Z'),
      step('DELIVERED', at),
      step('OUT_FOR_DELIVERY', at),
    ];
    expect(historyInOrder(history).map((h) => h.status)).toEqual([
      'SHIPPED',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
    ]);
  });

  it('otherwise keeps to the time, also when an order goes back a step', () => {
    const history = [
      step('PROCESSING', '2026-12-25T08:00:00.000Z'),
      step('CANCELLATION_REQUESTED', '2026-12-25T08:01:00.000Z'),
      step('PROCESSING', '2026-12-25T08:02:00.000Z'),
    ];
    expect(historyInOrder(history)).toEqual(history);
  });
});
