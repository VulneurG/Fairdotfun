"use client";

import { useEffect, useState, useCallback } from "react";
import { useConnection } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { useProgram } from "./useProgram";
import { LaunchProject } from "@/types";

export function useProjects() {
  const program = useProgram();
  const [projects, setProjects] = useState<LaunchProject[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchProjects = useCallback(async () => {
    if (!program) return;
    try {
      setLoading(true);
      const accounts = await (program.account as never as {
        launchProject: {
          all: () => Promise<{ publicKey: PublicKey; account: Omit<LaunchProject, "publicKey"> }[]>;
        };
      }).launchProject.all();

      setProjects(
        accounts.map(({ publicKey, account }) => ({ publicKey, ...account }))
      );
    } catch (err) {
      console.error("Failed to fetch projects:", err);
    } finally {
      setLoading(false);
    }
  }, [program]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  return { projects, loading, refetch: fetchProjects };
}

export function useProject(projectPda: PublicKey | null) {
  const program = useProgram();
  const { connection } = useConnection();
  const [project, setProject] = useState<LaunchProject | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProject = useCallback(async () => {
    if (!program || !projectPda) return;
    try {
      setLoading(true);
      const account = await (program.account as never as {
        launchProject: {
          fetch: (pda: PublicKey) => Promise<Omit<LaunchProject, "publicKey">>;
        };
      }).launchProject.fetch(projectPda);

      setProject({ publicKey: projectPda, ...account });
    } catch (err) {
      console.error("Failed to fetch project:", err);
    } finally {
      setLoading(false);
    }
  }, [program, projectPda]);

  // Subscribe to real-time account changes via WebSocket
  useEffect(() => {
    if (!projectPda) return;

    fetchProject();

    const subscriptionId = connection.onAccountChange(
      projectPda,
      () => {
        // Re-fetch on any change (could also decode the buffer directly)
        fetchProject();
      },
      "confirmed"
    );

    return () => {
      connection.removeAccountChangeListener(subscriptionId);
    };
  }, [connection, projectPda, fetchProject]);

  return { project, loading, refetch: fetchProject };
}
