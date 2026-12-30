/*
 * zauberkueche-logik.js – Zauberküche: das Spiel ohne Bild.
 * ---------------------------------------------------------------------------
 * Läuft im Browser und in Node (scripts/pruefen.mjs): kein document, kein
 * Zufall ausser dem aus der Saat. Was hier stehen muss: vier.js.
 *
 * Jede der vier hat eigene Geräte und eine Karte. Auf der Karte steht, was
 * jemand tun soll – fast immer eine andere. Also muss man rufen. Ein erledigter
 * Auftrag füllt den Kessel, der allen gehört. Ist er voll, rühren alle vier
 * zusammen, und der Trank tut, was niemand erwartet hat.
 *
 * Die Welt w:
 *   u    Kochzeit in ms (steht still, solange ein Ereignis läuft)
 *   s    Sekunden seit dem Anfang – daraus werden die Sterne
 *   m    wie voll der Kessel ist (0 … plan.ziel)
 *   ph   0 kochen, 1 Ereignis, 2 alle rühren, 3 verzaubert
 *   g    je Platz seine Geräte (Nummern aus GERAETE)
 *   a    je Platz die Karte: 0 oder [Gerät, Menge oder Wert, schon getan,
 *        ab (u), bis (u), Art der Karte, Nummer]
 *   n    je Platz: ab wann (u) die nächste Karte kommt
 *   st   Hebel, Kerzen, Buch: wie sie gerade stehen
 *   zu   Geräte, die noch russen, weil sie niemand gerufen hat: [Gerät, bis]
 *   ed   das Ereignis: { a: Art, f: je Platz, z: gemeinsam, t: seit }
 *   bl   Blasen, die schon geplatzt sind
 *   tz   je Platz: wie viele Aufträge er schon bekommen hat
 */
