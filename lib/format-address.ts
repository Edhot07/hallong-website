interface FormatableAddress {
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

/** Address lines split for multi-line rendering (cards, summaries). */
export function formatAddressLines(addr: FormatableAddress): string[] {
  const line1 = addr.addressLine1?.trim();
  const line2 = addr.addressLine2?.trim();
  const city = addr.city?.trim();
  const state = addr.state?.trim();
  const postal = addr.postalCode?.trim();
  const country = addr.country?.trim();

  const locality = [city, state].filter(Boolean).join(" ");
  const region = [postal, country].filter(Boolean).join(" ");

  return [line1, line2, locality, region].filter(
    (part): part is string => Boolean(part),
  );
}

/**
 * Single-line address string, e.g.
 * "Flat 12, MG Road, Mumbai, MH 400001, IN".
 */
export function formatAddress(addr: FormatableAddress): string {
  return formatAddressLines(addr).join(", ");
}
