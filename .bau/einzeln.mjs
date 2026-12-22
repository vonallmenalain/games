// Jeder Kanal, jede Stufe: Pilot, Mensch, Nichtstun, Hämmern.
import { kern, pilot, MENSCH } from "./kern-laden.mjs";
const { KANAL, IDS } = kern;
const N = Number(process.env.N || 200);
function lauf(id, st, T, seed, ein) {
  const Z = { id, st, film: null, t: 0, f: T ** KANAL[id].hoch10, dauer: 3, uhr: true, aus: 0, bonus: 0, grund: "", ev: "" };
  KANAL[id].neu(Z, st, kern.wuerfel(seed * 7919 + 13), 0);
  const S = { phase: "kanal", nr: 0, Z, T };
  const E = { an: false, li: false, re: false, neu: false, liN: false, reN: false, dx: 0, dy: 0, probe: true };
  let zx = 0, zy = 0, an = false, li = false, re = false, n = 0;
  while (!Z.aus && n < 3000) {
    const e = ein(S, n);
    E.dx = e.zx - zx; E.dy = e.zy - zy; zx = e.zx; zy = e.zy;
    E.neu = e.an && !an; E.liN = e.li && !li; E.reN = e.re && !re; E.an = e.an; E.li = e.li; E.re = e.re; an = e.an; li = e.li; re = e.re;
    const dt = kern.DT * Z.f; Z.t += dt; Z.ev = "";
    KANAL[id].schritt(Z, dt, E);
    if (!Z.aus && Z.t >= Z.dauer) KANAL[id].ende?.(Z);
    n += 1;
  }
  return { ok: Z.aus > 0, bonus: Z.bonus, s: n * kern.DT, grund: Z.grund };
}
const spieler = (art, seed) => { const P = pilot.pilotNeu({ ...art, saat: seed * 31 + 7 }); return (S) => pilot.ein(P, S); };
const nichts = () => () => ({ an: false, li: false, re: false, zx: 0, zy: 0 });
const hammer = (hz) => (_, seed) => { const o = { an: false, li: false, re: false, zx: 0, zy: 0 }; return (S, n) => { const ph = Math.floor((n * 0.011 + seed * 0.0137) * hz * 2); const h = ph % 2 === 0; o.an = h; const l = Math.floor(ph / 2) % 2 === 0; o.li = h && l; o.re = h && !l; if (h) { o.zx += (Math.floor(ph / 4) % 2 ? 1 : -1) * 3; o.zy += (Math.floor(ph / 2) % 2 ? 1 : -1) * 2; } return o; }; };
const dauer = () => () => ({ an: true, li: false, re: true, zx: 0, zy: 0 });
const quote = (id, st, T, f, art) => { let ok = 0, b = 0, s = 0; const g = {}; for (let i = 1; i <= N; i += 1) { const r = lauf(id, st, T, i, f(art, i)); if (r.ok) { ok += 1; b += r.bonus; } else g[r.grund] = (g[r.grund] || 0) + 1; s += r.s; } return { ok: Math.round(100 * ok / N), b: ok ? (b / ok).toFixed(1) : "-", s: (s / N).toFixed(1), g }; };
const Tst = process.env.T ? { 1: +process.env.T, 2: +process.env.T, 3: +process.env.T } : { 1: 1, 2: 1.2, 3: 1.55 };
const nur = process.argv.slice(2);
console.log("Kanal      St | Pilot        | Neuling      | geübt        | Könner       | nichts Hammer6 Hammer3 Dauer  | s");
for (const id of nur.length ? nur : IDS) for (const st of [1, 2, 3]) {
  const T = Tst[st];
  const p = quote(id, st, T, spieler, {});
  const m = Object.values(MENSCH).map((a) => quote(id, st, T, spieler, a));
  const d = [quote(id, st, T, nichts), quote(id, st, T, hammer(6)), quote(id, st, T, hammer(3)), quote(id, st, T, dauer)];
  const z = (q) => `${String(q.ok).padStart(4)} % (${q.b})`.padEnd(13);
  console.log(`${id.padEnd(10)} ${st} | ${z(p)}| ${m.map(z).join("| ")}| ${d.map((q) => String(q.ok).padStart(4)).join("  ")}  | ${p.s} ${m[1].s} ${process.env.G ? JSON.stringify(m[1].g) : ""}`);
}
