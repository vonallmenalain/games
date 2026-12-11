/*
 * fischteich.js – Fischteich: Wer zuerst kam, geht zuerst.
 *
 * Fische schwimmen einer nach dem anderen vom Rand in den Teich, bleiben eine
 * Weile und schwimmen wieder hinaus – in derselben Reihenfolge, in der sie
 * gekommen sind. Wer einen antippt, hat ihn: Er taucht weg. Entwischt einer,
 * den man nicht hatte, ist die Runde vorbei. Ein Punkt je Fisch.
 *
 * Der Anfang ist ruhig: Ein Fisch steht im Teich, bis zum ersten Tipp; der
 * zweite und der dritte kommen je gut eine Sekunde später, und die ersten
 * schwimmen langsam in sanften Bögen. Ab dem achten Fisch zieht es an,
 * stetig und ohne Stufe (KURVE): Die Fische kommen dichter, bleiben kürzer,
 * schwimmen schneller und unruhiger – Zickzack, Haken, Spurts.
 *
 * Wer zuerst kam, geht zuerst, mindestens ABGANG_ABSTAND nach dem vor ihm:
 * Der älteste, den man noch nicht hat, ist immer der dringendste. Dass einer
 * geht, sieht man ihm gut eine Sekunde vorher an – er dreht zum Rand, schlägt
 * schneller mit dem Schwanz und zieht an.
 *
 * Ein Tipp ins leere Wasser kostet ein kurzes Zögern (ZOEGERN_MS): So lange
 * fängt kein Tipp. Sonst wäre Trommeln mit zwei Fingern besser als Zielen.
 *
 * Getroffen ist ein Fisch grosszügig: in einer Ellipse um die Figur, gut ein
 * Drittel grösser als sie und nie kleiner als ein Finger – und auch dort, wo
 * er eben noch war (NACHLAUF). Ein Finger landet, wo man den Fisch gesehen
 * hat, nicht wo er inzwischen ist.
 *
 * Der Strom kommt ganz aus der Saat (zufall.js, neuerStrom): wann welcher
 * Fisch kommt, wie er aussieht und seine ganze Bahn bis hinaus – als
 * Wegpunkte mit Zeiten, dazwischen ein weicher Bogen (Hermite). Wo ein Fisch
 * ist, folgt aus der Uhr der Runde, nicht aus dem Bild davor. Was der Spieler
 * tut, ändert am Strom nichts – er nimmt nur Fische heraus: Im Turnier
 * schwimmt für alle derselbe Fisch dieselbe Bahn, und wer zuschaut – im
 * Multiplayer oder einen Lauf aus der Hall of Fame –, sieht dieselbe Runde.
 *
 * Bühne, Knöpfe und Bestenliste kommen aus game-shell.js; hier steht nur die
 * Regel und das Schwimmen.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "pond") return;

  // ---------------------------------------------------------------------------
  // Die Kurve
  // ---------------------------------------------------------------------------
  // Alles, was schwerer wird, als Stützpunkte über die Zeit der Runde (in
  // Sekunden, ab dem ersten Tipp); dazwischen linear, nach dem letzten bleibt
  // der Wert. Bis zur achten Sekunde – den ersten sieben, acht Fischen –
  // bleibt alles ruhig, danach steigt es stetig: kein Schritt, keine Stufe.
  // Nach einer Minute ist es für jeden schwer, nach anderthalb kaum zu halten.
  const KURVE = {
    // Wie lange es bis zum nächsten Fisch dauert (Sekunden; jeder einzelne
    // 0,85- bis 1,15-mal so lange).
    abstand: [[0, 1.2], [8, 1.2], [15, 1.1], [30, 0.94], [45, 0.81], [60, 0.71], [80, 0.61], [100, 0.54], [130, 0.47]],
    // Wie lange einer bleibt, vom Hereinschwimmen, bis er abdreht (Sekunden).
    bleiben: [[0, 5], [8, 5], [20, 4.5], [40, 3.8], [60, 3.3], [90, 2.9], [130, 2.6]],
    // Vom Abdrehen, bis er mit der Mitte am Rand ist (Sekunden): So lange
    // sieht man ihm an, dass er geht.
    abgang: [[0, 1.25], [8, 1.25], [60, 1.1], [100, 1.0]],
    // Das Reisetempo in Teichbreiten je Sekunde.
    tempo: [[0, 0.075], [8, 0.075], [15, 0.095], [30, 0.14], [45, 0.18], [60, 0.22], [80, 0.26], [100, 0.29], [130, 0.32]],
    // Wie unruhig: 0 sanfte Bögen, 1 Zickzack, scharfe Haken und oft ein
    // Spurt (wandern).
    unruhe: [[0, 0], [8, 0], [15, 0.12], [30, 0.36], [45, 0.56], [60, 0.72], [80, 0.86], [100, 0.94], [130, 1]],
  };

  function kurve(name, t) {
    const punkte = KURVE[name];
    if (t <= punkte[0][0]) return punkte[0][1];
    for (let i = 1; i < punkte.length; i += 1) {
      const [t1, w1] = punkte[i];
      if (t <= t1) {
        const [t0, w0] = punkte[i - 1];
        return w0 + ((w1 - w0) * (t - t0)) / (t1 - t0);
      }
    }
    return punkte[punkte.length - 1][1];
  }

  // Der erste steht schon im Teich; der zweite und der dritte kommen je so
  // viel später (Sekunden). Danach gilt KURVE.abstand.
  const ERSTE_ABSTAENDE = [1.2, 1.2];
  // So weit gehen zwei Fische mindestens auseinander (Sekunden) – auch wenn
  // sie dicht nacheinander kamen und die Fische später kürzer bleiben.
  const ABGANG_ABSTAND = 0.45;
  // So weit hinter dem Rand beginnt und endet eine Bahn (in Teichbreiten):
  // weit genug, dass dort nichts mehr vom Fisch zu sehen ist.
  const AUSSEN = 0.13;
  // Innerhalb dieses Rands bleiben die Wegpunkte – der Fisch soll ganz zu
  // sehen sein, solange er nicht kommt oder geht.
  const RAND_X = 0.12;
  const RAND_Y = 0.13;
  // Senkrecht etwas kürzere Strecken: Die meisten Teiche stehen hochkant,
  // und dort wäre dieselbe Strecke in Teichhöhen ein weiter Weg.
  const KY = 0.8;
  // Eine Farbe kommt erst wieder, wenn ihr letzter Fisch so lange weg ist.
  const FARB_PAUSE = 0.8;
  // Wie weit im Voraus der Strom gebaut wird (Sekunden).
  const VORLAUF = 2.5;

  // Zwölf Farben, jede mit ihrem Muster. Im Teich ist jede Farbe nur einmal,
  // solange es geht – so lässt sich einer mit den Augen verfolgen.
  const FISCHE = [
    { id: "rot", farbe: "rote", body: "#e2694f", fin: "#b9452c", muster: "streifen" },
    { id: "gelb", farbe: "gelbe", body: "#f0b429", fin: "#c08710", muster: "punkte" },
    { id: "gruen", farbe: "grüne", body: "#5fb87a", fin: "#3a8a53", muster: "keins" },
    { id: "blau", farbe: "blaue", body: "#4a90d9", fin: "#2c68a8", muster: "streifen" },
    { id: "lila", farbe: "lila", body: "#9a6fd0", fin: "#6c45a6", muster: "punkte" },
    { id: "orange", farbe: "orange", body: "#ef8f3c", fin: "#c4661a", muster: "keins" },
    { id: "tuerkis", farbe: "türkise", body: "#3fb8b8", fin: "#228d8d", muster: "streifen" },
    { id: "rosa", farbe: "rosa", body: "#ef86a8", fin: "#c4587c", muster: "punkte" },
    { id: "braun", farbe: "braune", body: "#b1854f", fin: "#855e31", muster: "keins" },
    { id: "grau", farbe: "graue", body: "#8d9aa8", fin: "#66727f", muster: "streifen" },
    { id: "hellgruen", farbe: "hellgrüne", body: "#a8cf5c", fin: "#7ea431", muster: "punkte" },
    { id: "dunkelblau", farbe: "dunkelblaue", body: "#3a5f9e", fin: "#233f73", muster: "keins" },
  ];

  function aussehen(farbIndex) {
    const f = FISCHE[farbIndex];
    return { id: f.id, farbIndex, muster: f.muster, body: f.body, fin: f.fin, name: `der ${f.farbe} Fisch` };
  }

  // mulberry32, wie in zufall.js – als eigene Kopie, damit der Strom eine
  // reine Rechnung aus seiner Saat ist (auch für die Prüfskripte).
  function mulberry32(saat) {
    let a = saat >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  // Ein Winkel auf -π … π.
  const winkel = (w) => Math.atan2(Math.sin(w), Math.cos(w));

  // ---------------------------------------------------------------------------
  // Der Strom
  // ---------------------------------------------------------------------------
  /*
   * Ein Fisch ist eine Bahn: Wegpunkte { t, x, y } in Teichanteilen (0 bis 1,
   * draussen auch darüber hinaus), dazu die Geschwindigkeit an jedem (vx,
   * vy). Dazwischen rechnet ort() einen kubischen Bogen – so biegt der Fisch
   * weich ab, zieht an und bremst, ohne Bild für Bild etwas zu würfeln.
   *
   *   tIn    er beginnt hereinzuschwimmen (noch hinter dem Rand)
   *   tVoll  er ist drin
   *   tAb    er dreht ab zum Rand – ab hier sieht man, dass er geht
   *   tWeg   seine Mitte ist am Rand: Wer ihn bis dahin nicht hat, verliert
   *   tAus   er ist ganz draussen
   *
   * Gebaut wird der Strom Fisch für Fisch in der Reihenfolge, in der sie
   * kommen, immer ein Stück voraus (bis). Was er dafür würfelt, kommt aus der
   * eigenen Saat – in derselben Reihenfolge auf jedem Gerät. tWeg steigt mit
   * der Nummer, jedes um mindestens ABGANG_ABSTAND: Wer zuerst kam, geht
   * zuerst.
   */
  function neuerStrom(saat) {
    const rnd = mulberry32(saat >>> 0);
    const von = (a, b) => a + rnd() * (b - a);
    const ganz = (n) => Math.floor(rnd() * n);
    const fische = [];
    let naechste = 0;
    let kante = ganz(4);

    const imTeich = (t) => fische.filter((f) => f.tIn <= t && t < f.tWeg);

    // Eine Farbe, die gerade keiner im Teich hat. Sind alle zwölf da (erst
    // sehr spät, und nur, wenn keiner gefangen würde): die, deren letzter
    // Fisch als erster geht.
    function waehleAussehen(t) {
      const belegt = new Map();
      fische.forEach((f) => {
        if (f.tWeg + FARB_PAUSE > t) belegt.set(f.look.farbIndex, Math.max(belegt.get(f.look.farbIndex) ?? -Infinity, f.tWeg));
      });
      const frei = FISCHE.map((_, i) => i).filter((i) => !belegt.has(i));
      if (frei.length) return aussehen(frei[ganz(frei.length)]);
      let beste = -1;
      belegt.forEach((tWeg, i) => { if (beste < 0 || tWeg < belegt.get(beste)) beste = i; });
      return aussehen(beste);
    }

    // Von einem Punkt aus weiter durch den Teich, bis die Zeit um ist: Strecke
    // um Strecke. Ruhig (unruhe 0) lange Strecken, die höchstens 30° abbiegen
    // – sanfte Bögen; am Rand dreht er so wenig wie möglich. Unruhig kürzere
    // Strecken, Haken bis 150°, oft im Zickzack (abwechselnd links und rechts)
    // und ab und zu ein Spurt. Ein scharfer Haken ist ein Wegpunkt, an dem der
    // Fisch kurz abbremst und in die neue Richtung schiesst (haken).
    function wandern(weg, richtung, bis) {
      let h = richtung;
      let p = weg[weg.length - 1];
      let dreh = rnd() < 0.5 ? 1 : -1;
      for (let n = 0; n < 400 && p.t < bis; n += 1) {
        const u = kurve("unruhe", p.t);
        const spurt = rnd() < 0.35 * u;
        const zick = !spurt && rnd() < 0.5 * u;
        const bogen = ((30 + 120 * u) * Math.PI) / 180;
        const laenge = spurt ? von(0.16, 0.26) : von(0.13, 0.24) * (1 - 0.45 * u);
        const tempo = kurve("tempo", p.t) * von(0.85, 1.15) * (spurt ? 2.2 : 1);
        let ziel = null;
        let r = h;
        for (let versuch = 0; versuch < 12 && !ziel; versuch += 1) {
          // Erst im eigenen Bogen; geht es dort nicht weiter (der Rand), alle
          // drei Versuche 30° weiter.
          const weite = Math.min(Math.PI, bogen + Math.floor(versuch / 3) * (Math.PI / 6));
          r = zick && versuch < 3 ? h - dreh * bogen * von(0.6, 1) : h + (rnd() * 2 - 1) * weite;
          const x = p.x + Math.cos(r) * laenge;
          const y = p.y + Math.sin(r) * laenge * KY;
          if (x >= RAND_X && x <= 1 - RAND_X && y >= RAND_Y && y <= 1 - RAND_Y) ziel = { x, y };
        }
        if (!ziel) {
          // Eingeklemmt in einer Ecke: ein Stück zur Mitte.
          ziel = { x: p.x + (0.5 - p.x) * 0.4, y: p.y + (0.5 - p.y) * 0.4 };
          r = Math.atan2(0.5 - p.y, 0.5 - p.x);
        }
        // Ein Haken nur bei einem, der schon unruhig ist – ein ruhiger biegt
        // auch am Rand im Bogen ab.
        const knick = winkel(r - h);
        if (n > 0 && u >= 0.25 && Math.abs(knick) > (75 * Math.PI) / 180) p.haken = true;
        if (knick) dreh = Math.sign(knick);
        h = r;
        const strecke = Math.hypot(ziel.x - p.x, ziel.y - p.y);
        p = { t: p.t + Math.max(0.12, strecke / tempo), x: ziel.x, y: ziel.y };
        weg.push(p);
      }
    }

    // Die Geschwindigkeit an jedem Wegpunkt: aus den Nachbarn (Catmull-Rom
    // über die Zeit), wo nicht schon eine steht. An einem Haken fast still –
    // dort bremst er und schiesst in die neue Richtung.
    function geschwindigkeiten(weg) {
      weg.forEach((p, k) => {
        if (p.vx !== undefined) return;
        const vor = weg[Math.max(0, k - 1)];
        const nach = weg[Math.min(weg.length - 1, k + 1)];
        if (p.haken && nach !== p) {
          const dt = Math.max(0.05, nach.t - p.t);
          p.vx = ((nach.x - p.x) / dt) * 0.3;
          p.vy = ((nach.y - p.y) / dt) * 0.3;
          return;
        }
        const dt = Math.max(0.05, nach.t - vor.t);
        p.vx = (nach.x - vor.x) / dt;
        p.vy = (nach.y - vor.y) / dt;
      });
    }

    // Abdrehen zum nächsten Rand und hinaus: von tAb (dem letzten Wegpunkt)
    // bis tWeg an den Rand, schneller werdend, dann ganz hinaus.
    function hinaus(weg, tWeg) {
      const letzter = weg[weg.length - 1];
      const dauer = tWeg - letzter.t;
      const abstand = [letzter.x, 1 - letzter.x, letzter.y, 1 - letzter.y];
      const rand = abstand.indexOf(Math.min(...abstand));
      const quer = von(-0.1, 0.1);
      const randPunkt = [
        { x: 0, y: clamp(letzter.y + quer, RAND_Y, 1 - RAND_Y) },
        { x: 1, y: clamp(letzter.y + quer, RAND_Y, 1 - RAND_Y) },
        { x: clamp(letzter.x + quer, RAND_X, 1 - RAND_X), y: 0 },
        { x: clamp(letzter.x + quer, RAND_X, 1 - RAND_X), y: 1 },
      ][rand];
      const aus = [[-1, 0], [1, 0], [0, -1], [0, 1]][rand];
      const tempo = (Math.hypot(randPunkt.x - letzter.x, randPunkt.y - letzter.y) / dauer) * 1.8 + 0.05;
      weg.push({ t: tWeg, x: randPunkt.x, y: randPunkt.y, vx: aus[0] * tempo, vy: aus[1] * tempo });
      weg.push({
        t: tWeg + AUSSEN / tempo,
        x: randPunkt.x + aus[0] * AUSSEN,
        y: randPunkt.y + aus[1] * AUSSEN,
        vx: aus[0] * tempo,
        vy: aus[1] * tempo,
      });
      return tWeg + AUSSEN / tempo;
    }

    // Der nächste Fisch: Er kommt (der erste steht schon im Teich, die
    // anderen schwimmen vom Rand herein, nie vom selben wie der vor ihnen),
    // schwimmt herum und geht – nicht vor dem, der vor ihm kam.
    function neuerFisch() {
      const nr = fische.length;
      const tIn = naechste;
      const look = waehleAussehen(tIn);
      let weg;
      let tVoll;
      let richtung;
      if (nr === 0) {
        const x = von(0.35, 0.65);
        const y = von(0.35, 0.6);
        richtung = von(0, Math.PI * 2);
        const v = kurve("tempo", 0);
        weg = [{ t: 0, x, y, vx: Math.cos(richtung) * v, vy: Math.sin(richtung) * v * KY }];
        tVoll = 0;
      } else {
        kante = (kante + 1 + ganz(3)) % 4;
        const u = von(0.2, 0.8);
        const tiefe = von(0.24, 0.36);
        const querX = clamp(u + von(-0.15, 0.15), RAND_X + 0.05, 1 - RAND_X - 0.05);
        const querY = clamp(u + von(-0.15, 0.15), RAND_Y + 0.05, 1 - RAND_Y - 0.05);
        const [p0, p1] = [
          [{ x: -AUSSEN, y: u }, { x: tiefe, y: querY }],
          [{ x: 1 + AUSSEN, y: u }, { x: 1 - tiefe, y: querY }],
          [{ x: u, y: -AUSSEN }, { x: querX, y: tiefe }],
          [{ x: u, y: 1 + AUSSEN }, { x: querX, y: 1 - tiefe }],
        ][kante];
        // Herein etwas flotter als er dann schwimmt – aber nie ein Strich.
        const tempo = 0.22 + 1.2 * kurve("tempo", tIn);
        const dauer = Math.max(0.5, Math.hypot(p1.x - p0.x, p1.y - p0.y) / tempo);
        tVoll = tIn + dauer;
        const vx = (p1.x - p0.x) / dauer;
        const vy = (p1.y - p0.y) / dauer;
        weg = [{ t: tIn, x: p0.x, y: p0.y, vx, vy }, { t: tVoll, x: p1.x, y: p1.y }];
        richtung = Math.atan2(vy, vx);
      }
      // Wann er geht: nach seiner Zeit im Teich – aber nie vor dem, der vor
      // ihm kam, und mindestens ABGANG_ABSTAND nach ihm.
      const abgang = kurve("abgang", tIn);
      const vor = fische[nr - 1];
      const tWeg = Math.max(tVoll + kurve("bleiben", tIn) + abgang, vor ? vor.tWeg + ABGANG_ABSTAND : 0);
      const tAb = tWeg - abgang;
      wandern(weg, richtung, tAb);
      geschwindigkeiten(weg);
      // Die Bahn bis tAb, dort abgeschnitten: Wo er dann ist und wie er
      // schwimmt, ist der Anfang des Abgangs.
      const dort = ort({ weg, k: 0 }, tAb);
      const bahn = weg.filter((p) => p.t < tAb - 0.08);
      bahn.push({ t: tAb, x: dort.x, y: dort.y, vx: dort.vx, vy: dort.vy });
      const tAus = hinaus(bahn, tWeg);
      const fisch = { nr, look, weg: bahn, k: 0, tIn, tVoll, tAb, tWeg, tAus };
      fische.push(fisch);
      naechste = nr < ERSTE_ABSTAENDE.length
        ? tIn + ERSTE_ABSTAENDE[nr] * von(0.95, 1.1)
        : tIn + kurve("abstand", tIn) * von(0.85, 1.15);
      return fisch;
    }

    neuerFisch();

    return {
      saat: saat >>> 0,
      fische,
      // Gebaut bis kurz nach t.
      bis(t) {
        for (let n = 0; n < 200 && naechste <= t + VORLAUF; n += 1) neuerFisch();
        return fische;
      },
      // Gebaut, bis es den Fisch nr gibt.
      bisNr(nr) {
        for (let n = 0; n < 2000 && fische.length <= nr; n += 1) neuerFisch();
        return fische[nr] || null;
      },
      imTeich,
    };
  }

  // Wo der Fisch zur Zeit t ist und wie schnell er schwimmt – der Bogen
  // zwischen zwei Wegpunkten (kubisch, Hermite). Vor dem ersten steht er
  // still, nach dem letzten schwimmt er geradeaus weiter.
  function ort(fisch, t) {
    const w = fisch.weg;
    const erster = w[0];
    if (t <= erster.t) return { x: erster.x, y: erster.y, vx: erster.vx, vy: erster.vy };
    const letzter = w[w.length - 1];
    if (t >= letzter.t) {
      const d = t - letzter.t;
      return { x: letzter.x + letzter.vx * d, y: letzter.y + letzter.vy * d, vx: letzter.vx, vy: letzter.vy };
    }
    let k = Math.min(fisch.k || 0, w.length - 2);
    while (k > 0 && w[k].t > t) k -= 1;
    while (k < w.length - 2 && w[k + 1].t <= t) k += 1;
    fisch.k = k;
    const a = w[k];
    const b = w[k + 1];
    const h = b.t - a.t;
    const s = (t - a.t) / h;
    const s2 = s * s;
    const s3 = s2 * s;
    const h00 = 2 * s3 - 3 * s2 + 1;
    const h10 = s3 - 2 * s2 + s;
    const h01 = -2 * s3 + 3 * s2;
    const h11 = s3 - s2;
    const d00 = 6 * s2 - 6 * s;
    const d10 = 3 * s2 - 4 * s + 1;
    const d01 = -6 * s2 + 6 * s;
    const d11 = 3 * s2 - 2 * s;
    return {
      x: h00 * a.x + h10 * h * a.vx + h01 * b.x + h11 * h * b.vx,
      y: h00 * a.y + h10 * h * a.vy + h01 * b.y + h11 * h * b.vy,
      vx: (d00 * a.x + d10 * h * a.vx + d01 * b.x + d11 * h * b.vx) / h,
      vy: (d00 * a.y + d10 * h * a.vy + d01 * b.y + d11 * h * b.vy) / h,
    };
  }

  // ---------------------------------------------------------------------------
  // Getroffen?
  // ---------------------------------------------------------------------------
  // Ein Finger landet, wo man den Fisch eben gesehen hat: Zwischen Sehen und
  // Aufsetzen vergehen gut 100 ms, und ein flinker Fisch ist dann eine halbe
  // Länge weiter. Deshalb zählt auch, wo er so lange vorher war (Sekunden).
  const NACHLAUF = [0, 0.04, 0.08, 0.12];

  // Wie die Figur liegt (zeige): Blickrichtung und Neigung aus dem Tempo in
  // Pixeln. Gespiegelt wird erst, wenn er wirklich zur anderen Seite
  // schwimmt – nicht bei jedem Zucken, wenn er gerade senkrecht zieht.
  function lageDerFigur(vx, vy, blick) {
    const v = Math.hypot(vx, vy);
    const b = v > 1 && Math.abs(vx) > v * 0.25 ? (vx < 0 ? -1 : 1) : blick;
    const neigung = v > 1 ? clamp((Math.atan2(vy, Math.abs(vx)) * 180) / Math.PI, -32, 32) : 0;
    return { blick: b, neigung };
  }

  /*
   * Wie gut ein Tipp bei (px, py) – in Pixeln im Teich – den Fisch zur Zeit t
   * trifft: 0 mitten drauf, unter 1 getroffen. Die Fläche ist eine Ellipse
   * längs der Figur: das 1,3-fache von Länge und Höhe, aber mindestens
   * MIN_TREFFER Pixel in jede Richtung – ein Finger ist breit. Gerechnet für
   * jeden Augenblick im NACHLAUF; zurück kommen der beste Wert (getroffen?)
   * und, zum Vergleichen mit Nachbarn, einer, der frühere Augenblicke etwas
   * schlechter stellt (wer jetzt unter dem Finger ist, geht vor).
   */
  const MIN_TREFFER = 26;

  function trefferWert(fisch, px, py, t, m) {
    const rx = Math.max(MIN_TREFFER, m.size * 0.54);
    const ry = Math.max(MIN_TREFFER, m.size * 0.27);
    let wert = Infinity;
    let rang = Infinity;
    NACHLAUF.forEach((dt) => {
      const tt = Math.max(fisch.tIn, t - dt);
      if (dt > 0 && tt === fisch.tIn && t - dt < fisch.tIn) return;
      const o = ort(fisch, tt);
      const lage = lageDerFigur(o.vx * m.width, o.vy * m.height, fisch.blick || 1);
      const dx = px - o.x * m.width;
      const dy = py - o.y * m.height;
      const w = (-lage.blick * lage.neigung * Math.PI) / 180;
      const lx = dx * Math.cos(w) - dy * Math.sin(w);
      const ly = dx * Math.sin(w) + dy * Math.cos(w);
      const roh = (lx / rx) ** 2 + (ly / ry) ** 2;
      wert = Math.min(wert, roh);
      rang = Math.min(rang, roh + 0.25 * (dt / NACHLAUF[NACHLAUF.length - 1]));
    });
    return { wert, rang };
  }

  /*
   * Welchen Fisch ein Tipp meint. Getroffen sind alle, deren Wert unter 1
   * liegt; gemeint ist der, auf dem der Finger am ehesten liegt (rang). Nur
   * wo zwei Figuren unter dem Finger übereinander liegen (beide im Kern, rang
   * unter KERN), gewinnt der dringendste – der, der zuerst geht: Dort kann
   * niemand auf den einen gezielt haben, und es ist der, an dem sonst die
   * Runde endet. Ein Fisch, der weiter weg liegt, wird nie dem vorgezogen,
   * auf den man getippt hat.
   */
  const KERN = 0.35;

  function waehleTreffer(kandidaten, px, py, t, m) {
    const getroffen = [];
    kandidaten.forEach((fisch) => {
      if (fisch.gefangen || t < fisch.tIn - 0.05 || t >= fisch.tWeg) return;
      const { wert, rang } = trefferWert(fisch, px, py, t, m);
      if (wert < 1) getroffen.push({ fisch, rang });
    });
    if (!getroffen.length) return null;
    const imKern = getroffen.filter((g) => g.rang < KERN);
    if (imKern.length > 1) return imKern.sort((a, b) => a.fisch.tWeg - b.fisch.tWeg)[0].fisch;
    return getroffen.sort((a, b) => a.rang - b.rang)[0].fisch;
  }

  // Für die Prüfskripte (und das Spielermodell, mit dem die Kurve abgestimmt
  // ist): die reine Rechnung, ohne Bühne.
  window.LernappFischteich = {
    KURVE, kurve, FISCHE, aussehen, neuerStrom, ort, trefferWert, waehleTreffer,
    ERSTE_ABSTAENDE, ABGANG_ABSTAND, NACHLAUF, MIN_TREFFER,
  };

  const host = document.querySelector("#ft-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  const art = window.LernappTrainArt;
  if (!host || !shellApi || !art) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;

  // Der Zufall: Ohne Turnier in der Adresse eine frische Saat je Runde, im
  // Turnier für alle dieselbe (zufall.js). Gezogen wird daraus nur eine Zahl
  // – die Saat des Stroms; alles Weitere rechnet neuerStrom daraus. Was nur
  // schön aussieht (Schwanzschlag, Spritzer), nimmt Math.random.
  const zufall = window.LernappZufall?.fuer?.("fishPond") || {
    fest: false, neu() {}, zahl: Math.random,
    ganz: (n) => Math.floor(Math.random() * n),
  };

  // Ein Tipp ins leere Wasser: So lange fängt danach kein Tipp. Kurz genug,
  // dass man es kaum merkt, wenn man zielt – lang genug, dass Trommeln mit
  // zwei Fingern weniger bringt als Zielen.
  const ZOEGERN_MS = 500;
  // So lange taucht ein gefangener Fisch weg: Häkchen, Spritzer, weg.
  const TAUCH_MS = 320;
  // Vom Ende der Runde bis zur Tafel – Zeit, zu sehen, welcher es war.
  const ENDE_MS = 900;

  // Wie viele, sagt das Wagen-Set: fünf im ersten, neun im zweiten (kids.js).
  const RUNS_FOR_DONE = window.LernappKids?.wagonRounds?.() || 5;
  const TOP_COUNT = 5;

  // ---------------------------------------------------------------------------
  // Bestenliste – lokal und in der Cloud
  // ---------------------------------------------------------------------------
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.fischteich", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  function recordRun(score) {
    return store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), score].sort((a, b) => b - a).slice(0, TOP_COUNT),
    }));
  }

  // ---------------------------------------------------------------------------
  // Ein Fisch als Bild
  // ---------------------------------------------------------------------------
  // Nach rechts schauend gezeichnet; wer nach links schwimmt, wird gespiegelt.
  // Der Schwanz schlägt für sich (styles.css, ft-schwanz) – schneller, sobald
  // der Fisch geht.
  function fischSvg(look) {
    const teile = [
      art.el("ellipse", { cx: 40, cy: 44, rx: 22, ry: 5, fill: "#0b3b57", opacity: 0.16 }),
      art.el("polygon", { class: "ft-schwanz", points: "5,31 23,19 25,32 23,45", fill: look.fin }),
      art.el("path", { d: "M38 19 q7 -10 15 -4 q-4 5 -3 9 z", fill: look.fin }),
      art.el("ellipse", { cx: 43, cy: 32, rx: 22, ry: 14, fill: look.body, stroke: look.fin, "stroke-width": 1.4 }),
    ];
    if (look.muster === "streifen") {
      teile.push(art.el("path", {
        d: "M36 20 q4 12 0 24 M46 19 q4 13 0 26",
        fill: "none", stroke: look.fin, "stroke-width": 3.6, "stroke-linecap": "round",
      }));
    } else if (look.muster === "punkte") {
      teile.push(art.el("circle", { cx: 38, cy: 27, r: 3.4, fill: look.fin }));
      teile.push(art.el("circle", { cx: 47, cy: 35, r: 3.4, fill: look.fin }));
      teile.push(art.el("circle", { cx: 36, cy: 38, r: 2.8, fill: look.fin }));
    }
    teile.push(art.el("path", { d: "M30 25 q12 -9 26 -2", fill: "none", stroke: "#ffffff", "stroke-width": 2.4, "stroke-linecap": "round", opacity: 0.35 }));
    teile.push(art.el("path", { d: "M48 36 q4 6 -2 9", fill: "none", stroke: look.fin, "stroke-width": 2, "stroke-linecap": "round" }));
    teile.push(art.el("circle", { cx: 57, cy: 28, r: 4.2, fill: "#fdfbf6" }));
    teile.push(art.el("circle", { cx: 58, cy: 28, r: 2.2, fill: "#2b3440" }));
    return art.el("svg", { viewBox: "0 0 72 64", class: "ft-fisch-art", "aria-hidden": "true" }, teile);
  }

  function hakenSvg() {
    return art.el("svg", { viewBox: "0 0 24 24", class: "ft-haken", "aria-hidden": "true" }, [
      art.el("circle", { cx: 12, cy: 12, r: 11, fill: "#3fa34d" }),
      art.el("path", {
        d: "M6 12.5 10 17 18 8", fill: "none", stroke: "#fdfbf6",
        "stroke-width": 3, "stroke-linecap": "round", "stroke-linejoin": "round",
      }),
    ]);
  }

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  /*
   * phase      intro (der erste Fisch steht still, bis zum ersten Tipp), play,
   *            over, zuschauen, zuschauen-aus (der Lauf, dem zugeschaut wird,
   *            ist zu Ende)
   * strom      die Fische dieser Runde (neuerStrom)
   * fische     die, die gerade im Bild sind – mit ihrem Knopf (node); ein
   *            gefangener nur, solange er wegtaucht
   * zoegernBis bis wann nach einem Tipp ins Wasser kein Tipp fängt
   *            (performance.now)
   * t0         wann die Uhr der Runde losging (performance.now); t ist ihre
   *            Zeit in Sekunden im letzten Bild
   * ende       woran die Runde endete: { art: entwischt | weg | zeit, nr }
   */
  const state = { phase: "intro", punkte: 0, strom: null, fische: [], zoegernBis: 0, t0: 0, t: 0, ende: null, tafel: false };
  let shell = null;
  let prompt = null;
  let pond = null;
  let frame = null;
  let stepTimer = null;
  // Die Masse des Teichs, gemerkt – gelesen wird nur, wenn sich etwas ändert.
  let box = null;
  // Die Gegner (geist.js): Platz 1 und die eigene Bestmarke als Zielmarke.
  let gegner = null;
  // Die Aufzeichnung der Fänge (geist.js, zuege): Mit ihr lässt sich der Lauf
  // später aus der Hall of Fame anschauen.
  let aufnahme = null;
  // Wem zugeschaut wird: im Multiplayer nach dem eigenen Ende (live-spiel.js,
  // Zuschauen), oder ein Lauf aus der Hall of Fame (geist.js, zuschauer).
  let zuschauer = null;

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }

  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // Die Zeit der Runde jetzt (Sekunden) – vor dem ersten Tipp steht sie.
  const zeitJetzt = () => (state.phase === "play" ? Math.max(0, (performance.now() - state.t0) / 1000) : state.t);

  // ---------------------------------------------------------------------------
  // Klänge
  // ---------------------------------------------------------------------------
  // Unter allem blubbert leise der Teich, solange gefangen wird. Beim
  // Zuschauen nur bei einem Lauf aus der Hall of Fame: Dessen Ende kennt
  // das Spiel (weiter). Im Multiplayer endet das Zuschauen in live-spiel.js,
  // ohne dass es hier jemand erführe – das Blubbern liefe weiter.
  let teichKulisse = null;

  function teichAn() {
    if (teichKulisse?.laeuft) return;
    teichKulisse = klang()?.kulisse?.("fischteich.teich") || null;
    teichKulisse?.laut(0.8);
  }

  function teichAus() {
    teichKulisse?.stop();
    teichKulisse = null;
  }

  // Ein Fisch gefangen: Er blubbert.
  function fangKlang() {
    klang()?.ton?.("fischteich.fisch", { laut: 0.8 });
  }

  // Einer entwischt: der Fehler – ein eigener Klang für das Ende fehlt diesem
  // Spiel.
  function endeKlang() {
    teichAus();
    klang()?.ton?.("fischteich.fisch", { laut: 0.5 });
    klang()?.ton?.("fehler");
  }

  // ---------------------------------------------------------------------------
  // Der Teich
  // ---------------------------------------------------------------------------
  // Wasser mit ein paar Wellen und einem dunkleren Rand, sonst nichts. Seerosen
  // und Steine wären hier fehl am Platz: Wer zehn Fische verfolgt, soll nicht
  // auch noch entscheiden müssen, was davon ein Fisch ist.
  function buildPond() {
    const wrap = shell.el("div", "ft-pond");
    const back = art.el("svg", { class: "ft-pond-art", "aria-hidden": "true" }, [
      art.el("defs", {}, [
        // Ein weicher Verlauf statt zweier Wasserfarben: eine Kante quer durch
        // den Teich sähe aus wie ein Rand, an dem etwas endet.
        art.el("linearGradient", { id: "ft-wasser", x1: "0", y1: "0", x2: "0", y2: "1" }, [
          art.el("stop", { offset: "0%", "stop-color": "#6ec7e6" }),
          art.el("stop", { offset: "100%", "stop-color": "#3497c4" }),
        ]),
        // Die Wellen als Muster in Pixeln: Sie behalten ihre Form, ob der
        // Teich hochkant steht oder quer – gestreckt wären es Bögen.
        art.el("pattern", { id: "ft-wellen", width: 310, height: 230, patternUnits: "userSpaceOnUse" }, [
          art.el("path", {
            d: "M28 44 q15 -10 30 0 M196 92 q15 -10 30 0 M98 176 q15 -10 30 0",
            fill: "none", stroke: "#ffffff", "stroke-width": 3, "stroke-linecap": "round", opacity: 0.42,
          }),
        ]),
      ]),
      art.el("rect", { width: "100%", height: "100%", fill: "url(#ft-wasser)" }),
      art.el("rect", { width: "100%", height: "100%", fill: "url(#ft-wellen)" }),
    ]);
    wrap.append(back);
    // Getippt wird auf den Teich, nicht auf die Knöpfe der Fische: Welcher
    // gemeint ist, sagt die Figur (waehleTreffer) – nicht der Kasten um sie
    // herum. pointerdown, nicht click: Es zählt der Augenblick, in dem der
    // Finger aufsetzt.
    wrap.addEventListener("pointerdown", tippAufTeich);
    return wrap;
  }

  // Ein Ring im Wasser, wo getippt wurde (oder wo ein Fisch wegtaucht).
  function ring(x, y, klasse = "") {
    const r = shell.el("span", `ft-platsch${klasse ? ` ${klasse}` : ""}`);
    r.style.left = `${x}px`;
    r.style.top = `${y}px`;
    pond.append(r);
    window.setTimeout(() => r.remove(), 520);
  }

  // Wie gross der Teich ist und ein Fisch darin – in Pixeln. Gemerkt, bis
  // sich die Grösse ändert. Hochkant gut ein Fünftel der Breite (ein Fisch
  // ist dann etwa so lang wie eine Fingerkuppe breit, doppelt), quer
  // begrenzt die Höhe: Auf einem flachen Teich lägen grosse Fische sonst
  // ständig übereinander.
  function masse() {
    if (!box) {
      const b = pond?.getBoundingClientRect();
      if (!b || !b.width) return null;
      box = { width: b.width, height: b.height, size: Math.round(clamp(Math.min(b.width * 0.19, b.height * 0.21), 52, 104)) };
    }
    return box;
  }

  function neueMasse() {
    box = null;
    if (state.strom) zeige(state.t);
  }

  // ---------------------------------------------------------------------------
  // Im Bild
  // ---------------------------------------------------------------------------
  function knopfFuer(fisch) {
    const node = shell.el("button", "ft-fisch");
    node.type = "button";
    node.setAttribute("aria-label", fisch.look.name);
    node.append(fischSvg(fisch.look), hakenSvg());
    // Der Schwanz jedes Fischs schlägt in seinem eigenen Takt.
    node.style.setProperty("--ft-takt", `${(-Math.random() * 0.5).toFixed(2)}s`);
    // Mit der Tastatur: derselbe Fang.
    node.addEventListener("click", () => tap(fisch));
    if (state.phase !== "play" && state.phase !== "intro") node.disabled = true;
    fisch.node = node;
    fisch.groesse = 0;
    fisch.geht = false;
    fisch.blick = Math.cos(Math.atan2(fisch.weg[0].vy, fisch.weg[0].vx)) < 0 ? -1 : 1;
    if (fisch.gefangen) node.classList.add("is-gefangen");
    pond.append(node);
  }

  // Ein gefangener ist noch im Bild, solange er wegtaucht.
  const tauchtNoch = (fisch) => fisch.gefangen && performance.now() < (fisch.tauchtBis || 0);

  // Die Fische zur Zeit t: wer im Bild ist, bekommt einen Knopf, wer draussen
  // (oder weggetaucht) ist, verliert ihn, und jeder steht, wo seine Bahn ihn
  // hinführt.
  function zeige(t) {
    if (!pond || !state.strom) return;
    const m = masse();
    const alle = state.strom.bis(t);
    const imBild = [];
    alle.forEach((fisch) => {
      const da = t >= fisch.tIn - 0.05 && t < fisch.tAus && (!fisch.gefangen || tauchtNoch(fisch));
      if (!da) {
        if (fisch.node) { fisch.node.remove(); fisch.node = null; fisch.px = undefined; }
        return;
      }
      if (!fisch.node) knopfFuer(fisch);
      imBild.push(fisch);
    });
    state.fische = imBild;
    if (!m) return;
    imBild.forEach((fisch) => {
      const o = ort(fisch, t);
      const node = fisch.node;
      if (fisch.groesse !== m.size) {
        fisch.groesse = m.size;
        node.style.width = `${m.size}px`;
        node.style.height = `${Math.round(m.size * 0.9)}px`;
      }
      const lage = lageDerFigur(o.vx * m.width, o.vy * m.height, fisch.blick);
      fisch.blick = lage.blick;
      fisch.neigung = lage.blick * lage.neigung;
      fisch.px = o.x * m.width;
      fisch.py = o.y * m.height;
      node.style.transform = `translate3d(${(fisch.px - m.size / 2).toFixed(1)}px, ${(fisch.py - m.size * 0.45).toFixed(1)}px, 0)`;
      node.firstChild.style.transform = `scaleX(${fisch.blick}) rotate(${lage.neigung.toFixed(1)}deg)`;
      const geht = t >= fisch.tAb;
      if (geht !== fisch.geht) {
        fisch.geht = geht;
        node.classList.toggle("is-weg", geht);
      }
    });
  }

  function step(now) {
    frame = window.requestAnimationFrame(step);
    if (state.phase !== "play") return;
    const t = Math.max(0, (now - state.t0) / 1000);
    state.t = t;
    if (pruefeEntwischt(t)) return;
    zeige(t);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function neuerTeich() {
    shell.clear();
    prompt = shell.el("p", "cm-prompt ft-prompt", "Tippe jeden Fisch an, bevor er davonschwimmt – wer zuerst kam, geht zuerst.");
    pond = buildPond();
    box = null;
    shell.play.append(prompt, pond);
  }

  function zuruecksetzen() {
    Object.assign(state, { phase: "intro", punkte: 0, fische: [], zoegernBis: 0, t0: 0, t: 0, ende: null, tafel: false });
    state.strom = neuerStrom(Math.floor(zufall.zahl() * 4294967296));
    shell.setCount(0);
  }

  // Eine neue Runde: Der erste Fisch steht im Teich. Los geht es mit dem
  // ersten Tipp – im Multiplayer gleich, zum gemeinsamen Start.
  function startRun() {
    clearStep();
    stopLoop();
    shell.closeOverlay();
    zufall.neu();
    zuruecksetzen();
    neuerTeich();
    const sofort = Boolean(shell.live);
    shell.setPhase(sofort ? "play" : "intro");
    gegner?.runde();
    zeige(0);
    frame = window.requestAnimationFrame(step);
    if (sofort) beginne();
  }

  // Der erste Tipp: Ab jetzt läuft die Uhr der Runde. Im Turnier zählt ab
  // hier der Versuch (game-shell.js, setPhase).
  function beginne() {
    if (state.phase !== "intro") return;
    state.phase = "play";
    state.t0 = performance.now();
    state.t = 0;
    if (!shell.live) shell.setPhase("play");
    gegner?.los();
    aufnahme?.los();
    teichAn();
    // Im Multiplayer der Anfang als Zug – wer zuschaut, weiss dann, dass es
    // losging, auch bevor der erste Fisch gefangen ist.
    if (shell.live) meldeZug(0);
  }

  // Einer, den man nicht hatte, ist über den Rand: vorbei. Gefragt wird vor
  // jedem Bild und vor jedem Tipp – so zählt kein Tipp, der später kam. Wer
  // zuerst kam, geht zuerst: Es ist immer der älteste, den man nicht hat.
  function pruefeEntwischt(t) {
    if (state.phase !== "play" || !state.strom) return false;
    const weg = state.strom.bis(t).find((fisch) => !fisch.gefangen);
    if (!weg || weg.tWeg > t) return false;
    // Im Bild: der Augenblick, in dem er den Rand erreicht.
    state.t = weg.tWeg;
    zeige(weg.tWeg);
    ende("entwischt", weg);
    return true;
  }

  // Ein Finger setzt auf den Teich. Liegt er auf einem Fisch, ist der
  // gefangen; sonst ein Ring im Wasser und ein kurzes Zögern. Der Tipp, der
  // die Runde beginnt, kostet nichts, auch ins Wasser.
  function tippAufTeich(event) {
    if (state.phase !== "play" && state.phase !== "intro") return;
    const lage = pond.getBoundingClientRect();
    const px = event.clientX - lage.left;
    const py = event.clientY - lage.top;
    const jetzt = performance.now();
    if (state.phase === "play") {
      if (pruefeEntwischt(zeitJetzt())) return;
      if (jetzt < state.zoegernBis) { ring(px, py, "is-zoegern"); return; }
    }
    const m = masse();
    const fisch = m ? waehleTreffer(state.fische, px, py, zeitJetzt(), m) : null;
    if (fisch) { tap(fisch); return; }
    ring(px, py, state.phase === "play" ? "is-daneben" : "");
    if (state.phase === "intro") { beginne(); return; }
    state.zoegernBis = jetzt + ZOEGERN_MS;
  }

  // Ein Fisch ist gefangen – mit dem Finger (tippAufTeich), der Tastatur oder
  // aus einer Prüfung.
  function tap(fisch) {
    if (state.phase === "intro") beginne();
    if (state.phase !== "play" || !fisch || fisch.gefangen) return;
    const t = zeitJetzt();
    if (pruefeEntwischt(t)) return;
    // Noch nicht da oder schon über den Rand: kein Fisch zum Antippen.
    if (t < fisch.tIn - 0.05 || t >= fisch.tWeg) return;

    fisch.gefangen = true;
    state.punkte += 1;
    shell.setCount(state.punkte);
    gegner?.takt(state.punkte);
    fangKlang();
    kids()?.vibrate?.(14);
    gefangenBild(fisch);
    meldeZug(0);
  }

  // Er taucht weg: Häkchen, ein Spritzer, und in TAUCH_MS ist er fort.
  function gefangenBild(fisch) {
    fisch.tauchtBis = performance.now() + TAUCH_MS;
    const node = fisch.node;
    if (!node) return;
    node.classList.add("is-gefangen");
    if (fisch.px !== undefined) ring(fisch.px, fisch.py, "is-fang");
    window.setTimeout(() => {
      if (fisch.node === node) { node.remove(); fisch.node = null; fisch.px = undefined; }
    }, TAUCH_MS + 20);
  }

  // Woran die Runde endet: einer entwischt, die Seite verlassen (weg). Alles
  // bleibt stehen, wie es war; der Fisch, an dem es lag, bekommt einen roten
  // Ring.
  const ZUG_ENDE = { weg: 1, entwischt: 2 };

  function ende(artDesEndes, fisch) {
    if (state.phase !== "play") return;
    clearStep();
    stopLoop();
    state.phase = "over";
    state.ende = { art: artDesEndes, nr: fisch ? fisch.nr : -1 };
    if (fisch?.node) fisch.node.classList.add("is-entwischt");
    state.fische.forEach((other) => { if (other.node) other.node.disabled = true; });
    endeKlang();
    kids()?.vibrate?.([30, 40, 30]);
    meldeZug(ZUG_ENDE[artDesEndes] || 1);
    stepTimer = window.setTimeout(() => finish(artDesEndes, fisch), artDesEndes === "weg" ? 0 : ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Im Multiplayer: die eigenen Fänge für die anderen, ihre für einen selbst
  // ---------------------------------------------------------------------------
  /*
   * Ein Zug (live-spiel.js, zug; geist.js, zuege) – bei jedem Fang und am
   * Ende, immer der ganze Stand:
   *
   *   b   wie viele Fische vom ersten an lückenlos gefangen sind
   *   a   welche danach gefangen sind, als Bits (Fisch b + k ↔ 2^k)
   *   c   was: 0 gefangen (oder, im Multiplayer ohne Punkte, der Anfang),
   *       1 Seite verlassen, 2 einer entwischt – immer Fisch b, der erste,
   *       den man nicht hat: Wer zuerst kam, geht zuerst.
   *
   * Der Strom kommt aus derselben Saat, die Bahnen aus der Uhr: Wer zuschaut,
   * sieht dieselben Fische auf denselben Bahnen und welche der andere fängt.
   * Mehr als ein paar Bits braucht a nie – wer weiter als ein paar Fische
   * zurückliegt, dem ist der älteste längst entwischt.
   */
  function gefangenCode() {
    const fische = state.strom?.fische || [];
    let b = 0;
    while (b < fische.length && fische[b].gefangen) b += 1;
    let a = 0;
    for (let i = b + 1; i < fische.length && i - b < 52; i += 1) {
      if (fische[i].gefangen) a += 2 ** (i - b);
    }
    return { a, b };
  }

  function meldeZug(was) {
    if (zuschauer) return;
    const { a, b } = gefangenCode();
    const ort = { a, b, c: was };
    aufnahme?.zug(state.punkte, ort);
    const live = window.LernappLiveSpiel;
    if (shell?.live && live?.zug && live.gestartet?.()) live.zug(state.punkte, ort);
  }

  const zuschau = { gezeigt: "", frame: 0, tEnde: null };

  // Der Stand des anderen, wie ihn der letzte Zug sagt. sofort: Er liegt
  // schon zurück (beim Einsteigen) – dann ohne Wegtauchen und ohne Klang.
  function zeigeZug(probe, sofort) {
    if (!state.strom) return;
    const was = probe.c;
    const a = Math.max(0, probe.a);
    const b = Math.max(0, probe.b);
    let hoechster = b;
    for (let k = 0; k < 52 && 2 ** k <= a; k += 1) if (Math.floor(a / 2 ** k) % 2 === 1) hoechster = Math.max(hoechster, b + k);
    state.strom.bisNr(hoechster);
    let neu = 0;
    state.strom.fische.forEach((fisch, i) => {
      const hat = i < b || (i - b < 52 && Math.floor(a / 2 ** (i - b)) % 2 === 1);
      if (hat && !fisch.gefangen) {
        fisch.gefangen = true;
        neu += 1;
        if (!sofort) gefangenBild(fisch);
      }
    });
    if (neu && !sofort) fangKlang();
    if (was !== 0 && state.phase === "zuschauen") {
      const fisch = was === 2 ? state.strom.fische[b] : null;
      state.phase = "zuschauen-aus";
      state.ende = { art: was === 2 ? "entwischt" : "weg", nr: fisch ? fisch.nr : -1 };
      zuschau.tEnde = probe.t / 1000;
      if (fisch) zuschau.tEnde = Math.min(zuschau.tEnde, fisch.tWeg);
      state.t = zuschau.tEnde;
      zeige(zuschau.tEnde);
      if (fisch?.node) fisch.node.classList.add("is-entwischt");
      if (sofort) teichAus();
      else endeKlang();
    }
    state.punkte = probe.p;
    shell.setCount(probe.p);
  }

  function zuschauSchleife() {
    zuschau.frame = window.requestAnimationFrame(zuschauSchleife);
    const jetzt = zuschauer?.jetzt?.() || 0;
    // Ein Lauf aus der Hall of Fame: am Schluss die Tafel – und Ruhe im Teich.
    if (zuschauer?.weiter?.() === false) teichAus();
    const probe = zuschauer?.letzte?.(jetzt);
    if (probe) {
      const schluessel = `${probe.c}|${probe.a}|${probe.b}|${probe.p}`;
      if (schluessel !== zuschau.gezeigt) {
        zuschau.gezeigt = schluessel;
        zeigeZug(probe, jetzt - probe.t > 1500);
      }
    }
    if (state.phase !== "zuschauen") return;
    state.t = Math.max(0, jetzt / 1000);
    zeige(state.t);
  }

  // Ab jetzt der Teich des anderen: derselbe Strom, und welche er hat.
  function zuschauenStarten() {
    if (!zuschauer?.letzte) return;
    clearStep();
    stopLoop();
    shell.closeOverlay();
    zufall.neu();
    zuruecksetzen();
    shell.setPhase("play");
    state.phase = "zuschauen";
    zuschau.gezeigt = "";
    zuschau.tEnde = null;
    neuerTeich();
    zeige(0);
    zuschauer.los?.();
    if (!zuschauer.live) teichAn();
    else teichAus();
    if (!zuschau.frame) zuschau.frame = window.requestAnimationFrame(zuschauSchleife);
  }

  function runsText(runs) {
    const left = RUNS_FOR_DONE - runs;
    if (left <= 0) return "Dieses Spiel ist geschafft – der Wagen ist gebaut.";
    return left === 1
      ? "Noch eine Runde bis zum fertigen Wagen."
      : `Noch ${left} Runden bis zum fertigen Wagen.`;
  }

  const gross = (text) => text.charAt(0).toUpperCase() + text.slice(1);

  function endeText(artDesEndes, fisch) {
    if (artDesEndes === "entwischt" && fisch) return `${gross(fisch.look.name)} ist dir entwischt.`;
    if (artDesEndes === "weg") return "Weggeschaut – die Fische sind davongeschwommen.";
    return "Die Zeit ist um.";
  }

  function finish(artDesEndes, fisch) {
    if (zuschauer || state.tafel) return;
    state.tafel = true;
    clearStep();
    stopLoop();
    teichAus();
    if (state.phase === "play") {
      state.phase = "over";
      state.ende = { art: artDesEndes || "zeit", nr: -1 };
    }
    const punkte = state.punkte;
    const geist = aufnahme?.ende(gegner?.ende(punkte) || null) || null;
    const next = recordRun(punkte);
    shell.showResult({
      label: "Deine Fische",
      points: punkte,
      detail: endeText(artDesEndes, fisch),
      scores: next.scores,
      top: TOP_COUNT,
      note: { text: runsText(next.runs), done: next.runs >= RUNS_FOR_DONE },
      geist,
    });
  }

  // Für die Prüfskripte: die Welt der Runde als Text – im Turnier für alle
  // dieselbe.
  function weltText(bis = 40) {
    if (!state.strom) return "";
    return state.strom.bis(bis).filter((f) => f.tIn <= bis).map((f) => {
      const p = ort(f, f.tVoll + 0.5);
      return `${f.nr}:${f.look.id}@${f.tIn.toFixed(2)}/${f.tAb.toFixed(2)}/${f.tWeg.toFixed(2)}:${p.x.toFixed(3)},${p.y.toFixed(3)}`;
    }).join(" ");
  }

  // Im Multiplayer ist die Zeit um. Endete die Runde eben schon, kommt ihre
  // Tafel gleich von selbst (ende); wer zuschaut, hat keine.
  function liveStopp() {
    if (zuschauer || state.phase === "over") return;
    stopLoop();
    state.phase = "over";
    state.ende = { art: "zeit", nr: -1 };
    finish("zeit", null);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  // Kein Erklärbild und kein Startknopf: Der erste Fisch steht im Teich, und
  // der erste Tipp lässt ihn schwimmen.
  shell = shellApi.mount({
    host,
    title: "Fischteich",
    area: "konzentration",
    accent: "#00A5B5",
    accentDark: "#00707c",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    // Live-Modus: Die Runde beginnt zum gemeinsamen Start, nicht beim Laden.
    live: { los: startRun, stopp: liveStopp, zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "fishPond", fassung: "z3", zufall, zuege: true, nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "fishPond", host, art: "ziel" }) || null;
    aufnahme = window.LernappGeist?.zuege?.({ fassung: "z3", zufall }) || null;
  }

  // Wer einen Lauf anschaut, spielt keinen: Die Fische kommen mit dem Lauf.
  if (!shell.live && !zuschauer) startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Weggehen beendet die Runde. Ein Tab im Hintergrund bekommt keine Bilder,
  // aber die Uhr der Runde läuft weiter – beim Zurückkommen wären die Fische
  // längst über den Rand. Anhalten ginge auch, aber dann wäre jeder Wechsel
  // eine Pause, in der der Teich stillsteht und man in Ruhe nachdenkt.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.phase === "play") ende("weg", null);
  });

  window.addEventListener("resize", neueMasse);
  if (window.ResizeObserver) new ResizeObserver(() => { if (pond) neueMasse(); }).observe(host);
  window.addEventListener("orientationchange", neueMasse);
  window.addEventListener("pagehide", () => {
    clearStep();
    stopLoop();
    teichAus();
    if (zuschau.frame) window.cancelAnimationFrame(zuschau.frame);
    zuschau.frame = 0;
  });

  // Für die Prüfskripte und die Vorführung.
  Object.assign(window.LernappFischteich, {
    state, ZOEGERN_MS, TAUCH_MS, RUNS_FOR_DONE, weltText, beginne, tap, masse,
    zeit: zeitJetzt,
  });
})();
