import { NextResponse } from "next/server";
import { getWixServerClient } from "@/lib/wix-server-client";
import { env } from "@/env";

interface SiteProperties {
  siteDisplayName?: string | null;
  businessName?: string | null;
}

const EMPTY_PROPERTIES: SiteProperties = {
  siteDisplayName: null,
  businessName: null,
};

export async function GET() {
  try {
    const client = await getWixServerClient();
    const { headers } = await client.auth.getAuthHeaders();

    const res = await fetch(
      "https://www.wixapis.com/site-properties/v4/properties" +
        "?fields.paths=siteDisplayName&fields.paths=businessName",
      {
        headers: {
          ...headers,
          ...(env.NEXT_PUBLIC_WIX_SITE_ID
            ? { "wix-site-id": env.NEXT_PUBLIC_WIX_SITE_ID }
            : {}),
          Accept: "application/json",
        },
        cache: "no-store",
      },
    );

    if (!res.ok) {
      console.warn(`site-props request failed with status ${res.status}`);
      return NextResponse.json(EMPTY_PROPERTIES);
    }

    const { properties } = (await res.json()) as {
      properties?: SiteProperties;
    };

    return NextResponse.json({
      siteDisplayName: properties?.siteDisplayName ?? null,
      businessName: properties?.businessName ?? null,
    });
  } catch (error) {
    console.warn("site-props request failed:", error);
    return NextResponse.json(EMPTY_PROPERTIES);
  }
}
