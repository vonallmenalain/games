// Rechenkern in node: Welt ansehen, nachgebildete Menschen, Gegenproben.
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
const D = path.dirname(new URL(import.meta.url).pathname);
const spiel = path.join(D, "../klavierzuegler.js");
const quelle = readFileSync(process.env.KERN || (existsSync(spiel) ? spiel : path.join(D, "kern.js")), "utf8");
const teil = quelle.slice(quelle.indexOf("// --- Kern: Anfang ---"), quelle.indexOf("// --- Kern: Ende ---"));
const pt = quelle.includes("// --- Pilot: Anfang ---") ? quelle.slice(quelle.indexOf("// --- Pilot: Anfang ---"), quelle.indexOf("// --- Pilot: Ende ---")) : existsSync(path.join(D, "pilot.js")) ? readFileSync(path.join(D, "pilot.js"), "utf8") : "function pilotBauen(){}";
export const { kernBauen, pilotBauen } = new Function(`${teil}\n${pt}\nreturn { kernBauen, pilotBauen };`)();
export const wuerfel = (saat) => { let a = saat >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const median = (l) => { const s = [...l].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
export function mensch(kern, saat, art, bis = 400000) {
  const S = kern.neuerLauf(kern.neueWelt(wuerfel(saat)));
  const pilot = pilotBauen(kern), P = pilot.pilotNeu({ saat, ...art });
  while (!S.aus && S.ms < bis) { const z = pilot.ziel(S, P); kern.schritt(S, z[0], z[1]); }
  return S;
}
export const STUFEN = {
  neuling: { verzug: 0.3, vor: 0.3, takt: 0.2, k1: 1.0, k2: 0.11, vMax: 1.3, nMax: 0.22, tot: 0.06, streuX: 0.35, streuV: 0.4, streuT: 0.09, streuN: 0.015, weit: 2, neu: 1.0 },
  geuebt: { verzug: 0.25, vor: 0.7, takt: 0.14, k1: 1.4, k2: 0.15, vMax: 2.0, nMax: 0.28, tot: 0.04, streuX: 0.2, streuV: 0.22, streuT: 0.055, streuN: 0.012, weit: 3, neu: 0.6, eile: 0.15 },
  meister: { verzug: 0.2, vor: 0.97, takt: 0.07, streuX: 0.05, streuV: 0.06, streuT: 0.02, streuN: 0.006, weit: 3, eile: 0.5 },
  pilot: { eile: 0 },
  koenner: { verzug: 0.22, vor: 0.92, takt: 0.09, k1: 2.0, k2: 0.17, vMax: 3.0, nMax: 0.34, tot: 0.028, streuX: 0.09, streuV: 0.1, streuT: 0.03, streuN: 0.01, weit: 3, neu: 0.3, eile: 0.4 },
};
export function gruppe(kern, art, n = 40) {
  const l = Array.from({ length: n }, (_, i) => mensch(kern, (i + 1) * 7919, art));
  const wie = {}; for (const S of l) { const w = S.verlust?.wie || "lebt"; wie[w] = (wie[w] || 0) + 1; }
  const t = l.map((S) => S.ms / 1000), h = l.map((S) => S.hoch - 1.35), p = l.map((S) => S.punkte);
  const q = (a, f) => +[...a].sort((x, y) => x - y)[Math.floor(a.length * f)].toFixed(1);
  return { t: [q(t, 0.1), q(t, 0.5), q(t, 0.9)], h: [q(h, 0.1), q(h, 0.5), q(h, 0.9)], p: [q(p, 0.1), q(p, 0.5), q(p, 0.9)], lief: q(l.map((S) => S.lieferungen), 0.5), bei: JSON.stringify(l.reduce((m, S) => { m[S.stueck] = (m[S.stueck] || 0) + 1; return m; }, {})), wie: JSON.stringify(wie) };
}
if (process.argv[1].endsWith("sim.mjs")) {
  const Z = process.argv[2] ? JSON.parse(process.argv[2]) : {};
  const kern = kernBauen(Z);
  const W = kern.neueWelt(wuerfel(5)); kern.weltBis(W, 50);
  console.log(W.st.map((s) => `${s.k}:${s.fenster.map((F) => ({ zu: "·", offen: "O", laden: "L", gold: "G" })[F.art]).join("")}${s.art === "terrasse" ? "=" : ""}${s.ereignis ? s.ereignis[0] : ""}`).join(" "));
  for (const [n, a] of Object.entries(STUFEN)) console.log(n, JSON.stringify(gruppe(kern, a)));
  { const S = kern.neuerLauf(kern.neueWelt(wuerfel(3))); const P = pilotBauen(kern).pilotNeu({ verzug: 0.22, vor: 0.95, weit: 3 }); const pl = pilotBauen(kern); const z = []; while (!S.aus && S.ms < 200000) { const a = pl.ziel(S, P); kern.schritt(S, a[0], a[1]); for (const e of S.ereignis) if (e.art === "stock" && [2, 5, 8, 10, 11, 16, 21, 31, 41, 51].includes(e.k)) z.push(`${e.k}:${(S.ms / 1000).toFixed(0)}s`); } console.log("Zeitpunkte", z.join(" "), S.punkte); }
  // Gegenproben
  const dumm = (f, n = 30) => { const l = Array.from({ length: n }, (_, i) => { const S = kern.neuerLauf(kern.neueWelt(wuerfel((i + 1) * 7919))); const r = wuerfel(i + 99); const m = {}; while (!S.aus && S.ms < 300000) { const [a, b] = f(S, r, m); kern.schritt(S, a, b); } return S; }); return `t ${median(l.map((S) => S.ms / 1000)).toFixed(1)} p ${median(l.map((S) => S.punkte))} max ${Math.max(...l.map((S) => S.punkte))}`; };
  console.log("nichts", dumm(() => [false, false]), "| beide", dumm(() => [true, true]), "| links", dumm(() => [true, false]));
  console.log("wild", dumm((S, r, m) => { if (!(m.n > S.tick)) { m.n = S.tick + 5 + r() * 30; m.l = r() < 0.5; m.r = r() < 0.5; } return [m.l, m.r]; }), "| abwechselnd", dumm((S) => (Math.floor(S.tick / 14) % 2 ? [true, false] : [false, true])));
  for (const x of [-3, -2.4, -1.7, -1.2, -0.5, 0.5, 1.2, 1.7, 2.4, 3]) process.stdout.write(`steht ${x}: ${dumm((S) => { S.x = x; S.v = 0; S.goldK = kern.stockBei(kern.mitte(S)); return [false, false]; }, 12)}  `);
  console.log();
}
