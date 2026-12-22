"use client";

import { useQuery } from "@tanstack/react-query";
import { getDeliveryOptionsAction } from "@/lib/actions/addresses";
import { deliveryOptionsKey } from "@/lib/query-keys";
import type { GetDeliveryOptionsResult } from "@/types/address";

/**
 * Shipping options for the cart at a given address — server resolves the
 * member, verifies address ownership, then estimates via the Wix cart API.
 */
export function useDeliveryOptions(addressId?: string) {
  const query = useQuery<GetDeliveryOptionsResult>({
    queryKey: deliveryOptionsKey(addressId),
    queryFn: () => getDeliveryOptionsAction(addressId ?? ""),
    enabled: Boolean(addressId),
    retry: false,
  });

  const data = query.data;
  const failure = data !== undefined && !data.success ? data : null;

  return {
    options: data?.success ? data.options : [],
    regionName: data?.success ? data.regionName : undefined,
    selectedOptionCode: data?.success ? data.selectedOptionCode : undefined,
    notice: data?.success ? data.notice : undefined,
    isLoading: query.isLoading,
    isError: query.isError || Boolean(failure),
    failure,
    refetch: query.refetch,
  };
}
