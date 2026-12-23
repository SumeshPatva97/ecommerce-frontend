import { Minus, Plus } from 'lucide-react';

type Props = {
  value: number;
  max: number;
  onChange: (next: number) => void;
  /** What is being counted, for assistive technology: "Quantity of Pearl Drop Earrings". */
  label: string;
  disabled?: boolean;
};

const button =
  'inline-flex h-11 w-11 items-center justify-center text-ink-900 hover:bg-wine-50 disabled:cursor-not-allowed disabled:opacity-40';

/** − 2 + : the quantity of one line, between 1 and what the line may hold. */
export function QuantityStepper({ value, max, onChange, label, disabled = false }: Props) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex items-center rounded-sm border border-line-400 bg-white"
    >
      <button
        type="button"
        className={button}
        aria-label="Decrease quantity"
        disabled={disabled || value <= 1}
        onClick={() => onChange(value - 1)}
      >
        <Minus aria-hidden="true" className="h-4 w-4" />
      </button>
      <output aria-live="polite" className="min-w-8 text-center text-sm tabular-nums">
        {value}
      </output>
      <button
        type="button"
        className={button}
        aria-label="Increase quantity"
        disabled={disabled || value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>
  );
}
