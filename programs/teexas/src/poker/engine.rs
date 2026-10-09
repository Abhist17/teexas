//! Pure No-Limit Hold'em state machine over the `Table` account.
//!
//! Nothing in here touches accounts, CPIs or the clock directly, so the whole
//! betting/pot logic is covered by native `cargo test`.

use super::eval;
use crate::errors::PokerError;
use crate::state::*;
use anchor_lang::prelude::*;
use solana_sha256_hasher::hashv;

// ---------------------------------------------------------------------------
// Seat navigation
// ---------------------------------------------------------------------------

/// First seat strictly after `from` (wrapping) that matches `pred`.
pub fn next_seat(t: &Table, from: u8, pred: impl Fn(&Seat) -> bool) -> Option<u8> {
    let start = if from == NO_SEAT { MAX_SEATS - 1 } else { from as usize };
    (1..=MAX_SEATS)
        .map(|i| (start + i) % MAX_SEATS)
        .find(|&idx| pred(&t.seats[idx]))
        .map(|idx| idx as u8)
}

fn needs_to_act(t: &Table, s: &Seat) -> bool {
    s.can_act() && (!s.acted || s.street_bet < t.current_bet)
}

fn round_complete(t: &Table) -> bool {
    !t.seats.iter().any(|s| needs_to_act(t, s))
}

fn community_count(t: &Table) -> usize {
    t.community.iter().filter(|c| **c != NO_CARD).count()
}

// ---------------------------------------------------------------------------
// Shuffling
// ---------------------------------------------------------------------------

/// Counter-mode SHA-256 stream used to drive Fisher-Yates.
struct HashRng {
    seed: [u8; 32],
    counter: u32,
    buf: [u8; 32],
    pos: usize,
}

impl HashRng {
    fn new(seed: [u8; 32]) -> Self {
        HashRng { seed, counter: 0, buf: [0; 32], pos: 32 }
    }
    fn next_u32(&mut self) -> u32 {
        if self.pos >= 32 {
            self.buf = hashv(&[&self.seed[..], &self.counter.to_le_bytes()[..]]).to_bytes();
            self.counter += 1;
            self.pos = 0;
        }
        let v = u32::from_le_bytes(self.buf[self.pos..self.pos + 4].try_into().unwrap());
        self.pos += 4;
        v
    }
    /// Uniform integer in `0..n` (rejection sampling, no modulo bias).
    fn below(&mut self, n: u32) -> u32 {
        let zone = u32::MAX - (u32::MAX % n);
        loop {
            let x = self.next_u32();
            if x < zone {
                return x % n;
            }
        }
    }
}

pub fn shuffled_deck(seed: [u8; 32]) -> [u8; 52] {
    let mut cards = [0u8; 52];
    for (i, c) in cards.iter_mut().enumerate() {
        *c = i as u8;
    }
    let mut rng = HashRng::new(seed);
    for i in (1..52usize).rev() {
        let j = rng.below(i as u32 + 1) as usize;
        cards.swap(i, j);
    }
    cards
}

/// Seed for one hand: VRF output + the private entropy pool + the hand number.
pub fn shuffle_seed(randomness: &[u8; 32], entropy: &[u8; 32], hand_number: u32) -> [u8; 32] {
    hashv(&[&randomness[..], &entropy[..], &hand_number.to_le_bytes()[..]]).to_bytes()
}

pub fn stir_entropy(entropy: &mut [u8; 32], salt: &[u8]) {
    *entropy = hashv(&[entropy.as_slice(), salt]).to_bytes();
}

fn draw(deck: &mut Deck) -> u8 {
    let c = deck.cards[deck.next as usize];
    deck.next += 1;
    c
}

/// Burn one card and turn `n` onto the board.
fn deal_board(t: &mut Table, deck: &mut Deck, n: usize) {
    draw(deck);
    let start = community_count(t);
    for i in 0..n {
        t.community[start + i] = draw(deck);
    }
}

// ---------------------------------------------------------------------------
// Hand lifecycle
// ---------------------------------------------------------------------------

fn post(t: &mut Table, seat: u8, amount: u64, kind: ActionKind) {
    let s = &mut t.seats[seat as usize];
    let paid = amount.min(s.stack);
    s.stack -= paid;
    s.street_bet += paid;
    s.total_bet += paid;
    if s.stack == 0 {
        s.status = SeatStatus::AllIn;
    }
    t.pot += paid;
    t.last_action = LastAction { seat, kind, amount: paid };
}

