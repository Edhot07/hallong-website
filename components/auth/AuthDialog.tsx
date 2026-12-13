"use client";

import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import ReCAPTCHA from "react-google-recaptcha-enterprise";
import { useAuth } from "@/hooks/useAuth";
import { wixBrowserClient } from "@/lib/wix-client.browser";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const registerSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().optional(),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type LoginValues = z.infer<typeof loginSchema>;
type RegisterValues = z.infer<typeof registerSchema>;

export function AuthDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    loginWithOAuth,
    isRedirectingOAuth,
    login,
    isLoggingIn,
    register,
    isRegistering,
    verifyEmail,
    isVerifyingEmail,
  } = useAuth();
  const [activeTab, setActiveTab] = useState("login");
  // The site requires a visible reCAPTCHA on register ("always require" mode).
  // Tokens are single-use, so the widget is remounted (epoch bump) after each
  // attempt via its key instead of a ref reset.
  const [registerCaptchaToken, setRegisterCaptchaToken] = useState<string | null>(null);
  const [captchaEpoch, setCaptchaEpoch] = useState(0);
  // Email verification: Wix returns EMAIL_VERIFICATION_REQUIRED from login or
  // register; the dialog then asks for the 6-digit code from the email.
  const [verifying, setVerifying] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [verifyCode, setVerifyCode] = useState("");

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const registerForm = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { firstName: "", lastName: "", email: "", password: "" },
  });

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setVerifying(false);
      setVerifyCode("");
      setPendingEmail("");
    }
    onOpenChange(nextOpen);
  };

  const onLogin = async (data: LoginValues) => {
    try {
      const result = await login(data);
      if (result?.status === "verificationRequired") {
        setPendingEmail(data.email);
        setVerifying(true);
        return;
      }
      handleOpenChange(false);
      loginForm.reset();
    } catch {
      // toast is handled in useAuth
    }
  };

  const onRegister = async (data: RegisterValues) => {
    if (!registerCaptchaToken) return;
    try {
      const result = await register({ ...data, captchaToken: registerCaptchaToken });
      if (result?.requiresVerification) {
        setPendingEmail(data.email);
        setVerifying(true);
        registerForm.reset();
      } else {
        handleOpenChange(false);
        registerForm.reset();
      }
    } catch {
      // toast is handled in useAuth
    } finally {
      // reCAPTCHA tokens are single-use — always start a fresh widget
      setRegisterCaptchaToken(null);
      setCaptchaEpoch((epoch) => epoch + 1);
    }
  };

  const onVerify = async () => {
    try {
      await verifyEmail({ code: verifyCode });
      handleOpenChange(false);
    } catch {
      // toast is handled in useAuth — clear the code for a retry
      setVerifyCode("");
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-center font-mono uppercase tracking-widest text-sm">
            Hallöng Member Access
          </DialogTitle>
          <DialogDescription className="text-center text-xs">
            Sign in to track orders, save shipping addresses, and enjoy bespoke service.
          </DialogDescription>
        </DialogHeader>

        {verifying ? (
          <div className="mt-2 space-y-4">
            <div className="space-y-1 text-center">
              <p className="text-xs text-zinc-600">We emailed a 6-digit code to</p>
              <p className="break-all font-mono text-xs text-zinc-900">{pendingEmail}</p>
              <p className="text-[11px] text-zinc-500">
                Enter it below to verify your account and sign in.
              </p>
            </div>
            <Input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              disabled={isVerifyingEmail}
              className="text-center font-mono text-lg tracking-[0.4em]"
            />
            <Button
              onClick={onVerify}
              disabled={isVerifyingEmail || verifyCode.length !== 6}
              className="w-full rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-widest h-11"
            >
              {isVerifyingEmail ? "Verifying..." : "Verify & Sign In"}
            </Button>
            <button
              type="button"
              onClick={() => {
                setVerifying(false);
                setVerifyCode("");
              }}
              className="w-full text-[11px] font-mono uppercase tracking-wider text-zinc-500 underline underline-offset-4 hover:text-zinc-800"
            >
              Use a different email
            </button>
          </div>
        ) : (
          <div className="mt-2">
            {/* Hosted Wix OAuth — uses the redirect URI
                http://localhost:3000/api/auth/callback/wix */}
            <Button
              type="button"
              onClick={() => loginWithOAuth()}
              disabled={isRedirectingOAuth}
              variant="outline"
              className="w-full h-11 text-xs font-mono uppercase tracking-widest"
            >
              {isRedirectingOAuth ? "Redirecting to Wix..." : "Continue with Wix"}
            </Button>

            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-zinc-200 dark:border-zinc-800" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-white px-2 text-[10px] font-mono uppercase tracking-widest text-zinc-400 dark:bg-zinc-950">
                  or with email
                </span>
              </div>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid grid-cols-2">
            <TabsTrigger value="login">Sign In</TabsTrigger>
            <TabsTrigger value="register">Create Account</TabsTrigger>
          </TabsList>

          {/* Login Tab */}
          <TabsContent value="login">
            <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4 pt-2">
              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                  Email Address
                </label>
                <Input
                  type="email"
                  placeholder="name@domain.com"
                  {...loginForm.register("email")}
                  disabled={isLoggingIn}
                />
                {loginForm.formState.errors.email && (
                  <p className="text-[11px] text-red-500">{loginForm.formState.errors.email.message}</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                  Password
                </label>
                <Input
                  type="password"
                  placeholder="••••••••"
                  {...loginForm.register("password")}
                  disabled={isLoggingIn}
                />
                {loginForm.formState.errors.password && (
                  <p className="text-[11px] text-red-500">{loginForm.formState.errors.password.message}</p>
                )}
              </div>

              <Button
                type="submit"
                disabled={isLoggingIn}
                className="w-full rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-widest h-11"
              >
                {isLoggingIn ? "Signing In..." : "Sign In"}
              </Button>
            </form>
          </TabsContent>

          {/* Register Tab */}
          <TabsContent value="register">
            <form onSubmit={registerForm.handleSubmit(onRegister)} className="space-y-3 pt-2">
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                    First Name
                  </label>
                  <Input
                    placeholder="John"
                    {...registerForm.register("firstName")}
                    disabled={isRegistering}
                  />
                  {registerForm.formState.errors.firstName && (
                    <p className="text-[11px] text-red-500">{registerForm.formState.errors.firstName.message}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                    Last Name
                  </label>
                  <Input
                    placeholder="Doe"
                    {...registerForm.register("lastName")}
                    disabled={isRegistering}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                  Email Address
                </label>
                <Input
                  type="email"
                  placeholder="name@domain.com"
                  {...registerForm.register("email")}
                  disabled={isRegistering}
                />
                {registerForm.formState.errors.email && (
                  <p className="text-[11px] text-red-500">{registerForm.formState.errors.email.message}</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                  Password
                </label>
                <Input
                  type="password"
                  placeholder="At least 6 characters"
                  {...registerForm.register("password")}
                  disabled={isRegistering}
                />
                {registerForm.formState.errors.password && (
                  <p className="text-[11px] text-red-500">{registerForm.formState.errors.password.message}</p>
                )}
              </div>

              <div className="flex justify-center pt-1">
                <ReCAPTCHA
                  key={captchaEpoch}
                  sitekey={wixBrowserClient.auth.captchaVisibleSiteKey}
                  size="normal"
                  onChange={(token) => setRegisterCaptchaToken(token)}
                />
              </div>

              <Button
                type="submit"
                disabled={isRegistering || !registerCaptchaToken}
                className="w-full rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-widest h-11"
              >
                {isRegistering ? "Creating Account..." : "Create Account"}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
