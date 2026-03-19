"use client";

import { useMemo } from "react";
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";
import { AnchorProvider } from "@coral-xyz/anchor";
import { getProgram, PROGRAM_ID } from "@/lib/program";

export function useProvider() {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();

  return useMemo(() => {
    if (!wallet) return null;
    return new AnchorProvider(connection, wallet, {
      commitment: "confirmed",
    });
  }, [connection, wallet]);
}

export function useProgram() {
  const provider = useProvider();
  return useMemo(() => {
    if (!provider) return null;
    return getProgram(provider);
  }, [provider]);
}

export { PROGRAM_ID };
