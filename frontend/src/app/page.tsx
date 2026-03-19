"use client";

import { LaunchCard } from "@/components/LaunchCard";
import { useProjects } from "@/hooks/useProjects";
import Link from "next/link";

export default function HomePage() {
  const { projects, loading } = useProjects();

  return (
    <div className="flex flex-col gap-10">
      {/* Hero */}
      <section className="text-center py-12">
        <h1 className="text-5xl font-extrabold tracking-tight text-white mb-4">
          No rush. <span className="text-brand-500">Same price for everyone.</span>
        </h1>
        <p className="mx-auto max-w-2xl text-lg text-gray-400">
          fair.fun replaces the bonding curve with a commitment phase. Contribute
          SOL before the deadline; tokens are distributed proportionally to all
          participants at the same effective price.
        </p>
        <div className="mt-8 flex justify-center gap-4">
          <Link
            href="/launch/create"
            className="rounded-xl bg-brand-600 px-8 py-3 font-semibold text-white hover:bg-brand-500 transition-colors"
          >
            Launch a Token
          </Link>
          <a
            href="#projects"
            className="rounded-xl border border-gray-700 bg-gray-900 px-8 py-3 font-semibold text-white hover:bg-gray-800 transition-colors"
          >
            Browse Projects
          </a>
        </div>
      </section>

      {/* How it works */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            step: "01",
            title: "Creator launches",
            desc: "Set a fundraising target and duration. The token mint is created immediately.",
          },
          {
            step: "02",
            title: "Investors commit",
            desc: "Deposit SOL anytime before the deadline. Timing doesn't matter – everyone gets the same price.",
          },
          {
            step: "03",
            title: "Tokens distributed",
            desc: "If the target is reached, 1B tokens are minted and split proportionally. If not, full SOL refunds.",
          },
        ].map((item) => (
          <div
            key={item.step}
            className="rounded-xl border border-gray-800 bg-gray-900 p-6"
          >
            <p className="text-3xl font-black text-brand-600 mb-2">{item.step}</p>
            <h3 className="font-bold text-white mb-1">{item.title}</h3>
            <p className="text-sm text-gray-400">{item.desc}</p>
          </div>
        ))}
      </section>

      {/* Project list */}
      <section id="projects">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-white">Active Launches</h2>
          <Link
            href="/launch/create"
            className="text-sm text-brand-400 hover:text-brand-300 transition-colors"
          >
            + Create new
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-48 rounded-xl border border-gray-800 bg-gray-900 animate-pulse"
              />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="rounded-xl border border-gray-800 bg-gray-900 py-20 text-center text-gray-500">
            <p className="text-lg">No launches yet.</p>
            <p className="text-sm mt-1">Be the first to create one!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((project) => (
              <LaunchCard key={project.publicKey.toBase58()} project={project} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
