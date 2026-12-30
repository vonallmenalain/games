// Der Automat für die Knobel-Orte und den Rahmen der Einhorninsel: Er weiss,
// was beide sehen, und nennt den nächsten richtigen Zug. Damit spielen die
// Prüfungen das ganze Abenteuer durch – ohne Bild (scripts/pruefen.mjs) und
// zu zweit im Browser (scripts/check-einhorninsel.mjs). Durch die freie Welt
// läuft einhorninsel-automat.mjs.

// Der Flug: Wohin will eine Figur bei diesem Stand der Reise?
export function flugWunsch(L, k, st, figur) {
  const x = L.FLUG_X[figur];
  const naechstes = k.dinge
    .filter((d) => d.d - st.strecke > x && d.d - st.strecke < x + 50 && (d.art === "dorf" || (d.art !== "mauer" && d.fuer === figur)))
    .sort((p, q) => p.d - q.d)[0];
  if (!naechstes) return null;
  return naechstes.art === "wolke" ? (naechstes.h > 4 ? naechstes.h - 3 : naechstes.h + 3) : naechstes.h;
}
// Welchen Zauber braucht die nächste Wolkenmauer jetzt? [figur, magie]
export function flugZauber(L, k, st) {
  const i = k.dinge.findIndex((t, j) => t.art === "mauer" && !st.offen.includes(j) && t.d - st.strecke > L.DORF_X + 2 && t.d - st.strecke < L.DORF_X + L.MAUER_WEIT - 10);
  return i < 0 ? null : [k.magien[0].includes(k.dinge[i].m) ? 0 : 1, k.dinge[i].m];
}

// Der ganze Flug auf einmal, als Züge [figur, code].
export function flugPlan(L, k0) {
  const k = { ...k0, aktionen: [...k0.aktionen] };
  const st = L.flug.start(k);
  const zuege = [];
  while (st.ende === null && st.tick < L.FLUG_MAX) {
    const z = flugZauber(L, k, st);
    if (z) { L.flug.aktion(st, k, { figur: z[0], m: z[1] }); zuege.push([z[0], `C${st.tick + 1}_${z[1]}`]); }
    for (const figur of [0, 1]) {
      const h = flugWunsch(L, k, st, figur);
      if (h !== null && h !== st.soll[figur]) { st.soll[figur] = h; zuege.push([figur, `T${st.tick + 1}_${h}`]); }
    }
    L.flug.schritt(st, k);
  }
  return { zuege, ende: st.ende, stand: st };
}

// Der nächste gute Zug einer Knobel-Aufgabe: [figur, code] – oder null.
export function aufgabeZug(L, id, k) {
  if (k.geschafft) return null;
  if (id === "klinik" ? k.bereit : k.art === "schluss") { const m = k.folge[k.stelle]; return [k.magien[0].includes(m) ? 0 : 1, `Z${m}`]; }
  if (id === "klinik") {
    const falsch = k.kessel.find((z) => !k.braucht.includes(z));
    if (falsch !== undefined) return [k.arzt, `Z${falsch}`];
    const fehlt = k.braucht.find((z) => !k.kessel.includes(z));
    return [k.arzt, fehlt === undefined ? "R" : `Z${fehlt}`];
  }
  if (id === "tal") {
    const tag = k.tag;
    const nacht = 1 - k.tag;
    if (k.art === "samen") return k.baum ? [nacht, `F${k.ziele[k.runde]}`] : [tag, `P${k.ziele[k.runde]}`];
    if (k.art === "tor") { const r = k.runden[k.runde]; return [r.art === "tiere" ? tag : nacht, `T${r.folge[k.stelle]}`]; }
    // Der Pfad: zur nächsten Blume, dann zum Tor – der kürzeste Weg, vom
    // Ziel her gerechnet, damit jeder Schritt näher führt.
    const ziele = k.blumen.map((b, i) => (k.gepflueckt.includes(i) ? -1 : b.ort)).filter((o) => o >= 0);
    const zu = new Set(k.steine.map((s) => s.ort));
    const nah = L.pfad.erreichbar(k.breit, k.hoch, zu, ziele.length ? ziele[0] : k.tor);
    const wege = [..."LROU"].map((c) => ({ c, n: L.pfad.nachbar(k, c) })).filter((w) => w.n >= 0 && nah.has(w.n)).sort((a, b) => nah.get(a.n) - nah.get(b.n));
    if (!wege.length) return null;
    return [["L", "R"].includes(wege[0].c) ? tag : nacht, wege[0].c];
  }
  if (id === "schloss") {
    const seher = (k.sieht + k.runde) % 2;
    if (k.art === "laternen") return [1 - seher, `T${k.folgen[k.runde][k.stelle]}`];
    if (k.art === "post") return k.spiegel !== null ? [k.sieht, "N"] : [1 - k.sieht, `G${k.runde === 0 ? k.schloss : k.wuensche[k.runde - 1]}`];
    if (k.art === "zahlen") { const i = k.raeder.findIndex((x, j) => x !== k.himmel[j]); return [1 - seher, i < 0 ? "O" : `D${i}${k.himmel[i]}`]; }
    if (k.art === "fenster") { const b = k.bilder[k.runde]; const ort = k.gelegt.findIndex((x, i) => x !== b.muster[i]); return [1 - seher, `F${b.muster[ort]}_${ort}`]; }
    if (k.art === "farben") { const [x, y] = k.wuensche[k.runde].split("-").map(Number); if (k.gibt[0] === null) return [0, `M${x}`]; return [1, `M${k.gibt[0] === x ? y : x}`]; }
  }
  // Die Knobel-Orte der Geheimen Insel kennen ihre Lösung selbst.
  return L.WELTEN[L.nummer(id)].regeln.loesung?.(k) || null;
}

