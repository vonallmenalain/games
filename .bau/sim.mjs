// node .bau/sim.mjs [läufe] [--kern] – nachgebildete Spieler am reinen Kern
import { readFileSync, existsSync } from "node:fs";
const quelle = existsSync("apfelschuss.js") && !process.argv.includes("--kern") ? readFileSync("apfelschuss.js", "utf8") : readFileSync(".bau/kern.js", "utf8");
const a = quelle.indexOf("// --- Kern: Anfang ---"), b = quelle.indexOf("// --- Kern: Ende ---");
export const { kernBauen, pilotBauen } = new Function(`${quelle.slice(a, b)}; return { kernBauen, pilotBauen };`)();
const Z = JSON.parse(process.env.KK || "{}");
export const kern = kernBauen(Z), K = kern.K, pilot = pilotBauen(kern);
export const welt = (s) => kern.neueWelt(kern.wuerfel(s));
export function lauf(saat, art, max = 400) {
  const S = kern.neuerLauf(welt(saat)), p = art.hand ? null : pilot.pilotNeu({ saat: saat * 31 + 7, ...art });
  let luft = 0;
  while (!S.aus && S.ms < max * 1000) {
    kern.schritt(S, art.hand ? art.hand(S) : pilot.hand(S, p));
    luft = Math.max(luft, S.dinge.length);
  }
  return { s: S.ms / 1000, p: S.punkte, k: S.k, typ: S.A.typ, grund: S.grund, aepfel: S.aepfel, mehr: S.mehr, gold: S.gold, schuesse: S.schuesse, bolzen: S.abgeschossen, luft };
}
export const STUFEN = {
  pilot: { mut: 2.4, geduld: 0.45 },
  neuling: { sicht: 0.34, pause: 0.9, winkel: 5.5, zeit: 0.065, halt: 0.5, haltS: 0.4, mut: 0, neu: 0.6 },
  geuebt: { sicht: 0.28, pause: 0.62, winkel: 3.2, zeit: 0.05, halt: 0.9, haltS: 0.25, mut: 0.8, geduld: 0.3, neu: 0.35 },
  koenner: { sicht: 0.23, pause: 0.45, winkel: 1.9, zeit: 0.035, halt: 1, haltS: 0.13, mut: 1.8, geduld: 0.42, neu: 0.15 },
};
export const q = (l, p) => { const s = [...l].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
export function zeile(name, L) {
  const g = {}; L.forEach((r) => { const n = r.grund + "@" + r.typ; g[n] = (g[n] || 0) + 1; });
  const s = L.map((r) => r.s), p = L.map((r) => r.p), sum = (f) => L.reduce((x, r) => x + f(r), 0);
  console.log(name.padEnd(8), "s", [0.1, 0.25, 0.5, 0.75, 0.9].map((v) => q(s, v).toFixed(0)).join("/"), " P", [0.1, 0.25, 0.5, 0.75, 0.9].map((v) => q(p, v)).join("/"), " max", Math.max(...s).toFixed(0), Math.max(...p), " k", q(L.map((r) => r.k), 0.5), " Äpfel/Bolzen", (sum((r) => r.aepfel) / sum((r) => r.bolzen)).toFixed(2), "mehr/Äpfel", (sum((r) => r.mehr) / Math.max(1, sum((r) => r.aepfel))).toFixed(2), " luft", q(L.map((r) => r.luft), 0.5), JSON.stringify(Object.fromEntries(Object.entries(g).sort((x, y) => y[1] - x[1]).slice(0, 6))));
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const N = Number(process.argv[2]) || 40, t0 = Date.now();
  for (const [n, art] of Object.entries(STUFEN)) zeile(n, Array.from({ length: n === "pilot" ? Math.min(12, N) : N }, (_, i) => lauf((i + 1) * 7919, art)));
  const zu = (f) => ({ hand: f });
  let r = 1; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  const dumm = {
    nichts: zu(() => null), oben: zu((S) => ({ q: 1023, st: 15, los: S.tick % 28 === 0 })),
    wild: zu((S) => ({ q: Math.floor(200 + rnd() * 1650), st: 15, los: S.tick % 28 === 0 })),
    faecher: zu((S) => ({ q: Math.floor(1023 + 600 * Math.sin(S.tick / 30)), st: 15, los: S.tick % 28 === 0 })),
  };
  for (const [n, art] of Object.entries(dumm)) zeile(n, Array.from({ length: 30 }, (_, i) => lauf((i + 1) * 7919, art)));
  console.log("Zeit", ((Date.now() - t0) / 1000).toFixed(1));
}
