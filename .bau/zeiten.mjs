process.env.KERN = "1"; process.argv[1] ||= "x";
const { kern, pilot } = await import("./sim.mjs");
const m = {};
for (let i = 0; i < 20; i++) { const S = kern.neuerLauf(kern.neueWelt(1000 + i * 77)); const p = pilot.pilotNeu(); const t = []; while (!S.aus && S.ms < 120000) { kern.schritt(S, pilot.tippt(S, p)); t.push([S.x, S.ms]); }
  for (const [a, nr] of Object.entries(S.W.erste)) { const x = S.W.z[nr].x0; const q = t.find((e) => e[0] >= x); if (q) (m[a] ||= []).push(q[1] / 1000); }
  if (i === 0) console.log([10, 20, 30, 45, 60, 90, 119].map((s) => { const q = t[Math.round(s * 1000 / 11) - 1]; return `${s}s:${q[0].toFixed(0)}m v${kern.tempo(q[0]).toFixed(1)}`; }).join(" ")); }
console.log(Object.entries(m).map(([a, l]) => `${a} ${(l.reduce((x, y) => x + y) / l.length).toFixed(1)}`).join(", "));