/// Start a new hand: move the button, raise blinds on schedule, post blinds.
/// The table moves to `Shuffling`; cards are dealt by `deal_hand` once the VRF
/// callback lands.
pub fn begin_hand(t: &mut Table) -> Result<()> {
    require!(t.dealable_count() >= 2, PokerError::NotEnoughPlayers);

    if t.blind_increase_hands > 0
        && t.hand_number > 0
        && t.hand_number % t.blind_increase_hands as u32 == 0
    {
        t.small_blind = t.small_blind.saturating_mul(2);
        t.big_blind = t.big_blind.saturating_mul(2);
    }
    t.hand_number += 1;

    // Reset every seat, including busted ones, so stale bets from a player's
    // last hand can never leak into this hand's pots.
    let cash = t.is_cash();
    for s in t.seats.iter_mut() {
        s.street_bet = 0;
        s.total_bet = 0;
        s.acted = false;
        s.revealed = false;
        s.shown = false;
        s.last_won = 0;
        s.last_score = 0;
        if s.is_alive() {
            let away = cash && (s.sitting_out || s.stack == 0);
            s.status = if away { SeatStatus::Waiting } else { SeatStatus::Active };
        }
    }
    t.community = [NO_CARD; 5];
    t.pot = 0;
    t.entropy_stirs = 0;

    // Seats dealt in this hand (everyone alive, except away players at a cash table).
    let alive = |s: &Seat| s.status == SeatStatus::Active;
    t.dealer = if t.hand_number == 1 {
        next_seat(t, NO_SEAT, alive).unwrap()
    } else {
        next_seat(t, t.dealer, alive).unwrap()
    };
    if t.seats.iter().filter(|s| alive(s)).count() == 2 {
        // Heads-up: the button posts the small blind and acts first preflop.
        t.sb_seat = t.dealer;
        t.bb_seat = next_seat(t, t.dealer, alive).unwrap();
    } else {
        t.sb_seat = next_seat(t, t.dealer, alive).unwrap();
        t.bb_seat = next_seat(t, t.sb_seat, alive).unwrap();
    }
    let (sb, bb, sb_amt, bb_amt) = (t.sb_seat, t.bb_seat, t.small_blind, t.big_blind);
    post(t, sb, sb_amt, ActionKind::SmallBlind);
    post(t, bb, bb_amt, ActionKind::BigBlind);

    t.current_bet = t.big_blind;
    t.min_raise = t.big_blind;
    t.turn = NO_SEAT;
    t.phase = Phase::Shuffling;
    t.seq += 1;
    Ok(())
}

/// Shuffle with the combined seed and deal two hole cards to every seat in the
/// hand. Returns `(seat, cards)` pairs for the caller to write into the private
/// hand accounts.
pub fn deal_hand(
    t: &mut Table,
    deck: &mut Deck,
    randomness: &[u8; 32],
    now: i64,
) -> Vec<(u8, [u8; 2])> {
    let seed = shuffle_seed(randomness, &deck.entropy, t.hand_number);
    deck.cards = shuffled_deck(seed);
    deck.next = 0;
    deck.hand_number = t.hand_number;
    // Ratchet the pool so the next hand never reuses this seed.
    stir_entropy(&mut deck.entropy, randomness);

    let seats: Vec<u8> = (0..MAX_SEATS as u8)
        .filter(|&i| t.seats[i as usize].in_hand())
        .collect();
    // Deal one card at a time around the table, like a real dealer.
    let mut holes: Vec<(u8, [u8; 2])> = seats.iter().map(|&s| (s, [NO_CARD; 2])).collect();
    for round in 0..2 {
        for h in holes.iter_mut() {
            h.1[round] = draw(deck);
        }
    }

    t.phase = Phase::Preflop;
    // `progress` hands the turn to the first player after the big blind.
    t.turn = t.bb_seat;
    progress(t, deck, now);
    t.seq += 1;
    holes
}

