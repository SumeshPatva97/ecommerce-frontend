import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';

import { FormAlert } from '@/components/feedback/FormAlert';
import { Button } from '@/components/ui/Button';
import { CheckboxField, PasswordField, TextField } from '@/components/ui/Field';
import { applyApiError, type FormProblem } from '@/lib/forms';

import { register as registerAccount } from '../api/authApi';
import { PASSWORD_MIN_LENGTH, registerSchema, type RegisterValues } from '../types';
import { ResendVerification } from './ResendVerification';

/**
 * Creating an account. The API answers the same for a new and for an already used address, so
 * the next screen only says where to look; it never confirms that an account was created.
 */
export function RegisterForm() {
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const [accepted, setAccepted] = useState<{ email: string; message: string } | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      password: '',
      acceptTerms: false,
      marketingEmail: false,
    },
  });

  const submit = handleSubmit(async (values) => {
    setProblem(null);
    try {
      const answer = await registerAccount(values);
      setAccepted({ email: values.email, message: answer.message });
    } catch (error) {
      setProblem(
        applyApiError(error, setError, [
          'firstName',
          'lastName',
          'email',
          'phone',
          'password',
          'acceptTerms',
        ]),
      );
    }
  });

  if (accepted !== null) {
    return (
      <div className="space-y-6">
        <FormAlert tone="success">{accepted.message}</FormAlert>
        <p className="text-sm text-ink-600">
          The link is valid for a limited time. Nothing in your inbox or spam folder?
        </p>
        <ResendVerification email={accepted.email} />
        <p className="text-center text-sm">
          <Link to="/login" className="text-wine-700">
            Go to sign in
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <FormAlert problem={problem} />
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
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        error={errors.email?.message}
        {...register('email')}
      />
      <TextField
        label="Mobile number"
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        hint="Indian mobile number, used for delivery updates."
        error={errors.phone?.message}
        {...register('phone')}
      />
      <PasswordField
        label="Password"
        autoComplete="new-password"
        required
        hint={`At least ${PASSWORD_MIN_LENGTH} characters. Do not use your name or email address.`}
        error={errors.password?.message}
        {...register('password')}
      />
      <CheckboxField
        label={
          <>
            I accept the{' '}
            <Link to="/pages/terms-and-conditions" className="text-wine-700 underline">
              Terms of Use
            </Link>{' '}
            and the{' '}
            <Link to="/pages/privacy-policy" className="text-wine-700 underline">
              Privacy Policy
            </Link>
            .
          </>
        }
        error={errors.acceptTerms?.message}
        {...register('acceptTerms')}
      />
      <CheckboxField
        label="Email me about new arrivals and offers."
        {...register('marketingEmail')}
      />
      <Button type="submit" block disabled={isSubmitting}>
        {isSubmitting ? 'Creating your account…' : 'Create account'}
      </Button>
    </form>
  );
}
