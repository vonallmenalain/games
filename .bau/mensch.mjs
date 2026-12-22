// Nachgebildete Menschen im reinen Rechenkern: sehen nur das Bild, reagieren verzögert, lesen Neues langsamer.
import { readFileSync } from "node:fs";
import path from "node:path";
const HIER = path.dirname(new URL(import.meta.url).pathname);
export function kernLaden() {
  let t;
  try { t = readFileSync(path.join(HIER, "../roesselsprung.js"), "utf8"); } catch { t = null; }
  if (!t || !t.includes("--- Kern: Anfang ---")) t = readFileSync(path.join(HIER, "kern.js"), "utf8");
  const a = t.indexOf("  // --- Kern: Anfang ---"), b = t.indexOf("  // --- Kern: Ende ---");
  return new Function(`${t.slice(a, b)}; return kernBauen;`)();
}
export function rng(s) { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const STUFEN = {
  neuling: { denk: 1150, streu: 300, fehl: 2.0, daneben: 0.012, tiefe: 0, gier: 0.5, neu: 700 },
  geuebt: { denk: 720, streu: 180, fehl: 1.0, daneben: 0.006, tiefe: 1, gier: 0.8, neu: 250 },
  koenner: { denk: 430, streu: 100, fehl: 0.22, daneben: 0.003, tiefe: 2, gier: 1, neu: 80 },
};
// Wie oft er eine Bedrohung ohne Tönung übersieht.
const SCHWER = { b: 0.05, s: 0.1, l: 0.07, t: 0.045, d: 0.075, k: 0.03 };
export function spiele(kern, saat, M, wuerfelSaat, { bis = 300, protokoll = null } = {}) {
  const { K, SPRUENGE } = kern;
  const W = kern.neueWelt(rng(saat));
  const S = kern.neuerLauf(W);
  const z = rng(wuerfelSaat * 7919 + 13);
  const gauss = () => { let s = 0; for (let i = 0; i < 6; i += 1) s += z(); return (s - 3) / 0.707; };
  const gesehen = new Set();
  // Was er von einem Feld hält: gemerkt je Feld und Figur, damit er sich nicht bei jedem Blick neu irrt.
  const urteil = new Map();
  const sehe = (c, r) => {
    if (kern.da(S, c, r) !== kern.FELD) return 9;
    const f = kern.figurBei(S, c, r);
    if (f?.art === "k") return 0;
    const t = kern.bedroher(S, c, r, f);
    if (!t) return 0;
    const h = kern.hilfe(S, t);
    const key = `${c},${r},${t.id},${h > 0.25 ? 1 : 0}`;
    if (!urteil.has(key)) {
      const weit = Math.max(Math.abs(t.c - c), Math.abs(t.r - r));
      const p = h > 0.25 ? 0.006 * M.fehl : Math.min(0.5, (SCHWER[t.art] + 0.012 * weit) * M.fehl * (gesehen.has(t.art) ? 1 : 1.6) / sorgfalt);
      urteil.set(key, z() < p ? 0 : 1);
    }
    return urteil.get(key);
  };
  // Eine ziehende Figur: Der Pfeil am Boden zeigt, wohin sie als Nächstes geht – dorthin schaut er auch.
  const gleichBedroht = (c, r, inMs) => {
    for (let i = S.ab; i < S.W.figuren.length; i += 1) {
      const f = S.W.figuren[i];
      if (!f.zieht || f.weg) continue;
      if (f.r0 > r + 8) break;
      const rest = f.T - ((S.ms + f.off) % f.T);
      if (rest > inMs) continue;
      const x = f.c === f.c0 && f.r === f.r0 ? f.c1 : f.c0, y = f.c === f.c0 && f.r === f.r0 ? f.r1 : f.r0;
      const dc = c - x, dr = r - y, m = Math.max(Math.abs(dc), Math.abs(dr));
      if (!m || m > K.REICH) continue;
      const gerade = dc === 0 || dr === 0, schraeg = Math.abs(dc) === Math.abs(dr);
      if (!((gerade && f.art !== "l") || (schraeg && f.art !== "t"))) continue;
      let frei = true;
      for (let j = 1; j < m && frei; j += 1) { const u = x + Math.sign(dc) * j, v = y + Math.sign(dr) * j; const g = kern.figurBei(S, u, v); if (kern.da(S, u, v) !== kern.FELD || (g && g !== f)) frei = false; }
      const key = `z${c},${r},${f.id}`;
      if (frei) { if (!urteil.has(key)) urteil.set(key, z() < 0.07 * M.fehl / sorgfalt ? 0 : 1); if (urteil.get(key)) return true; }
    }
    return false;
  };
  // Der Wert eines Feldes: Reihen, Beute, und ob es von dort weitergeht.
  const wert = (c, r, tiefe) => {
    let best = -3;
    for (let k = 0; k < 8; k += 1) {
      const x = c + SPRUENGE[k][0], y = r + SPRUENGE[k][1];
      if (sehe(x, y)) continue;
      const f = kern.figurBei(S, x, y);
      let w = SPRUENGE[k][1] * 1 + (f ? kern.WERT[f.art] * M.gier * 0.55 : 0);
      if (tiefe > 0) w += 0.8 * wert(x, y, tiefe - 1);
      if (w > best) best = w;
    }
    return best;
  };
  let naechst = 0, wahl = -1, sorgfalt = 1;
  let ticks = 0;
  const denkzeit = (c, r, plus = 0) => {
    // Neues auf dem Bild kostet einmal Zeit.
    let extra = 0;
    for (const f of S.W.figuren) if (!f.weg && f.r0 <= S.hoch + 7 && f.r0 >= S.hoch - 1 && !gesehen.has(f.art + (f.zieht ? "z" : ""))) { gesehen.add(f.art + (f.zieht ? "z" : "")); extra += M.neu; }
    // Unter Druck etwas schneller, aber nie unter drei Vierteln; im leeren Feld auch.
    const luft = (r - S.kante) / kern.tempo(S.hoch) * 1000;
    const eile = Math.max(0.74, Math.min(M.tiefe ? 1.45 : 1.05, luft / 2000)) * (S.hoch < 5 ? 0.85 : 1);
    sorgfalt = Math.pow(eile, 1.6);
    return Math.max(M.denk * 0.55, (M.denk + gauss() * M.streu * 0.6) * eile) + extra + plus;
  };
  naechst = denkzeit(3, 0);
  const max = Math.round(bis * 1000 / K.TAKT_MS);
  while (!S.aus && ticks < max) {
    ticks += 1;
    kern.auftritte(S);
    if (S.ms >= naechst && !S.schlange.length && !S.aus) {
      const p = kern.absprung(S);
      let best = null;
      for (let k = 0; k < 8; k += 1) {
        const c = p.c + SPRUENGE[k][0], r = p.r + SPRUENGE[k][1];
        if (sehe(c, r)) continue;
        const f = kern.figurBei(S, c, r);
        let w = SPRUENGE[k][1] + (f ? kern.WERT[f.art] * M.gier * 0.55 : 0) + z() * 0.3;
        if (M.tiefe > 0) w += 0.8 * wert(c, r, M.tiefe - 1);
        // In die Bruchkante springt niemand freiwillig.
        if (r < S.kante + 0.8) w -= 6;
        if (gleichBedroht(c, r, 165 + M.denk * 1.1)) w -= 5;
        if (!best || w > best.w) best = { k, w };
      }
      if (best) {
        let k = best.k;
        if (z() < M.daneben) k = [k ^ 1, (k + 2) % 8][Math.floor(z() * 2)];
        kern.eingabe(S, k);
        naechst = S.ms + denkzeit(p.c, p.r);
      } else naechst = S.ms + 200;
    }
    kern.schritt(S);
  }
  return { ms: S.ms, punkte: S.punkte, hoch: S.hoch, beute: S.beute, grund: S.grund, taeter: S.taeter?.art || "", s: S.W.reihen.get(S.r)?.s ?? -1, g: S.geschlagen, S };
}
const q = (l, p) => { const s = [...l].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
export function bericht(kern, n = 40, stufen = STUFEN) {
  for (const [name, M] of Object.entries(stufen)) {
    const L = Array.from({ length: n }, (_, i) => spiele(kern, 1000 + i, M, i + 1));
    const T = L.map((x) => x.ms / 1000), P = L.map((x) => x.punkte);
    const gr = {}; for (const x of L) { const k = x.grund + (x.taeter ? ":" + x.taeter : ""); gr[k] = (gr[k] || 0) + 1; }
    const ab = {}; for (const x of L) { const a = x.S.W.ab[x.s]?.art; ab[a] = (ab[a] || 0) + 1; }
    console.log(name.padEnd(9), "s:", [0.1, 0.5, 0.9, 0.99].map((p) => q(T, p).toFixed(0)).join("/"), "Punkte:", [0.1, 0.5, 0.9, 0.99].map((p) => q(P, p)).join("/"), "Reihe:", q(L.map((x) => x.hoch), 0.5), "Beute:", q(L.map((x) => x.beute), 0.5), JSON.stringify(gr), JSON.stringify(ab));
  }
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const Z = process.argv[2] ? JSON.parse(process.argv[2]) : {};
  const kern = kernLaden()(Z);
  const t0 = performance.now();
  bericht(kern, Number(process.argv[3] || 40));
  console.log(`${((performance.now() - t0) / 1000).toFixed(1)} s`);
  // Dumme Strategien
  const dumm = { zufall: (S, z) => { const l = kern.sprungziele(S); return l[Math.floor(z() * l.length)]?.k ?? -1; }, vorwaerts: (S, z) => { const l = kern.sprungziele(S).filter((x) => x.k < 4); return l[Math.floor(z() * l.length)]?.k ?? -1; }, immerlinks: () => -1 };
  for (const [name, f] of Object.entries(dumm)) for (const takt of [200, 600]) {
    const R = [];
    for (let i = 0; i < 40; i += 1) {
      const S = kern.neuerLauf(kern.neueWelt(rng(1000 + i))); const z = rng(i + 5); let w = 0;
      while (!S.aus && S.ms < 200000) { kern.schritt(S); w += 11; if (w >= takt) { w = 0; kern.eingabe(S, f(S, z)); } }
      R.push([S.punkte, S.ms / 1000]);
    }
    console.log("dumm", name, takt, "Punkte", q(R.map((x) => x[0]), 0.5), "90%", q(R.map((x) => x[0]), 0.9), "s", q(R.map((x) => x[1]), 0.5).toFixed(1));
  }
}
