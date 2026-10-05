import {
  BaseMessageSignerWalletAdapter,
  WalletReadyState,
  type TransactionOrVersionedTransaction,
  type WalletName,
} from "@solana/wallet-adapter-base";
import { Keypair, VersionedTransaction } from "@solana/web3.js";
import nacl from "tweetnacl";
import { NETWORK } from "./config";

export const GuestWalletName = "Guest Pass" as WalletName<"Guest Pass">;
const STORAGE_KEY = `teexas:${NETWORK}:guest-wallet`;

const ICON =
  "data:image/svg+xml;base64," +
  (typeof btoa === "function"
    ? btoa(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="10" fill="#EEE6D3"/><circle cx="32" cy="32" r="20" fill="none" stroke="#C2412D" stroke-width="3"/><path d="M22 32h20M32 22v20" stroke="#17140F" stroke-width="3"/></svg>`,
      )
    : "");

/** A browser-held burner keypair so anyone can try Teexas without a wallet extension. */
export class GuestWalletAdapter extends BaseMessageSignerWalletAdapter {
  name = GuestWalletName;
  url = "https://github.com/";
  icon = ICON;
  readonly supportedTransactionVersions = new Set(["legacy", 0] as const);
  private keypair: Keypair | null = null;
  private _connecting = false;

  get publicKey() {
    return this.keypair?.publicKey ?? null;
  }
  get connecting() {
    return this._connecting;
  }
  get readyState() {
    return typeof window === "undefined" ? WalletReadyState.Unsupported : WalletReadyState.Loadable;
  }

  async connect() {
    this._connecting = true;
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      this.keypair = stored
        ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(stored)))
        : Keypair.generate();
      if (!stored) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(this.keypair.secretKey)));
      }
      this.emit("connect", this.keypair.publicKey);
    } finally {
      this._connecting = false;
    }
  }

  async disconnect() {
    this.keypair = null;
    this.emit("disconnect");
  }

  async signTransaction<T extends TransactionOrVersionedTransaction<this["supportedTransactionVersions"]>>(
    tx: T,
  ): Promise<T> {
    if (!this.keypair) throw new Error("Guest wallet not connected");
    if (tx instanceof VersionedTransaction) tx.sign([this.keypair]);
    else tx.partialSign(this.keypair);
    return tx;
  }

  async signAllTransactions<T extends TransactionOrVersionedTransaction<this["supportedTransactionVersions"]>>(
    txs: T[],
  ): Promise<T[]> {
    for (const tx of txs) await this.signTransaction(tx);
    return txs;
  }

  async signMessage(message: Uint8Array) {
    if (!this.keypair) throw new Error("Guest wallet not connected");
    return nacl.sign.detached(message, this.keypair.secretKey);
  }
}
