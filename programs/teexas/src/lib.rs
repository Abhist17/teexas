//! Teexas Hold'em — trustless No-Limit Hold'em on MagicBlock: Sit & Go
//! tournaments and cash tables.
//!
//! Lobby and settlement run on Solana. Once a game starts, the table, the deck
//! and every player's hand are delegated to a Private Ephemeral Rollup (TEE):
//!
//! * the deck's permission is private with no members, so nobody can read it;
//! * each hand is readable only by its player (and their session key) until a
//!   showdown flips it public — folded hands are never revealed;
//! * shuffles come from MagicBlock VRF mixed with a private entropy pool that
//!   every player action stirs, so neither the oracle nor a player can predict
//!   a deal.

use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};
use ephemeral_rollups_sdk::access_control::instructions::{
    CreateEphemeralPermissionCpi, UpdateEphemeralPermissionCpi,
};
use ephemeral_rollups_sdk::access_control::structs::{
    EphemeralMembersArgs, EphemeralPermission, Member, TX_LOGS_FLAG,
};
use ephemeral_rollups_sdk::anchor::{commit, delegate, ephemeral, vrf, vrf_callback};
use ephemeral_rollups_sdk::consts::{EPHEMERAL_VAULT_ID, MAGIC_PROGRAM_ID, PERMISSION_PROGRAM_ID};
use ephemeral_rollups_sdk::cpi::DelegateConfig;
use ephemeral_rollups_sdk::ephem::MagicIntentBundleBuilder;
use ephemeral_rollups_sdk::vrf::instructions::{
    create_request_scoped_randomness_ix, RequestRandomnessParams,
};
use ephemeral_rollups_sdk::vrf::types::SerializableAccountMeta;
use solana_sha256_hasher::hashv;

pub mod errors;
pub mod poker;
pub mod state;

use errors::PokerError;
use poker::engine;
use state::*;

declare_id!("6J5ifUZP2CyDqoxMrdeFWBgMyfc4L1Q8E87wZvE8oyme");

/// Protocol fee wallet. Receives `RAKE_BPS` of every paid prize pool.
pub const TREASURY: Pubkey = pubkey!("4u8ckM2U1GBpizKKDVdnb6wfGtenUECDZCbcLMiBHpFc");
/// 2.5% of the prize pool.
pub const RAKE_BPS: u16 = 250;
/// Smallest non-zero buy-in, so the vault always clears rent exemption.
pub const MIN_BUY_IN: u64 = 1_000_000;
/// Hands returned to Solana per `release_hands` intent.
pub const MAX_HANDS_PER_RELEASE: usize = 3;
/// The only validator a table, its deck and its hands may be delegated to:
/// MagicBlock's TEE (devnet and mainnet share this identity). Local test
/// builds (`--features localnet`) use the local rollup's identity instead.
#[cfg(not(feature = "localnet"))]
pub const TEE_VALIDATOR: Pubkey = pubkey!("MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo");
#[cfg(feature = "localnet")]
pub const TEE_VALIDATOR: Pubkey = pubkey!("mAGicPQYBMvcYveUZA5F5UNNwyHvfYh5xkLS2Fr1mev");

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Debug)]
pub struct TableParams {
    pub buy_in: u64,
    pub starting_stack: u64,
    pub small_blind: u64,
    pub blind_increase_hands: u16,
    pub turn_time: u16,
    pub max_players: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Debug)]
pub enum AccountType {
    Table { table_id: u64 },
    Deck { table_id: u64 },
    Hand { table_id: u64, player: Pubkey },
    Ticket { table_id: u64, player: Pubkey },
}

#[ephemeral]
#[program]
pub mod teexas {
    use super::*;

    // ------------------------------------------------------------------
    // Base layer: lobby
    // ------------------------------------------------------------------

    pub fn create_table(ctx: Context<CreateTable>, table_id: u64, params: TableParams) -> Result<()> {
        require!(
            (2..=MAX_SEATS as u8).contains(&params.max_players),
            PokerError::BadSeatCount
        );
        require!(params.small_blind > 0, PokerError::BadParams);
        require!((5..=300).contains(&params.turn_time), PokerError::BadParams);
        // `blind_increase_hands == 0` makes a cash table: fixed blinds, no
        // places, players come and go with their own chips. `buy_in` is then
        // the value of one chip in lamports, and `starting_stack` the
        // suggested buy-in.
        let cash = params.blind_increase_hands == 0;
        let big_blind = params.small_blind.checked_mul(2).ok_or(PokerError::MathOverflow)?;
        if cash {
            let max_chips = big_blind.checked_mul(CASH_MAX_BB).ok_or(PokerError::MathOverflow)?;
            require!(
                (big_blind * CASH_MIN_BB..=max_chips).contains(&params.starting_stack),
                PokerError::BadBuyIn
            );
            max_chips.checked_mul(params.buy_in).ok_or(PokerError::MathOverflow)?;
        } else {
            require!(
                params.starting_stack >= params.small_blind.saturating_mul(4),
                PokerError::BadParams
            );
            // Blinds must rise, or a table of sitting-out players could never end.
            require!(
                params.blind_increase_hands <= 100,
                PokerError::BadParams
            );
            require!(
                params.buy_in == 0 || params.buy_in >= MIN_BUY_IN,
                PokerError::BadParams
            );
        }

        // The deck pays for its own ephemeral permission once delegated.
        transfer(
            CpiContext::new(
                ctx.accounts.system_program.key(),
                Transfer {
                    from: ctx.accounts.creator.to_account_info(),
                    to: ctx.accounts.deck.to_account_info(),
                },
            ),
            ephemeral_rollups_sdk::ephemeral_accounts::rent(EphemeralPermission::size_of(0) as u32),
        )?;
        if cash && params.buy_in > 0 {
            // Keep the vault rent-exempt whatever the players hold, so the
            // last cash-out of exactly their chips can never fail.
            transfer(
                CpiContext::new(
                    ctx.accounts.system_program.key(),
                    Transfer {
                        from: ctx.accounts.creator.to_account_info(),
                        to: ctx.accounts.vault.to_account_info(),
                    },
                ),
                Rent::get()?.minimum_balance(0),
            )?;
        }

        let stats = &mut ctx.accounts.stats;
        stats.tables_created += 1;
        stats.bump = ctx.bumps.stats;

        let t = &mut ctx.accounts.table;
        t.table_id = table_id;
        t.creator = ctx.accounts.creator.key();
        t.buy_in = params.buy_in;
        t.starting_stack = params.starting_stack;
        t.small_blind = params.small_blind;
        t.big_blind = big_blind;
        t.blind_increase_hands = params.blind_increase_hands;
        t.turn_time = params.turn_time;
        t.rake_bps = if params.buy_in > 0 && !cash { RAKE_BPS } else { 0 };
        t.max_players = params.max_players;
        t.seated = 0;
        // A cash table is open from the start: it goes straight to the TEE and
        // players buy in and sit down there whenever they like.
        t.status = if cash { TableStatus::Playing } else { TableStatus::Lobby };
        t.next_hand_at = Clock::get()?.unix_timestamp;
        t.phase = Phase::Idle;
        t.hand_number = 0;
        t.dealer = NO_SEAT;
        t.sb_seat = NO_SEAT;
        t.bb_seat = NO_SEAT;
        t.turn = NO_SEAT;
        t.community = [NO_CARD; 5];
        t.last_action = LastAction { seat: NO_SEAT, kind: ActionKind::None, amount: 0 };
        t.seats = [Seat::default(); MAX_SEATS];
        t.bump = ctx.bumps.table;

        let d = &mut ctx.accounts.deck;
        d.table_id = table_id;
        d.cards = [NO_CARD; 52];
        d.entropy = hashv(&[
            &table_id.to_le_bytes()[..],
            ctx.accounts.creator.key().as_ref(),
            &Clock::get()?.slot.to_le_bytes()[..],
        ])
        .to_bytes();
        d.bump = ctx.bumps.deck;
        Ok(())
    }

