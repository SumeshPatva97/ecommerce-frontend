import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { FormAlert } from '@/components/feedback/FormAlert';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { applyApiError, type FormProblem } from '@/lib/forms';

import { resendVerification } from '../api/authApi';
import { emailOnlySchema, type EmailOnlyValues } from '../types';

/**
 * Asks for the verification link again. The API answers the same way for every address, so the
 * confirmation here says "if", never that an account exists.
 */
export function ResendVerification({ email = '' }: { email?: string }) {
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
    defaultValues: { email },
  });

  const submit = handleSubmit(async (values) => {
    setProblem(null);
    setSentTo(null);
    try {
      await resendVerification(values.email);
      setSentTo(values.email);
    } catch (error) {
      setProblem(applyApiError(error, setError, ['email']));
    }
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <FormAlert problem={problem} />
      {sentTo !== null && (
        <FormAlert tone="success">
          If {sentTo} belongs to an account that still needs verifying, a new link is on its way.
        </FormAlert>
      )}
      <TextField
        label="Email address"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        error={errors.email?.message}
        {...register('email')}
      />
      <Button type="submit" variant="secondary" block disabled={isSubmitting}>
        {isSubmitting ? 'Sending…' : 'Send the link again'}
      </Button>
    </form>
  );
}
