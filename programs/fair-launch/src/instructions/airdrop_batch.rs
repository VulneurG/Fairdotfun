use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::errors::FairLaunchError;
use crate::state::{InvestorParticipation, LaunchProject, ProjectStatus};
use crate::instructions::finalize_launch::INVESTOR_SUPPLY;

/// Distributes tokens to a batch of investors proportionally to their
/// contribution.
///
/// `remaining_accounts` must be pairs of:
///   [0] InvestorParticipation PDA (writable, program-owned)
///   [1] Investor's ATA for the project mint (writable)
///
/// The caller (creator or off-chain bot) builds these account lists and
/// submits multiple transactions when the investor count exceeds the
/// per-transaction compute budget.
#[derive(Accounts)]
pub struct AirdropBatch<'info> {
    #[account(
        mut,
        seeds = [b"launch", project.creator.as_ref(), project.name.as_bytes()],
        bump = project.bump,
    )]
    pub project: Account<'info, LaunchProject>,

    /// The pool of tokens reserved for investor distribution (80 % of supply).
    #[account(
        mut,
        associated_token::mint = project.mint,
        associated_token::authority = project,
    )]
    pub project_token_account: Account<'info, TokenAccount>,

    /// Anyone can trigger distribution (creator or automated bot).
    pub caller: Signer<'info>,

    pub token_program: Program<'info, Token>,
}

pub fn handler<'info>(ctx: Context<'_, '_, 'info, 'info, AirdropBatch<'info>>) -> Result<()> {
    require!(
        ctx.accounts.project.status == ProjectStatus::Succeeded,
        FairLaunchError::NotSucceeded
    );

    let remaining = ctx.remaining_accounts;
    require!(remaining.len() % 2 == 0, FairLaunchError::InvalidAccountsLength);
    require!(!remaining.is_empty(), FairLaunchError::InvalidAccountsLength);

    let project_key = ctx.accounts.project.key();
    let total_collected = ctx.accounts.project.total_collected;
    let creator_key = ctx.accounts.project.creator;
    let name = ctx.accounts.project.name.clone();
    let bump = ctx.accounts.project.bump;

    let seeds: &[&[u8]] = &[
        b"launch",
        creator_key.as_ref(),
        name.as_bytes(),
        &[bump],
    ];
    let signer_seeds = &[seeds];

    for chunk in remaining.chunks(2) {
        let participation_info = &chunk[0];
        let investor_ata_info = &chunk[1];

        // Deserialize the participation account
        let mut participation: Account<InvestorParticipation> =
            Account::try_from(participation_info)?;

        require!(
            participation.project == project_key,
            FairLaunchError::InvalidParticipation
        );
        require!(!participation.claimed, FairLaunchError::AlreadyClaimed);

        // tokens = (user_amount / total_collected) * INVESTOR_SUPPLY
        // Use u128 to avoid intermediate overflow
        let tokens = (participation.amount as u128)
            .checked_mul(INVESTOR_SUPPLY as u128)
            .ok_or(FairLaunchError::Overflow)?
            .checked_div(total_collected as u128)
            .ok_or(FairLaunchError::Overflow)? as u64;

        // Transfer tokens from the project ATA to the investor ATA
        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.project_token_account.to_account_info(),
                    to: investor_ata_info.to_account_info(),
                    authority: ctx.accounts.project.to_account_info(),
                },
                signer_seeds,
            ),
            tokens,
        )?;

        // Mark as claimed and persist
        participation.claimed = true;
        participation.exit(&crate::ID)?;
    }

    Ok(())
}
