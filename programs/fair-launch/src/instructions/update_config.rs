use anchor_lang::prelude::*;

use crate::errors::FairLaunchError;
use crate::state::GlobalConfig;

#[derive(Accounts)]
pub struct UpdateConfig<'info> {
    #[account(
        mut,
        seeds = [b"config"],
        bump = config.bump,
        has_one = admin @ FairLaunchError::Unauthorized,
    )]
    pub config: Account<'info, GlobalConfig>,

    pub admin: Signer<'info>,
}

pub fn handler(
    ctx: Context<UpdateConfig>,
    creation_fee: u64,
    investment_fee_bps: u16,
) -> Result<()> {
    let config = &mut ctx.accounts.config;
    config.creation_fee = creation_fee;
    config.investment_fee_bps = investment_fee_bps;
    Ok(())
}
