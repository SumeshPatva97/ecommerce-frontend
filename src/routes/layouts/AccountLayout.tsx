import { NavLink, Outlet } from 'react-router';

import { Container } from '@/components/layout/Container';
import { signOut } from '@/features/auth';
import { cn } from '@/lib/cn';

/** Sections of the account. */
const SECTIONS = [
  { to: '/account', label: 'Overview', end: true },
  { to: '/account/orders', label: 'Orders', end: false },
  { to: '/account/reviews', label: 'Reviews', end: false },
  { to: '/account/profile', label: 'Profile & password', end: false },
  { to: '/account/addresses', label: 'Addresses', end: false },
  { to: '/account/security', label: 'Devices', end: false },
  { to: '/account/notifications', label: 'Notifications', end: false },
] as const;

/** Frame of the signed-in customer's pages: section navigation beside the page. */
export function AccountLayout() {
  return (
    <Container className="py-8 md:py-12">
      {/* One column on phones, no wider than the screen: the menu row scrolls inside it. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-12">
        <nav aria-label="Account" className="min-w-0 lg:border-r lg:border-line-200 lg:pr-6">
          <ul className="-mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:block lg:space-y-1 lg:px-0">
            {SECTIONS.map((section) => (
              <li key={section.to} className="shrink-0">
                <NavLink
                  to={section.to}
                  end={section.end}
                  className={({ isActive }) =>
                    cn(
                      'block whitespace-nowrap rounded-sm px-3 py-2.5 text-sm no-underline',
                      isActive
                        ? 'bg-wine-50 font-medium text-wine-700'
                        : 'text-ink-900 hover:bg-wine-50',
                    )
                  }
                >
                  {section.label}
                </NavLink>
              </li>
            ))}
            <li className="shrink-0 lg:mt-4 lg:border-t lg:border-line-200 lg:pt-4">
              <button
                type="button"
                onClick={() => void signOut()}
                className="block w-full whitespace-nowrap rounded-sm px-3 py-2.5 text-left text-sm text-ink-900 hover:bg-wine-50"
              >
                Sign out
              </button>
            </li>
          </ul>
        </nav>
        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </Container>
  );
}
