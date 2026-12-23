import type { SortKey } from '@/lib/urlState';

const LABELS: Record<SortKey, string> = {
  relevance: 'Relevance',
  newest: 'New arrivals',
  price_asc: 'Price: Low to High',
  price_desc: 'Price: High to Low',
  best_selling: 'Best selling',
  rating_desc: 'Top rated',
  name_asc: 'Name A–Z',
};

type Props = {
  id: string;
  /** The order in force, as the API reported it. */
  value: SortKey;
  onChange: (sort: SortKey) => void;
  /** "Relevance" only makes sense for a search. */
  withRelevance: boolean;
};

export function SortSelect({ id, value, onChange, withRelevance }: Props) {
  const options = (Object.keys(LABELS) as SortKey[]).filter(
    (key) => key !== 'relevance' || withRelevance,
  );
  return (
    <div className="flex items-center gap-3">
      <label htmlFor={id} className="text-sm text-ink-600">
        Sort by
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value as SortKey)}
        className="min-h-10 rounded-sm border border-line-400 bg-white py-2 pl-3 pr-8 text-sm text-ink-900"
      >
        {options.map((key) => (
          <option key={key} value={key}>
            {LABELS[key]}
          </option>
        ))}
      </select>
    </div>
  );
}
