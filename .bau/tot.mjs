import { readFileSync } from "node:fs"; import { rng } from "./mensch.mjs";
const t = readFileSync(new URL("../roesselsprung.js", import.meta.url), "utf8");
const a = t.indexOf("  // --- Kern: Anfang ---"), b = t.indexOf("  const pilot = pilotBauen(kern);");
const { kern, pilot } = new Function(`${t.slice(a, b)}; return { kern, pilot: pilotBauen(kern) };`)();
for (const i of process.argv.slice(2).map(Number)) {
  const S = kern.neuerLauf(kern.neueWelt(rng(i * 7919))); const P = pilot.pilotNeu({ denk: 330 });
  const spur = [];
  while (!S.aus && S.hoch < 600) { kern.auftritte(S); const k = pilot.pilotTipp(P, S); if (k >= 0) kern.eingabe(S, k); kern.schritt(S); if (S.ereignis.some((e) => e.art === "landet")) spur.push([S.c, S.r, (S.ms / 1000).toFixed(1)]); }
  console.log("Saat", i, S.grund, "steht", S.c, S.r, "Zeit", (S.ms / 1000).toFixed(1), "spur", spur.slice(-5).join(" | "));
  for (let r = S.r + 13; r >= S.r - 4; r -= 1) { const R = S.W.reihen.get(r); let s = ""; for (let q = 0; q < 7; q += 1) { const f = R.fig[q]; s += (S.c === q && S.r === r ? "@" : R.feld[q] === 0 ? " " : R.feld[q] === 2 ? "#" : f ? (f.zieht ? f.art.toUpperCase() : f.art) : R.weg[q] ? "o" : kern.bedroher(S, q, r) ? "x" : ".") + " "; } console.log(String(r).padStart(4), s, S.W.ab[R.s].art); }
}
