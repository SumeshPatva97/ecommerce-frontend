import { useId, type ReactNode, type Ref, type TextareaHTMLAttributes } from 'react';

import { cn } from '@/lib/cn';

type Props = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> & {
  label: string;
  error?: string;
  hint?: ReactNode;
  ref?: Ref<HTMLTextAreaElement>;
};

/**
 * A labelled multi-line input, wired like `TextField` of `components/ui/Field` (which has no
 * multi-line variant). 16 px text, so iOS does not zoom the page on focus.
 */
export function TextAreaField({ label, error, hint, className, required, ...textarea }: Props) {
  const id = useId();
  const describedBy =
    [hint !== undefined ? `${id}-hint` : null, error !== undefined ? `${id}-error` : null]
      .filter((value) => value !== null)
      .join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink-900">
        {label}
        {required !== true && <span className="ml-1 font-normal text-ink-600">(optional)</span>}
      </label>
      <textarea
        id={id}
        required={required}
        aria-invalid={error !== undefined ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'block min-h-36 w-full rounded-sm border bg-white px-3 py-2.5 font-body text-base text-ink-900 placeholder:text-ink-600/70',
          error !== undefined ? 'border-danger-600' : 'border-line-400',
        )}
        {...textarea}
      />
      {hint !== undefined && (
        <p id={`${id}-hint`} className="mt-1.5 text-[13px] text-ink-600">
          {hint}
        </p>
      )}
      {error !== undefined && (
        <p id={`${id}-error`} className="mt-1.5 text-[13px] text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
}
