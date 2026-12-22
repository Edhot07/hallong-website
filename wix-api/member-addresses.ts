import type { WixClient } from "@/lib/wix-client.base";
import type {
  AddressInput,
  AddressSaveOptions,
  ContactAddress,
  MemberAddressRecord,
} from "@/types/address";

/**
 * The address-book members (`createMemberAddress` / `updateMemberAddress` /
 * `deleteMemberAddress`) ship in the SDK runtime of
 * `@wix/auto_sdk_members_members` (verified against its exports) but the
 * published typings for `@wix/members` omit them. Declare the signatures
 * once here so every call stays fully typed — these are still the official
 * SDK functions, never raw REST.
 */
interface MembersAddressBook {
  createMemberAddress(
    memberId: string,
    address: ContactAddress,
  ): Promise<{ address?: ContactAddress }>;
  updateMemberAddress(
    identifiers: { memberId: string; addressId?: string | null },
    address: ContactAddress,
  ): Promise<{ address?: ContactAddress }>;
  deleteMemberAddress(identifiers: {
    memberId: string;
    addressId: string;
  }): Promise<void>;
}

function addressBook(client: WixClient): MembersAddressBook {
  return client.members as unknown as MembersAddressBook;
}

/**
 * The session member's full contact-address list, read with the member's own
 * identity (`getCurrentMember`). Ownership checks are always "does this id
 * exist in THIS member's list" — a browser-supplied id alone proves nothing.
 */
export async function fetchContactAddresses(
  client: WixClient,
): Promise<ContactAddress[]> {
  const res = await client.members.getCurrentMember({ fieldsets: ["FULL"] });
  return (res.member?.contact?.addresses ?? []) as ContactAddress[];
}

/** Raw address by id from a previously fetched list, or null. */
export function findAddress(
  addresses: ContactAddress[],
  addressId: string,
): ContactAddress | null {
  if (!addressId) return null;
  return addresses.find((address) => address._id === addressId) ?? null;
}