/// Apply a player's action on their turn.
pub fn apply_action(
    t: &mut Table,
    deck: &mut Deck,
    seat: u8,
    action: PlayerAction,
    now: i64,
) -> Result<()> {
    require!(t.turn == seat, PokerError::NotYourTurn);
    require!(
        matches!(t.phase, Phase::Preflop | Phase::Flop | Phase::Turn | Phase::River),
        PokerError::NotBetting
    );
    let current_bet = t.current_bet;
    let min_raise = t.min_raise;
    let s = &mut t.seats[seat as usize];
    require!(s.can_act(), PokerError::CannotAct);

    // All-in is a raise when it beats the current bet, otherwise a call.
    let action = match action {
        PlayerAction::AllIn => {
            let to = s.street_bet + s.stack;
            if to > current_bet {
                PlayerAction::Raise { to }
            } else {
                PlayerAction::Call
            }
        }
        a => a,
    };

    let mut put: u64 = 0;
    let mut reopened = false;
    let kind = match action {
        PlayerAction::Fold => {
            s.status = SeatStatus::Folded;
            ActionKind::Fold
        }
        PlayerAction::Check => {
            require!(s.street_bet == current_bet, PokerError::CannotCheck);
            ActionKind::Check
        }
        PlayerAction::Call => {
            let to_call = current_bet - s.street_bet;
            if to_call == 0 {
                ActionKind::Check
            } else {
                put = to_call.min(s.stack);
                if put == s.stack {
                    ActionKind::AllIn
                } else {
                    ActionKind::Call
                }
            }
        }
        PlayerAction::Raise { to } => {
            require!(to > current_bet, PokerError::RaiseTooSmall);
            require!(to >= s.street_bet, PokerError::RaiseTooSmall);
            let needed = to - s.street_bet;
            require!(needed <= s.stack, PokerError::InsufficientChips);
            let all_in = needed == s.stack;
            if !all_in {
                require!(to >= current_bet + min_raise, PokerError::RaiseTooSmall);
            }
            put = needed;
            reopened = true;
            if all_in {
                ActionKind::AllIn
            } else if current_bet == 0 {
                ActionKind::Bet
            } else {
                ActionKind::Raise
            }
        }
        PlayerAction::AllIn => unreachable!(),
    };

    s.stack -= put;
    s.street_bet += put;
    s.total_bet += put;
    if s.stack == 0 && s.status == SeatStatus::Active {
        s.status = SeatStatus::AllIn;
    }
    s.acted = true;
    s.timeouts = 0;
    s.sitting_out = false;
    let new_bet = s.street_bet;
    t.pot += put;

    if reopened && new_bet > current_bet {
        let increment = new_bet - current_bet;
        if increment >= min_raise {
            t.min_raise = increment;
        }
        t.current_bet = new_bet;
        for (i, other) in t.seats.iter_mut().enumerate() {
            if i != seat as usize && other.can_act() {
                other.acted = false;
            }
        }
    }

    t.last_action = LastAction { seat, kind, amount: put };
    progress(t, deck, now);
    t.seq += 1;
    Ok(())
}

/// The player on turn ran out of time: check if free, otherwise fold.
pub fn apply_timeout(t: &mut Table, deck: &mut Deck, now: i64) -> Result<()> {
    require!(
        matches!(t.phase, Phase::Preflop | Phase::Flop | Phase::Turn | Phase::River),
        PokerError::NotBetting
    );
    require!(t.turn != NO_SEAT, PokerError::NotBetting);
    require!(now > t.action_deadline, PokerError::NotTimedOut);
    let seat = t.turn;
    auto_act(t, seat);
    let s = &mut t.seats[seat as usize];
    s.timeouts = s.timeouts.saturating_add(1);
    if s.timeouts >= SIT_OUT_AFTER_TIMEOUTS {
        s.sitting_out = true;
    }
    t.last_action.kind = ActionKind::Timeout;
    progress(t, deck, now);
    t.seq += 1;
    Ok(())
}

fn auto_act(t: &mut Table, seat: u8) {
    let current_bet = t.current_bet;
    let s = &mut t.seats[seat as usize];
    let kind = if s.street_bet == current_bet {
        ActionKind::Check
    } else {
        s.status = SeatStatus::Folded;
        ActionKind::Fold
    };
    s.acted = true;
    t.last_action = LastAction { seat, kind, amount: 0 };
}

/// Move the hand forward after any action: next player, next street, run-out,
/// or an uncontested win. Sitting-out players are auto-acted on the spot.
fn progress(t: &mut Table, deck: &mut Deck, now: i64) {
    for _ in 0..64 {
        if !matches!(t.phase, Phase::Preflop | Phase::Flop | Phase::Turn | Phase::River) {
            return;
        }
        if t.in_hand_count() == 1 {
            award_uncontested(t);
            finish_hand(t, now, HAND_OVER_DELAY_FOLD);
            return;
        }
        if round_complete(t) {
            if t.can_act_count() <= 1 {
                // Nobody left to bet against: run out the board.
                let missing = 5 - community_count(t);
                match missing {
                    5 => {
                        deal_board(t, deck, 3);
                        deal_board(t, deck, 1);
                        deal_board(t, deck, 1);
                    }
                    2 => {
                        deal_board(t, deck, 1);
                        deal_board(t, deck, 1);
                    }
                    1 => deal_board(t, deck, 1),
                    _ => {}
                }
                t.phase = Phase::Showdown;
                t.turn = NO_SEAT;
                return;
            }
            t.phase = match t.phase {
                Phase::Preflop => {
                    deal_board(t, deck, 3);
                    Phase::Flop
                }
                Phase::Flop => {
                    deal_board(t, deck, 1);
                    Phase::Turn
                }
                Phase::Turn => {
                    deal_board(t, deck, 1);
                    Phase::River
                }
                _ => Phase::Showdown,
            };
            if t.phase == Phase::Showdown {
                t.turn = NO_SEAT;
                return;
            }
            for s in t.seats.iter_mut() {
                s.street_bet = 0;
                if s.can_act() {
                    s.acted = false;
                }
            }
            t.current_bet = 0;
            t.min_raise = t.big_blind;
            t.turn = next_seat(t, t.dealer, |s| s.can_act()).unwrap_or(NO_SEAT);
        } else {
            let from = t.turn;
            t.turn = next_seat(t, from, |s| needs_to_act(t, s)).unwrap_or(NO_SEAT);
        }
        t.action_deadline = now + t.turn_time as i64;

        if t.turn != NO_SEAT && t.seats[t.turn as usize].sitting_out {
            let seat = t.turn;
            auto_act(t, seat);
            continue;
        }
        return;
    }
}

