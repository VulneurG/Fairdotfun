use anchor_lang::prelude::*;
use anchor_lang::system_program;

use crate::errors::FairLaunchError;
use crate::state::{GlobalConfig, InvestorParticipation, LaunchProject, ProjectStatus};

#[derive(Accounts)]
pub struct DepositSol<'info> {
    #[account(
        mut,
        seeds = [b"launch", project.creator.as_ref(), project.name.as_bytes()],
        bump = project.bump,
    )]
    pub project: Account<'info, LaunchProject>,

    /// Created on the investor's first deposit; updated on subsequent ones.
    #[account(
        init_if_needed,
        payer = investor,
        space = 8 + InvestorParticipation::INIT_SPACE,
        seeds = [b"participation", project.key().as_ref(), investor.key().as_ref()],
        bump,
    )]
    pub participation: Account<'info, InvestorParticipation>,

    #[account(
        seeds = [b"config"],
        bump = config.bump,
    )]
    pub config: Account<'info, GlobalConfig>,

    #[account(mut)]
    pub investor: Signer<'info>,

    /// Receives the investment fee.
    /// CHECK: validated via `config.admin`
    #[account(mut, address = config.admin)]
    pub admin: UncheckedAccount<'info>,

    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<DepositSol>, amount: u64) -> Result<()> {
    require!(amount > 0, FairLaunchError::InvalidAmount);

    let project = &ctx.accounts.project;
    require!(
        project.status == ProjectStatus::Collecting,
        FairLaunchError::NotCollecting
    );
    let clock = Clock::get()?;
    require!(
        clock.unix_timestamp < project.end_timestamp,
        FairLaunchError::DeadlinePassed
    );

    // ── Fee calculation ──────────────────────────────────────────────────────
    // fee = amount * fee_bps / 10_000
    // net  = amount - fee
    let fee_bps = ctx.accounts.config.investment_fee_bps as u64;
    let fee = amount
        .checked_mul(fee_bps)
        .ok_or(FairLaunchError::Overflow)?
        .checked_div(10_000)
        .ok_or(FairLaunchError::Overflow)?;
    let net = amount.checked_sub(fee).ok_or(FairLaunchError::Overflow)?;

    // ── Transfers ─────────────────────────────────────────────────────────────
    // Fee → admin
    if fee > 0 {
        system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                system_program::Transfer {
                    from: ctx.accounts.investor.to_account_info(),
                    to: ctx.accounts.admin.to_account_info(),
                },
            ),
            fee,
        )?;
    }

    // Net SOL → project PDA (acts as the SOL vault; owned by our program)
    system_program::transfer(
        CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            system_program::Transfer {
                from: ctx.accounts.investor.to_account_info(),
                to: ctx.accounts.project.to_account_info(),
            },
        ),
        net,
    )?;

    // ── State updates ─────────────────────────────────────────────────────────
    let project = &mut ctx.accounts.project;
    project.total_collected = project
        .total_collected
        .checked_add(net)
        .ok_or(FairLaunchError::Overflow)?;

    let participation = &mut ctx.accounts.participation;
    let is_new = participation.amount == 0 && !participation.claimed;
    if is_new {
        participation.project = project.key();
        participation.investor = ctx.accounts.investor.key();
        participation.claimed = false;
        participation.bump = ctx.bumps.participation;
        project.investor_count = project
            .investor_count
            .checked_add(1)
            .ok_or(FairLaunchError::Overflow)?;
    }
    participation.amount = participation
        .amount
        .checked_add(net)
        .ok_or(FairLaunchError::Overflow)?;

    Ok(())
}
