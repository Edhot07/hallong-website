"use client";

import React, { useState, useRef } from "react";
import Image from "next/image";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Camera, Loader2, Plus, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/utils";
import { isValidPhone } from "@/lib/phone";
import { toast } from "sonner";

const profileSchema = z.object({
  nickname: z.string().optional(),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().optional(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export function ProfileForm() {
  const { member, updateProfile, isUpdatingProfile } = useAuth();
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(
    member?.photoUrl,
  );
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [phones, setPhones] = useState<string[]>(() =>
    member?.phones?.length ? member.phones : [""],
  );
  const [phoneErrors, setPhoneErrors] = useState<Record<number, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      nickname: member?.nickname || "",
      firstName: member?.firstName || "",
      lastName: member?.lastName || "",
    },
  });

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploadingPhoto(true);
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload-photo", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to upload photo");
      }

      setPhotoUrl(data.url);
      await updateProfile({ photoUrl: data.url });
      toast.success("Profile photo updated");
    } catch (err) {
      console.error("Photo upload error:", err);
      toast.error(getErrorMessage(err, "Failed to upload image"));
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const setPhoneAt = (index: number, value: string) => {
    setPhones((prev) => prev.map((p, i) => (i === index ? value : p)));
  };

  const validatePhoneAt = (index: number, value: string) => {
    setPhoneErrors((prev) => {
      const next = { ...prev };
      const trimmed = value.trim();
      if (!trimmed) next[index] = "Phone number is required";
      else if (!isValidPhone(trimmed))
        next[index] = "Enter a valid phone number";
      else delete next[index];
      return next;
    });
  };

  const handleAddPhone = () => {
    setPhones((prev) => [...prev, ""]);
  };

  const handleRemovePhone = (index: number) => {
    if (phones.length <= 1) return;
    setPhones(phones.filter((_, i) => i !== index));
    const nextErrors: Record<number, string> = {};
    for (const [key, message] of Object.entries(phoneErrors)) {
      const idx = Number(key);
      if (idx === index) continue;
      nextErrors[idx > index ? idx - 1 : idx] = message;
    }
    setPhoneErrors(nextErrors);
  };

  const onSubmit = async (values: ProfileFormValues) => {
    const trimmedPhones = phones.map((p) => p.trim());
    const errs: Record<number, string> = {};
    if (trimmedPhones.length === 0) {
      errs[0] = "At least one phone number is required";
    }
    trimmedPhones.forEach((p, i) => {
      if (!p) errs[i] = "Phone number is required";
      else if (!isValidPhone(p)) errs[i] = "Enter a valid phone number";
    });
    setPhoneErrors(errs);
    if (Object.keys(errs).length > 0) return;

    try {
      await updateProfile({
        nickname: values.nickname,
        firstName: values.firstName,
        lastName: values.lastName,
        phones: trimmedPhones,
      });
    } catch {
      // toast in useAuth
    }
  };

  return (
    <div className="bg-white border border-zinc-200 p-6 sm:p-8 dark:border-zinc-800 dark:bg-zinc-950">
      <h3 className="text-sm font-mono uppercase tracking-widest text-zinc-950 dark:text-zinc-50 mb-6">
        Personal Details
      </h3>

      {/* Avatar Upload */}
      <div className="flex items-center gap-6 pb-6 mb-6 border-b border-zinc-100 dark:border-zinc-900">
        <div className="relative size-20 rounded-full border border-zinc-200 overflow-hidden bg-zinc-100 dark:bg-zinc-900 shrink-0">
          <Image
            src={photoUrl || "/placeholder-product.svg"}
            width={40}
            height={40}
            alt="Profile avatar"
            className="object-cover rounded-full"
            unoptimized
          />
          {isUploadingPhoto && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <Loader2 className="size-5 text-white animate-spin" />
            </div>
          )}
        </div>

        <div className="space-y-2">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handlePhotoUpload}
            accept="image/*"
            className="hidden"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploadingPhoto}
            className="rounded-none text-xs font-mono uppercase tracking-wider flex items-center gap-1.5"
          >
            <Camera className="size-3.5" />
            <span>Upload New Photo</span>
          </Button>
          <p className="text-[11px] text-zinc-400">
            JPG, PNG, or WEBP up to 5MB.
          </p>
        </div>
      </div>

      {/* Profile Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Read-Only Email */}
        <div className="space-y-1">
          <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
            Email Address (Read-Only)
          </label>
          <Input
            value={member?.email || ""}
            readOnly
            disabled
            className="bg-zinc-50 text-zinc-500 cursor-not-allowed dark:bg-zinc-900"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
              First Name *
            </label>
            <Input {...register("firstName")} disabled={isUpdatingProfile} />
            {errors.firstName && (
              <p className="text-[11px] text-red-500">
                {errors.firstName.message}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
              Last Name
            </label>
            <Input {...register("lastName")} disabled={isUpdatingProfile} />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
            Nickname / Display Name
          </label>
          <Input {...register("nickname")} disabled={isUpdatingProfile} />
        </div>

        {/* Phone Numbers — at least one, each validated before saving */}
        <div className="space-y-2">
          <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
            Phone Numbers *
          </label>
          <div className="space-y-2">
            {phones.map((phone, idx) => (
              <div key={idx} className="flex items-start gap-2">
                <div className="flex-1 space-y-1">
                  <Input
                    value={phone}
                    onChange={(e) => setPhoneAt(idx, e.target.value)}
                    onBlur={(e) => validatePhoneAt(idx, e.target.value)}
                    placeholder={
                      idx === 0 ? "Primary contact number" : "Additional number"
                    }
                    inputMode="tel"
                    disabled={isUpdatingProfile}
                    aria-invalid={Boolean(phoneErrors[idx])}
                  />
                  {phoneErrors[idx] && (
                    <p className="text-[11px] text-red-500">
                      {phoneErrors[idx]}
                    </p>
                  )}
                </div>
                {phones.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemovePhone(idx)}
                    disabled={isUpdatingProfile}
                    className="rounded-none text-zinc-400 hover:text-red-500 px-2 shrink-0"
                    title="Remove phone number"
                  >
                    <X className="size-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddPhone}
            disabled={isUpdatingProfile}
            className="rounded-none text-xs font-mono uppercase tracking-wider flex items-center gap-1.5"
          >
            <Plus className="size-3.5" />
            <span>Add another number</span>
          </Button>
        </div>

        <div className="pt-4">
          <Button
            type="submit"
            disabled={isUpdatingProfile}
            className="rounded-none bg-black text-white hover:bg-zinc-800 text-xs font-mono uppercase tracking-widest px-8 h-11 dark:bg-white dark:text-black"
          >
            {isUpdatingProfile ? "Saving Changes..." : "Save Profile"}
          </Button>
        </div>
      </form>
    </div>
  );
}
