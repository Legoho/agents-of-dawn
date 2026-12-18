// Usage: node tools/set-version.mjs 0.1.2 <download url>
// Writes the release version and its download link into module.json.
import fs from "node:fs";
const [version, download] = process.argv.slice(2);
const m = JSON.parse(fs.readFileSync("module.json", "utf8"));
m.version = version;
m.download = download;
fs.writeFileSync("module.json", JSON.stringify(m, null, 2) + "\n");
console.log(`module.json -> ${version}, ${download}`);
