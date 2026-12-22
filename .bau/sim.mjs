import { readFileSync, existsSync } from "node:fs";
const W = "/home/user/games-kaleidoskop";
let kernT, pilotT;
if (existsSync(`${W}/kaleidoskop.js`)) {
  const t = readFileSync(`${W}/kaleidoskop.js`, "utf8");
  kernT = t.slice(t.indexOf("// --- Kern: Anfang ---"), t.indexOf("// --- Kern: Ende ---"));
  pilotT = t.slice(t.indexOf("// --- Pilot: Anfang ---"), t.indexOf("// --- Pilot: Ende ---"));
} else { kernT = readFileSync(`${W}/.bau/kern.js`, "utf8"); pilotT = readFileSync(`${W}/.bau/pilot.js`, "utf8"); }
export const { kernBauen, pilotBauen } = new Function(`${kernT}\n${pilotT}\nreturn { kernBauen, pilotBauen };`)();
export const kern = kernBauen();
export const pilot = pilotBauen(kern);
export const STUFEN = {
  pilot: { v: 34, sicht: 26, takt: 2, luft: 12 },
  koenner: { v: 27, sicht: 30, takt: 3, luft: 13, verzug: 200, lesen: 280, denken: 170, streu: 4, blick: 7, dreher: 0.04 },
  geuebt: { v: 22, sicht: 24, takt: 5, luft: 12, verzug: 260, lesen: 600, denken: 400, streu: 8, blick: 4, dreher: 0.15 },
  neuling: { v: 17, sicht: 15, takt: 6, luft: 10, verzug: 300, lesen: 1100, denken: 800, streu: 11, blick: 2, dreher: 0.35 },
};
export function lauf(saat, art, bisMs = 400000) {
  const S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat)));
  const P = pilot.pilotNeu({ ...art, saat: saat * 7 + 1 });
  const weg = [];
  while (S.lage !== "aus" && S.ms < bisMs) { kern.schritt(S, art.ziel ? art.ziel(S, P) : pilot.ziel(S, P)); for (const e of S.ereignis) if (e.art === "stein") weg.push(S.ms); }
  return { ms: S.ms, p: S.punkte, n: S.n, grund: S.grund || "-", steine: S.steine, weg };
}
const med = (l) => { const s = [...l].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const q = (l, f) => { const s = [...l].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * f))]; };
export function gruppe(name, art, anz = 30, bis = 400000) {
  const t = Date.now();
  const l = Array.from({ length: anz }, (_, i) => lauf((i + 1) * 7919, art, bis));
  const g = {}; l.forEach((r) => { const k = `${r.n}:${r.grund}`; g[k] = (g[k] || 0) + 1; });
  console.log(`${name.padEnd(9)} s: ${(q(l.map((r) => r.ms), 0.1) / 1000).toFixed(0)}–${(med(l.map((r) => r.ms)) / 1000).toFixed(0)}–${(q(l.map((r) => r.ms), 0.9) / 1000).toFixed(0)}  P: ${q(l.map((r) => r.p), 0.1)}–${med(l.map((r) => r.p))}–${q(l.map((r) => r.p), 0.9)}  Stufe ${med(l.map((r) => r.n))} max ${Math.max(...l.map((r) => r.n))}  ${Object.entries(g).sort((a, b) => parseInt(a) - parseInt(b)).map(([k, v]) => `${k}×${v}`).join(" ")}  (${Date.now() - t} ms)`);
  return l;
}
if (process.argv[1].endsWith("sim.mjs")) {
  const nur = process.argv[2] ? process.argv[2].split(",") : ["pilot", "koenner", "geuebt", "neuling"];
  for (const n of nur) gruppe(n, STUFEN[n], Number(process.argv[3] || 30), n === "pilot" ? 240000 : 400000);
}
