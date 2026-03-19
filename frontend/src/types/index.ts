import { PublicKey } from "@solana/web3.js";
import { BN } from "@coral-xyz/anchor";

export type ProjectStatus =
  | { collecting: Record<string, never> }
  | { succeeded: Record<string, never> }
  | { failed: Record<string, never> }
  | { distributed: Record<string, never> };

export interface LaunchProject {
  publicKey: PublicKey;
  creator: PublicKey;
  mint: PublicKey;
  targetCap: BN;
  totalCollected: BN;
  endTimestamp: BN;
  status: ProjectStatus;
  investorCount: number;
  name: string;
  symbol: string;
  uri: string;
}

export interface InvestorParticipation {
  publicKey: PublicKey;
  project: PublicKey;
  investor: PublicKey;
  amount: BN;
  claimed: boolean;
}

export function statusLabel(s: ProjectStatus): string {
  if ("collecting" in s) return "Collecting";
  if ("succeeded" in s) return "Succeeded";
  if ("failed" in s) return "Failed";
  return "Distributed";
}

export function statusColor(s: ProjectStatus): string {
  if ("collecting" in s) return "text-blue-400";
  if ("succeeded" in s) return "text-green-400";
  if ("failed" in s) return "text-red-400";
  return "text-purple-400";
}
