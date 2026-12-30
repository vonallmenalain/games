/*
 * Die Spiele zu viert ohne Bild: Vier Robis spielen jede Etappe durch.
 * ---------------------------------------------------------------------------
 *   – Vier, die mitmachen, schaffen jede Etappe – leicht wie knifflig, mit
 *     mehreren Saaten.
 *   – Tut ein Platz nichts, gelingt sie nicht (oder höchstens knapp): Es
 *     braucht wirklich alle vier. Das ist der Sinn dieser Spiele.
 *   – Die Welt bleibt klein genug für die Leitung.
 *
 * Aufruf:  node scripts/vier-probe.mjs [vierhufe …]
 * scripts/pruefen.mjs ruft probeSpiel für jedes Spiel mit wenigen Saaten auf.
 */
import { fileURLToPath } from "node:url";
import { logikLaden, VIER_SEITEN } from "./vier-stimme.mjs";

export function probeSpiel(seite, { saaten = [1, 2, 3], stufen = [[0, 0, 0, 0], [1, 1, 1, 1], [0, 1, 1, 0]] } = {}) {
  const { K, L } = logikLaden(seite);
  const zeilen = [];
  const befunde = [];
  let gepackt = 0;
  L.etappen.forEach((e, etappe) => {
    const laeufe = saaten.flatMap((saat) => stufen.map((st) => K.probe(L, { etappe, saat: saat * 977 + etappe, stufen: st })));
    gepackt = Math.max(gepackt, ...laeufe.map((r) => r.groesse));
    const schlecht = laeufe.filter((r) => !r.ende || r.sterne < 1).length;
    // Wer nichts tut: jeder der vier Plätze einmal.
    const ohne = [0, 1, 2, 3].map((p) => K.probe(L, { etappe, saat: 977 + etappe, stufen: [1, 1, 1, 1], untaetig: [p], hoechstens: 400 }));
    const zeit = laeufe.map((r) => r.sekunden);
    const sterne = laeufe.map((r) => r.sterne);
    zeilen.push(`${String(etappe + 1).padStart(2)} ${e.name.padEnd(24)} Sterne ${Math.min(...sterne)}–${Math.max(...sterne)}, ${Math.min(...zeit)}–${Math.max(...zeit)} s; ohne einen: ${ohne.map((r) => (r.ende ? r.sterne : "–")).join(" ")}`);
    if (schlecht) befunde.push(`Etappe ${etappe + 1} (${e.name}): ${schlecht} von ${laeufe.length} Läufen gelingen nicht`);
    const zuViel = ohne.map((r, p) => (r.sterne > 1 ? p : -1)).filter((p) => p >= 0);
    if (zuViel.length) befunde.push(`Etappe ${etappe + 1} (${e.name}): Platz ${zuViel.join(", ")} tut nichts, und es gibt trotzdem mehr als einen Stern`);
  });
  if (gepackt > 6000) befunde.push(`Die Welt ist gepackt ${gepackt} Zeichen gross – zu viel für zwölfmal in der Sekunde`);
  return { L, zeilen, befunde, gepackt };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let schlecht = 0;
  for (const seite of process.argv.slice(2).length ? process.argv.slice(2) : VIER_SEITEN.slice(1)) {
    const r = probeSpiel(seite);
    console.log(`\n${r.L.titel} – Welt gepackt höchstens ${r.gepackt} Zeichen\n${r.zeilen.join("\n")}`);
    r.befunde.forEach((b) => console.log(`✗ ${b}`));
    schlecht += r.befunde.length;
  }
  process.exit(schlecht ? 1 : 0);
}