    pub fn join_table(ctx: Context<JoinTable>, session_key: Pubkey, salt: [u8; 32]) -> Result<()> {
        let player = ctx.accounts.player.key();
        let t = &mut ctx.accounts.table;
        require!(t.status == TableStatus::Lobby, PokerError::NotInLobby);
        require!(t.seated < t.max_players, PokerError::TableFull);
        require!(
            !t.seats.iter().any(|s| !s.is_empty() && s.player == player),
            PokerError::AlreadySeated
        );
        let idx = t.seats[..t.max_players as usize]
            .iter()
            .position(|s| s.is_empty())
            .ok_or(PokerError::TableFull)?;
        t.seats[idx] = Seat {
            player,
            session_key,
            status: SeatStatus::Waiting,
            ..Seat::default()
        };
        t.seated += 1;
        t.seq += 1;

        if t.buy_in > 0 {
            transfer(
                CpiContext::new(
                    ctx.accounts.system_program.key(),
                    Transfer {
                        from: ctx.accounts.player.to_account_info(),
                        to: ctx.accounts.vault.to_account_info(),
                    },
                ),
                t.buy_in,
            )?;
        }
        // The hand pays for its own ephemeral permission once delegated.
        transfer(
            CpiContext::new(
                ctx.accounts.system_program.key(),
                Transfer {
                    from: ctx.accounts.player.to_account_info(),
                    to: ctx.accounts.hand.to_account_info(),
                },
            ),
            ephemeral_rollups_sdk::ephemeral_accounts::rent(EphemeralPermission::size_of(2) as u32),
        )?;

        let h = &mut ctx.accounts.hand;
        h.table_id = t.table_id;
        h.player = player;
        h.cards = [NO_CARD; 2];
        h.bump = ctx.bumps.hand;

        engine::stir_entropy(&mut ctx.accounts.deck.entropy, &salt);
        Ok(())
    }

    /// Open a lifetime record for a wallet (idempotent). The app sends it with
    /// a human player's first `join_table`; settled games then update it.
    pub fn register_player(ctx: Context<RegisterPlayer>) -> Result<()> {
        let s = &mut ctx.accounts.stats;
        if s.player == Pubkey::default() {
            s.player = ctx.accounts.player.key();
            s.bump = ctx.bumps.stats;
        }
        Ok(())
    }

    /// Leave before the game starts: refund the buy-in and close the hand.
    pub fn leave_table(ctx: Context<LeaveTable>) -> Result<()> {
        let player = ctx.accounts.player.key();
        let t = &mut ctx.accounts.table;
        require!(t.status == TableStatus::Lobby, PokerError::NotInLobby);
        let idx = t
            .seats
            .iter()
            .position(|s| !s.is_empty() && s.player == player)
            .ok_or(PokerError::NotSeated)?;
        t.seats[idx] = Seat::default();
        t.seated -= 1;
        t.seq += 1;
        if t.buy_in > 0 {
            pay_from_vault(
                &ctx.accounts.vault,
                &ctx.accounts.player.to_account_info(),
                t.buy_in,
                &ctx.accounts.system_program,
                t.table_id,
                ctx.bumps.vault,
            )?;
        }
        Ok(())
    }

    /// Lock the seats. Allowed when the table is full, by the creator, or by any
    /// seated player once the creator has left. The client then delegates
    /// table, deck and hands to the TEE validator with `delegate_pda`.
    pub fn start_game(ctx: Context<StartGame>) -> Result<()> {
        let t = &mut ctx.accounts.table;
        require!(t.status == TableStatus::Lobby, PokerError::NotInLobby);
        require!(t.seated >= 2, PokerError::NotEnoughPlayers);
        let signer = ctx.accounts.signer.key();
        let is_creator = signer == t.creator
            || t
                .seats
                .iter()
                .any(|s| !s.is_empty() && s.player == t.creator && s.session_key == signer);
        // If the creator has left the lobby, any seated player may start early,
        // so the table isn't stuck waiting for seats that may never fill.
        let creator_left = !t.seats.iter().any(|s| !s.is_empty() && s.player == t.creator);
        let is_seated = t
            .seats
            .iter()
            .any(|s| !s.is_empty() && (s.player == signer || s.session_key == signer));
        require!(
            t.seated == t.max_players || is_creator || (creator_left && is_seated),
            PokerError::NotCreator
        );
        let stack = t.starting_stack;
        for s in t.seats.iter_mut() {
            if !s.is_empty() {
                s.stack = stack;
            }
        }
        t.status = TableStatus::Playing;
        t.next_hand_at = Clock::get()?.unix_timestamp;
        t.seq += 1;
        Ok(())
    }

    /// Delegate a table PDA to the ephemeral rollup. Only allowed once the
    /// game has started (so nobody can freeze a lobby), only by someone at the
    /// table (so a stranger can't front-run the hand delegations), and only to
    /// the TEE validator (so no account can be sent to a non-private rollup).
    pub fn delegate_pda(ctx: Context<DelegatePda>, account_type: AccountType) -> Result<()> {
        {
            let data = ctx.accounts.table.try_borrow_data()?;
            let table = Table::try_deserialize(&mut &data[..])?;
            require!(table.status == TableStatus::Playing, PokerError::NotPlaying);
            let payer = ctx.accounts.payer.key();
            require!(
                ctx.accounts.validator.as_ref().map(|v| v.key()) == Some(TEE_VALIDATOR),
                PokerError::WrongValidator
            );
            let table_id = match account_type {
                AccountType::Table { table_id }
                | AccountType::Deck { table_id }
                | AccountType::Hand { table_id, .. }
                | AccountType::Ticket { table_id, .. } => table_id,
            };
            require!(table.table_id == table_id, PokerError::WrongAccount);
            if table.is_cash() {
                // Anyone may send a running cash table and its deck to the TEE.
                // A hand or a ticket goes only with its player's unused ticket
                // (passed as the first remaining account for a hand).
                if let AccountType::Hand { player, .. } | AccountType::Ticket { player, .. } = account_type {
                    let address = ticket_address(table_id, &player);
                    let ticket = match account_type {
                        AccountType::Ticket { .. } => read_ticket(&ctx.accounts.pda.to_account_info(), &address)?,
                        _ => read_ticket(
                            ctx.remaining_accounts.first().ok_or(PokerError::WrongAccount)?,
                            &address,
                        )?,
                    };
                    require!(!ticket.seated && !ticket.done, PokerError::TicketUsed);
                    require!(
                        payer == ticket.player || payer == ticket.session_key,
                        PokerError::Unauthorized
                    );
                }
            } else {
                require!(
                    !matches!(account_type, AccountType::Ticket { .. }),
                    PokerError::NotCash
                );
                require!(
                    payer == table.creator
                        || table
                            .seats
                            .iter()
                            .any(|s| !s.is_empty() && (s.player == payer || s.session_key == payer)),
                    PokerError::Unauthorized
                );
                if let AccountType::Hand { player, .. } = account_type {
                    require!(
                        table.seats.iter().any(|s| !s.is_empty() && s.player == player),
                        PokerError::NotSeated
                    );
                }
            }
        }
        let seeds = seeds_for(&account_type);
        let seed_refs: Vec<&[u8]> = seeds.iter().map(|s| s.as_slice()).collect();
        let validator = ctx.accounts.validator.as_ref().map(|v| v.key());
        ctx.accounts.delegate_pda(
            &ctx.accounts.payer,
            &seed_refs,
            DelegateConfig {
                validator,
                // Never auto-commit: hidden state must not reach the base layer.
                commit_frequency_ms: u32::MAX,
            },
        )?;
        Ok(())
    }

    // ------------------------------------------------------------------
    // Cash tables: buy in, sit, stand up, cash out
    // ------------------------------------------------------------------

