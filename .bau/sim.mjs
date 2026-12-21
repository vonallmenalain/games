import { readFileSync, existsSync } from "node:fs";
const P = "/home/user/games-jahreszeiten/";
let q = existsSync(P + "jahreszeiten.js") && !process.env.KERN ? readFileSync(P + "jahreszeiten.js", "utf8") : readFileSync(P + ".bau/kern.js", "utf8");
const a = q.indexOf("// --- Kern: Anfang ---"), b = q.indexOf("// --- Kern: Ende ---");
q = q.slice(a, b);
export const { kernBauen, pilotBauen } = new Function(q + "\nreturn { kernBauen, pilotBauen };")();
export const kern = kernBauen(); export const pilot = pilotBauen(kern);
export function lauf(saat, tippt, maxS = 300) {
  const S = kern.neuerLauf(kern.neueWelt(saat)); S.ereignis = [];
  while (!S.aus && S.ms < maxS * 1000) kern.schritt(S, tippt(S));
  return S;
}
export const STUFEN = {
  neuling: { streu: 0.09, lesen: 0.5, spaet: 0.75, patzer: 0.05 },
  geuebt: { streu: 0.055, lesen: 0.32, spaet: 0.35, patzer: 0.012 },
  koenner: { streu: 0.034, lesen: 0.24, spaet: 0.1, patzer: 0.002 },
};
const med = (l) => l.slice().sort((x, y) => x - y)[l.length >> 1];
const pz = (l, k) => l.slice().sort((x, y) => x - y)[Math.floor(l.length * k)];
if (process.argv[1].endsWith("sim.mjs")) {
  const N = Number(process.argv[2] || 40);
  let t0 = Date.now();
  let min = 1e9, aus = 0;
  for (let i = 0; i < 12; i += 1) { const p = pilot.pilotNeu(); const S = lauf(1000 + i * 77, (S) => pilot.tippt(S, p), 200); min = Math.min(min, S.ms); aus += S.W.aus || 0; if (S.W.ausL) console.log("Not:", S.W.ausL.join(" ")); if (S.aus) console.log("Pilot gestürzt", i, S.verlust, S.ms, S.W.z[S.verlust.nr]?.art); if (i === 0) console.log("Pilot", (S.ms / 1000).toFixed(0), "s", S.x.toFixed(0), "m", S.punkte, "Punkte", S.blumen, S.kristalle, "wechsel", S.wechsel); }
  console.log("Pilot min s", min / 1000, "Notlösungen", aus, "Zeit", Date.now() - t0);
  for (const [n, art] of Object.entries(STUFEN)) {
    const z = [], pt = [], wie = {};
    for (let i = 0; i < N; i += 1) { const kannte = new Set(n === "neuling" ? [] : Object.keys(kern.ARTEN)); const p = pilot.pilotNeu({ ...art, saat: i * 31 + 5, kannte }); const S = lauf(5000 + i * 13, (S) => pilot.tippt(S, p)); z.push(S.ms / 1000); pt.push(S.punkte); const w = S.verlust?.wie || "-"; wie[w] = (wie[w] || 0) + 1; }
    console.log(n.padEnd(8), "s", pz(z, .1).toFixed(0), med(z).toFixed(0), pz(z, .9).toFixed(0), "Punkte", pz(pt, .1), med(pt), pz(pt, .9), JSON.stringify(wie));
  }
  const G = { nichts: () => () => false };
  for (const T of [0.05, 0.09, 0.13, 0.2, 0.3, 0.45, 0.66, 0.9, 1.3]) G["takt" + T] = () => { let n = 0; const k = Math.round(T * 1000 / 11); return () => (n += 1) % k === 0; };
  G.pump = () => (S) => (S.jahr === 0 ? S.y - kern.boden(S.W, S.x) < 0.3 : S.vy < 0 && !S.fest && S.P >= 1);
  G.pump2 = () => (S) => (S.jahr === 0 ? S.y - kern.boden(S.W, S.x) < 0.5 : S.fest || S.vy < 0);
  G.zufall = () => { const r = kern.wuerfel(3); return () => r() < 0.02; };
  for (const [n, f] of Object.entries(G)) { const z = [], pt = []; for (let i = 0; i < N; i += 1) { const S = lauf(9000 + i * 7, f()); z.push(S.ms / 1000); pt.push(S.punkte); } console.log(n.padEnd(8), "s", med(z).toFixed(1), "max", Math.max(...z).toFixed(1), "Punkte", med(pt), Math.max(...pt)); }
}
