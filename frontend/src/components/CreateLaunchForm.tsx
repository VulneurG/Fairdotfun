"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useWallet } from "@solana/wallet-adapter-react";
import { BN } from "@coral-xyz/anchor";
import { useProvider } from "@/hooks/useProgram";
import { createLaunch } from "@/lib/program";
import { solToLamports } from "@/lib/utils";

export function CreateLaunchForm() {
  const router = useRouter();
  const { connected } = useWallet();
  const provider = useProvider();

  const [form, setForm] = useState({
    name: "",
    symbol: "",
    uri: "",
    targetCapSol: "",
    durationDays: "7",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!provider) {
      setError("Connect your wallet first");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const { projectPda } = await createLaunch(provider, {
        name: form.name.trim(),
        symbol: form.symbol.trim().toUpperCase(),
        uri: form.uri.trim(),
        targetCapLamports: solToLamports(parseFloat(form.targetCapSol)),
        durationSeconds: new BN(parseInt(form.durationDays) * 86400),
      });

      router.push(`/launch/${projectPda.toBase58()}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  if (!connected) {
    return (
      <div className="rounded-xl border border-gray-800 bg-gray-900 p-8 text-center text-gray-400">
        Connect your wallet to create a launch.
      </div>
    );
  }

  const inputCls =
    "w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-white placeholder-gray-500 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500";

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <div>
        <label className="mb-1 block text-sm font-medium text-gray-300">
          Token Name <span className="text-red-400">*</span>
        </label>
        <input
          name="name"
          value={form.name}
          onChange={onChange}
          maxLength={32}
          placeholder="FairToken"
          required
          className={inputCls}
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-gray-300">
          Symbol <span className="text-red-400">*</span>
        </label>
        <input
          name="symbol"
          value={form.symbol}
          onChange={onChange}
          maxLength={10}
          placeholder="FAIR"
          required
          className={inputCls}
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-gray-300">
          Metadata URI
        </label>
        <input
          name="uri"
          value={form.uri}
          onChange={onChange}
          maxLength={200}
          placeholder="https://arweave.net/…"
          className={inputCls}
        />
        <p className="mt-1 text-xs text-gray-500">
          JSON conforming to the Metaplex token standard.
        </p>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-gray-300">
          Fundraising Target (SOL) <span className="text-red-400">*</span>
        </label>
        <input
          name="targetCapSol"
          value={form.targetCapSol}
          onChange={onChange}
          type="number"
          min="0.001"
          step="0.001"
          placeholder="100"
          required
          className={inputCls}
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-gray-300">
          Duration (days) <span className="text-red-400">*</span>
        </label>
        <input
          name="durationDays"
          value={form.durationDays}
          onChange={onChange}
          type="number"
          min="1"
          max="365"
          required
          className={inputCls}
        />
      </div>

      {error && (
        <div className="rounded-lg border border-red-800 bg-red-950 px-4 py-3 text-sm text-red-400">
          {error}
        </div>
      )}

      <div className="rounded-lg border border-gray-700 bg-gray-800/50 p-4 text-sm text-gray-400">
        <p className="font-medium text-gray-300 mb-1">How it works</p>
        <ul className="list-inside list-disc space-y-1">
          <li>1 billion tokens are minted when the target is reached</li>
          <li>80 % distributed to investors proportionally to their SOL</li>
          <li>20 % reserved for the liquidity pool</li>
          <li>If the target is not reached, everyone gets a full refund</li>
        </ul>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="rounded-lg bg-brand-600 py-3 font-semibold text-white hover:bg-brand-500 disabled:opacity-60 transition-colors"
      >
        {loading ? "Creating…" : "Create Launch"}
      </button>
    </form>
  );
}