    /// Buy chips at a cash table, any time it is running: `chips` × the chip
    /// value goes into the vault, and the player gets a hand and a ticket,
    /// which the client delegates to the TEE and seats with `take_seat`.
    pub fn buy_in(ctx: Context<BuyIn>, table_id: u64, chips: u64, session_key: Pubkey) -> Result<()> {
        let player = ctx.accounts.player.key();
        // Usually delegated: the Solana copy still holds the fixed blinds and
        // chip value the table was created with.
        let table = {
            let data = ctx.accounts.table.try_borrow_data()?;
            Table::try_deserialize(&mut &data[..])?
        };
        require!(table.table_id == table_id, PokerError::WrongAccount);
        require!(table.is_cash(), PokerError::NotCash);
        require!(table.status == TableStatus::Playing, PokerError::NotPlaying);
        require!(
            chips >= table.big_blind.saturating_mul(CASH_MIN_BB)
                && chips <= table.big_blind.saturating_mul(CASH_MAX_BB),
            PokerError::BadBuyIn
        );
        let cost = chips.checked_mul(table.chip_value()).ok_or(PokerError::MathOverflow)?;
        if cost > 0 {
            transfer(
                CpiContext::new(
                    ctx.accounts.system_program.key(),
                    Transfer {
                        from: ctx.accounts.player.to_account_info(),
                        to: ctx.accounts.vault.to_account_info(),
                    },
                ),
                cost,
            )?;
        }
        // The hand pays for its own ephemeral permission once delegated.
        transfer(
            CpiContext::new(
                ctx.accounts.system_program.key(),
                Transfer {
                    from: ctx.accounts.player.to_account_info(),
                    to: ctx.accounts.hand.to_account_info(),
                },
            ),
            ephemeral_rollups_sdk::ephemeral_accounts::rent(EphemeralPermission::size_of(2) as u32),
        )?;

        let h = &mut ctx.accounts.hand;
        h.table_id = table_id;
        h.player = player;
        h.cards = [NO_CARD; 2];
        h.bump = ctx.bumps.hand;

        let ticket = &mut ctx.accounts.ticket;
        ticket.table_id = table_id;
        ticket.player = player;
        ticket.session_key = session_key;
        ticket.chips_in = chips;
        ticket.chip_value = table.chip_value();
        ticket.chips_out = 0;
        ticket.seated = false;
        ticket.done = false;
        ticket.bump = ctx.bumps.ticket;
        Ok(())
    }

    /// Sit down at a cash table with a delegated ticket, even mid-hand: the
    /// player is dealt in from the next hand. Takes `seat` if it is empty,
    /// otherwise the first empty seat.
    pub fn take_seat(ctx: Context<TakeSeat>, seat: u8) -> Result<()> {
        let signer = ctx.accounts.signer.key();
        let ticket = &mut ctx.accounts.ticket;
        let t = &mut ctx.accounts.table;
        require!(t.is_cash(), PokerError::NotCash);
        require!(t.status == TableStatus::Playing, PokerError::NotPlaying);
        require!(
            signer == ticket.player || signer == ticket.session_key,
            PokerError::Unauthorized
        );
        require!(!ticket.seated && !ticket.done, PokerError::TicketUsed);
        require!(
            !t.seats.iter().any(|s| !s.is_empty() && s.player == ticket.player),
            PokerError::AlreadySeated
        );
        let open = |i: usize| i < t.max_players as usize && t.seats[i].is_empty();
        let idx = if open(seat as usize) {
            seat as usize
        } else {
            (0..t.max_players as usize).find(|&i| open(i)).ok_or(PokerError::TableFull)?
        };
        t.seats[idx] = Seat {
            player: ticket.player,
            session_key: ticket.session_key,
            stack: ticket.chips_in,
            status: SeatStatus::Waiting,
            ..Seat::default()
        };
        t.seated += 1;
        t.seq += 1;
        ticket.seated = true;
        Ok(())
    }

    /// Leave a cash table with your chips: between hands, or any time you are
    /// not in the hand. Anyone may stand up a player who is out of chips or
    /// away; their chips still only ever go to them. The ticket and the wiped
    /// hand return to Solana, where `cash_out` pays the chips from the vault.
    /// A ticket that never got a seat is refunded in full.
    pub fn stand_up(ctx: Context<StandUp>) -> Result<()> {
        let signer = ctx.accounts.payer.key();
        let t = &mut ctx.accounts.table;
        let ticket = &mut ctx.accounts.ticket;
        require!(t.is_cash(), PokerError::NotCash);
        require!(!ticket.done, PokerError::TicketUsed);
        let owner = signer == ticket.player || signer == ticket.session_key;
        let chips = match t.seats.iter().position(|s| !s.is_empty() && s.player == ticket.player) {
            Some(i) => {
                let s = t.seats[i];
                require!(
                    matches!(t.phase, Phase::Idle | Phase::HandOver)
                        || matches!(s.status, SeatStatus::Waiting | SeatStatus::Busted),
                    PokerError::HandInProgress
                );
                require!(
                    owner || s.status == SeatStatus::Busted || s.sitting_out,
                    PokerError::Unauthorized
                );
                t.seats[i] = Seat::default();
                t.seated -= 1;
                t.seq += 1;
                s.stack
            }
            None => {
                require!(owner && !ticket.seated, PokerError::Unauthorized);
                ticket.chips_in
            }
        };
        ticket.chips_out = chips;
        ticket.seated = false;
        ticket.done = true;

        let hand_info = ctx.accounts.hand.to_account_info();
        let mut hand = read_hand(&hand_info)?;
        hand.cards = [NO_CARD; 2];
        write_hand(&hand_info, &hand)?;
        ticket.exit(&crate::ID)?;

        MagicIntentBundleBuilder::new(
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[ticket.to_account_info(), hand_info])
        .build_and_invoke()?;
        Ok(())
    }

    /// Pay a ticket's chips from the vault and close it (and the hand, if it
    /// is back) to the player. Anyone may trigger it once the player has left;
    /// before the ticket was ever delegated, the player may call it to cancel
    /// the buy-in for a full refund.
    pub fn cash_out(ctx: Context<CashOut>) -> Result<()> {
        let ticket = &ctx.accounts.ticket;
        let signer = ctx.accounts.payer.key();
        let chips = if ticket.done {
            ticket.chips_out
        } else {
            require!(
                signer == ticket.player || signer == ticket.session_key,
                PokerError::Unauthorized
            );
            ticket.chips_in
        };
        let amount = chips.checked_mul(ticket.chip_value).ok_or(PokerError::MathOverflow)?;
        let player = ctx.accounts.player.to_account_info();
        if amount > 0 {
            pay_from_vault(
                &ctx.accounts.vault,
                &player,
                amount,
                &ctx.accounts.system_program,
                ticket.table_id,
                ctx.bumps.vault,
            )?;
        }
        let hand = ctx.accounts.hand.to_account_info();
        if *hand.owner == crate::ID && hand.lamports() > 0 {
            close_account(&hand, &player)?;
        }
        Ok(())
    }

    // ------------------------------------------------------------------
    // Ephemeral rollup: gameplay
    // ------------------------------------------------------------------

