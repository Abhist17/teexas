"use client";

import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { Buffer } from "buffer";
import { useMemo } from "react";
import { BASE_RPC } from "@/lib/config";
import { GuestWalletAdapter } from "@/lib/guest-wallet";
import { WalletModalProvider } from "@/components/ui/WalletModal";

if (typeof window !== "undefined" && !("Buffer" in window)) {
  (window as unknown as { Buffer: typeof Buffer }).Buffer = Buffer;
}

export function Providers({ children }: { children: React.ReactNode }) {
  // Phantom, Solflare, Backpack… are discovered through Wallet Standard.
  const wallets = useMemo(() => [new GuestWalletAdapter()], []);
  return (
    <ConnectionProvider endpoint={BASE_RPC} config={{ commitment: "confirmed" }}>
      {/* Errors are surfaced in the UI; keep the wallet library from throwing them at the console. */}
      <WalletProvider wallets={wallets} autoConnect onError={(e) => console.warn("wallet:", e.message)}>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
