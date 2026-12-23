import { ErrorState } from '@/components/feedback/ErrorState';
import { FormAlert } from '@/components/feedback/FormAlert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { signOut } from '@/features/auth';
import { formatDate } from '@/lib/dates';

import { useRevokeSession, useSessions } from '../api/accountQueries';

/** Devices that are signed in to this account. Any of them can be signed out from here. */
export function SessionsList() {
  const { data, isPending, isError, error, refetch } = useSessions();
  const revoke = useRevokeSession();

  if (isPending) {
    return (
      <div role="status" aria-label="Loading your devices" className="space-y-3">
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>
    );
  }
  if (isError) {
    return (
      <ErrorState
        title="We could not load your devices."
        error={error}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <>
      {revoke.isError && (
        <FormAlert
          className="mb-4"
          problem={{
            message: 'That device could not be signed out. Please try again.',
            requestId: null,
          }}
        />
      )}
      <ul className="divide-y divide-line-200 border border-line-200 bg-white">
        {data.map((session) => (
          <li
            key={session.sessionId}
            className="flex flex-wrap items-center justify-between gap-4 p-5"
          >
            <div>
              <p className="flex flex-wrap items-center gap-2 font-medium text-ink-900">
                {session.deviceLabel}
                {session.current && <Badge tone="best">This device</Badge>}
              </p>
              <p className="mt-1 text-[13px] text-ink-600">
                Last used {formatDate(session.lastUsedAt)}
                {session.ipAddress !== null && <> · IP {session.ipAddress}</>} · Signed in{' '}
                {formatDate(session.createdAt)}
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              disabled={revoke.isPending}
              aria-label={
                session.current
                  ? 'Sign out this device'
                  : `Sign out ${session.deviceLabel}, last used ${formatDate(session.lastUsedAt)}`
              }
              onClick={() => {
                // Signing out this very device goes through the ordinary sign-out.
                if (session.current) void signOut();
                else revoke.mutate(session.sessionId);
              }}
            >
              Sign out
            </Button>
          </li>
        ))}
      </ul>
    </>
  );
}
