"use client";

import Link from "next/link";
import { LaunchProject, statusLabel, statusColor } from "@/types";
import { ProgressBar } from "./ProgressBar";
import {
  formatSol,
  formatCountdown,
  progressPercent,
  shortenAddress,
} from "@/lib/utils";

interface LaunchCardProps {
  project: LaunchProject;
}

export function LaunchCard({ project }: LaunchCardProps) {
  const pct = progressPercent(project.totalCollected, project.targetCap);
  const isActive = "collecting" in project.status;

  return (
    <Link
      href={`/launch/${project.publicKey.toBase58()}`}
      className="group flex flex-col gap-4 rounded-xl border border-gray-800 bg-gray-900 p-5 transition-all hover:border-brand-600 hover:shadow-lg hover:shadow-brand-900/30"
    >
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-lg font-bold text-white group-hover:text-brand-400 transition-colors">
            {project.name}
          </h3>
          <p className="text-sm text-gray-400">{project.symbol}</p>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusColor(
            project.status
          )} border border-current/30`}
        >
          {statusLabel(project.status)}
        </span>
      </div>

      {/* Progress */}
      <ProgressBar
        percent={pct}
        label={`${formatSol(project.totalCollected)} / ${formatSol(
          project.targetCap
        )}`}
        colorClass={isActive ? "bg-brand-500" : "bg-gray-600"}
      />

      {/* Footer */}
      <div className="flex items-center justify-between text-xs text-gray-500">
        <span>{project.investorCount} investors</span>
        <span>
          {isActive
            ? `${formatCountdown(project.endTimestamp)} left`
            : shortenAddress(project.creator.toBase58())}
        </span>
      </div>
    </Link>
  );
}
