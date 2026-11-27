"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useWixClient } from "@/context/wix-context";
import { MemberProfile, MemberAddress, OrderItem } from "@/types/product";
import { getWixImageUrl } from "@/lib/wixMedia";
import { toast } from "sonner";

export function useAuth() {
  const { wixClient, isReady, setTokens, logoutWix } = useWixClient();
  const queryClient = useQueryClient();

  // Current Member Query
  const {
    data: member,
    isLoading: isLoadingMember,
    refetch: refetchMember,
  } = useQuery<MemberProfile | null>({
    queryKey: ["currentMember"],
    queryFn: async (): Promise<MemberProfile | null> => {
      try {
        const res = await wixClient.members.getCurrentMember({
          fieldsets: ["FULL"],
        });

        const m = res.member;
        if (!m || !m._id) return null;

        const addresses: MemberAddress[] = (m.contact?.addresses || []).map((addr: any) => ({
          id: addr._id || addr.id,
          addressLine: addr.street?.name || addr.address?.addressLine1 || addr.addressLine || "",
          addressLine2: addr.street?.apt || addr.address?.addressLine2 || addr.addressLine2 || "",
          city: addr.city || addr.address?.city || "",
          subdivision: addr.subdivision || addr.address?.subdivision || "",
          postalCode: addr.postalCode || addr.address?.postalCode || "",
          country: addr.country || addr.address?.country || "IN",
        }));

        return {
          id: m._id,
          email: m.loginEmail || m.contact?.emails?.[0] || "",
          nickname: m.profile?.nickname || "",
          firstName: m.contact?.firstName || m.profile?.nickname || "",
          lastName: m.contact?.lastName || "",
          phone: m.contact?.phones?.[0] || "",
          photoUrl: m.profile?.photo?.url ? getWixImageUrl(m.profile.photo.url, 200, 200) : undefined,
          addresses,
        };
      } catch (err: any) {
        // Visitor is not logged in
        return null;
      }
    },
    enabled: isReady,
  });

  const isLoggedIn = Boolean(member && member.id);

  // Login Mutation
  const loginMutation = useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      const loginResponse = await wixClient.auth.login({
        email,
        password,
      });

      if ((loginResponse as any).sessionToken) {
        const tokens = await wixClient.auth.getMemberTokensForDirectLogin(
          (loginResponse as any).sessionToken
        );
        setTokens(tokens);
        return tokens;
      }

      throw new Error((loginResponse as any).message || "Login failed. Please check your credentials.");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["currentMember"] });
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      queryClient.invalidateQueries({ queryKey: ["memberOrders"] });
      toast.success("Logged in successfully");
    },
    onError: (err: any) => {
      console.error("Login error:", err);
      toast.error(err?.message || "Invalid email or password");
    },
  });

  // Register Mutation
  const registerMutation = useMutation({
    mutationFn: async ({
      email,
      password,
      firstName,
      lastName,
    }: {
      email: string;
      password: string;
      firstName?: string;
      lastName?: string;
    }) => {
      const regResponse = await wixClient.auth.register({
        email,
        password,
        profile: {
          firstName,
          lastName,
          nickname: firstName ? `${firstName} ${lastName || ""}`.trim() : undefined,
        },
      });

      // If direct session token is returned
      if ((regResponse as any).sessionToken) {
        const tokens = await wixClient.auth.getMemberTokensForDirectLogin(
          (regResponse as any).sessionToken
        );
        setTokens(tokens);
        return tokens;
      }

      return regResponse;
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["currentMember"] });
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      if (data?.sessionToken) {
        toast.success("Account created and logged in!");
      } else {
        toast.success("Account created! Please check your email to verify if required, then sign in.");
      }
    },
    onError: (err: any) => {
      console.error("Register error:", err);
      toast.error(err?.message || "Failed to create account");
    },
  });

  // Update Profile Mutation
  const updateProfileMutation = useMutation({
    mutationFn: async ({
      nickname,
      firstName,
      lastName,
      phone,
      photoUrl,
    }: {
      nickname?: string;
      firstName?: string;
      lastName?: string;
      phone?: string;
      photoUrl?: string;
    }) => {
      if (!member?.id) throw new Error("No authenticated member found");

      return await wixClient.members.updateMember(member.id, {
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
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["currentMember"] });
      toast.success("Profile updated successfully");
    },
    onError: (err: any) => {
      console.error("Update profile error:", err);
      toast.error(err?.message || "Failed to update profile");
    },
  });

  // Update Addresses Mutation
  const updateAddressesMutation = useMutation({
    mutationFn: async (addresses: MemberAddress[]) => {
      if (!member?.id) throw new Error("No authenticated member found");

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

      return await wixClient.members.updateMember(member.id, {
        contact: {
          addresses: wixAddresses,
        },
      } as any);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["currentMember"] });
      toast.success("Addresses updated successfully");
    },
    onError: (err: any) => {
      console.error("Update addresses error:", err);
      toast.error(err?.message || "Failed to update addresses");
    },
  });

  // Member Orders Query
  const {
    data: orders,
    isLoading: isLoadingOrders,
    refetch: refetchOrders,
  } = useQuery<OrderItem[]>({
    queryKey: ["memberOrders", member?.id],
    queryFn: async (): Promise<OrderItem[]> => {
      if (!member?.id) return [];
      try {
        const res = await (wixClient.orders as any).searchOrders({
          search: {
            filter: { "buyerInfo.memberId": { $eq: member.id } },
            sort: [{ fieldName: "createdDate", order: "DESC" }],
          },
        });

        const rawOrders = res.orders || [];
        return rawOrders.map((o: any) => {
          const lineItems = (o.lineItems || []).map((li: any) => ({
            id: li._id || "",
            productName: li.productName?.translated || li.productName?.original || "Item",
            quantity: li.quantity || 1,
            imageUrl: li.image ? getWixImageUrl(li.image, 150, 150) : "/placeholder-product.svg",
            price: li.price?.formattedAmount || `₹${li.price?.amount || 0}`,
            options: (li.descriptionLines || []).map((dl: any) => ({
              name: dl.name?.translated || dl.name?.original || "Option",
              value: dl.plainText?.translated || dl.plainText?.original || dl.colorInfo?.translated || "",
            })),
          }));

          return {
            id: o._id || "",
            number: o.number || o._id?.slice(0, 8),
            createdDate: o.createdDate ? new Date(o.createdDate).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            }) : "",
            total: o.priceSummary?.total?.formattedAmount || `₹${o.priceSummary?.total?.amount || 0}`,
            paymentStatus: o.paymentStatus || "UNPAID",
            fulfillmentStatus: o.fulfillmentStatus || "NOT_FULFILLED",
            lineItems,
          };
        });
      } catch (err: any) {
        console.error("Error fetching member orders:", err);
        return [];
      }
    },
    enabled: Boolean(isReady && member?.id),
  });

  return {
    member,
    isLoggedIn,
    isLoadingMember,
    refetchMember,
    login: loginMutation.mutateAsync,
    isLoggingIn: loginMutation.isPending,
    register: registerMutation.mutateAsync,
    isRegistering: registerMutation.isPending,
    updateProfile: updateProfileMutation.mutateAsync,
    isUpdatingProfile: updateProfileMutation.isPending,
    updateAddresses: updateAddressesMutation.mutateAsync,
    isUpdatingAddresses: updateAddressesMutation.isPending,
    orders: orders || [],
    isLoadingOrders,
    refetchOrders,
    logout: logoutWix,
  };
}
