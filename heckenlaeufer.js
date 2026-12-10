/*
 * heckenlaeufer.js – Heckenläufer.
 * ---------------------------------------------------------------------------
 * Abenddämmerung im Schlossgarten. Ein Gärtnerjunge mit Strohhut rennt durch
 * das Heckenlabyrinth – von selbst, schnell, und immer schneller. Gesehen
 * wird er von hinten, die Kamera läuft dicht hinter ihm mit und dreht an
 * jeder Ecke um neunzig Grad mit.
 *
 * Vier Wische, mehr nicht:
 *
 *   links, rechts   biegt an der nächsten Ecke ab
 *   hoch            springt – über die niedrige Hecke, über das Wasserbecken
 *   runter          rutscht – unter dem Rosenbogen durch
 *
 * Am Rechner: Pfeiltasten oder WASD. Wer geradeaus in die Hecke läuft, falsch
 * abbiegt, an der niedrigen Hecke hängen bleibt, mit dem Kopf an den Bogen
 * stösst oder ins Becken tritt, ist draussen. Gezählt werden die Meter.
 *
 * Es kommt auf den Augenblick an (zweite Fassung, Dezember 2026). Abbiegen
 * gilt erst ab der Laterne der Ecke (FENSTER, gut vier Meter vor ihrer
 * Mitte); ein Wisch knapp davor wird kurz vorgemerkt (VORMERK), und hinter
 * der Eckenmitte bleibt ein halber Meter (SPAET). Ein seitlicher Wisch ohne
 * Ecke in Reichweite verfällt folgenlos, vor der Ecke gilt der letzte.
 * Springen und Rutschen sind kurz (T_SPRUNG, T_RUTSCH): Wer zu früh springt,
 * landet auf der Hecke oder im Becken; wer zu früh rutscht, steht unter dem
 * Bogen schon wieder auf. Wie lange das Fenster dafür offen steht, sagt wBei
 * – am Anfang gut drei Zehntel Sekunden, mit der Strecke immer weniger, weil
 * die Hindernisse länger werden (halbFuer). Ein Wisch gilt schon in der
 * Bewegung, nicht erst beim Loslassen (wischBewegt), und zu seiner Zeit,
 * nicht erst im nächsten Bild (vorholen). Abbiegen geht auch in der Luft und
 * im Rutschen; wer in der Luft nach unten wischt, landet sofort und rutscht.
 *
 * Die Welt entsteht aus dem Zufall (zufall.js): ohne Turnier jedes Mal ein
 * anderer Garten, im Turnier für alle im selben Versuch derselbe. Sie ist ein
 * Weg aus geraden Stücken mit Ecken im rechten Winkel (stueckNeu). Er führt
 * nie zurück nach Süden – so kreuzt er sich nie, und das Schloss im Norden
 * steht voraus oder zur Seite. Neues kommt einzeln und bald: erst nur Ecken,
 * nach vierzig Metern die niedrige Hecke, dann der Rosenbogen, dann das
 * Becken, dann mehreres in einem Stück und zuletzt Hindernisse unmittelbar
 * vor der Ecke.
 *
 * An jeder Ecke liegt auf der Seite, auf die es weitergeht, ein Parterre:
 * Die hohe Hecke weicht zurück, davor ein niedriges Beet, und am Weg die
 * Laterne, ab der das Abbiegen gilt. So sieht man von weitem, wohin der Weg
 * abbiegt – und die Kamera sieht in der Kurve über das Beet hinweg in den
 * nächsten Gang.
 *
 * Gezeichnet wird mit WebGL 2 (ohne Bibliothek), weich statt kantig: Hecken
 * mit runden Kuppen und welligen Rändern (wand), Laub aus Büscheln und
 * Blättern, die das Licht fangen (laubBild), Abendlicht als Saum an den
 * Kanten, dunklere Füsse, Nebel in die Tiefe. Je Wegstück entsteht ein Netz,
 * wenn es in Sicht kommt (stueckBauen); der Junge besteht aus runden Teilen,
 * jedes einmal gebaut und in jedem Bild nur neu gestellt (figurStellen), mit
 * dunklem Umriss. Er läuft nach echten Bewegungsaufnahmen, zum Sprint
 * verzogen (LAUF, haltungLauf): mit Flugphase, Kniehub und Fersenschwung,
 * federndem Standbein, gegengleichen Armen, drehendem Becken und Schultern;
 * je schneller, desto sprinthafter. Himmel, Schloss, Mond und Sterne
 * rechnet ein Programm für den ganzen Hintergrund. Scharf bleibt es immer:
 * Kommen die Bilder zu langsam, wird erst am Detail gespart, die Auflösung
 * sinkt nie unter vier Fünftel (gueteTakt).
 *
 * Die Gegner (geist.js) rennen als Figuren aus Licht mit – alle im
 * Gleichschritt, darum leicht seitlich versetzt; wer gestürzt ist, bleibt
 * zurück. Die besten Läufe lassen sich anschauen (?zuschauen=), im Garten
 * von damals, gebaut mit derselben Saat.
 *
 * Masse in Metern. x zeigt nach Osten, z nach Norden, y nach oben.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "heckenlaeufer") return;

  const host = document.querySelector("#hk-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall. Nur der Garten zieht daraus – Wegstücke, Ecken, Hindernisse.
  // Glühwürmchen, Staub und Blätter hängen an festen Zahlen oder an
  // Math.random.
  const zufall = window.LernappZufall?.fuer?.("hedgeRun") || {
    neu() {},
    zahl: () => Math.random(),
  };

  // Die Fassung der Aufzeichnung. t2 seit dem schnelleren, engeren Garten
  // (Dezember 2026): Dieselbe Saat gibt einen anderen Garten als in t1.
  // Beim Aufzeichnen und Zuschauen steht sie ausgeschrieben («t2») – so liest
  // sie scripts/pruefen.mjs und vergleicht sie mit ANSEHBAR in mini-games.js.
  const FASSUNG = "t2";

  // ---------------------------------------------------------------------------
  // Die Regeln
  // ---------------------------------------------------------------------------
  const HB = 1.6;                  // halbe Breite des Kieswegs
  const WAND = 1.4;                // so dick sind die hohen Hecken
  const HOCH = 3.4;                // und so hoch
  const HOF = 5;                   // Seitenlänge des Parterres in der Ecke
  const RUND = 1.3;                // so weit vor und nach der Eckenmitte läuft er im Bogen
  const FENSTER = 4.6;             // ab hier (vor der Eckenmitte, auf Höhe der Laterne) gilt ein seitlicher Wisch
  const SPAET = 0.45;              // so weit hinter der Eckenmitte gilt er noch
  const PRALL = 1.2;               // so weit hinter der Eckenmitte steht die Hecke
  // Das Tempo nach der Strecke: von 8,5 Metern in der Sekunde auf 16.
  const V0 = 8.5;
  const V1 = 16;
  const V_WEG = 450;
  const ANLAUF = 0.7;              // so lange kommt er am Start in Schwung
  // Der Sprung: 0,56 s in der Luft, 1,15 m hoch – wie weit, macht das Tempo.
  const T_SPRUNG = 0.56;
  const H_SPRUNG = 1.15;
  const G = 8 * H_SPRUNG / (T_SPRUNG * T_SPRUNG);
  const VY0 = G * T_SPRUNG / 2;
  const FALL_V = 15;               // so schnell geht es hinunter, wer in der Luft nach unten wischt
  const T_RUTSCH = 0.46;           // so lange rutscht er
  const RUTSCH_TIEF = 0.07;        // nach so vielen Sekunden ist er unten
  const PUFFER_SPRUNG = 0.1;       // so kurz vor der Landung gewischt: Er springt gleich wieder
  const VORMERK = 0.1;             // so lange vor dem Fenster gilt ein seitlicher Wisch schon
  // Die Hindernisse: wie tief sie mindestens sind (halb) und was sie verlangen.
  const HECKE_HALB = 0.25;         // die niedrige Hecke – später wird alles länger (halbFuer)
  const HECKE_HOCH = 0.55;
  const HECKE_FREI = 0.5;          // so hoch müssen die Füsse darüber sein
  const BECKEN_HALB = 1.1;         // das Wasserbecken
  const BECKEN_RAND = 0.1;         // (ein Fussbreit Rand trägt noch)
  const BOGEN_HALB = 0.22;         // die Girlande des Rosenbogens
  const BOGEN_UNTEN = 1.0;         // so hoch ist die Lücke unter ihr
  const KOERPER = 0.18;            // halbe Tiefe des Läufers
  // Bis die Füsse über der niedrigen Hecke sind, und wie lange sie es bleiben.
  const T_HOCH = (VY0 - Math.sqrt(VY0 * VY0 - 2 * G * HECKE_FREI)) / G;
  const T_FREI = T_SPRUNG - 2 * T_HOCH;
  // Was wann dazukommt (Meter).
  const AB_SPRUNG = 40;
  const AB_RUTSCH = 90;
  const AB_DICHT = 150;
  const AB_KOMBI = 230;
  const AB_VIER = 420;
  const AB_LANG = 80;
  const L_ERST = 30;               // das erste Stück: Zeit zum Ankommen
  const L_MIN = 14;
  const LUFT_MIN = 0.06;           // so viel Zeit bleibt mindestens zwischen zwei Hindernissen
  const TAKT = 1 / 120;
  const STURZ_MS = 1250;
  const TOP_COUNT = 5;

  const DX = [0, 1, 0, -1];        // Norden, Osten, (Süden), Westen
  const DZ = [1, 0, -1, 0];

  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.heckenlaeufer", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // ---------------------------------------------------------------------------
  // Kleine Rechnungen
  // ---------------------------------------------------------------------------
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const glatt = (k) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };
  const tempoBei = (s) => V0 + (V1 - V0) * (1 - Math.exp(-Math.max(0, s) / V_WEG));
  // Das Fenster vor der Ecke ist ein Ort, keine Zeit: ab der Laterne. Je
  // schneller er ist, desto kürzer steht es offen – 0,54 s am Anfang, gut
  // 0,3 s bei vollem Tempo.
  const fensterBei = () => FENSTER;
  // So lange nach einer Ecke geht kein Fenster auf: SICHT Meter, bis die
  // Kamera um die Ecke schaut, und dann so viele Sekunden, den Gang zu lesen.
  const SICHT = 3.3;
  const leseBei = (s) => 0.42 + 0.45 * Math.exp(-Math.max(0, s) / 250);
  // So viel Luft bleibt zwischen zwei Hindernissen im selben Stück: vom
  // Augenblick, in dem auch wer spät gewischt hat, mit dem einen fertig ist,
  // bis das Fenster für das nächste aufgeht.
  const luftBei = (s) => 0.12 + 0.4 * Math.exp(-Math.max(0, s - AB_DICHT) / 260);
  const schwereBei = (s) => (s < AB_DICHT ? 0 : 1 - Math.exp(-(s - AB_DICHT) / 220));
  // So lange steht das Fenster für Sprung und Rutschen offen (Sekunden): am
  // Anfang gut drei Zehntel, ab AB_LANG immer weniger, bis unter ein Zehntel.
  // Das macht nicht das Tempo, sondern die Länge: Aus der Hecke wird ein
  // Heckenblock, aus dem Becken ein Bassin, aus dem Bogen ein Laubengang –
  // wer weit kommen will, springt immer knapper vor der Kante ab.
  const W_START = 0.28;
  const W_ENDE = 0.068;
  const W_WEG = 210;
  const wBei = (s) => W_ENDE + (W_START - W_ENDE) * Math.exp(-Math.max(0, s - AB_LANG) / W_WEG);
  // Wie lang ein Hindernis wird (halb), damit sein Fenster wBei(s) mal k
  // Sekunden offen steht – nie kürzer als das kleinste seiner Art.
  const halbFuer = (art, s, k = 1) => {
    const v = tempoBei(s);
    const w = wBei(s) * k;
    if (art === "becken") return Math.max(BECKEN_HALB, ((T_SPRUNG - w) * v) / 2 + BECKEN_RAND);
    if (art === "bogen") return Math.max(BOGEN_HALB, ((T_RUTSCH - RUTSCH_TIEF - w) * v) / 2 - KOERPER);
    return Math.max(HECKE_HALB, ((T_FREI - w) * v) / 2 - KOERPER);
  };
  // Das Fenster eines Hindernisses bei c (Meter): frühestens bei von, spätestens
  // bei bis muss der Wisch kommen (bei gleichem Tempo v gerechnet). Hecke:
  // Die Füsse sind über ihr, solange er darüber ist. Becken: Er ist in der
  // Luft, solange das Wasser unter ihm ist. Bogen: Er ist unten, solange die
  // Girlande über ihm ist.
  function fensterFuer(art, c, halb, v) {
    if (art === "hecke") return { von: c + halb + KOERPER - (T_SPRUNG - T_HOCH) * v, bis: c - halb - KOERPER - T_HOCH * v };
    if (art === "becken") return { von: c + halb - BECKEN_RAND - T_SPRUNG * v, bis: c - halb + BECKEN_RAND };
    return { von: c + halb + KOERPER - T_RUTSCH * v, bis: c - halb - KOERPER - RUTSCH_TIEF * v };
  }
  // Wann auch der fertig ist, der spät im Fenster gewischt hat: gelandet
  // (Sprung) oder unter der Girlande durch (Bogen).
  function erledigt(art, c, halb, v) {
    if (art === "bogen") return c + halb + KOERPER;
    return fensterFuer(art, c, halb, v).bis + T_SPRUNG * v;
  }

  function hash01(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  // Ein weiches Rauschen im Raum (um 0, etwa ±1) – für die Wellen im Laub.
  function wellenEins(x, y, z) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const zi = Math.floor(z);
    let fx = x - xi;
    let fy = y - yi;
    let fz = z - zi;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    fz = fz * fz * (3 - 2 * fz);
    const h = (a, b, c) => {
      let n = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1440670441)) | 0;
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
    };
    const x00 = lerp(h(xi, yi, zi), h(xi + 1, yi, zi), fx);
    const x10 = lerp(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), fx);
    const x01 = lerp(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), fx);
    const x11 = lerp(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), fx);
    return lerp(lerp(x00, x10, fy), lerp(x01, x11, fy), fz) * 2 - 1;
  }
  const wellen = (x, y, z) => wellenEins(x, y, z) * 0.7 + wellenEins(x * 2.3 + 5.1, y * 2.3, z * 2.3 - 3.7) * 0.3;

  const winkelNah = (a) => { let w = a % (2 * Math.PI); if (w > Math.PI) w -= 2 * Math.PI; if (w < -Math.PI) w += 2 * Math.PI; return w; };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  // phase:   "bereit" (noch nichts gedrückt), "spiel", "zuschauen", "ende"
  // schritt: "start" (er steht), "lauf", "sturz"
  const neuerLaeufer = () => ({
    s: 0,                // so weit ist er den Weg entlang
    st: 0,               // in diesem Stück
    y: 0, vy: 0, luft: false,
    rutsch: 0, rutschSeit: 0, rutschWunsch: false,
    sprungPuffer: 0,
    wunsch: 0,           // angesagte Richtung für die Ecke dieses Stücks (-1 links, 1 rechts)
    fest: 0,             // und wohin er wirklich abbiegt, sobald es feststeht
    seit: 0, seitUhr: 0, // ein seitlicher Wisch vor dem Fenster, kurz vorgemerkt
    vx: 0, vz: 0,        // seitlicher Versatz nach einem späten Wisch, klingt ab
    v: 0,
    lauf: 0,             // der Laufschritt (Bogenmass)
    landUhr: -9,
    neig: 0,             // wie weit er sich in die Kurve legt (fürs Bild)
  });

  const state = {
    phase: "bereit",
    schritt: "start",
    punkte: 0,
    ecken: 0,
    spruenge: 0,
    rutscher: 0,
    lf: neuerLaeufer(),
    uhr: 0,              // die Uhr der Rechnung
    zeit: 0,             // die Uhr der Bilder
    sturz: null,
    teile: [],
    stoss: 0,
    hinweis: null,       // der Wisch, der gerade vorgemacht wird
    gezeigt: { ecke: 0, hecke: 0, bogen: 0 },
    neuling: false,
  };

  // Der Garten: die Wegstücke, eines nach dem anderen aus dem Zufall.
  const welt = { st: [], gleich: 0, neu: { hecke: true, bogen: true, becken: true } };

  let shell = null;
  let feld = null;
  let canvas = null;
  let hud = null;
  let g = null;
  let gl = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let abend = null;
  let schritte = null;
  let kies = null;

  const view = { cssW: 0, cssH: 0, dpr: 1, frei: 0, pw: 2, ph: 2, guete: 1, fein: 1, fest: false, langsam: 0, schnell: 0 };

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }

  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // ---------------------------------------------------------------------------
  // Der Garten
  // ---------------------------------------------------------------------------
  // Ein Stück: von (x, z) aus L Meter in Richtung d, an seinem Ende biegt der
  // Weg ab (kurve: 1 rechts, -1 links). hind: was auf dem Stück steht, u
  // Meter nach seinem Anfang.
  //
  // Nach Norden ist die Ecke frei gewürfelt, nach Osten und Westen führt sie
  // zurück nach Norden: So liegt jedes Querstück auf seiner eigenen Höhe, und
  // der Weg kreuzt sich nie.
  //
  // Die Abstände sind so gerechnet, dass jedes Stück zu schaffen ist, wann
  // immer in den Fenstern gewischt wird: Nach der Ecke geht das erste Fenster
  // erst auf, wenn Zeit zum Lesen war (leseBei); das nächste erst, wenn auch
  // wer spät gewischt hat, mit dem vorigen fertig ist (erledigt), und dann
  // noch luftBei Sekunden; das Fenster der Ecke danach ebenso – ausser im
  // schweren Teil (kombi): Dort steht das letzte Hindernis im Fenster der
  // Ecke, und abgebogen wird in der Luft oder im Rutschen.
  function stueckNeu() {
    const st = welt.st;
    const i = st.length;
    const vor = st[i - 1] || null;
    const d = vor ? (vor.d + vor.kurve + 4) % 4 : 0;
    const x = vor ? vor.x + DX[vor.d] * vor.L : 0;
    const z = vor ? vor.z + DZ[vor.d] * vor.L : 0;
    const s0 = vor ? vor.s0 + vor.L : 0;
    let kurve = d === 1 ? -1 : 1;
    if (d === 0) {
      kurve = zufall.zahl() < 0.5 ? -1 : 1;
      // Nie dreimal hintereinander auf dieselbe Seite.
      if (Math.abs(welt.gleich) >= 2 && Math.sign(welt.gleich) === kurve) kurve = -kurve;
      welt.gleich = Math.sign(welt.gleich) === kurve ? welt.gleich + kurve : kurve;
    }
    const hind = [];
    let L;
    if (i === 0) {
      L = L_ERST;
    } else if (s0 < AB_SPRUNG) {
      L = 15 + 6 * zufall.zahl();
    } else {
      const h = schwereBei(s0);
      // Wie viele: zuerst eines, bald zwei, später bis zu vier; ab und zu ein
      // leeres, kurzes Stück – dann folgt Ecke auf Ecke.
      let n = zufall.zahl() < (s0 < AB_DICHT ? 0.12 : 0.08) ? 0 : 1;
      if (n && s0 >= AB_DICHT && zufall.zahl() < 0.4 + 0.45 * h) n += 1;
      if (n === 2 && s0 >= AB_KOMBI && zufall.zahl() < 0.25 + 0.5 * h) n += 1;
      if (n === 3 && s0 >= AB_VIER && zufall.zahl() < 0.4 * h) n += 1;
      const arten = [];
      for (let j = 0; j < n; j += 1) {
        const r = zufall.zahl();
        let art = "hecke";
        if (s0 >= AB_DICHT) art = r < 0.36 ? "bogen" : r < 0.72 ? "hecke" : "becken";
        else if (s0 >= AB_RUTSCH) art = r < 0.5 ? "bogen" : "hecke";
        arten.push(art);
      }
      // Was es zum ersten Mal gibt, steht allein in seinem Stück: Der erste
      // Rosenbogen gleich nach AB_RUTSCH, das erste Becken nach AB_DICHT.
      if (n && s0 >= AB_RUTSCH && welt.neu.bogen) { arten.length = 1; arten[0] = "bogen"; }
      const erstes = arten.find((a) => welt.neu[a]);
      if (erstes) { arten.length = 1; arten[0] = erstes; welt.neu[erstes] = false; }
      if (!arten.length) {
        L = s0 < AB_DICHT ? 15 + 6 * zufall.zahl() : L_MIN + 4 * zufall.zahl();
      } else {
        let frei = SICHT + leseBei(s0) * tempoBei(s0) * (1 + 0.25 * zufall.zahl());
        let fertig = 0;
        let letzte = null;
        arten.forEach((art, j) => {
          const v = tempoBei(s0 + frei);
          const halb = halbFuer(art, s0 + frei, 0.9 + 0.35 * zufall.zahl());
          const u = frei - fensterFuer(art, 0, halb, v).von;
          letzte = { art, u, halb };
          hind.push(letzte);
          fertig = erledigt(art, u, halb, v);
          if (j + 1 < arten.length) {
            // Eng: gleich nach der Landung das Nächste – erst weiter hinten.
            let t = luftBei(s0) * (0.6 + 0.8 * zufall.zahl());
            if (zufall.zahl() < 0.35 * h) t = LUFT_MIN + 0.06 * zufall.zahl();
            frei = fertig + Math.max(LUFT_MIN, t) * v;
          }
        });
        const v = tempoBei(s0 + fertig);
        const kombi = s0 >= AB_KOMBI && zufall.zahl() < 0.2 + 0.45 * h;
        L = kombi
          ? letzte.u + letzte.halb + KOERPER + RUND + 0.4 + 0.2 * v * zufall.zahl()
          : fertig + FENSTER + (0.18 + 0.3 * zufall.zahl()) * v;
        if (L < L_MIN) {
          const mehr = L_MIN - L;
          hind.forEach((o) => { o.u += mehr; });
          L = L_MIN;
        }
      }
    }
    hind.forEach((o) => { o.s = s0 + o.u; });
    st.push({ i, d, x, z, s0, L, kurve, vorK: vor ? vor.kurve : 0, hind, netz: null });
  }

  function weltBis(nr) {
    while (welt.st.length <= nr) stueckNeu();
  }

  function weltNeu() {
    stueckeWeg();
    welt.st = [];
    welt.gleich = 0;
    welt.neu = { hecke: true, bogen: true, becken: true };
    weltBis(8);
  }

  // Der Garten als Text – für die Prüfung, dass zwei im selben Versuch
  // denselben bekommen.
  function kursText(n = 40) {
    weltBis(n);
    return welt.st.slice(0, n).map((st) => `${st.d}${st.kurve > 0 ? "R" : "L"}${st.L.toFixed(2)}[${st.hind.map((o) => `${o.art[0]}${o.u.toFixed(2)}/${o.halb.toFixed(2)}`).join(",")}]`).join(" ");
  }

  // ---------------------------------------------------------------------------
  // Der Weg: wo ist, wer s Meter gelaufen ist
  // ---------------------------------------------------------------------------
  // In der Ecke läuft der Weg im Bogen: r Meter vor der Eckenmitte beginnt er,
  // r Meter danach ist er herum (eine Kurve zweiten Grades über die Mitte).
  // aus: { x, z, gier } – gier ist die Laufrichtung, 0 nach Norden, im
  // Uhrzeigersinn.
  const GIER = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

  function bogenOrt(a, dxb, dzb, u, r, aus) {
    // a: das Stück, das in die Ecke führt; (dxb, dzb): wohin es danach geht.
    const cx = a.x + DX[a.d] * a.L;
    const cz = a.z + DZ[a.d] * a.L;
    const ax = DX[a.d];
    const az = DZ[a.d];
    const k0 = (1 - u) * (1 - u);
    const k2 = u * u;
    aus.x = cx - ax * r * k0 + dxb * r * k2;
    aus.z = cz - az * r * k0 + dzb * r * k2;
    aus.gier = Math.atan2((1 - u) * ax + u * dxb, (1 - u) * az + u * dzb);
    return aus;
  }

  // Auf dem Weg, wie er gedacht ist: q Meter nach dem Anfang von Stück nr.
  function bahnOrt(nr, q, aus, r = RUND) {
    const st = welt.st[nr];
    if (q > st.L - r) {
      weltBis(nr + 1);
      const nach = welt.st[nr + 1];
      return bogenOrt(st, DX[nach.d], DZ[nach.d], clamp((q - (st.L - r)) / (2 * r), 0, 1), r, aus);
    }
    if (nr > 0 && q < r) {
      return bogenOrt(welt.st[nr - 1], DX[st.d], DZ[st.d], clamp((q + r) / (2 * r), 0, 1), r, aus);
    }
    aus.x = st.x + DX[st.d] * q;
    aus.z = st.z + DZ[st.d] * q;
    aus.gier = GIER[st.d];
    return aus;
  }

  // Geradeaus weiter, als gäbe es keine Ecke.
  function geradeOrt(st, q, aus) {
    aus.x = st.x + DX[st.d] * q;
    aus.z = st.z + DZ[st.d] * q;
    aus.gier = GIER[st.d];
    return aus;
  }

  // Auf die falsche Seite abgebogen: derselbe Bogen, gespiegelt.
  function falschOrt(st, q, aus) {
    const d2 = (st.d - st.kurve + 4) % 4;
    const u = (q - (st.L - RUND)) / (2 * RUND);
    if (u <= 1) return bogenOrt(st, DX[d2], DZ[d2], clamp(u, 0, 1), RUND, aus);
    const weiter = q - st.L - RUND;
    aus.x = st.x + DX[st.d] * st.L + DX[d2] * (RUND + weiter);
    aus.z = st.z + DZ[st.d] * st.L + DZ[d2] * (RUND + weiter);
    aus.gier = GIER[d2];
    return aus;
  }

  // Wo der Läufer jetzt ist.
  function laeuferOrt(aus) {
    const lf = state.lf;
    const st = welt.st[lf.st];
    const q = lf.s - st.s0;
    if (lf.fest && lf.fest === -st.kurve) falschOrt(st, q, aus);
    else if (lf.fest === st.kurve || q < st.L - RUND) bahnOrt(lf.st, q, aus);
    else geradeOrt(st, q, aus);
    aus.x += lf.vx;
    aus.z += lf.vz;
    return aus;
  }

  // Das Stück, in dem s liegt – gesucht von nr aus.
  function stueckBei(s, nr) {
    let i = clamp(nr, 0, welt.st.length - 1);
    while (i > 0 && welt.st[i].s0 > s) i -= 1;
    while (s >= welt.st[i].s0 + welt.st[i].L) { weltBis(i + 1); i += 1; }
    return i;
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  function klangAn() {
    abend = klang()?.kulisse("heckenlaeufer.abend") || null;
    abend?.setze(0.4);
    abend?.laut(0.5);
    schritte = klang()?.kulisse("heckenlaeufer.schritte", { laut: 0 }) || null;
    kies = klang()?.kulisse("heckenlaeufer.kies", { laut: 0 }) || null;
  }

  function klangStellen() {
    const lf = state.lf;
    const rennt = state.schritt === "lauf" && !lf.luft && !(lf.rutsch > 0);
    schritte?.setze(clamp((lf.v - V0) / (V1 - V0), 0, 1));
    schritte?.laut(rennt ? 0.6 : 0);
    kies?.setze(0.6);
    kies?.laut(state.schritt === "lauf" && lf.rutsch > 0 && !lf.luft ? 0.7 : 0);
  }

  function klangAus() {
    schritte?.stop();
    kies?.stop();
    abend?.stop();
    schritte = null;
    kies = null;
    abend = null;
  }

  // ---------------------------------------------------------------------------
  // Was aufstiebt: Kies, Blätter, Wasser
  // ---------------------------------------------------------------------------
  const ORT = { x: 0, z: 0, gier: 0 };

  function teile(x, y, z, anzahl, art, wucht = 1) {
    if (ruhig()) anzahl = Math.ceil(anzahl / 3);
    for (let i = 0; i < anzahl && state.teile.length < 160; i += 1) {
      const w = Math.random() * Math.PI * 2;
      const r = (0.4 + Math.random() * 1.6) * wucht;
      state.teile.push({
        x, y, z, art,
        vx: Math.sin(w) * r,
        vy: (art === "kies" ? 0.6 : 1.6) * wucht * (0.4 + Math.random()),
        vz: Math.cos(w) * r,
        leben: 0.35 + Math.random() * (art === "blatt" ? 0.9 : 0.45),
        alt: 0,
        gross: art === "kies" ? 0.07 + Math.random() * 0.07 : art === "blatt" ? 0.08 + Math.random() * 0.09 : 0.06 + Math.random() * 0.1,
        ton: Math.random(),
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Springen, rutschen, abbiegen
  // ---------------------------------------------------------------------------
  function springen() {
    const lf = state.lf;
    if (lf.luft) { lf.sprungPuffer = PUFFER_SPRUNG; lf.rutschWunsch = false; return; }
    lf.rutsch = 0;
    lf.luft = true;
    lf.vy = VY0;
    lf.y = 1e-4;
    lf.sprungPuffer = 0;
    state.spruenge += 1;
    klang()?.ton?.("heckenlaeufer.sprung");
    laeuferOrt(ORT);
    teile(ORT.x, 0.05, ORT.z, 4, "kies", 0.7);
  }

  function rutschen() {
    const lf = state.lf;
    if (lf.luft) {
      // In der Luft: sofort hinunter, und unten gleich rutschen.
      lf.vy = Math.min(lf.vy, -FALL_V);
      lf.rutschWunsch = true;
      lf.sprungPuffer = 0;
      return;
    }
    if (!(lf.rutsch > 0)) {
      lf.rutschSeit = 0;
      state.rutscher += 1;
      klang()?.ton?.("heckenlaeufer.rutschen");
    }
    lf.rutsch = T_RUTSCH;
  }

  function gelandet() {
    const lf = state.lf;
    lf.landUhr = state.uhr;
    laeuferOrt(ORT);
    if (lf.rutschWunsch) {
      lf.rutschWunsch = false;
      rutschen();
      teile(ORT.x, 0.05, ORT.z, 6, "kies", 1);
      return;
    }
    if (lf.sprungPuffer > 0) { springen(); return; }
    klang()?.ton?.("heckenlaeufer.landung");
    teile(ORT.x, 0.05, ORT.z, 5, "kies", 0.8);
  }

  // Jetzt steht fest, wohin er an dieser Ecke läuft. Kam der Wisch spät, ist
  // er schon ein Stück geradeaus: Der Versatz klingt ab.
  const VORHER = { x: 0, z: 0, gier: 0 };

  function festlegen(richtung) {
    const lf = state.lf;
    const st = welt.st[lf.st];
    laeuferOrt(VORHER);
    lf.fest = richtung;
    lf.wunsch = 0;
    lf.seit = 0;
    if (richtung === st.kurve) {
      klang()?.ton?.("heckenlaeufer.ecke", { laut: 0.7 });
      if (lf.s - st.s0 >= st.L) insNaechste();
    }
    lf.vx = 0;
    lf.vz = 0;
    laeuferOrt(ORT);
    lf.vx = VORHER.x - ORT.x;
    lf.vz = VORHER.z - ORT.z;
  }

  function insNaechste() {
    const lf = state.lf;
    lf.st += 1;
    lf.fest = 0;
    lf.wunsch = 0;
    state.ecken += 1;
    weltBis(lf.st + 6);
  }

  // Ein Wisch: "l", "r", "h" (hoch) oder "t" (tief).
  function wisch(art) {
    if (state.phase !== "spiel" || state.schritt !== "lauf") return;
    const lf = state.lf;
    if (art === "h") { springen(); return; }
    if (art === "t") { rutschen(); return; }
    const richtung = art === "l" ? -1 : 1;
    const st = welt.st[lf.st];
    const q = lf.s - st.s0;
    if (lf.fest) {
      // Diese Ecke ist entschieden – der Wisch gilt schon der nächsten.
      lf.seit = richtung;
      lf.seitUhr = state.uhr;
      return;
    }
    if (q >= st.L - FENSTER && q <= st.L + SPAET) {
      lf.wunsch = richtung;
      lf.seit = 0;
      if (q >= st.L - RUND) festlegen(richtung);
      return;
    }
    // Keine Ecke in Reichweite: kurz vormerken, sonst verfällt er.
    lf.seit = richtung;
    lf.seitUhr = state.uhr;
  }

  // ---------------------------------------------------------------------------
  // Der Sturz
  // ---------------------------------------------------------------------------
  // Woran: "hecke" (geradeaus in die Hecke), "falsch" (falsch abgebogen),
  // "stolpern" (niedrige Hecke), "kopf" (Rosenbogen), "wasser" (Becken).
  const STURZ_ART = ["hecke", "falsch", "stolpern", "kopf", "wasser"];

  // Was in der Aufzeichnung steht (c): die Haltung (0 steht, 1 läuft, 2 in der
  // Luft, 3 rutscht), mal 4 der Sturz (Platz in STURZ_ART + 1), dazu 32, wenn
  // er an der Ecke geradeaus weiterläuft, und 64, wenn er falsch abgebogen ist.
  function ortC(sturzArt = 0) {
    const lf = state.lf;
    const st = welt.st[lf.st];
    const q = lf.s - st.s0;
    const wie = state.schritt === "start" ? 0 : lf.luft ? 2 : lf.rutsch > 0 ? 3 : 1;
    const falsch = lf.fest && lf.fest === -st.kurve;
    const gerade = !lf.fest && q >= st.L - RUND;
    return wie + 4 * sturzArt + (gerade ? 32 : 0) + (falsch ? 64 : 0);
  }

  function sturz(warum, nurBild = false) {
    if (state.schritt === "sturz") return;
    const lf = state.lf;
    if (state.phase === "spiel") {
      gegner?.takt(state.punkte, { a: Math.round(lf.s * 100), b: Math.round(lf.y * 100), c: ortC(STURZ_ART.indexOf(warum) + 1) });
    }
    laeuferOrt(ORT);
    state.schritt = "sturz";
    state.sturz = { warum, zeit: 0, x: ORT.x, z: ORT.z, gier: ORT.gier, y: lf.y, v: lf.v };
    state.stoss = warum === "wasser" ? 0.5 : 1;
    state.hinweis = null;
    klangAus();
    if (warum === "wasser") {
      klang()?.ton?.("heckenlaeufer.platsch");
      teile(ORT.x, 0.1, ORT.z, 26, "wasser", 2.2);
    } else if (warum === "stolpern") {
      klang()?.ton?.("heckenlaeufer.stolpern");
      teile(ORT.x, 0.4, ORT.z, 14, "blatt", 1.5);
    } else {
      klang()?.ton?.("heckenlaeufer.prall");
      teile(ORT.x + Math.sin(ORT.gier) * 0.4, warum === "kopf" ? 1.2 : 1.0, ORT.z + Math.cos(ORT.gier) * 0.4, 22, "blatt", 1.9);
    }
    kids()?.vibrate?.([30, 40, 60]);
    if (nurBild || state.phase === "zuschauen") return;
    stepTimer = window.setTimeout(finish, ruhig() ? 500 : STURZ_MS);
  }

  // ---------------------------------------------------------------------------
  // Die Rechnung
  // ---------------------------------------------------------------------------
  function schrittEins(h) {
    const lf = state.lf;
    state.uhr += h;
    lf.v = tempoBei(lf.s) * (0.3 + 0.7 * glatt(state.uhr / ANLAUF));
    const weg = lf.v * h;
    lf.s += weg;
    lf.lauf += (weg / (2.2 + 0.24 * lf.v)) * Math.PI * 2;

    if (lf.luft) {
      lf.vy -= G * h;
      lf.y += lf.vy * h;
      if (lf.y <= 0) {
        lf.y = 0;
        lf.vy = 0;
        lf.luft = false;
        gelandet();
      }
    } else if (lf.rutsch > 0) {
      lf.rutsch = Math.max(0, lf.rutsch - h);
      lf.rutschSeit += h;
    }
    if (lf.sprungPuffer > 0) lf.sprungPuffer -= h;
    const ab = Math.exp(-h / 0.085);
    lf.vx *= ab;
    lf.vz *= ab;

    // Die Ecke.
    const st = welt.st[lf.st];
    const q = lf.s - st.s0;
    if (lf.seit && !lf.fest) {
      if (q >= st.L - FENSTER) {
        if (state.uhr - lf.seitUhr <= VORMERK) lf.wunsch = lf.seit;
        lf.seit = 0;
      } else if (state.uhr - lf.seitUhr > VORMERK) lf.seit = 0;
    }
    if (!lf.fest && lf.wunsch && q >= st.L - RUND) festlegen(lf.wunsch);
    if (lf.fest === st.kurve) {
      if (q >= st.L) insNaechste();
    } else if (lf.fest) {
      if (q >= st.L + PRALL - 0.1) { sturz("falsch"); return; }
    } else if (q >= st.L + PRALL) { sturz("hecke"); return; }

    // Was auf dem Weg steht.
    const jetzt = welt.st[lf.st];
    for (let i = 0; i < jetzt.hind.length; i += 1) {
      const o = jetzt.hind[i];
      const ab2 = Math.abs(lf.s - o.s);
      if (o.art === "hecke") {
        if (ab2 < o.halb + KOERPER && lf.y < HECKE_FREI) { sturz("stolpern"); return; }
      } else if (o.art === "becken") {
        if (ab2 < o.halb - BECKEN_RAND && !lf.luft) { sturz("wasser"); return; }
      } else if (ab2 < o.halb + KOERPER && !(lf.rutsch > 0 && !lf.luft && lf.rutschSeit >= RUTSCH_TIEF)) {
        sturz("kopf");
        return;
      }
    }
  }

  function physik(dt) {
    if (!(dt > 1e-7)) return;
    const n = Math.max(1, Math.ceil(dt / TAKT - 1e-9));
    const h = dt / n;
    for (let i = 0; i < n; i += 1) {
      if (state.schritt !== "lauf") return;
      schrittEins(h);
    }
    const meter = Math.floor(state.lf.s);
    if (meter !== state.punkte) {
      state.punkte = meter;
      shell.setCount(meter);
    }
  }

  // Was als Nächstes zu tun ist – für den Hinweis, die Vorführung und die
  // Prüfung: { art: "ecke" | "hecke" | "becken" | "bogen", wisch, von, bis, s }.
  // von … bis: Zwischen diesen Metern muss der Wisch kommen (bei gleichem
  // Tempo gerechnet).
  function naechstes() {
    const lf = state.lf;
    const st = welt.st[lf.st];
    const v = Math.max(1, tempoBei(lf.s));
    const liste = [];
    st.hind.forEach((o) => {
      const f = fensterFuer(o.art, o.s, o.halb, v);
      liste.push({ art: o.art, wisch: o.art === "bogen" ? "t" : "h", s: o.s, von: f.von, bis: f.bis });
    });
    if (!lf.fest) {
      const sc = st.s0 + st.L;
      liste.push({ art: "ecke", wisch: st.kurve > 0 ? "r" : "l", s: sc, von: sc - FENSTER, bis: sc + SPAET });
    }
    return liste.filter((e) => e.bis > lf.s - 0.01 && !(e.art !== "ecke" && e.s + 0.6 < lf.s)).sort((a, b) => a.bis - b.bis);
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: die Programme
  // ---------------------------------------------------------------------------
  // Der Abendhimmel als Farbverlauf – für den Himmel selbst, für den Dunst
  // in der Ferne und für das, was sich im Wasser spiegelt. Im Norden, wo die
  // Sonne unterging, glüht der Horizont noch.
  const GEMEINSAM = `
    const vec3 GLUT = vec3(-0.2169, 0.1183, 0.9690);
    const vec3 FUELL = vec3(0.4472, 0.5466, -0.7078);
    vec3 verlauf(vec3 d) {
      float h = clamp(d.y, 0.0, 1.0);
      vec2 w = normalize(d.xz + vec2(1e-5, 0.0));
      float g = max(dot(w, vec2(-0.2185, 0.9758)), 0.0);
      float g2 = g * g;
      vec3 zenit = vec3(0.016, 0.03, 0.115);
      vec3 mitte = vec3(0.085, 0.085, 0.27);
      vec3 kalt = vec3(0.21, 0.17, 0.40);
      vec3 rosa = vec3(0.70, 0.25, 0.33);
      vec3 glut = vec3(1.45, 0.60, 0.17);
      vec3 hor = mix(kalt, mix(rosa, glut, g2 * g2), g2);
      vec3 c = mix(mitte, zenit, smoothstep(0.0, 0.7, h));
      return mix(c, hor, pow(1.0 - h, 5.0));
    }
    vec3 belichte(vec3 c) {
      c = 1.0 - exp(-c * 2.1);
      return pow(c, vec3(0.4545));
    }`;

  // Alles, was im Garten steht, und der Junge: Ort, Richtung der Fläche,
  // Farbe und Art. Die Teile der Figur bringen ihre eigene Lage mit (uModell),
  // der Garten steht schon, wo er steht. uUmriss schiebt die Flächen nach
  // aussen – so entsteht der dunkle Rand um die Figur.
  const WELT_VS = `#version 300 es
    layout(location = 0) in vec3 aOrt;
    layout(location = 1) in vec3 aRicht;
    layout(location = 2) in vec4 aFarbe;   // Farbe, Art der Fläche
    uniform mat4 uPV;
    uniform mat4 uModell;
    uniform vec3 uKam;
    uniform float uUmriss;
    out vec3 vRel;
    out vec3 vWelt;
    out vec3 vRicht;
    out vec3 vFarbe;
    out float vArt;
    void main() {
      vec3 w = (uModell * vec4(aOrt, 1.0)).xyz;
      vec3 n = mat3(uModell) * aRicht;
      w += n * uUmriss;
      vWelt = w;
      vRel = w - uKam;
      vRicht = n;
      vFarbe = aFarbe.rgb;
      vArt = aFarbe.a;
      gl_Position = uPV * vec4(vRel, 1.0);
    }`;

  // Die Arten: 0 matt (Stoff, Holz, Eisen), 1 Laub (hohe Hecke, Kugeln,
  // Rosenlaub), 2 Kies, 3 leuchtet, 4 Wasser, 5 Rasen, 6 Blüten, 7 Stein,
  // 8 feines Laub (Buchs). Dazu 16: löst sich dicht vor der Kamera auf (der
  // Rosenbogen – sonst verdeckte er den, der eben darunter durch ist).
  const WELT_FS = `#version 300 es
    precision highp float;
    in vec3 vRel;
    in vec3 vWelt;
    in vec3 vRicht;
    in vec3 vFarbe;
    in float vArt;
    out vec4 aus;
    uniform sampler2D uRausch;
    uniform sampler2D uLaub;
    uniform float uZeit;
    uniform vec4 uLampe[4];
    uniform float uGeist;
    uniform vec3 uGeistFarbe;
    uniform float uFigur;
    uniform float uUmriss;
    uniform float uFein;
    ${GEMEINSAM}
    // Das Laub (laubBild): von oben oder von der Seite gelesen, je nachdem,
    // wohin die Fläche schaut. Die Büschel und Blätter neigen die Fläche;
    // blau sagt, wie tief der Punkt in einer Spalte liegt, alpha, wie hell
    // sein Blatt ist.
    vec4 laub(inout vec3 n, vec3 p, float mass, float neig) {
      vec3 an = abs(n);
      bool quer = an.x > an.z;
      vec2 uvS = quer ? p.zy : p.xy;
      vec3 tS = quer ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
      float wO = smoothstep(0.5, 0.85, an.y);
      vec4 a = vec4(0.5, 0.5, 1.0, 0.5);
      vec4 b = a;
      if (wO < 0.999 && (uFein > 0.5 || wO < 0.5)) a = texture(uLaub, uvS * mass);
      if (wO > 0.001 && (uFein > 0.5 || wO >= 0.5)) b = texture(uLaub, p.xz * mass + vec2(0.37, 0.61));
      if (uFein < 0.5) wO = step(0.5, wO);
      vec2 da = a.rg * 2.0 - 1.0;
      vec2 db = b.rg * 2.0 - 1.0;
      vec3 stoss = mix(tS * da.x + vec3(0.0, da.y, 0.0), vec3(db.x, 0.0, db.y), wO);
      n = normalize(n + stoss * neig);
      return mix(a, b, wO);
    }
    void main() {
      vec3 n = normalize(vRicht);
      vec3 blick = normalize(vRel);
      if (uUmriss > 0.0) {
        // Der Umriss: nur, was von der Kamera wegschaut – der Rand hinter der Figur.
        if (dot(n, blick) < 0.0) discard;
        aus = vec4(0.075, 0.055, 0.14, 1.0);
        return;
      }
      if (uGeist > 0.0) {
        // Ein Gegner: eine Figur aus Licht, durchscheinend.
        float rand = pow(1.0 - abs(dot(n, blick)), 2.0);
        float deck = 0.55 * uGeist;
        aus = vec4(uGeistFarbe * (0.45 + 0.95 * rand) * deck, deck * 0.55);
        return;
      }
      float art = floor(vArt + 0.5);
      if (art >= 16.0) {
        art -= 16.0;
        float nah = length(vRel);
        if (nah < 5.3) {
          float korn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (smoothstep(2.9, 5.3, nah) <= korn) discard;
        }
      }
      // Dünne Flächen (Seerosen, Blätter) haben zwei Seiten.
      if (dot(n, blick) > 0.0 && art != 1.0 && art != 8.0) n = -n;
      vec3 alb = vFarbe * vFarbe;
      if (art == 3.0) {
        aus = vec4(belichte(alb * 3.4), 1.0);
        return;
      }
      float ao = 1.0;
      float saum = 0.35 + 0.65 * uFigur;
      float durch = 0.0;
      if (art == 1.0 || art == 8.0) {
        // Laub: Büschel an Büschel, Blatt an Blatt, in den Spalten dunkel.
        vec4 t = laub(n, vWelt, art == 1.0 ? 0.42 : 0.95, 1.05);
        alb *= mix(vec3(0.55, 0.62, 0.72), vec3(1.2, 1.12, 0.78), t.a);
        ao = mix(0.14, 1.0, t.b * t.b);
        saum = 0.9;
        durch = 0.55 * t.b;
      } else if (art == 2.0) {
        vec4 r1 = texture(uRausch, vWelt.xz * 0.55);
        vec4 r2 = texture(uRausch, vWelt.xz * 4.1);
        alb *= 0.8 + 0.22 * r1.b + 0.3 * (r2.r - 0.5);
      } else if (art == 5.0) {
        vec4 r2 = texture(uRausch, vWelt.xz * 2.7);
        vec4 r3 = texture(uRausch, vWelt.xz * 9.0);
        alb *= 0.72 + 0.4 * r2.g + 0.25 * (r3.r - 0.5);
      } else if (art == 7.0) {
        vec2 uv = abs(n.y) > 0.6 ? vWelt.xz : (abs(n.x) > abs(n.z) ? vWelt.zy : vWelt.xy);
        alb *= 0.86 + 0.22 * texture(uRausch, uv * 1.3).r;
      } else if (art == 6.0) {
        durch = 0.8;
      }
      // Das Licht: der Himmel von oben, kühl; die Glut im Norden, warm und
      // weich um die Kante herum; ein Rest von Südosten; die Laternen.
      float oben = n.y * 0.5 + 0.5;
      vec3 licht = mix(vec3(0.03, 0.025, 0.05), vec3(0.085, 0.1, 0.25), oben) * ao;
      float sonne = max(dot(n, GLUT) * 0.55 + 0.45, 0.0);
      licht += vec3(1.0, 0.45, 0.18) * (0.5 * sonne * sonne * sonne) * mix(ao, 1.0, 0.3);
      licht += vec3(0.3, 0.38, 0.66) * (0.12 * max(dot(n, FUELL), 0.0)) * ao;
      vec3 warm = vec3(0.0);
      for (int i = 0; i < 4; i++) {
        vec3 l = uLampe[i].xyz - vRel;
        float d2 = dot(l, l);
        float w = max(dot(n, l) * inversesqrt(d2) * 0.75 + 0.25, 0.0);
        warm += vec3(1.0, 0.6, 0.26) * (uLampe[i].w * w / (1.0 + d2 * 0.09));
      }
      licht += warm * mix(ao, 1.0, 0.4);
      // Der Saum: An den Kanten, die gegen die Glut stehen, fängt sich das
      // Abendlicht – wie bei einem Scherenschnitt vor dem Abendhimmel.
      // Nur, was zur Glut hin schaut: die Kuppen, die Schultern, der Hut.
      float kante = pow(1.0 - max(dot(n, -blick), 0.0), 2.5);
      float gegen = max(dot(normalize(vec3(blick.x, 0.0, blick.z) + vec3(1e-5)), normalize(vec3(GLUT.x, 0.0, GLUT.z))), 0.0);
      float zur = smoothstep(-0.2, 0.7, dot(n, normalize(GLUT + vec3(0.0, 0.45, 0.0))));
      licht += vec3(1.0, 0.56, 0.28) * (kante * zur * saum * (0.3 + 1.0 * gegen * gegen)) * mix(ao, 1.0, 0.5);
      // Durchscheinend: Gegen das Licht leuchten Blätter und Blüten.
      licht += vec3(0.55, 0.62, 0.16) * (durch * 0.35 * pow(max(dot(blick, GLUT), 0.0), 4.0));
      licht += uFigur * vec3(0.16, 0.15, 0.2);
      vec3 c = alb * licht;
      if (art == 4.0) {
        // Wasser: Es spiegelt den Himmel, und der ist heller als der Garten.
        // Kleine Wellen aus zwei Lagen Rauschen, die gegeneinander ziehen.
        vec2 w = vWelt.xz;
        vec4 r1 = texture(uRausch, w * 0.21 + vec2(uZeit * 0.021, uZeit * 0.013));
        vec4 r2 = texture(uRausch, w * 0.47 - vec2(uZeit * 0.017, -uZeit * 0.026));
        vec2 neig = (r1.rg - 0.5) * 0.22 + (r2.gb - 0.5) * 0.14;
        vec3 nn = normalize(vec3(neig.x, 1.0, neig.y));
        vec3 sp = reflect(blick, nn);
        float fres = 0.22 + 0.78 * pow(1.0 - max(dot(-blick, nn), 0.0), 4.0);
        float glanz = smoothstep(0.62, 0.8, r1.b * 0.6 + r2.r * 0.4);
        c = vec3(0.01, 0.04, 0.065) + verlauf(sp) * (fres * 1.7 + glanz * 0.25) + warm * (0.35 + 0.5 * glanz);
      }
      float nebel = 1.0 - exp(-length(vRel) * 0.016);
      vec3 fern = verlauf(normalize(vec3(blick.x, 0.05, blick.z)));
      c = mix(c, fern * 0.42, nebel * 0.85);
      aus = vec4(belichte(c), 1.0);
    }`;

  const HIMMEL_VS = `#version 300 es
    uniform vec3 uRechts;
    uniform vec3 uOben;
    uniform vec3 uVor;
    uniform vec2 uTan;
    out vec3 vRichtung;
    void main() {
      vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0;
      vRichtung = uVor + uRechts * (p.x * uTan.x) + uOben * (p.y * uTan.y);
      gl_Position = vec4(p, 0.99999, 1.0);
    }`;

  const HIMMEL_FS = `#version 300 es
    precision highp float;
    in vec3 vRichtung;
    out vec4 aus;
    uniform sampler2D uRausch;
    uniform float uZeit;
    ${GEMEINSAM}
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    // Ein Turm mit spitzem Dach.
    float turm(vec2 p, float x, float b, float h, float dach) {
      float dx = abs(p.x - x);
      float koerper = step(dx, b) * step(p.y, h);
      float d = step(h, p.y) * step(p.y, h + dach) * step(dx, b * 1.4 * (1.0 - (p.y - h) / dach));
      return max(koerper, d);
    }
    void main() {
      vec3 d = normalize(vRichtung);
      vec3 c = verlauf(d);
      float az = atan(d.x, d.z);
      float g = max(dot(normalize(d.xz + vec2(1e-5, 0.0)), vec2(-0.2185, 0.9758)), 0.0);
      // Wolkenbänder, von unten angeglüht.
      vec2 wuv = vec2(az * 0.5, d.y * 2.6);
      float wolke = texture(uRausch, wuv * vec2(1.0, 2.4) + vec2(uZeit * 0.0015, 0.0)).r * 0.62 + texture(uRausch, wuv * vec2(2.3, 5.2)).g * 0.38;
      float band = smoothstep(0.5, 0.7, wolke) * smoothstep(0.03, 0.12, d.y) * smoothstep(0.62, 0.2, d.y);
      vec3 wf = mix(vec3(0.085, 0.075, 0.2), vec3(1.05, 0.38, 0.22), g * g * smoothstep(0.34, 0.04, d.y));
      c = mix(c, wf, band * 0.8);
      // Sterne.
      if (d.y > 0.04) {
        vec2 q = d.xz / (d.y + 0.5) * 42.0;
        vec2 zelle = floor(q);
        float h1 = hash(zelle);
        if (h1 > 0.93) {
          vec2 m = zelle + 0.5 + (vec2(hash(zelle + 3.1), hash(zelle + 7.7)) - 0.5) * 0.7;
          float r = length(q - m);
          float fl = 0.72 + 0.28 * sin(uZeit * (1.5 + h1 * 9.0) + h1 * 60.0);
          c += vec3(0.9, 0.93, 1.0) * (smoothstep(0.13, 0.0, r) * fl * (1.0 - band) * smoothstep(0.04, 0.3, d.y) * (1.0 - 0.75 * g) * (0.5 + 8.0 * (h1 - 0.93)));
        }
      }
      // Die Mondsichel.
      vec3 mond = normalize(vec3(0.3, 0.335, 0.89));
      float md = distance(d, mond);
      float scheibe = smoothstep(0.036, 0.033, md);
      float weg = smoothstep(0.039, 0.034, distance(d, normalize(mond + vec3(0.017, 0.009, 0.0))));
      c += vec3(1.0, 0.96, 0.84) * (2.2 * scheibe * (1.0 - weg) * (1.0 - band * 0.6));
      c += vec3(0.5, 0.52, 0.75) * (0.14 * exp(-md * 13.0));
      // Baumkronen ringsum, das Schloss im Norden.
      float kamm = 0.012 + 0.02 * texture(uRausch, vec2(az * 0.9, 0.3)).r + 0.075 * pow(texture(uRausch, vec2(az * 2.7, 0.7)).g, 5.0);
      float sil = step(d.y, kamm);
      float fenster = 0.0;
      if (d.z > 0.25) {
        vec2 p = vec2(d.x, d.y) / d.z;
        float s = step(abs(p.x), 0.5) * step(p.y, 0.03 + 0.035 * cos(p.x * 3.14));
        s = max(s, step(abs(p.x), 0.21) * step(p.y, 0.115));
        s = max(s, step(abs(p.x), 0.21) * step(p.y, 0.124) * step(0.5, fract(p.x * 52.0)));
        s = max(s, step(abs(p.x), 0.115) * step(p.y, 0.15));
        s = max(s, step(abs(p.x), 0.115) * step(p.y, 0.15 + 0.045 * (1.0 - abs(p.x) / 0.115)));
        s = max(s, turm(p, -0.225, 0.03, 0.17, 0.075));
        s = max(s, turm(p, 0.225, 0.03, 0.17, 0.075));
        s = max(s, turm(p, 0.0, 0.036, 0.235, 0.1));
        s = max(s, turm(p, -0.115, 0.017, 0.185, 0.055));
        s = max(s, turm(p, 0.115, 0.017, 0.185, 0.055));
        s = max(s, turm(p, 0.3, 0.02, 0.1, 0.05));
        sil = max(sil, s);
        if (s > 0.5 && p.y > 0.05 && p.y < 0.215) {
          vec2 f = vec2(p.x * 62.0 + 0.5, p.y * 66.0);
          vec2 fi = fract(f);
          float an = step(0.6, hash(floor(f) + 11.0));
          fenster = an * step(0.32, fi.x) * step(fi.x, 0.68) * step(0.22, fi.y) * step(fi.y, 0.78);
        }
      }
      vec3 dunkel = mix(vec3(0.014, 0.014, 0.04), verlauf(vec3(d.x, 0.0, d.z)), 0.1 + 0.25 * smoothstep(0.12, 0.0, d.y));
      c = mix(c, dunkel, sil);
      c += vec3(1.5, 0.95, 0.4) * fenster;
      aus = vec4(belichte(c), 1.0);
    }`;

  // Funken: alles, was leuchtet oder stiebt – ein Fleck, zur Kamera gedreht
  // oder flach am Boden. Farbe mit Deckkraft: über null deckt er (Staub,
  // Schatten), unter null leuchtet er (Laterne, Glühwürmchen).
  const FUNKE_VS = `#version 300 es
    layout(location = 0) in vec3 aMitte;
    layout(location = 1) in vec3 aEcke;    // x, y, liegt flach
    layout(location = 2) in float aGross;
    layout(location = 3) in vec4 aFarbe;
    uniform mat4 uPV;
    uniform vec3 uKam;
    uniform vec3 uRechts;
    uniform vec3 uOben;
    out vec2 vEcke;
    out vec4 vFarbe;
    void main() {
      vec3 p = aMitte - uKam;
      if (aEcke.z > 0.5) p += vec3(aEcke.x, 0.0, aEcke.y) * aGross;
      else p += (uRechts * aEcke.x + uOben * aEcke.y) * aGross;
      vEcke = aEcke.xy;
      vFarbe = aFarbe;
      gl_Position = uPV * vec4(p, 1.0);
    }`;

  const FUNKE_FS = `#version 300 es
    precision mediump float;
    in vec2 vEcke;
    in vec4 vFarbe;
    out vec4 aus;
    void main() {
      float a = max(0.0, 1.0 - length(vEcke));
      if (vFarbe.a >= 0.0) {
        float d = smoothstep(0.0, 0.7, a) * vFarbe.a;
        aus = vec4(vFarbe.rgb * d, d);
      } else {
        float d = a * a * (0.35 + 0.65 * a) * -vFarbe.a;
        aus = vec4(vFarbe.rgb * d, 0.0);
      }
    }`;

  const bild = { ok: false, verloren: false, prog: {}, rausch: null, laub: null, leer: null, figur: null, funken: null };

  function programm(name, vs, fs) {
    const baue = (art, quelle) => {
      const s = gl.createShader(art);
      gl.shaderSource(s, quelle);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Heckenläufer, Programm «${name}»: ${gl.getShaderInfoLog(s)}`);
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, baue(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, baue(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Heckenläufer, Programm «${name}»: ${gl.getProgramInfoLog(p)}`);
    const orte = new Map();
    return {
      p,
      ort(u) {
        if (!orte.has(u)) orte.set(u, gl.getUniformLocation(p, u));
        return orte.get(u);
      },
    };
  }

  // Ein Speicher für Ecken: teile sagt, wie viele Zahlen jede Angabe hat.
  function puffer(teile, ecken, art, daten = null) {
    const breite = teile.reduce((s, t) => s + t, 0);
    const vao = gl.createVertexArray();
    const p = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, p);
    if (daten) gl.bufferData(gl.ARRAY_BUFFER, daten, art);
    else gl.bufferData(gl.ARRAY_BUFFER, ecken * breite * 4, art);
    let ab = 0;
    teile.forEach((t, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, t, gl.FLOAT, false, breite * 4, ab * 4);
      ab += t;
    });
    gl.bindVertexArray(null);
    return { vao, p, breite, platz: ecken };
  }

  // Ein Bild aus Rauschen, das sich nahtlos wiederholt: für Kies, Rasen,
  // Stein und Wolken.
  function rauschBild() {
    const N = 256;
    let saat = 12345;
    const zahl = () => { saat = (saat * 1664525 + 1013904223) >>> 0; return saat / 4294967296; };
    const lage = (stufen) => {
      const h = new Float32Array(N * N);
      let amp = 0.5;
      for (let o = 0, p = 4; o < stufen; o += 1, p *= 2) {
        const raster = new Float32Array(p * p);
        for (let i = 0; i < p * p; i += 1) raster[i] = zahl();
        for (let y = 0; y < N; y += 1) {
          const fy = (y / N) * p;
          const y0 = Math.floor(fy);
          const ty = fy - y0;
          const sy = ty * ty * (3 - 2 * ty);
          for (let x = 0; x < N; x += 1) {
            const fx = (x / N) * p;
            const x0 = Math.floor(fx);
            const tx = fx - x0;
            const sx = tx * tx * (3 - 2 * tx);
            const a = raster[(y0 % p) * p + (x0 % p)];
            const b = raster[(y0 % p) * p + ((x0 + 1) % p)];
            const c = raster[((y0 + 1) % p) * p + (x0 % p)];
            const d = raster[((y0 + 1) % p) * p + ((x0 + 1) % p)];
            h[y * N + x] += amp * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
          }
        }
        amp *= 0.62;
      }
      let min = Infinity;
      let max = -Infinity;
      for (const w of h) { min = Math.min(min, w); max = Math.max(max, w); }
      for (let i = 0; i < h.length; i += 1) h[i] = (h[i] - min) / (max - min);
      return h;
    };
    const A = lage(5);
    const B = lage(6);
    const C = lage(6);
    const px = new Uint8Array(N * N * 4);
    for (let i = 0; i < N * N; i += 1) {
      px[i * 4] = Math.round(A[i] * 255);
      px[i * 4 + 1] = Math.round(B[i] * 255);
      px[i * 4 + 2] = Math.round(C[i] * 255);
      px[i * 4 + 3] = 255;
    }
    return { N, px };
  }

  // Das Laub als Bild: Büschel an Büschel, jedes eine kleine Kuppe, darauf
  // Blätter, die vom Büschel weg zeigen. Gespeichert wird, wohin jeder Punkt
  // schaut (rot, grün: die Neigung), wie weit oben er liegt (blau: 0 tief in
  // der Spalte, 1 obenauf) und wie hell sein Blatt ist (alpha). Nahtlos, und
  // in der Ferne dank Mipmaps glatt – kein Flimmern, kein Fleckenteppich.
  function laubBild() {
    const N = 512;
    const S = N * N;
    let saat = 90210;
    const zahl = () => { saat = (saat * 1664525 + 1013904223) >>> 0; return saat / 4294967296; };
    const W = (i) => ((i % N) + N) % N;
    // Die Büschel.
    const hoch = new Float32Array(S).fill(-1e9);
    const bx = new Float32Array(S);
    const by = new Float32Array(S);
    const bt = new Float32Array(S);
    const bk = new Float32Array(S);
    const buschel = Math.round(S / 300);
    for (let k = 0; k < buschel; k += 1) {
      const cx = zahl() * N;
      const cy = zahl() * N;
      const r = N * (0.045 + 0.04 * zahl());
      const z0 = zahl() * r * 0.7;
      const id = zahl();
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y += 1) {
        const dy = (y + 0.5 - cy) / r;
        const yi = W(y) * N;
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x += 1) {
          const dx = (x + 0.5 - cx) / r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= 1) continue;
          const t = Math.sqrt(1 - d2);
          const z = z0 + t * r;
          const i = yi + W(x);
          if (z <= hoch[i]) continue;
          hoch[i] = z;
          bx[i] = dx;
          by[i] = dy;
          bt[i] = t;
          bk[i] = id;
        }
      }
    }
    // Die Blätter: auf jedem Büschel viele, vom Büschel weg geneigt.
    const lh = new Float32Array(S).fill(-1e9);
    const lx = new Float32Array(S);
    const ly = new Float32Array(S);
    const lt = new Float32Array(S);
    const lk = new Float32Array(S);
    const blaetter = Math.round(S / 16);
    for (let k = 0; k < blaetter; k += 1) {
      const cx = zahl() * N;
      const cy = zahl() * N;
      const i0 = W(Math.floor(cy)) * N + W(Math.floor(cx));
      const al = Math.hypot(bx[i0], by[i0]);
      const w = (al > 0.2 ? Math.atan2(by[i0], bx[i0]) : zahl() * 6.283) + (zahl() - 0.5) * 1.3;
      const ca = Math.cos(w);
      const sa = Math.sin(w);
      const ra = N * (0.014 + 0.008 * zahl());
      const rb = ra * (0.42 + 0.12 * zahl());
      const z0 = hoch[i0] + zahl() * ra * 1.5;
      const id = zahl();
      const R = Math.ceil(ra) + 1;
      const x0 = Math.floor(cx);
      const y0 = Math.floor(cy);
      for (let y = y0 - R; y <= y0 + R; y += 1) {
        const py = y + 0.5 - cy;
        const yi = W(y) * N;
        for (let x = x0 - R; x <= x0 + R; x += 1) {
          const px = x + 0.5 - cx;
          const a = (px * ca + py * sa) / ra;
          const b = (-px * sa + py * ca) / rb;
          // Spitz zulaufend: zur Spitze hin schmaler.
          const d2 = a * a + b * b * (1 + 0.7 * Math.max(0, a));
          if (d2 >= 1) continue;
          const t = Math.sqrt(1 - d2);
          const z = z0 + t * rb;
          const i = yi + W(x);
          if (z <= lh[i]) continue;
          lh[i] = z;
          const na = a * 0.45;
          const nb = b * 0.9;
          lx[i] = na * ca - nb * sa;
          ly[i] = na * sa + nb * ca;
          lt[i] = t;
          lk[i] = id;
        }
      }
    }
    const px = new Uint8Array(S * 4);
    for (let i = 0; i < S; i += 1) {
      const nx = bx[i] * 0.7 + lx[i] * 0.6;
      const ny = by[i] * 0.7 + ly[i] * 0.6;
      const oben = (0.3 + 0.7 * Math.sqrt(bt[i])) * (0.35 + 0.65 * Math.sqrt(lt[i]));
      px[i * 4] = clamp(Math.round((nx * 0.5 + 0.5) * 255), 0, 255);
      px[i * 4 + 1] = clamp(Math.round((ny * 0.5 + 0.5) * 255), 0, 255);
      px[i * 4 + 2] = clamp(Math.round(oben * 255), 0, 255);
      px[i * 4 + 3] = clamp(Math.round((0.4 * bk[i] + 0.6 * lk[i]) * 255), 0, 255);
    }
    return { N, px };
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: die Netze
  // ---------------------------------------------------------------------------
  // Jede Ecke trägt ihren Ort, die Richtung ihrer Fläche (darum ist das Licht
  // weich), ihre Farbe und ihre Art. Gebaut wird im Mass eines Wegstücks: u
  // den Weg entlang, w quer nach rechts, y hoch. Die Teile der Figur werden
  // in ihrem eigenen Mass gebaut (roh).
  const BREITE = 10;

  function netzBauer() {
    let feld = new Float32Array(BREITE * 16000);
    let n = 0;
    let fr = 1, fg = 1, fb = 1, art = 0;
    let ox = 0, oz = 0, ux = 0, uz = 1, wx = 1, wz = 0;
    let roh = false;
    const platz = (mehr) => {
      if (n + mehr <= feld.length) return;
      const neu = new Float32Array(Math.max(feld.length * 2, n + mehr));
      neu.set(feld.subarray(0, n));
      feld = neu;
    };
    const ecke = (u, y, w, nu, ny, nw, k) => {
      if (roh) {
        feld[n] = u; feld[n + 1] = y; feld[n + 2] = w;
        feld[n + 3] = nu; feld[n + 4] = ny; feld[n + 5] = nw;
      } else {
        feld[n] = ox + ux * u + wx * w; feld[n + 1] = y; feld[n + 2] = oz + uz * u + wz * w;
        feld[n + 3] = ux * nu + wx * nw; feld[n + 4] = ny; feld[n + 5] = uz * nu + wz * nw;
      }
      feld[n + 6] = fr * k; feld[n + 7] = fg * k; feld[n + 8] = fb * k; feld[n + 9] = art;
      n += BREITE;
    };
    // Ein Gitter aus (nU + 1) × (nV + 1) Punkten; f(i, j, pt) setzt Ort,
    // Richtung und Helligkeit (k) jedes Punkts.
    let gp = new Float32Array(7 * 1024);
    const pt = { u: 0, y: 0, w: 0, nu: 0, ny: 1, nw: 0, k: 1 };
    const gitter = (nU, nV, f) => {
      const zahl = (nU + 1) * (nV + 1);
      if (gp.length < zahl * 7) gp = new Float32Array(zahl * 14);
      for (let i = 0; i <= nU; i += 1) {
        for (let j = 0; j <= nV; j += 1) {
          pt.k = 1;
          f(i, j, pt);
          const o = (i * (nV + 1) + j) * 7;
          gp[o] = pt.u; gp[o + 1] = pt.y; gp[o + 2] = pt.w;
          gp[o + 3] = pt.nu; gp[o + 4] = pt.ny; gp[o + 5] = pt.nw; gp[o + 6] = pt.k;
        }
      }
      platz(nU * nV * 6 * BREITE);
      const E = (i, j) => { const o = (i * (nV + 1) + j) * 7; ecke(gp[o], gp[o + 1], gp[o + 2], gp[o + 3], gp[o + 4], gp[o + 5], gp[o + 6]); };
      for (let i = 0; i < nU; i += 1) {
        for (let j = 0; j < nV; j += 1) {
          E(i, j); E(i + 1, j); E(i + 1, j + 1);
          E(i, j); E(i + 1, j + 1); E(i, j + 1);
        }
      }
    };
    // Wo ein Punkt des Stücks in der Welt liegt (für die Wellen im Laub).
    const weltX = (u, w) => ox + ux * u + wx * w;
    const weltZ = (u, w) => oz + uz * u + wz * w;
    // Dunkler am Fuss: Dort kommt kein Himmel hin.
    const fuss = (y, h) => 0.42 + 0.58 * glatt(y / Math.max(0.12, Math.min(1.5, h * 0.7)));

    const b = {
      leer() { n = 0; },
      roh(ja) { roh = ja; },
      lage(x, z, d) { ox = x; oz = z; ux = DX[d]; uz = DZ[d]; wx = DZ[d]; wz = -DX[d]; },
      farbe(c, a = 0) { fr = c[0]; fg = c[1]; fb = c[2]; art = a; },
      gitter,
      // Ein flaches Stück Boden; hell(u, w) dunkelt es, wo etwas daneben steht.
      boden(u0, u1, w0, w1, y, nU, nW, hell = null) {
        gitter(nU, nW, (i, j, p) => {
          p.u = lerp(u0, u1, i / nU); p.w = lerp(w0, w1, j / nW); p.y = y;
          p.nu = 0; p.ny = 1; p.nw = 0;
          p.k = hell ? hell(p.u, p.w) : 1;
        });
      },
      // Eine geschnittene Hecke: entlang (u oder w) von a bis b, quer von q0
      // bis q1, h hoch; oben rund (r), die Ränder wellig. kappe0, kappe1:
      // das Ende ist rund statt offen (wo es zu sehen ist).
      wand({ a, b: e, q0, q1, h, r = 0.5, entlang = "u", kappe0 = false, kappe1 = false, wellig = 0.075, schritt = 0.5 }) {
        const l0 = Math.min(a, e);
        const l1 = Math.max(a, e);
        const qa = Math.min(q0, q1);
        const qb = Math.max(q0, q1);
        const m = (qa + qb) / 2;
        const D = (qb - qa) / 2;
        const R = Math.min(r, D, h * 0.6);
        // Das halbe Profil, von der Mitte oben über die Kante hinunter: [ρ, y, nρ, ny].
        const halb = [];
        if (D - R > 0.02) halb.push([0, h, 0, 1]);
        for (let j = 0; j <= 3; j += 1) {
          const t = (j / 3) * Math.PI / 2;
          halb.push([D - R + Math.sin(t) * R, h - R + Math.cos(t) * R, Math.sin(t), Math.cos(t)]);
        }
        const stufen = Math.max(1, Math.round((h - R) / 0.75));
        for (let j = 1; j <= stufen; j += 1) halb.push([D, (h - R) * (1 - j / stufen), 1, 0]);
        const profil = [];
        for (let j = halb.length - 1; j >= 0; j -= 1) profil.push([m - halb[j][0], halb[j][1], -halb[j][2], halb[j][3]]);
        for (let j = 1; j < halb.length; j += 1) profil.push([m + halb[j][0], halb[j][1], halb[j][2], halb[j][3]]);
        const wo = (l, q, y, nq, ny, nl, p) => {
          let pu;
          let pw;
          let nu;
          let nw;
          if (entlang === "u") { pu = l; pw = q; nu = nl; nw = nq; } else { pu = q; pw = l; nu = nq; nw = nl; }
          const amp = wellig * (y > 0.001 ? 0.35 + 0.65 * glatt(y / h) : 0.25);
          const off = amp ? amp * wellen(weltX(pu, pw) * 1.15, y * 1.15, weltZ(pu, pw) * 1.15) : 0;
          p.u = pu + nu * off; p.y = Math.max(0, y + ny * off); p.w = pw + nw * off;
          p.nu = nu; p.ny = ny; p.nw = nw;
          p.k = fuss(y, h);
        };
        const s0 = l0 + (kappe0 ? D : 0);
        const s1 = l1 - (kappe1 ? D : 0);
        if (s1 > s0 + 1e-3) {
          const nL = Math.max(1, Math.ceil((s1 - s0) / schritt));
          gitter(nL, profil.length - 1, (i, j, p) => {
            const [q, y, nq, ny] = profil[j];
            wo(s0 + ((s1 - s0) * i) / nL, q, y, nq, ny, 0, p);
          });
        }
        // Die runden Enden: das halbe Profil, im Halbkreis herum.
        const kappe = (lEnd, richtung) => {
          const seg = 7;
          gitter(seg, halb.length - 1, (i, j, p) => {
            const phi = -Math.PI / 2 + (Math.PI * i) / seg;
            const dl = richtung * Math.cos(phi);
            const dq = Math.sin(phi);
            const [rho, y, nr, ny] = halb[j];
            wo(lEnd + dl * rho, m + dq * rho, y, dq * nr, ny, dl * nr, p);
          });
        };
        if (kappe1) kappe(s1, 1);
        if (kappe0) kappe(s0, -1);
      },
      // Ein Drehkörper um die Senkrechte bei (u, w): profil von unten nach
      // oben, [ρ, y] oder [ρ, y, nρ, ny]; ohne Richtung wird sie aus den
      // Nachbarn gerechnet. sx, sz: quer gestaucht.
      dreh(u, y0, w, profil, seg = 12, sx = 1, sz = 1) {
        const P = profil.map((p, j) => {
          if (p.length >= 4) return p;
          const a = profil[Math.max(0, j - 1)];
          const c = profil[Math.min(profil.length - 1, j + 1)];
          const tr = c[0] - a[0];
          const ty = c[1] - a[1];
          const l = Math.hypot(tr, ty) || 1;
          return [p[0], p[1], ty / l, -tr / l];
        });
        gitter(P.length - 1, seg, (j, i, p) => {
          const phi = (i / seg) * Math.PI * 2;
          const c = Math.cos(phi);
          const s = Math.sin(phi);
          const [rho, y, nr, ny] = P[j];
          p.u = u + c * rho * sx; p.y = y0 + y; p.w = w + s * rho * sz;
          let nu = (c * nr) / sx;
          let nw = (s * nr) / sz;
          const l = Math.hypot(nu, ny, nw) || 1;
          nu /= l;
          p.nu = nu; p.ny = ny / l; p.nw = nw / l;
        });
      },
      kugel(u, y, w, r, seg = 12, ry = r) {
        const prof = [];
        const ringe = Math.max(3, Math.round(seg / 2));
        for (let j = 0; j <= ringe; j += 1) {
          const t = -Math.PI / 2 + (Math.PI * j) / ringe;
          const nr = Math.cos(t) / r;
          const nyy = Math.sin(t) / ry;
          const l = Math.hypot(nr, nyy) || 1;
          prof.push([Math.cos(t) * r, Math.sin(t) * ry, nr / l, nyy / l]);
        }
        b.dreh(u, y, w, prof, seg);
      },
      // Ein Schlauch durch die Punkte des Pfads (Rohr, Girlande, Ranke).
      // ref: eine Richtung quer zum Pfad (für den Rahmen des Querschnitts).
      schlauch(pfad, r, seg = 8, ref = [1, 0, 0]) {
        const rr = typeof r === "function" ? r : () => r;
        gitter(pfad.length - 1, seg, (j, i, p) => {
          const a = pfad[Math.max(0, j - 1)];
          const c = pfad[Math.min(pfad.length - 1, j + 1)];
          let tx = c[0] - a[0];
          let ty = c[1] - a[1];
          let tz = c[2] - a[2];
          const tl = Math.hypot(tx, ty, tz) || 1;
          tx /= tl; ty /= tl; tz /= tl;
          let n1x = ty * ref[2] - tz * ref[1];
          let n1y = tz * ref[0] - tx * ref[2];
          let n1z = tx * ref[1] - ty * ref[0];
          const nl = Math.hypot(n1x, n1y, n1z) || 1;
          n1x /= nl; n1y /= nl; n1z /= nl;
          const n2x = n1y * tz - n1z * ty;
          const n2y = n1z * tx - n1x * tz;
          const n2z = n1x * ty - n1y * tx;
          const phi = (i / seg) * Math.PI * 2;
          const cc = Math.cos(phi);
          const ss = Math.sin(phi);
          const nu = cc * n1x + ss * n2x;
          const ny = cc * n1y + ss * n2y;
          const nw = cc * n1z + ss * n2z;
          const rad = rr(j);
          const q = pfad[j];
          p.u = q[0] + nu * rad; p.y = q[1] + ny * rad; p.w = q[2] + nw * rad;
          p.nu = nu; p.ny = ny; p.nw = nw;
        });
      },
      // Eine flache Scheibe, nach oben gewandt (Seerosen, Kerzen).
      scheibe(u, y, w, r, seg = 10, kerbe = 0) {
        gitter(1, seg, (j, i, p) => {
          const phi = (i / seg) * Math.PI * 2 + kerbe;
          const rho = j * r * (kerbe && i === 0 ? 0.1 : 1);
          p.u = u + Math.cos(phi) * rho; p.y = y; p.w = w + Math.sin(phi) * rho;
          p.nu = 0; p.ny = 1; p.nw = 0;
        });
      },
      daten: () => feld.subarray(0, n),
      ecken: () => n / BREITE,
    };
    return b;
  }

  const bauer = netzBauer();

  // Die Farben (im Programm quadriert).
  const HECKE = [0.28, 0.5, 0.32];
  const HECKE_KUGEL = [0.38, 0.6, 0.34];
  const BUCHS = [0.44, 0.63, 0.31];
  const BUCHS_HELL = [0.56, 0.74, 0.34];
  const ROSENLAUB = [0.27, 0.47, 0.27];
  const KIES = [0.74, 0.67, 0.56];
  const RASEN = [0.4, 0.6, 0.3];
  const STEIN = [0.88, 0.83, 0.76];
  const EISEN = [0.17, 0.2, 0.2];
  const LICHT = [1.0, 0.82, 0.48];
  const KERZE = [1.0, 0.66, 0.34];
  const WASSER = [0.2, 0.4, 0.5];
  const SEEROSE = [0.34, 0.56, 0.3];
  const BLUETEN = [[1.0, 0.97, 0.9], [1.0, 0.6, 0.72], [1.0, 0.88, 0.42], [0.95, 0.3, 0.4]];

  // Ein Wegstück als Netz: Kies, Hecken zu beiden Seiten, an seinem Ende das
  // Parterre der Ecke, und was auf dem Weg steht. Die Ecke selbst (der Kies
  // dort, die Hecke geradeaus) gehört zum nächsten Stück.
  function stueckBauen(nr) {
    weltBis(nr + 1);
    const st = welt.st[nr];
    const B = bauer;
    B.leer();
    B.roh(false);
    B.lage(st.x, st.z, st.d);
    const L = st.L;
    const k = st.kurve;
    const kv = st.vorK;
    const lichter = [];
    const zuWelt = (u, y, w) => [st.x + DX[st.d] * u + DZ[st.d] * w, y, st.z + DZ[st.d] * u - DX[st.d] * w];
    const leuchte = (u, y, w, gross, art) => { const p = zuWelt(u, y, w); lichter.push({ x: p[0], y: p[1], z: p[2], gross, art, n: lichter.length }); };
    const uA = kv ? -HB : -16;
    const h0 = L - HB - HOF;
    const h1 = L - HB;
    // Wo zu beiden Seiten hohe Hecke steht.
    const seiteVon = (sd) => (kv === 0 ? uA : kv === sd ? HB + HOF : -HB - WAND);
    const seiteBis = (sd) => (k === sd ? h0 : L + HB);

    // Der Kiesweg: dunkler an den Hecken und um die Hindernisse.
    B.farbe(KIES, 2);
    const hell = (u, w) => {
      let kk = 1;
      for (const sd of [-1, 1]) {
        if (u < seiteVon(sd) - 0.3 || u > seiteBis(sd) + 0.3) continue;
        kk *= 0.5 + 0.5 * glatt((HB - sd * w) / 0.95);
      }
      for (const o of st.hind) {
        const ab = Math.abs(u - o.u) - o.halb;
        if (o.art === "hecke") kk *= 0.55 + 0.45 * glatt(ab / 0.5);
        else if (o.art === "becken") kk *= 0.7 + 0.3 * glatt(ab / 0.35);
      }
      return kk;
    };
    const nU = Math.max(2, Math.ceil((L - HB - uA) / 0.5));
    B.boden(uA, L - HB, -HB, HB, 0, nU, 8, hell);

    for (const sd of [-1, 1]) {
      const a = seiteVon(sd);
      const b = seiteBis(sd);
      B.farbe(HECKE, 1);
      B.wand({ a, b, q0: sd * HB, q1: sd * (HB + WAND), h: HOCH, r: 0.6, entlang: "u", kappe0: kv === sd, kappe1: k === sd });
      // Randsteine.
      B.farbe(STEIN, 7);
      B.wand({ a: Math.max(a, uA), b: Math.min(b, L - HB), q0: sd * (HB - 0.15), q1: sd * HB, h: 0.07, r: 0.05, wellig: 0, schritt: 4 });
      // Pfeiler aus Laub, darauf eine Kugel: Sie zählen die Meter mit.
      const lang = b - a;
      const n = Math.floor(lang / 6.5);
      for (let j = 0; j < n; j += 1) {
        const u = a + ((j + 0.5) * lang) / n;
        B.farbe(HECKE, 1);
        B.wand({ a: u - 0.5, b: u + 0.5, q0: sd * (HB - 0.2), q1: sd * (HB + 0.45), h: HOCH + 0.15, r: 0.3, kappe0: true, kappe1: true, schritt: 0.6 });
        B.farbe(HECKE_KUGEL, 1);
        B.kugel(u, HOCH + 0.15 + 0.36, sd * (HB + 0.12), 0.42, 14);
      }
    }
    if (!kv) {
      B.farbe(HECKE, 1);
      B.wand({ a: -HB - WAND, b: HB + WAND, q0: uA - WAND, q1: uA, h: HOCH, r: 0.6, entlang: "w" });
    }

    // Das Parterre in der Ecke: Rasen, niedrig eingefasst, dahinter hohe
    // Hecken; am Weg die Laterne, ab der das Abbiegen gilt.
    B.farbe(RASEN, 5);
    B.boden(h0, h1, k * HB, k * (HB + HOF), 0.01, 8, 8, (u, w) => {
      const q = Math.abs(w) - HB;
      return (0.55 + 0.45 * glatt((HOF - q) / 1.1)) * (0.6 + 0.4 * glatt((u - h0) / 1.1));
    });
    B.farbe(HECKE, 1);
    B.wand({ a: h0 - WAND, b: h1 + WAND * 0.5, q0: k * (HB + HOF), q1: k * (HB + HOF + WAND), h: HOCH, r: 0.6 });
    B.wand({ a: k * (HB + WAND * 0.5), b: k * (HB + HOF + 0.2), q0: h0 - WAND, q1: h0, h: HOCH, r: 0.6, entlang: "w" });
    B.farbe(BUCHS, 8);
    B.wand({ a: h0, b: h1, q0: k * HB, q1: k * (HB + 0.5), h: 0.62, r: 0.24, wellig: 0.035, schritt: 0.4 });
    B.wand({ a: k * (HB + 0.5), b: k * (HB + HOF), q0: h1 - 0.5, q1: h1, h: 0.62, r: 0.24, entlang: "w", wellig: 0.035, schritt: 0.4 });
    {
      // Die Laterne: gusseisern, mit warmem Licht – genau dort, wo das
      // Fenster der Ecke aufgeht.
      const u = L - FENSTER;
      const w = k * (HB + 0.25);
      B.farbe(STEIN, 7);
      B.dreh(u, 0, w, [[0.2, 0], [0.2, 0.18], [0.16, 0.24], [0.09, 0.3], [0, 0.3]], 10);
      B.farbe(EISEN, 0);
      B.dreh(u, 0.28, w, [[0.06, 0], [0.045, 0.3], [0.04, 1.9], [0.07, 2.02], [0.13, 2.08], [0.13, 2.12], [0, 2.12]], 10);
      B.farbe(LICHT, 3);
      B.dreh(u, 2.4, w, [[0.11, 0], [0.135, 0.1], [0.14, 0.24], [0.12, 0.34], [0, 0.34]], 10);
      B.farbe(EISEN, 0);
      B.dreh(u, 2.7, w, [[0.0, 0], [0.2, 0.02], [0.18, 0.06], [0.06, 0.24], [0.035, 0.3], [0.05, 0.34], [0, 0.4]], 10);
      leuchte(u, 2.57, w, 1.8, "laterne");
      st.lampe = zuWelt(u, 2.57, w);
    }
    {
      // Das Schmuckstück in der Mitte, jedes Mal ein anderes.
      const u = h0 + HOF * 0.66;
      const w = k * (HB + HOF * 0.56);
      const was = Math.floor(hash01(nr * 7.31 + 2.7) * 4);
      if (was === 0) {
        // Ein Kegel aus Eibe.
        B.farbe(HECKE_KUGEL, 1);
        B.dreh(u, 0, w, [[0.0, 0], [0.75, 0.1, 0.9, 0.3], [0.62, 0.8], [0.4, 1.6], [0.18, 2.3], [0.0, 2.65, 0, 1]], 14);
      } else if (was === 1) {
        // Eine Steinvase mit Blumen.
        B.farbe(STEIN, 7);
        B.dreh(u, 0, w, [[0.34, 0], [0.34, 0.14], [0.14, 0.22], [0.12, 0.5], [0.22, 0.62], [0.4, 0.86], [0.44, 0.94], [0.36, 0.96], [0, 0.9]], 14);
        B.farbe(BLUETEN[1 + (nr % 3)], 6);
        for (let j = 0; j < 7; j += 1) {
          const ww = (j / 7) * Math.PI * 2;
          B.kugel(u + Math.cos(ww) * 0.22, 1.02 + 0.06 * (j % 2), w + Math.sin(ww) * 0.22, 0.13, 8);
        }
        B.kugel(u, 1.14, w, 0.15, 8);
      } else if (was === 2) {
        // Drei Kugeln übereinander.
        B.farbe(HECKE_KUGEL, 1);
        B.kugel(u, 0.66, w, 0.72, 14);
        B.kugel(u, 1.62, w, 0.5, 12);
        B.kugel(u, 2.3, w, 0.32, 10);
      } else {
        // Eine Sonnenuhr auf einer Säule.
        B.farbe(STEIN, 7);
        B.dreh(u, 0, w, [[0.36, 0], [0.36, 0.12], [0.2, 0.2], [0.15, 0.9], [0.32, 1.0], [0.32, 1.08], [0, 1.08]], 14);
        B.farbe(EISEN, 0);
        B.schlauch([[u - 0.2, 1.08, w], [u + 0.15, 1.3, w]], 0.025, 6, [0, 0, 1]);
      }
      // Blumen im Rasen.
      for (let j = 0; j < 14; j += 1) {
        const bu = h0 + 0.7 + hash01(nr * 3.7 + j * 1.31) * (HOF - 1.4);
        const bw = k * (HB + 0.95 + hash01(nr * 5.3 + j * 2.17) * (HOF - 1.4));
        if (Math.hypot(bu - u, bw - w) < 1.0) continue;
        B.farbe(BLUETEN[(j + nr) % 4], 6);
        B.kugel(bu, 0.1, bw, 0.075 + 0.035 * hash01(j * 9.1 + nr), 6);
      }
    }
    // Windlichter am Fuss der Hecke geradeaus: Hier ist der Gang zu Ende.
    for (const w of [-0.95, 0, 0.95]) {
      const u = L + HB - 0.25;
      B.farbe(EISEN, 0);
      B.dreh(u, 0, w, [[0.09, 0], [0.09, 0.04], [0, 0.04]], 8);
      B.farbe(KERZE, 3);
      B.dreh(u, 0.04, w, [[0.06, 0], [0.065, 0.1], [0.05, 0.15], [0, 0.15]], 8);
      leuchte(u, 0.18, w, 0.6, "kerze");
    }

    st.hind.forEach((o, j) => {
      const u = o.u;
      const h = o.halb;
      if (o.art === "hecke") {
        // Die niedrige Hecke quer über den Weg, hell, obenauf weisse und rosa
        // Blüten, davor zwei Windlichter. Weiter hinten im Garten ist sie tiefer.
        B.farbe(BUCHS_HELL, 8);
        B.wand({ a: -HB + 0.02, b: HB - 0.02, q0: u - h, q1: u + h, h: HECKE_HOCH, r: 0.22, entlang: "w", wellig: 0.03, schritt: 0.32 });
        const reihen = Math.max(1, Math.round((2 * h) / 0.42));
        for (let r = 0; r < reihen; r += 1) {
          const ur = u - h + ((r + 0.5) * 2 * h) / reihen;
          for (let m = 0; m < 9; m += 1) {
            if (hash01(nr * 3.9 + j + r * 7.7 + m * 1.3) < 0.3) continue;
            const w = -HB + 0.3 + (m * (2 * HB - 0.6)) / 8 + (hash01(nr + m * 4.1 + r) - 0.5) * 0.12;
            const v = (hash01(nr * 2.3 + j * 5.1 + m + r * 13.1) - 0.5) * 0.22;
            B.farbe(BLUETEN[(m + r) % 3 === 1 ? 1 : 0], 6);
            B.kugel(ur + v, HECKE_HOCH + 0.005, w, 0.065, 8, 0.05);
          }
        }
        for (const sd of [-1, 1]) {
          const lu = u - h - 0.32;
          const lw = sd * (HB - 0.4);
          B.farbe(EISEN, 0);
          B.dreh(lu, 0, lw, [[0.075, 0], [0.075, 0.03], [0, 0.03]], 8);
          B.farbe(KERZE, 3);
          B.dreh(lu, 0.03, lw, [[0.055, 0], [0.06, 0.08], [0.045, 0.13], [0, 0.13]], 8);
          leuchte(lu, 0.12, lw, 0.55, "kerze");
        }
      } else if (o.art === "becken") {
        // Das Wasserbecken: ein runder Steinrand, darin der Abendhimmel,
        // ein paar Seerosen, an den Ecken Kerzen.
        B.farbe(WASSER, 4);
        B.boden(u - h, u + h, -HB + 0.12, HB - 0.12, 0.05, 1, 1);
        B.farbe(STEIN, 7);
        B.wand({ a: -HB, b: HB, q0: u - h - 0.22, q1: u - h + 0.02, h: 0.17, r: 0.1, entlang: "w", wellig: 0, schritt: 4 });
        B.wand({ a: -HB, b: HB, q0: u + h - 0.02, q1: u + h + 0.22, h: 0.17, r: 0.1, entlang: "w", wellig: 0, schritt: 4 });
        for (const sd of [-1, 1]) B.wand({ a: u - h, b: u + h, q0: sd * (HB - 0.22), q1: sd * HB, h: 0.17, r: 0.1, wellig: 0, schritt: 4 });
        const rosen = Math.max(1, Math.round(h * 1.4));
        for (let m = 0; m < rosen; m += 1) {
          const ru = u - h + 0.4 + hash01(nr * 4.7 + j + m * 3.3) * Math.max(0.1, 2 * h - 0.8);
          const rw = (hash01(nr * 1.9 + j * 2 + m * 5.7) - 0.5) * (2 * HB - 1.0);
          B.farbe(SEEROSE, 5);
          B.scheibe(ru, 0.06, rw, 0.17 + 0.08 * hash01(m + nr), 10, hash01(m * 7 + nr) * 6.28);
          if (m % 2 === 0) { B.farbe(BLUETEN[m % 4 === 0 ? 0 : 1], 6); B.kugel(ru + 0.04, 0.1, rw - 0.03, 0.06, 6, 0.04); }
        }
        for (const sd of [-1, 1]) {
          for (const vh of [-1, 1]) {
            const lu = u + vh * (h + 0.1);
            const lw = sd * (HB - 0.3);
            B.farbe(KERZE, 3);
            B.dreh(lu, 0.17, lw, [[0.045, 0], [0.05, 0.08], [0.035, 0.12], [0, 0.12]], 8);
            leuchte(lu, 0.27, lw, vh < 0 ? 0.5 : 0.4, "kerze");
          }
        }
      } else {
        // Der Rosenbogen: zwei eiserne Pfosten, oben im flachen Bogen, und
        // auf Hüfthöhe eine dicke Rosengirlande von Pfosten zu Pfosten, mit
        // einer Lichterkette darunter – unter ihr wird durchgerutscht. Darüber
        // ist er offen: Man sieht, was dahinter kommt. Weiter hinten wird
        // daraus ein Laubengang: Girlande an Girlande, oben Ranken.
        const OBEN = 1.6;
        const BREIT = HB - 0.14;
        const MITTE = BOGEN_UNTEN + 0.13;
        const ranke = (pfad, dick, rosen, saat) => {
          B.farbe(ROSENLAUB, 1 + 16);
          B.schlauch(pfad, dick, 8);
          for (let m = 0; m < rosen; m += 1) {
            const z1 = hash01(saat + m * 1.77);
            const z2 = hash01(saat * 1.3 + m * 2.91);
            const q = pfad[Math.min(pfad.length - 1, Math.floor(z1 * pfad.length))];
            const w = (z2 - 0.5) * 2;
            B.farbe(BLUETEN[m % 3 === 0 ? 1 : m % 3 === 1 ? 3 : 0], 6 + 16);
            B.kugel(q[0] - dick * 0.6, q[1] + dick * 0.5 * w, q[2] + dick * 0.6 * (1 - Math.abs(w)), dick * (0.55 + 0.25 * z2), 7);
          }
        };
        const bogen = (um, saat) => {
          B.farbe(EISEN, 0 + 16);
          for (const sd of [-1, 1]) B.schlauch([[um, 0, sd * BREIT], [um, OBEN, sd * BREIT]], 0.045, 8);
          const pfad = [];
          for (let m = 0; m <= 16; m += 1) {
            const t = (Math.PI * m) / 16;
            pfad.push([um, OBEN + 0.78 * Math.sin(t), -BREIT * Math.cos(t)]);
          }
          B.schlauch(pfad, 0.04, 8);
          // Ranken an den Pfosten hoch und über den Bogen.
          for (const sd of [-1, 1]) {
            const r = [];
            for (let m = 0; m <= 8; m += 1) r.push([um - 0.03, 0.2 + (m / 8) * (OBEN - 0.1), sd * (BREIT - 0.02) + 0.04 * Math.sin(m * 1.9 + saat)]);
            ranke(r, 0.075, 5, saat + sd * 3.1);
          }
          ranke(pfad.slice(2, 15).map((q, m) => [q[0] - 0.02, q[1] + 0.02 * Math.sin(m * 2.3), q[2]]), 0.07, 6, saat + 7.7);
        };
        const girlande = (um, saat) => {
          const g = [];
          for (let m = 0; m <= 12; m += 1) {
            const w = -BREIT + (2 * BREIT * m) / 12;
            g.push([um, MITTE - 0.05 * Math.sin((Math.PI * m) / 12), w]);
          }
          ranke(g, 0.135, 11, saat);
          // Die Lichterkette darunter.
          for (let m = 0; m < 8; m += 1) {
            const w = -BREIT + 0.25 + (m * (2 * BREIT - 0.5)) / 7;
            const y = MITTE - 0.2 - 0.06 * Math.sin((m / 7) * Math.PI);
            B.farbe(LICHT, 3 + 16);
            B.kugel(um - 0.02, y, w, 0.035, 6);
            leuchte(um - 0.02, y, w, 0.34, "kette");
          }
        };
        const lang = h > 0.5;
        const vorn = lang ? u - h + 0.12 : u;
        bogen(vorn, nr * 3.1 + j);
        girlande(vorn, nr * 5.3 + j);
        if (lang) {
          bogen(u + h - 0.12, nr * 2.7 + j + 1);
          const zahl = Math.max(1, Math.round((2 * h - 0.24) / 0.55));
          for (let m = 1; m <= zahl; m += 1) girlande(u - h + 0.12 + (m * (2 * h - 0.24)) / zahl, nr * 1.9 + m * 4.4 + j);
          // Oben zu beiden Seiten eine Ranke den Gang entlang, unten ein Handlauf.
          for (const sd of [-1, 1]) {
            const r = [];
            const teile2 = Math.max(2, Math.round(h * 3));
            for (let m = 0; m <= teile2; m += 1) r.push([u - h + 0.12 + ((2 * h - 0.24) * m) / teile2, OBEN + 0.35 + 0.05 * Math.sin(m * 1.7 + j), sd * (BREIT - 0.25)]);
            ranke(r, 0.09, teile2 + 2, nr + sd * 9.3 + j);
            B.farbe(EISEN, 0 + 16);
            B.schlauch([[u - h + 0.12, MITTE, sd * BREIT], [u + h - 0.12, MITTE, sd * BREIT]], 0.03, 6, [0, 1, 0]);
          }
        }
      }
    });

    const daten = B.daten();
    const p = puffer([3, 3, 4], 0, gl.STATIC_DRAW, daten);
    st.netz = { vao: p.vao, p: p.p, n: B.ecken(), lichter };
  }

  function stueckWeg(st) {
    if (!st.netz) return;
    if (gl && !bild.verloren) {
      gl.deleteBuffer(st.netz.p);
      gl.deleteVertexArray(st.netz.vao);
    }
    st.netz = null;
  }

  function stueckeWeg() {
    welt.st.forEach(stueckWeg);
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: der Junge
  // ---------------------------------------------------------------------------
  // Die Haltung in 24 Zahlen (Bogenmass, nach vorn positiv; Höhe und
  // Versatz in Metern), paarweise links und rechts:
  //
  //   0, 1    Oberschenkel gegen die Senkrechte
  //   2, 3    Knie, gebeugt
  //   4, 5    Oberarme gegen den Rumpf
  //   6, 7    Ellbogen, gebeugt
  //   8       Neigung des Rumpfs
  //   9       Höhe der Hüfte über dem Boden
  //   10, 11  Sprunggelenk: die Linie Knöchel–Ballen gegen den Unterschenkel
  //           (77° in Ruhe – die Sohle steht dann rechtwinklig zum Bein)
  //   12, 13  Bein nach aussen (negativ: der Fuss kommt unter den Körper)
  //   14, 15  Oberarm nach aussen
  //   16, 17  Unterarm zur Mitte hin
  //   18, 19  Becken: dreht (linke Hüfte vor), kippt (rechte Hüfte hoch)
  //   20, 21  Schultern: drehen (linke vor), kippen (rechte hoch)
  //   22      Becken seitlich (nach rechts)
  //   23      Kopf nickt
  const H_ZAHL = 24;
  const RUHE = 77 * Math.PI / 180;   // Sprunggelenk in Ruhe
  const haltungAus = (werte) => {
    const h = new Float32Array(H_ZAHL);
    h[10] = RUHE;
    h[11] = RUHE;
    Object.entries(werte).forEach(([i, w]) => { h[Number(i)] = w; });
    return h;
  };
  // Stehen, die Haltungen im Sprung (steigend: ein Knie vorn hoch, das andere
  // Bein hinten angewinkelt, die Arme gegengleich; fallend: das vordere Bein
  // greift nach dem Boden, das hintere zieht angewinkelt durch, die Arme
  // halten das Gleichgewicht), Landen, Rutschen und Stürzen. Im Sprung und
  // beim Landen führt das rechte Bein; führt das linke, wird gespiegelt.
  const H_STEH = haltungAus({ 0: 0.05, 1: -0.05, 2: 0.08, 3: 0.08, 4: 0.06, 5: -0.1, 6: 0.3, 7: 0.3, 8: 0.02, 9: 0.89, 14: 0.12, 15: 0.12 });
  const H_AUF = haltungAus({ 0: -0.2, 1: 1.35, 2: 1.85, 3: 1.45, 4: 0.95, 5: -0.75, 6: 1.5, 7: 0.9, 8: 0.32, 9: 0.92, 10: 1.0, 11: 1.15, 12: -0.04, 13: -0.08, 14: 0.2, 15: 0.3, 16: 0.35, 17: 0.1, 18: -0.12, 20: 0.22 });
  const H_AB = haltungAus({ 0: 0.55, 1: 0.75, 2: 1.55, 3: 0.3, 4: 0.55, 5: -0.1, 6: 0.9, 7: 0.7, 8: 0.18, 9: 0.92, 10: 1.2, 11: 1.3, 12: 0.03, 13: -0.02, 14: 0.6, 15: 0.7, 16: 0.1, 17: 0.1, 18: -0.08, 20: 0.12 });
  const H_LANDUNG = haltungAus({ 0: -0.1, 1: 0.85, 2: 1.3, 3: 1.45, 4: 0.6, 5: -0.4, 6: 1.3, 7: 1.0, 8: 0.4, 9: 0.74, 10: 1.2, 11: 1.75, 12: 0.02, 13: -0.02, 14: 0.3, 15: 0.35, 18: -0.08, 20: 0.12 });
  const H_RUTSCH = haltungAus({ 0: 1.45, 1: 2.1, 2: 0.1, 3: 1.9, 4: -1.1, 5: 0.95, 6: 0.15, 7: 0.6, 8: -0.95, 9: 0.26, 10: 1.1, 11: 1.2, 14: 0.3 });
  const H_PRALL = haltungAus({ 0: 1.0, 1: 0.35, 2: 0.7, 3: 0.45, 4: -2.45, 5: -2.85, 6: 0.4, 7: 0.3, 8: -0.15, 9: 0.55, 14: 0.4, 15: 0.4 });
  const H_STOLPER = haltungAus({ 0: -0.5, 1: 0.3, 2: 0.5, 3: 1.0, 4: 2.75, 5: 3.1, 6: 0.3, 7: 0.2, 8: 0.25, 9: 0.45, 14: 0.3, 15: 0.3 });
  const haltung = new Float32Array(H_ZAHL);
  const haltungGeist = new Float32Array(H_ZAHL);
  const gespiegelt = new Float32Array(H_ZAHL);

  // Links und rechts getauscht – was zur Seite geht, kehrt um.
  function spiegeln(h, aus) {
    for (let i = 0; i < 18; i += 2) { aus[i] = h[i + 1]; aus[i + 1] = h[i]; }
    aus[8] = h[8];
    aus[9] = h[9];
    for (let i = 18; i < 23; i += 1) aus[i] = -h[i];
    aus[23] = h[23];
    return aus;
  }

  // Der Laufzyklus aus echten Bewegungsaufnahmen. Vorlage sind zehn Zyklen
  // eines Läufers aus der CMU-Datenbank (mocap.cs.cmu.edu, Subject 9, 3,5 m/s):
  // je Gelenk über die Phase gemittelt, links und rechts zusammengelegt. Zum
  // Sprint verzogen – zeitlich (kürzerer Bodenkontakt, das Bein schwingt
  // früher durch) und in den Werten – nach den Mittelwerten von 79 Sprintern
  // bei 9,9 m/s (Miyashiro et al. 2019): Oberschenkel beim Aufsetzen 33° vor,
  // beim Abheben 29° hinter der Senkrechten, vorn bis 70° hoch, das Knie im
  // Schwung bis 148° gebeugt (die Ferse fast am Gesäss). Das Standbein ist
  // so gestellt, dass der Fuss am Boden stehen bleibt; die Hüfte federt
  // dabei ein und fliegt dazwischen im Bogen. Arme, Schultern und Becken
  // schwingen gegengleich, im Sprint weiter (die Schulter bis gut 130°, wie
  // bei Mann gemessen), die Ellbogen um 90° gebeugt.
  //
  // Je Kanal die Fourier-Koeffizienten [a0, a1, b1, a2, b2, …] über die
  // Phase (0: der linke Fuss setzt auf), in Grad – Hüfte und Seite in Metern
  // –, links; rechts ist dieselbe Kurve eine halbe Phase später. Erste Zeile
  // bei 8,5 m/s, zweite ab LAUF_V2: mehr Kniehub, mehr Neigung, kräftigere Arme.
  const LAUF = {
    th: [[19.4, 13.6, -43.4, .9, 2.6, 2.4, 5.1, -1.5, 2.6, -1.3, .7, -.8, -.3, -.3, -.2], [20.2, 8.9, -48, 0, 2.1, 6.9, 2.3, .3, 2.4, -.3, 2.2, -1.1, .6, -.6, 0]],
    kn: [[75.1, -45.1, -35.9, 5.7, 13.6, .5, 8.8, -3, 4.5, -2, .6, -.4, -.1, .1, .5], [77.4, -51.9, -25.9, 8.4, 9.9, 3.8, 4, -.7, 6.2, -1.8, 2.9, -2, .8, -.9, -.1]],
    sp: [[63.5, 15.6, -3.8, 2.6, 11.1, -4.8, 8.8, -7.4, 2.4, -4.4, -2.5, .1, -2.4, 1.2, .9, -.7, 2.2], [62, 12.5, -8.4, 5.1, 7.8, .8, 8.9, -4.5, 6.9, -6.8, 2.7, -5.3, -1.4, -1.7, -2.3, .6, -.8]],
    fr: [[-3.5, .1, -3.1, -1.3, -.7, .2, -1.2], [-3.5, 0, -3.2, -1.3, -.3, -.1, -1.2]],
    arm: [[1.1, -17, 54.4, -5.4, 7.4, -2.3, 2.6, -1.2, -.8], [4, .2, 65.5, -.2, 10.6, .8, 3.9, -1.4, 1]],
    ell: [[90.3, -5.4, 21.6, -4.2, -8.8, .4, 1.3, -.6, -.6], [88, 1.6, 25.4, -9.7, -5.5, 1.5, .5, -.9, .4]],
    qu: [[13.6, -8.2, 10.1, .6, -.5, -.6, 2.9], [14.1, -5, 12.6, .2, -.8, 2, 2.3]],
    ab: [[9.4, -2, .9, .1, -.2], [9.4, -1.6, 1.4, 0, -.2]],
    py: [[.907, 0, 0, .007, -.032, 0, 0, -.001, .002, 0, 0, 0, -.002, 0, 0, .001, .001], [.903, 0, 0, .001, -.03, 0, 0, .004, -.001, 0, 0, 0, 0, 0, 0, .001, -.001]],
    neig: [[11, 0, 0, -.8, 1.1, 0, 0, -.3, -.2], [15, 0, 0, 0, 1.3, 0, 0, -.3, .2]],
    bGier: [[0, -2.9, -1.1, 0, 0, -.1, -1.3], [0, -2.7, -.6, 0, 0, -.8, -1.2]],
    bRoll: [[0, 2.1, -5.6, 0, 0, .5, -1.4], [0, 1.8, -5.9, 0, 0, .4, -1.3]],
    sGier: [[0, -10.9, 7.7, 0, 0, .7, -1.2], [0, -8.5, 11.2, 0, 0, -.6, -1.3]],
    sRoll: [[0, 2.2, 1.5, 0, 0, -.1, .1], [0, 2.6, .8, 0, 0, 0, .1]],
    seite: [[0, .013, -.014, 0, 0, -.002, -.004], [0, .011, -.016, 0, 0, -.001, -.003]],
    kopf: [[0, 0, 0, -.8, -.6, 0, 0, .3, .4], [0, 0, 0, -.9, 0, 0, 0, .5, -.2]],
  };
  const LAUF_V2 = 14;
  const LAUF_METER = new Set(["py", "seite"]);
  const LAUF_K = 9;
  const lauf = {};
  Object.entries(LAUF).forEach(([name, paar]) => {
    const f = LAUF_METER.has(name) ? 1 : Math.PI / 180;
    lauf[name] = paar.map((c) => Float64Array.from(c, (x) => x * f));
  });
  const basisC = new Float64Array(LAUF_K);
  const basisS = new Float64Array(LAUF_K);

  function reihe(c, gegen) {
    let s = c[0];
    for (let k = 1, j = 1; j < c.length; k += 1, j += 2) {
      const z = c[j] * basisC[k] + c[j + 1] * basisS[k];
      s += gegen && (k & 1) ? -z : z;
    }
    return s;
  }

  function kanal(name, w, gegen = false) {
    const paar = lauf[name];
    const x = reihe(paar[0], gegen);
    return x + (reihe(paar[1], gegen) - x) * w;
  }

  const PAARIG = ["th", 0, "kn", 2, "arm", 4, "ell", 6, "sp", 10, "fr", 12, "ab", 14, "qu", 16];

  // Die Haltung im Lauf: phi ist der Laufschritt (Bogenmass, ein Zyklus 2π).
  function haltungLauf(phi, v, aus) {
    const c1 = Math.cos(phi);
    const s1 = Math.sin(phi);
    basisC[0] = 1;
    basisS[0] = 0;
    for (let k = 1; k < LAUF_K; k += 1) {
      basisC[k] = basisC[k - 1] * c1 - basisS[k - 1] * s1;
      basisS[k] = basisS[k - 1] * c1 + basisC[k - 1] * s1;
    }
    const w = glatt((v - V0) / (LAUF_V2 - V0));
    // Was es links und rechts gibt: die rechte Seite ist eine halbe Phase weiter.
    for (let j = 0; j < PAARIG.length; j += 2) {
      aus[PAARIG[j + 1]] = kanal(PAARIG[j], w);
      aus[PAARIG[j + 1] + 1] = kanal(PAARIG[j], w, true);
    }
    aus[8] = kanal("neig", w);
    aus[9] = kanal("py", w);
    aus[18] = kanal("bGier", w);
    aus[19] = kanal("bRoll", w);
    aus[20] = kanal("sGier", w);
    aus[21] = kanal("sRoll", w);
    aus[22] = kanal("seite", w);
    aus[23] = kanal("kopf", w);
  }

  function mische(aus, ziel, k) {
    if (k <= 0) return;
    for (let i = 0; i < H_ZAHL; i += 1) aus[i] += (ziel[i] - aus[i]) * k;
  }

  const HAUT = [0.95, 0.76, 0.62];
  const HAAR = [0.42, 0.26, 0.15];
  const HEMD = [0.97, 0.95, 0.88];
  const WESTE = [0.86, 0.26, 0.18];
  const HOSE = [0.26, 0.3, 0.5];
  const STIEFEL = [0.4, 0.25, 0.15];
  const STROH = [0.98, 0.84, 0.5];
  const BAND = [0.7, 0.16, 0.14];

  // Die Teile der Figur, jedes einmal gebaut, in seinem eigenen Mass: Es
  // hängt von seinem Gelenk (0, 0, 0) nach unten (-y); x zeigt nach rechts,
  // z nach vorn. Runde Kapseln und Kugeln mit weichen Flächen – kein Klotz.
  const TEIL = {};

  function kapselProfil(len, r0, r1, ringe = 4) {
    const p = [];
    for (let j = 0; j <= ringe; j += 1) {
      const t = -Math.PI / 2 + (j / ringe) * (Math.PI / 2);
      p.push([Math.cos(t) * r1, -len + Math.sin(t) * r1, Math.cos(t), Math.sin(t)]);
    }
    for (let j = 0; j <= ringe; j += 1) {
      const t = (j / ringe) * (Math.PI / 2);
      p.push([Math.cos(t) * r0, Math.sin(t) * r0, Math.cos(t), Math.sin(t)]);
    }
    return p;
  }

  function teileBauen() {
    const B = netzBauer();
    B.roh(true);
    const teil = (name, bau) => {
      const start = B.ecken();
      bau();
      TEIL[name] = { start, zahl: B.ecken() - start };
    };
    const kapsel = (name, farbe, len, r0, r1, sx = 1, sz = 1, seg = 12) => teil(name, () => {
      B.farbe(farbe, 0);
      B.dreh(0, 0, 0, kapselProfil(len, r0, r1), seg, sx, sz);
    });
    kapsel("schenkel", HOSE, 0.45, 0.09, 0.07);
    kapsel("schienbein", HOSE, 0.45, 0.07, 0.055);
    kapsel("stiefel", STIEFEL, 0.2, 0.066, 0.062);
    kapsel("fuss", STIEFEL, 0.15, 0.058, 0.05, 1.05, 0.85);
    kapsel("huefte", HOSE, 0.12, 0.105, 0.11, 1.5, 1.1, 14);
    kapsel("rumpf", WESTE, 0.32, 0.11, 0.1, 1.55, 1.08, 16);
    kapsel("schultern", HEMD, 0.36, 0.068, 0.068, 1, 1, 10);
    kapsel("oberarm", HEMD, 0.27, 0.058, 0.05);
    kapsel("unterarm", HEMD, 0.25, 0.05, 0.042);
    kapsel("hals", HAUT, 0.1, 0.048, 0.05, 1, 1, 10);
    teil("hand", () => { B.farbe(HAUT, 0); B.kugel(0, 0, 0, 0.048, 10); });
    teil("kopf", () => {
      B.farbe(HAUT, 0);
      B.kugel(0, 0, 0, 0.13, 16, 0.14);
      for (const sd of [-1, 1]) B.kugel(sd * 0.127, -0.01, 0.0, 0.026, 8, 0.04);
      B.farbe(HAAR, 0);
      B.kugel(0, 0.02, -0.04, 0.133, 16, 0.135);
    });
    teil("hut", () => {
      // Der Strohhut: breite Krempe, am Rand leicht aufgebogen, rotes Band.
      B.farbe(STROH, 0);
      B.dreh(0, 0, 0, [[0.11, 0.05], [0.2, 0.045], [0.3, 0.035], [0.335, 0.05], [0.33, 0.066], [0.3, 0.064], [0.17, 0.07], [0.15, 0.08], [0.146, 0.15], [0.14, 0.19], [0.11, 0.205], [0, 0.21]], 22);
      B.farbe(BAND, 0);
      B.dreh(0, 0, 0, [[0.151, 0.072, 1, 0], [0.151, 0.112, 1, 0]], 22);
    });
    return B.daten();
  }

  // Die Lage eines Teils: von Gelenk a nach b, quer dazu x (rechts).
  const mPool = [];
  let mZahl = 0;
  const gestellt = [];

  function stelle(name, a, b, rx, ry, rz) {
    let yx = a[0] - b[0];
    let yy = a[1] - b[1];
    let yz = a[2] - b[2];
    const l = Math.hypot(yx, yy, yz) || 1;
    yx /= l; yy /= l; yz /= l;
    const d = rx * yx + ry * yy + rz * yz;
    let xx = rx - yx * d;
    let xy = ry - yy * d;
    let xz = rz - yz * d;
    const xl = Math.hypot(xx, xy, xz) || 1;
    xx /= xl; xy /= xl; xz /= xl;
    const zx = xy * yz - xz * yy;
    const zy = xz * yx - xx * yz;
    const zz = xx * yy - xy * yx;
    if (!mPool[mZahl]) mPool[mZahl] = new Float32Array(16);
    const m = mPool[mZahl];
    mZahl += 1;
    m[0] = xx; m[1] = xy; m[2] = xz; m[3] = 0;
    m[4] = yx; m[5] = yy; m[6] = yz; m[7] = 0;
    m[8] = zx; m[9] = zy; m[10] = zz; m[11] = 0;
    m[12] = a[0]; m[13] = a[1]; m[14] = a[2]; m[15] = 1;
    gestellt.push({ teil: TEIL[name], m });
  }

  // f: { x, y, z, gier, h (die Haltung), nick, roll, boden, hut }. Die Figur
  // dreht sich um die Hüfte (nick: nach vorn positiv) und legt sich um die
  // Füsse zur Seite (roll: nach links positiv); steht sie am Boden, steht der
  // tiefere Fuss auf ihm. hut: { hoch, nick } – wie der Hut nachschwingt.
  // Gebaut wird von innen nach aussen: das Becken (dreht und kippt), daran
  // die Beine mit Knie, Sprunggelenk und Sohle; der Rumpf (neigt sich, die
  // Schultern drehen gegen das Becken), daran Arme und Kopf. Der Kopf bleibt
  // aufrecht und schaut nach vorn. Füllt gestellt mit Teil und Lage.
  const SOHLE = 13 * Math.PI / 180;     // so weit liegt die Sohle über der Linie Knöchel–Ballen
  const bein = [new Float64Array(13), new Float64Array(13)];

  function figurStellen(f, voll = true) {
    gestellt.length = 0;
    const sg = Math.sin(f.gier);
    const cg = Math.cos(f.gier);
    const cn = Math.cos(f.nick);
    const sn = Math.sin(f.nick);
    const cr = Math.cos(f.roll || 0);
    const sr = Math.sin(f.roll || 0);
    // Rechts, oben, vorn.
    const R = [cg * cr, sr, -sg * cr];
    const U = [-cg * sr, cr, sg * sr];
    const F = [sg, 0, cg];
    const h = f.h;
    const py = h[9];
    const px = h[22];
    // Das Becken: Hüftgelenke 10 cm neben der Mitte, gedreht und gekippt.
    const cbg = Math.cos(h[18]);
    const sbg = Math.sin(h[18]);
    const cbr = Math.cos(h[19]);
    const sbr = Math.sin(h[19]);
    // Die Beine im eigenen Mass (x rechts, y oben, z vorn): Hüfte, Knie,
    // Knöchel, Ferse und Zehe (Mitte ihrer Rundung) – und der tiefste Punkt.
    let tief = Infinity;
    for (let i = 0; i < 2; i += 1) {
      const s = i ? 1 : -1;
      const b = bein[i];
      const hx = px + s * 0.1 * cbg * cbr;
      const hy = py + s * 0.1 * sbr;
      const hz = -s * 0.1 * sbg * cbr;
      const th = h[i];
      const w = th - h[2 + i];
      const sf = s * Math.sin(h[12 + i]);
      const cf = Math.cos(h[12 + i]);
      const kx = hx + 0.45 * sf;
      const ky = hy - 0.45 * cf * Math.cos(th);
      const kz = hz + 0.45 * cf * Math.sin(th);
      const ax = kx + 0.45 * sf;
      const ay = ky - 0.45 * cf * Math.cos(w);
      const az = kz + 0.45 * cf * Math.sin(w);
      // Die Sohle: entlang (0, sy, sz), nach oben (0, sz, -sy).
      const fs = w + h[10 + i] + SOHLE;
      const sy = -Math.cos(fs);
      const sz = Math.sin(fs);
      b[0] = hx; b[1] = hy; b[2] = hz;
      b[3] = kx; b[4] = ky; b[5] = kz;
      b[6] = ax; b[7] = ay; b[8] = az;
      b[9] = ay - 0.05 * sy - 0.01 * sz; b[10] = az - 0.05 * sz + 0.01 * sy;
      b[11] = sy; b[12] = sz;
      const zy = ay + 0.1 * sy - 0.01 * sz;
      tief = Math.min(tief, b[9] - 0.058, zy - 0.05);
    }
    const heb = f.boden ? Math.max(0, -(f.y + tief)) : 0.02;
    const W = (lx, ly, lz) => {
      const dy = ly - py;
      const y2 = py + heb + dy * cn - lz * sn;
      const z2 = lz * cn + dy * sn;
      return [f.x + R[0] * lx + U[0] * y2 + F[0] * z2, f.y + R[1] * lx + U[1] * y2, f.z + R[2] * lx + U[2] * y2 + F[2] * z2];
    };
    // Eine Richtung im eigenen Mass, in der Welt.
    const Wr = (lx, ly, lz) => {
      const y2 = ly * cn - lz * sn;
      const z2 = lz * cn + ly * sn;
      return [R[0] * lx + U[0] * y2 + F[0] * z2, R[1] * lx + U[1] * y2, R[2] * lx + U[2] * y2 + F[2] * z2];
    };
    // Beine.
    for (let i = 0; i < 2; i += 1) {
      const b = bein[i];
      const knie = W(b[3], b[4], b[5]);
      const fuss = W(b[6], b[7], b[8]);
      stelle("schenkel", W(b[0], b[1], b[2]), knie, R[0], R[1], R[2]);
      stelle("schienbein", knie, fuss, R[0], R[1], R[2]);
      stelle("stiefel", W(lerp(b[3], b[6], 0.55), lerp(b[4], b[7], 0.55), lerp(b[5], b[8], 0.55)), fuss, R[0], R[1], R[2]);
      stelle("fuss", W(b[6], b[9], b[10]), W(b[6], b[9] + 0.15 * b[11], b[10] + 0.15 * b[12]), R[0], R[1], R[2]);
    }
    // Der Rumpf: geneigt (lam), die Schultern gedreht und gekippt. Seine
    // Achsen ex (rechts), ey (oben), ez (vorn) – Rx(lam)·Ry(dreh)·Rz(kipp).
    const t = h[8];
    const cl = Math.cos(t);
    const sl = Math.sin(t);
    const cy = Math.cos(h[20]);
    const sy = Math.sin(h[20]);
    const cz = Math.cos(h[21]);
    const sz = Math.sin(h[21]);
    const ex = [cy * cz, cl * sz + sl * sy * cz, sl * sz - cl * sy * cz];
    const ey = [-cy * sz, cl * cz - sl * sy * sz, sl * cz + cl * sy * sz];
    const ez = [sy, -sl * cy, cl * cy];
    const im = (a, b, c) => [px + ex[0] * a + ey[0] * b + ez[0] * c, py + ex[1] * a + ey[1] * b + ez[1] * c, ex[2] * a + ey[2] * b + ez[2] * c];
    // Die Hose an der Hüfte dreht mit dem Becken, die Weste halb, die Schultern ganz.
    const quer = Wr(cbg * cbr, sbr, -sbg * cbr);
    const halb = Wr(cbg * cbr + ex[0], sbr + ex[1], -sbg * cbr + ex[2]);
    const oben = Wr(ey[0], ey[1], ey[2]);
    const p1 = im(0, 0.1, 0);
    const p2 = im(0, 0.43, 0);
    const p3 = im(0, 0.11, 0);
    stelle("huefte", W(p1[0], p1[1], p1[2]), W(px, py - 0.02, 0), quer[0], quer[1], quer[2]);
    stelle("rumpf", W(p2[0], p2[1], p2[2]), W(p3[0], p3[1], p3[2]), halb[0], halb[1], halb[2]);
    const sa = im(0.18, 0.425, 0);
    const sb = im(-0.18, 0.425, 0);
    stelle("schultern", W(sa[0], sa[1], sa[2]), W(sb[0], sb[1], sb[2]), oben[0], oben[1], oben[2]);
    // Arme: Oberarm nach vorn (sig) und zur Seite (ab), Unterarm im Ellbogen
    // gebeugt (e) und zur Mitte hin (qu) – alles im Mass des Rumpfs.
    const rechts = Wr(ex[0], ex[1], ex[2]);
    for (let i = 0; i < 2; i += 1) {
      const s = i ? 1 : -1;
      const sig = h[4 + i];
      const ab = h[14 + i];
      const e = sig + h[6 + i];
      const qu = h[16 + i];
      const ua = s * Math.sin(ab);
      const ub = -Math.cos(ab) * Math.cos(sig);
      const uc = Math.cos(ab) * Math.sin(sig);
      const fa = -s * Math.sin(qu);
      const fb = -Math.cos(qu) * Math.cos(e);
      const fc = Math.cos(qu) * Math.sin(e);
      const sch = im(s * 0.2, 0.43, 0);
      const el = im(s * 0.2 + 0.27 * ua, 0.43 + 0.27 * ub, 0.27 * uc);
      const ha = im(s * 0.2 + 0.27 * ua + 0.25 * fa, 0.43 + 0.27 * ub + 0.25 * fb, 0.27 * uc + 0.25 * fc);
      const ell = W(el[0], el[1], el[2]);
      const hand = W(ha[0], ha[1], ha[2]);
      stelle("oberarm", W(sch[0], sch[1], sch[2]), ell, rechts[0], rechts[1], rechts[2]);
      stelle("unterarm", ell, hand, rechts[0], rechts[1], rechts[2]);
      if (voll) stelle("hand", hand, [hand[0] - oben[0], hand[1] - oben[1], hand[2] - oben[2]], R[0], R[1], R[2]);
    }
    // Kopf und Strohhut. Der Kopf neigt sich halb mit, nach hinten nur wenig,
    // und dreht nicht mit den Schultern: Er schaut nach vorn. Der Hut sitzt
    // auf ihm und schwingt ein wenig nach (f.hut).
    const nk = im(0, 0.5, 0);
    const tk = (t > 0 ? t * 0.5 : t * 0.25) + h[23];
    const kopfL = [nk[0], nk[1] + 0.2 * Math.cos(tk), nk[2] + 0.2 * Math.sin(tk)];
    const halsL = im(0, 0.47, 0);
    const kopf = W(kopfL[0], kopfL[1], kopfL[2]);
    const hals = W(halsL[0], halsL[1], halsL[2]);
    stelle("hals", [lerp(hals[0], kopf[0], 0.55), lerp(hals[1], kopf[1], 0.55), lerp(hals[2], kopf[2], 0.55)], hals, R[0], R[1], R[2]);
    stelle("kopf", kopf, hals, R[0], R[1], R[2]);
    const hh = f.hut ? f.hut.hoch : 0;
    const hn = f.hut ? f.hut.nick : 0;
    const dy = halsL[1] - kopfL[1];
    const dz = halsL[2] - kopfL[2];
    const hy = kopfL[1] + hh;
    stelle("hut", W(kopfL[0], hy, kopfL[2]), W(halsL[0], hy + dy * Math.cos(hn) - dz * Math.sin(hn), kopfL[2] + dz * Math.cos(hn) + dy * Math.sin(hn)), R[0], R[1], R[2]);
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: die Kamera
  // ---------------------------------------------------------------------------
  // Sie fährt auf dem Weg hinter ihm her (KAM_HINTEN Meter zurück, in den
  // Ecken in einem weiteren Bogen) und schaut auf einen Punkt ein Stück vor
  // ihm. Vor einer Ecke schwenkt sie schon ein wenig in den nächsten Gang.
  const KAM_HINTEN = 5.2;
  const KAM_HOCH = 2.95;
  const KAM_RUND = 3.6;
  const kam = {
    x: 0, y: KAM_HOCH, z: -KAM_HINTEN, gier: 0, vorhalt: 0, nick: -0.2, neu: true,
    r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1], tanX: 1, tanY: 1,
    pv: new Float32Array(16),
  };
  const L_ORT = { x: 0, z: 0, gier: 0 };
  const K_ORT = { x: 0, z: 0, gier: 0 };

  function kameraStellen(dt) {
    const lf = state.lf;
    if (state.schritt !== "sturz") {
      laeuferOrt(L_ORT);
      // Quer liegt er sonst am unteren Bildrand: ein Stück weiter zurück.
      const quer = clamp((1.15 - view.cssH / Math.max(1, view.cssW)) / 0.6, 0, 1);
      const sK = lf.s - KAM_HINTEN - 0.7 * quer;
      const nrK = stueckBei(sK, lf.st);
      bahnOrt(nrK, sK - welt.st[nrK].s0, K_ORT, KAM_RUND);
      kam.x = K_ORT.x;
      kam.z = K_ORT.z;
      const hoch = KAM_HOCH + 0.2 * lf.y;
      kam.y = kam.neu ? hoch : kam.y + (hoch - kam.y) * (1 - Math.exp(-dt * 9));
      let zx = L_ORT.x + Math.sin(L_ORT.gier) * 6;
      let zz = L_ORT.z + Math.cos(L_ORT.gier) * 6;
      // Der Blick in den nächsten Gang: ab gut einer Sekunde vor der Ecke ein
      // wenig, und deutlicher, sobald er angesagt hat, wohin.
      const st = welt.st[lf.st];
      const q = lf.s - st.s0;
      const vorn = Math.max(FENSTER, 1.1 * Math.max(lf.v, V0));
      if (!lf.fest && q > st.L - vorn && q < st.L) {
        const k = glatt((q - (st.L - vorn)) / vorn) * (lf.wunsch ? 1.6 : 0.9);
        const seite = lf.wunsch || st.kurve;
        zx += DZ[st.d] * seite * k;
        zz += -DX[st.d] * seite * k;
      }
      // Sie schaut auf ihn und ein Stück voraus – aber nie so weit zur
      // Seite, dass er aus dem Bild läuft: Hochkant ist das Bild schmal, und
      // in der Ecke steht die Kamera noch im alten Gang.
      const zuIhm = Math.atan2(L_ORT.x - kam.x, L_ORT.z - kam.z);
      // In der Ecke ist er näher und grösser im Bild: weniger Vorhalt, und
      // sie neigt sich, bis die Füsse im Bild sind.
      const nah = Math.max(1.5, Math.hypot(L_ORT.x - kam.x, L_ORT.z - kam.z));
      const grenze = 0.6 * Math.atan(kam.tanX) * clamp(nah / KAM_HINTEN, 0.5, 1);
      const vorhalt = clamp(winkelNah(Math.atan2(zx - kam.x, zz - kam.z) - zuIhm), -grenze, grenze);
      const weit = Math.hypot(zx - kam.x, zz - kam.z);
      const nick = -Math.atan2(kam.y - 1.3, weit);
      const fuesse = -(Math.atan2(kam.y, nah) - Math.atan(0.8 * kam.tanY));
      if (kam.neu) { kam.vorhalt = vorhalt; kam.nick = nick; kam.neu = false; }
      else {
        kam.vorhalt += (vorhalt - kam.vorhalt) * (1 - Math.exp(-dt * 7));
        kam.vorhalt = clamp(kam.vorhalt, -grenze, grenze);
        kam.nick += (nick - kam.nick) * (1 - Math.exp(-dt * 8));
      }
      kam.nick = Math.min(kam.nick, fuesse);
      kam.gier = zuIhm + kam.vorhalt;
    }
    if (state.schritt === "sturz" && !kam.neu) {
      // Nach dem Sturz bleibt sie stehen und schaut zu ihm hin.
      const zuIhm = Math.atan2(figur.x - kam.x, figur.z - kam.z);
      const nah = Math.max(1.5, Math.hypot(figur.x - kam.x, figur.z - kam.z));
      const k = 1 - Math.exp(-dt * 5);
      kam.gier += winkelNah(zuIhm - kam.gier) * k;
      kam.nick += (-Math.atan2(kam.y - 0.9, nah + 2.5) - kam.nick) * k;
    }
    const beben = ruhig() ? 0 : state.stoss * state.stoss * 0.05;
    const gier = kam.gier + Math.sin(state.zeit * 61) * beben;
    const nick = kam.nick + Math.sin(state.zeit * 47) * beben;
    const cn = Math.cos(nick);
    const f = kam.f;
    f[0] = Math.sin(gier) * cn; f[1] = Math.sin(nick); f[2] = Math.cos(gier) * cn;
    const r = kam.r;
    r[0] = Math.cos(gier); r[1] = 0; r[2] = -Math.sin(gier);
    const u = kam.u;
    u[0] = f[1] * r[2] - f[2] * r[1];
    u[1] = f[2] * r[0] - f[0] * r[2];
    u[2] = f[0] * r[1] - f[1] * r[0];
    // Hochkant weiter offen als quer: So bleibt der Gang zu beiden Seiten im Bild.
    const hoch = view.cssH / Math.max(1, view.cssW);
    const fov = clamp(lerp(55, 70, (hoch - 0.55) / 1.15), 55, 70) * Math.PI / 180;
    kam.tanY = Math.tan(fov / 2);
    kam.tanX = kam.tanY / hoch;
    const nah = 0.2;
    const fern = 600;
    const A = (fern + nah) / (nah - fern);
    const m = kam.pv;
    m[0] = r[0] / kam.tanX; m[1] = u[0] / kam.tanY; m[2] = -A * f[0]; m[3] = f[0];
    m[4] = r[1] / kam.tanX; m[5] = u[1] / kam.tanY; m[6] = -A * f[1]; m[7] = f[1];
    m[8] = r[2] / kam.tanX; m[9] = u[2] / kam.tanY; m[10] = -A * f[2]; m[11] = f[2];
    m[12] = 0; m[13] = 0; m[14] = (2 * fern * nah) / (nah - fern); m[15] = 0;
  }

  // Wo ein Ort der Welt im Bild steht (CSS-Pixel) – oder null, wenn er hinter
  // der Kamera liegt.
  function imBild(x, y, z) {
    const dx = x - kam.x, dy = y - kam.y, dz = z - kam.z;
    const tief = dx * kam.f[0] + dy * kam.f[1] + dz * kam.f[2];
    if (tief < 0.3) return null;
    const qx = (dx * kam.r[0] + dy * kam.r[1] + dz * kam.r[2]) / (tief * kam.tanX);
    const qy = (dx * kam.u[0] + dy * kam.u[1] + dz * kam.u[2]) / (tief * kam.tanY);
    return { x: (0.5 + 0.5 * qx) * view.cssW, y: (0.5 - 0.5 * qy) * view.cssH, tief };
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: ein Bild
  // ---------------------------------------------------------------------------
  const FUNKEN_MAX = 700;
  const funkenFeld = new Float32Array(FUNKEN_MAX * 6 * 11);
  let funkenZahl = 0;
  const ECKEN6 = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1];

  function funke(x, y, z, gross, r, gr, b, a, flach = 0) {
    if (funkenZahl >= FUNKEN_MAX) return;
    let n = funkenZahl * 66;
    for (let i = 0; i < 6; i += 1) {
      funkenFeld[n] = x; funkenFeld[n + 1] = y; funkenFeld[n + 2] = z;
      funkenFeld[n + 3] = ECKEN6[i * 2]; funkenFeld[n + 4] = ECKEN6[i * 2 + 1]; funkenFeld[n + 5] = flach;
      funkenFeld[n + 6] = gross;
      funkenFeld[n + 7] = r; funkenFeld[n + 8] = gr; funkenFeld[n + 9] = b; funkenFeld[n + 10] = a;
      n += 11;
    }
    funkenZahl += 1;
  }

  function farbeAus(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
    if (!m) return [0.85, 0.8, 1];
    const n = parseInt(m[1], 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  const lampen = new Float32Array(16);
  const geisterOrte = [];
  const geisterTeile = [];
  const G_ORT = { x: 0, z: 0, gier: 0 };
  const SEITE = [-0.8, 0.8, -1.15, 1.15, -0.45, 0.45];
  const figur = { x: 0, y: 0, z: 0, gier: 0, h: haltung, nick: 0, roll: 0, boden: true };
  const geistFigur = { x: 0, y: 0, z: 0, gier: 0, h: haltungGeist, nick: 0, roll: 0, boden: true };
  const EINS = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

  // Wo jemand ist, der s Meter gelaufen ist – an der Ecke geradeaus weiter
  // (gerade) oder falsch abgebogen (falsch), wie die Aufzeichnung es sagt.
  function ortAus(s, gerade, falsch, nr, aus) {
    let i = stueckBei(s, nr);
    let q = s - welt.st[i].s0;
    if ((gerade || falsch) && i > 0 && q < RUND + 0.3) {
      i -= 1;
      q += welt.st[i].L;
    }
    if (falsch && q > welt.st[i].L - RUND) falschOrt(welt.st[i], q, aus);
    else if (gerade && q > welt.st[i].L - RUND) geradeOrt(welt.st[i], q, aus);
    else bahnOrt(i, q, aus);
    return i;
  }

  // Wie weit er sich in die Kurve legt: im Bogen der Ecke, und ein wenig,
  // sobald er angesagt hat, wohin (so sieht man, dass der Wisch gilt).
  function neigungZiel() {
    const lf = state.lf;
    const st = welt.st[lf.st];
    const q = lf.s - st.s0;
    let ziel = 0;
    if (lf.fest && q > st.L - RUND) ziel = -lf.fest * 0.2 * Math.sin(clamp((q - (st.L - RUND)) / (2 * RUND), 0, 1) * Math.PI);
    else if (lf.st > 0 && q < RUND) ziel = -welt.st[lf.st - 1].kurve * 0.2 * Math.sin(clamp((q + RUND) / (2 * RUND), 0, 1) * Math.PI);
    if (!lf.fest && lf.wunsch) ziel = -lf.wunsch * 0.12;
    return ziel;
  }

  // Was nur fürs Bild zählt: welches Bein im Sprung vorn ist, wann er
  // abgesprungen ist, um wie viel der Laufschritt verschoben ist (damit nach
  // dem Sprung das vordere Bein aufsetzt), und wie der Hut nachschwingt (eine
  // Feder, die der Kopf mit seinem Auf und Ab anstösst).
  const bildLauf = { luft: false, bein: 1, abUhr: -9, versatz: 0, y: 0, vy: 0, hutV: 0, erst: true };
  const hut = { hoch: 0, nick: 0 };
  const sprungH = new Float32Array(H_ZAHL);
  figur.hut = hut;

  function hutSchwingen(dt) {
    const y = figur.y + haltung[9];
    if (dt <= 0) return;
    if (bildLauf.erst || dt > 0.1) {
      bildLauf.erst = false;
      bildLauf.y = y;
      bildLauf.vy = 0;
      return;
    }
    const vy = (y - bildLauf.y) / dt;
    const a = clamp((vy - bildLauf.vy) / dt, -45, 45);
    bildLauf.y = y;
    bildLauf.vy = vy;
    const n = Math.ceil(dt / (1 / 120));
    const h = dt / n;
    const w = 2 * Math.PI * 7;
    for (let i = 0; i < n; i += 1) {
      bildLauf.hutV += (-w * w * hut.hoch - 2 * 0.35 * w * bildLauf.hutV - a) * h;
      hut.hoch = clamp(hut.hoch + bildLauf.hutV * h, -0.01, 0.025);
    }
    hut.nick = -2.5 * hut.hoch;
  }

  // Die Haltung des Jungen aus dem, was er gerade tut.
  function haltungStellen(dt) {
    const lf = state.lf;
    const f = figur;
    f.nick = 0;
    f.boden = true;
    if (state.schritt === "sturz" && state.sturz) {
      const sz = state.sturz;
      const t = sz.zeit;
      const k = 1 - Math.exp(-t * 7);
      const vor = [Math.sin(sz.gier), Math.cos(sz.gier)];
      haltungLauf(lf.lauf + bildLauf.versatz, sz.v, haltung);
      f.boden = false;
      f.roll *= Math.exp(-dt * 6);
      if (sz.warum === "stolpern" || sz.warum === "wasser") {
        // Vornüber: Er fliegt noch ein Stück und liegt dann da.
        mische(haltung, H_STOLPER, k);
        const weit = (sz.warum === "wasser" ? 0.7 : 2.2) * (1 - Math.exp(-t * 3.2));
        f.x = sz.x + vor[0] * weit;
        f.z = sz.z + vor[1] * weit;
        f.nick = 1.45 * glatt(t / 0.35);
        const tief = sz.warum === "wasser" ? -0.75 * glatt((t - 0.1) / 0.5) : 0;
        f.y = Math.max(sz.y * (1 - glatt(t / 0.25)), 0) + 0.12 * Math.max(0, Math.sin(Math.min(1, t / 0.5) * Math.PI)) + tief - 0.14 * glatt(t / 0.4);
      } else {
        // An die Hecke oder die Girlande: Es wirft ihn auf den Rücken.
        mische(haltung, H_PRALL, k);
        const weit = -(sz.warum === "kopf" ? -0.6 : 0.9) * (1 - Math.exp(-t * 4));
        f.x = sz.x + vor[0] * weit;
        f.z = sz.z + vor[1] * weit;
        f.nick = -1.5 * glatt(t / 0.42);
        f.y = Math.max(sz.y * (1 - glatt(t / 0.3)), 0) + 0.2 * Math.max(0, Math.sin(Math.min(1, t / 0.45) * Math.PI)) - 0.3 * glatt(t / 0.45);
      }
      f.gier = sz.gier;
      hutSchwingen(dt);
      return;
    }
    laeuferOrt(L_ORT);
    f.x = L_ORT.x;
    f.z = L_ORT.z;
    f.gier = L_ORT.gier;
    f.y = lf.y;
    lf.neig += (neigungZiel() - lf.neig) * (1 - Math.exp(-dt * 12));
    f.roll = lf.neig;
    if (state.schritt === "start") {
      haltung.set(H_STEH);
      haltung[9] += 0.008 * Math.sin(state.zeit * 2.2);
      bildLauf.luft = false;
      bildLauf.versatz = 0;
      hutSchwingen(dt);
      return;
    }
    haltungLauf(lf.lauf + bildLauf.versatz, lf.v, haltung);
    mische(haltung, H_STEH, 1 - glatt(state.uhr / 0.35));
    if (lf.luft && !bildLauf.luft) {
      // Abgesprungen: vorn ist das Bein, das gerade nach vorn schwingt.
      const p = ((((lf.lauf + bildLauf.versatz) / (2 * Math.PI)) % 1) + 1) % 1;
      bildLauf.bein = p < 0.5 ? 1 : -1;
      bildLauf.abUhr = state.uhr;
    }
    bildLauf.luft = lf.luft;
    if (lf.luft) {
      // Steigend das Knie hoch, fallend greifen die Beine nach dem Boden.
      const u = clamp(0.5 - lf.vy / (2 * VY0), 0, 1);
      sprungH.set(H_AUF);
      mische(sprungH, H_AB, glatt((u - 0.2) / 0.6));
      const ziel = bildLauf.bein > 0 ? sprungH : spiegeln(sprungH, gespiegelt);
      const k = Math.min(glatt((state.uhr - bildLauf.abUhr) / 0.1), glatt(lf.y / 0.5));
      mische(haltung, ziel, k);
      if (k > 0.98) {
        // Solange man den Lauf darunter nicht sieht: den Schritt so legen,
        // dass beim Landen das vordere Bein aufsetzt.
        const rest = (lf.vy + Math.sqrt(lf.vy * lf.vy + 2 * G * lf.y)) / G;
        const dann = lf.lauf + ((lf.v * rest) / (2.2 + 0.24 * lf.v)) * Math.PI * 2;
        const auf = bildLauf.bein > 0 ? Math.PI : 0;
        bildLauf.versatz = ((((auf - dann) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI));
      }
    } else if (lf.rutsch > 0) {
      const k = Math.min(glatt(lf.rutschSeit / 0.07), glatt(lf.rutsch / 0.1));
      mische(haltung, H_RUTSCH, k);
      // Er rutscht seitlich, auf eine Hand gestützt.
      f.roll += 0.42 * k;
    } else {
      // Gelandet: Er federt in die Knie und läuft weiter.
      const seit = state.uhr - lf.landUhr;
      if (seit >= 0 && seit < 0.26) {
        const ziel = bildLauf.bein > 0 ? H_LANDUNG : spiegeln(H_LANDUNG, gespiegelt);
        mische(haltung, ziel, 0.65 * (seit < 0.06 ? glatt(seit / 0.06) : 1 - glatt((seit - 0.06) / 0.2)));
      }
    }
    hutSchwingen(dt);
  }

  // Was leuchtet und was stiebt, als Funken in einen Speicher.
  function funkenSammeln(von, bis) {
    funkenZahl = 0;
    const t = state.zeit;
    const lf = state.lf;
    // Der Schatten unter ihm – daran sieht man, wie hoch er springt.
    if (!(state.sturz?.warum === "wasser" && state.sturz.zeit > 0.25)) {
      const hoch = clamp(figur.y, 0, 2);
      funke(figur.x, 0.025, figur.z, 0.6 - hoch * 0.12, 0.02, 0, 0.05, 0.62 - hoch * 0.18, 1);
    }
    // Die Laterne der Ecke, die er angesagt hat, leuchtet auf.
    const angesagt = state.schritt === "lauf" && !lf.fest && lf.wunsch ? lf.st : -1;
    for (let i = von; i <= bis; i += 1) {
      const st = welt.st[i];
      if (!st?.netz) continue;
      for (const l of st.netz.lichter) {
        const fl = 0.9 + 0.1 * Math.sin(t * (7 + (l.n % 5)) + l.n * 2.1);
        if (l.art === "laterne") {
          const auf = i === angesagt ? 1.7 : 1;
          funke(l.x, l.y, l.z, l.gross * 1.15 * auf, 1.0, 0.62, 0.25, -0.55 * fl * auf);
          funke(l.x, l.y, l.z, 0.45, 1.0, 0.86, 0.6, -0.95);
          funke(l.x, 0.03, l.z, 3.2, 1.0, 0.6, 0.25, -0.2 * fl * auf, 1);
        } else if (l.art === "kerze") {
          funke(l.x, l.y, l.z, l.gross, 1.0, 0.66, 0.26, -0.75 * fl);
          funke(l.x, 0.03, l.z, 1.05, 1.0, 0.56, 0.2, -0.16 * fl, 1);
        } else {
          const nah = glatt((Math.hypot(l.x - kam.x, l.y - kam.y, l.z - kam.z) - 2.9) / 2.4);
          if (nah > 0.02) funke(l.x, l.y, l.z, l.gross, 1.0, 0.74, 0.36, -0.9 * fl * nah);
        }
      }
      // Glühwürmchen: über dem Parterre, im Gang, über den Hecken.
      const zahl = ruhig() || view.fein < 1 ? 4 : 9;
      for (let j = 0; j < zahl; j += 1) {
        const a = hash01(i * 13.7 + j * 3.1);
        const b = hash01(i * 5.9 + j * 7.3);
        const c = hash01(i * 2.3 + j * 11.9);
        let u = a * st.L;
        let w = (b - 0.5) * 2 * (HB - 0.3);
        let y = 0.5 + c * 3.6;
        if (j < 4) {
          u = st.L - HB - HOF + a * HOF;
          w = st.kurve * (HB + 0.4 + b * (HOF - 0.6));
          y = 0.5 + c * 2.2;
        }
        u += Math.sin(t * (0.5 + a) + j) * 0.5;
        w += Math.cos(t * (0.4 + b) + j * 2.0) * 0.35;
        y += Math.sin(t * (0.7 + c) + j * 1.3) * 0.3;
        const an = Math.max(0, Math.sin(t * (0.9 + c * 0.8) + a * 20));
        if (an < 0.05) continue;
        const x = st.x + DX[st.d] * u + DZ[st.d] * w;
        const z = st.z + DZ[st.d] * u - DX[st.d] * w;
        // Dicht vor der Kamera wäre es ein grosser Fleck: Dort verglimmt es.
        const nah = glatt((Math.hypot(x - kam.x, y - kam.y, z - kam.z) - 2.5) / 3.5);
        if (nah > 0.02) funke(x, y, z, 0.2, 0.8, 1.0, 0.36, -1.1 * an * an * nah);
      }
    }
    // Die Gegner: ein Schein, damit man sie auch von weitem sieht.
    for (const gt of geisterTeile) funke(gt.x, 1.0 + gt.y, gt.z, 1.0, gt.farbe[0], gt.farbe[1], gt.farbe[2], -0.14 * gt.blass);
    for (const p of state.teile) {
      const k = 1 - p.alt / p.leben;
      if (p.art === "kies") funke(p.x, p.y, p.z, p.gross * (1 + p.alt * 3), 0.62, 0.55, 0.46, 0.4 * k);
      else if (p.art === "blatt") funke(p.x, p.y, p.z, p.gross, 0.2 + 0.2 * p.ton, 0.42 + 0.25 * p.ton, 0.14, 0.95 * Math.min(1, k * 3));
      else funke(p.x, p.y, p.z, p.gross * 1.4, 0.75, 0.86, 1.0, -0.8 * k);
    }
    // Staub an den Füssen.
    if (state.schritt === "lauf" && !lf.luft && !ruhig()) {
      state.staub = (state.staub || 0) + (lf.rutsch > 0 ? 3 : 1);
      if (state.staub >= 5) {
        state.staub = 0;
        const hinten = lf.rutsch > 0 ? -0.2 : 0.25;
        state.teile.push({
          x: figur.x - Math.sin(figur.gier) * hinten + (Math.random() - 0.5) * 0.3, y: 0.06, z: figur.z - Math.cos(figur.gier) * hinten + (Math.random() - 0.5) * 0.3,
          art: "kies", vx: (Math.random() - 0.5) * 0.6, vy: 0.5 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.6,
          leben: 0.35 + Math.random() * 0.25, alt: 0, gross: 0.09 + Math.random() * 0.08, ton: 0,
        });
      }
    }
  }

  // Die gestellten Teile zeichnen (gestellt, figurStellen).
  function teileZeichnen(P) {
    for (const t of gestellt) {
      gl.uniformMatrix4fv(P.ort("uModell"), false, t.m);
      gl.drawArrays(gl.TRIANGLES, t.teil.start, t.teil.zahl);
    }
  }

  function zeichneWelt(dt) {
    if (!bild.ok || bild.verloren) return;
    const lf = state.lf;
    const von = Math.max(0, lf.st - 1);
    const bis = lf.st + 3;
    weltBis(bis + 1);
    for (let i = von; i <= bis; i += 1) if (!welt.st[i].netz) stueckBauen(i);
    for (let i = Math.max(0, von - 3); i < von; i += 1) stueckWeg(welt.st[i]);

    haltungStellen(dt);

    // Die Gegner (geist.js): Figuren aus Licht, im Gleichschritt – darum
    // leicht zur Seite gesetzt.
    geisterOrte.length = 0;
    geisterTeile.length = 0;
    if (gegner && state.phase !== "bereit") {
      (window.LernappGeist?.orte?.(gegner) || []).forEach((o, nr) => {
        geisterOrte.push(o);
        // Wem zugeschaut wird, der ist schon die Figur: nicht noch als Geist.
        if (o.ziel) return;
        if (geisterTeile.length >= 6) return;
        const s = o.a / 100;
        if (s < lf.s - 60 || s > lf.s + 60) return;
        const c = Math.max(0, Math.round(o.c));
        const wie = c & 3;
        const i = ortAus(s, Boolean(c & 32), Boolean(c & 64), lf.st, G_ORT);
        if (i < von || i > bis) return;
        const seite = SEITE[nr % SEITE.length];
        geisterTeile.push({ farbe: farbeAus(o.farbe), blass: o.blass, x: G_ORT.x + Math.cos(G_ORT.gier) * seite, y: Math.max(0, o.b / 100), z: G_ORT.z - Math.sin(G_ORT.gier) * seite, gier: G_ORT.gier, s, wie, c, nr, name: o });
      });
    }

    funkenSammeln(von, bis);

    // Die vier nächsten Laternen leuchten wirklich.
    const naechste = [];
    for (let i = von; i <= Math.min(bis, lf.st + 2); i += 1) {
      const l = welt.st[i].lampe;
      if (l) naechste.push({ l, d: Math.hypot(l[0] - figur.x, l[2] - figur.z) });
    }
    naechste.sort((a, b) => a.d - b.d);
    for (let i = 0; i < 4; i += 1) {
      const e = naechste[i];
      lampen[i * 4] = e ? e.l[0] - kam.x : 0;
      lampen[i * 4 + 1] = e ? e.l[1] - kam.y : -100;
      lampen[i * 4 + 2] = e ? e.l[2] - kam.z : 0;
      lampen[i * 4 + 3] = e ? 1.9 * (0.94 + 0.06 * Math.sin(state.zeit * 9 + i * 2)) : 0;
    }

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.clearColor(0.05, 0.05, 0.12, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, bild.rausch);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, bild.laub);

    const P = bild.prog.welt;
    gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.ort("uPV"), false, kam.pv);
    gl.uniform3f(P.ort("uKam"), kam.x, kam.y, kam.z);
    gl.uniform1i(P.ort("uRausch"), 0);
    gl.uniform1i(P.ort("uLaub"), 1);
    gl.uniform1f(P.ort("uZeit"), state.zeit);
    gl.uniform4fv(P.ort("uLampe"), lampen);
    gl.uniform1f(P.ort("uGeist"), 0);
    gl.uniform1f(P.ort("uUmriss"), 0);
    gl.uniform1f(P.ort("uFein"), view.fein);

    // Der Junge zuerst (er ist am nächsten): rund, ein wenig heller als der
    // Garten, damit er nie untergeht, mit einem Saum aus Abendlicht – und
    // einem dunklen Umriss.
    gl.bindVertexArray(bild.figur.vao);
    figurStellen(figur);
    gl.uniform1f(P.ort("uFigur"), 1);
    teileZeichnen(P);
    gl.uniform1f(P.ort("uUmriss"), 0.017);
    teileZeichnen(P);
    gl.uniform1f(P.ort("uUmriss"), 0);
    gl.uniform1f(P.ort("uFigur"), 0);

    // Der Garten: von nah nach fern.
    gl.uniformMatrix4fv(P.ort("uModell"), false, EINS);
    for (let i = lf.st; i <= bis; i += 1) {
      const n = welt.st[i].netz;
      gl.bindVertexArray(n.vao);
      gl.drawArrays(gl.TRIANGLES, 0, n.n);
    }
    for (let i = von; i < lf.st; i += 1) {
      const n = welt.st[i].netz;
      gl.bindVertexArray(n.vao);
      gl.drawArrays(gl.TRIANGLES, 0, n.n);
    }

    // Der Himmel, hinter allem.
    const H = bild.prog.himmel;
    gl.useProgram(H.p);
    gl.uniform3fv(H.ort("uRechts"), kam.r);
    gl.uniform3fv(H.ort("uOben"), kam.u);
    gl.uniform3fv(H.ort("uVor"), kam.f);
    gl.uniform2f(H.ort("uTan"), kam.tanX, kam.tanY);
    gl.uniform1i(H.ort("uRausch"), 0);
    gl.uniform1f(H.ort("uZeit"), state.zeit);
    gl.depthMask(false);
    gl.bindVertexArray(bild.leer);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Was durchscheint: die Gegner, dann Licht und Staub.
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (geisterTeile.length) {
      gl.useProgram(P.p);
      gl.bindVertexArray(bild.figur.vao);
      for (const gt of geisterTeile) {
        const gf = geistFigur;
        gf.gier = gt.gier;
        gf.x = gt.x;
        gf.z = gt.z;
        gf.y = gt.y;
        gf.nick = 0;
        gf.roll = 0;
        gf.boden = true;
        const v = tempoBei(gt.s);
        if (gt.wie === 0) haltungGeist.set(H_STEH);
        else haltungLauf((gt.s / (2.2 + 0.24 * v)) * Math.PI * 2 + gt.nr * 1.7, v, haltungGeist);
        if (gt.wie === 2) {
          // Ob er steigt oder fällt, sagt die Aufzeichnung nicht: halb und halb.
          sprungH.set(H_AUF);
          mische(sprungH, H_AB, 0.5);
          mische(haltungGeist, sprungH, glatt(gf.y / 0.5));
        }
        if (gt.wie === 3) mische(haltungGeist, H_RUTSCH, 1);
        if ((gt.c >> 2) & 7) { mische(haltungGeist, H_PRALL, 1); gf.nick = -1.4; gf.y = -0.25; gf.boden = false; }
        figurStellen(gf, false);
        gl.uniform1f(P.ort("uGeist"), gt.blass);
        gl.uniform3f(P.ort("uGeistFarbe"), gt.farbe[0], gt.farbe[1], gt.farbe[2]);
        teileZeichnen(P);
      }
      gl.uniform1f(P.ort("uGeist"), 0);
    }
    if (funkenZahl) {
      const F = bild.prog.funke;
      gl.useProgram(F.p);
      gl.uniformMatrix4fv(F.ort("uPV"), false, kam.pv);
      gl.uniform3f(F.ort("uKam"), kam.x, kam.y, kam.z);
      gl.uniform3fv(F.ort("uRechts"), kam.r);
      gl.uniform3fv(F.ort("uOben"), kam.u);
      gl.bindVertexArray(bild.funken.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, bild.funken.p);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, funkenFeld.subarray(0, funkenZahl * 66));
      gl.drawArrays(gl.TRIANGLES, 0, funkenZahl * 6);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    mZahl = 0;
  }

  function grafikBauen() {
    bild.prog.welt = programm("Welt", WELT_VS, WELT_FS);
    bild.prog.himmel = programm("Himmel", HIMMEL_VS, HIMMEL_FS);
    bild.prog.funke = programm("Funke", FUNKE_VS, FUNKE_FS);
    bild.figur = puffer([3, 3, 4], 0, gl.STATIC_DRAW, teileBauen());
    bild.funken = puffer([3, 3, 1, 4], FUNKEN_MAX * 6, gl.STREAM_DRAW);
    bild.leer = gl.createVertexArray();
    const bildLaden = (r, aniso) => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, r.N, r.N, 0, gl.RGBA, gl.UNSIGNED_BYTE, r.px);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      // Schräg gesehen (Hecken entlang dem Gang) bleibt das Laub scharf.
      const ext = aniso ? gl.getExtension("EXT_texture_filter_anisotropic") : null;
      if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      return tex;
    };
    bild.rausch = bildLaden(rauschBild(), true);
    bild.laub = bildLaden(laubBild(), true);
    bild.ok = true;
  }

  // Die Leinwand für die Welt entsteht einmal und bleibt über alle Runden –
  // mit ihr die Programme. Die Netze der Wegstücke entstehen mit dem Garten.
  function grafikStarten() {
    canvas = document.createElement("canvas");
    canvas.className = "hk-canvas";
    canvas.setAttribute("aria-hidden", "true");
    hud = document.createElement("canvas");
    hud.className = "hk-hud";
    hud.setAttribute("aria-hidden", "true");
    g = hud.getContext("2d");
    try {
      gl = canvas.getContext("webgl2", { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: "high-performance" });
      if (gl) grafikBauen();
    } catch (fehler) {
      console.warn(fehler);
      bild.ok = false;
    }
    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      bild.ok = false;
      bild.verloren = true;
      welt.st.forEach((st) => { st.netz = null; });
    });
    canvas.addEventListener("webglcontextrestored", () => {
      bild.prog = {};
      try { grafikBauen(); bild.verloren = false; } catch (fehler) { console.warn(fehler); }
    });
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: Namen und Hinweise
  // ---------------------------------------------------------------------------
  let hudVoll = false;

  // Der Wisch, vorgemacht: ein Pfeil, der in seine Richtung zieht. Nur für
  // die, die noch kaum gespielt haben, und nur die ersten Male.
  function zeichneHinweis() {
    const hw = state.hinweis;
    if (!hw) return;
    const gross = clamp(Math.min(view.cssW, view.cssH) * 0.11, 34, 64);
    // Neben ihm, nicht auf ihm: So verdeckt der Pfeil weder ihn noch den Weg.
    const ort = imBild(L_ORT.x, 1.0, L_ORT.z);
    const mx = ort ? ort.x : view.cssW / 2;
    const seite = mx > view.cssW * 0.56 ? -1 : 1;
    const cx = clamp(mx + seite * gross * 2.2, gross * 1.4, view.cssW - gross * 1.4);
    const cy = clamp(ort ? ort.y : view.cssH * 0.7, view.cssH * 0.35, view.cssH - gross * 1.5);
    const k = (state.zeit * 1.7) % 1;
    const zug = (glatt(k) - 0.5) * gross * 1.3;
    const dx = hw === "l" ? -1 : hw === "r" ? 1 : 0;
    const dy = hw === "h" ? -1 : hw === "t" ? 1 : 0;
    g.save();
    g.translate(cx + dx * zug, cy + dy * zug);
    g.rotate(Math.atan2(dy, dx));
    g.globalAlpha = 0.9 * Math.min(1, k * 5) * Math.min(1, (1 - k) * 4);
    g.lineJoin = "round";
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(-gross * 0.62, 0);
    g.lineTo(gross * 0.5, 0);
    g.moveTo(gross * 0.08, -gross * 0.42);
    g.lineTo(gross * 0.52, 0);
    g.lineTo(gross * 0.08, gross * 0.42);
    g.strokeStyle = "rgba(20, 22, 44, 0.6)";
    g.lineWidth = gross * 0.3;
    g.stroke();
    g.strokeStyle = "#ffffff";
    g.lineWidth = gross * 0.17;
    g.stroke();
    g.restore();
  }

  function zeichneNamen() {
    if (!geisterOrte.length || !window.LernappGeist?.namen) return;
    const liste = geisterOrte.map((o) => {
      const gt = geisterTeile.find((e) => e.name === o);
      const p = o.ziel ? imBild(figur.x, figur.y + 2.1, figur.z) : gt ? imBild(gt.x, gt.y + 2.05, gt.z) : null;
      return { ...o, sx: p ? p.x : view.cssW / 2, sy: p ? p.y : view.cssH + 40, weit: `${Math.round(o.a / 100)} m` };
    });
    window.LernappGeist.namen(g, liste, { breit: view.cssW, hoch: view.cssH });
  }

  // Zahlen und Namen liegen auf einer eigenen Leinwand über der Welt. Sie
  // wird nur angefasst, wenn etwas darauf steht.
  function zeichneHud() {
    if (!g) return;
    const etwas = Boolean(state.hinweis) || geisterOrte.length > 0;
    if (!etwas && !hudVoll) return;
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    g.clearRect(0, 0, view.cssW, view.cssH);
    hudVoll = etwas;
    if (!etwas) return;
    zeichneNamen();
    zeichneHinweis();
  }

  function zeichnen(dt) {
    zeichneWelt(dt);
    zeichneHud();
  }

  // ---------------------------------------------------------------------------
  // Aufbau der Seite
  // ---------------------------------------------------------------------------
  function buildPlatz() {
    feld = shell.el("div", "hk-feld");
    feld.append(canvas, hud);
    if (!bild.ok) {
      feld.append(shell.el("p", "hk-ohne", "Dieses Spiel braucht WebGL 2 – dieser Browser kann das leider nicht."));
    }
    return feld;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = clamp(shellApi.geraetDpr(), 1, 2);
    const oben = Math.min(cssH * 0.4, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && oben === view.frei) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = oben;
    view.pw = Math.max(2, Math.round(cssW * dpr * view.guete));
    view.ph = Math.max(2, Math.round(cssH * dpr * view.guete));
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    const hw = Math.round(cssW * dpr);
    const hh = Math.round(cssH * dpr);
    if (hud.width !== hw) hud.width = hw;
    if (hud.height !== hh) hud.height = hh;
    hudVoll = true;
  }

  // Scharf bleibt es immer: Kommen die Bilder zu langsam, wird zuerst am
  // Detail gespart (view.fein: Laub nur noch einmal gelesen, weniger
  // Glühwürmchen), dann die Welt mit etwas weniger Bildpunkten gezeichnet –
  // nie unter GUETE_MIN, sonst wird es pixelig. Und wieder mehr, wenn lange
  // Luft war.
  const GUETE_MIN = 0.8;

  function gueteTakt(sekunden) {
    if (view.fest || !bild.ok) return;
    if (sekunden > 0.027) view.langsam += sekunden;
    else view.langsam = Math.max(0, view.langsam - sekunden * 0.5);
    if (sekunden < 0.0185) view.schnell += sekunden;
    else view.schnell = 0;
    if (view.langsam > 1.2) {
      if (view.fein > 0) view.fein = 0;
      else if (view.guete > GUETE_MIN) { view.guete = Math.max(GUETE_MIN, view.guete - 0.1); view.cssW = 0; }
      view.langsam = 0;
      view.schnell = 0;
    } else if (view.schnell > 8) {
      if (view.guete < 1) { view.guete = Math.min(1, view.guete + 0.1); view.cssW = 0; }
      else view.fein = 1;
      view.langsam = 0;
      view.schnell = 0;
    }
  }

  // ---------------------------------------------------------------------------
  // Der Hinweis: welcher Wisch jetzt dran ist
  // ---------------------------------------------------------------------------
  // Wer noch kaum gespielt hat, bekommt die ersten zwei Male jeder Art den
  // Wisch vorgemacht – rechtzeitig, bevor er nötig wird.
  let hinweisFuer = -1;

  function hinweisStellen() {
    state.hinweis = null;
    if (!state.neuling) return;
    const lf = state.lf;
    const e = naechstes()[0];
    if (!e) return;
    const art = e.art === "becken" ? "hecke" : e.art;
    // Gut eine Reaktionszeit vor der Mitte des Fensters – nie so früh, dass
    // wer dem Pfeil sofort folgt, zu früh wischt.
    if (lf.s < e.von - 0.1 * lf.v) return;
    if (e.art === "ecke" ? lf.wunsch === welt.st[lf.st].kurve : e.wisch === "h" ? lf.luft : lf.rutsch > 0) return;
    if (hinweisFuer !== e.s) {
      if (state.gezeigt[art] >= 2) return;
      state.gezeigt[art] += 1;
      hinweisFuer = e.s;
    }
    state.hinweis = e.wisch;
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Was das Zuschauen von Bild zu Bild weiss: ob schon ein Ort da war, wie
  // er zuletzt lief und wo er im Bild stand.
  const schau = { erst: true, wie: 1, modus: 0, x: 0, z: 0, st: 0 };

  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    state.schritt = "lauf";
    schau.erst = true;
    schau.wie = 1;
    schau.modus = 0;
    schau.st = 0;
    shell.setPhase("play");
    zuschauer.los();
    klangAn();
  }

  function zuschauenTakt(dt) {
    const s = zuschauer.stand();
    if (!s) return;
    const lf = state.lf;
    if (state.schritt !== "sturz") {
      const c = Math.max(0, Math.round(s.c));
      const wie = c & 3;
      const sturzArt = (c >> 2) & 7;
      const gerade = Boolean(c & 32);
      const falsch = Boolean(c & 64);
      const vorherS = lf.s;
      lf.s = Math.max(0, s.a / 100);
      lf.y = Math.max(0, s.b / 100);
      lf.v = tempoBei(lf.s);
      lf.lauf += (Math.max(0, lf.s - vorherS) / (2.2 + 0.24 * lf.v)) * Math.PI * 2;
      weltBis(stueckBei(lf.s, lf.st) + 6);
      let i = stueckBei(lf.s, lf.st);
      if ((gerade || falsch) && i > 0 && lf.s - welt.st[i].s0 < RUND + 0.3) i -= 1;
      lf.st = i;
      const st = welt.st[i];
      lf.fest = falsch ? -st.kurve : gerade ? 0 : st.kurve;
      // Wechselt die Aufzeichnung von «geradeaus» auf «abgebogen», springt der
      // Ort: Der Sprung klingt ab, wie im Spiel der späte Wisch.
      const ab = Math.exp(-dt / 0.085);
      lf.vx *= ab;
      lf.vz *= ab;
      const modus = falsch ? 2 : gerade ? 1 : 0;
      laeuferOrt(ORT);
      if (!schau.erst && modus !== schau.modus) {
        const dx = schau.x - ORT.x;
        const dz = schau.z - ORT.z;
        if (Math.hypot(dx, dz) < 2.5) { lf.vx += dx; lf.vz += dz; }
      }
      laeuferOrt(ORT);
      schau.x = ORT.x;
      schau.z = ORT.z;
      schau.modus = modus;

      lf.luft = wie === 2;
      if (wie === 3) {
        if (schau.wie !== 3) { lf.rutschSeit = 0; state.rutscher += 1; if (!schau.erst) klang()?.ton?.("heckenlaeufer.rutschen"); }
        lf.rutschSeit += dt;
        lf.rutsch = 0.3;
      } else lf.rutsch = 0;
      state.schritt = wie === 0 ? "start" : "lauf";
      state.uhr += wie === 0 ? 0 : dt;
      if (!schau.erst) {
        if (wie === 2 && schau.wie !== 2) {
          state.spruenge += 1;
          klang()?.ton?.("heckenlaeufer.sprung");
          teile(ORT.x, 0.05, ORT.z, 4, "kies", 0.7);
        }
        if (schau.wie === 2 && wie !== 2) {
          lf.landUhr = state.uhr;
          if (wie !== 3) klang()?.ton?.("heckenlaeufer.landung");
          teile(ORT.x, 0.05, ORT.z, 5, "kies", 0.8);
        }
        if (i > schau.st && !gerade && !falsch) klang()?.ton?.("heckenlaeufer.ecke", { laut: 0.7 });
      }
      schau.st = Math.max(schau.st, i);
      state.ecken = schau.st;
      schau.wie = wie;
      schau.erst = false;
      if (sturzArt) sturz(STURZ_ART[sturzArt - 1] || "hecke", true);
      else klangStellen();
    }
    const punkte = Math.max(0, Math.floor(s.punkte));
    if (punkte !== state.punkte) {
      state.punkte = punkte;
      shell.setCount(punkte);
    }
    // Am Schluss die Tafel (geist.js). Live endet die Runde auch ohne Sturz.
    zuschauer.weiter();
    if (state.schritt !== "sturz" && zuschauer.fertig?.()) klangAus();
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // rechnen: so viel der Zeit dt ist noch zu rechnen (der Rest ist schon
  // gerechnet – bis zu den Wischen, die zwischen zwei Bildern kamen).
  function takt(dt, rechnen = dt) {
    state.zeit += dt;
    const lf = state.lf;
    if (state.stoss > 0) state.stoss = Math.max(0, state.stoss - dt * 2.4);

    if (state.phase === "zuschauen") {
      zuschauenTakt(dt);
    } else if (state.phase === "spiel" && state.schritt === "lauf") {
      physik(rechnen);
      if (state.schritt === "lauf") {
        klangStellen();
        hinweisStellen();
        gegner?.takt(state.punkte, { a: Math.round(lf.s * 100), b: Math.round(lf.y * 100), c: ortC() });
      }
    }
    if (state.schritt === "sturz" && state.sturz) state.sturz.zeit += dt;

    for (let i = state.teile.length - 1; i >= 0; i -= 1) {
      const t = state.teile[i];
      t.alt += dt;
      if (t.alt >= t.leben) { state.teile.splice(i, 1); continue; }
      t.vy -= (t.art === "kies" ? 1.5 : t.art === "blatt" ? 4 : 9) * dt;
      t.x += t.vx * dt;
      t.y = Math.max(0.03, t.y + t.vy * dt);
      t.z += t.vz * dt;
    }
  }

  // Wische, die zwischen zwei Bildern kamen, mit ihrer Zeit: Sie gelten zu
  // ihrem Augenblick, nicht erst im nächsten Bild (vorholen) – bei Fenstern
  // von einem Zehntel Sekunde zählt das.
  const wartend = [];

  function vorholen(vorher, jetzt, dt) {
    let gerechnet = 0;
    for (const w of wartend) {
      if (state.phase !== "spiel" || state.schritt !== "lauf") break;
      const k = clamp((w.zeit - vorher) / Math.max(1, jetzt - vorher), 0, 1);
      const bis = dt * k;
      if (bis > gerechnet + 1e-6) { physik(bis - gerechnet); gerechnet = bis; }
      wisch(w.art);
    }
    wartend.length = 0;
    return gerechnet;
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    // Nie rückwärts: Der Zeitstempel des Bildes kann vor dem Start der Runde liegen.
    const echt = Math.max(0, (now - last) / 1000);
    const dt = Math.min(0.05, echt);
    const vorher = last;
    last = now;
    if (state.phase === "spiel" || state.phase === "zuschauen") gueteTakt(echt);
    messen();
    const schon = wartend.length ? vorholen(vorher, now, dt) : 0;
    takt(dt, dt - schon);
    kameraStellen(dt);
    zeichnen(dt);
  }

  // Die Runde beginnt: mit dem ersten Tipp oder Wisch – oder im Live-Modus
  // zum gemeinsamen Start.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.schritt = "lauf";
    shell.setPhase("play");
    gegner?.los();
    klangAn();
    kids()?.vibrate?.(8);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  const BERUEHRUNG = window.matchMedia?.("(pointer: coarse)")?.matches;

  function startRun() {
    clearStep();
    stopLoop();
    klangAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.phase = "bereit";
    state.schritt = "start";
    state.punkte = 0;
    state.ecken = 0;
    state.spruenge = 0;
    state.rutscher = 0;
    state.lf = neuerLaeufer();
    state.uhr = 0;
    state.zeit = 0;
    state.sturz = null;
    state.teile = [];
    state.stoss = 0;
    state.hinweis = null;
    state.gezeigt = { ecke: 0, hecke: 0, bogen: 0 };
    state.neuling = !(Number(store.read()?.runs) >= 3);
    hinweisFuer = -1;
    wartend.length = 0;
    weltNeu();
    kam.neu = true;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt hk-prompt", BERUEHRUNG
      ? "Wischen: ab der Laterne links und rechts abbiegen, hoch springen, runter rutschen."
      : "Pfeiltasten: ab der Laterne links und rechts abbiegen, hoch springen, runter rutschen.");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(800, 160 + ziel * 4);
    const start = performance.now();
    zahl.textContent = "0";
    const lauf = (now) => {
      if (!zahl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(lauf);
    };
    window.requestAnimationFrame(lauf);
  }

  const WARUM = {
    hecke: "In die Hecke gelaufen",
    falsch: "Falsch abgebogen",
    stolpern: "An der Hecke hängen geblieben",
    kopf: "An der Rosengirlande angestossen",
    wasser: "Ins Becken getreten",
  };

  function finish() {
    clearStep();
    stopLoop();
    klangAus();
    if (state.phase === "ende" || state.phase === "zuschauen") return;
    state.phase = "ende";
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const ecken = `${state.ecken} ${state.ecken === 1 ? "Ecke" : "Ecken"}`;
    const warum = WARUM[state.sturz?.warum] || "";
    shell.showResult({
      label: "Deine Meter",
      points: punkte,
      detail: `${warum ? `${warum} · ` : ""}${ecken}`,
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  grafikStarten();

  shell = shellApi.mount({
    host,
    title: "Heckenläufer",
    area: "geschwindigkeit",
    accent: "#F5A623",
    accentDark: "#b9741a",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "hedgeRun", fassung: "t2", zufall, einheit: "m", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    // Alle sind gleich schnell unterwegs, das Tempo hängt nicht am Spieler:
    // Ein Platz unter allen sagt während der Runde nichts (gleichschritt).
    gegner = window.LernappGeist?.fuer?.({ spiel: "hedgeRun", host, art: "tempo", fassung: "t2", alle: true, zufall, gleichschritt: true }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Wischen irgendwo aufs Bild. Der Wisch gilt, sobald der Finger weit genug
  // gezogen hat – nicht erst beim Loslassen –, und zu der Zeit, zu der er
  // es tat (vorholen). Danach zählt der Ort als neuer Anfang: Wer ohne
  // abzusetzen weiterzieht, wischt noch einmal (in eine andere Richtung
  // sofort, in dieselbe nach einem neuen Ansatz).
  const finger = { id: null, x: 0, y: 0, zuletzt: "", uhr: 0 };
  const GEGEN = { l: "r", r: "l", h: "t", t: "h" };

  function wischAm(art, zeit) {
    if (state.phase !== "spiel" || state.schritt !== "lauf") return;
    wartend.push({ art, zeit: Number.isFinite(zeit) && zeit > 0 ? zeit : performance.now() });
  }

  function wischBewegt(x, y, jetzt) {
    const dx = x - finger.x;
    const dy = y - finger.y;
    const schwelle = Math.max(14, Math.min(view.cssW, view.cssH) * 0.04);
    if (Math.hypot(dx, dy) < schwelle) return;
    const art = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "r" : "l") : (dy > 0 ? "t" : "h");
    finger.x = x;
    finger.y = y;
    // Derselbe Zug weiter: kein zweiter Wisch. Zurück an den Anfang (der
    // Daumen holt aus): erst nach einem Augenblick.
    if (art === finger.zuletzt) return;
    if (finger.zuletzt && art === GEGEN[finger.zuletzt] && jetzt - finger.uhr < 180) return;
    finger.zuletzt = art;
    finger.uhr = jetzt;
    wischAm(art, jetzt);
  }

  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "bereit") losGehts();
    finger.id = event.pointerId;
    finger.x = event.clientX;
    finger.y = event.clientY;
    finger.zuletzt = "";
  });
  window.addEventListener("pointermove", (event) => {
    if (finger.id !== event.pointerId) return;
    wischBewegt(event.clientX, event.clientY, event.timeStamp || performance.now());
  });
  const hoch = (event) => { if (finger.id === event.pointerId) finger.id = null; };
  window.addEventListener("pointerup", hoch);
  window.addEventListener("pointercancel", hoch);
  // Die Seite bleibt, wo sie ist: kein Rollen, kein Neuladen beim Wischen.
  host.addEventListener("touchmove", (event) => { if (!event.target.closest("button, a, input")) event.preventDefault(); }, { passive: false });

  const TASTEN = {
    ArrowLeft: "l", a: "l", A: "l",
    ArrowRight: "r", d: "r", D: "r",
    ArrowUp: "h", w: "h", W: "h", " ": "h",
    ArrowDown: "t", s: "t", S: "t",
  };
  document.addEventListener("keydown", (event) => {
    const art = TASTEN[event.key] || (event.key === "Enter" ? "los" : "");
    if (!art) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    if (event.repeat) return;
    if (state.phase === "bereit") { losGehts(); return; }
    if (art !== "los") wischAm(art, event.timeStamp || performance.now());
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); klangAus(); });

  // Für die Prüfskripte und die Vorführung.
  window.LernappHeckenlaeufer = {
    HB, HOF, RUND, FENSTER, SPAET, PRALL, SICHT, V0, V1, T_SPRUNG, T_RUTSCH, VORMERK, TAKT, AB_SPRUNG, AB_RUTSCH, AB_DICHT, AB_KOMBI, AB_LANG, FASSUNG,
    state, view, welt, kam, takt, physik, wisch, losGehts, naechstes, kursText, weltBis, tempoBei, fensterBei, leseBei, luftBei, wBei, halbFuer, fensterFuer,
    // Ein fester Garten für alle folgenden Runden (null: wieder gewürfelt).
    halte(saat) { zufall.halte(saat); },
    laeuferOrt, imBild, geister: geisterOrte,
    // Scharf bleiben, auch wenn der Rechner langsam zeichnet (Vorführung).
    guete(wert) { view.guete = clamp(wert, GUETE_MIN, 1); view.fein = 1; view.fest = true; view.cssW = 0; },
  };
})();
