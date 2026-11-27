"use client";

import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useAuth } from "@/hooks/useAuth";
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
  const { login, isLoggingIn, register, isRegistering } = useAuth();
  const [activeTab, setActiveTab] = useState("login");

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const registerForm = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { firstName: "", lastName: "", email: "", password: "" },
  });

  const onLogin = async (data: LoginValues) => {
    try {
      await login(data);
      onOpenChange(false);
      loginForm.reset();
    } catch (e) {
      // toast is handled in useAuth
    }
  };

  const onRegister = async (data: RegisterValues) => {
    try {
      await register(data);
      onOpenChange(false);
      registerForm.reset();
    } catch (e) {
      // toast is handled in useAuth
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-center font-mono uppercase tracking-widest text-sm">
            Hallöng Member Access
          </DialogTitle>
          <DialogDescription className="text-center text-xs">
            Sign in to track orders, save shipping addresses, and enjoy bespoke service.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-2">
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

              <Button
                type="submit"
                disabled={isRegistering}
                className="w-full rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-widest h-11"
              >
                {isRegistering ? "Creating Account..." : "Create Account"}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
