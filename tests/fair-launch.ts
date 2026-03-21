import * as anchor from "@coral-xyz/anchor";
import { Program, BN } from "@coral-xyz/anchor";
import { FairLaunch } from "../target/types/fair_launch";
import {
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
} from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
  getAccount,
} from "@solana/spl-token";
import { assert } from "chai";

describe("fair-launch", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.FairLaunch as Program<FairLaunch>;
  const connection = provider.connection;

  // Wallets
  const admin = Keypair.generate();
  const creator = Keypair.generate();
  const investor1 = Keypair.generate();
  const investor2 = Keypair.generate();

  // PDAs
  let configPda: PublicKey;
  let configBump: number;
  let projectPda: PublicKey;
  let projectBump: number;
  let participation1Pda: PublicKey;
  let participation2Pda: PublicKey;
  let mintKeypair: Keypair;

  const TOKEN_NAME = "FairToken";
  const TOKEN_SYMBOL = "FAIR";
  const TOKEN_URI = "https://example.com/metadata.json";
  const TARGET_CAP = new BN(2 * LAMPORTS_PER_SOL); // 2 SOL
  const DURATION = new BN(60 * 60 * 24 * 7); // 1 week
  const CREATION_FEE = new BN(0.1 * LAMPORTS_PER_SOL);
  const INVESTMENT_FEE_BPS = 100; // 1%

  // ── Helpers ─────────────────────────────────────────────────────────────────

  async function airdrop(pubkey: PublicKey, sol: number) {
    const sig = await connection.requestAirdrop(
      pubkey,
      sol * LAMPORTS_PER_SOL
    );
    await connection.confirmTransaction(sig);
  }

  function deriveConfig(): [PublicKey, number] {
    return PublicKey.findProgramAddressSync(
      [Buffer.from("config")],
      program.programId
    );
  }

  function deriveProject(
    creatorKey: PublicKey,
    name: string
  ): [PublicKey, number] {
    return PublicKey.findProgramAddressSync(
      [Buffer.from("launch"), creatorKey.toBuffer(), Buffer.from(name)],
      program.programId
    );
  }

  function deriveParticipation(
    projectKey: PublicKey,
    investorKey: PublicKey
  ): [PublicKey, number] {
    return PublicKey.findProgramAddressSync(
      [
        Buffer.from("participation"),
        projectKey.toBuffer(),
        investorKey.toBuffer(),
      ],
      program.programId
    );
  }

  // ── Setup ────────────────────────────────────────────────────────────────────

  before(async () => {
    await Promise.all([
      airdrop(admin.publicKey, 10),
      airdrop(creator.publicKey, 10),
      airdrop(investor1.publicKey, 10),
      airdrop(investor2.publicKey, 10),
    ]);

    [configPda, configBump] = deriveConfig();
    mintKeypair = Keypair.generate();
    [projectPda, projectBump] = deriveProject(creator.publicKey, TOKEN_NAME);
    [participation1Pda] = deriveParticipation(projectPda, investor1.publicKey);
    [participation2Pda] = deriveParticipation(projectPda, investor2.publicKey);
  });

  // ── Tests ─────────────────────────────────────────────────────────────────────

  it("initialize_config", async () => {
    await program.methods
      .initializeConfig(CREATION_FEE, INVESTMENT_FEE_BPS)
      .accounts({
        config: configPda,
        admin: admin.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([admin])
      .rpc();

    const config = await program.account.globalConfig.fetch(configPda);
    assert.equal(config.admin.toBase58(), admin.publicKey.toBase58());
    assert.ok(config.creationFee.eq(CREATION_FEE));
    assert.equal(config.investmentFeeBps, INVESTMENT_FEE_BPS);
  });

  it("update_config", async () => {
    const newFee = new BN(0.2 * LAMPORTS_PER_SOL);
    await program.methods
      .updateConfig(newFee, 200)
      .accounts({
        config: configPda,
        admin: admin.publicKey,
      })
      .signers([admin])
      .rpc();

    const config = await program.account.globalConfig.fetch(configPda);
    assert.ok(config.creationFee.eq(newFee));
    assert.equal(config.investmentFeeBps, 200);

    // Restore original values
    await program.methods
      .updateConfig(CREATION_FEE, INVESTMENT_FEE_BPS)
      .accounts({
        config: configPda,
        admin: admin.publicKey,
      })
      .signers([admin])
      .rpc();
  });

  it("initialize_launch", async () => {
    const adminBalanceBefore = await connection.getBalance(admin.publicKey);

    await program.methods
      .initializeLaunch(TOKEN_NAME, TOKEN_SYMBOL, TOKEN_URI, TARGET_CAP, DURATION)
      .accounts({
        project: projectPda,
        mint: mintKeypair.publicKey,
        config: configPda,
        creator: creator.publicKey,
        admin: admin.publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([creator, mintKeypair])
      .rpc();

    const project = await program.account.launchProject.fetch(projectPda);
    assert.equal(project.creator.toBase58(), creator.publicKey.toBase58());
    assert.equal(project.mint.toBase58(), mintKeypair.publicKey.toBase58());
    assert.ok(project.targetCap.eq(TARGET_CAP));
    assert.ok(project.totalCollected.eqn(0));
    assert.deepEqual(project.status, { collecting: {} });
    assert.equal(project.name, TOKEN_NAME);

    // Admin received creation fee
    const adminBalanceAfter = await connection.getBalance(admin.publicKey);
    assert.ok(adminBalanceAfter > adminBalanceBefore);
  });

  it("deposit_sol – investor 1", async () => {
    const depositAmount = new BN(1.2 * LAMPORTS_PER_SOL);

    await program.methods
      .depositSol(depositAmount)
      .accounts({
        project: projectPda,
        participation: participation1Pda,
        config: configPda,
        investor: investor1.publicKey,
        admin: admin.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([investor1])
      .rpc();

    const participation = await program.account.investorParticipation.fetch(
      participation1Pda
    );
    const project = await program.account.launchProject.fetch(projectPda);

    // Net amount = depositAmount - 1% fee
    const expectedNet = depositAmount
      .muln(9900)
      .divn(10000);
    assert.ok(participation.amount.eq(expectedNet));
    assert.ok(project.totalCollected.eq(expectedNet));
    assert.equal(project.investorCount, 1);
  });

  it("deposit_sol – investor 2 (target reached)", async () => {
    const depositAmount = new BN(1 * LAMPORTS_PER_SOL);

    await program.methods
      .depositSol(depositAmount)
      .accounts({
        project: projectPda,
        participation: participation2Pda,
        config: configPda,
        investor: investor2.publicKey,
        admin: admin.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([investor2])
      .rpc();

    const project = await program.account.launchProject.fetch(projectPda);
    assert.equal(project.investorCount, 2);
    assert.ok(project.totalCollected.gte(TARGET_CAP));
  });

  it("finalize_launch – succeeds when target reached", async () => {
    const projectTokenAccount = getAssociatedTokenAddressSync(
      mintKeypair.publicKey,
      projectPda,
      true
    );
    const lpTokenAccount = getAssociatedTokenAddressSync(
      mintKeypair.publicKey,
      creator.publicKey
    );

    await program.methods
      .finalizeLaunch()
      .accounts({
        project: projectPda,
        mint: mintKeypair.publicKey,
        projectTokenAccount,
        lpTokenAccount,
        creator: creator.publicKey,
        caller: creator.publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([creator])
      .rpc();

    const project = await program.account.launchProject.fetch(projectPda);
    assert.deepEqual(project.status, { succeeded: {} });

    // Verify tokens were minted
    const projectTokenInfo = await getAccount(connection, projectTokenAccount);
    assert.equal(
      projectTokenInfo.amount.toString(),
      "800000000000000000" // 80% of 1B with 9 decimals
    );

    const lpTokenInfo = await getAccount(connection, lpTokenAccount);
    assert.equal(
      lpTokenInfo.amount.toString(),
      "200000000000000000" // 20% of 1B
    );
  });

  it("airdrop_batch – distributes tokens to investors", async () => {
    const projectTokenAccount = getAssociatedTokenAddressSync(
      mintKeypair.publicKey,
      projectPda,
      true
    );
    const investor1Ata = getAssociatedTokenAddressSync(
      mintKeypair.publicKey,
      investor1.publicKey
    );
    const investor2Ata = getAssociatedTokenAddressSync(
      mintKeypair.publicKey,
      investor2.publicKey
    );

    // Create investor ATAs first (in a real flow the frontend would do this)
    // For the test we call the instruction with remaining_accounts

    await program.methods
      .airdropBatch()
      .accounts({
        project: projectPda,
        projectTokenAccount,
        caller: creator.publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .remainingAccounts([
        { pubkey: participation1Pda, isSigner: false, isWritable: true },
        { pubkey: investor1Ata, isSigner: false, isWritable: true },
        { pubkey: participation2Pda, isSigner: false, isWritable: true },
        { pubkey: investor2Ata, isSigner: false, isWritable: true },
      ])
      .signers([creator])
      .rpc();

    const p1 = await program.account.investorParticipation.fetch(
      participation1Pda
    );
    assert.isTrue(p1.claimed);

    const investor1TokenInfo = await getAccount(connection, investor1Ata);
    assert.ok(BigInt(investor1TokenInfo.amount.toString()) > 0n);
  });

  // ── Failure path test (separate project) ─────────────────────────────────────

  it("claim_refund – investor recovers SOL when project fails", async () => {
    // Create a short-lived project that won't reach its target
    const shortDuration = new BN(1); // 1 second
    const failProjectName = "FailProject";
    const failMint = Keypair.generate();
    const failInvestor = Keypair.generate();
    await airdrop(failInvestor.publicKey, 5);

    const [failProjectPda] = deriveProject(creator.publicKey, failProjectName);
    const [failParticipation] = deriveParticipation(
      failProjectPda,
      failInvestor.publicKey
    );

    await program.methods
      .initializeLaunch(
        failProjectName,
        "FAIL",
        "https://example.com/fail.json",
        new BN(100 * LAMPORTS_PER_SOL), // unreachable target
        shortDuration
      )
      .accounts({
        project: failProjectPda,
        mint: failMint.publicKey,
        config: configPda,
        creator: creator.publicKey,
        admin: admin.publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([creator, failMint])
      .rpc();

    await program.methods
      .depositSol(new BN(0.5 * LAMPORTS_PER_SOL))
      .accounts({
        project: failProjectPda,
        participation: failParticipation,
        config: configPda,
        investor: failInvestor.publicKey,
        admin: admin.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([failInvestor])
      .rpc();

    // Wait for deadline to pass
    await new Promise((r) => setTimeout(r, 2000));

    // Trigger finalize (will set to Failed because deadline passed, target not met)
    const failProjectTokenAccount = getAssociatedTokenAddressSync(
      failMint.publicKey,
      failProjectPda,
      true
    );
    const failLpTokenAccount = getAssociatedTokenAddressSync(
      failMint.publicKey,
      creator.publicKey
    );

    await program.methods
      .finalizeLaunch()
      .accounts({
        project: failProjectPda,
        mint: failMint.publicKey,
        projectTokenAccount: failProjectTokenAccount,
        lpTokenAccount: failLpTokenAccount,
        creator: creator.publicKey,
        caller: creator.publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([creator])
      .rpc();

    const failProject = await program.account.launchProject.fetch(failProjectPda);
    assert.deepEqual(failProject.status, { failed: {} });

    const balanceBefore = await connection.getBalance(failInvestor.publicKey);

    await program.methods
      .claimRefund()
      .accounts({
        project: failProjectPda,
        participation: failParticipation,
        investor: failInvestor.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([failInvestor])
      .rpc();

    const balanceAfter = await connection.getBalance(failInvestor.publicKey);
    // investor should receive their net deposit back (minus tx fee)
    assert.ok(balanceAfter > balanceBefore);
  });
});
