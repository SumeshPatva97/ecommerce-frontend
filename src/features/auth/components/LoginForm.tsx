import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';

import { FormAlert } from '@/components/feedback/FormAlert';
import { Button } from '@/components/ui/Button';
import { CheckboxField, PasswordField, TextField } from '@/components/ui/Field';
import { applyApiError, type FormProblem } from '@/lib/forms';

import { login } from '../api/authApi';
import { signIn } from '../session';
import { loginSchema, type LoginValues } from '../types';

/**
 * Signing in. Where the visitor goes next is decided by the guest guard of the route, which
 * sees the session change; this form only establishes the session.
 */
export function LoginForm() {
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '', rememberMe: false },
  });

  const submit = handleSubmit(async (values) => {
    setProblem(null);
    try {
      signIn(await login(values));
    } catch (error) {
      setProblem(applyApiError(error, setError, ['email', 'password']));
    }
  });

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
      <PasswordField
        label="Password"
        autoComplete="current-password"
        required
        error={errors.password?.message}
        {...register('password')}
      />
      <div className="flex items-center justify-between gap-4">
        <CheckboxField label="Keep me signed in" {...register('rememberMe')} />
        <Link to="/forgot-password" className="text-sm text-wine-700">
          Forgot password?
        </Link>
      </div>
      <Button type="submit" block disabled={isSubmitting}>
        {isSubmitting ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
