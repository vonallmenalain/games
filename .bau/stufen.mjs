import { kernBauen, pilotBauen, saatZahl } from "./laden.mjs";
const kern = kernBauen(JSON.parse(process.argv[2] || "{}")), pilot = pilotBauen(kern);
const N = Number(process.argv[3] || 24);
for (const t of process.argv.slice(4)) {
  const o = pilot.STUFEN[t] || JSON.parse(t); const L = [], g = {}; let w = 0; const c = Array(9).fill(0);
  for (let s = 1; s <= N; s += 1) {
    const S = kern.neuerLauf(kern.neuerPlan(saatZahl(s))), P = pilot.pilotNeu({ ...o, saat: s * 7 + 3 });
    while (!S.aus && S.ms < 400000) { const z = pilot.ziel(S, P); kern.schritt(S, kern.eingabe(z.x, z.y)); for (const e of S.ereignis) { if (e.art === "wirr") w += 1; if (e.art === "weg") c[Math.min(8, e.n)] += 1; } }
    L.push([S.ms / 1000, S.punkte]); g[S.grund] = (g[S.grund] || 0) + 1;
  }
  const a = L.map((l) => l[0]).sort((x, y) => x - y), b = L.map((l) => l[1]).sort((x, y) => x - y); const q = (A, p) => Math.round(A[Math.min(A.length - 1, Math.floor(A.length * p))]);
  console.log(t.slice(0, 90).padEnd(20), `Zeit ${[0.1, 0.25, 0.5, 0.75, 0.9, 1].map((p) => q(a, p)).join("/")}  Punkte ${[0.1, 0.25, 0.5, 0.75, 0.9, 1].map((p) => q(b, p)).join("/")}`, JSON.stringify(g), `wirr ${(w / N).toFixed(1)} n ${c.slice(1).join(",")}`);
}
