// Compiles the JSON sources in src/packs/<pack> into Foundry LevelDB compendiums in packs/<pack>.
import { compilePack } from "@foundryvtt/foundryvtt-cli";
import fs from "node:fs";
const src = "src/packs", out = "packs";
fs.rmSync(out, { recursive: true, force: true });
for (const p of fs.readdirSync(src)) {
  await compilePack(`${src}/${p}`, `${out}/${p}`, { log: false });
  console.log(`packed ${p}`);
}
