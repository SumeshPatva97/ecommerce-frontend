import { useState } from 'react';
import { useNavigate } from 'react-router';

import { ErrorState } from '@/components/feedback/ErrorState';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { AddressForm, AddressLines } from '@/features/account';

import { checkoutDraft } from '../draft';
import { useCheckout } from '../useCheckout';
import { Choice } from './Choice';

/** Step 1: where the order goes. An address added here joins the customer's address book. */
export function AddressStep() {
  const { draft, addresses } = useCheckout();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);

  if (addresses.isPending) return <Skeleton className="h-40 w-full" />;
  if (addresses.isError) {
    return (
      <ErrorState
        title="We could not load your addresses."
        error={addresses.error}
        onRetry={() => void addresses.refetch()}
      />
    );
  }

  const list = addresses.data;
  const known = (id: string | null | undefined): string | undefined =>
    list.find((a) => a.id === id)?.id;
  const selected =
    known(picked) ?? known(draft.addressId) ?? (list.find((a) => a.isDefault) ?? list[0])?.id;

  if (adding || list.length === 0) {
    return (
      <section aria-labelledby="step-title">
        <h2 id="step-title" className="mb-4 text-2xl">
          Add a delivery address
        </h2>
        <AddressForm
          onSaved={(saved) => {
            setPicked(saved.id);
            setAdding(false);
          }}
          onCancel={() => (list.length === 0 ? void navigate('/cart') : setAdding(false))}
        />
      </section>
    );
  }

  return (
    <section aria-labelledby="step-title">
      <h2 id="step-title" className="mb-4 text-2xl">
        Delivery address
      </h2>
      <div role="radiogroup" aria-labelledby="step-title" className="space-y-3">
        {list.map((address) => (
          <Choice
            key={address.id}
            name="address"
            value={address.id}
            checked={address.id === selected}
            onChange={setPicked}
          >
            <AddressLines address={address} />
          </Choice>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setAdding(true)}
        className="mt-3 min-h-11 text-sm text-wine-700 underline underline-offset-4"
      >
        Add a new address
      </button>
      <div className="mt-6">
        <Button
          size="lg"
          disabled={selected === undefined}
          onClick={() => {
            if (selected === undefined) return;
            checkoutDraft.choose({ addressId: selected });
            void navigate('/checkout/shipping');
          }}
        >
          Deliver to this address
        </Button>
      </div>
    </section>
  );
}
