"use server";

import { requireMemberSession } from "@/lib/member-session";
import { getWixServerClient } from "@/lib/wix-server-client";
import { parseAddressInput } from "@/lib/address-validation";
import { getErrorMessage } from "@/lib/utils";
import {
  createContactAddress,
  deleteContactAddress,
  fetchContactAddresses,
  findAddress,
  resolveDefaultAddress,
  saveContactAddress,
  setDefaultContactAddress,
  toRecord,
  updateContactAddress,
} from "@/wix-api/member-addresses";
import { getCheckoutUrlForCurrentCart, recordToCheckoutAddress } from "@/wix-api/checkout";
import type {
  AddressActionFailure,
  AddressActionFailureReason,
  AddressInput,
  AddressSaveOptions,
  DeleteAddressResult,
  GetDefaultAddressResult,
  GetDeliveryOptionsResult,
  ListAddressesResult,
  SaveAddressResult,
  SetDefaultAddressResult,
  StartCheckoutResult,
} from "@/types/address";
import type { DeliveryOption } from "@/types/address";

function failure(
  reason: AddressActionFailureReason,
  message: string,
): AddressActionFailure {
  return { success: false, reason, message };
}

function mapServerError(error: unknown, fallback: string): AddressActionFailure {
  console.error("Address action failed:", error);
  return failure("UNKNOWN", getErrorMessage(error, fallback));
}

export async function listAddressesAction(): Promise<ListAddressesResult> {
  const session = await requireMemberSession();
  if (!session) return failure("NOT_AUTHENTICATED", "Please sign in to view your addresses.");
  try {
    const addresses = await fetchContactAddresses(session.client);
    return { success: true, addresses: addresses.map(toRecord) };
  } catch (error) {
    return mapServerError(error, "Failed to load addresses.");
  }
}

export async function createAddressAction(
  raw: Partial<AddressInput>,
  options?: AddressSaveOptions,
): Promise<SaveAddressResult> {
  const session = await requireMemberSession();
  if (!session) return failure("NOT_AUTHENTICATED", "Please sign in to save an address.");

  const parsed = parseAddressInput(raw);
  if (!parsed.ok) return failure("VALIDATION", parsed.message);

  try {
    const address = await createContactAddress(
      session.client,
      session.member.id,
      parsed.input,
      options,
    );
    if (!address) {
      return failure("UNKNOWN", "Could not save the address — please try again.");
    }
    return { success: true, address };
  } catch (error) {
    return mapServerError(error, "Failed to save the address.");
  }
}

export async function updateAddressAction(
  addressId: string,
  raw: Partial<AddressInput>,
): Promise<SaveAddressResult> {
  const session = await requireMemberSession();
  if (!session) return failure("NOT_AUTHENTICATED", "Please sign in to update an address.");

  const parsed = parseAddressInput(raw);
  if (!parsed.ok) return failure("VALIDATION", parsed.message);

  try {
    // Ownership: the id must exist in this session member's own list.
    const addresses = await fetchContactAddresses(session.client);
    const existing = findAddress(addresses, addressId);
    if (!existing) return failure("NOT_FOUND", "This address no longer exists.");

    const updated = await updateContactAddress(
      session.client,
      session.member.id,
      existing,
      parsed.input,
    );
    if (!updated) return failure("NOT_FOUND", "This address no longer exists.");
    return { success: true, address: updated };
  } catch (error) {
    return mapServerError(error, "Failed to update the address.");
  }
}

/** Save an existing contact address into the address book. */
export async function saveAddressAction(addressId: string): Promise<SaveAddressResult> {
  const session = await requireMemberSession();
  if (!session) return failure("NOT_AUTHENTICATED", "Please sign in to save an address.");

  try {
    const saved = await saveContactAddress(session.client, session.member.id, addressId);
    if (!saved) return failure("NOT_FOUND", "This address no longer exists.");
    return { success: true, address: saved };
  } catch (error) {
    return mapServerError(error, "Failed to save the address.");
  }
}

export async function deleteAddressAction(addressId: string): Promise<DeleteAddressResult> {
  const session = await requireMemberSession();
  if (!session) return failure("NOT_AUTHENTICATED", "Please sign in to delete an address.");

  try {
    const removed = await deleteContactAddress(
      session.client,
      session.member.id,
      addressId,
    );
    if (!removed) return failure("NOT_FOUND", "This address no longer exists.");
    return { success: true };
  } catch (error) {
    return mapServerError(error, "Failed to delete the address.");
  }
}

export async function setDefaultAddressAction(
  addressId: string,
): Promise<SetDefaultAddressResult> {
  const session = await requireMemberSession();
  if (!session) return failure("NOT_AUTHENTICATED", "Please sign in to set a default address.");

  try {
    const updated = await setDefaultContactAddress(
      session.client,
      session.member.id,
      addressId,
    );
    if (!updated) return failure("NOT_FOUND", "This address no longer exists.");
    return { success: true, address: updated };
  } catch (error) {
    return mapServerError(error, "Failed to set the default address.");
  }
}

