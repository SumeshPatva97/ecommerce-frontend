import type { Money } from '@/types/api';

const MONEY_PATTERN = /^(\d+)(?:\.(\d{1,2}))?$/;

/**
 * "1499.00" → 149900. Display helpers compare amounts in integer paise; the storefront never
 * computes an authoritative price (FRONTEND_STRUCTURE.md §3). Returns null for anything that is
 * not a plain non-negative amount.
 */
export function toPaise(value: Money): number | null {
  const match = MONEY_PATTERN.exec(value.trim());
  if (!match) return null;
  const rupees = Number(match[1]);
  const paise = Number((match[2] ?? '').padEnd(2, '0'));
  return rupees * 100 + paise;
}

const whole = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});
const withPaise = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** formatINR("1499.00") → "₹1,499"; formatINR("1499.50") → "₹1,499.50". */
export function formatINR(value: Money): string {
  const paise = toPaise(value);
  if (paise === null) return value;
  return paise % 100 === 0 ? whole.format(paise / 100) : withPaise.format(paise / 100);
}

/** True when `mrp` is a higher amount than `price` (a struck-through MRP is worth showing). */
export function isDiscounted(price: Money, mrp: Money | null | undefined): boolean {
  if (mrp === null || mrp === undefined) return false;
  const a = toPaise(price);
  const b = toPaise(mrp);
  return a !== null && b !== null && b > a;
}
