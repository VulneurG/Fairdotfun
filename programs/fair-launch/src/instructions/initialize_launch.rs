use anchor_lang::prelude::*;
use anchor_lang::system_program;
use anchor_spl::token::{Mint, Token};

use crate::errors::FairLaunchError;
use crate::state::{GlobalConfig, LaunchProject, ProjectStatus};

#[derive(Accounts)]
#[instruction(name: String)]
pub struct InitializeLaunch<'info> {
    /// Project PDA – seeds include the token name so each name is unique per creator.
    #[account(
        init,
        payer = creator,
        space = 8 + LaunchProject::INIT_SPACE,
        seeds = [b"launch", creator.key().as_ref(), name.as_bytes()],
        bump,
    )]
    pub project: Account<'info, LaunchProject>,

    /// The SPL mint for the new token.
    /// Authority is set to the project PDA so only the program can mint.
    #[account(
        init,
        payer = creator,
        mint::decimals = 9,
        mint::authority = project,
        mint::freeze_authority = project,
    )]
    pub mint: Account<'info, Mint>,

    #[account(
        seeds = [b"config"],
        bump = config.bump,
    )]
    pub config: Account<'info, GlobalConfig>,

    #[account(mut)]
    pub creator: Signer<'info>,

    /// Receives the creation fee.
    /// CHECK: validated via `config.admin`
    #[account(mut, address = config.admin)]
    pub admin: UncheckedAccount<'info>,

    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

pub fn handler(
    ctx: Context<InitializeLaunch>,
    name: String,
    symbol: String,
    uri: String,
    target_cap: u64,
    duration: i64,
) -> Result<()> {
    require!(name.len() >= 1 && name.len() <= 32, FairLaunchError::NameTooLong);
    require!(symbol.len() >= 1 && symbol.len() <= 10, FairLaunchError::SymbolTooLong);
    require!(uri.len() <= 200, FairLaunchError::UriTooLong);
    require!(target_cap > 0, FairLaunchError::InvalidTargetCap);
    require!(duration > 0, FairLaunchError::InvalidDuration);

    // Transfer creation fee to admin (if non-zero)
    let creation_fee = ctx.accounts.config.creation_fee;
    if creation_fee > 0 {
        system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                system_program::Transfer {
                    from: ctx.accounts.creator.to_account_info(),
                    to: ctx.accounts.admin.to_account_info(),
                },
            ),
            creation_fee,
        )?;
    }

    let clock = Clock::get()?;
    let end_timestamp = clock
        .unix_timestamp
        .checked_add(duration)
        .ok_or(FairLaunchError::Overflow)?;

    let project = &mut ctx.accounts.project;
    project.creator = ctx.accounts.creator.key();
    project.mint = ctx.accounts.mint.key();
    project.target_cap = target_cap;
    project.total_collected = 0;
    project.end_timestamp = end_timestamp;
    project.status = ProjectStatus::Collecting;
    project.investor_count = 0;
    project.bump = ctx.bumps.project;
    project.name = name;
    project.symbol = symbol;
    project.uri = uri;

    Ok(())
}
