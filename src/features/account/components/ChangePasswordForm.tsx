import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { FormAlert } from '@/components/feedback/FormAlert';
import { Button } from '@/components/ui/Button';
import { CheckboxField, PasswordField } from '@/components/ui/Field';
import { PASSWORD_MIN_LENGTH } from '@/features/auth';
import { isApiError } from '@/lib/apiClient';
import { applyApiError, type FormProblem } from '@/lib/forms';

import { changePassword } from '../api/accountApi';
import { changePasswordSchema, type ChangePasswordValues } from '../types';

const EMPTY: ChangePasswordValues = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
  signOutOtherDevices: true,
};

export function ChangePasswordForm() {
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const [changed, setChanged] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    mode: 'onTouched',
    defaultValues: EMPTY,
  });

  const submit = handleSubmit(async (values) => {
    setProblem(null);
    setChanged(false);
    try {
      await changePassword(values);
      reset(EMPTY);
      setChanged(true);
    } catch (error) {
      // The API answers a wrong current password with 401 and no field: put it where it belongs.
      if (isApiError(error) && error.status === 401) {
        setError(
          'currentPassword',
          { type: 'server', message: error.message },
          { shouldFocus: true },
        );
        return;
      }
      setProblem(applyApiError(error, setError, ['currentPassword', 'newPassword']));
    }
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <FormAlert problem={problem} />
      {changed && <FormAlert tone="success">Your password has been changed.</FormAlert>}
      <PasswordField
        label="Current password"
        autoComplete="current-password"
        required
        error={errors.currentPassword?.message}
        {...register('currentPassword')}
      />
      <PasswordField
        label="New password"
        autoComplete="new-password"
        required
        hint={`At least ${PASSWORD_MIN_LENGTH} characters. Do not use your name or email address.`}
        error={errors.newPassword?.message}
        {...register('newPassword')}
      />
      <PasswordField
        label="Repeat the new password"
        autoComplete="new-password"
        required
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />
      <CheckboxField label="Sign out my other devices" {...register('signOutOtherDevices')} />
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Saving…' : 'Change password'}
      </Button>
    </form>
  );
}