(() => {
  "use strict";
  const K = window.LernappVierKern;

  // art: die Geste. basis: so viel ist normal, je nach Etappe kommt etwas dazu.
  const GERAETE = [
    { id: "glocke", art: "tipp", basis: 1 },
    { id: "frosch", art: "tipp", basis: 1 },
    { id: "loeffel", art: "kreis", basis: 1 },
    { id: "muehle", art: "kreis", basis: 1 },
    { id: "balg", art: "pump", basis: 2 },
    { id: "pfeffer", art: "schuettel", basis: 1 },
    { id: "holz", art: "roll", basis: 1 },
    { id: "fass", art: "halt", basis: 1 },
    { id: "drache", art: "halt", basis: 1 },
    { id: "erdbeere", art: "wurf", basis: 1 },
    { id: "pilz", art: "wurf", basis: 1 },
    { id: "stern", art: "wurf", basis: 1 },
    { id: "socke", art: "wurf", basis: 1 },
    { id: "hebel", art: "stell", werte: 3 },
    { id: "kerzen", art: "stell", werte: 8 },
    { id: "buch", art: "stell", werte: 4 },
  ];
  const NR = Object.fromEntries(GERAETE.map((g, i) => [g.id, i]));
  const STELL = { [NR.hebel]: 0, [NR.kerzen]: 1, [NR.buch]: 2 };
  // Was eine Hand für einmal braucht (Sekunden) – danach spielt Robi.
  const DAUER = { tipp: 0.35, kreis: 0.9, pump: 0.6, schuettel: 0.9, roll: 0.9, halt: 1.2, wurf: 0.8, stell: 1 };
  const KARTE = { normal: 0, kopf: 1, schatten: 2, dampf: 3 };
  const BLASE = { alle: 2300, lebt: 5200 };

  const erste = ["glocke", "erdbeere", "loeffel", "frosch", "stern", "balg", "pilz", "pfeffer"];
  const zweite = [...erste, "fass", "holz", "socke", "drache"];
  /*
   * je: Geräte an jedem Platz · mehr: so viel kommt zur Menge dazu · lebt: so
   * lange gilt eine Karte (s) · karten: diese Arten kommen vor · ereignisse:
   * [wann (Anteil des Kessels), was]
   */
  const etappen = [
    { name: "Kicherpunkte", symbol: "\u{1F353}", satz: "e1", ziel: 12, je: 2, mehr: 0, lebt: 26, topf: erste, ereignisse: [] },
    { name: "Schwebetrank", symbol: "\u{1F388}", satz: "e2", ziel: 16, je: 3, mehr: 1, lebt: 24, topf: zweite, neu: ["fass", "drache"], ereignisse: [[0.5, "deckel"]] },
    { name: "Froschtrank", symbol: "\u{1F438}", satz: "e3", ziel: 18, je: 3, mehr: 2, lebt: 22, topf: [...zweite, "muehle"], neu: ["frosch", "muehle"], ereignisse: [[0.35, "kobold"]] },
    { name: "Riesentrank", symbol: "\u{1F418}", satz: "e4", ziel: 20, je: 3, mehr: 2, lebt: 21, topf: [...zweite, "hebel", "buch"], neu: ["hebel", "buch"], ereignisse: [[0.55, "deckel"]] },
    { name: "Geistertrank", symbol: "\u{1F47B}", satz: "e5", ziel: 22, je: 3, mehr: 2, lebt: 20, topf: [...zweite, "kerzen", "buch", "muehle"], neu: ["kerzen", "buch"], ereignisse: [[0.3, "licht"], [0.7, "kobold"]] },
    { name: "Winzlingtrank", symbol: "\u{1F41C}", satz: "e6", ziel: 24, je: 4, mehr: 2, lebt: 20, karten: ["kopf"], ereignisse: [[0.5, "kobold"]] },
    { name: "Kopfübertrank", symbol: "\u{1F643}", satz: "e7", ziel: 25, je: 4, mehr: 2, lebt: 19, ereignisse: [[0.28, "wirbel"], [0.55, "deckel"], [0.8, "wirbel"]] },
    { name: "Regenbogentrank", symbol: "\u{1F308}", satz: "e8", ziel: 26, je: 4, mehr: 2, lebt: 19, karten: ["schatten"], ereignisse: [[0.4, "licht"], [0.75, "deckel"]] },
    { name: "Tauschtrank", symbol: "\u{1F3AD}", satz: "e9", ziel: 28, je: 4, mehr: 3, lebt: 18, karten: ["dampf"], ereignisse: [[0.3, "kobold"], [0.65, "wirbel"]] },
    { name: "Sternentrank", symbol: "\u{1F386}", satz: "e10", ziel: 30, je: 4, mehr: 3, lebt: 17, karten: ["kopf", "schatten", "dampf"], ereignisse: [[0.2, "deckel"], [0.42, "kobold"], [0.62, "licht"], [0.82, "wirbel"]] },
  ];

  const saetze = {
    "e1": "Schau auf deine Karte und ruf laut, was du siehst! Wer das Ding hat, macht es.",
    "e2": "Kocht der Kessel über, halten alle vier den Deckel zu!",
    "e3": "Achtung, die Punkte auf der Karte sagen, wie oft!",
    "e4": "Beim Hebel zählt die Farbe, im Buch das Bild.",
    "e5": "Zündet genau die Kerzen an, die auf der Karte brennen!",
    "e6": "Oh, manche Karten hängen verkehrt herum!",
    "e7": "Achtung, der Wirbelwind bringt alles durcheinander!",
    "e8": "Auf manchen Karten seht ihr nur den Schatten.",
    "e9": "Die Karten sind beschlagen. Wischt sie mit dem Finger ab!",
    "e10": "Jetzt braut ihr den grossen Sternentrank!",
    "deckel": "Er kocht über! Haltet alle den Deckel zu!",
    "kobold": "Kobolde in der Küche! Kitzelt sie, alle vier!",
    "licht": "Huch, wer hat das Licht ausgemacht? Zieht an der Schnur!",
    "wirbel": "Festhalten, ein Wirbelwind! Wer hat jetzt was?",
    "ruehren": "Der Kessel ist voll! Und jetzt rührt ihr alle zusammen!",
    "z1": "Hihi, ihr habt ja lauter Punkte!",
    "z2": "Hui, ihr schwebt wie Ballone davon!",
    "z3": "Quak! Ihr seid ja alle grün!",
    "z4": "Hilfe, ihr werdet riesengross!",
    "z5": "Huhu! Ihr seid durchsichtig wie Geister!",
    "z6": "Wo seid ihr denn? Ach, so winzig klein!",
    "z7": "Oh nein, ihr steht ja an der Decke!",
    "z8": "Ihr leuchtet wie ein Regenbogen!",
    "z9": "Ups, da hat jemand eure Köpfe vertauscht!",
    "z10": "Ihr könnt fliegen! Was für ein Fest in der Zauberküche!",
  };

  function plan({ etappe, saat, leute }) {
    const E = etappen[etappe];
    const rnd = K.zufall(saat * 31 + etappe * 7 + 5);
    // Wer es leicht hat, bekommt nie mehr als drei Geräte.
    const zahl = leute.map((p) => (p.stufe || E.je < 4 ? E.je : 3));
    const brauch = zahl.reduce((a, b) => a + b, 0);
    const topf = (E.topf || GERAETE.map((g) => g.id)).map((id) => NR[id]);
    const sicher = (E.neu || []).map((id) => NR[id]);
    const rest = K.mischen(topf.filter((d) => !sicher.includes(d)), rnd);
    const wahl = [...sicher, ...rest].slice(0, brauch);
    // Austeilen nach Gesten: So hat niemand nur Dinge zum Werfen.
    const nachArt = K.mischen(["tipp", "kreis", "pump", "schuettel", "roll", "halt", "wurf", "stell"], rnd);
    wahl.sort((a, b) => nachArt.indexOf(GERAETE[a].art) - nachArt.indexOf(GERAETE[b].art));
    const reihe = K.mischen([0, 1, 2, 3], rnd);
    const g = [[], [], [], []];
    let i = 0;
    for (const d of wahl) {
      while (g[reihe[i % 4]].length >= zahl[reihe[i % 4]]) i += 1;
      g[reihe[i % 4]].push(d);
      i += 1;
    }
    const drei = Math.round(E.ziel * (2.2 - etappe * 0.045) + 7 + E.ereignisse.length * 6);
    return { etappe, saat, leute, ziel: E.ziel, geraete: g.map((l) => K.mischen(l, rnd)), drei, zwei: Math.round(drei * 1.6), abzug: etappe ? 0.34 : 0 };
  }

  const neu = (p) => ({
    z: (p.saat * 97 + 13) >>> 0, u: 0, s: 0, m: 0, ph: 0, g: p.geraete.map((l) => [...l]), a: [0, 0, 0, 0], n: [200, 500, 800, 1100], st: [0, 0, 0], zu: [], id: 0, e: 0, ok: 0, bl: [], l0: [0, 0, 0, 0], vor: [-1, -1, -1, -1], eb: [], tz: [0, 0, 0, 0],
  });

  const besitzer = (w, d) => w.g.findIndex((l) => l.includes(d));
  const auftragFuer = (w, d) => w.a.findIndex((a) => a && a[0] === d);
  const last = (w, platz) => w.a.reduce((n, a) => n + (a && w.g[platz].includes(a[0]) ? 1 : 0), 0);
  const gesperrt = (w, d) => w.zu.some(([x, bis]) => x === d && bis > w.u);

  // Eine neue Karte für diesen Platz: Wer nichts zu tun hat, kommt zuerst
  // dran – sonst lieber jemand am anderen Tablet als die Nachbarin, und
  // selten man selbst.
  function karteGeben(p, w, platz) {
    const E = etappen[p.etappe];
    let bester = -1;
    let wert = 1e9;
    // Sind so viele ohne Auftrag, wie Karten fehlen, muss es eine von ihnen
    // sein: Sonst stünde sie da, bis wieder irgendwo eine Karte frei wird.
    const ohne = [0, 1, 2, 3].filter((y) => last(w, y) === 0);
    const wenig = Math.min(...w.tz);
    const muss = ohne.length >= w.a.filter((a) => !a).length;
    for (let y = 0; y < 4; y += 1) {
      if (muss && !ohne.includes(y)) continue;
      if (!w.g[y].some((d) => auftragFuer(w, d) < 0)) continue;
      const x = last(w, y) * 2.4 + (y === platz ? 1.5 : 0) + (y === w.vor[platz] ? 0.9 : 0) + (y !== platz && K.geraetVon(y) === K.geraetVon(platz) ? 0.5 : 0) - (w.u - w.l0[y]) / 1100 + (w.tz[y] - wenig) * 0.35 + K.wuerfel(w) * 1.6;
      if (x < wert) { wert = x; bester = y; }
    }
    if (bester < 0) { w.n[platz] = Math.round(w.u + 300); return; }
    const frei = w.g[bester].filter((d) => auftragFuer(w, d) < 0);
    // Nicht zweimal dasselbe hintereinander, wenn es etwas anderes gibt.
    const frisch = frei.filter((d) => !w.eb.some(([x, t]) => x === d && w.u - t < 6000));
    const liste = frisch.length ? frisch : frei;
    const d = liste[Math.floor(K.wuerfel(w) * liste.length)];
    const G = GERAETE[d];
    const kind = p.leute[bester];
    let zahl;
    if (G.art === "stell") {
      const jetzt = w.st[STELL[d]];
      if (d === NR.kerzen) {
        // Leicht: Eine Kerze ist anders. Knifflig: irgendein anderes Muster.
        const andere = [1, 2, 3, 4, 5, 6, 7].filter((x) => x !== jetzt && (kind.stufe || [1, 2, 4].includes(x ^ jetzt)));
        zahl = andere[Math.floor(K.wuerfel(w) * andere.length)];
      } else zahl = (jetzt + 1 + Math.floor(K.wuerfel(w) * (G.werte - 1))) % G.werte;
    } else {
      const dazu = Math.floor(K.wuerfel(w) * (Math.min(E.mehr, kind.stufe ? 3 : 1) + 1));
      zahl = G.basis + (G.art === "halt" ? 0 : G.art === "tipp" ? dazu : Math.min(dazu, G.art === "wurf" ? 2 : 1));
    }
    const ruft = p.leute[platz];
    let art = 0;
    if (E.karten && w.ok > 1 && K.wuerfel(w) < (ruft.stufe ? 0.6 : 0.3)) art = KARTE[E.karten[Math.floor(K.wuerfel(w) * E.karten.length)]];
    const lebt = E.lebt * 1000 * (kind.stufe && ruft.stufe ? 0.9 : 1.1);
    w.id += 1;
    w.a[platz] = [d, zahl, 0, Math.round(w.u), Math.round(w.u + lebt), art, w.id];
    w.vor[platz] = bester;
    w.tz[bester] += 1;
  }
  function karteWeg(w, platz, pause) {
    const a = w.a[platz];
    if (a) w.eb = [...w.eb.filter(([, t]) => w.u - t < 6000), [a[0], Math.round(w.u)]].slice(-6);
    w.a[platz] = 0;
    w.n[platz] = Math.round(w.u + pause);
  }

  function ereignisAnfangen(w, art) {
    w.ph = 1;
    w.ed = { a: art, f: [0, 0, 0, 0], z: 0, t: 0 };
    K.effekt(w, "los", art);
    if (art === "wirbel") {
      // Jede gibt drei Dinge weiter und bekommt drei andere.
      const zieh = (a, b) => {
        const i = Math.floor(K.wuerfel(w) * w.g[a].length);
        const j = Math.floor(K.wuerfel(w) * w.g[b].length);
        [w.g[a][i], w.g[b][j]] = [w.g[b][j], w.g[a][i]];
      };
      [[0, 2], [1, 3], [0, 3], [1, 2], [0, 1], [2, 3]].forEach(([a, b]) => zieh(a, b));
    }
  }
  function ereignisAus(w) {
    K.effekt(w, "gut", w.ed.a);
    w.ph = 0;
    w.e += 1;
    delete w.ed;
    // Danach neue Karten, neu verteilt.
    for (let i = 0; i < 4; i += 1) { w.a[i] = 0; w.n[i] = Math.round(w.u + 250 + K.wuerfel(w) * 700); w.l0[i] = Math.round(w.u); }
  }

  function fertig(p, w, platz, wer) {
    const a = w.a[platz];
    w.m = Math.min(p.ziel, w.m + 1);
    w.ok += 1;
    K.effekt(w, "ok", wer, platz, a[0]);
    karteWeg(w, platz, 700 + K.wuerfel(w) * 700);
  }
  // Das hat niemand gerufen: Es pufft und russt. Der Kessel verliert ein
  // wenig – wer einfach alles drückt, kommt also nicht schneller voran.
  function falsch(p, w, platz, d) {
    // Einmal zu viel gerührt, weil es so schön ist: Das zählt nicht als Fehler.
    if (w.eb.some(([x, t]) => x === d && w.u - t < 2400)) return;
    w.m = Math.max(0, w.m - p.abzug * (p.leute[platz].stufe ? 1 : 0.6));
    w.zu = [...w.zu.filter(([x, bis]) => x !== d && bis > w.u), [d, Math.round(w.u + 1600)]];
    K.effekt(w, "puff", platz, d);
  }

  const kitzel = (p, platz) => (p.leute[platz].stufe ? 7 : 5);
  // Blasen steigen aus dem Kessel: der Reihe nach für jeden Platz eine.
  const blaseVon = (nr) => 3000 + nr * BLASE.alle;
  const blaseDa = (w, nr) => nr >= 0 && w.u >= blaseVon(nr) && w.u < blaseVon(nr) + BLASE.lebt && !w.bl.includes(nr);
  function blasen(w) {
    const l = [];
    for (let nr = Math.max(0, Math.floor((w.u - 3000 - BLASE.lebt) / BLASE.alle)); blaseVon(nr) <= w.u; nr += 1) if (blaseDa(w, nr)) l.push([nr, (w.u - blaseVon(nr)) / BLASE.lebt]);
    return l;
  }

  function ereignis(p, w, platz, art, daten = []) {
    if (w.ph === 1 && w.ed) {
      const f = w.ed.f;
      if (art === "k" && w.ed.a === "kobold") f[platz] = Math.min(kitzel(p, platz), f[platz] + 1);
      if (art === "l" && w.ed.a === "licht" && !f[platz]) { f[platz] = 1; K.effekt(w, "an", platz); }
      return;
    }
    if (w.ph !== 0) return;
    if (art === "b") {
      const nr = Number(daten[0]);
      if (!blaseDa(w, nr) || nr % 4 !== platz) return;
      w.bl = [...w.bl, nr].slice(-8);
      w.m = Math.min(p.ziel, w.m + 0.2);
      return;
    }
    const d = Number(daten[0]);
    if (!w.g[platz].includes(d) || gesperrt(w, d)) return;
    const wo = auftragFuer(w, d);
    if (art === "v") {
      const wert = Number(daten[1]);
      if (GERAETE[d].art !== "stell" || !(wert >= 0 && wert < GERAETE[d].werte)) return;
      w.st[STELL[d]] = wert;
      if (wo >= 0 && w.a[wo][1] === wert) fertig(p, w, wo, platz);
      else if (wo < 0 || d === NR.hebel) falsch(p, w, platz, d);
      return;
    }
    if (art !== "t" || GERAETE[d].art === "stell") return;
    if (wo < 0) { falsch(p, w, platz, d); return; }
    const a = w.a[wo];
    a[2] += 1;
    if (a[2] >= a[1]) fertig(p, w, wo, platz); else K.effekt(w, "teil", platz, wo, d);
  }

  function schritt(p, w, ein, dt) {
    if (w.ph === 3) { w.ed.t += dt; return; }
    w.s += dt;
    if (w.ph === 0) {
      w.u += dt * 1000;
      for (let y = 0; y < 4; y += 1) if (last(w, y) > 0) w.l0[y] = Math.round(w.u);
      for (let i = 0; i < 4; i += 1) {
        const a = w.a[i];
        if (a && w.u > a[4]) {
          // Zu spät: Der Kessel rülpst, und es gibt eine neue Karte.
          K.effekt(w, "spaet", i, a[0]);
          w.m = Math.max(0, w.m - 0.5);
          karteWeg(w, i, 900);
        } else if (!a && (w.u >= w.n[i] || w.l0.some((t) => w.u - t > 2200))) karteGeben(p, w, i);
      }
      if (w.m >= p.ziel) {
        w.ph = 2;
        w.a = [0, 0, 0, 0];
        w.ed = { a: "ruehren", f: [0, 0, 0, 0], z: 0, t: 0 };
        K.effekt(w, "los", "ruehren");
        return;
      }
      const e = etappen[p.etappe].ereignisse[w.e];
      if (e && w.m >= e[0] * p.ziel) ereignisAnfangen(w, e[1]);
      return;
    }
    const x = w.ed;
    x.t += dt;
    // Wartet eine zu lange, geht es trotzdem weiter: Hier bleibt niemand hängen.
    const genug = x.t > 25;
    if (genug) w.hilf = 1;
    if (x.a === "wirbel") { if (x.t > 3) ereignisAus(w); return; }
    if (x.a === "deckel") {
      for (let i = 0; i < 4; i += 1) x.f[i] = ein[i] ? 1 : 0;
      x.z = K.klemm(x.z + (x.f.every(Boolean) ? dt / 1.8 : -dt / 5), 0, 1);
      if (x.z >= 1 || genug) ereignisAus(w);
    } else if (x.a === "kobold") {
      x.z = x.f.reduce((n, f, i) => n + f / kitzel(p, i), 0) / 4;
      if (x.z >= 0.999 || genug) ereignisAus(w);
    } else if (x.a === "licht") {
      x.z = x.f.reduce((n, f) => n + f, 0) / 4;
      if (x.z >= 1 || genug) ereignisAus(w);
    } else if (x.a === "ruehren") {
      // Eine kleine Pause beim Kreisen ist noch kein Aufhören.
      for (let i = 0; i < 4; i += 1) x.f[i] = ein[i] ? 0.45 : Math.max(0, x.f[i] - dt);
      x.z = K.klemm(x.z + (x.f.every((f) => f > 0) ? dt / 3 : -dt / 6), 0, 1);
      if (x.z >= 1 || genug) {
        w.ph = 3;
        w.ed = { a: "zauber", f: [0, 0, 0, 0], z: 0, t: 0 };
        K.effekt(w, "zauber");
        w.ende = { sterne: w.hilf || w.s > p.zwei ? 1 : w.s > p.drei ? 2 : 3, punkte: Math.round(w.s), warte: 9500 };
      }
    }
  }

  /*
   * Robi spielt wie ein Kind: Er hört einen Auftrag erst, wenn ihn jemand
   * gelesen und gerufen hat, braucht dann einen Augenblick, und ab und zu
   * greift er daneben.
   */
  function computer(p, w, platz, merk, dt) {
    const stufe = p.leute[platz].stufe;
    if (!merk.z) merk.z = p.saat * 7 + platz * 101 + 3;
    const rnd = () => K.wuerfel(merk);
    merk.uhr = (merk.uhr || 0) + dt;
    if (w.ph === 3) return { s: 0 };
    if (w.ph !== 0) {
      const id = `${w.ph}${w.e}${w.ed.a}`;
      if (merk.ed !== id) { merk.ed = id; merk.ab = merk.uhr + (stufe ? 1 : 1.6) + rnd() * 0.9; merk.tat = null; }
      if (merk.uhr < merk.ab) return { s: 0 };
      if (w.ed.a === "kobold" && w.ed.f[platz] < kitzel(p, platz)) { merk.ab = merk.uhr + 0.32; return { s: 0, e: [["k"]] }; }
      if (w.ed.a === "licht" && !w.ed.f[platz]) { merk.ab = merk.uhr + 0.8; return { s: 0, e: [["l"]] }; }
      return { s: w.ed.a === "deckel" || w.ed.a === "ruehren" ? 1 : 0 };
    }
    merk.ed = "";
    if (!merk.hoert) merk.hoert = {};
    // Was er gerade tut, macht er fertig.
    if (merk.tat) {
      if (merk.uhr < merk.ab) return { s: 0 };
      const { d, id } = merk.tat;
      const wo = auftragFuer(w, d);
      if (wo < 0 || w.a[wo][6] !== id || gesperrt(w, d) || !w.g[platz].includes(d)) { merk.tat = null; return { s: 0 }; }
      const G = GERAETE[d];
      if (G.art === "stell") { merk.tat = null; return { s: 0, e: [["v", d, w.a[wo][1]]] }; }
      merk.tat.n -= 1;
      if (merk.tat.n <= 0) merk.tat = null; else merk.ab = merk.uhr + DAUER[G.art] * (stufe ? 1 : 1.35);
      return { s: 0, e: [["t", d]] };
    }
    // Eine Blase, wenn gerade nichts anderes ist.
    const da = blasen(w).find(([nr, f]) => nr % 4 === platz && f > 0.45);
    let e = null;
    if (da && merk.blase !== da[0]) { merk.blase = da[0]; if (rnd() < 0.45) e = [["b", da[0]]]; }
    let beste = null;
    w.a.forEach((a, wo) => {
      if (!a || !w.g[platz].includes(a[0])) return;
      if (!merk.hoert[a[6]]) {
        // Lesen und rufen, hören und schauen. Bei sich selbst geht es schneller,
        // eine verkehrte oder dunkle Karte dauert länger.
        merk.hoert[a[6]] = merk.uhr + (wo === platz ? 0.8 : (p.leute[wo].stufe ? 1.3 : 2) + (stufe ? 0.7 : 1.2)) + (a[5] ? 0.9 : 0) + rnd() * 1.6;
      }
      if (merk.uhr >= merk.hoert[a[6]] && !gesperrt(w, a[0]) && (!beste || a[3] < beste[3])) beste = a;
    });
    if (beste) {
      const G = GERAETE[beste[0]];
      if (rnd() < (stufe ? 0.05 : 0.09)) {
        // Daneben gegriffen.
        const andere = w.g[platz].filter((d) => auftragFuer(w, d) < 0 && GERAETE[d].art !== "stell");
        merk.hoert[beste[6]] = merk.uhr + 1.2;
        if (andere.length) return { s: 0, e: [["t", andere[Math.floor(rnd() * andere.length)]]] };
      }
      merk.tat = { d: beste[0], id: beste[6], n: G.art === "stell" ? 1 : beste[1] - beste[2] };
      merk.ab = merk.uhr + DAUER[G.art] * (stufe ? 1 : 1.35);
    }
    return e ? { s: 0, e } : { s: 0 };
  }

  // Zwischen zwei Ständen läuft nur, was fliesst; der Rest gilt, wie er ist.
  function mische(p, a, b, f) {
    const w = { ...(f >= 0.5 ? b : a) };
    w.u = K.misch(a.u, b.u, f);
    w.s = K.misch(a.s, b.s, f);
    w.m = K.misch(a.m, b.m, f);
    w.t = K.misch(a.t, b.t, f);
    if (a.ed && b.ed && a.ed.a === b.ed.a) w.ed = { ...w.ed, z: K.misch(a.ed.z, b.ed.z, f), t: K.misch(a.ed.t, b.ed.t, f) };
    return w;
  }

  window.LernappVierLogik = {
    id: "zauberkueche", titel: "Zauberküche", seite: "zauberkueche", etappen, saetze, plan, neu, schritt, ereignis, computer, mische,
    GERAETE, NR, STELL, KARTE, besitzer, auftragFuer, last, gesperrt, kitzel, blasen,
  };
})();
