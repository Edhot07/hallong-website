import { cache } from "react";
import type { WixClient } from "@/lib/wix-client.base";
import { getWixImageUrl } from "@/lib/wixMedia";
import type { MemberAddress, MemberProfile } from "@/types/product";

export const getLoggedInMember = cache(
  async (wixClient: WixClient): Promise<MemberProfile | null> => {
    try {
      if (!wixClient.auth.loggedIn()) {
        return null;
      }

      const res = await wixClient.members.getCurrentMember({
        fieldsets: ["FULL"],
      });

      const m = res.member;
      if (!m || !m._id) return null;

      const addresses: MemberAddress[] = (m.contact?.addresses || []).map(
        (addr: any) => ({
          id: addr._id || addr.id,
          addressLine:
            addr.street?.name ||
            addr.address?.addressLine1 ||
            addr.addressLine ||
            "",
          addressLine2:
            addr.street?.apt ||
            addr.address?.addressLine2 ||
            addr.addressLine2 ||
            "",
          city: addr.city || addr.address?.city || "",
          subdivision: addr.subdivision || addr.address?.subdivision || "",
          postalCode: addr.postalCode || addr.address?.postalCode || "",
          country: addr.country || addr.address?.country || "IN",
        })
      );

      return {
        id: m._id,
        email: m.loginEmail || m.contact?.emails?.[0] || "",
        nickname: m.profile?.nickname || "",
        firstName: m.contact?.firstName || m.profile?.nickname || "",
        lastName: m.contact?.lastName || "",
        phone: m.contact?.phones?.[0] || "",
        photoUrl: m.profile?.photo?.url
          ? getWixImageUrl(m.profile.photo.url, 200, 200)
          : undefined,
        addresses,
      };
    } catch {
      return null;
    }
  }
);

export interface UpdateMemberProfileValues {
  nickname?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  photoUrl?: string;
}

export async function updateMemberInfo(
  wixClient: WixClient,
  memberId: string,
  { nickname, firstName, lastName, phone, photoUrl }: UpdateMemberProfileValues
) {
  return wixClient.members.updateMember(memberId, {
    profile: {
      nickname,
      photo: photoUrl ? { url: photoUrl } : undefined,
    },
    contact: {
      firstName,
      lastName,
      phones: phone ? [phone] : undefined,
    },
  } as any);
}

export async function updateMemberAddresses(
  wixClient: WixClient,
  memberId: string,
  addresses: MemberAddress[]
) {
  const wixAddresses = addresses.map((addr) => ({
    _id: addr.id,
    street: {
      name: addr.addressLine,
      apt: addr.addressLine2,
    },
    city: addr.city,
    subdivision: addr.subdivision,
    postalCode: addr.postalCode,
    country: addr.country || "IN",
  }));

  return wixClient.members.updateMember(memberId, {
    contact: {
      addresses: wixAddresses,
    },
  } as any);
}
