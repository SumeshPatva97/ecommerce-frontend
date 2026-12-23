import { useState } from 'react';

import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { FormAlert } from '@/components/feedback/FormAlert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { isApiError } from '@/lib/apiClient';

import { useAddresses, useDeleteAddress, useSetDefaultAddress } from '../api/accountQueries';
import type { Address } from '../types';
import { AddressForm } from './AddressForm';

const TYPE_LABEL = { HOME: 'Home', WORK: 'Work', OTHER: 'Other' } as const;

/** The lines of an address as they are written on a parcel. */
export function AddressLines({ address }: { address: Address }) {
  return (
    <address className="text-sm not-italic leading-relaxed text-ink-900">
      <span className="font-medium">{address.fullName}</span>
      <br />
      {address.line1}
      {address.line2 !== null && <>, {address.line2}</>}
      {address.landmark !== null && (
        <>
          <br />
          Near {address.landmark}
        </>
      )}
      <br />
      {address.city}, {address.stateName} {address.pincode}
      <br />
      <span className="text-ink-600">Mobile: {address.phone}</span>
      {address.gstin !== null && (
        <>
          <br />
          <span className="text-ink-600">GSTIN: {address.gstin}</span>
        </>
      )}
    </address>
  );
}

function AddressCard({ address, onEdit }: { address: Address; onEdit: () => void }) {
  const remove = useDeleteAddress();
  const makeDefault = useSetDefaultAddress();
  const [confirming, setConfirming] = useState(false);
  const failure = remove.error ?? makeDefault.error;
  const busy = remove.isPending || makeDefault.isPending;

  return (
    <li className="flex flex-col border border-line-200 bg-white p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {address.addressType !== null && (
          <span className="text-xs uppercase tracking-label text-ink-600">
            {TYPE_LABEL[address.addressType]}
          </span>
        )}
        {address.isDefault && <Badge tone="best">Default</Badge>}
      </div>
      <AddressLines address={address} />
      {failure !== null && (
        <FormAlert
          className="mt-3"
          problem={{
            message: isApiError(failure) ? failure.message : 'That did not work. Please try again.',
            requestId: null,
          }}
        />
      )}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line-200 pt-4 text-sm">
        {confirming ? (
          <>
            <span>Remove this address?</span>
            <Button
              size="sm"
              disabled={busy}
              onClick={() => remove.mutate(address.id, { onSettled: () => setConfirming(false) })}
            >
              {remove.isPending ? 'Removing…' : 'Yes, remove'}
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>
              Keep it
            </Button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="text-wine-700 underline"
              aria-label={`Edit address of ${address.fullName}, ${address.pincode}`}
              onClick={onEdit}
            >
              Edit
            </button>
            <button
              type="button"
              className="text-wine-700 underline"
              aria-label={`Remove address of ${address.fullName}, ${address.pincode}`}
              onClick={() => setConfirming(true)}
            >
              Remove
            </button>
            {!address.isDefault && (
              <button
                type="button"
                className="text-wine-700 underline disabled:opacity-50"
                disabled={busy}
                onClick={() => makeDefault.mutate(address.id)}
              >
                {makeDefault.isPending ? 'Saving…' : 'Make default'}
              </button>
            )}
          </>
        )}
      </div>
    </li>
  );
}

/** The saved delivery addresses: list, add, edit, remove, choose the default. */
export function AddressBook() {
  const { data, isPending, isError, error, refetch } = useAddresses();
  const [editing, setEditing] = useState<'new' | string | null>(null);

  if (isPending) {
    return (
      <div className="grid gap-4 md:grid-cols-2" role="status" aria-label="Loading your addresses">
        <Skeleton className="h-44" />
        <Skeleton className="h-44" />
      </div>
    );
  }
  if (isError) {
    return (
      <ErrorState
        title="We could not load your addresses."
        error={error}
        onRetry={() => void refetch()}
      />
    );
  }

  if (editing !== null) {
    const address = data.find((item) => item.id === editing);
    return (
      <div className="border border-line-200 bg-white p-5 md:p-8">
        <h2 className="mb-6 text-2xl">{address ? 'Edit address' : 'Add a new address'}</h2>
        <AddressForm
          key={editing}
          address={address}
          onSaved={() => setEditing(null)}
          onCancel={() => setEditing(null)}
        />
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <EmptyState
        title="No saved addresses yet"
        action={<Button onClick={() => setEditing('new')}>Add an address</Button>}
      >
        Save an address to check out faster.
      </EmptyState>
    );
  }

  return (
    <>
      <ul className="grid gap-4 md:grid-cols-2">
        {data.map((address) => (
          <AddressCard key={address.id} address={address} onEdit={() => setEditing(address.id)} />
        ))}
      </ul>
      <Button variant="secondary" className="mt-6" onClick={() => setEditing('new')}>
        Add a new address
      </Button>
    </>
  );
}
