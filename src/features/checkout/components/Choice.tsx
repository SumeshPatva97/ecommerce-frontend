import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

type Props = {
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** Shown at the right edge: a price, usually. */
  aside?: ReactNode;
  children: ReactNode;
};

/** One option of a step: a radio button whose whole card can be pressed. */
export function Choice({
  name,
  value,
  checked,
  onChange,
  disabled = false,
  aside,
  children,
}: Props) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-start gap-3 rounded-sm border bg-white p-4',
        checked ? 'border-wine-700' : 'border-line-200',
        disabled && 'cursor-not-allowed opacity-60',
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => onChange(value)}
        className="mt-1 h-4 w-4 accent-wine-700"
      />
      <span className="min-w-0 flex-1">{children}</span>
      {aside !== undefined && <span className="shrink-0 text-sm font-semibold">{aside}</span>}
    </label>
  );
}
