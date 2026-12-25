import { Search, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router';

import {
  answersTerm,
  buildOptions,
  MIN_QUERY_LENGTH,
  optionDomId,
  searchPath,
  SuggestionList,
  useAutocomplete,
  useDebouncedValue,
  type SuggestionOption,
} from '@/features/search';
import { cn } from '@/lib/cn';

/** How long the visitor must pause typing before suggestions are asked for. */
const DEBOUNCE_MS = 250;

const announcement = (count: number): string =>
  count === 1 ? '1 suggestion available.' : `${count} suggestions available.`;

/**
 * The header search: Enter sends the visitor to `/search?q=…` (the API needs at least two
 * characters), and while typing a list of suggestions opens below the field — an ARIA 1.2
 * combobox. The arrow keys move through the suggestions, Enter opens the chosen one, Escape
 * closes the list and leaves the typed text alone. Suggestions are a convenience: without them,
 * or when they fail to load, the field works as a plain search box.
 */
export function SearchForm({ className }: { className?: string }) {
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  // The list may show: set by typing or the down arrow, cleared by Escape, leaving or searching.
  const [open, setOpen] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // The header shows this form twice (wide and narrow layout): every id must be unique.
  const inputId = useId();
  const listId = useId();

  const term = value.trim();
  const settled = useDebouncedValue(term, DEBOUNCE_MS);
  // Nothing is asked while the visitor is still typing; a request on its way is then cancelled.
  const suggestions = useAutocomplete(open && settled === term ? term : '');
  const data = suggestions.data;
  const options =
    open && data !== undefined && answersTerm(data, term) ? buildOptions(data, term) : [];
  const expanded = options.length > 0;
  // The last row ("See all results") is a way on, not a suggestion.
  const suggestionCount = options.filter((option) => option.kind !== 'all').length;
  const active = options.find((option) => option.key === activeKey);
  const activeId = active === undefined ? undefined : optionDomId(listId, active);
  // Only an answer for exactly this term may say that nothing matches it.
  const noMatch =
    open &&
    !expanded &&
    data !== undefined &&
    !suggestions.isPlaceholderData &&
    term.length >= MIN_QUERY_LENGTH &&
    data.query.trim().toLowerCase() === term.toLowerCase();

  useEffect(() => {
    // jsdom has no scrollIntoView; a browser always has.
    if (activeId !== undefined) {
      document.getElementById(activeId)?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [activeId]);

  const close = (): void => {
    setOpen(false);
    setActiveKey(null);
  };

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (term.length < MIN_QUERY_LENGTH) return;
    close();
    void navigate(searchPath(term));
  };

  const pick = (option: SuggestionOption): void => {
    if (option.kind === 'suggestion') setValue(option.label);
    close();
  };

  const move = (step: 1 | -1): void => {
    if (!expanded) {
      setOpen(true);
      return;
    }
    const at = active === undefined ? -1 : options.indexOf(active);
    const next = at < 0 ? (step === 1 ? 0 : options.length - 1) : at + step;
    // One step past either end leaves the list: Enter then searches for the typed text again.
    setActiveKey(options[next]?.key ?? null);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      move(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Escape') {
      // With a list on screen Escape only closes it; otherwise the key stays the browser's.
      if (expanded || noMatch) event.preventDefault();
      close();
    } else if (event.key === 'Enter' && active !== undefined) {
      // An option is chosen: open it instead of submitting the form.
      event.preventDefault();
      pick(active);
      void navigate(active.to);
    }
  };

  return (
    <form role="search" onSubmit={submit} className={cn('relative', className)}>
      <label htmlFor={inputId} className="sr-only">
        Search jewellery
      </label>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-600"
      />
      <input
        ref={inputRef}
        id={inputId}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={activeId}
        name="q"
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setOpen(true);
          setActiveKey(null);
        }}
        onKeyDown={onKeyDown}
        onBlur={close}
        placeholder="Search earrings, necklaces…"
        maxLength={100}
        autoComplete="off"
        enterKeyHint="search"
        // 44 px tall (touch target); 16 px text below the desktop layout, so iOS does not zoom (R-36).
        className="h-11 w-full rounded-full border border-line-400 bg-ivory-50 pl-10 pr-11 text-base text-ink-900 placeholder:text-ink-600 xl:text-sm"
      />
      {value !== '' && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setValue('');
            close();
            inputRef.current?.focus();
          }}
          className="absolute right-0 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-ink-600 hover:text-ink-900"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      )}
      <SuggestionList
        listId={listId}
        options={options}
        activeKey={active?.key ?? null}
        term={term}
        onPick={pick}
        className="absolute left-0 top-full z-50 mt-2 w-full min-w-[min(320px,90vw)] xl:w-[min(560px,90vw)]"
      />
      {/*
        Announces the result to a screen reader. `aria-live` without a role on purpose: this form
        is on every page (twice), and a page's own status message must stay the only `status`.
      */}
      <p
        aria-live="polite"
        aria-atomic="true"
        className={
          noMatch
            ? 'absolute left-0 top-full z-50 mt-2 w-full rounded-sm border border-line-200 bg-white px-4 py-3 text-sm text-ink-600 shadow-2'
            : 'sr-only'
        }
      >
        {noMatch ? `No matches for “${term}”.` : expanded ? announcement(suggestionCount) : ''}
      </p>
    </form>
  );
}
