import type { AddressFieldErrors, AddressInput } from "@/types/address";
import { isValidPhone } from "@/lib/phone";

const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/g;
const IN_PIN_RE = /^[1-9][0-9]{5}$/;
const COUNTRY_RE = /^[A-Za-z]{2}$/;
const GENERIC_POSTAL_RE = /^[A-Za-z0-9][A-Za-z0-9 -]{1,9}$/;

const LIMITS = {
  fullName: 100,
  phone: 20,
  addressLine1: 200,
  addressLine2: 200,
  city: 80,
  state: 80,
  postalCode: 16,
} as const;

function clean(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(CONTROL_CHARS_RE, "").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Strip control characters, collapse whitespace, trim and cap lengths. */
export function normalizeAddressInput(raw: Partial<AddressInput>): AddressInput {
  const country = clean(raw.country, 2).toUpperCase();
  return {
    fullName: clean(raw.fullName, LIMITS.fullName),
    phone: clean(raw.phone, LIMITS.phone),
    addressLine1: clean(raw.addressLine1, LIMITS.addressLine1),
    addressLine2: clean(raw.addressLine2, LIMITS.addressLine2),
    city: clean(raw.city, LIMITS.city),
    state: clean(raw.state, LIMITS.state),
    postalCode: clean(raw.postalCode, LIMITS.postalCode),
    country: COUNTRY_RE.test(country) ? country : "IN",
  };
}

export function validatePhoneForCountry(phone: string, country: string): boolean {
  if (country === "IN") return isValidPhone(phone);
  const trimmed = phone.replace(/[\s()-]/g, "");
  return /^\+?[1-9]\d{6,14}$/.test(trimmed);
}

export function validatePostalCode(postalCode: string, country: string): boolean {
  if (country === "IN") return IN_PIN_RE.test(postalCode);
  return GENERIC_POSTAL_RE.test(postalCode);
}

/** Returns field-keyed error messages, or null when the input is valid. */
export function validateAddressInput(input: AddressInput): AddressFieldErrors | null {
  const country = input.country || "IN";
  const errors: AddressFieldErrors = {};

  if (!input.fullName) errors.fullName = "Full name is required";
  if (!input.phone) errors.phone = "Phone number is required";
  else if (!validatePhoneForCountry(input.phone, country)) {
    errors.phone =
      country === "IN"
        ? "Enter a valid 10-digit Indian mobile number"
        : "Enter a valid phone number";
  }
  if (!input.addressLine1) errors.addressLine1 = "Address line 1 is required";
  if (!input.city) errors.city = "City is required";
  if (!input.postalCode) errors.postalCode = "Postal code is required";
  else if (!validatePostalCode(input.postalCode, country)) {
    errors.postalCode =
      country === "IN" ? "Enter a valid 6-digit PIN code" : "Enter a valid postal code";
  }
  if (!COUNTRY_RE.test(country)) errors.country = "Enter a 2-letter country code";

  return Object.keys(errors).length > 0 ? errors : null;
}

/** Normalize then validate in one step (server actions use this). */
export function parseAddressInput(
  raw: Partial<AddressInput>,
): { ok: true; input: AddressInput } | { ok: false; errors: AddressFieldErrors; message: string } {
  const input = normalizeAddressInput(raw);
  const errors = validateAddressInput(input);
  if (errors) {
    return {
      ok: false,
      errors,
      message: Object.values(errors)[0] || "Please check the address fields",
    };
  }
  return { ok: true, input };
}
