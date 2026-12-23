import { useId, useState, type FormEvent } from 'react';

import { FormAlert } from '@/components/feedback/FormAlert';
import { Button } from '@/components/ui/Button';
import { toProblem } from '@/lib/forms';
import { formatINR } from '@/lib/money';

import { useCartActions } from '../api/cartQueries';
import type { Cart } from '../types';

/** Apply or remove the one coupon a cart may carry. The API decides whether a code is valid. */
export function CouponBox({ coupon }: { coupon: Cart['coupon'] }) {
  const { coupon: mutation } = useCartActions();
  const [code, setCode] = useState('');
  const inputId = useId();

  if (coupon !== null) {
    return (
      <div className="rounded-sm border border-line-200 bg-white p-4">
        <p className="text-sm">
          Coupon <strong className="font-semibold">{coupon.code}</strong> applied — you save{' '}
          <span className="tabular-nums">{formatINR(coupon.discount)}</span>.
        </p>
        {coupon.description && <p className="mt-1 text-xs text-ink-600">{coupon.description}</p>}
        <button
          type="button"
          disabled={mutation.isPending}
          onClick={() => mutation.mutate(null)}
          className="mt-2 min-h-11 text-sm text-wine-700 underline underline-offset-4 disabled:opacity-50"
        >
          Remove coupon
        </button>
        {mutation.isError && <FormAlert className="mt-2" problem={toProblem(mutation.error)} />}
      </div>
    );
  }

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    const value = code.trim();
    if (value === '') return;
    mutation.mutate(value, { onSuccess: () => setCode('') });
  };

  return (
    <form onSubmit={submit} noValidate className="rounded-sm border border-line-200 bg-white p-4">
      <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-ink-900">
        Coupon code
      </label>
      <div className="flex gap-2">
        <input
          id={inputId}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={40}
          className="h-12 min-w-0 flex-1 rounded-sm border border-line-400 bg-white px-3 text-base uppercase text-ink-900"
        />
        <Button type="submit" variant="secondary" disabled={mutation.isPending}>
          {mutation.isPending ? 'Checking…' : 'Apply'}
        </Button>
      </div>
      {mutation.isError && <FormAlert className="mt-2" problem={toProblem(mutation.error)} />}
    </form>
  );
}
