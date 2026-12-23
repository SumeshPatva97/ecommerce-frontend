import { User } from 'lucide-react';
import { Link, useLocation } from 'react-router';

import { loginUrl } from '@/lib/returnTo';
import { useSessionStore } from '@/stores/sessionStore';

const classes =
  'inline-flex h-11 items-center gap-2 rounded-full px-2 text-sm text-ink-900 no-underline hover:bg-wine-50 xl:px-3';

/**
 * Header entry to the account. While the session is still being restored nothing is shown, so
 * the header does not say "Sign in" to someone who is signed in.
 */
export function AccountLink() {
  const status = useSessionStore((state) => state.status);
  const firstName = useSessionStore((state) => state.user?.firstName);
  const location = useLocation();
  if (status === 'unknown') return <span className="h-11 w-11" aria-hidden="true" />;
  if (status === 'authenticated') {
    return (
      <Link to="/account" className={classes} aria-label="Your account">
        <User aria-hidden="true" className="h-[22px] w-[22px]" />
        <span className="hidden max-w-[120px] truncate xl:inline">Hi, {firstName}</span>
      </Link>
    );
  }
  const onAuthPage = ['/login', '/register'].includes(location.pathname);
  return (
    <Link
      to={onAuthPage ? '/login' : loginUrl(`${location.pathname}${location.search}`)}
      className={classes}
      aria-label="Sign in"
    >
      <User aria-hidden="true" className="h-[22px] w-[22px]" />
      <span className="hidden xl:inline">Sign in</span>
    </Link>
  );
}
