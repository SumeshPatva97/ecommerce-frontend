import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { FormAlert } from '@/components/feedback/FormAlert';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { applyApiError, type FormProblem } from '@/lib/forms';

import { useUpdateMe } from '../api/accountQueries';
import { profileSchema, type Me, type ProfileValues } from '../types';

/** Name and mobile number. The email address is the sign-in name and cannot be changed here. */
export function ProfileForm({ me }: { me: Me }) {
  const update = useUpdateMe();
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const [saved, setSaved] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    mode: 'onTouched',
    defaultValues: { firstName: me.firstName, lastName: me.lastName ?? '', phone: me.phone ?? '' },
  });

  const submit = handleSubmit(async (values) => {
    setProblem(null);
    setSaved(false);
    try {
      const next = await update.mutateAsync(values);
      reset({ firstName: next.firstName, lastName: next.lastName ?? '', phone: next.phone ?? '' });
      setSaved(true);
    } catch (error) {
      setProblem(applyApiError(error, setError, ['firstName', 'lastName', 'phone']));
    }
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <FormAlert problem={problem} />
      {saved && <FormAlert tone="success">Your details are saved.</FormAlert>}
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="First name"
          autoComplete="given-name"
          required
          error={errors.firstName?.message}
          {...register('firstName')}
        />
        <TextField
          label="Last name"
          autoComplete="family-name"
          error={errors.lastName?.message}
          {...register('lastName')}
        />
      </div>
      <TextField
        label="Email address"
        value={me.email}
        readOnly
        disabled
        required
        hint={
          me.emailVerified
            ? 'Verified. The email address cannot be changed here.'
            : 'Not verified yet. The email address cannot be changed here.'
        }
      />
      <TextField
        label="Mobile number"
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        error={errors.phone?.message}
        {...register('phone')}
      />
      <Button type="submit" disabled={isSubmitting || !isDirty}>
        {isSubmitting ? 'Saving…' : 'Save changes'}
      </Button>
    </form>
  );
}
