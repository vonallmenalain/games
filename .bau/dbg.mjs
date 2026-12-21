import { kernLaden, rng, spiele, STUFEN } from "./mensch.mjs";
const kern = kernLaden()({}); const M = { ...STUFEN.koenner, fehl: 0, daneben: 0 };
let n = 0; const c = {};
for (let i = 0; i < 200; i++) { const x = spiele(kern, 1000 + i, M, i + 1); const a = x.S.W.ab[x.s]?.art; const k = x.grund + ":" + x.taeter + (x.S.taeter?.zieht ? "Z" : "") + " " + a; c[k] = (c[k] || 0) + 1; if (x.S.taeter && !x.S.taeter.zieht && n < 4) { n++; const S = x.S; console.log("Saat", 1000 + i, "Reihe", S.r, S.c, "Tat", S.taeter.art, S.taeter.c, S.taeter.r, "seit Boden", S.tick - S.boden, "kante", S.kante.toFixed(2)); for (let r = S.r + 7; r >= S.r - 5; r--) { const R = S.W.reihen.get(r); let s = ""; for (let q = 0; q < 7; q++) { const f = R.fig[q]; s += (S.c === q && S.r === r ? "@" : r < S.kante ? " " : R.feld[q] === 0 ? " " : R.feld[q] === 2 ? "#" : f ? (f.zieht ? f.art.toUpperCase() : f.art) : R.weg[q] ? "o" : ".") + " "; } console.log(String(r).padStart(4), s); } } }
console.log(c);
