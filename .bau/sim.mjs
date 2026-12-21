import { readFileSync } from "node:fs";
const quelle = readFileSync(process.env.KERN || ".bau/kern.js", "utf8");
const a = quelle.indexOf("// --- Kern: Anfang ---"), b = quelle.indexOf("// --- Kern: Ende ---");
export const kernBauen = new Function(`${quelle.slice(a, b)}\nreturn kernBauen;`)();
const gauss = (r) => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
// Ein nachgebildeter Mensch: er plant die nächsten Gegner nach geschätzter Ankunft, hat je Stich
// eine Bedenkzeit (denk), streut beim Zielen (streu), verwechselt selten die Seite (irr) und
// reagiert auf Unerwartetes nach reakt.
export function mensch(kern, saat, art, tMax = 400) {
  const { K } = kern;
  const r = kern.wuerfel(saat * 31 + 7);
  const S = kern.neuerLauf(kern.neueWelt(saat));
  const plan = new Map(); const gesehen = {};
  let bereit = 0, letzte = 0, gewohnt = 0;
  const ev = {};
  while (!S.aus && S.ms < tMax * 1000) {
    const t = S.ms / 1000;
    if (S.tick % 2 === 0 && t >= bereit && S.ms >= S.offen + art.reakt * 1000 * (S.offen ? 1 : 0)) {
      let ziel = null;
      if (S.duell) {
        const st = S.duell.D.streiche[S.duell.i];
        if (st) {
          const k = `d${S.duell.D.nr}.${st.i}`;
          if (!plan.has(k)) plan.set(k, { t: st.T + gauss(r) * art.streu + art.ziel * 0.3, irr: r() < art.irr * 1.2 });
          const p = plan.get(k);
          if (t >= p.t) ziel = { seite: p.irr ? -st.seite : st.seite, p, art: "d" };
        }
      } else {
        // Der nächste nach geschätzter Ankunft (jeder einmal geschätzt).
        let best = null, bt = 1e9;
        for (const f of S.da) {
          if (f.weg || t < f.ab) continue;
          const k = `${f.id}.${f.stufe}`;
          if (!plan.has(k)) {
            const erst = !(gesehen[f.art] >= 2) && f.art !== "g";
            gesehen[f.art] = (gesehen[f.art] || 0) + 1;
            const T = f.stufe === 1 ? (f.art === "m" ? f.landet + 0.05 : f.getroffen + 0.12) : f.T;
            // Neues liest er beim ersten Mal langsamer; das Messer und der Schild verlangen eine Reaktion.
            const extra = (erst ? art.neu : 0) + (f.art === "s" ? art.reakt * 0.55 : f.art === "w" ? art.reakt * 0.2 : 0);
            plan.set(k, { t: T + art.ziel + gauss(r) * art.streu + extra, sicht: T + gauss(r) * art.schaetz, irr: r() < art.irr * (f.art === "g" ? 1 : 2) + (erst ? art.irrNeu : 0) });
          }
          const p = plan.get(k);
          if (p.t < bt) { bt = p.t; best = { f, p }; }
        }
        if (best && t >= best.p.t) ziel = { seite: best.p.irr ? -best.f.seite : best.f.seite, p: best.p, art: best.f.art };
      }
      if (ziel) {
        kern.tippen(S, ziel.seite);
        if (ziel.p.irr) { ziel.p.irr = false; ziel.p.t = t + art.reakt * 0.6; }
        else ziel.p.t = t + 0.25;
        const denk = ziel.art === "d" ? art.denk * 0.85 : art.denk * (ziel.art === "g" ? 1 : 1.2);
        bereit = t + Math.max(0.1, denk * (ziel.seite === letzte ? 0.75 : 1) * (1 + gauss(r) * 0.18));
        letzte = ziel.seite;
      }
    }
    kern.schritt(S);
    for (const e of S.ereignis) if (e.art === "fehl") ev[e.wie] = (ev[e.wie] || 0) + 1;
  }
  return { t: S.ms / 1000, p: S.punkte, g: S.gegner, sp: S.spitzen, d: S.duelle, grund: S.grund, fehl: S.fehl, ev, bogen: S.bogen };
}
export const ARTEN = {
  neuling: { denk: 0.40, reakt: 0.34, streu: 0.085, ziel: 0.24, schaetz: 0.14, irr: 0.035, irrNeu: 0.35, neu: 0.32 },
  zehnte: { denk: 0.31, reakt: 0.30, streu: 0.07, ziel: 0.15, schaetz: 0.1, irr: 0.018, irrNeu: 0.1, neu: 0.12 },
  geuebt: { denk: 0.255, reakt: 0.27, streu: 0.055, ziel: 0.09, schaetz: 0.07, irr: 0.01, irrNeu: 0, neu: 0 },
  koenner: { denk: 0.195, reakt: 0.235, streu: 0.038, ziel: 0.05, schaetz: 0.05, irr: 0.0045, irrNeu: 0, neu: 0 },
  spitze: { denk: 0.165, reakt: 0.22, streu: 0.03, ziel: 0.035, schaetz: 0.04, irr: 0.002, irrNeu: 0, neu: 0 },
};
export const q = (l, k) => { const s = [...l].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(k * s.length))]; };
if (process.argv[1].endsWith("sim.mjs")) {
  const kern = kernBauen(JSON.parse(process.env.Z || "{}"));
  const N = 60;
  for (const [name, art] of Object.entries(ARTEN)) {
    const l = Array.from({ length: N }, (_, i) => mensch(kern, i * 7919 + 13, art));
    const g = {}; l.forEach((x) => { g[x.grund] = (g[x.grund] || 0) + 1; });
    console.log(name.padEnd(8), "Zeit", [0.1, 0.25, 0.5, 0.75, 0.9, 1].map((k) => q(l.map((x) => x.t), k).toFixed(0)).join("/"), " Punkte", [0.1, 0.5, 0.9, 1].map((k) => q(l.map((x) => x.p), k)).join("/"), " Spitzen%", Math.round(100 * l.reduce((s, x) => s + x.sp, 0) / l.reduce((s, x) => s + x.g + 0.01, 0)), " fehl", (l.reduce((s, x) => s + x.fehl, 0) / N).toFixed(1), JSON.stringify(g));
  }
  // Der Pilot, und einer, der immer erst spät sticht.
  for (const [name, f] of [["pilot 12", (S) => kern.pilot(S, 12)], ["pilot 120", (S) => kern.pilot(S, 120)], ["pilot 200", (S) => kern.pilot(S, 200)]]) {
    const l = Array.from({ length: 40 }, (_, i) => { const S = kern.neuerLauf(kern.neueWelt(i * 104729 + 5)); let letzt = -1e9; while (!S.aus && S.ms < 300000) { const d = f(S); if (d && S.ms - letzt >= 150) { kern.tippen(S, d); letzt = S.ms; } kern.schritt(S); } return { t: S.ms / 1000, p: S.punkte, g: S.grund, f: S.fehl }; });
    console.log(name.padEnd(10), "Zeit", [0, 0.1, 0.5, 1].map((k) => q(l.map((x) => x.t), k).toFixed(0)).join("/"), "Punkte", q(l.map((x) => x.p), 0.5), "fehl", l.reduce((s, x) => s + x.f, 0), JSON.stringify(l.reduce((a, x) => (a[x.g] = (a[x.g] || 0) + 1, a), {})));
  }
  const dumm = { nichts: () => 0, links: (S) => (S.tick % 9 === 0 ? -1 : 0), "hämmern LR 90ms": (S) => (S.tick % 8 === 0 ? ((S.tick / 8) % 2 ? 1 : -1) : 0), "LR 200ms": (S) => (S.tick % 18 === 0 ? ((S.tick / 18) % 2 ? 1 : -1) : 0), "LR 400ms": (S) => (S.tick % 36 === 0 ? ((S.tick / 36) % 2 ? 1 : -1) : 0), "zufall 300ms": (S, r) => (S.tick % 27 === 0 ? (r() < 0.5 ? 1 : -1) : 0), "beide zugleich 250": (S) => (S.tick % 23 === 0 ? 1 : S.tick % 23 === 1 ? -1 : 0) };
  for (const [name, f] of Object.entries(dumm)) {
    const l = Array.from({ length: 40 }, (_, i) => { const r = kern.wuerfel(i + 99); const S = kern.neuerLauf(kern.neueWelt(i * 7919 + 13)); while (!S.aus && S.ms < 300000) { const d = f(S, r); if (d) kern.tippen(S, d); kern.schritt(S); } return { t: S.ms / 1000, p: S.punkte }; });
    console.log(name.padEnd(20), "Zeit", q(l.map((x) => x.t), 0.5).toFixed(1), "max", q(l.map((x) => x.t), 1).toFixed(1), "Punkte", q(l.map((x) => x.p), 0.5), "max", q(l.map((x) => x.p), 1));
  }
  const W = kern.neueWelt(4242); kern.weltBis(W, 200);
  W.bogen.forEach((B) => { const l = W.liste.slice(B.ab, B.ab + B.anzahl); console.log(`Bogen ${B.nr} ${B.t0.toFixed(1)}–${B.duell.t0.toFixed(1)}–${B.duell.ende.toFixed(1)}  b ${kern.beat(B.t0).toFixed(2)}  ${l.map((f) => (f.seite < 0 ? "<" : ">") + f.art).join(" ")}`); });
}
