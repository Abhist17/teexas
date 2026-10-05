/**
 * Adversarial tests: try to read hidden cards through every channel we can
 * think of, as a seated opponent and as an outsider.
 */
import { AnchorProvider, Program, Wallet, type Idl } from "@coral-xyz/anchor";
import {
  delegationMetadataPdaFromDelegatedAccount,
  delegationRecordPdaFromDelegatedAccount,
  delegateBufferPdaFromDelegatedAccountAndOwnerProgram,
} from "@magicblock-labs/ephemeral-rollups-sdk";
import { Connection, Keypair, PublicKey, SystemProgram } from "@solana/web3.js";
import { expect } from "chai";
import rogueIdl from "../sdk/idl/rogue.json";
import { NETWORKS, deckPda, handPda, keypairSigner, sendIxs, teeConnection } from "../sdk";
import { airdrop, base, client, dealtTable, network, sleep, type Player } from "./helpers";

const ROGUE_ID = new PublicKey((rogueIdl as { address: string }).address);
const lootPda = (attacker: PublicKey) =>
  PublicKey.findProgramAddressSync([Buffer.from("loot"), attacker.toBuffer()], ROGUE_ID)[0];

describe("security: nobody can see cards they shouldn't", () => {
  let victim: Player;
  let attacker: Player;
  let tableId: import("@coral-xyz/anchor").BN;
  let victimCards: number[];

  before(async () => {
    const setup = await dealtTable(2);
    tableId = setup.tableId;
    [victim, attacker] = setup.players;
    const own = await victim.tee.getAccountInfo(handPda(tableId, victim.wallet.publicKey));
    victimCards = client.decodeHand(own!.data).cards;
  });

  it("an opponent cannot read another player's hand over RPC", async () => {
    const hand = handPda(tableId, victim.wallet.publicKey);
    expect(await attacker.tee.getAccountInfo(hand)).to.be.null;
    const multi = await attacker.tee.getMultipleAccountsInfo([hand, deckPda(tableId)]);
    expect(multi.every((a) => a === null)).to.eq(true);
  });

  it("an outsider with their own token sees no hand and no deck", async () => {
    const outsider = Keypair.generate();
    const { connection } = await teeConnection(network, keypairSigner(outsider));
    expect(await connection.getAccountInfo(handPda(tableId, victim.wallet.publicKey))).to.be.null;
    expect(await connection.getAccountInfo(deckPda(tableId))).to.be.null;
  });

  it("the TEE endpoint refuses unauthenticated requests", async () => {
    const anon = new Connection(NETWORKS[network].tee, "confirmed");
    const res = await anon
      .getAccountInfo(handPda(tableId, victim.wallet.publicKey))
      .then((a) => (a ? "LEAKED" : "null"))
      .catch(() => "refused");
    expect(res).to.not.eq("LEAKED");
  });

  it("a rogue program cannot copy a private hand into a public account", async () => {
    const attackerKey = attacker.session;
    await airdrop(attackerKey, 1, 0.02);
    const provider = new AnchorProvider(base, new Wallet(attackerKey), { commitment: "confirmed" });
    const rogue = new Program(rogueIdl as Idl, provider);
    const loot = lootPda(attackerKey.publicKey);

    await sendIxs(
      base,
      [
        await rogue.methods
          .initLoot()
          .accountsPartial({ attacker: attackerKey.publicKey, loot, systemProgram: SystemProgram.programId })
          .instruction(),
        await rogue.methods
          .delegateLoot()
          .accountsPartial({
            attacker: attackerKey.publicKey,
            loot,
            bufferLoot: delegateBufferPdaFromDelegatedAccountAndOwnerProgram(loot, ROGUE_ID),
            delegationRecordLoot: delegationRecordPdaFromDelegatedAccount(loot),
            delegationMetadataLoot: delegationMetadataPdaFromDelegatedAccount(loot),
            validator: NETWORKS[network].validator,
          })
          .instruction(),
      ],
      [attackerKey],
    );
    for (let i = 0; i < 30 && !(await attacker.tee.getAccountInfo(loot)); i++) await sleep(300);

    const results: Record<string, string> = {};
    for (const [label, target] of [
      ["victim hand", handPda(tableId, victim.wallet.publicKey)],
      ["deck", deckPda(tableId)],
    ] as const) {
      const ix = await rogue.methods
        .steal()
        .accountsPartial({ attacker: attackerKey.publicKey, loot, victim: target })
        .instruction();
      let outcome: string;
      try {
        const sig = await sendIxs(attacker.tee, [ix], [attackerKey]);
        const tx = await attacker.tee.getTransaction(sig, { maxSupportedTransactionVersion: 0 });
        const leakedLogs = (tx?.meta?.logMessages ?? []).some((l) => l.includes("stolen bytes"));
        const lootInfo = await attacker.tee.getAccountInfo(loot);
        const stolen = lootInfo ? Array.from(lootInfo.data.subarray(8)) : [];
        const leakedData = stolen.some((b) => b !== 0);
        outcome = `executed; data leaked=${leakedData}; logs leaked=${leakedLogs}`;
        if (label === "victim hand" && leakedData) {
          const cardsAt = 8 + 8 + 32 + 4; // discriminator, table_id, player, hand_number
          const got = stolen.slice(cardsAt - 8, cardsAt - 8 + 2);
          outcome += `; cards ${JSON.stringify(got)} vs real ${JSON.stringify(victimCards)}`;
        }
      } catch (e) {
        outcome = `rejected: ${(e as Error).message.split("\n")[0].slice(0, 160)}`;
      }
      results[label] = outcome;
      console.log(`    rogue.steal(${label}) -> ${outcome}`);
    }
    for (const outcome of Object.values(results)) {
      expect(outcome).to.not.match(/leaked=true/);
    }
  });
});