    /// Post blinds and request VRF randomness for the next hand. Also makes
    /// sure the deck and every hand are private before any card is dealt.
    ///
    /// Remaining accounts: `[hand, hand_permission]` for every seat still in
    /// the tournament, in seat order.
    pub fn start_hand<'info>(ctx: Context<'info, RequestShuffle<'info>>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        {
            let t = &ctx.accounts.table;
            require!(t.status == TableStatus::Playing, PokerError::NotPlaying);
            require!(
                matches!(t.phase, Phase::Idle | Phase::HandOver),
                PokerError::HandInProgress
            );
            require!(now >= t.next_hand_at, PokerError::TooEarly);
        }
        let seats = ensure_privacy(&ctx)?;
        let t = &mut ctx.accounts.table;
        t.seats = seats;
        t.deck_permission_ready = true;
        engine::begin_hand(t)?;
        t.action_deadline = now + VRF_RETRY_AFTER;
        request_shuffle(&ctx, now)
    }

    /// Re-request randomness if the VRF callback never arrived.
    pub fn retry_shuffle<'info>(ctx: Context<'info, RequestShuffle<'info>>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let t = &mut ctx.accounts.table;
        require!(t.phase == Phase::Shuffling, PokerError::NotShuffling);
        require!(now > t.action_deadline, PokerError::TooEarly);
        t.vrf_nonce = t.vrf_nonce.wrapping_add(1);
        t.action_deadline = now + VRF_RETRY_AFTER;
        request_shuffle(&ctx, now)
    }

    /// VRF callback: shuffle and deal hole cards into the private hands.
    pub fn deal<'info>(
        ctx: Context<'info, Deal<'info>>,
        randomness: [u8; 32],
        hand_number: u32,
        nonce: u8,
    ) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let t = &mut ctx.accounts.table;
        require!(t.phase == Phase::Shuffling, PokerError::NotShuffling);
        require!(
            hand_number == t.hand_number && nonce == t.vrf_nonce,
            PokerError::StaleRandomness
        );
        let holes = engine::deal_hand(t, &mut ctx.accounts.deck, &randomness, now);
        for (seat, cards) in holes {
            let player = t.seats[seat as usize].player;
            let info = find_hand(ctx.remaining_accounts, t.table_id, &player)?;
            let mut hand = read_hand(info)?;
            hand.cards = cards;
            hand.hand_number = t.hand_number;
            write_hand(info, &hand)?;
        }
        Ok(())
    }

    /// Fold, check, call, bet/raise or shove. Signed by the player or their
    /// session key. `salt` is fresh client randomness stirred into the pool.
    pub fn act(ctx: Context<Act>, action: PlayerAction, salt: [u8; 32]) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let t = &mut ctx.accounts.table;
        require!(t.turn != NO_SEAT, PokerError::NotBetting);
        let seat = t.seats[t.turn as usize];
        let signer = ctx.accounts.signer.key();
        require!(
            signer == seat.player || signer == seat.session_key,
            PokerError::Unauthorized
        );
        engine::stir_entropy(&mut ctx.accounts.deck.entropy, &salt);
        t.entropy_stirs += 1;
        let turn = t.turn;
        engine::apply_action(t, &mut ctx.accounts.deck, turn, action, now)
    }

    /// Anyone may force the player on turn to check/fold once time is up.
    pub fn timeout(ctx: Context<Act>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        engine::apply_timeout(&mut ctx.accounts.table, &mut ctx.accounts.deck, now)
    }

    /// Come back after being marked as sitting out.
    pub fn sit_in(ctx: Context<SitIn>) -> Result<()> {
        let signer = ctx.accounts.signer.key();
        let t = &mut ctx.accounts.table;
        let s = t
            .seats
            .iter_mut()
            .find(|s| s.is_alive() && (s.player == signer || s.session_key == signer))
            .ok_or(PokerError::NotSeated)?;
        s.sitting_out = false;
        s.timeouts = 0;
        t.seq += 1;
        Ok(())
    }

    /// Show your hole cards to the table once a hand is over, for example
    /// after a bluff. Only the player (or their session key) can make their
    /// own hand public; the next deal makes it private again.
    pub fn show_hand(ctx: Context<ShowHand>) -> Result<()> {
        let signer = ctx.accounts.signer.key();
        let t = &mut ctx.accounts.table;
        require!(t.phase == Phase::HandOver, PokerError::CannotShow);
        let idx = t
            .seats
            .iter()
            .position(|s| !s.is_empty() && (s.player == signer || s.session_key == signer))
            .ok_or(PokerError::NotSeated)?;
        let seat = t.seats[idx];
        require!(!seat.revealed, PokerError::CannotShow);
        let hand_info = ctx.accounts.hand.to_account_info();
        require_keys_eq!(hand_info.key(), hand_address(t.table_id, &seat.player), PokerError::WrongAccount);
        let hand = read_hand(&hand_info)?;
        require!(
            hand.hand_number == t.hand_number && hand.cards[0] != NO_CARD,
            PokerError::CannotShow
        );
        UpdateEphemeralPermissionCpi {
            payer: hand_info.clone(),
            permissioned_account: hand_info.clone(),
            permission: ctx.accounts.permission.to_account_info(),
            vault: ctx.accounts.ephemeral_vault.to_account_info(),
            magic_program: ctx.accounts.magic_program.to_account_info(),
            permission_program: ctx.accounts.permission_program.to_account_info(),
            authority: hand_info.clone(),
            authority_is_signer: false,
            args: EphemeralMembersArgs { is_private: false, members: vec![] },
        }
        .invoke_signed(&[&[HAND_SEED, &t.table_id.to_le_bytes(), seat.player.as_ref(), &[hand.bump]]])?;
        t.seats[idx].revealed = true;
        t.seats[idx].shown = true;
        t.seq += 1;
        Ok(())
    }

    /// Send a table reaction. Free and instant on the rollup.
    ///
    /// `code` is an emoji, a quick-chat phrase, or an item thrown at another
    /// seat (see `EMOTE_COUNT`, `CHAT_BASE`, `THROW_BASE` in state.rs).
    pub fn emote(ctx: Context<SitIn>, code: u8) -> Result<()> {
        let signer = ctx.accounts.signer.key();
        let t = &mut ctx.accounts.table;
        require!(t.status == TableStatus::Playing, PokerError::NotPlaying);
        let me = t
            .seats
            .iter()
            .position(|s| !s.is_empty() && (s.player == signer || s.session_key == signer))
            .ok_or(PokerError::NotSeated)?;
        let valid = if code < CHAT_BASE + CHAT_COUNT {
            true
        } else if code >= THROW_BASE && code < THROW_BASE + THROW_ITEMS * 8 {
            let target = ((code - THROW_BASE) % 8) as usize;
            target < MAX_SEATS && target != me && !t.seats[target].is_empty()
        } else {
            false
        };
        require!(valid, PokerError::BadEmote);
        let s = &mut t.seats[me];
        s.emote = code;
        s.emote_count = s.emote_count.wrapping_add(1);
        t.seq += 1;
        Ok(())
    }

    /// Rabbit hunt: after a hand ends before the river, turn over the board
    /// cards that would have come, straight from the sealed deck (with the
    /// same burns). They carry `RABBIT_BIT` so nobody mistakes them for the
    /// real board. Free on the rollup; anyone at the table may call it.
    pub fn rabbit_hunt(ctx: Context<Act>) -> Result<()> {
        let signer = ctx.accounts.signer.key();
        let t = &mut ctx.accounts.table;
        require!(
            t.status == TableStatus::Playing && t.phase == Phase::HandOver,
            PokerError::NoRabbit
        );
        require!(
            t.seats.iter().any(|s| !s.is_empty() && (s.player == signer || s.session_key == signer)),
            PokerError::NotSeated
        );
        let dealt = t.community.iter().filter(|c| **c != NO_CARD).count();
        require!(dealt < 5 && t.community.iter().all(|c| *c == NO_CARD || *c < RABBIT_BIT), PokerError::NoRabbit);
        let deck = &ctx.accounts.deck;
        let mut next = deck.next as usize;
        let mut slot = dealt;
        // Streets still to come: flop (3), turn (1), river (1), each after a burn.
        let streets: &[usize] = match dealt {
            0 => &[3, 1, 1],
            3 => &[1, 1],
            _ => &[1],
        };
        for n in streets {
            next += 1; // burn
            for _ in 0..*n {
                require!(next < 52 && slot < 5, PokerError::NoRabbit);
                t.community[slot] = deck.cards[next] | RABBIT_BIT;
                next += 1;
                slot += 1;
            }
        }
        t.seq += 1;
        Ok(())
    }

    /// Choose the name shown at tables and on the leaderboard.
    pub fn set_name(ctx: Context<SetName>, name: String) -> Result<()> {
        let bytes = name.trim().as_bytes();
        require!(
            (3..=NAME_MAX).contains(&bytes.len())
                && bytes.iter().all(|b| b.is_ascii_alphanumeric() || matches!(b, b' ' | b'-' | b'_')),
            PokerError::BadName
        );
        let p = &mut ctx.accounts.profile;
        p.player = ctx.accounts.player.key();
        p.name = [0; NAME_MAX];
        p.name[..bytes.len()].copy_from_slice(bytes);
        p.name_len = bytes.len() as u8;
        p.bump = ctx.bumps.profile;
        Ok(())
    }

    /// Award the pot(s) and reveal the hands that reached showdown.
    ///
    /// Remaining accounts: `[hand, hand_permission]` for every seat still in
    /// the hand, in seat order.
    pub fn showdown<'info>(ctx: Context<'info, Showdown<'info>>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let table_id = ctx.accounts.table.table_id;
        let mut holes: Vec<(u8, [u8; 2])> = vec![];
        for (i, seat) in ctx.accounts.table.seats.iter().enumerate() {
            if seat.in_hand() {
                let info = find_hand(ctx.remaining_accounts, table_id, &seat.player)?;
                let hand = read_hand(info)?;
                require!(
                    hand.hand_number == ctx.accounts.table.hand_number,
                    PokerError::MissingHand
                );
                holes.push((i as u8, hand.cards));
            }
        }
        let shown = engine::resolve_showdown(&mut ctx.accounts.table, &holes, now)?;

        for seat in shown {
            let player = ctx.accounts.table.seats[seat as usize].player;
            let (hand, permission) = find_hand_pair(ctx.remaining_accounts, table_id, &player)?;
            let bump = read_hand(hand)?.bump;
            UpdateEphemeralPermissionCpi {
                payer: hand.clone(),
                permissioned_account: hand.clone(),
                permission: permission.clone(),
                vault: ctx.accounts.ephemeral_vault.to_account_info(),
                magic_program: ctx.accounts.magic_program.to_account_info(),
                permission_program: ctx.accounts.permission_program.to_account_info(),
                authority: hand.clone(),
                authority_is_signer: false,
                args: EphemeralMembersArgs { is_private: false, members: vec![] },
            }
            .invoke_signed(&[&[HAND_SEED, &table_id.to_le_bytes(), player.as_ref(), &[bump]]])?;
        }
        Ok(())
    }

    /// Game over: wipe every secret, then commit and return the table and the
    /// deck to Solana so the prize pool can be settled. Hands are wiped here
    /// and returned afterwards by `release_hands` (one intent can only carry a
    /// few accounts).
    ///
    /// Remaining accounts: the hand of every seated player.
    pub fn finish_game<'info>(ctx: Context<'info, FinishGame<'info>>) -> Result<()> {
        require!(
            ctx.accounts.table.status == TableStatus::Finished,
            PokerError::NotFinished
        );
        let deck = &mut ctx.accounts.deck;
        deck.cards = [NO_CARD; 52];
        deck.entropy = [0; 32];
        deck.next = 0;

        let table_id = ctx.accounts.table.table_id;
        for seat in ctx.accounts.table.seats.iter().filter(|s| !s.is_empty()) {
            let info = find_hand(ctx.remaining_accounts, table_id, &seat.player)?;
            let mut hand = read_hand(info)?;
            hand.cards = [NO_CARD; 2];
            write_hand(info, &hand)?;
        }
        ctx.accounts.table.exit(&crate::ID)?;
        ctx.accounts.deck.exit(&crate::ID)?;

        MagicIntentBundleBuilder::new(
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[ctx.accounts.table.to_account_info(), ctx.accounts.deck.to_account_info()])
        .build_and_invoke()?;
        Ok(())
    }

    /// Return wiped hands to Solana after a game (reclaims their rent).
    /// Permissionless; only hands that were dealt and then wiped by
    /// `finish_game` qualify. (Before the first deal a hand holds no cards
    /// either, so `hand_number > 0` is what stops an early release.)
    ///
    /// Remaining accounts: up to `MAX_HANDS_PER_RELEASE` hands.
    pub fn release_hands<'info>(ctx: Context<'info, ReleaseHands<'info>>) -> Result<()> {
        let hands = ctx.remaining_accounts;
        require!(
            !hands.is_empty() && hands.len() <= MAX_HANDS_PER_RELEASE,
            PokerError::BadParams
        );
        for info in hands {
            let hand = read_hand(info)?;
            require!(
                hand.hand_number > 0 && hand.cards == [NO_CARD; 2],
                PokerError::HandInProgress
            );
            require_keys_eq!(info.key(), hand_address(hand.table_id, &hand.player), PokerError::WrongAccount);
        }
        MagicIntentBundleBuilder::new(
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(hands)
        .build_and_invoke()?;
        Ok(())
    }

    // ------------------------------------------------------------------
    // Base layer: settlement
    // ------------------------------------------------------------------

    /// Return all rent after a game: the table and deck to the creator, each
    /// hand to its player. Permissionless; allowed once the table is settled
    /// (or an empty lobby). Every seated player's hand must already be back on
    /// Solana (see `release_hands`).
    ///
    /// Remaining accounts: `[hand, player]` for every seated player.
    pub fn close_table<'info>(ctx: Context<'info, CloseTable<'info>>) -> Result<()> {
        let t = &ctx.accounts.table;
        require!(
            t.status == TableStatus::Settled || (t.status == TableStatus::Lobby && t.seated == 0),
            PokerError::NotFinished
        );
        for seat in t.seats.iter().filter(|s| !s.is_empty()) {
            let hand = find_hand(ctx.remaining_accounts, t.table_id, &seat.player)?;
            let i = ctx.remaining_accounts.iter().position(|a| a.key() == hand.key()).unwrap();
            let player = ctx.remaining_accounts.get(i + 1).ok_or(PokerError::WrongAccount)?;
            require_keys_eq!(player.key(), seat.player, PokerError::WrongAccount);
            if hand.lamports() == 0 {
                continue; // already closed
            }
            // Still delegated hands can't be closed yet.
            require_keys_eq!(*hand.owner, crate::ID, PokerError::HandInProgress);
            close_account(hand, player)?;
        }
        Ok(())
    }

    /// Pay the prize pool by finishing place and record the result. Anyone can
    /// trigger it; funds only go to the recorded winners and the treasury.
    ///
    /// Remaining accounts: the wallets of the paid places, 1st first (paid
    /// tables only), then optionally the `PlayerStats` of seated players.
    pub fn settle<'info>(ctx: Context<'info, Settle<'info>>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let t = &mut ctx.accounts.table;
        require!(t.status == TableStatus::Finished, PokerError::NotFinished);
        require!(!t.paid, PokerError::AlreadyPaid);
        t.paid = true;
        t.status = TableStatus::Settled;
        t.seq += 1;

        // Payouts by seat index.
        let splits = engine::payout_bps(t.seated);
        let mut won = [0u64; MAX_SEATS];
        let mut rake = 0;
        if t.buy_in > 0 {
            let pool = t
                .buy_in
                .checked_mul(t.seated as u64)
                .ok_or(PokerError::MathOverflow)?;
            rake = pool * t.rake_bps as u64 / 10_000;
            let prize = pool - rake;
            let mut amounts: Vec<u64> = splits.iter().map(|bps| prize * *bps as u64 / 10_000).collect();
            // Rounding dust goes to the winner.
            amounts[0] += prize - amounts.iter().sum::<u64>();

            for (i, amount) in amounts.iter().enumerate() {
                let seat = t.seat_with_place(i as u8 + 1).ok_or(PokerError::NotFinished)?;
                let wallet = ctx
                    .remaining_accounts
                    .get(i)
                    .ok_or(PokerError::WrongAccount)?;
                require_keys_eq!(wallet.key(), t.seats[seat].player, PokerError::WrongAccount);
                won[seat] = *amount;
                pay_from_vault(
                    &ctx.accounts.vault,
                    wallet,
                    *amount,
                    &ctx.accounts.system_program,
                    t.table_id,
                    ctx.bumps.vault,
                )?;
            }
            if rake > 0 {
                pay_from_vault(
                    &ctx.accounts.vault,
                    &ctx.accounts.treasury.to_account_info(),
                    rake,
                    &ctx.accounts.system_program,
                    t.table_id,
                    ctx.bumps.vault,
                )?;
            }
        }

        // Robots play through a burner that is both player and session key.
        let is_human = |s: &Seat| !s.is_empty() && s.player != s.session_key;
        let humans = t.seats.iter().filter(|s| is_human(s)).count() as u64;
        // Every human's record must be passed (created or not), so nobody can
        // settle a table while leaving its results off the leaderboard.
        for seat in t.seats.iter().filter(|s| is_human(s)) {
            let record = Pubkey::find_program_address(&[PLAYER_SEED, seat.player.as_ref()], &crate::ID).0;
            require!(
                ctx.remaining_accounts.iter().any(|a| a.key() == record && a.is_writable),
                PokerError::MissingStats
            );
        }
        let ranked = humans >= 2;
        let g = &mut ctx.accounts.stats;
        g.games_settled += 1;
        g.ranked_games += ranked as u64;
        g.hands_dealt += t.hand_number as u64;
        g.seats_filled += humans;
        g.prize_paid += won.iter().sum::<u64>();
        g.fees_paid += rake;

        let mut recorded = [false; MAX_SEATS];
        for info in ctx.remaining_accounts.iter() {
            if *info.owner != crate::ID || !info.is_writable {
                continue;
            }
            let mut stats = {
                let data = info.try_borrow_data()?;
                if data.len() < 8 || data[..8] != *PlayerStats::DISCRIMINATOR {
                    continue;
                }
                PlayerStats::try_deserialize(&mut &data[..])?
            };
            require_keys_eq!(
                info.key(),
                Pubkey::find_program_address(&[PLAYER_SEED, stats.player.as_ref()], &crate::ID).0,
                PokerError::WrongAccount
            );
            let Some(i) = t.seats.iter().position(|s| is_human(s) && s.player == stats.player) else {
                continue;
            };
            if recorded[i] {
                continue;
            }
            recorded[i] = true;
            let seat = t.seats[i];
            if ranked {
                stats.games += 1;
                stats.wins += (seat.place == 1) as u32;
                stats.cashes += (seat.place as usize <= splits.len()) as u32;
            } else {
                stats.practice_games += 1;
                stats.practice_wins += (seat.place == 1) as u32;
            }
            stats.hands += t.hand_number;
            stats.won_lamports += won[i];
            stats.buy_in_lamports += t.buy_in;
            if seat.place > 0 && (stats.best_place == 0 || seat.place < stats.best_place) {
                stats.best_place = seat.place;
            }
            stats.last_played = now;
            let mut data = info.try_borrow_mut_data()?;
            let mut cursor: &mut [u8] = &mut data;
            stats.try_serialize(&mut cursor)?;
        }
        Ok(())
    }
}

