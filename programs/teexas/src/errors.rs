use anchor_lang::prelude::*;

#[error_code]
pub enum PokerError {
    #[msg("Table needs between 2 and 6 seats.")]
    BadSeatCount,
    #[msg("Invalid table parameters.")]
    BadParams,
    #[msg("Table is not in the lobby.")]
    NotInLobby,
    #[msg("Table is full.")]
    TableFull,
    #[msg("Already seated at this table.")]
    AlreadySeated,
    #[msg("Not seated at this table.")]
    NotSeated,
    #[msg("Need at least two players.")]
    NotEnoughPlayers,
    #[msg("Only the creator can start before the table is full.")]
    NotCreator,
    #[msg("Game is not running.")]
    NotPlaying,
    #[msg("A hand is already in progress.")]
    HandInProgress,
    #[msg("Too early to start the next hand.")]
    TooEarly,
    #[msg("Not your turn.")]
    NotYourTurn,
    #[msg("No betting round in progress.")]
    NotBetting,
    #[msg("This seat cannot act.")]
    CannotAct,
    #[msg("Cannot check facing a bet.")]
    CannotCheck,
    #[msg("Raise is below the minimum.")]
    RaiseTooSmall,
    #[msg("Not enough chips.")]
    InsufficientChips,
    #[msg("The player still has time to act.")]
    NotTimedOut,
    #[msg("Not at showdown.")]
    NotShowdown,
    #[msg("Missing a hand account for a player in the hand.")]
    MissingHand,
    #[msg("Account does not match the expected PDA.")]
    WrongAccount,
    #[msg("Signer is neither the player nor their session key.")]
    Unauthorized,
    #[msg("Randomness callback does not match the pending shuffle.")]
    StaleRandomness,
    #[msg("Not waiting for randomness.")]
    NotShuffling,
    #[msg("Game is not finished.")]
    NotFinished,
    #[msg("Prizes already paid.")]
    AlreadyPaid,
    #[msg("Table must be back on the base layer to settle.")]
    StillDelegated,
    #[msg("Arithmetic overflow.")]
    MathOverflow,
    #[msg("Cards can only be shown once the hand is over.")]
    CannotShow,
    #[msg("Unknown reaction.")]
    BadEmote,
    #[msg("Tables can only be delegated to the TEE validator.")]
    WrongValidator,
    #[msg("Every human player's record must be passed to settle.")]
    MissingStats,
    #[msg("There is nothing left to hunt for this hand.")]
    NoRabbit,
    #[msg("Names are 3 to 16 letters, digits, spaces, '-' or '_'.")]
    BadName,
    #[msg("Only cash tables allow this.")]
    NotCash,
    #[msg("Buy in for 10 to 1,000 big blinds.")]
    BadBuyIn,
    #[msg("This buy-in has already been used.")]
    TicketUsed,
}
