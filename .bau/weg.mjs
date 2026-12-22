// Ist der Weg überall ein Rösselsprung, nie bedroht (auch nicht von ziehenden an beiden Enden)?
import { kernLaden, rng } from "./mensch.mjs";
const kern = kernLaden()({});
const n = +(process.argv[2] || 60), bis = +(process.argv[3] || 400);
const f = { luecke: 0, bedroht: 0, loch: 0 }, wo = {}; let ab = 0, tMax = 0;
for (let i = 1; i <= n; i += 1) {
  const W = kern.neueWelt(rng(i * 7919));
  while (W.ab[W.gebaut - 1].r1 < bis) { const q = performance.now(); kern.weltBis(W, W.ab[W.gebaut - 1].r1); tMax = Math.max(tMax, performance.now() - q); }
  ab += W.gebaut;
  for (let k = 1; k < W.weg.length; k += 1) {
    const a = W.weg[k - 1], b = W.weg[k];
    if (b.r > bis) break;
    if (!kern.SPRUENGE.some(([c, r]) => a.c + c === b.c && a.r + r === b.r)) { f.luecke += 1; const A = W.ab[W.reihen.get(b.r).s], V = W.ab[W.reihen.get(a.r).s]; const s = `${V.art}>${A.art}`; wo[s] = (wo[s] || 0) + 1; if (f.luecke < 4) console.log("Saat", i, a, b, s, "w", A.w0, A.w1); }
    if (kern.feldAt(W, b.c, b.r) !== 1) f.loch += 1;
  }
  const S = kern.neuerLauf(W); S.kante = -5;
  for (const p of W.weg) { if (p.r > bis - 10) break; if (kern.bedroher(S, p.c, p.r)) f.bedroht += 1; }
}
console.log(f, wo, "Abschnitte", ab, "Bau max ms", tMax.toFixed(1));