// ----------------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------------

fn seeds_for(account_type: &AccountType) -> Vec<Vec<u8>> {
    match account_type {
        AccountType::Table { table_id } => vec![TABLE_SEED.to_vec(), table_id.to_le_bytes().to_vec()],
        AccountType::Deck { table_id } => vec![DECK_SEED.to_vec(), table_id.to_le_bytes().to_vec()],
        AccountType::Hand { table_id, player } => vec![
            HAND_SEED.to_vec(),
            table_id.to_le_bytes().to_vec(),
            player.to_bytes().to_vec(),
        ],
        AccountType::Ticket { table_id, player } => vec![
            TICKET_SEED.to_vec(),
            table_id.to_le_bytes().to_vec(),
            player.to_bytes().to_vec(),
        ],
    }
}

fn ticket_address(table_id: u64, player: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(&[TICKET_SEED, &table_id.to_le_bytes(), player.as_ref()], &crate::ID).0
}

/// A ticket at `address`, delegated or not (delegation keeps its data).
fn read_ticket(info: &AccountInfo, address: &Pubkey) -> Result<Ticket> {
    require_keys_eq!(info.key(), *address, PokerError::WrongAccount);
    let data = info.try_borrow_data()?;
    Ticket::try_deserialize(&mut &data[..])
}

