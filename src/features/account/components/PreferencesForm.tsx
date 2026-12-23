import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { FormAlert } from '@/components/feedback/FormAlert';
import { Button } from '@/components/ui/Button';
import { CheckboxField } from '@/components/ui/Field';
import { isApiError } from '@/lib/apiClient';

import { useUpdatePreferences } from '../api/accountQueries';
import type { Preferences } from '../types';

type Values = {
  emailMarketing: boolean;
  whatsappTransactional: boolean;
  whatsappMarketing: boolean;
};

const toValues = (preferences: Preferences): Values => ({
  emailMarketing: preferences.channels.EMAIL.marketing,
  whatsappTransactional: preferences.channels.WHATSAPP.transactional,
  whatsappMarketing: preferences.channels.WHATSAPP.marketing,
});

/**
 * Which messages the customer agrees to receive. Nothing is pre-ticked beyond what the API
 * reports, and a change is only sent when the customer saves.
 */
export function PreferencesForm({ preferences }: { preferences: Preferences }) {
  const update = useUpdatePreferences();
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting, isDirty },
  } = useForm<Values>({ defaultValues: toValues(preferences) });

  const submit = handleSubmit(async (values) => {
    setMessage(null);
    setSaved(false);
    try {
      const next = await update.mutateAsync({
        channels: {
          EMAIL: { marketing: values.emailMarketing },
          WHATSAPP: {
            transactional: values.whatsappTransactional,
            marketing: values.whatsappMarketing,
          },
        },
      });
      reset(toValues(next));
      setSaved(true);
    } catch (error) {
      // For example: WhatsApp needs a mobile number on the account. The API says which.
      setMessage(
        isApiError(error) && error.status === 422
          ? (error.details[0]?.message ?? error.message)
          : 'Your choices could not be saved. Please try again.',
      );
    }
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      {message !== null && <FormAlert problem={{ message, requestId: null }} />}
      {saved && <FormAlert tone="success">Your choices are saved.</FormAlert>}
      <fieldset className="space-y-4">
        <legend className="mb-3 text-lg font-medium text-ink-900">Email</legend>
        <CheckboxField
          label="Order confirmations, delivery updates and security notices (always sent)"
          checked
          disabled
          readOnly
        />
        <CheckboxField label="New arrivals and offers" {...register('emailMarketing')} />
      </fieldset>
      <fieldset className="space-y-4">
        <legend className="mb-3 text-lg font-medium text-ink-900">WhatsApp</legend>
        <p className="text-[13px] text-ink-600">
          WhatsApp messages need a mobile number on your account.
        </p>
        <CheckboxField label="Order and delivery updates" {...register('whatsappTransactional')} />
        <CheckboxField label="New arrivals and offers" {...register('whatsappMarketing')} />
      </fieldset>
      <Button type="submit" disabled={isSubmitting || !isDirty}>
        {isSubmitting ? 'Saving…' : 'Save choices'}
      </Button>
    </form>
  );
}
