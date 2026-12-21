import { kernBauen, pilotBauen, saatZahl } from "./laden.mjs";
const Z = JSON.parse(process.argv[2] || "{}"); const N = Number(process.argv[3] || 30); const wer = (process.argv[4] || "").split(",").filter(Boolean);
const kern = kernBauen(Z); const K = kern.K; const pilot = pilotBauen(kern);
const st = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
const w = saatZahl(99);
const sin = Math.sin, cos = Math.cos;
// Dumme Strategien: f(t s) → Ziel
const DUMM = {
  nichts: () => [50, 96],
  "kreis r5 1.6Hz": (t) => [50 + 5 * cos(t * 10), 80 + 5 * sin(t * 10)],
  "kreis r8 1.3Hz": (t) => [50 + 8 * cos(t * 8.2), 80 + 8 * sin(t * 8.2)],
  "kreis r12 1Hz": (t) => [50 + 12 * cos(t * 6.3), 80 + 12 * sin(t * 6.3)],
  "wechselkreis 1.1s": (t) => { const p = t / 1.1; const f = p - Math.floor(p); const a = (Math.floor(p) % 2 ? 1 - f : f) * 6.28 * 1.5; return [50 + 8 * cos(a), 80 + 8 * sin(a)]; },
  "achter 1.3Hz": (t) => [50 + 9 * sin(t * 8.2), 80 + 6 * sin(t * 16.4)],
  "hin und her ±10 2Hz": (t) => [50 + 10 * sin(t * 12.6), 80],
  "wild": (t, S, m) => { if (!m.t || t > m.t) { m.t = t + 0.1 + w() * 0.12; m.x = 50 + (w() - 0.5) * 34; m.y = 80 + (w() - 0.5) * 34; } return [m.x, m.y]; },
  "wild ganz": (t, S, m) => { if (!m.t || t > m.t) { m.t = t + 0.15 + w() * 0.25; m.x = 8 + w() * 84; m.y = 8 + w() * 144; } return [m.x, m.y]; },
  "runden rennen": (t) => [50 + 40 * cos(t * 2.4), 80 + 65 * sin(t * 2.4)],
  "ecke wackeln": (t) => [9 + 5 * sin(t * 13), 9 + 4 * cos(t * 11)],
};
function lauf(saat, spieler, max = 260) {
  const S = kern.neuerLauf(kern.neuerPlan(saatZahl(saat)));
  const art = {}; const m = {};
  const P = typeof spieler === "function" ? null : pilot.pilotNeu({ ...spieler, saat: saat * 7 + 3 });
  let wirr = 0, sch = 0; const comb = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  while (!S.aus && S.ms < max * 1000) {
    let z; if (P) { const o = pilot.ziel(S, P); z = [o.x, o.y]; } else z = spieler(S.ms / 1000, S, m);
    kern.schritt(S, kern.eingabe(z[0], z[1]));
    for (const e of S.ereignis) { if (e.art === "wirr") wirr += 1; if (e.art === "schwung") sch += 1; if (e.art === "weg") comb[Math.min(12, e.n)] += 1; }
  }
  return { s: S.ms / 1000, p: S.punkte, g: S.grund, wirr, sch, comb, v: S.vertrieben };
}
const zeig = (n, L) => {
  const s = L.map((r) => r.s).sort((a, b) => a - b), p = L.map((r) => r.p).sort((a, b) => a - b);
  const g = {}; L.forEach((r) => { g[r.g] = (g[r.g] || 0) + 1; });
  const c = L.reduce((a, r) => a.map((x, i) => x + r.comb[i]), Array(13).fill(0));
  console.log(n.padEnd(22), `Zeit ${st(s, 0.1).toFixed(0)}/${st(s, 0.5).toFixed(0)}/${st(s, 0.9).toFixed(0)}/${s[s.length - 1].toFixed(0)} s  Punkte ${st(p, 0.1)}/${st(p, 0.5)}/${st(p, 0.9)}/${p[p.length - 1]}  wirr ${(L.reduce((a, r) => a + r.wirr, 0) / L.length).toFixed(1)}`, JSON.stringify(g), "n:", c.slice(1, 8).join(","));
};
const t0 = Date.now();
if (!wer.length || wer.includes("dumm")) for (const [n, f] of Object.entries(DUMM)) zeig(n, Array.from({ length: Math.min(N, 24) }, (_, i) => lauf(i + 1, f)));
for (const [n, o] of Object.entries({ ...pilot.STUFEN, pilot: {} })) if (!wer.length || wer.includes(n)) zeig(n, Array.from({ length: n === "pilot" ? Math.min(N, 12) : N }, (_, i) => lauf(i + 1, o)));
console.log(((Date.now() - t0) / 1000).toFixed(1), "s");
