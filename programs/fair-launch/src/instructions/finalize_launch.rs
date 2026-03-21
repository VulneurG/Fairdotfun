use anchor_lang::prelude::*;
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token::{self, Mint, MintTo, Token, TokenAccount};

use crate::errors::FairLaunchError;
use crate::state::{LaunchProject, ProjectStatus};

/// Total supply minted on success: 1 billion tokens with 9 decimals
pub const TOTAL_SUPPLY: u64 = 1_000_000_000_000_000_000u64;
/// 80 % goes to investors
pub const INVESTOR_SUPPLY: u64 = 800_000_000_000_000_000u64;
/// 20 % is reserved for liquidity provision
pub const LP_SUPPLY: u64 = 200_000_000_000_000_000u64;

#[derive(Accounts)]
pub struct FinalizeAndList<'info> {
    #[account(
        mut,
        seeds = [b"launch", project.creator.as_ref(), project.name.as_bytes()],
        bump = project.bump,
    )]
    pub project: Account<'info, LaunchProject>,

    #[account(
        mut,
        address = project.mint,
        mint::authority = project,
    )]
    pub mint: Account<'info, Mint>,

    /// Token account that will hold the 80 % investor allocation.
    /// Owned by the project PDA so the program controls distribution.
    #[account(
        init_if_needed,
        payer = caller,
        associated_token::mint = mint,
        associated_token::authority = project,
    )]
    pub project_token_account: Account<'info, TokenAccount>,

    /// Token account that holds the 20 % LP reserve.
    /// In a full implementation the program would CPI to Raydium / Meteora
    /// immediately after minting and burn the resulting LP tokens.
    /// Here we mint into a creator-controlled account so the creator can
    /// manually seed the pool (or you wire up the Raydium CPI yourself).
    #[account(
        init_if_needed,
        payer = caller,
        associated_token::mint = mint,
        associated_token::authority = creator,
    )]
    pub lp_token_account: Account<'info, TokenAccount>,

    /// Creator's wallet – receives the LP token allocation.
    /// CHECK: address is validated against the project.creator field.
    #[account(address = project.creator)]
    pub creator: UncheckedAccount<'info>,

    /// Anyone can trigger finalization once conditions are met.
    #[account(mut)]
    pub caller: Signer<'info>,

    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<FinalizeAndList>) -> Result<()> {
    let project = &ctx.accounts.project;
    require!(
        project.status == ProjectStatus::Collecting,
        FairLaunchError::NotCollecting
    );

    let clock = Clock::get()?;
    let target_reached = project.total_collected >= project.target_cap;
    let deadline_passed = clock.unix_timestamp >= project.end_timestamp;

    require!(
        target_reached || deadline_passed,
        FairLaunchError::CannotFinalize
    );

    if target_reached {
        // ── Success path ──────────────────────────────────────────────────────
        let creator_key = project.creator;
        let name = project.name.clone();
        let bump = project.bump;

        let seeds: &[&[u8]] = &[
            b"launch",
            creator_key.as_ref(),
            name.as_bytes(),
            &[bump],
        ];
        let signer_seeds = &[seeds];

        // Mint 80 % to the project ATA (investor distribution pool)
        token::mint_to(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                MintTo {
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.project_token_account.to_account_info(),
                    authority: ctx.accounts.project.to_account_info(),
                },
                signer_seeds,
            ),
            INVESTOR_SUPPLY,
        )?;

        // Mint 20 % to the LP reserve account
        // TODO: Replace with a Raydium / Meteora CPI to create the AMM pool,
        //       deposit the SOL from the project PDA + these tokens, and burn
        //       (or lock) the resulting LP tokens.
        token::mint_to(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                MintTo {
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.lp_token_account.to_account_info(),
                    authority: ctx.accounts.project.to_account_info(),
                },
                signer_seeds,
            ),
            LP_SUPPLY,
        )?;

        ctx.accounts.project.status = ProjectStatus::Succeeded;
    } else {
        // ── Failure path ──────────────────────────────────────────────────────
        // Deadline passed without reaching the target cap → investors may refund
        ctx.accounts.project.status = ProjectStatus::Failed;
    }

    Ok(())
}
