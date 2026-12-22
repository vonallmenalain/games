import { kernBauen, pilotBauen, STUFEN } from "./sim.mjs";
import { readFileSync } from "node:fs";
const kern = kernBauen(), pilot = pilotBauen(kern), K = kern.K;
const q = readFileSync(new URL("./pruefblock.mjs", import.meta.url), "utf8");
const a = q.indexOf("      const welt = (saat) => kern.neueWelt"), b = q.indexOf("      H.halte(null);\n      return { genau");
const t0 = Date.now();
const r = new Function("kern", "pilot", "K", "rund", q.slice(a, b) + "return { folge: folge(welten[0]), gleich: new Set(welten.map(folge)).size, dreh: dreh.size, dichte, erste, still, rand, ecke, kreise, saetze, feuer: { grund: feuer.grund, ms: feuer.ms }, flamme, neuling, geuebt, gut };")(kern, pilot, K, (v, n = 10) => Math.round(v * n) / n);
console.log(JSON.stringify(r, null, 1), Date.now() - t0);
