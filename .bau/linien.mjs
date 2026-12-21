import { kern, welt, K } from "./sim.mjs";
const f = {};
for (let s = 1; s <= 30; s += 1) { const W = welt(s * 104729); for (let k = 0; k < 40; k += 1) { const A = kern.abschnitt(W, k); (f[k] ||= []).push({ n: A.linien.length, f: A.linien.map((l) => l.f), t: A.linien.map((l) => l.t), a: A.wuerfe.filter((w) => w.art === "apfel").length, d: A.dauer, mit: A.mit.join() }); } }
const m = (l) => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0;
let T = 0;
for (const [k, L] of Object.entries(f)) { T += m(L.map((x) => x.d)); console.log(k, kern.typVon(+k), "q", kern.schwere(+k).toFixed(2), "Äpfel", m(L.map((x) => x.a)).toFixed(1), "dauer", (m(L.map((x) => x.d)) / 1000).toFixed(1), "je s", (m(L.map((x) => x.a)) / Math.max(1, m(L.map((x) => x.d))) * 1000).toFixed(2), "Linien", m(L.map((x) => x.n)).toFixed(1), "offen", m(L.flatMap((x) => x.f)).toFixed(0), "min", Math.min(...L.flatMap((x) => x.f), 999), "nach", m(L.flatMap((x) => x.t)).toFixed(2)); }
