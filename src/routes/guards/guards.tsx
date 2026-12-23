import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router';

import { loginUrl, safeReturnTo } from '@/lib/returnTo';
import { useSessionStore } from '@/stores/sessionStore';

import { PageLoading } from '../pages/PageLoading';

/**
 * Route guards (FRONTEND_STRUCTURE.md §12). They only decide what to show; every API call is
 * authorised by the API on its own.
 */

/** Pages of a signed-in customer. An anonymous visitor is sent to sign in and comes back. */
export function RequireAuth() {
  const status = useSessionStore((state) => state.status);
  const location = useLocation();
  if (status === 'unknown') return <PageLoading compact />;
  if (status === 'anonymous') {
    return <Navigate to={loginUrl(`${location.pathname}${location.search}`)} replace />;
  }
  return <Outlet />;
}

/** Sign-in pages. A signed-in customer goes on to `returnTo`, or to the account. */
export function RequireGuest() {
  const status = useSessionStore((state) => state.status);
  const [searchParams] = useSearchParams();
  if (status === 'unknown') return <PageLoading compact />;
  if (status === 'authenticated') {
    return <Navigate to={safeReturnTo(searchParams.get('returnTo'))} replace />;
  }
  return <Outlet />;
}

/** Ordering needs a verified email address (PROJECT_CONTEXT §9). Use inside `RequireAuth`. */
export function RequireVerified() {
  const verified = useSessionStore((state) => state.user?.emailVerified === true);
  const location = useLocation();
  if (!verified) {
    const returnTo = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/verify-email?returnTo=${returnTo}`} replace />;
  }
  return <Outlet />;
}
