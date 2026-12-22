// Ganze Läufe: Neuling, geübt, Könner, Pilot und die dummen Strategien.
import { kern, pilot, MENSCH } from "./kern-laden.mjs";
const N = Number(process.env.N || 60);
function lauf(saat, wer) {
  const S = kern.neuerLauf(saat * 104729);
  let n = 0;
  while (!S.aus && S.ms < 600000) { const e = wer(S, n); e.probe = S.tick % 3 === 0; kern.schritt(S, e); n += 1; }
  return { t: S.ms / 1000, p: S.punkte, k: S.kanaele, f: S.filme, g: S.zuletzt, T: S.T, b: S.bonus };
}
const sp = (art) => (i) => { const P = pilot.pilotNeu({ ...art, saat: i * 131 + 5 }); return (S) => pilot.ein(P, S); };
const hammer = (hz) => (i) => { const o = { an: false, li: false, re: false, zx: 0, zy: 0 }; return (S, n) => { const ph = Math.floor((n * 0.011 + i * 0.0137) * hz * 2); const h = ph % 2 === 0; o.an = h; const l = Math.floor(ph / 2) % 2 === 0; o.li = h && l; o.re = h && !l; return o; }; };
const fest = (e) => () => () => e;
const gr = { Pilot: null, ...MENSCH };
const mitte = (l) => l.slice().sort((a, b) => a - b);
const q = (l, k) => mitte(l)[Math.floor((l.length - 1) * k)];
const zeig = (name, f, n = N) => {
  const R = Array.from({ length: n }, (_, i) => lauf(i + 1, f(i + 1)));
  const t = R.map((r) => r.t), p = R.map((r) => r.p), k = R.map((r) => r.k);
  console.log(`${name.padEnd(10)} Zeit ${q(t, 0.1).toFixed(0)}/${q(t, 0.5).toFixed(0)}/${q(t, 0.9).toFixed(0)}/${Math.max(...t).toFixed(0)} s  Punkte ${q(p, 0.1)}/${q(p, 0.5)}/${q(p, 0.9)}/${Math.max(...p)}  Kanäle ${q(k, 0.1)}/${q(k, 0.5)}/${q(k, 0.9)}  T ${q(R.map((r) => r.T), 0.5).toFixed(2)} Filme ${q(R.map((r) => r.f), 0.5)}  verschiedene Punktzahlen ${new Set(p).size}/${n}`);
  if (process.env.G) { const g = {}; R.forEach((r) => { g[r.g] = (g[r.g] || 0) + 1; }); console.log("   zuletzt:", Object.entries(g).sort((a, b) => b[1] - a[1]).map(([a, b]) => `${a} ${b}`).join(", ")); }
};
for (const [n, a] of Object.entries(MENSCH)) zeig(n, sp(a));
zeig("Pilot", sp({}), 6);
zeig("nichts", fest({ an: false, li: false, re: false, zx: 0, zy: 0 }));
zeig("Dauer", fest({ an: true, li: false, re: true, zx: 0, zy: 0 }));
zeig("Hämmern 3", hammer(3)); zeig("Hämmern 6", hammer(6)); zeig("Hämmern 10", hammer(10));
