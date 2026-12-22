"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  createAddressAction,
  deleteAddressAction,
  getDefaultAddressAction,
  listAddressesAction,
  saveAddressAction,
  setDefaultAddressAction,
  updateAddressAction,
} from "@/lib/actions/addresses";
import { defaultAddressKey, memberAddressesKey } from "@/lib/query-keys";
import { getErrorMessage } from "@/lib/utils";
import type {
  AddressInput,
  AddressSaveOptions,
  MemberAddressRecord,
} from "@/types/address";

/**
 * Full contact-address book for the signed-in member, kept in sync with the
 * server: every mutation invalidates the list and the nested default-address
 * key. Only `saved === true` addresses belong to the address book — the
 * split is exposed so UIs can render unsaved entries separately.
 */
export function useMemberAddresses() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: memberAddressesKey,
    queryFn: listAddressesAction,
    retry: false,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: memberAddressesKey });

  const createMutation = useMutation({
    mutationFn: ({
      input,
      save,
      makeDefault,
    }: {
      input: AddressInput;
      save?: boolean;
      makeDefault?: boolean;
    }) => createAddressAction(input, { save, makeDefault }),
    onSuccess: async (res) => {
      await invalidate();
      if (res.success) toast.success("Address saved");
      else toast.error(res.message);
    },
    onError: (err) => {
      console.error("Create address error:", err);
      toast.error(getErrorMessage(err, "Failed to save the address"));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ addressId, input }: { addressId: string; input: AddressInput }) =>
      updateAddressAction(addressId, input),
    onSuccess: async (res) => {
      await invalidate();
      if (res.success) toast.success("Address updated");
      else toast.error(res.message);
    },
    onError: (err) => {
      console.error("Update address error:", err);
      toast.error(getErrorMessage(err, "Failed to update the address"));
    },
  });

  const saveMutation = useMutation({
    mutationFn: (addressId: string) => saveAddressAction(addressId),
    onSuccess: async (res) => {
      await invalidate();
      if (res.success) toast.success("Address saved to your address book");
      else toast.error(res.message);
    },
    onError: (err) => {
      console.error("Save address error:", err);
      toast.error(getErrorMessage(err, "Failed to save the address"));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (addressId: string) => deleteAddressAction(addressId),
    onSuccess: async (res) => {
      await invalidate();
      if (res.success) toast.success("Address removed");
      else toast.error(res.message);
    },
    onError: (err) => {
      console.error("Delete address error:", err);
      toast.error(getErrorMessage(err, "Failed to delete the address"));
    },
  });

  const setDefaultMutation = useMutation({
    mutationFn: (addressId: string) => setDefaultAddressAction(addressId),
    onSuccess: async (res) => {
      await invalidate();
      if (res.success) toast.success("Default address updated");
      else toast.error(res.message);
    },
    onError: (err) => {
      console.error("Set default address error:", err);
      toast.error(getErrorMessage(err, "Failed to set the default address"));
    },
  });

  const data = query.data;
  const addresses = data?.success ? data.addresses : [];
  const savedAddresses = addresses.filter((address) => address.saved);
  const unsavedAddresses = addresses.filter((address) => !address.saved);
  // Default first within the saved group.
  const sortedSaved = [...savedAddresses].sort(
    (a, b) => Number(b.isDefault) - Number(a.isDefault),
  );
  const defaultAddress = savedAddresses.find((address) => address.isDefault) ?? null;

  return {
    /** Every contact address (saved and unsaved), default first among saved. */
    addresses,
    savedAddresses: sortedSaved,
    unsavedAddresses,
    defaultAddress,
    isLoading: query.isLoading,
    isError: query.isError || (data !== undefined && !data.success),
    isUnauthenticated:
      data !== undefined && !data.success && data.reason === "NOT_AUTHENTICATED",
    isEmpty: !query.isLoading && sortedSaved.length === 0,
    refetch: query.refetch,
    createAddress: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateAddress: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    saveAddress: saveMutation.mutateAsync,
    isSaving: saveMutation.isPending,
    deleteAddress: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
    setDefaultAddress: setDefaultMutation.mutateAsync,
    isSettingDefault: setDefaultMutation.isPending,
  };
}

/**
 * The member's default delivery address — the saved address holding
 * `savedDefault === true` (falling back to the first saved address).
 */
export function useDefaultAddress() {
  const query = useQuery({
    queryKey: defaultAddressKey,
    queryFn: getDefaultAddressAction,
    retry: false,
  });

  const data = query.data;
  const failure = data !== undefined && !data.success ? data : null;

  return {
    address: data?.success ? data.address : null,
    isLoading: query.isLoading,
    isUnauthenticated: failure?.reason === "NOT_AUTHENTICATED",
    isEmpty: failure?.reason === "NO_DEFAULT_ADDRESS",
    reason: failure?.reason,
    message: failure?.message,
    refetch: query.refetch,
  };
}

export type { MemberAddressRecord, AddressSaveOptions };
