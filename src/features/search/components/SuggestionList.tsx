import type { MouseEvent } from 'react';
import { Link } from 'react-router';

import { cn } from '@/lib/cn';
import { formatINR } from '@/lib/money';

import { optionDomId } from '../options';
import type { SuggestionKind, SuggestionOption } from '../types';

const GROUPS: { kind: SuggestionKind; title: string }[] = [
  { kind: 'suggestion', title: 'Suggestions' },
  { kind: 'category', title: 'Categories' },
  { kind: 'brand', title: 'Brands' },
  { kind: 'product', title: 'Products' },
];

/** The typed text inside a suggestion, set in bold (weight, not colour alone). */
function Highlighted({ text, term }: { text: string; term: string }) {
  const lower = text.toLowerCase();
  const wanted = term.toLowerCase();
  // A few letters change length when lowered; the positions would then point at the wrong text.
  const comparable = lower.length === text.length && wanted.length === term.length;
  const at = term === '' || !comparable ? -1 : lower.indexOf(wanted);
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <span className="font-semibold">{text.slice(at, at + term.length)}</span>
      {text.slice(at + term.length)}
    </>
  );
}

type Props = {
  /** Id of the listbox; the input refers to it with `aria-controls`. */
  listId: string;
  options: SuggestionOption[];
  /** `key` of the option the arrow keys are on, if any. */
  activeKey: string | null;
  term: string;
  onPick: (option: SuggestionOption) => void;
  className?: string;
};

/**
 * The popup of the search combobox (ARIA 1.2: a listbox with grouped options). Focus never
 * moves in here — the input keeps it and points at the active option — so the rows are not tab
 * stops. Each row is still a real link, so a click, a middle click or "open in new tab" works.
 * With no options the listbox stays in the page, hidden, as the target of `aria-controls`.
 */
export function SuggestionList({ listId, options, activeKey, term, onPick, className }: Props) {
  // A press inside the list must not take the focus (and with it the list) away from the input.
  const keepFocus = (event: MouseEvent): void => event.preventDefault();

  const row = (option: SuggestionOption) => {
    const active = option.key === activeKey;
    return (
      <div
        key={option.key}
        id={optionDomId(listId, option)}
        role="option"
        aria-selected={active}
        className={cn('rounded-sm', active && 'bg-wine-50')}
      >
        <Link
          to={option.to}
          tabIndex={-1}
          onClick={() => onPick(option)}
          className="flex items-center gap-3 px-3 py-2 text-sm text-ink-900 no-underline hover:bg-wine-50"
        >
          {option.kind === 'product' &&
            (option.thumbUrl ? (
              <img
                src={option.thumbUrl}
                alt=""
                loading="lazy"
                className="h-12 w-12 flex-none rounded-sm object-cover"
              />
            ) : (
              <span aria-hidden="true" className="h-12 w-12 flex-none rounded-sm bg-blush-100" />
            ))}
          <span className={cn('min-w-0 flex-1', option.kind === 'all' && 'text-wine-700')}>
            {option.kind === 'all' ? option.label : <Highlighted text={option.label} term={term} />}
          </span>
          {option.kind === 'product' && option.price && (
            <span className="flex-none tabular-nums text-ink-600">{formatINR(option.price)}</span>
          )}
        </Link>
      </div>
    );
  };

  const all = options.find((option) => option.kind === 'all');
  return (
    // eslint-disable-next-line jsx-a11y/interactive-supports-focus -- the input keeps the focus (aria-activedescendant)
    <div
      id={listId}
      role="listbox"
      aria-label="Search suggestions"
      hidden={options.length === 0}
      onMouseDown={keepFocus}
      className={cn(
        'max-h-[70vh] overflow-y-auto rounded-sm border border-line-200 bg-white p-2 shadow-2',
        className,
      )}
    >
      {GROUPS.map(({ kind, title }) => {
        const members = options.filter((option) => option.kind === kind);
        if (members.length === 0) return null;
        const titleId = `${listId}-group-${kind}`;
        return (
          <div key={kind} role="group" aria-labelledby={titleId} className="mb-1">
            <div
              id={titleId}
              className="px-3 pb-1 pt-2 text-xs font-medium uppercase tracking-label text-ink-600"
            >
              {title}
            </div>
            {members.map(row)}
          </div>
        );
      })}
      {all !== undefined && <div className="border-t border-line-200 pt-1">{row(all)}</div>}
    </div>
  );
}
