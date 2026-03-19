use anchor_lang::prelude::*;

#[account]
#[derive(InitSpace)]
pub struct InvestorParticipation {
    /// The project this participation belongs to
    pub project: Pubkey,
    /// The investor wallet
    pub investor: Pubkey,
    /// Net SOL deposited by this investor (after fees, in lamports)
    pub amount: u64,
    /// True once tokens have been claimed / airdropped, or refund taken
    pub claimed: bool,
    pub bump: u8,
}
