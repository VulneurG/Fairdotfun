"use client";

import { useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { BN } from "@coral-xyz/anchor";
import { useProvider } from "@/hooks/useProgram";
import { depositSol, finalizeLaunch, claimRefund } from "@/lib/program";
import { LaunchProject, statusLabel, statusColor } from "@/types";
import { ProgressBar } from "./ProgressBar";
import {
  formatSol,
  formatCountdown,
  progressPercent,
  shortenAddress,
  solToLamports,
} from "@/lib/utils";

interface LaunchDetailProps {
  project: LaunchProject;
  onRefetch: () => void;
}

export function LaunchDetail({ project, onRefetch }: LaunchDetailProps) {
  const { publicKey: walletPubkey } = useWallet();
  const provider = useProvider();

  const [depositInput, setDepositInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [txMsg, setTxMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pct = progressPercent(project.totalCollected, project.targetCap);
  const isCollecting = "collecting" in project.status;
  const isSucceeded = "succeeded" in project.status;
  const isFailed = "failed" in project.status;
  const isCreator = walletPubkey?.toBase58() === project.creator.toBase58();

  async function withTx(label: string, fn: () => Promise<string>) {
    setLoading(true);
    setError(null);
    setTxMsg(null);
    try {
      const sig = await fn();
      setTxMsg(`${label}: ${sig.slice(0, 8)}…`);
      onRefetch();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleDeposit() {
    if (!provider || !depositInput) return;
    await withTx("Deposit", () =>
      depositSol(provider, project.publicKey, solToLamports(parseFloat(depositInput)))
    );
    setDepositInput("");
  }

  async function handleFinalize() {
    if (!provider) return;
    await withTx("Finalize", () =>
      finalizeLaunch(provider, project.publicKey, project.mint)
    );
  }

  async function handleRefund() {
    if (!provider) return;
    await withTx("Refund", () =>
      claimRefund(provider, project.publicKey)
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">{project.name}</h1>
          <p className="text-gray-400">{project.symbol}</p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 text-sm font-semibold ${statusColor(
            project.status
          )} border-current/30`}
        >
          {statusLabel(project.status)}
        </span>
      </div>

      {/* Progress card */}
      <div className="rounded-xl border border-gray-800 bg-gray-900 p-6 flex flex-col gap-4">
        <ProgressBar
          percent={pct}
          label={`${formatSol(project.totalCollected)} raised of ${formatSol(project.targetCap)} goal`}
          colorClass={isCollecting ? "bg-brand-500" : isSucceeded ? "bg-green-500" : "bg-red-500"}
        />

        <div className="grid grid-cols-3 gap-4 text-center">
          <Stat label="Investors" value={project.investorCount.toString()} />
          <Stat label="Collected" value={formatSol(project.totalCollected)} />
          <Stat
            label={isCollecting ? "Time left" : "Deadline"}
            value={formatCountdown(project.endTimestamp)}
          />
        </div>
      </div>

      {/* Meta */}
      <div className="rounded-xl border border-gray-800 bg-gray-900 p-5 text-sm text-gray-400 space-y-2">
        <MetaRow label="Project PDA" value={shortenAddress(project.publicKey.toBase58(), 8)} />
        <MetaRow label="Mint" value={shortenAddress(project.mint.toBase58(), 8)} />
        <MetaRow label="Creator" value={shortenAddress(project.creator.toBase58(), 8)} />
        {project.uri && (
          <MetaRow
            label="Metadata"
            value={
              <a href={project.uri} target="_blank" rel="noreferrer" className="text-brand-400 hover:underline">
                View JSON
              </a>
            }
          />
        )}
      </div>

      {/* Actions */}
      <div className="rounded-xl border border-gray-800 bg-gray-900 p-6 flex flex-col gap-4">
        <h2 className="font-semibold text-white">Actions</h2>

        {!walletPubkey && (
          <p className="text-sm text-gray-500">Connect your wallet to participate.</p>
        )}

        {/* Deposit */}
        {isCollecting && walletPubkey && (
          <div className="flex gap-2">
            <input
              type="number"
              min="0.001"
              step="0.001"
              value={depositInput}
              onChange={(e) => setDepositInput(e.target.value)}
              placeholder="SOL amount"
              className="flex-1 rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-white placeholder-gray-500 focus:border-brand-500 focus:outline-none"
            />
            <button
              onClick={handleDeposit}
              disabled={loading || !depositInput}
              className="rounded-lg bg-brand-600 px-5 py-2.5 font-semibold text-white hover:bg-brand-500 disabled:opacity-60 transition-colors"
            >
              Deposit
            </button>
          </div>
        )}

        {/* Finalize – available to anyone when conditions are met */}
        {isCollecting && (
          <button
            onClick={handleFinalize}
            disabled={loading}
            className="rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-sm text-gray-300 hover:bg-gray-700 disabled:opacity-60 transition-colors"
          >
            Finalize Launch
          </button>
        )}

        {/* Refund */}
        {isFailed && walletPubkey && (
          <button
            onClick={handleRefund}
            disabled={loading}
            className="rounded-lg bg-red-700 px-4 py-2.5 font-semibold text-white hover:bg-red-600 disabled:opacity-60 transition-colors"
          >
            Claim Refund
          </button>
        )}

        {/* Feedback */}
        {txMsg && (
          <p className="rounded-lg bg-green-950 border border-green-800 px-4 py-3 text-sm text-green-400">
            {txMsg}
          </p>
        )}
        {error && (
          <p className="rounded-lg bg-red-950 border border-red-800 px-4 py-3 text-sm text-red-400">
            {error}
          </p>
        )}
      </div>

      {/* Token distribution info */}
      <div className="rounded-xl border border-gray-800 bg-gray-900 p-5 text-sm text-gray-400">
        <h3 className="mb-3 font-semibold text-white">Token Distribution</h3>
        <div className="space-y-2">
          <DistRow label="Total supply" value="1,000,000,000 tokens" />
          <DistRow label="Investor pool (80 %)" value="800,000,000 tokens" />
          <DistRow label="Liquidity pool (20 %)" value="200,000,000 tokens" />
          {project.totalCollected.gtn(0) && walletPubkey && (
            <p className="mt-3 text-xs text-gray-500">
              Your share is proportional to your contribution vs the total
              collected SOL.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-gray-500">{label}</p>
      <p className="font-semibold text-white">{value}</p>
    </div>
  );
}

function MetaRow({
  label,
  value,
}: {
  label: string;
  value: string | React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-gray-500">{label}</span>
      <span className="font-mono text-gray-300">{value}</span>
    </div>
  );
}

function DistRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span>{label}</span>
      <span className="font-medium text-white">{value}</span>
    </div>
  );
}
