use anchor_lang::prelude::*;

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, InitSpace, Debug)]
pub enum ProjectStatus {
    /// Fundraising is in progress
    Collecting,
    /// Target reached; tokens minted; ready for distribution
    Succeeded,
    /// Deadline passed without reaching target; refunds available
    Failed,
    /// All tokens have been distributed to investors
    Distributed,
}

#[account]
#[derive(InitSpace)]
pub struct LaunchProject {
    pub creator: Pubkey,
    /// The SPL mint created for this project
    pub mint: Pubkey,
    /// Fundraising target in lamports
    pub target_cap: u64,
    /// Net SOL collected (after fees) held in this PDA
    pub total_collected: u64,
    /// Unix timestamp after which the project can be finalized
    pub end_timestamp: i64,
    pub status: ProjectStatus,
    pub investor_count: u32,
    pub bump: u8,
    /// Token name (max 32 chars), also used as PDA seed
    #[max_len(32)]
    pub name: String,
    /// Token symbol (max 10 chars)
    #[max_len(10)]
    pub symbol: String,
    /// Metadata URI (max 200 chars)
    #[max_len(200)]
    pub uri: String,
}
