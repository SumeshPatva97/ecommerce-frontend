import { z } from 'zod';

import {
  firstNameField,
  isIndianMobile,
  lastNameField,
  newPasswordField,
  optionalPhoneField,
  PASSWORD_MAX_LENGTH,
} from '@/features/auth';

/** `GET /me` (ecommerce-api `me.profile.mapper.ts`). */
export type Me = {
  id: string;
  email: string;
  emailVerified: boolean;
  phone: string | null;
  phoneVerified: boolean;
  firstName: string;
  lastName: string | null;
  status: 'PENDING_VERIFICATION' | 'ACTIVE' | 'SUSPENDED' | 'DISABLED';
  createdAt: string;
  defaultAddressId: string | null;
};

export type AddressType = 'HOME' | 'WORK' | 'OTHER';

/** One entry of `GET /me/addresses` (ecommerce-api `addresses.mapper.ts`). */
export type Address = {
  id: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string;
  district: string | null;
  stateCode: string;
  stateName: string;
  pincode: string;
  country: string;
  addressType: AddressType | null;
  companyName: string | null;
  gstin: string | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
};

/** One entry of `GET /me/sessions`. */
export type DeviceSession = {
  sessionId: string;
  deviceLabel: string;
  ipAddress: string | null;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  current: boolean;
};

/** `GET /me/notification-preferences`. Transactional email cannot be switched off. */
export type Preferences = {
  channels: {
    EMAIL: { transactional: true; marketing: boolean };
    WHATSAPP: { transactional: boolean; marketing: boolean; optedOutAt: string | null };
  };
  updatedAt: string | null;
};

export type PreferencesUpdate = {
  channels: {
    EMAIL: { marketing: boolean };
    WHATSAPP: { transactional: boolean; marketing: boolean };
  };
};

export const profileSchema = z.object({
  firstName: firstNameField,
  lastName: lastNameField,
  phone: optionalPhoneField,
});
export type ProfileValues = z.infer<typeof profileSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.').max(PASSWORD_MAX_LENGTH),
    newPassword: newPasswordField,
    confirmPassword: z.string(),
    signOutOtherDevices: z.boolean(),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'The two passwords do not match.',
  })
  .refine((values) => values.newPassword !== values.currentPassword, {
    path: ['newPassword'],
    message: 'Choose a password different from the current one.',
  });
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const optionalText = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`);

/** Mirrors the API's address rules (ecommerce-api `me-addresses.schemas.ts`). India only. */
export const addressSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Enter the full name.')
      .max(100, 'Use at most 100 characters.'),
    phone: z
      .string()
      .trim()
      .min(1, 'Enter a mobile number.')
      .refine(isIndianMobile, 'Enter a valid Indian mobile number.'),
    line1: z
      .string()
      .trim()
      .min(3, 'Enter the house number and street.')
      .max(150, 'Use at most 150 characters.'),
    line2: optionalText(150),
    landmark: optionalText(120),
    city: z.string().trim().min(2, 'Enter the city.').max(80, 'Use at most 80 characters.'),
    stateCode: z.string().regex(/^[0-9A-Z]{2}$/, 'Choose a state.'),
    pincode: z
      .string()
      .trim()
      .regex(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit PIN code.'),
    addressType: z.enum(['HOME', 'WORK', 'OTHER']),
    companyName: optionalText(150),
    gstin: z
      .string()
      .trim()
      .toUpperCase()
      .refine(
        (value) => value === '' || GSTIN_PATTERN.test(value),
        'Enter a valid 15-character GSTIN.',
      ),
    isDefault: z.boolean(),
  })
  .refine((values) => values.gstin === '' || values.gstin.slice(0, 2) === values.stateCode, {
    path: ['gstin'],
    message: 'The GSTIN must belong to the state of the address.',
  });
export type AddressValues = z.infer<typeof addressSchema>;

export const EMPTY_ADDRESS: AddressValues = {
  fullName: '',
  phone: '',
  line1: '',
  line2: '',
  landmark: '',
  city: '',
  stateCode: '',
  pincode: '',
  addressType: 'HOME',
  companyName: '',
  gstin: '',
  isDefault: false,
};

export function toAddressValues(address: Address): AddressValues {
  return {
    fullName: address.fullName,
    phone: address.phone,
    line1: address.line1,
    line2: address.line2 ?? '',
    landmark: address.landmark ?? '',
    city: address.city,
    stateCode: address.stateCode,
    pincode: address.pincode,
    addressType: address.addressType ?? 'HOME',
    companyName: address.companyName ?? '',
    gstin: address.gstin ?? '',
    isDefault: address.isDefault,
  };
}