fn hand_address(table_id: u64, player: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(&[HAND_SEED, &table_id.to_le_bytes(), player.as_ref()], &crate::ID).0
}

fn find_hand<'a, 'info>(
    accounts: &'a [AccountInfo<'info>],
    table_id: u64,
    player: &Pubkey,
) -> Result<&'a AccountInfo<'info>> {
    let address = hand_address(table_id, player);
    accounts
        .iter()
        .find(|a| a.key() == address)
        .ok_or_else(|| error!(PokerError::MissingHand))
}

/// The hand account and the permission account right after it.
fn find_hand_pair<'a, 'info>(
    accounts: &'a [AccountInfo<'info>],
    table_id: u64,
    player: &Pubkey,
) -> Result<(&'a AccountInfo<'info>, &'a AccountInfo<'info>)> {
    let address = hand_address(table_id, player);
    let i = accounts
        .iter()
        .position(|a| a.key() == address)
        .ok_or_else(|| error!(PokerError::MissingHand))?;
    let permission = accounts.get(i + 1).ok_or_else(|| error!(PokerError::MissingHand))?;
    Ok((&accounts[i], permission))
}

fn read_hand(info: &AccountInfo) -> Result<PlayerHand> {
    require_keys_eq!(*info.owner, crate::ID, PokerError::WrongAccount);
    let data = info.try_borrow_data()?;
    PlayerHand::try_deserialize(&mut &data[..])
}

fn write_hand(info: &AccountInfo, hand: &PlayerHand) -> Result<()> {
    let mut data = info.try_borrow_mut_data()?;
    let mut cursor: &mut [u8] = &mut data;
    hand.try_serialize(&mut cursor)
}

/// Move all lamports to `to` and hand the account back to the system program.
fn close_account<'info>(account: &AccountInfo<'info>, to: &AccountInfo<'info>) -> Result<()> {
    let lamports = account.lamports();
    **to.try_borrow_mut_lamports()? = to.lamports().checked_add(lamports).ok_or(PokerError::MathOverflow)?;
    **account.try_borrow_mut_lamports()? = 0;
    account.assign(&anchor_lang::solana_program::system_program::ID);
    account.resize(0)?;
    Ok(())
}

fn pay_from_vault<'info>(
    vault: &SystemAccount<'info>,
    to: &AccountInfo<'info>,
    amount: u64,
    system_program: &Program<'info, System>,
    table_id: u64,
    bump: u8,
) -> Result<()> {
    let id = table_id.to_le_bytes();
    let seeds: &[&[&[u8]]] = &[&[VAULT_SEED, &id, &[bump]]];
    transfer(
        CpiContext::new_with_signer(
            system_program.key(),
            Transfer { from: vault.to_account_info(), to: to.clone() },
            seeds,
        ),
        amount,
    )
}

/// Create (or re-privatize) the deck and hand permissions before dealing.
/// Returns the seats with their permission flags updated.
fn ensure_privacy<'info>(ctx: &Context<'info, RequestShuffle<'info>>) -> Result<[Seat; MAX_SEATS]> {
    let table_id = ctx.accounts.table.table_id;
    let id = table_id.to_le_bytes();
    let vault = ctx.accounts.ephemeral_vault.to_account_info();
    let magic = ctx.accounts.magic_program.to_account_info();
    let perm_program = ctx.accounts.permission_program.to_account_info();

    if !ctx.accounts.table.deck_permission_ready {
        let deck = ctx.accounts.deck.to_account_info();
        CreateEphemeralPermissionCpi {
            payer: deck.clone(),
            permissioned_account: deck.clone(),
            permission: ctx.accounts.deck_permission.to_account_info(),
            vault: vault.clone(),
            magic_program: magic.clone(),
            permission_program: perm_program.clone(),
            // Private with no members: nobody can read the deck.
            args: EphemeralMembersArgs { is_private: true, members: vec![] },
        }
        .invoke_signed(&[&[DECK_SEED, &id, &[ctx.accounts.deck.bump]]])?;
    }

    let seats = ctx.accounts.table.seats;
    let mut updated = seats;
    for (i, seat) in seats.iter().enumerate() {
        // Away players at a cash table are not dealt in.
        if !ctx.accounts.table.dealable(seat) {
            continue;
        }
        let (hand, permission) = find_hand_pair(ctx.remaining_accounts, table_id, &seat.player)?;
        let bump = read_hand(hand)?.bump;
        let members = vec![
            Member { flags: TX_LOGS_FLAG, pubkey: seat.player },
            Member { flags: TX_LOGS_FLAG, pubkey: seat.session_key },
        ];
        let signer: &[&[u8]] = &[HAND_SEED, &id, seat.player.as_ref(), &[bump]];
        // A player back at a cash table after leaving still has the permission
        // from their last buy-in: update it (new session key) instead.
        if !seat.permission_ready && permission.data_is_empty() {
            CreateEphemeralPermissionCpi {
                payer: hand.clone(),
                permissioned_account: hand.clone(),
                permission: permission.clone(),
                vault: vault.clone(),
                magic_program: magic.clone(),
                permission_program: perm_program.clone(),
                args: EphemeralMembersArgs { is_private: true, members },
            }
            .invoke_signed(&[signer])?;
        } else if !seat.permission_ready || seat.revealed {
            UpdateEphemeralPermissionCpi {
                payer: hand.clone(),
                permissioned_account: hand.clone(),
                permission: permission.clone(),
                vault: vault.clone(),
                magic_program: magic.clone(),
                permission_program: perm_program.clone(),
                authority: hand.clone(),
                authority_is_signer: false,
                args: EphemeralMembersArgs { is_private: true, members },
            }
            .invoke_signed(&[signer])?;
        }
        updated[i].permission_ready = true;
        updated[i].revealed = false;
    }
    Ok(updated)
}

