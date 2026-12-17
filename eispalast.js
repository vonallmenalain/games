/*
 * eispalast.js – Eispalast.
 * ---------------------------------------------------------------------------
 * Tief im Berg, nachts: ein Palast aus Gletschereis. Blaues Licht scheint
 * durch die Wände, Raureif glitzert, in den Blöcken stehen Eisfiguren. Ein
 * Hermelin im weissen Winterfell (die Schwanzspitze schwarz) will nach oben.
 * Wischen (oder Pfeiltasten, WASD, Maus ziehen): Es rutscht in diese Richtung,
 * bis es anstösst – anhalten kann es unterwegs nicht. Ein Wisch während der
 * Fahrt wartet als nächster Zug (zwei höchstens), nichts geht verloren.
 *
 * Von unten steigt Schmelzwasser (der Föhn taut den Palast): Es steigt, sobald
 * der erste Zug gemacht ist, schneller, je höher es steht – und wer weit voraus
 * ist, holt es rascher ein. Erreicht es das Hermelin, ist die Runde vorbei.
 * Punkte: die Höhe (Meter, eine Zeile ein Meter) und jeder Kristall fünf dazu.
 *
 * Der Palast hat Hallen zu 24 Zeilen. Halle 1 hat nur Gänge. Jede weitere
 * bringt eines dazu, zuerst allein an fester Stelle (gleich beim ersten Zug
 * der Halle) und angekündigt: Halle 2 Schneehaufen (man bleibt mitten im Gang
 * darin stecken), Halle 3 Eiszapfen (am Ende von Seitengängen – hineinrutschen
 * ist das Ende), Halle 4 dünnes Eis (trägt einmal; wer darauf stehen bleibt,
 * bricht nach gut einer Sekunde ein), Halle 5 Pfeilplatten (lenken um),
 * Halle 6 Fallen gleich neben dem Halt, Halle 7 Wege abwärts. Danach wird der
 * Palast offener (mehr Wege, die nirgends hinführen), das Wasser schneller.
 * Schiebbare Eisblöcke gibt es nicht: Sie könnten den Weg verschütten.
 *
 * Fair: Zuerst entsteht der Weg (Zug um Zug, jeder endet an einer Wand, die
 * dafür stehen bleibt), dann die Welt drumherum (Seitengänge mit Kristallen
 * oder Zapfen, Fallen, der Rest Eis). Wer dem Weg folgt, kommt immer weiter.
 * Die Welt kommt nur aus der Saat (zufall.js – im Turnier für alle dieselbe).
 *
 * Gerechnet wird in festen Schritten (TAKT_MS, acht je 33 ms). Die
 * Aufzeichnung (geist.js) hält alle 33 ms fest: wie viele Züge (a), in welchem
 * Schritt der letzte (b, +1) und seine Richtung samt Ende (c = Richtung +
 * 10 × FLAGGE). Zwischen zwei Zügen liegen immer mehr als acht Schritte. Beim
 * Zuschauen (?zuschauen=) rutscht dasselbe Hermelin Schritt für Schritt neu.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "eispalast") return;

  const host = document.querySelector("#eip-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Welt. Funken, Glitzern und Spritzer nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("icePalace") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: Welt, Hermelin, Wasser und Pilot – ohne Bild und ohne Ton.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt der Rechnung (ms); alle EIN Schritte (33 ms) eine Probe.
      TAKT_MS: 33 / 8, EIN: 8,
      // Der Palast: BREIT Spalten (0 und BREIT-1 sind Mauer), Hallen zu HALLE
      // Zeilen. Der Pilot schaut VORAUS Zeilen voraus.
      BREIT: 11, HALLE: 24, VORAUS: 24,
      // Das Hermelin rutscht V0 Zellen je s, je Halle V_PLUS mehr, bis V_MAX.
      V0: 14, V_PLUS: 0.7, V_MAX: 21,
      // Das Wasser (Zeilen): beginnt bei W_START, steigt erst nach dem ersten
      // Zug, W_V0 Zeilen je s und W_A mehr je Zeile, die es schon steht (bis
      // W_MAX). Wer mehr als W_LUECKE Zeilen voraus ist, den holt es mit
      // W_NACH je Zeile mehr ein. Es fängt, wenn es W_FANG über der Zeile
      // steht, in der das Hermelin ist.
      W_START: -4, W_V0: 0.5, W_A: 0.0085, W_MAX: 3.2, W_LUECKE: 7, W_NACH: 0.4, W_FANG: 0.45,
      // Dünnes Eis: Wer darauf stehen bleibt, bricht nach KNACK s ein (je
      // Halle ab der vierten KNACK_N weniger, nie unter KNACK_MIN).
      KNACK: 1.1, KNACK_N: 0.07, KNACK_MIN: 0.6,
      // Ein Kristall zählt so viel.
      KRISTALL: 5,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const BR = K.BREIT;
    const DX = [0, 0, 1, 0, -1];
    const DY = [0, 1, 0, -1, 0];
    const gegen = (d) => (d ? ((d + 1) % 4) + 1 : 0);
    const FREI = 0, WAND = 1, SCHNEE = 2, ZAPFEN = 3, DUENN = 4, PFEIL = 5, LOCH = 6;
    const ARTEN = ["frei", "wand", "schnee", "zapfen", "duenn", "pfeil", "loch"];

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
    const saatFuer = (saat, nr) => (Math.imul((saat >>> 0) ^ 0x85ebca6b, 2654435761) + Math.imul(nr, 40503) + nr * 7919) >>> 0;
    // Ein fester Wert je Zelle (0…1): für das Eis, das nicht zum Weg gehört.
    function mische(saat, x, y) {
      let h = (Math.imul((saat >>> 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(x + 0x632be5ab, 0xc2b2ae35) ^ Math.imul(y + 0x27d4eb2f, 0x165667b1)) >>> 0;
      h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0;
      h ^= h >>> 12; h = Math.imul(h, 0x297a2d39) >>> 0;
      h ^= h >>> 15;
      return (h >>> 0) / 4294967296;
    }

    const halleBei = (y) => Math.max(1, Math.floor(y / K.HALLE) + 1);
    const tempo = (h) => Math.min(K.V_MAX, K.V0 + K.V_PLUS * (h - 1));
    const knackBei = (h) => Math.max(K.KNACK_MIN, K.KNACK - K.KNACK_N * Math.max(0, h - 4));
    // Wie dicht das Eis abseits des Wegs ist: in den ersten drei Hallen ganz
    // (nur Gänge), dann je Halle mehr Nischen neben den Gängen.
    const dichteBei = (h) => (h <= 3 ? 1 : Math.max(0.55, 1 - 0.06 * (h - 3)));

    // Was eine Halle bringt (Wahrscheinlichkeiten je Zug bzw. je Halt).
    function regeln(h) {
      return {
        hoch: h <= 1 ? [2, 4] : h <= 5 ? [2, 5] : h <= 8 ? [1, 4] : [1, 3],
        seit: h <= 2 ? 2 : 1,
        schnee: h < 2 ? 0 : h === 2 ? 0.3 : 0.16,
        duenn: h < 4 ? 0 : h === 4 ? 0.3 : 0.18,
        pfeil: h < 5 ? 0 : h === 5 ? 0.3 : 0.16,
        ab: h < 7 ? 0 : Math.min(0.32, 0.16 + 0.03 * (h - 7)),
        zweig: Math.min(0.85, 0.4 + 0.07 * (h - 1)),
        zapfen: h < 3 ? 0 : Math.min(0.6, 0.3 + 0.05 * (h - 3)),
        falle: h < 6 ? 0 : Math.min(0.45, 0.15 + 0.05 * (h - 6)),
        duennWeg: h < 8 ? 0 : Math.min(0.15, 0.06 + 0.02 * (h - 8)),
        kristall: 0.45,
        wegKristall: 0.03,
      };
    }
    // Was jede Halle zum ersten Mal zeigt.
    const NEU = { 2: "schnee", 3: "zapfen", 4: "duenn", 5: "pfeil", 6: "falle", 7: "ab" };

    // ------------------------------------------------------------------
    // Die Welt einer Saat: erst der Weg, dann was drumherum ist.
    // ------------------------------------------------------------------
    const welten = new Map();
    const schl = (x, y) => y * 16 + x;

    function weltFuer(saat) {
      saat >>>= 0;
      let W = welten.get(saat);
      if (W) return W;
      W = {
        saat, need: new Map(), kristall: new Set(), kZeilen: new Map(), sZeilen: new Map(),
        weg: [], r: wuerfel(saatFuer(saat, 1)), px: 5, py: 0, pd: 0, art: "", maxY: 0,
        hg: 1, offen: [], ruhe: {}, erst: {}, kaputt: 0, journal: null, stapel: [], verboten: new Set(), besucht: new Set([5]), zurueck: 0, tot: false,
      };
      setze(W, 5, 0, FREI);
      welten.set(saat, W);
      if (welten.size > 8) welten.delete(welten.keys().next().value);
      return W;
    }

    // Was am Weg schon feststeht (undefined: noch frei wählbar).
    function sperre(W, x, y) {
      if (x <= 0 || x >= BR - 1 || y < 0) return WAND;
      return W.need.get(schl(x, y));
    }
    // Jede Änderung am Weg wird mitgeschrieben, solange ein Zug zur Probe
    // liegt (W.journal) – führt er in eine Sackgasse, wird er zurückgenommen.
    function setze(W, x, y, v) {
      const k = schl(x, y);
      if (W.journal) W.journal.push(["n", k, W.need.get(k)]);
      W.need.set(k, v);
      const t = v & 7;
      if (t === DUENN || t === PFEIL) {
        if (!W.sZeilen.has(y)) W.sZeilen.set(y, []);
        W.sZeilen.get(y).push(x);
        if (W.journal) W.journal.push(["s", y]);
      }
    }
    function kristallSetzen(W, x, y) {
      const k = schl(x, y);
      if (W.kristall.has(k)) return;
      W.kristall.add(k);
      if (!W.kZeilen.has(y)) W.kZeilen.set(y, []);
      W.kZeilen.get(y).push(x);
      if (W.journal) W.journal.push(["k", k, y]);
    }
    function zuruecknehmen(W, j, vorher) {
      for (let i = j.length - 1; i >= 0; i -= 1) {
        const [art, a, b] = j[i];
        if (art === "n") { if (b === undefined) W.need.delete(a); else W.need.set(a, b); }
        else if (art === "s") W.sZeilen.get(a).pop();
        else if (art === "b") W.besucht.delete(a);
        else { W.kristall.delete(a); W.kZeilen.get(b).pop(); }
      }
      Object.assign(W, vorher);
      W.weg.length = vorher.wegZahl;
      delete W.wegZahl;
    }

    // Ein möglicher Zug vom Halt (x, y): Richtung d, L Zellen weit, Art
    // normal | schnee (der letzte Halt ist ein Schneehaufen) | duenn (der
    // Halt ist dünnes Eis) | pfeil (nach L Zellen eine Pfeilplatte nach d2,
    // dann L2 Zellen weiter). null, wenn er sich mit dem Weg beisst.
    function probe(W, x, y, d, L, art, d2 = 0, L2 = 0) {
      const zellen = [];
      let cx = x, cy = y, dir = d, pfeil = null;
      const gesamt = art === "pfeil" ? L + L2 : L;
      const tief = W.maxY - 4;
      for (let i = 1; i <= gesamt; i += 1) {
        if (art === "pfeil" && i === L + 1) dir = d2;
        cx += DX[dir];
        cy += DY[dir];
        if (cy < Math.max(0, tief)) return null;
        const v = sperre(W, cx, cy);
        if (art === "pfeil" && i === L) {
          if (v !== undefined) return null;
          pfeil = [cx, cy];
        } else if (i === gesamt && (art === "schnee" || art === "duenn")) {
          if (v !== undefined) return null;
        } else if (v !== undefined && v !== FREI) return null;
        zellen.push([cx, cy]);
      }
      let stopper = null;
      if (art !== "schnee") {
        const sx = cx + DX[dir], sy = cy + DY[dir];
        const v = sperre(W, sx, sy);
        if (v !== undefined && v !== WAND) return null;
        if (sy < Math.max(-1, tief - 1)) return null;
        stopper = [sx, sy];
      } else if (sperre(W, cx + DX[dir], cy + DY[dir]) !== undefined) return null;
      return { x, y, d, art, zellen, stop: [cx, cy], stopper, pfeil, d2, ende: dir };
    }

    function laengen(d, P, locker) {
      const l = [];
      if (d === 1) for (let L = locker ? 1 : P.hoch[0]; L <= (locker ? 8 : P.hoch[1]); L += 1) l.push(L);
      else if (d === 3) for (let L = 1; L <= 3; L += 1) l.push(L);
      else for (let L = locker ? 1 : P.seit; L <= BR - 3; L += 1) l.push(L);
      return l;
    }

    // Alle Züge einer Art vom aktuellen Halt.
    function kandidaten(W, art, P, { locker = false, abErlaubt = false, zurueck = false } = {}) {
      const liste = [];
      for (const d of [1, 2, 3, 4]) {
        if (W.pd && d === gegen(W.pd) && !zurueck) continue;
        if (d === 3 && !abErlaubt && !locker) continue;
        if (art === "pfeil") {
          const quer = d === 1 || d === 3 ? [2, 4] : [1];
          for (const d2 of quer) {
            for (let L = 1; L <= 3; L += 1) {
              for (let L2 = 1; L2 <= (d2 === 1 ? P.hoch[1] : 6); L2 += 1) {
                const z = probe(W, W.px, W.py, d, L, art, d2, L2);
                if (z) liste.push(z);
              }
            }
          }
          continue;
        }
        for (const L of laengen(d, P, locker)) {
          const z = probe(W, W.px, W.py, d, L, art);
          if (z) liste.push(z);
        }
      }
      return liste;
    }

    // Aus den Kandidaten einen wählen: erst die Richtung (aufwärts lieber),
    // dann gleich verteilt die Länge.
    function waehlen(W, liste) {
      const gew = (d) => (d === 1 ? 4 : d === 3 ? 0.4 : 1);
      const richt = [...new Set(liste.map((z) => z.d))];
      const summe = richt.reduce((s, d) => s + gew(d), 0);
      let u = W.r() * summe;
      let d = richt[richt.length - 1];
      for (const q of richt) { u -= gew(q); if (u < 0) { d = q; break; } }
      const auf = liste.filter((z) => z.d === d);
      return auf[Math.floor(W.r() * auf.length)];
    }

    // Einen Zug festlegen – samt Schnee dahinter und, am alten Halt, Fallen
    // und Seitengängen. Gibt zurück, was er zum ersten Mal zeigte.
    function festlegen(W, z, P, offen) {
      const vorX = W.px, vorY = W.py, vorD = W.pd, artVor = W.art;
      const neu = [];
      z.zellen.forEach(([x, y], i) => {
        const letzte = i === z.zellen.length - 1;
        const leer = sperre(W, x, y) === undefined;
        if (z.pfeil && x === z.pfeil[0] && y === z.pfeil[1]) { setze(W, x, y, PFEIL | (z.d2 << 3)); return; }
        if (letzte && z.art === "schnee") { setze(W, x, y, SCHNEE); return; }
        if (letzte && z.art === "duenn") { setze(W, x, y, DUENN); return; }
        if (!leer) return;
        if (!letzte && P.duennWeg && W.r() < P.duennWeg) { setze(W, x, y, DUENN); return; }
        setze(W, x, y, FREI);
        if (W.r() < P.wegKristall) kristallSetzen(W, x, y);
      });
      if (z.stopper && sperre(W, z.stopper[0], z.stopper[1]) === undefined) setze(W, z.stopper[0], z.stopper[1], WAND);
      // Hinter dem Schneehaufen geht der Gang weiter (beim ersten Mal drei
      // Zellen).
      if (z.art === "schnee") {
        const [sx, sy] = z.stop;
        const lang = offen.includes("schnee") ? 3 : 1 + Math.floor(W.r() * 3);
        let m = 0;
        while (m < lang && sperre(W, sx + DX[z.ende] * (m + 1), sy + DY[z.ende] * (m + 1)) === undefined) m += 1;
        const nach = sperre(W, sx + DX[z.ende] * (m + 1), sy + DY[z.ende] * (m + 1));
        if (m > 0 && (nach === undefined || nach === WAND)) {
          for (let i = 1; i <= m; i += 1) setze(W, sx + DX[z.ende] * i, sy + DY[z.ende] * i, FREI);
          if (nach === undefined) setze(W, sx + DX[z.ende] * (m + 1), sy + DY[z.ende] * (m + 1), WAND);
        }
      }
      W.weg.push({ x: z.x, y: z.y, d: z.d, art: z.art, nach: z.stop, halle: halleBei(vorY), pfeil: z.pfeil, d2: z.d2 });
      W.px = z.stop[0];
      W.py = z.stop[1];
      W.pd = z.ende;
      W.art = z.art;
      W.maxY = Math.max(W.maxY, W.py);
      // Jeder Halt nur einmal: So kreist der Weg nie.
      W.besucht.add(schl(W.px, W.py));
      if (W.journal) W.journal.push(["b", schl(W.px, W.py)]);
      if (z.art !== "normal" && offen.includes(z.art)) neu.push(z.art);
      if (z.d === 3 && offen.includes("ab")) neu.push("ab");

      // Am alten Halt: Fallen und Seitengänge (nicht auf dünnem Eis).
      if (artVor === "duenn") return neu;
      let frei = [1, 2, 3, 4].filter((d) => d !== z.d && d !== gegen(vorD) && d !== vorD && sperre(W, vorX + DX[d], vorY + DY[d]) === undefined);
      for (let i = frei.length - 1; i > 0; i -= 1) { const j = Math.floor(W.r() * (i + 1)); [frei[i], frei[j]] = [frei[j], frei[i]]; }
      // Zwei Seiten gegenüber (am Start, hinter dem Schnee): nur eine bekommt
      // etwas, die andere wird Wand – sonst rutschte man vom Seitengang über
      // den Halt hinweg und käme nie mehr dorthin.
      if (frei.length === 2 && frei[0] === gegen(frei[1])) {
        const [ax, ay] = [vorX + DX[frei[1]], vorY + DY[frei[1]]];
        if (sperre(W, ax, ay) === undefined) setze(W, ax, ay, WAND);
        frei = [frei[0]];
      }
      for (const d of frei) {
        const nx = vorX + DX[d], ny = vorY + DY[d];
        if (sperre(W, nx, ny) !== undefined || ny < 0) continue;
        const falle = offen.includes("falle") && !neu.includes("falle");
        if (falle || (P.falle && W.r() < P.falle)) {
          setze(W, nx, ny, ZAPFEN);
          if (falle) neu.push("falle");
          continue;
        }
        const zwingt = offen.includes("zapfen") && !neu.includes("zapfen");
        if (!zwingt && W.r() >= P.zweig) continue;
        // Ein Seitengang: 1–4 Zellen, am Ende ein Kristall – oder dahinter
        // ein Zapfen.
        const lang = 1 + Math.floor(W.r() * 4);
        let m = 0;
        while (m < lang && sperre(W, vorX + DX[d] * (m + 1), vorY + DY[d] * (m + 1)) === undefined && vorY + DY[d] * (m + 1) >= 0) m += 1;
        const ex = vorX + DX[d] * (m + 1), ey = vorY + DY[d] * (m + 1);
        const nach = sperre(W, ex, ey);
        if (m === 0 || (nach !== undefined && nach !== WAND)) continue;
        const zapfen = nach === undefined && ey >= 0 && (zwingt || (P.zapfen && W.r() < P.zapfen));
        for (let i = 1; i <= m; i += 1) setze(W, vorX + DX[d] * i, vorY + DY[d] * i, FREI);
        if (zapfen) { setze(W, ex, ey, ZAPFEN); if (zwingt) neu.push("zapfen"); }
        else {
          if (nach === undefined) setze(W, ex, ey, WAND);
          if (W.r() < P.kristall) kristallSetzen(W, vorX + DX[d] * m, vorY + DY[d] * m);
        }
      }
      return neu;
    }

    // Geht es vom neuen Halt aus weiter?
    function weiter(W) {
      const P = regeln(halleBei(W.py));
      return kandidaten(W, "normal", P, { abErlaubt: P.ab > 0 }).some((z) => !W.besucht.has(schl(z.stop[0], z.stop[1])));
    }

    // Ein Zug weiter – oder, wenn es vom Halt nicht weitergeht, einen zurück
    // (der dort gewählte Zug ist dann verboten). Höchstens STAPEL Züge
    // zurück; was älter ist, steht fest.
    const STAPEL = 12;
    function bauen(W) {
      const h = halleBei(W.py);
      const P = regeln(h);
      // Neue Hallen: was sie zum ersten Mal zeigen, steht an.
      while (W.hg < h) { W.hg += 1; if (NEU[W.hg]) W.offen.push(NEU[W.hg]); }
      const offen = (was) => W.offen.includes(was);
      const ruht = (was) => (W.ruhe[was] || 0) > 0;
      // Die Art dieses Zugs.
      let wunsch = "normal";
      if (offen("schnee")) wunsch = "schnee";
      else if (offen("duenn")) wunsch = "duenn";
      else if (offen("pfeil")) wunsch = "pfeil";
      else {
        let u = W.r();
        for (const art of ["schnee", "duenn", "pfeil"]) {
          const p = ruht(art) ? 0 : P[art];
          if (u < p) { wunsch = art; break; }
          u -= p;
        }
      }
      const willAb = offen("ab") || (P.ab > 0 && !ruht("ab") && W.r() < P.ab);
      const schluesselVon = (z) => `${z.d}:${z.zellen.length}:${z.art}:${z.d2}`;
      const versuche = wunsch === "normal" ? [{ art: "normal" }, { art: "normal", locker: true }]
        : [{ art: wunsch }, { art: "normal" }, { art: "normal", locker: true }];
      for (const v of versuche) {
        let liste = kandidaten(W, v.art, P, { locker: v.locker, abErlaubt: willAb || (v.locker && P.ab > 0) })
          .filter((z) => !W.verboten.has(schluesselVon(z)) && !W.besucht.has(schl(z.stop[0], z.stop[1])));
        while (liste.length) {
          const ab = willAb ? liste.filter((k) => k.d === 3) : [];
          const z = waehlen(W, ab.length ? ab : liste);
          liste = liste.filter((k) => k !== z);
          const j = [];
          const vorher = {
            px: W.px, py: W.py, pd: W.pd, art: W.art, maxY: W.maxY, wegZahl: W.weg.length, journal: null,
            offen: W.offen.slice(), ruhe: { ...W.ruhe }, erst: { ...W.erst }, hg: W.hg,
          };
          W.journal = j;
          const neu = festlegen(W, z, P, W.offen);
          W.journal = null;
          if (!weiter(W)) { zuruecknehmen(W, j, vorher); W.verboten.add(schluesselVon(z)); continue; }
          Object.keys(W.ruhe).forEach((k) => { if (W.ruhe[k] > 0) W.ruhe[k] -= 1; });
          neu.forEach((was) => { W.offen = W.offen.filter((o) => o !== was); W.ruhe[was] = 3; W.erst[was] = h; });
          W.stapel.push({ j, vorher, key: schluesselVon(z), verboten: W.verboten });
          if (W.stapel.length > STAPEL) W.stapel.shift();
          W.verboten = new Set();
          return true;
        }
      }
      // Sackgasse: einen Zug zurück.
      const e = W.stapel.pop();
      if (!e) { W.kaputt += 1; W.tot = true; return false; }
      zuruecknehmen(W, e.j, e.vorher);
      W.verboten = e.verboten;
      W.verboten.add(e.key);
      W.zurueck += 1;
      return true;
    }

    // Was unter dieser Zeile liegt, ändert sich nicht mehr: Kein Zug, der
    // noch zurückgenommen werden kann, und kein künftiger reicht so tief.
    const grenze = (W) => (W.stapel.length ? W.stapel[0].vorher.maxY : W.maxY) - 14;
    function sichern(W, y) {
      let n = 0;
      while (!W.tot && grenze(W) <= y + 1 && n < 50000) { bauen(W); n += 1; }
      if (n >= 50000) { W.tot = true; W.kaputt += 1; }
    }

    // Was in einer Zelle steht (ohne Löcher und genommene Kristalle).
    function typW(W, x, y) {
      if (x <= 0 || x >= BR - 1 || y < 0) return WAND;
      sichern(W, y);
      const v = W.need.get(schl(x, y));
      if (v !== undefined) return v & 7;
      // Abseits des Wegs Eis – ab der vierten Halle mit Nischen neben den
      // Gängen (je Halle mehr).
      const dichte = dichteBei(halleBei(y));
      if (dichte >= 1 || mische(W.saat, x, y) < dichte) return WAND;
      for (let d = 1; d <= 4; d += 1) if (W.need.get(schl(x + DX[d], y + DY[d])) === FREI) return FREI;
      return WAND;
    }
    const pfeilVon = (W, x, y) => (W.need.get(schl(x, y)) || 0) >> 3;

    // ------------------------------------------------------------------
    // Ein Lauf
    // ------------------------------------------------------------------
    function neuerLauf(saat) {
      const W = weltFuer(saat);
      return {
        saat: saat >>> 0, W, tick: 0, ms: 0,
        x: 5, y: 0, fx: 5, fy: 0, dir: 1, blick: 1, bahn: null,
        zuege: 0, letzterZug: -1, ruhe: 0, los: false,
        wasser: K.W_START, hoehe: 0, halle: 1, kristalle: 0, punkte: 0,
        loecher: new Set(), genommen: new Set(), knack: 0, knackVoll: 0, pk: 0,
        aus: false, grund: "", ereignis: [],
      };
    }

    function typ(S, x, y) {
      if (S.loecher.has(schl(x, y))) return LOCH;
      return typW(S.W, x, y);
    }
    const kristallDa = (S, x, y) => S.W.kristall.has(schl(x, y)) && !S.genommen.has(schl(x, y));

    // Wohin ein Zug von (x, y) nach d führt: die Zellen [x, y, Richtung] und
    // wie er endet (stopp | schnee | zapfen | loch). null: gleich eine Wand.
    function fahrt(S, x, y, d) {
      const pts = [[x, y, d]];
      let cx = x, cy = y, dir = d, ende = "stopp";
      const ueber = new Set();
      for (let n = 0; n < 80; n += 1) {
        const nx = cx + DX[dir], ny = cy + DY[dir];
        const t = typ(S, nx, ny);
        if (t === WAND) break;
        pts.push([nx, ny, dir]);
        if (t === ZAPFEN) { ende = "zapfen"; break; }
        if (t === LOCH || (t === DUENN && ueber.has(schl(nx, ny)))) { ende = "loch"; break; }
        if (t === DUENN) ueber.add(schl(nx, ny));
        cx = nx;
        cy = ny;
        if (t === SCHNEE) { ende = "schnee"; break; }
        if (t === PFEIL) dir = pfeilVon(S.W, nx, ny) || dir;
      }
      if (pts.length < 2) return null;
      return { pts, i: 0, ende };
    }

    function ende(S, grund) {
      if (S.aus) return;
      S.aus = true;
      S.grund = grund;
      S.bahn = null;
      S.ereignis.push({ art: "aus", grund });
    }

    // Ein Zug nach d – vor dem Schritt S.tick. Ob er zählt (false: es rutscht
    // noch, gleich eine Wand, zu kurz nach dem letzten oder vorbei).
    function ziehen(S, d) {
      if (S.aus || S.bahn || !(d >= 1 && d <= 4)) return false;
      if (S.zuege > 0 && S.tick - S.letzterZug <= K.EIN) return false;
      const b = fahrt(S, S.x, S.y, d);
      if (!b) { S.ereignis.push({ art: "stumpf", d }); return false; }
      S.zuege += 1;
      S.letzterZug = S.tick;
      S.dir = d;
      S.blick = d;
      S.bahn = b;
      S.los = true;
      S.knack = 0;
      S.ruhe = 0;
      S.ereignis.push({ art: "rutsch", d, n: b.pts.length - 1 });
      return true;
    }

    // Das Hermelin betritt die k-te Zelle seiner Bahn.
    function betreten(S, b, k) {
      const [px, py] = b.pts[k - 1];
      const [x, y, d] = b.pts[k];
      if (typW(S.W, px, py) === DUENN && !S.loecher.has(schl(px, py))) {
        S.loecher.add(schl(px, py));
        S.ereignis.push({ art: "bruch", x: px, y: py });
      }
      S.x = x;
      S.y = y;
      S.blick = d;
      if (y > S.hoehe) {
        S.hoehe = y;
        const h = halleBei(y);
        if (h > S.halle) { S.halle = h; S.ereignis.push({ art: "halle", h }); }
      }
      if (kristallDa(S, x, y)) {
        S.genommen.add(schl(x, y));
        S.kristalle += 1;
        S.ereignis.push({ art: "kristall", x, y });
      }
      S.punkte = S.hoehe + S.kristalle * K.KRISTALL;
      const letzte = k === b.pts.length - 1;
      if (letzte && b.ende === "zapfen") { ende(S, "zapfen"); return; }
      if (letzte && b.ende === "loch") { ende(S, "loch"); return; }
      const t = typW(S.W, x, y);
      if (t === PFEIL) S.ereignis.push({ art: "pfeil", x, y, d: b.pts[k + 1]?.[2] || d });
      else if (t === DUENN) S.ereignis.push({ art: "knacks", x, y });
    }

    function schritt(S) {
      if (S.aus) return;
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      if (S.los) {
        const luecke = S.fy - S.wasser;
        const v = Math.min(K.W_MAX, K.W_V0 + K.W_A * Math.max(0, S.wasser)) + Math.max(0, luecke - K.W_LUECKE) * K.W_NACH;
        S.wasser += v * DT;
      }
      const b = S.bahn;
      if (b) {
        const vor = b.i;
        const letzte = b.pts.length - 1;
        b.i = Math.min(letzte, b.i + tempo(S.halle) * DT);
        for (let k = Math.floor(vor + 0.5) + 1; k <= Math.min(letzte, Math.floor(b.i + 0.5)); k += 1) {
          betreten(S, b, k);
          if (S.aus) return;
        }
        const j = Math.min(letzte - 1, Math.floor(b.i));
        const f = b.i - j;
        S.fx = b.pts[j][0] + (b.pts[j + 1][0] - b.pts[j][0]) * f;
        S.fy = b.pts[j][1] + (b.pts[j + 1][1] - b.pts[j][1]) * f;
        if (b.i >= letzte) {
          S.bahn = null;
          S.ruhe = 0;
          S.fx = S.x;
          S.fy = S.y;
          const t = typW(S.W, S.x, S.y);
          S.ereignis.push({ art: b.ende === "schnee" ? "schnee" : "stoss", d: S.blick, x: S.x, y: S.y, n: letzte });
          if (t === DUENN) {
            S.knackVoll = Math.round((knackBei(S.halle) * 1000) / K.TAKT_MS);
            S.knack = S.knackVoll;
            S.ereignis.push({ art: "knacks", x: S.x, y: S.y, steht: true });
          }
        }
      } else {
        S.ruhe += 1;
        if (S.knack > 0) {
          S.knack -= 1;
          if (S.knack === 0) {
            S.loecher.add(schl(S.x, S.y));
            S.ereignis.push({ art: "bruch", x: S.x, y: S.y });
            ende(S, "eingebrochen");
            return;
          }
        }
      }
      if (S.los && S.wasser > S.fy + K.W_FANG) ende(S, "wasser");
    }

    // ------------------------------------------------------------------
    // Der Pilot folgt dem Weg; wer davon abkam, sucht zurück (Breitensuche
    // über die Halte, fünf Züge tief).
    // ------------------------------------------------------------------
    function suche(S, tiefe = 5) {
      const W = S.W;
      sichern(W, S.y + K.VORAUS);
      const ziele = new Map();
      for (let i = S.pk; i < Math.min(W.weg.length, S.pk + 40); i += 1) {
        const k = schl(W.weg[i].x, W.weg[i].y);
        if (!ziele.has(k)) ziele.set(k, i);
      }
      const start = schl(S.x, S.y);
      if (ziele.has(start)) return { d: W.weg[ziele.get(start)].d, i: ziele.get(start) };
      const gesehen = new Set([start]);
      let rand = [{ x: S.x, y: S.y, erst: 0 }];
      for (let t = 0; t < tiefe && rand.length; t += 1) {
        const neu = [];
        for (const q of rand) {
          for (const d of [1, 2, 3, 4]) {
            const b = fahrt(S, q.x, q.y, d);
            if (!b || b.ende === "zapfen" || b.ende === "loch") continue;
            const [ex, ey] = b.pts[b.pts.length - 1];
            if (b.pts.some(([a, c], i) => i > 0 && i < b.pts.length - 1 && typW(W, a, c) === DUENN)) continue;
            const k = schl(ex, ey);
            if (gesehen.has(k)) continue;
            gesehen.add(k);
            const erst = q.erst || d;
            if (ziele.has(k)) return { d: erst, i: -1 };
            neu.push({ x: ex, y: ey, erst });
          }
        }
        rand = neu;
      }
      return { d: 0, i: -1 };
    }

    // Der Pilot: welche Richtung – oder 0 (es rutscht noch, er denkt noch
    // denk ms nach dem letzten Zug, oder er weiss nicht weiter).
    function pilotWill(S, denk = 0) {
      if (S.aus || S.bahn) return 0;
      if (S.zuege > 0 && (S.tick - S.letzterZug <= K.EIN || (S.tick - S.letzterZug) * K.TAKT_MS < denk)) return 0;
      const s = suche(S);
      if (s.i >= 0) S.pk = s.i + 1;
      return s.d;
    }

    // Ein Spieler mit Kopf: Er denkt denk s (gestreut um streu) ab dem
    // letzten Zug – also auch schon während der Fahrt –, und mit fehl
    // wischt er falsch. Ohne Bild, für die Prüfung der Kurve.
    function spielen(saat, P = {}, bisMs = 400000) {
      const S = neuerLauf(saat);
      const r = wuerfel(((P.saat ?? 1) * 7919 + 13) >>> 0);
      const gauss = () => {
        const u = Math.max(1e-9, r()), v = r();
        return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
      };
      const denkt = () => Math.max(120, ((P.denk ?? 0.5) + gauss() * (P.streu ?? 0.1)) * 1000);
      let denk = denkt();
      let fehler = 0;
      while (!S.aus && S.ms < bisMs) {
        if (!P.nichts && !S.bahn) {
          let d = pilotWill(S, denk);
          if (d && P.fehl && r() < P.fehl) {
            const andere = [1, 2, 3, 4].filter((q) => q !== d && fahrt(S, S.x, S.y, q));
            if (andere.length) { d = andere[Math.floor(r() * andere.length)]; fehler += 1; }
          }
          if (d && ziehen(S, d)) denk = denkt();
        }
        schritt(S);
        S.ereignis.length = 0;
      }
      return { punkte: S.punkte, hoehe: S.hoehe, kristalle: S.kristalle, ms: S.ms, halle: S.halle, grund: S.grund, zuege: S.zuege, fehler };
    }

    // Was die Aufzeichnung trägt: c = Richtung + 10 × das Ende.
    const FLAGGE = { wasser: 1, zapfen: 2, loch: 3, eingebrochen: 4 };
    const GRUND = { 1: "wasser", 2: "zapfen", 3: "loch", 4: "eingebrochen" };

    return {
      K, DT, DX, DY, gegen, FREI, WAND, SCHNEE, ZAPFEN, DUENN, PFEIL, LOCH, ARTEN,
      wuerfel, saatFuer, mische, halleBei, tempo, knackBei, dichteBei, regeln, NEU,
      weltFuer, sichern, typW, pfeilVon, sperre, probe, neuerLauf, typ, kristallDa, fahrt,
      ende, ziehen, schritt, suche, pilotWill, spielen, FLAGGE, GRUND, schl,
    };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const TAU = Math.PI * 2;
  const { FREI, WAND, SCHNEE, ZAPFEN, DUENN, PFEIL, LOCH } = kern;

  const TOP_COUNT = 5;
  const ENDE_MS = 1500;           // so lange sieht man das Ende vor der Tafel
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.eispalast", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // Was eine neue Halle ankündigt.
  const HALLEN_TEXT = {
    2: "Schneehaufen bremsen dich mitten im Gang",
    3: "Eiszapfen – nicht hineinrutschen!",
    4: "Dünnes Eis trägt nur einmal – nicht stehen bleiben",
    5: "Pfeilplatten lenken dich um",
    6: "Fallen gleich neben dem Halt",
    7: "Der Weg führt auch abwärts",
  };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der es vorbei war
    dauer: 0,               // die Spielzeit dazu (s)
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    zugQ: [],               // Wische, die auf ihren Zug warten (höchstens zwei)
    ziel: { a: 0, b: 0, c: 0 },
    teile: [],              // Schnee, Splitter, Funken, Spritzer (Weltkoordinaten)
    stoss: null,            // der letzte Aufprall { t0, d, stark }
    stumpf: null,           // ein Wisch gegen die Wand { t0, d }
    banner: null,           // { h, t0 }
    kamera: 0,
    wackel: 0,
    neuling: false,
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let g = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klKulisse = null;
  let geisterLaeufe = new WeakMap();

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
  function ton(id, o = {}, pause = 40) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }

  function kulisseAn() {
    if (!klKulisse) klKulisse = klang()?.kulisse?.("eispalast.kulisse", { laut: 0.14 }) || null;
  }

  function kulisseAus() {
    klKulisse?.stop();
    klKulisse = null;
  }

  // ---------------------------------------------------------------------------
  // Was im Palast geschieht
  // ---------------------------------------------------------------------------
  function nachSchritt(S) {
    for (const e of S.ereignis) {
      if (e.art === "rutsch") {
        ton("eispalast.rutsch", { laut: 0.3, hoehe: 1.1 - Math.min(8, e.n) * 0.03 }, 0);
        state.stoss = null;
      } else if (e.art === "stoss") aufprall(e, false);
      else if (e.art === "schnee") aufprall(e, true);
      else if (e.art === "stumpf") {
        state.stumpf = { t0: state.zeit, d: e.d };
        ton("eispalast.stoss", { laut: 0.18, hoehe: 0.7 }, 60);
      } else if (e.art === "kristall") {
        ton("eispalast.kristall", { laut: 0.6, hoehe: 1 + Math.min(6, S.kristalle % 7) * 0.06 }, 0);
        kids()?.vibrate?.(6);
        stoesse(e.x + 0.5, e.y + 0.5, ruhig() ? 4 : 14, "funke");
      } else if (e.art === "pfeil") {
        ton("eispalast.pfeil", { laut: 0.45 }, 30);
        stoesse(e.x + 0.5, e.y + 0.5, ruhig() ? 2 : 6, "funke");
      } else if (e.art === "knacks") ton("eispalast.knacks", { laut: e.steht ? 0.7 : 0.4 }, 30);
      else if (e.art === "bruch") {
        ton("eispalast.bruch", { laut: 0.5, hoehe: 1.3 }, 0);
        stoesse(e.x + 0.5, e.y + 0.5, ruhig() ? 4 : 12, "splitter");
      } else if (e.art === "halle") {
        state.banner = { h: e.h, t0: state.zeit };
        ton("eispalast.halle", { laut: 0.55 }, 0);
        kids()?.vibrate?.([10, 40, 10]);
      } else if (e.art === "aus") sturz(e.grund, state.phase !== "spiel");
    }
    S.ereignis.length = 0;
    if (S.punkte !== state.punkte) {
      state.punkte = S.punkte;
      shell.setCount(state.punkte);
    }
  }

  function aufprall(e, weich) {
    state.stoss = { t0: state.zeit, d: e.d, weich, stark: Math.min(1, 0.35 + e.n * 0.1) };
    if (weich) {
      ton("eispalast.schnee", { laut: 0.55 }, 0);
      stoesse(state.S.fx + 0.5 + kern.DX[e.d] * 0.2, state.S.fy + 0.5 + kern.DY[e.d] * 0.2, ruhig() ? 4 : 16, "schnee");
    } else {
      ton("eispalast.stoss", { laut: 0.3 + state.stoss.stark * 0.35, hoehe: 0.9 + Math.random() * 0.2 }, 0);
      stoesse(state.S.fx + 0.5 + kern.DX[e.d] * 0.42, state.S.fy + 0.5 + kern.DY[e.d] * 0.42, ruhig() ? 3 : 9, "schnee");
      if (!ruhig()) state.wackel = Math.max(state.wackel, 0.6 * state.stoss.stark);
    }
    kids()?.vibrate?.(weich ? 5 : 8);
  }

  // Teilchen in Weltkoordinaten (Zellen; y aufwärts).
  function stoesse(x, y, n, art) {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * TAU;
      const v = art === "funke" ? 1.5 + Math.random() * 2.5 : art === "splitter" ? 1 + Math.random() * 2.5 : 0.6 + Math.random() * 1.8;
      state.teile.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + (art === "spritzer" ? 2.5 : 0), art,
        leben: art === "funke" ? 0.4 + Math.random() * 0.4 : 0.35 + Math.random() * 0.4, alt: 0, r: 0.03 + Math.random() * 0.05, dreh: Math.random() * TAU,
      });
    }
    if (state.teile.length > 260) state.teile.splice(0, state.teile.length - 260);
  }

  // Vorbei: Wasser, Zapfen oder Loch.
  function sturz(grund, nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    state.ziel = { a: S.zuege, b: S.letzterZug + 1, c: S.dir + 10 * (kern.FLAGGE[grund] || 1) };
    if (state.phase === "spiel") gegner?.takt(S.punkte, state.ziel);
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms / 1000;
    state.grund = grund;
    if (grund === "zapfen") {
      ton("eispalast.zapfen", { laut: 0.8 }, 0);
      stoesse(S.fx + 0.5, S.fy + 0.5, ruhig() ? 5 : 18, "splitter");
    } else {
      ton("eispalast.platsch", { laut: 0.75 }, 0);
      stoesse(S.fx + 0.5, S.fy + 0.5, ruhig() ? 5 : 22, "spritzer");
    }
    if (!ruhig()) state.wackel = 1.4;
    kids()?.vibrate?.([30, 40, 60]);
    if (nurBild || state.phase !== "spiel") return;
    state.zugQ = [];
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Die Hand: Wische werden zu Zügen, sobald das Hermelin steht
  // ---------------------------------------------------------------------------
  // a: wie viele Züge, b: im wievielten Schritt der letzte (+1), c: seine
  // Richtung + 10 × das Ende (kern.FLAGGE).
  function aufzeichnen() {
    const S = state.S;
    state.ziel = { a: S.zuege, b: S.letzterZug + 1, c: S.dir };
    gegner?.takt(S.punkte, state.ziel);
  }

  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      if (!S.bahn) {
        if (state.zugQ.length) {
          if (S.zuege === 0 || S.tick - S.letzterZug > K.EIN) {
            kern.ziehen(S, state.zugQ.shift());
            nachSchritt(S);
          }
        } else if (state.autopilot) {
          const d = kern.pilotWill(S, state.autopilot.denk ?? 260);
          if (d) { kern.ziehen(S, d); nachSchritt(S); }
        }
      }
      kern.schritt(S);
      nachSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) aufzeichnen();
    }
    if (S.aus) state.rest = 0;
  }

  function wisch(d) {
    if (!(d >= 1 && d <= 4)) return;
    if (state.phase === "zuschauen" || state.phase === "ende" || state.endet) return;
    if (state.phase === "bereit") {
      if (shell.live) return;
      losGehts();
    }
    if (state.phase !== "spiel" || state.autopilot) return;
    if (state.zugQ.length >= 2) return;
    state.zugQ.push(d);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Nach dem Ende läuft die Uhr weiter, und die Aufzeichnung hält das Ende
    // fest: So sieht man es beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, state.ziel);
    }
    nebenbei(dt);
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
  }

  function nebenbei(dt) {
    const S = state.S;
    // Die Kamera folgt dem Hermelin (es steht gut ein Drittel über dem Rand).
    if (S && view.c) {
      const sicht = (view.ph - view.oben) / view.c;
      const ziel = Math.max(-1.2, S.fy + 0.5 - sicht * 0.32);
      const k = state.kamera === null ? 1 : Math.min(1, dt * 5);
      state.kamera = state.kamera === null ? ziel : state.kamera + (ziel - state.kamera) * k;
    }
    state.wackel = Math.max(0, state.wackel - dt * 6);
    state.teile = state.teile.filter((t) => {
      t.alt += dt;
      if (t.art === "spritzer") t.vy -= 9 * dt;
      else if (t.art === "splitter") t.vy -= 4 * dt;
      else { t.vx *= 1 - Math.min(1, dt * 4); t.vy *= 1 - Math.min(1, dt * 4); }
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.dreh += dt * 6;
      return t.alt < t.leben;
    });
  }

  // ---------------------------------------------------------------------------
  // Bühne
  // ---------------------------------------------------------------------------
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, pw: 0, ph: 0, oben: 0, c: 0, h: 0, ox: 0 };

  function buildPlatz() {
    const platz = shell.el("div", "eip-platz");
    feld = shell.el("div", "eip-feld");
    canvas = document.createElement("canvas");
    canvas.className = "eip-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");
    platz.append(feld);
    return platz;
  }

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
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    canvas.width = view.pw;
    canvas.height = view.ph;
    view.oben = Math.round(frei * dpr);
    view.c = Math.max(12, Math.floor(Math.min(view.pw / K.BREIT, (view.ph - view.oben) / 13)));
    view.h = Math.round(view.c * 0.34);
    view.ox = Math.round((view.pw - K.BREIT * view.c) / 2);
    bilder = null;
    zeilen.clear();
  }

  // Bildschirm (Gerätepixel) einer Weltlage: x Spalte, y Zeile (aufwärts).
  const sx = (x) => view.ox + x * view.c;
  const sy = (y) => view.ph - (y - state.kamera) * view.c;

  // ---------------------------------------------------------------------------
  // Vorgemalt: Boden, Eisblöcke, Licht, Kristall, Wasser, Rand
  // ---------------------------------------------------------------------------
  let bilder = null;
  const zeilen = new Map();

  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  function alleBilder() {
    if (bilder) return bilder;
    const c = view.c;
    const r = kern.wuerfel(4242);
    bilder = {
      boden: [0, 1, 2, 3].map((v) => bodenBild(c, r, v)),
      eis: eisBild(c, r),
      front: frontBild(c, view.h, r),
      glut: glutBild(c * 1.6, "150,225,255"),
      glutWarm: glutBild(c * 1.3, "190,170,255"),
      glutRot: glutBild(c * 1.2, "255,90,140"),
      kristall: kristallBild(c),
      funkel: funkelBild(c * 0.34),
      duenn: duennBild(c, r),
      loch: lochBild(c, r),
      wasser: wasserBild(view.pw, c * 3, r),
      rand: randBild(),
      seite: view.ox > 2 ? seiteBild(view.ox, c * 6, c, r) : null,
    };
    return bilder;
  }

  function bodenBild(c, r, v) {
    const t = leinwand(c, c);
    const x = t.getContext("2d");
    const gr = x.createLinearGradient(0, 0, c * 0.4, c);
    gr.addColorStop(0, v % 2 ? "#0e2b52" : "#0c284c");
    gr.addColorStop(1, "#081c39");
    x.fillStyle = gr;
    x.fillRect(0, 0, c, c);
    // Ein Spiegelstreif im glatten Eis.
    x.globalAlpha = 0.05 + v * 0.012;
    x.fillStyle = "#cfeeff";
    x.beginPath();
    const a = r() * c;
    x.moveTo(a, 0); x.lineTo(a + c * 0.16, 0); x.lineTo(a + c * 0.16 - c * 0.55, c); x.lineTo(a - c * 0.55, c);
    x.fill();
    x.globalAlpha = 1;
    for (let i = 0; i < 12; i += 1) {
      x.fillStyle = `rgba(190,230,255,${(0.05 + r() * 0.12).toFixed(3)})`;
      x.beginPath();
      x.arc(r() * c, r() * c, c * (0.005 + r() * 0.012), 0, TAU);
      x.fill();
    }
    if (v === 3) {
      x.strokeStyle = "rgba(170,220,255,0.13)";
      x.lineWidth = Math.max(1, c * 0.01);
      x.beginPath();
      let px = c * (0.2 + r() * 0.3), py = c * 0.1;
      x.moveTo(px, py);
      for (let i = 0; i < 4; i += 1) { px += (r() - 0.3) * c * 0.25; py += c * 0.2; x.lineTo(px, py); }
      x.stroke();
    }
    x.strokeStyle = "rgba(0,6,20,0.22)";
    x.lineWidth = Math.max(1, c * 0.012);
    x.strokeRect(0, 0, c, c);
    return t;
  }

  // Das Gletschereis der Blöcke: eine grosse Fläche, die über die Zellen
  // hinweg weiterläuft (acht Zeilen hoch, oben und unten nahtlos) – helle und
  // tiefe Stellen, Adern, Bläschen, Reif.
  const EIS_ZEILEN = 8;
  function eisBild(c, r) {
    const w = K.BREIT * c, h = EIS_ZEILEN * c;
    const t = leinwand(w, h);
    const x = t.getContext("2d");
    x.fillStyle = "#1d5c98";
    x.fillRect(0, 0, w, h);
    const rund = (fn) => { for (const dy of [-h, 0, h]) fn(dy); };
    for (let i = 0; i < 34; i += 1) {
      const px = r() * w, py = r() * h, rr = c * (0.7 + r() * 2.2);
      const hell = r() < 0.55;
      const farbe = hell ? `rgba(130,215,255,${(0.1 + r() * 0.16).toFixed(3)})` : `rgba(6,26,66,${(0.16 + r() * 0.2).toFixed(3)})`;
      rund((dy) => {
        const gr = x.createRadialGradient(px, py + dy, 0, px, py + dy, rr);
        gr.addColorStop(0, farbe);
        gr.addColorStop(1, farbe.replace(/[\d.]+\)$/, "0)"));
        x.fillStyle = gr;
        x.fillRect(px - rr, py + dy - rr, rr * 2, rr * 2);
      });
    }
    x.lineCap = "round";
    for (let i = 0; i < 14; i += 1) {
      const pts = [[r() * w, r() * h]];
      for (let j = 0; j < 6; j += 1) {
        const [px, py] = pts[pts.length - 1];
        pts.push([px + (r() - 0.5) * c * 0.9, py + (r() - 0.3) * c * 0.7]);
      }
      x.strokeStyle = `rgba(225,248,255,${(0.1 + r() * 0.22).toFixed(3)})`;
      x.lineWidth = Math.max(1, c * (0.006 + r() * 0.014));
      rund((dy) => {
        x.beginPath();
        pts.forEach(([px, py], k) => (k ? x.lineTo(px, py + dy) : x.moveTo(px, py + dy)));
        x.stroke();
      });
    }
    for (let i = 0; i < 46; i += 1) {
      const px = r() * w, py = r() * h, br = c * (0.01 + r() * 0.03);
      x.strokeStyle = `rgba(235,250,255,${(0.2 + r() * 0.3).toFixed(3)})`;
      x.lineWidth = Math.max(1, c * 0.008);
      rund((dy) => { x.beginPath(); x.arc(px, py + dy, br, 0, TAU); x.stroke(); });
    }
    for (let i = 0; i < 520; i += 1) {
      x.fillStyle = `rgba(255,255,255,${(0.04 + r() * 0.16).toFixed(3)})`;
      x.fillRect(r() * w, r() * h, Math.max(1, c * 0.014), Math.max(1, c * 0.014));
    }
    return t;
  }

  function frontBild(c, h, r) {
    const t = leinwand(c, h);
    const x = t.getContext("2d");
    const gr = x.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#4b9ad6");
    gr.addColorStop(0.45, "#25649f");
    gr.addColorStop(1, "#103d70");
    x.fillStyle = gr;
    x.fillRect(0, 0, c, h);
    for (let i = 0; i < 9; i += 1) {
      x.fillStyle = `rgba(190,235,255,${(0.04 + r() * 0.12).toFixed(3)})`;
      x.fillRect(r() * c, 0, Math.max(1, c * (0.008 + r() * 0.02)), h * (0.5 + r() * 0.5));
    }
    // Licht, das unten durchs Eis auf den Boden fällt.
    const unten = x.createLinearGradient(0, h * 0.55, 0, h);
    unten.addColorStop(0, "rgba(120,230,255,0)");
    unten.addColorStop(1, "rgba(120,230,255,0.45)");
    x.fillStyle = unten;
    x.fillRect(0, 0, c, h);
    return t;
  }

  function glutBild(d, rgb) {
    const t = leinwand(d, d);
    const x = t.getContext("2d");
    const gr = x.createRadialGradient(d / 2, d / 2, 0, d / 2, d / 2, d / 2);
    gr.addColorStop(0, `rgba(${rgb},0.85)`);
    gr.addColorStop(0.25, `rgba(${rgb},0.35)`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = gr;
    x.fillRect(0, 0, d, d);
    return t;
  }

  function kristallBild(c) {
    const d = Math.round(c * 0.62);
    const t = leinwand(d, d);
    const x = t.getContext("2d");
    const m = d / 2;
    const pkt = (a, rr) => [m + Math.cos(a) * rr, m + Math.sin(a) * rr];
    // Ein sechseckiger Stein mit Facetten.
    const aussen = Array.from({ length: 6 }, (_, i) => pkt(-Math.PI / 2 + (i * TAU) / 6, m * 0.92));
    const innen = Array.from({ length: 6 }, (_, i) => pkt(-Math.PI / 2 + (i * TAU) / 6, m * 0.45));
    const farben = ["#f4d8ff", "#c79bff", "#8f6cf0", "#6b52d8", "#a785ff", "#e3c6ff"];
    for (let i = 0; i < 6; i += 1) {
      const j = (i + 1) % 6;
      x.fillStyle = farben[i];
      x.beginPath();
      x.moveTo(...aussen[i]); x.lineTo(...aussen[j]); x.lineTo(...innen[j]); x.lineTo(...innen[i]);
      x.closePath();
      x.fill();
    }
    const gr = x.createLinearGradient(0, 0, d, d);
    gr.addColorStop(0, "#ffffff");
    gr.addColorStop(1, "#b48cff");
    x.fillStyle = gr;
    x.beginPath();
    innen.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)));
    x.closePath();
    x.fill();
    x.strokeStyle = "rgba(60,30,120,0.7)";
    x.lineWidth = Math.max(1, d * 0.035);
    x.beginPath();
    aussen.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)));
    x.closePath();
    x.stroke();
    return t;
  }

  function funkelBild(d) {
    const t = leinwand(d, d);
    const x = t.getContext("2d");
    const m = d / 2;
    const gr = x.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.2, "rgba(220,245,255,0.6)");
    gr.addColorStop(1, "rgba(220,245,255,0)");
    x.fillStyle = gr;
    x.beginPath();
    x.moveTo(m, 0); x.quadraticCurveTo(m, m, d, m); x.quadraticCurveTo(m, m, m, d); x.quadraticCurveTo(m, m, 0, m); x.quadraticCurveTo(m, m, m, 0);
    x.fill();
    return t;
  }

  function duennBild(c, r) {
    const t = leinwand(c, c);
    const x = t.getContext("2d");
    const gr = x.createRadialGradient(c / 2, c / 2, c * 0.1, c / 2, c / 2, c * 0.7);
    gr.addColorStop(0, "rgba(4,22,44,0.85)");
    gr.addColorStop(1, "rgba(120,190,235,0.75)");
    x.fillStyle = gr;
    x.fillRect(c * 0.04, c * 0.04, c * 0.92, c * 0.92);
    x.strokeStyle = "rgba(230,248,255,0.75)";
    x.lineWidth = Math.max(1, c * 0.018);
    for (let i = 0; i < 5; i += 1) {
      x.beginPath();
      const a = (i / 5) * TAU + r() * 0.5;
      let px = c / 2, py = c / 2;
      x.moveTo(px, py);
      for (let j = 0; j < 3; j += 1) {
        px += Math.cos(a + (r() - 0.5) * 0.9) * c * 0.15;
        py += Math.sin(a + (r() - 0.5) * 0.9) * c * 0.15;
        x.lineTo(px, py);
      }
      x.stroke();
    }
    x.strokeStyle = "rgba(200,240,255,0.5)";
    x.strokeRect(c * 0.04, c * 0.04, c * 0.92, c * 0.92);
    return t;
  }

  function lochBild(c, r) {
    const t = leinwand(c, c);
    const x = t.getContext("2d");
    x.beginPath();
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * TAU;
      const rr = c * (0.36 + r() * 0.1);
      const px = c / 2 + Math.cos(a) * rr, py = c / 2 + Math.sin(a) * rr;
      if (i) x.lineTo(px, py); else x.moveTo(px, py);
    }
    x.closePath();
    const gr = x.createRadialGradient(c / 2, c * 0.45, 0, c / 2, c / 2, c * 0.45);
    gr.addColorStop(0, "#02101f");
    gr.addColorStop(0.7, "#06304d");
    gr.addColorStop(1, "#1c6a96");
    x.fillStyle = gr;
    x.fill();
    x.strokeStyle = "rgba(220,245,255,0.85)";
    x.lineWidth = Math.max(1, c * 0.03);
    x.stroke();
    return t;
  }

  function wasserBild(w, h, r) {
    const t = leinwand(w, h);
    const x = t.getContext("2d");
    x.strokeStyle = "rgba(170,240,255,0.5)";
    x.lineWidth = Math.max(1, h * 0.012);
    // Lichtnetz (Kaustik): gewellte Linien, kachelbar in y.
    for (let i = 0; i < 38; i += 1) {
      const y0 = r() * h, a = h * (0.02 + r() * 0.04), f = (1 + Math.floor(r() * 4)) * TAU / w, ph = r() * TAU;
      x.globalAlpha = 0.2 + r() * 0.5;
      x.beginPath();
      for (let px = 0; px <= w; px += Math.max(4, w / 60)) {
        const py = y0 + Math.sin(px * f + ph) * a;
        if (px) x.lineTo(px, py); else x.moveTo(px, py);
      }
      x.stroke();
    }
    x.globalAlpha = 1;
    return t;
  }

  function randBild() {
    const { pw, ph } = view;
    const t = leinwand(pw, ph);
    const x = t.getContext("2d");
    const gr = x.createRadialGradient(pw / 2, ph * 0.55, Math.min(pw, ph) * 0.3, pw / 2, ph * 0.55, Math.max(pw, ph) * 0.8);
    gr.addColorStop(0, "rgba(2,8,20,0)");
    gr.addColorStop(1, "rgba(2,8,20,0.6)");
    x.fillStyle = gr;
    x.fillRect(0, 0, pw, ph);
    // Oben verliert sich der Palast im Dunkel.
    const oben = x.createLinearGradient(0, view.oben, 0, view.oben + ph * 0.22);
    oben.addColorStop(0, "rgba(3,10,26,0.75)");
    oben.addColorStop(1, "rgba(3,10,26,0)");
    x.fillStyle = oben;
    x.fillRect(0, 0, pw, view.oben + ph * 0.22);
    return t;
  }

  // Die Seiten auf breiten Bildschirmen: Palastmauern mit Säulen und Licht.
  function seiteBild(w, h, c, r) {
    const t = leinwand(w, h);
    const x = t.getContext("2d");
    const gr = x.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, "#040c1c");
    gr.addColorStop(1, "#0c2647");
    x.fillStyle = gr;
    x.fillRect(0, 0, w, h);
    const bh = c * 0.75, bw = c * 1.5;
    for (let row = 0; row * bh < h; row += 1) {
      for (let col = -1; col * bw < w; col += 1) {
        const bx = col * bw + (row % 2 ? bw / 2 : 0), by = row * bh;
        const nah = clamp((bx + bw) / w, 0, 1);
        x.fillStyle = `rgba(90,150,210,${(0.05 + nah * 0.12 + r() * 0.04).toFixed(3)})`;
        x.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
        x.fillStyle = `rgba(200,235,255,${(0.04 + nah * 0.08).toFixed(3)})`;
        x.fillRect(bx + 2, by + 2, bw - 4, Math.max(1, c * 0.03));
      }
    }
    // Eine Säule am inneren Rand und eine Laterne.
    const sw = Math.min(w * 0.35, c * 0.7);
    const sg = x.createLinearGradient(w - sw, 0, w, 0);
    sg.addColorStop(0, "rgba(120,190,240,0.25)");
    sg.addColorStop(0.5, "rgba(200,240,255,0.35)");
    sg.addColorStop(1, "rgba(60,120,190,0.3)");
    x.fillStyle = sg;
    x.fillRect(w - sw, 0, sw, h);
    const lx = w - sw - c * 0.9, ly = h * 0.35;
    if (lx > c * 0.5) {
      const gl = x.createRadialGradient(lx, ly, 0, lx, ly, c * 1.6);
      gl.addColorStop(0, "rgba(170,230,255,0.55)");
      gl.addColorStop(1, "rgba(170,230,255,0)");
      x.fillStyle = gl;
      x.fillRect(lx - c * 1.6, ly - c * 1.6, c * 3.2, c * 3.2);
      x.fillStyle = "rgba(235,250,255,0.9)";
      x.beginPath(); x.arc(lx, ly, c * 0.12, 0, TAU); x.fill();
    }
    return t;
  }

  // ---------------------------------------------------------------------------
  // Eine Zeile des Palasts, vorgemalt: Boden, Blöcke, Schnee, Zapfen, Pfeile
  // ---------------------------------------------------------------------------
  function zeileBild(y) {
    const key = y;
    let z = zeilen.get(key);
    if (z) { zeilen.delete(key); zeilen.set(key, z); return z; }
    const B = alleBilder();
    const W = state.S.W;
    const c = view.c, h = view.h;
    const t = leinwand(K.BREIT * c, c + h);
    const x = t.getContext("2d");
    const lichter = [];
    t.lichter = lichter;
    const art = (xx, yy) => kern.typW(W, xx, yy);
    const reihe = Array.from({ length: K.BREIT }, (_, xx) => art(xx, y));
    const drueber = Array.from({ length: K.BREIT }, (_, xx) => art(xx, y + 1));
    const drunter = Array.from({ length: K.BREIT }, (_, xx) => art(xx, y - 1));
    const wand = (l, xx) => xx < 0 || xx >= K.BREIT || l[xx] === WAND;
    const zahl = (xx, k) => kern.mische(W.saat ^ 0x51ed, xx * 7 + k, y);
    const linie = Math.max(1, Math.round(c * 0.03));
    const band = (x0, y0, x1, y1, farbe, a) => {
      const gr = x.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, farbe.replace("A", a));
      gr.addColorStop(1, farbe.replace("A", "0"));
      return gr;
    };
    // Boden: glattes, dunkles Eis; die Wände leuchten hinein.
    for (let xx = 0; xx < K.BREIT; xx += 1) {
      if (reihe[xx] === WAND) continue;
      const X = xx * c;
      x.drawImage(B.boden[Math.floor(zahl(xx, 1) * 4)], X, h);
      if (wand(reihe, xx - 1)) { x.fillStyle = band(X, 0, X + c * 0.32, 0, "rgba(110,215,255,A)", "0.2"); x.fillRect(X, h, c * 0.32, c); }
      if (wand(reihe, xx + 1)) { x.fillStyle = band(X + c, 0, X + c * 0.68, 0, "rgba(110,215,255,A)", "0.14"); x.fillRect(X + c * 0.68, h, c * 0.32, c); }
      if (wand(drunter, xx)) { x.fillStyle = band(0, h + c, 0, h + c * 0.7, "rgba(110,215,255,A)", "0.12"); x.fillRect(X, h + c * 0.7, c, c * 0.3); }
      if (drueber[xx] === WAND) {
        // Hinter dem Block: sein Schatten, und Eiszapfen hängen herab.
        x.fillStyle = band(0, h, 0, h + c * 0.35, "rgba(0,6,22,A)", "0.6");
        x.fillRect(X, h, c, c * 0.35);
        x.fillStyle = "rgba(150,235,255,0.35)";
        x.fillRect(X, h, c, linie);
        const n = 2 + Math.floor(zahl(xx, 6) * 3);
        for (let i = 0; i < n; i += 1) {
          const px = X + c * (0.12 + (i + zahl(xx, 7 + i) * 0.6) * (0.76 / n));
          const lang = c * (0.07 + zahl(xx, 11 + i) * 0.11), br = c * 0.035;
          const gr = x.createLinearGradient(px, h, px, h + lang);
          gr.addColorStop(0, "rgba(190,240,255,0.95)");
          gr.addColorStop(1, "rgba(190,240,255,0.1)");
          x.fillStyle = gr;
          x.beginPath(); x.moveTo(px - br, h); x.lineTo(px + br, h); x.lineTo(px, h + lang); x.fill();
        }
      }
    }
    // Was auf dem Boden steht.
    for (let xx = 0; xx < K.BREIT; xx += 1) {
      const tt = reihe[xx];
      const X = xx * c;
      if (tt === SCHNEE) schneeMalen(x, X, h, c, zahl(xx, 2));
      else if (tt === PFEIL) pfeilMalen(x, X, h, c, kern.pfeilVon(W, xx, y));
      else if (tt === ZAPFEN) zapfenMalen(x, X, h, c, zahl(xx, 3), B);
    }
    // Die Blöcke: Gletschereis oben (über die Zellen hinweg), leuchtende
    // Kanten zum Gang, die Vorderseite.
    const ey = ((((-y) % EIS_ZEILEN) + EIS_ZEILEN) % EIS_ZEILEN) * c;
    for (let xx = 0; xx < K.BREIT; xx += 1) {
      if (reihe[xx] !== WAND) continue;
      const X = xx * c;
      x.drawImage(B.eis, X, ey, c, c, X, 0, c, c);
      if (!wand(drunter, xx)) x.drawImage(B.front, X, c);
      // Licht vom Gang her, das ins Eis streut.
      if (!wand(drueber, xx)) { x.fillStyle = band(0, 0, 0, c * 0.3, "rgba(150,230,255,A)", "0.3"); x.fillRect(X, 0, c, c * 0.3); }
      if (!wand(drunter, xx)) { x.fillStyle = band(0, c, 0, c * 0.65, "rgba(160,235,255,A)", "0.42"); x.fillRect(X, c * 0.65, c, c * 0.35); }
      if (!wand(reihe, xx - 1)) { x.fillStyle = band(X, 0, X + c * 0.3, 0, "rgba(150,230,255,A)", "0.3"); x.fillRect(X, 0, c * 0.3, c); }
      if (!wand(reihe, xx + 1)) { x.fillStyle = band(X + c, 0, X + c * 0.7, 0, "rgba(150,230,255,A)", "0.22"); x.fillRect(X + c * 0.7, 0, c * 0.3, c); }
      // Kanten.
      if (!wand(drueber, xx)) { x.fillStyle = "rgba(235,250,255,0.55)"; x.fillRect(X, 0, c, linie); }
      if (!wand(reihe, xx - 1)) { x.fillStyle = "rgba(235,250,255,0.6)"; x.fillRect(X, 0, linie, c); }
      if (!wand(reihe, xx + 1)) { x.fillStyle = "rgba(200,240,255,0.4)"; x.fillRect(X + c - linie, 0, linie, c); }
      if (!wand(drunter, xx)) {
        x.fillStyle = "rgba(255,255,255,0.95)";
        x.fillRect(X, c - linie, c, linie * 1.6);
      }
      // Licht im Eis, Eisfiguren.
      const z1 = zahl(xx, 5);
      const randLicht = (xx === 0 || xx === K.BREIT - 1) && ((y % 6) + 6) % 6 === 3;
      if (randLicht || z1 < 0.045) {
        lichter.push([X + c / 2, z1 < 0.015, randLicht ? 0.7 : 0.5, z1 * 40]);
        const kern2 = x.createRadialGradient(X + c / 2, c / 2, 0, X + c / 2, c / 2, c * 0.13);
        kern2.addColorStop(0, "rgba(255,255,255,1)");
        kern2.addColorStop(1, "rgba(200,240,255,0)");
        x.fillStyle = kern2;
        x.beginPath(); x.arc(X + c / 2, c / 2, c * 0.13, 0, TAU); x.fill();
      } else if (z1 < 0.09) figurMalen(x, X, 0, c, (z1 - 0.045) / 0.045 * 0.16);
      // Hallenmarken an der Mauer.
      if ((xx === 0 || xx === K.BREIT - 1) && y > 0 && y % K.HALLE === 0) {
        x.fillStyle = "rgba(6,22,48,0.7)";
        x.beginPath(); x.arc(X + c / 2, c / 2, c * 0.36, 0, TAU); x.fill();
        x.strokeStyle = "rgba(200,240,255,0.85)";
        x.lineWidth = Math.max(1, c * 0.035);
        x.stroke();
        x.fillStyle = "#e8f8ff";
        x.font = `800 ${Math.round(c * 0.38)}px system-ui, sans-serif`;
        x.textAlign = "center";
        x.textBaseline = "middle";
        x.fillText(String(y / K.HALLE + 1), X + c / 2, c / 2 + c * 0.02);
      }
    }
    z = t;
    zeilen.set(key, z);
    if (zeilen.size > 90) zeilen.delete(zeilen.keys().next().value);
    return z;
  }

  function schneeMalen(x, X, h, c, z) {
    const cx = X + c / 2, cy = h + c * 0.52;
    x.fillStyle = "rgba(0,10,30,0.35)";
    x.beginPath(); x.ellipse(cx + c * 0.04, cy + c * 0.17, c * 0.44, c * 0.2, 0, 0, TAU); x.fill();
    const gr = x.createRadialGradient(cx - c * 0.12, cy - c * 0.22, c * 0.05, cx, cy, c * 0.5);
    gr.addColorStop(0, "#ffffff");
    gr.addColorStop(0.6, "#dcebf7");
    gr.addColorStop(1, "#93b4d4");
    x.fillStyle = gr;
    x.beginPath();
    x.moveTo(cx - c * 0.45, cy + c * 0.14);
    x.bezierCurveTo(cx - c * 0.46, cy - c * 0.2, cx - c * 0.2, cy - c * 0.42, cx + (z - 0.5) * c * 0.1, cy - c * 0.4);
    x.bezierCurveTo(cx + c * 0.25, cy - c * 0.4, cx + c * 0.48, cy - c * 0.18, cx + c * 0.45, cy + c * 0.14);
    x.quadraticCurveTo(cx, cy + c * 0.3, cx - c * 0.45, cy + c * 0.14);
    x.fill();
    x.fillStyle = "rgba(255,255,255,0.9)";
    for (let i = 0; i < 4; i += 1) {
      x.beginPath();
      x.arc(cx + Math.cos(i * 2.1 + z * 6) * c * 0.22, cy - c * 0.1 + Math.sin(i * 1.7) * c * 0.12, c * 0.018, 0, TAU);
      x.fill();
    }
  }

  function pfeilMalen(x, X, h, c, d) {
    const cx = X + c / 2, cy = h + c / 2;
    x.fillStyle = "rgba(10,40,80,0.8)";
    x.strokeStyle = "rgba(140,220,255,0.6)";
    x.lineWidth = Math.max(1, c * 0.03);
    const r = c * 0.4;
    x.beginPath();
    x.moveTo(cx - r, cy - r * 0.7); x.lineTo(cx - r * 0.7, cy - r); x.lineTo(cx + r * 0.7, cy - r); x.lineTo(cx + r, cy - r * 0.7);
    x.lineTo(cx + r, cy + r * 0.7); x.lineTo(cx + r * 0.7, cy + r); x.lineTo(cx - r * 0.7, cy + r); x.lineTo(cx - r, cy + r * 0.7);
    x.closePath();
    x.fill();
    x.stroke();
    x.save();
    x.translate(cx, cy);
    x.rotate([0, -Math.PI / 2, 0, Math.PI / 2, Math.PI][d] || 0);
    x.strokeStyle = "rgba(170,240,255,0.95)";
    x.lineWidth = Math.max(1.5, c * 0.07);
    x.lineCap = "round";
    x.lineJoin = "round";
    for (const o of [-0.14, 0.12]) {
      x.beginPath();
      x.moveTo((o - 0.1) * c, -0.18 * c); x.lineTo((o + 0.1) * c, 0); x.lineTo((o - 0.1) * c, 0.18 * c);
      x.stroke();
    }
    x.restore();
  }

  function zapfenMalen(x, X, h, c, z, B) {
    x.globalCompositeOperation = "lighter";
    x.globalAlpha = 0.6;
    x.drawImage(B.glutRot, X + c / 2 - B.glutRot.width / 2, h + c * 0.65 - B.glutRot.height / 2);
    x.globalAlpha = 1;
    x.globalCompositeOperation = "source-over";
    const spitzen = [[0.28, 0.66, 0.62], [0.7, 0.68, 0.55], [0.5, 0.86, 0.98], [0.33, 0.9, 0.5], [0.68, 0.92, 0.66]];
    for (const [ax, ay, hh] of spitzen) {
      const bx = X + (ax + (z - 0.5) * 0.06) * c, by = h + ay * c, w = c * 0.12, top = by - hh * c * 0.85;
      const gr = x.createLinearGradient(bx - w, 0, bx + w, 0);
      gr.addColorStop(0, "#f2fbff");
      gr.addColorStop(0.5, "#a9dcfa");
      gr.addColorStop(1, "#4f8cc4");
      x.fillStyle = gr;
      x.strokeStyle = "rgba(8,24,52,0.9)";
      x.lineWidth = Math.max(1, c * 0.022);
      x.beginPath();
      x.moveTo(bx - w, by); x.lineTo(bx, top); x.lineTo(bx + w, by);
      x.quadraticCurveTo(bx, by + w * 0.5, bx - w, by);
      x.fill();
      x.stroke();
      x.fillStyle = "rgba(255,120,160,0.9)";
      x.beginPath(); x.arc(bx, top + c * 0.03, c * 0.018, 0, TAU); x.fill();
    }
  }

  // Eisfiguren im Block: ein Stern, eine Kugel, eine Eisblume.
  function figurMalen(x, X, Y, c, z) {
    const cx = X + c / 2, cy = Y + c / 2;
    x.strokeStyle = "rgba(235,250,255,0.32)";
    x.lineWidth = Math.max(1, c * 0.025);
    x.lineCap = "round";
    if (z < 0.1) {
      for (let i = 0; i < 6; i += 1) {
        const a = (i * TAU) / 6;
        x.beginPath();
        x.moveTo(cx, cy);
        x.lineTo(cx + Math.cos(a) * c * 0.3, cy + Math.sin(a) * c * 0.3);
        x.moveTo(cx + Math.cos(a) * c * 0.18, cy + Math.sin(a) * c * 0.18);
        x.lineTo(cx + Math.cos(a + 0.5) * c * 0.25, cy + Math.sin(a + 0.5) * c * 0.25);
        x.stroke();
      }
    } else if (z < 0.13) {
      const gr = x.createRadialGradient(cx - c * 0.08, cy - c * 0.08, 0, cx, cy, c * 0.26);
      gr.addColorStop(0, "rgba(255,255,255,0.9)");
      gr.addColorStop(1, "rgba(120,190,240,0.2)");
      x.fillStyle = gr;
      x.beginPath(); x.arc(cx, cy, c * 0.24, 0, TAU); x.fill();
      x.stroke();
    } else {
      for (let i = 0; i < 5; i += 1) {
        const a = (i * TAU) / 5 - Math.PI / 2;
        x.beginPath();
        x.ellipse(cx + Math.cos(a) * c * 0.14, cy + Math.sin(a) * c * 0.14, c * 0.13, c * 0.06, a, 0, TAU);
        x.stroke();
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Zeichnen, Zeile um Zeile von hinten (oben) nach vorn (unten)
  // ---------------------------------------------------------------------------
  function zeichneBesondere(y, top) {
    const S = state.S, W = S.W, B = bilder, c = view.c;
    for (const xx of W.sZeilen.get(y) || []) {
      const X = sx(xx);
      const k = kern.schl(xx, y);
      const t = kern.typW(W, xx, y);
      if (S.loecher.has(k)) {
        g.drawImage(B.loch, X, top);
        const u = (state.zeit * 0.7 + xx * 0.3) % 1;
        g.strokeStyle = `rgba(150,220,255,${(0.4 * (1 - u)).toFixed(3)})`;
        g.lineWidth = Math.max(1, c * 0.02);
        g.beginPath(); g.ellipse(X + c / 2, top + c / 2, c * 0.12 + u * c * 0.2, (c * 0.12 + u * c * 0.2) * 0.7, 0, 0, TAU); g.stroke();
      } else if (t === DUENN) {
        const steht = S.knack > 0 && S.x === xx && S.y === y && !S.bahn;
        const k2 = steht ? 1 - S.knack / Math.max(1, S.knackVoll) : 0;
        const zit = steht ? (Math.random() - 0.5) * c * 0.03 * k2 : 0;
        g.globalAlpha = 0.85;
        g.drawImage(B.duenn, X + zit, top);
        if (steht) {
          g.globalAlpha = k2;
          g.fillStyle = "rgba(4,18,36,0.7)";
          g.fillRect(X + c * 0.08, top + c * 0.08, c * 0.84, c * 0.84);
          g.globalAlpha = 0.5 + 0.5 * k2;
          g.drawImage(B.duenn, X - zit, top);
        }
        g.globalAlpha = 1;
      } else if (t === PFEIL) {
        const d = kern.pfeilVon(W, xx, y);
        const u = (state.zeit * 1.8) % 1;
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = 0.5 * Math.sin(u * Math.PI);
        g.drawImage(B.glut, X + c / 2 - B.glut.width / 4 + kern.DX[d] * (u - 0.5) * c * 0.5, top + c / 2 - B.glut.height / 4 - kern.DY[d] * (u - 0.5) * c * 0.5, B.glut.width / 2, B.glut.height / 2);
        g.globalAlpha = 1;
        g.globalCompositeOperation = "source-over";
      }
    }
  }

  function zeichneKristalle(y, top) {
    const S = state.S, W = S.W, B = bilder, c = view.c;
    for (const xx of W.kZeilen.get(y) || []) {
      if (!kern.kristallDa(S, xx, y)) continue;
      const X = sx(xx) + c / 2;
      const hb = Math.sin(state.zeit * 3 + xx * 1.3 + y) * c * 0.05;
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.5 + 0.2 * Math.sin(state.zeit * 4 + y);
      g.drawImage(B.glutWarm, X - B.glutWarm.width / 2, top + c / 2 - B.glutWarm.height / 2 - c * 0.1);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
      g.fillStyle = "rgba(0,10,30,0.35)";
      g.beginPath(); g.ellipse(X, top + c * 0.78, c * 0.18, c * 0.06, 0, 0, TAU); g.fill();
      g.drawImage(B.kristall, X - B.kristall.width / 2, top + c * 0.42 - B.kristall.height / 2 + hb);
    }
  }

  // Raureif, der auf den Blöcken glitzert.
  function zeichneGlitzern(y, top) {
    if (ruhig()) return;
    const W = state.S.W, B = bilder, c = view.c;
    for (let i = 0; i < 2; i += 1) {
      const z = kern.mische(W.saat ^ 0xf00d, i, y);
      const xx = Math.floor(z * K.BREIT);
      if (kern.typW(W, xx, y) !== WAND) continue;
      const a = Math.sin(state.zeit * (1.3 + z) + z * 40);
      if (a < 0.6) continue;
      const s = (a - 0.6) / 0.4;
      const d = B.funkel.width * (0.5 + s * 0.8);
      g.globalAlpha = s;
      g.drawImage(B.funkel, sx(xx) + c * (0.2 + kern.mische(i, xx, y) * 0.6) - d / 2, top - view.h + c * (0.2 + z * 0.6) - d / 2, d, d);
      g.globalAlpha = 1;
    }
  }

  // Das Hermelin, von oben: weisser Körper, Ohren, Augen, der Schwanz mit
  // schwarzer Spitze. Es schaut in Richtung d; lang beim Rutschen, gestaucht
  // beim Aufprall.
  const WINKEL = [0, -Math.PI / 2, 0, Math.PI / 2, Math.PI];
  function hermelinMalen(px, py, d, c, o = {}) {
    const lang = o.lang ?? 1, breit = o.breit ?? 1, alpha = o.alpha ?? 1;
    g.save();
    g.translate(px, py);
    g.globalAlpha = 0.35 * alpha;
    g.fillStyle = "#000a1e";
    g.beginPath(); g.ellipse(0, c * 0.16, c * 0.42 * (d === 2 || d === 4 ? lang : breit), c * 0.15, 0, 0, TAU); g.fill();
    g.globalAlpha = alpha;
    g.rotate(WINKEL[d] || 0);
    g.scale(lang * (o.gross ?? 1) * 1.32, breit * (o.gross ?? 1) * 1.32);
    const wedel = o.wedel ?? 0;
    // Schwanz.
    g.lineCap = "round";
    g.strokeStyle = o.farbe || "#f4f8fc";
    g.lineWidth = c * 0.085;
    g.beginPath();
    g.moveTo(-c * 0.22, 0);
    g.quadraticCurveTo(-c * 0.4, wedel * c * 0.12, -c * 0.47, wedel * c * 0.2);
    g.stroke();
    g.strokeStyle = "#0a0f18";
    g.lineWidth = c * 0.1;
    g.beginPath();
    g.moveTo(-c * 0.46, wedel * c * 0.19);
    g.lineTo(-c * 0.56, wedel * c * 0.27);
    g.stroke();
    // Körper.
    const gr = g.createLinearGradient(-c * 0.1, -c * 0.16, c * 0.1, c * 0.16);
    gr.addColorStop(0, "#ffffff");
    gr.addColorStop(1, o.farbe ? o.farbe : "#c9dcef");
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(-c * 0.03, 0, c * 0.27, c * 0.145, 0, 0, TAU); g.fill();
    // Pfötchen.
    g.fillStyle = "#e3edf7";
    for (const [fx, fy] of [[0.12, 0.13], [0.12, -0.13], [-0.16, 0.12], [-0.16, -0.12]]) {
      g.beginPath(); g.ellipse(fx * c, fy * c, c * 0.045, c * 0.03, 0, 0, TAU); g.fill();
    }
    // Kopf.
    g.fillStyle = "#ffffff";
    g.beginPath(); g.arc(c * 0.23, 0, c * 0.12, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(c * 0.33, 0, c * 0.07, c * 0.055, 0, 0, TAU); g.fill();
    // Ohren.
    for (const s of [1, -1]) {
      g.fillStyle = "#ffffff";
      g.beginPath(); g.arc(c * 0.17, s * c * 0.1, c * 0.05, 0, TAU); g.fill();
      g.fillStyle = "#f2b8c6";
      g.beginPath(); g.arc(c * 0.17, s * c * 0.1, c * 0.025, 0, TAU); g.fill();
    }
    // Augen und Nase.
    g.fillStyle = "#0a0f18";
    for (const s of [1, -1]) { g.beginPath(); g.arc(c * 0.28, s * c * 0.055, c * 0.024, 0, TAU); g.fill(); }
    g.fillStyle = "#ffffff";
    for (const s of [1, -1]) { g.beginPath(); g.arc(c * 0.285, s * c * 0.05 - c * 0.006, c * 0.008, 0, TAU); g.fill(); }
    g.fillStyle = "#e48aa0";
    g.beginPath(); g.arc(c * 0.4, 0, c * 0.022, 0, TAU); g.fill();
    g.restore();
  }

  function zeichneHermelin() {
    const S = state.S, c = view.c;
    const px = sx(S.fx + 0.5), py = sy(S.fy + 0.5);
    let lang = 1, breit = 1, gross = 1, alpha = 1;
    const t = state.zeit;
    if (S.bahn) { lang = 1.14; breit = 0.88; }
    else if (state.stoss && t - state.stoss.t0 < 0.3) {
      const u = (t - state.stoss.t0) / 0.3;
      const f = Math.exp(-u * 4) * Math.cos(u * 11) * (state.stoss.weich ? 0.12 : 0.24) * (0.5 + state.stoss.stark * 0.5);
      lang = 1 - f;
      breit = 1 + f * 0.8;
    } else if (!S.aus) {
      const atem = Math.sin(t * 3.2) * 0.025;
      lang = 1 + atem;
      breit = 1 - atem;
    }
    let ox = 0, oy = 0;
    if (state.stumpf && t - state.stumpf.t0 < 0.15) {
      const u = Math.sin(((t - state.stumpf.t0) / 0.15) * Math.PI) * c * 0.06;
      ox = kern.DX[state.stumpf.d] * u;
      oy = -kern.DY[state.stumpf.d] * u;
    }
    if (S.aus && state.endet) {
      const u = clamp((t - state.endet) / 0.6, 0, 1);
      if (S.grund === "loch" || S.grund === "eingebrochen") { gross = 1 - u * 0.75; alpha = 1 - u; }
      else if (S.grund === "wasser") { alpha = 1 - u * 0.6; oy += Math.sin(t * 5) * c * 0.03; }
      else alpha = 1 - u * 0.3;
    }
    const wedel = Math.sin(t * (S.bahn ? 14 : 2.4)) * (S.bahn ? 0.5 : 0.8);
    hermelinMalen(px + ox, py + oy, S.blick, c, { lang, breit, gross, alpha, wedel });
    if (S.aus && S.grund === "zapfen" && state.endet && t - state.endet < 0.25) {
      g.fillStyle = `rgba(255,80,120,${(0.5 * (1 - (t - state.endet) / 0.25)).toFixed(3)})`;
      g.beginPath(); g.arc(px, py, c * 0.5, 0, TAU); g.fill();
    }
  }

  function zeichneTeile() {
    const c = view.c;
    for (const t of state.teile) {
      const u = t.alt / t.leben;
      const X = sx(t.x), Y = sy(t.y);
      if (t.art === "funke") {
        g.globalAlpha = 1 - u;
        const d = bilder.funkel.width * (0.4 + (1 - u) * 0.6);
        g.drawImage(bilder.funkel, X - d / 2, Y - d / 2, d, d);
      } else if (t.art === "splitter") {
        g.globalAlpha = 1 - u;
        g.fillStyle = "#d9f3ff";
        g.save();
        g.translate(X, Y);
        g.rotate(t.dreh);
        g.beginPath(); g.moveTo(0, -t.r * c); g.lineTo(t.r * c * 0.6, t.r * c * 0.6); g.lineTo(-t.r * c * 0.6, t.r * c * 0.4); g.fill();
        g.restore();
      } else {
        g.globalAlpha = (1 - u) * (t.art === "spritzer" ? 0.85 : 0.95);
        g.fillStyle = t.art === "spritzer" ? "#a8ecff" : "#f4fbff";
        g.beginPath(); g.arc(X, Y, t.r * c * (1 + u * 0.8), 0, TAU); g.fill();
      }
    }
    g.globalAlpha = 1;
  }

  function zeichneWasser() {
    const S = state.S, B = bilder, c = view.c;
    const { pw, ph } = view;
    const Y = sy(S.wasser);
    const t = state.zeit;
    if (Y < ph + c) {
      const oben = Math.max(view.oben - c, Y);
      const gr = g.createLinearGradient(0, oben, 0, ph);
      gr.addColorStop(0, "rgba(40,150,200,0.55)");
      gr.addColorStop(Math.min(1, (c * 3) / Math.max(1, ph - oben)), "rgba(12,70,120,0.78)");
      gr.addColorStop(1, "rgba(4,24,52,0.92)");
      g.fillStyle = gr;
      g.fillRect(0, oben, pw, ph - oben);
      // Lichtnetz unter Wasser.
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.28;
      const th = B.wasser.height;
      const versatz = ((t * c * 0.35) % th + th) % th;
      for (let y = oben - versatz; y < ph; y += th) g.drawImage(B.wasser, Math.sin(t * 0.7) * c * 0.2, y);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
      // Die Oberfläche: Wellen, Schaum, Glanz.
      if (Y > view.oben - c) {
        g.beginPath();
        const schritt = Math.max(6, pw / 48);
        for (let x = 0; x <= pw + schritt; x += schritt) {
          const w = Math.sin(x / (c * 0.9) + t * 2.2) * c * 0.06 + Math.sin(x / (c * 0.37) - t * 3.1) * c * 0.025;
          if (x) g.lineTo(x, Y + w); else g.moveTo(x, Y + w);
        }
        g.lineWidth = Math.max(2, c * 0.07);
        g.strokeStyle = "rgba(210,250,255,0.85)";
        g.stroke();
        g.lineWidth = Math.max(1, c * 0.025);
        g.strokeStyle = "rgba(255,255,255,0.9)";
        g.stroke();
        g.fillStyle = "rgba(255,255,255,0.7)";
        for (let i = 0; i < 9; i += 1) {
          const x = ((i * 0.137 + t * 0.05 * (i % 2 ? 1 : -1)) % 1 + 1) % 1 * pw;
          g.beginPath(); g.ellipse(x, Y + c * 0.1, c * 0.18, c * 0.025, 0, 0, TAU); g.fill();
        }
      }
    }
    // Wie nah das Wasser ist, auch wenn man es nicht sieht.
    const luecke = S.fy - S.wasser;
    if (!S.aus && Y > ph && state.phase !== "bereit") {
      const k = clamp(1 - (luecke - 4) / 10, 0, 1);
      const gr = g.createLinearGradient(0, ph - c * 1.2, 0, ph);
      gr.addColorStop(0, "rgba(60,190,240,0)");
      gr.addColorStop(1, `rgba(60,190,240,${(0.15 + 0.45 * k).toFixed(3)})`);
      g.fillStyle = gr;
      g.fillRect(0, ph - c * 1.2, pw, c * 1.2);
      g.fillStyle = "rgba(220,248,255,0.9)";
      g.font = `700 ${Math.round(c * 0.34)}px system-ui, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "bottom";
      g.fillText(`▼ Wasser ${Math.max(0, Math.round(luecke))} m`, pw / 2, ph - c * 0.15);
    }
  }

  function zeichneBanner() {
    const b = state.banner;
    if (!b) return;
    const u = state.zeit - b.t0;
    if (u > 3) { state.banner = null; return; }
    const a = Math.min(1, u / 0.25) * Math.min(1, (3 - u) / 0.5);
    const { pw, c } = view;
    const y = view.oben + (view.ph - view.oben) * 0.16;
    g.globalAlpha = a;
    const text = HALLEN_TEXT[b.h] || "Das Wasser steigt schneller";
    g.font = `800 ${Math.round(c * 0.8)}px system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const breit = Math.max(g.measureText(`Halle ${b.h}`).width, (() => { g.font = `600 ${Math.round(c * 0.36)}px system-ui, sans-serif`; return g.measureText(text).width; })());
    const bw = Math.min(pw * 0.94, breit + c * 1.2);
    g.fillStyle = "rgba(4,16,36,0.72)";
    g.fillRect(pw / 2 - bw / 2, y - c * 0.75, bw, c * 1.55);
    g.fillStyle = "rgba(160,230,255,0.9)";
    g.fillRect(pw / 2 - bw / 2, y - c * 0.75, bw, Math.max(1, c * 0.04));
    g.fillRect(pw / 2 - bw / 2, y + c * 0.8 - Math.max(1, c * 0.04), bw, Math.max(1, c * 0.04));
    g.fillStyle = "#eefaff";
    g.font = `800 ${Math.round(c * 0.8)}px system-ui, sans-serif`;
    g.fillText(`Halle ${b.h}`, pw / 2, y - c * 0.18);
    g.fillStyle = "#a8e4ff";
    g.font = `600 ${Math.round(c * 0.36)}px system-ui, sans-serif`;
    const passt = Math.min(1, (bw - c * 0.4) / Math.max(1, g.measureText(text).width));
    g.save();
    g.translate(pw / 2, y + c * 0.42);
    g.scale(passt, passt);
    g.fillText(text, 0, 0);
    g.restore();
    g.globalAlpha = 1;
  }

  // Vor dem ersten Zug: ein Pfeil zeigt, wohin es geht.
  function zeichneHinweis() {
    if (state.phase !== "bereit" || !state.S) return;
    const S = state.S, c = view.c;
    const px = sx(S.fx + 0.5), py = sy(S.fy + 0.5);
    const u = (state.zeit * 1.2) % 1;
    g.strokeStyle = `rgba(200,245,255,${(0.9 * (1 - u)).toFixed(3)})`;
    g.lineWidth = Math.max(2, c * 0.08);
    g.lineCap = "round";
    g.lineJoin = "round";
    const y0 = py - c * (0.7 + u * 0.9);
    g.beginPath();
    g.moveTo(px - c * 0.22, y0 + c * 0.2); g.lineTo(px, y0); g.lineTo(px + c * 0.22, y0 + c * 0.2);
    g.stroke();
  }

  const leer = (S) => { S.ereignis.length = 0; };
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const ms = state.S.ms, c = view.c;
    const zeigen = [];
    orte.forEach((o) => {
      if (o.ziel) return;
      if (!o.lauf?.ort || !Number.isInteger(o.lauf?.saat) || o.lauf.saat !== zufall.saat?.()) return;
      let Sg = geisterLaeufe.get(o.lauf);
      if (!Sg) { Sg = kern.neuerLauf(state.S.saat); geisterLaeufe.set(o.lauf, Sg); }
      nachspielen(Sg, o.lauf, Math.min(ms, o.lauf.dauer || ms), leer, 4000);
      const px = sx(Sg.fx + 0.5), py = sy(Sg.fy + 0.5);
      if (py < -c || py > view.ph + c) return;
      g.strokeStyle = o.farbe;
      g.globalAlpha = 0.7 * o.blass;
      g.lineWidth = Math.max(1.5, c * 0.04);
      g.beginPath(); g.arc(px, py, c * 0.36, 0, TAU); g.stroke();
      g.globalAlpha = 1;
      hermelinMalen(px, py, Sg.blick, c, { alpha: 0.45 * o.blass, lang: Sg.bahn ? 1.12 : 1, breit: Sg.bahn ? 0.9 : 1 });
      zeigen.push({ ...o, sx: px / view.dpr, sy: (py - c * 0.5) / view.dpr });
    });
    if (!zeigen.length) return;
    g.save();
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    window.LernappGeist.namen(g, zeigen, { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    const B = alleBilder();
    const S = state.S, c = view.c, h = view.h;
    if (state.kamera === null) nebenbei(0);
    const wack = state.wackel > 0 ? state.wackel * c * 0.05 : 0;
    g.setTransform(1, 0, 0, 1, wack ? (Math.random() - 0.5) * wack : 0, wack ? (Math.random() - 0.5) * wack : 0);
    g.fillStyle = "#050d1f";
    g.fillRect(-4, -4, view.pw + 8, view.ph + 8);
    // Die Seiten auf breiten Bildschirmen (ziehen langsamer mit).
    if (B.seite) {
      const th = B.seite.height;
      const v = ((state.kamera * c * 0.6) % th + th) % th;
      for (let y = -th + v; y < view.ph; y += th) {
        g.drawImage(B.seite, 0, y);
        g.save();
        g.translate(view.pw, 0);
        g.scale(-1, 1);
        g.drawImage(B.seite, 0, y);
        g.restore();
      }
    }
    const unten = Math.floor(state.kamera) - 2;
    const oben = Math.ceil(state.kamera + view.ph / c) + 1;
    const zeile = Math.round(S.fy);
    const lichter = [];
    for (let y = oben; y >= unten; y -= 1) {
      const top = sy(y + 1);
      const bild = zeileBild(y);
      g.drawImage(bild, view.ox, top - h);
      for (const l of bild.lichter) lichter.push([view.ox + l[0], top - h + c / 2, l[1], l[2], l[3]]);
      zeichneBesondere(y, top);
      zeichneKristalle(y, top);
      if (y === zeile) { zeichneGeister(); zeichneHermelin(); }
      zeichneGlitzern(y, top);
    }
    // Das Licht in den Blöcken, weich über allem (es flackert kaum).
    g.globalCompositeOperation = "lighter";
    for (const [lx, ly, warm, a, ph] of lichter) {
      const gl = warm ? B.glutWarm : B.glut;
      g.globalAlpha = a * (0.9 + 0.1 * Math.sin(state.zeit * 2.1 + ph));
      g.drawImage(gl, lx - gl.width / 2, ly - gl.height / 2);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    zeichneTeile();
    zeichneHinweis();
    zeichneWasser();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(B.rand, 0, 0);
    zeichneBanner();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf: Dasselbe Hermelin rutscht Schritt für Schritt
  // neu, und jeder Zug fällt in den Schritt, in dem er damals kam.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }

  // Einen aufgezeichneten Lauf bis zur Zeit bis (ms) nachspielen: Vor jedem
  // Schritt schaut er in die Probe, die den Schritt enthält – zählt sie einen
  // Zug mehr, und fiel der letzte in diesen Schritt, wird hier gezogen (in
  // die Richtung, die c trägt).
  function nachspielen(S, lauf, bis, jeSchritt, max = 2000) {
    const probe = K.TAKT_MS * K.EIN;
    let n = 0;
    while (!S.aus && S.ms + K.TAKT_MS <= bis + 1e-6 && n < max) {
      if (S.tick > 0 && S.tick % K.EIN === 0) {
        const f = Math.floor((Math.round(lauf.ort(S.ms)?.c) || 0) / 10);
        // Damals war hier Schluss.
        if (f && kern.GRUND[f]) { kern.ende(S, kern.GRUND[f]); jeSchritt(S); break; }
      }
      const o = lauf.ort(probe * (Math.floor(S.tick / K.EIN) + 1));
      if (o && Math.round(o.a) > S.zuege && Math.round(o.b) === S.tick + 1) {
        kern.ziehen(S, (Math.round(o.c) || 0) % 10);
        jeSchritt(S);
        if (S.aus) break;
      }
      kern.schritt(S);
      jeSchritt(S);
      n += 1;
    }
  }

  function zuschauenTakt() {
    const lauf = zuschauer?.lauf;
    const S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    if (!state.endet) nachspielen(S, lauf, t, nachSchritt);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Wisch (er ist zugleich der erste Zug) –
  // oder im Live-Modus zum gemeinsamen Start.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    state.zugQ = [];
    shell.setPhase("play");
    aufzeichnen();
    gegner?.los();
    kulisseAn();
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(Math.floor(zufall.zahl() * 4294967296));
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.rest = 0;
    state.zugQ = [];
    state.ziel = { a: 0, b: 0, c: 0 };
    state.teile = [];
    state.stoss = null;
    state.stumpf = null;
    state.banner = null;
    state.kamera = null;
    state.wackel = 0;
    state.neuling = !(Number(store.read()?.runs) >= 3);
    geisterLaeufe = new WeakMap();
    zeilen.clear();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt eip-prompt", "Wische – das Hermelin rutscht, bis es anstösst. Klettere Gang um Gang nach oben, bevor dich das Schmelzwasser einholt.");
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
    const dauer = Math.min(900, 200 + ziel * 4);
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

  const GRUND_TEXT = {
    wasser: "Vom Schmelzwasser eingeholt",
    zapfen: "In einen Eiszapfen gerutscht",
    loch: "Ins Eisloch gerutscht",
    eingebrochen: "Auf dünnem Eis eingebrochen",
    zeit: "",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    state.zugQ = [];
    const S = state.S;
    const punkte = S.punkte;
    state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Unter der Zahl, wie sie zustande kam: die Höhe und die Kristalle.
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${S.hoehe} Meter hoch`, punkte: S.hoehe },
        { was: `${S.kristalle} ${S.kristalle === 1 ? "Kristall" : "Kristalle"}`, mal: `× ${K.KRISTALL}`, punkte: S.kristalle * K.KRISTALL },
      ],
      detail: [GRUND_TEXT[state.grund] || "", `Halle ${S.halle}`, `${Math.round(state.dauer || S.ms / 1000)} Sekunden`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Eispalast",
    area: "geschwindigkeit",
    accent: "#7FD3F7",
    accentDark: "#2a6f9c",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "icePalace", fassung: "e1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "icePalace", host, art: "tempo", fassung: "e1", zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Wischen: Finger oder Maus ziehen. Ein Wisch zählt, sobald er weit genug
  // ist; wer weiterzieht, kann gleich den nächsten anhängen.
  let zug = null;
  const schwelle = () => Math.max(14, Math.min(40, (view.c / view.dpr) * 0.45));
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input, select, textarea, .cm-overlay")) return;
    if (event.button !== undefined && event.button > 0) return;
    zug = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  host.addEventListener("pointermove", (event) => {
    if (!zug || event.pointerId !== zug.id) return;
    const dx = event.clientX - zug.x, dy = event.clientY - zug.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < schwelle()) return;
    const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 4) : (dy > 0 ? 3 : 1);
    zug.x = event.clientX;
    zug.y = event.clientY;
    wisch(d);
  });
  const loslassen = (event) => { if (zug && event.pointerId === zug.id) zug = null; };
  host.addEventListener("pointerup", loslassen);
  host.addEventListener("pointercancel", loslassen);
  const TASTEN = { ArrowUp: 1, ArrowRight: 2, ArrowDown: 3, ArrowLeft: 4, w: 1, d: 2, s: 3, a: 4, W: 1, D: 2, S: 3, A: 4 };
  document.addEventListener("keydown", (event) => {
    const d = TASTEN[event.key];
    if (!d) return;
    if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (event.repeat) return;
    wisch(d);
  });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Der Weg als Text: die ersten n Züge – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const W = state.S.W;
    for (let y = 40; y < 4000 && W.weg.length < n + K.HALLE && !W.tot; y += 40) kern.sichern(W, y);
    return W.weg.slice(0, n).map((z) => `${z.x},${z.y}${"·↑→↓←"[z.d]}${z.art[0]}`).join(" ");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappEispalast = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, wisch,
    // Wo eine Zelle gerade im Bild steht (CSS-Pixel der Leinwand, Mitte).
    bildVon: (x, y) => ({ x: sx(x + 0.5) / view.dpr, y: sy(y + 0.5) / view.dpr }),
    // Der eingebaute Pilot spielt (true, oder { denk }) oder die Hand (false).
    autopilot(an) {
      state.autopilot = an ? (typeof an === "object" ? an : {}) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
