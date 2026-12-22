import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

export interface MediaAttachment {
  id: string;
  file: File;
  previewUrl: string;
  url?: string;
  state: "uploading" | "uploaded" | "failed";
}

export const MAX_REVIEW_MEDIA = 10;

const MEDIA_LIMITS: Record<string, number> = {
  "image/jpeg": 5 * 1024 * 1024,
  "image/png": 5 * 1024 * 1024,
  "image/webp": 5 * 1024 * 1024,
  "image/gif": 5 * 1024 * 1024,
  "video/mp4": 10 * 1024 * 1024,
  "video/webm": 10 * 1024 * 1024,
};

export const REVIEW_MEDIA_ACCEPT = Object.keys(MEDIA_LIMITS).join(",");

function validateFile(file: File): string | null {
  const maxBytes = MEDIA_LIMITS[file.type];
  if (!maxBytes) {
    return "Use a JPEG, PNG, WEBP, GIF, MP4, or WEBM file.";
  }
  if (file.size > maxBytes) {
    const limitMb = Math.round(maxBytes / (1024 * 1024));
    return `${file.name} is over the ${limitMb}MB limit.`;
  }
  return null;
}

export function useMediaUpload() {
  const [attachments, setAttachments] = useState<MediaAttachment[]>([]);
  const attachmentsRef = useRef<MediaAttachment[]>([]);
  const previewUrls = useRef<string[]>([]);

  useEffect(() => {
    attachmentsRef.current = attachments;
  }, [attachments]);

  useEffect(() => {
    return () => {
      previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
      previewUrls.current = [];
    };
  }, []);

  const uploadOne = useCallback(async (id: string, file: File) => {
    try {
      const params = new URLSearchParams({
        fileName: file.name,
        mimeType: file.type,
        size: String(file.size),
      });

      const urlRes = await fetch(`/api/review-media-upload-url?${params}`);
      const urlData = (await urlRes.json().catch(() => null)) as {
        uploadUrl?: string;
        error?: string;
      } | null;
      if (!urlRes.ok || !urlData?.uploadUrl) {
        throw new Error(urlData?.error || "Could not get an upload URL.");
      }

      const putRes = await fetch(urlData.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      const putData = (await putRes.json().catch(() => null)) as {
        file?: { url?: string };
      } | null;
      const uploadedUrl = putData?.file?.url;
      if (!putRes.ok || !uploadedUrl) {
        throw new Error("Upload failed.");
      }

      setAttachments((prev) =>
        prev.map((attachment) =>
          attachment.id === id
            ? { ...attachment, state: "uploaded", url: uploadedUrl }
            : attachment,
        ),
      );
    } catch (error) {
      console.error("Review media upload failed:", error);
      setAttachments((prev) =>
        prev.map((attachment) =>
          attachment.id === id
            ? { ...attachment, state: "failed" }
            : attachment,
        ),
      );
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : "Couldn't upload that file. Remove it and try again.",
      );
    }
  }, []);

  const startUpload = useCallback(
    (selected: File[]) => {
      const activeCount = attachmentsRef.current.filter(
        (attachment) => attachment.state !== "failed",
      ).length;
      const remaining = Math.max(MAX_REVIEW_MEDIA - activeCount, 0);
      const files = selected.slice(0, remaining);

      if (files.length < selected.length) {
        toast.error(`You can add up to ${MAX_REVIEW_MEDIA} files.`);
      }

      for (const file of files) {
        const error = validateFile(file);
        if (error) {
          toast.error(error);
          continue;
        }

        const id = crypto.randomUUID();
        const previewUrl = URL.createObjectURL(file);
        previewUrls.current.push(previewUrl);

        setAttachments((prev) => [
          ...prev,
          { id, file, previewUrl, state: "uploading" },
        ]);
        void uploadOne(id, file);
      }
    },
    [uploadOne],
  );

  const removeAttachment = useCallback((id: string) => {
    const target = attachmentsRef.current.find(
      (attachment) => attachment.id === id,
    );
    if (target) {
      URL.revokeObjectURL(target.previewUrl);
      previewUrls.current = previewUrls.current.filter(
        (url) => url !== target.previewUrl,
      );
    }
    setAttachments((prev) =>
      prev.filter((attachment) => attachment.id !== id),
    );
  }, []);

  const clearAttachments = useCallback(() => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrls.current = [];
    setAttachments([]);
  }, []);

  return {
    attachments,
    startUpload,
    removeAttachment,
    clearAttachments,
    isUploading: attachments.some(
      (attachment) => attachment.state === "uploading",
    ),
    hasFailed: attachments.some(
      (attachment) => attachment.state === "failed",
    ),
  };
}
