import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';

import type { CategoryNode } from '@/features/catalog';

type Props = {
  open: boolean;
  onClose: () => void;
  categories: CategoryNode[];
  storeName: string;
};

// At least 44 px tall: every row is a touch target (PROJECT_CONTEXT §10).
const link =
  'flex min-h-11 items-center py-2 text-sm text-ink-900 no-underline hover:text-wine-700';

/**
 * The menu drawer below the desktop breakpoint, as a native modal dialog: the focus stays inside,
 * Escape closes it, and on closing the focus goes back to what opened it (the menu button).
 */
export function MobileNav({ open, onClose, categories, storeName }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const returnFocusTo = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return;
    if (open && !dialog.open) {
      returnFocusTo.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
    if (!open && returnFocusTo.current !== null) {
      // Browsers differ in where the focus lands when a modal dialog closes; say it.
      const target = returnFocusTo.current;
      returnFocusTo.current = null;
      if (target.isConnected) target.focus();
    }
    // The page behind a modal dialog must not scroll.
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label="Menu"
      onClose={onClose}
      onCancel={(event) => {
        // Escape: closed through the state, like the close button, so both stay in step.
        event.preventDefault();
        onClose();
      }}
      className="m-0 h-full max-h-none w-[min(360px,88vw)] max-w-none overflow-y-auto bg-white p-4 shadow-2 backdrop:bg-ink-900/45"
    >
      <div className="mb-3 flex items-center justify-between border-b border-line-200 pb-3">
        <span className="font-display text-xl font-semibold uppercase tracking-[0.14em] text-wine-700">
          {storeName}
        </span>
        <button
          type="button"
          aria-label="Close menu"
          onClick={onClose}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-900 hover:bg-wine-50"
        >
          <X aria-hidden="true" className="h-5 w-5" />
        </button>
      </div>
      <ul>
        {categories.map((category) =>
          category.children.length === 0 ? (
            <li key={category.id} className="border-b border-line-200">
              <Link
                to={`/c/${category.slug}`}
                onClick={onClose}
                className={`${link} py-4 font-medium`}
              >
                {category.name}
              </Link>
            </li>
          ) : (
            <li key={category.id} className="border-b border-line-200">
              <details>
                <summary className="flex cursor-pointer list-none items-center justify-between py-4 font-medium">
                  {category.name}
                  <span aria-hidden="true" className="text-xl text-ink-600">
                    +
                  </span>
                </summary>
                <ul className="pb-3 pl-3">
                  {category.children.map((child) => (
                    <li key={child.id}>
                      <Link to={`/c/${child.slug}`} onClick={onClose} className={link}>
                        {child.name}
                      </Link>
                    </li>
                  ))}
                  <li>
                    <Link
                      to={`/c/${category.slug}`}
                      onClick={onClose}
                      className={`${link} font-semibold`}
                    >
                      View all
                    </Link>
                  </li>
                </ul>
              </details>
            </li>
          ),
        )}
      </ul>
    </dialog>
  );
}
