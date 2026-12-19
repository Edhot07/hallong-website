import {
  isValidPhoneNumber,
  parsePhoneNumberFromString,
} from "libphonenumber-js";

/**
 * Validate a phone number. Defaults to the Indian national format, so plain
 * 10-digit mobiles work; values starting with `+` parse as international.
 * Used on both the client (form validation) and the server (save routes).
 */
export function isValidPhone(raw?: string | null): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const phone = parsePhoneNumberFromString(trimmed, "IN");
    return (
      phone !== undefined &&
      phone.isValid() &&
      phone.country === "IN" &&
      /^[6-9]\d{9}$/.test(phone.nationalNumber)
    );
  } catch {
    return false;
  }
}
