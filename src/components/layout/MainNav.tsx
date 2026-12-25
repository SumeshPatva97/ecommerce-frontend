import { ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { Link, NavLink } from 'react-router';

import type { CategoryNode } from '@/features/catalog';
import { cn } from '@/lib/cn';

import { Container } from './Container';

const panelDomId = (baseId: string, categoryId: string): string => `${baseId}-panel-${categoryId}`;

/**
 * Desktop navigation: one entry per top-level category (CUSTOMER_WEBSITE_LAYOUT §4). A category
 * with children has a disclosure button next to its link (not an ARIA menu): the panel opens on
 * hover, and from the keyboard with Enter, Space or ↓ on that button; it closes when the pointer
 * or the focus leaves the entry, and on Escape, which puts the focus back on the button. The
 * panel stays in the page while closed (hidden), so its links are in the pre-rendered HTML.
 */
export function MainNav({ categories }: { categories: CategoryNode[] }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const toggles = useRef(new Map<string, HTMLButtonElement>());
  // Set by ↓ on a button: once its panel is shown, the focus goes to the panel's first link.
  const focusFirstIn = useRef<string | null>(null);
  // A panel the pointer opened is not closed again by a click on its button.
  const openedByHover = useRef(false);
  const baseId = useId();
  const panelId = (id: string): string => panelDomId(baseId, id);

  useEffect(() => {
    if (openId === null) return;
    if (focusFirstIn.current === openId) {
      focusFirstIn.current = null;
      document.getElementById(panelDomId(baseId, openId))?.querySelector<HTMLElement>('a')?.focus();
    }
    // Escape closes the panel wherever the focus is: content shown on hover must be dismissable
    // without moving the pointer (WCAG 1.4.13).
    const onKeyDown = (event: globalThis.KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      const panel = document.getElementById(panelDomId(baseId, openId));
      const focusInPanel = panel?.contains(document.activeElement) ?? false;
      setOpenId(null);
      if (focusInPanel) toggles.current.get(openId)?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [openId, baseId]);

  if (categories.length === 0) return null;

  const leave = (id: string) => (event: FocusEvent<HTMLLIElement>) => {
    // The focus moved out of this entry (not just from its link to its button or panel).
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setOpenId((current) => (current === id ? null : current));
    }
  };

  const onToggleKeyDown = (id: string) => (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      focusFirstIn.current = id;
      openedByHover.current = false;
      setOpenId(id);
    }
  };

  return (
    <nav aria-label="Main" className="relative hidden border-t border-line-200 xl:block">
      <ul className="mx-auto flex justify-center gap-6">
        {categories.map((category) => {
          const hasPanel = category.children.length > 0;
          const open = hasPanel && openId === category.id;
          return (
            <li
              key={category.id}
              className="group flex items-center"
              onMouseEnter={() => {
                openedByHover.current = hasPanel;
                setOpenId(hasPanel ? category.id : null);
              }}
              onMouseLeave={() => setOpenId(null)}
              onBlur={leave(category.id)}
            >
              <NavLink
                to={`/c/${category.slug}`}
                className={({ isActive }) =>
                  cn(
                    'block border-b-2 border-transparent py-3 text-[13px] font-medium uppercase tracking-[0.12em] text-ink-900 no-underline group-hover:border-gold-500 group-hover:text-wine-700',
                    (isActive || open) && 'border-gold-500 text-wine-700',
                  )
                }
              >
                {category.name}
              </NavLink>
              {hasPanel && (
                <>
                  <button
                    type="button"
                    ref={(node) => {
                      if (node === null) toggles.current.delete(category.id);
                      else toggles.current.set(category.id, node);
                    }}
                    aria-label={`${category.name} sub-categories`}
                    aria-expanded={open}
                    aria-controls={panelId(category.id)}
                    onClick={() => {
                      const keepOpen = open && openedByHover.current;
                      openedByHover.current = false;
                      setOpenId(open && !keepOpen ? null : category.id);
                    }}
                    onKeyDown={onToggleKeyDown(category.id)}
                    className="ml-0.5 inline-flex h-11 w-7 items-center justify-center rounded-sm text-ink-600 hover:text-wine-700"
                  >
                    <ChevronDown
                      aria-hidden="true"
                      className={cn('h-4 w-4 transition-transform', open && 'rotate-180')}
                    />
                  </button>
                  <div
                    id={panelId(category.id)}
                    className={cn(
                      'absolute inset-x-0 top-full z-30 border-t border-line-200 bg-white py-8 shadow-2',
                      open ? 'block' : 'hidden',
                    )}
                  >
                    <Container>
                      <p className="mb-3 text-sm font-semibold uppercase tracking-[0.08em] text-gold-700">
                        {category.name}
                      </p>
                      <ul className="grid grid-cols-4 gap-x-8 gap-y-1">
                        {category.children.map((child) => (
                          <li key={child.id}>
                            <Link
                              to={`/c/${child.slug}`}
                              onClick={() => setOpenId(null)}
                              className="block py-1 text-sm text-ink-900 no-underline hover:text-wine-700 hover:underline"
                            >
                              {child.name}
                            </Link>
                          </li>
                        ))}
                        <li>
                          <Link
                            to={`/c/${category.slug}`}
                            onClick={() => setOpenId(null)}
                            className="block py-1 text-sm font-semibold text-wine-700 no-underline hover:underline"
                          >
                            View all {category.name.toLowerCase()}
                          </Link>
                        </li>
                      </ul>
                    </Container>
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
