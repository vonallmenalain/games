import { readFileSync } from "node:fs"; import { rng } from "./mensch.mjs";
const t = readFileSync(new URL("../roesselsprung.js", import.meta.url), "utf8");
const a = t.indexOf("  // --- Kern: Anfang ---"), b = t.indexOf("  const pilot = pilotBauen(kern);");
const { kern, pilot } = new Function(`${t.slice(a, b)}; return { kern, pilot: pilotBauen(kern) };`)();
const bis = +(process.argv[2] || 250), denk = +(process.argv[3] || 330);
let schlimm = 0;
for (let i = 1; i <= 24; i += 1) {
  const S = kern.neuerLauf(kern.neueWelt(rng(i * 7919))); const P = pilot.pilotNeu({ denk });
  let m = 0;
  while (!S.aus && S.hoch < bis) { kern.auftritte(S); const q = performance.now(); const k = pilot.pilotTipp(P, S); m = Math.max(m, performance.now() - q); if (k >= 0) kern.eingabe(S, k); kern.schritt(S); }
  if (S.aus) schlimm += 1;
  console.log(i, S.aus ? `AUS ${S.grund} ${S.taeter?.art || ""}${S.taeter?.zieht ? "Z" : ""}` : "ok", "Reihe", S.hoch, "Punkte", S.punkte, "K", S.geschlagen.k, (S.ms / 1000).toFixed(1), "s", "wahl max", m.toFixed(1));
}
console.log("aus:", schlimm);
