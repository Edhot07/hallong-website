import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  server: {
    // Optional: only required by getWixAdminClient (Wix Media / API-key access).
    WIX_API_KEY: z.string().min(1).optional(),
    // Shiprocket delivery estimates — all optional so the site builds and
    // runs without them (the estimate API then answers 503 and the UI shows
    // a graceful "temporarily unavailable" message).
    SHIPROCKET_API_TOKEN: z.string().min(1).optional(),
    SHIPROCKET_EMAIL: z.string().email().optional(),
    SHIPROCKET_PASSWORD: z.string().min(1).optional(),
    SHIPROCKET_PICKUP_PINCODE: z.string().regex(/^[1-9][0-9]{5}$/).optional(),
  },
  client: {
    NEXT_PUBLIC_WIX_CLIENT_ID: z.string().min(1),
    NEXT_PUBLIC_BASE_URL: z.string().url(),
    // Optional: used together with WIX_API_KEY for the admin client.
    NEXT_PUBLIC_WIX_SITE_ID: z.string().min(1).optional(),
  },
  experimental__runtimeEnv: {
    NEXT_PUBLIC_WIX_CLIENT_ID: process.env.NEXT_PUBLIC_WIX_CLIENT_ID,
    NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
    NEXT_PUBLIC_WIX_SITE_ID: process.env.NEXT_PUBLIC_WIX_SITE_ID,
  },
});
