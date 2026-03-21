import { AnchorProvider, Program, BN } from "@coral-xyz/anchor";
import {
  Connection,
  PublicKey,
  Keypair,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
  createAssociatedTokenAccountInstruction,
  getAccount,
} from "@solana/spl-token";
import { IDL } from "./idl";

// Replace with your deployed program ID
export const PROGRAM_ID = new PublicKey(
  "FairLnch1111111111111111111111111111111111111"
);

export function getProgram(provider: AnchorProvider) {
  return new Program(IDL as never, PROGRAM_ID, provider);
}

// ── PDA helpers ───────────────────────────────────────────────────────────────

export function deriveConfigPda(): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("config")],
    PROGRAM_ID
  );
}

export function deriveProjectPda(
  creator: PublicKey,
  name: string
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("launch"), creator.toBuffer(), Buffer.from(name)],
    PROGRAM_ID
  );
}

export function deriveParticipationPda(
  project: PublicKey,
  investor: PublicKey
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("participation"), project.toBuffer(), investor.toBuffer()],
    PROGRAM_ID
  );
}

// ── Instruction builders ──────────────────────────────────────────────────────

export async function createLaunch(
  provider: AnchorProvider,
  params: {
    name: string;
    symbol: string;
    uri: string;
    targetCapLamports: BN;
    durationSeconds: BN;
  }
) {
  const program = getProgram(provider);
  const creator = provider.wallet.publicKey;
  const [configPda] = deriveConfigPda();
  const [projectPda] = deriveProjectPda(creator, params.name);
  const mintKeypair = Keypair.generate();

  // Fetch admin address from config
  const config = await (program.account as never as { globalConfig: { fetch: (pda: PublicKey) => Promise<{ admin: PublicKey }> } }).globalConfig.fetch(configPda);

  const tx = await program.methods
    .initializeLaunch(
      params.name,
      params.symbol,
      params.uri,
      params.targetCapLamports,
      params.durationSeconds
    )
    .accounts({
      project: projectPda,
      mint: mintKeypair.publicKey,
      config: configPda,
      creator,
      admin: config.admin,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    })
    .signers([mintKeypair])
    .rpc();

  return { tx, projectPda, mintPubkey: mintKeypair.publicKey };
}

export async function depositSol(
  provider: AnchorProvider,
  projectPda: PublicKey,
  amountLamports: BN
) {
  const program = getProgram(provider);
  const investor = provider.wallet.publicKey;
  const [configPda] = deriveConfigPda();
  const [participationPda] = deriveParticipationPda(projectPda, investor);

  const config = await (program.account as never as { globalConfig: { fetch: (pda: PublicKey) => Promise<{ admin: PublicKey }> } }).globalConfig.fetch(configPda);

  return program.methods
    .depositSol(amountLamports)
    .accounts({
      project: projectPda,
      participation: participationPda,
      config: configPda,
      investor,
      admin: config.admin,
      systemProgram: SystemProgram.programId,
    })
    .rpc();
}

export async function finalizeLaunch(
  provider: AnchorProvider,
  projectPda: PublicKey,
  mintPubkey: PublicKey
) {
  const program = getProgram(provider);
  const caller = provider.wallet.publicKey;

  const project = await (program.account as never as { launchProject: { fetch: (pda: PublicKey) => Promise<{ creator: PublicKey }> } }).launchProject.fetch(projectPda);

  const projectTokenAccount = getAssociatedTokenAddressSync(
    mintPubkey,
    projectPda,
    true
  );
  const lpTokenAccount = getAssociatedTokenAddressSync(
    mintPubkey,
    project.creator
  );

  return program.methods
    .finalizeLaunch()
    .accounts({
      project: projectPda,
      mint: mintPubkey,
      projectTokenAccount,
      lpTokenAccount,
      creator: project.creator,
      caller,
      tokenProgram: TOKEN_PROGRAM_ID,
      associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    })
    .rpc();
}

export async function claimRefund(
  provider: AnchorProvider,
  projectPda: PublicKey
) {
  const program = getProgram(provider);
  const investor = provider.wallet.publicKey;
  const [participationPda] = deriveParticipationPda(projectPda, investor);

  return program.methods
    .claimRefund()
    .accounts({
      project: projectPda,
      participation: participationPda,
      investor,
      systemProgram: SystemProgram.programId,
    })
    .rpc();
}

/**
 * Distributes tokens to a batch of investors.
 * Automatically chunks accounts to respect compute unit limits.
 */
export async function airdropBatch(
  provider: AnchorProvider,
  projectPda: PublicKey,
  mintPubkey: PublicKey,
  investorPubkeys: PublicKey[],
  chunkSize = 5
) {
  const program = getProgram(provider);
  const caller = provider.wallet.publicKey;
  const connection = provider.connection;

  const projectTokenAccount = getAssociatedTokenAddressSync(
    mintPubkey,
    projectPda,
    true
  );

  const txSigs: string[] = [];

  for (let i = 0; i < investorPubkeys.length; i += chunkSize) {
    const chunk = investorPubkeys.slice(i, i + chunkSize);

    // Ensure investor ATAs exist
    const preIxs: Transaction["instructions"] = [];
    for (const inv of chunk) {
      const ata = getAssociatedTokenAddressSync(mintPubkey, inv);
      try {
        await getAccount(connection, ata);
      } catch {
        preIxs.push(
          createAssociatedTokenAccountInstruction(
            caller,
            ata,
            inv,
            mintPubkey
          )
        );
      }
    }

    const remainingAccounts = chunk.flatMap((inv) => {
      const [participationPda] = deriveParticipationPda(projectPda, inv);
      const investorAta = getAssociatedTokenAddressSync(mintPubkey, inv);
      return [
        { pubkey: participationPda, isSigner: false, isWritable: true },
        { pubkey: investorAta, isSigner: false, isWritable: true },
      ];
    });

    const tx = await program.methods
      .airdropBatch()
      .accounts({
        project: projectPda,
        projectTokenAccount,
        caller,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .remainingAccounts(remainingAccounts)
      .preInstructions(preIxs)
      .rpc();

    txSigs.push(tx);
  }

  return txSigs;
}
