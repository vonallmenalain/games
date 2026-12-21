import { kernBauen, saatZahl } from "./laden.mjs";
const kern = kernBauen(); const K = kern.K;
// Handbewegungen: Weg des Ziels in Einheiten (Finger · Verstärkung) über die Zeit
const G = {
  "Stoss 14 rechts, stehen": (t) => [Math.min(14, t * 140), 0],
  "Stoss 14 rechts, 7 zurück": (t) => [t < 0.1 ? t * 140 : Math.max(7, 14 - (t - 0.1) * 100), 0],
  "Gegenruck: 10 links, dann 16 rechts": (t) => [t < 0.08 ? -t * 125 : Math.min(6, -10 + (t - 0.08) * 150), 0],
  "Hin und her ±7, 2.2 Hz": (t) => [7 * Math.sin(t * 2.2 * 6.283), 0],
  "Achter ±8/5, 1.4 Hz": (t) => [8 * Math.sin(t * 1.4 * 6.283), 5 * Math.sin(t * 2.8 * 6.283)],
  "Kreis r6, 1.6 Hz": (t) => [6 * Math.cos(t * 1.6 * 6.283) - 6, 6 * Math.sin(t * 1.6 * 6.283)],
  "Kreis r3, 2 Hz": (t) => [3 * Math.cos(t * 2 * 6.283) - 3, 3 * Math.sin(t * 2 * 6.283)],
  "Peitsche: 12 rechts, 12 hoch, stehen": (t) => [Math.min(12, t * 130), t < 0.1 ? 0 : -Math.min(12, (t - 0.1) * 130)],
  "Langsam gehen 30/s": (t) => [t * 30, 0],
  "Rennen 100/s": (t) => [t * 100 - 40, 0],
};
for (const [n, f] of Object.entries(G)) {
  const S = kern.neuerLauf(kern.neuerPlan(saatZahl(1))); S.pi = 1e9;
  let sch = 0, max = 0, bogen = 0; const z = [];
  for (let i = 0; i < 90; i += 1) {
    const [dx, dy] = f((i + 1) * 0.033);
    S.plan.liste.length = 0;
    kern.schritt(S, kern.eingabe(50 + dx, 96 + dy));
    const v = kern.tempo(S); if (v >= K.SCHNELL) sch += 1; max = Math.max(max, v);
    if (i % 3 === 0 && i < 60) z.push(`${v.toFixed(0)}${S.wirr ? "!" : ""}`);
  }
  console.log(n.padEnd(38), "max", max.toFixed(0), "schnell", (sch / 90 * 100).toFixed(0) + "%", "wickel", (S.wickel / 6.283).toFixed(1), "|", z.join(" "));
}
