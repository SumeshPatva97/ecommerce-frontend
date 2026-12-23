import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Link } from 'react-router';

import { FormAlert } from '@/components/feedback/FormAlert';
import { buttonClasses } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { isApiError } from '@/lib/apiClient';
import { useSessionStore } from '@/stores/sessionStore';

import { verifyEmail } from '../api/authApi';
import { markEmailVerified } from '../session';
import { ResendVerification } from './ResendVerification';

/**
 * Confirms the token of an emailed link. The token works once, so the call is a query keyed by
 * the token: it runs a single time however often the component mounts, and is never repeated.
 */
export function VerifyEmailPanel({ token, continueTo }: { token: string; continueTo: string }) {
  const signedIn = useSessionStore((state) => state.status === 'authenticated');
  const { isPending, isSuccess, error } = useQuery({
    queryKey: ['auth', 'verify-email', token],
    queryFn: () => verifyEmail(token),
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnMount: false,
    refetchOnReconnect: false,
  });

  useEffect(() => {
    if (isSuccess) markEmailVerified();
  }, [isSuccess]);

  if (isPending) {
    return (
      <div role="status" aria-label="Verifying your email address">
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }

  if (isSuccess) {
    return (
      <div className="space-y-6">
        <FormAlert tone="success">Your email address is verified. Thank you.</FormAlert>
        <Link to={signedIn ? continueTo : '/login'} className={buttonClasses({ block: true })}>
          {signedIn ? 'Continue' : 'Sign in'}
        </Link>
      </div>
    );
  }

  const linkProblem = isApiError(error) && error.status === 422;
  return (
    <div className="space-y-6">
      <FormAlert
        problem={{
          message: linkProblem
            ? 'This link is invalid or has expired. Ask for a new one below.'
            : 'We could not verify your email address just now. Please try the link again.',
          requestId: isApiError(error) && !linkProblem ? error.requestId : null,
        }}
      />
      <ResendVerification />
    </div>
  );
}
