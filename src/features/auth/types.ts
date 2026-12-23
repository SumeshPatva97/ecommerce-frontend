import { z } from 'zod';

/**
 * Form rules of the auth screens. They mirror the API's own rules (ecommerce-api
 * `auth.schemas.ts`, `core/security/password.ts`) so the visitor hears about a problem before
 * submitting; the API stays the authority and its answer is shown whenever the two disagree.
 */
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

const NAME_PATTERN = /^[\p{L}\p{M} .'-]+$/u;
const NAME_MESSAGE = "Use letters, spaces and . ' - only.";

export const emailField = z
  .string()
  .trim()
  .min(1, 'Enter your email address.')
  .max(254, 'This email address is too long.')
  .pipe(z.email('Enter a valid email address.'));

export const newPasswordField = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(PASSWORD_MAX_LENGTH, `Use at most ${PASSWORD_MAX_LENGTH} characters.`);

export const firstNameField = z
  .string()
  .trim()
  .min(1, 'Enter your first name.')
  .max(60, 'Use at most 60 characters.')
  .regex(NAME_PATTERN, NAME_MESSAGE);

export const lastNameField = z
  .string()
  .trim()
  .max(60, 'Use at most 60 characters.')
  .refine((value) => value === '' || NAME_PATTERN.test(value), NAME_MESSAGE);

/** An Indian mobile number as the API accepts it: 10 digits, with or without 0, 91 or +91. */
export function isIndianMobile(value: string): boolean {
  return /^(?:\+91|91|0)?[6-9]\d{9}$/.test(value.replace(/[\s()-]/g, ''));
}

export const optionalPhoneField = z
  .string()
  .trim()
  .max(20, 'This number is too long.')
  .refine((value) => value === '' || isIndianMobile(value), 'Enter a valid Indian mobile number.');

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Enter your password.').max(PASSWORD_MAX_LENGTH),
  rememberMe: z.boolean(),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  firstName: firstNameField,
  lastName: lastNameField,
  email: emailField,
  phone: optionalPhoneField,
  password: newPasswordField,
  acceptTerms: z.boolean().refine((value) => value, 'You must accept the terms to continue.'),
  marketingEmail: z.boolean(),
});
export type RegisterValues = z.infer<typeof registerSchema>;

export const emailOnlySchema = z.object({ email: emailField });
export type EmailOnlyValues = z.infer<typeof emailOnlySchema>;

export const resetPasswordSchema = z
  .object({ newPassword: newPasswordField, confirmPassword: z.string() })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'The two passwords do not match.',
  });
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

export type RegisterAccepted = { accepted: true; message: string };