fn award_uncontested(t: &mut Table) {
    let winner = t.seats.iter().position(|s| s.in_hand()).unwrap();
    let pot = t.pot;
    let s = &mut t.seats[winner];
    s.stack += pot;
    s.last_won = pot;
    t.pot = 0;
}

/// Return the part of the biggest bet nobody could match.
fn refund_uncalled(t: &mut Table) {
    let mut top = 0usize;
    for i in 1..MAX_SEATS {
        if t.seats[i].total_bet > t.seats[top].total_bet {
            top = i;
        }
    }
    let second = t
        .seats
        .iter()
        .enumerate()
        .filter(|(i, _)| *i != top)
        .map(|(_, s)| s.total_bet)
        .max()
        .unwrap_or(0);
    let excess = t.seats[top].total_bet.saturating_sub(second);
    if excess > 0 {
        let s = &mut t.seats[top];
        s.total_bet -= excess;
        s.stack += excess;
        t.pot -= excess;
    }
}

/// Settle the pot at showdown. `holes` holds the hole cards of every seat
/// still in the hand. Returns the seats whose cards are now shown.
pub fn resolve_showdown(t: &mut Table, holes: &[(u8, [u8; 2])], now: i64) -> Result<Vec<u8>> {
    require!(t.phase == Phase::Showdown, PokerError::NotShowdown);
    require!(community_count(t) == 5, PokerError::NotShowdown);

    let mut scores = [0u32; MAX_SEATS];
    for i in 0..MAX_SEATS {
        if t.seats[i].in_hand() {
            let (_, cards) = holes
                .iter()
                .find(|(s, _)| *s as usize == i)
                .ok_or(PokerError::MissingHand)?;
            let mut seven = [0u8; 7];
            seven[..5].copy_from_slice(&t.community);
            seven[5..].copy_from_slice(cards);
            scores[i] = eval::evaluate(&seven);
        }
    }

    refund_uncalled(t);

    // Side pots: one layer per distinct all-in level among live hands.
    let mut levels: Vec<u64> = t
        .seats
        .iter()
        .filter(|s| s.in_hand())
        .map(|s| s.total_bet)
        .collect();
    levels.sort_unstable();
    levels.dedup();

    // Odd chips go to the first winner left of the button.
    let order: Vec<usize> = (1..=MAX_SEATS)
        .map(|i| (t.dealer as usize + i) % MAX_SEATS)
        .collect();

    let mut won = [0u64; MAX_SEATS];
    let mut prev = 0u64;
    let mut distributed = 0u64;
    let mut last_winners: Vec<usize> = vec![];
    for &level in &levels {
        let layer: u64 = t
            .seats
            .iter()
            .map(|s| s.total_bet.min(level) - s.total_bet.min(prev))
            .sum();
        let eligible: Vec<usize> = order
            .iter()
            .copied()
            .filter(|&i| t.seats[i].in_hand() && t.seats[i].total_bet >= level)
            .collect();
        let best = eligible.iter().map(|&i| scores[i]).max().unwrap_or(0);
        let winners: Vec<usize> = eligible.into_iter().filter(|&i| scores[i] == best).collect();
        if !winners.is_empty() && layer > 0 {
            let share = layer / winners.len() as u64;
            let mut odd = layer % winners.len() as u64;
            for &w in &winners {
                let extra = if odd > 0 {
                    odd -= 1;
                    1
                } else {
                    0
                };
                won[w] += share + extra;
            }
            distributed += layer;
            last_winners = winners;
        }
        prev = level;
    }
    // Defensive: anything left over (should be nothing) goes to the last winners.
    let leftover = t.pot.saturating_sub(distributed);
    if leftover > 0 && !last_winners.is_empty() {
        won[last_winners[0]] += leftover;
    }

    let mut shown = vec![];
    for i in 0..MAX_SEATS {
        let s = &mut t.seats[i];
        s.stack += won[i];
        s.last_won = won[i];
        if s.in_hand() {
            s.last_score = scores[i];
            s.revealed = true;
            shown.push(i as u8);
        }
    }
    t.pot = 0;
    finish_hand(t, now, HAND_OVER_DELAY_SHOWDOWN);
    t.seq += 1;
    Ok(shown)
}

