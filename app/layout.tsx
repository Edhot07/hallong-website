import type { Metadata } from "next";
import { Inter, Space_Mono } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { WixClientProvider } from "@/context/wix-context";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { Toaster } from "@/components/ui/sonner";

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
  title: "HALLÖNG • Contemporary Minimalist Garments & Studio",
  description:
    "Architectural minimalism, contemporary silhouettes, and organic garments powered by Wix Studio Headless eCommerce.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={cn("h-full", inter.variable, spaceMono.variable, "antialiased")}>
      <body className="min-h-full flex flex-col bg-[#FAFAFA] text-zinc-950 font-sans selection:bg-black selection:text-white dark:bg-black dark:text-zinc-50">
        <WixClientProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <CartDrawer />
          <Footer />
          <Toaster />
        </WixClientProvider>
      </body>
    </html>
  );
}
