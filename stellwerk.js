/*
 * stellwerk.js – Stellwerk.
 * ---------------------------------------------------------------------------
 * Eine Modellbahn-Anlage bei Nacht, von oben. Aus dem Tunnel kommen farbige
 * Züge, und jeder muss in den Bahnhof seiner Farbe. Der Weg dorthin führt
 * über Weichen: Ein Tipp stellt eine Weiche um – getippt wird irgendwo, es
 * zählt die Weiche, die am nächsten liegt (am Rechner 1, 2, 3 oder die
 * Pfeiltasten). Jeder Zug, der richtig ankommt, ist ein Punkt. Biegt einer
 * falsch ab, ist die Runde vorbei.
 *
 * Neben jeder Weiche steht ihre Stellscheibe: Der Pfeil zeigt, wohin sie
 * gestellt ist. Fährt gerade ein Zug darüber, kann die Zunge nicht umlegen –
 * ein Tipp stellt dann nur die Scheibe, und die Zunge folgt, sobald der
 * letzte Wagen durch ist. So lässt sich zwischen zwei Zügen umstellen, die
 * dicht hintereinander kommen.
 *
 * Über dem Tunnel leuchtet, welcher Zug als nächster kommt. Die Anlage wächst
 * in festen Stufen: Die ersten zwei Züge fahren über eine Weiche in zwei
 * Bahnhöfe (rot und blau), ab dem dritten gibt es drei Weichen und vier
 * Bahnhöfe, ab dem elften dichte Züge, ab dem zwanzigsten einen zweiten
 * Tunnel, ab dem zweiunddreissigsten Schnellzüge – jedes Neue mit einer
 * kurzen Atempause. Dazu fahren die Züge mit jedem schneller und kommen
 * dichter, gleichmässig und ohne Sprung.
 *
 * Die Züge kommen aus dem Zufall (zufall.js – im Turnier für alle dieselben)
 * und sind so gestellt, dass es immer geht: Wer jede Weiche rechtzeitig
 * stellt, lässt keinen Zug auf einen anderen auffahren, und zwischen zwei
 * Zügen, die verschieden fahren, bleibt an der Weiche eine Lücke.
 *
 * Gerechnet wird in festen Schritten (TAKT, 120 je Sekunde): Wo ein Zug ist,
 * folgt aus seiner Einfahrt und seinem Tempo; wohin er fährt, aus der Lage
 * der Weichen in dem Schritt, in dem er sie erreicht. Wer dieselben Weichen
 * im selben Schritt stellt, sieht dieselbe Runde – darum zeichnet die Runde
 * ihre Züge auf (geist.js, zuege): a der Schritt, c die laufende Nummer × 8
 * und was (0 der Start, 1 bis 3 die Weiche), und wer sie anschaut, stellt
 * dieselben Weichen im selben Schritt.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "stellwerk") return;

  const host = document.querySelector("#wk-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Züge – Farbe, Tunnel, Länge und wann sie kommen.
  // Dampf und Funken nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("signalBox") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: Gleise, Weichen und Züge, ohne Bild und ohne Ton. Er rechnet in
  // eigenen Einheiten (die Anlage ist 100 breit, y zeigt nach unten) und in
  // festen Schritten.
  function kernBauen() {
    const HZ = 120;
    const TAKT = 1 / HZ;
    const ZUNGE = 3;            // so lang ist die Weichenzunge: so lange sperrt ein Zug sie noch
    const LOK = 7;              // die Lok
    const WAGEN = 6;            // ein Wagen
    const KUPPLUNG = 1;
    const DACH = 120;           // hier fährt ein Zug unter das Dach seines Bahnhofs: ein Punkt
    const WEG_Y = 121;          // ist auch sein letzter Wagen hier, ist er weg
    const PORTAL_Y = 10;        // der Ausgang beider Tunnel
    const FARBEN = 4;

    // Die Gleise: je Kante gerade Stücke (l) und Bögen (b, kubisch).
    const TEILE = {
      a: [["l", 50, -26, 50, 42]],
      b: [["l", 88, -26, 88, 28], ["b", 88, 28, 88, 48, 75, 50, 75, 70]],
      l1: [["b", 50, 42, 50, 56, 25, 56, 25, 70], ["l", 25, 70, 25, 84]],
      r1: [["b", 50, 42, 50, 56, 75, 56, 75, 70]],
      r2: [["l", 75, 70, 75, 84]],
      s0: [["b", 25, 84, 25, 96, 12, 98, 12, 110], ["l", 12, 110, 12, 160]],
      s1: [["b", 25, 84, 25, 96, 38, 98, 38, 110], ["l", 38, 110, 38, 160]],
      s2: [["b", 75, 84, 75, 96, 62, 98, 62, 110], ["l", 62, 110, 62, 160]],
      s3: [["b", 75, 84, 75, 96, 88, 98, 88, 110], ["l", 88, 110, 88, 160]],
    };
    // Die Weichen: welche Kante hineinführt, welche zwei hinaus (0 links, 1
    // rechts), wo die Stellscheibe steht.
    const WEICHEN = [
      { name: "S1", ein: "a", aus: ["l1", "r1"], x: 50, y: 42, scheibe: [37.5, 40] },
      { name: "S2", ein: "l1", aus: ["s0", "s1"], x: 25, y: 84, scheibe: [12, 80] },
      { name: "S3", ein: "r2", aus: ["s2", "s3"], x: 75, y: 84, scheibe: [88, 80] },
    ];
    // Wohin es nach jeder Kante geht.
    const NACH = {
      a: { weiche: 0 }, l1: { weiche: 1 }, r2: { weiche: 2 },
      r1: { weiter: "r2" }, b: { weiter: "r2" },
      s0: { ende: 0 }, s1: { ende: 1 }, s2: { ende: 2 }, s3: { ende: 3 },
    };
    // Welche Bahnhöfe von einer Kante aus noch zu erreichen sind.
    const ERREICHT = {
      a: [0, 1, 2, 3], b: [2, 3], l1: [0, 1], r1: [2, 3], r2: [2, 3], s0: [0], s1: [1], s2: [2], s3: [3],
    };
    // Der richtige Weg: je Tunnel und Bahnhof.
    const ROUTEN = [
      [["a", "l1", "s0"], ["a", "l1", "s1"], ["a", "r1", "r2", "s2"], ["a", "r1", "r2", "s3"]],
      [null, null, ["b", "r2", "s2"], ["b", "r2", "s3"]],
    ];

    // Jede Kante als Punktreihe mit der Länge bis dorthin – nur mit Plus,
    // Mal und Wurzel gerechnet, damit jedes Gerät dieselben Zahlen hat.
    const KANTEN = {};
    for (const [id, teile] of Object.entries(TEILE)) {
      const px = [];
      const py = [];
      for (const t of teile) {
        if (t[0] === "l") {
          const n = Math.max(2, Math.ceil(Math.abs(t[3] - t[1]) + Math.abs(t[4] - t[2])));
          for (let i = px.length ? 1 : 0; i <= n; i += 1) {
            const u = i / n;
            px.push(t[1] + (t[3] - t[1]) * u);
            py.push(t[2] + (t[4] - t[2]) * u);
          }
        } else {
          const n = 64;
          for (let i = px.length ? 1 : 0; i <= n; i += 1) {
            const u = i / n, v = 1 - u;
            const a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u;
            px.push(a * t[1] + b * t[3] + c * t[5] + d * t[7]);
            py.push(a * t[2] + b * t[4] + c * t[6] + d * t[8]);
          }
        }
      }
      const cum = [0];
      for (let i = 1; i < px.length; i += 1) cum.push(cum[i - 1] + Math.sqrt((px[i] - px[i - 1]) ** 2 + (py[i] - py[i - 1]) ** 2));
      KANTEN[id] = { id, px, py, cum, len: cum[cum.length - 1] };
    }

    // Wo auf einer Kante ein Punkt liegt, der s vom Anfang entfernt ist.
    function punktAuf(id, s) {
      const k = KANTEN[id];
      const { px, py, cum } = k;
      if (s <= 0) return { x: px[0] + (px[1] - px[0]) / (cum[1] || 1) * s, y: py[0] + (py[1] - py[0]) / (cum[1] || 1) * s, i: 0 };
      if (s >= k.len) {
        const n = px.length - 1;
        const f = (s - k.len) / ((cum[n] - cum[n - 1]) || 1);
        return { x: px[n] + (px[n] - px[n - 1]) * f, y: py[n] + (py[n] - py[n - 1]) * f, i: n - 1 };
      }
      let lo = 0, hi = cum.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
      const f = (s - cum[lo]) / ((cum[hi] - cum[lo]) || 1);
      return { x: px[lo] + (px[hi] - px[lo]) * f, y: py[lo] + (py[hi] - py[lo]) * f, i: lo };
    }

    // Wo auf einer Kante y erreicht ist (die Bahnhofsgleise laufen gerade nach unten).
    function sBeiY(id, y) {
      const k = KANTEN[id];
      for (let i = 1; i < k.py.length; i += 1) {
        if (k.py[i] >= y) {
          const f = (y - k.py[i - 1]) / ((k.py[i] - k.py[i - 1]) || 1);
          return k.cum[i - 1] + (k.cum[i] - k.cum[i - 1]) * f;
        }
      }
      return k.len;
    }

    // Die Knoten einer Route und wo sie auf ihr liegen: Tunnel, Weichen, die
    // Einmündung und das Dach des Bahnhofs.
    function knotenVon(route, tunnel) {
      const liste = [{ n: `T${tunnel}`, L: 0, nach: route[0] }];
      let L = 0;
      for (let i = 0; i < route.length; i += 1) {
        const id = route[i];
        const nach = NACH[id];
        if (nach.ende !== undefined) {
          liste.push({ n: `Z${nach.ende}`, L: L + sBeiY(id, DACH), nach: "" });
          break;
        }
        L += KANTEN[id].len;
        const n = nach.weiche !== undefined ? WEICHEN[nach.weiche].name : "M";
        liste.push({ n, L, nach: route[i + 1] });
      }
      return liste;
    }
    const ROUTEN_KNOTEN = ROUTEN.map((r, tunnel) => r.map((route) => (route ? knotenVon(route, tunnel) : null)));
    const PORTAL_S = [sBeiY("a", PORTAL_Y), sBeiY("b", PORTAL_Y)];

    // --- Die Stufen und die Kurve ---------------------------------------------
    // Fest und vorhersehbar, nach der Zahl der Züge (k zählt ab 0): Die ersten
    // zwei fahren über eine Weiche in zwei Bahnhöfe – zum Verstehen –, ab dem
    // dritten gilt die ganze Anlage. Danach kommt eins nach dem andern dazu,
    // jedes mit einer Atempause: dichte Züge, der zweite Tunnel, Schnellzüge.
    const STUFE2 = 2;           // ab diesem Zug: drei Weichen, vier Bahnhöfe
    const DICHT_AB = 10;        // ab hier kommen dichte Züge (der erste bis DICHT_AB + 5)
    const STUFE3 = 19;          // der zweite Tunnel
    const STUFE4 = 31;          // Schnellzüge
    const stufeVon = (k) => (k < STUFE2 ? 1 : k < STUFE3 ? 2 : k < STUFE4 ? 3 : 4);
    // Die Atempause: Kommt etwas Neues dazu, bleiben Abstand, Tempo, Lücke und
    // der Anteil dichter Züge drei Züge lang, wie sie sind. lauf(k) ist der
    // Zug, nach dem sie sich richten – stetig, nur eben eine Weile flach.
    const PAUSE = 3;
    const lauf = (k) => k - [DICHT_AB, STUFE3, STUFE4].reduce((p, n) => p + Math.min(PAUSE, Math.max(0, k - n)), 0);
    // Von 0 sanft auf 1 (ohne Knick am Anfang und am Ende).
    const sanft = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
    // Das Tempo in Einheiten je Sekunde: mit jedem Zug ein wenig schneller,
    // gegen Ende etwas rascher.
    const tempoBei = (k) => { const x = lauf(k); return 20 + 0.36 * x + 0.002 * x * x; };
    const SCHNELL = 1.45;
    // Wie dicht sie kommen (Sekunden von Einfahrt zu Einfahrt, im Mittel):
    // zuerst 2,8, dann kommen je Sekunde mehr Züge – in der Mitte sanft,
    // gegen Ende rascher, bis 0,75.
    const abstandBei = (k) => {
      const x = Math.max(0, lauf(k) - 3);
      return Math.max(0.75, 1 / (1 / 2.8 + 0.0086 * x + 0.00026 * x * x));
    };
    // Die Lücke an einer Weiche zwischen zwei Zügen, die verschieden fahren:
    // vom letzten Wagen des einen bis zur Lok des anderen – bei den ersten
    // dichten Zügen grosszügig, dann allmählich knapper.
    const lueckeBei = (k) => 0.24 + 0.56 * (1 - sanft((lauf(k) - 8) / 24));
    const FOLGE = 0.3;          // Abstand hinter einem Zug, der gleich fährt (Sekunden)
    // Wie oft einer dicht hinter dem vorigen kommt, wie oft aus dem zweiten
    // Tunnel, wie oft ein Schnellzug: zuerst selten, dann allmählich öfter.
    const dichtBei = (k) => (k < DICHT_AB ? 0 : 0.1 + 0.18 * sanft((lauf(k) - DICHT_AB) / 20));
    const tunnelBei = (k) => (k < STUFE3 ? 0 : 0.2 + 0.16 * sanft((k - STUFE3) / 12));
    const schnellBei = (k) => (k < STUFE4 ? 0 : 0.12 + 0.15 * sanft((k - STUFE4) / 12));

    const laengeVon = (wagen, schnell) => LOK + wagen * (WAGEN + KUPPLUNG) + (schnell ? -1 : 0);

    // Wann ein Zug mit dem Kopf an einem Knoten ist, und wann er ihn (samt
    // Zunge) ganz freigibt – in Schritten.
    const kopfBei = (z, L) => z.tick0 + L / z.vt;
    const freiBei = (z, L) => z.tick0 + (L + z.len + ZUNGE) / z.vt;

    // Passt Zug X hinter (oder vor) die Züge davor? An jedem gemeinsamen
    // Knoten in derselben Reihenfolge, mit Abstand – und mit Lücke, wo sie
    // verschieden weiterfahren.
    function passt(X, liste) {
      const von = Math.max(0, liste.length - 14);
      for (let j = von; j < liste.length; j += 1) {
        const Y = liste[j];
        let reihe = 0;
        for (const kx of X.knoten) {
          const ky = Y.knoten.find((q) => q.n === kx.n);
          if (!ky) continue;
          const hx = kopfBei(X, kx.L), hy = kopfBei(Y, ky.L);
          const ersterY = hy <= hx;
          const r = ersterY ? 1 : -1;
          if (reihe && r !== reihe) return false;
          reihe = r;
          const verschieden = kx.nach !== ky.nach && kx.n.startsWith("S");
          const k = Math.max(X.k, Y.k);
          const noetig = (verschieden ? lueckeBei(k) : FOLGE) * HZ;
          if (ersterY ? hx < freiBei(Y, ky.L) + noetig : hy < freiBei(X, kx.L) + noetig) return false;
        }
      }
      return true;
    }

    // Die Züge: einer nach dem andern gewürfelt, so viele wie gebraucht.
    function neuerFahrplan(zahl) {
      return { zahl, zuege: [], erstDicht: -1 };
    }

    function zugBauen(F, k) {
      const z = F.zahl;
      const liste = F.zuege;
      const vor = liste[k - 1] || null;
      const stufe = stufeVon(k);
      // Der Tunnel: ab Stufe 3 kommt zuerst jeder fünfte aus dem zweiten,
      // bald etwa jeder dritte – der erste dort ist der zwanzigste, nie drei
      // nacheinander von dort.
      let tunnel = 0;
      if (stufe >= 3) {
        const zuletztB = liste.slice(-2).every((q) => q.tunnel === 1);
        tunnel = k === STUFE3 ? 1 : (!zuletztB && z() < tunnelBei(k) ? 1 : 0);
      }
      // Dicht hinter dem vorigen (der Kern: umstellen in der Lücke)? Der
      // erste kommt irgendwann vom elften bis zum sechzehnten Zug – sicher
      // vor dem zweiten Tunnel –, danach zuerst etwa jeder zehnte, mit der
      // Zeit gut jeder vierte.
      if (k === DICHT_AB) F.erstDicht = DICHT_AB + Math.floor(z() * 6);
      const dicht = k >= DICHT_AB && (k === F.erstDicht || (k > F.erstDicht && z() < dichtBei(k)));
      // Der Bahnhof: in Stufe 1 rot oder blau, danach alle; der erste Zug
      // jeder neuen Stufe fährt dorthin, wo es neu ist. Nie dreimal derselbe.
      const moeglich = tunnel === 1 ? [2, 3] : stufe === 1 ? [0, 3] : [0, 1, 2, 3];
      let ziel;
      if (k === STUFE2) ziel = z() < 0.5 ? 1 : 2;
      else {
        const gleich = liste.length >= 2 && liste[k - 1].ziel === liste[k - 2].ziel ? liste[k - 1].ziel : -1;
        let wahl = moeglich.filter((m) => m !== gleich);
        // Dicht hinter einem aus demselben Tunnel: an der ersten Weiche
        // andersherum – sonst wäre es nicht dicht, nur nah.
        if (dicht && vor && vor.tunnel === tunnel) {
          const erst = (q) => ROUTEN[tunnel][q][tunnel === 0 ? 1 : 2];
          const anders = wahl.filter((m) => erst(m) !== erst(vor.ziel));
          if (anders.length) wahl = anders;
        }
        ziel = wahl[Math.min(wahl.length - 1, Math.floor(z() * wahl.length))];
      }
      // Länge und Tempo.
      const schnell = stufe >= 4 && (k === STUFE4 || z() < schnellBei(k));
      let wagen = 2;
      if (schnell) wagen = 2;
      else if (stufe >= 4) wagen = 2 + Math.floor(z() * 3);
      else if (stufe >= 3) wagen = 2 + Math.floor(z() * 2);
      const v = tempoBei(k) * (schnell ? SCHNELL : 1);
      const route = ROUTEN[tunnel][ziel];
      const X = {
        k, tunnel, ziel, wagen, schnell, dicht, v, vt: v * TAKT, len: laengeVon(wagen, schnell),
        route, knoten: ROUTEN_KNOTEN[tunnel][ziel], tick0: 0,
      };
      // Wann er einfährt: der Abstand nach dem vorigen, gestreut – dicht
      // heisst: so früh, wie es geht. Dann so lange später, bis er passt.
      const streu = 0.78 + 0.44 * z();
      if (!vor) X.tick0 = Math.round(0.6 * HZ);
      else X.tick0 = vor.tick0 + (dicht ? 1 : Math.round(abstandBei(k) * streu * HZ));
      for (let n = 0; n < 6000 && !passt(X, liste); n += 1) X.tick0 += 2;
      return X;
    }

    function zugNr(F, k) {
      while (F.zuege.length <= k) F.zuege.push(zugBauen(F, F.zuege.length));
      return F.zuege[k];
    }

    // --- Ein Lauf --------------------------------------------------------------
    function neuerLauf(F) {
      const erster = zugNr(F, 0);
      // Die erste Weiche steht falsch für den ersten Zug: Er lehrt das Tippen.
      const s1 = ROUTEN[0][erster.ziel][1] === "l1" ? 1 : 0;
      return {
        F,
        tick: 0,
        punkte: 0,
        // Die Weichen: lage ist die Zunge (danach fahren die Züge), ziel die
        // Scheibe (das hat der Spieler gestellt). aktiv: ab welcher Stufe.
        w: [
          { lage: s1, ziel: s1, aktiv: true, gesperrt: false },
          { lage: 0, ziel: 0, aktiv: false, gesperrt: false },
          { lage: 1, ziel: 1, aktiv: false, gesperrt: false },
        ],
        offen: [true, false, false, true],
        tunnelB: false,
        stufe: 1,
        naechster: 0,           // der nächste Zug, der noch nicht eingefahren ist
        fahrt: [],              // die Züge auf der Anlage
        aus: false,
        falsch: null,           // { k, weiche, ziel } – der Zug, der falsch abbog
        endTick: 0,
        ereignis: [],
      };
    }

    // Ein Tipp auf Weiche i: Die Scheibe dreht um. Die Zunge folgt, sobald
    // kein Zug mehr darauf steht.
    function tippe(S, i) {
      const w = S.w[i];
      if (!w || !w.aktiv || S.aus) return false;
      w.ziel = 1 - w.ziel;
      S.ereignis.push({ art: w.ziel === w.lage ? "zurueck" : w.gesperrt ? "vorgemerkt" : "tipp", weiche: i });
      return true;
    }

    // Wo der Kopf eines Zuges steht (Einheiten vom Anfang seiner Route).
    const kopf = (S, z) => (S.tick - z.tick0) * z.vt;

    // Wie weit ein Zug auf seinen Kanten ist: Kante und Stelle für eine
    // Stelle d seiner Route (d kann vor dem Anfang liegen: im Tunnel).
    function ortAuf(z, d) {
      let L = 0;
      for (let i = 0; i < z.kanten.length; i += 1) {
        const k = KANTEN[z.kanten[i]];
        if (d < L + k.len || i === z.kanten.length - 1) return { id: k.id, s: d - L };
        L += k.len;
      }
      return { id: z.kanten[0], s: d };
    }

    function sperren(S) {
      for (let i = 0; i < 3; i += 1) S.w[i].gesperrt = false;
      for (const z of S.fahrt) {
        const d = kopf(S, z);
        let L = 0;
        for (let j = 0; j < z.kanten.length - 1; j += 1) {
          L += KANTEN[z.kanten[j]].len;
          const nach = NACH[z.kanten[j]];
          if (nach.weiche === undefined) continue;
          if (d >= L && d - z.len <= L + ZUNGE) S.w[nach.weiche].gesperrt = true;
        }
      }
    }

    function schritt(S) {
      S.ereignis = [];
      if (S.aus) return;
      S.tick += 1;
      // Zungen, die frei sind, folgen ihrer Scheibe.
      sperren(S);
      for (let i = 0; i < 3; i += 1) {
        const w = S.w[i];
        if (!w.gesperrt && w.lage !== w.ziel) {
          w.lage = w.ziel;
          S.ereignis.push({ art: "weiche", weiche: i });
        }
      }
      // Neue Züge fahren in den Tunnel ein – und mit ihnen die neue Stufe.
      for (;;) {
        const z = zugNr(S.F, S.naechster);
        if (z.tick0 > S.tick) break;
        S.naechster += 1;
        S.fahrt.push({ ...z, kanten: [z.route[0]], gezaehlt: false });
        const stufe = stufeVon(z.k);
        if (stufe > S.stufe) {
          S.stufe = stufe;
          if (stufe === 2) { S.w[1].aktiv = true; S.w[2].aktiv = true; S.offen = [true, true, true, true]; }
          if (stufe === 3) S.tunnelB = true;
          S.ereignis.push({ art: "stufe", stufe });
        }
        S.ereignis.push({ art: "ansage", k: z.k, tunnel: z.tunnel });
      }
      // Die Züge fahren: An jeder Weiche nehmen sie die Lage der Zunge.
      for (const z of S.fahrt) {
        const d = kopf(S, z);
        let L = 0;
        for (const id of z.kanten) L += KANTEN[id].len;
        const letzte = z.kanten[z.kanten.length - 1];
        const nach = NACH[letzte];
        if (d >= L && nach.ende === undefined) {
          let weiter;
          if (nach.weiche !== undefined) {
            const w = S.w[nach.weiche];
            weiter = WEICHEN[nach.weiche].aus[w.lage];
            S.ereignis.push({ art: "ueber", weiche: nach.weiche, k: z.k });
          } else weiter = nach.weiter;
          z.kanten.push(weiter);
          if (!ERREICHT[weiter].includes(z.ziel)) {
            S.aus = true;
            S.endTick = S.tick;
            S.falsch = { k: z.k, weiche: nach.weiche, ziel: z.ziel, kante: weiter };
            S.ereignis.push({ art: "falsch", k: z.k, weiche: nach.weiche });
            return;
          }
        }
        if (d >= PORTAL_S[z.tunnel] && !z.draussen) {
          z.draussen = true;
          S.ereignis.push({ art: "portal", k: z.k, tunnel: z.tunnel, schnell: z.schnell });
        }
        // Unter dem Dach: ein Punkt.
        if (nach.ende !== undefined && !z.gezaehlt) {
          const o = ortAuf(z, d);
          if (punktAuf(o.id, o.s).y >= DACH) {
            z.gezaehlt = true;
            S.punkte += 1;
            S.ereignis.push({ art: "ankunft", k: z.k, ziel: z.ziel });
          }
        }
      }
      // Wer ganz unter dem Dach ist, ist weg.
      S.fahrt = S.fahrt.filter((z) => {
        if (!z.gezaehlt) return true;
        const o = ortAuf(z, kopf(S, z) - z.len);
        return punktAuf(o.id, o.s).y < WEG_Y;
      });
    }

    // Welcher Zug als nächster über Weiche i fährt, und wie sie für ihn
    // stehen muss – oder null. Für den Piloten und den Hinweis.
    function naechsterUeber(S, i) {
      const W = WEICHEN[i];
      let best = null;
      const pruefe = (z, d) => {
        const r = z.route;
        const j = r.indexOf(W.ein);
        if (j < 0 || j === r.length - 1) return;
        let L = 0;
        for (let q = 0; q <= j; q += 1) L += KANTEN[r[q]].len;
        if (d >= L) return;
        const wann = z.tick0 + L / z.vt;
        if (!best || wann < best.wann) best = { k: z.k, wann, stellung: W.aus.indexOf(r[j + 1]), L, d };
      };
      for (const z of S.fahrt) {
        // Schon falsch auf dem Weg? Dann zählt seine Route nicht mehr.
        if (z.kanten.some((id, q) => id !== z.route[q])) continue;
        pruefe(z, kopf(S, z));
      }
      // Auch die, die noch kommen (im Fahrplan schon gewürfelt).
      for (let k = S.naechster; k < S.naechster + 4; k += 1) pruefe(zugNr(S.F, k), kopf(S, zugNr(S.F, k)));
      return best;
    }

    return {
      K: {
        HZ, TAKT, ZUNGE, LOK, WAGEN, KUPPLUNG, DACH, WEG_Y, PORTAL_Y, FARBEN,
        STUFE2, DICHT_AB, STUFE3, STUFE4, SCHNELL, FOLGE,
      },
      KANTEN, WEICHEN, NACH, ERREICHT, ROUTEN, PORTAL_S,
      punktAuf, sBeiY, ortAuf, kopf, tempoBei, abstandBei, lueckeBei, dichtBei, stufeVon, kopfBei, freiBei, passt,
      neuerFahrplan, zugNr, neuerLauf, tippe, schritt, sperren, naechsterUeber,
    };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const { KANTEN, WEICHEN, NACH } = kern;
  const { HZ, LOK, WAGEN, KUPPLUNG } = K;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const STURZ_MS = 1700;          // so lange sieht man den falschen Zug, bevor die Tafel kommt
  const AUFHOLEN_MAX = 12;        // so viele Schritte holt ein Bild höchstens auf
  const ZUG_VORHER = 6;           // im Multiplayer: so viele Züge davor reisen mit (b)
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.stellwerk", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // Die vier Bahnhöfe: Farbe und Zeichen – das Zeichen auch für alle, die
  // Rot und Grün schlecht unterscheiden.
  const FARBE = [
    { name: "rote", hell: "#ff5d4f", tief: "#9a2a20", rgb: "255,93,79", zeichen: "kreis" },
    { name: "gelbe", hell: "#ffd23a", tief: "#9a7a12", rgb: "255,210,58", zeichen: "dreieck" },
    { name: "grüne", hell: "#3fdc9c", tief: "#16784f", rgb: "63,220,156", zeichen: "quadrat" },
    { name: "blaue", hell: "#5f8fff", tief: "#24409a", rgb: "95,143,255", zeichen: "raute" },
  ];
  const BAHNHOF_X = [12, 38, 62, 88];

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns: Weichen, Züge, Punkte
    punkte: 0,
    tipps: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der der Zug falsch abbog
    dauer: 0,               // die Spielzeit dann (Sekunden)
    zeit: 0,                // die Bildzeit – läuft immer
    losMs: 0,               // wann die Runde begann (performance.now)
    neuling: false,         // die ersten Runden: ein Hinweis an der Weiche
    gestartet: false,       // hat der erste Tipp die Runde schon begonnen?
    zungeSeit: [-9, -9, -9], // wann jede Zunge zuletzt umlegte (Bildzeit)
    welle: [],              // Tipps: ein Ring um die Scheibe
    blitz: [-9, -9, -9, -9], // je Bahnhof: wann zuletzt einer ankam
    ansageSeit: [-9, -9],   // je Tunnel: wann zuletzt einer einfuhr
    torSeit: -9,            // wann der zweite Tunnel aufging
    stufeSeit: -9,
    stufe: 1,
    dampf: [],
    funken: [],
    stoss: 0,
    autopilot: false,       // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
    zugNr: 0,               // die Züge der Aufzeichnung (geist.js, zuege)
    zugVerlauf: [],
    stumm: false,           // beim Neuaufbau einer angeschauten Runde: kein Ton, kein Bild
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let g = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let aufnahme = null;
  let zuschauer = null;
  let klNacht = null;
  let klFahrt = null;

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
  function ton(id, o = {}, pause = 50) {
    if (state.stumm) return;
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }

  function kulissenAn() {
    klNacht = klang()?.kulisse?.("stellwerk.nacht", { laut: 0.5 }) || null;
    klFahrt = klang()?.kulisse?.("stellwerk.fahrt", { laut: 0 }) || null;
  }

  function kulissenAus() {
    klNacht?.stop();
    klFahrt?.stop();
    klNacht = null;
    klFahrt = null;
  }

  // ---------------------------------------------------------------------------
  // Was auf der Anlage geschieht
  // ---------------------------------------------------------------------------
  function funke(x, y, vx, vy, leben, farbe = "255,214,150") {
    if (state.funken.length > (ruhig() ? 30 : 120)) return;
    state.funken.push({ x, y, vx, vy, leben, max: leben, farbe });
  }

  function funkenStoss(x, y, n, tempo, farbe) {
    const zahl = ruhig() ? Math.ceil(n / 3) : n;
    for (let i = 0; i < zahl; i += 1) {
      const w = Math.random() * TAU;
      const v = tempo * (0.3 + Math.random() * 0.7);
      funke(x, y, Math.cos(w) * v, Math.sin(w) * v, 0.3 + Math.random() * 0.4, farbe);
    }
  }

  const STUFE_TEXT = { 2: "Drei Weichen, vier Bahnhöfe", 3: "Ein zweiter Tunnel", 4: "Schnellzüge" };

  function ereignisse(S) {
    if (state.stumm) {
      for (const e of S.ereignis) if (e.art === "falsch") sturz(true);
      return;
    }
    for (const e of S.ereignis) {
      if (e.art === "weiche") {
        state.zungeSeit[e.weiche] = state.zeit;
        ton("stellwerk.weiche", { laut: 0.8, hoehe: 0.94 + e.weiche * 0.06 }, 20);
      } else if (e.art === "tipp" || e.art === "vorgemerkt" || e.art === "zurueck") {
        state.welle.push({ weiche: e.weiche, seit: state.zeit, art: e.art });
        if (e.art !== "tipp") ton("stellwerk.vorgemerkt", { laut: 0.55 }, 20);
      } else if (e.art === "ansage") {
        state.ansageSeit[e.tunnel] = state.zeit;
        ton("stellwerk.ansage", { laut: 0.25, hoehe: e.tunnel ? 1.12 : 1 }, 80);
      } else if (e.art === "portal") {
        if (e.schnell) ton("stellwerk.pfeife", { laut: 0.65 }, 300);
      } else if (e.art === "stufe") {
        state.stufe = e.stufe;
        state.stufeSeit = state.zeit;
        if (e.stufe === 3) state.torSeit = state.zeit;
        ton("stellwerk.stufe", { laut: 0.7 }, 0);
      } else if (e.art === "ankunft") {
        state.punkte = S.punkte;
        shell.setCount(state.punkte);
        state.blitz[e.ziel] = state.zeit;
        ton("stellwerk.ankunft", { laut: 0.75, hoehe: [0.89, 1, 1.12, 1.26][e.ziel] }, 0);
        kids()?.vibrate?.(8);
        funkenStoss(BAHNHOF_X[e.ziel], K.DACH - 8, 10, 26, FARBE[e.ziel].rgb);
        gegner?.takt(state.punkte);
      } else if (e.art === "falsch") sturz(state.phase === "zuschauen");
    }
  }

  // Ein Zug ist falsch abgebogen: Er bremst, die Anlage hält an – und kurz
  // darauf die Tafel.
  function sturz(nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    state.endet = state.zeit || 1e-3;
    state.dauer = S.endTick / HZ;
    state.grund = "falsch";
    state.stoss = 1;
    if (!state.stumm) {
      ton("stellwerk.halt", { laut: 0.9 }, 0);
      ton("stellwerk.falsch", { laut: 0.8, verzoegerung: 0.25 }, 0);
      kids()?.vibrate?.([30, 40, 60]);
    }
    if (nurBild) return;
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }

  // ---------------------------------------------------------------------------
  // Die Züge der Aufzeichnung (geist.js, zuege) und des Multiplayers
  // ---------------------------------------------------------------------------
  /*
   * Jeder Tipp ist ein Zug: { a, b, c } mit
   *   a   der Schritt, in dem er wirkt
   *   c   die laufende Nummer × 8 + was: 0 der Start, 1 bis 3 die Weiche
   *   b   im Multiplayer die bis zu sechs Züge davor, wenn sie höchstens 15
   *       Schritte zurückliegen: je 1 + was + 8 × wie viele Schritte davor,
   *       in Stellen zu 256 – dort werden Züge, die innert 40 ms kommen, zu
   *       einem (live-spiel.js, zug). In der Hall of Fame ist b null.
   *   p   die Züge im Bahnhof bis dahin
   */
  function meldeZug(was) {
    if (state.phase === "zuschauen" || state.stumm) return;
    const T = state.S.tick;
    let b = 0;
    let stelle = 1;
    for (let i = 1; i <= ZUG_VORHER; i += 1) {
      const e = state.zugVerlauf[state.zugVerlauf.length - i];
      if (!e || T - e.tick > 15) break;
      b += (1 + e.was + 8 * (T - e.tick)) * stelle;
      stelle *= 256;
    }
    const ort = { a: T, b, c: state.zugNr * 8 + was };
    state.zugVerlauf.push({ tick: T, was });
    if (state.zugVerlauf.length > ZUG_VORHER) state.zugVerlauf.shift();
    state.zugNr += 1;
    aufnahme?.zug(state.punkte, { ...ort, b: 0 });
    const live = window.LernappLiveSpiel;
    if (shell?.live && live?.zug && live.gestartet?.()) live.zug(state.punkte, ort);
  }

  // Ein Tipp auf Weiche i – vom Finger, von der Taste oder vom Piloten.
  function stelle(i) {
    const S = state.S;
    if (!S || S.aus || state.phase !== "spiel") return;
    if (kern.tippe(S, i)) {
      state.tipps += 1;
      meldeZug(1 + i);
      ereignisse(S);
      S.ereignis = [];
    }
  }

  // ---------------------------------------------------------------------------
  // Der Pilot: Er stellt jede Weiche für den Zug, der als nächster darüber
  // fährt – sobald er weiss, welcher das ist. Für die Vorführung und die
  // Prüfskripte.
  // ---------------------------------------------------------------------------
  function pilot(S) {
    const tipps = [];
    for (let i = 0; i < 3; i += 1) {
      const w = S.w[i];
      if (!w.aktiv) continue;
      const n = kern.naechsterUeber(S, i);
      if (n && w.ziel !== n.stellung) tipps.push(i);
    }
    return tipps;
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function simSchritt() {
    const S = state.S;
    if (state.autopilot && state.phase === "spiel") for (const i of pilot(S)) stelle(i);
    kern.schritt(S);
    ereignisse(S);
  }

  // Die Runde folgt der echten Zeit seit dem Start (losMs) in festen
  // Schritten – so passen die Züge, die mit der echten Zeit aufgezeichnet
  // werden, zur Runde. Hängt ein Bild, holt sie höchstens AUFHOLEN_MAX
  // Schritte auf; der Rest fällt weg.
  function aufholen() {
    if (state.phase !== "spiel" || state.S.aus) return;
    let soll = Math.floor((performance.now() - state.losMs) / (1000 / HZ));
    if (soll - state.S.tick > AUFHOLEN_MAX) {
      state.losMs += (soll - state.S.tick - AUFHOLEN_MAX) * (1000 / HZ);
      soll = state.S.tick + AUFHOLEN_MAX;
    }
    while (state.S.tick < soll && !state.S.aus && state.phase === "spiel") simSchritt();
  }

  // Für die Prüfskripte und die Vorführung: die Runde um dt weiter, ohne Uhr.
  function takt(dt) {
    if (state.phase === "spiel" && !state.S.aus) {
      const soll = state.S.tick + Math.max(1, Math.round(dt * HZ));
      while (state.S.tick < soll && !state.S.aus && state.phase === "spiel") simSchritt();
      state.losMs = performance.now() - state.S.tick * (1000 / HZ);
    }
    nebenbei(dt);
  }

  // Wie weit das Bild die Züge zeigt: die Schritte der Runde – und nach dem
  // Ende ein kurzes Ausrollen.
  function bildTick() {
    const S = state.S;
    if (!S.aus) {
      if (state.phase === "spiel" && !state.autopilot) {
        const echt = (performance.now() - state.losMs) / (1000 / HZ);
        return S.tick + clamp(echt - S.tick, 0, 1);
      }
      return S.tick;
    }
    const n = clamp(state.zeit - state.endet, 0, 0.8);
    return S.endTick + HZ * (n - (n * n) / 1.6);
  }

  function nebenbei(dt) {
    state.stoss = Math.max(0, state.stoss - dt * 2.5);
    for (let i = state.funken.length - 1; i >= 0; i -= 1) {
      const f = state.funken[i];
      f.leben -= dt;
      if (f.leben <= 0) { state.funken.splice(i, 1); continue; }
      f.vx *= 1 - dt * 2;
      f.vy *= 1 - dt * 2;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
    }
    for (let i = state.dampf.length - 1; i >= 0; i -= 1) {
      const d = state.dampf[i];
      d.leben -= dt / d.dauer;
      if (d.leben <= 0) { state.dampf.splice(i, 1); continue; }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 1 - dt * 1.2;
      d.vy *= 1 - dt * 1.2;
    }
    state.welle = state.welle.filter((w) => state.zeit - w.seit < 0.6);
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    state.zeit += dt;
    if (state.phase === "spiel") aufholen();
    else if (state.phase === "zuschauen") zuschauenTakt();
    nebenbei(dt);
    dampfen(dt);
    // Das Rollen: lauter, je mehr Züge fahren.
    const fahren = state.S && !state.S.aus ? state.S.fahrt.filter((z) => z.draussen).length : 0;
    klFahrt?.laut(clamp(fahren * 0.22, 0, 0.75));
    klFahrt?.setze?.(clamp(0.4 + state.stufe * 0.15, 0, 1));
    zeichnen();
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  const Y_OBEN = -12;             // so viel vom Hügel über den Tunneln ist mindestens zu sehen
  const Y_UNTEN = 142;            // so weit sind die Bahnhofshallen zu sehen
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, s: 4, ox: 0, oy: 0, pw: 0, ph: 0 };
  let X = (x) => view.ox + x * view.s;
  let Y = (y) => view.oy + y * view.s;

  function buildPlatz() {
    const platz = shell.el("div", "wk-platz");
    feld = shell.el("div", "wk-feld");
    canvas = document.createElement("canvas");
    canvas.className = "wk-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");
    platz.append(feld);
    return platz;
  }

  let hinten = null;
  let vorn = null;
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    const pw = Math.round(cssW * dpr);
    const ph = Math.round(cssH * dpr);
    const sicher = parseFloat(getComputedStyle(host).getPropertyValue("--safe-bottom")) || 0;
    const oben = (frei + 4) * dpr;
    const unten = (4 + sicher * 0.5) * dpr;
    // Die Anlage füllt die Breite – im Querformat die Höhe, und daneben geht
    // die Landschaft weiter.
    view.s = Math.min(pw / 103, (ph - oben - unten) / (Y_UNTEN - Y_OBEN));
    view.ox = (pw - 100 * view.s) / 2;
    view.oy = ph - unten - Y_UNTEN * view.s;
    view.pw = pw;
    view.ph = ph;
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    X = (x) => view.ox + x * view.s;
    Y = (y) => view.oy + y * view.s;
    hinten = null;
    vorn = null;
  }

  // Welche Stelle der Anlage unter einem Punkt des Bildes liegt (CSS-Pixel).
  function anlageBei(cx, cy) {
    const r = canvas.getBoundingClientRect();
    const px = (cx - r.left) * view.dpr;
    const py = (cy - r.top) * view.dpr;
    return { x: (px - view.ox) / view.s, y: (py - view.oy) / view.s };
  }

  // Die Weiche, die einem Punkt am nächsten liegt (unter denen, die man
  // stellen kann): Getippt wird irgendwo.
  const ZONE = WEICHEN.map((w) => ({ x: (w.x + w.scheibe[0]) / 2, y: (w.y + w.scheibe[1]) / 2 }));
  function weicheBei(x, y) {
    const S = state.S;
    let best = -1, bestD = Infinity;
    for (let i = 0; i < 3; i += 1) {
      if (!S.w[i].aktiv) continue;
      const d = (x - ZONE[i].x) ** 2 + (y - ZONE[i].y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  // ---------------------------------------------------------------------------
  // Vorgemaltes: die Landschaft mit den Gleisen (hinten) und was darüber
  // liegt – der Hügel mit den Tunneln und die Dächer der Bahnhöfe (vorn).
  // Einmal je Bildgrösse gemalt, dann nur noch eins zu eins aufgelegt.
  // ---------------------------------------------------------------------------
  const hash01 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  function zufallsReihe(saat) { let a = saat >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }

  // Die Punkte einer Kante mit der Normalen – für Schotter, Schwellen, Schienen.
  const NORMALEN = {};
  for (const [id, k] of Object.entries(KANTEN)) {
    const nx = [], ny = [];
    for (let i = 0; i < k.px.length; i += 1) {
      const a = Math.max(0, i - 1), b = Math.min(k.px.length - 1, i + 1);
      const dx = k.px[b] - k.px[a], dy = k.py[b] - k.py[a];
      const l = Math.hypot(dx, dy) || 1;
      nx.push(-dy / l);
      ny.push(dx / l);
    }
    NORMALEN[id] = { nx, ny };
  }

  function kantenPfad(q, id, versatz = 0, bisY = 999) {
    const k = KANTEN[id], n = NORMALEN[id];
    q.beginPath();
    let erst = true;
    for (let i = 0; i < k.px.length; i += 1) {
      if (k.py[i] > bisY && i > 0) break;
      const x = X(k.px[i] + n.nx[i] * versatz), y = Y(k.py[i] + n.ny[i] * versatz);
      if (erst) { q.moveTo(x, y); erst = false; } else q.lineTo(x, y);
    }
  }

  // Die Ränder der Gleise: Bäume und Häuser halten Abstand.
  const GLEIS_PUNKTE = [];
  for (const k of Object.values(KANTEN)) for (let i = 0; i < k.px.length; i += 2) GLEIS_PUNKTE.push([k.px[i], k.py[i]]);
  const abstandGleis = (x, y) => { let m = Infinity; for (const [a, b] of GLEIS_PUNKTE) m = Math.min(m, (a - x) ** 2 + (b - y) ** 2); return Math.sqrt(m); };

  const LAMPEN = [[58, 34], [31, 90], [69, 90], [50, 74], [4, 66], [96, 62], [50, 108], [20, 40], [-36, 96], [136, 92], [-44, 58], [146, 70]];
  const TEICH = { x: 9, y: 50, rx: 9, ry: 6.5 };
  const HAEUSER = [
    [44, 88, 7, 5, 0.2], [56, 94, 6, 5, -0.15], [48, 100, 5, 4, 0.05], [96, 92, 6, 4.5, 0.4], [4, 96, 6, 5, -0.3],
    [-14, 70, 8, 6, 0.1], [114, 40, 7, 6, -0.2], [-12, 20, 6, 5, 0.3], [112, 110, 8, 6, 0.15],
    // Im Querformat: das Dorf links und rechts der Anlage.
    [-34, 104, 9, 6, -0.05], [-46, 92, 7, 5, 0.25], [-30, 50, 8, 6, -0.3], [-60, 66, 7, 5, 0.1], [-52, 118, 8, 6, 0.2],
    [134, 100, 9, 6, 0.1], [146, 84, 7, 5, -0.2], [130, 62, 8, 6, 0.3], [160, 48, 7, 5, -0.1], [152, 120, 8, 6, -0.25],
  ];

  function hintergrundMalen() {
    const c = document.createElement("canvas");
    c.width = view.pw;
    c.height = view.ph;
    const q = c.getContext("2d");
    const s = view.s;
    const zr = zufallsReihe(4711);
    // Der Grund: Gras bei Nacht, mit Flecken heller und dunkler.
    q.fillStyle = "#0b1611";
    q.fillRect(0, 0, view.pw, view.ph);
    for (let i = 0; i < 70; i += 1) {
      const x = X(-260 + zr() * 620), y = Y(-40 + zr() * 210), r = (14 + zr() * 30) * s;
      const gr = q.createRadialGradient(x, y, 0, x, y, r);
      const hell = zr() < 0.5;
      gr.addColorStop(0, hell ? "rgba(40,64,44,0.35)" : "rgba(4,10,8,0.4)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      q.fillStyle = gr;
      q.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Grashalme.
    const halme = Math.min(9000, Math.round(view.pw * view.ph / 260));
    for (let i = 0; i < halme; i += 1) {
      const x = zr() * view.pw, y = zr() * view.ph;
      const t = zr();
      q.fillStyle = t < 0.5 ? "rgba(52,84,58,0.35)" : t < 0.85 ? "rgba(20,36,26,0.5)" : "rgba(90,120,96,0.25)";
      q.fillRect(x, y, Math.max(1, s * 0.25), Math.max(1, s * 0.5));
    }
    // Ein Weg zwischen den Bahnhöfen und den Häusern.
    q.strokeStyle = "rgba(70,62,50,0.55)";
    q.lineWidth = 2.4 * s;
    q.lineCap = "round";
    q.beginPath();
    q.moveTo(X(-40), Y(108));
    q.bezierCurveTo(X(10), Y(104), X(30), Y(110), X(50), Y(104));
    q.bezierCurveTo(X(70), Y(98), X(90), Y(108), X(140), Y(104));
    q.stroke();
    // Der Teich mit dem Mond darin.
    {
      const { x, y, rx, ry } = TEICH;
      q.save();
      q.translate(X(x), Y(y));
      q.scale(1, ry / rx);
      const gr = q.createRadialGradient(-rx * 0.3 * s, -rx * 0.3 * s, 0, 0, 0, rx * s);
      gr.addColorStop(0, "#1d3550");
      gr.addColorStop(0.7, "#0e1d30");
      gr.addColorStop(1, "#08121c");
      q.fillStyle = gr;
      q.beginPath();
      q.arc(0, 0, rx * s, 0, TAU);
      q.fill();
      q.strokeStyle = "rgba(120,150,110,0.35)";
      q.lineWidth = 0.8 * s;
      q.stroke();
      q.restore();
      const mx = X(x + 2.5), my = Y(y - 1.5);
      const mond = q.createRadialGradient(mx, my, 0, mx, my, 3.2 * s);
      mond.addColorStop(0, "rgba(230,240,255,0.85)");
      mond.addColorStop(0.25, "rgba(200,220,255,0.35)");
      mond.addColorStop(1, "rgba(200,220,255,0)");
      q.fillStyle = mond;
      q.fillRect(mx - 3.2 * s, my - 3.2 * s, 6.4 * s, 6.4 * s);
    }
    // Häuser mit erleuchteten Fenstern.
    for (const [hx, hy, hw, hh, dreh] of HAEUSER) {
      q.save();
      q.translate(X(hx), Y(hy));
      q.rotate(dreh);
      q.fillStyle = "rgba(0,0,0,0.45)";
      q.fillRect((-hw / 2 + 0.8) * s, (-hh / 2 + 1) * s, hw * s, hh * s);
      q.fillStyle = "#3a2a26";
      q.fillRect((-hw / 2) * s, (-hh / 2) * s, hw * s, hh * s);
      q.fillStyle = "#4e3832";
      q.fillRect((-hw / 2) * s, (-hh / 2) * s, hw * s, (hh / 2) * s);
      q.strokeStyle = "rgba(0,0,0,0.5)";
      q.lineWidth = 0.3 * s;
      q.beginPath();
      q.moveTo((-hw / 2) * s, 0);
      q.lineTo((hw / 2) * s, 0);
      q.stroke();
      // Das Licht, das aus den Fenstern auf den Boden fällt.
      q.globalCompositeOperation = "lighter";
      for (let f = 0; f < 2; f += 1) {
        const fx = (-hw / 4 + f * hw / 2) * s, fy = (hh / 2 + 1.2) * s;
        const gr = q.createRadialGradient(fx, fy, 0, fx, fy, 3.2 * s);
        gr.addColorStop(0, "rgba(255,190,110,0.28)");
        gr.addColorStop(1, "rgba(255,190,110,0)");
        q.fillStyle = gr;
        q.fillRect(fx - 3.2 * s, fy - 3.2 * s, 6.4 * s, 6.4 * s);
      }
      q.globalCompositeOperation = "source-over";
      q.restore();
    }
    // Die Gleise: Schotter, Schwellen, Schienen.
    const ids = Object.keys(KANTEN);
    q.lineCap = "round";
    q.lineJoin = "round";
    for (const id of ids) {
      kantenPfad(q, id);
      q.strokeStyle = "rgba(0,0,0,0.45)";
      q.lineWidth = 6.4 * s;
      q.stroke();
    }
    for (const id of ids) {
      kantenPfad(q, id);
      q.strokeStyle = "#3b3631";
      q.lineWidth = 5 * s;
      q.stroke();
      kantenPfad(q, id);
      q.strokeStyle = "#4a443d";
      q.lineWidth = 3.6 * s;
      q.stroke();
    }
    // Schotterkörner.
    for (const id of ids) {
      const k = KANTEN[id], n = NORMALEN[id];
      for (let i = 0; i < k.px.length; i += 1) {
        for (let j = 0; j < 3; j += 1) {
          const o = (zr() - 0.5) * 4.6;
          q.fillStyle = zr() < 0.5 ? "rgba(120,110,98,0.35)" : "rgba(20,18,16,0.4)";
          q.fillRect(X(k.px[i] + n.nx[i] * o) - s * 0.2, Y(k.py[i] + n.ny[i] * o) - s * 0.2, s * 0.4, s * 0.4);
        }
      }
    }
    for (const id of ids) {
      const k = KANTEN[id], n = NORMALEN[id];
      let naechste = 0.8;
      for (let i = 1; i < k.px.length; i += 1) {
        if (k.cum[i] < naechste) continue;
        naechste += 1.7;
        const cx = k.px[i], cy = k.py[i], ax = n.nx[i], ay = n.ny[i];
        const tx = -ay, ty = ax;
        q.fillStyle = "#2b1f17";
        q.beginPath();
        q.moveTo(X(cx + ax * 2.3 + tx * 0.4), Y(cy + ay * 2.3 + ty * 0.4));
        q.lineTo(X(cx - ax * 2.3 + tx * 0.4), Y(cy - ay * 2.3 + ty * 0.4));
        q.lineTo(X(cx - ax * 2.3 - tx * 0.4), Y(cy - ay * 2.3 - ty * 0.4));
        q.lineTo(X(cx + ax * 2.3 - tx * 0.4), Y(cy + ay * 2.3 - ty * 0.4));
        q.closePath();
        q.fill();
      }
    }
    for (const id of ids) {
      for (const seite of [-1.05, 1.05]) {
        kantenPfad(q, id, seite);
        q.strokeStyle = "#5d636b";
        q.lineWidth = 0.55 * s;
        q.stroke();
        kantenPfad(q, id, seite - 0.12);
        q.strokeStyle = "rgba(200,210,225,0.55)";
        q.lineWidth = 0.18 * s;
        q.stroke();
      }
    }
    // Bäume: Kronen mit Mondlicht von links oben – nie auf den Gleisen.
    const baeume = [];
    for (let i = 0; i < 800 && baeume.length < 200; i += 1) {
      const x = -260 + zr() * 620, y = -30 + zr() * 200;
      if (abstandGleis(x, y) < 8) continue;
      if (Math.hypot((x - TEICH.x) / (TEICH.rx + 3), (y - TEICH.y) / (TEICH.ry + 3)) < 1) continue;
      if (y > 110 && x > -4 && x < 104) continue;
      if (HAEUSER.some(([hx, hy, hw]) => Math.hypot(x - hx, y - hy) < hw + 3)) continue;
      baeume.push([x, y, 2.6 + zr() * 3.2]);
    }
    baeume.sort((a, b) => a[1] - b[1]);
    for (const [x, y, r] of baeume) {
      q.fillStyle = "rgba(0,0,0,0.4)";
      q.beginPath();
      q.arc(X(x + r * 0.35), Y(y + r * 0.45), r * s, 0, TAU);
      q.fill();
      const gr = q.createRadialGradient(X(x - r * 0.35), Y(y - r * 0.4), r * 0.1 * s, X(x), Y(y), r * s);
      gr.addColorStop(0, "#2f5a3e");
      gr.addColorStop(0.6, "#173323");
      gr.addColorStop(1, "#0b1c13");
      q.fillStyle = gr;
      q.beginPath();
      q.arc(X(x), Y(y), r * s, 0, TAU);
      q.fill();
    }
    // Laternen: ein warmer Lichtkreis auf Gras und Schotter.
    q.globalCompositeOperation = "lighter";
    for (const [lx, ly] of LAMPEN) {
      const r = 13 * s;
      const gr = q.createRadialGradient(X(lx), Y(ly), 0, X(lx), Y(ly), r);
      gr.addColorStop(0, "rgba(255,196,120,0.34)");
      gr.addColorStop(0.4, "rgba(255,170,90,0.12)");
      gr.addColorStop(1, "rgba(255,170,90,0)");
      q.fillStyle = gr;
      q.fillRect(X(lx) - r, Y(ly) - r, r * 2, r * 2);
    }
    q.globalCompositeOperation = "source-over";
    for (const [lx, ly] of LAMPEN) {
      q.fillStyle = "#1a1612";
      q.beginPath();
      q.arc(X(lx), Y(ly), 0.9 * s, 0, TAU);
      q.fill();
      q.fillStyle = "#ffe2b0";
      q.beginPath();
      q.arc(X(lx), Y(ly), 0.45 * s, 0, TAU);
      q.fill();
    }
    // Ein kühler Schleier vom Mond, zum Rand hin dunkler.
    const vig = q.createRadialGradient(X(50), Y(70), 20 * s, X(50), Y(70), Math.max(view.pw, view.ph) * 0.75);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(0,4,10,0.55)");
    q.fillStyle = vig;
    q.fillRect(0, 0, view.pw, view.ph);
    return c;
  }

  // Der Hügel mit den beiden Tunneln und die Dächer der Bahnhöfe.
  const PORTALE = [50, 88];
  function vordergrundMalen() {
    const c = document.createElement("canvas");
    c.width = view.pw;
    c.height = view.ph;
    const q = c.getContext("2d");
    const s = view.s;
    const zr = zufallsReihe(815);
    // Der Hügel: Fels und Wald, unten die Stützmauer mit den Portalen.
    const kante = (x) => 8.2 + Math.sin(x * 0.21) * 1.4 + Math.sin(x * 0.53 + 1) * 0.8;
    // So breit wie das Bild – im Querformat geht der Hügel links und rechts weiter.
    const links = Math.floor(-view.ox / s) - 6, rechts = Math.ceil((view.pw - view.ox) / s) + 6;
    q.beginPath();
    q.moveTo(X(links), Y(-300));
    for (let x = links; x <= rechts; x += 2) {
      let y = kante(x);
      for (const p of PORTALE) y = Math.max(y, lerp(y, 11.2, clamp(1 - Math.abs(x - p) / 9, 0, 1)));
      q.lineTo(X(x), Y(y));
    }
    q.lineTo(X(rechts), Y(-300));
    q.closePath();
    const gr = q.createLinearGradient(0, Y(-30), 0, Y(12));
    gr.addColorStop(0, "#0d1a12");
    gr.addColorStop(0.75, "#1b2a1f");
    gr.addColorStop(1, "#2c3328");
    q.fillStyle = gr;
    q.fill();
    q.save();
    q.clip();
    // Wald auf dem Hügel.
    for (let i = 0; i < 380; i += 1) {
      const x = -260 + zr() * 620, y = -60 + zr() * 66, r = 2.4 + zr() * 3;
      if (x < links - 6 || x > rechts + 6 || Y(y) < -r * s) continue;
      const gr2 = q.createRadialGradient(X(x - r * 0.3), Y(y - r * 0.3), 0, X(x), Y(y), r * s);
      gr2.addColorStop(0, "#284a33");
      gr2.addColorStop(1, "#0a170f");
      q.fillStyle = gr2;
      q.beginPath();
      q.arc(X(x), Y(y), r * s, 0, TAU);
      q.fill();
    }
    // Fels über der Mauer.
    for (let i = 0; i < 160; i += 1) {
      const x = -260 + zr() * 620, y = 2 + zr() * 8;
      q.fillStyle = zr() < 0.5 ? "rgba(90,92,84,0.5)" : "rgba(30,32,30,0.6)";
      q.beginPath();
      q.ellipse(X(x), Y(y), (0.8 + zr() * 1.6) * s, (0.5 + zr() * 0.9) * s, zr() * 3, 0, TAU);
      q.fill();
    }
    q.restore();
    // Die Mauer und die Portale aus Stein.
    for (const p of PORTALE) {
      q.fillStyle = "#4b4a45";
      q.beginPath();
      q.moveTo(X(p - 8), Y(11.6));
      q.lineTo(X(p + 8), Y(11.6));
      q.lineTo(X(p + 8), Y(8.6));
      q.lineTo(X(p - 8), Y(8.6));
      q.closePath();
      q.fill();
      q.fillStyle = "#5f5d57";
      q.fillRect(X(p - 8), Y(8.6), 16 * s, 0.8 * s);
      // Der Bogen über dem Gleis, darunter das Dunkel des Tunnels.
      q.fillStyle = "#050404";
      q.beginPath();
      q.moveTo(X(p - 4), Y(11.7));
      q.lineTo(X(p - 4), Y(10.2));
      q.quadraticCurveTo(X(p), Y(7.4), X(p + 4), Y(10.2));
      q.lineTo(X(p + 4), Y(11.7));
      q.closePath();
      q.fill();
      q.strokeStyle = "#77746b";
      q.lineWidth = 0.7 * s;
      q.beginPath();
      q.moveTo(X(p - 4.6), Y(11.7));
      q.lineTo(X(p - 4.6), Y(10.1));
      q.quadraticCurveTo(X(p), Y(6.8), X(p + 4.6), Y(10.1));
      q.lineTo(X(p + 4.6), Y(11.7));
      q.stroke();
    }
    // Die Bahnhöfe: eine Halle über jedem Gleis, das Glas im First
    // erleuchtet, vorn ein Band in der Farbe des Bahnhofs.
    for (let i = 0; i < 4; i += 1) {
      const bx = BAHNHOF_X[i];
      const f = FARBE[i];
      q.fillStyle = "rgba(0,0,0,0.5)";
      q.fillRect(X(bx - 10.4 + 0.8), Y(114 + 1), 20.8 * s, 60 * s);
      // Die Bahnsteige vor der Halle, links und rechts des Gleises.
      q.fillStyle = "#4a4640";
      q.fillRect(X(bx - 9.8), Y(111.5), 6.2 * s, 4 * s);
      q.fillRect(X(bx + 3.6), Y(111.5), 6.2 * s, 4 * s);
      q.fillStyle = "rgba(255,240,200,0.35)";
      q.fillRect(X(bx - 3.9), Y(111.5), 0.3 * s, 4 * s);
      q.fillRect(X(bx + 3.6), Y(111.5), 0.3 * s, 4 * s);
      // Das Dach: zwei Flächen mit dem First in der Mitte.
      const dachL = q.createLinearGradient(X(bx - 10), 0, X(bx), 0);
      dachL.addColorStop(0, "#262b33");
      dachL.addColorStop(1, "#3e4754");
      q.fillStyle = dachL;
      q.fillRect(X(bx - 10), Y(115), 10 * s, 60 * s);
      const dachR = q.createLinearGradient(X(bx), 0, X(bx + 10), 0);
      dachR.addColorStop(0, "#313844");
      dachR.addColorStop(1, "#1b1f26");
      q.fillStyle = dachR;
      q.fillRect(X(bx), Y(115), 10 * s, 60 * s);
      q.strokeStyle = "rgba(0,0,0,0.3)";
      q.lineWidth = 0.2 * s;
      for (let y = 117; y < 175; y += 1.8) {
        q.beginPath();
        q.moveTo(X(bx - 10), Y(y));
        q.lineTo(X(bx - 3), Y(y));
        q.moveTo(X(bx + 3), Y(y));
        q.lineTo(X(bx + 10), Y(y));
        q.stroke();
      }
      // Das Glas im First: warmes Licht aus der Halle.
      const glas = q.createLinearGradient(X(bx - 3), 0, X(bx + 3), 0);
      glas.addColorStop(0, "rgba(255,200,120,0.25)");
      glas.addColorStop(0.5, "rgba(255,226,170,0.85)");
      glas.addColorStop(1, "rgba(255,200,120,0.25)");
      q.fillStyle = glas;
      q.fillRect(X(bx - 3), Y(116.4), 6 * s, 60 * s);
      q.strokeStyle = "rgba(40,34,26,0.7)";
      q.lineWidth = 0.25 * s;
      for (let y = 117.6; y < 175; y += 2.4) {
        q.beginPath();
        q.moveTo(X(bx - 3), Y(y));
        q.lineTo(X(bx + 3), Y(y));
        q.stroke();
      }
      q.fillStyle = "#4f5a68";
      q.fillRect(X(bx - 0.2), Y(116.4), 0.4 * s, 60 * s);
      q.globalCompositeOperation = "lighter";
      const schein = q.createRadialGradient(X(bx), Y(122), 0, X(bx), Y(122), 14 * s);
      schein.addColorStop(0, "rgba(255,200,120,0.22)");
      schein.addColorStop(1, "rgba(255,200,120,0)");
      q.fillStyle = schein;
      q.fillRect(X(bx - 14), Y(108), 28 * s, 28 * s);
      q.globalCompositeOperation = "source-over";
      // Vorn das Band in der Farbe des Bahnhofs.
      q.fillStyle = "#14161b";
      q.fillRect(X(bx - 10.3), Y(114.1), 20.6 * s, 2.3 * s);
      q.fillStyle = f.tief;
      q.fillRect(X(bx - 10.3), Y(114.5), 20.6 * s, 1.5 * s);
      // Die Lampen am Bahnsteig.
      for (const lx of [bx - 8, bx + 8]) {
        q.globalCompositeOperation = "lighter";
        const gr2 = q.createRadialGradient(X(lx), Y(112.6), 0, X(lx), Y(112.6), 5 * s);
        gr2.addColorStop(0, "rgba(255,220,160,0.5)");
        gr2.addColorStop(1, "rgba(255,220,160,0)");
        q.fillStyle = gr2;
        q.fillRect(X(lx - 5), Y(107.6), 10 * s, 10 * s);
        q.globalCompositeOperation = "source-over";
        q.fillStyle = "#fff1d0";
        q.beginPath();
        q.arc(X(lx), Y(112.6), 0.45 * s, 0, TAU);
        q.fill();
      }
    }
    return c;
  }

  // Leuchtende Flecken: einmal je Farbe gemalt.
  const scheine = new Map();
  function scheinBild(rgb) {
    let c = scheine.get(rgb);
    if (c) return c;
    c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const q = c.getContext("2d");
    const gr = q.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${rgb},1)`);
    gr.addColorStop(0.35, `rgba(${rgb},0.35)`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    q.fillStyle = gr;
    q.fillRect(0, 0, 64, 64);
    scheine.set(rgb, c);
    return c;
  }

  // Der Lichtkegel der Lok: nach vorn, weich.
  let kegel = null;
  function kegelBild() {
    if (kegel) return kegel;
    kegel = document.createElement("canvas");
    kegel.width = 128;
    kegel.height = 64;
    const q = kegel.getContext("2d");
    const gr = q.createRadialGradient(0, 32, 0, 0, 32, 128);
    gr.addColorStop(0, "rgba(255,238,200,0.75)");
    gr.addColorStop(0.5, "rgba(255,228,180,0.18)");
    gr.addColorStop(1, "rgba(255,228,180,0)");
    q.fillStyle = gr;
    q.beginPath();
    q.moveTo(0, 26);
    q.lineTo(128, 0);
    q.lineTo(128, 64);
    q.lineTo(0, 38);
    q.closePath();
    q.fill();
    return kegel;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen – alles in Bildpunkten der Leinwand
  // ---------------------------------------------------------------------------
  function licht(x, y, r, rgb, a) {
    if (a <= 0.003) return;
    const px = r * view.s;
    g.globalAlpha = clamp(a, 0, 1);
    g.drawImage(scheinBild(rgb), X(x) - px, Y(y) - px, px * 2, px * 2);
    g.globalAlpha = 1;
  }

  function zeichenPfad(art, x, y, r) {
    g.beginPath();
    if (art === "kreis") g.arc(x, y, r, 0, TAU);
    else if (art === "dreieck") { g.moveTo(x, y - r * 1.05); g.lineTo(x + r * 0.95, y + r * 0.7); g.lineTo(x - r * 0.95, y + r * 0.7); g.closePath(); }
    else if (art === "quadrat") g.rect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6);
    else { g.moveTo(x, y - r * 1.1); g.lineTo(x + r * 0.85, y); g.lineTo(x, y + r * 1.1); g.lineTo(x - r * 0.85, y); g.closePath(); }
  }

  // Wo ein Zug sein Stück d hat – auch hinter der letzten gestellten Weiche
  // (beim Ausrollen nach dem Ende): dann so, wie die Zungen liegen.
  function stelleAuf(z, d) {
    const S = state.S;
    let L = 0;
    let id = z.kanten[0];
    for (let i = 1; ; i += 1) {
      const k = KANTEN[id];
      const nach = NACH[id];
      if (d < L + k.len || nach.ende !== undefined) return kern.punktAuf(id, d - L);
      L += k.len;
      if (i < z.kanten.length) id = z.kanten[i];
      else id = nach.weiche !== undefined ? WEICHEN[nach.weiche].aus[S.w[nach.weiche].lage] : nach.weiter;
    }
  }

  // Ein Fahrzeug: von seinem Kopf (vorn) bis zum Ende (hinten).
  function fahrzeug(z, dVorn, dHinten, lok, glanz) {
    const a = stelleAuf(z, dVorn);
    const b = stelleAuf(z, dHinten);
    if (a.y < K.PORTAL_Y - 1.5 && b.y < K.PORTAL_Y - 1.5) return null;
    const dx = a.x - b.x, dy = a.y - b.y;
    const l = Math.hypot(dx, dy) || 1;
    const w = Math.atan2(dy, dx);
    const f = FARBE[z.ziel];
    const s = view.s;
    g.save();
    g.translate(X((a.x + b.x) / 2), Y((a.y + b.y) / 2));
    g.rotate(w);
    const L2 = (l / 2) * s, B2 = (z.schnell ? 1.75 : 1.85) * s;
    // Schatten.
    g.fillStyle = "rgba(0,0,0,0.45)";
    g.fillRect(-L2 + 0.5 * s, -B2 + 0.7 * s, L2 * 2, B2 * 2);
    if (lok) {
      g.fillStyle = z.schnell ? "#dfe4ea" : f.tief;
      rundRechteck(-L2, -B2, L2 * 2, B2 * 2, (z.schnell ? 1.6 : 0.8) * s);
      g.fill();
      g.fillStyle = z.schnell ? f.hell : f.hell;
      if (z.schnell) {
        g.fillRect(-L2, -B2 * 0.32, L2 * 2, B2 * 0.64);
      } else {
        rundRechteck(-L2 + 0.6 * s, -B2 + 0.45 * s, L2 * 2 - 1.2 * s, B2 * 2 - 0.9 * s, 0.6 * s);
        g.fill();
        // Der Kessel mit dem Schlot vorn.
        g.fillStyle = "#1d1a18";
        g.beginPath();
        g.arc(L2 - 1.6 * s, 0, 0.75 * s, 0, TAU);
        g.fill();
      }
      // Das Zeichen auf dem Dach.
      g.fillStyle = z.schnell ? f.tief : "rgba(255,255,255,0.92)";
      zeichenPfad(f.zeichen, -L2 * 0.25, 0, 1.05 * s);
      g.fill();
      // Die Lampe vorn.
      g.fillStyle = "#fff6dc";
      g.beginPath();
      g.arc(L2 - 0.15 * s, 0, 0.45 * s, 0, TAU);
      g.fill();
    } else {
      // Die Wagen in der Farbe ihres Bahnhofs (die Schnellzüge silbern mit
      // farbigem Band).
      g.fillStyle = z.schnell ? "#c9cfd6" : f.tief;
      rundRechteck(-L2, -B2, L2 * 2, B2 * 2, 0.6 * s);
      g.fill();
      g.fillStyle = z.schnell ? f.hell : "rgba(0,0,0,0.35)";
      g.fillRect(-L2 + 0.5 * s, -B2, L2 * 2 - 1 * s, z.schnell ? 0.55 * s : 0.5 * s);
      g.fillRect(-L2 + 0.5 * s, B2 - (z.schnell ? 0.55 : 0.5) * s, L2 * 2 - 1 * s, z.schnell ? 0.55 * s : 0.5 * s);
      // Das Oberlicht: warm erleuchtet.
      g.fillStyle = `rgba(255,214,140,${0.55 + 0.25 * glanz})`;
      g.fillRect(-L2 + 1 * s, -0.4 * s, L2 * 2 - 2 * s, 0.8 * s);
    }
    g.restore();
    return { a, b, w };
  }

  function rundRechteck(x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  // Dampf aus dem Schlot jeder Dampflok, die fährt.
  function dampfen(dt) {
    const S = state.S;
    if (!S || ruhig() || state.phase === "bereit") return;
    const t = bildTick();
    for (const z of S.fahrt) {
      if (z.schnell || !z.draussen) continue;
      const d = (t - z.tick0) * z.vt;
      if (Math.random() > dt * 9) continue;
      const p = stelleAuf(z, d - 1.6);
      const q = stelleAuf(z, d - 3);
      if (p.y > K.DACH - 4) continue;
      const vx = (p.x - q.x) * 2, vy = (p.y - q.y) * 2;
      state.dampf.push({ x: p.x, y: p.y, vx: -vx * 0.4 + (Math.random() - 0.5) * 3, vy: -vy * 0.4 + (Math.random() - 0.5) * 3, r: 1 + Math.random() * 0.8, leben: 1, dauer: 1.1 + Math.random() * 0.6 });
    }
    if (state.dampf.length > 70) state.dampf.splice(0, state.dampf.length - 70);
  }

  // Die Lage einer Weiche als Richtung: vom Knoten bis ans Ende des Bogens –
  // quer verstärkt, damit links und rechts auf einen Blick verschieden sind.
  function richtung(i, stellung) {
    const w = WEICHEN[i];
    const p = kern.punktAuf(w.aus[stellung], 26);
    return { x: (p.x - w.x) * 1.6, y: p.y - w.y };
  }

  function zeichneWeichen() {
    const S = state.S;
    const s = view.s;
    for (let i = 0; i < 3; i += 1) {
      const W = WEICHEN[i];
      const w = S.w[i];
      if (!w.aktiv) {
        // Noch zugesperrt: eine Klammer über der Zunge.
        g.fillStyle = "#6b5a2a";
        g.fillRect(X(W.x - 2.2), Y(W.y + 1.2), 4.4 * s, 1.1 * s);
        continue;
      }
      // Die Fahrstrasse, wie die Zunge liegt: ein Stück leuchtet.
      const umlegen = clamp((state.zeit - state.zungeSeit[i]) / 0.12, 0, 1);
      g.globalCompositeOperation = "lighter";
      g.lineCap = "round";
      const id = W.aus[w.lage];
      const k = KANTEN[id];
      g.beginPath();
      let erst = true;
      for (let j = 0; j < k.px.length && k.cum[j] <= 13; j += 1) {
        if (erst) { g.moveTo(X(k.px[j]), Y(k.py[j])); erst = false; } else g.lineTo(X(k.px[j]), Y(k.py[j]));
      }
      g.strokeStyle = `rgba(255,232,170,${0.16 + 0.22 * umlegen})`;
      g.lineWidth = 2.6 * s;
      g.stroke();
      g.globalCompositeOperation = "source-over";
      // Die Zunge selbst.
      const ziel = kern.punktAuf(id, 4.5);
      const alt = kern.punktAuf(W.aus[1 - w.lage], 4.5);
      const zx = lerp(alt.x, ziel.x, umlegen), zy = lerp(alt.y, ziel.y, umlegen);
      g.strokeStyle = "#e9edf2";
      g.lineWidth = 0.6 * s;
      g.beginPath();
      g.moveTo(X(W.x), Y(W.y - 0.5));
      g.lineTo(X(zx), Y(zy));
      g.stroke();
    }
  }

  // Die Stellscheiben: Der Pfeil zeigt, wie gestellt ist – blinkt er orange,
  // wartet die Zunge noch, bis der Zug darüber ist.
  function zeichneScheiben() {
    const S = state.S;
    const s = view.s;
    for (let i = 0; i < 3; i += 1) {
      const W = WEICHEN[i];
      const w = S.w[i];
      const [sx, sy] = W.scheibe;
      const r = 4.3;
      // Das Gestänge zur Weiche.
      g.strokeStyle = "rgba(150,140,120,0.5)";
      g.lineWidth = 0.35 * s;
      g.beginPath();
      g.moveTo(X(sx), Y(sy));
      g.lineTo(X(W.x), Y(W.y + 1));
      g.stroke();
      g.fillStyle = "rgba(0,0,0,0.5)";
      g.beginPath();
      g.arc(X(sx + 0.5), Y(sy + 0.7), r * s, 0, TAU);
      g.fill();
      g.fillStyle = w.aktiv ? "#17191d" : "#121315";
      g.beginPath();
      g.arc(X(sx), Y(sy), r * s, 0, TAU);
      g.fill();
      g.strokeStyle = w.aktiv ? "#b89650" : "#4c4535";
      g.lineWidth = 0.55 * s;
      g.stroke();
      if (!w.aktiv) continue;
      const wartet = w.lage !== w.ziel;
      const blink = wartet ? 0.5 + 0.5 * Math.sin(state.zeit * 18) : 1;
      const rgb = wartet ? "255,170,60" : "160,255,190";
      licht(sx, sy, r * 1.6, rgb, 0.22 * blink);
      // Der Pfeil.
      const d = richtung(i, w.ziel);
      const wi = Math.atan2(d.y, d.x);
      g.save();
      g.translate(X(sx), Y(sy));
      g.rotate(wi);
      g.fillStyle = `rgba(${rgb},${0.55 + 0.45 * blink})`;
      g.beginPath();
      g.moveTo(2.9 * s, 0);
      g.lineTo(0.2 * s, -2 * s);
      g.lineTo(0.2 * s, -0.75 * s);
      g.lineTo(-2.4 * s, -0.75 * s);
      g.lineTo(-2.4 * s, 0.75 * s);
      g.lineTo(0.2 * s, 0.75 * s);
      g.lineTo(0.2 * s, 2 * s);
      g.closePath();
      g.fill();
      g.restore();
      // Steht ein Zug darauf: ein rotes Lämpchen.
      if (w.gesperrt && !S.aus) {
        g.fillStyle = "#ff3b2f";
        g.beginPath();
        g.arc(X(sx + r * 0.72), Y(sy - r * 0.72), 0.75 * s, 0, TAU);
        g.fill();
        licht(sx + r * 0.72, sy - r * 0.72, 2.2, "255,60,40", 0.5);
      }
    }
    // Die Ringe der Tipps.
    for (const t of state.welle) {
      const k = (state.zeit - t.seit) / 0.6;
      const [sx, sy] = WEICHEN[t.weiche].scheibe;
      g.strokeStyle = `rgba(255,240,200,${0.55 * (1 - k)})`;
      g.lineWidth = 0.5 * s;
      g.beginPath();
      g.arc(X(sx), Y(sy), (4.6 + k * 5) * s, 0, TAU);
      g.stroke();
    }
  }

  // Über jedem Tunnel: welche Züge darin sind, der vorderste gross.
  function zeichneAnsagen(t) {
    const S = state.S;
    const s = view.s;
    for (let tunnel = 0; tunnel < 2; tunnel += 1) {
      const px = PORTALE[tunnel];
      const offen = tunnel === 0 || S.tunnelB;
      // Im Tunnel – und wer in der nächsten Sekunde einfährt (der Fahrplan
      // steht schon).
      const drin = S.fahrt.filter((z) => z.tunnel === tunnel && (t - z.tick0) * z.vt < kern.PORTAL_S[tunnel]);
      if (!S.aus) {
        for (let k = S.naechster; k < S.naechster + 3; k += 1) {
          const z = kern.zugNr(S.F, k);
          if (z.tunnel === tunnel && z.tick0 - t < HZ * 1) drin.push(z);
        }
      }
      drin.sort((a, b) => a.tick0 - b.tick0);
      // Die Tafel.
      g.fillStyle = "rgba(0,0,0,0.55)";
      rundRechteck(X(px - 5.2), Y(-1.2), 10.4 * s, 6.6 * s, 1.2 * s);
      g.fill();
      g.fillStyle = "#16181c";
      rundRechteck(X(px - 5.4), Y(-1.6), 10.4 * s, 6.6 * s, 1.2 * s);
      g.fill();
      g.strokeStyle = offen ? "#8a7442" : "#3c362a";
      g.lineWidth = 0.4 * s;
      g.stroke();
      if (!offen) continue;
      const erster = drin[0], zweiter = drin[1];
      if (erster) {
        const f = FARBE[erster.ziel];
        const neu = clamp((state.zeit - state.ansageSeit[tunnel]) / 0.35, 0, 1);
        const puls = 0.75 + 0.25 * Math.sin(state.zeit * 9);
        licht(px - 1.6, 1.7, 5.5, f.rgb, 0.5 * puls + 0.3 * (1 - neu));
        g.fillStyle = f.hell;
        zeichenPfad(f.zeichen, X(px - 1.6), Y(1.7), 2 * s);
        g.fill();
        if (erster.schnell) {
          g.strokeStyle = "#ffffff";
          g.lineWidth = 0.4 * s;
          zeichenPfad(f.zeichen, X(px - 1.6), Y(1.7), 2.6 * s);
          g.stroke();
        }
      }
      if (zweiter) {
        const f = FARBE[zweiter.ziel];
        g.globalAlpha = 0.8;
        g.fillStyle = f.hell;
        zeichenPfad(f.zeichen, X(px + 3), Y(1.7), 1.1 * s);
        g.fill();
        g.globalAlpha = 1;
      }
    }
    // Das Tor des zweiten Tunnels: zu, bis er aufgeht.
    const auf = S.tunnelB ? clamp((state.zeit - state.torSeit) / 0.8, 0, 1) : 0;
    if (auf < 1) {
      const px = PORTALE[1];
      g.fillStyle = "#3a2716";
      const breit = 3.9 * (1 - auf);
      g.fillRect(X(px - 4), Y(9.8), breit * s, 2 * s);
      g.fillRect(X(px + 4 - breit), Y(9.8), breit * s, 2 * s);
      g.strokeStyle = "rgba(0,0,0,0.5)";
      g.lineWidth = 0.25 * s;
      g.strokeRect(X(px - 4), Y(9.8), breit * s, 2 * s);
      g.strokeRect(X(px + 4 - breit), Y(9.8), breit * s, 2 * s);
    }
  }

  // Die Schilder über den Bahnhöfen – und die Schranke vor einem, der noch zu ist.
  function zeichneBahnhoefe() {
    const S = state.S;
    const s = view.s;
    const falsch = S.falsch;
    for (let i = 0; i < 4; i += 1) {
      const bx = BAHNHOF_X[i];
      const f = FARBE[i];
      const offen = S.offen[i];
      const ankunft = clamp(1 - (state.zeit - state.blitz[i]) / 0.7, 0, 1);
      // Nach dem Ende blinkt der Bahnhof, in den der falsche Zug gehört hätte.
      const gesucht = falsch && falsch.ziel === i ? 0.5 + 0.5 * Math.sin(state.zeit * 14) : 0;
      const hell = offen ? 0.55 + 0.45 * ankunft + gesucht * 0.6 : 0.08;
      if (offen) licht(bx, 112, 9 + 6 * ankunft, f.rgb, 0.3 * hell);
      // Kommt einer an, leuchtet die Halle in seiner Farbe auf.
      if (ankunft > 0) licht(bx, 126, 14, f.rgb, 0.4 * ankunft);
      g.fillStyle = "#0e0f12";
      g.beginPath();
      g.arc(X(bx), Y(112), 4.4 * s, 0, TAU);
      g.fill();
      g.strokeStyle = offen ? f.hell : "#3a3a3a";
      g.globalAlpha = offen ? 0.9 : 0.6;
      g.lineWidth = 0.5 * s;
      g.stroke();
      g.globalAlpha = offen ? clamp(0.85 + 0.15 * hell, 0, 1) : 0.25;
      g.fillStyle = offen ? f.hell : "#555";
      zeichenPfad(f.zeichen, X(bx), Y(112), 2.3 * s);
      g.fill();
      g.globalAlpha = 1;
      if (!offen) {
        // Eine Schranke quer über dem Gleis.
        g.fillStyle = "#e9e3d8";
        g.fillRect(X(bx - 4), Y(105.6), 8 * s, 0.9 * s);
        g.fillStyle = "#d83a2e";
        for (let j = 0; j < 4; j += 1) g.fillRect(X(bx - 4 + j * 2), Y(105.6), 1 * s, 0.9 * s);
      }
    }
  }

  function zeichneZuege(t) {
    const S = state.S;
    const s = view.s;
    // Zuerst die Lichtkegel, unter allem.
    g.globalCompositeOperation = "lighter";
    for (const z of S.fahrt) {
      const d = (t - z.tick0) * z.vt;
      const a = stelleAuf(z, d), b = stelleAuf(z, d - 1.5);
      if (a.y < K.PORTAL_Y) continue;
      const w = Math.atan2(a.y - b.y, a.x - b.x);
      const lang = (z.schnell ? 22 : 16) * s;
      g.save();
      g.translate(X(a.x), Y(a.y));
      g.rotate(w);
      g.globalAlpha = z.schnell ? 0.55 : 0.4;
      g.drawImage(kegelBild(), 0, -lang * 0.32, lang, lang * 0.64);
      g.restore();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    const falsch = S.falsch;
    for (const z of S.fahrt) {
      const d = (t - z.tick0) * z.vt;
      const wagenL = z.schnell ? WAGEN - 0.5 : WAGEN;
      let hinten = d;
      const glanz = 0.5 + 0.5 * Math.sin(state.zeit * 2 + z.k);
      const lok = fahrzeug(z, d, d - LOK, true, glanz);
      hinten = d - LOK;
      for (let j = 0; j < z.wagen; j += 1) {
        const vorn = hinten - KUPPLUNG;
        fahrzeug(z, vorn, vorn - wagenL, false, glanz);
        hinten = vorn - wagenL;
      }
      // Der falsche Zug blinkt rot und sprüht Funken beim Bremsen.
      if (falsch && falsch.k === z.k && lok) {
        const blink = 0.5 + 0.5 * Math.sin(state.zeit * 16);
        licht((lok.a.x + lok.b.x) / 2, (lok.a.y + lok.b.y) / 2, 9, "255,50,30", 0.55 * blink);
        if (state.zeit - state.endet < 0.8 && Math.random() < 0.6) funke(lok.b.x, lok.b.y, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, 0.25, "255,200,120");
      }
    }
    // Der Dampf.
    if (state.dampf.length) {
      for (const p of state.dampf) {
        const k = 1 - p.leben;
        g.globalAlpha = 0.22 * p.leben;
        g.fillStyle = "#cfd6dc";
        g.beginPath();
        g.arc(X(p.x), Y(p.y), (p.r + k * 2.6) * s, 0, TAU);
        g.fill();
      }
      g.globalAlpha = 1;
    }
  }

  function zeichneFunken() {
    if (!state.funken.length) return;
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round";
    for (const f of state.funken) {
      g.globalAlpha = clamp(f.leben / f.max, 0, 1);
      g.strokeStyle = `rgb(${f.farbe})`;
      g.lineWidth = 0.4 * view.s;
      g.beginPath();
      g.moveTo(X(f.x), Y(f.y));
      g.lineTo(X(f.x - f.vx * 0.04), Y(f.y - f.vy * 0.04));
      g.stroke();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  // Für die ersten Runden: Steht die Weiche falsch für den Zug, der als
  // nächster darüber fährt, zeigt ein Ring, wohin getippt wird.
  function zeichneHinweis() {
    const S = state.S;
    if (!state.neuling || S.aus || state.phase !== "spiel" || S.naechster > 7) return;
    const s = view.s;
    for (let i = 0; i < 3; i += 1) {
      const w = S.w[i];
      if (!w.aktiv) continue;
      const n = kern.naechsterUeber(S, i);
      if (!n || n.stellung === w.ziel) continue;
      const noch = (n.wann - S.tick) / HZ;
      if (noch > 2.6 || noch < 0) continue;
      const [sx, sy] = WEICHEN[i].scheibe;
      const k = (state.zeit * 1.4) % 1;
      g.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`;
      g.lineWidth = 0.6 * s;
      g.beginPath();
      g.arc(X(sx), Y(sy), (5 + k * 6) * s, 0, TAU);
      g.stroke();
      g.font = `700 ${Math.round(3.2 * s)}px system-ui, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "rgba(0,0,0,0.6)";
      g.fillText("Tippen", X(sx) + 0.25 * s, Y(sy + 8.6) + 0.25 * s);
      g.fillStyle = "#fff";
      g.fillText("Tippen", X(sx), Y(sy + 8.6));
    }
  }

  // Eine neue Stufe: kurz, oben über der Anlage.
  function zeichneStufe() {
    const k = (state.zeit - state.stufeSeit) / 2.6;
    const text = STUFE_TEXT[state.stufe];
    if (!text || k < 0 || k > 1 || state.phase === "bereit") return;
    const a = k < 0.15 ? k / 0.15 : k > 0.75 ? (1 - k) / 0.25 : 1;
    const s = view.s;
    g.globalAlpha = a;
    g.font = `800 ${Math.round(4 * s)}px system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const breit = g.measureText(text).width + 6 * s;
    g.fillStyle = "rgba(10,12,16,0.78)";
    rundRechteck(X(50) - breit / 2, Y(26) - 3.6 * s, breit, 7.2 * s, 3.6 * s);
    g.fill();
    g.strokeStyle = "rgba(255,214,140,0.5)";
    g.lineWidth = 0.3 * s;
    g.stroke();
    g.fillStyle = "#ffe6a8";
    g.fillText(text, X(50), Y(26) + 0.2 * s);
    g.globalAlpha = 1;
  }

  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    if (!hinten) hinten = hintergrundMalen();
    if (!vorn) vorn = vordergrundMalen();
    const wackel = ruhig() ? 0 : state.stoss * 1.2 * view.dpr;
    const dx = wackel ? Math.round(Math.sin(state.zeit * 61) * wackel) : 0;
    const dy = wackel ? Math.round(Math.cos(state.zeit * 47) * wackel) : 0;
    g.setTransform(1, 0, 0, 1, dx, dy);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.drawImage(hinten, 0, 0);
    const t = bildTick();
    zeichneWeichen();
    zeichneZuege(t);
    g.drawImage(vorn, 0, 0);
    zeichneBahnhoefe();
    zeichneAnsagen(t);
    zeichneScheiben();
    zeichneFunken();
    zeichneHinweis();
    zeichneStufe();
    // Am Ende: ein roter Ring um die Weiche, an der es geschah.
    const S = state.S;
    if (S.falsch && S.falsch.weiche !== undefined) {
      const W = WEICHEN[S.falsch.weiche];
      const k = clamp((state.zeit - state.endet) / 0.5, 0, 1);
      g.strokeStyle = `rgba(255,70,50,${0.85 * (0.6 + 0.4 * Math.sin(state.zeit * 12))})`;
      g.lineWidth = 0.7 * view.s;
      g.beginPath();
      g.arc(X(W.x), Y(W.y), (4 + 3 * k) * view.s, 0, TAU);
      g.stroke();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Eine Runde des anderen: dieselbe Saat, dieselben Züge – und seine Tipps,
  // jeder im selben Schritt. Kam ein Tipp zu spät an (sein Schritt ist hier
  // schon vorbei), baut sich die Runde still von vorn bis hierher neu.
  let zugListe = [];
  let zugNaechster = 0;
  let zugAnker = -1;
  let zugErwartet = 0;
  let gesehenBis = -Infinity;

  const mod = (a, n) => ((a % n) + n) % n;
  function zugAuspacken(z) {
    const nr = Math.floor(z.c / 8);
    const was = mod(z.c, 8);
    const raus = [];
    if (nr > zugErwartet) {
      const fehlen = nr - zugErwartet;
      const vorher = [];
      let rest = Math.max(0, Math.round(z.b || 0));
      for (let i = 1; i <= ZUG_VORHER && rest > 0; i += 1) {
        const code = rest % 256;
        rest = Math.floor(rest / 256);
        if (!code) break;
        vorher.push({ was: (code - 1) % 8, a: z.a - Math.floor((code - 1) / 8) });
      }
      for (let i = Math.min(fehlen, vorher.length); i >= 1; i -= 1) {
        const v = vorher[i - 1];
        raus.push({ nr: nr - i, was: v.was, a: v.a, t: z.t });
      }
    }
    if (nr >= zugErwartet) {
      raus.push({ nr, was, a: z.a, t: z.t, p: z.p });
      zugErwartet = nr + 1;
    }
    return raus;
  }

  function zuegeAnwenden() {
    const S = state.S;
    while (zugNaechster < zugListe.length && zugListe[zugNaechster].a <= S.tick) {
      const e = zugListe[zugNaechster];
      zugNaechster += 1;
      if (e.was >= 1 && e.was <= 3) {
        kern.tippe(S, e.was - 1);
        ereignisse(S);
        S.ereignis = [];
      }
    }
  }

  function zuschauSchritt() {
    zuegeAnwenden();
    kern.schritt(state.S);
    ereignisse(state.S);
  }

  function neuAufbauen() {
    const bis = state.S.tick;
    state.stumm = true;
    // Derselbe Fahrplan (er hängt nicht davon ab, wie gestellt wird), ein
    // neuer Lauf darauf.
    state.S = kern.neuerLauf(state.S.F);
    state.endet = 0;
    zugNaechster = 0;
    while (state.S.tick < bis && !state.S.aus) zuschauSchritt();
    state.stumm = false;
    state.punkte = state.S.punkte;
    state.stufe = state.S.stufe;
    shell.setCount(state.punkte);
  }

  function zuschauenTakt() {
    if (!zuschauer?.seit) return;
    const jetztMs = zuschauer.jetzt();
    let spaet = false;
    for (const z of zuschauer.seit(gesehenBis, Infinity)) {
      gesehenBis = z.t;
      for (const e of zugAuspacken(z)) {
        zugListe.push(e);
        if (e.a < state.S.tick) spaet = true;
      }
    }
    if (spaet) {
      zugListe.sort((x, y) => x.nr - y.nr);
      neuAufbauen();
    }
    while (zugAnker + 1 < zugListe.length && zugListe[zugAnker + 1].t <= jetztMs) zugAnker += 1;
    const anker = zugListe[zugAnker];
    const verzug = zuschauer.live ? 30 : 2;
    const ziel = Math.floor(anker ? anker.a + (jetztMs - anker.t) * (HZ / 1000) : jetztMs * (HZ / 1000)) - verzug;
    for (let n = 0; n < 2400 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt();
    if (!state.S.aus) zuegeAnwenden();
    // Eine Runde aus der Hall of Fame: am Schluss die Tafel – und die Anlage
    // schweigt.
    if (zuschauer.weiter?.() === false && state.S.aus) kulissenAus();
  }

  function zuschauenStarten() {
    if (!zuschauer?.lauf || !zuschauer.seit) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    gesehenBis = -Infinity;
    zugListe = [];
    zugNaechster = 0;
    zugAnker = -1;
    zugErwartet = 0;
    zuschauer.los?.();
    kulissenAn();
    zuschauenTakt();
  }

  // ---------------------------------------------------------------------------
  // Die Finger
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Tipp – der nur beginnt und nichts
  // stellt – oder im Live-Modus zum gemeinsamen Start (game-shell.js,
  // live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.gestartet = true;
    state.losMs = performance.now();
    shell.setPhase("play");
    gegner?.los();
    aufnahme?.los();
    meldeZug(0);
    kulissenAn();
    kids()?.vibrate?.(8);
  }

  function tipp(i) {
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (state.phase === "bereit") {
      if (!shell.live) losGehts();
      return;
    }
    if (state.autopilot) return;
    if (i >= 0) stelle(i);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function startRun() {
    clearStep();
    stopLoop();
    kulissenAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neuerFahrplan(() => zufall.zahl()));
    state.phase = "bereit";
    state.punkte = 0;
    state.tipps = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.losMs = performance.now();
    state.gestartet = false;
    state.zungeSeit = [-9, -9, -9];
    state.welle = [];
    state.blitz = [-9, -9, -9, -9];
    state.ansageSeit = [-9, -9];
    state.torSeit = -9;
    state.stufeSeit = -9;
    state.stufe = 1;
    state.dampf = [];
    state.funken = [];
    state.stoss = 0;
    state.zugNr = 0;
    state.zugVerlauf = [];
    state.stumm = false;
    state.neuling = !(Number(store.read()?.runs) >= 3);
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt wk-prompt", "Tippen startet. Dann stellt jeder Tipp die nächste Weiche – jeder Zug in den Bahnhof seiner Farbe.");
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
    const dauer = Math.min(800, 200 + ziel * 30);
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

  function grundText() {
    const S = state.S;
    if (state.grund === "falsch" && S.falsch) return `Der ${FARBE[S.falsch.ziel].name} Zug ist falsch abgebogen`;
    return "";
  }

  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulissenAus();
    if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    const punkte = state.punkte;
    const geist = aufnahme?.ende(gegner?.ende(punkte) || null) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const sekunden = `${Math.round(state.dauer || state.S.tick / HZ)} Sekunden`;
    shell.showResult({
      label: "Deine Züge",
      points: punkte,
      detail: [grundText(), sekunden].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Stellwerk",
    area: "geschwindigkeit",
    accent: "#F5A623",
    accentDark: "#b9741a",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "signalBox", fassung: "z2", zufall, zuege: true, einheit: "Züge", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "signalBox", host, art: "ziel" }) || null;
    aufnahme = window.LernappGeist?.zuege?.({ fassung: "z2", zufall }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Getippt wird irgendwo: Es zählt die Weiche, die am nächsten liegt.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (!canvas || !state.S) return;
    const p = anlageBei(event.clientX, event.clientY);
    tipp(weicheBei(p.x, p.y));
  });

  const TASTE_WEICHE = {
    1: 0, ArrowUp: 0, w: 0, W: 0, " ": 0,
    2: 1, ArrowLeft: 1, a: 1, A: 1,
    3: 2, ArrowRight: 2, d: 2, D: 2,
  };
  document.addEventListener("keydown", (event) => {
    const i = TASTE_WEICHE[event.key];
    if (i === undefined) return;
    if (document.activeElement?.tagName === "BUTTON") return;
    event.preventDefault();
    if (event.repeat) return;
    if (state.S && !state.S.w[i].aktiv && state.phase === "spiel") return;
    tipp(i);
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });

  // Die Züge als Text: die ersten n – für die Prüfung «derselbe Lauf».
  function kursText(n = 20) {
    const F = state.S.F;
    const zeilen = [];
    for (let k = 0; k < n; k += 1) {
      const z = kern.zugNr(F, k);
      zeilen.push(`${k} ${z.tunnel ? "B" : "A"}${z.ziel} ${z.tick0} w${z.wagen}${z.schnell ? " S" : ""}`);
    }
    return zeilen.join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappStellwerk = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, stelle, tipp, weicheBei, anlageBei,
    // Der eingebaute Pilot spielt (true) oder die Finger (false).
    autopilot(an) { state.autopilot = Boolean(an); },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