/// Close the hand: bust out empty stacks, assign places, detect the winner.
fn finish_hand(t: &mut Table, now: i64, delay: i64) {
    t.phase = Phase::HandOver;
    t.turn = NO_SEAT;
    t.current_bet = 0;
    t.next_hand_at = now + delay;

    // Chips are in stacks now; nothing stays in front of anyone.
    for s in t.seats.iter_mut() {
        s.street_bet = 0;
    }
    if t.is_cash() {
        // No places at a cash table: an empty stack is out of chips (rebuy
        // or leave), and the table plays on with whoever is seated.
        for s in t.seats.iter_mut() {
            if s.is_alive() && s.stack == 0 {
                s.status = SeatStatus::Busted;
            }
        }
        return;
    }
    let alive_before = t.alive_count() as u8;
    let mut busted: Vec<usize> = (0..MAX_SEATS)
        .filter(|&i| t.seats[i].is_alive() && t.seats[i].stack == 0)
        .collect();
    // Whoever started the hand with fewer chips finishes lower.
    busted.sort_by_key(|&i| t.seats[i].total_bet);
    let mut place = alive_before;
    for i in busted {
        t.seats[i].status = SeatStatus::Busted;
        t.seats[i].place = place;
        place -= 1;
    }
    if t.alive_count() == 1 {
        let w = t.seats.iter().position(|s| s.is_alive()).unwrap();
        t.seats[w].place = 1;
        t.status = TableStatus::Finished;
    }
}

