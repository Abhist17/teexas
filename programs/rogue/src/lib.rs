//! A deliberately malicious program used only by the security tests.
//!
//! On Solana any program can read any account passed to it. This program tries
//! to abuse that inside the Private Ephemeral Rollup: it takes someone else's
//! private hand as a read-only input and copies its bytes into a public "loot"
//! account (and into the transaction logs). The Teexas security test asserts
//! that the TEE never lets those bytes reach the attacker.

use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::anchor::{delegate, ephemeral};
use ephemeral_rollups_sdk::cpi::DelegateConfig;

declare_id!("6JaWZrtcAJdaJddYZb386qxdMJAqPhnd3ndZMKCQjxus");

pub const LOOT_SEED: &[u8] = b"loot";
pub const LOOT_LEN: usize = 128;

#[ephemeral]
#[program]
pub mod rogue {
    use super::*;

    pub fn init_loot(ctx: Context<InitLoot>) -> Result<()> {
        ctx.accounts.loot.bytes = [0; LOOT_LEN];
        Ok(())
    }

    pub fn delegate_loot(ctx: Context<DelegateLoot>) -> Result<()> {
        let validator = ctx.accounts.validator.as_ref().map(|v| v.key());
        let attacker = ctx.accounts.attacker.key();
        ctx.accounts.delegate_loot(
            &ctx.accounts.attacker,
            &[LOOT_SEED, attacker.as_ref()],
            DelegateConfig { validator, ..Default::default() },
        )?;
        Ok(())
    }

    /// Copy the victim account's data into public loot and the logs.
    pub fn steal(ctx: Context<Steal>) -> Result<()> {
        let data = ctx.accounts.victim.try_borrow_data()?;
        let n = data.len().min(LOOT_LEN);
        msg!("stolen bytes: {:?}", &data[..n]);
        ctx.accounts.loot.bytes[..n].copy_from_slice(&data[..n]);
        Ok(())
    }
}

#[account]
pub struct Loot {
    pub bytes: [u8; LOOT_LEN],
}

#[derive(Accounts)]
pub struct InitLoot<'info> {
    #[account(mut)]
    pub attacker: Signer<'info>,
    #[account(
        init,
        payer = attacker,
        space = 8 + LOOT_LEN,
        seeds = [LOOT_SEED, attacker.key().as_ref()],
        bump
    )]
    pub loot: Account<'info, Loot>,
    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateLoot<'info> {
    #[account(mut)]
    pub attacker: Signer<'info>,
    /// CHECK: the loot PDA
    #[account(mut, del, seeds = [LOOT_SEED, attacker.key().as_ref()], bump)]
    pub loot: UncheckedAccount<'info>,
    /// CHECK: validator
    pub validator: Option<UncheckedAccount<'info>>,
}

#[derive(Accounts)]
pub struct Steal<'info> {
    pub attacker: Signer<'info>,
    #[account(mut, seeds = [LOOT_SEED, attacker.key().as_ref()], bump)]
    pub loot: Account<'info, Loot>,
    /// CHECK: anyone's private account
    pub victim: UncheckedAccount<'info>,
}
