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
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
