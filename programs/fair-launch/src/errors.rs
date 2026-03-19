use anchor_lang::prelude::*;

#[error_code]
pub enum FairLaunchError {
    #[msg("Name exceeds 32 characters")]
    NameTooLong,
    #[msg("Symbol exceeds 10 characters")]
    SymbolTooLong,
    #[msg("URI exceeds 200 characters")]
    UriTooLong,
    #[msg("Target cap must be greater than zero")]
    InvalidTargetCap,
    #[msg("Duration must be greater than zero")]
    InvalidDuration,
    #[msg("Project is not in Collecting status")]
    NotCollecting,
    #[msg("The fundraising deadline has passed")]
    DeadlinePassed,
    #[msg("Project cannot be finalized yet")]
    CannotFinalize,
    #[msg("Project has not succeeded")]
    NotSucceeded,
    #[msg("Project has not failed")]
    NotFailed,
    #[msg("Tokens have already been claimed or refund already taken")]
    AlreadyClaimed,
    #[msg("Arithmetic overflow")]
    Overflow,
    #[msg("Remaining accounts length must be even (pairs of participation + ATA)")]
    InvalidAccountsLength,
    #[msg("Participation account does not belong to this project")]
    InvalidParticipation,
    #[msg("Deposit amount must be greater than zero")]
    InvalidAmount,
    #[msg("Unauthorized: caller is not the admin")]
    Unauthorized,
}