/// CPI into the VRF program; the callback lands in `deal`.
fn request_shuffle<'info>(ctx: &Context<'info, RequestShuffle<'info>>, now: i64) -> Result<()> {
    let t = &ctx.accounts.table;
    let mut metas = vec![
        SerializableAccountMeta { pubkey: t.key(), is_signer: false, is_writable: true },
        SerializableAccountMeta {
            pubkey: ctx.accounts.deck.key(),
            is_signer: false,
            is_writable: true,
        },
    ];
    for seat in t.seats.iter().filter(|s| s.in_hand()) {
        metas.push(SerializableAccountMeta {
            pubkey: hand_address(t.table_id, &seat.player),
            is_signer: false,
            is_writable: true,
        });
    }
    let mut args = t.hand_number.to_le_bytes().to_vec();
    args.push(t.vrf_nonce);
    let caller_seed = hashv(&[
        &t.table_id.to_le_bytes()[..],
        &t.hand_number.to_le_bytes()[..],
        &[t.vrf_nonce][..],
        &now.to_le_bytes()[..],
    ])
    .to_bytes();

    let ix = create_request_scoped_randomness_ix(RequestRandomnessParams {
        payer: ctx.accounts.payer.key(),
        oracle_queue: ctx.accounts.oracle_queue.key(),
        callback_program_id: crate::ID,
        callback_discriminator: instruction::Deal::DISCRIMINATOR.to_vec(),
        caller_seed,
        accounts_metas: Some(metas),
        callback_args: Some(args),
    });
    ctx.accounts
        .invoke_signed_vrf(&ctx.accounts.payer.to_account_info(), &ix)?;
    Ok(())
}

// ----------------------------------------------------------------------
// Account contexts
// ----------------------------------------------------------------------

#[derive(Accounts)]
#[instruction(table_id: u64)]
pub struct CreateTable<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,
    #[account(
        init,
        payer = creator,
        space = 8 + Table::INIT_SPACE,
        seeds = [TABLE_SEED, &table_id.to_le_bytes()],
        bump
    )]
    pub table: Account<'info, Table>,
    #[account(
        init,
        payer = creator,
        space = 8 + Deck::INIT_SPACE,
        seeds = [DECK_SEED, &table_id.to_le_bytes()],
        bump
    )]
    pub deck: Account<'info, Deck>,
    #[account(
        init_if_needed,
        payer = creator,
        space = 8 + GlobalStats::INIT_SPACE,
        seeds = [STATS_SEED],
        bump
    )]
    pub stats: Account<'info, GlobalStats>,
    /// CHECK: system-owned SOL escrow; a cash table with chip value funds its rent.
    #[account(mut, seeds = [VAULT_SEED, &table_id.to_le_bytes()], bump)]
    pub vault: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct RegisterPlayer<'info> {
    #[account(mut)]
    pub player: Signer<'info>,
    #[account(
        init_if_needed,
        payer = player,
        space = 8 + PlayerStats::INIT_SPACE,
        seeds = [PLAYER_SEED, player.key().as_ref()],
        bump
    )]
    pub stats: Account<'info, PlayerStats>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct SetName<'info> {
    #[account(mut)]
    pub player: Signer<'info>,
    #[account(
        init_if_needed,
        payer = player,
        space = 8 + Profile::INIT_SPACE,
        seeds = [PROFILE_SEED, player.key().as_ref()],
        bump
    )]
    pub profile: Account<'info, Profile>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct JoinTable<'info> {
    #[account(mut)]
    pub player: Signer<'info>,
    #[account(mut, seeds = [TABLE_SEED, &table.table_id.to_le_bytes()], bump = table.bump)]
    pub table: Account<'info, Table>,
    #[account(mut, seeds = [DECK_SEED, &table.table_id.to_le_bytes()], bump = deck.bump)]
    pub deck: Account<'info, Deck>,
    #[account(
        init,
        payer = player,
        space = 8 + PlayerHand::INIT_SPACE,
        seeds = [HAND_SEED, &table.table_id.to_le_bytes(), player.key().as_ref()],
        bump
    )]
    pub hand: Account<'info, PlayerHand>,
    /// CHECK: system-owned SOL escrow for the prize pool.
    #[account(mut, seeds = [VAULT_SEED, &table.table_id.to_le_bytes()], bump)]
    pub vault: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct LeaveTable<'info> {
    #[account(mut)]
    pub player: Signer<'info>,
    #[account(mut, seeds = [TABLE_SEED, &table.table_id.to_le_bytes()], bump = table.bump)]
    pub table: Account<'info, Table>,
    #[account(
        mut,
        close = player,
        seeds = [HAND_SEED, &table.table_id.to_le_bytes(), player.key().as_ref()],
        bump = hand.bump
    )]
    pub hand: Account<'info, PlayerHand>,
    /// CHECK: system-owned SOL escrow for the prize pool.
    #[account(mut, seeds = [VAULT_SEED, &table.table_id.to_le_bytes()], bump)]
    pub vault: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct StartGame<'info> {
    pub signer: Signer<'info>,
    #[account(mut, seeds = [TABLE_SEED, &table.table_id.to_le_bytes()], bump = table.bump)]
    pub table: Account<'info, Table>,
}

#[derive(Accounts)]
#[instruction(table_id: u64)]
pub struct BuyIn<'info> {
    #[account(mut)]
    pub player: Signer<'info>,
    /// CHECK: the cash table, only read. Usually delegated to the TEE.
    #[account(seeds = [TABLE_SEED, &table_id.to_le_bytes()], bump)]
    pub table: UncheckedAccount<'info>,
    #[account(
        init,
        payer = player,
        space = 8 + PlayerHand::INIT_SPACE,
        seeds = [HAND_SEED, &table_id.to_le_bytes(), player.key().as_ref()],
        bump
    )]
    pub hand: Account<'info, PlayerHand>,
    #[account(
        init,
        payer = player,
        space = 8 + Ticket::INIT_SPACE,
        seeds = [TICKET_SEED, &table_id.to_le_bytes(), player.key().as_ref()],
        bump
    )]
    pub ticket: Account<'info, Ticket>,
    /// CHECK: system-owned SOL escrow for the chips.
    #[account(mut, seeds = [VAULT_SEED, &table_id.to_le_bytes()], bump)]
    pub vault: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct TakeSeat<'info> {
    pub signer: Signer<'info>,
    #[account(mut, seeds = [TABLE_SEED, &table.table_id.to_le_bytes()], bump = table.bump)]
    pub table: Account<'info, Table>,
    #[account(
        mut,
        seeds = [TICKET_SEED, &table.table_id.to_le_bytes(), ticket.player.as_ref()],
        bump = ticket.bump
    )]
    pub ticket: Account<'info, Ticket>,
    /// CHECK: the player's hand. Writable, so the rollup refuses the seat
    /// until the hand is delegated and can be dealt to.
    #[account(mut, seeds = [HAND_SEED, &table.table_id.to_le_bytes(), ticket.player.as_ref()], bump)]
    pub hand: UncheckedAccount<'info>,
}

