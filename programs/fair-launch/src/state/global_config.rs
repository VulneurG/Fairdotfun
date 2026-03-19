use anchor_lang::prelude::*;

#[account]
#[derive(InitSpace)]
pub struct GlobalConfig {
    /// Admin pubkey that receives fees and controls this config
    pub admin: Pubkey,
    /// Fixed SOL fee (in lamports) paid by the creator when creating a launch project
    pub creation_fee: u64,
    /// Fee on each investor deposit, in basis points (100 = 1%)
    pub investment_fee_bps: u16,
    pub bump: u8,
}
