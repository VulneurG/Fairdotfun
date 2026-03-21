use anchor_lang::prelude::*;

pub mod errors;
pub mod instructions;
pub mod state;

use instructions::*;

// Placeholder – replace with `anchor keys list` output after the first build.
declare_id!("Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkg476zPFsLnS");

#[program]
pub mod fair_launch {
    use super::*;

    // ── Admin ─────────────────────────────────────────────────────────────────

    /// One-time initialization of the global fee configuration.
    /// Must be called by the intended admin before any launch can be created.
    pub fn initialize_config(
        ctx: Context<InitializeConfig>,
        creation_fee: u64,
        investment_fee_bps: u16,
    ) -> Result<()> {
        initialize_config::handler(ctx, creation_fee, investment_fee_bps)
    }

    /// Update fee parameters.  Only the current admin may call this.
    pub fn update_config(
        ctx: Context<UpdateConfig>,
        creation_fee: u64,
        investment_fee_bps: u16,
    ) -> Result<()> {
        update_config::handler(ctx, creation_fee, investment_fee_bps)
    }

    // ── Creator ───────────────────────────────────────────────────────────────

    /// Create a new token launch project.
    /// The creator pays `creation_fee` in SOL and provides token metadata.
    /// The SPL mint is created here with the project PDA as mint authority.
    pub fn initialize_launch(
        ctx: Context<InitializeLaunch>,
        name: String,
        symbol: String,
        uri: String,
        target_cap: u64,
        duration: i64,
    ) -> Result<()> {
        initialize_launch::handler(ctx, name, symbol, uri, target_cap, duration)
    }

    // ── Investor ──────────────────────────────────────────────────────────────

    /// Deposit SOL into a Collecting project.
    /// An investment fee (basis points) is forwarded to the admin treasury;
    /// the remainder is held in the project PDA as the SOL vault.
    pub fn deposit_sol(ctx: Context<DepositSol>, amount: u64) -> Result<()> {
        deposit_sol::handler(ctx, amount)
    }

    /// Reclaim a deposited SOL when the project has Failed.
    /// The participation account is closed, returning its rent to the investor.
    pub fn claim_refund(ctx: Context<ClaimRefund>) -> Result<()> {
        claim_refund::handler(ctx)
    }

    // ── Permissionless ────────────────────────────────────────────────────────

    /// Finalize the fundraise.
    /// - If `total_collected >= target_cap`: mints 1B tokens (80 % investor pool,
    ///   20 % LP reserve) and sets status to Succeeded.
    /// - If deadline has passed without reaching the cap: sets status to Failed.
    /// Anyone may call this once the applicable condition is met.
    pub fn finalize_launch(ctx: Context<FinalizeAndList>) -> Result<()> {
        finalize_launch::handler(ctx)
    }

    /// Distribute tokens to a batch of investors proportional to their
    /// contribution.  Pass investor `(participation PDA, ATA)` pairs via
    /// `remaining_accounts`.  Call multiple times if investor count is large.
    pub fn airdrop_batch<'info>(
        ctx: Context<'_, '_, 'info, 'info, AirdropBatch<'info>>,
    ) -> Result<()> {
        airdrop_batch::handler(ctx)
    }
}