// Der nächste Zug einer ganzen Partie (mit Sitz). ziel: [Ort, Etappe, Mond],
// wohin es von der Insel aus gehen soll. Karten und Parcours meldet der
// Automat als geschafft (sterne), den Flug plant flugPlan.
export function partieZug(L, s, { ziel = [1, 0, 0], sterne = 2, magien = [0, 2, 4], heim = false } = {}) {
  if (s.phase === "geschichte") return `aW${s.takt}`;
  if (s.phase === "wahl") {
    for (const sitz of ["a", "b"]) {
      const f = s.figuren[sitz];
      if (s.bereit[sitz]) continue;
      if (!f.name) return `${sitz}N${sitz === "a" ? 1 : 3}`;
      if (!f.maehne) return `${sitz}F${sitz === "a" ? 3 : 1}`;
      return `${sitz}X`;
    }
  }
  if (s.phase === "magie") {
    for (const sitz of ["a", "b"]) {
      if (s.bereit[sitz]) continue;
      const soll = [0, 1, 2, 3, 4, 5].filter((m) => magien.includes(m) === (sitz === "a"));
      const fehlt = soll.find((m) => !s.magien[sitz].includes(m));
      return fehlt === undefined ? `${sitz}X` : `${sitz}T${fehlt}`;
    }
  }
  if (s.phase === "insel") return s.ruft ? `${s.ruft.von === "a" ? "b" : "a"}J` : `aR${ziel.join("-")}`;
  if (s.phase === "kapitel") {
    if (s.ergebnis) return heim ? `bI${s.takt}` : `bW${s.takt}`;
    const { art, id } = L.WELTEN[s.w];
    if (art === "welt" || art === "fahrt") return `aE${s.e}-${sterne}-20`;
    if (art === "bruecke") return `aL${s.takt}`;
    if (art === "parcours") return `${s.k.ritt[0] ? "b" : "a"}S${s.e}-${[9, 9, 3, 0][sterne]}-10`;
    if (id === "flug") return s.k.los ? null : "aS";
    const z = aufgabeZug(L, id, s.k);
    return z ? L.sitzVon(s, z[0]) + z[1] : null;
  }
  return null;
}

// Die nächste Etappe, die noch niemand geschafft hat: so, wie das Spiel sie
// selbst vorschlägt. Ist auf dieser Insel alles geschafft, holt er in jeder
// Etappe die zwei Sterne, die es braucht, und geht dann über den Regenbogen.
export function naechstesZiel(L, fort, land = 1) {
  for (const n of L.orte(land)) for (let e = 0; e < L.etappen(n); e += 1) if (!fort[n][e] && L.etappeOffen(fort, n, e)) return [n, e, 0];
  if (land === 2) return null;
  for (const n of L.orte(1)) for (let e = 0; e < L.etappen(n); e += 1) if (fort[n][e] < L.sterneNoetig(n, e)) return [n, e, 0];
  return [L.BRUECKE, 0, 0];
}

// Der Schatzsee: der Kurs zum nächsten Ziel, um Riffe und Strudel herum. Läuft
// auch im Browser (check-einhorninsel.mjs) – darum ohne alles von aussen.
export function seeKurs(R, W) {
  const z = R.seeZiel(W) || { x: R.SEE.breit / 2, y: R.SEE.hoch / 2 };
  const zu = Math.atan2(z.y - W.y, z.x - W.x);
  const weit = Math.hypot(z.x - W.x, z.y - W.y);
  const hart = [...W.riffe, ...W.strudel, ...W.inseln, W.turm, W.schaedel].filter((q) => q && Math.hypot(q.x - z.x, q.y - z.y) > 0.5);
  let [kurs, wert] = [zu, -Infinity];
  for (let k = -8; k <= 8; k += 1) {
    const w = zu + k * 0.2;
    let s = -Math.abs(k) * 0.35;
    for (const q of hart) {
      const [dx, dy] = [q.x - W.x, q.y - W.y];
      const laengs = dx * Math.cos(w) + dy * Math.sin(w);
      if (laengs > 0 && laengs < 5 && Math.abs(dy * Math.cos(w) - dx * Math.sin(w)) < 2.5) s -= (5 - laengs) * 1.2;
    }
    if (s > wert) { wert = s; kurs = w; }
  }
  return { kurs, segel: W.art !== "schatz" || weit > 3 };
}
