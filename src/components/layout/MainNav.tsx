import { Link, NavLink } from 'react-router';

import type { CategoryNode } from '@/features/catalog';
import { cn } from '@/lib/cn';

import { Container } from './Container';

/**
 * Desktop navigation: one entry per top-level category. A category with children opens a panel on
 * hover and on keyboard focus (`focus-within`), so it works without a pointer and without script.
 */
export function MainNav({ categories }: { categories: CategoryNode[] }) {
  if (categories.length === 0) return null;
  return (
    <nav aria-label="Main" className="relative hidden border-t border-line-200 xl:block">
      <ul className="mx-auto flex justify-center gap-6">
        {categories.map((category) => (
          <li key={category.id} className="group">
            <NavLink
              to={`/c/${category.slug}`}
              className={({ isActive }) =>
                cn(
                  'block border-b-2 border-transparent py-3 text-[13px] font-medium uppercase tracking-[0.12em] text-ink-900 no-underline group-hover:border-gold-500 group-hover:text-wine-700',
                  isActive && 'border-gold-500 text-wine-700',
                )
              }
            >
              {category.name}
            </NavLink>
            {category.children.length > 0 && (
              <div className="absolute inset-x-0 top-full z-30 hidden border-t border-line-200 bg-white py-8 shadow-2 group-focus-within:block group-hover:block">
                <Container>
                  <p className="mb-3 text-sm font-semibold uppercase tracking-[0.08em] text-gold-700">
                    {category.name}
                  </p>
                  <ul className="grid grid-cols-4 gap-x-8 gap-y-1">
                    {category.children.map((child) => (
                      <li key={child.id}>
                        <Link
                          to={`/c/${child.slug}`}
                          className="block py-1 text-sm text-ink-900 no-underline hover:text-wine-700 hover:underline"
                        >
                          {child.name}
                        </Link>
                      </li>
                    ))}
                    <li>
                      <Link
                        to={`/c/${category.slug}`}
                        className="block py-1 text-sm font-semibold text-wine-700 no-underline hover:underline"
                      >
                        View all {category.name.toLowerCase()}
                      </Link>
                    </li>
                  </ul>
                </Container>
              </div>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
