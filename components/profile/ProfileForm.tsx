"use client";

import React, { useState, useRef } from "react";
import Image from "next/image";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Camera, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/utils";
import { toast } from "sonner";

const profileSchema = z.object({
  nickname: z.string().optional(),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().optional(),
  phone: z.string().optional(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export function ProfileForm() {
  const { member, updateProfile, isUpdatingProfile } = useAuth();
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(member?.photoUrl);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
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
      phone: member?.phone || "",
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

  const onSubmit = async (values: ProfileFormValues) => {
    try {
      await updateProfile({
        nickname: values.nickname,
        firstName: values.firstName,
        lastName: values.lastName,
        phone: values.phone,
        photoUrl,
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
            alt="Profile avatar"
            fill
            className="object-cover"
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
              <p className="text-[11px] text-red-500">{errors.firstName.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
              Last Name
            </label>
            <Input {...register("lastName")} disabled={isUpdatingProfile} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
              Nickname / Display Name
            </label>
            <Input {...register("nickname")} disabled={isUpdatingProfile} />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
              Phone Number
            </label>
            <Input {...register("phone")} disabled={isUpdatingProfile} />
          </div>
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
