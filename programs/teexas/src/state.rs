use anchor_lang::prelude::*;

pub const TABLE_SEED: &[u8] = b"table";
pub const DECK_SEED: &[u8] = b"deck";
pub const HAND_SEED: &[u8] = b"hand";
pub const VAULT_SEED: &[u8] = b"vault";

pub const MAX_SEATS: usize = 6;
pub const NO_CARD: u8 = 255;
pub const NO_SEAT: u8 = 255;

/// Consecutive timeouts before a player is marked as sitting out (auto-fold).
pub const SIT_OUT_AFTER_TIMEOUTS: u8 = 2;
/// Seconds the result of a hand stays on screen before the next one can start.
pub const HAND_OVER_DELAY_FOLD: i64 = 2;
pub const HAND_OVER_DELAY_SHOWDOWN: i64 = 5;
/// Seconds before a shuffle whose VRF callback never arrived may be retried.
pub const VRF_RETRY_AFTER: i64 = 10;

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum TableStatus {
    /// Seats are open on the base layer; buy-ins sit in the vault.
    Lobby,
    /// Game running inside the Private Ephemeral Rollup.
    Playing,
    /// One player holds every chip; waiting to settle on the base layer.
    Finished,
    /// Prize pool paid out.
    Settled,
    /// Cancelled from the lobby; everyone refunded.
    Cancelled,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum Phase {
    /// Waiting for the first hand.
    Idle,
    /// Blinds posted, VRF randomness requested, waiting for the deal.
    Shuffling,
    Preflop,
    Flop,
    Turn,
    River,
    /// Betting is closed; `showdown` must be called to award the pot.
    Showdown,
    /// Pot awarded; the next hand may start at `next_hand_at`.
    HandOver,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum SeatStatus {
    Empty,
    /// In the current hand and able to act.
    Active,
    Folded,
    AllIn,
    /// Seated but not dealt into the current hand (between hands).
    Waiting,
    /// Out of chips; `place` records the finishing position.
    Busted,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum ActionKind {
    None,
    Fold,
    Check,
    Call,
    Bet,
    Raise,
    AllIn,
    SmallBlind,
    BigBlind,
    Timeout,
}

/// What a player wants to do on their turn.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub enum PlayerAction {
    Fold,
    Check,
    Call,
    /// Bet or raise so the player's total bet this street equals `to`.
    Raise { to: u64 },
    AllIn,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub struct Seat {
    pub player: Pubkey,
    /// Burner key allowed to act for `player` at this table (no wallet popups).
    pub session_key: Pubkey,
    pub stack: u64,
    /// Chips committed on the current street.
    pub street_bet: u64,
    /// Chips committed over the whole hand (drives side pots).
    pub total_bet: u64,
    pub status: SeatStatus,
    /// Has acted since the last full bet/raise on this street.
    pub acted: bool,
    pub sitting_out: bool,
    pub timeouts: u8,
    /// Finishing position once busted (1 = winner). 0 = still alive.
    pub place: u8,
    /// Hole cards were revealed at the last showdown.
    pub revealed: bool,
    /// The hand account's ephemeral permission exists on the ER.
    pub permission_ready: bool,
    /// Chips won in the last completed hand (for the UI).
    pub last_won: u64,
    /// Hand score at the last showdown (0 when not shown).
    pub last_score: u32,
}

impl Default for Seat {
    fn default() -> Self {
        Seat {
            player: Pubkey::default(),
            session_key: Pubkey::default(),
            stack: 0,
            street_bet: 0,
            total_bet: 0,
            status: SeatStatus::Empty,
            acted: false,
            sitting_out: false,
            timeouts: 0,
            place: 0,
            revealed: false,
            permission_ready: false,
            last_won: 0,
            last_score: 0,
        }
    }
}

impl Seat {
    pub fn is_empty(&self) -> bool {
        self.status == SeatStatus::Empty
    }
    /// Seated and still holding chips (or in the hand).
    pub fn is_alive(&self) -> bool {
        !matches!(self.status, SeatStatus::Empty | SeatStatus::Busted)
    }
    /// Dealt into the current hand and not folded.
    pub fn in_hand(&self) -> bool {
        matches!(self.status, SeatStatus::Active | SeatStatus::AllIn)
    }
    pub fn can_act(&self) -> bool {
        self.status == SeatStatus::Active
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub struct LastAction {
    pub seat: u8,
    pub kind: ActionKind,
    pub amount: u64,
}

#[account]
#[derive(InitSpace)]
pub struct Table {
    pub table_id: u64,
    pub creator: Pubkey,
    /// Lamports each player pays into the vault.
    pub buy_in: u64,
    pub starting_stack: u64,
    pub small_blind: u64,
    pub big_blind: u64,
    /// Blinds double every N hands (0 = fixed blinds).
    pub blind_increase_hands: u16,
    /// Seconds a player has to act.
    pub turn_time: u16,
    /// Protocol fee taken from the prize pool, in basis points.
    pub rake_bps: u16,
    pub max_players: u8,
    pub seated: u8,
    pub status: TableStatus,
    pub phase: Phase,
    pub hand_number: u32,
    pub dealer: u8,
    pub sb_seat: u8,
    pub bb_seat: u8,
    /// Seat whose turn it is (NO_SEAT when nobody can act).
    pub turn: u8,
    /// Highest street bet that must be matched.
    pub current_bet: u64,
    /// Minimum raise increment.
    pub min_raise: u64,
    /// Total chips in the middle, including the current street.
    pub pot: u64,
    pub community: [u8; 5],
    pub action_deadline: i64,
    pub next_hand_at: i64,
    /// Bumped on every state change so clients can order updates.
    pub seq: u32,
    pub vrf_nonce: u8,
    /// How many player salts were stirred into the private entropy pool this
    /// hand (public count only; the pool itself never leaves the TEE).
    pub entropy_stirs: u32,
    pub deck_permission_ready: bool,
    pub paid: bool,
    pub bump: u8,
    pub last_action: LastAction,
    pub seats: [Seat; MAX_SEATS],
}

impl Table {
    pub fn alive_count(&self) -> usize {
        self.seats.iter().filter(|s| s.is_alive()).count()
    }
    pub fn in_hand_count(&self) -> usize {
        self.seats.iter().filter(|s| s.in_hand()).count()
    }
    pub fn can_act_count(&self) -> usize {
        self.seats.iter().filter(|s| s.can_act()).count()
    }
    /// The seat that finished in `place` (1-based), if any.
    pub fn seat_with_place(&self, place: u8) -> Option<usize> {
        self.seats.iter().position(|s| s.place == place && s.status != SeatStatus::Empty)
    }
}

/// The shuffled deck. Its ephemeral permission is private with NO members, so
/// not even the players or the table creator can read it — only the program,
/// running inside the TEE, ever sees the card order.
#[account]
#[derive(InitSpace)]
pub struct Deck {
    pub table_id: u64,
    pub hand_number: u32,
    pub cards: [u8; 52],
    /// Index of the next card to deal.
    pub next: u8,
    /// Secret entropy pool, stirred by every player action. Mixed with the
    /// VRF output so that neither the oracle nor any player can predict a deal.
    pub entropy: [u8; 32],
    pub bump: u8,
}

/// A player's hole cards. Private to the player and their session key until a
/// showdown reveals them; folded hands are never revealed.
#[account]
#[derive(InitSpace)]
pub struct PlayerHand {
    pub table_id: u64,
    pub player: Pubkey,
    pub hand_number: u32,
    pub cards: [u8; 2],
    pub bump: u8,
}
