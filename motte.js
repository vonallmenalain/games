/*
 * motte.js – Motte.
 * ---------------------------------------------------------------------------
 * 1. August, Nacht, hoch oben auf der Alp: Der Blick fällt von oben auf ein
 * Höhenfeuer. Es beleuchtet wirklich, was darum herum steht – Leute, Kühe,
 * Tannen, die Hütte –, ihre Schatten zittern sternförmig nach aussen, und
 * hinter der Kante liegt das Nebelmeer mit den Feuern der anderen Gipfel.
 * Darüber flattert eine Motte, gross und pelzig, und will zum Licht.
 *
 * Je näher am Feuer, desto mehr Punkte je Sekunde: vier Lichtkreise geben 1,
 * 3, 6 und 10. Desto dichter fliegen auch die Funken. Ein Funke, das Feuer,
 * eine Stichflamme, ein Tropfen Glut oder die Fledermaus, die draussen im
 * Dunkeln jagt, beenden die Runde. Nur der Leib der Motte zählt (der helle
 * Kern), die Flügel nicht.
 *
 * Die Funken kommen in Mustern: Kranz, Spirale, Fächer (rosa, auf die Motte
 * gezielt), Stichflamme, Ringmauer, Rosette, platzende Scheite, Fledermaus,
 * Gegenlauf, Wind, Glutregen. Die Folge ist immer dieselbe (PROGRAMM, danach
 * REIGEN – zwei zugleich und jede Runde stärker), die Saat dreht und spiegelt
 * sie nur: Man kann sie lernen. Jede Stichflamme kündigt sich an, frisst die
 * zwei inneren Kreise und lässt danach die Goldglut zurück: ein paar Sekunden
 * ohne neue Funken und mit doppelten Punkten – und das Feuer brennt danach in
 * einer neuen Farbe weiter.
 *
 * Gerechnet wird in ganzen Einheiten und festen Schritten von 33 ms, genau im
 * Takt der Aufzeichnung (geist.js): a, b, wo die Motte ist, c am Ende 4 und
 * der Grund mal 8. Jeder Funke folgt einer geschlossenen Bahn aus Saat und
 * Zeit; gezeichnet wird er zwischen den Schritten genau dort, wo er dann ist.
 * Wer einen Lauf anschaut, sieht ihn Schritt für Schritt neu entstehen.
 *
 * Gezeichnet wird mit WebGL 2 ohne Bibliothek: Die Alp wird beim Start einmal
 * in zwei Texturen gemalt, danach rechnet ein kurzer Shader je Bild nur noch
 * Licht, Schatten und Nebel; das Feuer ist ein zweiter, alles andere ein
 * einziger Stapel Vierecke aus einem gemalten Bogen. Ohne WebGL 2 zeichnet
 * dieselbe Szene, einfacher, auf eine gewöhnliche Leinwand.
 *
 * Steuerung: Der Finger liegt irgendwo und schiebt die Motte (sie steht nie
 * darunter), die Maus führt sie direkt, sonst Pfeiltasten oder WASD.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "motte") return;

  const host = document.querySelector("#mot-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur, wie die Muster gedreht und gespiegelt sind. Zierfunken,
  // Flackern und Rauch nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("mothFlame") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: das Feuer, seine Funkenmuster, die Fledermaus und die Motte –
  // ohne Bild und ohne Ton. Gerechnet wird in festen Schritten von 33 ms
  // (zugleich eine Probe der Aufzeichnung); die Motte steht auf ganzen
  // Einheiten. Die Mitte des Feuers ist (0, 0), x nach rechts, y nach unten,
  // das Licht reicht 500 Einheiten weit.
  //
  // Jeder Funke hat eine geschlossene Bahn: Wo er zur Zeit t ist, folgt aus
  // seiner Geburt (ort), nie aus dem Bild davor. Das Bild kann also zwischen
  // zwei Schritten genau zeichnen, und getroffen ist, wer dem Funken im
  // Schritt irgendwo zu nahe kommt – auch zwischen den Schritten.
  function kernBauen(Z = {}) {
    const K = {
      TAKT_MS: 33,
      LICHT: 500,                 // so weit reicht das Licht
      RAND: 526,                  // so weit fliegt die Motte höchstens hinaus
      FEUER: 84,                  // wer näher kommt, verbrennt
      GLUT: 44,                   // … und so nah in der Goldglut
      RINGE: [178, 278, 386, 500],// die Lichtkreise, von innen nach aussen
      SATZ: [10, 6, 3, 1],        // Punkte je Sekunde darin
      R_MOTTE: 9,                 // der Leib der Motte – Flügel zählen nicht
      R_FUNKE: 9,                 // ein Funke (gemalt ist er grösser)
      V_MAX: 150,                 // so weit kommt sie höchstens je Schritt
      START_Y: 330,               // hier beginnt sie: unter dem Feuer
      WEG: 640,                   // so weit draussen ist ein Funke verglüht
      MAX: 420,                   // Plätze für Funken
      // Die Fledermaus: So lange darf die Motte draussen im letzten Kreis
      // bleiben (ms), dann jagt sie – so lange kündigt sie sich an, so schnell
      // stösst sie zu, so nah ist gefangen.
      JAGD: 3600, JAGD_MIN: 2200, JAGD_AB: 5000, RUF: 900, V_FLEDER: 1050, R_FLEDER: 34,
      // Die Stichflamme: Warnung, Flamme, Goldglut (ms) und wie weit sie reicht.
      SF_WARN: 1700, SF_FLAMME: 1150, SF_GLUT: 3600, SF_R: 286,
      // Glutregen: Warnung, wie lange der Aufschlag brennt, wie weit.
      RG_WARN: 1000, RG_BRENNT: 260, RG_R: 34,
      // Ein Scheit: Flug, Glimmen bis zum Platzen.
      SC_FLUG: 700, SC_GLIMMT: 1000,
      ...Z,
    };
    const TAU = Math.PI * 2;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const lerp = (a, b, k) => a + (b - a) * k;

    // -----------------------------------------------------------------------
    // Die Muster. Jedes schreibt seine Funken und Ereignisse in die Welt und
    // sagt, wie lange es dauert (ms). q ist die Stärke: 0 beim ersten Mal,
    // 1 nach gut einer Minute, danach weiter. dreh und sinn (±1) kommen aus
    // der Saat – die Folge ist immer dieselbe, sie liegt nur anders.
    // -----------------------------------------------------------------------
    // Farben: 0 gold, 1 rosa (zielt auf die Motte), 2 türkis, 3 violett.
    const Q = (q) => Math.min(1.3, q);
    const MUSTER = {
      // Kranz um Kranz, jeder um eine halbe Lücke versetzt.
      kranz(W, t, q, dreh, sinn, o = {}) {
        const n = o.n || Math.round(9 + 4 * q);
        const reihen = o.reihen || 4;
        const ab = lerp(1200, 780, Q(q));
        const v = 160 + 75 * q;
        for (let i = 0; i < reihen; i += 1) {
          for (let j = 0; j < n; j += 1) funke(W, t + 600 + i * ab, dreh + sinn * ((j + (i % 2) / 2) * TAU / n + i * 0.09), v, 0, 0, 520);
          melde(W, t + 600 + i * ab, "kranz");
        }
        return 600 + (reihen - 1) * ab + 900;
      },
      // Die Spirale: Arme aus Funken, die sich drehen – mitgehen.
      spirale(W, t, q, dreh, sinn, o = {}) {
        const arme = o.arme || (q < 0.45 ? 2 : q < 1.1 ? 3 : q < 2 ? 4 : 5);
        const w = (0.62 + 0.5 * Math.min(1, q) + 0.12 * Math.max(0, q - 1)) * sinn;
        const takt = 150;
        const n = Math.round((o.dauer || 5000) / takt);
        const v = 165 + 60 * q;
        for (let i = 0; i < n; i += 1) {
          // Beim ersten Mal hat jeder Arm Lücken.
          if (q < 0.3 && i % 6 >= 4) continue;
          for (let a = 0; a < arme; a += 1) funke(W, t + 500 + i * takt, dreh + (a * TAU) / arme + w * i * takt / 1000, v, 0, 2, 420);
          if (i % 6 === 0) melde(W, t + 500 + i * takt, "spirale");
        }
        return 500 + n * takt;
      },
      // Fächer, auf die Motte gezielt: Ein Strahl zeigt, wohin.
      faecher(W, t, q, dreh, sinn, o = {}) {
        const zahl = o.zahl || (q < 0.5 ? 4 : 5);
        const ab = lerp(1150, 720, Q(q));
        const n = q < 0.3 ? 3 : q < 1 ? 5 : 7;
        for (let i = 0; i < zahl; i += 1) W.zielen.push({ t: t + 700 + i * ab, warn: lerp(620, 430, Q(q)), n, breit: 0.17, v: 225 + 80 * q });
        return 700 + (zahl - 1) * ab + 700;
      },
      // Ringmauern: dicht an dicht, nur zwei Lücken einander gegenüber (später
      // eine) – sie wandern. Die erste glimmt länger: Zeit, hinzukommen.
      mauer(W, t, q, dreh, sinn, o = {}) {
        const n = 44;
        const reihen = o.reihen || (q < 0.6 ? 4 : 5);
        const ab = lerp(1550, 1050, Q(q));
        const tore = q < 1.15 ? 2 : 1;
        const luecke = tore > 1 ? lerp(0.95, 0.6, Q(q)) : 0.72;
        const v = 150 + 55 * q;
        const FOLGE = [0, 0.8, 1.6, 0.7, -0.2, -1];
        for (let i = 0; i < reihen; i += 1) {
          const m = dreh + sinn * FOLGE[i % FOLGE.length];
          for (let j = 0; j < n; j += 1) {
            const d = ((j + 0.5) / n) * TAU;
            const teil = TAU / tore;
            const e = d % teil;
            if (Math.min(e, teil - e) > luecke / 2) funke(W, t + 900 + i * ab, m + d, v, 0, 0, i ? 600 : 1150);
          }
          melde(W, t + 900 + i * ab, "mauer");
        }
        return 900 + (reihen - 1) * ab + 1000;
      },
      // Die Rosette: gekrümmte Blätter, links herum violett, rechts türkis.
      rosette(W, t, q, dreh, sinn, o = {}) {
        const blatt = q < 0.7 ? 5 : q < 1.2 ? 6 : 7;
        const takt = lerp(430, 300, Q(q));
        const n = Math.round((o.dauer || 5200) / takt);
        const w = 0.5 + 0.1 * q;
        for (let i = 0; i < n; i += 1) {
          const s = i % 2 ? 1 : -1;
          for (let j = 0; j < blatt; j += 1) funke(W, t + 500 + i * takt, dreh + sinn * (i * 0.17) + (j * TAU) / blatt, 150 + 50 * q, s * w, s > 0 ? 2 : 3, 460);
          if (i % 2 === 0) melde(W, t + 500 + i * takt, "rosette");
        }
        return 500 + n * takt;
      },
      // Das Feuer wirft glühende Scheite; sie glimmen, dann platzen sie.
      scheit(W, t, q, dreh, sinn, o = {}) {
        const zahl = o.zahl || (q < 0.6 ? 3 : 4);
        const ab = lerp(1250, 850, Q(q));
        const n = q < 0.8 ? 12 : 15;
        for (let i = 0; i < zahl; i += 1) {
          const a = dreh + sinn * i * 2.05;
          const r = 250 + ((i * 83) % 110);
          const x = Math.cos(a) * r;
          const y = Math.sin(a) * r;
          const tB = t + i * ab + K.SC_FLUG + K.SC_GLIMMT;
          W.scheite.push({ t0: t + i * ab, tL: t + i * ab + K.SC_FLUG, tB, x, y, dreh: a + 0.7 });
          melde(W, t + i * ab, "wurf", x, y);
          for (let j = 0; j < n; j += 1) funke(W, tB, a + (j * TAU) / n, 150 + 45 * q, 0, 0, 800, x, y, 16);
          if (q > 0.8) for (let j = 0; j < n; j += 1) funke(W, tB + 300, a + ((j + 0.5) * TAU) / n, 150 + 45 * q, 0, 0, 800, x, y, 16);
          melde(W, tB, "platzt", x, y);
        }
        return (zahl - 1) * ab + K.SC_FLUG + K.SC_GLIMMT + 900;
      },
      // Zwei Spiralen gegeneinander.
      gegenlauf(W, t, q, dreh, sinn, o = {}) {
        const arme = q < 1.05 ? 2 : 3;
        const takt = 185;
        const n = Math.round((o.dauer || 5200) / takt);
        const w = 0.62 + 0.2 * q;
        const v = 155 + 50 * q;
        for (let i = 0; i < n; i += 1) {
          // Drei Funken, zwei Pausen: Durch die Lücken im Arm geht es hinüber.
          if (i % 5 >= 3) continue;
          for (let a = 0; a < arme; a += 1) {
            funke(W, t + 500 + i * takt, dreh + (a * TAU) / arme + w * i * takt / 1000, v, 0, 2, 420);
            funke(W, t + 500 + (i + 0.5) * takt, dreh + ((a + 0.5) * TAU) / arme - w * i * takt / 1000, v, 0, 3, 420);
          }
          if (i % 5 === 0) melde(W, t + 500 + i * takt, "spirale");
        }
        return 500 + n * takt;
      },
      // Eine Böe drückt alle Funken zur Seite.
      wind(W, t, q, dreh, sinn, o = {}) {
        const dauer = o.dauer || 5200;
        W.winde.push({ t0: t, t1: t + dauer, x: Math.cos(dreh), y: Math.sin(dreh), a: 85 + 45 * q });
        melde(W, t, "wind");
        return dauer;
      },
      // Glutregen: Was hochgeschleudert wurde, fällt herab – der Kreis am
      // Boden zeigt, wo.
      regen(W, t, q, dreh, sinn, o = {}) {
        const dauer = o.dauer || 5000;
        const takt = lerp(260, 165, Q(q));
        const n = Math.round(dauer / takt);
        const RR = [150, 260, 350, 210, 430, 300, 180, 390];
        for (let i = 0; i < n; i += 1) {
          const a = dreh + sinn * (i * 0.42 + (i % 3) * 2.1);
          const r = RR[i % RR.length];
          W.regen.push({ t: t + K.RG_WARN + i * takt, x: Math.cos(a) * r, y: Math.sin(a) * r });
        }
        melde(W, t + 100, "regen");
        return K.RG_WARN + n * takt;
      },
      // Die Fledermaus fliegt quer durchs Licht.
      flug(W, t, q, dreh, sinn, o = {}) {
        const zahl = o.zahl || 3;
        const ab = lerp(1450, 1000, Q(q));
        const D = [300, 210, 380, 250];
        for (let i = 0; i < zahl; i += 1) {
          const a = dreh + sinn * i * 1.9;
          fledermaus(W.fleder, t + i * ab, Math.cos(a) * D[i % D.length], Math.sin(a) * D[i % D.length], a + Math.PI / 2 * (i % 2 ? 1 : -1));
        }
        return zahl * ab + 400;
      },
      // Die Stichflamme: zurück – und danach mitten hinein.
      stichflamme(W, t, q) {
        const tF = t + K.SF_WARN * (1 - Q(q) * 0.28);
        const tE = tF + K.SF_FLAMME;
        W.flammen.push({ t0: t, tF, tE, tG: tE + K.SF_GLUT, nr: W.flammen.length });
        melde(W, t, "warnung");
        melde(W, tF, "stichflamme");
        melde(W, tE, "glut");
        melde(W, tE + K.SF_GLUT, "glutaus");
        return tE - t + K.SF_GLUT - 500;
      },
    };

    // Das Programm: was wann kommt. Jedes Muster einmal für sich, dann zu
    // zweit. [Muster, Stärke, Pause danach (ms), Masse, dazu …]
    const PROGRAMM = Z.PROGRAMM || [
      ["kranz", 0, 300, { reihen: 3 }],
      ["spirale", 0, 600, { dauer: 4000 }],
      ["faecher", 0.1, 300, { zahl: 3 }],
      ["stichflamme", 0.1, 0],
      ["mauer", 0.4, 200],
      ["rosette", 0.6, 300, { dauer: 4300 }],
      ["scheit", 0.65, 200],
      ["flug", 0.6, 200, null, ["kranz", 0.6, { n: 9, reihen: 3 }]],
      ["stichflamme", 0.5, 0],
      ["gegenlauf", 1.0, 300, { dauer: 4400 }],
      ["wind", 1.0, 200, { dauer: 4600 }, ["kranz", 1.3, { reihen: 4 }]],
      ["regen", 1.1, 200, { dauer: 4200 }, ["spirale", 1.0, { arme: 2, dauer: 4000 }]],
      ["mauer", 0.9, 200, null, ["faecher", 0.6, { zahl: 3 }]],
      ["stichflamme", 0.9, 0],
    ];
    // Danach reihum, immer zwei zugleich und jede Runde stärker.
    const REIGEN = [
      ["spirale", ["faecher"]],
      ["rosette", ["scheit"]],
      ["gegenlauf", ["flug"]],
      ["mauer", ["wind"]],
      ["stichflamme"],
      ["regen", ["gegenlauf"]],
      ["kranz", ["faecher"]],
      ["scheit", ["spirale"]],
      ["mauer", ["flug"]],
      ["rosette", ["wind"]],
      ["stichflamme"],
    ];

    // -----------------------------------------------------------------------
    // Die Welt
    // -----------------------------------------------------------------------
    // Ein Funke, geboren zur Zeit t0 (vorher glimmt er glimm ms an seinem
    // Platz): vom Punkt (x0, y0) aus im Winkel th, Tempo v, Krümmung w.
    function funke(W, t0, th, v, w = 0, farbe = 0, glimm = 420, x0 = 0, y0 = 0, r0 = 66) {
      W.neu.push({ ab: t0 - glimm, t0, th, v, w, farbe, x0, y0, r0 });
    }
    function melde(W, t, art, x = 0, y = 0) { W.melden.push({ t, art, x, y }); }

    // Ein Flug der Fledermaus durch (x, y) in Richtung w: von aussen nach aussen.
    function fledermaus(liste, t, x, y, w, jagt = false) {
      const c = Math.cos(w), s = Math.sin(w);
      const R = 660;
      const b = x * c + y * s;
      const h = Math.sqrt(Math.max(1, b * b - (x * x + y * y) + R * R));
      const x0 = x + c * (-b - h), y0 = y + s * (-b - h);
      liste.push({ t0: t, tS: t + K.RUF, x0, y0, c, s, lang: 2 * h, tE: t + K.RUF + (2 * h) / K.V_FLEDER * 1000, jagt });
    }

    function neueWelt(zahl) {
      return {
        zahl, bis: 900, szene: 0,
        szenen: [],                // { name, t0, t1, q, dreh, sinn }
        neu: [], funken: [],       // funken: nach ab sortiert
        zielen: [], scheite: [], winde: [], regen: [], fleder: [], flammen: [], melden: [],
        windTab: [0, 0],           // Versatz durch den Wind je Schritt (x, y, x, y …)
      };
    }

    function baue(W, name, t, q, o) {
      const dreh = W.zahl() * TAU;
      const sinn = W.zahl() < 0.5 ? -1 : 1;
      const dauer = MUSTER[name](W, t, q, dreh, sinn, o);
      W.szenen.push({ name, t0: t, t1: t + dauer, q, dreh, sinn });
      return dauer;
    }

    // Die nächste Szene bauen.
    function anhaengen(W) {
      const i = W.szene;
      W.szene += 1;
      const t = W.bis;
      if (i < PROGRAMM.length) {
        const [name, q, pause, o, dazu] = PROGRAMM[i];
        const d = baue(W, name, t, q, o || {});
        const d2 = dazu ? baue(W, dazu[0], t + 300, dazu[1], dazu[2]) + 300 : 0;
        W.bis = t + Math.max(d, d2) + pause;
      } else {
        const j = i - PROGRAMM.length;
        const [name, dazu] = REIGEN[j % REIGEN.length];
        const q = Z.Q ? Z.Q(j) : 1.3 + 0.13 * j;
        const d = baue(W, name, t, q);
        const d2 = dazu ? baue(W, dazu[0], t + 400, q * 0.9) + 400 : 0;
        // Ab der zweiten Runde wird zu allem noch gezielt.
        if (dazu && j >= REIGEN.length && dazu[0] !== "faecher") baue(W, "faecher", t + 1500, q * 0.6, { zahl: 3 });
        W.bis = t + Math.max(d, d2) + Math.max(-1800, 300 - 90 * j);
      }
      W.neu.sort((a, b) => a.ab - b.ab);
      const F = W.funken;
      const vorher = F.length;
      for (const f of W.neu) F.push(f);
      W.neu.length = 0;
      // Zwei Szenen können sich um ein paar Funken überlappen (Glimmen).
      if (vorher && F.length > vorher && F[vorher - 1].ab > F[vorher].ab) F.sort((a, b) => a.ab - b.ab);
      W.melden.sort((a, b) => a.t - b.t);
      W.regen.sort((a, b) => a.t - b.t);
      W.zielen.sort((a, b) => a.t - b.t);
      W.fleder.sort((a, b) => a.t0 - b.t0);
    }
    function weltBis(W, t) { while (W.bis < t + 4000) anhaengen(W); }

    // Der Wind: wie stark er zur Zeit t weht (0 … 1) und wie weit er die
    // Funken bis dahin versetzt hat.
    const windStaerke = (b, t) => (t <= b.t0 || t >= b.t1 ? 0 : clamp(Math.min(t - b.t0, b.t1 - t) / 700, 0, 1));
    function windBis(W, n) {
      const T = W.windTab;
      while (T.length < 2 * (n + 2)) {
        const i = T.length / 2;
        const t = (i - 0.5) * K.TAKT_MS;
        let x = T[2 * i - 2], y = T[2 * i - 1];
        for (const b of W.winde) {
          const s = windStaerke(b, t);
          if (s) { const d = s * b.a * K.TAKT_MS / 1000; x += b.x * d; y += b.y * d; }
        }
        T.push(x, y);
      }
    }
    // Der Versatz zur Zeit t, in WV.
    const WV = { x: 0, y: 0 };
    function windVersatz(W, t) {
      const i = Math.max(0, t / K.TAKT_MS);
      const n = Math.floor(i);
      windBis(W, n + 1);
      const T = W.windTab, k = i - n;
      WV.x = T[2 * n] + (T[2 * n + 2] - T[2 * n]) * k;
      WV.y = T[2 * n + 1] + (T[2 * n + 3] - T[2 * n + 1]) * k;
      return WV;
    }

    // -----------------------------------------------------------------------
    // Der Lauf
    // -----------------------------------------------------------------------
    function neuerLauf(W) {
      weltBis(W, 0);
      const M = K.MAX;
      const feld = () => new Float64Array(M);
      return {
        W, ms: 0, tick: 0,
        x: 0, y: K.START_Y,
        sum: 0, punkte: 0,           // sum: Tausendstelpunkte
        ringMs: [0, 0, 0, 0], goldSum: 0, dunkelMs: 0,
        ring: 2,                     // in welchem Lichtkreis (0 innen … 3 aussen, 4 dunkel)
        jagd: 0,                     // wie lange sie schon draussen ist (ms)
        fleder: [],                  // die Flüge, die gerade gelten (Programm und Jagd)
        strahlen: [],                // wohin gerade gezielt wird
        aus: false, grund: "", durch: -1,
        i: 0, iM: 0, iZ: 0, iR: 0, iF: 0, iS: 0,
        ereignis: [],
        // Die Funken im Bild – typisierte Felder, kein Müll im Takt.
        n: 0, nr: 0,
        fT: feld(), fTh: feld(), fV: feld(), fW: feld(), fX: feld(), fY: feld(), fR: feld(), fC: feld(), fSn: feld(),
        wX: feld(), wY: feld(), pX: feld(), pY: feld(), fAb: feld(),
        fArt: new Uint8Array(M), fNr: new Int32Array(M),
      };
    }

    // Wo der Funke i zur Zeit t ist; wx, wy: der Wind-Versatz zur Zeit t.
    function ort(S, i, t, wx, wy, aus) {
      const a = t > S.fT[i] ? (t - S.fT[i]) / 1000 : 0;
      const r = S.fR[i] + S.fV[i] * a;
      if (S.fW[i]) {
        const th = S.fTh[i] + S.fW[i] * a;
        aus.x = S.fX[i] + Math.cos(th) * r;
        aus.y = S.fY[i] + Math.sin(th) * r;
      } else {
        aus.x = S.fX[i] + S.fC[i] * r;
        aus.y = S.fY[i] + S.fSn[i] * r;
      }
      if (a) { aus.x += wx - S.wX[i]; aus.y += wy - S.wY[i]; }
      return aus;
    }
    const PUNKT = { x: 0, y: 0 };

    function aufnehmen(S, f) {
      if (S.n >= K.MAX) return;
      const i = S.n;
      S.n += 1;
      S.fT[i] = f.t0; S.fTh[i] = f.th; S.fV[i] = f.v; S.fW[i] = f.w;
      S.fX[i] = f.x0; S.fY[i] = f.y0; S.fR[i] = f.r0;
      S.fC[i] = Math.cos(f.th); S.fSn[i] = Math.sin(f.th);
      const w = windVersatz(S.W, f.t0);
      S.wX[i] = w.x; S.wY[i] = w.y;
      S.fArt[i] = f.farbe; S.fAb[i] = f.ab; S.fNr[i] = S.nr; S.nr += 1;
      S.pX[i] = f.x0 + S.fC[i] * f.r0; S.pY[i] = f.y0 + S.fSn[i] * f.r0;
    }
    function weg(S, i) {
      const j = S.n - 1;
      S.n = j;
      if (i === j) return;
      S.fT[i] = S.fT[j]; S.fTh[i] = S.fTh[j]; S.fV[i] = S.fV[j]; S.fW[i] = S.fW[j];
      S.fX[i] = S.fX[j]; S.fY[i] = S.fY[j]; S.fR[i] = S.fR[j]; S.fC[i] = S.fC[j]; S.fSn[i] = S.fSn[j];
      S.wX[i] = S.wX[j]; S.wY[i] = S.wY[j]; S.pX[i] = S.pX[j]; S.pY[i] = S.pY[j];
      S.fArt[i] = S.fArt[j]; S.fAb[i] = S.fAb[j]; S.fNr[i] = S.fNr[j];
    }

    // Die Stichflamme, die gerade gilt (oder null), und wie weit das Feuer brennt.
    function flammeBei(W, t) {
      const L = W.flammen;
      for (let i = L.length - 1; i >= 0; i -= 1) if (t >= L[i].t0) return t < L[i].tG + 400 ? L[i] : null;
      return null;
    }
    function feuerRadius(W, t) {
      const f = flammeBei(W, t);
      if (!f || t < f.tF) return K.FEUER;
      if (t < f.tE) return lerp(K.FEUER, K.SF_R, clamp((t - f.tF) / 200, 0, 1));
      if (t < f.tE + 260) return lerp(K.SF_R, K.GLUT, clamp((t - f.tE) / 260, 0, 1));
      if (t < f.tG) return K.GLUT;
      return lerp(K.GLUT, K.FEUER, clamp((t - f.tG) / 400, 0, 1));
    }
    const goldBei = (W, t) => { const f = flammeBei(W, t); return Boolean(f && t >= f.tE && t < f.tG); };
    const ringBei = (r) => (r < K.RINGE[0] ? 0 : r < K.RINGE[1] ? 1 : r < K.RINGE[2] ? 2 : r <= K.RINGE[3] ? 3 : 4);
    // Wie weit eine Fledermaus zur Zeit t auf ihrer Linie ist (0 … lang).
    const flederWeg = (f, t) => (t - f.tS) / 1000 * K.V_FLEDER;

    // Der kürzeste Abstand (im Quadrat) zum Nullpunkt auf dem Weg von a nach b
    // – a und b: wo der eine relativ zum andern am Anfang und am Ende steht.
    function naechste(ax, ay, bx, by) {
      const dx = bx - ax, dy = by - ay;
      const l = dx * dx + dy * dy;
      const k = l > 0 ? clamp(-(ax * dx + ay * dy) / l, 0, 1) : 0;
      const x = ax + dx * k, y = ay + dy * k;
      return x * x + y * y;
    }

    function ende(S, grund, durch = -1) {
      if (S.aus) return;
      S.aus = true;
      S.grund = grund;
      S.durch = durch;
      S.ereignis.push({ art: "aus", grund, x: S.x, y: S.y });
    }

    // Ein Schritt: Die Motte will nach ziel (Einheiten); null: Sie bleibt.
    // schau (beim Zuschauen): { x, y, aus, grund } aus der Aufzeichnung – die
    // Motte steht genau dort, und aus ist es, wenn die Aufzeichnung es sagt.
    function schritt(S, ziel, schau = null) {
      S.ereignis.length = 0;
      if (S.aus) return;
      const W = S.W;
      const x0 = S.x, y0 = S.y;
      const tV = S.ms;
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      const t = S.ms;
      weltBis(W, t);
      if (schau) { S.x = schau.x; S.y = schau.y; } else if (ziel) {
        let zx = ziel.x, zy = ziel.y;
        const r = Math.hypot(zx, zy);
        if (r > K.RAND) { zx *= K.RAND / r; zy *= K.RAND / r; }
        const dx = zx - x0, dy = zy - y0;
        const d = Math.hypot(dx, dy);
        const k = d > K.V_MAX ? K.V_MAX / d : 1;
        S.x = Math.round(x0 + dx * k);
        S.y = Math.round(y0 + dy * k);
      }

      // Neue Funken, und was sonst beginnt.
      while (S.i < W.funken.length && W.funken[S.i].ab <= t) { aufnehmen(S, W.funken[S.i]); S.i += 1; }
      while (S.iM < W.melden.length && W.melden[S.iM].t <= t) { S.ereignis.push(W.melden[S.iM]); S.iM += 1; }
      // Gezielt: Der Strahl folgt der Motte und steht dann still.
      while (S.iZ < W.zielen.length && W.zielen[S.iZ].t - W.zielen[S.iZ].warn <= t) {
        const z = W.zielen[S.iZ];
        S.strahlen.push({ ...z, fest: false, th: 0 });
        S.ereignis.push({ art: "zielt", x: S.x, y: S.y });
        S.iZ += 1;
      }
      for (let i = S.strahlen.length - 1; i >= 0; i -= 1) {
        const z = S.strahlen[i];
        if (!z.fest) {
          z.th = Math.atan2(S.y, S.x);
          if (t >= z.t - 260) {
            z.fest = true;
            for (let j = 0; j < z.n; j += 1) aufnehmen(S, { ab: t, t0: z.t, th: z.th + (j - (z.n - 1) / 2) * z.breit, v: z.v, w: 0, farbe: 1, x0: 0, y0: 0, r0: 66 });
          }
        }
        if (t >= z.t) { S.ereignis.push({ art: "faecher", x: 0, y: 0 }); S.strahlen.splice(i, 1); }
      }

      // Die Fledermaus: aus dem Programm – und auf der Jagd, wenn die Motte zu
      // lange draussen im letzten Kreis bleibt.
      while (S.iF < W.fleder.length && W.fleder[S.iF].t0 <= t) { const f = W.fleder[S.iF]; S.fleder.push(f); S.ereignis.push({ art: "ruf", x: f.x0, y: f.y0 }); S.iF += 1; }
      const R = Math.hypot(S.x, S.y);
      if (R > K.RINGE[2]) S.jagd += K.TAKT_MS * (R > K.LICHT ? 2 : 1);
      else S.jagd = Math.max(0, S.jagd - K.TAKT_MS * 1.5);
      const grenze = Math.max(K.JAGD_MIN, K.JAGD - t * 0.012);
      S.jagdK = Math.min(1, S.jagd / grenze);
      if (S.jagd >= grenze && t >= K.JAGD_AB) {
        S.jagd = 0;
        // Quer herein, nicht vom Feuer her: Man sieht sie kommen.
        const w = Math.atan2(S.y, S.x) + Math.PI / 2 * (S.tick % 2 ? 1 : -1) + (S.x >= 0 ? 0.35 : -0.35);
        fledermaus(S.fleder, t, S.x, S.y, w, true);
        const f = S.fleder[S.fleder.length - 1];
        S.ereignis.push({ art: "ruf", x: f.x0, y: f.y0, jagt: true });
      }

      // Die Funken: weiter auf ihrer Bahn – und wer trifft?
      const wv = windVersatz(W, t);
      const wx = wv.x, wy = wv.y;
      let treffer = -1, best = (K.R_MOTTE + K.R_FUNKE) ** 2;
      for (let i = S.n - 1; i >= 0; i -= 1) {
        ort(S, i, t, wx, wy, PUNKT);
        const px = PUNKT.x, py = PUNKT.y;
        if (t > S.fT[i]) {
          const d = naechste(S.pX[i] - x0, S.pY[i] - y0, px - S.x, py - S.y);
          if (d < best) { best = d; treffer = S.fNr[i]; }
          if (px * px + py * py > K.WEG * K.WEG) { weg(S, i); continue; }
        }
        S.pX[i] = px; S.pY[i] = py;
      }

      // Punkte: je näher, desto mehr – in der Goldglut doppelt.
      const ring = ringBei(R);
      if (ring !== S.ring) { S.ereignis.push({ art: "ring", von: S.ring, nach: ring }); S.ring = ring; }
      if (ring < 4) {
        const satz = K.SATZ[ring] * K.TAKT_MS;
        S.ringMs[ring] += K.TAKT_MS;
        S.sum += satz;
        if (goldBei(W, t)) { S.sum += satz; S.goldSum += satz; }
      } else S.dunkelMs += K.TAKT_MS;
      S.punkte = Math.floor(S.sum / 1000);

      // Woran es endet.
      if (schau?.aus) ende(S, schau.grund, treffer);
      if (!schau && treffer >= 0) ende(S, "funke", treffer);
      const fr = feuerRadius(W, t);
      if (!schau && naechste(x0, y0, S.x, S.y) < fr * fr) { const f = flammeBei(W, t); ende(S, f && t >= f.tF && t < f.tE + 200 ? "flamme" : "feuer"); }
      while (S.iR < W.regen.length && W.regen[S.iR].t + K.RG_BRENNT < t) S.iR += 1;
      for (let i = S.iR; i < W.regen.length && W.regen[i].t <= t; i += 1) {
        const g = W.regen[i];
        if (g.t > tV) S.ereignis.push({ art: "aufschlag", x: g.x, y: g.y });
        if (!schau && naechste(x0 - g.x, y0 - g.y, S.x - g.x, S.y - g.y) < (K.RG_R + K.R_MOTTE) ** 2) ende(S, "regen");
      }
      for (let i = S.fleder.length - 1; i >= 0; i -= 1) {
        const f = S.fleder[i];
        if (t > f.tE) { S.fleder.splice(i, 1); continue; }
        if (tV < f.tS && t >= f.tS) S.ereignis.push({ art: "stoss", x: f.x0, y: f.y0 });
        if (schau || t < f.tS) continue;
        const a = Math.max(0, flederWeg(f, tV)), b = flederWeg(f, t);
        if (naechste(f.x0 + f.c * a - x0, f.y0 + f.s * a - y0, f.x0 + f.c * b - S.x, f.y0 + f.s * b - S.y) < (K.R_FLEDER + K.R_MOTTE) ** 2) ende(S, "fledermaus");
      }
      while (S.iS < W.scheite.length && W.scheite[S.iS].tB + 3000 < t) S.iS += 1;
    }

    const GRUENDE = ["", "funke", "feuer", "flamme", "regen", "fledermaus"];
    // Was die Aufzeichnung ausser dem Ort festhält: 0, am Ende 4 und der Grund mal 8.
    const lageC = (S) => (S.aus ? 4 + 8 * Math.max(0, GRUENDE.indexOf(S.grund)) : 0);
    // Einen Schritt aus der Aufzeichnung nachspielen.
    function nachspielen(S, o) {
      const c = Math.round(o.c) || 0;
      schritt(S, null, { x: Math.round(o.a), y: Math.round(o.b), aus: Boolean(c & 4), grund: GRUENDE[c >> 3] || "funke" });
    }

    return {
      K, TAU, MUSTER, PROGRAMM, REIGEN, GRUENDE, neueWelt, weltBis, neuerLauf, schritt, ort, windVersatz, windStaerke,
      flammeBei, feuerRadius, goldBei, ringBei, flederWeg, lageC, naechste, nachspielen,
    };
  }
  // --- Kern: Ende ---

  // --- Pilot: Anfang ---
  // Der eingebaute Pilot – für die Vorführung und die Prüfskripte. Er sieht
  // nur, was auch im Bild ist: Funken, die schon glimmen, Kreise am Boden, die
  // Fledermaus nach ihrem Ruf. Um die Motte liegt ein Gitter; für die nächsten
  // Augenblicke rechnet er aus, wie heiss es wann auf welchem Feld wird, und
  // sucht den kühlsten Weg hindurch. Mit lese (ms, bis er Neues begreift),
  // streu (Einheiten, wie unruhig die Hand ist), sicht (wie viele Funken er
  // zugleich beachtet), weit (Schritte zu 90 ms, wie weit er vorausdenkt),
  // tempo und mut (wie nah ans Feuer er will) spielt er wie ein Mensch.
  function pilotBauen(kern) {
    const { K } = kern;
    const HALB = 12;                 // so viele Felder reicht das Gitter in jede Richtung
    const B = 2 * HALB + 1;
    const FELD = 23;                 // Kantenlänge eines Feldes
    const DT = 90;                   // ein Schritt des Plans (ms)
    const MAXS = 18;
    const ZELLEN = B * B;

    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    function pilotNeu(o = {}) {
      const p = { lese: 60, streu: 0, sicht: 200, weit: 16, tempo: 620, mut: 215, takt: 2, gier: 1, fehler: 0, rand: 6, ...o };
      const r = Math.max(1, (p.tempo * DT) / 1000 / FELD);
      const zuege = [];
      for (let y = -3; y <= 3; y += 1) for (let x = -3; x <= 3; x += 1) { const d = Math.hypot(x, y); if (d <= r + 0.01) zuege.push({ x, y, i: y * B + x, k: d * 0.06 }); }
      return {
        ...p, zuege, zufall: wuerfel(p.saat || 1), zx: 0, zy: K.START_Y, nx: 0, ny: 0, n: 0, kannte: new Map(),
        glut: new Float32Array(ZELLEN), kosten: new Float32Array(ZELLEN), neu: new Float32Array(ZELLEN), von: new Int16Array(ZELLEN * MAXS),
        qi: new Int32Array(K.MAX), qd: new Float64Array(K.MAX),
      };
    }

    const P1 = { x: 0, y: 0 }, P2 = { x: 0, y: 0 };
    function ziel(S, P) {
      P.n += 1;
      // Die Hand zittert, mit etwas Gedächtnis.
      if (P.streu) {
        const g = () => (P.zufall() + P.zufall() + P.zufall() - 1.5) * 1.15;
        P.nx = P.nx * 0.85 + g() * P.streu;
        P.ny = P.ny * 0.85 + g() * P.streu;
      }
      if (P.n % P.takt === 0) denke(S, P);
      const dx = P.zx + P.nx * 0.5 - S.x, dy = P.zy + P.ny * 0.5 - S.y;
      const d = Math.hypot(dx, dy);
      const v = (P.tempo * K.TAKT_MS) / 1000;
      const k = d > v ? v / d : 1;
      return { x: S.x + dx * k, y: S.y + dy * k };
    }

    function denke(S, P) {
      const t = S.ms;
      const W = S.W;
      const wv = kern.windVersatz(W, t);
      const wx = wv.x, wy = wv.y;
      const mx = S.x, my = S.y;
      // Die Funken, die ihn etwas angehen – die nächsten, wenn alles weiterfliegt.
      let n = 0;
      for (let i = 0; i < S.n; i += 1) {
        const art = S.fArt[i] * 10 + (S.fW[i] ? 1 : 0);
        const alt = t - S.fAb[i];
        if (!P.kannte.has(art)) P.kannte.set(art, t);
        // Neues liest er langsamer.
        if (alt < P.lese * (t - P.kannte.get(art) < 2500 ? 1.6 : 1)) continue;
        kern.ort(S, i, t, wx, wy, P1);
        kern.ort(S, i, t + 400, wx, wy, P2);
        const d = Math.min((P1.x - mx) ** 2 + (P1.y - my) ** 2, (P2.x - mx) ** 2 + (P2.y - my) ** 2);
        if (d > 520 * 520) continue;
        P.qi[n] = i; P.qd[n] = d; n += 1;
      }
      let grenze = Infinity;
      if (n > P.sicht) { const l = Array.from(P.qd.subarray(0, n)).sort((a, b) => a - b); grenze = l[P.sicht]; }

      const f = kern.flammeBei(W, t);
      const kenntFlamme = f && t - f.t0 > P.lese;
      const gold = f && t >= f.tE + P.lese && t < f.tG;
      const { glut, zuege, von } = P;
      let { kosten, neu } = P;
      kosten.fill(1e9);
      kosten[HALB * B + HALB] = 0;
      const schritte = Math.min(MAXS, P.weit);
      for (let s = 0; s < schritte; s += 1) {
        const ms = (s + 1) * DT;
        const T = t + ms;
        const frueh = 1.5 - s / schritte;
        // Wie gut ein Feld an sich ist: nah an dem Kreis, in den er will.
        let mut = P.mut;
        if (gold) mut = f.tG - T > 350 ? Math.min(mut, 175 - 70 * P.gier) : Math.max(150, mut * 0.8);
        else if (kenntFlamme && T < f.tE) mut = Math.max(mut, K.SF_R + 50);
        let fr = kern.feuerRadius(W, T);
        if (f && !kenntFlamme && T < f.tE) fr = K.FEUER;
        const frS = (fr + 9 + P.rand) ** 2, frW = (fr + 36) ** 2;
        for (let y = 0, i = 0; y < B; y += 1) for (let x = 0; x < B; x += 1, i += 1) {
          const X = mx + (x - HALB) * FELD, Y = my + (y - HALB) * FELD;
          const r2 = X * X + Y * Y;
          if (r2 > 512 * 512) { glut[i] = 1e6; continue; }
          const r = Math.sqrt(r2);
          let g = Math.abs(r - mut) * 0.0035;
          if (r > K.RINGE[2] - 8) g += 0.15 + (S.jagdK || 0) * 0.6;
          if (r2 < frS) g += 90; else if (r2 < frW) g += 0.8;
          glut[i] = g;
        }
        const heiss = (px, py, qx, qy, tot, weich) => {
          // Alle Felder, die dem Weg von p nach q zu nahe kommen.
          const R = tot + weich;
          const x0 = Math.max(0, Math.ceil((Math.min(px, qx) - R - mx) / FELD) + HALB), x1 = Math.min(B - 1, Math.floor((Math.max(px, qx) + R - mx) / FELD) + HALB);
          const y0 = Math.max(0, Math.ceil((Math.min(py, qy) - R - my) / FELD) + HALB), y1 = Math.min(B - 1, Math.floor((Math.max(py, qy) + R - my) / FELD) + HALB);
          for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) {
            const X = mx + (x - HALB) * FELD, Y = my + (y - HALB) * FELD;
            const d = Math.sqrt(kern.naechste(px - X, py - Y, qx - X, qy - Y));
            if (d < tot) glut[y * B + x] += 60 * frueh;
            else if (d < R) glut[y * B + x] += 2.2 * frueh * (1 - (d - tot) / weich);
          }
        };
        for (let j = 0; j < n; j += 1) {
          if (P.qd[j] > grenze) continue;
          const i = P.qi[j];
          if (T + DT / 2 < S.fT[i]) continue;
          kern.ort(S, i, Math.max(S.fT[i], T - DT / 2), wx, wy, P1);
          kern.ort(S, i, T + DT / 2, wx, wy, P2);
          heiss(P1.x, P1.y, P2.x, P2.y, K.R_MOTTE + K.R_FUNKE + P.rand, 24);
        }
        // Ein Strahl, der noch folgt: dorthin wird geschossen, wo er jetzt zeigt.
        for (const z of S.strahlen) {
          if (z.fest || t < z.t - z.warn + P.lese || T < z.t) continue;
          const r = 66 + z.v * (T - z.t) / 1000;
          for (let j = 0; j < z.n; j += 1) { const w = z.th + (j - (z.n - 1) / 2) * z.breit; const c = Math.cos(w), s2 = Math.sin(w); heiss(c * (r - 12), s2 * (r - 12), c * (r + 12), s2 * (r + 12), K.R_MOTTE + K.R_FUNKE, 24); }
        }
        for (let i = S.iR; i < W.regen.length; i += 1) {
          const g = W.regen[i];
          if (g.t - K.RG_WARN + P.lese > t) break;
          if (T + DT / 2 < g.t || T - DT / 2 > g.t + K.RG_BRENNT) continue;
          heiss(g.x, g.y, g.x, g.y, K.RG_R + K.R_MOTTE + P.rand, 20);
        }
        for (const b of S.fleder) {
          if (t - b.t0 < P.lese || T + DT / 2 < b.tS) continue;
          const a0 = Math.max(0, kern.flederWeg(b, T - DT / 2)), a1 = kern.flederWeg(b, T + DT / 2);
          heiss(b.x0 + b.c * a0, b.y0 + b.s * a0, b.x0 + b.c * a1, b.y0 + b.s * a1, K.R_FLEDER + K.R_MOTTE + P.rand, 30);
        }
        neu.fill(1e9);
        const vS = s * ZELLEN;
        for (let y = 0, i = 0; y < B; y += 1) for (let x = 0; x < B; x += 1, i += 1) {
          const c = kosten[i];
          if (c > 1e8) continue;
          for (let z = 0; z < zuege.length; z += 1) {
            const Z = zuege[z];
            const nx = x + Z.x, ny = y + Z.y;
            if (nx < 0 || ny < 0 || nx >= B || ny >= B) continue;
            const j = i + Z.i;
            const k = c + glut[j] + Z.k;
            if (k < neu[j]) { neu[j] = k; von[vS + j] = i; }
          }
        }
        const h = kosten; kosten = neu; neu = h;
      }
      let best = Infinity, wo = HALB * B + HALB;
      for (let i = 0; i < ZELLEN; i += 1) { const k = kosten[i] + (P.fehler ? P.zufall() * P.fehler : 0); if (k < best) { best = k; wo = i; } }
      for (let s = schritte - 1; s >= 1; s -= 1) wo = von[s * ZELLEN + wo];
      P.zx = mx + ((wo % B) - HALB) * FELD;
      P.zy = my + (((wo / B) | 0) - HALB) * FELD;
      P.kosten = kosten; P.neu = neu;
    }
    return { pilotNeu, ziel, wuerfel };
  }
  // --- Pilot: Ende ---

  const kern = kernBauen();
  const { K } = kern;
  const pilot = pilotBauen(kern);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const weich = (k) => { const x = clamp(k, 0, 1); return x * x * (3 - 2 * x); };
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const ENDE_MS = 1150;           // so lange sieht man das Ende, bevor die Tafel kommt
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.motte", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const TEILE = 220;              // Zierfunken, Flügelstaub, Asche – wiederverwendet
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der die Runde endete
    dauer: 0,               // die Spielzeit (ms), zu der sie endete
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    mx: 0, my: K.START_Y,   // wo die Motte im Bild ist (Einheiten)
    zx: 0, zy: K.START_Y,   // wohin sie will
    vx: 0, vy: 0,           // wie schnell sie im Bild fliegt (geglättet, Einheiten je s)
    blick: -Math.PI / 2,    // wohin sie schaut
    neig: 0,                // wie sehr sie zur Seite kippt (-1 … 1)
    schlag: 0,              // der Flügelschlag (Phase)
    staub: 0,
    nah: 0,                 // wie nah am Feuer (0 … 1), geglättet – fürs Licht und den Klang
    ringLicht: [0, 0, 0, 0],// wie hell jeder Lichtkreis leuchtet
    gold: 0,                // wie sehr die Goldglut gerade leuchtet (0 … 1)
    stufe: 0,               // welche Farbe das Feuer hat (Zahl der Goldgluten)
    farbK: 1,               // wie weit der Wechsel zur neuen Farbe ist
    flacker: 1, flackZiel: 1,
    ruck: 0,                // Rütteln
    zoom: 0,
    puls: 0,                // kurzer Lichtstoss, wenn das Feuer Funken wirft
    wellen: [],             // Ringe, die sich ausbreiten
    zettel: [],             // «+38» am Ort
    hinweis: null,          // { text, bis }
    gezeigt: new Set(),     // welche Hinweise schon da waren
    goldVon: 0,             // der Stand der Tausendstelpunkte zu Beginn der Goldglut
    neuling: true,
    beruehrung: false,
    autopilot: null,
    teile: { n: 0, x: new Float32Array(TEILE), y: new Float32Array(TEILE), vx: new Float32Array(TEILE), vy: new Float32Array(TEILE), t: new Float32Array(TEILE), l: new Float32Array(TEILE), g: new Float32Array(TEILE), art: new Uint8Array(TEILE) },
  };

  let shell = null;
  let feld = null;
  let canvas = null;        // die Szene (WebGL, sonst 2D)
  let hud = null;           // Namen und Hinweise (2D, meist leer)
  let g = null;             // der Stift dazu
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klFeuer = null, klNacht = null, klFluegel = null, klWind = null;
  // Der Zeiger: Der Finger schiebt (seit seinem letzten Ort), die Maus führt.
  const zeiger = { id: null, x: 0, y: 0, maus: false, ox: 0, oy: 0 };
  const FINGER = 1.2;             // so viel weiter als der Finger geht die Motte
  const tasten = new Set();
  let tastVx = 0, tastVy = 0;

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }
  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o = {}, pause = 60) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }
  function kulisseAn() {
    kulisseAus();
    klNacht = klang()?.kulisse?.("motte.nacht", { laut: 0.35 }) || null;
    klFeuer = klang()?.kulisse?.("motte.feuer", { laut: 0.4 }) || null;
    klFluegel = klang()?.kulisse?.("motte.fluegel", { laut: 0.12 }) || null;
    klFeuer?.setze?.(0.4);
  }
  function kulisseAus() {
    klNacht?.stop(); klFeuer?.stop(); klFluegel?.stop(); klWind?.stop();
    klNacht = null; klFeuer = null; klFluegel = null; klWind = null;
  }
  // Das Feuer prasselt lauter, je näher die Motte ist, und ihre Flügel summen
  // höher – man hört, wie viel es gerade gibt.
  function klangTakt() {
    if (!klFeuer) return;
    const S = state.S;
    const aus = state.endet ? 0.35 : 1;
    const f = kern.flammeBei(S.W, S.ms);
    const flamme = f && S.ms >= f.tF && S.ms < f.tE ? 1 : 0;
    klFeuer.setze?.(clamp(0.25 + 0.6 * state.nah + flamme * 0.5, 0, 1));
    klFeuer.laut((0.3 + 0.5 * state.nah + 0.5 * flamme) * aus);
    klFluegel?.setze?.(0.25 + 0.65 * state.nah);
    klFluegel?.laut((state.endet ? 0 : 0.1 + 0.18 * state.nah));
    klNacht?.laut(0.38 * (1 - 0.7 * state.nah));
    let wind = 0;
    for (const b of S.W.winde) wind = Math.max(wind, kern.windStaerke(b, S.ms));
    if (wind > 0 && !klWind) { klWind = klang()?.kulisse?.("motte.wind", { laut: 0 }) || null; klWind?.setze?.(0.7); }
    klWind?.laut(0.7 * wind * aus);
    if (!wind && klWind) { klWind.stop(); klWind = null; }
  }

  // ---------------------------------------------------------------------------
  // Zierde: Funken, Staub, Asche, Ringe. Nach Math.random, nie gefährlich.
  // Arten: 0 Zierfunke (klein, dunkelrot), 1 Flügelstaub, 2 Asche, 3 Gold, 4 Glut
  // ---------------------------------------------------------------------------
  function teil(art, x, y, vx, vy, leben, gross) {
    const T = state.teile;
    let i = T.n;
    if (i >= TEILE) { i = (Math.random() * TEILE) | 0; } else T.n += 1;
    T.x[i] = x; T.y[i] = y; T.vx[i] = vx; T.vy[i] = vy; T.t[i] = 0; T.l[i] = leben; T.g[i] = gross; T.art[i] = art;
  }
  function streue(art, x, y, n, kraft, leben, gross) {
    for (let i = 0; i < n; i += 1) {
      const w = Math.random() * TAU, v = (0.25 + 0.75 * Math.random()) * kraft;
      teil(art, x, y, Math.cos(w) * v, Math.sin(w) * v, leben * (0.6 + 0.7 * Math.random()), gross * (0.6 + 0.8 * Math.random()));
    }
  }
  function welle(x, y, r0, r1, dauer, breit, r, gg, b, a = 1) {
    if (state.wellen.length > 14) state.wellen.shift();
    state.wellen.push({ x, y, r0, r1, dauer, breit, r, g: gg, b, a, t: 0 });
  }
  function teileTakt(dt) {
    const T = state.teile;
    for (let i = T.n - 1; i >= 0; i -= 1) {
      T.t[i] += dt;
      if (T.t[i] >= T.l[i]) {
        const j = T.n - 1;
        T.n = j;
        T.x[i] = T.x[j]; T.y[i] = T.y[j]; T.vx[i] = T.vx[j]; T.vy[i] = T.vy[j]; T.t[i] = T.t[j]; T.l[i] = T.l[j]; T.g[i] = T.g[j]; T.art[i] = T.art[j];
        continue;
      }
      const b = 1 - dt * (T.art[i] === 1 ? 2.4 : 1.6);
      T.vx[i] *= b; T.vy[i] *= b;
      T.x[i] += T.vx[i] * dt; T.y[i] += T.vy[i] * dt;
    }
    const W = state.wellen;
    for (let i = W.length - 1; i >= 0; i -= 1) { W[i].t += dt; if (W[i].t >= W[i].dauer) W.splice(i, 1); }
    const Z = state.zettel;
    for (let i = Z.length - 1; i >= 0; i -= 1) { Z[i].t += dt; if (Z[i].t > 1.4) Z.splice(i, 1); }
  }

  // Ein Satz für Neulinge, beim ersten Mal, am Ort.
  function hinweis(id, text, sek = 2.6) {
    if (!state.neuling || state.gezeigt.has(id)) return;
    state.gezeigt.add(id);
    state.hinweis = { text, von: state.zeit, bis: state.zeit + sek };
  }

  // ---------------------------------------------------------------------------
  // Was der Kern meldet – im Spiel und beim Zuschauen dasselbe
  // ---------------------------------------------------------------------------
  const NOTE = [79, 74, 71, 67];  // die Saite je Lichtkreis, innen am höchsten
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "ring") {
        // Nur hinein klingt es – und jeder Kreis eine Stufe höher.
        if (e.nach < e.von) ton("motte.kreis", { laut: 0.3 + 0.06 * (3 - e.nach), note: NOTE[e.nach] }, 160);
      } else if (e.art === "kranz" || e.art === "mauer") {
        state.puls = Math.max(state.puls, 1);
        ton("motte.funken", { laut: 0.42, hoehe: 0.9 + Math.random() * 0.2 }, 120);
        streue(0, 0, 0, 7, 260, 0.7, 5);
      } else if (e.art === "spirale" || e.art === "rosette") {
        state.puls = Math.max(state.puls, 0.45);
        ton("motte.funken", { laut: 0.28, hoehe: 1.05 + Math.random() * 0.45 }, 200);
      } else if (e.art === "zielt") {
        ton("motte.zielt", { laut: 0.34, hoehe: 1.05 }, 200);
        hinweis("zielt", "Der rosa Strahl zielt auf dich – weg da!");
      } else if (e.art === "faecher") {
        state.puls = Math.max(state.puls, 0.8);
        ton("motte.funken", { laut: 0.55, hoehe: 1.5 }, 60);
      } else if (e.art === "warnung") {
        ton("motte.warnung", { laut: 0.7 }, 0);
        hinweis("flamme", "Gleich schiesst eine Stichflamme hoch – hinaus aus dem roten Kreis!", 2.4);
      } else if (e.art === "stichflamme") {
        ton("motte.stichflamme", { laut: 0.95 }, 0);
        state.puls = 2.2;
        ruetteln(1);
        welle(0, 0, 90, 620, 0.75, 26, 1, 0.75, 0.45, 0.8);
        streue(4, 0, 0, 34, 900, 1.1, 9);
        kids()?.vibrate?.(18);
      } else if (e.art === "glut") {
        ton("motte.glut", { laut: 0.55 }, 0);
        state.goldVon = S.goldSum;
        state.stufe += 1;
        state.farbK = 0;
        welle(0, 0, 300, 40, 0.5, 14, 1, 0.8, 0.3, 0.7);
        hinweis("glut", "Jetzt hinein – die Goldglut gibt doppelte Punkte!", 2.6);
      } else if (e.art === "glutaus") {
        const mehr = Math.floor(S.goldSum / 1000) - Math.floor(state.goldVon / 1000);
        if (mehr > 0) state.zettel.push({ x: S.x, y: S.y, t: 0, text: `+${mehr}` });
      } else if (e.art === "wurf") {
        ton("motte.funken", { laut: 0.45, hoehe: 0.62 }, 0);
        hinweis("scheit", "Das Scheit platzt gleich – Abstand!");
      } else if (e.art === "platzt") {
        ton("motte.platzt", { laut: 0.6, hoehe: 0.72 }, 60);
        welle(e.x, e.y, 10, 130, 0.35, 12, 1, 0.7, 0.35, 0.9);
        streue(4, e.x, e.y, 14, 420, 0.6, 7);
        ruetteln(0.25);
      } else if (e.art === "wind") {
        hinweis("wind", "Der Wind drückt alle Funken zur Seite");
      } else if (e.art === "regen") {
        hinweis("regen", "Glut fällt herab – der Kreis am Boden zeigt, wo");
      } else if (e.art === "aufschlag") {
        ton("motte.platzt", { laut: 0.2, hoehe: 1.1 + Math.random() * 0.5 }, 70);
        welle(e.x, e.y, 12, 62, 0.3, 9, 1, 0.65, 0.3, 0.8);
        streue(4, e.x, e.y, 5, 240, 0.45, 6);
      } else if (e.art === "ruf") {
        ton("motte.ruf", { laut: 0.75 }, 0);
        welle(e.x * 0.86, e.y * 0.86, 10, 190, 0.7, 5, 0.75, 0.85, 1, 0.7);
        welle(e.x * 0.86, e.y * 0.86, 0, 120, 0.9, 4, 0.75, 0.85, 1, 0.5);
        if (e.jagt) hinweis("jagd", "Zu lange draussen: Die Fledermaus hat dich gehört!");
        else hinweis("flug", "Die Fledermaus fliegt quer hindurch – weg von ihrer Linie!");
      } else if (e.art === "stoss") {
        ton("motte.fledermaus", { laut: 0.6 }, 0);
      } else if (e.art === "aus") schluss(e, state.phase === "zuschauen");
    }
  }

  function ruetteln(k) { if (!ruhig()) { state.ruck = Math.max(state.ruck, k); state.zoom = Math.max(state.zoom, k); } }

  // Die Runde ist aus: Die Motte brennt – oder die Fledermaus hat sie.
  function schluss(e, nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = e.grund;
    state.mx = S.x; state.my = S.y;
    state.hinweis = null;
    ton("motte.tod", { laut: 0.9 }, 0);
    if (e.grund === "fledermaus") {
      ton("motte.fledermaus", { laut: 0.8, hoehe: 0.8 }, 0);
      streue(1, S.x, S.y, 26, 420, 0.9, 7);
    } else {
      streue(4, S.x, S.y, 22, 420, 0.8, 8);
      streue(2, S.x, S.y, 14, 160, 1.3, 9);
      welle(S.x, S.y, 12, 170, 0.45, 14, 1, 0.8, 0.45, 1);
    }
    ruetteln(0.7);
    kids()?.vibrate?.([30, 40, 60]);
    if (nurBild) return;
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function nachSchritt(S) {
    ereignisse(S);
    if (S.punkte !== state.punkte) {
      state.punkte = S.punkte;
      shell.setCount(state.punkte);
    }
  }

  // Wohin die Motte will: die Tasten schieben das Ziel, die Maus ist es, der
  // Finger hat es schon geschoben (fingerZieht).
  function zielStellen(dt) {
    let tx = 0, ty = 0;
    for (const t of tasten) { if (t === "l") tx -= 1; else if (t === "r") tx += 1; else if (t === "o") ty -= 1; else if (t === "u") ty += 1; }
    const l = Math.hypot(tx, ty) || 1;
    const a = 1 - Math.exp(-dt * 16);
    tastVx += ((tx / l) * 620 - tastVx) * a;
    tastVy += ((ty / l) * 620 - tastVy) * a;
    if (tasten.size || Math.abs(tastVx) + Math.abs(tastVy) > 6) {
      state.zx = state.mx + tastVx * dt;
      state.zy = state.my + tastVy * dt;
    } else if (zeiger.maus) {
      const w = weltVon(zeiger.x, zeiger.y);
      state.zx = w.x + zeiger.ox;
      state.zy = w.y + zeiger.oy;
    }
    const r = Math.hypot(state.zx, state.zy);
    if (r > K.RAND) { state.zx *= K.RAND / r; state.zy *= K.RAND / r; }
  }

  const WEG = { x: 0, y: 0 };
  function spielTakt(dt) {
    const S = state.S;
    const x0 = state.mx, y0 = state.my;
    if (!state.autopilot) {
      zielStellen(dt);
      const dx = state.zx - x0, dy = state.zy - y0;
      const d = Math.hypot(dx, dy);
      const weit = (K.V_MAX * dt * 1000) / K.TAKT_MS;
      const k = d > weit ? weit / d : 1;
      state.mx = x0 + dx * k;
      state.my = y0 + dy * k;
    }
    const vorher = state.rest;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    const ganz = state.rest - vorher || 1;
    let bis = K.TAKT_MS - vorher;
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      const vx = S.x, vy = S.y;
      if (state.autopilot) {
        const z = pilot.ziel(S, state.autopilot);
        WEG.x = z.x; WEG.y = z.y;
        state.vorX = vx; state.vorY = vy;
      } else {
        // Wo die Hand sie in genau diesem Schritt hatte.
        const k = clamp(bis / ganz, 0, 1);
        WEG.x = x0 + (state.mx - x0) * k;
        WEG.y = y0 + (state.my - y0) * k;
      }
      bis += K.TAKT_MS;
      kern.schritt(S, WEG);
      gegner?.takt(S.punkte, { a: S.x, b: S.y, c: kern.lageC(S) });
      nachSchritt(S);
    }
    if (S.aus) { state.rest = 0; return; }
    if (state.autopilot) {
      const k = clamp(state.rest / K.TAKT_MS, 0, 1);
      state.mx = lerp(state.vorX ?? S.x, S.x, k);
      state.my = lerp(state.vorY ?? S.y, S.y, k);
      state.zx = state.mx; state.zy = state.my;
    }
  }

  // Die Spielzeit im Bild (ms): zwischen zwei Schritten weiter – und nach dem
  // Ende rollt alles in Zeitlupe aus.
  function bildZeit() {
    const S = state.S;
    if (state.endet) return state.dauer + 170 * (1 - Math.exp(-(state.zeit - state.endet) * 3.2));
    // Der Pilot (und wer zuschaut) sieht die Motte zwischen den letzten zwei
    // Schritten; dort sind dann auch die Funken.
    if (state.autopilot) return Math.max(0, S.ms - K.TAKT_MS + state.rest);
    return S.ms + state.rest;
  }

  let mxVor = 0, myVor = 0;
  function nebenbei(dt) {
    const S = state.S;
    teileTakt(dt);
    const tot = Boolean(state.endet);
    const t = bildZeit();
    // Tempo, Neigung, Blick: Sie schaut immer ins Licht und legt sich in den Flug.
    if (dt > 0) {
      const a = 1 - Math.exp(-dt * 14);
      state.vx += ((state.mx - mxVor) / dt - state.vx) * a;
      state.vy += ((state.my - myVor) / dt - state.vy) * a;
    }
    mxVor = state.mx; myVor = state.my;
    const r = Math.hypot(state.mx, state.my) || 1;
    const zumFeuer = Math.atan2(-state.my, -state.mx);
    const v = Math.hypot(state.vx, state.vy);
    // Schnell geradeaus dreht sie sich in den Flug, langsam zurück zum Licht.
    const kurs = Math.atan2(state.vy, state.vx);
    let d = kurs - zumFeuer; d -= TAU * Math.round(d / TAU);
    const ziel = zumFeuer + clamp(d, -1, 1) * clamp((v - 120) / 900, 0, 0.75);
    let db = ziel - state.blick; db -= TAU * Math.round(db / TAU);
    state.blick += db * (1 - Math.exp(-dt * 11));
    const quer = (-state.vx * Math.sin(state.blick) + state.vy * Math.cos(state.blick)) / 700;
    state.neig += (clamp(quer, -1, 1) - state.neig) * (1 - Math.exp(-dt * 12));
    state.schlag += dt * (7.5 + 5.5 * clamp(v / 700, 0, 1) + 1.5 * state.nah);
    // Staub von den Flügeln, wenn sie schnell fliegt.
    if (!tot && state.phase !== "bereit" && v > 260 && !ruhig()) {
      state.staub += dt * v * 0.035;
      while (state.staub > 1) { state.staub -= 1; teil(1, state.mx + (Math.random() - 0.5) * 70, state.my + (Math.random() - 0.5) * 70, state.vx * 0.08 + (Math.random() - 0.5) * 40, state.vy * 0.08 + (Math.random() - 0.5) * 40, 0.7 + Math.random() * 0.4, 3.4); }
    }
    // Zierfunken steigen aus dem Feuer.
    if (Math.random() < dt * (ruhig() ? 5 : 16)) { const w = Math.random() * TAU, q = 30 + Math.random() * 60; teil(0, Math.cos(w) * q, Math.sin(w) * q, Math.cos(w) * 70 + (Math.random() - 0.5) * 60, Math.sin(w) * 70 + (Math.random() - 0.5) * 60, 0.7 + Math.random() * 0.8, 3.2); }
    const gold = !tot && kern.goldBei(S.W, t);
    state.gold += ((gold ? 1 : 0) - state.gold) * (1 - Math.exp(-dt * 8));
    if (gold && Math.random() < dt * 60) { const w = Math.random() * TAU, q = 50 + Math.random() * 330; teil(3, Math.cos(w) * q, Math.sin(w) * q, (Math.random() - 0.5) * 30, -30 - Math.random() * 40, 0.8 + Math.random() * 0.7, 4); }
    // Licht: das Feuer flackert, stösst auf, wenn es Funken wirft.
    if (Math.random() < dt * 14) state.flackZiel = 0.86 + Math.random() * 0.28;
    state.flacker += (state.flackZiel - state.flacker) * (1 - Math.exp(-dt * 13));
    state.puls *= Math.exp(-dt * 5.5);
    state.ruck *= Math.exp(-dt * 7);
    state.zoom *= Math.exp(-dt * 4);
    state.farbK = Math.min(1, state.farbK + dt / 3.4);
    const nah = tot ? 0 : clamp((K.LICHT - r) / (K.LICHT - 110), 0, 1);
    state.nah += (nah - state.nah) * (1 - Math.exp(-dt * 7));
    for (let i = 0; i < 4; i += 1) {
      const soll = !tot && state.phase !== "bereit" && S.ring === i ? 1 : 0;
      state.ringLicht[i] += (soll - state.ringLicht[i]) * (1 - Math.exp(-dt * (soll ? 14 : 5)));
    }
    if (state.hinweis && state.zeit > state.hinweis.bis) state.hinweis = null;
  }

  function takt(dt) {
    state.zeit += dt;
    const S = state.S;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist die Runde aus, läuft die Uhr weiter, und die Aufzeichnung hält den
    // letzten Ort fest: So sieht man das Ende beim Zuschauen so lange wie
    // damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") {
      S.ms += dt * 1000;
      gegner?.takt(state.punkte, { a: S.x, b: S.y, c: kern.lageC(S) });
    } else if (state.phase === "bereit") {
      // Vor dem Start schwebt sie auf der Stelle.
      state.mx = Math.sin(state.zeit * 1.3) * 16;
      state.my = K.START_Y + Math.sin(state.zeit * 2.1) * 9;
      state.zx = 0; state.zy = K.START_Y;
    }
    nebenbei(dt);
    klangTakt();
  }

  // Wird es zäh, malt die Szene mit weniger Bildpunkten – flüssig geht vor.
  function gueteTakt(sekunden) {
    if (view.fest || state.phase === "bereit" || sekunden > 0.2 || document.hidden) { view.langsam = 0; return; }
    view.schnitt += (sekunden - view.schnitt) * 0.06;
    // Hat weniger Auflösung nichts gebracht und kommt genau jedes zweite Bild,
    // spart das Gerät Strom (30 Bilder je Sekunde): zurück zur vollen Schärfe.
    if (view.vorher) {
      view.seit += sekunden;
      if (view.seit > 1.3) {
        if (view.schnitt > 0.0315 && view.schnitt < 0.0352 && view.schnitt > view.vorher * 0.93) { view.guete = 1; view.fest = true; view.cssW = 0; }
        view.vorher = 0;
      }
      return;
    }
    if (sekunden > 0.0215) view.langsam += sekunden;
    else view.langsam = Math.max(0, view.langsam - sekunden * 0.6);
    if (sekunden < 0.0185) view.schnell += sekunden; else view.schnell = 0;
    let neu = view.guete;
    if (gl && view.guete < 0.5 && sekunden > 0.036) view.zaeh = (view.zaeh || 0) + sekunden;
    if (view.langsam > 0.9) { neu = Math.max(0.45, view.guete * 0.82); if (neu < view.guete) { view.vorher = view.schnitt; view.seit = 0; } }
    else if (view.schnell > 12 && view.guete < 0.99 && view.hoch < 1) { neu = Math.min(1, view.guete / 0.82); view.hoch += 1; }
    if (neu === view.guete) return;
    view.guete = neu;
    view.langsam = 0;
    view.schnell = 0;
    view.cssW = 0;
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    gueteTakt((now - last) / 1000);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // cx, cy: die Mitte des Feuers (CSS-Pixel); s: CSS-Pixel je Einheit; pw, ph:
  // die Bildpunkte der Szene (dpr mal Güte). Das Licht (500 Einheiten) füllt
  // die kurze Seite; was darüber hinaus zu sehen ist, ist Alp, Kante und
  // Nebelmeer. Hoch und quer zeigen dieselbe Welt.
  const view = {
    dpr: 1, cssW: 0, cssH: 0, frei: 0, pw: 0, ph: 0, s: 0.36, cx: 0, cy: 0, hochkant: true,
    guete: 1, langsam: 0, schnell: 0, hoch: 0, fest: false, schnitt: 0.016, vorher: 0, seit: 0,
    ox: 0, oy: 0, z: 1,      // was die Kamera gerade dazutut: Versatz (Einheiten), Zoom
  };
  const HALB = 541;                // so weit reicht das Bild auf der kurzen Seite
  const PARALLAXE = 0.045;         // um so viel weicht die Welt der Motte aus
  const bildX = (x) => view.cx + (x + view.ox) * view.s * view.z;
  const bildY = (y) => view.cy + (y + view.oy) * view.s * view.z;
  // Ein Punkt des Bildes (CSS-Pixel) in der Welt – so, dass die Motte genau
  // unter der Maus steht, wenn sie dort ankommt.
  const weltVon = (px, py) => ({ x: (px - view.cx) / view.s / (1 - PARALLAXE), y: (py - view.cy) / view.s / (1 - PARALLAXE) });

  function buildPlatz() {
    const platz = shell.el("div", "mot-platz");
    feld = shell.el("div", "mot-feld");
    feld.append(canvas, hud);
    platz.append(feld);
    return platz;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    // Auf der Grafikkarte höchstens gut drei Millionen Bildpunkte, ohne sie
    // deutlich weniger (dann malt der Prozessor).
    const grenze = gl ? 3.2e6 : 0.75e6;
    const dpr = clamp(Math.min(shellApi.geraetDpr(), Math.sqrt(grenze / (cssW * cssH))), 0.7, 2);
    // Während der Runde bleibt das Feuer, wo es ist – auch wenn sich oben die
    // Leiste ändert.
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && cssW === view.mW && cssH === view.mH;
    const frei = laeuft ? view.frei : Math.min(cssH * 0.3, shell?.frei?.(feld) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    const andere = cssW !== view.mW || cssH !== view.mH || frei !== view.frei;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.frei = frei;
    view.mW = cssW; view.mH = cssH;
    view.pw = Math.max(2, Math.round(cssW * dpr * view.guete));
    view.ph = Math.max(2, Math.round(cssH * dpr * view.guete));
    const hoch = cssH - frei;
    view.hochkant = hoch > cssW;
    const kurz = Math.min(cssW, hoch);
    view.s = kurz / (2 * HALB);
    view.cx = cssW / 2;
    // Hochkant liegt das Feuer eine Spur über der Mitte: Unten hat der Daumen Platz.
    view.cy = frei + hoch / 2 - Math.min(hoch * 0.05, Math.max(0, hoch - cssW) * 0.14);
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    const hd = Math.min(2, Math.max(1, shellApi.geraetDpr()));
    view.hd = hd;
    const hw = Math.round(cssW * hd), hh = Math.round(cssH * hd);
    if (hud.width !== hw) hud.width = hw;
    if (hud.height !== hh) hud.height = hh;
    hudVoll = true;
    if (andere) weltMalen();
  }

  // ---------------------------------------------------------------------------
  // Farben je Stufe: das Licht der Nacht, das Nebelmeer und das Feuer. Nach
  // jeder Goldglut brennt es in der nächsten Farbe – bengalisches Feuer.
  // ---------------------------------------------------------------------------
  // amb: Himmelslicht · n1, n2: Nebel oben, unten · f1: Feuerschein fern,
  // f2: nah · k1, k2, k3: die Flamme aussen, innen, im Kern
  const STIMMUNG = [
    { amb: [0.20, 0.19, 0.40], n1: [0.62, 0.47, 0.70], n2: [0.17, 0.15, 0.36], f1: [1.0, 0.40, 0.10], f2: [1.0, 0.70, 0.34], k1: [0.95, 0.22, 0.04], k2: [1.0, 0.58, 0.12], k3: [1.0, 0.95, 0.72] },
    { amb: [0.12, 0.13, 0.32], n1: [0.36, 0.38, 0.68], n2: [0.09, 0.10, 0.27], f1: [1.0, 0.16, 0.34], f2: [1.0, 0.50, 0.56], k1: [0.80, 0.04, 0.24], k2: [1.0, 0.26, 0.40], k3: [1.0, 0.88, 0.86] },
    { amb: [0.07, 0.11, 0.23], n1: [0.22, 0.38, 0.52], n2: [0.05, 0.09, 0.20], f1: [0.08, 0.80, 0.52], f2: [0.50, 1.0, 0.74], k1: [0.0, 0.50, 0.36], k2: [0.18, 0.92, 0.58], k3: [0.86, 1.0, 0.90] },
    { amb: [0.10, 0.11, 0.28], n1: [0.46, 0.50, 0.82], n2: [0.10, 0.11, 0.30], f1: [0.40, 0.20, 1.0], f2: [0.72, 0.56, 1.0], k1: [0.26, 0.16, 0.86], k2: [0.48, 0.50, 1.0], k3: [0.93, 0.95, 1.0] },
    { amb: [0.34, 0.26, 0.38], n1: [1.0, 0.68, 0.58], n2: [0.44, 0.26, 0.44], f1: [1.0, 0.50, 0.14], f2: [1.0, 0.82, 0.48], k1: [1.0, 0.32, 0.05], k2: [1.0, 0.70, 0.18], k3: [1.0, 0.98, 0.84] },
  ];
  const stimmung = (n) => STIMMUNG[n < STIMMUNG.length ? n : 1 + ((n - 1) % (STIMMUNG.length - 1))];
  // Die Stimmung von jetzt: zwischen der letzten und der neuen Farbe.
  const JETZT = { amb: [0, 0, 0], n1: [0, 0, 0], n2: [0, 0, 0], f1: [0, 0, 0], f2: [0, 0, 0], k1: [0, 0, 0], k2: [0, 0, 0], k3: [0, 0, 0] };
  function stimmungStellen(gold) {
    const a = stimmung(Math.max(0, state.stufe - 1)), b = stimmung(state.stufe);
    const k = state.stufe ? weich((state.farbK - 0.45) / 0.55) : 1;
    for (const f in JETZT) for (let i = 0; i < 3; i += 1) JETZT[f][i] = lerp(a[f][i], b[f][i], k);
    // In der Goldglut ist alles golden.
    if (gold > 0) {
      const G = GOLD;
      for (const f in G) for (let i = 0; i < 3; i += 1) JETZT[f][i] = lerp(JETZT[f][i], G[f][i], gold);
    }
  }
  const GOLD = { f1: [1.0, 0.62, 0.10], f2: [1.0, 0.86, 0.36], k1: [0.95, 0.36, 0.02], k2: [1.0, 0.74, 0.16], k3: [1.0, 0.97, 0.70] };
  // Die Funken: gold, rosa (zielt auf die Motte), türkis, violett.
  const FUNKENFARBE = [[1.0, 0.66, 0.16], [1.0, 0.26, 0.56], [0.10, 0.92, 0.86], [0.62, 0.42, 1.0]];

  // ---------------------------------------------------------------------------
  // Vorgemaltes (2D): die Alp mit allem, was darauf steht, und der Bogen mit
  // Motte, Fledermaus und Lichtern. Ein fester Würfel: jedes Mal gleich.
  // ---------------------------------------------------------------------------
  function neueLeinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  }
  const wuerfel = pilot.wuerfel;
  const rgba = (c, a = 1) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;

  // Die Dinge auf der Alp, in Einheiten der Welt: zwei Leinwände, eine für die
  // Farbe, eine für die Schatten, die das Feuer wirft (rot).
  const welt = { x0: 0, y0: 0, w: 1, h: 1, dinge: null, schatten: null, feuer: [], ax: 1, ay: 1 };
  function dingeMalen() {
    // Welcher Ausschnitt der Welt im Bild ist, mit etwas Rand für die Kamera.
    const rand = 46;
    welt.x0 = -view.cx / view.s - rand; welt.y0 = -view.cy / view.s - rand;
    welt.w = view.cssW / view.s + 2 * rand; welt.h = view.cssH / view.s + 2 * rand;
    // Wie weit die Alp reicht, bis sie zum Nebelmeer abbricht.
    const lang = Math.max(welt.w, welt.h) / 2;
    const weit = clamp(lang * 0.7, 640, 900);
    welt.ax = view.hochkant ? 640 : weit; welt.ay = view.hochkant ? weit : 640;
    const m = Math.min(view.s * view.dpr, Math.sqrt(1.7e6 / (welt.w * welt.h)));
    const f = welt.dinge = neueLeinwand(welt.w * m, welt.h * m);
    const sch = welt.schatten = neueLeinwand(welt.w * m * 0.6, welt.h * m * 0.6);
    const c = f.getContext("2d"), d = sch.getContext("2d");
    c.setTransform(f.width / welt.w, 0, 0, f.height / welt.h, -welt.x0 * f.width / welt.w, -welt.y0 * f.height / welt.h);
    d.fillStyle = "#000"; d.fillRect(0, 0, sch.width, sch.height);
    d.setTransform(sch.width / welt.w, 0, 0, sch.height / welt.h, -welt.x0 * sch.width / welt.w, -welt.y0 * sch.height / welt.h);
    const z = wuerfel(18910801);
    const oval = (x, y) => Math.hypot(x / welt.ax, y / welt.ay);

    // Ein Schatten: vom Ding weg vom Feuer, nach aussen breiter und blasser.
    const schatten = (x, y, breit, lang2, stark = 1) => {
      const r = Math.hypot(x, y) || 1, ux = x / r, uy = y / r;
      const v = d.createLinearGradient(x, y, x + ux * lang2, y + uy * lang2);
      v.addColorStop(0, `rgba(255,0,0,${stark})`); v.addColorStop(0.55, `rgba(255,0,0,${stark * 0.6})`); v.addColorStop(1, "rgba(255,0,0,0)");
      d.fillStyle = v;
      const b2 = breit * (1 + lang2 / r) * 1.05;
      d.beginPath();
      d.moveTo(x - uy * breit, y + ux * breit);
      d.lineTo(x + ux * lang2 - uy * b2, y + uy * lang2 + ux * b2);
      d.lineTo(x + ux * lang2 + uy * b2, y + uy * lang2 - ux * b2);
      d.lineTo(x + uy * breit, y - ux * breit);
      d.closePath(); d.fill();
    };
    // Die Seite zum Feuer leuchtet, die andere ist dunkel.
    const seite = (x, y, r, hell, dunkel) => {
      const l = Math.hypot(x, y) || 1;
      const v = c.createLinearGradient(x - x / l * r, y - y / l * r, x + x / l * r, y + y / l * r);
      v.addColorStop(0, hell); v.addColorStop(0.5, dunkel); v.addColorStop(1, dunkel);
      return v;
    };

    // Die Feuer der anderen Gipfel: Felsgrate, die aus dem Nebel ragen.
    welt.feuer = [];
    const plaetze = view.hochkant
      ? [[-330, -1], [260, -1.18], [-90, 1.02], [360, 1.14], [-400, 1.2], [60, -1.42]]
      : [[-1, -300], [-1.2, 250], [1.03, -210], [1.2, 330], [-1.38, -40], [1.42, 60]];
    const kante = lang - 60;
    for (const [px, py] of plaetze) {
      const x = view.hochkant ? px : px * (weit + 90), y = view.hochkant ? py * (weit + 90) : py;
      if (Math.abs(x) > welt.w / 2 + 80 || Math.abs(y) > kante + 260) continue;
      // Eine kleine Alp für sich: Felsrand, dunkle Matte, warm um ihr Feuer.
      const gr = 74 + z() * 34, w0 = z() * TAU, e = 0.72 + z() * 0.25, wd = z() * 3;
      const umriss = (f) => { c.beginPath(); for (let i = 0; i <= 60; i += 1) { const w = (i / 60) * TAU, q = gr * f * (1 + 0.10 * Math.sin(w * 3 + w0) + 0.07 * Math.sin(w * 5 + w0 * 2) + 0.05 * Math.sin(w * 11 + w0 * 5)); const a = Math.cos(w) * q, b = Math.sin(w) * q * e; c.lineTo(x + a * Math.cos(wd) - b * Math.sin(wd), y + a * Math.sin(wd) + b * Math.cos(wd)); } c.closePath(); };
      for (const [f, farbe] of [[1.26, "rgba(70, 72, 96, 0.30)"], [1.17, "rgba(84, 86, 108, 0.55)"], [1.08, "rgba(120, 120, 136, 0.95)"], [1.0, "rgb(58, 78, 66)"]]) { umriss(f); c.fillStyle = farbe; c.fill(); }
      const warm = c.createRadialGradient(x, y, 2, x, y, gr * 0.72);
      warm.addColorStop(0, "rgba(255, 214, 140, 0.95)"); warm.addColorStop(0.3, "rgba(236, 166, 84, 0.62)"); warm.addColorStop(1, "rgba(200, 120, 60, 0)");
      umriss(0.96); c.fillStyle = warm; c.fill();
      for (let i = 0; i < 16; i += 1) {
        const w = z() * TAU, q = gr * (0.42 + z() * 0.36), ux = Math.cos(w), uy = Math.sin(w), tx = x + ux * q, ty = y + uy * q * 0.9;
        c.strokeStyle = "rgba(14, 18, 26, 0.5)"; c.lineWidth = 5; c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx + ux * 17, ty + uy * 17); c.stroke();
        c.fillStyle = "#1e3a34"; c.beginPath(); c.arc(tx, ty, 4 + z() * 3, 0, TAU); c.fill();
        c.fillStyle = "#c69a58"; c.beginPath(); c.arc(tx - ux * 1.6, ty - uy * 1.6, 2, 0, TAU); c.fill();
      }
      welt.feuer.push({ x, y, k: z() });
    }

    // Ein Weg schlängelt sich vom Feuer über die Alp zur Kante.
    c.lineCap = "round"; c.lineJoin = "round";
    const wegAus = view.hochkant ? [[36, 118], [96, 250], [30, 390], [120, 520], [60, 660], [170, 800]] : [[118, 40], [262, 96], [420, 40], [560, 140], [700, 90], [860, 190]];
    for (const [breit, farbe] of [[26, "rgba(60, 46, 34, 0.35)"], [16, "rgba(150, 122, 90, 0.42)"], [7, "rgba(190, 160, 122, 0.32)"]]) {
      c.strokeStyle = farbe; c.lineWidth = breit; c.beginPath(); c.moveTo(wegAus[0][0], wegAus[0][1]);
      for (let i = 1; i < wegAus.length - 1; i += 1) c.quadraticCurveTo(wegAus[i][0], wegAus[i][1], (wegAus[i][0] + wegAus[i + 1][0]) / 2, (wegAus[i][1] + wegAus[i + 1][1]) / 2);
      c.stroke();
    }

    // Die Feuerstelle: verbrannte Erde, Steinkreis, Scheite im Stern.
    const asche = c.createRadialGradient(0, 0, 10, 0, 0, 170);
    asche.addColorStop(0, "rgba(18, 11, 9, 0.98)"); asche.addColorStop(0.55, "rgba(30, 20, 16, 0.86)"); asche.addColorStop(1, "rgba(34, 24, 18, 0)");
    c.fillStyle = asche; c.beginPath(); c.arc(0, 0, 170, 0, TAU); c.fill();
    for (let i = 0; i < 20; i += 1) {
      const w = (i / 20) * TAU + z() * 0.12, r = 104 + z() * 7, x = Math.cos(w) * r, y = Math.sin(w) * r, gr = 10 + z() * 5;
      c.fillStyle = seite(x, y, gr, "#e0b48a", "#3a332f");
      c.beginPath(); c.ellipse(x, y, gr, gr * (0.7 + z() * 0.25), w + z(), 0, TAU); c.fill();
      schatten(x, y, gr * 0.7, 70, 0.7);
    }
    for (let i = 0; i < 9; i += 1) {
      const w = (i / 9) * TAU + 0.2;
      c.save(); c.rotate(w); c.fillStyle = "#1c110c"; c.fillRect(14, -9, 76, 18); c.fillStyle = "#7c4526"; c.fillRect(16, -7, 72, 5); c.fillStyle = "#c98a55"; c.beginPath(); c.ellipse(90, 0, 5, 9, 0, 0, TAU); c.fill(); c.restore();
    }

    // Blumen im Gras: Alpenrosen, Enzian, Margeriten.
    const blumen = ["#ff7d9c", "#8fa4ff", "#fff3dc", "#ffd56b"];
    for (let i = 0; i < 420; i += 1) {
      const w = z() * TAU, r = 150 + Math.sqrt(z()) * 620, x = Math.cos(w) * r, y = Math.sin(w) * r;
      if (oval(x, y) > 0.9) continue;
      c.fillStyle = blumen[(z() * 4) | 0]; c.globalAlpha = 0.35 + z() * 0.4;
      c.beginPath(); c.arc(x, y, 1.6 + z() * 1.8, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
    // Steine.
    for (let i = 0; i < 30; i += 1) {
      const w = z() * TAU, r = 200 + z() * 440, x = Math.cos(w) * r, y = Math.sin(w) * r, gr = 5 + z() * 12;
      if (oval(x, y) > 0.94) continue;
      schatten(x, y, gr * 0.75, 60 + gr * 6, 0.75);
      c.fillStyle = seite(x, y, gr, "#e6cfb6", "#4a4a5a");
      c.beginPath(); c.ellipse(x, y, gr, gr * (0.65 + z() * 0.3), z() * 3, 0, TAU); c.fill();
    }

    // Die Leute um das Feuer: von oben Kopf und Schultern, die Schatten lang.
    const kleider = ["#8d3b3b", "#365a86", "#c7a35a", "#4e7a55", "#7a4b7d", "#b9b2a6", "#2f3a56", "#a85f34"];
    const haar = ["#3a2a20", "#6b4a2c", "#c9a066", "#1f1a1c", "#8d8a88", "#7c3b22"];
    const mensch = (x, y, gr) => {
      const w = Math.atan2(-y, -x);
      schatten(x, y, gr * 0.62, 150 + z() * 60, 0.95);
      c.save(); c.translate(x, y); c.rotate(w);
      c.fillStyle = kleider[(z() * 8) | 0]; c.beginPath(); c.ellipse(0, 0, gr * 0.5, gr, 0, 0, TAU); c.fill();
      c.fillStyle = "rgba(255, 196, 130, 0.55)"; c.beginPath(); c.ellipse(gr * 0.22, 0, gr * 0.25, gr * 0.86, 0, 0, TAU); c.fill();
      c.fillStyle = haar[(z() * 6) | 0]; c.beginPath(); c.arc(0, 0, gr * 0.44, 0, TAU); c.fill();
      c.fillStyle = "rgba(255, 210, 160, 0.8)"; c.beginPath(); c.ellipse(gr * 0.3, 0, gr * 0.14, gr * 0.26, 0, 0, TAU); c.fill();
      c.restore();
    };
    for (const [w0, zahl] of [[0.45, 4], [1.25, 2], [2.2, 5], [3.45, 3], [4.3, 2], [5.4, 4]]) {
      for (let i = 0; i < zahl; i += 1) { const w = w0 + (i - (zahl - 1) / 2) * 0.115 + (z() - 0.5) * 0.03, r = 322 + (i % 2) * 17 + z() * 12; mensch(Math.cos(w) * r, Math.sin(w) * r, 18 + z() * 3 - (z() < 0.25 ? 5 : 0)); }
    }

    // Kühe, Zaun, Hütte, Tannen: am Rand des Lichts.
    const kuh = (x, y, w) => {
      schatten(x, y, 17, 190, 0.95);
      c.save(); c.translate(x, y); c.rotate(w); c.scale(1.35, 1.35);
      c.fillStyle = "#5d3b28"; c.beginPath(); c.ellipse(0, 0, 27, 13, 0, 0, TAU); c.fill();
      c.fillStyle = "#efe2cf"; for (const [a, b, e, h] of [[-12, -4, 8, 6], [7, 5, 9, 6], [2, -8, 7, 4]]) { c.beginPath(); c.ellipse(a, b, e, h, 0.4, 0, TAU); c.fill(); }
      c.fillStyle = "#6d4730"; c.beginPath(); c.ellipse(32, 1, 10, 7, 0, 0, TAU); c.fill();
      c.fillStyle = "#f2e4d2"; c.beginPath(); c.ellipse(38, 1, 4, 5, 0, 0, TAU); c.fill();
      c.strokeStyle = "#e9dcc4"; c.lineWidth = 2; c.beginPath(); c.moveTo(27, -7); c.lineTo(31, -13); c.moveTo(27, 9); c.lineTo(31, 15); c.stroke();
      c.fillStyle = "#e8b84a"; c.beginPath(); c.arc(25, 1, 3, 0, TAU); c.fill();
      c.restore();
    };
    const O = view.hochkant ? (x, y) => [x, y] : (x, y) => [y, x];
    for (const [a, b, w] of [[-150, 470, 0.5], [-215, 520, 2.6], [-70, 545, -0.4], [215, -500, 3.6], [130, -560, 1.0]]) { const [x, y] = O(a, b); kuh(x, y, w); }

    const zaun = (punkte) => {
      for (let i = 0; i < punkte.length - 1; i += 1) {
        const [ax, ay] = punkte[i], [bx, by] = punkte[i + 1];
        c.strokeStyle = "#a47a54"; c.lineWidth = 3.2; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
        c.strokeStyle = "rgba(255, 206, 150, 0.6)"; c.lineWidth = 1.2; c.stroke();
        const n = 3; for (let j = 0; j < n; j += 1) { const x = lerp(ax, bx, j / n), y = lerp(ay, by, j / n); schatten(x, y, 3, 130, 0.8); c.fillStyle = "#d3a878"; c.beginPath(); c.arc(x, y, 4, 0, TAU); c.fill(); }
      }
    };
    const bogenPunkte = (w0, w1, n, r) => Array.from({ length: n }, (_, i) => { const w = lerp(w0, w1, i / (n - 1)); return O(Math.cos(w) * r, Math.sin(w) * (r + 60)); });
    zaun(bogenPunkte(1.15, 2.4, 9, 462)); zaun(bogenPunkte(-2.35, -1.55, 6, 470));

    // Die Hütte: Schindeldach, First, Kamin, ein warmes Fenster.
    const huette = (x, y, w, gr) => {
      schatten(x, y, gr * 0.95, 330, 1);
      c.save(); c.translate(x, y); c.rotate(w); c.scale(gr / 50, gr / 50);
      c.fillStyle = "#1b1216"; c.fillRect(-62, -44, 124, 88);
      for (let s = -1; s <= 1; s += 2) for (let i = 0; i < 6; i += 1) {
        c.fillStyle = s < 0 ? `rgb(${150 - i * 13}, ${106 - i * 10}, ${78 - i * 7})` : `rgb(${72 - i * 5}, ${58 - i * 4}, ${66 - i * 4})`;
        c.fillRect(-60, s < 0 ? -7 - i * 6.5 : i * 6.5, 120, 7);
      }
      c.strokeStyle = "rgba(20, 12, 14, 0.5)"; c.lineWidth = 1;
      for (let i = 0; i < 46; i += 1) { const a = -58 + z() * 116, b = -40 + z() * 80; c.beginPath(); c.moveTo(a, b); c.lineTo(a, b + 6); c.stroke(); }
      c.fillStyle = "#e2b98c"; c.fillRect(-62, -2.5, 124, 4);
      c.fillStyle = "#6b5a58"; c.fillRect(22, 8, 14, 14); c.fillStyle = "#1a1216"; c.fillRect(25, 11, 8, 8);
      c.fillStyle = "#d9cbb8"; for (const [a, b] of [[-40, -20], [-10, -28], [34, -18], [-30, 22], [6, 28]]) { c.beginPath(); c.ellipse(a, b, 4, 3, 0, 0, TAU); c.fill(); }
      c.restore();
    };
    const [hx, hy] = view.hochkant ? [-268, -505] : [-600, -180];
    huette(hx, hy, view.hochkant ? 0.35 : 1.2, 56);
    const [h2x, h2y] = view.hochkant ? [330, 560] : [478, 322];
    huette(h2x, h2y, view.hochkant ? -0.5 : 0.7, 40);

    const tanne = (x, y, gr) => {
      schatten(x, y, gr * 0.72, gr * 7.5, 1);
      const w0 = z() * TAU;
      for (let lage = 0; lage < 4; lage += 1) {
        const R = gr * (1 - lage * 0.23), n = 13 - lage * 2;
        c.fillStyle = seite(x, y, R, ["#5f7a48", "#87904e", "#b9a35c", "#e6c57e"][lage], ["#23403c", "#2f5049", "#3d6157", "#4d7466"][lage]);
        c.beginPath();
        for (let i = 0; i < n * 2; i += 1) { const w = w0 + lage * 0.4 + (i / (n * 2)) * TAU, q = i % 2 ? R * (0.66 + z() * 0.1) : R * (0.94 + z() * 0.12); c.lineTo(x + Math.cos(w) * q, y + Math.sin(w) * q); }
        c.closePath(); c.fill();
      }
    };
    const baeume = [];
    for (let i = 0; i < 900 && baeume.length < 92; i += 1) {
      const x = welt.x0 + z() * welt.w, y = welt.y0 + z() * welt.h, r = Math.hypot(x, y), o = oval(x, y);
      if (r < 545 || o > 0.93 || Math.hypot(x - hx, y - hy) < 115 || Math.hypot(x - h2x, y - h2y) < 95) continue;
      // In Gruppen: Wald, wo das Rauschen hoch ist.
      if (Math.sin(x * 0.011 + 1.3) + Math.sin(y * 0.013 - x * 0.004) < -0.1) continue;
      const gr = 24 + z() * 20;
      if (baeume.some((b) => Math.hypot(b[0] - x, b[1] - y) < (b[2] + gr) * 0.62)) continue;
      baeume.push([x, y, gr]);
    }
    baeume.sort((a, b) => Math.hypot(b[0], b[1]) - Math.hypot(a[0], a[1]));
    for (const b of baeume) tanne(b[0], b[1], b[2]);
  }

  // Der Bogen: alles, was als Viereck gezeichnet wird. [x, y, w, h] in 1024.
  const BOGEN = 1024;
  const R = {
    halo: [0, 0, 128, 128], scheibe: [128, 0, 128, 128], kern: [256, 0, 128, 128], ring: [384, 0, 128, 128], breitring: [512, 0, 256, 256],
    schweif: [0, 128, 256, 64], strahl: [0, 192, 256, 64], stern: [256, 128, 128, 128], voll: [390, 134, 116, 116],
    z0: [768, 0, 128, 64], z1: [896, 0, 128, 64], z2: [768, 64, 128, 64], z3: [896, 64, 128, 64], flocke: [768, 128, 64, 64], fuehler: [768, 192, 256, 128],
    vorn: [0, 256, 340, 300], hinten: [340, 256, 260, 260], leib: [600, 256, 150, 300], schatten: [750, 330, 270, 226],
    fledfluegel: [0, 560, 400, 260], fledleib: [400, 560, 150, 220], scheit: [560, 560, 256, 72], riss: [560, 640, 256, 72], flamme: [820, 560, 200, 300],
  };
  let bogen = null;
  function bogenMalen() {
    if (bogen) return bogen;
    bogen = neueLeinwand(BOGEN, BOGEN);
    const c = bogen.getContext("2d");
    const z = wuerfel(77);
    const in_ = (r, fn) => { c.save(); c.beginPath(); c.rect(r[0], r[1], r[2], r[3]); c.clip(); c.translate(r[0], r[1]); fn(r[2], r[3]); c.restore(); };
    const rund = (r, stops) => in_(r, (w, h) => {
      const v = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2 - 1);
      for (const [k, f] of stops) v.addColorStop(k, f);
      c.fillStyle = v; c.fillRect(0, 0, w, h);
    });
    const W = (a) => `rgba(255, 255, 255, ${a})`;
    rund(R.halo, [[0, W(1)], [0.18, W(0.62)], [0.42, W(0.22)], [0.7, W(0.06)], [1, W(0)]]);
    rund(R.scheibe, [[0, W(1)], [0.62, W(1)], [0.8, W(0.5)], [1, W(0)]]);
    rund(R.kern, [[0, W(1)], [0.55, W(1)], [0.72, W(0.55)], [1, W(0)]]);
    rund(R.ring, [[0, W(0)], [0.74, W(0)], [0.86, W(1)], [0.93, W(0.9)], [1, W(0)]]);
    rund(R.breitring, [[0, W(0)], [0.62, W(0)], [0.88, W(0.7)], [0.95, W(1)], [1, W(0)]]);
    rund(R.flocke, [[0, W(1)], [0.5, W(0.7)], [1, W(0)]]);
    in_(R.voll, (w, h) => { c.fillStyle = "#fff"; c.fillRect(0, 0, w, h); });
    // Der Schweif eines Funkens: rechts der Kopf, links läuft er aus.
    for (const [r, hinten] of [[R.schweif, 2.2], [R.strahl, 0.6]]) in_(r, (w, h) => {
      const bild2 = c.createImageData(w, h);
      for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
        const k = x / (w - 1), q = Math.abs((y + 0.5) / h - 0.5) * 2;
        const a = r === R.schweif ? Math.pow(k, hinten) * Math.max(0, 1 - q / (0.15 + 0.8 * k)) ** 1.4 : (k < 0.06 ? k / 0.06 : Math.pow(1 - (k - 0.06) / 0.94, hinten)) * Math.max(0, 1 - q) ** 1.5;
        const i = (y * w + x) * 4;
        bild2.data[i] = bild2.data[i + 1] = bild2.data[i + 2] = 255; bild2.data[i + 3] = 255 * a;
      }
      c.putImageData(bild2, r[0], r[1]);
    });
    in_(R.stern, (w, h) => {
      c.translate(w / 2, h / 2); c.fillStyle = "#fff";
      for (let i = 0; i < 4; i += 1) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(0, -4); c.lineTo(60, 0); c.lineTo(0, 4); c.fill(); }
      const v = c.createRadialGradient(0, 0, 0, 0, 0, 26); v.addColorStop(0, W(1)); v.addColorStop(1, W(0)); c.fillStyle = v; c.fillRect(-26, -26, 52, 52);
    });
    ["10", "6", "3", "1"].forEach((t, i) => in_(R[`z${i}`], (w, h) => {
      c.font = "800 46px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillStyle = "#fff"; c.fillText(`+${t}`, w / 2, h / 2 + 3);
    }));

    // --- Die Motte: ein Nachtpfauenauge, der rechte Flügel (links gespiegelt) ---
    const auge = (x, y, r) => {
      const ringe = [[1, "#2a1a1c"], [0.86, "#f3d79a"], [0.7, "#8a3b2c"], [0.56, "#1a1420"], [0.42, "#4a8fe0"], [0.26, "#120d14"]];
      for (const [k, f] of ringe) { c.fillStyle = f; c.beginPath(); c.arc(x, y, r * k, 0, TAU); c.fill(); }
      c.fillStyle = W(0.95); c.beginPath(); c.ellipse(x - r * 0.16, y - r * 0.2, r * 0.13, r * 0.08, -0.6, 0, TAU); c.fill();
      c.strokeStyle = "rgba(190, 225, 255, 0.9)"; c.lineWidth = r * 0.09; c.beginPath(); c.arc(x, y, r * 0.42, 2.6, 4.6); c.stroke();
    };
    const fluegel = (pfad, wurzel, baender, augeBei, rippen) => {
      c.save(); pfad(); c.clip();
      const v = c.createRadialGradient(wurzel[0], wurzel[1], 10, wurzel[0], wurzel[1], 330);
      v.addColorStop(0, "#8d5a48"); v.addColorStop(0.16, "#e2c3a2"); v.addColorStop(0.36, "#fff6e4"); v.addColorStop(0.64, "#fdeed6"); v.addColorStop(0.78, "#e0a67c"); v.addColorStop(0.9, "#8f4338"); v.addColorStop(1, "#5a2230");
      c.fillStyle = v; c.fillRect(0, 0, 400, 400);
      // Wellige Binden rund um die Wurzel.
      for (const [r, breit, farbe] of baender) {
        c.strokeStyle = farbe; c.lineWidth = breit; c.beginPath();
        for (let w = -1.8; w <= 1.8; w += 0.04) { const q = r + Math.sin(w * 13 + r) * 5 + Math.sin(w * 5) * 7; c.lineTo(wurzel[0] + Math.cos(w) * q, wurzel[1] + Math.sin(w) * q); }
        c.stroke();
      }
      // Adern und feine Schuppen.
      c.strokeStyle = "rgba(90, 52, 40, 0.42)"; c.lineWidth = 1.6;
      for (const w of rippen) { c.beginPath(); c.moveTo(wurzel[0], wurzel[1]); c.quadraticCurveTo(wurzel[0] + Math.cos(w) * 150, wurzel[1] + Math.sin(w) * 150 - 8, wurzel[0] + Math.cos(w) * 340, wurzel[1] + Math.sin(w) * 340); c.stroke(); }
      for (let i = 0; i < 1500; i += 1) { const x = z() * 340, y = z() * 300, w = Math.atan2(y - wurzel[1], x - wurzel[0]); c.strokeStyle = z() < 0.5 ? "rgba(255, 246, 228, 0.16)" : "rgba(80, 44, 34, 0.14)"; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(w) * 7, y + Math.sin(w) * 7); c.stroke(); }
      auge(augeBei[0], augeBei[1], augeBei[2] * 1.22);
      c.restore();
      c.save(); pfad(); c.strokeStyle = "#331420"; c.lineWidth = 11; c.stroke(); c.restore();
    };
    in_(R.vorn, () => fluegel(() => {
      c.beginPath(); c.moveTo(8, 246); c.bezierCurveTo(40, 160, 130, 60, 250, 22); c.bezierCurveTo(300, 8, 334, 14, 332, 40);
      c.bezierCurveTo(330, 84, 306, 150, 292, 196); c.bezierCurveTo(262, 226, 200, 246, 150, 262); c.bezierCurveTo(90, 284, 30, 292, 8, 268); c.closePath();
    }, [8, 256], [[112, 9, "rgba(104, 58, 44, 0.85)"], [124, 3, "rgba(255, 244, 222, 0.8)"], [238, 12, "rgba(120, 66, 48, 0.75)"], [252, 4, "rgba(255, 240, 214, 0.85)"], [300, 9, "rgba(92, 48, 38, 0.6)"]], [176, 158, 30], [-1.0, -0.85, -0.7, -0.52, -0.34, -0.15, 0]));
    in_(R.hinten, () => fluegel(() => {
      c.beginPath(); c.moveTo(6, 40); c.bezierCurveTo(70, 8, 170, 6, 226, 40); c.bezierCurveTo(262, 72, 250, 140, 214, 190);
      c.bezierCurveTo(180, 236, 120, 258, 78, 246); c.bezierCurveTo(40, 220, 18, 130, 6, 62); c.closePath();
    }, [6, 50], [[92, 7, "rgba(104, 58, 44, 0.7)"], [176, 12, "rgba(120, 66, 48, 0.8)"], [190, 4, "rgba(255, 240, 214, 0.85)"], [222, 9, "rgba(92, 48, 38, 0.6)"]], [134, 118, 27], [0.1, 0.35, 0.6, 0.85, 1.1, 1.3]));
    // Der Leib: Kopf oben, pelzige Brust, geringelter Hinterleib.
    in_(R.leib, (w) => {
      const mx = w / 2;
      for (let i = 0; i < 9; i += 1) { const y = 270 - i * 17, b = 11 + i * 2.9; c.fillStyle = i % 2 ? "#f0dcc0" : "#8f5a44"; c.beginPath(); c.ellipse(mx, y, b, 13, 0, 0, TAU); c.fill(); }
      const pelz = (x, y, rx, ry, n, farben, lang2) => { for (let i = 0; i < n; i += 1) { const a = z() * TAU, k = Math.sqrt(z()); const px = x + Math.cos(a) * rx * k, py = y + Math.sin(a) * ry * k; c.strokeStyle = farben[(z() * farben.length) | 0]; c.lineWidth = 2.2; c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a) * lang2 * (0.5 + z()), py + Math.sin(a) * lang2 * (0.5 + z()) + lang2 * 0.35); c.stroke(); } };
      pelz(mx, 212, 26, 58, 240, ["rgba(255, 242, 220, 0.6)", "rgba(196, 150, 112, 0.5)", "rgba(120, 72, 54, 0.45)"], 11);
      c.fillStyle = "#d9b793"; c.beginPath(); c.ellipse(mx, 112, 40, 48, 0, 0, TAU); c.fill();
      pelz(mx, 112, 40, 48, 520, ["#fff4e0", "#f0d7b4", "#d5a97d", "#a87556", "#fff9ee"], 17);
      c.fillStyle = "#c79a74"; c.beginPath(); c.arc(mx, 54, 21, 0, TAU); c.fill();
      pelz(mx, 56, 20, 18, 130, ["#fff2da", "#e3c19b", "#a87556"], 10);
      for (const s of [-1, 1]) { c.fillStyle = "#1a1216"; c.beginPath(); c.arc(mx + s * 16, 46, 7.5, 0, TAU); c.fill(); c.fillStyle = "rgba(255, 226, 180, 0.95)"; c.beginPath(); c.arc(mx + s * 15 - 2, 43, 2.4, 0, TAU); c.fill(); }
    });
    // Die gefiederten Fühler, beide zusammen: unten in der Mitte der Kopf.
    in_(R.fuehler, (w, h) => {
      for (const s of [-1, 1]) {
        const P = (k) => [w / 2 + s * (8 + 92 * Math.sin(k * 1.35)), h - 6 - 104 * k + 26 * k * k];
        for (let k = 0.08; k < 1; k += 0.035) { const [x, y] = P(k), [x2, y2] = P(k + 0.02), a = Math.atan2(y2 - y, x2 - x), l = 17 * Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.08)); c.strokeStyle = "rgba(240, 214, 176, 0.92)"; c.lineWidth = 2.2; c.beginPath(); c.moveTo(x + Math.cos(a - 1.1) * l, y + Math.sin(a - 1.1) * l); c.lineTo(x, y); c.lineTo(x + Math.cos(a + 1.1) * l, y + Math.sin(a + 1.1) * l); c.stroke(); }
        c.strokeStyle = "#8a5a42"; c.lineWidth = 4; c.beginPath(); for (let k = 0; k <= 1.001; k += 0.05) { const [x, y] = P(k); c.lineTo(x, y); } c.stroke();
      }
    });
    // Ihr Schatten am Boden: weich.
    in_(R.schatten, (w, h) => {
      for (let i = 0; i < 26; i += 1) { const k = i / 25; c.fillStyle = "rgba(255, 255, 255, 0.055)"; const m = 1 - k * 0.45; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(w / 2 + s * w * 0.22, h * 0.42, w * 0.25 * m, h * 0.24 * m, s * -0.5, 0, TAU); c.ellipse(w / 2 + s * w * 0.15, h * 0.62, w * 0.16 * m, h * 0.2 * m, s * 0.5, 0, TAU); c.fill(); } c.beginPath(); c.ellipse(w / 2, h * 0.55, w * 0.06 * m, h * 0.32 * m, 0, 0, TAU); c.fill(); }
    });

    // --- Die Fledermaus: der rechte Flügel mit Fingerknochen, der Leib ---
    in_(R.fledfluegel, () => {
      const P = () => { c.beginPath(); c.moveTo(6, 96); c.quadraticCurveTo(60, 40, 128, 30); c.quadraticCurveTo(230, 6, 392, 66); c.quadraticCurveTo(330, 84, 300, 146); c.quadraticCurveTo(262, 118, 214, 188); c.quadraticCurveTo(176, 140, 120, 206); c.quadraticCurveTo(84, 160, 8, 190); c.closePath(); };
      P(); const v = c.createLinearGradient(0, 0, 390, 120); v.addColorStop(0, "#2a1f33"); v.addColorStop(0.6, "#3a2a44"); v.addColorStop(1, "#1d1626"); c.fillStyle = v; c.fill();
      c.save(); P(); c.clip(); c.strokeStyle = "rgba(255, 170, 120, 0.16)"; c.lineWidth = 14; c.beginPath(); c.moveTo(60, 120); c.quadraticCurveTo(180, 60, 330, 90); c.stroke(); c.restore();
      c.strokeStyle = "#7c6288"; c.lineCap = "round"; c.lineWidth = 7; c.beginPath(); c.moveTo(6, 100); c.lineTo(126, 32); c.stroke(); c.lineWidth = 4;
      for (const [x, y] of [[390, 66], [300, 144], [214, 186], [120, 204]]) { c.beginPath(); c.moveTo(126, 32); c.quadraticCurveTo((126 + x) / 2 + 16, (32 + y) / 2 - 18, x, y); c.stroke(); }
      c.fillStyle = "#cfb8d8"; c.beginPath(); c.arc(126, 26, 5, 0, TAU); c.fill();
      P(); c.strokeStyle = "rgba(196, 170, 220, 0.6)"; c.lineWidth = 2.5; c.stroke();
    });
    in_(R.fledleib, (w) => {
      const mx = w / 2;
      c.fillStyle = "#3b2d42"; c.beginPath(); c.ellipse(mx, 128, 30, 66, 0, 0, TAU); c.fill();
      for (let i = 0; i < 260; i += 1) { const a = z() * TAU, k = Math.sqrt(z()); c.strokeStyle = z() < 0.5 ? "rgba(140, 112, 150, 0.5)" : "rgba(30, 20, 36, 0.5)"; c.lineWidth = 2; const x = mx + Math.cos(a) * 28 * k, y = 126 + Math.sin(a) * 62 * k; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (z() - 0.5) * 6, y + 10); c.stroke(); }
      for (const s of [-1, 1]) { c.fillStyle = "#4b3853"; c.beginPath(); c.moveTo(mx + s * 6, 52); c.quadraticCurveTo(mx + s * 40, 28, mx + s * 30, 2); c.quadraticCurveTo(mx + s * 6, 14, mx + s * 2, 44); c.fill(); c.fillStyle = "#c98a9c"; c.beginPath(); c.moveTo(mx + s * 12, 44); c.quadraticCurveTo(mx + s * 32, 28, mx + s * 27, 12); c.quadraticCurveTo(mx + s * 12, 22, mx + s * 9, 40); c.fill(); }
      c.fillStyle = "#4b3853"; c.beginPath(); c.ellipse(mx, 56, 22, 24, 0, 0, TAU); c.fill();
      for (const s of [-1, 1]) { c.fillStyle = "#ffcf6a"; c.beginPath(); c.arc(mx + s * 10, 48, 4.6, 0, TAU); c.fill(); c.fillStyle = "#1a0f14"; c.beginPath(); c.arc(mx + s * 10, 47, 2, 0, TAU); c.fill(); }
    });
    // Ein Scheit, und seine glühenden Risse.
    in_(R.scheit, (w, h) => {
      const v = c.createLinearGradient(0, 8, 0, h - 8); v.addColorStop(0, "#6d4632"); v.addColorStop(0.4, "#3c241b"); v.addColorStop(1, "#1a0f0d");
      c.fillStyle = v; c.beginPath(); c.roundRect ? c.roundRect(8, 10, w - 16, h - 20, 20) : c.rect(8, 10, w - 16, h - 20); c.fill();
      c.fillStyle = "#b98256"; c.beginPath(); c.ellipse(w - 20, h / 2, 11, 24, 0, 0, TAU); c.fill(); c.strokeStyle = "#7a4a30"; c.lineWidth = 3; c.beginPath(); c.ellipse(w - 20, h / 2, 5, 12, 0, 0, TAU); c.stroke();
    });
    in_(R.riss, (w, h) => {
      c.lineCap = "round";
      for (const [breit, a] of [[13, 0.22], [6, 0.6], [2.6, 1]]) { c.strokeStyle = W(a); c.lineWidth = breit; const q = wuerfel(5); for (let i = 0; i < 6; i += 1) { let x = 24 + i * 36, y = 20 + q() * 30; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 4; j += 1) { x += 8 + q() * 14; y = clamp(y + (q() - 0.5) * 26, 14, h - 14); c.lineTo(x, y); } c.stroke(); } }
    });
    // Eine Flammenzunge, unten breit.
    in_(R.flamme, (w, h) => {
      for (let i = 0; i < 22; i += 1) { const k = i / 21, b = (w * 0.36) * (1 - k * 0.8), y0 = h - 20, y1 = 14 + k * h * 0.42; c.fillStyle = W(0.075); c.beginPath(); c.moveTo(w / 2, y1); c.bezierCurveTo(w / 2 + b * 0.5, h * 0.42, w / 2 + b * 1.2, h * 0.6, w / 2 + b * 0.8, y0 - b * 0.3); c.quadraticCurveTo(w / 2, y0 + 10, w / 2 - b * 0.8, y0 - b * 0.3); c.bezierCurveTo(w / 2 - b * 1.2, h * 0.6, w / 2 - b * 0.5, h * 0.42, w / 2, y1); c.fill(); }
    });
    return bogen;
  }

  // ---------------------------------------------------------------------------
  // Die Grafikkarte: drei kurze Programme
  // ---------------------------------------------------------------------------
  let gl = null;
  let zweiD = null;               // der Stift der Szene, wenn es kein WebGL 2 gibt
  const bild = { ok: false, verloren: false, prog: {}, tex: {}, vao: null, puffer: null, leer: null };

  const VOLL_VERT = `#version 300 es
  void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

  // Die Alp im Feuerschein. Orte in Einheiten der Welt; vier Griffe ins
  // Rauschen, einer in die Dinge, zwei in die Schatten – sonst nur Rechnen.
  const WELT_FRAG = `#version 300 es
  precision highp float;
  uniform sampler2D uDinge, uSchatten, uRausch;
  uniform vec4 uKam;      // Weltort des Bildpunkts 0,0 · Einheiten je Bildpunkt · Bildhöhe
  uniform vec4 uKiste;    // x0, y0, 1/w, 1/h der gemalten Welt
  uniform vec3 uAmb, uN1, uN2, uF1, uF2;
  uniform vec4 uLicht;    // Flackern, Stoss, Radius der Flamme, Goldglut
  uniform vec4 uRing;     // wie hell jeder Lichtkreis leuchtet
  uniform vec4 uAlp;      // 1/ax, 1/ay, zwei Zitter der Schatten
  uniform float uZeit;
  out vec4 farbe;
  void main() {
    vec2 p = uKam.xy + vec2(gl_FragCoord.x, uKam.w - gl_FragCoord.y) * uKam.z;
    vec2 uv = (p - uKiste.xy) * uKiste.zw;
    float r = length(p);
    vec2 d = p / max(r, 1.0);
    vec2 quer = vec2(-d.y, d.x) * r * uKiste.zw;
    vec4 gross = texture(uRausch, p * 0.0017);
    // Das Gras: Striche, die im Wind liegen und wogen.
    vec2 weh = vec2(p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6) * vec2(0.0145, 0.0052) + vec2(sin(uZeit * 1.3 + gross.r * 11.0), cos(uZeit * 1.1 + gross.g * 11.0)) * 0.007;
    vec4 fein = texture(uRausch, weh);
    float rueck = texture(uRausch, weh - vec2(d.x * 0.8 + d.y * 0.6, d.y * 0.8 - d.x * 0.6) * vec2(0.026, 0.011)).a;
    // Das Licht: fällt nach aussen ab, wogt in Wellen hinaus und flackert.
    float R0 = 290.0 + uLicht.z * 0.9;
    float fall = 1.0 / (1.0 + r * r / (R0 * R0));
    float welle = texture(uRausch, d * 0.33 + vec2(r * 0.0011 - uZeit * 0.32, uZeit * 0.045)).r;
    float licht = fall * (0.45 + 0.9 * fall) * (uLicht.x + uLicht.y * 0.5) * (0.45 + 1.1 * welle) * 1.95;
    float sch = 0.5 * (texture(uSchatten, uv + quer * uAlp.z).r + texture(uSchatten, uv + quer * uAlp.w).r);
    // Der Boden: Gras in Büscheln, zum Feuer hin gewölbt.
    float relief = clamp((fein.a - rueck) * 2.3, -0.6, 0.9);
    vec3 boden = mix(vec3(0.13, 0.21, 0.12), vec3(0.62, 0.66, 0.34), fein.a * 0.66 + gross.g * 0.46 - 0.16);
    boden = mix(boden, vec3(0.44, 0.42, 0.25), smoothstep(0.62, 0.86, gross.r) * 0.45);
    vec4 ding = texture(uDinge, uv);
    vec3 albedo = boden * (1.0 - ding.a) + ding.rgb;
    float rel = 1.0 + relief * (1.0 - ding.a);
    vec3 schein = mix(uF1, uF2, clamp(fall * 1.35 - 0.2, 0.0, 1.0));
    vec3 c = albedo * (uAmb * (1.5 + 0.8 * fein.a) * (1.0 - 0.35 * sch) + schein * licht * rel * (1.0 - 0.9 * sch));
    // Tau, der im Feuerschein aufblitzt.
    float tau = texture(uRausch, p * 0.043).b;
    c += schein * smoothstep(0.90, 1.0, tau) * (1.0 - ding.a) * licht * (0.6 + 0.6 * sin(uZeit * 3.1 + gross.r * 60.0 + tau * 40.0)) * 0.9;
    // Dahinter die Kante, und unter ihr das Nebelmeer.
    float o = length(p * uAlp.xy) + (gross.r - 0.5) * 0.16;
    if (o > 0.90) {
      // Zwei Schichten, die gegeneinander ziehen; vom Mond oben links beschienen.
      vec2 a = p * 0.00062 + vec2(uZeit * 0.0040, uZeit * 0.0022), b = p * 0.0017 + vec2(-uZeit * 0.0052, uZeit * 0.0030);
      vec4 na = texture(uRausch, a), nb = texture(uRausch, b);
      float n = na.r * 0.62 + nb.g * 0.38;
      float m = texture(uRausch, a + 0.014).r * 0.62 + texture(uRausch, b + 0.02).g * 0.38;
      float hell = clamp(0.5 + (n - m) * 3.6, 0.0, 1.0);
      vec3 nebel = mix(uN2, uN1, clamp(0.30 + 0.42 * smoothstep(0.25, 0.75, n) + 0.55 * (hell - 0.5), 0.0, 1.0));
      nebel += uN1 * 0.35 * hell * hell * n;
      float berg = ding.a * (1.0 - smoothstep(0.55, 0.75, n) * 0.55);
      nebel = mix(nebel, ding.rgb / max(ding.a, 0.05) * (uAmb * 1.3 + 0.28), berg * smoothstep(1.0, 1.1, o));
      nebel *= 0.45 + 0.55 * smoothstep(0.98, 1.16, o);
      nebel += uF1 * fall * (0.15 + n) * 0.5 * uLicht.x;
      vec3 fels = vec3(0.50, 0.47, 0.48) * (0.10 + 1.25 * fein.a) * (uAmb * 0.9 + dot(uAmb, vec3(0.33)) * 0.8 + schein * licht * 0.8);
      c = mix(c, fels, smoothstep(0.93, 0.96, o));
      c = mix(c, nebel, smoothstep(0.975, 1.045, o));
    }
    // Die Lichtkreise: vier feine Linien; der Kreis, in dem sie fliegt, leuchtet.
    vec4 ab = abs(vec4(r) - vec4(178.0, 278.0, 386.0, 500.0));
    float px = uKam.z;
    vec4 linie = 1.0 - smoothstep(vec4(px * 0.5), vec4(px * 1.7 + 0.8), ab);
    vec4 hof = exp(-ab * 0.085);
    c += uF2 * dot(linie, 0.20 + 0.75 * uRing) + uF1 * dot(hof, 0.035 + 0.24 * uRing);
    vec4 innen = step(vec4(r), vec4(178.0, 278.0, 386.0, 500.0)) * step(vec4(0.0, 178.0, 278.0, 386.0), vec4(r));
    c += uF1 * dot(innen, uRing) * 0.045;
    // Jenseits des Lichts wird es Nacht.
    c *= 1.0 - 0.18 * smoothstep(488.0, 512.0, r) * (1.0 - smoothstep(0.96, 1.1, o));
    // Von hell zu weiss weich auslaufen lassen.
    c = c / (1.0 + max(max(c.r, c.g), c.b) * 0.36) * 1.24;
    farbe = vec4(c, 1.0);
  }`;

  // Das Feuer von oben: Zungen aus zwei wandernden Rauschbildern, innen weiss.
  const FEUER_VERT = `#version 300 es
  uniform vec4 uKam; uniform vec2 uBild; uniform float uWeit;
  out highp vec2 p;
  void main() {
    p = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0) * uWeit;
    vec2 b = (p - uKam.xy) / uKam.z;
    gl_Position = vec4(b.x / uBild.x * 2.0 - 1.0, 1.0 - b.y / uBild.y * 2.0, 0.0, 1.0);
  }`;
  const FEUER_FRAG = `#version 300 es
  precision highp float;
  uniform sampler2D uRausch;
  uniform vec4 uFeuer;    // Radius, Kraft, Goldglut, Zeit
  uniform vec3 uK1, uK2, uK3;
  in highp vec2 p;
  out vec4 farbe;
  void main() {
    float t = uFeuer.w, R = uFeuer.x;
    vec2 q = p + (texture(uRausch, p * 0.0032 + vec2(t * 0.11, -t * 0.19)).rg - 0.5) * (26.0 + R * 0.30);
    float r = length(q);
    vec2 d = q / max(r, 1.0);
    float k = r / R;
    float a1 = texture(uRausch, d * 0.42 + vec2(k * 0.36 - t * 0.83, t * 0.12)).r;
    float a2 = texture(uRausch, d * 0.95 + vec2(k * 0.80 - t * 1.55, -t * 0.17)).a;
    float n = a1 * 0.66 + a2 * 0.40;
    float v = (1.24 - k) * 1.10 + (n - 0.53) * (0.7 + 1.9 * k);
    // Weiter als ein Stück über ihren Kreis lecken die Zungen nicht.
    v = v * uFeuer.y - 1.1 * smoothstep(1.0, 1.42 - min(0.22, R * 0.0008), length(p) / R);
    float a = smoothstep(0.02, 0.34, v);
    vec3 c = mix(uK1, uK2, smoothstep(0.18, 0.56, v));
    c = mix(c, uK3, smoothstep(0.62, 1.06, v));
    c *= 0.85 + 0.5 * a2;
    // Darunter das Glutbett: Es atmet, und in der Goldglut ist es alles.
    float rp = length(p);
    float bett = 1.0 - smoothstep(66.0, 100.0, rp);
    float glut = texture(uRausch, p * 0.021 + vec2(0.0, t * 0.02)).b * 0.5 + texture(uRausch, p * 0.009).a * 0.75;
    vec3 kohle = mix(uK1 * 0.35, uK3, smoothstep(0.42, 0.92, glut + 0.16 * sin(t * 2.3 + glut * 14.0))) * bett;
    farbe = vec4(c * a * 1.05 + kohle * (1.0 - a), max(a * 0.92, bett * 0.86));
  }`;

  // Alles andere: Vierecke aus dem Bogen, vormultipliziert. zu = 1 legt Licht
  // darüber (additiv), zu = 0 deckt.
  const STAPEL_VERT = `#version 300 es
  layout(location = 0) in vec2 ort; layout(location = 1) in vec2 uv; layout(location = 2) in vec4 ton; layout(location = 3) in vec4 zu;
  uniform vec4 uKam; uniform vec2 uBild;
  out highp vec2 u; out mediump vec4 f; out mediump float z;
  void main() {
    vec2 b = (ort - uKam.xy) / uKam.z;
    gl_Position = vec4(b.x / uBild.x * 2.0 - 1.0, 1.0 - b.y / uBild.y * 2.0, 0.0, 1.0);
    u = uv; f = ton; z = zu.x;
  }`;
  const STAPEL_FRAG = `#version 300 es
  precision mediump float;
  uniform sampler2D uBogen;
  in highp vec2 u; in mediump vec4 f; in mediump float z;
  out vec4 farbe;
  void main() {
    vec4 t = texture(uBogen, u);
    vec4 c = vec4(t.rgb * f.rgb, t.a) * f.a;
    farbe = vec4(c.rgb, c.a * (1.0 - z));
  }`;

  function programm(vert, frag, namen) {
    const p = gl.createProgram();
    for (const [art, text] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(art);
      gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) || "Shader");
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) || "Programm");
    const u = { p };
    for (const n of namen) u[n] = gl.getUniformLocation(p, n);
    return u;
  }

  // Ein Rauschbild, das sich nahtlos wiederholt: R und G weich in Schichten,
  // B Körner, A fein.
  function rauschen() {
    const N = 256, z = wuerfel(4242);
    const aus = new Uint8Array(N * N * 4);
    const schicht = (oktaven) => {
      const f = new Float32Array(N * N);
      for (const [zellen, stark] of oktaven) {
        const G = new Float32Array(zellen * zellen);
        for (let i = 0; i < G.length; i += 1) G[i] = z();
        for (let y = 0; y < N; y += 1) {
          const gy = (y / N) * zellen, y0 = Math.floor(gy), ky = weich(gy - y0), y1 = (y0 + 1) % zellen;
          for (let x = 0; x < N; x += 1) {
            const gx = (x / N) * zellen, x0 = Math.floor(gx), kx = weich(gx - x0), x1 = (x0 + 1) % zellen;
            f[y * N + x] += stark * lerp(lerp(G[y0 * zellen + x0], G[y0 * zellen + x1], kx), lerp(G[y1 * zellen + x0], G[y1 * zellen + x1], kx), ky);
          }
        }
      }
      let lo = 1e9, hi = -1e9;
      for (const v of f) { if (v < lo) lo = v; if (v > hi) hi = v; }
      for (let i = 0; i < f.length; i += 1) f[i] = (f[i] - lo) / (hi - lo);
      return f;
    };
    const A = schicht([[4, 1], [8, 0.6], [16, 0.34], [32, 0.18]]), B = schicht([[5, 1], [10, 0.6], [20, 0.36], [40, 0.2]]);
    const C = schicht([[128, 1]]), D = schicht([[16, 0.8], [32, 0.9], [64, 0.8], [128, 0.5]]);
    for (let i = 0; i < N * N; i += 1) { aus[4 * i] = 255 * A[i]; aus[4 * i + 1] = 255 * B[i]; aus[4 * i + 2] = 255 * C[i]; aus[4 * i + 3] = 255 * D[i]; }
    return { N, aus };
  }

  // Der Stapel: je Ecke Ort (2 × f32), uv (2 × u16), Farbe und Zusatz (je 4 × u8).
  const ECKEN = 4 * 5200;
  const roh = new ArrayBuffer(ECKEN * 20);
  const F32 = new Float32Array(roh), U32 = new Uint32Array(roh);
  let ecken = 0;
  let tonJetzt = 0xffffffff, zuJetzt = 0;

  function textur(name, fuellen, filter, rand, mip = false) {
    bild.tex[name] ||= gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, bild.tex[name]);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, name !== "rausch");
    fuellen();
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, rand);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, rand);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  }

  let rauschBild = null;
  function grafikBauen() {
    bild.tex = {};
    const P = bild.prog = {};
    P.welt = programm(VOLL_VERT, WELT_FRAG, ["uDinge", "uSchatten", "uRausch", "uKam", "uKiste", "uAmb", "uN1", "uN2", "uF1", "uF2", "uLicht", "uRing", "uAlp", "uZeit"]);
    P.feuer = programm(FEUER_VERT, FEUER_FRAG, ["uRausch", "uKam", "uBild", "uWeit", "uFeuer", "uK1", "uK2", "uK3"]);
    P.stapel = programm(STAPEL_VERT, STAPEL_FRAG, ["uBogen", "uKam", "uBild"]);
    rauschBild ||= rauschen();
    textur("rausch", () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, rauschBild.N, rauschBild.N, 0, gl.RGBA, gl.UNSIGNED_BYTE, rauschBild.aus), gl.LINEAR, gl.REPEAT, true);
    textur("bogen", () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bogenMalen()), gl.LINEAR, gl.CLAMP_TO_EDGE, true);
    bild.leer = gl.createVertexArray();
    bild.vao = gl.createVertexArray();
    bild.puffer = gl.createBuffer();
    gl.bindVertexArray(bild.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, bild.puffer);
    gl.bufferData(gl.ARRAY_BUFFER, roh.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, 20, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 12);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 20, 16);
    const nr = new Uint16Array((ECKEN / 4) * 6);
    for (let i = 0; i < ECKEN / 4; i += 1) { const e = i * 4; nr.set([e, e + 1, e + 2, e, e + 2, e + 3], i * 6); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, nr, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    bild.ok = true;
    if (welt.dinge) weltHochladen();
  }
  function weltHochladen() {
    textur("dinge", () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, welt.dinge), gl.LINEAR, gl.CLAMP_TO_EDGE);
    textur("schatten", () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, welt.schatten), gl.LINEAR, gl.CLAMP_TO_EDGE);
  }
  // Die Alp zur Grösse des Bildes – beim Start und wenn es sich dreht.
  function weltMalen() {
    dingeMalen();
    if (gl) {
      if (bild.ok && !gl.isContextLost()) weltHochladen();
    } else boden2dMalen();
  }

  function grafikStarten() {
    canvas = document.createElement("canvas");
    canvas.className = "mot-canvas";
    canvas.setAttribute("aria-hidden", "true");
    hud = document.createElement("canvas");
    hud.className = "mot-hud";
    hud.setAttribute("aria-hidden", "true");
    g = hud.getContext("2d");
    // ?ohne-webgl=1 zeigt das einfachere Bild (für die Prüfung).
    const ohne = new URLSearchParams(window.location.search).get("ohne-webgl") === "1";
    try {
      gl = ohne ? null : canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
      if (gl) grafikBauen();
    } catch (fehler) {
      console.warn(fehler);
      gl = null;
      bild.ok = false;
      const neu = canvas.cloneNode(false);
      canvas = neu;
    }
    if (!gl) { zweiD = canvas.getContext("2d", { alpha: false }); return; }
    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); bild.ok = false; bild.verloren = true; });
    canvas.addEventListener("webglcontextrestored", () => {
      try { grafikBauen(); bild.verloren = false; } catch (fehler) { console.warn(fehler); }
    });
  }

  // Malt ein Rechner WebGL ohne Grafikkarte (alles auf dem Prozessor), bleibt es
  // auch mit wenig Bildpunkten zäh: Dann nimmt die nächste Runde die 2D-Leinwand.
  function auf2d() {
    const neu = canvas.cloneNode(false);
    canvas.replaceWith(neu);
    canvas = neu;
    gl = null;
    bild.ok = false;
    zweiD = canvas.getContext("2d", { alpha: false });
    Object.assign(view, { zaeh: 0, guete: 1, langsam: 0, schnell: 0, vorher: 0, cssW: 0, mW: 0, schnitt: 0.016 });
  }

  // ---------------------------------------------------------------------------
  // Der Pinsel: ein Viereck aus dem Bogen, mit Farbe und Zusatz. Mit WebGL
  // kommt es auf den Stapel, ohne wird es gleich gezeichnet.
  // ---------------------------------------------------------------------------
  const TON = { r: 1, g: 1, b: 1, a: 1, zu: 0 };
  const b8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);
  function farbe(r, gg, b, a = 1, zu = 0) {
    if (gl) { tonJetzt = ((b8(a) << 24) | (b8(b) << 16) | (b8(gg) << 8) | b8(r)) >>> 0; zuJetzt = b8(zu); return; }
    TON.r = r; TON.g = gg; TON.b = b; TON.a = clamp(a, 0, 1); TON.zu = zu;
  }
  const farbeVon = (c, a = 1, zu = 0, hell = 1) => farbe(c[0] * hell, c[1] * hell, c[2] * hell, a, zu);

  // Das Viereck mit der Ecke (x, y) und den Kanten (ax, ay) und (bx, by);
  // links und rechts im Bogen lassen sich tauschen.
  function viereck(q, x, y, ax, ay, bx, by) {
    if (!gl) { viereck2d(q, x, y, ax, ay, bx, by); return; }
    if (ecken + 4 > ECKEN) return;
    const S = 65535 / BOGEN, rand = 0.6;
    const u0 = ((q[0] + rand) * S) | 0, u1 = ((q[0] + q[2] - rand) * S) | 0, v0 = ((q[1] + rand) * S) | 0, v1 = ((q[1] + q[3] - rand) * S) | 0;
    let i = ecken * 5;
    F32[i] = x; F32[i + 1] = y; U32[i + 2] = ((v0 << 16) | u0) >>> 0; U32[i + 3] = tonJetzt; U32[i + 4] = zuJetzt; i += 5;
    F32[i] = x + ax; F32[i + 1] = y + ay; U32[i + 2] = ((v0 << 16) | u1) >>> 0; U32[i + 3] = tonJetzt; U32[i + 4] = zuJetzt; i += 5;
    F32[i] = x + ax + bx; F32[i + 1] = y + ay + by; U32[i + 2] = ((v1 << 16) | u1) >>> 0; U32[i + 3] = tonJetzt; U32[i + 4] = zuJetzt; i += 5;
    F32[i] = x + bx; F32[i + 1] = y + by; U32[i + 2] = ((v1 << 16) | u0) >>> 0; U32[i + 3] = tonJetzt; U32[i + 4] = zuJetzt;
    ecken += 4;
  }
  const punkt = (q, x, y, r) => viereck(q, x - r, y - r, 2 * r, 0, 0, 2 * r);
  // Gedreht um die Mitte: w lang in Richtung (c, s), h breit.
  function gedreht(q, x, y, w, h, c, s) { viereck(q, x - (c * w - s * h) / 2, y - (s * w + c * h) / 2, c * w, s * w, -s * h, c * h); }
  // Ein Band von (x0, y0) nach (x1, y1), b breit; nur der Teil k0 … k1 des Bildes.
  function band(q, x0, y0, x1, y1, b) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l * b, ny = dx / l * b;
    viereck(q, x0 - nx / 2, y0 - ny / 2, dx, dy, nx, ny);
  }
  function stapelZeigen() {
    if (!gl || !ecken) return;
    gl.useProgram(bild.prog.stapel.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bild.tex.bogen);
    gl.uniform1i(bild.prog.stapel.uBogen, 0);
    kameraSetzen(bild.prog.stapel);
    gl.bindVertexArray(bild.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, bild.puffer);
    gl.bufferData(gl.ARRAY_BUFFER, U32, gl.DYNAMIC_DRAW, 0, ecken * 5);
    gl.enable(gl.BLEND);
    gl.drawElements(gl.TRIANGLES, (ecken / 4) * 6, gl.UNSIGNED_SHORT, 0);
    ecken = 0;
  }
  // Weltort des Bildpunkts (0, 0) und Einheiten je Bildpunkt.
  const KAM = { x: 0, y: 0, m: 1 };
  function kameraStellen() {
    const s = view.s * view.z * (view.pw / view.cssW);
    KAM.m = 1 / s;
    KAM.x = -view.cx / (view.s * view.z) - view.ox;
    KAM.y = -view.cy / (view.s * view.z) - view.oy;
  }
  function kameraSetzen(u) {
    gl.uniform4f(u.uKam, KAM.x, KAM.y, KAM.m, view.ph);
    if (u.uBild) gl.uniform2f(u.uBild, view.pw, view.ph);
  }

  // ---------------------------------------------------------------------------
  // Ohne WebGL: dieselben Vierecke auf eine gewöhnliche Leinwand. Weisse
  // Lichter werden je Farbe einmal getönt und aufgehoben.
  // ---------------------------------------------------------------------------
  const getoent = new Map();
  const WEISS = new Set(["halo", "scheibe", "kern", "ring", "breitring", "schweif", "strahl", "stern", "voll", "z0", "z1", "z2", "z3", "flocke", "schatten", "riss", "flamme"].map((n) => R[n]));
  function getoentes(q) {
    const r = Math.min(15, Math.round(TON.r * 15)), gg = Math.min(15, Math.round(TON.g * 15)), b = Math.min(15, Math.round(TON.b * 15));
    const key = ((q[0] * 1024 + q[1]) * 4096) + (r << 8 | gg << 4 | b);
    let c = getoent.get(key);
    if (c) return c;
    if (getoent.size > 260) getoent.clear();
    const f = Math.min(1, 128 / Math.max(q[2], q[3]));
    c = neueLeinwand(q[2] * f, q[3] * f);
    const x = c.getContext("2d");
    x.drawImage(bogenMalen(), q[0], q[1], q[2], q[3], 0, 0, c.width, c.height);
    x.globalCompositeOperation = "source-in";
    x.fillStyle = `rgb(${r * 17}, ${gg * 17}, ${b * 17})`;
    x.fillRect(0, 0, c.width, c.height);
    getoent.set(key, c);
    return c;
  }
  function viereck2d(q, x, y, ax, ay, bx, by) {
    if (TON.a <= 0.004) return;
    const c = zweiD, m = 1 / KAM.m;
    const ex = (x - KAM.x) * m, ey = (y - KAM.y) * m;
    c.globalAlpha = TON.a;
    c.globalCompositeOperation = TON.zu > 0.5 ? "lighter" : "source-over";
    if (WEISS.has(q)) {
      const t = getoentes(q);
      c.setTransform((ax * m) / t.width, (ay * m) / t.width, (bx * m) / t.height, (by * m) / t.height, ex, ey);
      c.drawImage(t, 0, 0);
    } else {
      c.setTransform((ax * m) / q[2], (ay * m) / q[2], (bx * m) / q[3], (by * m) / q[3], ex, ey);
      c.drawImage(bogenMalen(), q[0], q[1], q[2], q[3], 0, 0, q[2], q[3]);
    }
  }
  // Der Boden im Feuerschein, einmal gemalt: Gras, Dinge, Schatten, Nebelmeer.
  let boden2d = null;
  function boden2dMalen() {
    const m = Math.min(1.5, view.s * view.pw / view.cssW);
    const c0 = neueLeinwand(welt.w * m, welt.h * m), c = c0.getContext("2d");
    const z = wuerfel(99);
    c.fillStyle = "#2a2748"; c.fillRect(0, 0, c0.width, c0.height);
    c.setTransform(m, 0, 0, m, -welt.x0 * m, -welt.y0 * m);
    for (let i = 0; i < 150; i += 1) { const x = welt.x0 + z() * welt.w, y = welt.y0 + z() * welt.h, r = 60 + z() * 150; const v = c.createRadialGradient(x, y, 0, x, y, r); v.addColorStop(0, "rgba(150, 128, 178, 0.20)"); v.addColorStop(1, "rgba(150, 128, 178, 0)"); c.fillStyle = v; c.beginPath(); c.ellipse(x, y, r, r * 0.6, 0, 0, TAU); c.fill(); }
    c.save(); c.beginPath();
    for (let i = 0; i <= 90; i += 1) { const w = (i / 90) * TAU, q = 0.97 + 0.03 * Math.sin(w * 7) + 0.02 * Math.sin(w * 17 + 2); c.lineTo(Math.cos(w) * welt.ax * q, Math.sin(w) * welt.ay * q); }
    c.closePath(); c.strokeStyle = "#1a1626"; c.lineWidth = 26; c.stroke(); c.clip();
    c.fillStyle = "#4d5432"; c.fillRect(welt.x0, welt.y0, welt.w, welt.h);
    c.lineWidth = 2;
    for (let i = 0; i < 9000; i += 1) { const x = welt.x0 + z() * welt.w, y = welt.y0 + z() * welt.h, l = Math.hypot(x, y) || 1; c.strokeStyle = z() < 0.5 ? "rgba(150, 156, 84, 0.35)" : "rgba(30, 40, 24, 0.35)"; c.beginPath(); c.moveTo(x, y); c.lineTo(x + x / l * 9, y + y / l * 9); c.stroke(); }
    c.restore();
    c.drawImage(welt.dinge, welt.x0, welt.y0, welt.w, welt.h);
    // Die Schatten: aus Rot wird durchsichtiges Dunkel.
    const s = neueLeinwand(welt.schatten.width / 2, welt.schatten.height / 2), sc = s.getContext("2d");
    sc.drawImage(welt.schatten, 0, 0, s.width, s.height);
    const d = sc.getImageData(0, 0, s.width, s.height);
    for (let i = 0; i < d.data.length; i += 4) { d.data[i + 3] = d.data[i] * 0.72; d.data[i] = 10; d.data[i + 1] = 8; d.data[i + 2] = 26; }
    sc.putImageData(d, 0, 0);
    c.drawImage(s, welt.x0, welt.y0, welt.w, welt.h);
    // Das Licht: innen warm, aussen blaue Nacht.
    c.globalCompositeOperation = "multiply";
    const v = c.createRadialGradient(0, 0, 60, 0, 0, 900);
    v.addColorStop(0, "#ffe6bc"); v.addColorStop(0.25, "#f0b06c"); v.addColorStop(0.5, "#8a5a54"); v.addColorStop(0.62, "#4d4468"); v.addColorStop(1, "#3c3a66");
    c.fillStyle = v; c.fillRect(welt.x0, welt.y0, welt.w, welt.h);
    c.globalCompositeOperation = "source-over";
    c.lineWidth = 2.4;
    for (const r of K.RINGE) { c.strokeStyle = "rgba(255, 214, 150, 0.30)"; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); }
    boden2d = c0;
  }

  // ---------------------------------------------------------------------------
  // Die Szene. Alles in Einheiten der Welt; TT ist die Spielzeit im Bild (ms).
  // ---------------------------------------------------------------------------
  let TT = 0;
  const O1 = { x: 0, y: 0 }, O2 = { x: 0, y: 0 };

  // Was am Boden liegt: ferne Feuer, Warnkreise, Schatten.
  function zeichneBoden() {
    const S = state.S, W = S.W;
    for (const f of welt.feuer) {
      const fl = 0.75 + 0.25 * Math.sin(state.zeit * (7 + f.k * 5) + f.k * 40) * Math.sin(state.zeit * 3.1 + f.k * 9);
      farbeVon(JETZT.f1, 0.42 * fl, 1); punkt(R.halo, f.x, f.y, 92);
      farbeVon(JETZT.f2, 0.95 * fl, 1); punkt(R.halo, f.x, f.y, 26);
      farbe(1, 1, 0.92, fl, 1); punkt(R.kern, f.x, f.y, 5.5);
    }
    // Wie viel es wo gibt: die Zahlen in den Lichtkreisen.
    const wz = -0.62;
    for (let i = 0; i < 4; i += 1) {
      const r = i ? (K.RINGE[i - 1] + K.RINGE[i]) / 2 : 134;
      const a = state.phase === "bereit" ? 0.8 : 0.26 + 0.6 * state.ringLicht[i];
      const x = Math.cos(wz) * r, y = Math.sin(wz) * r;
      farbe(0.10, 0.05, 0.10, a * 0.5); punkt(R.halo, x, y, 34);
      farbeVon(JETZT.k3, a); viereck(R[`z${i}`], x - 34, y - 17, 68, 0, 0, 34);
    }
    // Die Stichflamme kündigt sich an: Der Kreis, den sie frisst, läuft zu.
    const f = kern.flammeBei(W, TT);
    if (f && TT < f.tF + 160 && !state.endet) {
      const k = clamp((TT - f.t0) / (f.tF - f.t0), 0, 1);
      const p = 0.5 + 0.5 * Math.sin(k * k * 46);
      farbe(1, 0.10, 0.04, 0.10 + 0.16 * k + 0.08 * p, 0.6); punkt(R.scheibe, 0, 0, K.SF_R * 1.16);
      kreisLinie(K.SF_R, 7, 1, 0.34, 0.14, 0.75 + 0.25 * p);
      const zu = 1 - ((k * 3) % 1);
      farbe(1, 0.50, 0.20, 0.5 * (1 - zu) * k, 1); punkt(R.ring, 0, 0, lerp(110, K.SF_R * 1.1, 1 - zu));
    }
    // Goldglut: Der Boden der inneren Kreise glänzt.
    if (state.gold > 0.01) {
      const p = 0.5 + 0.5 * Math.sin(state.zeit * 9);
      farbe(1, 0.72, 0.18, state.gold * (0.20 + 0.06 * p), 1); punkt(R.halo, 0, 0, 430);
      for (let i = 0; i < 3; i += 1) { const k = (state.zeit * 0.55 + i / 3) % 1; farbe(1, 0.84, 0.36, state.gold * 0.5 * Math.sin(k * Math.PI), 1); punkt(R.ring, 0, 0, lerp(300, 50, k)); }
    }
    // Der Schatten der Fledermäuse, und auf welcher Linie sie kommen.
    for (const b of S.fleder) {
      const da = TT - b.t0;
      if (da < 0 || TT > b.tE) continue;
      if (TT < b.tS + 240) {
        const a = Math.min(1, da / 180) * clamp((b.tS + 240 - TT) / 240, 0, 1);
        const bl = 0.6 + 0.4 * Math.sin(da * 0.022);
        farbe(0.03, 0.02, 0.12, 0.5 * a); band(R.voll, b.x0, b.y0, b.x0 + b.c * b.lang, b.y0 + b.s * b.lang, K.R_FLEDER * 2);
        farbe(0.66, 0.82, 1, 0.9 * a * bl, 0.6);
        for (const s of [-1, 1]) { const nx = -b.s * K.R_FLEDER * s, ny = b.c * K.R_FLEDER * s; band(R.voll, b.x0 + nx, b.y0 + ny, b.x0 + b.c * b.lang + nx, b.y0 + b.s * b.lang + ny, 4.5); }
        // Pfeile laufen in die Richtung, in die sie stösst.
        for (let i = 0; i < 5; i += 1) { const k = ((i / 5) + da * 0.0009) % 1, q = k * b.lang; farbe(0.85, 0.94, 1, a * Math.min(1, 2 * Math.sin(k * Math.PI)), 0.4); for (const s of [-1, 1]) band(R.voll, b.x0 + b.c * (q - 25) - b.s * 25 * s, b.y0 + b.s * (q - 25) + b.c * 25 * s, b.x0 + b.c * q, b.y0 + b.s * q, 9); }
      }
      if (TT > b.tS) { const w = kern.flederWeg(b, TT); farbe(0.02, 0.01, 0.06, 0.5); schattenVon(b.x0 + b.c * w, b.y0 + b.s * w, b.c, b.s, 300, 0.20); }
    }
    // Glutregen: der Kreis am Boden, wo es einschlägt.
    for (let i = S.iR; i < W.regen.length; i += 1) {
      const q = W.regen[i];
      const rest = q.t - TT;
      if (rest > K.RG_WARN) break;
      const k = clamp(1 - rest / K.RG_WARN, 0, 1);
      if (rest > 0) {
        farbe(0.12, 0.02, 0.02, 0.30 + 0.35 * k); punkt(R.scheibe, q.x, q.y, K.RG_R * 1.15);
        farbe(1, 0.36, 0.14, 0.45 + 0.55 * k, 0.8); punkt(R.ring, q.x, q.y, K.RG_R * 1.1);
        farbe(1, 0.62, 0.3, 0.7 * k, 1); punkt(R.ring, q.x, q.y, K.RG_R * lerp(2.5, 1.1, k));
      } else if (rest > -K.RG_BRENNT) {
        const b = 1 + rest / K.RG_BRENNT;
        farbe(1, 0.42, 0.12, b, 0.9); punkt(R.halo, q.x, q.y, K.RG_R * 2.3);
        farbe(1, 0.9, 0.62, b, 0.8); punkt(R.kern, q.x, q.y, K.RG_R * 1.1);
      }
    }
    // Die Scheite: fliegen im Bogen, liegen, glühen auf – und platzen.
    for (let i = S.iS; i < W.scheite.length; i += 1) {
      const q = W.scheite[i];
      if (q.t0 > TT) break;
      if (TT > q.tB) continue;
      const kF = clamp((TT - q.t0) / (q.tL - q.t0), 0, 1);
      const x = q.x * kF, y = q.y * kF, h = Math.sin(kF * Math.PI);
      const kG = clamp((TT - q.tL) / (q.tB - q.tL), 0, 1);
      if (kF >= 1) {
        const p = 0.5 + 0.5 * Math.sin(kG * kG * 40);
        farbe(1, 0.30, 0.08, 0.25 + 0.5 * kG * p, 0.9); punkt(R.halo, x, y, 56 + 44 * kG);
        farbe(1, 0.55, 0.22, 0.4 + 0.6 * kG, 0.9); punkt(R.ring, x, y, lerp(110, 26, kG));
      }
      farbe(0, 0, 0, 0.45); punkt(R.scheibe, x * 1.03, y * 1.03, 24 + 8 * h);
      const w = q.dreh + (1 - kF) * 9, c = Math.cos(w), s = Math.sin(w), gr = 74 * (1 + h * 0.9);
      const hell = 0.8 + 0.2 * kF;
      farbe(hell, hell * 0.8, hell * 0.66); gedreht(R.scheit, x, y - h * 26, gr, gr * 0.3, c, s);
      farbe(1, 0.45 + 0.45 * kG, 0.12 + 0.5 * kG, 0.55 + 0.45 * kG, 0.9); gedreht(R.riss, x, y - h * 26, gr, gr * 0.3, c, s);
    }
    // Der Strahl, der auf die Motte zielt: je Funke eine feine Linie.
    for (const q of S.strahlen) {
      const k = clamp(1 - (q.t - TT) / q.warn, 0, 1);
      const th = q.fest || state.endet ? q.th : Math.atan2(state.my, state.mx);
      for (let j = 0; j < q.n; j += 1) {
        const w = th + (j - (q.n - 1) / 2) * q.breit * (q.fest ? 1 : 0.25 + 0.75 * k), c = Math.cos(w), s = Math.sin(w);
        farbe(1, 0.22, 0.52, (q.fest ? 0.75 : 0.18 + 0.3 * k), 0.8); band(R.strahl, c * 70, s * 70, c * 560, s * 560, q.fest ? 10 : 15);
      }
      farbe(1, 0.4, 0.62, 0.8 * k, 1); punkt(R.halo, Math.cos(th) * 70, Math.sin(th) * 70, 40 + 30 * k);
    }
  }

  // Eine scharfe Kreislinie aus kurzen Stücken.
  function kreisLinie(r, breit, rot, gg, b, a) {
    const n = 40, x = r * 2 * Math.tan(Math.PI / n);
    farbe(rot, gg, b, a, 0.7);
    for (let i = 0; i < n; i += 1) { const w = (i / n) * TAU, c = Math.cos(w), s = Math.sin(w); gedreht(R.voll, c * r, s * r, breit, x, c, s); }
  }

  // Ein weicher Schatten mit Flügeln: vom Feuer weg versetzt.
  function schattenVon(x, y, c, s, gr, weg) {
    const r = Math.hypot(x, y) || 1, v = 14 + r * weg * 0.16;
    gedreht(R.schatten, x + (x / r) * v, y + (y / r) * v, gr * 1.12, gr * 0.94, -s, c);
  }

  // Die Motte bei (x, y), Blick w; hell: Licht, a: Deckkraft, ton: Farbe.
  // Der Flügelschlag ist die Breite der Flügel – von oben gesehen genau das.
  function motteMalen(x, y, w, schlag, neig, gr, r, gg, b, a = 1) {
    const c = Math.cos(w), s = Math.sin(w), rx = -s, ry = c;   // vorwärts, rechts
    const m = gr / 340;
    const auf = Math.cos(schlag), vorn = 0.78 + 0.26 * auf, hint = 0.82 + 0.20 * Math.cos(schlag - 0.7);
    for (let lage = 0; lage < 2; lage += 1) for (let i = -1; i <= 1; i += 2) {
      const q = lage ? R.vorn : R.hinten;
      const k = (lage ? vorn : hint) * (1 + 0.28 * neig * i);
      const lx = (lage ? 4 : 6) * m, ly = (lage ? -262 : -30) * m;  // Ecke des Bildes gegen die Brust
      const sch = (lage ? -0.10 : 0.06) * (1 - auf) * i;            // die Spitzen schwingen vor und zurück
      const bx = q[2] * m * k * i, h = q[3] * m;
      const hell = 0.86 + 0.14 * auf - 0.12 * neig * i;
      farbe(r * hell, gg * hell, b * hell, a);
      const ax = rx * bx - c * sch * bx * i, ay = ry * bx - s * sch * bx * i;
      viereck(q, x + rx * lx * i - c * ly, y + ry * lx * i - s * ly, ax, ay, -c * h, -s * h);
    }
    farbe(r, gg, b, a);
    // Leib und Fühler: das Bild steht aufrecht, der Kopf schaut nach vorn.
    const ml = m * 1.22, lb = R.leib[2] * ml, lh = R.leib[3] * ml, dy = -112 * ml;
    viereck(R.leib, x - rx * lb / 2 - c * dy, y - ry * lb / 2 - s * dy, rx * lb, ry * lb, -c * lh, -s * lh);
    const fb = 190 * m, fh = 95 * m, kopf = 74 * m;
    viereck(R.fuehler, x - rx * fb / 2 + c * (kopf + fh), y - ry * fb / 2 + s * (kopf + fh), rx * fb, ry * fb, -c * fh, -s * fh);
  }

  function zeichneMotte() {
    if (state.endet) { if (state.grund !== "fledermaus") zeichneEnde(); return; }
    const x = state.mx, y = state.my;
    const nah = state.nah;
    const L = 0.95 + 0.18 * nah * state.flacker;
    const f = JETZT.f2;
    motteMalen(x, y, state.blick, state.schlag * 3.6, state.neig, 98,
      L * lerp(1, f[0], 0.35), L * lerp(1, f[1], 0.35), L * lerp(1, f[2], 0.35));
    // Der Leib, der zählt: ein heller Kern.
    const p = 0.5 + 0.5 * Math.sin(state.zeit * 6);
    farbe(1, 0.95, 0.78, 0.50 + 0.12 * p, 1); punkt(R.halo, x, y, 27);
    farbe(0.16, 0.05, 0.07, 0.75); punkt(R.kern, x, y, K.R_MOTTE * 1.42);
    farbe(1, 0.99, 0.93); punkt(R.kern, x, y, K.R_MOTTE * 1.08);
    if (state.phase === "bereit") {
      const k = (state.zeit * 0.7) % 1;
      farbe(1, 0.95, 0.75, 0.8 * (1 - k), 1); punkt(R.ring, x, y, 20 + 80 * k);
    }
  }
  // Das Ende: Sie verglüht – oder die Fledermaus trägt sie fort.
  function zeichneEnde() {
    const t = state.zeit - state.endet;
    let x = state.mx, y = state.my;
    if (state.grund === "fledermaus") {
      // Von mehreren Fledermäusen trägt sie die davon, die sie erwischt hat.
      let b = null, nah = Infinity;
      for (const q of state.S.fleder) {
        if (state.dauer < q.tS) continue;
        const v = kern.flederWeg(q, state.dauer), e = Math.hypot(q.x0 + q.c * v - x, q.y0 + q.s * v - y);
        if (e < nah) { nah = e; b = q; }
      }
      if (b) { const w = kern.flederWeg(b, state.dauer + t * 900); x = b.x0 + b.c * w; y = b.y0 + b.s * w; }
      motteMalen(x, y, state.blick + t * 3, 1 + t * 20, 0.6, 70 * Math.max(0.5, 1 - t * 0.4), 0.7, 0.66, 0.8, 1 - clamp((t - 0.75) / 0.3, 0, 1));
      return;
    }
    const k = clamp(t / 0.95, 0, 1);
    const kohle = 1 - weich(k * 2.2);
    const dreh = state.blick + 5 * k * k;
    const a = 1 - clamp((t - 0.55) / 0.5, 0, 1);
    motteMalen(x, y + 30 * k * k, dreh, 0.4 + t * 30 * (1 - k), 0.5 * k, 82 * (1 - 0.45 * k), lerp(0.10, 1, kohle), lerp(0.05, 0.85, kohle), lerp(0.06, 0.65, kohle), a);
    // Flammen lecken an ihr hoch, ein heller Stoss am Anfang.
    for (let i = 0; i < 7; i += 1) {
      const w = (i / 7) * TAU + i, q = 12 + 26 * ((i * 37) % 10) / 10, z = 0.6 + 0.4 * Math.sin(state.zeit * 19 + i * 2);
      const fa = Math.sin(Math.min(1, t * 3.2) * Math.PI * 0.5) * a * z;
      farbe(1, 0.42, 0.08, 0.75 * fa, 0.9); viereck(R.flamme, x + Math.cos(w) * q - 17, y + Math.sin(w) * q - 52 * z, 34, 0, 0, 58 * z);
      farbe(1, 0.86, 0.45, 0.7 * fa, 1); viereck(R.flamme, x + Math.cos(w) * q - 8, y + Math.sin(w) * q - 26 * z, 16, 0, 0, 30 * z);
    }
    farbe(1, 0.75, 0.4, 0.9 * (1 - k), 1); punkt(R.halo, x, y, 70 + 130 * k);
    farbe(1, 1, 0.94, clamp(1 - t * 7, 0, 1), 1); punkt(R.stern, x, y, 120);
  }

  function zeichneFledermaeuse() {
    const S = state.S;
    // Wer lange draussen bleibt, den sieht sie: Augen im Dunkeln.
    if (!state.endet && state.phase !== "bereit" && S.jagdK > 0.35 && S.ms > K.JAGD_AB - 2500) {
      const k = clamp((S.jagdK - 0.35) / 0.65, 0, 1), w = Math.atan2(state.my, state.mx) + 0.5 * Math.sin(state.zeit * 1.1), q = lerp(660, 575, k);
      fledermausMalen(Math.cos(w) * q, Math.sin(w) * q, w + Math.PI, state.zeit * 16, 110 + 30 * k, 0.55 + 0.35 * k, 0.75 * k);
    }
    for (const b of S.fleder) {
      if (TT < b.tS || TT > b.tE + 200) continue;
      const w = kern.flederWeg(b, state.endet && state.grund === "fledermaus" ? state.dauer + (state.zeit - state.endet) * 900 : TT);
      const x = b.x0 + b.c * w, y = b.y0 + b.s * w;
      farbe(0.62, 0.70, 1, 0.42, 1); band(R.schweif, x - b.c * 420, y - b.s * 420, x, y, 120);
      farbe(0.70, 0.78, 1, 0.6, 1); punkt(R.halo, x, y, 170);
      fledermausMalen(x, y, Math.atan2(b.s, b.c), state.zeit * 24, 310, 1, 1);
    }
  }
  function fledermausMalen(x, y, w, schlag, gr, hell, a) {
    const c = Math.cos(w), s = Math.sin(w), rx = -s, ry = c, m = gr / 800;
    const r = Math.hypot(x, y), L = hell * (1.75 + 0.55 * clamp(1 - r / 620, 0, 1));
    const auf = Math.cos(schlag);
    for (let i = -1; i <= 1; i += 2) {
      const q = R.fledfluegel, b = q[2] * m * (0.72 + 0.30 * auf) * i, h = q[3] * m, sch = 0.16 * auf;
      farbe(L * (1.25 - 0.15 * auf), L * 1.05, L * 1.3, a);
      viereck(q, x + rx * 10 * m * i + c * 120 * m, y + ry * 10 * m * i + s * 120 * m, rx * b - c * sch * Math.abs(b), ry * b - s * sch * Math.abs(b), -c * h, -s * h);
    }
    const q = R.fledleib, b = q[2] * m * 1.25, h = q[3] * m * 1.25, d = 112 * m * 1.25;
    farbe(L * 1.2, L * 1.05, L * 1.25, a);
    viereck(q, x - rx * b / 2 + c * d, y - ry * b / 2 + s * d, rx * b, ry * b, -c * h, -s * h);
  }

  // Die Funken: ein langes Band Licht hinter jedem – zusammen zeichnen sie das
  // Muster nach wie eine Langzeitbelichtung –, dann dunkler Saum, farbiger
  // Ring, weisser Kern. Der Kern ist, was trifft.
  function zeichneFunken() {
    const S = state.S;
    const lang = 900;          // so lange (ms) reicht der Schweif zurück
    const wv = kern.windVersatz(S.W, TT), wx = wv.x, wy = wv.y;
    const wv2 = kern.windVersatz(S.W, Math.max(0, TT - lang)), vx = wv2.x, vy = wv2.y;
    const n = S.n;
    for (let i = 0; i < n; i += 1) {
      const alter = TT - S.fT[i];
      if (alter <= 0) continue;
      kern.ort(S, i, TT, wx, wy, O1);
      const d = Math.min(lang, alter);
      const F = FUNKENFARBE[S.fArt[i]];
      const k = d / lang;
      const mx = wx + (vx - wx) * k, my = wy + (vy - wy) * k;
      farbe(F[0], F[1], F[2], 0.62 * Math.min(1, alter / 160), 1);
      if (S.fW[i]) {
        // Gekrümmt: in drei Stücken, jedes schmaler als das vor ihm.
        let x1 = O1.x, y1 = O1.y;
        for (let j = 1; j <= 3; j += 1) {
          const q = j / 3;
          kern.ort(S, i, TT - d * q, wx + (mx - wx) * q, wy + (my - wy) * q, O2);
          SCHWEIF[0] = R.schweif[0] + R.schweif[2] * (1 - q); SCHWEIF[2] = R.schweif[2] / 3;
          SCHWEIF[1] = R.schweif[1]; SCHWEIF[3] = R.schweif[3];
          band(gl ? SCHWEIF : R.schweif, O2.x, O2.y, x1, y1, 25);
          x1 = O2.x; y1 = O2.y;
        }
      } else {
        kern.ort(S, i, TT - d, mx, my, O2);
        band(R.schweif, O2.x, O2.y, O1.x, O1.y, 25);
      }
    }
    // Zuerst alle Säume, dann alle Ringe, dann alle Kerne: So bleibt jeder
    // Funke lesbar, auch wo sie dicht fliegen.
    for (let lage = 0; lage < 3; lage += 1) {
      for (let i = 0; i < n; i += 1) {
        const alter = TT - S.fT[i];
        const F = FUNKENFARBE[S.fArt[i]];
        kern.ort(S, i, TT, wx, wy, O1);
        if (alter <= 0) {
          // Er glimmt noch an seinem Platz: ein Punkt, der wächst.
          const k = clamp((TT - S.fAb[i]) / Math.max(1, S.fT[i] - S.fAb[i]), 0, 1);
          if (lage === 1) { farbe(F[0], F[1], F[2], 0.35 + 0.6 * k, 0.8); punkt(R.kern, O1.x, O1.y, 4 + 9 * k); }
          else if (lage === 2) { farbe(1, 1, 0.95, k * k); punkt(R.kern, O1.x, O1.y, 2 + 5 * k); }
          continue;
        }
        if (lage === 0) { farbe(0.07, 0.02, 0.10, 0.80); punkt(R.scheibe, O1.x, O1.y, 20); }
        else if (lage === 1) { farbe(F[0], F[1], F[2]); punkt(R.kern, O1.x, O1.y, 15.5); }
        else { farbe(1, 1, 0.96); punkt(R.kern, O1.x, O1.y, 9.4); }
      }
    }
    // Welcher sie traf.
    if (state.endet && S.durch >= 0) {
      for (let i = 0; i < n; i += 1) if (S.fNr[i] === S.durch) {
        kern.ort(S, i, TT, wx, wy, O1);
        const k = clamp((state.zeit - state.endet) * 2.2, 0, 1);
        farbe(1, 1, 1, 0.9 * (1 - k * 0.5), 1); punkt(R.ring, O1.x, O1.y, lerp(90, 30, weich(k)));
      }
    }
  }
  const SCHWEIF = [0, 0, 0, 0];

  function zeichneTeile() {
    const T = state.teile;
    for (let i = 0; i < T.n; i += 1) {
      const k = T.t[i] / T.l[i], a = Math.min(1, (1 - k) * 2.2), x = T.x[i], y = T.y[i], r = T.g[i];
      const art = T.art[i];
      if (art === 0) { farbe(0.85, 0.22, 0.05, 0.6 * a, 0.8); punkt(R.flocke, x, y, r * (1 - 0.5 * k)); }
      else if (art === 1) { farbe(1, 0.9, 0.7, 0.5 * a, 0.6); punkt(R.flocke, x, y, r); }
      else if (art === 2) { farbe(0.12, 0.10, 0.12, 0.7 * a); punkt(R.flocke, x, y, r * (1 + k)); }
      else if (art === 3) { farbe(1, 0.84, 0.36, a * (0.5 + 0.5 * Math.sin(T.t[i] * 22 + i)), 1); punkt(R.stern, x, y, r * 3.2); }
      else { farbe(1, 0.5 + 0.3 * (1 - k), 0.16, a, 0.9); punkt(R.flocke, x, y, r * (1 - 0.6 * k)); }
    }
    for (const w of state.wellen) {
      const k = w.t / w.dauer, r = lerp(w.r0, w.r1, 1 - (1 - k) * (1 - k));
      farbe(w.r, w.g, w.b, w.a * (1 - k), 1); punkt(r > 90 ? R.breitring : R.ring, 0 + w.x, w.y, Math.max(1, r));
    }
  }

  // Glut, die vom Himmel fällt: von der Kamera weg, also gross zuerst.
  function zeichneRegen() {
    const S = state.S, W = S.W;
    for (let i = S.iR; i < W.regen.length; i += 1) {
      const q = W.regen[i], rest = q.t - TT;
      if (rest > 520) break;
      if (rest <= 0) continue;
      const k = rest / 520, x = q.x * (1 + 0.5 * k), y = q.y * (1 + 0.5 * k) - 190 * k, r = 11 + 26 * k;
      farbe(1, 0.42, 0.10, 0.75 * (1 - k * 0.8), 1); punkt(R.halo, x, y, r * 2);
      farbe(1, 0.85, 0.5, 0.95 * (1 - k * 0.8), 0.6); punkt(R.kern, x, y, r * 0.7);
    }
  }
  // Der Wind: lange helle Fahnen ziehen mit ihm übers Bild.
  function zeichneWind() {
    for (const b of state.S.W.winde) {
      const s = kern.windStaerke(b, TT);
      if (!s) continue;
      for (let i = 0; i < 16; i += 1) {
        const q = ((i * 0.618) % 1 - 0.5) * 1150, k = ((i * 0.37 + TT * 0.00055 * (1 + (i % 3) * 0.2)) % 1), l = lerp(-760, 760, k), w = 14 * Math.sin(k * 9 + i);
        const x = b.x * l - b.y * (q + w), y = b.y * l + b.x * (q + w);
        farbe(0.82, 0.90, 1, 0.20 * s * Math.sin(k * Math.PI), 0.9); band(R.schweif, x - b.x * 240, y - b.y * 240, x, y, 9);
      }
    }
  }

  // Die Gegner: durchscheinende Motten in ihrer Farbe, die Namen darüber.
  const geisterOrte = [];
  const farbTeile = new Map();
  function farbTeil(f) {
    let c = farbTeile.get(f);
    if (c) return c;
    const x = neueLeinwand(1, 1).getContext("2d", { willReadFrequently: true });
    x.fillStyle = "#fff"; x.fillStyle = f || "#fff"; x.fillRect(0, 0, 1, 1);
    const d = x.getImageData(0, 0, 1, 1).data;
    c = [d[0] / 255, d[1] / 255, d[2] / 255];
    farbTeile.set(f, c);
    return c;
  }
  function zeichneGeister() {
    geisterOrte.length = 0;
    if (!gegner || state.phase === "bereit") return;
    (window.LernappGeist?.orte?.(gegner) || []).forEach((o) => {
      // Wem gerade zugeschaut wird, der ist die Motte selbst – kein Geist.
      if (o.ziel) return;
      geisterOrte.push(o);
      const c = farbTeil(o.farbe);
      motteMalen(o.a, o.b, Math.atan2(-o.b, -o.a), state.zeit * 26 + o.a, 0, 58, c[0], c[1], c[2], 0.34);
    });
  }

  // ---------------------------------------------------------------------------
  // Ein Bild
  // ---------------------------------------------------------------------------
  function zeichnen() {
    if (!state.S || !view.pw) return;
    TT = bildZeit();
    const W = state.S.W;
    // Die Kamera weicht der Motte etwas aus und rüttelt, wenn es kracht.
    const rk = state.ruck * 15;
    view.ox = -PARALLAXE * state.mx + rk * Math.sin(state.zeit * 71);
    view.oy = -PARALLAXE * state.my + rk * Math.sin(state.zeit * 83 + 1);
    view.z = 1 + 0.035 * state.zoom;
    kameraStellen();
    const gold = state.gold;
    stimmungStellen(gold);
    const f = kern.flammeBei(W, TT);
    let R0 = kern.feuerRadius(W, TT), kraft = 1;
    // Vor der Stichflamme holt das Feuer Luft: Es wird klein und bläulich hell.
    if (f && TT < f.tF) { const k = clamp((TT - f.t0) / (f.tF - f.t0), 0, 1); R0 *= 1 - 0.34 * weich(k); kraft = 1 + 0.25 * k; }
    const flamme = f && TT >= f.tF && TT < f.tE + 260 ? clamp((R0 - K.FEUER) / (K.SF_R - K.FEUER), 0, 1) : 0;
    const hell = state.flacker * (state.phase === "bereit" ? 1.12 : 1) * (f && TT < f.tF ? 0.72 : 1) + state.puls * 0.22;
    if (gl) {
      if (bild.ok) zeichneGl(R0, kraft, hell, flamme);
    } else zeichne2d(R0, hell, flamme);
    zeichneHud();
  }

  function zeichneVorn(flamme) {
    // Der Schein über dem Feuer.
    farbeVon(JETZT.f1, 0.34 + 0.30 * flamme + 0.12 * state.puls, 1); punkt(R.halo, 0, 0, 300 + 420 * flamme);
    farbeVon(JETZT.f2, 0.36 + 0.2 * state.flacker, 1); punkt(R.halo, 0, 0, 120 + 160 * flamme);
    zeichneTeile();
    zeichneGeister();
    zeichneMotte();
    zeichneWind();
    zeichneFledermaeuse();
    // Die geraubte Motte hängt sichtbar in den Fängen, also über der Fledermaus.
    if (state.endet && state.grund === "fledermaus") zeichneEnde();
    zeichneFunken();
    zeichneRegen();
  }

  function zeichneGl(R0, kraft, hell, flamme) {
    const gold = state.gold;
    const P = bild.prog;
    gl.viewport(0, 0, view.pw, view.ph);
    gl.disable(gl.BLEND);
    gl.useProgram(P.welt.p);
    gl.bindVertexArray(bild.leer);
    ["dinge", "schatten", "rausch"].forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, bild.tex[n]); });
    gl.uniform1i(P.welt.uDinge, 0); gl.uniform1i(P.welt.uSchatten, 1); gl.uniform1i(P.welt.uRausch, 2);
    kameraSetzen(P.welt);
    gl.uniform4f(P.welt.uKiste, welt.x0, welt.y0, 1 / welt.w, 1 / welt.h);
    gl.uniform3fv(P.welt.uAmb, JETZT.amb); gl.uniform3fv(P.welt.uN1, JETZT.n1); gl.uniform3fv(P.welt.uN2, JETZT.n2);
    gl.uniform3fv(P.welt.uF1, JETZT.f1); gl.uniform3fv(P.welt.uF2, JETZT.f2);
    gl.uniform4f(P.welt.uLicht, hell, state.puls, flamme * 320, gold);
    gl.uniform4fv(P.welt.uRing, state.ringLicht);
    const t = state.zeit;
    const zit = 0.020 * Math.sin(t * 9.7) + 0.014 * Math.sin(t * 17.3 + 1) + 0.010 * Math.sin(t * 31);
    gl.uniform4f(P.welt.uAlp, 1 / welt.ax, 1 / welt.ay, zit - 0.012, zit * 0.6 + 0.016 * Math.sin(t * 6.1 + 2) + 0.012);
    gl.uniform1f(P.welt.uZeit, t % 4000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    ecken = 0;
    zeichneBoden();
    if (!state.endet) { farbe(0.02, 0.01, 0.05, 0.62); schattenVon(state.mx, state.my, Math.cos(state.blick), Math.sin(state.blick), 150, 0.34); }
    stapelZeigen();

    gl.useProgram(P.feuer.p);
    gl.bindVertexArray(bild.leer);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bild.tex.rausch);
    gl.uniform1i(P.feuer.uRausch, 0);
    kameraSetzen(P.feuer);
    gl.uniform1f(P.feuer.uWeit, Math.max(170, R0 * 1.75));
    gl.uniform4f(P.feuer.uFeuer, R0 * 0.97, kraft, gold, t % 4000);
    gl.uniform3fv(P.feuer.uK1, JETZT.k1); gl.uniform3fv(P.feuer.uK2, JETZT.k2); gl.uniform3fv(P.feuer.uK3, JETZT.k3);
    gl.enable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    zeichneVorn(flamme);
    stapelZeigen();
  }

  function zeichne2d(R0, hell, flamme) {
    const c = zweiD, m = 1 / KAM.m;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    if (boden2d) c.drawImage(boden2d, (welt.x0 - KAM.x) * m, (welt.y0 - KAM.y) * m, welt.w * m, welt.h * m);
    farbeVon(JETZT.f1, clamp(0.30 * hell + 0.25 * flamme, 0, 0.8), 1); punkt(R.halo, 0, 0, 560);
    for (let i = 0; i < 4; i += 1) if (state.ringLicht[i] > 0.02) { kreisLinie(K.RINGE[i], 5, JETZT.f2[0], JETZT.f2[1], JETZT.f2[2], 0.9 * state.ringLicht[i]); }
    zeichneBoden();
    if (!state.endet) { farbe(0.02, 0.01, 0.05, 0.55); schattenVon(state.mx, state.my, Math.cos(state.blick), Math.sin(state.blick), 150, 0.34); }
    // Das Feuer aus gemalten Zungen, die sich drehen und recken.
    farbeVon(JETZT.k1, 0.85); punkt(R.scheibe, 0, 0, R0 * 0.98);
    for (let lage = 0; lage < 3; lage += 1) {
      const F = [JETZT.k1, JETZT.k2, JETZT.k3][lage], n = 10 - lage * 2, q = R0 * [1.14, 0.88, 0.58][lage];
      for (let i = 0; i < n; i += 1) {
        const w = (i / n) * TAU + lage * 0.4 + state.zeit * (lage % 2 ? -0.35 : 0.28) + 0.22 * Math.sin(state.zeit * 2.3 + i * 1.7), l = q * (0.84 + 0.2 * Math.sin(state.zeit * (8 + lage) + i * 2.4)), b = q * 1.5, co = Math.cos(w), si = Math.sin(w);
        farbeVon(F, 0.92, 0); viereck(R.flamme, co * l + si * b / 2, si * l - co * b / 2, -si * b, co * b, -co * l * 1.3, -si * l * 1.3);
      }
    }
    farbeVon(JETZT.k3, 0.9, 1); punkt(R.halo, 0, 0, R0 * 0.8);
    zeichneVorn(flamme);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
  }

  // ---------------------------------------------------------------------------
  // Schrift: Namen der Gegner, Hinweise für Neulinge, «+38»
  // ---------------------------------------------------------------------------
  let hudVoll = false;
  function schriftzug(text, x, y, gross, farbig, a) {
    g.font = `800 ${gross}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    g.globalAlpha = a;
    g.lineJoin = "round"; g.lineWidth = gross * 0.28; g.strokeStyle = "rgba(24, 10, 22, 0.82)";
    g.strokeText(text, x, y);
    g.fillStyle = farbig; g.fillText(text, x, y);
  }
  function zeichneHud() {
    const etwas = Boolean(state.hinweis) || state.zettel.length > 0 || geisterOrte.length > 0;
    if (!etwas && !hudVoll) return;
    g.setTransform(view.hd, 0, 0, view.hd, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, view.cssW, view.cssH);
    hudVoll = etwas;
    if (!etwas) return;
    if (geisterOrte.length) window.LernappGeist.namen(g, geisterOrte.map((o) => ({ ...o, sx: bildX(o.a), sy: bildY(o.b - 52) })), { breit: view.cssW, hoch: view.cssH });
    g.textAlign = "center"; g.textBaseline = "middle";
    for (const q of state.zettel) {
      const k = q.t / 1.4;
      schriftzug(q.text, clamp(bildX(q.x), 40, view.cssW - 40), bildY(q.y) - 34 - 46 * (1 - (1 - k) * (1 - k)), 26 + 8 * Math.max(0, 1 - q.t * 5), "#ffd766", Math.min(1, (1 - k) * 2.5));
    }
    const h = state.hinweis;
    if (h) {
      const a = Math.min(1, (state.zeit - h.von) * 6, (h.bis - state.zeit) * 4);
      const gross = clamp(view.cssW * 0.042, 15, 21);
      g.font = `800 ${gross}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
      // In höchstens drei Zeilen umbrechen; auf der Seite, auf der die Motte nicht ist.
      const zeilen = [];
      let zeile = "";
      for (const wort of h.text.split(" ")) { const neu = zeile ? `${zeile} ${wort}` : wort; if (zeile && g.measureText(neu).width > Math.min(view.cssW - 36, 460)) { zeilen.push(zeile); zeile = wort; } else zeile = neu; }
      zeilen.push(zeile);
      const oben = state.my > 0;
      const y0 = oben ? Math.max(view.frei + gross * 1.6, view.cy - 440 * view.s) : Math.min(view.cssH - gross * (zeilen.length * 1.25 + 0.6), view.cy + 440 * view.s);
      zeilen.forEach((z, i) => schriftzug(z, view.cssW / 2, y0 + i * gross * 1.25, gross, "#fff1cf", Math.max(0, a)));
    }
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Nacht: Der Zufall hält die Saat
  // (geist.js, zuschauer), startRun baut damit dieselben Muster, und die Motte
  // fliegt Schritt für Schritt, wo sie damals war.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }

  function zuschauenTakt() {
    const lauf = zuschauer?.lauf;
    const S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    let n = 0;
    while (!S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      const o = lauf.ort(S.ms + K.TAKT_MS);
      if (!o) break;
      state.vorX = S.x; state.vorY = S.y;
      kern.nachspielen(S, o);
      nachSchritt(S);
      n += 1;
    }
    if (!S.aus) {
      state.rest = clamp(t - S.ms, 0, K.TAKT_MS);
      const o = lauf.ort(Math.min(t, lauf.dauer)) || S;
      state.mx = o.a ?? S.x;
      state.my = o.b ?? S.y;
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Finger, Klick oder Pfeil – oder im
  // Live-Modus zum gemeinsamen Start (game-shell.js, live.los). Die erste
  // Probe der Aufzeichnung ist der Startplatz.
  function losGehts() {
    if (state.phase !== "bereit") return;
    const S = state.S;
    state.phase = "spiel";
    state.rest = 0;
    state.zx = state.mx; state.zy = state.my;
    shell.setPhase("play");
    gegner?.takt(0, { a: S.x, b: S.y, c: kern.lageC(S) });
    gegner?.los();
    kulisseAn();
    ton("motte.kreis", { laut: 0.5, note: 67 }, 0);
    hinweis("naeher", "Je näher am Feuer, desto mehr Punkte", 2.8);
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    if (gl && view.zaeh > 3) auf2d();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, {
      phase: "bereit", punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0,
      mx: 0, my: K.START_Y, zx: 0, zy: K.START_Y, vx: 0, vy: 0, blick: -Math.PI / 2, neig: 0, schlag: 0, staub: 0,
      vorX: 0, vorY: K.START_Y,
      nah: 0.35, stufe: 0, farbK: 1, flacker: 1, ruck: 0, zoom: 0, puls: 0, hinweis: null, goldVon: 0, gold: 0,
    });
    state.ringLicht.fill(0);
    state.wellen.length = 0;
    state.zettel.length = 0;
    state.teile.n = 0;
    state.gezeigt.clear();
    mxVor = state.mx; myVor = state.my;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3) && !zuschauer;
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    zeiger.id = null;
    zeiger.maus = false;
    tasten.clear();
    tastVx = 0; tastVy = 0;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt mot-prompt", "");
    promptEl.textContent = state.beruehrung
      ? "Zieh irgendwo mit dem Finger: Die Motte fliegt mit. Je näher am Feuer, desto mehr Punkte – weich den Funken aus!"
      : "Klick startet, die Motte folgt der Maus (oder Pfeiltasten). Je näher am Feuer, desto mehr Punkte – weich den Funken aus!";
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();
    nebenbei(0);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }
  let promptEl = null;

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 3);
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

  const GRUNDTEXT = {
    funke: "Ein Funke hat sie getroffen", feuer: "Ins Feuer geflogen", flamme: "In die Stichflamme geraten",
    regen: "Vom Glutregen getroffen", fledermaus: "Von der Fledermaus geschnappt",
  };

  // Woraus die Punkte bestehen: Sekunden je Lichtkreis und die Goldglut. Die
  // Zeilen sind gerundet und ergeben zusammen genau die Zahl darüber (die
  // Bruchteile gehen an die Zeilen mit dem grössten Rest).
  function rechnungVon(S) {
    const NAME = ["innerster Kreis", "zweiter Kreis", "dritter Kreis", "äusserster Kreis"];
    const zeilen = [];
    for (let i = 0; i < 4; i += 1) {
      const w = (S.ringMs[i] * K.SATZ[i]) / 1000;
      if (S.ringMs[i] > 0) zeilen.push({ was: `${(S.ringMs[i] / 1000).toFixed(1).replace(".", ",")} s im ${["innersten", "zweiten", "dritten", "äussersten"][i]} Kreis × ${K.SATZ[i]}`, w });
    }
    if (S.goldSum > 0) zeilen.push({ was: "Goldglut (doppelt)", w: S.goldSum / 1000 });
    let rest = S.punkte;
    for (const z of zeilen) { z.punkte = Math.floor(z.w + 1e-9); rest -= z.punkte; }
    [...zeilen].sort((a, b) => (b.w % 1) - (a.w % 1)).forEach((z) => { if (rest > 0) { z.punkte += 1; rest -= 1; } });
    return zeilen.filter((z) => z.punkte > 0).map(({ was, punkte }) => ({ was, punkte }));
  }

  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    zeiger.id = null;
    zeiger.maus = false;
    tasten.clear();
    const S = state.S;
    const punkte = S.punkte;
    state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const sek = (state.endet ? state.dauer : S.ms) / 1000;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: rechnungVon(S),
      detail: [GRUNDTEXT[state.grund] || "", `${sek.toFixed(1).replace(".", ",")} s`].filter(Boolean).join(" · "),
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
    title: "Motte",
    area: "geschwindigkeit",
    accent: "#FFB84A",
    accentDark: "#a8501c",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "mothFlame", fassung: "m1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "mothFlame", host, art: "tempo", fassung: "m1", zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Der Finger liegt irgendwo; was er sich bewegt, bewegt sich die Motte (ein
  // Fünftel weiter). Neu ansetzen verschiebt nichts. Die Maus führt sie
  // direkt: Beim Klick zum Start bleibt sie, wo sie ist, und der Abstand zum
  // Zeiger schmilzt mit jeder Bewegung weg.
  const gesperrt = () => state.phase === "zuschauen" || state.phase === "ende";
  function ortVon(event) {
    const r = feld.getBoundingClientRect();
    return { x: event.clientX - r.left, y: event.clientY - r.top };
  }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || gesperrt() || !feld) return;
    const p = ortVon(event);
    if (event.pointerType === "mouse") {
      if (state.phase === "bereit" && !shell.live) losGehts();
      mausSetzen(p, true);
      return;
    }
    zeiger.maus = false;
    zeiger.id = event.pointerId;
    zeiger.x = p.x; zeiger.y = p.y;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  function mausSetzen(p, neu = false) {
    if (!zeiger.maus || neu) {
      const w = weltVon(p.x, p.y);
      zeiger.ox = state.mx - w.x; zeiger.oy = state.my - w.y;
      zeiger.maus = true;
    } else {
      // Mit dem Weg der Hand schmilzt der Abstand.
      const l = Math.hypot(p.x - zeiger.x, p.y - zeiger.y) / view.s;
      const o = Math.hypot(zeiger.ox, zeiger.oy);
      const k = o > 0 ? Math.max(0, 1 - (l * 1.2) / o) : 0;
      zeiger.ox *= k; zeiger.oy *= k;
    }
    zeiger.x = p.x; zeiger.y = p.y;
  }
  window.addEventListener("pointermove", (event) => {
    if (gesperrt() || state.phase !== "spiel" || !feld) return;
    if (event.pointerType === "mouse") { mausSetzen(ortVon(event)); return; }
    if (event.pointerId !== zeiger.id) return;
    const p = ortVon(event);
    state.zx += ((p.x - zeiger.x) / view.s) * FINGER;
    state.zy += ((p.y - zeiger.y) / view.s) * FINGER;
    // Nicht über den Rand hinaus zielen: Umkehren wirkt sofort.
    const r = Math.hypot(state.zx, state.zy);
    if (r > K.RAND) { state.zx *= K.RAND / r; state.zy *= K.RAND / r; }
    zeiger.x = p.x; zeiger.y = p.y;
  });
  const fingerWeg = (event) => { if (event.pointerType !== "mouse" && event.pointerId === zeiger.id) zeiger.id = null; };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  window.addEventListener("blur", () => { zeiger.id = null; tasten.clear(); });

  const TASTEN = {
    ArrowLeft: "l", ArrowRight: "r", ArrowUp: "o", ArrowDown: "u",
    a: "l", d: "r", w: "o", s: "u", A: "l", D: "r", W: "o", S: "u",
  };
  document.addEventListener("keydown", (event) => {
    const t = TASTEN[event.key];
    if (!t || gesperrt()) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    event.preventDefault();
    tasten.add(t);
    zeiger.maus = false;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  document.addEventListener("keyup", (event) => {
    const t = TASTEN[event.key];
    if (t) tasten.delete(t);
  });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Welt als Text: die ersten n Szenen – für die Prüfung «dieselbe Welt».
  function kursText(n = 24) {
    const W = state.S.W;
    while (W.szenen.length < n) kern.weltBis(W, W.bis);
    return W.szenen.slice(0, n).map((s) => `${s.name} ${Math.round(s.t0)} ${s.dreh.toFixed(4)} ${s.sinn}`).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappMotte = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, bild, auf2d,
    get mitWebgl() { return Boolean(gl); },
    // Wo ein Punkt der Welt gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({ x: bildX(x), y: bildY(y) }),
    // Der eingebaute Pilot fliegt (true, oder { lese, streu, mut, … }) oder die Hand (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
      if (!an) { state.mx = state.S.x; state.my = state.S.y; state.zx = state.mx; state.zy = state.my; }
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
