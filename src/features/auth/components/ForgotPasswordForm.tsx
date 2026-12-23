import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { FormAlert } from '@/components/feedback/FormAlert';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { applyApiError, type FormProblem } from '@/lib/forms';

import { forgotPassword } from '../api/authApi';
import { emailOnlySchema, type EmailOnlyValues } from '../types';

export function ForgotPasswordForm() {
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EmailOnlyValues>({
    resolver: zodResolver(emailOnlySchema),
    mode: 'onTouched',
    defaultValues: { email: '' },
  });

  const submit = handleSubmit(async (values) => {
    setProblem(null);
    try {
      await forgotPassword(values.email);
      setSentTo(values.email);
    } catch (error) {
      setProblem(applyApiError(error, setError, ['email']));
    }
  });

  if (sentTo !== null) {
    return (
      <FormAlert tone="success">
        If an account exists for {sentTo}, we have sent a link to set a new password. Please check
        your inbox and your spam folder.
      </FormAlert>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <FormAlert problem={problem} />
      <TextField
        label="Email address"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        error={errors.email?.message}
        {...register('email')}
      />
      <Button type="submit" block disabled={isSubmitting}>
        {isSubmitting ? 'Sending…' : 'Send reset link'}
      </Button>
    </form>
  );
}
