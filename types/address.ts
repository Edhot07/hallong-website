/** Recipient (name/phone) attached to a Wix member contact address. */
export interface AddressRecipient {
  firstName?: string;
  lastName?: string;
  company?: string;
  phone?: string;
}

/**
 * A raw Wix member contact address (`member.contact.addresses[]`).
 *
 * `saved` marks membership in the address book and `savedDefault` marks the
 * single default — the platform maintains "exactly one default among saved".
 * `recipient` carries the delivery contact; `streetAddress` is the split
 * alternative to `addressLine` (a oneof on the Wix side).
 */
export interface ContactAddress {
  _id?: string | null;
  addressLine?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  subdivision?: string | null;
  country?: string | null;
  postalCode?: string | null;
  streetAddress?: { number?: string | null; name?: string | null } | null;
  recipient?: AddressRecipient | null;
  saved?: boolean | null;
  savedDefault?: boolean | null;
}

/**
 * Normalized address view model used by the UI and action results — mapped
 * from a ContactAddress (`state` ← `subdivision`, `addressLine1` ←
 * `addressLine`/`streetAddress`, `fullName`/`phone` ← `recipient`).
 */
export interface MemberAddressRecord {
  /** Wix address id — the canonical id used everywhere. */
  _id: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state?: string;
  postalCode: string;
  /** ISO 3166-1 alpha-2, e.g. "IN". */
  country: string;
  /** `saved === true` — member address-book entry. */
  saved: boolean;
  /** `saved === true && savedDefault === true` — the default address. */
  isDefault: boolean;
}

/** Client-submitted payload for creating/updating an address. */
export interface AddressInput {
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state?: string;
  postalCode: string;
  country?: string;
}

/** Create-mode options: whether to save into the address book / set default. */
export interface AddressSaveOptions {
  save?: boolean;
  makeDefault?: boolean;
}

export type AddressFieldErrors = Partial<Record<keyof AddressInput, string>>;

export type AddressActionFailureReason =
  | "NOT_AUTHENTICATED"
  | "NOT_FOUND"
  | "VALIDATION"
  | "NO_DEFAULT_ADDRESS"
  | "ADDRESS_NOT_FOUND"
  | "CART_EMPTY"
  | "ESTIMATE_FAILED"
  | "UNKNOWN";

/** Every address/delivery/checkout action failure shares this shape. */
export interface AddressActionFailure {
  success: false;
  reason: AddressActionFailureReason;
  message: string;
}

export interface SaveAddressSuccess {
  success: true;
  address: MemberAddressRecord;
}

export type SaveAddressResult = SaveAddressSuccess | AddressActionFailure;

export type SetDefaultAddressResult = SaveAddressSuccess | AddressActionFailure;

export type ListAddressesResult =
  | { success: true; addresses: MemberAddressRecord[] }
  | AddressActionFailure;

export type DeleteAddressResult = { success: true } | AddressActionFailure;

export type GetDefaultAddressResult =
  | { success: true; address: MemberAddressRecord }
  | AddressActionFailure;

export interface DeliveryOption {
  code: string;
  title: string;
  deliveryTime?: string;
  priceAmount?: string;
  priceFormatted?: string;
}

export type GetDeliveryOptionsResult =
  | {
      success: true;
      options: DeliveryOption[];
      regionName?: string;
      selectedOptionCode?: string;
      /** Non-fatal shipping calculation notice, e.g. partial carrier errors. */
      notice?: string;
    }
  | AddressActionFailure;

export type StartCheckoutResult =
  | { success: true; url: string }
  | AddressActionFailure;
