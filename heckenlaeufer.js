/*
 * heckenlaeufer.js – Heckenläufer.
 * ---------------------------------------------------------------------------
 * Abenddämmerung im Schlossgarten. Ein Gärtnerjunge mit Strohhut rennt durch
 * das Heckenlabyrinth – von selbst, und immer schneller. Gesehen wird er von
 * hinten, die Kamera läuft dicht hinter ihm mit und dreht an jeder Ecke um
 * neunzig Grad mit.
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
 * Fair soll es sein: Ein Wisch gilt schon in der Bewegung, nicht erst beim
 * Loslassen (wischBewegt). Abbiegen lässt sich früh ansagen – das Fenster vor
 * der Ecke ist gut eine Sekunde lang (fensterBei), ein Wisch kurz davor wird
 * vorgemerkt (VORMERK), und der letzte Wisch gilt. Ein seitlicher Wisch ohne
 * Ecke in Reichweite verfällt folgenlos. Wer knapp zu spät wischt, biegt noch
 * ab (SPAET). Abbiegen geht auch in der Luft und im Rutschen; wer in der Luft
 * nach unten wischt, landet sofort und rutscht.
 *
 * Die Welt entsteht aus dem Zufall (zufall.js): ohne Turnier jedes Mal ein
 * anderer Garten, im Turnier für alle im selben Versuch derselbe. Sie ist ein
 * Weg aus geraden Stücken mit Ecken im rechten Winkel (stueckNeu). Er führt
 * nie zurück nach Süden – so kreuzt er sich nie, und das Schloss im Norden
 * steht voraus oder zur Seite. Neues kommt einzeln: erst nur Ecken, dann die
 * niedrige Hecke, dann der Rosenbogen, dann das Becken, dann mehreres in
 * einem Stück und zuletzt ein Hindernis unmittelbar vor der Ecke.
 *
 * An jeder Ecke liegt auf der Seite, auf die es weitergeht, ein Parterre:
 * Die hohe Hecke weicht zurück, davor ein niedriges Beet mit einer Laterne.
 * So sieht man von weitem, wohin der Weg abbiegt – und die Kamera sieht in
 * der Kurve über das Beet hinweg in den nächsten Gang.
 *
 * Gezeichnet wird mit WebGL 2 (ohne Bibliothek): je Wegstück ein Netz, das
 * entsteht, wenn es in Sicht kommt (stueckBauen); der Junge bekommt in jedem
 * Bild ein neues Netz aus seiner Haltung (figurBauen). Himmel, Schloss, Mond
 * und Sterne rechnet ein Programm für den ganzen Hintergrund. Flüssig geht
 * vor scharf (gueteTakt).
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

  // ---------------------------------------------------------------------------
  // Die Regeln
  // ---------------------------------------------------------------------------
  const HB = 1.6;                  // halbe Breite des Kieswegs
  const WAND = 1.4;                // so dick sind die hohen Hecken
  const HOCH = 3.4;                // und so hoch
  const HOF = 5;                   // Seitenlänge des Parterres in der Ecke
  const RUND = 1.3;                // so weit vor und nach der Eckenmitte läuft er im Bogen
  const SPAET = 1.0;               // so weit hinter der Eckenmitte gilt ein Wisch noch
  const PRALL = 1.2;               // so weit hinter der Eckenmitte steht die Hecke
  // Das Tempo nach der Strecke: von 6,5 Metern in der Sekunde auf 12,5.
  const V0 = 6.5;
  const V1 = 12.5;
  const V_WEG = 420;
  const ANLAUF = 0.9;              // so lange kommt er am Start in Schwung
  // Der Sprung: 0,62 s in der Luft, 1,3 m hoch – wie weit, macht das Tempo.
  const T_SPRUNG = 0.68;
  const H_SPRUNG = 1.3;
  const G = 8 * H_SPRUNG / (T_SPRUNG * T_SPRUNG);
  const VY0 = G * T_SPRUNG / 2;
  const FALL_V = 15;               // so schnell geht es hinunter, wer in der Luft nach unten wischt
  const T_RUTSCH = 0.75;           // so lange rutscht er
  const RUTSCH_TIEF = 0.07;        // nach so vielen Sekunden ist er unten
  const PUFFER_SPRUNG = 0.14;      // so kurz vor der Landung gewischt: Er springt gleich wieder
  const VORMERK = 0.5;             // so lange vor dem Fenster gilt ein seitlicher Wisch schon
  // Die Hindernisse: wie tief sie sind (halb) und was sie verlangen.
  const HECKE_HALB = 0.25;         // die niedrige Hecke – am Anfang, später wird alles länger (halbFuer)
  const HECKE_HOCH = 0.55;
  const HECKE_FREI = 0.5;          // so hoch müssen die Füsse darüber sein
  const BECKEN_HALB = 1.1;         // das Wasserbecken
  const BECKEN_RAND = 0.1;         // (ein Fussbreit Rand trägt noch)
  const BOGEN_HALB = 0.25;         // der Balken des Rosenbogens
  const BOGEN_UNTEN = 1.0;         // so hoch ist die Lücke unter ihm
  const KOERPER = 0.18;            // halbe Tiefe des Läufers
  // Was wann dazukommt (Meter).
  const AB_SPRUNG = 70;
  const AB_RUTSCH = 150;
  const AB_DICHT = 240;
  const AB_KOMBI = 360;
  const AB_LANG = 180;
  const L_ERST = 36;               // das erste Stück: Zeit zum Ankommen
  const L_MIN = 14.5;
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
  // Das Fenster vor der Ecke, in dem ein seitlicher Wisch gilt: gut eine
  // Sekunde, nie kürzer als 7,5 m.
  const fensterBei = (v) => clamp(1.1 * v, 7.5, 13);
  // So lange nach einer Ecke kommt nichts: SICHT Meter, bis die Kamera um
  // die Ecke schaut, und dann so viele Sekunden, den Gang zu lesen.
  const SICHT = 3.3;
  const leseBei = (s) => 0.68 + 0.6 * Math.exp(-Math.max(0, s) / 300);
  // So viel Zeit liegt zwischen zwei Hindernissen im selben Stück.
  const luftBei = (s) => 0.7 + 0.62 * Math.exp(-Math.max(0, s - AB_DICHT) / 250);
  const schwereBei = (s) => (s < AB_DICHT ? 0 : 1 - Math.exp(-(s - AB_DICHT) / 260));
  // Um so viele Sekunden wird das Fenster für Sprung und Rutschen enger: Ab
  // AB_LANG werden Hecke, Becken und Rosenbogen länger – wer weit kommen
  // will, springt immer knapper vor der Kante ab.
  const engBei = (s) => 0.34 * (1 - Math.exp(-Math.max(0, s - AB_LANG) / 260));
  const halbFuer = (art, s) => {
    const mehr = (engBei(s) * tempoBei(s)) / 2;
    if (art === "becken") return BECKEN_HALB + mehr * 1.1;
    if (art === "bogen") return BOGEN_HALB + mehr * 1.25;
    return HECKE_HALB + mehr;
  };

  function hash01(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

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
    gezeigt: { ecke: 0, hecke: 0, bogen: 0, becken: 0 },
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

  const view = { cssW: 0, cssH: 0, dpr: 1, frei: 0, pw: 2, ph: 2, guete: 1, fest: false, langsam: 0, schnell: 0 };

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
  // Die Abstände sind so gerechnet, dass jedes Stück zu schaffen ist: nach
  // der Ecke Zeit zum Lesen (leseBei), zwischen zwei Hindernissen Zeit für
  // die Landung und den nächsten Wisch (luftBei, nach zwei Sprüngen nie unter
  // einer knappen Sekunde), und vor der Ecke Zeit zum Abbiegen – ausser im
  // schweren Teil: Dort steht das letzte Hindernis auch im Fenster der Ecke.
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
    const v = tempoBei(s0);
    const hind = [];
    let L;
    if (i === 0) {
      L = L_ERST;
    } else if (s0 < AB_SPRUNG) {
      L = 18 + 6 * zufall.zahl();
    } else {
      const h = schwereBei(s0);
      // Wie viele: zuerst eines, später bis zu drei; ab und zu ein leeres,
      // kurzes Stück – dann folgt Ecke auf Ecke.
      let n = zufall.zahl() < (s0 < AB_DICHT ? 0.14 : 0.1) ? 0 : 1;
      if (n && s0 >= AB_DICHT && zufall.zahl() < 0.3 + 0.5 * h) n += 1;
      if (n === 2 && s0 >= AB_KOMBI && zufall.zahl() < 0.42 * h) n += 1;
      const arten = [];
      for (let j = 0; j < n; j += 1) {
        const r = zufall.zahl();
        let art = "hecke";
        if (s0 >= AB_DICHT) art = r < 0.4 ? "bogen" : r < 0.76 ? "hecke" : "becken";
        else if (s0 >= AB_RUTSCH) art = r < 0.5 ? "bogen" : "hecke";
        arten.push(art);
      }
      // Was es zum ersten Mal gibt, steht allein in seinem Stück: Der erste
      // Rosenbogen gleich nach AB_RUTSCH, das erste Becken nach AB_DICHT.
      if (n && s0 >= AB_RUTSCH && welt.neu.bogen) { arten.length = 1; arten[0] = "bogen"; }
      const erstes = arten.find((a) => welt.neu[a]);
      if (erstes) { arten.length = 1; arten[0] = erstes; welt.neu[erstes] = false; }
      if (!arten.length) {
        L = s0 < AB_DICHT ? 16 + 6 * zufall.zahl() : L_MIN + 5 * zufall.zahl();
      } else {
        const halb = (art) => halbFuer(art, s0);
        let u = SICHT + leseBei(s0) * v * (1 + 0.25 * zufall.zahl()) + halb(arten[0]);
        arten.forEach((art, j) => {
          hind.push({ art, u, halb: halb(art) });
          const nach = arten[j + 1];
          if (!nach) return;
          // Eng: springen und gleich rutschen (oder umgekehrt) – erst weit hinten.
          const gemischt = (art === "bogen") !== (nach === "bogen");
          let t = luftBei(s0) * (1 + 0.5 * zufall.zahl());
          if (gemischt && zufall.zahl() < 0.4 * h) t = 0.68 + 0.1 * zufall.zahl();
          if (art !== "bogen" && nach !== "bogen") t = Math.max(t, T_SPRUNG + 0.36);
          u += t * v + halb(art) + halb(nach);
        });
        const letzte = arten[arten.length - 1];
        const kombi = s0 >= AB_KOMBI && zufall.zahl() < 0.2 + 0.45 * h;
        const rest = kombi
          ? Math.max(3.4, (0.32 + 0.45 * zufall.zahl()) * v)
          : (0.95 + 0.35 * zufall.zahl()) * v;
        L = u + halb(letzte) + rest;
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
    if (q >= st.L - fensterBei(lf.v) && q <= st.L + SPAET) {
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
      if (q >= st.L - fensterBei(lf.v)) {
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
      if (o.art === "hecke") {
        const t1 = (VY0 - Math.sqrt(VY0 * VY0 - 2 * G * HECKE_FREI)) / G;
        liste.push({ art: o.art, wisch: "h", s: o.s, von: o.s + o.halb + KOERPER - (T_SPRUNG - t1) * v, bis: o.s - o.halb - KOERPER - t1 * v });
      } else if (o.art === "becken") {
        liste.push({ art: o.art, wisch: "h", s: o.s, von: o.s + o.halb - BECKEN_RAND - T_SPRUNG * v, bis: o.s - o.halb + BECKEN_RAND });
      } else {
        liste.push({ art: o.art, wisch: "t", s: o.s, von: o.s + o.halb + KOERPER - T_RUTSCH * v, bis: o.s - o.halb - KOERPER - RUTSCH_TIEF * v });
      }
    });
    if (!lf.fest) {
      const sc = st.s0 + st.L;
      liste.push({ art: "ecke", wisch: st.kurve > 0 ? "r" : "l", s: sc, von: sc - fensterBei(v), bis: sc + SPAET });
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

  const WELT_VS = `#version 300 es
    layout(location = 0) in vec3 aOrt;
    layout(location = 1) in vec4 aFarbe;   // Farbe, Art der Fläche
    uniform mat4 uPV;
    uniform vec3 uKam;
    out vec3 vRel;
    out vec3 vWelt;
    out vec3 vFarbe;
    out float vArt;
    void main() {
      vWelt = aOrt;
      vRel = aOrt - uKam;
      vFarbe = aFarbe.rgb;
      vArt = aFarbe.a;
      gl_Position = uPV * vec4(vRel, 1.0);
    }`;

  // Die Arten: 0 matt (Stein, Holz, Stoff), 1 Hecke, 2 Kies, 3 leuchtet,
  // 4 Wasser, 5 Rasen, 6 Blüten, 7 Randsteine.
  const WELT_FS = `#version 300 es
    precision highp float;
    in vec3 vRel;
    in vec3 vWelt;
    in vec3 vFarbe;
    in float vArt;
    out vec4 aus;
    uniform sampler2D uRausch;
    uniform float uZeit;
    uniform vec4 uLampe[4];
    uniform float uGeist;
    uniform vec3 uGeistFarbe;
    uniform float uHell;
    ${GEMEINSAM}
    void main() {
      vec3 n = normalize(cross(dFdx(vRel), dFdy(vRel)));
      vec3 blick = normalize(vRel);
      if (dot(n, blick) > 0.0) n = -n;
      if (uGeist > 0.0) {
        // Ein Gegner: eine Figur aus Licht, durchscheinend.
        float rand = pow(1.0 - abs(dot(n, blick)), 2.0);
        float deck = 0.55 * uGeist;
        aus = vec4(uGeistFarbe * (0.55 + 0.75 * rand) * deck, deck * 0.55);
        return;
      }
      float art = floor(vArt + 0.5);
      if (art >= 8.0) {
        // Der Rosenbogen: Dicht vor der Kamera löst er sich auf – sonst
        // verdeckte er den, der eben darunter durch ist.
        art -= 8.0;
        float nah = length(vRel);
        if (nah < 5.3) {
          float korn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (smoothstep(2.9, 5.3, nah) <= korn) discard;
        }
      }
      vec3 alb = vFarbe * vFarbe;
      // Rauschen für alle Flächen, von der Seite gelesen, auf die sie schauen.
      vec2 uv = abs(n.y) > 0.6 ? vWelt.xz : (abs(n.x) > abs(n.z) ? vWelt.zy : vWelt.xy);
      vec4 r1 = texture(uRausch, uv * 0.27);
      vec4 r2 = texture(uRausch, uv * 1.31 + r1.rg * 0.25);
      if (art == 3.0) {
        aus = vec4(belichte(alb * 3.4), 1.0);
        return;
      }
      float zusatz = uHell;
      if (art == 1.0) {
        // Geschnittenes Laub: Blatt an Blatt, in den Tiefen dunkel.
        float blatt = r1.r * 0.4 + r2.g * 0.6;
        alb *= 0.3 + 1.5 * blatt * blatt;
        alb *= 0.66 + 0.34 * smoothstep(0.0, 2.4, vWelt.y);
        n = normalize(n + (r2.rgb - 0.5) * 0.85);
      } else if (art == 2.0) {
        alb *= 0.6 + 0.4 * r1.b + 0.36 * r2.r;
      } else if (art == 5.0) {
        alb *= 0.62 + 0.76 * r2.g;
      } else if (art == 6.0) {
        zusatz += 0.3;
      } else if (art == 7.0) {
        float l = (vWelt.x + vWelt.z) * 1.3;
        alb *= 0.74 + 0.26 * smoothstep(0.03, 0.09, abs(fract(l) - 0.5));
      }
      float oben = n.y * 0.5 + 0.5;
      vec3 licht = mix(vec3(0.045, 0.04, 0.085), vec3(0.15, 0.17, 0.38), oben);
      licht += vec3(1.0, 0.44, 0.17) * (0.5 * max(dot(n, GLUT), 0.0));
      licht += vec3(0.32, 0.4, 0.66) * (0.24 * max(dot(n, FUELL), 0.0));
      vec3 warm = vec3(0.0);
      for (int i = 0; i < 4; i++) {
        vec3 l = uLampe[i].xyz - vRel;
        float d2 = dot(l, l);
        float w = max(dot(n, l) * inversesqrt(d2) * 0.7 + 0.3, 0.0);
        warm += vec3(1.0, 0.6, 0.26) * (uLampe[i].w * w / (1.0 + d2 * 0.085));
      }
      licht += warm + zusatz;
      vec3 c = alb * licht;
      if (art == 4.0) {
        // Wasser: Es spiegelt den Himmel, und der ist heller als der Garten.
        vec2 w = vWelt.xz;
        vec3 nn = normalize(vec3(sin(w.x * 5.0 + uZeit * 1.7) * 0.05 + sin(w.y * 7.3 - uZeit * 1.3) * 0.04, 1.0, cos(w.y * 4.1 + uZeit * 1.1) * 0.05));
        vec3 sp = reflect(blick, nn);
        float fres = 0.3 + 0.7 * pow(1.0 - max(dot(-blick, nn), 0.0), 3.0);
        float glanz = smoothstep(0.82, 1.0, sin(w.x * 8.0 + sin(w.y * 5.0 + uZeit * 1.6) * 1.7 + uZeit * 0.9));
        c = vec3(0.02, 0.07, 0.11) + verlauf(sp) * (fres * 1.7 + glanz * 0.5) + warm * 0.3;
      }
      float nebel = 1.0 - exp(-length(vRel) * 0.017);
      vec3 fern = verlauf(normalize(vec3(blick.x, 0.05, blick.z)));
      c = mix(c, fern * 0.5, nebel * 0.85);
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

  const bild = { ok: false, verloren: false, prog: {}, rausch: null, leer: null, figur: null, geister: null, funken: null };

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

  // Ein Bild aus Rauschen, das sich nahtlos wiederholt: für Laub, Kies,
  // Rasen und Wolken.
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

  // ---------------------------------------------------------------------------
  // Zeichnen: die Netze
  // ---------------------------------------------------------------------------
  // Dreiecke mit Ort, Farbe und Art. Wohin eine Fläche schaut, rechnet das
  // Programm selbst – darum braucht kein Netz seine Richtungen. Gebaut wird
  // im Mass eines Wegstücks: u den Weg entlang, w quer nach rechts, y hoch.
  function kugelFlaechen(n) {
    const norm = (p) => { const l = Math.hypot(p[0], p[1], p[2]); return [p[0] / l, p[1] / l, p[2] / l]; };
    const halb = (p, q) => norm([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2]);
    let flaechen = [];
    const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], x = [-1, 0, 0], y = [0, -1, 0], z = [0, 0, -1];
    for (const o of [Y, y]) for (const [p, q] of [[X, Z], [Z, x], [x, z], [z, X]]) flaechen.push([o, p, q]);
    for (let i = 0; i < n; i += 1) {
      const neu = [];
      for (const [p, q, r] of flaechen) {
        const pq = halb(p, q), qr = halb(q, r), rp = halb(r, p);
        neu.push([p, pq, rp], [pq, q, qr], [rp, qr, r], [pq, qr, rp]);
      }
      flaechen = neu;
    }
    return flaechen;
  }
  const KUGEL = kugelFlaechen(1);

  function netzBauer() {
    let feld = new Float32Array(7 * 9000);
    let n = 0;
    let fr = 1, fg = 1, fb = 1, art = 0;
    let ox = 0, oz = 0, ux = 0, uz = 1, wx = 1, wz = 0;
    const platz = (mehr) => {
      if (n + mehr <= feld.length) return;
      const neu = new Float32Array(Math.max(feld.length * 2, n + mehr));
      neu.set(feld);
      feld = neu;
    };
    const eckeW = (p) => {
      feld[n] = p[0]; feld[n + 1] = p[1]; feld[n + 2] = p[2];
      feld[n + 3] = fr; feld[n + 4] = fg; feld[n + 5] = fb; feld[n + 6] = art;
      n += 7;
    };
    const ecke = (p) => {
      feld[n] = ox + ux * p[0] + wx * p[2]; feld[n + 1] = p[1]; feld[n + 2] = oz + uz * p[0] + wz * p[2];
      feld[n + 3] = fr; feld[n + 4] = fg; feld[n + 5] = fb; feld[n + 6] = art;
      n += 7;
    };
    const b = {
      leer() { n = 0; },
      lage(x, z, d) { ox = x; oz = z; ux = DX[d]; uz = DZ[d]; wx = DZ[d]; wz = -DX[d]; },
      farbe(c, a = 0) { fr = c[0]; fg = c[1]; fb = c[2]; art = a; },
      drei(p, q, r) { platz(21); ecke(p); ecke(q); ecke(r); },
      vier(p, q, r, s) { platz(42); ecke(p); ecke(q); ecke(r); ecke(p); ecke(r); ecke(s); },
      // Dasselbe mit Orten in der Welt (die Figur).
      dreiW(p, q, r) { platz(21); eckeW(p); eckeW(q); eckeW(r); },
      vierW(p, q, r, s) { platz(42); eckeW(p); eckeW(q); eckeW(r); eckeW(p); eckeW(r); eckeW(s); },
      kasten(u0, u1, y0, y1, w0, w1) {
        const a = Math.min(u0, u1), e = Math.max(u0, u1), c = Math.min(w0, w1), d = Math.max(w0, w1);
        b.vier([a, y0, c], [a, y1, c], [e, y1, c], [e, y0, c]);
        b.vier([a, y0, d], [a, y1, d], [e, y1, d], [e, y0, d]);
        b.vier([a, y0, c], [a, y1, c], [a, y1, d], [a, y0, d]);
        b.vier([e, y0, c], [e, y1, c], [e, y1, d], [e, y0, d]);
        b.vier([a, y1, c], [e, y1, c], [e, y1, d], [a, y1, d]);
      },
      // Eine geschnittene Hecke: ein Kasten mit gebrochener Oberkante.
      hecke(u0, u1, w0, w1, h, entlang, fase = 0.24) {
        const a = Math.min(u0, u1), e = Math.max(u0, u1), c = Math.min(w0, w1), d = Math.max(w0, w1);
        const u = entlang === "u";
        const l0 = u ? a : c, l1 = u ? e : d, q0 = u ? c : a, q1 = u ? d : e;
        const p = u ? (l, q, y) => [l, y, q] : (l, q, y) => [q, y, l];
        const f = Math.min(fase, (q1 - q0) * 0.4, h * 0.4);
        const prof = [[q0, 0], [q0, h - f], [q0 + f, h], [q1 - f, h], [q1, h - f], [q1, 0]];
        for (let i = 0; i < 5; i += 1) {
          b.vier(p(l0, prof[i][0], prof[i][1]), p(l0, prof[i + 1][0], prof[i + 1][1]), p(l1, prof[i + 1][0], prof[i + 1][1]), p(l1, prof[i][0], prof[i][1]));
        }
        for (const l of [l0, l1]) {
          const k = prof.map(([q, y]) => p(l, q, y));
          b.drei(k[0], k[1], k[2]); b.drei(k[0], k[2], k[3]); b.drei(k[0], k[3], k[4]); b.drei(k[0], k[4], k[5]);
        }
      },
      kugel(u, y, w, r, ry = r) {
        for (const [p, q, s] of KUGEL) {
          b.drei([u + p[0] * r, y + p[1] * ry, w + p[2] * r], [u + q[0] * r, y + q[1] * ry, w + q[2] * r], [u + s[0] * r, y + s[1] * ry, w + s[2] * r]);
        }
      },
      kugelW(m, r) {
        for (const [p, q, s] of KUGEL) {
          b.dreiW([m[0] + p[0] * r, m[1] + p[1] * r, m[2] + p[2] * r], [m[0] + q[0] * r, m[1] + q[1] * r, m[2] + q[2] * r], [m[0] + s[0] * r, m[1] + s[1] * r, m[2] + s[2] * r]);
        }
      },
      kegel(u, y, w, r, h, ecken = 7) {
        for (let j = 0; j < ecken; j += 1) {
          const a0 = (j / ecken) * Math.PI * 2;
          const a1 = ((j + 1) / ecken) * Math.PI * 2;
          b.drei([u + Math.cos(a0) * r, y, w + Math.sin(a0) * r], [u + Math.cos(a1) * r, y, w + Math.sin(a1) * r], [u, y + h, w]);
        }
      },
      daten: () => feld.subarray(0, n),
      ecken: () => n / 7,
    };
    return b;
  }

  const bauer = netzBauer();
  const figurBauer = netzBauer();
  const geistBauer = netzBauer();

  // Die Farben (im Programm quadriert).
  const HECKE = [0.36, 0.58, 0.28];
  const HECKE_KUGEL = [0.4, 0.63, 0.3];
  const BUCHS = [0.46, 0.68, 0.3];
  const BUCHS_HELL = [0.56, 0.78, 0.33];
  const ROSENLAUB = [0.27, 0.46, 0.25];
  const KIES = [0.82, 0.74, 0.62];
  const RASEN = [0.33, 0.56, 0.26];
  const STEIN = [0.86, 0.83, 0.76];
  const HOLZ = [0.4, 0.28, 0.19];
  const EISEN = [0.16, 0.17, 0.22];
  const LICHT = [1.0, 0.82, 0.48];
  const WASSER = [0.2, 0.4, 0.5];
  const BLUETEN = [[1.0, 0.97, 0.9], [1.0, 0.62, 0.74], [1.0, 0.88, 0.42], [0.96, 0.34, 0.42]];

  // Ein Wegstück als Netz: Kies, Hecken zu beiden Seiten, an seinem Ende das
  // Parterre der Ecke, und was auf dem Weg steht. Die Ecke selbst (der Kies
  // dort, die Hecke geradeaus) gehört zum nächsten Stück.
  function stueckBauen(nr) {
    weltBis(nr + 1);
    const st = welt.st[nr];
    const B = bauer;
    B.leer();
    B.lage(st.x, st.z, st.d);
    const L = st.L;
    const k = st.kurve;
    const kv = st.vorK;
    const lichter = [];
    const zuWelt = (u, y, w) => [st.x + DX[st.d] * u + DZ[st.d] * w, y, st.z + DZ[st.d] * u - DX[st.d] * w];
    const leuchte = (u, y, w, gross, art) => { const p = zuWelt(u, y, w); lichter.push({ x: p[0], y: p[1], z: p[2], gross, art, n: lichter.length }); };
    const uA = kv ? -HB : -16;

    B.farbe(KIES, 2);
    B.vier([uA, 0, -HB], [uA, 0, HB], [L - HB, 0, HB], [L - HB, 0, -HB]);

    for (const sd of [-1, 1]) {
      const a = kv === 0 ? uA : kv === sd ? HB + HOF : -HB - WAND;
      const b = k === sd ? L - HB - HOF : L + HB;
      B.farbe(HECKE, 1);
      B.hecke(a, b, sd * HB, sd * (HB + WAND), HOCH, "u");
      B.farbe(STEIN, 7);
      B.kasten(Math.max(a, uA), Math.min(b, L - HB), 0, 0.07, sd * (HB - 0.18), sd * HB);
      // Pfeiler aus Laub, darauf eine Kugel: Sie zählen die Meter mit.
      const lang = b - a;
      const n = Math.floor(lang / 6.5);
      for (let j = 0; j < n; j += 1) {
        const u = a + ((j + 0.5) * lang) / n;
        B.farbe(HECKE, 1);
        B.hecke(u - 0.5, u + 0.5, sd * (HB - 0.24), sd * (HB + 0.3), HOCH + 0.3, "u", 0.18);
        B.farbe(HECKE_KUGEL, 1);
        B.kugel(u, HOCH + 0.3 + 0.4, sd * (HB + 0.5), 0.52);
      }
    }
    if (!kv) {
      B.farbe(HECKE, 1);
      B.hecke(uA - WAND, uA, -HB - WAND, HB + WAND, HOCH, "w");
    }

    // Das Parterre in der Ecke: Rasen, niedrig eingefasst, dahinter hohe
    // Hecken; eine Laterne zeigt, wohin es weitergeht.
    const h0 = L - HB - HOF;
    const h1 = L - HB;
    B.farbe(RASEN, 5);
    B.vier([h0, 0.01, k * HB], [h0, 0.01, k * (HB + HOF)], [h1, 0.01, k * (HB + HOF)], [h1, 0.01, k * HB]);
    B.farbe(HECKE, 1);
    B.hecke(h0 - WAND, h1 - WAND, k * (HB + HOF), k * (HB + HOF + WAND), HOCH, "u");
    B.hecke(h0 - WAND, h0, k * (HB + WAND), k * (HB + HOF), HOCH, "w");
    B.farbe(BUCHS, 1);
    B.hecke(h0, h1, k * HB, k * (HB + 0.45), 0.6, "u", 0.12);
    B.hecke(h1 - 0.45, h1, k * (HB + 0.45), k * (HB + HOF), 0.6, "w", 0.12);
    {
      // Sie steht am Anfang des Parterres: von weitem zu sehen, und in der
      // Ecke selbst schon neben der Kamera statt mitten im Bild.
      const u = h0 + 0.85;
      const w = k * (HB + 1.0);
      B.farbe(STEIN, 0);
      B.kasten(u - 0.14, u + 0.14, 0, 0.16, w - 0.14, w + 0.14);
      B.farbe(EISEN, 0);
      B.kasten(u - 0.045, u + 0.045, 0.16, 2.3, w - 0.045, w + 0.045);
      B.kasten(u - 0.2, u + 0.2, 2.3, 2.36, w - 0.2, w + 0.2);
      B.kasten(u - 0.23, u + 0.23, 2.74, 2.8, w - 0.23, w + 0.23);
      B.kegel(u, 2.8, w, 0.2, 0.2, 4);
      B.farbe(LICHT, 3);
      B.kasten(u - 0.15, u + 0.15, 2.36, 2.74, w - 0.15, w + 0.15);
      leuchte(u, 2.55, w, 1.7, "laterne");
      st.lampe = zuWelt(u, 2.55, w);
    }
    {
      // Das Schmuckstück in der Mitte, jedes Mal ein anderes.
      const u = h0 + HOF * 0.36;
      const w = k * (HB + HOF * 0.66);
      const was = Math.floor(hash01(nr * 7.31 + 2.7) * 4);
      if (was === 0) {
        B.farbe(HECKE_KUGEL, 1);
        B.kegel(u, 0, w, 0.9, 2.5, 8);
      } else if (was === 1) {
        B.farbe(STEIN, 0);
        B.kasten(u - 0.34, u + 0.34, 0, 0.75, w - 0.34, w + 0.34);
        B.kasten(u - 0.42, u + 0.42, 0.75, 0.86, w - 0.42, w + 0.42);
        B.kugel(u, 1.12, w, 0.4, 0.3);
        B.farbe(BLUETEN[1 + (nr % 3)], 6);
        B.kugel(u, 1.5, w, 0.36, 0.26);
      } else if (was === 2) {
        B.farbe(HECKE_KUGEL, 1);
        B.kugel(u, 0.62, w, 0.74);
        B.kugel(u, 1.56, w, 0.52);
        B.kugel(u, 2.22, w, 0.34);
      } else {
        B.farbe(STEIN, 0);
        B.kasten(u - 0.3, u + 0.3, 0, 0.9, w - 0.3, w + 0.3);
        B.kasten(u - 0.13, u + 0.13, 0.9, 1.75, w - 0.17, w + 0.17);
        B.kasten(u - 0.1, u + 0.1, 1.45, 1.6, w - 0.4, w + 0.4);
        B.kugel(u, 1.9, w, 0.15);
      }
      // Blumen im Rasen.
      for (let j = 0; j < 16; j += 1) {
        const bu = h0 + 0.3 + hash01(nr * 3.7 + j * 1.31) * (HOF - 1.1);
        const bw = k * (HB + 0.75 + hash01(nr * 5.3 + j * 2.17) * (HOF - 1.0));
        if (Math.hypot(bu - u, bw - w) < 1.0) continue;
        B.farbe(BLUETEN[(j + nr) % 4], 6);
        const g2 = 0.06 + 0.04 * hash01(j * 9.1 + nr);
        B.kasten(bu - g2, bu + g2, 0.02, 0.12 + g2 * 1.5, bw - g2, bw + g2);
      }
    }
    // Windlichter am Fuss der Hecke geradeaus: Hier ist der Gang zu Ende.
    for (const w of [-0.95, 0, 0.95]) {
      const u = L + HB - 0.2;
      B.farbe(EISEN, 0);
      B.kasten(u - 0.1, u + 0.1, 0, 0.05, w - 0.1, w + 0.1);
      B.farbe(LICHT, 3);
      B.kasten(u - 0.075, u + 0.075, 0.05, 0.26, w - 0.075, w + 0.075);
      leuchte(u, 0.18, w, 0.6, "kerze");
    }

    st.hind.forEach((o, j) => {
      const u = o.u;
      const h = o.halb;
      if (o.art === "hecke") {
        // Die niedrige Hecke quer über den Weg, obenauf weisse Blüten, davor
        // zwei Windlichter. Weiter hinten im Garten ist sie tiefer.
        B.farbe(BUCHS_HELL, 1);
        B.hecke(u - h, u + h, -HB + 0.03, HB - 0.03, HECKE_HOCH, "w", 0.1);
        const reihen = Math.max(1, Math.round((2 * h) / 0.5));
        for (let r = 0; r < reihen; r += 1) {
          const ur = u - h + ((r + 0.5) * 2 * h) / reihen;
          for (let m = 0; m < 10; m += 1) {
            if (r > 0 && hash01(nr * 3.9 + j + r * 7.7 + m * 1.3) < 0.35) continue;
            const w = -HB + 0.28 + (m * (2 * HB - 0.56)) / 9;
            const v = (hash01(nr * 2.3 + j * 5.1 + m + r * 13.1) - 0.5) * 0.3;
            B.farbe(BLUETEN[(m + r) % 3 === 1 ? 1 : 0], 6);
            B.kasten(ur + v - 0.065, ur + v + 0.065, HECKE_HOCH - 0.02, HECKE_HOCH + 0.08, w - 0.065, w + 0.065);
          }
        }
        for (const sd of [-1, 1]) {
          const lu = u - h - 0.3;
          const lw = sd * (HB - 0.42);
          B.farbe(LICHT, 3);
          B.kasten(lu - 0.07, lu + 0.07, 0, 0.22, lw - 0.07, lw + 0.07);
          leuchte(lu, 0.16, lw, 0.55, "kerze");
        }
      } else if (o.art === "becken") {
        // Das Wasserbecken: ein Steinrand, darin der Abendhimmel.
        B.farbe(WASSER, 4);
        B.vier([u - h, 0.035, -HB + 0.2], [u - h, 0.035, HB - 0.2], [u + h, 0.035, HB - 0.2], [u + h, 0.035, -HB + 0.2]);
        B.farbe(STEIN, 7);
        B.kasten(u - h - 0.18, u - h, 0, 0.11, -HB, HB);
        B.kasten(u + h, u + h + 0.18, 0, 0.11, -HB, HB);
        B.kasten(u - h, u + h, 0, 0.11, -HB, -HB + 0.2);
        B.kasten(u - h, u + h, 0, 0.11, HB - 0.2, HB);
        for (const sd of [-1, 1]) for (const vh of [-1, 1]) {
          const lu = u + vh * (h + 0.09);
          const lw = sd * (HB - 0.3);
          B.farbe(LICHT, 3);
          B.kasten(lu - 0.06, lu + 0.06, 0.11, 0.26, lw - 0.06, lw + 0.06);
          leuchte(lu, 0.2, lw, vh < 0 ? 0.5 : 0.4, "kerze");
        }
      } else {
        // Der Rosenbogen: zwei Pfosten, ein Balken auf Hüfthöhe, darüber ein
        // Gitter mit Kletterrosen – offen genug, dass man sieht, was dahinter
        // kommt, und hoch genug, dass keiner an Springen denkt. Darunter
        // hängt eine Lichterkette. Weiter hinten im Garten wird daraus ein
        // Laubengang: zwei Bögen, dazwischen Latten auf Hüfthöhe.
        const OBEN = 2.42;
        const lang = h > 0.5;
        const rahmen = (um, tief, gitter, rosen) => {
          B.farbe(HOLZ, 8);
          for (const sd of [-1, 1]) B.kasten(um - 0.11, um + 0.11, 0, OBEN + 0.1, sd * (HB - 0.24), sd * (HB - 0.02));
          B.kasten(um - tief, um + tief, BOGEN_UNTEN, BOGEN_UNTEN + 0.24, -HB + 0.02, HB - 0.02);
          B.kasten(um - 0.13, um + 0.13, OBEN, OBEN + 0.13, -HB - 0.1, HB + 0.1);
          if (gitter) {
            for (const y of [1.62, 2.02]) B.kasten(um - 0.035, um + 0.035, y - 0.035, y + 0.035, -HB + 0.24, HB - 0.24);
            for (let m = 1; m < 6; m += 1) {
              const w = -HB + 0.24 + (m * (2 * HB - 0.48)) / 6;
              B.kasten(um - 0.035, um + 0.035, BOGEN_UNTEN + 0.24, OBEN, w - 0.035, w + 0.035);
            }
          }
          // Die Rosen klettern an den Pfosten hoch und über den Balken.
          for (let m = 0; m < rosen; m += 1) {
            const z1 = hash01(nr * 1.7 + j * 3.3 + m * 0.91 + um);
            const z2 = hash01(nr * 4.1 + j + m * 1.77 + um * 0.3);
            const amPfosten = m % 3 !== 0;
            const w = amPfosten ? (m % 2 ? 1 : -1) * (HB - 0.3 - z1 * z1 * 0.75) : (z1 - 0.5) * (2 * HB - 0.7);
            const y = amPfosten ? 0.5 + z2 * (OBEN - 0.45) : (z2 < 0.5 ? BOGEN_UNTEN + 0.3 + z2 * 0.3 : OBEN - 0.1 + (z2 - 0.5) * 0.3);
            const g2 = 0.085 + 0.06 * hash01(m * 3.3 + nr);
            B.farbe(ROSENLAUB, 9);
            B.kugel(um, y, w, g2 * 1.7, g2 * 1.5);
            B.farbe(BLUETEN[m % 3 === 0 ? 1 : 3], 14);
            B.kasten(um - 0.2, um - 0.2 + g2 * 1.3, y - g2 * 0.6, y + g2 * 0.6, w - g2 * 0.6, w + g2 * 0.6);
          }
        };
        const vorn = lang ? u - h + 0.2 : u;
        rahmen(vorn, lang ? 0.2 : h, true, 26);
        if (lang) {
          rahmen(u + h - 0.2, 0.2, false, 12);
          // Dazwischen: zwei Holme oben, zwei auf Hüfthöhe, Latten quer – und
          // an den Holmen entlang die Lichterkette.
          B.farbe(HOLZ, 8);
          for (const sd of [-1, 1]) {
            B.kasten(u - h + 0.2, u + h - 0.2, OBEN, OBEN + 0.09, sd * (HB - 0.2), sd * (HB - 0.08));
            B.kasten(u - h + 0.2, u + h - 0.2, BOGEN_UNTEN + 0.02, BOGEN_UNTEN + 0.14, sd * (HB - 0.2), sd * (HB - 0.06));
          }
          const latten = Math.max(1, Math.round((2 * h - 0.8) / 0.55));
          for (let m = 1; m <= latten; m += 1) {
            const ul = u - h + 0.4 + (m * (2 * h - 0.8)) / (latten + 1);
            B.farbe(HOLZ, 8);
            B.kasten(ul - 0.05, ul + 0.05, BOGEN_UNTEN + 0.04, BOGEN_UNTEN + 0.12, -HB + 0.06, HB - 0.06);
            const z = hash01(nr * 6.1 + j * 2.9 + m * 4.3);
            B.farbe(ROSENLAUB, 9);
            B.kugel(ul, BOGEN_UNTEN + 0.16, (z - 0.5) * (2 * HB - 0.8), 0.17, 0.12);
            B.farbe(BLUETEN[m % 2 ? 1 : 3], 14);
            B.kasten(ul - 0.06, ul + 0.06, BOGEN_UNTEN + 0.2, BOGEN_UNTEN + 0.3, (z - 0.5) * (2 * HB - 0.8) - 0.06, (z - 0.5) * (2 * HB - 0.8) + 0.06);
            for (const sd of [-1, 1]) {
              B.farbe(LICHT, 11);
              B.kasten(ul - 0.04, ul + 0.04, BOGEN_UNTEN - 0.08, BOGEN_UNTEN, sd * (HB - 0.17) - 0.04, sd * (HB - 0.17) + 0.04);
              leuchte(ul, BOGEN_UNTEN - 0.04, sd * (HB - 0.17), 0.3, "kette");
            }
          }
        }
        const uk = u - h;
        for (let m = 0; m < 8; m += 1) {
          const w = -HB + 0.42 + (m * (2 * HB - 0.84)) / 7;
          const y = BOGEN_UNTEN - 0.05 - 0.04 * Math.sin((m / 7) * Math.PI);
          B.farbe(LICHT, 11);
          B.kasten(uk - 0.05, uk + 0.03, y - 0.04, y + 0.04, w - 0.04, w + 0.04);
          leuchte(uk - 0.02, y, w, 0.34, "kette");
        }
      }
    });

    const daten = B.daten();
    const p = puffer([3, 4], 0, gl.STATIC_DRAW, daten);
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
  // Die Haltung in zehn Zahlen (Bogenmass, nach vorn positiv): Oberschenkel
  // links und rechts, Knie links und rechts, Oberarme, Ellbogen, die Neigung
  // des Rumpfs und die Höhe der Hüfte.
  const H_STEH = [0.05, -0.05, 0.08, 0.08, 0.08, -0.08, 0.3, 0.3, 0.02, 0.89];
  const H_LUFT = [1.25, 0.45, 1.55, 1.0, -0.9, 2.3, 0.9, 0.7, 0.14, 0.9];
  const H_RUTSCH = [1.45, 2.1, 0.1, 1.9, -0.75, 2.25, 0.3, 0.5, -1.15, 0.24];
  const H_PRALL = [1.0, 0.35, 0.7, 0.45, -2.3, -2.7, 0.4, 0.3, -0.15, 0.55];
  const H_STOLPER = [-0.5, 0.3, 0.5, 1.0, 2.5, 2.85, 0.3, 0.2, 0.25, 0.45];
  const haltung = new Float32Array(10);
  const haltungGeist = new Float32Array(10);

  function haltungLauf(phi, v, aus) {
    const A = 0.8 + 0.022 * v;
    const s = Math.sin(phi);
    const c = Math.cos(phi + 0.4);
    aus[0] = A * s;
    aus[1] = -A * s;
    aus[2] = 0.26 + 1.3 * Math.pow(Math.max(0, c), 1.3);
    aus[3] = 0.26 + 1.3 * Math.pow(Math.max(0, -c), 1.3);
    aus[4] = -0.85 * s;
    aus[5] = 0.85 * s;
    aus[6] = 1.35;
    aus[7] = 1.35;
    aus[8] = 0.14 + 0.013 * v;
    aus[9] = 0.85 + 0.035 * Math.cos(2 * phi + 0.6);
  }

  function mische(aus, ziel, k) {
    if (k <= 0) return;
    for (let i = 0; i < 10; i += 1) aus[i] += (ziel[i] - aus[i]) * k;
  }

  const HAUT = [0.93, 0.74, 0.6];
  const HEMD = [0.97, 0.94, 0.86];
  const WESTE = [0.82, 0.24, 0.17];
  const HOSE = [0.24, 0.27, 0.45];
  const STIEFEL = [0.36, 0.22, 0.14];
  const STROH = [0.95, 0.8, 0.44];
  const BAND = [0.62, 0.2, 0.14];

  // f: { x, y, z, gier, h (die Haltung), nick, boden }. Die Figur dreht sich
  // um die Hüfte (nick: nach vorn positiv); steht sie am Boden, steht der
  // tiefere Fuss auf ihm.
  function figurBauen(B, f) {
    const sg = Math.sin(f.gier);
    const cg = Math.cos(f.gier);
    const cn = Math.cos(f.nick);
    const sn = Math.sin(f.nick);
    const h = f.h;
    const py = h[9];
    const bein = (a, kb) => {
      const ky = py - 0.45 * Math.cos(a);
      const kz = 0.45 * Math.sin(a);
      const w = a - kb;
      return { ky, kz, w, fy: ky - 0.45 * Math.cos(w), fz: kz + 0.45 * Math.sin(w) };
    };
    const bl = bein(h[0], h[2]);
    const br = bein(h[1], h[3]);
    const heb = f.boden ? Math.max(0, 0.05 - Math.min(bl.fy, br.fy)) : 0.05;
    const W = (lx, ly, lz) => {
      const dy = ly - py;
      const y2 = py + dy * cn - lz * sn;
      const z2 = lz * cn + dy * sn;
      return [f.x + cg * lx + sg * z2, f.y + heb + y2, f.z - sg * lx + cg * z2];
    };
    const R = [cg, 0, -sg];
    const glied = (a, b, ax, az, bx, bz) => {
      let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      const l = Math.hypot(dx, dy, dz) || 1;
      dx /= l; dy /= l; dz /= l;
      // quer zur Achse und zur Schulterlinie
      let tx = R[1] * dz - R[2] * dy, ty = R[2] * dx - R[0] * dz, tz = R[0] * dy - R[1] * dx;
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;
      const e = (p, sx, sz, hx, hz) => [p[0] + R[0] * sx * hx + tx * sz * hz, p[1] + ty * sz * hz, p[2] + R[2] * sx * hx + tz * sz * hz];
      const a0 = e(a, -1, -1, ax, az), a1 = e(a, 1, -1, ax, az), a2 = e(a, 1, 1, ax, az), a3 = e(a, -1, 1, ax, az);
      const b0 = e(b, -1, -1, bx, bz), b1 = e(b, 1, -1, bx, bz), b2 = e(b, 1, 1, bx, bz), b3 = e(b, -1, 1, bx, bz);
      B.vierW(a0, a1, b1, b0);
      B.vierW(a1, a2, b2, b1);
      B.vierW(a2, a3, b3, b2);
      B.vierW(a3, a0, b0, b3);
      B.vierW(a0, a1, a2, a3);
      B.vierW(b0, b1, b2, b3);
    };
    // Ein Vieleck als Scheibe (der Hut).
    const scheibe = (cy, cz, r, hoch, ecken = 8) => {
      const unten = [];
      const oben = [];
      for (let j = 0; j < ecken; j += 1) {
        const w = (j / ecken) * Math.PI * 2;
        unten.push(W(Math.cos(w) * r, cy, cz + Math.sin(w) * r));
        oben.push(W(Math.cos(w) * r, cy + hoch, cz + Math.sin(w) * r));
      }
      const mu = W(0, cy, cz);
      const mo = W(0, cy + hoch, cz);
      for (let j = 0; j < ecken; j += 1) {
        const n = (j + 1) % ecken;
        B.vierW(unten[j], unten[n], oben[n], oben[j]);
        B.dreiW(oben[j], oben[n], mo);
        B.dreiW(unten[j], unten[n], mu);
      }
    };

    // Beine.
    [[-1, bl], [1, br]].forEach(([seite, b]) => {
      const hx = seite * 0.105;
      const knie = W(hx, b.ky, b.kz);
      const fuss = W(hx, b.fy, b.fz);
      B.farbe(HOSE);
      glied(W(hx, py + 0.02, 0), knie, 0.088, 0.095, 0.07, 0.078);
      glied(knie, W(hx, lerp(b.ky, b.fy, 0.55), lerp(b.kz, b.fz, 0.55)), 0.068, 0.075, 0.058, 0.064);
      B.farbe(STIEFEL);
      glied(W(hx, lerp(b.ky, b.fy, 0.5), lerp(b.kz, b.fz, 0.5)), fuss, 0.062, 0.068, 0.056, 0.06);
      glied(W(hx, b.fy - 0.02, b.fz - 0.03), W(hx, b.fy - 0.02 + 0.2 * Math.sin(b.w), b.fz + 0.2 * Math.cos(b.w)), 0.058, 0.045, 0.05, 0.034);
    });
    // Rumpf: die rote Weste, darüber der Hemdkragen.
    const t = h[8];
    const ny = py + 0.5 * Math.cos(t);
    const nz = 0.5 * Math.sin(t);
    B.farbe(HOSE);
    glied(W(0, py - 0.06, 0), W(0, py + 0.1 * Math.cos(t), 0.1 * Math.sin(t)), 0.15, 0.105, 0.155, 0.105);
    B.farbe(WESTE);
    glied(W(0, py + 0.08 * Math.cos(t), 0.08 * Math.sin(t)), W(0, py + 0.47 * Math.cos(t), 0.47 * Math.sin(t)), 0.158, 0.108, 0.2, 0.115);
    B.farbe(HEMD);
    glied(W(0, py + 0.45 * Math.cos(t), 0.45 * Math.sin(t)), W(0, ny + 0.03, nz), 0.19, 0.1, 0.1, 0.08);
    // Arme.
    [[-1, h[4], h[6]], [1, h[5], h[7]]].forEach(([seite, b, e]) => {
      const sx = seite * 0.235;
      const sy = ny - 0.05;
      const ey = sy - 0.27 * Math.cos(b);
      const ez = nz + 0.27 * Math.sin(b);
      const w = b + e;
      const hy = ey - 0.25 * Math.cos(w);
      const hz = ez + 0.25 * Math.sin(w);
      B.farbe(HEMD);
      glied(W(sx, sy, nz), W(sx + seite * 0.02, ey, ez), 0.056, 0.058, 0.046, 0.048);
      glied(W(sx + seite * 0.02, ey, ez), W(sx + seite * 0.02, hy, hz), 0.046, 0.048, 0.038, 0.04);
      B.farbe(HAUT);
      glied(W(sx + seite * 0.02, hy, hz), W(sx + seite * 0.02, hy - 0.08 * Math.cos(w), hz + 0.08 * Math.sin(w)), 0.036, 0.042, 0.03, 0.036);
    });
    // Kopf und Strohhut.
    const ky = ny + 0.17 * Math.cos(t * 0.5);
    const kz = nz + 0.17 * Math.sin(t * 0.5);
    B.farbe(HAUT);
    glied(W(0, ny, nz), W(0, ky, kz), 0.05, 0.05, 0.05, 0.05);
    B.kugelW(W(0, ky, kz), 0.128);
    B.farbe(STROH);
    scheibe(ky + 0.075, kz, 0.31, 0.028);
    scheibe(ky + 0.1, kz, 0.15, 0.115);
    B.farbe(BAND);
    scheibe(ky + 0.1, kz, 0.156, 0.04);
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
      // Der Blick in den nächsten Gang.
      const st = welt.st[lf.st];
      const q = lf.s - st.s0;
      const fenster = fensterBei(Math.max(lf.v, V0));
      if (!lf.fest && q > st.L - fenster && q < st.L) {
        const k = glatt((q - (st.L - fenster)) / fenster) * 1.5;
        zx += DZ[st.d] * st.kurve * k;
        zz += -DX[st.d] * st.kurve * k;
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
  const figur = { x: 0, y: 0, z: 0, gier: 0, h: haltung, nick: 0, boden: true };
  const geistFigur = { x: 0, y: 0, z: 0, gier: 0, h: haltungGeist, nick: 0, boden: true };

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

  // Die Haltung des Jungen aus dem, was er gerade tut.
  function haltungStellen() {
    const lf = state.lf;
    const f = figur;
    f.nick = 0;
    f.boden = !lf.luft;
    if (state.schritt === "sturz" && state.sturz) {
      const sz = state.sturz;
      const t = sz.zeit;
      const k = 1 - Math.exp(-t * 7);
      const vor = [Math.sin(sz.gier), Math.cos(sz.gier)];
      haltungLauf(lf.lauf, sz.v, haltung);
      f.boden = false;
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
        // An die Hecke oder den Balken: Es wirft ihn auf den Rücken.
        mische(haltung, H_PRALL, k);
        const weit = -(sz.warum === "kopf" ? -0.6 : 0.9) * (1 - Math.exp(-t * 4));
        f.x = sz.x + vor[0] * weit;
        f.z = sz.z + vor[1] * weit;
        f.nick = -1.5 * glatt(t / 0.42);
        f.y = Math.max(sz.y * (1 - glatt(t / 0.3)), 0) + 0.2 * Math.max(0, Math.sin(Math.min(1, t / 0.45) * Math.PI)) - 0.3 * glatt(t / 0.45);
      }
      f.gier = sz.gier;
      return;
    }
    laeuferOrt(L_ORT);
    f.x = L_ORT.x;
    f.z = L_ORT.z;
    f.gier = L_ORT.gier;
    f.y = lf.y;
    if (state.schritt === "start") {
      for (let i = 0; i < 10; i += 1) haltung[i] = H_STEH[i];
      haltung[9] += 0.008 * Math.sin(state.zeit * 2.2);
      return;
    }
    haltungLauf(lf.lauf, lf.v, haltung);
    mische(haltung, H_STEH, 1 - glatt(state.uhr / 0.35));
    if (lf.luft) mische(haltung, H_LUFT, glatt(lf.y / 0.4));
    else if (lf.rutsch > 0) {
      const k = Math.min(glatt(lf.rutschSeit / 0.1), glatt(lf.rutsch / 0.12));
      mische(haltung, H_RUTSCH, k);
    } else {
      // Gelandet: Er federt kurz ein.
      const seit = state.uhr - lf.landUhr;
      if (seit < 0.16) haltung[9] -= 0.09 * Math.sin((seit / 0.16) * Math.PI);
    }
  }

  // Was leuchtet und was stiebt, als Funken in einen Speicher.
  function funkenSammeln(von, bis) {
    funkenZahl = 0;
    const t = state.zeit;
    const lf = state.lf;
    // Der Schatten unter ihm – daran sieht man, wie hoch er springt.
    if (!(state.sturz?.warum === "wasser" && state.sturz.zeit > 0.25)) {
      const hoch = clamp(figur.y, 0, 2);
      funke(figur.x, 0.025, figur.z, 0.62 - hoch * 0.12, 0, 0, 0.02, 0.5 - hoch * 0.14, 1);
    }
    for (let i = von; i <= bis; i += 1) {
      const st = welt.st[i];
      if (!st?.netz) continue;
      for (const l of st.netz.lichter) {
        const fl = 0.9 + 0.1 * Math.sin(t * (7 + (l.n % 5)) + l.n * 2.1);
        if (l.art === "laterne") {
          funke(l.x, l.y, l.z, l.gross * 1.15, 1.0, 0.62, 0.25, -0.5 * fl);
          funke(l.x, l.y, l.z, 0.5, 1.0, 0.86, 0.6, -0.95);
        } else if (l.art === "kerze") {
          funke(l.x, l.y, l.z, l.gross, 1.0, 0.66, 0.26, -0.75 * fl);
          funke(l.x, 0.03, l.z, 1.05, 1.0, 0.56, 0.2, -0.16 * fl, 1);
        } else {
          const nah = glatt((Math.hypot(l.x - kam.x, l.y - kam.y, l.z - kam.z) - 2.9) / 2.4);
          if (nah > 0.02) funke(l.x, l.y, l.z, l.gross, 1.0, 0.74, 0.36, -0.9 * fl * nah);
        }
      }
      // Glühwürmchen: über dem Parterre, im Gang, über den Hecken.
      const zahl = ruhig() ? 4 : 9;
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
        funke(x, y, z, 0.2, 0.8, 1.0, 0.36, -1.1 * an * an);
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

  function zeichneWelt() {
    if (!bild.ok || bild.verloren) return;
    const lf = state.lf;
    const von = Math.max(0, lf.st - 1);
    const bis = lf.st + 3;
    weltBis(bis + 1);
    for (let i = von; i <= bis; i += 1) if (!welt.st[i].netz) stueckBauen(i);
    for (let i = Math.max(0, von - 3); i < von; i += 1) stueckWeg(welt.st[i]);

    haltungStellen();
    figurBauer.leer();
    figurBauen(figurBauer, figur);

    // Die Gegner (geist.js): Figuren aus Licht, im Gleichschritt – darum
    // leicht zur Seite gesetzt.
    geisterOrte.length = 0;
    geisterTeile.length = 0;
    geistBauer.leer();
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
        const gf = geistFigur;
        gf.gier = G_ORT.gier;
        gf.x = G_ORT.x + Math.cos(G_ORT.gier) * seite;
        gf.z = G_ORT.z - Math.sin(G_ORT.gier) * seite;
        gf.y = Math.max(0, o.b / 100);
        gf.nick = 0;
        gf.boden = wie !== 2;
        const v = tempoBei(s);
        if (wie === 0) for (let j = 0; j < 10; j += 1) haltungGeist[j] = H_STEH[j];
        else haltungLauf((s / (2.2 + 0.24 * v)) * Math.PI * 2 + nr * 1.7, v, haltungGeist);
        if (wie === 2) mische(haltungGeist, H_LUFT, glatt(gf.y / 0.4));
        if (wie === 3) mische(haltungGeist, H_RUTSCH, 1);
        if ((c >> 2) & 7) { mische(haltungGeist, H_PRALL, 1); gf.nick = -1.4; gf.y = -0.25; gf.boden = false; }
        const start = geistBauer.ecken();
        figurBauen(geistBauer, gf);
        geisterTeile.push({ start, zahl: geistBauer.ecken() - start, farbe: farbeAus(o.farbe), blass: o.blass, x: gf.x, y: gf.y, z: gf.z, name: o });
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

    const P = bild.prog.welt;
    gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.ort("uPV"), false, kam.pv);
    gl.uniform3f(P.ort("uKam"), kam.x, kam.y, kam.z);
    gl.uniform1i(P.ort("uRausch"), 0);
    gl.uniform1f(P.ort("uZeit"), state.zeit);
    gl.uniform4fv(P.ort("uLampe"), lampen);
    gl.uniform1f(P.ort("uGeist"), 0);
    gl.uniform1f(P.ort("uHell"), 0);
    for (let i = von; i <= bis; i += 1) {
      const n = welt.st[i].netz;
      gl.bindVertexArray(n.vao);
      gl.drawArrays(gl.TRIANGLES, 0, n.n);
    }
    // Der Junge: ein wenig heller als der Garten, damit er nie untergeht.
    const fd = figurBauer.daten();
    gl.bindVertexArray(bild.figur.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, bild.figur.p);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, fd);
    gl.uniform1f(P.ort("uHell"), 0.16);
    gl.drawArrays(gl.TRIANGLES, 0, figurBauer.ecken());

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
      const gd = geistBauer.daten();
      gl.bindVertexArray(bild.geister.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, bild.geister.p);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, gd);
      for (const gt of geisterTeile) {
        gl.uniform1f(P.ort("uGeist"), gt.blass);
        gl.uniform3f(P.ort("uGeistFarbe"), gt.farbe[0], gt.farbe[1], gt.farbe[2]);
        gl.drawArrays(gl.TRIANGLES, gt.start, gt.zahl);
      }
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
  }

  const FIGUR_ECKEN = 2600;

  function grafikBauen() {
    bild.prog.welt = programm("Welt", WELT_VS, WELT_FS);
    bild.prog.himmel = programm("Himmel", HIMMEL_VS, HIMMEL_FS);
    bild.prog.funke = programm("Funke", FUNKE_VS, FUNKE_FS);
    bild.figur = puffer([3, 4], FIGUR_ECKEN, gl.DYNAMIC_DRAW);
    bild.geister = puffer([3, 4], FIGUR_ECKEN * 6, gl.DYNAMIC_DRAW);
    bild.funken = puffer([3, 3, 1, 4], FUNKEN_MAX * 6, gl.STREAM_DRAW);
    bild.leer = gl.createVertexArray();
    const r = rauschBild();
    bild.rausch = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, bild.rausch);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, r.N, r.N, 0, gl.RGBA, gl.UNSIGNED_BYTE, r.px);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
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

  function zeichnen() {
    zeichneWelt();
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

  // Flüssig geht vor scharf: Kommen die Bilder zu langsam, wird die Welt mit
  // weniger Bildpunkten gezeichnet (Namen und Hinweise darüber bleiben
  // scharf) – und wieder mit mehr, wenn lange Luft war.
  function gueteTakt(sekunden) {
    if (view.fest || !bild.ok) return;
    if (sekunden > 0.027) view.langsam += sekunden;
    else view.langsam = Math.max(0, view.langsam - sekunden * 0.5);
    if (sekunden < 0.0185) view.schnell += sekunden;
    else view.schnell = 0;
    let neu = view.guete;
    if (view.langsam > 1.2) neu = Math.max(0.5, view.guete - 0.15);
    else if (view.schnell > 8) neu = Math.min(1, view.guete + 0.1);
    if (neu === view.guete) return;
    view.guete = neu;
    view.langsam = 0;
    view.schnell = 0;
    view.cssW = 0;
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
    if (lf.s < e.von - 0.3 * lf.v) return;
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
  function takt(dt) {
    state.zeit += dt;
    const lf = state.lf;
    if (state.stoss > 0) state.stoss = Math.max(0, state.stoss - dt * 2.4);

    if (state.phase === "zuschauen") {
      zuschauenTakt(dt);
    } else if (state.phase === "spiel" && state.schritt === "lauf") {
      physik(dt);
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

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const echt = (now - last) / 1000;
    const dt = Math.min(0.05, echt);
    last = now;
    if (state.phase === "spiel" || state.phase === "zuschauen") gueteTakt(echt);
    messen();
    takt(dt);
    kameraStellen(dt);
    zeichnen();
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
    weltNeu();
    kam.neu = true;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt hk-prompt", BERUEHRUNG
      ? "Wischen: links und rechts abbiegen, hoch springen, runter rutschen."
      : "Pfeiltasten: links und rechts abbiegen, hoch springen, runter rutschen.");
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
    kopf: "Am Rosenbogen angestossen",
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
    host, spiel: "hedgeRun", fassung: "t1", zufall, einheit: "m", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    // Alle sind gleich schnell unterwegs, das Tempo hängt nicht am Spieler:
    // Ein Platz unter allen sagt während der Runde nichts (gleichschritt).
    gegner = window.LernappGeist?.fuer?.({ spiel: "hedgeRun", host, art: "tempo", fassung: "t1", alle: true, zufall, gleichschritt: true }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Wischen irgendwo aufs Bild. Der Wisch gilt, sobald der Finger weit genug
  // gezogen hat – nicht erst beim Loslassen. Danach zählt der Ort als neuer
  // Anfang: Wer ohne abzusetzen weiterzieht, wischt noch einmal (in eine
  // andere Richtung sofort, in dieselbe nach einem neuen Ansatz).
  const finger = { id: null, x: 0, y: 0, zuletzt: "", uhr: 0 };
  const GEGEN = { l: "r", r: "l", h: "t", t: "h" };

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
    wisch(art);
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
    wischBewegt(event.clientX, event.clientY, performance.now());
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
    if (art !== "los") wisch(art);
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); klangAus(); });

  // Für die Prüfskripte und die Vorführung.
  window.LernappHeckenlaeufer = {
    HB, HOF, RUND, SPAET, PRALL, SICHT, V0, V1, T_SPRUNG, T_RUTSCH, VORMERK, TAKT, AB_SPRUNG, AB_RUTSCH, AB_DICHT, AB_KOMBI,
    state, view, welt, kam, takt, physik, wisch, losGehts, naechstes, kursText, weltBis, tempoBei, fensterBei, leseBei, luftBei,
    // Ein fester Garten für alle folgenden Runden (null: wieder gewürfelt).
    halte(saat) { zufall.halte(saat); },
    laeuferOrt, imBild, geister: geisterOrte,
    // Scharf bleiben, auch wenn der Rechner langsam zeichnet (Vorführung).
    guete(wert) { view.guete = clamp(wert, 0.5, 1); view.fest = true; view.cssW = 0; },
  };
})();
