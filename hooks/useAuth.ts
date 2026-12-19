"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import Cookies from "js-cookie";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  wixBrowserClient,
  ensureWixSession,
  setWixTokens,
  logoutWix,
} from "@/lib/wix-client.browser";
import {
  CART_QUERY_KEY,
  CURRENT_MEMBER_QUERY_KEY,
  MEMBER_ORDERS_QUERY_KEY,
  memberOrdersKey,
} from "@/lib/query-keys";
import {
  WIX_OAUTH_DATA_COOKIE,
  FRESH_ORDER_RECHECK_KEY,
} from "@/lib/constants";
import { getErrorMessage } from "@/lib/utils";
import type { MemberProfile, MemberAddress, OrderItem } from "@/types/product";
import {
  getLoggedInMember,
  type UpdateMemberProfileValues,
} from "@/wix-api/members";
import { getUserOrders } from "@/wix-api/orders";
import {
  generateOAuthData,
  getLoginUrl,
  loginMember,
  registerMember,
  verifyMemberEmail,
} from "@/wix-api/auth";
import { toast } from "sonner";

export function useAuth() {
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const [isRedirectingOAuth, setIsRedirectingOAuth] = useState(false);

  const {
    data: member,
    isLoading: isLoadingMember,
    refetch: refetchMember,
  } = useQuery<MemberProfile | null>({
    queryKey: CURRENT_MEMBER_QUERY_KEY,
    queryFn: async () => {
      // await ensureWixSession();
      return getLoggedInMember(wixBrowserClient);
    },
  });

  const isLoggedIn = Boolean(member && member.id);

  // Hosted Wix OAuth login (redirects to /api/auth/callback/wix)
  const loginWithOAuth = async () => {
    try {
      setIsRedirectingOAuth(true);
      await ensureWixSession();
      const oAuthData = generateOAuthData(wixBrowserClient, pathname);
      const isHttps =
        typeof window !== "undefined" && window.location.protocol === "https:";
      Cookies.set(WIX_OAUTH_DATA_COOKIE, JSON.stringify(oAuthData), {
        secure: process.env.NODE_ENV === "production" && isHttps,
        sameSite: "Lax",
        expires: new Date(Date.now() + 60 * 10 * 1000),
        path: "/",
      });

      const redirectUrl = await getLoginUrl(wixBrowserClient, oAuthData);
      window.location.href = redirectUrl;
    } catch (error) {
      setIsRedirectingOAuth(false);
      console.error("OAuth login error:", error);
      toast.error("Failed to initiate Wix login. Please try again.");
    }
  };

  const loginMutation = useMutation({
    mutationFn: async (values: {
      email: string;
      password: string;
      captchaToken?: string;
    }) => {
      await ensureWixSession();
      const result = await loginMember(wixBrowserClient, values);
      if (result.status === "success") {
        setWixTokens(result.tokens);
        return { status: "success" as const };
      }
      return { status: "verificationRequired" as const };
    },
    onSuccess: (result) => {
      if (result.status !== "success") return;
      queryClient.invalidateQueries({ queryKey: CURRENT_MEMBER_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: MEMBER_ORDERS_QUERY_KEY });
      toast.success("Logged in successfully");
    },
    onError: (err) => {
      console.error("Login error:", err);
      toast.error(getErrorMessage(err, "Invalid email or password"));
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (values: {
      email: string;
      password: string;
      firstName?: string;
      lastName?: string;
      captchaToken?: string;
    }) => {
      await ensureWixSession();
      const result = await registerMember(wixBrowserClient, values);
      if (!result.requiresVerification && result.tokens) {
        setWixTokens(result.tokens);
      }
      return { requiresVerification: result.requiresVerification };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: CURRENT_MEMBER_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
      if (data?.requiresVerification) {
        toast.success(
          "Account created! Enter the 6-digit code we emailed you to finish.",
        );
      } else {
        toast.success("Account created and logged in!");
      }
    },
    onError: (err) => {
      console.error("Register error:", err);
      toast.error(getErrorMessage(err, "Failed to create account"));
    },
  });

  const verifyEmailMutation = useMutation({
    mutationFn: async ({ code }: { code: string }) => {
      await ensureWixSession();
      const tokens = await verifyMemberEmail(wixBrowserClient, code);
      setWixTokens(tokens);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CURRENT_MEMBER_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: CART_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: MEMBER_ORDERS_QUERY_KEY });
      toast.success("Email verified — logged in successfully");
    },
    onError: (err) => {
      console.error("Verification error:", err);
      toast.error("Invalid verification code. Check your inbox and try again.");
    },
  });

  const updateProfileMutation = useMutation({
    mutationFn: async (values: UpdateMemberProfileValues) => {
      if (!member?.id) throw new Error("No authenticated member found");
      await ensureWixSession();
      const res = await fetch("/api/member/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data.error === "string"
            ? data.error
            : "Failed to save profile",
        );
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CURRENT_MEMBER_QUERY_KEY });
      toast.success("Profile updated successfully");
    },
    onError: (err) => {
      console.error("Update profile error:", err);
      toast.error(getErrorMessage(err, "Failed to update profile"));
    },
  });

  const updateAddressesMutation = useMutation({
    mutationFn: async (addresses: MemberAddress[]) => {
      if (!member?.id) throw new Error("No authenticated member found");
      await ensureWixSession();
      const res = await fetch("/api/member/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ addresses }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data.error === "string"
            ? data.error
            : "Failed to save address",
        );
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CURRENT_MEMBER_QUERY_KEY });
      toast.success("Addresses updated successfully");
    },
    onError: (err) => {
      console.error("Update addresses error:", err);
      toast.error(getErrorMessage(err, "Failed to update addresses"));
    },
  });

  const {
    data: orders,
    error: ordersError,
    isLoading: isLoadingOrders,
    isError: isOrdersError,
    refetch: refetchOrders,
  } = useQuery<OrderItem[]>({
    queryKey: memberOrdersKey(member?.id, member?.contactId),
    queryFn: async () => {
      // await ensureWixSession();
      const fetchOrders = () =>
        getUserOrders(wixBrowserClient, {
          memberId: member?.id,
          contactId: member?.contactId,
          email: member?.email,
        });

      // Wix indexes new orders asynchronously. Right after checkout a flag
      // is set so this fetch rechecks once after a short delay — otherwise
      // the just-placed order can be missing until a manual refresh.
      const recheck =
        typeof window !== "undefined" &&
        sessionStorage.getItem(FRESH_ORDER_RECHECK_KEY) === "1";
      if (recheck) {
        sessionStorage.removeItem(FRESH_ORDER_RECHECK_KEY);
      }

      const first = await fetchOrders();
      if (!recheck) return first;

      await new Promise((resolve) => setTimeout(resolve, 3000));
      return fetchOrders();
    },
    enabled: Boolean(member?.id),
    retry: false,
    // Always refetch when the orders page mounts or the window regains
    // focus — cached lists must never hide an order placed in this session.
    staleTime: 0,
  });

  return {
    member,
    isLoggedIn,
    isLoadingMember,
    refetchMember,
    loginWithOAuth,
    isRedirectingOAuth,
    login: loginMutation.mutateAsync,
    isLoggingIn: loginMutation.isPending,
    register: registerMutation.mutateAsync,
    isRegistering: registerMutation.isPending,
    verifyEmail: verifyEmailMutation.mutateAsync,
    isVerifyingEmail: verifyEmailMutation.isPending,
    updateProfile: updateProfileMutation.mutateAsync,
    isUpdatingProfile: updateProfileMutation.isPending,
    updateAddresses: updateAddressesMutation.mutateAsync,
    isUpdatingAddresses: updateAddressesMutation.isPending,
    orders: orders || [],
    ordersError: ordersError instanceof Error ? ordersError.message : null,
    isOrdersError,
    isLoadingOrders,
    refetchOrders,
    logout: logoutWix,
  };
}
