// One-time: create the "Teexas Trophies" Metaplex Core collection on devnet,
// owned by the faucet key (which also signs trophies).
//   (from app/, where the Metaplex packages live) node ../scripts/trophy-collection.mjs ~/.config/solana/teexas-faucet.json https://teexas.vercel.app
import fs from "fs";
import os from "os";
import { createCollection, mplCore } from "@metaplex-foundation/mpl-core";
import { generateSigner, keypairIdentity } from "@metaplex-foundation/umi";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";

const [keyPath = "~/.config/solana/teexas-faucet.json", site = "https://teexas.vercel.app"] = process.argv.slice(2);
const secret = Uint8Array.from(JSON.parse(fs.readFileSync(keyPath.replace(/^~/, os.homedir()), "utf8")));
const umi = createUmi("https://api.devnet.solana.com").use(mplCore());
umi.use(keypairIdentity(umi.eddsa.createKeypairFromSecretKey(secret)));
const collection = generateSigner(umi);
await createCollection(umi, { collection, name: "Teexas Trophies", uri: `${site}/api/trophy/meta?collection=1` }).sendAndConfirm(umi);
console.log("TROPHY_COLLECTION=" + collection.publicKey.toString());
