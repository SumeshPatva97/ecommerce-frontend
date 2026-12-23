import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';

import { FormAlert } from '@/components/feedback/FormAlert';
import { Button, buttonClasses } from '@/components/ui/Button';
import { PasswordField } from '@/components/ui/Field';
import { isApiError } from '@/lib/apiClient';
import { applyApiError, type FormProblem } from '@/lib/forms';

import { resetPassword } from '../api/authApi';
import { PASSWORD_MIN_LENGTH, resetPasswordSchema, type ResetPasswordValues } from '../types';

/** Sets a new password with the token from the emailed link. The token is used once. */
export function ResetPasswordForm({ token }: { token: string }) {
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const [linkDead, setLinkDead] = useState(false);
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    mode: 'onTouched',
    defaultValues: { newPassword: '', confirmPassword: '' },
  });

  const submit = handleSubmit(async (values) => {
    setProblem(null);
    try {
      await resetPassword(token, values.newPassword);
      setDone(true);
    } catch (error) {
      // A problem with the token is not a field the visitor can correct here.
      if (isApiError(error) && error.details.some((detail) => detail.field === 'token')) {
        setLinkDead(true);
        return;
      }
      setProblem(applyApiError(error, setError, ['newPassword']));
    }
  });

  if (done) {
    return (
      <div className="space-y-6">
        <FormAlert tone="success">
          Your password has been changed. Sign in with the new password.
        </FormAlert>
        <Link to="/login" className={buttonClasses({ block: true })}>
          Sign in
        </Link>
      </div>
    );
  }

  if (linkDead) {
    return (
      <div className="space-y-6">
        <FormAlert problem={{ message: 'This link is invalid or has expired.', requestId: null }} />
        <Link to="/forgot-password" className={buttonClasses({ block: true })}>
          Request a new link
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <FormAlert problem={problem} />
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
      <Button type="submit" block disabled={isSubmitting}>
        {isSubmitting ? 'Saving…' : 'Set new password'}
      </Button>
    </form>
  );
}
