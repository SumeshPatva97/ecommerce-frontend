import { useId, useState, type FormEvent } from 'react';

import { FormAlert } from '@/components/feedback/FormAlert';
import { Button } from '@/components/ui/Button';
import { SelectField } from '@/components/ui/Field';
import { toProblem } from '@/lib/forms';

import { useCancelOrder } from '../api/ordersQueries';
import { CANCEL_REASONS, type CancelReason } from '../types';

type Props = {
  orderNumber: string;
  /** `direct`: the order is cancelled at once. `request`: the shop decides (it is being packed). */
  mode: 'direct' | 'request';
};

/** Cancel an order, or ask for it, with the reason the API requires. */
export function CancelOrder({ orderNumber, mode }: Props) {
  const cancel = useCancelOrder(orderNumber);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<CancelReason>('CHANGED_MIND');
  const [comment, setComment] = useState('');
  const [commentError, setCommentError] = useState(false);
  const commentId = useId();
  const action = mode === 'direct' ? 'Cancel order' : 'Request cancellation';

  if (!open) {
    return (
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        {action}
      </Button>
    );
  }

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    const text = comment.trim();
    if (reason === 'OTHER' && text === '') {
      setCommentError(true);
      return;
    }
    cancel.mutate({ reasonCode: reason, ...(text === '' ? {} : { comment: text }) });
  };

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label={action}
      className="rounded-sm border border-line-200 bg-white p-4"
    >
      <p className="mb-3 text-sm text-ink-900">
        {mode === 'direct'
          ? 'The order is cancelled as soon as you confirm. A payment already made is refunded.'
          : 'This order is already being prepared, so we will check whether it can still be stopped.'}
      </p>
      <SelectField
        label="Reason"
        required
        value={reason}
        onChange={(event) => setReason(event.target.value as CancelReason)}
      >
        {CANCEL_REASONS.map((option) => (
          <option key={option.code} value={option.code}>
            {option.label}
          </option>
        ))}
      </SelectField>
      <div className="mt-3">
        <label htmlFor={commentId} className="mb-1 block text-sm font-medium text-ink-900">
          Tell us more{' '}
          {reason !== 'OTHER' && <span className="font-normal text-ink-600">(optional)</span>}
        </label>
        <textarea
          id={commentId}
          value={comment}
          onChange={(event) => {
            setComment(event.target.value);
            setCommentError(false);
          }}
          maxLength={500}
          rows={3}
          aria-invalid={commentError ? true : undefined}
          aria-describedby={commentError ? `${commentId}-error` : undefined}
          className="w-full rounded-sm border border-line-400 bg-white px-3 py-2 text-base text-ink-900"
        />
        {commentError && (
          <p id={`${commentId}-error`} className="mt-1.5 text-[13px] text-danger-600">
            Please tell us the reason.
          </p>
        )}
      </div>
      {cancel.isError && <FormAlert className="mt-3" problem={toProblem(cancel.error)} />}
      <div className="mt-4 flex flex-wrap gap-3">
        <Button type="submit" size="sm" disabled={cancel.isPending}>
          {cancel.isPending ? 'Sending…' : `Confirm: ${action.toLowerCase()}`}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setOpen(false)}
          disabled={cancel.isPending}
        >
          Keep the order
        </Button>
      </div>
    </form>
  );
}
