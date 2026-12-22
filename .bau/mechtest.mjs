// Führt den Kernteil des Prüfblocks ohne Browser aus.
import { readFileSync } from "node:fs"; import { kern } from "./sim.mjs";
const q = readFileSync(".bau/pruefblock.mjs", "utf8");
const a = q.indexOf("const befund = await seite.evaluate(() => {") + "const befund = await seite.evaluate(() => {".length, b = q.indexOf("\n    });\n    pruefe(befund.genau");
globalThis.window = { LernappFuchs: { K: kern.K, kern } };
const t0 = Date.now();
const r = new Function(q.slice(a, b))();
console.log(JSON.stringify(r, null, 1).replace(/\n\s+/g, " ")); console.log(((Date.now() - t0) / 1000).toFixed(1), "s");
