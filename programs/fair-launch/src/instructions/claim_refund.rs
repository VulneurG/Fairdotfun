use anchor_lang::prelude::*;

use crate::errors::FairLaunchError;
use crate::state::{InvestorParticipation, LaunchProject, ProjectStatus};

#[derive(Accounts)]
pub struct ClaimRefund<'info> {
    #[account(
        mut,
        seeds = [b"launch", project.creator.as_ref(), project.name.as_bytes()],
        bump = project.bump,
    )]
    pub project: Account<'info, LaunchProject>,

    /// The investor's participation account; closed on refund to recover rent.
    #[account(
        mut,
        seeds = [b"participation", project.key().as_ref(), investor.key().as_ref()],
        bump = participation.bump,
        has_one = investor,
        close = investor,
    )]
    pub participation: Account<'info, InvestorParticipation>,

    #[account(mut)]
    pub investor: Signer<'info>,

    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<ClaimRefund>) -> Result<()> {
    require!(
        ctx.accounts.project.status == ProjectStatus::Failed,
        FairLaunchError::NotFailed
    );
    require!(
        !ctx.accounts.participation.claimed,
        FairLaunchError::AlreadyClaimed
    );

    let refund = ctx.accounts.participation.amount;

    // Transfer SOL from the project PDA (our program-owned vault) to the investor.
    // Because the project account is owned by this program we can directly
    // manipulate its lamports without going through the system program.
    let project_info = ctx.accounts.project.to_account_info();
    let investor_info = ctx.accounts.investor.to_account_info();

    **project_info.try_borrow_mut_lamports()? = project_info
        .lamports()
        .checked_sub(refund)
        .ok_or(FairLaunchError::Overflow)?;
    **investor_info.try_borrow_mut_lamports()? = investor_info
        .lamports()
        .checked_add(refund)
        .ok_or(FairLaunchError::Overflow)?;

    // Update project totals
    ctx.accounts.project.total_collected = ctx
        .accounts
        .project
        .total_collected
        .checked_sub(refund)
        .ok_or(FairLaunchError::Overflow)?;

    // participation.claimed is set implicitly via `close = investor` above,
    // but we mark it anyway so any in-flight reads see the correct state.
    ctx.accounts.participation.claimed = true;

    Ok(())
}
