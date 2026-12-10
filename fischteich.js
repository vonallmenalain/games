/*
 * fischteich.js – Fischteich: ein Strom von Fischen, jeder genau einmal.
 *
 * Fische schwimmen laufend vom Rand in den Teich, bleiben eine Weile und
 * schwimmen wieder hinaus. Jeden muss man genau einmal antippen, bevor er den
 * Teich verlässt: Entwischt einer, den man nicht hatte, ist die Runde vorbei –
 * und ebenso, wenn man einen zum zweiten Mal antippt. Gefangene Fische sehen
 * aus wie alle anderen und schwimmen weiter, bis ihre Zeit um ist; sie sind
 * die Falle. Was zählt, ist, wie viele Fische zusammenkommen: ein Punkt je
 * Fisch.
 *
 * Kein Schnitt zwischen Teichen: Der Strom wird fliessend dichter. Mit der
 * Zeit sind mehr Fische zugleich im Teich, sie bleiben kürzer, schwimmen
 * flinker, schlagen Haken und ziehen öfter kurz an, und sie kommen öfter im
 * Schwarm. Nach einer knappen halben Minute kommen Geschwister dazu – dieselbe
 * Farbe, ein anderes Muster –, ab einer knappen Minute Zwillinge, die sich gar
 * nicht mehr unterscheiden: Dann merkt man sich keine Farben mehr, man folgt
 * einem Fisch mit den Augen (KURVE).
 *
 * Ob ein Fisch gefangen ist, sieht man ihm nie an – das Häkchen blitzt nur
 * kurz auf. Dass er geht, sieht man jedem gleich an: Er dreht zum Rand,
 * schlägt schneller mit dem Schwanz und zieht an. Nach einem Fang zählt eine
 * Fünftelsekunde lang kein Tipp – genug gegen einen Doppeltipp aus Versehen,
 * zu kurz, um zu warten.
 *
 * Die Runde beginnt mit dem ersten Tipp in den Teich. Bis dahin stehen die
 * ersten sechs Fische still im Wasser – Zeit, sie anzuschauen.
 *
 * Der Strom kommt ganz aus der Saat (zufall.js, neuerStrom): wann welcher
 * Fisch kommt, wie er aussieht und seine ganze Bahn bis hinaus – als
 * Wegpunkte mit Zeiten, dazwischen ein weicher Bogen (Hermite). Wo ein Fisch
 * ist, folgt aus der Uhr der Runde, nicht aus dem Bild davor. Was der Spieler
 * tut, ändert am Strom nichts: Im Turnier schwimmt für alle derselbe Fisch
 * dieselbe Bahn, und wer zuschaut – im Multiplayer oder einen Lauf aus der
 * Hall of Fame –, sieht dieselbe Runde.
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
  // der Wert. Stetig, ohne Stufen – und hier nachzuziehen, ohne die Logik
  // anzufassen. Abgestimmt mit einem Spielermodell (Reaktions- und Zielzeit
  // je Tipp, Verwechseln beim Kreuzen ähnlicher Fische): Schon die ersten
  // Sekunden verlangen etwas, und wer gut ist, hält etwa eine Minute durch –
  // nicht mehrere.
  const KURVE = {
    // So viele Fische sind im Mittel zugleich im Teich.
    fische: [[0, 6], [30, 7.2], [60, 8.8], [100, 10.5], [160, 13]],
    // So lange bleibt ein Fisch im Mittel, vom Hereinschwimmen, bis er
    // abdreht (Sekunden; jeder einzelne 0,8- bis 1,25-mal so lange).
    bleiben: [[0, 6.2], [30, 5], [60, 4.2], [100, 3.6], [160, 3.2]],
    // Das Reisetempo in Teichbreiten je Sekunde.
    tempo: [[0, 0.15], [30, 0.19], [60, 0.23], [100, 0.27], [160, 0.31]],
    // Der Anteil der Strecken, auf denen ein Fisch kurz anzieht.
    spurt: [[0, 0.12], [60, 0.28], [120, 0.38]],
    // Wie scharf ein Fisch an einem Wegpunkt höchstens abbiegt (Grad).
    haken: [[0, 65], [60, 115], [120, 145]],
    // Vom Abdrehen, bis er am Rand ist (Sekunden): So lange bleibt, um einen
    // zu erwischen, der gerade geht.
    abgang: [[0, 1.5], [60, 1.3], [120, 1.15]],
    // Wie viele im Mittel zusammen hereinkommen.
    schwarm: [[0, 1.2], [40, 1.6], [90, 2.2], [150, 2.6]],
    // Der Anteil der Geschwister: dieselbe Farbe wie einer im Teich, ein
    // anderes Muster.
    geschwister: [[0, 0], [25, 0], [55, 0.3], [120, 0.4]],
    // Der Anteil der Zwillinge: genau wie einer im Teich.
    zwilling: [[0, 0], [55, 0], [90, 0.25], [160, 0.4]],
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

  // Die ersten sechs stehen schon im Teich. Der erste dreht nach gut fünf
  // Sekunden ab, die anderen je eine Sekunde später – bis dahin will der
  // ganze erste Schwarm gefangen sein, während schon die nächsten kommen.
  const START_FISCHE = 6;
  const START_AB = 5.5;
  const START_ABSTAND = 1.0;
  const ERSTE_ANKUNFT = 2;
  // So weit hinter dem Rand beginnt und endet eine Bahn (in Teichbreiten):
  // weit genug, dass dort nichts mehr vom Fisch zu sehen ist.
  const AUSSEN = 0.13;
  // Innerhalb dieses Rands bleiben die Wegpunkte – der Fisch soll ganz zu
  // sehen sein, solange er nicht kommt oder geht.
  const RAND_X = 0.1;
  const RAND_Y = 0.13;
  // Senkrecht etwas kürzere Strecken: Die meisten Teiche stehen hochkant,
  // und dort wäre dieselbe Strecke in Teichhöhen ein weiter Weg.
  const KY = 0.8;
  // Eine Farbe kommt erst wieder, wenn ihr letzter Fisch so lange weg ist.
  const FARB_PAUSE = 1.5;
  // Geschwister und Zwillinge nur von einem, der noch eine Weile bleibt – nie
  // einer, der kommt, während sein Ebenbild am Rand verschwindet.
  const BLEIBT_NOCH = 2;
  // Wie weit im Voraus der Strom gebaut wird (Sekunden).
  const VORLAUF = 2.5;

  // Jede Farbe hat ihr Muster. Bis die Geschwister kommen, ist jeder Fisch im
  // Teich eine andere Farbe – das ist der Haken, an dem das Merken hängt.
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
  const MUSTER = ["streifen", "punkte", "keins"];
  const MUSTER_NAME = { streifen: "mit Streifen", punkte: "mit Punkten", keins: "ohne Muster" };

  // Wie ein Fisch aussieht: eine Farbe und ein Muster. Ein Name für die Tafel
  // – mit dem Muster nur, wo es nicht das gewohnte ist.
  function aussehen(farbIndex, muster) {
    const f = FISCHE[farbIndex];
    return {
      id: `${f.id}-${muster}`,
      farbIndex,
      muster,
      body: f.body,
      fin: f.fin,
      name: muster === f.muster ? `der ${f.farbe} Fisch` : `der ${f.farbe} Fisch ${MUSTER_NAME[muster]}`,
    };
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
   * eigenen Saat – in derselben Reihenfolge auf jedem Gerät.
   */
  function neuerStrom(saat) {
    const rnd = mulberry32(saat >>> 0);
    const von = (a, b) => a + rnd() * (b - a);
    const ganz = (n) => Math.floor(rnd() * n);
    const fische = [];
    let naechste = ERSTE_ANKUNFT;

    const imTeich = (t) => fische.filter((f) => f.tIn <= t && t < f.tWeg);

    // Wie er aussieht. Erst jede Farbe nur einmal im Teich; später auch
    // Geschwister und Zwillinge von einem, der noch eine Weile bleibt.
    function waehleAussehen(t) {
      const da = fische.filter((f) => f.tIn <= t + 1 && t < f.tWeg + FARB_PAUSE);
      const bleibend = fische.filter((f) => f.tIn <= t && f.tAb > t + BLEIBT_NOCH);
      const wurf = rnd();
      const qZwilling = kurve("zwilling", t);
      const qGeschwister = kurve("geschwister", t);
      if (wurf < qZwilling && bleibend.length) {
        const vorbild = bleibend[ganz(bleibend.length)].look;
        return aussehen(vorbild.farbIndex, vorbild.muster);
      }
      if (wurf < qZwilling + qGeschwister && bleibend.length) {
        const vorbild = bleibend[ganz(bleibend.length)].look;
        const belegt = new Set(da.filter((f) => f.look.farbIndex === vorbild.farbIndex).map((f) => f.look.muster));
        const frei = MUSTER.filter((m) => !belegt.has(m));
        if (frei.length) return aussehen(vorbild.farbIndex, frei[ganz(frei.length)]);
      }
      const farbenDa = new Set(da.map((f) => f.look.farbIndex));
      const freieFarben = FISCHE.map((_, i) => i).filter((i) => !farbenDa.has(i));
      if (freieFarben.length) {
        const i = freieFarben[ganz(freieFarben.length)];
        return aussehen(i, FISCHE[i].muster);
      }
      // Alle zwölf Farben im Teich (erst sehr spät): irgendein Aussehen.
      return aussehen(ganz(FISCHE.length), MUSTER[ganz(MUSTER.length)]);
    }

    // Von einem Punkt aus weiter durch den Teich, bis die Zeit um ist: Strecke
    // um Strecke, mit Haken und ab und zu einem Spurt.
    function wandern(weg, richtung, bis) {
      let h = richtung;
      let p = weg[weg.length - 1];
      for (let n = 0; n < 400 && p.t < bis; n += 1) {
        const spurt = rnd() < kurve("spurt", p.t);
        const haken = (kurve("haken", p.t) * Math.PI) / 180;
        const laenge = spurt ? von(0.14, 0.26) : von(0.09, 0.22);
        const tempo = kurve("tempo", p.t) * von(0.8, 1.2) * (spurt ? 2.4 : 1);
        let ziel = null;
        for (let versuch = 0; versuch < 8 && !ziel; versuch += 1) {
          const r = versuch < 4
            ? h + (rnd() * 2 - 1) * haken
            : Math.atan2(0.5 - p.y, 0.5 - p.x) + (rnd() * 2 - 1) * 0.9;
          const x = p.x + Math.cos(r) * laenge;
          const y = p.y + Math.sin(r) * laenge * KY;
          if (x >= RAND_X && x <= 1 - RAND_X && y >= RAND_Y && y <= 1 - RAND_Y) {
            ziel = { x, y };
            h = r;
          }
        }
        if (!ziel) {
          // Eingeklemmt in einer Ecke: ein Stück zur Mitte.
          ziel = { x: p.x + (0.5 - p.x) * 0.4, y: p.y + (0.5 - p.y) * 0.4 };
          h = Math.atan2(0.5 - p.y, 0.5 - p.x);
        }
        const strecke = Math.hypot(ziel.x - p.x, ziel.y - p.y);
        p = { t: p.t + Math.max(0.12, strecke / tempo), x: ziel.x, y: ziel.y };
        weg.push(p);
      }
    }

    // Abdrehen zum nächsten Rand und hinaus – jeder Fisch gleich: in
    // abgang Sekunden an den Rand, schneller werdend, dann ganz hinaus.
    function hinaus(weg) {
      const letzter = weg[weg.length - 1];
      const tAb = letzter.t;
      const dauer = kurve("abgang", tAb);
      const abstand = [letzter.x, 1 - letzter.x, letzter.y, 1 - letzter.y];
      const kante = abstand.indexOf(Math.min(...abstand));
      const quer = von(-0.1, 0.1);
      const randPunkt = [
        { x: 0, y: clamp(letzter.y + quer, RAND_Y, 1 - RAND_Y) },
        { x: 1, y: clamp(letzter.y + quer, RAND_Y, 1 - RAND_Y) },
        { x: clamp(letzter.x + quer, RAND_X, 1 - RAND_X), y: 0 },
        { x: clamp(letzter.x + quer, RAND_X, 1 - RAND_X), y: 1 },
      ][kante];
      const aus = [[-1, 0], [1, 0], [0, -1], [0, 1]][kante];
      const tempo = (Math.hypot(randPunkt.x - letzter.x, randPunkt.y - letzter.y) / dauer) * 1.8 + 0.05;
      const tWeg = tAb + dauer;
      weg.push({ t: tWeg, x: randPunkt.x, y: randPunkt.y, vx: aus[0] * tempo, vy: aus[1] * tempo });
      weg.push({
        t: tWeg + AUSSEN / tempo,
        x: randPunkt.x + aus[0] * AUSSEN,
        y: randPunkt.y + aus[1] * AUSSEN,
        vx: aus[0] * tempo,
        vy: aus[1] * tempo,
      });
      return { tAb, tWeg, tAus: tWeg + AUSSEN / tempo };
    }

    // Die Geschwindigkeit an jedem Wegpunkt: aus den Nachbarn (Catmull-Rom
    // über die Zeit), wo nicht schon eine steht.
    function geschwindigkeiten(weg) {
      weg.forEach((p, k) => {
        if (p.vx !== undefined) return;
        const vor = weg[Math.max(0, k - 1)];
        const nach = weg[Math.min(weg.length - 1, k + 1)];
        const dt = Math.max(0.05, nach.t - vor.t);
        p.vx = (nach.x - vor.x) / dt;
        p.vy = (nach.y - vor.y) / dt;
      });
    }

    function fischAus(weg, look, tIn, tVoll, richtung, bleiben) {
      wandern(weg, richtung, tVoll + bleiben);
      const zeiten = hinaus(weg);
      geschwindigkeiten(weg);
      const fisch = { nr: fische.length, look, weg, k: 0, tIn, tVoll, ...zeiten };
      fische.push(fisch);
      return fisch;
    }

    // Die ersten sechs: schon im Teich, auf einem gemischten Raster (zwei, die
    // zu Beginn übereinander liegen, wären nicht auseinanderzuhalten). Sie
    // gehen einer nach dem anderen, der erste nach START_AB Sekunden.
    function startSchwarm() {
      const spalten = 3;
      const reihen = 2;
      const zellen = [...Array(spalten * reihen).keys()];
      for (let i = zellen.length - 1; i > 0; i -= 1) {
        const j = ganz(i + 1);
        [zellen[i], zellen[j]] = [zellen[j], zellen[i]];
      }
      const breit = 1 - 2 * RAND_X - 0.06;
      const hoch = 1 - 2 * RAND_Y - 0.06;
      zellen.slice(0, START_FISCHE).forEach((zelle, k) => {
        const x = RAND_X + 0.03 + breit * (((zelle % spalten) + 0.5 + von(-0.25, 0.25)) / spalten);
        const y = RAND_Y + 0.03 + hoch * ((Math.floor(zelle / spalten) + 0.5 + von(-0.25, 0.25)) / reihen);
        const richtung = von(0, Math.PI * 2);
        const look = waehleAussehen(0);
        const tempo = kurve("tempo", 0);
        const weg = [{ t: 0, x, y, vx: Math.cos(richtung) * tempo, vy: Math.sin(richtung) * tempo * KY }];
        fischAus(weg, look, 0, 0, richtung, START_AB + k * START_ABSTAND + von(0, 0.4));
      });
    }

    // Ein Schwarm kommt herein: alle vom selben Rand, kurz nacheinander, und
    // jeder flitzt an seinen eigenen Platz.
    function schwarm() {
      const t = naechste;
      const mittel = kurve("schwarm", t);
      let groesse = Math.floor(mittel) + (rnd() < mittel - Math.floor(mittel) ? 1 : 0);
      if (rnd() < 0.2) groesse += rnd() < 0.5 ? -1 : 1;
      groesse = clamp(groesse, 1, 4);
      const kante = ganz(4);
      const mitte = von(0.25, 0.75);
      for (let k = 0; k < groesse; k += 1) {
        const tIn = t + k * 0.14;
        const u = clamp(mitte + (k - (groesse - 1) / 2) * 0.08, 0.15, 0.85);
        const look = waehleAussehen(tIn);
        const tiefe = von(0.2, 0.42);
        const querX = clamp(u + von(-0.2, 0.2), RAND_X, 1 - RAND_X);
        const querY = clamp(u + von(-0.2, 0.2), RAND_Y, 1 - RAND_Y);
        const [p0, p1] = [
          [{ x: -AUSSEN, y: u }, { x: tiefe, y: querY }],
          [{ x: 1 + AUSSEN, y: u }, { x: 1 - tiefe, y: querY }],
          [{ x: u, y: -AUSSEN }, { x: querX, y: tiefe }],
          [{ x: u, y: 1 + AUSSEN }, { x: querX, y: 1 - tiefe }],
        ][kante];
        const sprint = kurve("tempo", tIn) * 2.4;
        const dauer = Math.max(0.35, Math.hypot(p1.x - p0.x, p1.y - p0.y) / sprint);
        const tVoll = tIn + dauer;
        const vx = (p1.x - p0.x) / dauer;
        const vy = (p1.y - p0.y) / dauer;
        const weg = [{ t: tIn, x: p0.x, y: p0.y, vx, vy }, { t: tVoll, x: p1.x, y: p1.y }];
        fischAus(weg, look, tIn, tVoll, Math.atan2(vy, vx), kurve("bleiben", tIn) * von(0.8, 1.25));
      }
      // Der nächste: im Mittel so oft, dass etwa kurve("fische") im Teich
      // sind – etwas früher, wenn gerade wenige da sind, später bei vielen.
      const soll = kurve("fische", t);
      const proSekunde = soll / (kurve("bleiben", t) + 0.6 + kurve("abgang", t));
      const druck = clamp(1 + 0.3 * (soll - imTeich(t + 0.5).length), 0.35, 1.8);
      naechste = t + (groesse / (proSekunde * druck)) * von(0.75, 1.25);
    }

    startSchwarm();

    return {
      saat: saat >>> 0,
      fische,
      // Gebaut bis kurz nach t.
      bis(t) {
        for (let n = 0; n < 200 && naechste <= t + VORLAUF; n += 1) schwarm();
        return fische;
      },
      // Gebaut, bis es den Fisch nr gibt.
      bisNr(nr) {
        for (let n = 0; n < 400 && fische.length <= nr; n += 1) schwarm();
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

  // Für die Prüfskripte (und das Spielermodell, mit dem die Kurve abgestimmt
  // ist): die reine Rechnung, ohne Bühne.
  window.LernappFischteich = { KURVE, kurve, FISCHE, MUSTER, aussehen, neuerStrom, ort, START_FISCHE };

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

  // Nach einem Fang zählt so lange kein Tipp – gegen den Doppeltipp aus
  // Versehen (ein Finger, der zweimal aufkommt; zwei Finger zugleich).
  const SPERRE_MS = 200;
  // So lange blitzt das Häkchen über einem gefangenen Fisch. Bliebe es,
  // müsste sich niemand mehr merken, wen er schon hatte.
  const FANG_MS = 350;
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
   * phase   intro (die ersten sechs stehen still, bis zum ersten Tipp), play,
   *         over, zuschauen, zuschauen-aus (der Lauf, dem zugeschaut wird, ist
   *         zu Ende)
   * strom   die Fische dieser Runde (neuerStrom)
   * fische  die, die gerade im Bild sind – mit ihrem Knopf (node) und ob sie
   *         gefangen sind
   * t0      wann die Uhr der Runde losging (performance.now); t ist ihre Zeit
   *         in Sekunden im letzten Bild
   * ende    woran die Runde endete: { art: doppelt | entwischt | weg | zeit, nr }
   */
  const state = { phase: "intro", punkte: 0, strom: null, fische: [], sperreBis: 0, t0: 0, t: 0, ende: null, tafel: false };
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

  // Einer zweimal oder einer entwischt: der Fehler – ein eigener Klang für
  // das Ende fehlt diesem Spiel.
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
    // gemeint ist, sagt die Figur (treffer) – nicht der Kasten um sie herum,
    // der bei vielen Fischen über den Nachbarn ragt. Ein Tipp ins Wasser
    // kostet nichts, aber stumm bleiben darf er nicht.
    wrap.addEventListener("pointerdown", (event) => {
      if (state.phase !== "play" && state.phase !== "intro") return;
      const fisch = treffer(event.clientX, event.clientY);
      if (fisch) tap(fisch);
      else {
        splash(event);
        if (state.phase === "intro") beginne();
      }
    });
    return wrap;
  }

  function splash(event) {
    const b = pond.getBoundingClientRect();
    const ring = shell.el("span", "ft-platsch");
    ring.style.left = `${event.clientX - b.left}px`;
    ring.style.top = `${event.clientY - b.top}px`;
    pond.append(ring);
    window.setTimeout(() => ring.remove(), 460);
  }

  // Wie gross der Teich ist und ein Fisch darin – in Pixeln. Gemerkt, bis
  // sich die Grösse ändert. Hochkant gross genug für einen Finger (gut ein
  // Achtel der Breite), quer begrenzt die Höhe: Auf einem flachen Teich
  // lägen grosse Fische sonst ständig übereinander.
  function masse() {
    if (!box) {
      const b = pond?.getBoundingClientRect();
      if (!b || !b.width) return null;
      box = { width: b.width, height: b.height, size: Math.round(clamp(Math.min(b.width * 0.13, b.height * 0.2), 40, 96)) };
    }
    return box;
  }

  function neueMasse() {
    box = null;
    if (state.strom) zeige(state.t);
  }

  // Welchen Fisch ein Tipp meint: den, in dessen Figur (eine Ellipse, etwas
  // grösser als der Körper – ein Finger ist breit) er am ehesten liegt.
  function treffer(clientX, clientY) {
    const m = masse();
    const lage = pond?.getBoundingClientRect();
    if (!m || !lage) return null;
    const px = clientX - lage.left;
    const py = clientY - lage.top;
    let best = null;
    let bestWert = 1;
    state.fische.forEach((fisch) => {
      if (fisch.px === undefined) return;
      const dx = px - fisch.px;
      const dy = py - fisch.py;
      const w = (-fisch.neigung * Math.PI) / 180;
      const lx = dx * Math.cos(w) - dy * Math.sin(w);
      const ly = dx * Math.sin(w) + dy * Math.cos(w);
      const rx = m.size * 0.46 + 6;
      const ry = m.size * 0.24 + 8;
      const wert = (lx / rx) ** 2 + (ly / ry) ** 2;
      if (wert < bestWert) { bestWert = wert; best = fisch; }
    });
    return best;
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
    // Mit der Tastatur (oder aus einer Prüfung): derselbe Tipp.
    node.addEventListener("click", () => tap(fisch));
    if (state.phase !== "play" && state.phase !== "intro") node.disabled = true;
    fisch.node = node;
    fisch.groesse = 0;
    fisch.blick = Math.cos(Math.atan2(fisch.weg[0].vy, fisch.weg[0].vx)) < 0 ? -1 : 1;
    pond.append(node);
  }

  // Die Fische zur Zeit t: wer im Bild ist, bekommt einen Knopf, wer draussen
  // ist, verliert ihn, und jeder steht, wo seine Bahn ihn hinführt.
  function zeige(t) {
    if (!pond || !state.strom) return;
    const m = masse();
    const alle = state.strom.bis(t);
    const imBild = [];
    alle.forEach((fisch) => {
      const da = t >= fisch.tIn - 0.05 && t < fisch.tAus;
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
      const vx = o.vx * m.width;
      const vy = o.vy * m.height;
      const v = Math.hypot(vx, vy);
      // Gespiegelt wird erst, wenn er wirklich zur anderen Seite schwimmt –
      // nicht bei jedem Zucken, wenn er gerade senkrecht zieht.
      if (v > 1 && Math.abs(vx) > v * 0.25) fisch.blick = vx < 0 ? -1 : 1;
      const neigung = v > 1 ? clamp((Math.atan2(vy, Math.abs(vx)) * 180) / Math.PI, -32, 32) : 0;
      fisch.neigung = fisch.blick * neigung;
      fisch.px = o.x * m.width;
      fisch.py = o.y * m.height;
      node.style.transform = `translate3d(${(fisch.px - m.size / 2).toFixed(1)}px, ${(fisch.py - m.size * 0.45).toFixed(1)}px, 0)`;
      node.firstChild.style.transform = `scaleX(${fisch.blick}) rotate(${neigung.toFixed(1)}deg)`;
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
    prompt = shell.el("p", "cm-prompt ft-prompt", "Tippe jeden Fisch genau einmal an – bevor er davonschwimmt.");
    pond = buildPond();
    box = null;
    shell.play.append(prompt, pond);
  }

  function zuruecksetzen() {
    Object.assign(state, { phase: "intro", punkte: 0, fische: [], sperreBis: 0, t0: 0, t: 0, ende: null, tafel: false });
    state.strom = neuerStrom(Math.floor(zufall.zahl() * 4294967296));
    shell.setCount(0);
  }

  // Eine neue Runde: Die ersten sechs stehen im Teich. Los geht es mit dem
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
  // jedem Bild und vor jedem Tipp – so zählt kein Tipp, der später kam.
  function pruefeEntwischt(t) {
    if (state.phase !== "play" || !state.strom) return false;
    let weg = null;
    state.strom.bis(t).forEach((fisch) => {
      if (fisch.gefangen || fisch.tWeg > t) return;
      if (!weg || fisch.tWeg < weg.tWeg) weg = fisch;
    });
    if (!weg) return false;
    // Im Bild: der Augenblick, in dem er den Rand erreicht.
    state.t = weg.tWeg;
    zeige(weg.tWeg);
    ende("entwischt", weg);
    return true;
  }

  function tap(fisch) {
    if (state.phase === "intro") beginne();
    if (state.phase !== "play" || !fisch) return;
    const jetzt = performance.now();
    const t = Math.max(0, (jetzt - state.t0) / 1000);
    if (pruefeEntwischt(t)) return;
    // Noch nicht da oder schon über den Rand: kein Fisch zum Antippen.
    if (t < fisch.tIn || t >= fisch.tWeg) return;
    // Eben einer gefangen: Dieser Tipp ist wohl derselbe Finger noch einmal.
    if (jetzt < state.sperreBis) return;
    if (fisch.gefangen) { ende("doppelt", fisch); return; }

    fisch.gefangen = true;
    state.punkte += 1;
    state.sperreBis = jetzt + SPERRE_MS;
    shell.setCount(state.punkte);
    gegner?.takt(state.punkte);
    fangKlang();
    kids()?.vibrate?.(14);
    gefangenBild(fisch);
    meldeZug(0, fisch.nr);
  }

  // Das Häkchen blitzt auf und ist gleich wieder weg.
  function gefangenBild(fisch) {
    const node = fisch.node;
    if (!node) return;
    node.classList.remove("is-gefangen");
    void node.offsetWidth;
    node.classList.add("is-gefangen");
    window.setTimeout(() => node.classList.remove("is-gefangen"), FANG_MS + 50);
  }

  // Woran die Runde endet: einer zweimal (doppelt), einer entwischt, die
  // Seite verlassen (weg). Alles bleibt stehen, wie es war; der Fisch, an dem
  // es lag, bekommt einen roten Ring.
  const ZUG_ENDE = { weg: 1, doppelt: 2, entwischt: 3 };

  function ende(artDesEndes, fisch) {
    if (state.phase !== "play") return;
    clearStep();
    stopLoop();
    state.phase = "over";
    state.ende = { art: artDesEndes, nr: fisch ? fisch.nr : -1 };
    if (fisch?.node) fisch.node.classList.add(artDesEndes === "doppelt" ? "is-doppelt" : "is-entwischt");
    state.fische.forEach((other) => { if (other.node) other.node.disabled = true; });
    endeKlang();
    kids()?.vibrate?.([30, 40, 30]);
    meldeZug(ZUG_ENDE[artDesEndes] || 1, fisch ? fisch.nr : 0);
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
   *   c   was + 4 × Nummer des Fischs: 0 gefangen (oder, im Multiplayer mit
   *       Nummer 0 und ohne Punkte, der Anfang), 1 Seite verlassen,
   *       2 einen zweimal getippt, 3 einer entwischt
   *
   * Der Strom kommt aus derselben Saat, die Bahnen aus der Uhr: Wer zuschaut,
   * sieht dieselben Fische auf denselben Bahnen und welche der andere fängt.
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

  function meldeZug(was, nr = 0) {
    if (zuschauer) return;
    const { a, b } = gefangenCode();
    const ort = { a, b, c: was + 4 * nr };
    aufnahme?.zug(state.punkte, ort);
    const live = window.LernappLiveSpiel;
    if (shell?.live && live?.zug && live.gestartet?.()) live.zug(state.punkte, ort);
  }

  const zuschau = { gezeigt: "", frame: 0, tEnde: null };

  // Der Stand des anderen, wie ihn der letzte Zug sagt. sofort: Er liegt
  // schon zurück (beim Einsteigen) – dann ohne Häkchen und ohne Klang.
  function zeigeZug(probe, sofort) {
    if (!state.strom) return;
    const was = probe.c % 4;
    const nr = Math.floor(probe.c / 4);
    const a = Math.max(0, probe.a);
    const b = Math.max(0, probe.b);
    let hoechster = Math.max(nr, b);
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
      const fisch = state.strom.fische[nr];
      state.phase = "zuschauen-aus";
      state.ende = { art: was === 2 ? "doppelt" : was === 3 ? "entwischt" : "weg", nr: was === 1 ? -1 : nr };
      zuschau.tEnde = probe.t / 1000;
      if (was === 3 && fisch) zuschau.tEnde = Math.min(zuschau.tEnde, fisch.tWeg);
      state.t = zuschau.tEnde;
      zeige(zuschau.tEnde);
      if (was !== 1 && fisch?.node) fisch.node.classList.add(was === 2 ? "is-doppelt" : "is-entwischt");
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
    if (artDesEndes === "doppelt" && fisch) return `${gross(fisch.look.name)}: den hattest du schon.`;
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
  // Kein Erklärbild und kein Startknopf: Die ersten Fische stehen im Teich,
  // und der erste Tipp lässt sie schwimmen.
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
    host, spiel: "fishPond", fassung: "z2", zufall, zuege: true, nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "fishPond", host, art: "ziel" }) || null;
    aufnahme = window.LernappGeist?.zuege?.({ fassung: "z2", zufall }) || null;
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
    state, SPERRE_MS, RUNS_FOR_DONE, weltText, beginne, tap,
    zeit: () => (state.phase === "play" ? Math.max(0, (performance.now() - state.t0) / 1000) : state.t),
  });
})();
