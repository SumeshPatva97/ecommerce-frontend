import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router';

import { FormAlert } from '@/components/feedback/FormAlert';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { applyApiError, type FormProblem } from '@/lib/forms';

import { useCreateReview } from '../api/reviewsQueries';
import { EMPTY_REVIEW, reviewSchema, type CreatedReview, type ReviewValues } from '../types';
import { RatingInput } from './RatingInput';
import { TextAreaField } from './TextAreaField';

type Props = {
  productId: string;
  /** The delivered order item the customer came from, when the page knows it. */
  orderItemId?: string;
  onSent: (created: CreatedReview) => void;
};

/**
 * Rating, optional title and text for one product. Whether this customer may review it is the
 * API's decision (received the product, not reviewed before): its refusal is shown as it words it.
 */
export function ReviewForm({ productId, orderItemId, onSent }: Props) {
  const create = useCreateReview();
  const [problem, setProblem] = useState<FormProblem | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ReviewValues>({
    resolver: zodResolver(reviewSchema),
    mode: 'onTouched',
    defaultValues: EMPTY_REVIEW,
  });
  const rating = useWatch({ control, name: 'rating' });

  const submit = handleSubmit(async (values) => {
    setProblem(null);
    try {
      onSent(await create.mutateAsync({ productId, values, orderItemId }));
    } catch (error) {
      setProblem(applyApiError(error, setError, ['rating', 'title', 'body']));
    }
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <FormAlert problem={problem} />
      <RatingInput
        field={register('rating')}
        value={Number(rating) || 0}
        error={errors.rating?.message}
      />
      <TextField label="Title" error={errors.title?.message} {...register('title')} />
      <TextAreaField
        label="Your review"
        required
        rows={6}
        hint="10 to 2,000 characters. Plain text only."
        error={errors.body?.message}
        {...register('body')}
      />
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Sending…' : 'Send review'}
        </Button>
        <Link to="/account/reviews" className="text-sm">
          Cancel
        </Link>
      </div>
    </form>
  );
}
