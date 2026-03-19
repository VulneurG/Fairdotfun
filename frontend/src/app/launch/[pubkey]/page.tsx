"use client";

import { useMemo } from "react";
import { PublicKey } from "@solana/web3.js";
import { useProject } from "@/hooks/useProjects";
import { LaunchDetail } from "@/components/LaunchDetail";
import Link from "next/link";

interface Props {
  params: { pubkey: string };
}

export default function LaunchPage({ params }: Props) {
  const projectPda = useMemo(() => {
    try {
      return new PublicKey(params.pubkey);
    } catch {
      return null;
    }
  }, [params.pubkey]);

  const { project, loading, refetch } = useProject(projectPda);

  if (!projectPda) {
    return (
      <div className="py-20 text-center text-gray-500">
        <p>Invalid project address.</p>
        <Link href="/" className="mt-4 inline-block text-brand-400 hover:underline">
          Back to launches
        </Link>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-24 rounded-xl border border-gray-800 bg-gray-900 animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (!project) {
    return (
      <div className="py-20 text-center text-gray-500">
        <p>Project not found.</p>
        <Link href="/" className="mt-4 inline-block text-brand-400 hover:underline">
          Back to launches
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-white transition-colors"
      >
        ← All launches
      </Link>
      <LaunchDetail project={project} onRefetch={refetch} />
    </div>
  );
}
