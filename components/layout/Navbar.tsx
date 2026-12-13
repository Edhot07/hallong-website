"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShoppingBag, User, Search, Menu, X } from "lucide-react";
import { useCart } from "@/hooks/useCart";
import { useAuth } from "@/hooks/useAuth";
import { AuthDialog } from "@/components/auth/AuthDialog";
import { SearchSuggestions } from "@/components/layout/SearchSuggestions";
import { Sheet, SheetContent } from "@/components/ui/sheet";

export function Navbar() {
  const router = useRouter();
  const { totalQuantity, setIsCartOpen } = useCart();
  const { isLoggedIn, member } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const closeSearch = () => {
    setSearchOpen(false);
    setMobileMenuOpen(false);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/products?search=${encodeURIComponent(searchQuery.trim())}`);
      closeSearch();
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-zinc-200 bg-white/95 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/95 transition-all">
        {/* Top Announcement Bar */}
        <div className="bg-black text-white text-[10px] font-mono uppercase tracking-widest text-center py-1.5 px-4">
          Free Express Delivery on orders above ₹1,999 • Official Wix Studio
          Powered Checkout
        </div>

        {/* Main Navbar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="md:hidden text-zinc-900 hover:text-black dark:text-zinc-100"
            aria-label="Open mobile navigation"
          >
            <Menu className="size-5" />
          </button>

          {/* Logo */}
          <Link href="/" className="flex items-center gap-2">
            <span className="font-serif text-xl sm:text-2xl font-black tracking-tight text-zinc-950 dark:text-zinc-50 uppercase">
              Hallöng
            </span>
            <span className="hidden sm:inline-block text-[9px] font-mono tracking-widest uppercase border border-zinc-300 px-1.5 py-0.5 text-zinc-500">
              Studio
            </span>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-8">
            <Link
              href="/products"
              className="text-xs font-mono uppercase tracking-widest text-zinc-600 hover:text-black dark:text-zinc-400 dark:hover:text-white transition-colors"
            >
              All Products
            </Link>
            <Link
              href="/products?category=09a86801-c71e-4a02-979d-59cc6c94e3b2"
              className="text-xs font-mono uppercase tracking-widest text-zinc-600 hover:text-black dark:text-zinc-400 dark:hover:text-white transition-colors"
            >
              Featured
            </Link>
            <Link
              href="/products?category=e474db55-e883-4456-bbee-dd095a477693"
              className="text-xs font-mono uppercase tracking-widest text-zinc-600 hover:text-black dark:text-zinc-400 dark:hover:text-white transition-colors"
            >
              Caps
            </Link>
            <Link
              href="/cart"
              className="text-xs font-mono uppercase tracking-widest text-zinc-600 hover:text-black dark:text-zinc-400 dark:hover:text-white transition-colors"
            >
              Cart
            </Link>
          </nav>

          {/* Right Action Icons */}
          <div className="flex items-center gap-3 sm:gap-4">
            {/* Search Toggle */}
            <button
              type="button"
              onClick={() => setSearchOpen(!searchOpen)}
              className="p-1.5 text-zinc-700 hover:text-black dark:text-zinc-300 dark:hover:text-white transition-colors"
              aria-label="Search catalog"
            >
              <Search className="size-4 sm:size-5" />
            </button>

            {/* Member / Account */}
            {isLoggedIn ? (
              <Link
                href="/profile"
                className="p-1.5 text-zinc-700 hover:text-black dark:text-zinc-300 dark:hover:text-white transition-colors flex items-center gap-1.5"
                title="Account Profile"
              >
                <User className="size-4 sm:size-5" />
                <span className="hidden lg:inline-block text-xs font-mono tracking-wider">
                  {member?.firstName || "Profile"}
                </span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="p-1.5 text-zinc-700 hover:text-black dark:text-zinc-300 dark:hover:text-white transition-colors flex items-center gap-1.5"
                aria-label="Sign in"
              >
                <User className="size-4 sm:size-5" />
                <span className="hidden lg:inline-block text-xs font-mono tracking-wider">
                  Sign In
                </span>
              </button>
            )}

            {/* Cart Trigger */}
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative p-1.5 text-zinc-900 hover:text-black dark:text-zinc-100 transition-colors"
              aria-label="Open cart"
            >
              <ShoppingBag className="size-4 sm:size-5" />
              {totalQuantity > 0 && (
                <span className="absolute -top-1 -right-1 bg-black text-white text-[9px] font-mono font-bold size-4 rounded-full flex items-center justify-center dark:bg-white dark:text-black">
                  {totalQuantity >= 10 ? "9+" : totalQuantity}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Expandable Search Input */}
        {searchOpen && (
          <div className="border-t border-zinc-200 bg-zinc-50 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900 animate-in fade-in slide-in-from-top-1 duration-200">
            <form
              onSubmit={handleSearchSubmit}
              className="max-w-2xl mx-auto flex items-center gap-2"
            >
              <Search className="size-4 text-zinc-400 shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") closeSearch();
                }}
                placeholder="Search products, colors, sizes, or collections..."
                className="flex-1 bg-transparent border-0 text-sm focus:outline-none text-zinc-900 placeholder:text-zinc-400 dark:text-zinc-50"
                autoFocus
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="text-zinc-400 hover:text-black dark:hover:text-white p-1"
              >
                <X className="size-4" />
              </button>
            </form>

            {/* Live suggestions: debounced react-query results appear while typing */}
            <SearchSuggestions search={searchQuery} onNavigate={closeSearch} />
          </div>
        )}
      </header>

      {/* Mobile Drawer Menu */}
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent
          side="left"
          className="w-[85%] max-w-xs p-6 flex flex-col justify-between"
        >
          <div className="space-y-6">
            <div className="flex items-center gap-2 pb-4 border-b border-zinc-200 dark:border-zinc-800">
              <span className="font-serif text-xl font-black uppercase text-zinc-950 dark:text-zinc-50">
                Hallöng
              </span>
              <span className="text-[9px] font-mono tracking-widest uppercase border border-zinc-300 px-1 py-0.5 text-zinc-500">
                Studio
              </span>
            </div>

            <nav className="flex flex-col space-y-4">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className="text-sm font-mono uppercase tracking-widest text-zinc-900 hover:text-black dark:text-zinc-100"
              >
                Home
              </Link>
              <Link
                href="/products"
                onClick={() => setMobileMenuOpen(false)}
                className="text-sm font-mono uppercase tracking-widest text-zinc-900 hover:text-black dark:text-zinc-100"
              >
                All Products
              </Link>
              <Link
                href="/products?category=09a86801-c71e-4a02-979d-59cc6c94e3b2"
                onClick={() => setMobileMenuOpen(false)}
                className="text-sm font-mono uppercase tracking-widest text-zinc-900 hover:text-black dark:text-zinc-100"
              >
                Featured Products
              </Link>
              <Link
                href="/products?category=e474db55-e883-4456-bbee-dd095a477693"
                onClick={() => setMobileMenuOpen(false)}
                className="text-sm font-mono uppercase tracking-widest text-zinc-900 hover:text-black dark:text-zinc-100"
              >
                Caps
              </Link>
              <Link
                href="/cart"
                onClick={() => setMobileMenuOpen(false)}
                className="text-sm font-mono uppercase tracking-widest text-zinc-900 hover:text-black dark:text-zinc-100"
              >
                Cart ({totalQuantity})
              </Link>
              {isLoggedIn ? (
                <>
                  <Link
                    href="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-sm font-mono uppercase tracking-widest text-zinc-900 hover:text-black dark:text-zinc-100"
                  >
                    Profile Settings
                  </Link>
                  <Link
                    href="/profile/orders"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-sm font-mono uppercase tracking-widest text-zinc-900 hover:text-black dark:text-zinc-100"
                  >
                    Order History
                  </Link>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setAuthOpen(true);
                  }}
                  className="text-left text-sm font-mono uppercase tracking-widest text-zinc-900 hover:text-black dark:text-zinc-100"
                >
                  Member Sign In
                </button>
              )}
            </nav>
          </div>

          <div className="pt-6 border-t border-zinc-200 dark:border-zinc-800 text-[11px] font-mono text-zinc-400">
            Powered by Wix Studio Headless
          </div>
        </SheetContent>
      </Sheet>

      {/* Auth Dialog Modal */}
      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
    </>
  );
}