/// Prize split by finishing place, in basis points of the prize pool.
pub fn payout_bps(players: u8) -> &'static [u16] {
    if players <= 3 {
        &[10_000]
    } else {
        &[6_500, 3_500]
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn table(stacks: &[u64]) -> Table {
        let mut seats = [Seat::default(); MAX_SEATS];
        for (i, &st) in stacks.iter().enumerate() {
            seats[i].player = Pubkey::new_unique();
            seats[i].stack = st;
            seats[i].status = SeatStatus::Waiting;
        }
        Table {
            table_id: 1,
            creator: Pubkey::default(),
            buy_in: 0,
            starting_stack: 1000,
            small_blind: 10,
            big_blind: 20,
            // Sit & Go with blinds that never rise inside these short tests.
            blind_increase_hands: 1000,
            turn_time: 30,
            rake_bps: 0,
            max_players: 6,
            seated: stacks.len() as u8,
            status: TableStatus::Playing,
            phase: Phase::Idle,
            hand_number: 0,
            dealer: 0,
            sb_seat: 0,
            bb_seat: 0,
            turn: NO_SEAT,
            current_bet: 0,
            min_raise: 0,
            pot: 0,
            community: [NO_CARD; 5],
            action_deadline: 0,
            next_hand_at: 0,
            seq: 0,
            vrf_nonce: 0,
            entropy_stirs: 0,
            deck_permission_ready: true,
            paid: false,
            bump: 0,
            last_action: LastAction { seat: NO_SEAT, kind: ActionKind::None, amount: 0 },
            seats,
        }
    }

    fn deck() -> Deck {
        Deck { table_id: 1, hand_number: 0, cards: [0; 52], next: 0, entropy: [7; 32], bump: 0 }
    }

    fn total_chips(t: &Table) -> u64 {
        t.seats.iter().map(|s| s.stack).sum::<u64>() + t.pot
    }

    #[test]
    fn shuffle_is_a_permutation() {
        let d = shuffled_deck([42; 32]);
        let mut seen = [false; 52];
        for c in d {
            assert!(!seen[c as usize]);
            seen[c as usize] = true;
        }
        assert_ne!(d, shuffled_deck([43; 32]));
    }

    #[test]
    fn heads_up_fold_preflop() {
        let mut t = table(&[1000, 1000]);
        let mut d = deck();
        begin_hand(&mut t).unwrap();
        // Button (seat 0) is small blind and acts first.
        assert_eq!((t.dealer, t.sb_seat, t.bb_seat), (0, 0, 1));
        let holes = deal_hand(&mut t, &mut d, &[1; 32], 0);
        assert_eq!(holes.len(), 2);
        assert_eq!(t.turn, 0);
        apply_action(&mut t, &mut d, 0, PlayerAction::Fold, 1).unwrap();
        assert_eq!(t.phase, Phase::HandOver);
        assert_eq!(t.seats[1].stack, 1010);
        assert_eq!(t.seats[0].stack, 990);
        assert_eq!(total_chips(&t), 2000);
    }

    #[test]
    fn heads_up_check_down_to_showdown() {
        let mut t = table(&[1000, 1000]);
        let mut d = deck();
        begin_hand(&mut t).unwrap();
        deal_hand(&mut t, &mut d, &[1; 32], 0);
        apply_action(&mut t, &mut d, 0, PlayerAction::Call, 1).unwrap();
        // Big blind has the option.
        assert_eq!(t.turn, 1);
        apply_action(&mut t, &mut d, 1, PlayerAction::Check, 1).unwrap();
        assert_eq!(t.phase, Phase::Flop);
        // Postflop the big blind acts first heads-up.
        assert_eq!(t.turn, 1);
        for _ in 0..3 {
            let first = t.turn;
            apply_action(&mut t, &mut d, first, PlayerAction::Check, 1).unwrap();
            let second = t.turn;
            apply_action(&mut t, &mut d, second, PlayerAction::Check, 1).unwrap();
        }
        assert_eq!(t.phase, Phase::Showdown);
        assert_eq!(t.pot, 40);
        // Board 2c 7d 9h Js Kc: seat 0 holds aces, seat 1 holds threes.
        t.community = [0, 18, 33, 48, 11];
        let holes = [(0u8, [12, 25]), (1u8, [1, 14])];
        resolve_showdown(&mut t, &holes, 2).unwrap();
        assert_eq!(t.seats[0].stack, 1020);
        assert_eq!(t.seats[1].stack, 980);
        assert!(t.seats[0].revealed && t.seats[1].revealed);
        assert_eq!(t.phase, Phase::HandOver);
    }

    #[test]
    fn three_way_side_pot() {
        // Seat 2 is short and shoves; seats 0 and 1 build a side pot.
        let mut t = table(&[1000, 1000, 100]);
        let mut d = deck();
        begin_hand(&mut t).unwrap();
        // Button seat 0, SB seat 1, BB seat 2.
        assert_eq!((t.dealer, t.sb_seat, t.bb_seat), (0, 1, 2));
        deal_hand(&mut t, &mut d, &[9; 32], 0);
        assert_eq!(t.turn, 0);
        apply_action(&mut t, &mut d, 0, PlayerAction::Raise { to: 300 }, 1).unwrap();
        apply_action(&mut t, &mut d, 1, PlayerAction::Call, 1).unwrap();
        apply_action(&mut t, &mut d, 2, PlayerAction::AllIn, 1).unwrap();
        assert_eq!(t.phase, Phase::Flop);
        // Seats 0 and 1 check it down.
        while t.phase != Phase::Showdown {
            let s = t.turn;
            apply_action(&mut t, &mut d, s, PlayerAction::Check, 1).unwrap();
        }
        assert_eq!(t.pot, 700);
        // Board: 2c 7d 9h Js 6c. Seat 2 has AA (wins main), seat 0 KK beats seat 1 QQ.
        t.community = [0, 18, 33, 48, 4];
        let holes = [(0u8, [24, 37]), (1u8, [10, 23]), (2u8, [12, 25])];
        resolve_showdown(&mut t, &holes, 2).unwrap();
        assert_eq!(t.seats[2].stack, 300); // main pot 3 x 100
        assert_eq!(t.seats[0].stack, 700 + 400); // side pot 2 x 200
        assert_eq!(t.seats[1].stack, 700);
        assert_eq!(total_chips(&t), 2100);
    }

    #[test]
    fn uncalled_bet_is_refunded_and_bust_ends_game() {
        let mut t = table(&[1000, 200]);
        let mut d = deck();
        begin_hand(&mut t).unwrap();
        deal_hand(&mut t, &mut d, &[3; 32], 0);
        // Seat 0 shoves 1000, seat 1 calls all-in for 200.
        apply_action(&mut t, &mut d, 0, PlayerAction::AllIn, 1).unwrap();
        apply_action(&mut t, &mut d, 1, PlayerAction::Call, 1).unwrap();
        assert_eq!(t.phase, Phase::Showdown);
        assert_eq!(community_count(&t), 5);
        t.community = [0, 18, 33, 48, 11];
        let holes = [(0u8, [12, 25]), (1u8, [1, 15])];
        resolve_showdown(&mut t, &holes, 2).unwrap();
        assert_eq!(t.seats[0].stack, 1200);
        assert_eq!(t.seats[1].status, SeatStatus::Busted);
        assert_eq!(t.seats[1].place, 2);
        assert_eq!(t.seats[0].place, 1);
        assert_eq!(t.status, TableStatus::Finished);
    }

    #[test]
    fn min_raise_enforced_and_reopens() {
        let mut t = table(&[1000, 1000, 1000]);
        let mut d = deck();
        begin_hand(&mut t).unwrap();
        deal_hand(&mut t, &mut d, &[5; 32], 0);
        assert!(apply_action(&mut t, &mut d, 0, PlayerAction::Raise { to: 30 }, 1).is_err());
        apply_action(&mut t, &mut d, 0, PlayerAction::Raise { to: 60 }, 1).unwrap();
        assert_eq!(t.min_raise, 40);
        // Next raise must be at least to 100.
        assert!(apply_action(&mut t, &mut d, 1, PlayerAction::Raise { to: 90 }, 1).is_err());
        apply_action(&mut t, &mut d, 1, PlayerAction::Raise { to: 100 }, 1).unwrap();
        apply_action(&mut t, &mut d, 2, PlayerAction::Fold, 1).unwrap();
        // Seat 0 must act again facing the re-raise.
        assert_eq!(t.turn, 0);
        apply_action(&mut t, &mut d, 0, PlayerAction::Call, 1).unwrap();
        assert_eq!(t.phase, Phase::Flop);
        assert_eq!(t.pot, 220);
    }

    #[test]
    fn timeouts_sit_player_out() {
        let mut t = table(&[1000, 1000]);
        let mut d = deck();
        begin_hand(&mut t).unwrap();
        deal_hand(&mut t, &mut d, &[5; 32], 0);
        assert!(apply_timeout(&mut t, &mut d, 10).is_err());
        apply_timeout(&mut t, &mut d, 31).unwrap();
        assert_eq!(t.phase, Phase::HandOver);
        assert_eq!(t.seats[0].timeouts, 1);
        // One expired clock marks the player away...
        assert!(t.seats[0].sitting_out);

        // ...and from then on the table never waits for them: their turns are
        // played (check or fold) the moment they come up.
        for hand in 0..6 {
            begin_hand(&mut t).unwrap();
            deal_hand(&mut t, &mut d, &[hand as u8 + 9; 32], 100 + hand * 10);
            assert_ne!(t.turn, 0, "an away seat never holds the turn");
            while t.turn != NO_SEAT {
                let now = 100 + hand * 10 + 1;
                let turn = t.turn;
                apply_action(&mut t, &mut d, turn, PlayerAction::Call, now).unwrap();
                assert_ne!(t.turn, 0, "an away seat never holds the turn");
            }
            if t.phase == Phase::Showdown || t.status != TableStatus::Playing {
                break;
            }
        }
    }

    /// Tiny deterministic PRNG for the fuzz test.
    struct Lcg(u64);
    impl Lcg {
        fn next(&mut self) -> u64 {
            self.0 = self.0.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
            self.0 >> 33
        }
        fn below(&mut self, n: u64) -> u64 {
            self.next() % n
        }
    }

    /// Play thousands of random tournaments and check the invariants that
    /// matter for money: chips are conserved, busted seats hold nothing, and
    /// every game ends with exactly one winner.
    #[test]
    fn fuzz_random_tournaments_conserve_chips() {
        let mut rng = Lcg(0xC0FFEE);
        for game in 0..400 {
            let players = 2 + (game % 5) as usize;
            let stacks: Vec<u64> = (0..players).map(|_| 200 + rng.below(800)).collect();
            let total: u64 = stacks.iter().sum();
            let mut t = table(&stacks);
            t.blind_increase_hands = 1 + (rng.below(4) as u16);
            let mut d = deck();
            let mut now = 0i64;
            for _hand in 0..500 {
                if t.status == TableStatus::Finished {
                    break;
                }
                begin_hand(&mut t).unwrap();
                let mut randomness = [0u8; 32];
                for b in randomness.iter_mut() {
                    *b = rng.below(256) as u8;
                }
                let dealt = deal_hand(&mut t, &mut d, &randomness, now);
                for _ in 0..200 {
                    assert_eq!(total_chips(&t), total, "chips not conserved in game {game}");
                    if !matches!(t.phase, Phase::Preflop | Phase::Flop | Phase::Turn | Phase::River) {
                        break;
                    }
                    now += 1;
                    let seat = t.turn;
                    let s = t.seats[seat as usize];
                    let action = match rng.below(10) {
                        0 => PlayerAction::Fold,
                        1 | 2 => PlayerAction::AllIn,
                        3 | 4 => {
                            let min_to = t.current_bet + t.min_raise.max(t.big_blind);
                            PlayerAction::Raise { to: min_to + rng.below(3) * t.big_blind }
                        }
                        5 => {
                            now += 100;
                            apply_timeout(&mut t, &mut d, now).unwrap();
                            continue;
                        }
                        _ => {
                            if s.street_bet == t.current_bet {
                                PlayerAction::Check
                            } else {
                                PlayerAction::Call
                            }
                        }
                    };
                    // Invalid raises are rejected and must leave state untouched.
                    let before = t.clone();
                    if apply_action(&mut t, &mut d, seat, action, now).is_err() {
                        assert_eq!(t.pot, before.pot);
                        apply_action(&mut t, &mut d, seat, PlayerAction::Call, now).unwrap();
                    }
                }
                if t.phase == Phase::Showdown {
                    let holes: Vec<(u8, [u8; 2])> =
                        dealt.iter().copied().filter(|(i, _)| t.seats[*i as usize].in_hand()).collect();
                    let mut seen = std::collections::HashSet::new();
                    for c in t.community.iter().chain(holes.iter().flat_map(|(_, c)| c.iter())) {
                        assert!(seen.insert(*c), "duplicate card {c} dealt");
                    }
                    resolve_showdown(&mut t, &holes, now).unwrap();
                }
                assert_eq!(t.phase, Phase::HandOver);
                assert_eq!(total_chips(&t), total, "chips not conserved at hand end, game {game}");
                for s in t.seats.iter() {
                    if s.status == SeatStatus::Busted {
                        assert_eq!(s.stack, 0, "busted seat holds chips");
                    }
                    assert_eq!(s.street_bet, 0);
                }
                now += 10;
            }
            assert_eq!(t.status, TableStatus::Finished, "game {game} never finished");
            let winners: Vec<_> = t.seats.iter().filter(|s| s.place == 1).collect();
            assert_eq!(winners.len(), 1);
            assert_eq!(winners[0].stack, total);
            let mut places: Vec<u8> = t.seats.iter().filter(|s| s.status != SeatStatus::Empty).map(|s| s.place).collect();
            places.sort();
            assert_eq!(places, (1..=players as u8).collect::<Vec<_>>());
        }
    }

    #[test]
    fn blinds_double_on_schedule() {
        let mut t = table(&[1000, 1000]);
        t.blind_increase_hands = 2;
        let mut d = deck();
        for _ in 0..2 {
            begin_hand(&mut t).unwrap();
            deal_hand(&mut t, &mut d, &[5; 32], 0);
            let s = t.turn;
            apply_action(&mut t, &mut d, s, PlayerAction::Fold, 1).unwrap();
        }
        begin_hand(&mut t).unwrap();
        assert_eq!((t.small_blind, t.big_blind), (20, 40));
    }

    #[test]
    fn cash_table_skips_away_players_and_never_ends() {
        let mut t = table(&[1000, 1000, 1000]);
        t.blind_increase_hands = 0; // cash
        let mut d = deck();
        // Seat 2 is away: not dealt in, posts no blind.
        t.seats[2].sitting_out = true;
        begin_hand(&mut t).unwrap();
        assert_eq!(t.seats[2].status, SeatStatus::Waiting);
        assert_eq!(t.seats[2].total_bet, 0);
        assert_ne!(t.sb_seat, 2);
        assert_ne!(t.bb_seat, 2);
        let mut holes = deal_hand(&mut t, &mut d, &[3; 32], 0);
        assert!(!t.seats[2].in_hand());
        // Shove and call until someone is out of chips: the table keeps going.
        for _ in 0..40 {
            if t.phase == Phase::HandOver {
                if t.dealable_count() < 2 {
                    break;
                }
                begin_hand(&mut t).unwrap();
                let seed = [t.hand_number as u8; 32];
                holes = deal_hand(&mut t, &mut d, &seed, 0);
            }
            while t.turn != NO_SEAT {
                let turn = t.turn;
                apply_action(&mut t, &mut d, turn, PlayerAction::AllIn, 0).unwrap();
            }
            if t.phase == Phase::Showdown {
                resolve_showdown(&mut t, &holes, 0).unwrap();
            }
        }
        assert_eq!(t.status, TableStatus::Playing, "a cash table never finishes on its own");
        assert!(t.seats.iter().all(|s| s.place == 0), "no places at a cash table");
        let total: u64 = t.seats.iter().map(|s| s.stack).sum::<u64>() + t.pot;
        assert_eq!(total, 3000, "chips are conserved");
        // Not enough players to deal: the hand doesn't start.
        assert!(t.dealable_count() < 2 || begin_hand(&mut t).is_ok());
    }
}