#[commit]
#[derive(Accounts)]
pub struct StandUp<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut, seeds = [TABLE_SEED, &table.table_id.to_le_bytes()], bump = table.bump)]
    pub table: Account<'info, Table>,
    #[account(
        mut,
        seeds = [TICKET_SEED, &table.table_id.to_le_bytes(), ticket.player.as_ref()],
        bump = ticket.bump
    )]
    pub ticket: Account<'info, Ticket>,
    /// CHECK: the player's hand: wiped, then returned to Solana with the ticket.
    #[account(mut, seeds = [HAND_SEED, &table.table_id.to_le_bytes(), ticket.player.as_ref()], bump)]
    pub hand: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct CashOut<'info> {
    pub payer: Signer<'info>,
    /// CHECK: the ticket's player; receives the chips and all rent.
    #[account(mut, address = ticket.player)]
    pub player: UncheckedAccount<'info>,
    #[account(
        mut,
        close = player,
        seeds = [TICKET_SEED, &ticket.table_id.to_le_bytes(), ticket.player.as_ref()],
        bump = ticket.bump
    )]
    pub ticket: Account<'info, Ticket>,
    /// CHECK: the player's hand; closed if it is back on Solana.
    #[account(mut, seeds = [HAND_SEED, &ticket.table_id.to_le_bytes(), ticket.player.as_ref()], bump)]
    pub hand: UncheckedAccount<'info>,
    /// CHECK: system-owned SOL escrow for the chips.
    #[account(mut, seeds = [VAULT_SEED, &ticket.table_id.to_le_bytes()], bump)]
    pub vault: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegatePda<'info> {
    /// CHECK: the PDA to delegate; seeds are re-derived from `account_type`.
    #[account(mut, del)]
    pub pda: UncheckedAccount<'info>,
    /// CHECK: the table this PDA belongs to; read to check the game started.
    /// May be the same account as `pda`.
    pub table: UncheckedAccount<'info>,
    pub payer: Signer<'info>,
    /// CHECK: TEE validator identity.
    pub validator: Option<UncheckedAccount<'info>>,
}

#[vrf]
#[derive(Accounts)]
pub struct RequestShuffle<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut, seeds = [TABLE_SEED, &table.table_id.to_le_bytes()], bump = table.bump)]
    pub table: Account<'info, Table>,
    #[account(mut, seeds = [DECK_SEED, &table.table_id.to_le_bytes()], bump = deck.bump)]
    pub deck: Account<'info, Deck>,
    /// CHECK: the deck's ephemeral permission, verified by the permission program.
    #[account(mut)]
    pub deck_permission: UncheckedAccount<'info>,
    /// CHECK: VRF oracle queue, validated by the VRF program.
    #[account(mut)]
    pub oracle_queue: UncheckedAccount<'info>,
    /// CHECK: permission program
    #[account(address = PERMISSION_PROGRAM_ID)]
    pub permission_program: UncheckedAccount<'info>,
    /// CHECK: verified by the magic program
    #[account(mut, address = EPHEMERAL_VAULT_ID)]
    pub ephemeral_vault: UncheckedAccount<'info>,
    /// CHECK: magic program
    #[account(address = MAGIC_PROGRAM_ID)]
    pub magic_program: UncheckedAccount<'info>,
}

#[vrf_callback]
#[derive(Accounts)]
pub struct Deal<'info> {
    #[account(mut, seeds = [TABLE_SEED, &table.table_id.to_le_bytes()], bump = table.bump)]
    pub table: Account<'info, Table>,
    #[account(mut, seeds = [DECK_SEED, &table.table_id.to_le_bytes()], bump = deck.bump)]
    pub deck: Account<'info, Deck>,
}

#[derive(Accounts)]
pub struct Act<'info> {
    pub signer: Signer<'info>,
    #[account(mut, seeds = [TABLE_SEED, &table.table_id.to_le_bytes()], bump = table.bump)]
    pub table: Account<'info, Table>,
    #[account(mut, seeds = [DECK_SEED, &table.table_id.to_le_bytes()], bump = deck.bump)]
    pub deck: Account<'info, Deck>,
}

#[derive(Accounts)]
pub struct SitIn<'info> {
    pub signer: Signer<'info>,
    #[account(mut, seeds = [TABLE_SEED, &table.table_id.to_le_bytes()], bump = table.bump)]
    pub table: Account<'info, Table>,
}

#[derive(Accounts)]
pub struct ShowHand<'info> {
    pub signer: Signer<'info>,
    #[account(mut, seeds = [TABLE_SEED, &table.table_id.to_le_bytes()], bump = table.bump)]
    pub table: Account<'info, Table>,
    /// CHECK: the signer's hand; address and owner checked in the handler.
    #[account(mut)]
    pub hand: UncheckedAccount<'info>,
    /// CHECK: the hand's ephemeral permission, verified by the permission program.
    #[account(mut)]
    pub permission: UncheckedAccount<'info>,
    /// CHECK: permission program
    #[account(address = PERMISSION_PROGRAM_ID)]
    pub permission_program: UncheckedAccount<'info>,
    /// CHECK: verified by the magic program
    #[account(mut, address = EPHEMERAL_VAULT_ID)]
    pub ephemeral_vault: UncheckedAccount<'info>,
    /// CHECK: magic program
    #[account(address = MAGIC_PROGRAM_ID)]
    pub magic_program: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct Showdown<'info> {
    pub payer: Signer<'info>,
    #[account(mut, seeds = [TABLE_SEED, &table.table_id.to_le_bytes()], bump = table.bump)]
    pub table: Account<'info, Table>,
    /// CHECK: permission program
    #[account(address = PERMISSION_PROGRAM_ID)]
    pub permission_program: UncheckedAccount<'info>,
    /// CHECK: verified by the magic program
    #[account(mut, address = EPHEMERAL_VAULT_ID)]
    pub ephemeral_vault: UncheckedAccount<'info>,
    /// CHECK: magic program
    #[account(address = MAGIC_PROGRAM_ID)]
    pub magic_program: UncheckedAccount<'info>,
}

#[commit]
#[derive(Accounts)]
pub struct FinishGame<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut, seeds = [TABLE_SEED, &table.table_id.to_le_bytes()], bump = table.bump)]
    pub table: Account<'info, Table>,
    #[account(mut, seeds = [DECK_SEED, &table.table_id.to_le_bytes()], bump = deck.bump)]
    pub deck: Account<'info, Deck>,
}

#[commit]
#[derive(Accounts)]
pub struct ReleaseHands<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
}

#[derive(Accounts)]
pub struct CloseTable<'info> {
    pub payer: Signer<'info>,
    #[account(mut, close = creator, seeds = [TABLE_SEED, &table.table_id.to_le_bytes()], bump = table.bump)]
    pub table: Account<'info, Table>,
    #[account(mut, close = creator, seeds = [DECK_SEED, &table.table_id.to_le_bytes()], bump = deck.bump)]
    pub deck: Account<'info, Deck>,
    /// CHECK: receives the table and deck rent it paid at creation.
    #[account(mut, address = table.creator)]
    pub creator: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct Settle<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut, seeds = [TABLE_SEED, &table.table_id.to_le_bytes()], bump = table.bump)]
    pub table: Account<'info, Table>,
    /// CHECK: system-owned SOL escrow for the prize pool.
    #[account(mut, seeds = [VAULT_SEED, &table.table_id.to_le_bytes()], bump)]
    pub vault: SystemAccount<'info>,
    /// CHECK: protocol fee recipient.
    #[account(mut, address = TREASURY)]
    pub treasury: UncheckedAccount<'info>,
    #[account(mut, seeds = [STATS_SEED], bump = stats.bump)]
    pub stats: Account<'info, GlobalStats>,
    pub system_program: Program<'info, System>,
}
