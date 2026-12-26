// Der Automat für die Einhorninsel: Er weiss, was beide sehen, und nennt den
// nächsten richtigen Zug. Damit spielen die Prüfungen das ganze Abenteuer
// durch – ohne Bild (scripts/pruefen.mjs) und zu zweit im Browser
// (scripts/check-einhorninsel.mjs).

// Kapitel 4 (der Flug): Wohin will eine Figur bei diesem Stand der Reise?
export function flugWunsch(L, k, st, figur) {
  const x = L.FLUG_X[figur];
  const naechstes = k.dinge
    .filter((d) => d.d - st.strecke > x && d.d - st.strecke < x + 50 && (d.art === "dorf" || d.fuer === figur))
    .sort((p, q) => p.d - q.d)[0];
  if (!naechstes) return null;
  return naechstes.art === "wolke" ? (naechstes.h > 4 ? naechstes.h - 3 : naechstes.h + 3) : naechstes.h;
}

// Der ganze Flug auf einmal, als Züge [figur, code].
export function flugPlan(L, k0) {
  const k = { ...k0, aktionen: [...k0.aktionen] };
  const st = L.flug.start(k);
  const zuege = [];
  while (st.ende === null && st.tick < L.FLUG_MAX) {
    for (const figur of [0, 1]) {
      const h = flugWunsch(L, k, st, figur);
      if (h !== null && h !== st.soll[figur]) { st.soll[figur] = h; zuege.push([figur, `T${st.tick + 1}_${h}`]); }
    }
    L.flug.schritt(st, k);
  }
  return { zuege, ende: st.ende, stand: st };
}

// Kapitel 1 (das Labyrinth): Nur wenige Felder zählen wirklich – die Steine,
// das Ziel, das Fohlen und die Plätze neben den Wolken. Das hält die Suche
// klein. Ein gefundener Weg wird gemerkt, dann rechnet sie nur einmal.
const wege = new Map();
const labLage = (k) => JSON.stringify([k.felder, k.ort, k.fohlen, k.wolken]);
export function labZiele(L, k) {
  const ziele = new Set([...k.felder].flatMap((f, i) => ("ebZ".includes(f) ? [i] : [])));
  for (const w of k.wolken) for (const n of L.lab.nachbarn(w)) ziele.add(n);
  return ziele;
}
export function labZug(L, k) {
  const lage = labLage(k);
  if (!wege.has(lage)) {
    const l = L.lab.loesen(k, { ziele: labZiele(L, k) });
    if (!l) return null;
    const probe = structuredClone(k);
    for (const z of l.zuege) { const zug = [z.figur, `G${z.ziel}`]; wege.set(labLage(probe), zug); L.KAPITEL[1].zug(probe, ...zug); }
  }
  return wege.get(lage);
}

// Der nächste gute Zug eines Kapitels: [figur, code] – oder null.
export function kapitelZug(L, kap, k) {
  const halten = () => { const f = k.haelt[0] ? 1 : 0; return [f, "H1"]; };
  if (k.geschafft) return null;
  if (kap === 1) return labZug(L, k);
  if (kap === 2) {
    if (k.bereit) return halten();
    const falsch = k.kessel.find((z) => !k.braucht.includes(z));
    if (falsch !== undefined) return [k.arzt, `Z${falsch}`];
    const fehlt = k.braucht.find((z) => !k.kessel.includes(z));
    return [k.arzt, fehlt === undefined ? "R" : `Z${fehlt}`];
  }
  if (kap === 3) {
    const tag = k.tag;
    const nacht = 1 - k.tag;
    if (k.art === "schluss") return halten();
    if (k.art === "samen") return k.baum ? [nacht, `F${k.ziele[k.runde]}`] : [tag, `P${k.ziele[k.runde]}`];
    if (k.art === "tor") { const r = k.runden[k.runde]; return [r.art === "tiere" ? tag : nacht, `T${r.folge[k.stelle]}`]; }
    // Der Pfad: zur nächsten Blume, dann zum Tor – der kürzeste Weg.
    const ziele = k.blumen.map((b, i) => (k.gepflueckt.includes(i) ? -1 : b.ort)).filter((o) => o >= 0);
    const zu = new Set(k.steine.map((s) => s.ort));
    // Vom Ziel her gerechnet, damit jeder Schritt näher führt.
    const nah = L.pfad.erreichbar(k.breit, k.hoch, zu, ziele.length ? ziele[0] : k.tor);
    const wege = [..."LROU"].map((c) => ({ c, n: L.pfad.nachbar(k, c) })).filter((w) => w.n >= 0 && nah.has(w.n)).sort((a, b) => nah.get(a.n) - nah.get(b.n));
    if (!wege.length) return null;
    return ["L", "R"].includes(wege[0].c) ? [tag, wege[0].c] : [nacht, wege[0].c];
  }
  if (kap === 5) {
    if (k.art === "schluss") return halten();
    const seher = (k.sieht + k.runde) % 2;
    if (k.art === "laternen") return [1 - seher, `T${k.folgen[k.runde][k.stelle]}`];
    if (k.art === "post") return k.spiegel !== null ? [k.sieht, "N"] : [1 - k.sieht, `G${k.runde === 0 ? k.schloss : k.wuensche[k.runde - 1]}`];
    if (k.art === "zahlen") { const i = k.raeder.findIndex((x, j) => x !== k.himmel[j]); return [1 - seher, i < 0 ? "O" : `D${i}${k.himmel[i]}`]; }
    if (k.art === "fenster") { const b = k.bilder[k.runde]; const ort = k.gelegt.findIndex((x, i) => x !== b.muster[i]); return [1 - seher, `F${b.muster[ort]}_${ort}`]; }
    if (k.art === "farben") { const [x, y] = k.wuensche[k.runde].split("-").map(Number); if (k.gibt[0] === null) return [0, `M${x}`]; return [1, `M${k.gibt[0] === x ? y : x}`]; }
  }
  return null;
}

// Der nächste Zug einer ganzen Partie (mit Sitz): Stall, Karte, Geschichte
// und Kapitel – ausser dem Flug, den plant flugPlan.
export function partieZug(L, s, { kapitel = 1, etappe = null } = {}) {
  if (s.phase === "geschichte") return `aW${s.takt}`;
  if (s.phase === "stall") {
    for (const sitz of ["a", "b"]) {
      const f = s.figuren[sitz];
      if (s.bereit[sitz]) continue;
      if (!f.name) return `${sitz}N${sitz === "a" ? 1 : 3}`;
      if (!f.maehne) return `${sitz}F${sitz === "a" ? 3 : 1}`;
      if (f.magie === null) return `${sitz}M0`;
      return `${sitz}X`;
    }
  }
  if (s.phase === "karte") return `aK${kapitel}-${etappe ?? s.lager[kapitel - 1]}`;
  if (s.phase === "kapitel") {
    if (s.k.geschafft) return `bW${s.takt}`;
    if (s.kap === 4) return s.k.los ? null : "aS";
    const z = kapitelZug(L, s.kap, s.k);
    return z ? L.sitzVon(s, z[0]) + z[1] : null;
  }
  return null;
}
