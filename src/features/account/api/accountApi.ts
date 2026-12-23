import { api } from '@/lib/apiClient';

import type {
  Address,
  AddressValues,
  ChangePasswordValues,
  DeviceSession,
  Me,
  Preferences,
  PreferencesUpdate,
  ProfileValues,
} from '../types';

const orNull = (value: string): string | null => (value === '' ? null : value);

export async function getMe(signal?: AbortSignal): Promise<Me> {
  return (await api.get<Me>('/me', { signal })).data;
}

export async function updateMe(values: ProfileValues): Promise<Me> {
  const body = {
    firstName: values.firstName,
    lastName: orNull(values.lastName),
    phone: orNull(values.phone),
  };
  return (await api.patch<Me>('/me', body)).data;
}

export async function changePassword(values: ChangePasswordValues): Promise<void> {
  const { currentPassword, newPassword, signOutOtherDevices } = values;
  await api.post(
    '/me/change-password',
    { currentPassword, newPassword, signOutOtherDevices },
    { credentialCheck: true },
  );
}

export async function getAddresses(signal?: AbortSignal): Promise<Address[]> {
  return (await api.get<Address[]>('/me/addresses', { signal })).data;
}

/** Empty optional fields go as null: the API reads an empty GSTIN as an invalid one. */
function addressBody(values: AddressValues) {
  return {
    fullName: values.fullName,
    phone: values.phone,
    line1: values.line1,
    line2: orNull(values.line2),
    landmark: orNull(values.landmark),
    city: values.city,
    stateCode: values.stateCode,
    pincode: values.pincode,
    addressType: values.addressType,
    companyName: orNull(values.companyName),
    gstin: orNull(values.gstin),
  };
}

export async function createAddress(values: AddressValues): Promise<Address> {
  const body = { ...addressBody(values), isDefault: values.isDefault };
  return (await api.post<Address>('/me/addresses', body)).data;
}

/** The API lets an update only switch the default on; another address takes it over to clear. */
export async function updateAddress(id: string, values: AddressValues): Promise<Address> {
  const body = {
    ...addressBody(values),
    ...(values.isDefault ? { isDefault: true as const } : {}),
  };
  return (await api.patch<Address>(`/me/addresses/${id}`, body)).data;
}

export async function deleteAddress(id: string): Promise<void> {
  await api.delete(`/me/addresses/${id}`);
}

export async function setDefaultAddress(id: string): Promise<void> {
  await api.post(`/me/addresses/${id}/default`);
}

export async function getSessions(signal?: AbortSignal): Promise<DeviceSession[]> {
  return (await api.get<DeviceSession[]>('/me/sessions', { signal })).data;
}

export async function revokeSession(sessionId: string): Promise<{ current: boolean }> {
  return (await api.delete<{ current: boolean }>(`/me/sessions/${sessionId}`)).data;
}

export async function getPreferences(signal?: AbortSignal): Promise<Preferences> {
  return (await api.get<Preferences>('/me/notification-preferences', { signal })).data;
}

export async function updatePreferences(update: PreferencesUpdate): Promise<Preferences> {
  return (await api.patch<Preferences>('/me/notification-preferences', update)).data;
}
