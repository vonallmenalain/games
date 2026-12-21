import { kernBauen, saatZahl } from "./laden.mjs";
const Z = JSON.parse(process.argv[2] || "{}");
const kern = kernBauen(Z); const K = kern.K; const z = saatZahl(5);
const mj = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * u * (10 + u * (-15 + 6 * u)); };
// Handbewegungen mit menschlichem Verlauf (Ruck-minimal): Liste von [Dauer s, dx, dy] nacheinander
const G = {
  "Stoss 20 in 150 ms": [[0.15, 20, 0]],
  "Stoss 12 in 110 ms": [[0.11, 12, 0]],
  "Stoss 18 und zurück": [[0.14, 18, 0], [0.16, -18, 0]],
  "Gegenruck −10, +20": [[0.1, -10, 0], [0.16, 20, 0]],
  "Bogen 14/14": [[0.11, 14, 0], [0.13, 0, 14]],
  "Schritt 10 in 300 ms": [[0.3, 10, 0]],
  "Gehen 30 in 1 s": [[1, 30, 0]],
};
for (const [n, teile] of Object.entries(G)) {
  let vm = 0, vmin = 1e9, zeit = 0, vorn = 0, ueber = 0, weit = 0; const N = 60; const bsp = [];
  for (let j = 0; j < N; j += 1) {
    const S = kern.neuerLauf(kern.neuerPlan(saatZahl(1))); S.plan.liste.length = 0; S.pi = 1e9; S.plan.reicheBis = () => {};
    const w = z() * 6.283, r = 3 + z() * 6; S.bx = S.x + Math.cos(w) * r; S.by = S.y + Math.sin(w) * r;
    let max = 0, vo = 0, zt = 0;
    for (let i = 0; i < 36; i += 1) {
      const t = (i + 1) * 0.033; let x = 0, y = 0, t0 = 0;
      for (const [d, dx, dy] of teile) { const u = mj((t - t0) / d); x += dx * u; y += dy * u; t0 += d; }
      kern.schritt(S, kern.eingabe(50 + x, 96 + y));
      const v = kern.tempo(S); if (v > max) max = v;
      if (v >= K.SCHNELL) { zt += 33; const f = S.bx - S.x; if (f > vo) vo = f; weit = Math.max(weit, Math.hypot(S.bx - S.x, S.by - S.y)); }
      if (j === 0) bsp.push(v.toFixed(0));
    }
    vm += max / N; vmin = Math.min(vmin, max); zeit += zt / N; vorn += vo / N; if (max >= K.SCHNELL) ueber += 1;
  }
  console.log(n.padEnd(24), `v Mittel ${vm.toFixed(0)} min ${vmin.toFixed(0)} schnell in ${(ueber / N * 100).toFixed(0)}% für ${zeit.toFixed(0)} ms, reicht nach vorn ${vorn.toFixed(1)}, weit ${weit.toFixed(1)} |`, bsp.slice(0, 18).join(" "));
}
