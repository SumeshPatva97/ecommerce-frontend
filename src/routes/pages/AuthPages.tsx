import { Link, useSearchParams } from 'react-router';

import { Seo } from '@/components/ui/Seo';
import {
  AuthCard,
  ForgotPasswordForm,
  LoginForm,
  RegisterForm,
  ResendVerification,
  ResetPasswordForm,
  VerifyEmailPanel,
} from '@/features/auth';
import { buttonClasses } from '@/components/ui/Button';
import { safeReturnTo } from '@/lib/returnTo';

/** Keeps `returnTo` when the visitor moves between the sign-in and the register page. */
function withReturnTo(path: string, returnTo: string | null): string {
  return returnTo === null ? path : `${path}?returnTo=${encodeURIComponent(returnTo)}`;
}

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const returnTo = searchParams.get('returnTo');
  return (
    <AuthCard title="Sign in">
      <Seo title="Sign in" noindex />
      <LoginForm />
      <p className="mt-6 border-t border-line-200 pt-6 text-center text-sm text-ink-600">
        New here?{' '}
        <Link to={withReturnTo('/register', returnTo)} className="text-wine-700">
          Create an account
        </Link>
      </p>
    </AuthCard>
  );
}

export function RegisterPage() {
  const [searchParams] = useSearchParams();
  const returnTo = searchParams.get('returnTo');
  return (
    <AuthCard title="Create your account">
      <Seo title="Create an account" noindex />
      <RegisterForm />
      <p className="mt-6 border-t border-line-200 pt-6 text-center text-sm text-ink-600">
        Already have an account?{' '}
        <Link to={withReturnTo('/login', returnTo)} className="text-wine-700">
          Sign in
        </Link>
      </p>
    </AuthCard>
  );
}

export function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Forgot your password?"
      intro="Enter the email address of your account and we will send you a link to set a new one."
    >
      <Seo title="Forgot password" noindex />
      <ForgotPasswordForm />
      <p className="mt-6 text-center text-sm">
        <Link to="/login" className="text-wine-700">
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  return (
    <AuthCard title="Set a new password">
      <Seo title="Set a new password" noindex />
      {token === null || token === '' ? (
        <div className="space-y-6">
          <p className="text-sm text-ink-600">
            This page opens from the link in the password email. The link is missing here.
          </p>
          <Link to="/forgot-password" className={buttonClasses({ block: true })}>
            Request a new link
          </Link>
        </div>
      ) : (
        <ResetPasswordForm token={token} />
      )}
    </AuthCard>
  );
}

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const continueTo = safeReturnTo(searchParams.get('returnTo'));
  return (
    <AuthCard
      title="Verify your email"
      intro={
        token === null || token === ''
          ? 'We sent a link to your email address when you registered. Open it to verify the address. You can ask for a new link here.'
          : undefined
      }
    >
      <Seo title="Verify your email" noindex />
      {token === null || token === '' ? (
        <ResendVerification />
      ) : (
        <VerifyEmailPanel token={token} continueTo={continueTo} />
      )}
    </AuthCard>
  );
}
