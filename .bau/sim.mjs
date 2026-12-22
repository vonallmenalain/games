// Nachgebildete Spieler am Rechenkern. node .bau/sim.mjs [laeufe] [stufe …]
import { readFileSync, existsSync } from "node:fs";
const q = existsSync("fuchs.js") ? readFileSync("fuchs.js", "utf8") : "";
const roh = q.includes("// --- Kern: Anfang ---") && !process.env.ROH ? q : readFileSync(".bau/kern.js", "utf8");
const teil = roh.slice(roh.indexOf("// --- Kern: Anfang ---"), roh.indexOf("// --- Kern: Ende ---"));
export const kern = new Function(`${teil}; return kernBauen(${process.env.KZ || "{}"});`)();
const { K } = kern;
export const wuerfel = (s) => { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const normal = (z) => Math.sqrt(-2 * Math.log(Math.max(1e-9, z()))) * Math.cos(2 * Math.PI * z());
export const STUFEN = {
  neuling: { lag: 0.30, iv: 0.26, streu: 0.07, weit: 0.6, tiefe: 0.3, gier: 0.1, blick: 0.9, dreh: 0.25, patzer: 0.08, haken: 0.25, luft: 0.25 },
  geuebt: { lag: 0.25, iv: 0.19, streu: 0.045, weit: 0.65, tiefe: 0.6, gier: 0.4, blick: 0.5, dreh: 0.14, patzer: 0.03, haken: 0.8, luft: 0.35 },
  koenner: { lag: 0.21, iv: 0.14, streu: 0.03, weit: 0.7, tiefe: 0.8, gier: 0.5, blick: 0.25, dreh: 0.07, patzer: 0.01, haken: 1, luft: 0.4 },
  pilot: { lag: 0, iv: 0.1, streu: 0, weit: 0.75, tiefe: 0.9, gier: 0.8, blick: 0, dreh: 0, patzer: 0, haken: 1, luft: 0.35 },
};
// Der Mensch: Er sieht die Lage von vor `lag` Sekunden (Hunde etwas daneben), denkt sie weiter
// und entscheidet alle `iv` Sekunden; der Druck kommt mit Streuung.
export function lauf(saat, st, bis = 300) {
  const S = kern.neuerLauf(kern.neueWelt(saat));
  const z = wuerfel(saat * 7 + 3);
  let naechst = 0.4, plan = [0, 9, 0], ab = 0, e = 0; const warte = [];
  const zaehl = {};
  while (!S.aus && S.ms < bis * 1000) {
    const t = S.ms / 1000;
    if (t >= naechst) {
      naechst = t + st.iv * (0.8 + 0.4 * z());
      const G = kern.kopie(S);
      for (const D of G.hunde) { D.x += normal(z) * st.blick; D.y += normal(z) * st.blick; D.h += normal(z) * st.dreh; }
      // Was in der Bedenkzeit noch gedrückt ist, läuft weiter.
      for (let k = 0; k < Math.round(st.lag / 0.033) && !G.aus; k += 1) {
        const tt = t + k * 0.033; let pl = plan, a0 = ab;
        for (const w of warte) if (w[0] <= tt) { pl = w[1]; a0 = w[0]; }
        schritt3(G, tt - a0 < pl[1] ? pl[0] : pl[2]);
      }
      let wahl;
      const nah = S.hunde.some((D) => D.z < 10 && D.dist < 6);
      if (z() < st.patzer * (nah ? 1.3 : 0.15)) wahl = kern.ZUEGE[Math.floor(z() * 9)];
      else {
        let best = -1e9;
        for (const zug of kern.ZUEGE) {
          if (zug[0] >= 3 && (S.f.pause > 0.05 || z() > st.haken)) continue;
          const p = kern.wert(G, zug, { dt: 0.033, weit: st.weit, tiefe: st.tiefe, gier: st.gier, luft: st.luft }) + normal(z) * 2 * st.blick;
          if (p > best) { best = p; wahl = zug; }
        }
      }
      warte.push([t + Math.max(0.05, st.lag + normal(z) * st.streu), wahl || kern.ZUEGE[0]]);
    }
    while (warte.length && warte[0][0] <= t) { plan = warte.shift()[1]; ab = t; }
    e = t - ab < plan[1] ? plan[0] : plan[2];
    kern.schritt(S, e);
    for (const ev of S.ereignis) if (ev.art === "ko") zaehl[ev.wo] = (zaehl[ev.wo] || 0) + 1;
  }
  return { t: S.ms / 1000, p: S.punkte, ko: S.ko, huhn: S.huehner, grund: S.grund + (S.wer >= 0 ? `:${kern.ARTEN[S.hunde.find((D) => D.id === S.wer)?.art ?? 0].name}` : ""), r: Math.hypot(S.f.x, S.f.y), beste: S.beste, haken: S.haken, zaehl };
}
function schritt3(G, e) { kern.schritt(G, e, 0.033); }
export const dumm = {
  nichts: () => 0, links: () => 1, rechts: () => 2, hakenHalten: () => 3,
  hakenHaemmern: (t) => (Math.floor(t * 5) % 2 ? 3 : 0),
  wedeln: (t) => (Math.floor(t * 2.5) % 2 ? 1 : 2),
  wild: (t, z, m) => { if (t >= (m.n || 0)) { m.e = Math.floor(z() * 5); m.n = t + 0.1 + z() * 0.4; } return m.e; },
  kreisUndHaken: (t) => (t % 2 < 0.3 ? 3 : 1),
};
export function dummLauf(saat, f, bis = 300) {
  const S = kern.neuerLauf(kern.neueWelt(saat)); const z = wuerfel(saat), m = {};
  while (!S.aus && S.ms < bis * 1000) kern.schritt(S, f(S.ms / 1000, z, m));
  return { t: S.ms / 1000, p: S.punkte, ko: S.ko, grund: S.grund };
}
export const stat = (l, w) => { const v = l.map((r) => r[w]).sort((a, b) => a - b); const q = (k) => v[Math.min(v.length - 1, Math.floor(v.length * k))]; return [q(0.1), q(0.25), q(0.5), q(0.75), q(0.9), v[v.length - 1]].map((x) => Math.round(x * 10) / 10).join(" / "); };
if (process.argv[1].endsWith("sim.mjs")) {
  const n = Number(process.argv[2]) || 30;
  const wer = process.argv.slice(3);
  for (const s of wer.length ? wer : ["dumm", "neuling", "geuebt", "koenner"]) {
    const t0 = Date.now();
    if (s === "dumm") { for (const [k, f] of Object.entries(dumm)) { const l = Array.from({ length: 40 }, (_, i) => dummLauf(i * 7919 + 1, f)); const g = {}; l.forEach((r) => { g[r.grund] = (g[r.grund] || 0) + 1; }); console.log(k.padEnd(14), "t", stat(l, "t"), "| p", stat(l, "p"), "| ko", stat(l, "ko"), JSON.stringify(g)); } continue; }
    const l = Array.from({ length: n }, (_, i) => lauf(i * 104729 + 17, STUFEN[s]));
    const g = {}, zz = {}; l.forEach((r) => { g[r.grund] = (g[r.grund] || 0) + 1; for (const [k, v] of Object.entries(r.zaehl)) zz[k] = (zz[k] || 0) + v; });
    console.log(`${s} (${n}, ${((Date.now() - t0) / 1000).toFixed(0)} s)\n  Zeit   ${stat(l, "t")}\n  Punkte ${stat(l, "p")}\n  Hunde  ${stat(l, "ko")}  Hühner ${stat(l, "huhn")}  Weite ${stat(l, "r")}  Haken ${stat(l, "haken")}\n  Ende ${JSON.stringify(g)}  KO ${JSON.stringify(zz)}`);
  }
}
