import { api, type SessionPayload } from '@/lib/apiClient';

import type { LoginValues, RegisterAccepted, RegisterValues } from '../types';

export async function login(values: LoginValues): Promise<SessionPayload> {
  return (await api.post<SessionPayload>('/auth/login', values)).data;
}

/** Always answers 202 with the same message, whether or not the email was free (R-07). */
export async function register(values: RegisterValues): Promise<RegisterAccepted> {
  const { marketingEmail, lastName, phone, ...rest } = values;
  const body = {
    ...rest,
    ...(lastName === '' ? {} : { lastName }),
    ...(phone === '' ? {} : { phone }),
    acceptTerms: true,
    marketingConsent: { email: marketingEmail, whatsapp: false },
  };
  return (await api.post<RegisterAccepted>('/auth/register', body)).data;
}

export async function logout(): Promise<void> {
  await api.post('/auth/logout', { allDevices: false });
}

export async function verifyEmail(token: string): Promise<{ verified: true }> {
  return (await api.post<{ verified: true }>('/auth/verify-email', { token })).data;
}

export async function resendVerification(email: string): Promise<void> {
  await api.post('/auth/resend-verification', { email });
}

export async function forgotPassword(email: string): Promise<void> {
  await api.post('/auth/forgot-password', { email });
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  await api.post('/auth/reset-password', { token, newPassword });
}
