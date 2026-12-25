import { cache } from "react";
import type { WixClient } from "@/lib/wix-client.base";
import { getWixImageUrl } from "@/lib/wixMedia";
import type { MemberProfile } from "@/types/product";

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
      if (!m || !m._id) {
        console.warn("getCurrentMember returned no member", { res });
        return null;
      }

      console.log("member in getLoggedInMember ", JSON.stringify(m, null, 2));

      return {
        id: m._id,
        email: m.loginEmail || m.contact?.emails?.[0] || "",
        nickname: m.profile?.nickname || "",
        firstName: m.contact?.firstName || m.profile?.nickname || "",
        lastName: m.contact?.lastName || "",
        phones: m.contact?.phones || [],
        photoUrl: m.profile?.photo?.url
          ? getWixImageUrl(m.profile.photo.url)
          : undefined,
        contactId: m.contactId || "",
      };
    } catch (error) {
      console.error("getLoggedInMember failed:", error);
      return null;
    }
  },
);

export interface UpdateMemberProfileValues {
  nickname?: string;
  firstName?: string;
  lastName?: string;
  phones?: string[];
  photoUrl?: string;
}

type UpdateMemberPayload = Parameters<WixClient["members"]["updateMember"]>[1];

export async function updateMemberInfo(
  wixClient: WixClient,
  memberId: string,
  {
    nickname,
    firstName,
    lastName,
    phones,
    photoUrl,
  }: UpdateMemberProfileValues,
) {
  // Only attach the sections that were actually provided so partial saves
  // (e.g. photo-only) never send empty objects that could clear other fields.
  const payload: UpdateMemberPayload = {};
  if (nickname !== undefined || photoUrl !== undefined) {
    payload.profile = {
      nickname,
      photo: photoUrl ? { url: photoUrl } : undefined,
    };
  }
  if (
    firstName !== undefined ||
    lastName !== undefined ||
    phones !== undefined
  ) {
    payload.contact = {
      firstName,
      lastName,
      phones,
    };
  }
  return wixClient.members.updateMember(memberId, payload);
}
