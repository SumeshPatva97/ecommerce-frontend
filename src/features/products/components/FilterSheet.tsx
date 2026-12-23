import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';

import { Button } from '@/components/ui/Button';

type Props = {
  open: boolean;
  onClose: () => void;
  onClear: () => void;
  resultCount: number | null;
  children: ReactNode;
};

/** Filters below the desktop breakpoint: a modal sheet that slides over the listing. */
export function FilterSheet({ open, onClose, onClear, resultCount, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label="Filter and sort"
      onClose={onClose}
      className="m-0 ml-auto h-full max-h-none w-[min(400px,100vw)] max-w-none overflow-y-auto bg-white p-0 shadow-2 backdrop:bg-ink-900/45"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line-200 bg-white px-4 py-3">
        <h2 className="font-body text-sm font-semibold uppercase tracking-[0.14em]">
          Filter &amp; sort
        </h2>
        <button
          type="button"
          aria-label="Close filters"
          onClick={onClose}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-900 hover:bg-wine-50"
        >
          <X aria-hidden="true" className="h-5 w-5" />
        </button>
      </div>
      <div className="px-4">{children}</div>
      <div className="sticky bottom-0 grid grid-cols-[1fr_1.6fr] gap-3 border-t border-line-200 bg-white px-4 py-3">
        <Button variant="secondary" size="sm" onClick={onClear}>
          Clear all
        </Button>
        <Button size="sm" onClick={onClose}>
          {resultCount === null ? 'Show results' : `Show ${resultCount} results`}
        </Button>
      </div>
    </dialog>
  );
}
