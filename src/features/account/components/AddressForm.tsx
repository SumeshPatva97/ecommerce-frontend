import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { FormAlert } from '@/components/feedback/FormAlert';
import { Button } from '@/components/ui/Button';
import { CheckboxField, SelectField, TextField } from '@/components/ui/Field';
import { applyApiError, type FormProblem } from '@/lib/forms';

import { useSaveAddress } from '../api/accountQueries';
import { STATES } from '../states';
import {
  addressSchema,
  EMPTY_ADDRESS,
  toAddressValues,
  type Address,
  type AddressValues,
} from '../types';

type Props = {
  /** The address being edited; leave out to add a new one. */
  address?: Address;
  /** Called with the address as the API stored it. */
  onSaved: (saved: Address) => void;
  onCancel: () => void;
};

const FIELDS = [
  'fullName',
  'phone',
  'line1',
  'line2',
  'landmark',
  'city',
  'stateCode',
  'pincode',
  'addressType',
  'companyName',
  'gstin',
] as const;

/** Add or edit a delivery address. Used by the address book and by the checkout. */
export function AddressForm({ address, onSaved, onCancel }: Props) {
  const save = useSaveAddress();
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AddressValues>({
    resolver: zodResolver(addressSchema),
    mode: 'onTouched',
    defaultValues: address === undefined ? EMPTY_ADDRESS : toAddressValues(address),
  });

  const submit = handleSubmit(async (values) => {
    setProblem(null);
    try {
      onSaved(await save.mutateAsync({ id: address?.id ?? null, values }));
    } catch (error) {
      setProblem(applyApiError(error, setError, FIELDS));
    }
  });

  return (
    <form
      onSubmit={submit}
      noValidate
      className="space-y-5"
      aria-label={address ? 'Edit address' : 'New address'}
    >
      <FormAlert problem={problem} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="Full name"
          autoComplete="name"
          required
          error={errors.fullName?.message}
          {...register('fullName')}
        />
        <TextField
          label="Mobile number"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          required
          error={errors.phone?.message}
          {...register('phone')}
        />
      </div>
      <TextField
        label="House number, building, street"
        autoComplete="address-line1"
        required
        error={errors.line1?.message}
        {...register('line1')}
      />
      <TextField
        label="Area, locality"
        autoComplete="address-line2"
        error={errors.line2?.message}
        {...register('line2')}
      />
      <TextField label="Landmark" error={errors.landmark?.message} {...register('landmark')} />
      <div className="grid gap-5 sm:grid-cols-3">
        <TextField
          label="PIN code"
          autoComplete="postal-code"
          inputMode="numeric"
          maxLength={6}
          required
          error={errors.pincode?.message}
          {...register('pincode')}
        />
        <TextField
          label="City"
          autoComplete="address-level2"
          required
          error={errors.city?.message}
          {...register('city')}
        />
        <SelectField
          label="State"
          autoComplete="address-level1"
          required
          error={errors.stateCode?.message}
          {...register('stateCode')}
        >
          <option value="">Choose…</option>
          {STATES.map((state) => (
            <option key={state.code} value={state.code}>
              {state.name}
            </option>
          ))}
        </SelectField>
      </div>
      <SelectField label="Address type" required {...register('addressType')}>
        <option value="HOME">Home</option>
        <option value="WORK">Work</option>
        <option value="OTHER">Other</option>
      </SelectField>
      <details className="border-t border-line-200 pt-4">
        <summary className="cursor-pointer text-sm font-medium text-ink-900">
          Buying for a business? Add GST details
        </summary>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <TextField
            label="Company name"
            autoComplete="organization"
            error={errors.companyName?.message}
            {...register('companyName')}
          />
          <TextField
            label="GSTIN"
            autoCapitalize="characters"
            maxLength={15}
            error={errors.gstin?.message}
            {...register('gstin')}
          />
        </div>
      </details>
      {address?.isDefault !== true && (
        <CheckboxField label="Make this my default address" {...register('isDefault')} />
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : 'Save address'}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
