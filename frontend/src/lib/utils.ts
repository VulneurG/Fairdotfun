import { BN } from "@coral-xyz/anchor";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";

export const SOL = LAMPORTS_PER_SOL;

export function lamportsToSol(lamports: BN | number | bigint): number {
  const n = typeof lamports === "number"
    ? lamports
    : typeof lamports === "bigint"
    ? Number(lamports)
    : lamports.toNumber();
  return n / SOL;
}

export function solToLamports(sol: number): BN {
  return new BN(Math.round(sol * SOL));
}

export function progressPercent(collected: BN, target: BN): number {
  if (target.isZero()) return 0;
  return Math.min(
    100,
    collected.muln(100).div(target).toNumber()
  );
}

export function formatSol(lamports: BN | number): string {
  return `${lamportsToSol(lamports).toFixed(3)} SOL`;
}

export function formatCountdown(endTimestamp: BN): string {
  const now = Math.floor(Date.now() / 1000);
  const remaining = endTimestamp.toNumber() - now;
  if (remaining <= 0) return "Ended";
  const d = Math.floor(remaining / 86400);
  const h = Math.floor((remaining % 86400) / 3600);
  const m = Math.floor((remaining % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function shortenAddress(address: string, chars = 4): string {
  return `${address.slice(0, chars)}…${address.slice(-chars)}`;
}
