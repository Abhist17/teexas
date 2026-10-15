/**
 * Teexas client SDK — shared by the integration tests, the web app and the bots.
 *
 * Two connections are in play:
 *  - base: Solana (lobby, delegation, settlement)
 *  - tee:  the Private Ephemeral Rollup (gameplay). Reads of private accounts
 *          need an auth token bound to a key that is a member of the account's
 *          permission.
 */
import { AnchorProvider, BN, Program, type Idl } from "@coral-xyz/anchor";
import {
  ComputeBudgetProgram,
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  SYSVAR_SLOT_HASHES_PUBKEY,
  Transaction,
  TransactionInstruction,
  type AccountMeta,
} from "@solana/web3.js";
import {
  delegationMetadataPdaFromDelegatedAccount,
  delegationRecordPdaFromDelegatedAccount,
  delegateBufferPdaFromDelegatedAccountAndOwnerProgram,
  getAuthToken,
  permissionPdaFromAccount,
} from "@magicblock-labs/ephemeral-rollups-sdk";
import nacl from "tweetnacl";
import { utils } from "@coral-xyz/anchor";

const bs58Encode = (b: Uint8Array) => utils.bytes.bs58.encode(b);
import idlJson from "./idl/teexas.json";
import type { Teexas } from "./idl/teexas";

export const IDL = idlJson as Idl;
export const PROGRAM_ID = new PublicKey((idlJson as { address: string }).address);
export type TeexasProgram = Program<Teexas>;

export const DELEGATION_PROGRAM_ID = new PublicKey("DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh");
export const PERMISSION_PROGRAM_ID = new PublicKey("ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1");
export const MAGIC_PROGRAM_ID = new PublicKey("Magic11111111111111111111111111111111111111");
export const MAGIC_CONTEXT_ID = new PublicKey("MagicContext1111111111111111111111111111111");
export const EPHEMERAL_VAULT_ID = new PublicKey("MagicVau1t999999999999999999999999999999999");
export const VRF_PROGRAM_ID = new PublicKey("Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz");
export const TREASURY = new PublicKey("4u8ckM2U1GBpizKKDVdnb6wfGtenUECDZCbcLMiBHpFc");

export type Network = "localnet" | "devnet" | "mainnet";

export const NETWORKS: Record<
  Network,
  { base: string; tee: string; teeWs: string; validator: PublicKey; vrfQueue: PublicKey }
> = {
  localnet: {
    base: "http://localhost:8899",
    tee: "http://localhost:6699",
    teeWs: "ws://localhost:6700",
    validator: new PublicKey("mAGicPQYBMvcYveUZA5F5UNNwyHvfYh5xkLS2Fr1mev"),
    vrfQueue: new PublicKey("Sc9MJUngNbQXSXGP3F67KvKwVnhaYn6kcioxXNVowYT"),
  },
  devnet: {
    base: "https://rpc.magicblock.app/devnet",
    tee: "https://devnet-tee.magicblock.app",
    teeWs: "wss://devnet-tee.magicblock.app",
    validator: new PublicKey("MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo"),
    vrfQueue: new PublicKey("5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc"),
  },
  // Same TEE validator identity and VRF queue addresses as devnet (per MagicBlock docs).
  mainnet: {
    base: "https://rpc.magicblock.app/mainnet",
    tee: "https://mainnet-tee.magicblock.app",
    teeWs: "wss://mainnet-tee.magicblock.app",
    validator: new PublicKey("MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo"),
    vrfQueue: new PublicKey("5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc"),
  },
};

export const NO_CARD = 255;
export const NO_SEAT = 255;
export const MAX_SEATS = 6;

// ---------------------------------------------------------------------------
// PDAs
// ---------------------------------------------------------------------------

const u64 = (n: BN | number | bigint) => new BN(n.toString()).toArrayLike(Buffer, "le", 8);

export const tablePda = (tableId: BN) =>
  PublicKey.findProgramAddressSync([Buffer.from("table"), u64(tableId)], PROGRAM_ID)[0];
export const deckPda = (tableId: BN) =>
  PublicKey.findProgramAddressSync([Buffer.from("deck"), u64(tableId)], PROGRAM_ID)[0];
export const handPda = (tableId: BN, player: PublicKey) =>
  PublicKey.findProgramAddressSync(
    [Buffer.from("hand"), u64(tableId), player.toBuffer()],
    PROGRAM_ID,
  )[0];
export const ticketPda = (tableId: BN, player: PublicKey) =>
  PublicKey.findProgramAddressSync(
    [Buffer.from("ticket"), u64(tableId), player.toBuffer()],
    PROGRAM_ID,
  )[0];
export const vaultPda = (tableId: BN) =>
  PublicKey.findProgramAddressSync([Buffer.from("vault"), u64(tableId)], PROGRAM_ID)[0];
export const playerStatsPda = (player: PublicKey) =>
  PublicKey.findProgramAddressSync([Buffer.from("player"), player.toBuffer()], PROGRAM_ID)[0];
export const profilePda = (player: PublicKey) =>
  PublicKey.findProgramAddressSync([Buffer.from("profile"), player.toBuffer()], PROGRAM_ID)[0];
export const globalStatsPda = () => PublicKey.findProgramAddressSync([Buffer.from("stats")], PROGRAM_ID)[0];
export const vrfIdentityPda = () =>
  PublicKey.findProgramAddressSync([Buffer.from("identity")], PROGRAM_ID)[0];

// ---------------------------------------------------------------------------
// Decoded state (mirrors programs/teexas/src/state.rs)
// ---------------------------------------------------------------------------

