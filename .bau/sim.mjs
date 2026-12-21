// Nachgebildete Spieler am Kern: node .bau/sim.mjs [n] [stufe…]
import { readFileSync, existsSync } from "node:fs";
const D = new URL(".", import.meta.url).pathname;
const q = existsSync(D + "../motte.js") && !process.env.ROH ? readFileSync(D + "../motte.js", "utf8") : readFileSync(D + "kern.js", "utf8") + readFileSync(D + "pilot.js", "utf8");
const teil = (a) => q.slice(q.indexOf(`// --- ${a}: Anfang ---`), q.indexOf(`// --- ${a}: Ende ---`));
export const { kernBauen, pilotBauen } = new Function(`${teil("Kern")}\n${teil("Pilot")}\nreturn { kernBauen, pilotBauen };`)();
const kern = kernBauen(); const pilot = pilotBauen(kern); const { K } = kern;
export const STUFEN = {
  neuling: { lese: 480, streu: 9, sicht: 9, weit: 6, tempo: 380, mut: 310, takt: 7, gier: 0.1, fehler: 1.2, rand: 0 },
  mittel: { lese: 360, streu: 7, sicht: 16, weit: 8, tempo: 480, mut: 270, takt: 5, gier: 0.5, fehler: 0.7, rand: 2 },
  geuebt: { lese: 290, streu: 5, sicht: 28, weit: 11, tempo: 560, mut: 240, takt: 4, gier: 0.8, fehler: 0.4, rand: 4 },
  koenner: { lese: 230, streu: 3.5, sicht: 45, weit: 14, tempo: 640, mut: 210, takt: 3, gier: 1, fehler: 0.2, rand: 5 },
  pilot: { lese: 60 },
};
export function lauf(saat, art, bis = 400000) {
  const S = kern.neuerLauf(kern.neueWelt(pilot.wuerfel(saat * 7919)));
  const P = pilot.pilotNeu({ saat: saat * 31 + 5, ...art });
  let max = 0;
  while (!S.aus && S.ms < bis) { kern.schritt(S, art.ziel ? art.ziel(S, P) : pilot.ziel(S, P)); max = Math.max(max, S.n); }
  const sz = S.W.szenen.filter((s) => s.t0 <= S.ms && S.ms <= s.t1 + 1500).map((s) => s.name);
  return { t: S.ms / 1000, p: S.punkte, grund: S.grund, max, sz: sz.join("+"), S };
}
const med = (l, k = 0.5) => l.slice().sort((a, b) => a - b)[Math.floor(l.length * k)];
export function gruppe(name, art, n = 30, bis = 400000) {
  const L = Array.from({ length: n }, (_, i) => lauf(i + 1, art, bis));
  const z = (f) => { const m = {}; L.forEach((r) => { m[f(r)] = (m[f(r)] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${v}`).join(" "); };
  console.log(name.padEnd(10), "t", [0.1, 0.25, 0.5, 0.75, 0.9].map((k) => med(L.map((r) => r.t), k).toFixed(0)).join("/"), "max", Math.max(...L.map((r) => r.t)).toFixed(0), " p", [0.1, 0.5, 0.9].map((k) => med(L.map((r) => r.p), k)).join("/"), " Funken", Math.max(...L.map((r) => r.max)), " |", z((r) => r.grund), "|", z((r) => r.sz).slice(0, 170));
  return L;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const n = Number(process.argv[2]) || 30;
  const nur = process.argv.slice(3);
  const t0 = Date.now();
  for (const [name, art] of Object.entries(STUFEN)) if (!nur.length || nur.includes(name)) gruppe(name, art, n, 300000);
  if (!nur.length || nur.includes("dumm")) {
    gruppe("still", { ziel: () => null }, n);
    gruppe("aussen", { ziel: () => ({ x: 0, y: 520 }) }, n);
    gruppe("ecke", { ziel: (S) => ({ x: 340, y: 340 }) }, n);
    gruppe("kreis450", { ziel: (S) => ({ x: Math.cos(S.ms / 1500) * 450, y: Math.sin(S.ms / 1500) * 450 }) }, n);
    gruppe("kreis230", { ziel: (S) => ({ x: Math.cos(S.ms / 900) * 230, y: Math.sin(S.ms / 900) * 230 }) }, n);
    gruppe("kreis120", { ziel: (S) => ({ x: Math.cos(S.ms / 700) * 120, y: Math.sin(S.ms / 700) * 120 }) }, n);
    gruppe("wild", { ziel: (S, P) => { if (S.tick % 8 === 0) { P.wx = (P.zufall() - 0.5) * 900; P.wy = (P.zufall() - 0.5) * 900; } return Math.hypot(P.wx, P.wy) > 100 ? { x: P.wx, y: P.wy } : null; } }, n);
  }
  console.log(((Date.now() - t0) / 1000).toFixed(1) + " s");
}
