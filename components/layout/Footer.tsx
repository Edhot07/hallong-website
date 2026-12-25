import React from "react";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-zinc-200 bg-white text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-50 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          {/* Brand Intro */}
          <div className="space-y-4 md:col-span-1">
            <span className="font-serif text-2xl font-black uppercase tracking-tight">
              Hallöng
            </span>
            <p className="text-xs leading-relaxed text-zinc-500 max-w-sm">
              Contemporary garments and accessories crafted with uncompromising
              minimalism, architectural silhouettes, and organic materials.
            </p>
            <div className="pt-2 text-[10px] font-mono uppercase tracking-widest text-zinc-400">
              Currency: INR (₹) • Worldwide Delivery
            </div>
          </div>

          {/* Shop Links */}
          <div className="space-y-3">
            <h5 className="text-[11px] font-mono uppercase tracking-widest font-semibold text-zinc-950 dark:text-zinc-100">
              Collections
            </h5>
            <ul className="space-y-2 text-xs font-mono text-zinc-500">
              <li>
                <Link
                  href="/products"
                  className="hover:text-black dark:hover:text-white transition-colors"
                >
                  All Catalog
                </Link>
              </li>
              <li>
                <Link
                  href="/products?category=09a86801-c71e-4a02-979d-59cc6c94e3b2"
                  className="hover:text-black dark:hover:text-white transition-colors"
                >
                  Featured Products
                </Link>
              </li>
              <li>
                <Link
                  href="/products?category=e474db55-e883-4456-bbee-dd095a477693"
                  className="hover:text-black dark:hover:text-white transition-colors"
                >
                  Caps & Accessories
                </Link>
              </li>
            </ul>
          </div>

          {/* Client Service */}
          <div className="space-y-3">
            <h5 className="text-[11px] font-mono uppercase tracking-widest font-semibold text-zinc-950 dark:text-zinc-100">
              Client Support
            </h5>
            <ul className="space-y-2 text-xs font-mono text-zinc-500">
              <li>
                <Link
                  href="/profile"
                  className="hover:text-black dark:hover:text-white transition-colors"
                >
                  My Profile
                </Link>
              </li>
              <li>
                <Link
                  href="/profile/orders"
                  className="hover:text-black dark:hover:text-white transition-colors"
                >
                  Order Tracking
                </Link>
              </li>
              <li>
                <Link
                  href="/cart"
                  className="hover:text-black dark:hover:text-white transition-colors"
                >
                  Shopping Bag
                </Link>
              </li>
              <li>
                <span className="text-zinc-400">Shipping & Returns</span>
              </li>
            </ul>
          </div>

          {/* Newsletter */}
          <div className="space-y-3">
            <h5 className="text-[11px] font-mono uppercase tracking-widest font-semibold text-zinc-950 dark:text-zinc-100">
              Journal & Dispatches
            </h5>
            <p className="text-xs text-zinc-500">
              Receive private invitations to seasonal drops and editorial
              releases.
            </p>
            <div className="flex border border-zinc-200 dark:border-zinc-800">
              <input
                type="email"
                placeholder="Enter email address"
                className="w-full px-3 py-2 text-xs bg-transparent focus:outline-none"
              />
              <button
                type="button"
                className="px-4 text-xs font-mono uppercase tracking-wider bg-black text-white hover:bg-zinc-800 dark:bg-white dark:text-black transition-colors"
              >
                Join
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-8 border-t border-zinc-100 dark:border-zinc-900 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] font-mono text-zinc-400">
          <div>
            © {new Date().getFullYear()} Hallöng Studio. All rights reserved.
          </div>
          <div>Hallong eCommerce </div>
        </div>
      </div>
    </footer>
  );
}
