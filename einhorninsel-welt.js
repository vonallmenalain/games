/*
 * Einhorninsel – die Spielwelt, in der man frei herumläuft: Karte, Bewegung,
 * die sechs Magien, die Murrlinge und was zwischen zwei Geräten abgeglichen
 * wird. Kein Bild, kein Ton, kein DOM (das macht einhorninsel-buehne.js) –
 * darum spielen die Prüfungen jede Karte mit einem Automaten durch.
 *
 * Eine Karte ist Text (einhorninsel-karten.js), ein Zeichen je Feld:
 *   #  Wand (Baum, Fels – je nach Landschaft)      .  Boden   :  Weg
 *   _  Abgrund        ~  Wasser (Eis friert es zu)  !  Lava (Eis: Stein)
 *   w  Tiefwasser (nur in der Luftblase)            *  Glatteis
 *   → ← ↑ ↓  Wind oder Strömung     » « ⇑ ⇓  so stark, dass man nicht
 *      dagegen ankommt (Eis hält die Zeit an, Feuer rennt hindurch)
 *  Sperren, jede geht mit einer Magie auf:
 *   =  Regenbogenbrücke (Licht)   P  Felswand mit Samen (Pflanzen)
 *   D  Dornen, E Eisblock (Feuer) F  Flammen (Wasser)   N  Nebel (Sturm)
 *   K  Kristalltor: zwei Magien fast gleichzeitig, von jeder eine
 *  Tore und was sie öffnet (karte.tore):
 *   A B C G H  Tor      1–9 Bodenplatten    l Feuerschale (Feuer)
 *   v  Sturmkristall (Sturm)   p  Samen (Pflanzen)   k Schlüssel  T Schloss
 *  Dinge: o Hufeisen, h Apfel, t Truhe, c was man sammelt, f Fohlen,
 *   r Rastplatz, s Start, Z Ziel
 *  Gefahren: m Murrling, g Glut-, i Eis-, d Dornenmurrling, u Gewitterling,
 *   q Qualle, y Dieb, M grosser Murrling, B der Grosse dieser Welt,
 *   x Geysir, z Blitzfeld, S woher die Wellen kommen, b der Wunschbaum
 *
 * Auf der Geheimen Insel (einhorninsel-karten2.js) kommt dazu:
 *   α β γ δ ε  Feenringe, immer zwei gleiche: hinein und drüben heraus
 *   ► ◄ ▲ ▼  Geleetrampolin: im Bogen bis zum nächsten freien Feld
 *   ≈  Karamell (klebt)      &  Klee, unter dem man sich verstecken kann
 *   °  trügerischer Stein (man sinkt ein)   ¹ ² fester Stein, den nur
 *      Einhorn 1 oder 2 leuchten sieht – die andere muss es sich sagen lassen
 *   ◆  Felsbrocken (nur ein Riesen-Einhorn drückt ihn weg)
 *   L X W  Zauberblumen: riesig, unsichtbar, ohne Atempause
 *   O  Blumenkanone   I Kerkerzelle   ¦ Kerkertor
 *   n Geist, j Käfer, Y Zuckermurrling, R V Ritter (geht quer, geht hoch
 *   und runter), J Räuber, Q Räuber mit Schleuder, U Fuchs mit Netz
 */
