import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { qk } from '@/lib/apiClient';
import { useSessionStore } from '@/stores/sessionStore';

import type { AddressValues, Me } from '../types';
import {
  createAddress,
  deleteAddress,
  getAddresses,
  getMe,
  getPreferences,
  getSessions,
  revokeSession,
  setDefaultAddress,
  updateAddress,
  updateMe,
  updatePreferences,
} from './accountApi';

/** Every query here is one customer's own data: it only runs while someone is signed in. */
function useSignedIn(): boolean {
  return useSessionStore((state) => state.status === 'authenticated');
}

export function useMe() {
  const enabled = useSignedIn();
  return useQuery({ queryKey: qk.me.profile(), queryFn: ({ signal }) => getMe(signal), enabled });
}

export function useUpdateMe() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateMe,
    onSuccess: (me: Me) => {
      queryClient.setQueryData(qk.me.profile(), me);
      // The header greets by first name.
      useSessionStore.getState().setAuthenticated({
        id: me.id,
        firstName: me.firstName,
        emailVerified: me.emailVerified,
      });
    },
  });
}

export function useAddresses() {
  const enabled = useSignedIn();
  return useQuery({
    queryKey: qk.me.addresses(),
    queryFn: ({ signal }) => getAddresses(signal),
    enabled,
  });
}

/** Any change to the address book also changes which address `GET /me` names as default. */
function useAddressBookChange<V, R>(mutationFn: (variables: V) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.me.addresses() }),
        queryClient.invalidateQueries({ queryKey: qk.me.profile() }),
      ]),
  });
}

export function useSaveAddress() {
  return useAddressBookChange(({ id, values }: { id: string | null; values: AddressValues }) =>
    id === null ? createAddress(values) : updateAddress(id, values),
  );
}

export function useDeleteAddress() {
  return useAddressBookChange(deleteAddress);
}

export function useSetDefaultAddress() {
  return useAddressBookChange(setDefaultAddress);
}

export function useSessions() {
  const enabled = useSignedIn();
  return useQuery({
    queryKey: qk.me.sessions(),
    queryFn: ({ signal }) => getSessions(signal),
    enabled,
    staleTime: 0,
  });
}

export function useRevokeSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: revokeSession,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: qk.me.sessions() }),
  });
}

export function usePreferences() {
  const enabled = useSignedIn();
  return useQuery({
    queryKey: qk.me.preferences(),
    queryFn: ({ signal }) => getPreferences(signal),
    enabled,
  });
}

export function useUpdatePreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updatePreferences,
    onSuccess: (preferences) => queryClient.setQueryData(qk.me.preferences(), preferences),
  });
}