export async function getDefaultAddressAction(): Promise<GetDefaultAddressResult> {
  const session = await requireMemberSession();
  if (!session) return failure("NOT_AUTHENTICATED", "Please sign in to view your addresses.");
  try {
    const resolved = await resolveDefaultAddress(session.client);
    if (resolved.status === "ok") return { success: true, address: resolved.address };
    return failure("NO_DEFAULT_ADDRESS", "No default address saved yet.");
  } catch (error) {
    return mapServerError(error, "Failed to load the default address.");
  }
}

function shippingAddressOf(address: {
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state?: string;
  postalCode: string;
  country: string;
}) {
  return {
    addressLine1: address.addressLine1,
    addressLine2: address.addressLine2 || undefined,
    city: address.city || undefined,
    subdivision: address.state || undefined,
    postalCode: address.postalCode || undefined,
    country: address.country || "IN",
  };
}

/** Pull a human-readable shipping-calculation error out of the estimate payload. */
function extractCalculationMessage(calculationErrors: unknown): string | undefined {
  if (!calculationErrors || typeof calculationErrors !== "object") return undefined;
  const root = calculationErrors as Record<string, unknown>;

  const readDescription = (value: unknown): string | undefined => {
    if (!value || typeof value !== "object") return undefined;
    const record = value as Record<string, unknown>;
    if (typeof record.description === "string") return record.description;
    const appError = record.applicationError;
    if (appError && typeof appError === "object") {
      const desc = (appError as Record<string, unknown>).description;
      if (typeof desc === "string") return desc;
    }
    return undefined;
  };

  return (
    readDescription(root.generalShippingCalculationError) ??
    readDescription(root.carrierErrors)
  );
}

export async function getDeliveryOptionsAction(
  addressId: string,
): Promise<GetDeliveryOptionsResult> {
  const session = await requireMemberSession();
  if (!session) {
    return failure("NOT_AUTHENTICATED", "Please sign in to see delivery options.");
  }

  try {
    const addresses = await fetchContactAddresses(session.client);
    let address;
    if (addressId) {
      const owned = findAddress(addresses, addressId);
      if (!owned) {
        return failure("ADDRESS_NOT_FOUND", "This address is no longer available.");
      }
      address = toRecord(owned);
    } else {
      const resolved = await resolveDefaultAddress(session.client);
      if (resolved.status !== "ok") {
        return failure("NO_DEFAULT_ADDRESS", "Choose a delivery address first.");
      }
      address = resolved.address;
    }

    let hasCartItems = false;
    try {
      const cart = await session.client.currentCart.getCurrentCart();
      hasCartItems = Boolean(cart?.lineItems?.length);
    } catch {
      hasCartItems = false;
    }
    if (!hasCartItems) {
      return failure("CART_EMPTY", "Your cart is empty — add items before choosing delivery.");
    }

    const estimateResult = await session.client.currentCart
      .estimateCurrentCartTotals({
        shippingAddress: shippingAddressOf(address),
      })
      .then((estimate) => ({ estimate }))
      .catch((error: unknown) => ({
        error: getErrorMessage(
          error,
          "We couldn't calculate delivery options for this address.",
        ),
      }));
    if ("error" in estimateResult) {
      return failure("ESTIMATE_FAILED", estimateResult.error);
    }
    const estimate = estimateResult.estimate;

    const shipping = estimate.shippingInfo;
    const options: DeliveryOption[] = [];
    const seen = new Set<string>();
    for (const carrier of shipping?.carrierServiceOptions ?? []) {
      for (const option of carrier?.shippingOptions ?? []) {
        const code = option?.code ?? "";
        if (!code || seen.has(code)) continue;
        seen.add(code);
        options.push({
          code,
          title: option.title || "Standard shipping",
          deliveryTime: option.logistics?.deliveryTime ?? undefined,
          priceAmount: option.cost?.price?.amount ?? undefined,
          priceFormatted: option.cost?.price?.formattedAmount ?? undefined,
        });
      }
    }

    const calcMessage = extractCalculationMessage(estimate.calculationErrors);

    if (options.length === 0) {
      return failure(
        "ESTIMATE_FAILED",
        calcMessage ||
          "We couldn't calculate delivery options for this address. Try a different address.",
      );
    }

    return {
      success: true,
      options,
      regionName: shipping?.region?.name ?? undefined,
      selectedOptionCode: shipping?.selectedCarrierServiceOption?.code ?? undefined,
      notice: calcMessage,
    };
  } catch (error) {
    return mapServerError(error, "Failed to calculate delivery options.");
  }
}

export async function startCheckoutAction(
  addressId?: string,
): Promise<StartCheckoutResult> {
  try {
    let client;
    let address;

    if (addressId) {
      const session = await requireMemberSession();
      if (!session) {
        return failure("NOT_AUTHENTICATED", "Please sign in to use a saved address.");
      }
      // Ownership: the id must exist in this session member's own list.
      const addresses = await fetchContactAddresses(session.client);
      const owned = findAddress(addresses, addressId);
      if (!owned) {
        return failure("NOT_FOUND", "This address is no longer available.");
      }
      address = toRecord(owned);
      client = session.client;
    } else {
      // Guest checkout (no prefill) — session cookie still scopes the cart.
      client = await getWixServerClient();
    }

    const url = await getCheckoutUrlForCurrentCart(
      client,
      address ? recordToCheckoutAddress(address) : undefined,
    );
    return { success: true, url };
  } catch (error) {
    return mapServerError(error, "Failed to start checkout.");
  }
}
