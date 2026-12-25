import type { Metadata } from "next";
import { Inter, Space_Mono } from "next/font/google";
import "./globals.css";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { getQueryClient } from "@/lib/get-query-client";
import { CART_QUERY_KEY, CURRENT_MEMBER_QUERY_KEY } from "@/lib/query-keys";
import { QueryProvider } from "@/context/query-provider";
import { CartUIProvider } from "@/context/cart-ui-context";
import { DeliveryPincodeProvider } from "@/context/delivery-pincode-context";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { Toaster } from "@/components/ui/sonner";
import { getWixServerClient } from "@/lib/wix-server-client";
import { getCart } from "@/wix-api/cart";
import { getLoggedInMember } from "@/wix-api/members";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
});

const spaceMono = Space_Mono({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: {
    template: "%s | Hallong",
    default: "HALLÖNG • Contemporary Minimalist Garments & Studio",
  },
  description:
    "Architectural minimalism, contemporary silhouettes, and organic garments powered by Wix Studio Headless eCommerce.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const wixClient = await getWixServerClient();
  const queryClient = getQueryClient();
  // Seed the react-query cache on the server so client hooks hydrate with
  // cart/member data instead of receiving it through a context provider.
  await Promise.all([
    queryClient.prefetchQuery({
      queryKey: CART_QUERY_KEY,
      queryFn: () => getCart(wixClient),
    }),
    queryClient.prefetchQuery({
      queryKey: CURRENT_MEMBER_QUERY_KEY,
      queryFn: () => getLoggedInMember(wixClient),
    }),
  ]);

  return (
    <html
      lang="en"
      className={cn(
        "h-full",
        inter.variable,
        spaceMono.variable,
        "antialiased",
      )}
    >
      <body className="min-h-full flex flex-col bg-[#FAFAFA] text-zinc-950 font-sans selection:bg-black selection:text-white dark:bg-black dark:text-zinc-50">
        <QueryProvider>
          <HydrationBoundary state={dehydrate(queryClient)}>
            <CartUIProvider>
              <DeliveryPincodeProvider>
                <Navbar />
                <main className="flex-1">{children}</main>
                <CartDrawer />
                <Footer />
                <Toaster />
              </DeliveryPincodeProvider>
            </CartUIProvider>
          </HydrationBoundary>
        </QueryProvider>
      </body>
    </html>
  );
}
