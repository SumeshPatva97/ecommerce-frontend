import { Minus, Plus } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';

import { cn } from '@/lib/cn';

type ItemProps = {
  /** The question or section name: plain text, because it sits inside a button. */
  title: string;
  /** The heading level the title is announced at, so the item keeps its place in the outline. */
  level?: 2 | 3 | 4;
  defaultOpen?: boolean;
  children: ReactNode;
};

/**
 * One item of an accordion (UI_UX_GUIDELINES §11.9: Jost 600 16 px header, + / − icon in
 * `gold-500`, 1 px `line-200` separators). The WAI-ARIA accordion pattern: a heading holding a
 * button that says whether its panel is open and which panel it controls. A closed panel is
 * `hidden`, so it is neither seen nor read; it stays in the page for when it is opened.
 */
export function AccordionItem({ title, level = 3, defaultOpen = false, children }: ItemProps) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const buttonId = `${id}button`;
  const panelId = `${id}panel`;
  const Heading = `h${level}` as const;
  const Icon = open ? Minus : Plus;

  return (
    <div className="border-b border-line-200">
      <Heading className="font-body text-base font-semibold leading-snug text-ink-900">
        <button
          type="button"
          id={buttonId}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
          className="flex min-h-11 w-full items-center justify-between gap-4 py-4 text-left"
        >
          <span className="min-w-0 break-words">{title}</span>
          <Icon aria-hidden="true" className="h-5 w-5 shrink-0 text-gold-500" />
        </button>
      </Heading>
      <div id={panelId} hidden={!open} className="pb-4">
        {children}
      </div>
    </div>
  );
}

/** A run of accordion items, with the separator above the first one. */
export function Accordion({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('border-t border-line-200', className)}>{children}</div>;
}