(() => {
  "use strict";

  const MAGIEN = ["licht", "pflanzen", "eis", "wasser", "feuer", "sturm", "regenbogen"];
  const [LICHT, PFLANZEN, EIS, WASSER, FEUER, STURM, REGENBOGEN] = [0, 1, 2, 3, 4, 5, 6];
  // Wie lange eine Magie Atem holt (Sekunden).
  const ATEM = [1.0, 1.5, 3.2, 4.5, 1.4, 4, 9];
  const TEMPO = 4.3;
  const EIS_DAUER = 11;
  const STOPP_DAUER = 4.5;
  const BLASE_DAUER = 9;
  const STURM_DAUER = 2.6;
  const RUNEN_DAUER = 6;
  // So weit reicht eine Magie zu Sperren und Schaltern (Felder).
  const REICHWEITE = 3.7;
  const HERZEN = 5;
  // Der Regenbogen: So lange wartet er auf den der anderen, und so nah
  // müssen sie beieinander stehen – dann wird es ein doppelter.
  const REGEN_DAUER = 3;
  const REGEN_NAH = 7;
  // Die Zauberblumen wirken eine Weile, dann wachsen sie nach.
  const BLUMEN = { L: "riesig", X: "unsichtbar", W: "sternig" };
  const BLUME_DAUER = { riesig: 13, unsichtbar: 13, sternig: 11 };

  const SPERREN = { "=": LICHT, P: PFLANZEN, D: FEUER, E: FEUER, F: WASSER, N: STURM };
  const SCHALTER = { l: FEUER, v: STURM, p: PFLANZEN };
  const TORE = "ABCGH";
  const WIND = { "→": [2.6, 0], "←": [-2.6, 0], "↑": [0, -2.6], "↓": [0, 2.6], "»": [7.5, 0], "«": [-7.5, 0], "⇑": [0, -7.5], "⇓": [0, 7.5] };
  const FLUESSIG = "~!";
  const TRUG = "°";
  const STEINE = "°¹²";
  const NEUBODEN = `≈&${STEINE}`;
  const BODEN = `.:*w${FLUESSIG}${Object.keys(WIND).join("")}${NEUBODEN}`;
  const RINGE = "αβγδε";
  const SPRUNG = { "►": [1, 0], "◄": [-1, 0], "▲": [0, -1], "▼": [0, 1] };
  const FELS = "◆";
  const GITTER = "¦";

  // Die Murrlinge: Leben, Tempo, wie weit sie sehen, wie gross sie sind;
  // wirkt = was eine Magie ausrichtet (sonst 1).
  const MONSTER = {
    murr: { hp: 1, tempo: 2.0, sicht: 5.5, r: 0.36 },
    glut: { hp: 2, tempo: 2.2, sicht: 6, r: 0.36, wirkt: { [WASSER]: 2, [EIS]: 2, [FEUER]: 0 } },
    frost: { hp: 2, tempo: 1.6, sicht: 7, r: 0.36, wirkt: { [FEUER]: 2, [EIS]: 0 } },
    dorn: { hp: 2, tempo: 0, sicht: 7, r: 0.4, wirkt: { [FEUER]: 2, [PFLANZEN]: 0 } },
    wolke: { hp: 2, tempo: 1.5, sicht: 8, r: 0.4, wirkt: { [LICHT]: 2, [STURM]: 0 }, fliegt: true },
    qualle: { hp: 2, tempo: 0.9, sicht: 0, r: 0.42, wirkt: { [STURM]: 2, [WASSER]: 0 } },
    dieb: { hp: 1, tempo: 3.6, sicht: 8, r: 0.34 },
    gross: { tempo: 1.5, sicht: 9, r: 0.75, folge: 5, gross: true },
    yeti: { tempo: 1.7, sicht: 30, r: 0.95, folge: 10, gross: true },
    krake: { tempo: 0, sicht: 30, r: 1.05, folge: 10, gross: true },
    drache: { tempo: 1.2, sicht: 30, r: 0.95, folge: 12, gross: true },
    vogel: { tempo: 2.4, sicht: 30, r: 0.95, folge: 12, gross: true, fliegt: true },
    koenig: { tempo: 1.9, sicht: 40, r: 1.15, folge: 18, gross: true },
    // Die Geheime Insel. scheu: rührt sich nur, wenn niemand hinschaut ·
    // ritter: geht seine Runde und sieht nur nach vorn · lauert: steckt in
    // einem Busch · schild: nur von hinten zu treffen · rammt: rennt los.
    geist: { hp: 2, tempo: 2.5, sicht: 9, r: 0.38, wirkt: { [LICHT]: 2, [REGENBOGEN]: 2 }, fliegt: true, scheu: true },
    kaefer: { hp: 2, tempo: 1.7, sicht: 7, r: 0.4, wirkt: { [PFLANZEN]: 2, [STURM]: 2 }, rammt: true },
    zucker: { hp: 2, tempo: 2.3, sicht: 6.5, r: 0.36, wirkt: { [WASSER]: 2, [FEUER]: 2 } },
    ritter: { hp: 3, tempo: 1.7, sicht: 5.6, r: 0.4, blick: true, ritter: true },
    raeuber: { hp: 2, tempo: 3.4, sicht: 5.2, r: 0.38, klaut: true, lauert: true },
    schleuder: { hp: 2, tempo: 1.7, sicht: 7.5, r: 0.38, wirft: 2.5, halt: 3.6, lauert: true },
    fuchs: { hp: 2, tempo: 2.3, sicht: 7, r: 0.38, wirft: 3.4, halt: 2.8, lauert: true },
    hauptmann: { tempo: 2, sicht: 30, r: 1, folge: 12, gross: true },
    rumpel: { tempo: 1.5, sicht: 30, r: 0.95, folge: 10, gross: true, blick: true, schild: true },
    nasch: { tempo: 1.6, sicht: 30, r: 1.05, folge: 10, gross: true },
    koenigin: { tempo: 2.3, sicht: 40, r: 0.95, folge: 15, gross: true, fliegt: true },
  };
  const MONSTERZEICHEN = { m: "murr", g: "glut", i: "frost", d: "dorn", u: "wolke", q: "qualle", y: "dieb", M: "gross", n: "geist", j: "kaefer", Y: "zucker", R: "ritter", V: "ritter", J: "raeuber", Q: "schleuder", U: "fuchs" };

  // Zufall, der auf jedem Gerät gleich fällt (mulberry32).
  function zufall(saat) {
    let a = saat >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const weit = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const klemme = (v, a, b) => Math.max(a, Math.min(b, v));

  // ==========================================================================
  // Die Karte lesen
  // ==========================================================================
  /*
   * o.magien  [[…3], […3]]  welche Magien jedes Einhorn hat
   * o.saat, o.schwer (Mondstufe), o.lokal [0, 1] welche Figuren dieses Gerät
   * lenkt, o.host (rechnet die Murrlinge), o.geholt (Set der Truhen, die
   * schon leer sind – nur auf der Insel)
   */
  function laden(karte, o = {}) {
    const breit = Math.max(...karte.zeilen.map((z) => [...z].length));
    const hoch = karte.zeilen.length;
    const roh = karte.zeilen.flatMap((z) => { const a = [...z]; while (a.length < breit) a.push(" "); return a; });
    const fest = roh.slice();
    const W = {
      karte, breit, hoch, fest, zeit: 0, tick: 0,
      schwer: Boolean(o.schwer), saat: o.saat || 1, siebte: Boolean(o.siebte),
      ringe: [], spruenge: new Map(), zellen: [], vorZelle: [], riese: null, fluss: null,
      magien: o.magien || [[2, 0, 4], [1, 3, 5]],
      lokal: o.lokal || [0, 1], host: o.host !== false,
      gruppen: [], grp: new Int16Array(breit * hoch).fill(-1),
      dinge: [], monster: [], platten: [], geysire: [], herkunft: [], orte: [],
      eisBis: new Float32Array(breit * hoch), stoppBis: 0, gefahrZeit: 0,
      start: [], ziel: null, baum: null, front: null, welle: 0, welleSeit: 0,
      kreise: [], kreisNr: 0,
      reg: new Map(), geaendert: true,
      ereignisse: [], spieler: [], fertig: false,
    };
    const rnd = zufall(W.saat * 7 + 3);
    const inArt = karte.orte || {};
    // B ist ein Tor – oder, wo einer der Grossen wohnt, sein Platz.
    const torHier = (c) => TORE.includes(c) && !(c === "B" && karte.gross);
    const bodenBei = (i) => {
      const x = i % breit;
      for (const j of [x > 0 ? i - 1 : -1, x < breit - 1 ? i + 1 : -1, i - breit, i + breit]) if (j >= 0 && j < roh.length && BODEN.includes(roh[j])) return roh[j] === ":" ? ":" : FLUESSIG.includes(roh[j]) || roh[j] in WIND || NEUBODEN.includes(roh[j]) ? "." : roh[j];
      return ".";
    };
    let id = 1;
    const ding = (art, i, mehr = {}) => { const d = { id: id++, art, x: (i % breit) + 0.5, y: Math.floor(i / breit) + 0.5, i, ...mehr }; W.dinge.push(d); return d; };
    const monster = (art, x, y, mehr = {}) => {
      const M = MONSTER[art];
      const m = { nr: W.monster.length, art, x, y, hx: x, hy: y, zx: x, zy: y, hp: (M.hp || 1) + (W.schwer && !M.gross && art !== "murr" ? 1 : 0), t: rnd() * 3, zustand: "ruht", bis: 0, vx: 0, vy: 0, wurzelBis: 0, eisBis: 0, da: true, tot: false, links: rnd() < 0.5, ...mehr };
      if (M.lauert && !mehr.welle && !mehr.ruf) m.zustand = "lauert";
      if (M.blick) { m.winkel = mehr.hoch ? Math.PI / 2 : m.links ? Math.PI : 0; m.blick = m.winkel; }
      if (M.gross) {
        const laenge = (karte.folge || M.folge) + (W.schwer ? 2 : 0);
        let f = rnd() < 0.5 ? 0 : 1;
        m.folge = [];
        let letzte = [-1, -1];
        for (let n = 0; n < laenge; n += 1) {
          let g;
          do g = W.magien[f][Math.floor(rnd() * W.magien[f].length)]; while (g === letzte[f] && W.magien[f].length > 1);
          letzte[f] = g;
          m.folge.push(g);
          f = 1 - f;
        }
        // Die Königin gibt erst nach, wenn beide zusammen den Regenbogen zaubern.
        if (art === "koenigin" && W.siebte) m.folge[laenge - 1] = REGENBOGEN;
        m.hp = laenge;
      }
      W.monster.push(m);
      return m;
    };
    roh.forEach((c, i) => {
      if (inArt[c]) {
        const a = inArt[c];
        W.orte.push({ zeichen: c, ...a, x: (i % breit) + 0.5, y: Math.floor(i / breit) + 0.5, i });
        fest[i] = "#";
        return;
      }
      if (c in SPERREN || c === "K" || c === "T" || c === FELS || c === GITTER || torHier(c)) return;
      if (BODEN.includes(c) || "# _".includes(c)) return;
      fest[i] = bodenBei(i);
      const x = (i % breit) + 0.5;
      const y = Math.floor(i / breit) + 0.5;
      if (c === "s") W.start.push({ x, y });
      else if (c === "Z") W.ziel = { x, y, i };
      else if (c === "S") W.herkunft.push({ x, y });
      else if (c === "b") { W.baum = { x, y, hp: 10, max: 10 }; fest[i] = "#"; }
      else if (c === "x" || c === "z") W.geysire.push({ x, y, art: c === "x" ? "geysir" : "blitz", phase: ((x * 7 + y * 3) % 10) / 10 });
      else if (c >= "1" && c <= "9") W.platten.push({ x, y, nr: c });
      else if (c in SCHALTER) { ding("schalter", i, { zeichen: c, magie: SCHALTER[c] }); if (c !== "p") fest[i] = "#"; }
      else if (c in MONSTERZEICHEN) monster(MONSTERZEICHEN[c], x, y, c === "V" ? { hoch: true } : {});
      else if (RINGE.includes(c)) W.ringe.push({ i, x, y, zeichen: c, nr: RINGE.indexOf(c) });
      else if (c in SPRUNG) ding("trampolin", i, { zeichen: c, richtung: SPRUNG[c] });
      else if (c in BLUMEN) ding("blume", i, { zeichen: c, wirkung: BLUMEN[c], naechst: 0 });
      else if (c === "O") ding("kanone", i, { bereit: 0 });
      else if (c === "I") W.zellen.push({ x, y, i });
      else if (c === "B") monster(karte.gross || "gross", x, y, { boss: true });
      else ding({ o: "hufeisen", h: "apfel", t: "truhe", c: "stern", f: "fohlen", r: "rast", k: "schluessel" }[c] || "nichts", i);
    });
    // karte.wechsel: Mal beginnt die eine drinnen, mal die andere.
    if (karte.wechsel && W.saat % 2) W.start.reverse();
    // Zusammenhängende Sperren sind eine Sperre.
    const ist = (c) => c in SPERREN || c === "K" || c === "T" || c === FELS || c === GITTER || torHier(c);
    roh.forEach((c, i) => {
      if (!ist(c) || W.grp[i] >= 0 || inArt[c]) return;
      const g = { nr: W.gruppen.length, id: id++, art: c, magie: SPERREN[c] ?? -1, felder: [], x: 0, y: 0 };
      const offen = [i];
      W.grp[i] = g.nr;
      while (offen.length) {
        const j = offen.pop();
        g.felder.push(j);
        const x = j % breit;
        for (const n of [x > 0 ? j - 1 : -1, x < breit - 1 ? j + 1 : -1, j - breit, j + breit]) if (n >= 0 && n < roh.length && roh[n] === c && W.grp[n] < 0) { W.grp[n] = g.nr; offen.push(n); }
      }
      g.x = g.felder.reduce((s, j) => s + (j % breit) + 0.5, 0) / g.felder.length;
      g.y = g.felder.reduce((s, j) => s + Math.floor(j / breit) + 0.5, 0) / g.felder.length;
      if (c === "K") {
        g.runen = [W.magien[0][Math.floor(rnd() * W.magien[0].length)], W.magien[1][Math.floor(rnd() * W.magien[1].length)]];
        if (W.schwer) g.runen.push(W.magien[rnd() < 0.5 ? 0 : 1][Math.floor(rnd() * 3)]);
        g.runen = [...new Set(g.runen)];
        g.runeBis = g.runen.map(() => 0);
      }
      W.gruppen.push(g);
    });
    // Die Wellen: alle Murrlinge stehen schon fest, sie kommen nur später.
    (karte.wellen || []).forEach((welle, n) => {
      let ab = 0;
      [...welle].forEach((c) => {
        if (c === " ") { ab += 2.5; return; }
        const von = W.herkunft[Math.floor(rnd() * W.herkunft.length)];
        monster(c === "B" ? karte.gross : MONSTERZEICHEN[c], von.x, von.y, { welle: n + 1, ab, da: false, boss: c === "B" });
        ab += W.schwer ? 0.7 : 1.1;
      });
    });
    // Der König ruft kleine Murrlinge, nach je fünf Treffern.
    if (karte.gross === "koenig") {
      const k = W.monster.find((m) => m.art === "koenig");
      if (k) [5, 10, 15].forEach((ab, n) => [...["mmmm", "gimmd", "umym"][n]].forEach((c, j) => monster(MONSTERZEICHEN[c], k.hx + Math.cos(j * 1.6 + n) * 3, k.hy + Math.sin(j * 1.6 + n) * 2.4, { ruf: ab, da: false })));
    }
    // Auch andere Grosse rufen Verstärkung: karte.ruft = { Treffer: "Zeichen" }.
    const ruft = W.monster.find((m) => m.boss && MONSTER[m.art].gross);
    if (ruft) Object.entries(karte.ruft || {}).forEach(([ab, wen], n) => [...wen].forEach((c, j) => monster(MONSTERZEICHEN[c], ruft.hx + Math.cos(j * 1.7 + n) * 3.2, ruft.hy + Math.sin(j * 1.7 + n) * 2.2, { ruf: Number(ab), da: false })));
    if (karte.flucht) W.front = { x: -4, los: false };
    spruengeBauen(W);
    if (karte.riese) W.riese = riesenTakt(W);
    if (karte.fluss && W.baum) W.fluss = flussBauen(W);
    if (o.geholt) for (const d of W.dinge) if (d.art === "truhe" && o.geholt.has(truheNr(W, d))) W.reg.set(d.id, { v: 1, w: 1, von: 2 });
    for (const f of [0, 1]) {
      const s = o.start?.[f] || W.start[f] || W.start[0] || { x: 1.5, y: 1.5 };
      W.spieler.push({
        f, x: s.x, y: s.y, vx: 0, vy: 0, dx: f ? -1 : 1, dy: 0, links: f === 1, will: null, pfad: null,
        herz: W.schwer ? 3 : HERZEN, max: W.schwer ? 3 : HERZEN, muede: false, muedeSeit: 0, hilfe: 0,
        schutzBis: 1.5, blaseBis: 0, sturmBis: 0, sturmTakt: 0, dash: null, zauberBis: 0, zauberArt: -1, freude: 0,
        cd: [0, 0, 0, 0, 0, 0, 0], regenBis: 0, riesigBis: 0, unsichtbarBis: 0, sternigBis: 0, netzBis: 0, kerker: false, kerkerSeit: 0, flug: null, hoehe: 0, ringZu: -1, sinkt: 0, sicher: { x: s.x, y: s.y }, laeuft: 0, gewirkt: 0, letzte: [], licht: 0, da: true, ruf: 0, heilt: 0,
      });
    }
    W.rast = { x: W.spieler[0].x, y: W.spieler[0].y, start: true };
    W.rasten = [];
    for (const p of W.spieler) p.rast = { x: p.x, y: p.y, start: true };
    return W;
  }
  /*
   * Feenringe und Trampoline sind Kanten von Feld zu Feld (W.spruenge) – so
   * finden auch Wegsuche, Rat und Automat hinüber.
   */
  function spruengeBauen(W) {
    for (const a of W.ringe) { const b = W.ringe.find((x) => x !== a && x.zeichen === a.zeichen); if (b) W.spruenge.set(a.i, b.i); }
    for (const d of W.dinge) {
      if (d.art !== "trampolin") continue;
      const [rx, ry] = d.richtung;
      for (let k = 2; k < 12; k += 1) {
        const i = feldBei(W, d.x + rx * k, d.y + ry * k);
        if (i < 0) break;
        if (W.grp[i] < 0 && BODEN.includes(W.fest[i]) && !"~!w°".includes(W.fest[i])) { W.spruenge.set(d.i, i); break; }
      }
    }
    if (!W.zellen.length) return;
    // Wo die Retterin steht: vor dem Gitter, aussen.
    const innen = new Set(W.zellen.map((z) => z.i));
    const offen = [...innen];
    const nachbarn = (i) => { const x = i % W.breit; return [x > 0 ? i - 1 : -1, x < W.breit - 1 ? i + 1 : -1, i - W.breit, i + W.breit].filter((j) => j >= 0 && j < W.fest.length); };
    while (offen.length) for (const j of nachbarn(offen.pop())) if (!innen.has(j) && W.grp[j] < 0 && BODEN.includes(W.fest[j])) { innen.add(j); offen.push(j); }
    for (const g of W.gruppen) if (g.art === GITTER) for (const i of g.felder) for (const j of nachbarn(i)) if (!innen.has(j) && W.grp[j] < 0 && BODEN.includes(W.fest[j])) W.vorZelle.push({ x: (j % W.breit) + 0.5, y: Math.floor(j / W.breit) + 0.5, i: j });
  }
  // Der Riese im Garten schläft, blinzelt, schaut – auf beiden Geräten
  // gleich, weil es nur an der Uhr und der Saat hängt.
  const BLINZELT = 1.5;
  const SCHAUT = 2.6;
  function riesenTakt(W) {
    const rnd = zufall(W.saat * 31 + 5);
    const ab = [];
    let z = 6;
    for (let n = 0; n < 400; n += 1) { ab.push(z); z += BLINZELT + SCHAUT + (W.schwer ? 3 : 4.2) + rnd() * 3; }
    return { ab };
  }
  // Was er gerade tut: { art: "schlaeft"|"blinzelt"|"schaut", rest, seit }.
  function riese(W) {
    if (!W.riese) return null;
    const uhr = W.karte.riese.uhr;
    if (W.stoppBis > W.zeit || (uhr && gedrueckt(W, uhr))) return { art: "schlaeft", rest: 1, seit: 9, fest: true };
    let n = 0;
    while (n < W.riese.ab.length - 1 && W.riese.ab[n + 1] <= W.zeit) n += 1;
    const seit = W.zeit - W.riese.ab[n];
    if (seit < 0) return { art: "schlaeft", rest: -seit, seit: 9 };
    if (seit < BLINZELT) return { art: "blinzelt", rest: BLINZELT - seit, seit };
    if (seit < BLINZELT + SCHAUT) return { art: "schaut", rest: BLINZELT + SCHAUT - seit, seit: seit - BLINZELT };
    return { art: "schlaeft", rest: (W.riese.ab[n + 1] ?? W.zeit + 5) - W.zeit, seit: seit - BLINZELT - SCHAUT };
  }
  // Wie weit es von jedem Feld zum Festtisch ist – dem folgen die Wellen.
  function flussBauen(W) {
    const d = new Float32Array(W.fest.length).fill(Infinity);
    const start = feldBei(W, W.baum.x, W.baum.y);
    d[start] = 0;
    const reihe = [start];
    for (let q = 0; q < reihe.length; q += 1) {
      const i = reihe[q];
      const x = i % W.breit;
      for (const j of [x > 0 ? i - 1 : -1, x < W.breit - 1 ? i + 1 : -1, i - W.breit, i + W.breit]) if (j >= 0 && j < W.fest.length && d[j] === Infinity && W.grp[j] < 0 && BODEN.includes(W.fest[j])) { d[j] = d[i] + 1; reihe.push(j); }
    }
    return d;
  }
  // Die wievielte Truhe einer Karte das ist (für den Spielstand der Insel).
  function truheNr(W, d) { return W.dinge.filter((x) => x.art === "truhe").indexOf(d); }

  // ==========================================================================
  // Was beide wissen müssen: Merker mit Fassung. Der höhere Stand gilt, bei
  // Gleichstand die höhere Figur – so sind sich beide Geräte immer einig,
  // egal in welcher Reihenfolge die Nachrichten kommen.
  // ==========================================================================
  const wert = (W, id) => W.reg.get(id)?.w || 0;
  function setze(W, id, w, von) {
    const alt = W.reg.get(id);
    if (alt && alt.w === w) return;
    W.reg.set(id, { v: (alt?.v || 0) + 1, w, von });
    W.geaendert = true;
  }
  const SCHADEN = 1000;      // + Murrling × 2 + Figur
  const MUEDE = 900;         // + Figur: wie oft ein Einhorn müde wurde
  const GESTOHLEN = 910;     // + Figur
  const WELLEN = 920;        // die Wellen sind geschafft
  const BAUMMUEDE = 921;
  const HEIM = 2000;         // + Fohlen (id): daheim

  // Das Kerkertor ist nur zu, solange jemand drin sitzt.
  const offen = (W, g) => (g.art === GITTER ? !W.spieler.some((s) => s.kerker && s.da) : wert(W, g.id) > 0 || (TORE.includes(g.art) && torOffen(W, g)));
  function gedrueckt(W, nr) { return W.platten.filter((p) => p.nr === nr).some((p) => W.spieler.some((s) => s.da && Math.abs(s.x - p.x) < 0.62 && Math.abs(s.y - p.y) < 0.62)); }
  function torOffen(W, g) {
    const t = W.karte.tore?.[g.art];
    if (!t) return true;
    // Wie eine Lifttür: Solange jemand mitten im Tor steht, geht es nicht zu.
    if (t.platten) return [...t.platten].every((nr) => gedrueckt(W, nr)) || W.spieler.some((s) => s.da && g.felder.some((i) => Math.abs((i % W.breit) + 0.5 - s.x) < 0.82 && Math.abs(Math.floor(i / W.breit) + 0.5 - s.y) < 0.74));
    if (t.schalter) return W.dinge.every((d) => d.art !== "schalter" || d.zeichen !== t.schalter || wert(W, d.id) > 0);
    if (t.monster) return W.monster.every((m) => m.tot || m.welle || m.ruf || m.boss);
    return true;
  }
  function schaden(W, m) { return wert(W, SCHADEN + m.nr * 2) + wert(W, SCHADEN + m.nr * 2 + 1); }
  const stufe = (W, m) => Math.min(m.folge.length, schaden(W, m));
  // Welche Magie ein Grosser gerade braucht (-1: keine, er hat Verstärkung).
  function braucht(W, m) {
    if (!m.folge || m.tot || !m.da) return -1;
    if (W.monster.some((x) => x.ruf && x.da && !x.tot)) return -1;
    // Das Naschmonster ist nur zu fassen, wenn es im Karamell klebt.
    if (m.art === "nasch" && m.zustand !== "klebt") return -1;
    return m.folge[stufe(W, m)] ?? -1;
  }
  function sterne(W) { const alle = W.dinge.filter((d) => d.art === "stern"); return { alle: alle.length, da: alle.filter((d) => wert(W, d.id)).length }; }
  function truhen(W) { const alle = W.dinge.filter((d) => d.art === "truhe"); return { alle: alle.length, da: alle.filter((d) => wert(W, d.id)).length }; }
  function fohlen(W) { const alle = W.dinge.filter((d) => d.art === "fohlen"); return { alle: alle.length, da: alle.filter((d) => wert(W, HEIM + d.id)).length }; }
  function grosse(W) { return W.monster.filter((m) => MONSTER[m.art].gross); }
  function hufeisen(W) {
    let n = W.dinge.filter((d) => d.art === "hufeisen" && wert(W, d.id)).length + truhen(W).da * 10;
    n += W.monster.filter((m) => m.tot).reduce((s, m) => s + (MONSTER[m.art].klaut || m.art === "dieb" ? 6 : MONSTER[m.art].gross ? 8 : 1), 0);
    return Math.max(0, n - wert(W, GESTOHLEN) - wert(W, GESTOHLEN + 1));
  }
  const mueden = (W) => wert(W, MUEDE) + wert(W, MUEDE + 1) + wert(W, BAUMMUEDE);
  // Steht das Ziel offen? Erst wenn alles gesammelt, alle daheim, alle
  // Wellen vorbei und die Grossen fröhlich sind.
  function zielOffen(W) {
    if (!W.ziel || W.karte.art === "insel") return false;
    const s = sterne(W);
    const f = fohlen(W);
    return s.da === s.alle && f.da === f.alle && (!W.karte.wellen || wert(W, WELLEN) > 0) && grosse(W).every((m) => m.tot || !m.boss);
  }

  // ==========================================================================
  // Gehen
  // ==========================================================================
  const feldBei = (W, x, y) => (x < 0 || y < 0 || x >= W.breit || y >= W.hoch ? -1 : Math.floor(y) * W.breit + Math.floor(x));
  function zu(W, i, P = null) {
    if (i < 0) return true;
    const c = W.fest[i];
    if (c === "#" || c === " " || c === "_") return true;
    const g = W.grp[i];
    if (g >= 0) return !offen(W, W.gruppen[g]);
    if (FLUESSIG.includes(c)) return !(W.eisBis[i] > W.zeit);
    if (c === "w") return !(P && P.blaseBis > W.zeit);
    return false;
  }
  const RX = 0.3;
  const RY = 0.22;
  const eckeZu = (W, x, y, P) => zu(W, feldBei(W, x - RX, y - RY), P) || zu(W, feldBei(W, x + RX, y - RY), P) || zu(W, feldBei(W, x - RX, y + RY), P) || zu(W, feldBei(W, x + RX, y + RY), P);
  function schiebe(W, P, dx, dy) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 0.2));
    let weg = 0;
    for (let k = 0; k < n; k += 1) {
      const sx = dx / n;
      const sy = dy / n;
      let kam = false;
      if (sx) {
        if (!eckeZu(W, P.x + sx, P.y, P)) { P.x += sx; kam = true; } else if (Math.abs(sy) < Math.abs(sx) * 0.6) {
          // An einer Ecke hängen geblieben: ein wenig daran vorbeischieben.
          for (const s of [0.42, -0.42]) if (!eckeZu(W, P.x + sx, P.y + s, P) && !eckeZu(W, P.x, P.y + Math.sign(s) * Math.abs(sx), P)) { P.y += Math.sign(s) * Math.abs(sx) * 0.7; kam = true; break; }
        }
      }
      if (sy) {
        if (!eckeZu(W, P.x, P.y + sy, P)) { P.y += sy; kam = true; } else if (Math.abs(sx) < Math.abs(sy) * 0.6) {
          for (const s of [0.42, -0.42]) if (!eckeZu(W, P.x + s, P.y + sy, P) && !eckeZu(W, P.x + Math.sign(s) * Math.abs(sy), P.y, P)) { P.x += Math.sign(s) * Math.abs(sy) * 0.7; kam = true; break; }
        }
      }
      if (kam) weg += 1;
    }
    return weg > 0;
  }

  // Gegen starken Wind kommt niemand an.
  const gegenWind = (W, i, dx, dy) => { const w = WIND[W.fest[i]]; return Boolean(w) && Math.abs(w[0]) + Math.abs(w[1]) > 5 && w[0] * dx + w[1] * dy < 0; };
  /*
   * Der Weg zu einem Feld, Schritt für Schritt (Breitensuche mit acht
   * Richtungen, ohne Ecken zu schneiden). o.durch: auch durch Sperren, die
   * noch zu sind – jede kostet einen Umweg wert (für Funkels Rat und den
   * Automaten). Zurück kommen die Felder vom Start bis zum Ziel, oder null.
   */
  function weg(W, P, ziele, o = {}) {
    const start = feldBei(W, P.x, P.y);
    const ende = new Set(Array.isArray(ziele) ? ziele : [ziele]);
    const kosten = new Float32Array(W.fest.length).fill(Infinity);
    const von = new Int32Array(W.fest.length).fill(-1);
    // Ein Eimer je ganze Kosten: schnell genug für jedes Bild.
    const eimer = [[start]];
    kosten[start] = 0;
    const preis = (i) => {
      if (o.meide?.has(i)) return Infinity;
      // Trügerische Steine: Wer nur antippt, weiss davon nichts.
      if ((o.durch || o.klug) && W.fest[i] === TRUG) return Infinity;
      if (!zu(W, i, P)) return 1;
      if (!o.durch) return Infinity;
      const c = W.fest[i];
      if (c === "#" || c === " " || c === "_") return Infinity;
      if (FLUESSIG.includes(c) || c === "w") return 2;
      const g = W.gruppen[W.grp[i]];
      return g ? (TORE.includes(g.art) || g.art === "T" || g.art === GITTER ? 14 : 6) : 1;
    };
    for (let k = 0; k < eimer.length; k += 1) {
      const e = eimer[k];
      if (!e) continue;
      for (let q = 0; q < e.length; q += 1) {
        const i = e[q];
        if (Math.round(kosten[i] * 2) !== k) continue;
        if (ende.has(i)) {
          const w = [];
          for (let j = i; j !== start && j >= 0; j = von[j]) w.push(j);
          return w.reverse();
        }
        // Ein Sprung: vom Ring in den Ring, vom Trampolin hinüber.
        const hin = W.spruenge.get(i);
        if (hin !== undefined) {
          if (kosten[i] + 1 < kosten[hin] && !o.meide?.has(hin)) { kosten[hin] = kosten[i] + 1; von[hin] = i; (eimer[Math.round(kosten[hin] * 2)] ||= []).push(hin); }
          if (i !== start && W.spruenge.get(von[i]) !== i) continue;
        }
        const x = i % W.breit;
        const y = Math.floor(i / W.breit);
        for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
          if (!dx && !dy) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W.breit || ny >= W.hoch) continue;
          const j = ny * W.breit + nx;
          if (gegenWind(W, i, dx, dy) || gegenWind(W, j, dx, dy)) continue;
          if (dx && dy && (zu(W, y * W.breit + nx, P) || zu(W, ny * W.breit + x, P) || zu(W, j, P))) continue;
          const p = preis(j);
          if (p === Infinity) continue;
          const neu = kosten[i] + (dx && dy ? p * 1.5 : p);
          if (neu >= kosten[j]) continue;
          kosten[j] = neu;
          von[j] = i;
          (eimer[Math.round(neu * 2)] ||= []).push(j);
        }
      }
    }
    return null;
  }
  // Zum angetippten Punkt laufen: der Weg dorthin, sonst so nah wie möglich.
  function geheZu(W, P, x, y, o = {}) {
    const i = feldBei(W, x, y);
    P.will = null;
    if (i >= 0 && !zu(W, i, P)) {
      const w = weg(W, P, i, o);
      // Steht man auf dem Ring und will zurück, geht das gleich.
      if (w?.length && W.spruenge.get(feldBei(W, P.x, P.y)) === w[0]) P.ringZu = -1;
      if (w) { P.pfad = w.map((j) => ({ x: (j % W.breit) + 0.5, y: Math.floor(j / W.breit) + 0.5 })); if (P.pfad.length) P.pfad[P.pfad.length - 1] = { x: klemme(x, Math.floor(x) + 0.32, Math.floor(x) + 0.68), y: klemme(y, Math.floor(y) + 0.32, Math.floor(y) + 0.68) }; else P.pfad = null; return true; }
    }
    // Unerreichbar: bis an den Rand.
    let nah = null;
    for (let r = 1; r <= 3 && !nah; r += 1) for (let dy = -r; dy <= r; dy += 1) for (let dx = -r; dx <= r; dx += 1) {
      const j = feldBei(W, x + dx, y + dy);
      if (j < 0 || zu(W, j, P)) continue;
      const w = weg(W, P, j, o);
      if (w && (!nah || Math.hypot(dx, dy) < nah.d)) nah = { d: Math.hypot(dx, dy), w };
    }
    P.pfad = nah?.w.length ? nah.w.map((j) => ({ x: (j % W.breit) + 0.5, y: Math.floor(j / W.breit) + 0.5 })) : null;
    return Boolean(nah);
  }

  const melde = (W, art, mehr = {}) => W.ereignisse.push({ art, ...mehr });

  function verletzt(W, P, wo, n = 1) {
    if (P.muede || P.schutzBis > W.zeit || P.blaseBis > W.zeit || P.dash || W.fertig || P.riesigBis > W.zeit || P.kerker || P.flug) return false;
    // Auf der Insel wird niemand müde: Dort ist man unterwegs, nicht im Abenteuer.
    const sanft = W.karte.art === "insel";
    P.herz = Math.max(sanft ? 1 : 0, P.herz - n);
    P.schutzBis = W.zeit + (sanft ? 3.2 : 1.6);
    P.pfad = null;
    if (wo) { const d = Math.max(0.2, weit(P, wo)); P.stoss = { x: ((P.x - wo.x) / d) * 6, y: ((P.y - wo.y) / d) * 6, bis: W.zeit + 0.18 }; }
    melde(W, "aua", { f: P.f, x: P.x, y: P.y });
    if (P.herz === 0) {
      P.muede = true;
      P.muedeSeit = W.zeit;
      P.hilfe = 0;
      P.will = null;
      setze(W, MUEDE + P.f, wert(W, MUEDE + P.f) + 1, P.f);
      melde(W, "muede", { f: P.f, x: P.x, y: P.y });
    }
    return true;
  }
  const rastplatz = (W, d) => ({ x: d.x, y: zu(W, feldBei(W, d.x, d.y + 0.6)) ? d.y : d.y + 0.6 });
  // Der letzte Rastplatz, zu dem man von hier aus auch laufen könnte. Auf
  // Karten mit zwei getrennten Wegen darf niemand auf dem Weg der anderen
  // aufwachen – sonst fehlt drüben für immer jemand für die Druckplatten.
  function rastFuer(W, P) {
    for (const r of [...W.rasten].reverse()) if (weg(W, P, feldBei(W, r.x, r.y))) return r;
    return P.rast;
  }
  function aufwachen(W, P, rast) {
    P.muede = false;
    P.herz = Math.min(P.max, 3);
    P.schutzBis = W.zeit + 2.5;
    if (rast) {
      const r = rastFuer(W, P);
      P.x = r.x + (r.start ? 0 : P.f ? 0.7 : -0.7);
      P.y = r.y + (r.start ? 0 : 0.6);
      if (eckeZu(W, P.x, P.y, P)) { P.x = r.x; P.y = r.y; }
      P.sicher = { x: P.x, y: P.y };
    }
    melde(W, "wach", { f: P.f, x: P.x, y: P.y, rast });
  }

  // Vom Ritter erwischt: ab in den Kerker. Das kostet kein Herz und keinen
  // Stern – aber die andere muss einen holen kommen.
  function einsperren(W, P) {
    const z = W.zellen[P.f] || W.zellen[0];
    Object.assign(P, { kerker: true, kerkerSeit: W.zeit, hilfe: 0, pfad: null, will: null, dash: null, flug: null, vx: 0, vy: 0, x: z.x, y: z.y, sicher: { x: z.x, y: z.y }, riesigBis: 0, unsichtbarBis: 0 });
    for (const d of W.dinge) if (d.art === "fohlen" && wert(W, d.id) === P.f + 1 && !wert(W, HEIM + d.id)) { setze(W, d.id, 0, P.f); d.spur = []; d.schreckBis = W.zeit + 1.5; }
    melde(W, "kerker", { f: P.f, x: P.x, y: P.y });
  }
  function kerkerSchritt(W, P, andere, dt) {
    const hilft = andere.da && !andere.muede && !andere.kerker && W.vorZelle.some((v) => Math.hypot(v.x - andere.x, v.y - andere.y) < 1.2);
    P.hilfe = hilft ? P.hilfe + dt / 1.1 : Math.max(0, P.hilfe - dt);
    // Sitzen beide, fehlt die andere oder dauert es ewig: Eine Maus bringt
    // den Schlüssel. Hier bleibt niemand hängen.
    const lange = W.zeit - P.kerkerSeit;
    const maus = (andere.kerker && andere.da && lange > 3) || (!andere.da && lange > 5) || lange > 24;
    if (P.hilfe < 1 && !maus) return;
    P.kerker = false;
    P.hilfe = 0;
    P.schutzBis = W.zeit + 3;
    melde(W, "befreit", { f: P.f, x: P.x, y: P.y, maus: P.hilfe < 1 && maus });
  }
  // Von Ring zu Ring, oder im Bogen übers Trampolin.
  function sprungPfad(P, W, nach) { const n = (P.pfad || []).slice(0, 3).findIndex((q) => feldBei(W, q.x, q.y) === nach); P.pfad = n >= 0 && P.pfad.length > n + 1 ? P.pfad.slice(n + 1) : null; }
  function springeBei(W, P) {
    for (const r of W.ringe) {
      const d = weit(r, P);
      if (P.ringZu === r.i) { if (d > 0.72) P.ringZu = -1; continue; }
      if (d > 0.45 || !W.spruenge.has(r.i)) continue;
      const i = W.spruenge.get(r.i);
      const von = { x: P.x, y: P.y };
      P.x = (i % W.breit) + 0.5;
      P.y = Math.floor(i / W.breit) + 0.5;
      P.ringZu = i;
      P.vx = P.vy = 0;
      P.dash = null;
      P.schutzBis = Math.max(P.schutzBis, W.zeit + 0.8);
      sprungPfad(P, W, i);
      melde(W, "ring", { f: P.f, x: von.x, y: von.y, zx: P.x, zy: P.y });
      return true;
    }
    for (const d of W.dinge) {
      if (d.art !== "trampolin" || Math.abs(d.x - P.x) > 0.44 || Math.abs(d.y - P.y) > 0.44 || !W.spruenge.has(d.i)) continue;
      const i = W.spruenge.get(d.i);
      const bx = (i % W.breit) + 0.5;
      const by = Math.floor(i / W.breit) + 0.5;
      const dauer = 0.42 + Math.hypot(bx - P.x, by - P.y) * 0.075;
      P.flug = { ax: P.x, ay: P.y, bx, by, ab: W.zeit, dauer };
      P.dash = null;
      P.links = bx < P.x - 0.1 ? true : bx > P.x + 0.1 ? false : P.links;
      sprungPfad(P, W, i);
      melde(W, "huepf", { f: P.f, x: P.x, y: P.y });
      return true;
    }
    return false;
  }
  const versteckt = (W, P) => P.unsichtbarBis > W.zeit || W.fest[feldBei(W, P.x, P.y)] === "&";

  function spielerSchritt(W, P, dt) {
    const z = W.zeit;
    const andere = W.spieler[1 - P.f];
    if (P.flug) {
      const F = P.flug;
      const k = klemme((z - F.ab) / F.dauer, 0, 1);
      P.x = F.ax + (F.bx - F.ax) * k;
      P.y = F.ay + (F.by - F.ay) * k;
      P.hoehe = Math.sin(k * Math.PI);
      P.laeuft = 1;
      if (k < 1) return;
      P.flug = null;
      P.hoehe = 0;
      P.vx = P.vy = 0;
      P.schutzBis = Math.max(P.schutzBis, z + 0.4);
      melde(W, "landet", { f: P.f, x: P.x, y: P.y });
    }
    if (P.kerker) kerkerSchritt(W, P, andere, dt);
    if (P.netzBis > z) {
      // Im Netz: zappeln, bis die andere da ist – oder bis es von selbst reisst.
      P.laeuft = 0;
      P.pfad = null;
      if (andere.da && !andere.muede && !(andere.netzBis > z) && weit(P, andere) < 1.5) { P.hilfe += dt / 0.7; if (P.hilfe >= 1) { P.netzBis = 0; P.hilfe = 0; P.schutzBis = z + 2; melde(W, "befreit", { f: P.f, x: P.x, y: P.y, netz: true }); } } else P.hilfe = Math.max(0, P.hilfe - dt);
      return;
    }
    if (P.muede) {
      P.laeuft = 0;
      if (andere.da && !andere.muede && weit(P, andere) < 1.35) { P.hilfe += dt / 1.4; if (P.hilfe >= 1) aufwachen(W, P, false); } else P.hilfe = Math.max(0, P.hilfe - dt);
      const lange = z - P.muedeSeit;
      if (P.muede && ((andere.muede && andere.da && lange > 2.2) || lange > 14 || (!andere.da && lange > 3))) aufwachen(W, P, true);
      return;
    }
    // Wohin?
    let wx = 0;
    let wy = 0;
    if (P.dash) {
      if (z >= P.dash.bis) P.dash = null;
      else { schiebe(W, P, P.dash.x * 12.5 * dt, P.dash.y * 12.5 * dt); P.links = P.dash.x < 0; P.laeuft = 1; }
    }
    if (P.pfad && !P.pfad.length) P.pfad = null;
    if (!P.dash) {
      if (P.will) { const l = Math.hypot(P.will.x, P.will.y); if (l > 0.12) { const s = Math.min(1, l); wx = (P.will.x / l) * s; wy = (P.will.y / l) * s; } } else if (P.pfad) {
        // Starker Wind trägt einen über das nächste Feld hinaus: weiter zum übernächsten.
        if (P.pfad.length > 1 && Math.abs(WIND[W.fest[feldBei(W, P.x, P.y)]]?.[0] || 0) + Math.abs(WIND[W.fest[feldBei(W, P.x, P.y)]]?.[1] || 0) > 5) P.pfad.shift();
        const n = P.pfad[0];
        const d = weit(P, n);
        if (d < 0.14) { P.pfad.shift(); if (!P.pfad.length) P.pfad = null; } else { wx = (n.x - P.x) / d; wy = (n.y - P.y) / d; if (P.pfad.length === 1 && d < 0.4) { wx *= 0.6; wy *= 0.6; } }
        // Steckt er fest (Tor wieder zu), hört er auf zu laufen.
        if (P.pfad) { P.stau = P.stauX !== undefined && Math.hypot(P.x - P.stauX, P.y - P.stauY) < 0.004 ? (P.stau || 0) + dt : 0; P.stauX = P.x; P.stauY = P.y; if (P.stau > 0.5) { P.pfad = null; P.stau = 0; } }
      }
      const c = W.fest[feldBei(W, P.x, P.y)];
      const tempo = TEMPO * (c === "w" ? 0.8 : c === "≈" && !(P.riesigBis > z) ? 0.42 : 1);
      const glatt = c === "*" ? 1.9 : 14;
      const a = Math.min(1, dt * glatt);
      P.vx += (wx * tempo - P.vx) * a;
      P.vy += (wy * tempo - P.vy) * a;
      let sx = P.vx;
      let sy = P.vy;
      const w = WIND[c];
      if (w && z >= W.stoppBis && P.blaseBis < z) { sx += w[0]; sy += w[1]; }
      if (P.stoss) { if (z < P.stoss.bis) { sx += P.stoss.x; sy += P.stoss.y; } else P.stoss = null; }
      const vorX = P.x;
      const vorY = P.y;
      if (Math.abs(sx) + Math.abs(sy) > 0.02) schiebe(W, P, sx * dt, sy * dt);
      if (c === "*" && Math.hypot(P.x - vorX, P.y - vorY) < Math.hypot(sx, sy) * dt * 0.3) { P.vx *= 0.5; P.vy *= 0.5; }
      const l = Math.hypot(wx, wy);
      P.laeuft = l > 0.1 ? l : 0;
      if (l > 0.1) { P.dx = wx / l; P.dy = wy / l; if (Math.abs(wx) > 0.15) P.links = wx < 0; }
    }
    // Der Boden unter den Hufen.
    const i = feldBei(W, P.x, P.y);
    if (zu(W, i, P)) {
      const c = W.fest[i];
      P.x = P.sicher.x;
      P.y = P.sicher.y;
      P.pfad = null;
      P.vx = 0;
      P.vy = 0;
      P.dash = null;
      melde(W, "platsch", { f: P.f, x: P.x, y: P.y, lava: c === "!" });
      if (FLUESSIG.includes(c) || c === "w") verletzt(W, P, null);
    } else {
      const c = W.fest[i];
      // Ein trügerischer Stein sinkt ein. Das kostet nichts, man steht
      // einfach wieder auf dem letzten festen.
      P.sinkt = c === TRUG && !P.dash ? P.sinkt + dt : 0;
      if (P.sinkt > 0.32) { P.x = P.sicher.x; P.y = P.sicher.y; P.pfad = null; P.vx = P.vy = 0; P.sinkt = 0; melde(W, "versinkt", { f: P.f, x: (i % W.breit) + 0.5, y: Math.floor(i / W.breit) + 0.5, i }); }
      if (!FLUESSIG.includes(c) && c !== TRUG && c !== "w" && !(c in WIND) && c !== "*" && (W.grp[i] < 0 || !TORE.includes(W.gruppen[W.grp[i]].art))) { P.sicher.x = P.x; P.sicher.y = P.y; }
    }
    if (springeBei(W, P)) return;
    // Der Riese schaut: Wer sich jetzt rührt, wird zurückgepustet.
    const R = riese(W);
    if (R?.art === "schaut" && R.seit > 0.35 && P.laeuft > 0.1 && P.x > (W.karte.riese.ab || 0) && !P.kerker && !versteckt(W, P)) {
      melde(W, "gepustet", { f: P.f, x: P.x, y: P.y });
      Object.assign(P, { x: P.rast.x, y: P.rast.y, pfad: null, will: null, vx: 0, vy: 0, schutzBis: z + 1.5, sicher: { x: P.rast.x, y: P.rast.y } });
      return;
    }
    // Riesengross: Felsbrocken rollen davon.
    if (P.riesigBis > z) for (const g of W.gruppen) if (g.art === FELS && !offen(W, g) && nahBei(W, P, g, 1.55)) { setze(W, g.id, 1, P.f); melde(W, "auf", { f: P.f, x: g.x, y: g.y, sperre: FELS, nr: g.nr }); }
    // Das Blitzfeld wirkt, wo man geht.
    if (P.sturmBis > z) { P.sturmTakt -= dt; if (P.sturmTakt <= 0) { P.sturmTakt = 0.6; treffen(W, P, STURM, (m) => weit(m, P) < 2.5 + MONSTER[m.art].r); sperrenBei(W, P, STURM, 2.6); } }
    if (P.dash) { treffen(W, P, FEUER, (m) => weit(m, P) < 0.75 + MONSTER[m.art].r, P.dash); sperrenBei(W, P, FEUER, 1.15); }
    dingeBei(W, P, dt);
    // Berührt?
    for (const m of W.monster) {
      if (!m.da || m.tot || P.kerker) continue;
      const M = MONSTER[m.art];
      const d = weit(m, P);
      if (P.riesigBis > z && d < M.r + 0.95) { hieb(W, P, m, 3, -1); continue; }
      if (d > M.r + 0.36 || (m.zustand === "lauert" && d > 0.4)) continue;
      if (m.eisBis > z) { hieb(W, P, m, 1, EIS); continue; }
      if (P.blaseBis > z) { hieb(W, P, m, 1, WASSER); continue; }
      if (m.zustand === "wirr" || m.wurzelBis > z || P.dash || P.muede || P.schutzBis > z) continue;
      if (m.zustand === "klebt" || (M.ritter && P.unsichtbarBis > z)) continue;
      if (M.ritter && W.zellen.length) { einsperren(W, P); return; }
      if (m.art === "dieb" || M.klaut) {
        if (m.beute) continue;
        const n = Math.min(4, hufeisen(W));
        setze(W, GESTOHLEN + P.f, wert(W, GESTOHLEN + P.f) + n, P.f);
        P.schutzBis = z + 1.5;
        m.beute = true;
        melde(W, "geklaut", { f: P.f, x: P.x, y: P.y, n });
      } else if (verletzt(W, P, m)) m.rueckBis = z + 0.8;
    }
    if (W.stoppBis <= z) for (const g of W.geysire) if (geysirAn(W, g) && weit(g, P) < 0.72) verletzt(W, P, g);
    for (const k of W.kreise) if (!k.traf && k.t <= z && z < k.t + 0.25 && weit(k, P) < k.r) {
      if (k.art !== "fuchs") { if (verletzt(W, P, k)) k.traf = true; } else if (!P.muede && P.schutzBis <= z && P.blaseBis <= z && !P.dash && P.riesigBis <= z && !P.kerker) { k.traf = true; P.netzBis = z + 8; P.hilfe = 0; P.pfad = null; P.vx = P.vy = 0; melde(W, "netz", { f: P.f, x: P.x, y: P.y }); }
    }
    if (W.front?.los && P.x < W.front.x + 0.4) {
      // Eingeholt: ein Stück voraus wieder absetzen.
      const vorn = andere.da && !andere.muede && andere.x > W.front.x + 2.5 ? andere : freiesFeld(W, W.front.x + 5, P.y);
      verletzt(W, P, null);
      if (vorn) { P.x = vorn.x; P.y = vorn.y; P.sicher = { x: P.x, y: P.y }; }
      P.pfad = null;
      melde(W, "ueberrollt", { f: P.f, x: P.x, y: P.y });
    }
  }
  function freiesFeld(W, x, y) {
    let best = null;
    for (let dx = 0; dx < 7; dx += 1) for (let j = 0; j < W.hoch; j += 1) {
      const p = { x: Math.floor(x) + dx + 0.5, y: j + 0.5 };
      const i = feldBei(W, p.x, p.y);
      if (i < 0 || zu(W, i) || "~!w".includes(W.fest[i])) continue;
      const d = dx * 3 + Math.abs(p.y - y);
      if (!best || d < best.d) best = { ...p, d };
    }
    return best;
  }
  const GEYSIR = 3.4;
  const geysirPhase = (W, g) => ((W.gefahrZeit / GEYSIR + g.phase) % 1 + 1) % 1;
  const geysirAn = (W, g) => geysirPhase(W, g) > 0.68;

  // Was man im Vorbeigehen aufhebt.
  function dingeBei(W, P, dt) {
    for (const d of W.dinge) {
      const da = Math.abs(d.x - P.x) < 0.95 && Math.abs(d.y - P.y) < 0.95;
      if (d.art === "fohlen") { if (da && !P.muede && !wert(W, HEIM + d.id) && wert(W, d.id) !== P.f + 1 && !(d.schreckBis > W.zeit) && wert(W, d.id) === 0) { setze(W, d.id, P.f + 1, P.f); melde(W, "fohlen", { f: P.f, x: d.x, y: d.y, id: d.id }); } continue; }
      if (!da) continue;
      if (d.art === "rast") {
        if (!wert(W, d.id)) { setze(W, d.id, 1, P.f); melde(W, "rast", { f: P.f, x: d.x, y: d.y }); }
        P.rast = rastplatz(W, d);
        if (P.herz < P.max) { P.heilt += dt; if (P.heilt > 1.2) { P.heilt = 0; P.herz += 1; melde(W, "herz", { f: P.f, x: P.x, y: P.y }); } }
        continue;
      }
      if (d.art === "blume") {
        // Die Zauberblumen wachsen nach – darum gehören sie niemandem allein.
        if (weit(d, P) > 0.7 || d.naechst > W.zeit || P.muede || P.kerker || P[`${d.wirkung}Bis`] > W.zeit + 6) continue;
        d.naechst = W.zeit + 7;
        P[`${d.wirkung}Bis`] = W.zeit + BLUME_DAUER[d.wirkung];
        melde(W, "blume", { f: P.f, x: d.x, y: d.y, wirkung: d.wirkung });
        continue;
      }
      if (wert(W, d.id) || weit(d, P) > 0.75) continue;
      if (d.art === "apfel") { if (P.herz >= P.max) continue; P.herz += 1; }
      if (!["hufeisen", "apfel", "truhe", "stern", "schluessel"].includes(d.art)) continue;
      setze(W, d.id, 1, P.f);
      melde(W, d.art, { f: P.f, x: d.x, y: d.y, id: d.id });
    }
    // Schlösser gehen auf, wenn ein Schlüssel übrig ist.
    for (const g of W.gruppen) {
      if (g.art !== "T" || offen(W, g)) continue;
      if (Math.hypot(g.x - P.x, g.y - P.y) > 1.7 && !nahBei(W, P, g, 1.25)) continue;
      const uebrig = W.dinge.filter((d) => d.art === "schluessel" && wert(W, d.id)).length - W.gruppen.filter((x) => x.art === "T" && offen(W, x)).length;
      if (uebrig > 0) { setze(W, g.id, 1, P.f); melde(W, "auf", { f: P.f, x: g.x, y: g.y, sperre: "T" }); }
    }
  }

  // ==========================================================================
  // Zaubern
  // ==========================================================================
  const lebt = (m) => m.da && !m.tot;
  const drehung = (von, nach) => { let d = nach - von; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
  // Schaut der Ritter mit dem Schild gerade anderswohin?
  const dahinter = (m, P) => m.zustand === "wirr" || Math.abs(drehung(m.blick || 0, Math.atan2(P.y - m.y, P.x - m.x))) > 1.55;
  function hieb(W, P, m, n, magie) {
    if (!lebt(m) || !W.lokal.includes(P.f)) return;
    const M = MONSTER[m.art];
    if (M.gross) {
      if (braucht(W, m) !== magie || m.sperreBis > W.zeit) return;
      // Vor dem Schild prallt alles ab: Jemand muss hinter ihn kommen.
      if (M.schild && !dahinter(m, P)) { m.sperreBis = W.zeit + 0.6; melde(W, "abgeprallt", { x: m.x, y: m.y, nr: m.nr, schild: true }); return; }
      m.sperreBis = W.zeit + 2;
      setze(W, SCHADEN + m.nr * 2 + P.f, wert(W, SCHADEN + m.nr * 2 + P.f) + 1, P.f);
      melde(W, "gross", { f: P.f, x: m.x, y: m.y, nr: m.nr, stufe: stufe(W, m), von: m.folge.length });
      return;
    }
    const k = (M.wirkt?.[magie] ?? 1) * n;
    if (m.sperreBis > W.zeit && m.sperreArt === magie) return;
    m.sperreBis = W.zeit + 0.45;
    m.sperreArt = magie;
    if (!k) { melde(W, "abgeprallt", { x: m.x, y: m.y, nr: m.nr }); return; }
    setze(W, SCHADEN + m.nr * 2 + P.f, wert(W, SCHADEN + m.nr * 2 + P.f) + k, P.f);
    melde(W, "hieb", { f: P.f, x: m.x, y: m.y, nr: m.nr });
  }
  function treffen(W, P, magie, trifft, stoss = null) {
    for (const m of W.monster) {
      if (!lebt(m) || !trifft(m)) continue;
      hieb(W, P, m, 1, magie);
      if (W.host && stoss && !MONSTER[m.art].gross) { m.rueckBis = W.zeit + 0.5; m.vx = stoss.x * 7; m.vy = stoss.y * 7; }
    }
  }
  const nahBei = (W, P, g, r) => g.felder.some((j) => Math.hypot((j % W.breit) + 0.5 - P.x, Math.floor(j / W.breit) + 0.5 - P.y) <= r);
  // Sperren und Schalter in Reichweite: Was die Magie kann, geht auf.
  function sperrenBei(W, P, magie, r) {
    let n = 0;
    const meins = W.lokal.includes(P.f);
    for (const g of W.gruppen) {
      if (offen(W, g)) continue;
      if (g.magie === magie && nahBei(W, P, g, r)) { n += 1; if (meins) { setze(W, g.id, 1, P.f); melde(W, "auf", { f: P.f, x: g.x, y: g.y, sperre: g.art, nr: g.nr }); } }
      if (g.art === "K") {
        const j = g.runen.indexOf(magie);
        if (j >= 0 && nahBei(W, P, g, Math.max(r, REICHWEITE))) {
          n += 1;
          g.runeBis[j] = W.zeit + RUNEN_DAUER;
          melde(W, "rune", { x: g.x, y: g.y, nr: g.nr });
          if (g.runeBis.every((b) => b > W.zeit) && meins) { setze(W, g.id, 1, P.f); melde(W, "auf", { f: P.f, x: g.x, y: g.y, sperre: "K", nr: g.nr }); }
        }
      }
    }
    for (const d of W.dinge) if (d.art === "schalter" && d.magie === magie && !wert(W, d.id) && weit(d, P) <= r) { n += 1; if (meins) { setze(W, d.id, 1, P.f); melde(W, "schalter", { f: P.f, x: d.x, y: d.y, zeichen: d.zeichen }); } }
    return n;
  }
  function ziele(W, P, r) { return W.monster.filter((m) => lebt(m) && weit(m, P) < r + MONSTER[m.art].r).sort((a, b) => weit(a, P) - weit(b, P)); }

  // Ein Einhorn zaubert. Nur auf dem Gerät, das es lenkt.
  function zaubere(W, f, magie) {
    const P = W.spieler[f];
    if (!P || P.muede || W.fertig || !(magie === REGENBOGEN ? W.siebte : W.magien[f].includes(magie)) || P.cd[magie] > W.zeit || P.netzBis > W.zeit || P.flug) return false;
    P.cd[magie] = W.zeit + (P.sternigBis > W.zeit && magie !== REGENBOGEN ? 0.35 : ATEM[magie]);
    // Hinschauen, wo etwas ist: Murrling, Sperre – sonst geradeaus.
    let hin = null;
    const nah = ziele(W, P, magie === LICHT ? 6 : 4.5).filter((m) => !MONSTER[m.art].gross || braucht(W, m) === magie)[0];
    const g = W.gruppen.filter((x) => !offen(W, x) && (x.magie === magie || x.runen?.includes(magie)) && nahBei(W, P, x, REICHWEITE + 0.1))[0];
    if (g && !(nah && weit(nah, P) < 1.6)) { const j = g.felder.reduce((a, b) => (Math.hypot((a % W.breit) + 0.5 - P.x, Math.floor(a / W.breit) + 0.5 - P.y) < Math.hypot((b % W.breit) + 0.5 - P.x, Math.floor(b / W.breit) + 0.5 - P.y) ? a : b)); hin = { x: (j % W.breit) + 0.5, y: Math.floor(j / W.breit) + 0.5 }; } else if (nah) hin = nah;
    let dx = P.dx;
    let dy = P.dy;
    if (hin) { const d = Math.max(0.01, weit(P, hin)); dx = (hin.x - P.x) / d; dy = (hin.y - P.y) / d; }
    P.gewirkt += 1;
    const zauber = { nr: P.gewirkt, magie, x: P.x, y: P.y, dx, dy };
    P.letzte = [zauber, ...P.letzte].slice(0, 3);
    wirke(W, f, zauber);
    return true;
  }

  // Was ein Zauber tut – auf beiden Geräten. Merker und Schaden setzt nur,
  // wer ihn gewirkt hat; Wasser, Zeit und Blase wirken überall gleich.
  function wirke(W, f, zauber) {
    const P = W.spieler[f];
    const { magie, dx, dy } = zauber;
    const meins = W.lokal.includes(f);
    const O = meins ? P : { ...P, x: zauber.x, y: zauber.y, f };
    if (!meins) O.f = f;
    const z = W.zeit;
    P.zauberBis = z + 0.5;
    P.zauberArt = magie;
    if (Math.abs(dx) > 0.15) P.links = dx < 0;
    let n = 0;
    if (magie !== FEUER) n = sperrenBei(W, O, magie, REICHWEITE);
    if (magie === LICHT) {
      P.licht = z + 14;
      treffen(W, O, LICHT, (m) => { const lx = (m.x - O.x) * dx + (m.y - O.y) * dy; const quer = Math.abs((m.x - O.x) * dy - (m.y - O.y) * dx); return lx > -0.4 && lx < 6.5 && quer < 0.6 + MONSTER[m.art].r; }, { x: dx * 0.5, y: dy * 0.5 });
    } else if (magie === PFLANZEN) {
      const opfer = ziele(W, O, 4.6).slice(0, 4);
      for (const m of opfer) { if (W.host && !MONSTER[m.art].gross) m.wurzelBis = z + 4; hieb(W, O, m, 1, PFLANZEN); }
      if (!n && !opfer.length && meins) melde(W, "falter", { f, x: P.x, y: P.y });
      n += opfer.length;
    } else if (magie === EIS) {
      W.stoppBis = Math.max(W.stoppBis, z + STOPP_DAUER);
      for (const m of W.monster) if (lebt(m) && weit(m, O) < 7) { if (!MONSTER[m.art].gross && m.art !== "frost") m.eisBis = z + STOPP_DAUER; if (MONSTER[m.art].gross && weit(m, O) < 4.6) hieb(W, O, m, 1, EIS); }
      // Wasser und Lava ringsum frieren zu, soweit sie zusammenhängen.
      const [cx, cy] = [Math.floor(O.x), Math.floor(O.y)];
      for (let y = cy - 6; y <= cy + 6; y += 1) for (let x = cx - 6; x <= cx + 6; x += 1) {
        const i = feldBei(W, x + 0.5, y + 0.5);
        if (i >= 0 && FLUESSIG.includes(W.fest[i]) && Math.hypot(x + 0.5 - O.x, y + 0.5 - O.y) < 6.3) W.eisBis[i] = z + EIS_DAUER;
      }
    } else if (magie === WASSER) {
      for (const s of W.spieler) if (s.f === f || weit(s, O) < 4.6) s.blaseBis = z + BLASE_DAUER;
      treffen(W, O, WASSER, (m) => weit(m, O) < 2.8 + MONSTER[m.art].r);
      for (const m of ziele(W, O, 4.6)) if (MONSTER[m.art].gross) hieb(W, O, m, 1, WASSER);
    } else if (magie === FEUER) {
      P.dash = meins ? { x: dx, y: dy, bis: z + 0.42 } : null;
      P.schutzBis = Math.max(P.schutzBis, z + 0.7);
      n = sperrenBei(W, O, FEUER, REICHWEITE);
      for (const m of ziele(W, O, 4.6)) if (MONSTER[m.art].gross) hieb(W, O, m, 1, FEUER);
    } else if (magie === REGENBOGEN) {
      // Allein eine kleine Welle – mit der anderen zusammen ein doppelter
      // Regenbogen: Wer als Zweite zaubert, löst ihn auf beiden Geräten aus.
      const B = W.spieler[1 - f];
      const doppelt = B.regenBis > z && weit(O, B) < REGEN_NAH;
      P.regenBis = doppelt ? 0 : z + REGEN_DAUER;
      if (doppelt) {
        B.regenBis = 0;
        const mx = (O.x + B.x) / 2;
        const my = (O.y + B.y) / 2;
        for (const s of W.spieler) if (W.lokal.includes(s.f)) {
          if (s.muede) aufwachen(W, s, false);
          s.herz = s.max;
          s.netzBis = 0;
          s.schutzBis = Math.max(s.schutzBis, z + 2.5);
          for (const m of W.monster) if (lebt(m) && Math.hypot(m.x - mx, m.y - my) < 8.5) hieb(W, s, m, 3, REGENBOGEN);
        }
        if (W.host) for (const m of W.monster) if (lebt(m) && Math.hypot(m.x - mx, m.y - my) < 8.5) { m.zustand = m.zustand === "klebt" ? "klebt" : "wirr"; m.bis = z + 3; }
        melde(W, "doppelbogen", { f, x: mx, y: my });
      } else {
        treffen(W, O, REGENBOGEN, (m) => !MONSTER[m.art].gross && weit(m, O) < 2.9 + MONSTER[m.art].r, { x: dx, y: dy });
        for (const s of W.spieler) if (W.lokal.includes(s.f) && !s.muede && weit(s, O) < 3.4 && s.herz < s.max) { s.herz += 1; melde(W, "herz", { f: s.f, x: s.x, y: s.y }); }
      }
    } else if (magie === STURM) {
      P.sturmBis = z + STURM_DAUER;
      P.sturmTakt = 0;
      for (const m of ziele(W, O, 4.6)) if (MONSTER[m.art].gross) hieb(W, O, m, 1, STURM);
    }
    melde(W, "zauber", { f, magie, x: O.x, y: O.y, dx, dy, traf: n });
  }

  // ==========================================================================
  // Die Murrlinge. Einer rechnet (W.host), das andere Gerät folgt.
  // ==========================================================================
  function kreis(W, x, y, r, dauer, art, von = null) { W.kreisNr = (W.kreisNr % 900) + 1; W.kreise.push({ nr: W.kreisNr, x, y, r, t: W.zeit + dauer, dauer, art, vx: von?.x ?? x, vy: von?.y ?? y }); }
  function monsterSchritt(W, m, dt) {
    const M = MONSTER[m.art];
    const z = W.zeit;
    if (m.eisBis > z && !M.gross) return;
    if (W.stoppBis > z && !M.gross && m.art !== "frost") return;
    m.t += dt;
    const fr = !M.fliegt;
    const geh = (vx, vy) => {
      const nx = m.x + vx * dt;
      const ny = m.y + vy * dt;
      const frei = (x, y) => { const i = feldBei(W, x, y); return i >= 0 && !(fr && zu(W, i, { blaseBis: Infinity })); };
      let kam = false;
      if (frei(nx + Math.sign(vx) * M.r * 0.7, m.y)) { m.x = nx; kam = true; }
      if (frei(m.x, ny + Math.sign(vy) * M.r * 0.5)) { m.y = ny; kam = true; }
      if (Math.abs(vx) > 0.2) m.links = vx < 0;
      return kam;
    };
    if (m.rueckBis > z) { geh(m.vx, m.vy); m.vx *= 1 - dt * 4; m.vy *= 1 - dt * 4; return; }
    if (m.wurzelBis > z) return;
    if (M.ritter) { ritterSchritt(W, m, dt, geh); return; }
    const wach = W.spieler.filter((s) => s.da && !s.muede && !s.kerker && !(s.unsichtbarBis > z));
    const nah = wach.sort((a, b) => weit(a, m) - weit(b, m))[0] || null;
    const d = nah ? weit(nah, m) : 99;
    const schnell = (W.schwer ? 1.2 : 1) * M.tempo;
    if (M.gross) { grosserSchritt(W, m, dt, nah, d, geh, schnell); return; }
    if (m.welle && W.baum) {
      // Die Wellen wollen zum Wunschbaum – ausser jemand steht im Weg.
      const zumBaum = weit(m, W.baum);
      const ziel = d < 2.2 ? nah : W.fluss ? stromab(W, m) : W.baum;
      if (ziel !== nah && zumBaum < 1.25) { m.rueckBis = z + 1.1; m.vx = (m.x - W.baum.x) * 2.4; m.vy = (m.y - W.baum.y) * 2.4; W.baum.hp -= 1; melde(W, "baum", { x: W.baum.x, y: W.baum.y, hp: W.baum.hp }); if (W.baum.hp <= 0) { W.baum.hp = W.baum.max; setze(W, BAUMMUEDE, wert(W, BAUMMUEDE) + 1, 0); melde(W, "baummuede", { x: W.baum.x, y: W.baum.y }); } return; }
      const q = Math.max(0.1, weit(m, ziel));
      const v = Math.max(1.5, schnell || 1.5) * 0.85;
      if (!geh(((ziel.x - m.x) / q) * v, ((ziel.y - m.y) / q) * v)) geh(Math.sin(m.t * 2) * v, Math.cos(m.t * 2) * v);
      return;
    }
    if ((m.art === "dieb" || M.klaut) && m.beute) {
      // Mit der Beute davon – bis er sich beruhigt.
      if (!m.flucht) m.flucht = z + 6;
      if (z > m.flucht) { m.beute = false; m.flucht = 0; }
      if (nah && d < 9) { const v = 3.5; if (!geh(((m.x - nah.x) / d) * v, ((m.y - nah.y) / d) * v)) geh(Math.cos(m.nr + m.t) * v, Math.sin(m.nr + m.t) * v); }
      return;
    }
    if (m.art === "qualle") { m.x = m.hx + Math.sin(m.t * 0.7 + m.nr) * 1.7; m.y = m.hy + Math.cos(m.t * 0.55 + m.nr * 2) * 1.1; return; }
    if (m.art === "dorn" || m.art === "wolke") {
      if (nah && d < M.sicht && m.t > (m.naechst || 1.5)) { m.naechst = m.t + (W.schwer ? 2.1 : 2.9); kreis(W, nah.x, nah.y, 0.85, m.art === "wolke" ? 1.0 : 1.15, m.art, m); }
      if (m.art === "dorn") return;
    }
    if (m.zustand === "lauert") {
      // Im Busch: Erst wenn jemand nahe kommt, springt er heraus.
      if (!nah || d > 3.4) return;
      m.zustand = "jagt";
      melde(W, "ueberfall", { x: m.x, y: m.y, nr: m.nr });
    }
    if (M.scheu) {
      // Schaut jemand hin, hält er sich die Augen zu und rührt sich nicht.
      const gesehen = wach.some((s) => { const q = weit(s, m); return q < 8 && ((m.x - s.x) * s.dx + (m.y - s.y) * s.dy) / Math.max(0.1, q) > 0.35; });
      m.zustand = gesehen ? "scheu" : nah && d < M.sicht ? "jagt" : "ruht";
      if (m.zustand === "jagt" && !geh(((nah.x - m.x) / d) * schnell, ((nah.y - m.y) / d) * schnell)) m.t += dt;
      return;
    }
    if (M.wirft && nah && d < M.sicht && m.t > (m.naechst || 1.2)) { m.naechst = m.t + M.wirft * (W.schwer ? 0.75 : 1); kreis(W, nah.x + nah.vx * 0.25, nah.y + nah.vy * 0.25, m.art === "fuchs" ? 0.95 : 0.8, 1.05, m.art, m); }
    if (m.art === "frost" || M.rammt) {
      if (m.zustand === "zielt") { if (z > m.bis) { m.zustand = "rutscht"; m.bis = z + 0.75; } return; }
      if (m.zustand === "rutscht") { if (z > m.bis || !geh(m.rx * 8, m.ry * 8)) { m.zustand = "wirr"; m.bis = z + 1.3; } return; }
      if (m.zustand === "wirr") { if (z > m.bis) m.zustand = "ruht"; return; }
      if (nah && d < 4.5) { m.zustand = "zielt"; m.bis = z + 0.65; m.rx = (nah.x - m.x) / d; m.ry = (nah.y - m.y) / d; m.links = m.rx < 0; return; }
    }
    if (nah && d < M.sicht && (weit(m, { x: m.hx, y: m.hy }) < 9 || m.ruf)) {
      const halt = M.halt || (m.art === "wolke" ? 1.4 : 0);
      if (d > halt) { const v = schnell; geh(((nah.x - m.x) / d) * v, ((nah.y - m.y) / d) * v); }
      if (m.zustand !== "jagt") { m.zustand = "jagt"; melde(W, "gesehen", { x: m.x, y: m.y, nr: m.nr }); }
      return;
    }
    m.zustand = "ruht";
    // Sonst schlendert er um sein Zuhause.
    const wx = m.hx + Math.sin(m.t * 0.5 + m.nr) * 1.2;
    const wy = m.hy + Math.cos(m.t * 0.37 + m.nr * 1.7) * 0.9;
    const q = Math.hypot(wx - m.x, wy - m.y);
    if (q > 0.15) geh(((wx - m.x) / q) * Math.min(1, schnell || 0.6), ((wy - m.y) / q) * Math.min(1, schnell || 0.6));
  }
  // Das nächste Feld auf dem Weg zum Festtisch.
  function stromab(W, m) {
    const i = feldBei(W, m.x, m.y);
    if (i < 0 || W.fluss[i] === Infinity) return W.baum;
    let best = i;
    const x = i % W.breit;
    for (const j of [x > 0 ? i - 1 : -1, x < W.breit - 1 ? i + 1 : -1, i - W.breit, i + W.breit]) if (j >= 0 && j < W.fluss.length && W.fluss[j] < W.fluss[best]) best = j;
    if (W.fluss[best] <= 0) return W.baum;
    const seite = ((m.nr % 5) - 2) * 0.13;
    return { x: (best % W.breit) + 0.5 + seite, y: Math.floor(best / W.breit) + 0.5 + seite };
  }
  // Sieht man von a nach b, ohne dass etwas dazwischen steht?
  function freieSicht(W, a, b) {
    const n = Math.ceil(weit(a, b) * 2.5);
    for (let k = 1; k < n; k += 1) if (zu(W, feldBei(W, a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n), { blaseBis: Infinity })) return false;
    return true;
  }
  /*
   * Die Ritter gehen ihre Runde und sehen nur, was vor ihnen ist. Sehen sie
   * jemanden, rennen sie hinterher – langsamer als ein Einhorn. Jeder Zauber
   * macht sie für einen Augenblick schwindlig.
   */
  function ritterSchritt(W, m, dt, geh) {
    const z = W.zeit;
    const s = schaden(W, m);
    if (s !== (m.gesehen || 0)) { m.gesehen = s; m.zustand = "wirr"; m.bis = z + (W.schwer ? 3 : 4.2); }
    if (m.zustand === "wirr") { if (z < m.bis) return; m.zustand = "geht"; }
    const sieht = W.spieler.filter((p) => p.da && !p.muede && !p.kerker && !versteckt(W, p) && weit(p, m) < MONSTER.ritter.sicht + (W.schwer ? 1 : 0) && (weit(p, m) < 1.1 || Math.abs(drehung(m.blick, Math.atan2(p.y - m.y, p.x - m.x))) < 0.6) && freieSicht(W, m, p)).sort((a, b) => weit(a, m) - weit(b, m))[0];
    if (sieht) { if (m.zustand !== "jagt") melde(W, "gesehen", { x: m.x, y: m.y, nr: m.nr, ritter: true }); m.zustand = "jagt"; m.jagd = { x: sieht.x, y: sieht.y }; m.bis = z + 2.4; }
    const dreh = (w, schnell) => { const q = drehung(m.blick, w); m.blick += klemme(q, -schnell * dt, schnell * dt); };
    if (m.zustand === "jagt") {
      const q = Math.max(0.1, weit(m, m.jagd));
      dreh(Math.atan2(m.jagd.y - m.y, m.jagd.x - m.x), 7);
      const v = (W.schwer ? 3.5 : 3.1);
      if (q > 0.3) geh(((m.jagd.x - m.x) / q) * v, ((m.jagd.y - m.y) / q) * v);
      if (z > m.bis) m.zustand = "heim";
      return;
    }
    if (m.zustand === "heim") {
      const q = Math.hypot(m.hx - m.x, m.hy - m.y);
      if (q < 0.3) { m.zustand = "geht"; m.winkel = m.hoch ? Math.PI / 2 : 0; return; }
      // Der Weg heim führt um die Ecken.
      if (!m.pfad?.length) { m.pfad = weg(W, { ...m, blaseBis: 0 }, feldBei(W, m.hx, m.hy)) || []; if (!m.pfad.length) { m.x = m.hx; m.y = m.hy; return; } }
      const n = { x: (m.pfad[0] % W.breit) + 0.5, y: Math.floor(m.pfad[0] / W.breit) + 0.5 };
      const d = weit(m, n);
      if (d < 0.25) { m.pfad.shift(); if (!m.pfad.length) { m.zustand = "geht"; m.winkel = m.hoch ? Math.PI / 2 : 0; } return; }
      dreh(Math.atan2(n.y - m.y, n.x - m.x), 5);
      m.x += ((n.x - m.x) / d) * 1.9 * dt;
      m.y += ((n.y - m.y) / d) * 1.9 * dt;
      return;
    }
    m.pfad = null;
    m.zustand = "geht";
    if (m.wendetBis > z) { dreh(m.winkel, 4); return; }
    dreh(m.winkel, 6);
    const v = MONSTER.ritter.tempo * (W.schwer ? 1.2 : 1);
    const vx = Math.cos(m.winkel) * v;
    const vy = Math.sin(m.winkel) * v;
    const vorn = feldBei(W, m.x + Math.cos(m.winkel) * 0.75, m.y + Math.sin(m.winkel) * 0.75);
    if (zu(W, vorn, { blaseBis: Infinity }) || W.spruenge.has(vorn) || !geh(vx, vy) || weit(m, { x: m.hx, y: m.hy }) > (W.karte.runde || 9)) {
      if (weit(m, { x: m.hx, y: m.hy }) > (W.karte.runde || 9)) { m.x -= vx * dt; m.y -= vy * dt; }
      m.winkel = m.winkel + Math.PI > Math.PI * 1.9 ? m.winkel - Math.PI : m.winkel + Math.PI;
      m.wendetBis = z + 0.9;
    }
  }
  // Rumpel, der dicke Ritter: Er dreht sich zu der, die näher steht, und
  // sein Schild hält alles ab. Von hinten ist er kitzlig.
  function rumpelSchritt(W, m, dt, nah, d, geh, eile) {
    const z = W.zeit;
    const w = Math.atan2(nah.y - m.y, nah.x - m.x);
    const q = drehung(m.blick, w);
    m.blick += klemme(q, -1, 1) * (W.schwer ? 1.9 : 1.45) * dt;
    m.blick = Math.atan2(Math.sin(m.blick), Math.cos(m.blick));
    m.links = Math.cos(m.blick) < 0;
    if (z > m.bis) {
      if (Math.abs(q) < 0.7 && d < 3.4) { kreis(W, m.x + Math.cos(m.blick) * 1.9, m.y + Math.sin(m.blick) * 1.9, 1.35, 0.95, "rumpel", m); m.bis = z + 2.4 * eile; return; }
      kreis(W, nah.x, nah.y, 1, 1.2, "rumpel", m);
      m.bis = z + 3 * eile;
    }
    if (d > 2) geh(Math.cos(m.blick) * 1.5, Math.sin(m.blick) * 1.5);
  }
  // Das Naschmonster rennt blind los. Im Karamell bleibt es kleben – und nur
  // dann ist es zu fassen.
  function naschSchritt(W, m, dt, nah, d, geh, eile) {
    const z = W.zeit;
    if (m.zustand === "klebt") { if (z < m.bis) return; m.zustand = "geht"; m.bis = z + 1.4; }
    if (m.zustand === "zielt") { if (z < m.bis) return; m.zustand = "rennt"; m.bis = z + 1.5; return; }
    if (m.zustand === "rennt") {
      const kam = geh(m.rx * 8.5, m.ry * 8.5);
      if (W.fest[feldBei(W, m.x, m.y)] === "≈") { m.zustand = "klebt"; m.bis = z + (W.schwer ? 5 : 6.5); melde(W, "klebt", { x: m.x, y: m.y, nr: m.nr }); return; }
      if (kam && z < m.bis) return;
      m.zustand = "geht";
      m.bis = z + 1.7 * eile;
      melde(W, "stampf", { x: m.x, y: m.y });
      return;
    }
    if (z > m.bis) { m.zustand = "zielt"; m.bis = z + 0.95; m.rx = (nah.x - m.x) / d; m.ry = (nah.y - m.y) / d; m.links = m.rx < 0; melde(W, "zielt", { x: m.x, y: m.y, nr: m.nr }); return; }
    if (d > 2.5) geh(((nah.x - m.x) / d) * 1.1, ((nah.y - m.y) / d) * 1.1);
  }
  // Die Blumenkanonen: Wer draufsteht, schiesst – ganz von selbst.
  function kanonen(W) {
    for (const d of W.dinge) {
      if (d.art !== "kanone") continue;
      const P = W.spieler.find((s) => s.da && !s.muede && weit(s, d) < 0.85);
      d.besetzt = Boolean(P);
      if (!P || d.bereit > W.zeit) continue;
      const m = W.monster.filter((x) => lebt(x) && !MONSTER[x.art].gross && weit(x, d) < 9).sort((a, b) => weit(a, d) - weit(b, d))[0];
      if (!m) continue;
      d.bereit = W.zeit + (W.schwer ? 0.85 : 0.65);
      hieb(W, P, m, 1, -1);
      melde(W, "schuss", { f: P.f, x: d.x, y: d.y, zx: m.x, zy: m.y });
    }
  }
  // Die Grossen: hüpfen, werfen, blitzen – immer mit einem Schatten vorher.
  function grosserSchritt(W, m, dt, nah, d, geh, schnell) {
    const z = W.zeit;
    const s = stufe(W, m);
    if (m.gesehenStufe === undefined) m.gesehenStufe = s;
    if (s !== m.gesehenStufe) {
      const alt = m.gesehenStufe;
      m.gesehenStufe = s;
      m.zustand = "wirr";
      m.bis = z + 1.6;
      if (m.art === "nasch") { m.zustand = "klebt"; m.bis = z + 3.2; }
      if (m.art === "koenig" || W.karte.ruft) for (const x of W.monster) if (x.ruf > alt && x.ruf <= s) { x.da = true; x.x = m.x + (x.hx - m.hx); x.y = m.y + (x.hy - m.hy); if (zu(W, feldBei(W, x.x, x.y))) { x.x = m.x; x.y = m.y + 1.5; } melde(W, "ploppt", { x: x.x, y: x.y }); }
    }
    if (m.zustand === "wirr") { if (z < m.bis) return; m.zustand = "geht"; m.bis = z + 1.2; }
    if (!nah || (!m.boss && d > MONSTER[m.art].sicht)) return;
    const eile = (W.schwer ? 0.75 : 1) * (1 - 0.35 * (s / m.folge.length));
    if (m.zustand === "springt") {
      const k = klemme(1 - (m.landet - z) / m.sprung, 0, 1);
      m.x = m.ax + (m.bx - m.ax) * k;
      m.y = m.ay + (m.by - m.ay) * k;
      m.hoehe = Math.sin(k * Math.PI);
      if (k >= 1) { m.hoehe = 0; m.zustand = "geht"; m.bis = z + 1.9 * eile; melde(W, "stampf", { x: m.x, y: m.y }); }
      return;
    }
    if (m.art === "rumpel") { rumpelSchritt(W, m, dt, nah, d, geh, eile); return; }
    if (m.art === "nasch") { naschSchritt(W, m, dt, nah, d, geh, eile); return; }
    if (z > m.bis) {
      const art = m.art;
      const n = (m.runde = (m.runde || 0) + 1);
      if (art === "krake" || ((art === "koenig" || art === "hauptmann") && n % 3 === 0)) {
        // Rundherum klatscht es, mit einer Lücke zum Ausweichen.
        const lose = W.spieler.filter((p) => p.da && !p.muede);
        lose.forEach((p) => { kreis(W, p.x, p.y, 1.15, 1.25, art, m); kreis(W, p.x + p.vx * 0.7 + 0.6, p.y + p.vy * 0.7, 0.95, 1.6, art, m); });
        m.bis = z + 2.7 * eile;
      } else if (art === "drache" || art === "vogel" || art === "koenigin") {
        const lose = W.spieler.filter((p) => p.da && !p.muede);
        const p = lose[n % lose.length] || nah;
        const zahl = 3 + Math.floor(s / 3);
        for (let k = 0; k < zahl; k += 1) { const w = (k / zahl) * 6.28 + n; kreis(W, p.x + (k ? Math.cos(w) * 1.7 : 0), p.y + (k ? Math.sin(w) * 1.4 : 0), 0.85, 1.15 + k * 0.16, art, m); }
        m.bis = z + 2.5 * eile;
        m.zielX = m.hx + Math.sin(n * 2.4) * 4;
        m.zielY = m.hy + Math.cos(n * 1.7) * 2.6;
      } else {
        // Sprung dorthin, wo jemand steht.
        const dx = nah.x - m.x;
        const dy = nah.y - m.y;
        const l = Math.max(0.1, Math.hypot(dx, dy));
        const w = Math.min(l, 5.5);
        let bx = m.x + (dx / l) * w;
        let by = m.y + (dy / l) * w;
        if (zu(W, feldBei(W, bx, by))) { bx = m.x; by = m.y; }
        Object.assign(m, { zustand: "springt", ax: m.x, ay: m.y, bx, by, sprung: 1.05, landet: z + 1.05 });
        kreis(W, bx, by, art === "gross" ? 1.25 : 1.55, 1.05, art, m);
        return;
      }
    }
    // Zwischen zwei Streichen schlurft er heran (oder fliegt davon).
    if (m.art === "drache" || m.art === "vogel" || m.art === "koenigin") { const zx = m.zielX ?? m.hx; const zy = m.zielY ?? m.hy; const q = Math.hypot(zx - m.x, zy - m.y); if (q > 0.2) geh(((zx - m.x) / q) * schnell, ((zy - m.y) / q) * schnell); } else if (schnell && d > 1.6) geh(((nah.x - m.x) / d) * schnell * 0.6, ((nah.y - m.y) / d) * schnell * 0.6);
  }
  function wellenSchritt(W) {
    const n = W.karte.wellen.length;
    if (wert(W, WELLEN) || W.zeit < 4) return;
    if (!W.welle) { W.welle = 1; W.welleSeit = W.zeit; melde(W, "welle", { nr: 1, von: n }); }
    const dran = W.monster.filter((m) => m.welle === W.welle);
    for (const m of dran) if (!m.da && !m.tot && W.zeit - W.welleSeit > m.ab) { m.da = true; m.x = m.hx; m.y = m.hy; melde(W, "ploppt", { x: m.x, y: m.y }); }
    if (dran.every((m) => m.tot)) {
      if (W.welle >= n) { setze(W, WELLEN, 1, 0); melde(W, "wellenende", {}); return; }
      if (!W.pause) W.pause = W.zeit + 3.5;
      if (W.zeit > W.pause) { W.pause = 0; W.welle += 1; W.welleSeit = W.zeit; melde(W, "welle", { nr: W.welle, von: n }); }
    }
  }
  function frontSchritt(W, dt) {
    const F = W.front;
    const da = W.spieler.filter((p) => p.da);
    if (!F.los) { if (W.zeit > 7 || da.some((p) => p.x > (W.start[0]?.x || 2) + 4)) { F.los = true; melde(W, "frontlos", {}); } return; }
    if (W.stoppBis > W.zeit) return;
    const hinten = Math.min(...da.map((p) => p.x));
    const abstand = hinten - F.x;
    if (da.every((p) => p.muede)) { F.x = Math.min(F.x, W.rast.x - 9); return; }
    const v = (W.karte.flucht || 2) * (W.schwer ? 1.15 : 1) * (abstand > 11 ? 1.7 : abstand < 4 ? 0.7 : 1);
    if (F.x < (W.ziel?.x || W.breit) - 3.5) F.x += v * dt;
  }

  function fohlenSchritt(W, d, dt) {
    if (wert(W, HEIM + d.id)) return;
    const f = wert(W, d.id) - 1;
    if (f < 0) {
      // Verscheucht: zurück ins Versteck.
      const hx = (d.i % W.breit) + 0.5;
      const hy = Math.floor(d.i / W.breit) + 0.5;
      const q = Math.hypot(hx - d.x, hy - d.y);
      if (q > 0.1) { const v = Math.min(q, 5 * dt); d.x += ((hx - d.x) / q) * v; d.y += ((hy - d.y) / q) * v; d.links = hx < d.x; d.laeuft = true; } else d.laeuft = false;
      return;
    }
    const P = W.spieler[f];
    // Der Spur nach: so läuft es nie durch Wände.
    d.spur ||= [];
    const letzte = d.spur[d.spur.length - 1];
    if (!letzte || Math.hypot(letzte.x - P.x, letzte.y - P.y) > 0.25) d.spur.push({ x: P.x, y: P.y });
    const vor = W.dinge.filter((x) => x.art === "fohlen" && x.id < d.id && wert(W, x.id) === f + 1 && !wert(W, HEIM + x.id)).length;
    // Am Ziel rücken sie auf, damit auch das letzte in der Reihe ankommt.
    const lang = W.ziel && weit(P, W.ziel) < 1.9 ? 1 : 4 + vor * 3;
    d.laeuft = false;
    while (d.spur.length > lang) {
      const n = d.spur[0];
      const q = Math.hypot(n.x - d.x, n.y - d.y);
      // Durch den Feenring oder übers Trampolin: hinterher.
      if (q > 2.2) { d.x = n.x; d.y = n.y; d.spur.shift(); break; }
      const v = 5.2 * dt;
      if (q > v) { d.x += ((n.x - d.x) / q) * v; d.y += ((n.y - d.y) / q) * v; if (Math.abs(n.x - d.x) > 0.02) d.links = n.x < d.x; d.laeuft = true; break; }
      d.x = n.x; d.y = n.y; d.spur.shift();
    }
    if (!W.lokal.includes(f)) return;
    if (W.ziel && Math.hypot(W.ziel.x - d.x, W.ziel.y - d.y) < 2.1) { setze(W, HEIM + d.id, 1, f); melde(W, "daheim", { x: d.x, y: d.y, f }); return; }
    if (W.monster.some((m) => lebt(m) && m.eisBis < W.zeit && m.wurzelBis < W.zeit && weit(m, d) < 0.75 + MONSTER[m.art].r) && P.blaseBis < W.zeit) { setze(W, d.id, 0, f); d.spur = []; d.schreckBis = W.zeit + 1.5; melde(W, "erschrickt", { x: d.x, y: d.y, f }); }
  }

  // ==========================================================================
  // Ein Schritt der Welt (dt in Sekunden, höchstens 0.05).
  // ==========================================================================
  function schritt(W, dt) {
    W.zeit += dt;
    W.tick += 1;
    if (W.stoppBis <= W.zeit) W.gefahrZeit += dt;
    for (const P of W.spieler) if (W.lokal.includes(P.f) && P.da) spielerSchritt(W, P, dt);
    if (W.karte.kanonen) kanonen(W);
    // Das Sturmfeld der anderen zeigt sich hier nur; treffen tut ihr Gerät.
    for (const m of W.monster) {
      if (m.tot) continue;
      const s = schaden(W, m);
      if (m.da && s >= m.hp) { m.tot = true; m.totSeit = W.zeit; melde(W, "froh", { x: m.x, y: m.y, nr: m.nr, monster: m.art, gross: Boolean(MONSTER[m.art].gross) }); }
    }
    if (W.host) {
      if (W.karte.wellen) wellenSchritt(W);
      if (W.front) frontSchritt(W, dt);
      for (const m of W.monster) if (lebt(m)) monsterSchritt(W, m, dt);
      if (W.karte.art === "insel") for (const m of W.monster) if (m.tot && W.zeit - m.totSeit > 75 && W.spieler.every((p) => weit(p, { x: m.hx, y: m.hy }) > 9)) auferstehen(W, m);
    } else {
      const a = Math.min(1, dt * 9);
      for (const m of W.monster) if (lebt(m)) { if (Math.abs(m.zx - m.x) > 0.02) m.links = m.zx < m.x; m.x += (m.zx - m.x) * a; m.y += (m.zy - m.y) * a; if (m.zblick !== undefined) m.blick += drehung(m.blick, m.zblick) * a; }
      if (W.front) W.front.x += ((W.front.zx ?? W.front.x) - W.front.x) * a;
    }
    W.kreise = W.kreise.filter((k) => W.zeit < k.t + 0.5);
    for (const d of W.dinge) { if (d.art === "fohlen") fohlenSchritt(W, d, dt); if (d.art === "rast" && wert(W, d.id) && !d.gesehen) { d.gesehen = true; W.rast = rastplatz(W, d); W.rasten.push(W.rast); } }
    // Tore mit mehreren Platten bleiben offen, wenn alle einmal gedrückt waren.
    for (const g of W.gruppen) if (TORE.includes(g.art) && !wert(W, g.id)) { const t = W.karte.tore?.[g.art]; if (t && (t.bleibt || t.schalter || t.monster) && torOffen(W, g)) { setze(W, g.id, 1, W.lokal[0]); melde(W, "auf", { x: g.x, y: g.y, sperre: g.art, nr: g.nr }); } }
    if (!W.fertig && zielOffen(W)) {
      // Gibt es gar nichts zu sammeln, ist das Ziel von Anfang an offen – dann
      // wird nichts gemeldet.
      if (!W.zielGemeldet) { W.zielGemeldet = true; if (W.zeit > 1) melde(W, "zieloffen", { x: W.ziel.x, y: W.ziel.y }); }
      if (W.spieler.every((p) => p.da && !p.muede && weit(p, W.ziel) < 1.7)) { W.fertig = true; melde(W, "fertig", {}); }
    }
  }
  // Auf der Insel kommen Murrlinge wieder. Ihr Schaden bleibt gezählt, das
  // neue Leben kommt obendrauf.
  function auferstehen(W, m) {
    m.hp = schaden(W, m) + (MONSTER[m.art].hp || 1);
    m.tot = false;
    m.x = m.zx = m.hx;
    m.y = m.zy = m.hy;
    m.zustand = "ruht";
    m.eisBis = 0;
    m.wurzelBis = 0;
  }

  // Ein Murrling für die Insel, wenn der andere weg ist, usw.: wer lenkt.
  function ergebnis(W) {
    const t = truhen(W);
    return { sterne: 1 + (t.da === t.alle ? 1 : 0) + (mueden(W) === 0 ? 1 : 0), truhen: t.da === t.alle, wach: mueden(W) === 0, hufeisen: Math.min(200, hufeisen(W)) };
  }

  // ==========================================================================
  // Abgleich: drei kurze Texte aus Ziffern und Trennern (database.rules.json
  // lässt im live-Zweig nur 0-9 , ; | zu).
  // ==========================================================================
  const Q = 50;
  const zahl = (v) => String(Math.max(0, Math.round(v)));
  const packWinkel = (x, y) => zahl(((Math.atan2(y, x) / (Math.PI * 2) + 1) % 1) * 360);
  const ZUSTAND = ["ruht", "jagt", "zielt", "rutscht", "wirr", "geht", "springt", "lauert", "scheu", "heim", "rennt", "klebt"];
  // Wo ein Einhorn ist und was es zuletzt gezaubert hat.
  function packeIch(W, f) {
    const P = W.spieler[f];
    const z = W.zeit;
    const rest = (t) => zahl(Math.max(0, t - z) * 10);
    const fl = (P.links ? 1 : 0) + (P.muede ? 2 : 0) + (P.laeuft > 0.1 ? 4 : 0) + (P.dash ? 8 : 0) + (P.wo ? 16 : 0) + (P.kerker ? 32 : 0);
    return [zahl(z * 100), zahl(P.x * Q), zahl(P.y * Q), fl, P.herz, rest(P.blaseBis), rest(P.sturmBis), rest(P.schutzBis), rest(P.licht), P.ruf, packWinkel(P.dx, P.dy), zahl(P.hilfe * 10), zahl(P.hoehe * 20), rest(P.riesigBis), rest(P.unsichtbarBis), rest(P.sternigBis), rest(P.netzBis)].join(",")
      + P.letzte.map((s) => `;${s.nr},${s.magie},${zahl(s.x * Q)},${zahl(s.y * Q)},${packWinkel(s.dx, s.dy)}`).join("");
  }
  function leseIch(W, f, text) {
    if (!text) return false;
    const P = W.spieler[f];
    const [kopf, ...zauber] = text.split(";");
    const k = kopf.split(",").map(Number);
    if (k.length < 12 || k.some((n) => !Number.isFinite(n))) return false;
    const z = k[0] / 100;
    // Die Uhren rücken auf die weiter vorn stehende zusammen.
    if (z > W.zeit + 0.4) { const v = z - W.zeit; W.zeit = z; W.gefahrZeit += v; }
    const neu = { x: k[1] / Q, y: k[2] / Q };
    if (P.fern === undefined || Math.hypot(neu.x - P.x, neu.y - P.y) > 4) { P.x = neu.x; P.y = neu.y; }
    P.fern = neu;
    P.fernSeit = W.zeit;
    P.muede = Boolean(k[3] & 2);
    P.laeuftFern = Boolean(k[3] & 4);
    P.linksFern = Boolean(k[3] & 1);
    P.dashFern = Boolean(k[3] & 8);
    P.wo = k[3] & 16 ? "haus" : "";
    P.herz = k[4];
    P.blaseBis = W.zeit + k[5] / 10;
    P.sturmBis = W.zeit + k[6] / 10;
    P.schutzBis = W.zeit + k[7] / 10;
    P.licht = W.zeit + k[8] / 10;
    if (P.rufGesehen === undefined) P.rufGesehen = k[9];
    P.ruf = k[9];
    const w = (k[10] / 360) * Math.PI * 2;
    P.dx = Math.cos(w);
    P.dy = Math.sin(w);
    P.hilfe = k[11] / 10;
    P.kerker = Boolean(k[3] & 32);
    if (k.length > 16) { P.hoehe = k[12] / 20; P.riesigBis = W.zeit + k[13] / 10; P.unsichtbarBis = W.zeit + k[14] / 10; P.sternigBis = W.zeit + k[15] / 10; P.netzBis = W.zeit + k[16] / 10; }
    const liste = zauber.map((s) => s.split(",").map(Number)).filter((s) => s.length === 5 && s.every(Number.isFinite)).sort((a, b) => a[0] - b[0]);
    for (const [nr, magie, x, y, winkel] of liste) {
      if (P.gewirktGesehen === undefined || nr <= P.gewirktGesehen || magie > REGENBOGEN) continue;
      const v = (winkel / 360) * Math.PI * 2;
      wirke(W, f, { nr, magie, x: x / Q, y: y / Q, dx: Math.cos(v), dy: Math.sin(v) });
      P.gewirktGesehen = nr;
    }
    if (P.gewirktGesehen === undefined) P.gewirktGesehen = liste.length ? liste[liste.length - 1][0] : 0;
    return true;
  }
  // Das Einhorn der anderen: weich dorthin, wo es gemeldet wurde.
  function fernSchritt(W, P, dt) {
    if (!P.fern) return;
    const d = Math.hypot(P.fern.x - P.x, P.fern.y - P.y);
    const v = P.dashFern ? 16 : Math.max(TEMPO * 1.15, d * 7);
    if (d > 0.01) { const s = Math.min(d, v * dt); P.vx = ((P.fern.x - P.x) / d) * (s / dt); P.vy = ((P.fern.y - P.y) / d) * (s / dt); P.x += ((P.fern.x - P.x) / d) * s; P.y += ((P.fern.y - P.y) / d) * s; } else { P.vx = 0; P.vy = 0; }
    P.laeuft = P.laeuftFern || d > 0.15 ? 1 : 0;
    P.links = P.linksFern;
  }
  // Die Merker, die dieses Gerät gesetzt hat.
  function packeMerker(W, f) {
    const teile = [];
    for (const [id, r] of W.reg) if (r.von === f) teile.push(`${id},${r.v},${r.w}`);
    return teile.join(";");
  }
  function leseMerker(W, f, text) {
    let neu = false;
    for (const teil of String(text || "").split(";")) {
      const [id, v, w] = teil.split(",").map(Number);
      if (![id, v, w].every(Number.isFinite) || !id) continue;
      const alt = W.reg.get(id);
      if (alt && (alt.v > v || (alt.v === v && alt.von >= f))) continue;
      W.reg.set(id, { v, w, von: f });
      neu = true;
      merkerMelden(W, id, alt?.w || 0, w, f);
    }
    return neu;
  }
  // Was die andere gerade geschafft hat, soll man hier auch hören und sehen.
  function merkerMelden(W, id, alt, w, f) {
    if (!w || alt || W.stumm) return;
    const g = W.gruppen.find((x) => x.id === id);
    if (g) { melde(W, "auf", { f, x: g.x, y: g.y, sperre: g.art, nr: g.nr, fern: true }); return; }
    const d = W.dinge.find((x) => x.id === id);
    if (d) melde(W, d.art === "schalter" ? "schalter" : d.art, { f, x: d.x, y: d.y, zeichen: d.zeichen, id: d.id, fern: true });
  }
  // Was nur der Rechnende weiss: Murrlinge, Schatten, Wellen, Front, Baum.
  function packeHost(W) {
    const m = W.monster.filter((x) => (x.da || x.tot) && (!x.tot || W.karte.art === "insel") && (MONSTER[x.art].gross || W.spieler.some((p) => p.da && weit(p, x) < 16)))
      .map((x) => `${x.nr},${zahl(x.x * Q)},${zahl(x.y * Q)},${Math.max(0, ZUSTAND.indexOf(x.zustand))},${zahl((x.hoehe || 0) * 20)},${x.wurzelBis > W.zeit ? 1 : 0},${x.hp}${x.blick === undefined ? "" : `,${packWinkel(Math.cos(x.blick), Math.sin(x.blick))}`}`);
    const k = W.kreise.filter((x) => x.t > W.zeit).map((x) => `${x.nr},${zahl(x.x * Q)},${zahl(x.y * Q)},${zahl(x.r * Q)},${zahl((x.t - W.zeit) * 100)},${zahl(x.dauer * 100)},${Object.keys(MONSTER).indexOf(x.art)},${zahl(x.vx * Q)},${zahl(x.vy * Q)}`);
    return [`${zahl(W.zeit * 100)},${W.welle},${W.baum ? W.baum.hp : 0},${W.front?.los ? 1 : 0},${zahl(((W.front?.x || 0) + 20) * Q)}`, m.join(";"), k.join(";")].join("|");
  }
  function leseHost(W, text) {
    const [kopf, ms, ks] = String(text || "").split("|");
    const k = (kopf || "").split(",").map(Number);
    if (k.length < 5 || k.some((n) => !Number.isFinite(n))) return false;
    if (k[1] !== W.welle && k[1]) { if (!W.stumm) melde(W, "welle", { nr: k[1], von: W.karte.wellen?.length || 1 }); W.welle = k[1]; W.welleSeit = W.zeit; }
    if (W.baum) { if (k[2] < W.baum.hp && !W.stumm) melde(W, "baum", { x: W.baum.x, y: W.baum.y, hp: k[2] }); W.baum.hp = k[2]; }
    if (W.front) { if (k[3] && !W.front.los) { W.front.los = true; W.front.x = k[4] / Q - 20; melde(W, "frontlos", {}); } W.front.zx = k[4] / Q - 20; }
    for (const teil of (ms || "").split(";")) {
      const [nr, x, y, zs, h, wurzel, hp, blick] = teil.split(",").map(Number);
      const m = W.monster[nr];
      if (!m || !Number.isFinite(hp)) continue;
      if (hp > m.hp) { m.hp = hp; if (m.tot && schaden(W, m) < hp) { m.tot = false; m.x = x / Q; m.y = y / Q; } }
      if (!m.da) { m.da = true; m.x = x / Q; m.y = y / Q; melde(W, "ploppt", { x: m.x, y: m.y }); }
      m.zx = x / Q;
      m.zy = y / Q;
      if (Math.hypot(m.zx - m.x, m.zy - m.y) > 3) { m.x = m.zx; m.y = m.zy; }
      m.zustand = ZUSTAND[zs] || "ruht";
      m.hoehe = h / 20;
      if (Number.isFinite(blick)) m.zblick = (blick / 360) * Math.PI * 2;
      m.wurzelBis = wurzel ? W.zeit + 0.4 : 0;
    }
    const arten = Object.keys(MONSTER);
    for (const teil of (ks || "").split(";")) {
      const [nr, x, y, r, t, dauer, art, vx, vy] = teil.split(",").map(Number);
      if (!Number.isFinite(vy) || W.kreise.some((c) => c.nr === nr)) continue;
      W.kreise.push({ nr, x: x / Q, y: y / Q, r: r / Q, t: W.zeit + t / 100, dauer: dauer / 100, art: arten[art] || "dorn", vx: vx / Q, vy: vy / Q });
    }
    return true;
  }

  // ==========================================================================
  // Was als Nächstes? – für Funkels Rat, den Pfeil und den Automaten.
  // ==========================================================================
  function wuensche(W, f) {
    const P = W.spieler[f];
    const andere = W.spieler[1 - f];
    const fo = W.dinge.filter((d) => d.art === "fohlen" && !wert(W, HEIM + d.id));
    if (andere.da && andere.kerker && W.vorZelle.length) return W.vorZelle.map((v) => ({ art: "befreien", x: v.x, y: v.y }));
    if (fo.some((d) => wert(W, d.id) === f + 1)) return [{ art: "ziel", x: W.ziel.x, y: W.ziel.y }];
    // Eine sitzt fest: zuerst der Schlüssel, dann das Schloss.
    const schloss = W.karte.wechsel ? W.gruppen.find((g) => g.art === "T" && !offen(W, g)) : null;
    if (schloss && !(andere.da && andere.muede)) { const s = W.dinge.filter((d) => d.art === "schluessel" && !wert(W, d.id)); return s.length ? s.map((d) => ({ art: "schluessel", x: d.x, y: d.y })) : [{ art: "schloss", x: schloss.x, y: schloss.y }]; }
    const liste = [];
    for (const d of W.dinge) if (d.art === "stern" && !wert(W, d.id)) liste.push({ art: "stern", x: d.x, y: d.y, id: d.id });
    for (const d of fo) if (wert(W, d.id) === 0) liste.push({ art: "fohlen", x: d.x, y: d.y, id: d.id });
    for (const m of grosse(W)) {
      if (!lebt(m) || !m.boss) continue;
      // Hat er Verstärkung gerufen, sind zuerst die Kleinen dran.
      const klein = W.monster.filter((x) => x.ruf && lebt(x));
      if (klein.length) klein.forEach((x) => liste.push({ art: "monster", x: x.x, y: x.y, m: x })); else liste.push({ art: "gross", x: m.x, y: m.y, m });
    }
    if (!liste.length && W.karte.wellen && !wert(W, WELLEN)) { const m = W.monster.filter(lebt).sort((a, b) => weit(a, P) - weit(b, P))[0]; liste.push(m ? { art: "monster", x: m.x, y: m.y, m } : { art: "baum", x: W.baum.x, y: W.baum.y + 1.6 }); }
    if (!liste.length && W.ziel) liste.push({ art: "ziel", x: W.ziel.x, y: W.ziel.y });
    if (andere.da && andere.muede) return [{ art: "wecken", x: andere.x, y: andere.y }];
    if (andere.da && andere.netzBis > W.zeit) return [{ art: "befreien", x: andere.x, y: andere.y }];
    return liste;
  }
  /*
   * Der Rat für eine Figur: { art: "geh"|"zauber"|"platte"|"warte", x, y,
   * magie, fuer } – die erste Sperre auf dem Weg zum nächsten Wunsch, oder
   * der Wunsch selbst.
   */
  function rat(W, f, o = {}) {
    const P = W.spieler[f];
    if (P.kerker || P.netzBis > W.zeit) return { art: "warte", x: P.x, y: P.y, gefangen: true };
    const liste = o.wuensche || wuensche(W, f);
    const felder = new Map();
    for (const w of liste) { const i = feldBei(W, w.x, w.y); if (i >= 0) felder.set(i, w); }
    if (!felder.size) return null;
    const pfad = weg(W, P, [...felder.keys()], { durch: true, meide: o.meide });
    if (!pfad) return { art: "nichts" };
    const wunsch = felder.get(pfad.length ? pfad[pfad.length - 1] : feldBei(W, P.x, P.y));
    let vor = feldBei(W, P.x, P.y);
    // Führt der Weg durch einen Ring oder übers Trampolin, zeigt der Rat dorthin.
    let sprung = null;
    for (const i of pfad) {
      if (W.spruenge.get(vor) === i && !sprung) sprung = { x: (vor % W.breit) + 0.5, y: Math.floor(vor / W.breit) + 0.5, nach: { x: (i % W.breit) + 0.5, y: Math.floor(i / W.breit) + 0.5 } };
      if (!zu(W, i, P)) { vor = i; continue; }
      if (sprung) return { art: "geh", ...sprung, wunsch: { art: "sprung" }, sprung: true };
      const c = W.fest[i];
      const ort = { x: (vor % W.breit) + 0.5, y: Math.floor(vor / W.breit) + 0.5, feld: i, wunsch };
      if (FLUESSIG.includes(c)) return { art: "zauber", magie: EIS, fuer: W.magien[0].includes(EIS) ? 0 : 1, ...ort };
      if (c === "w") return { art: "zauber", magie: WASSER, fuer: W.magien[0].includes(WASSER) ? 0 : 1, ...ort };
      const g = W.gruppen[W.grp[i]];
      if (g.art === FELS) {
        if (P.riesigBis > W.zeit + 0.5 || o.blume) return { art: "geh", ...ort };
        const b = W.dinge.filter((d) => d.art === "blume" && d.wirkung === "riesig");
        return b.length ? rat(W, f, { wuensche: b.map((d) => ({ art: "riesig", x: d.x, y: d.y })), blume: true, meide: new Set([...(o.meide || []), ...g.felder]) }) : { art: "warte", ...ort };
      }
      if (g.art === GITTER) return { art: "warte", ...ort };
      if (g.magie >= 0) return { art: "zauber", magie: g.magie, fuer: W.magien[0].includes(g.magie) ? 0 : 1, gruppe: g, ...ort };
      if (g.art === "K") return { art: "runen", gruppe: g, ...ort };
      // Wer hinter dem Schloss sitzt, hilft mit den Platten in der Zelle.
      if (g.art === "T" && W.karte.wechsel && !o.fremd && P.x < g.x) {
        const a = rat(W, 1 - f, { fremd: true });
        const p = a?.art === "platte" ? a.platten.find((x) => !gedrueckt(W, x.nr) && weg(W, P, feldBei(W, x.x, x.y))) : null;
        return p ? { art: "geh", x: p.x, y: p.y, wunsch: { art: "platte" } } : { art: "warte", x: P.x, y: P.y };
      }
      if (g.art === "T") { const s = W.dinge.filter((d) => d.art === "schluessel" && !wert(W, d.id)); return s.length && !o.schluessel ? { ...rat(W, f, { wuensche: s.map((d) => ({ art: "schluessel", x: d.x, y: d.y })), schluessel: true, meide: new Set([...(o.meide || []), ...g.felder]) }), schluessel: true } : { art: "geh", ...ort }; }
      const t = W.karte.tore[g.art];
      if (t.platten) return { art: "platte", gruppe: g, platten: W.platten.filter((p) => t.platten.includes(p.nr)), bleibt: Boolean(t.bleibt), ...ort };
      if (t.schalter) {
        const s = W.dinge.filter((d) => d.art === "schalter" && d.zeichen === t.schalter && !wert(W, d.id));
        // Bis neben den Schalter – der steht selbst im Weg.
        const neben = s.flatMap((d) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ art: "schalter", x: d.x + dx, y: d.y + dy, d }))).filter((w) => { const j = feldBei(W, w.x, w.y); return j >= 0 && !"# _".includes(W.fest[j]); });
        const r = o.schalter ? { art: "nichts" } : rat(W, f, { wuensche: neben, schalter: true, meide: new Set([...(o.meide || []), ...g.felder]) });
        if (r?.art === "geh") { const m = SCHALTER[t.schalter]; return { art: "zauber", magie: m, fuer: W.magien[0].includes(m) ? 0 : 1, x: r.x, y: r.y, schalter: r.wunsch?.d }; }
        return r;
      }
      if (t.monster) { const m = W.monster.filter((x) => lebt(x) && !x.boss).sort((a, b) => weit(a, P) - weit(b, P))[0]; return m ? { art: "kampf", m, x: m.x, y: m.y } : { art: "warte", ...ort }; }
      return { art: "warte", ...ort };
    }
    if (sprung) return { art: "geh", ...sprung, wunsch: { art: "sprung" }, sprung: true };
    return { art: "geh", x: wunsch.x, y: wunsch.y, wunsch };
  }

  const api = {
    MAGIEN, ATEM, TEMPO, HERZEN, SPERREN, SCHALTER, TORE, WIND, FLUESSIG, MONSTER, EIS_DAUER, STOPP_DAUER, RUNEN_DAUER, BLASE_DAUER, STURM_DAUER, REGEN_DAUER, BLUME_DAUER, REGENBOGEN, FELS, GITTER, STEINE,
    zufall, laden, schritt, fernSchritt, zaubere, geheZu, weg, zu, feldBei, wert, setze, offen, braucht, stufe, sterne, truhen, truheNr, fohlen, grosse, hufeisen, mueden, zielOffen, ergebnis, geysirPhase, geysirAn, gedrueckt, HEIM, WELLEN, riese, versteckt, dahinter,
    packeIch, leseIch, packeMerker, leseMerker, packeHost, leseHost, wuensche, rat, weit,
  };
  if (typeof window !== "undefined") window.EinhornWelt = api;
})();
