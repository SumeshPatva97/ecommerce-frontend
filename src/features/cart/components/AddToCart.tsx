import { useState } from 'react';
import { Link } from 'react-router';

import { FormAlert } from '@/components/feedback/FormAlert';
import { Button } from '@/components/ui/Button';
import { toProblem } from '@/lib/forms';

import { useCartActions } from '../api/cartQueries';
import { QuantityStepper } from './QuantityStepper';

type Props = {
  variantId: string;
  productName: string;
  /** The most one order line may hold for this variant; 0 = cannot be bought. */
  max: number;
};

/**
 * Quantity and "Add to cart" of the product page. Remount it (`key`) when the variant changes
 * so the quantity and the last message do not carry over to another variant.
 */
export function AddToCart({ variantId, productName, max }: Props) {
  const { add } = useCartActions();
  const [quantity, setQuantity] = useState(1);
  const soldOut = max <= 0;

  const submit = (): void => {
    add.mutate({ variantId, quantity, max });
  };

  return (
    <div>
      {!soldOut && (
        <div className="mb-3 flex items-center gap-3">
          <span className="text-sm text-ink-600" aria-hidden="true">
            Quantity
          </span>
          <QuantityStepper
            value={Math.min(quantity, max)}
            max={max}
            onChange={setQuantity}
            label={`Quantity of ${productName}`}
            disabled={add.isPending}
          />
        </div>
      )}
      <Button size="lg" block disabled={soldOut || add.isPending} onClick={submit}>
        {soldOut ? 'Sold out' : add.isPending ? 'Adding…' : 'Add to cart'}
      </Button>
      <div className="mt-3" aria-live="polite">
        {add.isSuccess && add.data.added > 0 && (
          <FormAlert tone="success">
            Added to your cart.{' '}
            <Link to="/cart" className="font-medium text-wine-700 underline underline-offset-4">
              View cart
            </Link>
          </FormAlert>
        )}
        {add.isSuccess && add.data.added === 0 && (
          <FormAlert tone="info">
            Your cart already holds the most we can sell of this item ({max}).{' '}
            <Link to="/cart" className="font-medium text-wine-700 underline underline-offset-4">
              View cart
            </Link>
          </FormAlert>
        )}
        {add.isError && <FormAlert problem={toProblem(add.error)} />}
      </div>
    </div>
  );
}
