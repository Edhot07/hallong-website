import type { OauthData, Tokens } from "@wix/sdk";
import { env } from "@/env";
import type { WixClient } from "@/lib/wix-client.base";

export function generateOAuthData(
  wixClient: WixClient,
  originPath?: string
): OauthData {
  const baseUrl = env.NEXT_PUBLIC_BASE_URL.replace(/\/$/, "");
  const normalizedPath = originPath
    ? originPath.startsWith("/")
      ? originPath
      : `/${originPath}`
    : "/";

  return wixClient.auth.generateOAuthData(
    `${baseUrl}/api/auth/callback/wix`,
    `${baseUrl}${normalizedPath}`
  );
}

export async function getLoginUrl(
  wixClient: WixClient,
  oAuthData: OauthData
): Promise<string> {
  const { authUrl } = await wixClient.auth.getAuthUrl(oAuthData, {
    responseMode: "query",
  });
  return authUrl;
}

export async function getLogoutUrl(wixClient: WixClient): Promise<string> {
  const baseUrl = env.NEXT_PUBLIC_BASE_URL.replace(/\/$/, "");
  const { logoutUrl } = await wixClient.auth.logout(baseUrl);
  return logoutUrl;
}

// Shape of the state machine returned by wixClient.auth.login/register.
export type AuthState = {
  loginState:
    | "SUCCESS"
    | "FAILURE"
    | "EMAIL_VERIFICATION_REQUIRED"
    | "OWNER_APPROVAL_REQUIRED"
    | "USER_CAPTCHA_REQUIRED"
    | "SILENT_CAPTCHA_REQUIRED"
    | "INITIAL";
  data?: { sessionToken?: string; stateToken?: string };
  error?: string;
  errorCode?:
    | "invalidEmail"
    | "invalidPassword"
    | "resetPassword"
    | "missingCaptchaToken"
    | "emailAlreadyExists"
    | "invalidCaptchaToken";
};

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  invalidEmail: "No account found with this email address.",
  invalidPassword: "Incorrect password. Please try again.",
  resetPassword: "Please reset your password before signing in.",
  missingCaptchaToken: "Security verification required. Please try again.",
  invalidCaptchaToken: "Security verification failed. Please try again.",
  emailAlreadyExists: "An account with this email already exists.",
};

export function authStateErrorMessage(state: AuthState, fallback: string): string {
  if (state.errorCode && AUTH_ERROR_MESSAGES[state.errorCode]) {
    return AUTH_ERROR_MESSAGES[state.errorCode];
  }
  if (state.error) return state.error;
  return fallback;
}

export async function loginMember(
  wixClient: WixClient,
  {
    email,
    password,
    captchaToken,
  }: {
    email: string;
    password: string;
    captchaToken?: string;
  }
): Promise<
  | { status: "success"; tokens: Tokens }
  | { status: "verificationRequired" }
> {
  const state = (await wixClient.auth.login({
    email,
    password,
    ...(captchaToken
      ? { captchaTokens: { recaptchaToken: captchaToken } }
      : {}),
  })) as AuthState;

  if (state.loginState === "SUCCESS" && state.data?.sessionToken) {
    const tokens = await wixClient.auth.getMemberTokensForDirectLogin(
      state.data.sessionToken
    );
    return { status: "success", tokens };
  }

  if (state.loginState === "EMAIL_VERIFICATION_REQUIRED") {
    return { status: "verificationRequired" };
  }
  if (state.loginState === "OWNER_APPROVAL_REQUIRED") {
    throw new Error("Your account is pending approval. Please try again later.");
  }
  if (
    state.loginState === "USER_CAPTCHA_REQUIRED" ||
    state.loginState === "SILENT_CAPTCHA_REQUIRED"
  ) {
    throw new Error(
      "Security verification required. Please try again in a moment."
    );
  }

  throw new Error(
    authStateErrorMessage(state, "Login failed. Please check your credentials.")
  );
}

export async function registerMember(
  wixClient: WixClient,
  {
    email,
    password,
    firstName,
    lastName,
    captchaToken,
  }: {
    email: string;
    password: string;
    firstName?: string;
    lastName?: string;
    captchaToken?: string;
  }
): Promise<{ requiresVerification: boolean; tokens?: Tokens }> {
  const state = (await wixClient.auth.register({
    email,
    password,
    profile: {
      firstName,
      lastName,
      nickname: firstName ? `${firstName} ${lastName || ""}`.trim() : undefined,
    },
    ...(captchaToken
      ? { captchaTokens: { recaptchaToken: captchaToken } }
      : {}),
  })) as AuthState;

  if (state.loginState === "SUCCESS" && state.data?.sessionToken) {
    const tokens = await wixClient.auth.getMemberTokensForDirectLogin(
      state.data.sessionToken
    );
    return { requiresVerification: false, tokens };
  }

  if (state.loginState === "EMAIL_VERIFICATION_REQUIRED") {
    return { requiresVerification: true };
  }
  if (state.loginState === "USER_CAPTCHA_REQUIRED") {
    throw new Error("Security check required: please complete the captcha.");
  }
  if (state.loginState === "SILENT_CAPTCHA_REQUIRED") {
    throw new Error(
      "Security verification required. Please try again in a moment."
    );
  }

  throw new Error(authStateErrorMessage(state, "Failed to create account."));
}

export async function verifyMemberEmail(
  wixClient: WixClient,
  code: string
): Promise<Tokens> {
  const state = (await wixClient.auth.processVerification({
    verificationCode: code.trim(),
  })) as AuthState;

  if (state.loginState === "SUCCESS" && state.data?.sessionToken) {
    return wixClient.auth.getMemberTokensForDirectLogin(
      state.data.sessionToken
    );
  }

  throw new Error(
    authStateErrorMessage(state, "Invalid verification code. Please try again.")
  );
}
