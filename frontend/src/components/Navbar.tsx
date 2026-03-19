"use client";

import Link from "next/link";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";

export function Navbar() {
  return (
    <nav className="sticky top-0 z-50 border-b border-gray-800 bg-gray-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link
          href="/"
          className="text-xl font-bold tracking-tight text-white hover:text-brand-400 transition-colors"
        >
          fair<span className="text-brand-500">.fun</span>
        </Link>

        <div className="flex items-center gap-4">
          <Link
            href="/launch/create"
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500 transition-colors"
          >
            Create Launch
          </Link>
          <WalletMultiButton className="!bg-gray-800 !text-white !text-sm !rounded-lg hover:!bg-gray-700" />
        </div>
      </div>
    </nav>
  );
}