type Enum<K extends string> = { [P in K]?: Record<string, never> };
export type TableStatus = "lobby" | "playing" | "finished" | "settled" | "cancelled";
export type Phase =
  | "idle"
  | "shuffling"
  | "preflop"
  | "flop"
  | "turn"
  | "river"
  | "showdown"
  | "handOver";
export type SeatStatus = "empty" | "active" | "folded" | "allIn" | "waiting" | "busted";
export type ActionKind =
  | "none"
  | "fold"
  | "check"
  | "call"
  | "bet"
  | "raise"
  | "allIn"
  | "smallBlind"
  | "bigBlind"
  | "timeout";

export const variant = <K extends string>(e: Enum<K> | Record<string, unknown>): K =>
  Object.keys(e)[0] as K;

export interface SeatState {
  index: number;
  player: PublicKey;
  sessionKey: PublicKey;
  stack: number;
  streetBet: number;
  totalBet: number;
  status: SeatStatus;
  acted: boolean;
  sittingOut: boolean;
  timeouts: number;
  place: number;
  revealed: boolean;
  lastWon: number;
  lastScore: number;
  /** The player chose to show this hand after it ended. */
  shown: boolean;
  emote: number;
  emoteCount: number;
}

/** Table reactions, indexed by the on-chain `emote` code (0..8). */
export const EMOTES = ["👏", "😂", "😱", "🤔", "😤", "🫡", "🔥", "🃏"] as const;
/** Quick-chat phrases: emote codes CHAT_BASE + i. */
export const CHAT_BASE = 8;
export const CHATS = ["Nice hand!", "Good luck", "Well played", "You got lucky", "Ship it!", "Too rich for me", "Bluff?", "GG"] as const;
/** Items thrown at another seat: emote code THROW_BASE + item * 8 + target seat. */
export const THROW_BASE = 64;
export const THROWS = ["🍅", "🍺", "🌹", "💣", "👑"] as const;

/** What an emote code means. */
export function decodeEmote(code: number):
  | { kind: "emoji"; text: string }
  | { kind: "chat"; text: string }
  | { kind: "throw"; text: string; target: number }
  | null {
  if (code < EMOTES.length) return { kind: "emoji", text: EMOTES[code] };
  if (code >= CHAT_BASE && code < CHAT_BASE + CHATS.length) return { kind: "chat", text: CHATS[code - CHAT_BASE] };
  if (code >= THROW_BASE && code < THROW_BASE + THROWS.length * 8) {
    const item = Math.floor((code - THROW_BASE) / 8);
    return { kind: "throw", text: THROWS[item], target: (code - THROW_BASE) % 8 };
  }
  return null;
}
export const chatCode = (i: number) => CHAT_BASE + i;
export const throwCode = (item: number, target: number) => THROW_BASE + item * 8 + target;

/** Rabbit-hunt cards carry this bit in `community` (never part of the real board). */
export const RABBIT_BIT = 0x80;
export const isRabbit = (c: number) => c !== NO_CARD && (c & RABBIT_BIT) !== 0;
/** The real board: dealt cards only. */
export const realBoard = (community: number[]) => community.filter((c) => c !== NO_CARD && !isRabbit(c));

export interface PlayerStatsState {
  address: PublicKey;
  player: PublicKey;
  games: number;
  wins: number;
  cashes: number;
  practiceGames: number;
  practiceWins: number;
  hands: number;
  wonLamports: number;
  buyInLamports: number;
  bestPlace: number;
  lastPlayed: number;
}

export interface GlobalStatsState {
  tablesCreated: number;
  gamesSettled: number;
  rankedGames: number;
  handsDealt: number;
  seatsFilled: number;
  prizePaid: number;
  feesPaid: number;
}

export interface TableState {
  address: PublicKey;
  tableId: BN;
  creator: PublicKey;
  buyIn: number;
  startingStack: number;
  smallBlind: number;
  bigBlind: number;
  blindIncreaseHands: number;
  turnTime: number;
  rakeBps: number;
  maxPlayers: number;
  seated: number;
  status: TableStatus;
  phase: Phase;
  handNumber: number;
  dealer: number;
  sbSeat: number;
  bbSeat: number;
  turn: number;
  currentBet: number;
  minRaise: number;
  pot: number;
  /** The real board. Rabbit-hunt cards are never here (see `rabbit`). */
  community: number[];
  /** Cards that would have come after an early end (rabbit hunt), slot by slot; NO_CARD elsewhere. */
  rabbit: number[];
  actionDeadline: number;
  nextHandAt: number;
  seq: number;
  entropyStirs: number;
  paid: boolean;
  lastAction: { seat: number; kind: ActionKind; amount: number };
  seats: SeatState[];
}

