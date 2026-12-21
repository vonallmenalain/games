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
      V_MAX: 96,                  // so weit kommt sie höchstens je Schritt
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
      ["mauer", 1.05, 200, null, ["faecher", 1.0, { zahl: 3 }]],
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
