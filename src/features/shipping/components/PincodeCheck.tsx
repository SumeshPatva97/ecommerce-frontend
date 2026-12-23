import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/Button';

import { useServiceability } from '../api/shippingQueries';

const PINCODE = /^[1-9][0-9]{5}$/;

/**
 * "Check delivery" on the product page. The answer comes from `GET /shipping/serviceability`;
 * when the check itself is unavailable the visitor is told so and is not blocked.
 */
export function PincodeCheck() {
  const [value, setValue] = useState('');
  const [pincode, setPincode] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const check = useServiceability(pincode);

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const candidate = value.trim();
    const ok = PINCODE.test(candidate);
    setInvalid(!ok);
    setPincode(ok ? candidate : null);
  };

  const result = check.data;
  return (
    <div className="border-t border-line-200 py-5">
      <h2 className="mb-3 font-body text-[15px] font-semibold">Check delivery</h2>
      <form onSubmit={submit} noValidate className="flex">
        <label htmlFor="pincode" className="sr-only">
          Delivery pincode
        </label>
        <input
          id="pincode"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          placeholder="Enter pincode"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          aria-invalid={invalid}
          aria-describedby="pincode-message"
          className="min-h-12 w-full rounded-l-sm border border-r-0 border-line-400 bg-white px-4 text-[15px]"
        />
        <Button
          type="submit"
          variant="secondary"
          className="rounded-l-none"
          disabled={check.isFetching}
        >
          Check
        </Button>
      </form>
      <p id="pincode-message" aria-live="polite" className="mt-2 text-sm">
        {invalid && <span className="text-danger-600">Enter a valid 6-digit pincode.</span>}
        {!invalid && check.isError && (
          <span className="text-ink-600">
            We could not check this pincode right now. Please try again.
          </span>
        )}
        {!invalid && result && result.serviceable === true && (
          <span>
            We deliver to <b>{result.pincode}</b>
            {result.city ? ` (${result.city})` : ''}
            {result.estimatedDelivery
              ? ` in ${result.estimatedDelivery.minDays}–${result.estimatedDelivery.maxDays} days.`
              : '.'}
          </span>
        )}
        {!invalid && result && result.serviceable === false && (
          <span className="text-danger-600">Sorry, we do not deliver to {result.pincode} yet.</span>
        )}
        {!invalid && result && result.serviceable === null && (
          <span className="text-ink-600">
            Delivery to {result.pincode} could not be confirmed right now. It is checked again at
            checkout.
          </span>
        )}
      </p>
    </div>
  );
}