const num = (b: BN | number) => (typeof b === "number" ? b : b.toNumber());

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toTableState(address: PublicKey, raw: any): TableState {
  return {
    address,
    tableId: raw.tableId,
    creator: raw.creator,
    buyIn: num(raw.buyIn),
    startingStack: num(raw.startingStack),
    smallBlind: num(raw.smallBlind),
    bigBlind: num(raw.bigBlind),
    blindIncreaseHands: raw.blindIncreaseHands,
    turnTime: raw.turnTime,
    rakeBps: raw.rakeBps,
    maxPlayers: raw.maxPlayers,
    seated: raw.seated,
    status: variant<TableStatus>(raw.status),
    phase: variant<Phase>(raw.phase),
    handNumber: raw.handNumber,
    dealer: raw.dealer,
    sbSeat: raw.sbSeat,
    bbSeat: raw.bbSeat,
    turn: raw.turn,
    currentBet: num(raw.currentBet),
    minRaise: num(raw.minRaise),
    pot: num(raw.pot),
    community: Array.from(raw.community as number[]).map((c) => (isRabbit(c) ? NO_CARD : c)),
    rabbit: Array.from(raw.community as number[]).map((c) => (isRabbit(c) ? c & ~RABBIT_BIT : NO_CARD)),
    actionDeadline: num(raw.actionDeadline),
    nextHandAt: num(raw.nextHandAt),
    seq: raw.seq,
    entropyStirs: raw.entropyStirs,
    paid: raw.paid,
    lastAction: {
      seat: raw.lastAction.seat,
      kind: variant<ActionKind>(raw.lastAction.kind),
      amount: num(raw.lastAction.amount),
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    seats: (raw.seats as any[]).map((s, index) => ({
      index,
      player: s.player,
      sessionKey: s.sessionKey,
      stack: num(s.stack),
      streetBet: num(s.streetBet),
      totalBet: num(s.totalBet),
      status: variant<SeatStatus>(s.status),
      acted: s.acted,
      sittingOut: s.sittingOut,
      timeouts: s.timeouts,
      place: s.place,
      revealed: s.revealed,
      lastWon: num(s.lastWon),
      lastScore: s.lastScore,
      shown: s.shown,
      emote: s.emote,
      emoteCount: s.emoteCount,
    })),
  };
}

// ---------------------------------------------------------------------------
// Daily free-roll: one free six-seat Sit & Go a day, at a fixed time.
// Its table id is derived from the date, so everyone finds the same table and
// the results stay on-chain as a history (free-roll tables are never closed).
// ---------------------------------------------------------------------------

export const FREEROLL_BASE = 9_000_000_000_000;
/** Start time, UTC (15:30 UTC = 9:00 PM in India). */
export const FREEROLL_UTC = { hour: 15, minute: 30 };
export const FREEROLL_PARAMS = { buyIn: 0, startingStack: 1500, smallBlind: 10, blindIncreaseHands: 5, turnTime: 30, maxPlayers: 6 };
/** Points by finishing place, for the free-roll standings. */
export const FREEROLL_POINTS = [0, 10, 6, 4, 3, 2, 1];

export const isFreeroll = (tableId: BN | number | string) => {
  const n = Number(tableId.toString());
  return n > FREEROLL_BASE && n < FREEROLL_BASE + 100_000_000;
};
/** The free-roll of a UTC calendar day. */
export function freerollOfDay(day: Date, utc = FREEROLL_UTC) {
  const y = day.getUTCFullYear();
  const m = day.getUTCMonth();
  const d = day.getUTCDate();
  return {
    tableId: new BN(FREEROLL_BASE + y * 10_000 + (m + 1) * 100 + d),
    startsAt: Date.UTC(y, m, d, utc.hour, utc.minute),
  };
}
/** Today's free-roll until three hours after its start, then tomorrow's. */
export function currentFreeroll(now = Date.now(), utc = FREEROLL_UTC) {
  const today = freerollOfDay(new Date(now), utc);
  return now < today.startsAt + 3 * 3600_000 ? today : freerollOfDay(new Date(now + 24 * 3600_000), utc);
}
/** When a free-roll table starts (from its id). */
export function freerollStartsAt(tableId: BN | number | string, utc = FREEROLL_UTC) {
  const n = Number(tableId.toString()) - FREEROLL_BASE;
  const y = Math.floor(n / 10_000);
  const m = Math.floor((n % 10_000) / 100) - 1;
  const d = n % 100;
  return Date.UTC(y, m, d, utc.hour, utc.minute);
}

/** Cash tables: fixed blinds, no places; players buy in, sit and leave whenever they like. */
export const isCash = (t: Pick<TableState, "blindIncreaseHands">) => t.blindIncreaseHands === 0;
/** Lamports one chip is worth at a cash table (0 at a free table). */
export const chipValue = (t: Pick<TableState, "blindIncreaseHands" | "buyIn">) => (isCash(t) ? t.buyIn : 0);
/** Cash-table buy-in range, in big blinds. */
export const CASH_MIN_BB = 10;
export const CASH_MAX_BB = 1000;

/** One cash-table buy-in, from deposit to cash-out (mirrors `Ticket`). */
export interface TicketState {
  address: PublicKey;
  tableId: BN;
  player: PublicKey;
  sessionKey: PublicKey;
  chipsIn: number;
  chipValue: number;
  chipsOut: number;
  seated: boolean;
  done: boolean;
}

export const isAlive = (s: SeatState) => s.status !== "empty" && s.status !== "busted";
/** Seats the next hand deals in: at a cash table, away or broke players sit it out. */
export const dealable = (t: TableState, s: SeatState) => isAlive(s) && !(isCash(t) && (s.sittingOut || s.stack === 0));
export const dealableCount = (t: TableState) => t.seats.filter((s) => dealable(t, s)).length;
export const inHand = (s: SeatState) => s.status === "active" || s.status === "allIn";
export const isBetting = (p: Phase) =>
  p === "preflop" || p === "flop" || p === "turn" || p === "river";

// ---------------------------------------------------------------------------
// Cards
// ---------------------------------------------------------------------------

export const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K", "A"];
export const SUITS = ["c", "d", "h", "s"] as const;
export const cardRank = (c: number) => c % 13;
export const cardSuit = (c: number) => SUITS[Math.floor(c / 13)];
export const cardCode = (c: number) => (c === NO_CARD ? "??" : RANKS[c % 13] + cardSuit(c));

export const HAND_NAMES = [
  "High card",
  "Pair",
  "Two pair",
  "Three of a kind",
  "Straight",
  "Flush",
  "Full house",
  "Four of a kind",
  "Straight flush",
];
export const handName = (score: number) => HAND_NAMES[score >>> 20] ?? "";

// ---------------------------------------------------------------------------
// TEE access
// ---------------------------------------------------------------------------

export type Signer = { publicKey: PublicKey; signMessage: (m: Uint8Array) => Promise<Uint8Array> };

export const keypairSigner = (kp: Keypair): Signer => ({
  publicKey: kp.publicKey,
  signMessage: async (m) => nacl.sign.detached(m, kp.secretKey),
});

/** Connection to the TEE endpoint, authenticated as `signer`. */
export async function teeConnection(network: Network, signer: Signer) {
  const { tee, teeWs } = NETWORKS[network];
  const { token, expiresAt } = await getAuthToken(tee, signer.publicKey, signer.signMessage);
  const connection = new Connection(`${tee}?token=${token}`, {
    wsEndpoint: `${teeWs}?token=${token}`,
    commitment: "confirmed",
  });
  return { connection, token, expiresAt };
}

// ---------------------------------------------------------------------------
// Instructions
// ---------------------------------------------------------------------------

export interface TableParams {
  buyIn: BN;
  startingStack: BN;
  smallBlind: BN;
  blindIncreaseHands: number;
  turnTime: number;
  maxPlayers: number;
}

export type PlayerAction =
  | { fold: Record<string, never> }
  | { check: Record<string, never> }
  | { call: Record<string, never> }
  | { raise: { to: BN } }
  | { allIn: Record<string, never> };

export const Actions = {
  fold: (): PlayerAction => ({ fold: {} }),
  check: (): PlayerAction => ({ check: {} }),
  call: (): PlayerAction => ({ call: {} }),
  raise: (to: number | BN): PlayerAction => ({ raise: { to: new BN(to.toString()) } }),
  allIn: (): PlayerAction => ({ allIn: {} }),
};

export const randomSalt = () => Array.from(nacl.randomBytes(32));

export function makeProgram(connection: Connection, wallet: AnchorProvider["wallet"]) {
  const provider = new AnchorProvider(connection, wallet, { commitment: "confirmed" });
  return new Program<Teexas>(IDL as Teexas, provider);
}

/** Read-only program for decoding accounts and building instructions. */
export function readonlyProgram(connection: Connection) {
  const wallet = {
    publicKey: PublicKey.default,
    signTransaction: async <T,>(t: T) => t,
    signAllTransactions: async <T,>(t: T[]) => t,
  };
  return makeProgram(connection, wallet as unknown as AnchorProvider["wallet"]);
}

export class TeexasClient {
  constructor(
    readonly program: TeexasProgram,
    readonly network: Network,
  ) {}

  get net() {
    return NETWORKS[this.network];
  }

  decodeTable(address: PublicKey, data: Buffer): TableState {
    return toTableState(address, this.program.coder.accounts.decode("table", data));
  }

  decodeHand(data: Buffer): { handNumber: number; cards: number[]; player: PublicKey } {
    const h = this.program.coder.accounts.decode("playerHand", data);
    return { handNumber: h.handNumber, cards: Array.from(h.cards as number[]), player: h.player };
  }

  /** Every Table account the given connection serves (base: lobby/settled, TEE: live games). */
  async listTables(connection: Connection): Promise<TableState[]> {
    const disc = (idlJson as { accounts: { name: string; discriminator: number[] }[] }).accounts.find(
      (a) => a.name === "Table",
    )!.discriminator;
    const accounts = await connection.getProgramAccounts(PROGRAM_ID, {
      commitment: "confirmed",
      filters: [{ memcmp: { offset: 0, bytes: bs58Encode(Uint8Array.from(disc)) } }],
    });
    const out: TableState[] = [];
    for (const { pubkey, account } of accounts) {
      try {
        out.push(this.decodeTable(pubkey, account.data));
      } catch {
        /* skip accounts from older layouts */
      }
    }
    return out;
  }

  /** Cash-table tickets on the given connection (on Solana: buy-ins not yet seated, or left and unpaid). */
  async listTickets(connection: Connection): Promise<(TicketState & { owner: PublicKey })[]> {
    const disc = (idlJson as { accounts: { name: string; discriminator: number[] }[] }).accounts.find(
      (a) => a.name === "Ticket",
    )!.discriminator;
    const accounts = await connection.getProgramAccounts(PROGRAM_ID, {
      commitment: "confirmed",
      filters: [{ memcmp: { offset: 0, bytes: bs58Encode(Uint8Array.from(disc)) } }],
    });
    return accounts.map(({ pubkey, account }) => ({ ...this.decodeTicket(pubkey, account.data), owner: account.owner }));
  }

  /** Every registered player's lifetime record (base layer). */
  async listPlayerStats(connection: Connection): Promise<PlayerStatsState[]> {
    const disc = (idlJson as { accounts: { name: string; discriminator: number[] }[] }).accounts.find(
      (a) => a.name === "PlayerStats",
    )!.discriminator;
    const accounts = await connection.getProgramAccounts(PROGRAM_ID, {
      commitment: "confirmed",
      filters: [{ memcmp: { offset: 0, bytes: bs58Encode(Uint8Array.from(disc)) } }],
    });
    return accounts.map(({ pubkey, account }) => {
      const r = this.program.coder.accounts.decode("playerStats", account.data);
      return {
        address: pubkey,
        player: r.player,
        games: r.games,
        wins: r.wins,
        cashes: r.cashes,
        practiceGames: r.practiceGames,
        practiceWins: r.practiceWins,
        hands: r.hands,
        wonLamports: num(r.wonLamports),
        buyInLamports: num(r.buyInLamports),
        bestPlace: r.bestPlace,
        lastPlayed: num(r.lastPlayed),
      };
    });
  }

  async fetchGlobalStats(connection: Connection): Promise<GlobalStatsState | null> {
    const info = await connection.getAccountInfo(globalStatsPda(), "confirmed");
    if (!info) return null;
    const r = this.program.coder.accounts.decode("globalStats", info.data);
    return {
      tablesCreated: num(r.tablesCreated),
      gamesSettled: num(r.gamesSettled),
      rankedGames: num(r.rankedGames),
      handsDealt: num(r.handsDealt),
      seatsFilled: num(r.seatsFilled),
      prizePaid: num(r.prizePaid),
      feesPaid: num(r.feesPaid),
    };
  }

  /** Chosen names for `players`, keyed by wallet (base58); missing ones are absent. */
  /** Every chosen name (Profile accounts): for finding a player by name. */
  async listProfiles(connection: Connection): Promise<{ player: PublicKey; name: string }[]> {
    const disc = (idlJson as { accounts: { name: string; discriminator: number[] }[] }).accounts.find(
      (a) => a.name === "Profile",
    )!.discriminator;
    const accounts = await connection.getProgramAccounts(PROGRAM_ID, {
      commitment: "confirmed",
      filters: [{ memcmp: { offset: 0, bytes: bs58Encode(Uint8Array.from(disc)) } }],
    });
    const out: { player: PublicKey; name: string }[] = [];
    for (const { account } of accounts) {
      try {
        const p = this.program.coder.accounts.decode("profile", account.data);
        out.push({ player: p.player, name: Buffer.from((p.name as number[]).slice(0, p.nameLen)).toString("utf8") });
      } catch {
        /* skip */
      }
    }
    return out;
  }

  async fetchNames(connection: Connection, players: PublicKey[]): Promise<Record<string, string>> {
    const out: Record<string, string> = {};
    if (!players.length) return out;
    const infos = await connection.getMultipleAccountsInfo(players.map(profilePda), "confirmed");
    infos.forEach((info, i) => {
      if (!info) return;
      try {
        const p = this.program.coder.accounts.decode("profile", info.data);
        out[players[i].toBase58()] = Buffer.from((p.name as number[]).slice(0, p.nameLen)).toString("utf8");
      } catch {
        /* not a profile */
      }
    });
    return out;
  }

  decodeTicket(address: PublicKey, data: Buffer): TicketState {
    const r = this.program.coder.accounts.decode("ticket", data);
    return {
      address,
      tableId: r.tableId,
      player: r.player,
      sessionKey: r.sessionKey,
      chipsIn: num(r.chipsIn),
      chipValue: num(r.chipValue),
      chipsOut: num(r.chipsOut),
      seated: r.seated,
      done: r.done,
    };
  }

  /** A player's ticket at a table, wherever it lives (`owner` says which layer). */
  async fetchTicket(connection: Connection, tableId: BN, player: PublicKey) {
    const address = ticketPda(tableId, player);
    const info = await connection.getAccountInfo(address, "confirmed");
    if (!info) return null;
    return { ...this.decodeTicket(address, info.data), owner: info.owner };
  }

  async fetchTable(connection: Connection, tableId: BN): Promise<TableState | null> {
    const address = tablePda(tableId);
    const info = await connection.getAccountInfo(address, "confirmed");
    if (!info) return null;
    return this.decodeTable(address, info.data);
  }

  // ---- base layer -------------------------------------------------------

  createTableIx(creator: PublicKey, tableId: BN, params: TableParams) {
    return this.program.methods
      .createTable(tableId, params)
      .accountsPartial({
        creator,
        table: tablePda(tableId),
        deck: deckPda(tableId),
        stats: globalStatsPda(),
        vault: vaultPda(tableId),
        systemProgram: SystemProgram.programId,
      })
      .instruction();
  }

  /** Cash table: pay `chips` × chip value into the vault and get a ticket and a hand. */
  buyInIx(player: PublicKey, tableId: BN, chips: number, sessionKey: PublicKey) {
    return this.program.methods
      .buyIn(tableId, new BN(chips), sessionKey)
      .accountsPartial({
        player,
        table: tablePda(tableId),
        hand: handPda(tableId, player),
        ticket: ticketPda(tableId, player),
        vault: vaultPda(tableId),
        systemProgram: SystemProgram.programId,
      })
      .instruction();
  }

  /** Cash table: delegate a buy-in's hand and ticket to the TEE (player or session signs). */
  async delegateTicketIxs(payer: PublicKey, tableId: BN, player: PublicKey) {
    return [
      await this.delegateIx(payer, tableId, { hand: { tableId, player } }, this.net.validator, [ticketPda(tableId, player)]),
      await this.delegateIx(payer, tableId, { ticket: { tableId, player } }),
    ];
  }

  /** Pay a ticket's chips and close it; before delegation, the player's refund. */
  cashOutIx(payer: PublicKey, tableId: BN, player: PublicKey) {
    return this.program.methods
      .cashOut()
      .accountsPartial({
        payer,
        player,
        ticket: ticketPda(tableId, player),
        hand: handPda(tableId, player),
        vault: vaultPda(tableId),
        systemProgram: SystemProgram.programId,
      })
      .instruction();
  }

  /** Open the wallet's lifetime record (idempotent); send it with a human's join. */
  registerPlayerIx(player: PublicKey) {
    return this.program.methods
      .registerPlayer()
      .accountsPartial({ player, stats: playerStatsPda(player), systemProgram: SystemProgram.programId })
      .instruction();
  }

  joinTableIx(player: PublicKey, tableId: BN, sessionKey: PublicKey) {
    return this.program.methods
      .joinTable(sessionKey, randomSalt())
      .accountsPartial({
        player,
        table: tablePda(tableId),
        deck: deckPda(tableId),
        hand: handPda(tableId, player),
        vault: vaultPda(tableId),
        systemProgram: SystemProgram.programId,
      })
      .instruction();
  }

  leaveTableIx(player: PublicKey, tableId: BN) {
    return this.program.methods
      .leaveTable()
      .accountsPartial({
        player,
        table: tablePda(tableId),
        hand: handPda(tableId, player),
        vault: vaultPda(tableId),
        systemProgram: SystemProgram.programId,
      })
      .instruction();
  }

  startGameIx(signer: PublicKey, tableId: BN) {
    return this.program.methods
      .startGame()
      .accountsPartial({ signer, table: tablePda(tableId) })
      .instruction();
  }

  delegateIx(
    payer: PublicKey,
    tableId: BN,
    accountType:
      | { table: { tableId: BN } }
      | { deck: { tableId: BN } }
      | { hand: { tableId: BN; player: PublicKey } }
      | { ticket: { tableId: BN; player: PublicKey } },
    /** The validator to delegate to (the program only accepts the TEE's). */
    validator: PublicKey | null = this.net.validator,
    /** Cash tables: the player's ticket, proving a hand may be delegated. */
    extra: PublicKey[] = [],
  ) {
    const pda =
      "table" in accountType
        ? tablePda(tableId)
        : "deck" in accountType
          ? deckPda(tableId)
          : "hand" in accountType
            ? handPda(tableId, accountType.hand.player)
            : ticketPda(tableId, accountType.ticket.player);
    return this.program.methods
      .delegatePda(accountType)
      .accountsPartial({
        bufferPda: delegateBufferPdaFromDelegatedAccountAndOwnerProgram(pda, PROGRAM_ID),
        delegationRecordPda: delegationRecordPdaFromDelegatedAccount(pda),
        delegationMetadataPda: delegationMetadataPdaFromDelegatedAccount(pda),
        pda,
        table: tablePda(tableId),
        payer,
        validator,
        ownerProgram: PROGRAM_ID,
        delegationProgram: DELEGATION_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .remainingAccounts(extra.map((pubkey) => ({ pubkey, isSigner: false, isWritable: false })))
      .instruction();
  }

  /** Delegation instructions for table, deck and every seated hand. */
  async delegateAllIxs(payer: PublicKey, table: TableState) {
    const tableId = table.tableId;
    const ixs = [
      await this.delegateIx(payer, tableId, { table: { tableId } }),
      await this.delegateIx(payer, tableId, { deck: { tableId } }),
    ];
    for (const s of table.seats) {
      if (s.status === "empty") continue;
      ixs.push(await this.delegateIx(payer, tableId, { hand: { tableId, player: s.player } }));
    }
    return ixs;
  }

  settleIx(payer: PublicKey, table: TableState) {
    const paid = table.maxPlayers > 0 && table.seated >= 4 ? 2 : 1;
    const winners: AccountMeta[] = [];
    for (let place = 1; place <= paid; place++) {
      const seat = table.seats.find((s) => s.place === place && s.status !== "empty");
      if (seat && table.buyIn > 0) winners.push({ pubkey: seat.player, isSigner: false, isWritable: true });
    }
    // Lifetime records of the humans at the table (robots never register).
    const stats: AccountMeta[] = table.seats
      .filter((s) => s.status !== "empty" && !s.player.equals(s.sessionKey))
      .map((s) => ({ pubkey: playerStatsPda(s.player), isSigner: false, isWritable: true }));
    return this.program.methods
      .settle()
      .accountsPartial({
        payer,
        table: table.address,
        vault: vaultPda(table.tableId),
        treasury: TREASURY,
        stats: globalStatsPda(),
        systemProgram: SystemProgram.programId,
      })
      .remainingAccounts([...winners, ...stats])
      .instruction();
  }

  // ---- ephemeral rollup ------------------------------------------------

  private handPairs(table: TableState, filter: (s: SeatState) => boolean): AccountMeta[] {
    const metas: AccountMeta[] = [];
    for (const s of table.seats) {
      if (!filter(s)) continue;
      const hand = handPda(table.tableId, s.player);
      metas.push({ pubkey: hand, isSigner: false, isWritable: true });
      metas.push({ pubkey: permissionPdaFromAccount(hand), isSigner: false, isWritable: true });
    }
    return metas;
  }

  private shuffleAccounts(payer: PublicKey, table: TableState) {
    return {
      payer,
      table: table.address,
      deck: deckPda(table.tableId),
      deckPermission: permissionPdaFromAccount(deckPda(table.tableId)),
      oracleQueue: this.net.vrfQueue,
      permissionProgram: PERMISSION_PROGRAM_ID,
      ephemeralVault: EPHEMERAL_VAULT_ID,
      magicProgram: MAGIC_PROGRAM_ID,
      programIdentity: vrfIdentityPda(),
      vrfProgram: VRF_PROGRAM_ID,
      slotHashes: SYSVAR_SLOT_HASHES_PUBKEY,
      systemProgram: SystemProgram.programId,
    };
  }

  startHandIx(payer: PublicKey, table: TableState) {
    return this.program.methods
      .startHand()
      .accountsPartial(this.shuffleAccounts(payer, table))
      .remainingAccounts(this.handPairs(table, isAlive))
      .instruction();
  }

  retryShuffleIx(payer: PublicKey, table: TableState) {
    return this.program.methods
      .retryShuffle()
      .accountsPartial(this.shuffleAccounts(payer, table))
      .instruction();
  }

  actIx(signer: PublicKey, tableId: BN, action: PlayerAction) {
    return this.program.methods
      .act(action, randomSalt())
      .accountsPartial({ signer, table: tablePda(tableId), deck: deckPda(tableId) })
      .instruction();
  }

  timeoutIx(signer: PublicKey, tableId: BN) {
    return this.program.methods
      .timeout()
      .accountsPartial({ signer, table: tablePda(tableId), deck: deckPda(tableId) })
      .instruction();
  }

  sitInIx(signer: PublicKey, tableId: BN) {
    return this.program.methods
      .sitIn()
      .accountsPartial({ signer, table: tablePda(tableId) })
      .instruction();
  }

  /** Make the player's own hand public once the hand is over. */
  showHandIx(signer: PublicKey, tableId: BN, player: PublicKey) {
    const hand = handPda(tableId, player);
    return this.program.methods
      .showHand()
      .accountsPartial({
        signer,
        table: tablePda(tableId),
        hand,
        permission: permissionPdaFromAccount(hand),
        permissionProgram: PERMISSION_PROGRAM_ID,
        ephemeralVault: EPHEMERAL_VAULT_ID,
        magicProgram: MAGIC_PROGRAM_ID,
      })
      .instruction();
  }

  setNameIx(player: PublicKey, name: string) {
    return this.program.methods
      .setName(name)
      .accountsPartial({ player, profile: profilePda(player), systemProgram: SystemProgram.programId })
      .instruction();
  }

  rabbitHuntIx(signer: PublicKey, tableId: BN) {
    return this.program.methods
      .rabbitHunt()
      .accountsPartial({ signer, table: tablePda(tableId), deck: deckPda(tableId) })
      .instruction();
  }

  /** Cash table: sit down with a delegated ticket (`seat` preferred, else the first empty one). */
  takeSeatIx(signer: PublicKey, tableId: BN, player: PublicKey, seat: number = NO_SEAT) {
    return this.program.methods
      .takeSeat(seat)
      .accountsPartial({
        signer,
        table: tablePda(tableId),
        ticket: ticketPda(tableId, player),
        hand: handPda(tableId, player),
      })
      .instruction();
  }

  /** Cash table: leave with your chips; the ticket goes back to Solana for `cash_out`. */
  standUpIx(payer: PublicKey, tableId: BN, player: PublicKey) {
    return this.program.methods
      .standUp()
      .accountsPartial({
        payer,
        table: tablePda(tableId),
        ticket: ticketPda(tableId, player),
        hand: handPda(tableId, player),
        magicProgram: MAGIC_PROGRAM_ID,
        magicContext: MAGIC_CONTEXT_ID,
      })
      .instruction();
  }

  emoteIx(signer: PublicKey, tableId: BN, code: number) {
    return this.program.methods
      .emote(code)
      .accountsPartial({ signer, table: tablePda(tableId) })
      .instruction();
  }

  showdownIx(payer: PublicKey, table: TableState) {
    return this.program.methods
      .showdown()
      .accountsPartial({
        payer,
        table: table.address,
        permissionProgram: PERMISSION_PROGRAM_ID,
        ephemeralVault: EPHEMERAL_VAULT_ID,
        magicProgram: MAGIC_PROGRAM_ID,
      })
      .remainingAccounts(this.handPairs(table, inHand))
      .instruction();
  }

  /** Return wiped hands to Solana after `finish_game`, three per instruction. */
  async releaseHandsIxs(payer: PublicKey, tableId: BN, players: PublicKey[]) {
    const ixs: TransactionInstruction[] = [];
    for (let i = 0; i < players.length; i += 3) {
      ixs.push(
        await this.program.methods
          .releaseHands()
          .accountsPartial({ payer, magicProgram: MAGIC_PROGRAM_ID, magicContext: MAGIC_CONTEXT_ID })
          .remainingAccounts(
            players.slice(i, i + 3).map((p) => ({ pubkey: handPda(tableId, p), isSigner: false, isWritable: true })),
          )
          .instruction(),
      );
    }
    return ixs;
  }

  /** Refund all rent after settlement (hands must already be back on Solana). */
  closeTableIx(payer: PublicKey, table: TableState) {
    const pairs: AccountMeta[] = [];
    for (const s of table.seats) {
      if (s.status === "empty") continue;
      pairs.push({ pubkey: handPda(table.tableId, s.player), isSigner: false, isWritable: true });
      pairs.push({ pubkey: s.player, isSigner: false, isWritable: true });
    }
    return this.program.methods
      .closeTable()
      .accountsPartial({ payer, table: table.address, deck: deckPda(table.tableId), creator: table.creator })
      .remainingAccounts(pairs)
      .instruction();
  }

  finishGameIx(payer: PublicKey, table: TableState) {
    const hands: AccountMeta[] = table.seats
      .filter((s) => s.status !== "empty")
      .map((s) => ({ pubkey: handPda(table.tableId, s.player), isSigner: false, isWritable: true }));
    return this.program.methods
      .finishGame()
      .accountsPartial({
        payer,
        table: table.address,
        deck: deckPda(table.tableId),
        magicProgram: MAGIC_PROGRAM_ID,
        magicContext: MAGIC_CONTEXT_ID,
      })
      .remainingAccounts(hands)
      .instruction();
  }
}

/**
 * Submit a signed transaction and keep re-broadcasting it until it confirms or
 * its blockhash expires. Public RPCs drop transactions under load; resending the
 * same signed bytes is safe (it can only land once).
 */
export async function submitRaw(
  connection: Connection,
  raw: Buffer | Uint8Array,
  blockhash: { blockhash: string; lastValidBlockHeight: number },
  opts: { skipPreflight?: boolean } = {},
): Promise<string> {
  let sig: string;
  try {
    sig = await connection.sendRawTransaction(raw, { skipPreflight: opts.skipPreflight ?? false, maxRetries: 0 });
  } catch (e) {
    // The RPC itself refused (outage or rate limit), not the transaction:
    // the same signed bytes are valid on any RPC of the cluster.
    const alt = sendFallback(connection);
    if (!alt || !isTransportError(e)) throw e;
    connection = alt;
    sig = await connection.sendRawTransaction(raw, { skipPreflight: opts.skipPreflight ?? false, maxRetries: 0 });
  }
  for (;;) {
    const { value } = await connection.getSignatureStatuses([sig]);
    const status = value[0];
    if (status?.err) {
      const logs = (await connection.getTransaction(sig, { maxSupportedTransactionVersion: 0 }).catch(() => null))?.meta?.logMessages;
      throw new Error(`tx ${sig} failed: ${JSON.stringify(status.err)}\n${logs?.join("\n") ?? ""}`);
    }
    if (status && (status.confirmationStatus === "confirmed" || status.confirmationStatus === "finalized")) return sig;
    const height = await connection.getBlockHeight("confirmed").catch(() => 0);
    if (height > blockhash.lastValidBlockHeight) throw new Error(`tx ${sig} expired before it was confirmed; please try again`);
    await new Promise((r) => setTimeout(r, 1500));
    await connection.sendRawTransaction(raw, { skipPreflight: true, maxRetries: 0 }).catch(() => {});
  }
}

/** A second public RPC per base endpoint, for sends the first one refuses. */
const SEND_FALLBACKS: Record<string, string> = {
  "https://rpc.magicblock.app/devnet": "https://api.devnet.solana.com",
  "https://api.devnet.solana.com": "https://rpc.magicblock.app/devnet",
  "https://rpc.magicblock.app/mainnet": "https://api.mainnet-beta.solana.com",
};

function sendFallback(connection: Connection): Connection | null {
  const url = SEND_FALLBACKS[connection.rpcEndpoint.replace(/\/+$/, "")];
  return url ? new Connection(url, "confirmed") : null;
}

/** An RPC-level failure (unavailable, rate-limited, unreachable), as opposed to a failed transaction. */
const isTransportError = (e: unknown) =>
  /\b(429|502|503|504)\b|Service unavailable|Too many requests|fetch failed|Failed to fetch|ECONN|ETIMEDOUT|socket hang up|NetworkError/i.test(
    e instanceof Error ? e.message : String(e),
  );

const PROGRAM_ERRORS = new Map(
  ((idlJson as { errors?: { code: number; name: string; msg: string }[] }).errors ?? []).map((e) => [e.code, e]),
);

/**
 * The program's own message for a failed transaction ("Not your turn."), or
 * null when the failure didn't come from the Teexas program.
 */
export function programError(e: unknown): { code: number; name: string; msg: string } | null {
  const text = e instanceof Error ? e.message : String(e);
  const m = text.match(/"Custom":(\d+)/) ?? text.match(/custom program error: 0x([0-9a-f]+)/i);
  if (!m) return null;
  const code = m[0].includes("0x") ? parseInt(m[1], 16) : Number(m[1]);
  return PROGRAM_ERRORS.get(code) ?? null;
}

/**
 * A random compute-unit limit makes each transaction unique. Without it, the
 * same instruction sent twice while the rollup's blockhash is unchanged (the
 * same reaction twice, a step retried after a refusal) has an identical
 * signature and is dropped as "already processed".
 */
export const uniqueTxIx = () =>
  ComputeBudgetProgram.setComputeUnitLimit({ units: 1_200_000 + Math.floor(Math.random() * 200_000) });

/** True for a rollup (TEE) connection, false for Solana itself. */
export const isRollup = (connection: Connection) =>
  Object.values(NETWORKS).some((n) => connection.rpcEndpoint.startsWith(n.tee));

/**
 * Sign with `signers` and send. Rollup transactions skip preflight (ER
 * simulation quirks, and every millisecond counts mid-hand). Solana
 * transactions are simulated first: cleanup steps (settle, close, cash out,
 * start) are raced by every browser at the table and the keeper, and the
 * losers must fail in simulation, for free, instead of landing on-chain.
 */
export async function sendIxs(
  connection: Connection,
  ixs: TransactionInstruction[],
  signers: Keypair[],
  feePayer = signers[0].publicKey,
): Promise<string> {
  const latest = await connection.getLatestBlockhash("confirmed");
  const build = (unique: boolean) => {
    const tx = new Transaction();
    if (unique) tx.add(uniqueTxIx());
    tx.add(...ixs);
    tx.feePayer = feePayer;
    tx.recentBlockhash = latest.blockhash;
    tx.sign(...signers);
    return tx.serialize();
  };
  const hasBudget = ixs.some((ix) => ix.programId.equals(ComputeBudgetProgram.programId));
  let raw: Buffer;
  try {
    raw = build(!hasBudget);
  } catch {
    // Too large with the extra instruction: send it as is.
    raw = build(false);
  }
  return submitRaw(connection, raw, latest, { skipPreflight: isRollup(connection) });
}