/** Map a raw contact address onto the UI/action view model. */
export function toRecord(address: ContactAddress): MemberAddressRecord {
  const street = address.streetAddress;
  const streetLine = [street?.number, street?.name]
    .filter(Boolean)
    .join(" ")
    .trim();
  const recipient = address.recipient;
  const fullName = [recipient?.firstName, recipient?.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();

  return {
    _id: String(address._id ?? ""),
    fullName,
    phone: recipient?.phone ?? "",
    addressLine1: address.addressLine?.trim() || streetLine,
    addressLine2: address.addressLine2 ?? undefined,
    city: address.city ?? "",
    state: address.subdivision ?? undefined,
    postalCode: address.postalCode ?? "",
    country: address.country || "IN",
    saved: address.saved === true,
    isDefault: address.saved === true && address.savedDefault === true,
  };
}

/** Recipient payload from the form's fullName/phone. */
function recipientFromInput(input: AddressInput) {
  const parts = input.fullName.trim().split(/\s+/);
  const firstName = parts.shift() ?? "";
  const lastName = parts.join(" ");
  return { firstName, lastName, phone: input.phone };
}

/**
 * Full-replace payload for create/update. Address fields are always written
 * explicitly (no field mask means the server replaces every field), and
 * `streetAddress` is intentionally omitted so the oneof resolves to
 * `addressLine`.
 */
function payloadFromInput(
  input: AddressInput,
  flags: { saved: boolean; savedDefault: boolean },
): ContactAddress {
  return {
    addressLine: input.addressLine1,
    addressLine2: input.addressLine2 || undefined,
    city: input.city,
    subdivision: input.state || undefined,
    country: input.country || "IN",
    postalCode: input.postalCode,
    recipient: recipientFromInput(input),
    saved: flags.saved,
    savedDefault: flags.savedDefault,
  };
}

/**
 * Enforce the platform invariant for this member: `targetId` is `saved` and
 * the only address with `savedDefault === true`. Every other address keeps
 * its fields and only has its default flag cleared. Reads back the result
 * and retries the clear pass once if the platform left a stray default.
 */
async function enforceSingleDefault(
  client: WixClient,
  memberId: string,
  targetId: string,
): Promise<MemberAddressRecord | null> {
  const book = addressBook(client);

  for (let attempt = 0; attempt < 2; attempt++) {
    const addresses = await fetchContactAddresses(client);
    const target = findAddress(addresses, targetId);
    if (!target) return null;

    if (target.saved !== true || target.savedDefault !== true) {
      await book.updateMemberAddress(
        { memberId, addressId: targetId },
        { ...target, saved: true, savedDefault: true },
      );
    }

    const strays = addresses.filter(
      (address) => address._id !== targetId && address.savedDefault === true,
    );
    for (const stray of strays) {
      if (!stray._id) continue;
      await book.updateMemberAddress(
        { memberId, addressId: stray._id },
        { ...stray, savedDefault: false },
      );
    }

    const after = await fetchContactAddresses(client);
    const updated = findAddress(after, targetId);
    if (!updated) return null;
    const stillWrong = after.some(
      (address) => address._id !== targetId && address.savedDefault === true,
    );
    if (!stillWrong) return toRecord(updated);
  }

  return null;
}

/**
 * Add an address to the member's contact. `save` puts it in the address
 * book (`saved === true`); `makeDefault` (or being the first saved address)
 * makes it the single default. Returns the stored address, or null when the
 * member could not be resolved.
 */
export async function createContactAddress(
  client: WixClient,
  memberId: string,
  input: AddressInput,
  options?: AddressSaveOptions,
): Promise<MemberAddressRecord | null> {
  const save = options?.save ?? true;
  const existing = await fetchContactAddresses(client);
  const existingSaved = existing.filter((address) => address.saved === true);
  const makeDefault =
    save && (options?.makeDefault === true || existingSaved.length === 0);

  const book = addressBook(client);
  const res = await book.createMemberAddress(
    memberId,
    payloadFromInput(input, {
      saved: save,
      savedDefault: save && makeDefault,
    }),
  );
  const created = res.address;
  if (!created?._id) return null;

  if (save && makeDefault) {
    const record = await enforceSingleDefault(client, memberId, created._id);
    if (record) return record;
  }
  return toRecord(created);
}

/**
 * Replace an address's fields (ownership already verified by the caller
 * finding it in this member's list). `saved` / `savedDefault` are preserved
 * — use saveContactAddress / setDefaultContactAddress to change them.
 * Returns null when the address vanished mid-flight.
 */
export async function updateContactAddress(
  client: WixClient,
  memberId: string,
  existing: ContactAddress,
  input: AddressInput,
): Promise<MemberAddressRecord | null> {
  const book = addressBook(client);
  const res = await book.updateMemberAddress(
    { memberId, addressId: existing._id },
    payloadFromInput(input, {
      saved: existing.saved === true,
      savedDefault: existing.savedDefault === true,
    }),
  );
  return res.address ? toRecord(res.address) : null;
}

/**
 * Save an address into the address book (`saved === true`). Becomes the
 * default when no other saved address holds the default. Returns the
 * updated record, or null when the address is not on this member.
 */
export async function saveContactAddress(
  client: WixClient,
  memberId: string,
  addressId: string,
): Promise<MemberAddressRecord | null> {
  const addresses = await fetchContactAddresses(client);
  const target = findAddress(addresses, addressId);
  if (!target) return null;
  if (target.saved === true && target.savedDefault === true) {
    return toRecord(target);
  }

  const anotherDefaultExists = addresses.some(
    (address) =>
      address._id !== addressId &&
      address.saved === true &&
      address.savedDefault === true,
  );
  const makeDefault = target.savedDefault === true || !anotherDefaultExists;

  const book = addressBook(client);
  await book.updateMemberAddress(
    { memberId, addressId },
    { ...target, saved: true, savedDefault: makeDefault },
  );

  if (makeDefault) {
    const record = await enforceSingleDefault(client, memberId, addressId);
    if (record) return record;
  }
  const after = await fetchContactAddresses(client);
  const updated = findAddress(after, addressId);
  return updated ? toRecord(updated) : null;
}

/**
 * Set an address as the default: it becomes `saved` + `savedDefault`, and
 * every other address is explicitly cleared of `savedDefault`. No CMS item
 * and no custom member field — only `member.contact.addresses` changes.
 * Returns the updated record, or null when the address is not on this member.
 */
export async function setDefaultContactAddress(
  client: WixClient,
  memberId: string,
  addressId: string,
): Promise<MemberAddressRecord | null> {
  return enforceSingleDefault(client, memberId, addressId);
}

/**
 * Delete an address. The platform promotes the first remaining saved
 * address to default when the default one is removed.
 * Returns false when the address is not on this member.
 */
export async function deleteContactAddress(
  client: WixClient,
  memberId: string,
  addressId: string,
): Promise<boolean> {
  const addresses = await fetchContactAddresses(client);
  if (!findAddress(addresses, addressId)) return false;
  await addressBook(client).deleteMemberAddress({ memberId, addressId });
  return true;
}

export type ResolveDefaultAddressResult =
  | { status: "ok"; address: MemberAddressRecord }
  | { status: "no_default" };

/**
 * The member's default delivery address: the saved address holding
 * `savedDefault`, falling back to the first saved address (the platform's
 * own "first saved becomes default" rule), then to none.
 */
export async function resolveDefaultAddress(
  client: WixClient,
): Promise<ResolveDefaultAddressResult> {
  const addresses = await fetchContactAddresses(client);
  const saved = addresses.filter((address) => address.saved === true);
  const fallback =
    saved.find((address) => address.savedDefault === true) ?? saved[0];
  if (fallback) return { status: "ok", address: toRecord(fallback) };
  return { status: "no_default" };
}
