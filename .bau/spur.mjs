import { kern, lauf, STUFEN } from "./sim.mjs";
const { K } = kern;
const o = { weit: 0.75, tiefe: 0.9, gier: 1.2, luft: 0.25, dt: 0.033 };
let gez = 0;
for (let i = 0; i < 60 && gez < 4; i += 1) {
  const saat = i * 104729 + 17, S = kern.neuerLauf(kern.neueWelt(saat));
  let zug = kern.ZUEGE[0], ab = 0, log = [];
  while (!S.aus && S.ms < 14000) {
    const t = S.ms / 1000;
    if (t - ab >= 0.066) { let b = -1e9; for (const z of kern.ZUEGE) { if (z[0] >= 3 && S.f.pause > 0.05) continue; const p = kern.wert(S, z, o); if (p > b) { b = p; zug = z; } } ab = t; log.push(`${t.toFixed(2)} (${S.f.x.toFixed(1)},${S.f.y.toFixed(1)}) h${S.f.h.toFixed(2)} v${Math.hypot(S.f.vx, S.f.vy).toFixed(1)} zug${zug} w${b.toFixed(0)} hund ${S.hunde.filter((D) => D.z < 10).map((D) => D.dist.toFixed(1))}`); }
    kern.schritt(S, t - ab < zug[1] ? zug[0] : zug[2]);
  }
  if (S.aus) { gez += 1; const B = kern.kachelBei(S.W, S.f.x, S.f.y).b.filter((b) => Math.hypot(b.x - S.f.x, b.y - S.f.y) < 4).map((b) => `(${b.x.toFixed(1)},${b.y.toFixed(1)} r${b.r})`); console.log("--- saat", saat, S.grund, (S.ms / 1000).toFixed(2), B.join(" ")); console.log(log.slice(-9).join("\n")); }
}
