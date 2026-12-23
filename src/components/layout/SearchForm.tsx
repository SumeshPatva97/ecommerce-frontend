import { Search } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';

import { cn } from '@/lib/cn';

/** Sends the visitor to `/search?q=…`. The API needs at least two characters. */
export function SearchForm({ className }: { className?: string }) {
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  // The header shows this form twice (wide and narrow layout): the label needs a unique target.
  const inputId = useId();

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const q = value.trim();
    if (q.length < 2) return;
    void navigate(`/search?q=${encodeURIComponent(q)}`);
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
        id={inputId}
        type="search"
        name="q"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Search earrings, necklaces…"
        maxLength={100}
        autoComplete="off"
        className="h-[42px] w-full rounded-full border border-line-400 bg-ivory-50 pl-10 pr-4 text-sm text-ink-900 placeholder:text-ink-600"
      />
    </form>
  );
}
