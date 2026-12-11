/*
 * feuerwerker.js – Feuerwerker.
 * ---------------------------------------------------------------------------
 * Eine Sommernacht am See. Draussen auf dem Wasser liegt ein Floss mit drei
 * Mörsern, drüben am Ufer die Altstadt unter den Bergen, vorne am Quai die
 * Leute. Am Himmel erscheinen leuchtende Ringe – und in jeden gehört eine
 * Rakete, genau in dem Moment, in dem er zündet.
 *
 * Jeder Ring hat eine Zündschnur: Ein Funke brennt links herum zum Gipfel
 * des Rings, je Schlag des Pulses ein Stück (ein Knoten). Oben zündet der
 * Ring. Der helle Knoten in der Farbe der Rakete ist der Abschuss: Wer
 * tippt, wenn der Funke ihn erreicht, hat die Rakete beim Zünden mitten im
 * Ring. Die Farbe sagt, wie schnell sie steigt: Rot einen Schlag weit, Gold
 * zwei, Blau drei – die langsame muss also früher los als die schnelle, und
 * wer mehrere Ringe zugleich am Himmel hat, schiesst sie oft in einer
 * anderen Reihenfolge ab, als sie zünden.
 *
 * Punkte: Mitten im Ring (innerer Kreis) 3, sonst 2 oder 1 – je nachdem, wie
 * weit die Rakete beim Zünden von der Mitte weg ist. Liegt sie ausserhalb,
 * ist es eine Fehlzündung (zu früh, zu spät, oder gar keine Rakete). Drei
 * Fehlzündungen, und die Show ist vorbei.
 *
 * Steuerung: ein Tipp unter den Ring (auf seine Seite des Bildes) schiesst
 * aus dem Rohr darunter. Am Rechner A, S, D (oder die Pfeile, J K L, die
 * Leertaste für die Mitte). Ein Tipp auf ein Rohr ohne Rakete tut nichts.
 * Zählt die Zeit des Tipps (event.timeStamp), nicht die des nächsten Bildes.
 *
 * Schwerer wird es mit den Ringen (stufe) und mit dem Puls (periode): Er
 * beginnt ruhig mit 800 ms je Schlag und zieht dann gegen 360 ms an. Erst
 * schiesst nur das mittlere Rohr, ab dem fünften Ring links und rechts, ab
 * dem siebzehnten alle drei; dann kreuzen sich die Reihenfolgen, Ringe
 * zünden zu zweit, zweimal hintereinander (Doppelring) und zwischen den
 * Schlägen.
 *
 * Gerechnet wird in festen Schritten (TAKT_MS, acht je Probe der
 * Aufzeichnung); der Plan kommt aus dem Zufall (zufall.js; im Turnier für
 * alle derselbe). Wer dieselben Tipps zur selben Zeit gibt, sieht dieselbe
 * Show. Aufgezeichnet wird je 33 ms (geist.js): a die gezündeten Ringe, b die
 * Fehlzündungen, c die Abschüsse (je Rohr der Schritt, in dem es schoss) und
 * das Ende. Beim Zuschauen (?zuschauen=) rechnet der Kern mit denselben
 * Abschüssen alles neu – Funken, Rauch und Töne inklusive. Die Gegner
 * zünden ihr Feuerwerk von kleinen Booten drüben vor der Stadt.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "feuerwerker") return;

  const host = document.querySelector("#fw-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur der Plan – welche Ringe wann und wo. Funken, Rauch und
  // Wind nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("fireworks") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: Plan, Raketen und Ringe, ohne Bild und ohne Ton.
  function kernBauen() {
    const K = {
      TAKT_MS: 33 / 8,      // ein Schritt (ms) – acht davon sind eine Probe der Aufzeichnung (33 ms)
      EIN: 8,               // so viele Schritte zwischen zwei Proben
      ROHR_X: [-26, 0, 26], // wo die drei Rohre auf dem Floss stehen
      R: 9,                 // der Halbmesser eines Rings
      BREMS: 0.3,           // so stark wird eine Rakete oben langsamer (0: gar nicht)
      LEBEN: 3,             // so viele Fehlzündungen, dann ist die Show vorbei
      P0: 800,              // ms je Schlag am Anfang (75 Schläge je Minute)
      P_MIN: 360,           // … gegen dieses Tempo zieht der Puls an
      P_AB: 14,             // so lange bleibt er ruhig (Schläge)
      P_H: 70,              // … und so viele Schläge danach ist er auf halbem Weg
      NACHLADEN: 1,         // Halbschläge, die ein Rohr nach dem Zünden leer bleibt
      H_MIN: 54,            // so tief …
      H_MAX: 88,            // … und so hoch hängen die Ringe
      ERSTER_Z: 12,         // der erste Ring zündet auf dem sechsten Schlag (Halbschlag 12)
      VORHALT: 30,          // so viel früher (ms), als der Tipp ankommt, gilt die Rakete als abgeschossen:
                            // was Finger, Bildschirm und Ton zusammen an Verzug haben, ungefähr
    };
    // Die drei Raketen: wie viele Schläge sie bis zum Ring steigen. Die Farbe
    // zeigt es – Rot ist schnell, Gold mittel, Blau langsam.
    const ART = { 1: "rot", 2: "gold", 3: "blau" };
    // Die ersten Ringe führen der Reihe nach ein, was es gibt.
    // Rot, die schnelle, kommt erst mit dem siebten Ring.
    const EINSTIEG = [2, 2, 3, 2, 3, 2, 1];

    // Das Tempo: Millisekunden je Schlag b – erst ruhig, dann zieht es an.
    function periode(b) {
      const x = Math.max(0, b - K.P_AB);
      return K.P_MIN + (K.P0 - K.P_MIN) * K.P_H / (K.P_H + x);
    }

    // Wie die Show mit den Ringen schwerer wird (n: der wievielte Ring).
    //   rohre    welche Rohre schiessen (0 links, 1 Mitte, 2 rechts)
    //   lese     Halbschläge vom Erscheinen bis zum Abschuss: Zeit zum Lesen
    //   luecke   Halbschläge zwischen zwei Zündungen (von, bis)
    //   abstand  so weit liegen zwei Abschüsse mindestens auseinander
    //   kreuz    ob ein späterer Ring früher abgeschossen werden darf
    //   akkord   wie oft zwei Ringe zugleich zünden
    //   doppel   wie oft ein Ring zweimal zündet (zwei Raketen, ein Schlag auseinander)
    //   halb     ob ein Ring zwischen zwei Schlägen zünden darf
    function stufe(n) {
      if (n < 4) return { rohre: [1], lese: n === 0 ? 6 : 5, luecke: [0, 0], abstand: 4, kreuz: false, akkord: 0, doppel: 0, halb: false };
      if (n < 16) return { rohre: [0, 2], lese: 5, luecke: [3, 5], abstand: 2, kreuz: false, akkord: 0, doppel: 0, halb: false };
      if (n < 30) return { rohre: [0, 1, 2], lese: 4, luecke: [2, 4], abstand: 2, kreuz: true, akkord: 0, doppel: 0, halb: false };
      if (n < 44) return { rohre: [0, 1, 2], lese: 4, luecke: [2, 4], abstand: 2, kreuz: true, akkord: 0.15, doppel: 0.12, halb: false };
      if (n < 70) return { rohre: [0, 1, 2], lese: 3, luecke: [1, 3], abstand: 1, kreuz: true, akkord: 0.2, doppel: 0.15, halb: true };
      return { rohre: [0, 1, 2], lese: 3, luecke: [1, 2], abstand: 1, kreuz: true, akkord: 0.25, doppel: 0.2, halb: true };
    }

    function neuerPlan(zahl) {
      return {
        zahl,
        ringe: [],
        schuesse: [],       // alle Zündungen der Reihe nach
        frei: [0, 0, 0],    // ab welchem Halbschlag jedes Rohr wieder frei ist
        letzteZ: 0,
        letzterStart: -99,
        starts: [],         // [Halbschlag, Rohr] der letzten Abschüsse
        beat: [0],          // ms, zu der jeder Schlag beginnt
      };
    }

    // Wann Schlag b beginnt (ms).
    function schlagMs(W, b) {
      while (W.beat.length <= b + 1) {
        const i = W.beat.length - 1;
        W.beat.push(W.beat[i] + periode(i));
      }
      return W.beat[b];
    }
    // Wann Halbschlag h ist (ms).
    function halbMs(W, h) {
      const b = Math.floor(h / 2);
      const t = schlagMs(W, b);
      return h % 2 ? t + (W.beat[b + 1] - t) / 2 : t;
    }
    // Der Schlag (mit Bruchteil), in dem ms liegt.
    function schlagBei(W, ms) {
      if (ms <= 0) return ms / K.P0;
      let lo = 0;
      while (schlagMs(W, lo + 64) <= ms) lo += 64;
      let hi = lo + 64;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (W.beat[m] <= ms) lo = m; else hi = m;
      }
      return lo + (ms - W.beat[lo]) / (W.beat[lo + 1] - W.beat[lo]);
    }

    function startFrei(W, hS, rohr, st) {
      for (const [h, r] of W.starts) {
        if (h === hS && r !== rohr && st.akkord > 0) continue;
        if (Math.abs(h - hS) < st.abstand) return false;
      }
      return true;
    }

    // Einen Ring anhängen.
    function anhaengen(W) {
      const n = W.ringe.length;
      const st = stufe(n);
      const z = W.zahl;
      let k = EINSTIEG[n];
      if (!k) {
        const w = z();
        k = w < 0.34 ? 1 : w < 0.68 ? 2 : 3;
      }
      const doppel = st.doppel > 0 && z() < st.doppel;
      const akkord = st.akkord > 0 && z() < st.akkord;
      let gap = n === 0 ? 0 : akkord ? 0 : st.luecke[0] + Math.floor(z() * (st.luecke[1] - st.luecke[0] + 1));
      // Die Rohre in gewürfelter Reihenfolge – das, aus dem zuletzt
      // geschossen wurde, zuletzt.
      const reihe = st.rohre.slice();
      for (let i = reihe.length - 1; i > 0; i -= 1) {
        const j = Math.floor(z() * (i + 1));
        [reihe[i], reihe[j]] = [reihe[j], reihe[i]];
      }
      const zuletzt = W.ringe[n - 1]?.rohr;
      reihe.sort((a, b) => (a === zuletzt) - (b === zuletzt));
      const H = K.H_MIN + z() * (K.H_MAX - K.H_MIN);
      const stil = Math.floor(z() * 1000);
      for (let versuch = 0; versuch < 60; versuch += 1, gap += 1) {
        const hZ = n === 0 ? K.ERSTER_Z : W.letzteZ + gap;
        if (!st.halb && hZ % 2) continue;
        if (gap === 0 && n > 0 && !akkord) continue;
        for (const rohr of reihe) {
          const hS = hZ - 2 * k;
          const hE = hS - st.lese;
          if (hE < W.frei[rohr] || hE < 1) continue;
          if (!st.kreuz && hS <= W.letzterStart) continue;
          if (gap === 0 && n > 0 && W.ringe[n - 1].rohr === rohr) continue;
          if (!startFrei(W, hS, rohr, st)) continue;
          if (doppel && !startFrei(W, hS + 2, rohr, st)) continue;
          const zuend = doppel ? [hZ, hZ + 2] : [hZ];
          const ring = { n, rohr, k, H, stil, erscheint: hE, zuend, schuesse: [] };
          ring.tE = halbMs(W, hE);
          zuend.forEach((h, i) => {
            const s = {
              ring, i, rohr, k, H,
              hZ: h, hS: h - 2 * k,
              tZ: halbMs(W, h), tS: halbMs(W, h - 2 * k),
              id: W.schuesse.length,
            };
            s.T = s.tZ - s.tS;              // so lange steigt sie bis zum Ring (ms)
            ring.schuesse.push(s);
            W.schuesse.push(s);
            W.starts.push([s.hS, rohr]);
          });
          if (W.starts.length > 24) W.starts.splice(0, W.starts.length - 24);
          W.frei[rohr] = zuend[zuend.length - 1] + K.NACHLADEN;
          W.letzteZ = zuend[zuend.length - 1];
          W.letzterStart = Math.max(W.letzterStart, ...ring.schuesse.map((s) => s.hS));
          W.ringe.push(ring);
          return ring;
        }
      }
      // Nichts passte (kommt nicht vor): eine Pause, dann weiter.
      W.letzteZ += 4;
      return anhaengen(W);
    }

    // Der Plan bis ms (alles, was bis dahin erscheint – und etwas mehr).
    function planBis(W, ms) {
      while (!W.ringe.length || W.ringe[W.ringe.length - 1].tE < ms + 4000) anhaengen(W);
    }

    function neuerLauf(W) {
      planBis(W, 0);
      return {
        W,
        tick: 0,
        ms: 0,
        aus: false,
        fehler: 0,
        punkte: 0,
        treffer: 0,
        drei: 0,            // Treffer mitten im Ring (3 Punkte)
        gezeigt: 0,         // so viele Ringe sind erschienen
        da: [],             // welche (je Ring true)
        ab: 0,              // der erste, der noch nicht erschienen ist
        offen: [[], [], []], // je Rohr die Schüsse, deren Ring da ist, noch ohne Rakete
        raketen: [],        // in der Luft
        naechsterSchuss: 0, // der nächste Schuss, der zündet
        schlag: 0,          // der nächste Schlag, der kommt
        grund: "",
        ereignis: [],
      };
    }

    // Wo eine Rakete zur Zeit ms ist (Höhe über dem Rohr): Sie steigt erst
    // schnell und wird oben langsamer (BREMS) – genau auf den Schlag
    // abgeschossen, ist sie beim Zünden mitten im Ring.
    const hoeheBei = (r, ms) => {
      const tau = (ms - r.t0) / r.s.T;
      return r.s.H * (tau + K.BREMS * (tau - tau * tau));
    };
    // Wie schnell sie im Ring ist (Einheiten je ms), wenn sie genau dort ist.
    const tempoImRing = (s) => (s.H / s.T) * (1 - K.BREMS);

    // Ein Abschuss aus Rohr rohr – jetzt (zu Beginn dieses Schritts).
    function abschuss(S, rohr) {
      const q = S.offen[rohr];
      if (!q || !q.length) {
        S.ereignis.push({ art: "leer", rohr });
        return false;
      }
      const s = q.shift();
      const r = { s, rohr, t0: S.ms - K.VORHALT, y: 0, fertig: false };
      s.rakete = r;
      S.raketen.push(r);
      S.ereignis.push({ art: "start", rohr, s, versatz: S.ms - K.VORHALT - s.tS });
      return true;
    }

    function fehlzuendung(S, s, wie, y) {
      s.erledigt = true;
      s.treffer = false;
      s.wie = wie;
      S.fehler += 1;
      S.grund = wie;
      if (s.rakete) s.rakete.fertig = true;
      S.ereignis.push({ art: "fehl", s, wie, y, rohr: s.rohr });
      if (S.fehler >= K.LEBEN && !S.aus) {
        S.aus = true;
        S.ereignis.push({ art: "aus", wie });
      }
    }

    // Ein Schritt. starts: die Rohre, aus denen in diesem Schritt geschossen wird.
    function schritt(S, starts = null) {
      S.ereignis.length = 0;
      if (S.aus) return;
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      const W = S.W;
      planBis(W, S.ms);
      // Ringe, die jetzt erscheinen. Sie stehen in der Reihenfolge, in der
      // sie zünden; ein langsamer erscheint früher als ein schneller vor ihm.
      for (let i = S.ab; i < W.ringe.length; i += 1) {
        const ring = W.ringe[i];
        if (S.da[i] || ring.tE > S.ms) continue;
        S.da[i] = true;
        S.gezeigt += 1;
        ring.schuesse.forEach((s) => S.offen[s.rohr].push(s));
        S.offen[ring.rohr].sort((x, y) => x.tZ - y.tZ);
        S.ereignis.push({ art: "ring", ring });
      }
      while (S.da[S.ab]) S.ab += 1;
      // Die Schläge.
      while (schlagMs(W, S.schlag) <= S.ms) {
        S.ereignis.push({ art: "schlag", b: S.schlag });
        S.schlag += 1;
      }
      if (starts) for (const rohr of starts) abschuss(S, rohr);
      // Die Raketen steigen. Wer über den Ring hinaus ist, bevor er zündet,
      // war zu früh.
      for (const r of S.raketen) {
        if (r.fertig) continue;
        r.y = hoeheBei(r, S.ms);
        if (!r.s.erledigt && r.y > r.s.H + K.R && S.ms < r.s.tZ) fehlzuendung(S, r.s, "frueh", r.y);
      }
      // Die Zündungen.
      while (S.naechsterSchuss < W.schuesse.length && W.schuesse[S.naechsterSchuss].tZ <= S.ms) {
        const s = W.schuesse[S.naechsterSchuss];
        S.naechsterSchuss += 1;
        if (s.erledigt) continue;
        const q = S.offen[s.rohr];
        const i = q.indexOf(s);
        if (i >= 0) q.splice(i, 1);
        if (!s.rakete) { fehlzuendung(S, s, "ohne", 0); if (S.aus) return; continue; }
        const y = hoeheBei(s.rakete, s.tZ);
        const ab = Math.abs(y - s.H) / K.R;
        if (ab > 1) { fehlzuendung(S, s, y < s.H ? "spaet" : "frueh", y); if (S.aus) return; continue; }
        const p = ab <= 0.3 ? 3 : ab <= 0.65 ? 2 : 1;
        s.erledigt = true;
        s.treffer = true;
        s.punkte = p;
        s.rakete.fertig = true;
        s.rakete.y = y;
        S.punkte += p;
        S.treffer += 1;
        if (p === 3) S.drei += 1;
        S.ereignis.push({ art: "treffer", s, p, y, ab });
      }
      if (S.raketen.length > 12) S.raketen = S.raketen.filter((r) => !r.fertig);
    }

    // Der eingebaute Pilot: schiesst genau auf den Schlag (und den Vorhalt).
    function pilot(S) {
      const raus = [];
      for (let rohr = 0; rohr < 3; rohr += 1) {
        const s = S.offen[rohr][0];
        if (s && s.tS + K.VORHALT <= S.ms + K.TAKT_MS * 0.5 + 1e-9) raus.push(rohr);
      }
      return raus;
    }

    // Welche Rohre gerade schiessen (für Tasten und Finger).
    function rohreBei(W, ms) {
      let n = 0;
      for (const r of W.ringe) { if (r.tE > ms + 1500) break; n = r.n; }
      return stufe(n).rohre;
    }

    return {
      K, ART, EINSTIEG, periode, stufe, neuerPlan, schlagMs, halbMs, schlagBei, planBis, anhaengen,
      neuerLauf, schritt, abschuss, pilot, hoeheBei, tempoImRing, rohreBei,
    };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const { K } = kern;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const ENDE_MS = 1700;           // so lange sieht man die letzte Fehlzündung, bevor die Tafel kommt
  const PROBE_MS = 33;            // so dicht liegen die Proben (geist.js, TAKT_MS) – acht Schritte
  const FASSUNG = "f1";
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.feuerwerker", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // Die drei Raketen und ihre Farben: Rot steigt in einem Schlag zum Ring,
  // Gold in zwei, Blau in drei.
  const FARBE = {
    1: { name: "Rot", haupt: "#ff6176", hell: "#ffd3d9", tief: "#c8203f", rgb: [255, 97, 118] },
    2: { name: "Gold", haupt: "#ffc542", hell: "#fff2c2", tief: "#d27c12", rgb: [255, 197, 66] },
    3: { name: "Blau", haupt: "#5cc2ff", hell: "#d8f1ff", tief: "#2b62de", rgb: [92, 194, 255] },
  };
  const WEISS = [255, 246, 228];
  const GRUEN = [125, 255, 170];
  const VIOLETT = [200, 140, 255];
  const SILBER = [214, 226, 255];
  const GLUT = [255, 150, 70];

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der die Show endete
    dauer: 0,               // die Spielzeit dazu
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,
    tipps: [],              // { rohr, t } – Tipps, die noch auf ihren Schritt warten
    fenster: [0, 0, 0],     // im laufenden Takt der Aufzeichnung: in welchem Schritt jedes Rohr schoss
    probe: { a: 0, b: 0, c: 0 },
    pulsBis: 0,             // der nächste Schlag, dessen Puls noch nicht bestellt ist
    autopilot: false,
    neuling: false,
    // Was nur das Bild braucht.
    funken: [],             // Leuchtsterne der Bouquets
    glitzer: [],            // kleine Funken (Schweife, Knistern, Zündschnur)
    rauch: [],
    bouquets: [],           // für Licht und Spiegelung: { x, y, t0, farbe, gross }
    zahlen: [],             // «+3» über dem Ring
    blitz: [],              // Mündungsfeuer an den Rohren
    ringBild: new Map(),    // je Ring: wie er gerade aussieht (zünden, brechen)
    rohrStoss: [0, 0, 0],   // wann jedes Rohr zuletzt schoss (Rückstoss)
    gedrueckt: [-9, -9, -9],
    vorprogramm: 0,         // nächstes Zierfeuer vor dem Start
    applaus: 0,
    licht: 0,
    leben: [],              // wann jedes Leben verloren ging
    geister: new Map(),     // je Gegner: was sein Boot zuletzt tat
    geistRaketen: [],       // ihre kleinen Raketen drüben vor der Stadt
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let g = null;
  let frame = null;
  let last = 0;
  let letzterStempel = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klNacht = null;
  let klPublikum = null;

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
  function ton(id, o = {}, pause = 30) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }

  function kulissenAn() {
    if (!klNacht) klNacht = klang()?.kulisse?.("feuerwerker.nacht", { laut: 0.5 }) || null;
    if (!klPublikum) klPublikum = klang()?.kulisse?.("feuerwerker.publikum", { laut: 0.6 }) || null;
  }

  function kulissenAus() {
    klNacht?.stop();
    klNacht = null;
    klPublikum?.stop();
    klPublikum = null;
  }

  // Der Puls: jeder Schlag eine leise Pauke, auf die Millisekunde bestellt –
  // ein Bild kommt, wann es kommt, der Schlag nicht.
  function pulsBestellen() {
    const S = state.S;
    if (!S || state.endet || (state.phase !== "spiel" && state.phase !== "zuschauen")) return;
    const W = S.W;
    while (kern.schlagMs(W, state.pulsBis) <= S.ms + 110) {
      const b = state.pulsBis;
      const warte = (kern.schlagMs(W, b) - S.ms) / 1000;
      if (warte > -0.03) ton("feuerwerker.puls", { laut: b % 4 === 0 ? 0.95 : 0.62, hoehe: b % 4 === 0 ? 1 : 1.12, verzoegerung: Math.max(0, warte) }, 0);
      state.pulsBis += 1;
    }
  }

  // ---------------------------------------------------------------------------
  // Was am Himmel geschieht: Bouquets, Funken, Rauch
  // ---------------------------------------------------------------------------
  const MAX_FUNKEN = () => (ruhig() ? 200 : 1100);
  const MAX_GLITZER = () => (ruhig() ? 120 : 900);

  function funke(o) {
    if (state.funken.length >= MAX_FUNKEN()) state.funken.shift();
    state.funken.push(o);
  }
  function glitzern(o) {
    if (state.glitzer.length >= MAX_GLITZER()) state.glitzer.shift();
    state.glitzer.push(o);
  }
  function rauchen(x, y, r, dichte = 1) {
    if (state.rauch.length > (ruhig() ? 24 : 60)) state.rauch.shift();
    state.rauch.push({ x, y, r, r0: r, t0: state.zeit, leben: 7 + Math.random() * 4, dichte, vx: (Math.random() - 0.5) * 0.8, vy: 0.4 + Math.random() * 0.5 });
  }

  // Eine Richtung auf der Kugel, von vorne gesehen: So wird aus den Sternen
  // eine gefüllte Scheibe, am Rand dichter – wie ein echtes Bouquet.
  function kugel() {
    const z = Math.random() * 2 - 1;
    const w = Math.random() * TAU;
    const r = Math.sqrt(1 - z * z);
    return [Math.cos(w) * r, Math.sin(w) * r];
  }

  // Ein Bouquet bei (x, y). art: 1 Rot, 2 Gold, 3 Blau; p: die Punkte
  // (3 mitten im Ring – das grösste, mit Kern und Knistern); stil: aus dem
  // Plan, damit es beim Zuschauen dasselbe ist.
  function bouquet(x, y, art, p, stil, zier = false) {
    const f = FARBE[art];
    const gross = zier ? 0.95 : p === 3 ? 1.12 : p === 2 ? 1 : 0.72;
    const wenig = ruhig() ? 0.35 : 1;
    const sorte = stil % 3;
    const t = state.zeit;
    state.bouquets.push({ x, y, t0: t, farbe: f.rgb, gross, zier });
    if (state.bouquets.length > 10) state.bouquets.shift();
    // Der Blitz in der Mitte.
    glitzern({ x, y, vx: 0, vy: 0, t0: t, leben: 0.2, farbe: WEISS, gr: 11 * gross, blitz: true });
    const stern = (vx, vy, farbe, o = {}) => funke({
      x, y, vx, vy, t0: t, leben: o.leben ?? (1.2 + Math.random() * 0.6) * gross, farbe, gr: o.gr ?? 1, zug: o.zug ?? 2.4,
      schweif: o.schweif ?? 0.1, glitzer: o.glitzer ?? 0, teilt: o.teilt ?? 0, knister: o.knister ?? false, spaet: o.spaet ?? null, g: o.g ?? 7,
    });
    const R = 29 * gross;          // so schnell fliegen die Sterne los (Einheiten je Sekunde, durch 1.6)
    if (art === 1) {
      if (sorte === 1) {
        // Crossette: wenige Sterne, die sich nach einer halben Sekunde vierteln.
        const n = 7;
        for (let i = 0; i < n; i += 1) {
          const w = (i / n) * TAU + Math.random() * 0.3;
          stern(Math.cos(w) * R * 1.3, Math.sin(w) * R * 1.3, f.rgb, { teilt: 0.42, zug: 1.8, schweif: 0.12, leben: 0.5, gr: 1.4 });
        }
      } else {
        // Päonie (sorte 0) oder Ring (sorte 2), rot mit weissem Kern.
        const n = Math.round((sorte === 2 ? 64 : 104) * gross * wenig);
        for (let i = 0; i < n; i += 1) {
          let dx, dy;
          if (sorte === 2) {
            // Ein schräger Ring, nicht ganz rund – wie ein echter.
            const w = (i / n) * TAU + (Math.random() - 0.5) * 0.08;
            const r = 0.9 + Math.random() * 0.15;
            const neig = ((stil % 5) / 5 - 0.5) * 0.9;
            const ax = Math.cos(w) * r;
            const ay = Math.sin(w) * r * 0.5;
            dx = ax * Math.cos(neig) - ay * Math.sin(neig);
            dy = ax * Math.sin(neig) + ay * Math.cos(neig);
          } else [dx, dy] = kugel();
          stern(dx * R * (sorte === 2 ? 1.35 : 1.6), dy * R * (sorte === 2 ? 1.35 : 1.6), f.rgb, { spaet: Math.random() < (sorte === 2 ? 0.25 : 0.5) ? WEISS : null });
        }
      }
    } else if (art === 2) {
      if (sorte === 0) {
        // Palme: schwere goldene Kometen mit langem Schweif, die sich neigen.
        const n = 11;
        for (let i = 0; i < n; i += 1) {
          const w = -Math.PI / 2 + (i / (n - 1) - 0.5) * 2.6 + (Math.random() - 0.5) * 0.15;
          stern(Math.cos(w) * R * 1.25, -Math.sin(w) * R * 1.25, f.rgb, { zug: 1.1, g: 9, schweif: 0.2, glitzer: 26, leben: 1.9 * gross, gr: 1.7 });
        }
      } else if (sorte === 1) {
        // Goldregen: Weide, die lange hängt und glitzernd zu Boden rieselt.
        const n = Math.round(64 * gross * wenig);
        for (let i = 0; i < n; i += 1) {
          const [dx, dy] = kugel();
          stern(dx * R * 1.9, dy * R * 1.9, f.rgb, { zug: 3.2, g: 5, schweif: 0.05, glitzer: 14, leben: (2.4 + Math.random()) * gross, gr: 0.9 });
        }
      } else {
        // Chrysantheme: Gold mit grünem Kern.
        const n = Math.round(92 * gross * wenig);
        for (let i = 0; i < n; i += 1) {
          const [dx, dy] = kugel();
          stern(dx * R * 1.6, dy * R * 1.6, f.rgb, { glitzer: 6, schweif: 0.1 });
        }
        for (let i = 0; i < 16 * wenig; i += 1) {
          const [dx, dy] = kugel();
          stern(dx * R * 0.7, dy * R * 0.7, GRUEN, { leben: 0.9, gr: 0.9 });
        }
      }
    } else {
      if (sorte === 1) {
        // Ring in Blau, schräg gestellt, mit silbernem Innenring.
        const n = Math.round(64 * gross * wenig);
        const neig = (stil % 7) / 7 - 0.5;
        for (let i = 0; i < n; i += 1) {
          const w = (i / n) * TAU;
          const dx = Math.cos(w);
          const dy = Math.sin(w) * 0.42;
          stern((dx * Math.cos(neig) - dy * Math.sin(neig)) * R * 1.7, (dx * Math.sin(neig) + dy * Math.cos(neig)) * R * 1.7, f.rgb);
        }
        for (let i = 0; i < 20 * wenig; i += 1) {
          const w = (i / 20) * TAU;
          stern(Math.cos(w) * R * 0.75, Math.sin(w) * R * 0.75, SILBER, { leben: 1, gr: 0.8 });
        }
      } else {
        // Päonie oder Chrysantheme in Blau, mit violettem Kern.
        const n = Math.round(100 * gross * wenig);
        for (let i = 0; i < n; i += 1) {
          const [dx, dy] = kugel();
          stern(dx * R * 1.6, dy * R * 1.6, f.rgb, { glitzer: sorte === 2 ? 8 : 0, schweif: sorte === 2 ? 0.11 : 0.07, spaet: sorte === 2 ? SILBER : null });
        }
        for (let i = 0; i < 18 * wenig; i += 1) {
          const [dx, dy] = kugel();
          stern(dx * R * 0.65, dy * R * 0.65, VIOLETT, { leben: 0.95, gr: 0.9 });
        }
      }
    }
    // Mitten im Ring: eine weisse Knisterkrone obendrauf.
    if (p === 3 && !zier) {
      const n = Math.round(26 * wenig);
      for (let i = 0; i < n; i += 1) {
        const [dx, dy] = kugel();
        stern(dx * R * 1.15, dy * R * 1.15, WEISS, { leben: 0.9 + Math.random() * 0.3, knister: true, gr: 0.8, zug: 2.8 });
      }
    }
    // Rauch: ein paar Schwaden, die der Wind wegträgt.
    const nr = ruhig() ? 2 : 4;
    for (let i = 0; i < nr; i += 1) rauchen(x + (Math.random() - 0.5) * R * 0.7, y + (Math.random() - 0.5) * R * 0.5, (4.5 + Math.random() * 4) * gross, 0.55);
  }

  // Eine Fehlzündung: ein müder Puff, ein paar Glutfunken, Rauch.
  function verpufft(x, y) {
    const t = state.zeit;
    for (let i = 0; i < (ruhig() ? 6 : 16); i += 1) {
      const w = Math.random() * TAU;
      const v = 3 + Math.random() * 7;
      glitzern({ x, y, vx: Math.cos(w) * v, vy: Math.sin(w) * v + 2, t0: t, leben: 0.5 + Math.random() * 0.5, farbe: GLUT, gr: 1, fallen: true });
    }
    rauchen(x, y, 5, 1.4);
    rauchen(x + 1.5, y + 1, 3.5, 1.2);
  }

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Ton und Bild
  // ---------------------------------------------------------------------------
  const ringBild = (ring) => {
    let b = state.ringBild.get(ring);
    if (!b) { b = { zuend: [], bruch: 0, da: state.zeit }; state.ringBild.set(ring, b); }
    return b;
  };

  function ereignisse(S, nurBild = false) {
    for (const e of S.ereignis) {
      if (e.art === "ring") {
        ringBild(e.ring).da = state.zeit;
      } else if (e.art === "start") {
        state.rohrStoss[e.rohr] = state.zeit;
        state.blitz.push({ rohr: e.rohr, t0: state.zeit, farbe: FARBE[e.s.k].rgb });
        if (state.blitz.length > 8) state.blitz.shift();
        rauchen(K.ROHR_X[e.rohr] + (Math.random() - 0.5), 0.5, 2.6, 1.3);
        ton("feuerwerker.abschuss", { laut: 0.75, hoehe: 0.95 + Math.random() * 0.1 }, 0);
        kids()?.vibrate?.(6);
      } else if (e.art === "leer") {
        state.rohrStoss[e.rohr] = state.zeit - 0.18;
        ton("feuerwerker.leer", { laut: 0.5 }, 60);
      } else if (e.art === "treffer") {
        const s = e.s;
        const x = K.ROHR_X[s.rohr];
        bouquet(x, e.y, s.k, e.p, s.ring.stil + s.i * 3);
        ringBild(s.ring).zuend.push({ t: state.zeit, i: s.i, p: e.p });
        state.zahlen.push({ x, y: s.H + K.R + 3, t0: state.zeit, text: `+${e.p}`, farbe: FARBE[s.k].hell });
        if (state.zahlen.length > 8) state.zahlen.shift();
        const gross = e.p === 3 ? 1.15 : e.p === 2 ? 1 : 0.8;
        ton("feuerwerker.knall", { laut: 0.55 + 0.2 * gross, hoehe: gross * (0.92 + Math.random() * 0.16) }, 0);
        ton("feuerwerker.widerhall", { laut: 0.3 + 0.15 * gross, verzoegerung: 0.55 + Math.random() * 0.15 }, 0);
        if (e.p === 3 || (s.k === 1 && s.ring.stil % 3 === 1)) ton("feuerwerker.knistern", { laut: 0.6, verzoegerung: s.k === 1 && s.ring.stil % 3 === 1 ? 0.42 : 0.85 }, 0);
        state.applaus = Math.min(1, state.applaus + 0.08 + 0.05 * e.p);
        state.punkte = S.punkte;
        shell.setCount(S.punkte);
      } else if (e.art === "fehl") {
        const s = e.s;
        const x = K.ROHR_X[s.rohr];
        const b = ringBild(s.ring);
        b.bruch = state.zeit;
        if (s.rakete) verpufft(x, e.y);
        else rauchen(x, s.H, 4, 1);
        state.leben.push(state.zeit);
        ton("feuerwerker.verpufft", { laut: 0.85 }, 0);
        state.applaus = Math.max(0, state.applaus - 0.3);
        kids()?.vibrate?.([20, 30, 40]);
      } else if (e.art === "aus") {
        ende(nurBild);
      }
    }
  }

  // Die dritte Fehlzündung: Die Show ist vorbei.
  function ende(nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = S.grund || "ohne";
    ton("feuerwerker.aus", { laut: 0.8, verzoegerung: 0.25 }, 0);
    klPublikum?.laut(0.15);
    if (nurBild) return;
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Was die Aufzeichnung festhält (je Takt von 33 ms, acht Schritte):
  //   a  die gezündeten Ringe bisher
  //   b  die Fehlzündungen bisher
  //   c  die Abschüsse in diesem Takt mal 8 – je Rohr eine Ziffer zur Basis
  //      9: 0 keiner, 1 bis 8 im wievielten Schritt (links ×1, Mitte ×9,
  //      rechts ×81) –, dazu 4, sobald die Show vorbei ist.
  // Die Abschüsse stehen in c, weil geist.js c nie mittelt (a und b gleiten
  // zwischen zwei Proben): Wer zwischen zwei Proben liest, bekommt die eine
  // oder die andere, nie eine erfundene Zahl.
  function probeSchreiben() {
    const S = state.S;
    const f = state.fenster;
    state.probe = { a: S.treffer, b: S.fehler, c: (f[0] + f[1] * 9 + f[2] * 81) * 8 + (S.aus ? 4 : 0) };
    state.fenster = [0, 0, 0];
    gegner?.takt(state.punkte, state.probe);
  }

  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 200);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      const naechst = (S.tick + 1) * K.TAKT_MS;
      const starts = [];
      if (state.autopilot) {
        for (const rohr of kern.pilot(S)) starts.push(rohr);
      }
      // Die Tipps, deren Zeit da ist – jedes Rohr höchstens einmal je Takt
      // der Aufzeichnung (33 ms); ein zweiter so knapp danach verfällt.
      for (let i = 0; i < state.tipps.length; i += 1) {
        const tp = state.tipps[i];
        if (tp.t > naechst + 1e-6) continue;
        state.tipps.splice(i, 1);
        i -= 1;
        if (!starts.includes(tp.rohr) && !state.fenster[tp.rohr]) starts.push(tp.rohr);
      }
      const j = (S.tick % K.EIN) + 1;
      for (const rohr of starts) state.fenster[rohr] = j;
      kern.schritt(S, starts);
      ereignisse(S);
      if (S.aus) {
        // Der Takt der Aufzeichnung wird noch voll: Dort steht das Ende.
        while (S.tick % K.EIN) { S.tick += 1; S.ms = S.tick * K.TAKT_MS; }
        probeSchreiben();
        break;
      }
      if (S.tick % K.EIN === 0) probeSchreiben();
    }
    if (S.aus) { state.rest = 0; state.tipps.length = 0; }
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(dt);
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Nach dem Ende läuft die Uhr weiter: So sieht man es beim Zuschauen so
    // lange wie damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") state.S.ms += dt * 1000;
    pulsBestellen();
    nebenbei(dt);
    klPublikum?.setze(clamp(0.15 + state.applaus * 0.85, 0, 1));
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    // Tipps aus der Zeit des Bildes in die Spielzeit: Ein Tipp kam zwischen
    // dem letzten Bild und diesem – so weit nach dem letzten Stand der Uhr.
    if (state.phase === "spiel" && state.S && !state.endet) {
      for (const tp of state.tipps) {
        if (tp.stempel === undefined) continue;
        tp.t = state.S.ms + state.rest + clamp(tp.stempel - letzterStempel, 0, dt * 1000);
        delete tp.stempel;
      }
    }
    letzterStempel = now;
    takt(dt);
    zeichnen();
  }

  // Was nur das Bild bewegt.
  function wind(t = state.zeit) {
    return 1.1 + 0.6 * Math.sin(t * 0.09) + 0.35 * Math.sin(t * 0.31 + 1.3);
  }

  function nebenbei(dt) {
    const t = state.zeit;
    const w = wind(t);
    // Leuchtsterne.
    const neu = [];
    for (let i = state.funken.length - 1; i >= 0; i -= 1) {
      const f = state.funken[i];
      const alter = t - f.t0;
      if (alter > f.leben) { state.funken.splice(i, 1); continue; }
      const z = Math.exp(-f.zug * dt);
      f.vx = f.vx * z + w * 0.4 * dt;
      f.vy = f.vy * z - f.g * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.glitzer && Math.random() < f.glitzer * dt) {
        glitzern({ x: f.x, y: f.y, vx: f.vx * 0.1 + (Math.random() - 0.5) * 1.5, vy: f.vy * 0.1 - 1, t0: t, leben: 0.5 + Math.random() * 0.6, farbe: f.farbe === GRUEN ? GRUEN : [255, 210, 140], gr: 0.55, fallen: true });
      }
      if (f.teilt && alter > f.teilt && !f.geteilt) {
        f.geteilt = true;
        f.leben = alter;
        const v = Math.hypot(f.vx, f.vy) * 0.7 + 6;
        const w0 = Math.atan2(f.vy, f.vx) + Math.PI / 4;
        for (let k = 0; k < 4; k += 1) {
          const a = w0 + k * Math.PI / 2;
          neu.push({ x: f.x, y: f.y, vx: Math.cos(a) * v * 1.5, vy: Math.sin(a) * v * 1.5, t0: t, leben: 0.9 + Math.random() * 0.3, farbe: k % 2 ? WEISS : f.farbe, gr: 1, zug: 2.6, schweif: 0.09, glitzer: 0, g: 7 });
        }
      }
    }
    neu.forEach(funke);
    // Kleine Funken.
    for (let i = state.glitzer.length - 1; i >= 0; i -= 1) {
      const f = state.glitzer[i];
      if (t - f.t0 > f.leben) { state.glitzer.splice(i, 1); continue; }
      if (f.fallen) {
        f.vx *= Math.exp(-1.5 * dt);
        f.vy = f.vy * Math.exp(-1.5 * dt) - 6 * dt;
      }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
    }
    // Rauch: wächst, steigt ein wenig und treibt mit dem Wind.
    for (let i = state.rauch.length - 1; i >= 0; i -= 1) {
      const r = state.rauch[i];
      const alter = t - r.t0;
      if (alter > r.leben) { state.rauch.splice(i, 1); continue; }
      r.x += (w * 1.6 + r.vx) * dt;
      r.y += r.vy * dt;
      r.r = r.r0 * (1 + alter * 0.22);
    }
    for (let i = state.bouquets.length - 1; i >= 0; i -= 1) if (t - state.bouquets[i].t0 > 3) state.bouquets.splice(i, 1);
    for (let i = state.zahlen.length - 1; i >= 0; i -= 1) if (t - state.zahlen[i].t0 > 1.1) state.zahlen.splice(i, 1);
    for (let i = state.blitz.length - 1; i >= 0; i -= 1) if (t - state.blitz[i].t0 > 0.5) state.blitz.splice(i, 1);
    // Raketen: Schweiffunken.
    const S = state.S;
    if (S && (state.phase === "spiel" || state.phase === "zuschauen")) {
      for (const r of S.raketen) {
        if (r.fertig || r.y <= 0) continue;
        const n = ruhig() ? 1 : 3;
        for (let k = 0; k < n; k += 1) {
          if (Math.random() > dt * 60) continue;
          glitzern({ x: K.ROHR_X[r.rohr] + (Math.random() - 0.5) * 0.5, y: r.y - Math.random() * 1.5, vx: (Math.random() - 0.5) * 2, vy: -2 - Math.random() * 3, t0: t, leben: 0.35 + Math.random() * 0.3, farbe: [255, 200, 120], gr: 0.6, fallen: true });
        }
      }
    }
    // Vor dem Start: ein kleines Vorprogramm am Himmel.
    if (state.phase === "bereit" && t >= state.vorprogramm) {
      state.vorprogramm = t + 0.8 + Math.random() * 1.1;
      const art = 1 + Math.floor(Math.random() * 3);
      bouquet((Math.random() - 0.5) * 76, 62 + Math.random() * 36, art, 3, Math.floor(Math.random() * 1000), true);
    }
    // Das Licht am Himmel: die Bouquets, abklingend.
    let L = 0;
    for (const b of state.bouquets) {
      const a = t - b.t0;
      L += b.gross * (a < 0.08 ? a / 0.08 : Math.exp(-(a - 0.08) * 2.2)) * (b.zier ? 0.6 : 1);
    }
    state.licht = ruhig() ? Math.min(0.25, L * 0.18) : Math.min(1, L * 0.42);
    state.applaus = Math.max(0, state.applaus - dt * 0.12);
  }

  // ---------------------------------------------------------------------------
  // Die Fläche und der Massstab
  // ---------------------------------------------------------------------------
  // Die Welt: x quer (0 in der Mitte, die Rohre bei −26, 0, 26), y hinauf –
  // 0 ist die Mündung der Rohre auf dem Floss. Der Seespiegel liegt darunter
  // (UFER: das ferne Ufer, die Stadt), die Ringe hängen 54 bis 88 hoch.
  const UFER = 5;
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, W: 0, H: 0, s: 4, cx: 0, yW: 0, unten: 0, hochkant: true };

  function buildPlatz() {
    const platz = shell.el("div", "fw-platz");
    feld = shell.el("div", "fw-feld");
    canvas = document.createElement("canvas");
    canvas.className = "fw-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");
    platz.append(feld);
    return platz;
  }

  let hintergrund = null;   // Himmel, Berge, Stadt, See – vorgemalt
  let lichtBild = null;     // derselbe Himmel, von einem Bouquet erhellt
  let vorne = null;         // die Zuschauer am Quai
  let vorneLicht = null;    // ihr Rand im Licht
  let floss = null;         // das Floss mit den Rohren
  let seeGlanz = null;      // Glitzern auf dem See
  const sprites = new Map();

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
    view.W = Math.round(cssW * dpr);
    view.H = Math.round(cssH * dpr);
    view.hochkant = cssH > cssW * 1.1;
    // Unten der See mit den Zuschauern, darüber der Himmel: Über den
    // Rohren müssen gut 108 Einheiten Platz haben (die Ringe reichen bis 97,
    // darüber etwas von ihren Bouquets), quer 88 Einheiten Breite. Was übrig
    // bleibt, ist Himmel.
    const unten = view.hochkant ? Math.max(150, cssH * 0.17) : Math.max(92, cssH * 0.14);
    view.s = Math.max(1, Math.min(cssW / 88, (cssH - unten - frei - 6) / 108));
    view.yW = cssH - unten;
    view.cx = cssW / 2;
    view.unten = cssH;
    if (canvas.width !== view.W) canvas.width = view.W;
    if (canvas.height !== view.H) canvas.height = view.H;
    hintergrund = null;
    lichtBild = null;
    vorne = null;
    vorneLicht = null;
    floss = null;
    seeGlanz = null;
    sprites.clear();
  }

  // Von der Welt ins Bild (Gerätepixel).
  const X = (x) => (view.cx + x * view.s) * view.dpr;
  const Y = (y) => (view.yW - y * view.s) * view.dpr;
  const PX = () => view.s * view.dpr;   // Gerätepixel je Einheit

  // Ein Rauschen ohne Zufall: dieselbe Stelle, derselbe Wert.
  const hash01 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  // Ein Leuchtpunkt in einer Farbe: weisser Kern, farbiger Hof.
  function leuchtpunkt(rgb, weich = false) {
    const key = `p${rgb.join(",")}${weich ? "w" : ""}`;
    let c = sprites.get(key);
    if (c) return c;
    const n = 48;
    c = leinwand(n, n);
    const x = c.getContext("2d");
    const gr = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    const [r, gg, b] = rgb;
    if (weich) {
      gr.addColorStop(0, `rgba(${r},${gg},${b},0.5)`);
      gr.addColorStop(0.4, `rgba(${r},${gg},${b},0.16)`);
      gr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    } else {
      gr.addColorStop(0, "rgba(255,255,250,1)");
      gr.addColorStop(0.12, `rgba(${Math.round(lerp(r, 255, 0.6))},${Math.round(lerp(gg, 255, 0.6))},${Math.round(lerp(b, 255, 0.6))},1)`);
      gr.addColorStop(0.28, `rgba(${r},${gg},${b},0.75)`);
      gr.addColorStop(0.55, `rgba(${r},${gg},${b},0.18)`);
      gr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    }
    x.fillStyle = gr;
    x.fillRect(0, 0, n, n);
    sprites.set(key, c);
    return c;
  }

  // Eine Rauchschwade: weich, grau, in zwei Tönen – im Dunkeln und im Licht.
  function rauchSprite(hell) {
    const key = hell ? "rauchHell" : "rauch";
    let c = sprites.get(key);
    if (c) return c;
    const n = 96;
    c = leinwand(n, n);
    const x = c.getContext("2d");
    for (let i = 0; i < 7; i += 1) {
      const px = n / 2 + (hash01(i * 3.1) - 0.5) * n * 0.35;
      const py = n / 2 + (hash01(i * 5.3) - 0.5) * n * 0.3;
      const r = n * (0.22 + hash01(i * 7.7) * 0.16);
      const gr = x.createRadialGradient(px, py, 0, px, py, r);
      const farbe = hell ? "200,186,220" : "70,78,104";
      gr.addColorStop(0, `rgba(${farbe},0.32)`);
      gr.addColorStop(1, `rgba(${farbe},0)`);
      x.fillStyle = gr;
      x.fillRect(0, 0, n, n);
    }
    sprites.set(key, c);
    return c;
  }

  // Der Glanz eines Bouquets auf dem Wasser: eine senkrechte Bahn aus
  // waagrechten Streifen, oben hell.
  function spiegelSprite(rgb) {
    const key = `s${rgb.join(",")}`;
    let c = sprites.get(key);
    if (c) return c;
    const w = 40;
    const h = 160;
    c = leinwand(w, h);
    const x = c.getContext("2d");
    const [r, gg, b] = rgb;
    for (let y = 0; y < h; y += 2.5) {
      const k = y / h;
      const breite = w * (0.25 + 0.7 * hash01(y * 1.7)) * (1 - k * 0.5);
      const a = (1 - k) * (0.4 + 0.6 * hash01(y * 2.9)) * 0.9;
      x.fillStyle = `rgba(${r},${gg},${b},${a})`;
      x.fillRect((w - breite) / 2 + (hash01(y * 4.1) - 0.5) * 6, y, breite, 1.6);
    }
    sprites.set(key, c);
    return c;
  }

  // ---------------------------------------------------------------------------
  // Vorgemalt: Himmel, Berge, Stadt, See
  // ---------------------------------------------------------------------------
  function bergZug(x, w0, w1, y0, hoch, rauh, saat) {
    // Eine Bergkette als Linie: Gipfel aus mehreren Wellen, dazu Zacken.
    const pts = [];
    const schritte = 90;
    for (let i = 0; i <= schritte; i += 1) {
      const k = i / schritte;
      const xx = w0 + (w1 - w0) * k;
      let h = 0;
      h += Math.sin(k * 3.1 + saat) * 0.5 + 0.5;
      h = h * 0.55 + (Math.sin(k * 7.3 + saat * 2.1) * 0.5 + 0.5) * 0.3 + (Math.sin(k * 17.9 + saat * 3.3) * 0.5 + 0.5) * 0.15;
      h += (hash01(i * 13.3 + saat * 7) - 0.5) * rauh;
      pts.push([xx, y0 - hoch * clamp(h, 0.05, 1.2)]);
    }
    return pts;
  }

  function hintergrundMalen() {
    const W = view.W;
    const H = view.H;
    const dpr = view.dpr;
    const s = PX();
    const c = leinwand(W, H);
    const x = c.getContext("2d");
    const yUfer = Y(UFER);
    // Der Himmel: tiefes Nachtblau, zum Horizont violett, über der Stadt ein
    // warmer Schimmer.
    const himmel = x.createLinearGradient(0, 0, 0, yUfer);
    himmel.addColorStop(0, "#03050f");
    himmel.addColorStop(0.45, "#0a0f2a");
    himmel.addColorStop(0.8, "#1b1840");
    himmel.addColorStop(1, "#3a2546");
    x.fillStyle = himmel;
    x.fillRect(0, 0, W, yUfer + 2);
    const schimmer = x.createRadialGradient(W / 2, yUfer, 0, W / 2, yUfer, Math.max(W, H) * 0.55);
    schimmer.addColorStop(0, "rgba(255,150,90,0.16)");
    schimmer.addColorStop(1, "rgba(255,150,90,0)");
    x.fillStyle = schimmer;
    x.fillRect(0, 0, W, yUfer + 2);
    // Sterne.
    const n = Math.round(W * H / (dpr * dpr) / 900);
    for (let i = 0; i < n; i += 1) {
      const sx = hash01(i * 1.31) * W;
      const sy = hash01(i * 2.77) * yUfer * 0.85;
      const hell = hash01(i * 5.11);
      const r = (0.4 + hell * hell * 1.1) * dpr;
      x.fillStyle = `rgba(${220 + Math.round(hash01(i * 9.3) * 35)},${225 + Math.round(hash01(i * 3.7) * 30)},255,${0.25 + hell * 0.6 * (1 - sy / yUfer)})`;
      x.beginPath();
      x.arc(sx, sy, r, 0, TAU);
      x.fill();
    }
    // Der Mond: eine schmale Sichel mit Hof, links oben.
    {
      const mx = view.hochkant ? W * 0.16 : W * 0.12;
      const my = Math.max(Y(112), view.frei * dpr + 40 * dpr);
      const mr = Math.max(9 * dpr, s * 2.6);
      const hof = x.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 7);
      hof.addColorStop(0, "rgba(210,220,255,0.18)");
      hof.addColorStop(1, "rgba(210,220,255,0)");
      x.fillStyle = hof;
      x.fillRect(mx - mr * 7, my - mr * 7, mr * 14, mr * 14);
      x.save();
      x.beginPath();
      x.arc(mx, my, mr, 0, TAU);
      x.clip();
      x.fillStyle = "#f2f0e2";
      x.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
      x.fillStyle = "#0a0f2a";
      x.beginPath();
      x.arc(mx + mr * 0.55, my - mr * 0.2, mr * 0.95, 0, TAU);
      x.fill();
      x.restore();
    }
    // Drei Bergketten, die fernste blass im Mondlicht, mit Schnee.
    const ketten = [
      { y0: yUfer, hoch: s * 52, farbe: "#232a52", rand: "#3c4a7e", schnee: true, saat: 1.7, rauh: 0.12 },
      { y0: yUfer, hoch: s * 33, farbe: "#161a3a", rand: "#262d58", schnee: false, saat: 4.2, rauh: 0.08 },
      { y0: yUfer, hoch: s * 14, farbe: "#0c0f26", rand: "#151a38", schnee: false, saat: 7.9, rauh: 0.05 },
    ];
    for (const k of ketten) {
      const pts = bergZug(x, -W * 0.05, W * 1.05, k.y0, k.hoch, k.rauh, k.saat);
      x.fillStyle = k.farbe;
      x.beginPath();
      x.moveTo(pts[0][0], k.y0 + 2);
      pts.forEach(([px, py]) => x.lineTo(px, py));
      x.lineTo(pts[pts.length - 1][0], k.y0 + 2);
      x.closePath();
      x.fill();
      // Der Grat im Mondlicht.
      x.strokeStyle = k.rand;
      x.lineWidth = 1.2 * dpr;
      x.beginPath();
      pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
      x.stroke();
      if (k.schnee) {
        // Schnee auf den Gipfeln: oben hell im Mondlicht, nach unten
        // auslaufend, und von links beschienen (die Flanken links heller).
        x.save();
        x.beginPath();
        x.moveTo(pts[0][0], k.y0 + 2);
        pts.forEach(([px, py]) => x.lineTo(px, py));
        x.lineTo(pts[pts.length - 1][0], k.y0 + 2);
        x.closePath();
        x.clip();
        const schnee = x.createLinearGradient(0, k.y0 - k.hoch * 1.05, 0, k.y0 - k.hoch * 0.45);
        schnee.addColorStop(0, "rgba(196,208,245,0.5)");
        schnee.addColorStop(0.5, "rgba(150,166,220,0.2)");
        schnee.addColorStop(1, "rgba(120,130,200,0)");
        x.fillStyle = schnee;
        x.fillRect(0, k.y0 - k.hoch * 1.3, W, k.hoch);
        // Die Schattenseite jedes Gipfels (rechts davon) dunkler.
        x.fillStyle = "rgba(10,12,40,0.28)";
        for (let i = 1; i < pts.length - 1; i += 1) {
          const [px, py] = pts[i];
          if (!(pts[i - 1][1] > py && pts[i + 1][1] >= py)) continue;
          x.beginPath();
          x.moveTo(px, py);
          x.lineTo(px + k.hoch * 0.9, k.y0);
          x.lineTo(px + k.hoch * 0.2, k.y0);
          x.closePath();
          x.fill();
        }
        x.restore();
      }
      // Dunst über jeder Kette.
      const dunst = x.createLinearGradient(0, k.y0 - k.hoch, 0, k.y0);
      dunst.addColorStop(0, "rgba(40,36,80,0)");
      dunst.addColorStop(1, "rgba(60,40,80,0.35)");
      x.fillStyle = dunst;
      x.fillRect(0, k.y0 - k.hoch, W, k.hoch);
    }
    // Die Altstadt am fernen Ufer: Giebel, Türme, warme Fenster.
    const haeuser = [];
    {
      let hx = -W * 0.02;
      let i = 0;
      while (hx < W * 1.02) {
        const breit = (2.6 + hash01(i * 3.3) * 3.2) * s;
        const hoch = (3.2 + hash01(i * 4.9) * 4.5) * s;
        const turm = hash01(i * 7.7) > 0.9;
        haeuser.push({ x: hx, breit, hoch: turm ? hoch * 2.3 : hoch, turm, giebel: hash01(i * 2.2) > 0.35, i });
        hx += breit * (0.86 + hash01(i * 6.1) * 0.2);
        i += 1;
      }
    }
    // Eine Kirche mit Uhr, etwas links der Mitte, und eine Burg rechts auf dem Hügel.
    const kircheX = W * 0.34;
    for (const h of haeuser) {
      x.fillStyle = "#090b1c";
      const y0 = yUfer;
      x.beginPath();
      x.moveTo(h.x, y0);
      x.lineTo(h.x, y0 - h.hoch);
      if (h.turm) {
        x.lineTo(h.x + h.breit / 2, y0 - h.hoch - h.breit * 1.4);
        x.lineTo(h.x + h.breit, y0 - h.hoch);
      } else if (h.giebel) {
        x.lineTo(h.x + h.breit / 2, y0 - h.hoch - h.breit * 0.55);
        x.lineTo(h.x + h.breit, y0 - h.hoch);
      } else {
        x.lineTo(h.x + h.breit, y0 - h.hoch);
      }
      x.lineTo(h.x + h.breit, y0);
      x.closePath();
      x.fill();
      // Fenster: einige warm erleuchtet.
      const reihen = Math.max(1, Math.floor(h.hoch / (1.6 * s)));
      const spalten = Math.max(1, Math.floor(h.breit / (1.3 * s)));
      for (let r = 0; r < reihen; r += 1) {
        for (let q = 0; q < spalten; q += 1) {
          const z = hash01(h.i * 31 + r * 7 + q * 3);
          if (z < 0.55) continue;
          const fx = h.x + (q + 0.5) * (h.breit / spalten) - 0.3 * s;
          const fy = y0 - (r + 0.75) * (h.hoch / (reihen + 0.3));
          x.fillStyle = z > 0.9 ? "rgba(255,226,150,0.95)" : "rgba(255,176,90,0.8)";
          x.fillRect(fx, fy, 0.6 * s, 0.75 * s);
        }
      }
    }
    // Die Kirche.
    {
      const kb = 3.4 * s;
      const kh = 16 * s;
      x.fillStyle = "#080a19";
      x.fillRect(kircheX - kb / 2, yUfer - kh, kb, kh);
      x.beginPath();
      x.moveTo(kircheX - kb / 2 - 0.4 * s, yUfer - kh);
      x.lineTo(kircheX, yUfer - kh - 7 * s);
      x.lineTo(kircheX + kb / 2 + 0.4 * s, yUfer - kh);
      x.closePath();
      x.fill();
      const uy = yUfer - kh + 2.4 * s;
      const glanz = x.createRadialGradient(kircheX, uy, 0, kircheX, uy, 2.6 * s);
      glanz.addColorStop(0, "rgba(255,220,150,0.5)");
      glanz.addColorStop(1, "rgba(255,220,150,0)");
      x.fillStyle = glanz;
      x.fillRect(kircheX - 3 * s, uy - 3 * s, 6 * s, 6 * s);
      x.fillStyle = "#ffe3a6";
      x.beginPath();
      x.arc(kircheX, uy, 0.95 * s, 0, TAU);
      x.fill();
      x.strokeStyle = "#5a3e1a";
      x.lineWidth = Math.max(1, 0.18 * s);
      x.beginPath();
      x.moveTo(kircheX, uy);
      x.lineTo(kircheX, uy - 0.7 * s);
      x.moveTo(kircheX, uy);
      x.lineTo(kircheX + 0.5 * s, uy + 0.15 * s);
      x.stroke();
    }
    // Laternen am Quai drüben.
    for (let i = 0; i < 30; i += 1) {
      const lx = (i + 0.5) / 30 * W;
      const ly = yUfer - 0.6 * s;
      const hof = x.createRadialGradient(lx, ly, 0, lx, ly, 1.8 * s);
      hof.addColorStop(0, "rgba(255,200,120,0.55)");
      hof.addColorStop(1, "rgba(255,200,120,0)");
      x.fillStyle = hof;
      x.fillRect(lx - 2 * s, ly - 2 * s, 4 * s, 4 * s);
      x.fillStyle = "#ffe1a0";
      x.fillRect(lx - 0.15 * s, ly - 0.15 * s, 0.3 * s, 0.3 * s);
    }
    // Der See: vom Ufer her dunkler werdend.
    const see = x.createLinearGradient(0, yUfer, 0, H);
    see.addColorStop(0, "#1d1d3e");
    see.addColorStop(0.25, "#111632");
    see.addColorStop(1, "#0a0e22");
    x.fillStyle = see;
    x.fillRect(0, yUfer, W, H - yUfer);
    // Die Stadt spiegelt sich: Lichter als zitternde Bahnen.
    for (let i = 0; i < 30; i += 1) {
      const lx = (i + 0.5) / 30 * W;
      for (let y = yUfer + 1.5 * dpr; y < H; y += 2.5 * dpr) {
        const k = (y - yUfer) / (H - yUfer);
        if (hash01(i * 17 + y * 0.37) < 0.35 + k * 0.4) continue;
        const b = (1.2 + hash01(y * 1.9 + i) * 2.4) * s * (0.4 + k);
        x.fillStyle = `rgba(255,190,110,${0.22 * (1 - k)})`;
        x.fillRect(lx - b / 2 + (hash01(y + i * 3) - 0.5) * 2 * s * k, y, b, 1.1 * dpr);
      }
    }
    for (const h of haeuser) {
      if (hash01(h.i * 5.5) < 0.6) continue;
      const lx = h.x + h.breit / 2;
      for (let y = yUfer + 1 * dpr; y < yUfer + h.hoch * 1.5; y += 2.2 * dpr) {
        if (hash01(h.i * 13 + y * 0.71) < 0.45) continue;
        const k = (y - yUfer) / (h.hoch * 1.5);
        x.fillStyle = `rgba(255,170,90,${0.18 * (1 - k)})`;
        x.fillRect(lx - h.breit * 0.3, y, h.breit * 0.6, 1 * dpr);
      }
    }
    // Der Mond auf dem Wasser.
    // Feine Wellenlinien.
    for (let y = yUfer + 3 * dpr; y < H; y += (2 + (y - yUfer) / (H - yUfer) * 7) * dpr) {
      x.strokeStyle = `rgba(120,130,200,${0.05 + 0.05 * hash01(y)})`;
      x.lineWidth = 1 * dpr;
      x.beginPath();
      const x0 = hash01(y * 1.3) * W * 0.6;
      x.moveTo(x0, y);
      x.lineTo(x0 + W * (0.2 + hash01(y * 2.1) * 0.5), y);
      x.stroke();
    }
    // Ein Uferstreifen mit Linie, wo Stadt und Wasser sich treffen.
    x.fillStyle = "rgba(255,190,120,0.18)";
    x.fillRect(0, yUfer, W, 1 * dpr);
    return c;
  }

  // Derselbe Himmel, wenn ein Bouquet ihn erhellt: ein warmer Schein über
  // der Mitte, die Grate der Berge und das Wasser darunter. Wird mit
  // globalAlpha aufgelegt – nie als Überzug in jedem Bild neu gerechnet.
  function lichtMalen() {
    const W = view.W;
    const H = view.H;
    const c = leinwand(W, H);
    const x = c.getContext("2d");
    const cy = Y(75);
    const r = Math.max(W, H) * 0.7;
    const gr = x.createRadialGradient(W / 2, cy, 0, W / 2, cy, r);
    gr.addColorStop(0, "rgba(255,230,200,0.28)");
    gr.addColorStop(0.45, "rgba(200,170,220,0.12)");
    gr.addColorStop(1, "rgba(120,110,180,0)");
    x.fillStyle = gr;
    x.fillRect(0, 0, W, H);
    // Die Berge: ihre Flanken fangen das Licht.
    const s = PX();
    const yUfer = Y(UFER);
    const pts = bergZug(x, -W * 0.05, W * 1.05, yUfer, s * 52, 0.12, 1.7);
    x.strokeStyle = "rgba(255,220,200,0.35)";
    x.lineWidth = 2.5 * view.dpr;
    x.beginPath();
    pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
    x.stroke();
    // Das Wasser glänzt.
    const see = x.createLinearGradient(0, yUfer, 0, H);
    see.addColorStop(0, "rgba(200,180,230,0.22)");
    see.addColorStop(1, "rgba(200,180,230,0)");
    x.fillStyle = see;
    x.fillRect(0, yUfer, W, H - yUfer);
    return c;
  }

  // Die Zuschauer vorne am Quai, in zwei Reihen: Köpfe und Schultern, Mützen,
  // Kapuzen, ein Kind auf den Schultern, ein hochgehaltenes Handy – als
  // Scherenschnitt. lichtrand: nur der obere Rand, den das Feuerwerk erhellt.
  function zuschauerMalen(lichtrand) {
    const W = view.W;
    const H = view.H;
    const dpr = view.dpr;
    const hoch = Math.round(Math.min(H * 0.13, 84 * dpr * (view.hochkant ? 1 : 1.15)));
    const c = leinwand(W, hoch + 4 * dpr);
    const x = c.getContext("2d");
    const kopfR = hoch * 0.12;
    const reihen = [[0.78, 0.3, 11], [1, 0.5, 3]].map(([skala, oben, saat]) => {
      const figuren = [];
      let fx = -kopfR * (saat === 3 ? 1 : 2.4);
      let i = 0;
      while (fx < W + kopfR * 3) {
        const gross = (0.84 + hash01(i * 3.7 + saat) * 0.28) * skala;
        figuren.push({ x: fx, gross, i, art: hash01(i * 5.9 + saat), neig: (hash01(i * 8.3 + saat) - 0.5) * 0.3, kopfY: hoch * (oben - (gross / skala - 0.84) * 0.35) });
        fx += kopfR * skala * (3 + hash01(i * 2.3 + saat) * 1.6);
        i += 1;
      }
      return figuren;
    });
    const figur = (f, dy) => {
      const kr = kopfR * f.gross;
      const ky = f.kopfY + dy;
      const unten = hoch + 6 * dpr;
      // Schultern und Rumpf: schräg abfallend zum Hals.
      x.beginPath();
      x.moveTo(f.x - kr * 2.7, unten);
      x.quadraticCurveTo(f.x - kr * 2.75, ky + kr * 2.3, f.x - kr * 1.9, ky + kr * 1.95);
      x.quadraticCurveTo(f.x - kr * 1.1, ky + kr * 1.6, f.x - kr * 0.5, ky + kr * 1.2);
      x.lineTo(f.x + kr * 0.5, ky + kr * 1.2);
      x.quadraticCurveTo(f.x + kr * 1.1, ky + kr * 1.6, f.x + kr * 1.9, ky + kr * 1.95);
      x.quadraticCurveTo(f.x + kr * 2.75, ky + kr * 2.3, f.x + kr * 2.7, unten);
      x.closePath();
      x.fill();
      // Der Kopf, ein wenig geneigt.
      x.beginPath();
      x.ellipse(f.x + f.neig * kr * 0.6, ky, kr * 0.84, kr, f.neig, 0, TAU);
      x.fill();
      const a = f.art;
      if (a < 0.08) {
        // Ein Kind auf den Schultern, die Arme hoch.
        const cy = ky - kr * 2.1;
        x.beginPath();
        x.ellipse(f.x, cy, kr * 0.66, kr * 0.72, 0, 0, TAU);
        x.fill();
        x.beginPath();
        x.ellipse(f.x, cy + kr * 1.25, kr * 0.85, kr * 0.75, 0, 0, TAU);
        x.fill();
        x.lineWidth = kr * 0.34;
        x.lineCap = "round";
        x.strokeStyle = x.fillStyle;
        x.beginPath();
        x.moveTo(f.x - kr * 0.55, cy + kr * 0.9);
        x.lineTo(f.x - kr * 1.25, cy - kr * 0.7);
        x.moveTo(f.x + kr * 0.55, cy + kr * 0.9);
        x.lineTo(f.x + kr * 1.2, cy - kr * 0.8);
        x.stroke();
      } else if (a < 0.2) {
        // Eine Mütze mit Bommel.
        x.beginPath();
        x.ellipse(f.x, ky - kr * 0.35, kr * 0.92, kr * 0.75, 0, Math.PI, 0);
        x.fill();
        x.beginPath();
        x.arc(f.x, ky - kr * 1.15, kr * 0.3, 0, TAU);
        x.fill();
      } else if (a < 0.32) {
        // Ein Haarknoten.
        x.beginPath();
        x.arc(f.x - kr * 0.1, ky - kr * 0.95, kr * 0.38, 0, TAU);
        x.fill();
      } else if (a < 0.42) {
        // Ein Rossschwanz.
        x.beginPath();
        x.ellipse(f.x + kr * 0.85, ky + kr * 0.35, kr * 0.3, kr * 0.78, 0.45, 0, TAU);
        x.fill();
      } else if (a < 0.5) {
        // Eine Kapuze.
        x.beginPath();
        x.ellipse(f.x, ky + kr * 0.1, kr * 1.12, kr * 1.18, 0, 0, TAU);
        x.fill();
      } else if (a < 0.57) {
        // Ein hochgehaltenes Handy.
        x.lineWidth = kr * 0.4;
        x.lineCap = "round";
        x.strokeStyle = x.fillStyle;
        x.beginPath();
        x.moveTo(f.x + kr * 1.5, ky + kr * 1.8);
        x.lineTo(f.x + kr * 1.9, ky - kr * 1.3);
        x.stroke();
        x.fillRect(f.x + kr * 1.42, ky - kr * 2.5, kr * 0.95, kr * 1.4);
      } else if (a < 0.62) {
        // Ein Arm zeigt hinauf.
        x.lineWidth = kr * 0.42;
        x.lineCap = "round";
        x.strokeStyle = x.fillStyle;
        x.beginPath();
        x.moveTo(f.x - kr * 1.6, ky + kr * 1.9);
        x.lineTo(f.x - kr * 2.2, ky - kr * 0.4);
        x.lineTo(f.x - kr * 2.5, ky - kr * 2.2);
        x.stroke();
      } else if (a < 0.7) {
        // Eine Mütze mit Schild.
        x.beginPath();
        x.ellipse(f.x, ky - kr * 0.3, kr * 0.9, kr * 0.62, 0, Math.PI, 0);
        x.fill();
        x.fillRect(f.x, ky - kr * 0.42, kr * 1.5, kr * 0.22);
      }
    };
    const handys = (dy) => {
      reihen.forEach((reihe) => reihe.forEach((f) => {
        if (!(f.art >= 0.5 && f.art < 0.57)) return;
        const kr = kopfR * f.gross;
        x.fillStyle = "rgba(150,200,255,0.85)";
        x.fillRect(f.x + kr * 1.52, f.kopfY + dy - kr * 2.38, kr * 0.75, kr * 1.15);
      }));
    };
    if (!lichtrand) {
      // Hinten etwas heller (Dunst), vorne schwarz; oben je ein Hauch Mondlicht.
      [["rgba(110,124,190,0.3)", "#0b0e20"], ["rgba(120,136,200,0.35)", "#020309"]].forEach(([rand, farbe], r) => {
        x.fillStyle = rand;
        reihen[r].forEach((f) => figur(f, -1.2 * dpr));
        x.fillStyle = farbe;
        reihen[r].forEach((f) => figur(f, 0));
      });
      handys(0);
      return c;
    }
    x.fillStyle = "rgba(255,226,200,0.9)";
    reihen.forEach((reihe) => reihe.forEach((f) => figur(f, -1.6 * dpr)));
    x.globalCompositeOperation = "destination-out";
    x.fillStyle = "#000";
    reihen.forEach((reihe) => reihe.forEach((f) => figur(f, 0.5 * dpr)));
    x.globalCompositeOperation = "source-over";
    return c;
  }

  // Das Floss: ein dunkler Ponton mit Geländer, zwei Fahnen und drei
  // Mörsern in Holzkisten.
  function flossMalen() {
    const s = PX();
    const dpr = view.dpr;
    const breit = 86 * s;
    const hoch = 9.5 * s;
    const c = leinwand(breit, hoch);
    const x = c.getContext("2d");
    const ox = breit / 2;           // x = 0 der Welt
    const oy = 4.5 * s;             // y = 0 der Welt (die Mündung)
    const wy = (y) => oy - y * s;
    // Rumpf.
    const rumpf = x.createLinearGradient(0, wy(-1.6), 0, wy(-4.6));
    rumpf.addColorStop(0, "#1c1a24");
    rumpf.addColorStop(1, "#0a0910");
    x.fillStyle = rumpf;
    x.beginPath();
    x.moveTo(ox - 39 * s, wy(-1.6));
    x.lineTo(ox + 39 * s, wy(-1.6));
    x.lineTo(ox + 36.5 * s, wy(-4.6));
    x.lineTo(ox - 36.5 * s, wy(-4.6));
    x.closePath();
    x.fill();
    x.fillStyle = "#2d2836";
    x.fillRect(ox - 39 * s, wy(-1.6), 78 * s, 0.45 * s);
    // Bretter des Decks.
    x.strokeStyle = "rgba(255,200,150,0.06)";
    x.lineWidth = 1 * dpr;
    for (let i = -38; i <= 38; i += 2.2) {
      x.beginPath();
      x.moveTo(ox + i * s, wy(-1.65));
      x.lineTo(ox + i * s, wy(-4.4));
      x.stroke();
    }
    // Geländer mit Pfosten.
    x.strokeStyle = "#16131c";
    x.lineWidth = Math.max(1, 0.25 * s);
    x.beginPath();
    x.moveTo(ox - 38 * s, wy(-0.2));
    x.lineTo(ox + 38 * s, wy(-0.2));
    x.stroke();
    for (let i = -38; i <= 38; i += 4.75) {
      x.beginPath();
      x.moveTo(ox + i * s, wy(-1.6));
      x.lineTo(ox + i * s, wy(-0.2));
      x.stroke();
    }
    // Die Kisten der Mörser: Holz mit Latten, oben ein Rand im Lampenlicht.
    for (const rx of K.ROHR_X) {
      const kx = ox + rx * s;
      const holz = x.createLinearGradient(0, wy(0.2), 0, wy(-1.6));
      holz.addColorStop(0, "#5a4129");
      holz.addColorStop(1, "#2c1f14");
      x.fillStyle = holz;
      x.fillRect(kx - 4 * s, wy(0.2), 8 * s, 1.8 * s);
      x.fillStyle = "#7a5a38";
      x.fillRect(kx - 4 * s, wy(0.2), 8 * s, 0.32 * s);
      x.strokeStyle = "rgba(0,0,0,0.4)";
      x.lineWidth = 1 * dpr;
      for (const lx of [-2.7, 2.7]) {
        x.beginPath();
        x.moveTo(kx + lx * s, wy(0.2));
        x.lineTo(kx + lx * s, wy(-1.6));
        x.stroke();
      }
      x.strokeRect(kx - 4 * s, wy(0.2), 8 * s, 1.8 * s);
    }
    // Zwei Feuerwerker an den Enden, im Gegenlicht.
    x.fillStyle = "#0b0a12";
    for (const [fx, dreh] of [[-33, 1], [33, -1]]) {
      const px = ox + fx * s;
      x.beginPath();
      x.ellipse(px, wy(2.6), 0.55 * s, 0.6 * s, 0, 0, TAU);
      x.fill();
      x.beginPath();
      x.moveTo(px - 0.9 * s, wy(-1.6));
      x.lineTo(px - 0.8 * s, wy(1.9));
      x.quadraticCurveTo(px, wy(2.3), px + 0.8 * s, wy(1.9));
      x.lineTo(px + 0.9 * s, wy(-1.6));
      x.closePath();
      x.fill();
      // Ein Arm zeigt zum Himmel.
      x.lineWidth = 0.35 * s;
      x.lineCap = "round";
      x.strokeStyle = "#0b0a12";
      x.beginPath();
      x.moveTo(px + dreh * 0.6 * s, wy(1.6));
      x.lineTo(px + dreh * 1.5 * s, wy(3.4));
      x.stroke();
      // Die Stirnlampe.
      x.fillStyle = "rgba(255,236,190,0.95)";
      x.fillRect(px + dreh * 0.35 * s - 0.15 * s, wy(2.75), 0.3 * s, 0.22 * s);
      x.fillStyle = "#0b0a12";
    }
    // Arbeitslampen an der Reling: warme Lichtpunkte, ihr Schein auf dem Deck.
    for (const lx of [-19.5, -6.5, 6.5, 19.5]) {
      const px = ox + lx * s;
      const py = wy(-0.2);
      const hof = x.createRadialGradient(px, py, 0, px, py, 3 * s);
      hof.addColorStop(0, "rgba(255,200,130,0.4)");
      hof.addColorStop(1, "rgba(255,200,130,0)");
      x.fillStyle = hof;
      x.fillRect(px - 3 * s, py - 3 * s, 6 * s, 6 * s);
      x.fillStyle = "#ffe2a8";
      x.beginPath();
      x.arc(px, py, 0.28 * s, 0, TAU);
      x.fill();
    }
    // Fahnenstangen an beiden Enden (die Fahnen selbst wehen im Bild).
    x.strokeStyle = "#2a2530";
    x.lineWidth = Math.max(1, 0.3 * s);
    for (const fx of [-37, 37]) {
      x.beginPath();
      x.moveTo(ox + fx * s, wy(-1.6));
      x.lineTo(ox + fx * s, wy(6.5));
      x.stroke();
    }
    return { c, ox, oy };
  }

  // Ein Ring im Glanz seiner Farbe – vorgemalt in der Grösse des Bildes.
  function ringSprite(art) {
    const key = `r${art}`;
    let c = sprites.get(key);
    if (c) return c;
    const s = PX();
    const R = K.R * s;
    const n = Math.ceil(R * 2 + 16 * view.dpr);
    c = leinwand(n, n);
    const x = c.getContext("2d");
    const [r, gg, b] = FARBE[art].rgb;
    const m = n / 2;
    const gr = x.createRadialGradient(m, m, R * 0.55, m, m, n / 2);
    gr.addColorStop(0, `rgba(${r},${gg},${b},0)`);
    gr.addColorStop((R - m * 0.12) / m, `rgba(${r},${gg},${b},0.06)`);
    gr.addColorStop(R / m, `rgba(${r},${gg},${b},0.42)`);
    gr.addColorStop(Math.min(0.99, (R + 5 * view.dpr) / m), `rgba(${r},${gg},${b},0.08)`);
    gr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    x.fillStyle = gr;
    x.fillRect(0, 0, n, n);
    // Innen ein Hauch, damit man sieht, wo die Mitte ist.
    const innen = x.createRadialGradient(m, m, 0, m, m, R);
    innen.addColorStop(0, `rgba(${r},${gg},${b},0.12)`);
    innen.addColorStop(1, `rgba(${r},${gg},${b},0.02)`);
    x.fillStyle = innen;
    x.beginPath();
    x.arc(m, m, R, 0, TAU);
    x.fill();
    sprites.set(key, c);
    return c;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  // Wie viele Schläge bis ms noch fehlen.
  const schlaegeBis = (W, ms, jetzt) => kern.schlagBei(W, ms) - kern.schlagBei(W, jetzt);
  const GRAD_JE_SCHLAG = 40 * Math.PI / 180;
  // Der Puls: hell auf dem Schlag, dann abklingend.
  function pulsJetzt() {
    const S = state.S;
    if (!S || state.phase === "bereit") return 0;
    const b = kern.schlagBei(S.W, S.ms);
    const f = b - Math.floor(b);
    return Math.exp(-f * 5);
  }

  function zeichneRauch() {
    if (!state.rauch.length) return;
    const s = PX();
    const dunkel = rauchSprite(false);
    const hell = rauchSprite(true);
    const t = state.zeit;
    for (const r of state.rauch) {
      const alter = t - r.t0;
      const a = clamp(alter / 0.6, 0, 1) * clamp((r.leben - alter) / 3, 0, 1) * 0.75 * r.dichte;
      if (a < 0.01) continue;
      const d = r.r * 2.2 * s;
      const px = X(r.x) - d / 2;
      const py = Y(r.y) - d / 2;
      g.globalAlpha = a;
      g.drawImage(dunkel, px, py, d, d);
      if (state.licht > 0.03) {
        g.globalAlpha = a * Math.min(1, state.licht * 0.9);
        g.drawImage(hell, px, py, d, d);
      }
    }
    g.globalAlpha = 1;
  }

  function zeichneHimmelsfeuer() {
    const t = state.zeit;
    const s = PX();
    const dpr = view.dpr;
    g.globalCompositeOperation = "lighter";
    // Der Schein jedes Bouquets.
    for (const b of state.bouquets) {
      const a = t - b.t0;
      const k = a < 0.06 ? a / 0.06 : Math.exp(-(a - 0.06) * 2.6);
      if (k < 0.02) continue;
      const sp = leuchtpunkt(b.farbe, true);
      const d = 70 * s * b.gross;
      g.globalAlpha = k * (ruhig() ? 0.35 : 0.7);
      g.drawImage(sp, X(b.x) - d / 2, Y(b.y) - d / 2, d, d);
    }
    // Die Sterne: ein Strich in Flugrichtung, dazu der Leuchtpunkt.
    g.lineCap = "round";
    for (let i = 0; i < state.funken.length; i += 1) {
      const f = state.funken[i];
      const alter = t - f.t0;
      const rest = 1 - alter / f.leben;
      const farbe = f.spaet && rest < 0.45 ? f.spaet : f.farbe;
      // Erst weissglühend, dann die Farbe, am Schluss flackernd.
      let hell = rest > 0.85 ? 1 : rest > 0.25 ? 0.95 : rest / 0.25;
      if (f.knister && rest < 0.5) hell *= Math.random() < 0.45 ? 1.4 : 0.15;
      if (rest < 0.3 && !f.knister) hell *= 0.65 + Math.random() * 0.35;
      if (hell < 0.03) continue;
      const px = X(f.x);
      const py = Y(f.y);
      const lx = f.vx * f.schweif * s;
      const ly = -f.vy * f.schweif * s;
      const [r, gg, b] = farbe;
      g.globalAlpha = clamp(hell * 0.7, 0, 1);
      g.strokeStyle = `rgb(${r},${gg},${b})`;
      g.lineWidth = Math.max(1, 0.32 * s * f.gr * (0.5 + rest * 0.5));
      g.beginPath();
      g.moveTo(px - lx, py - ly);
      g.lineTo(px, py);
      g.stroke();
      const d = (2.6 + rest * 2.2) * s * f.gr * (f.knister ? 0.8 : 1);
      g.globalAlpha = clamp(hell, 0, 1);
      g.drawImage(leuchtpunkt(farbe), px - d / 2, py - d / 2, d, d);
      // Solange er frisch ist, ein weicher Hof um jeden zweiten.
      if (!ruhig() && rest > 0.45 && (i & 1)) {
        const h = 9 * s * f.gr;
        g.globalAlpha = clamp((rest - 0.45) * 0.5, 0, 0.3);
        g.drawImage(leuchtpunkt(farbe, true), px - h / 2, py - h / 2, h, h);
      }
    }
    // Kleine Funken.
    for (const f of state.glitzer) {
      const alter = t - f.t0;
      const rest = 1 - alter / f.leben;
      if (f.blitz) {
        const d = f.gr * s * (2 + alter * 30) * 2;
        g.globalAlpha = ruhig() ? rest * 0.3 : rest;
        g.drawImage(leuchtpunkt(f.farbe), X(f.x) - d / 2, Y(f.y) - d / 2, d, d);
        continue;
      }
      const d = Math.max(1.5 * dpr, f.gr * s * 1.6);
      g.globalAlpha = rest * (0.6 + Math.random() * 0.4);
      g.drawImage(leuchtpunkt(f.farbe), X(f.x) - d / 2, Y(f.y) - d / 2, d, d);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  // Die Spiegelung im See: unter jedem Bouquet eine Bahn aus Licht.
  function zeichneSpiegelung() {
    const t = state.zeit;
    const s = PX();
    const yUfer = Y(UFER) + 1;
    const h = view.H - yUfer;
    if (h <= 4) return;
    g.save();
    g.beginPath();
    g.rect(0, yUfer, view.W, h);
    g.clip();
    g.globalCompositeOperation = "lighter";
    for (const b of state.bouquets) {
      const a = t - b.t0;
      const k = a < 0.06 ? a / 0.06 : Math.exp(-(a - 0.06) * 1.6);
      if (k < 0.03) continue;
      const sp = spiegelSprite(b.farbe);
      const breit = 30 * s * b.gross;
      g.globalAlpha = Math.min(1, k * 1.2);
      g.drawImage(sp, X(b.x) - breit / 2, yUfer, breit, h);
    }
    // Die Sterne selbst, gestaucht unter dem Floss: je ein waagrechter
    // Strich, der zittert.
    const yWasser = Y(-4.6);
    const stauch = 0.3;
    const jeder = state.funken.length > 500 ? 2 : 1;
    for (let i = 0; i < state.funken.length; i += jeder) {
      const f = state.funken[i];
      const rest = 1 - (t - f.t0) / f.leben;
      if (rest <= 0.05) continue;
      const my = yWasser + (f.y + 4.6) * s * stauch;
      if (my > view.H) continue;
      const farbe = f.spaet && rest < 0.45 ? f.spaet : f.farbe;
      const w = 5 * s * f.gr;
      const h = Math.max(2 * view.dpr, 1.1 * s);
      g.globalAlpha = clamp(rest * 0.85, 0, 0.75);
      g.drawImage(leuchtpunkt(farbe), X(f.x) + Math.sin(f.y * 1.7 + t * 9) * 0.6 * s - w / 2, my - h / 2, w, h);
    }
    // Raketen spiegeln sich als kurzer Strich.
    const S = state.S;
    if (S) {
      for (const r of S.raketen) {
        if (r.fertig || r.y <= 0) continue;
        g.globalAlpha = 0.5;
        const d = 3 * s;
        g.drawImage(leuchtpunkt(FARBE[r.s.k].rgb, true), X(K.ROHR_X[r.rohr]) - d / 2, yUfer + (r.y * 0.25) * s * 0.4, d, d * 1.8);
      }
    }
    g.restore();
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  function zeichneFloss() {
    if (!floss) floss = flossMalen();
    const s = PX();
    const t = state.zeit;
    const dpr = view.dpr;
    // Das Floss schaukelt kaum merklich.
    const schaukel = ruhig() ? 0 : Math.sin(t * 0.8) * 0.15 * s;
    const fx = X(0) - floss.ox;
    const fy = Y(0) - floss.oy + schaukel;
    // Seine Spiegelung.
    g.globalAlpha = 0.25;
    g.save();
    g.translate(fx, Y(-4.6) + schaukel);
    g.scale(1, -0.5);
    g.drawImage(floss.c, 0, -(floss.oy + 4.6 * s));
    g.restore();
    g.globalAlpha = 1;
    g.drawImage(floss.c, fx, fy);
    // Die Fahnen: rot mit weissem Kreuz, sie wehen mit dem Wind.
    const w = wind(t);
    for (const fxw of [-37, 37]) {
      const px = X(fxw);
      const py = Y(6.4) + schaukel;
      const lang = 4.2 * s;
      const hoch = 2.6 * s;
      const welle = (k) => Math.sin(t * (4 + w) - k * 4) * 0.35 * s * k * (0.6 + w * 0.3);
      g.fillStyle = "#c8243a";
      g.beginPath();
      g.moveTo(px, py);
      for (let k = 0; k <= 1.001; k += 0.25) g.lineTo(px + lang * k, py + welle(k));
      for (let k = 1; k >= -0.001; k -= 0.25) g.lineTo(px + lang * k, py + hoch + welle(k));
      g.closePath();
      g.fill();
      g.fillStyle = "#f4eee6";
      const mx = px + lang * 0.5;
      const my = py + hoch * 0.5 + welle(0.5);
      g.fillRect(mx - 0.25 * s, my - 0.8 * s, 0.5 * s, 1.6 * s);
      g.fillRect(mx - 0.8 * s, my - 0.25 * s, 1.6 * s, 0.5 * s);
    }
    // Die Mörser: welches Rohr ist dran, welche Rakete steckt darin?
    const S = state.S;
    const aktiv = S ? kern.rohreBei(S.W, S.ms) : [1];
    K.ROHR_X.forEach((rx, i) => {
      const px = X(rx);
      const py = Y(0) + schaukel;
      const stoss = clamp(1 - (t - state.rohrStoss[i]) / 0.18, 0, 1);
      const an = aktiv.includes(i) || (S && S.offen[i].length);
      const q = S ? S.offen[i][0] : null;
      // Der Lichtkegel des Rohrs, wenn gedrückt.
      const gedr = clamp(1 - (t - state.gedrueckt[i]) / 0.25, 0, 1);
      if (gedr > 0) {
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = gedr * 0.5;
        const d = 12 * s;
        g.drawImage(leuchtpunkt([255, 220, 170], true), px - d / 2, py - d / 2, d, d);
        g.globalAlpha = 1;
        g.globalCompositeOperation = "source-over";
      }
      // Das Rohr.
      const rb = 2.1 * s;
      const rh = 3.2 * s;
      const oben = py - stoss * 0.5 * s;
      const metall = g.createLinearGradient(px - rb / 2, 0, px + rb / 2, 0);
      metall.addColorStop(0, an ? "#2a2830" : "#1c1a22");
      metall.addColorStop(0.35, an ? "#5d5866" : "#34303a");
      metall.addColorStop(1, an ? "#1f1d25" : "#16141b");
      g.fillStyle = metall;
      g.fillRect(px - rb / 2, oben, rb, rh);
      g.fillStyle = an ? "#8d8697" : "#45414c";
      g.fillRect(px - rb / 2 - 0.2 * s, oben - 0.25 * s, rb + 0.4 * s, 0.5 * s);
      // Die Rakete darin: ihre Kappe in ihrer Farbe.
      if (q) {
        const f = FARBE[q.k];
        g.fillStyle = f.haupt;
        g.beginPath();
        g.arc(px, oben - 0.05 * s, rb * 0.42, Math.PI, 0);
        g.fill();
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = 0.55 + 0.35 * pulsJetzt();
        const d = 5.5 * s;
        g.drawImage(leuchtpunkt(f.rgb, true), px - d / 2, oben - d / 2, d, d);
        g.globalAlpha = 1;
        g.globalCompositeOperation = "source-over";
      } else if (!an) {
        // Ein Rohr, das noch nicht dran ist: eine Plane darüber.
        g.fillStyle = "#24212a";
        g.fillRect(px - rb * 0.7, oben - 0.35 * s, rb * 1.4, 0.5 * s);
      }
    });
    // Mündungsfeuer.
    g.globalCompositeOperation = "lighter";
    for (const b of state.blitz) {
      const a = t - b.t0;
      const k = Math.exp(-a * 12);
      const d = (6 + a * 20) * s;
      g.globalAlpha = k * (ruhig() ? 0.5 : 1);
      g.drawImage(leuchtpunkt([255, 210, 150]), X(K.ROHR_X[b.rohr]) - d / 2, Y(1) - d / 2, d, d);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    void dpr;
  }

  // Die Ringe mit ihrer Zündschnur.
  function zeichneRinge() {
    const S = state.S;
    if (!S) return;
    const W = S.W;
    const t = state.zeit;
    const s = PX();
    const dpr = view.dpr;
    const puls = pulsJetzt();
    const R = K.R * s;
    const Rf = (K.R + 2.4) * s;
    for (let i = Math.max(0, S.ab - 8); i < W.ringe.length; i += 1) {
      const ring = W.ringe[i];
      if (!S.da[i] && ring.tE > S.ms) continue;
      const bild = ringBild(ring);
      const letzte = ring.schuesse[ring.schuesse.length - 1];
      const alleZu = ring.schuesse.every((x) => x.erledigt);
      // Nach dem letzten Zünden blendet er aus, gebrochen schneller.
      let aus = 1;
      if (alleZu) {
        const seit = t - Math.max(bild.bruch || 0, ...(bild.zuend.map((z) => z.t)), 0);
        aus = clamp(1 - seit / (bild.bruch ? 0.9 : 0.35), 0, 1);
        if (aus <= 0) continue;
      }
      const cx = X(K.ROHR_X[ring.rohr]);
      const cy = Y(ring.H);
      const f = FARBE[ring.k];
      // Einblenden.
      const ein = clamp((S.ms - ring.tE) / 220, 0, 1);
      const a = ein * aus;
      // Der Weg der Rakete: eine gepunktete Linie vom Rohr zum Ring.
      if (!alleZu) {
        g.globalAlpha = 0.16 * a;
        g.strokeStyle = f.haupt;
        g.lineWidth = Math.max(1, 0.18 * s);
        g.setLineDash([0.6 * s, 1.4 * s]);
        g.beginPath();
        g.moveTo(cx, Y(1.5));
        g.lineTo(cx, cy + R);
        g.stroke();
        g.setLineDash([]);
      }
      // Glanz und Reif.
      const zuend = bild.zuend.length ? t - bild.zuend[bild.zuend.length - 1].t : 9;
      const blitz = zuend < 0.3 ? 1 - zuend / 0.3 : 0;
      const sp = ringSprite(ring.k);
      const gr = 1 + puls * 0.05 + blitz * 0.25;
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = a * (0.6 + puls * 0.4 + blitz);
      g.drawImage(sp, cx - (sp.width * gr) / 2, cy - (sp.height * gr) / 2, sp.width * gr, sp.height * gr);
      g.globalCompositeOperation = "source-over";
      const gebrochen = bild.bruch ? clamp((t - bild.bruch) / 0.9, 0, 1) : 0;
      g.globalAlpha = a;
      g.lineWidth = Math.max(1.5, 0.42 * s) * (1 + puls * 0.25);
      if (gebrochen) {
        // Zerbrochen: erst ein dumpfroter Schein, dann sechs Stücke, die
        // auseinander- und hinunterfallen.
        if (gebrochen < 0.4) {
          g.globalCompositeOperation = "lighter";
          g.globalAlpha = a * (1 - gebrochen / 0.4) * (ruhig() ? 0.3 : 0.7);
          const d = R * 3.2;
          g.drawImage(leuchtpunkt([255, 90, 60], true), cx - d / 2, cy - d / 2, d, d);
          g.globalCompositeOperation = "source-over";
        }
        g.globalAlpha = a;
        g.strokeStyle = gebrochen < 0.15 ? f.haupt : "rgba(190,170,175,0.9)";
        g.lineWidth = Math.max(2, 0.5 * s);
        for (let k = 0; k < 6; k += 1) {
          const w0 = (k / 6) * TAU + 0.1;
          const off = gebrochen * 3 * s;
          g.beginPath();
          g.arc(cx + Math.cos(w0 + 0.4) * off, cy + Math.sin(w0 + 0.4) * off + gebrochen * gebrochen * 9 * s, R, w0 + gebrochen * 0.6, w0 + TAU / 6 - 0.3 + gebrochen * 0.6);
          g.stroke();
        }
        g.globalAlpha = 1;
        continue;
      }
      g.strokeStyle = f.haupt;
      g.beginPath();
      g.arc(cx, cy, R, 0, TAU);
      g.stroke();
      // Die Mitte: ein feiner Kreis – mitten drin zählt drei.
      g.globalAlpha = a * 0.45;
      g.lineWidth = Math.max(1, 0.14 * s);
      g.strokeStyle = f.hell;
      g.beginPath();
      g.arc(cx, cy, R * 0.3, 0, TAU);
      g.stroke();
      if (ring.schuesse.length > 1) {
        // Ein Doppelring: ein zweiter Reif aussen, solange beide noch kommen.
        if (!ring.schuesse[0].erledigt) {
          g.globalAlpha = a * 0.8;
          g.lineWidth = Math.max(1, 0.28 * s);
          g.strokeStyle = f.haupt;
          g.beginPath();
          g.arc(cx, cy, R * 0.82, 0, TAU);
          g.stroke();
        }
      }
      // Die Zündschnur: links herum bis oben, wo der Ring zündet. Je Schlag
      // ein Knoten; der helle ist der, bei dem die Rakete los muss.
      if (!alleZu) {
        const rest = schlaegeBis(W, letzte.tZ, S.ms);
        const bis = Math.max(0, rest) * GRAD_JE_SCHLAG;
        const w = (th) => -Math.PI / 2 - th;   // th: vom Gipfel links herum
        g.globalAlpha = a;
        g.lineCap = "round";
        g.strokeStyle = "#a48a68";
        g.lineWidth = Math.max(2, 0.62 * s);
        g.beginPath();
        g.arc(cx, cy, Rf, w(bis), w(0), false);
        g.stroke();
        g.strokeStyle = "rgba(255,236,200,0.4)";
        g.lineWidth = Math.max(1, 0.2 * s);
        g.beginPath();
        g.arc(cx, cy, Rf - 0.12 * s, w(bis), w(0), false);
        g.stroke();
        // Die Knoten: einer je ganzen Schlag vor dem Zünden.
        const marken = new Map();
        ring.schuesse.forEach((x) => {
          if (x.erledigt || x.rakete) return;
          const vor = schlaegeBis(W, letzte.tZ, x.tS);
          marken.set(Math.round(vor * 2), x);
        });
        for (let j = 1; j <= Math.ceil(rest) + 0.01; j += 1) {
          if (j > rest + 1e-6) break;
          const th = j * GRAD_JE_SCHLAG;
          const kx = cx + Math.cos(w(th)) * Rf;
          const ky = cy + Math.sin(w(th)) * Rf;
          const marke = marken.get(j * 2);
          if (marke) {
            // Der Abschussknoten: gross, in der Farbe der Rakete, mit weissem Kern.
            const nah = clamp(1 - (rest - j) / 1.2, 0, 1);
            g.globalCompositeOperation = "lighter";
            g.globalAlpha = a * (0.5 + nah * 0.5);
            const d = (3.6 + nah * 2.4) * s;
            g.drawImage(leuchtpunkt(f.rgb, true), kx - d / 2, ky - d / 2, d, d);
            g.globalCompositeOperation = "source-over";
            g.globalAlpha = a;
            g.fillStyle = f.haupt;
            g.beginPath();
            g.arc(kx, ky, 0.95 * s, 0, TAU);
            g.fill();
            g.fillStyle = "#fffaf0";
            g.beginPath();
            g.arc(kx, ky, 0.45 * s, 0, TAU);
            g.fill();
          } else {
            g.fillStyle = "#d2bc98";
            g.beginPath();
            g.arc(kx, ky, 0.55 * s, 0, TAU);
            g.fill();
          }
        }
        // Halbe Schläge (Ringe zwischen den Schlägen): auch dort ein Knoten,
        // wenn der Abschuss dort liegt.
        for (const [halb, marke] of marken) {
          if (halb % 2 === 0 || halb / 2 > rest) continue;
          const th = (halb / 2) * GRAD_JE_SCHLAG;
          const kx = cx + Math.cos(w(th)) * Rf;
          const ky = cy + Math.sin(w(th)) * Rf;
          const nah = clamp(1 - (rest - halb / 2) / 1.2, 0, 1);
          g.globalCompositeOperation = "lighter";
          g.globalAlpha = a * (0.5 + nah * 0.5);
          const d = (3.6 + nah * 2.4) * s;
          g.drawImage(leuchtpunkt(f.rgb, true), kx - d / 2, ky - d / 2, d, d);
          g.globalCompositeOperation = "source-over";
          g.globalAlpha = a;
          g.fillStyle = f.haupt;
          g.beginPath();
          g.arc(kx, ky, 0.95 * s, 0, TAU);
          g.fill();
          g.fillStyle = "#fffaf0";
          g.beginPath();
          g.arc(kx, ky, 0.45 * s, 0, TAU);
          g.fill();
          void marke;
        }
        // Der Zündkopf oben, wo der Ring zündet (beim Doppelring zwei).
        ring.schuesse.forEach((x) => {
          if (x.erledigt) return;
          const th = schlaegeBis(W, letzte.tZ, x.tZ) * GRAD_JE_SCHLAG;
          g.fillStyle = "#d8cbb8";
          g.beginPath();
          g.arc(cx + Math.cos(w(th)) * Rf, cy + Math.sin(w(th)) * Rf, 0.62 * s, 0, TAU);
          g.fill();
        });
        // Der Funke am Ende der Schnur.
        if (rest > 0) {
          const kx = cx + Math.cos(w(bis)) * Rf;
          const ky = cy + Math.sin(w(bis)) * Rf;
          g.globalCompositeOperation = "lighter";
          g.globalAlpha = a;
          const d = (4.4 + Math.random() * 1.2) * s;
          g.drawImage(leuchtpunkt([255, 214, 140]), kx - d / 2, ky - d / 2, d, d);
          g.globalCompositeOperation = "source-over";
          if (!ruhig() && Math.random() < 0.5) {
            glitzern({ x: K.ROHR_X[ring.rohr] + (kx - cx) / s, y: ring.H - (ky - cy) / s, vx: (Math.random() - 0.5) * 6, vy: Math.random() * 4, t0: t, leben: 0.25 + Math.random() * 0.2, farbe: [255, 210, 130], gr: 0.45, fallen: true });
          }
        }
      }
      g.globalAlpha = 1;
    }
    void dpr;
  }

  function zeichneRaketen() {
    const S = state.S;
    if (!S) return;
    const s = PX();
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round";
    for (const r of S.raketen) {
      if (r.fertig || r.y <= 0.2) continue;
      const f = FARBE[r.s.k];
      const px = X(K.ROHR_X[r.rohr]);
      const py = Y(r.y);
      // Der Schweif: so lang, wie sie schnell ist.
      const lang = Math.min(14, (r.s.H / r.s.T) * 90) * s;
      const grad = g.createLinearGradient(px, py, px, py + lang);
      grad.addColorStop(0, "rgba(255,230,180,0.9)");
      grad.addColorStop(1, "rgba(255,150,60,0)");
      g.strokeStyle = grad;
      g.lineWidth = Math.max(1.5, 0.45 * s);
      g.globalAlpha = 1;
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px, py + lang);
      g.stroke();
      const d = 4.6 * s;
      g.drawImage(leuchtpunkt(f.rgb), px - d / 2, py - d / 2, d, d);
      const d2 = 10 * s;
      g.globalAlpha = 0.5;
      g.drawImage(leuchtpunkt(f.rgb, true), px - d2 / 2, py - d2 / 2, d2, d2);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  // Die Gegner (geist.js): Jeder zündet sein Feuerwerk von einem kleinen Boot
  // drüben vor der Stadt – klein und fern, unter den Ringen. Ihre Laterne
  // brennt in ihrer Farbe, solange ihre Show läuft.
  const BOOT_Y = UFER - 0.9;
  function zeichneGeister() {
    if (!gegner || state.phase !== "spiel") return [];
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    const namen = [];
    const t = state.zeit;
    const s = PX();
    const andere = orte.filter((o) => !o.ziel);
    andere.forEach((o, i) => {
      if (o.ziel) return;
      const key = `${o.art}:${o.name}`;
      let m = state.geister.get(key);
      if (!m) { m = { c: 0, b: 0, dunkel: -9 }; state.geister.set(key, m); }
      const bx = -40 + 80 * (i + 0.5) / andere.length + (i % 2 ? 3 : -3);
      const c = Math.max(0, Math.round(o.c) || 0);
      const code = Math.floor(c / 8);
      // Ein neuer Takt mit Abschüssen: aus jedem Rohr, das schoss, eine
      // kleine Rakete.
      if (code && c !== m.c) {
        for (let r = 0; r < 3; r += 1) {
          if (!(Math.floor(code / 9 ** r) % 9)) continue;
          state.geistRaketen.push({ x: bx + (r - 1) * 1.6, t0: t, hoch: 26 + hash01(t * 7 + r) * 14, farbe: o.farbe });
          if (state.geistRaketen.length > 24) state.geistRaketen.shift();
        }
      }
      m.c = c;
      const b = Math.round(o.b) || 0;
      if (b > m.b) m.dunkel = t;
      m.b = b;
      const aus = Boolean(c & 4);
      // Das Boot: ein dunkler Rumpf auf dem Wasser, darauf die Laterne.
      const px = X(bx);
      const py = Y(BOOT_Y);
      g.globalAlpha = o.blass * 0.9;
      g.fillStyle = "#05060f";
      g.beginPath();
      g.moveTo(px - 2.6 * s, py);
      g.lineTo(px + 2.6 * s, py);
      g.lineTo(px + 1.8 * s, py + 0.8 * s);
      g.lineTo(px - 1.8 * s, py + 0.8 * s);
      g.closePath();
      g.fill();
      if (!aus) {
        const flacker = t - m.dunkel < 0.8 ? 0.3 : 1;
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = o.blass * flacker;
        const d = 4.5 * s;
        g.drawImage(leuchtpunkt(farbeRgb(o.farbe), true), px - d / 2, py - 0.8 * s - d / 2, d, d);
        g.globalAlpha = o.blass * flacker * 0.9;
        const d2 = 1.6 * s;
        g.drawImage(leuchtpunkt(farbeRgb(o.farbe)), px - d2 / 2, py - 0.8 * s - d2 / 2, d2, d2);
        g.globalCompositeOperation = "source-over";
      }
      g.globalAlpha = 1;
      namen.push({ ...o, sx: px / view.dpr, sy: (py - 2.4 * s) / view.dpr });
    });
    // Ihre Raketen: ein Funke, der steigt, dann ein kleines Bouquet.
    g.globalCompositeOperation = "lighter";
    for (let i = state.geistRaketen.length - 1; i >= 0; i -= 1) {
      const r = state.geistRaketen[i];
      const a = t - r.t0;
      const rgb = farbeRgb(r.farbe);
      if (a < 0.7) {
        const k = a / 0.7;
        const y = BOOT_Y + (r.hoch - BOOT_Y) * (1 - (1 - k) * (1 - k));
        g.globalAlpha = 0.7;
        const d = 1.8 * s;
        g.drawImage(leuchtpunkt(rgb), X(r.x) - d / 2, Y(y) - d / 2, d, d);
        continue;
      }
      if (!r.zerplatzt) {
        r.zerplatzt = true;
        const n = ruhig() ? 8 : 22;
        for (let j = 0; j < n; j += 1) {
          const w = (j / n) * TAU + hash01(j + r.t0) * 0.3;
          const v = 5 + hash01(j * 3 + r.t0) * 2;
          glitzern({ x: r.x, y: r.hoch, vx: Math.cos(w) * v, vy: Math.sin(w) * v, t0: t, leben: 0.8 + hash01(j * 7 + r.t0) * 0.4, farbe: rgb, gr: 0.55, fallen: true });
        }
      }
      if (a > 1.6) state.geistRaketen.splice(i, 1);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    return namen;
  }

  // Eine Farbe aus geist.js ("#rrggbb") als [r, g, b].
  const farben = new Map();
  function farbeRgb(farbe) {
    let rgb = farben.get(farbe);
    if (rgb) return rgb;
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(farbe || ""));
    rgb = m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [220, 220, 255];
    farben.set(farbe, rgb);
    return rgb;
  }

  function zeichneZahlen() {
    if (!state.zahlen.length) return;
    const t = state.zeit;
    const gross = Math.round(clamp(view.cssH * 0.03, 14, 22) * view.dpr);
    g.font = `800 ${gross}px system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const z of state.zahlen) {
      const a = t - z.t0;
      g.globalAlpha = clamp(1 - (a - 0.5) / 0.6, 0, 1);
      const px = X(z.x);
      const py = Y(z.y + a * 4);
      g.lineWidth = 3 * view.dpr;
      g.strokeStyle = "rgba(10,8,24,0.75)";
      g.strokeText(z.text, px, py);
      g.fillStyle = z.farbe;
      g.fillText(z.text, px, py);
    }
    g.globalAlpha = 1;
  }

  // Oben links: die drei Leben als kleine Kugelbomben.
  function zeichneLeben() {
    const S = state.S;
    if (!S || state.phase === "bereit") return;
    const dpr = view.dpr;
    const r = 6 * dpr;
    const y = (view.frei + 16) * dpr;
    for (let i = 0; i < K.LEBEN; i += 1) {
      const x = (16 + i * 20) * dpr;
      const weg = i >= K.LEBEN - S.fehler;
      if (weg) {
        // Eben verloren: Sie zerplatzt in einem grauen Ring.
        const seit = state.zeit - (state.leben[K.LEBEN - 1 - i] ?? -9);
        if (seit < 0.7 && !ruhig()) {
          const k = seit / 0.7;
          g.strokeStyle = `rgba(255,150,120,${(1 - k) * 0.9})`;
          g.lineWidth = 2 * dpr * (1 - k);
          g.beginPath();
          g.arc(x, y, r * (1 + k * 2.2), 0, TAU);
          g.stroke();
        }
        g.fillStyle = "rgba(90,86,100,0.5)";
        g.beginPath();
        g.arc(x, y, r * 0.8, 0, TAU);
        g.fill();
        continue;
      }
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.6;
      g.drawImage(leuchtpunkt([255, 200, 120], true), x - r * 2, y - r * 2, r * 4, r * 4);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
      g.fillStyle = "#2a2230";
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
      g.strokeStyle = "#ffcf7a";
      g.lineWidth = 1.5 * dpr;
      g.stroke();
      g.beginPath();
      g.moveTo(x + r * 0.5, y - r * 0.8);
      g.quadraticCurveTo(x + r, y - r * 1.6, x + r * 1.5, y - r * 1.4);
      g.stroke();
    }
  }

  // Wer neu ist, sieht bei den ersten Ringen, was zu tun ist.
  function zeichneHinweis() {
    const S = state.S;
    if (!state.neuling || state.phase !== "spiel" || state.endet || !S) return;
    const W = S.W;
    // Der erste Schuss, der noch ohne Rakete ist und dessen Ring da ist.
    let s = null;
    for (let i = 0; i < 3; i += 1) {
      const q = S.offen[i][0];
      if (q && (!s || q.tS < s.tS)) s = q;
    }
    if (!s || s.ring.n > 6) return;
    const rest = schlaegeBis(W, s.tS, S.ms);
    if (rest < -0.2) return;
    const neu = s.ring.n === 0 || (s.k === 3 && s.ring.n <= 2) || (s.k === 1 && s.ring.n <= 6);
    if (!neu) return;
    const text = s.ring.n === 0
      ? "Tippe, wenn der Funke den hellen Knoten erreicht"
      : s.k === 3 ? "Blau steigt langsam: früher abschiessen" : "Rot ist schnell: erst kurz vor dem Zünden";
    const gross = Math.round(clamp(view.cssH * 0.022, 11, 15) * view.dpr);
    g.font = `700 ${gross}px system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "bottom";
    g.lineJoin = "round";
    const px = X(K.ROHR_X[s.rohr]);
    const py = Y(s.H + K.R + 6);
    const halb = g.measureText(text).width / 2;
    const x = clamp(px, halb + 8, view.W - halb - 8);
    g.lineWidth = 3 * view.dpr;
    g.strokeStyle = "rgba(8,8,24,0.85)";
    g.strokeText(text, x, py);
    g.fillStyle = "#fff4dc";
    g.fillText(text, x, py);
    // Ein Pfeil zum Rohr, das tippen muss.
    const k = 0.5 + 0.5 * Math.sin(state.zeit * 6);
    g.globalAlpha = 0.5 + k * 0.4;
    g.strokeStyle = FARBE[s.k].hell;
    g.lineWidth = 2.5 * view.dpr;
    const ay = Y(-6.5);
    g.beginPath();
    g.moveTo(px - 6 * view.dpr, ay + 8 * view.dpr);
    g.lineTo(px, ay);
    g.lineTo(px + 6 * view.dpr, ay + 8 * view.dpr);
    g.stroke();
    g.globalAlpha = 1;
  }

  function zeichnen() {
    if (!g) return;
    if (!hintergrund) hintergrund = hintergrundMalen();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.drawImage(hintergrund, 0, 0);
    if (state.licht > 0.015) {
      if (!lichtBild) lichtBild = lichtMalen();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = state.licht;
      g.drawImage(lichtBild, 0, 0);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    }
    zeichneRauch();
    zeichneSpiegelung();
    const namen = zeichneGeister();
    zeichneHimmelsfeuer();
    zeichneRinge();
    zeichneRaketen();
    zeichneFloss();
    // Vorne die Zuschauer.
    if (!vorne) { vorne = zuschauerMalen(false); vorneLicht = zuschauerMalen(true); }
    const vy = view.H - vorne.height + 2 * view.dpr;
    g.drawImage(vorne, 0, vy);
    if (state.licht > 0.03) {
      g.globalAlpha = Math.min(1, state.licht * 1.4);
      g.drawImage(vorneLicht, 0, vy);
      g.globalAlpha = 1;
    }
    zeichneZahlen();
    zeichneHinweis();
    zeichneLeben();
    if (namen.length) {
      g.save();
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      window.LernappGeist.namen(g, namen, { breit: view.cssW, hoch: view.cssH });
      g.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf mit seiner eigenen Saat: derselbe Plan, und die
  // Abschüsse auf den Schritt genau wie damals – der Kern rechnet alles
  // andere Schritt für Schritt neu.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulissenAn();
  }

  function zuschauenTakt() {
    const lauf = zuschauer?.lauf;
    const S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    let n = 0;
    while (!state.endet && !S.aus && (S.tick + K.EIN) * K.TAKT_MS <= t + 1e-6 && n < 60) {
      const o = lauf.ort((S.tick + K.EIN) * K.TAKT_MS) || { a: 0, b: 0, c: 0 };
      const c = Math.max(0, Math.round(o.c) || 0);
      const code = Math.floor(c / 8);
      const wann = [code % 9, Math.floor(code / 9) % 9, Math.floor(code / 81) % 9];
      for (let j = 1; j <= K.EIN && !S.aus; j += 1) {
        const starts = [];
        for (let r = 0; r < 3; r += 1) if (wann[r] === j) starts.push(r);
        kern.schritt(S, starts);
        ereignisse(S, true);
      }
      n += 1;
      // Damals war hier Schluss (c, Bit 4) – auch wenn der Kern es anders
      // sähe (eine sehr lange Aufzeichnung ist dünner).
      if (!S.aus && (c & 4)) {
        S.aus = true;
        S.grund = S.grund || "ohne";
        ende(true);
      }
    }
    if (state.endet) S.ms = Math.max(S.ms, t);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulissenAus();
  }

  // ---------------------------------------------------------------------------
  // Finger und Tasten
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Tipp – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    state.tipps.length = 0;
    state.funken = state.funken.filter((f) => state.zeit - f.t0 < 0.6);
    shell.setPhase("play");
    gegner?.los();
    kulissenAn();
    kids()?.vibrate?.(8);
  }

  // Welches Rohr ein Finger bei x (CSS-Pixel) meint: das nächste, das gerade
  // schiesst.
  function rohrBei(xCss) {
    const S = state.S;
    const aktiv = S ? kern.rohreBei(S.W, S.ms) : [1];
    const wx = (xCss - view.cx) / view.s;
    let best = aktiv[0];
    for (const r of aktiv) if (Math.abs(K.ROHR_X[r] - wx) < Math.abs(K.ROHR_X[best] - wx)) best = r;
    return best;
  }

  // Ein Tipp auf ein Rohr. stempel: die Zeit des Ereignisses (performance.now);
  // ohne ihn gilt er jetzt.
  function tippe(rohr, stempel = null) {
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (state.phase === "bereit") {
      if (shell.live) return;
      losGehts();
      return;
    }
    if (state.endet || !state.S) return;
    state.gedrueckt[rohr] = state.zeit;
    if (stempel === null) state.tipps.push({ rohr, t: state.S.ms + state.rest });
    else state.tipps.push({ rohr, t: Infinity, stempel });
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
    state.S = kern.neuerLauf(kern.neuerPlan(() => zufall.zahl()));
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.rest = 0;
    state.tipps = [];
    state.fenster = [0, 0, 0];
    state.probe = { a: 0, b: 0, c: 0 };
    state.pulsBis = 0;
    state.funken = [];
    state.glitzer = [];
    state.rauch = [];
    state.bouquets = [];
    state.zahlen = [];
    state.blitz = [];
    state.ringBild = new Map();
    state.rohrStoss = [-9, -9, -9];
    state.gedrueckt = [-9, -9, -9];
    state.vorprogramm = 0.4;
    state.applaus = 0;
    state.licht = 0;
    state.leben = [];
    state.geister = new Map();
    state.geistRaketen = [];
    state.neuling = !(Number(store.read()?.runs) >= 3);
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt fw-prompt", "Tippe unter dem Ring, wenn der Funke der Zündschnur den hellen Knoten erreicht: Dann ist die Rakete im Ring, wenn er zündet. Rot steigt schnell, Gold mittel, Blau langsam. Drei Fehlzündungen, und die Show ist vorbei.");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();

    last = performance.now();
    letzterStempel = last;
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 6);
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
    frueh: "Die letzte Rakete war zu früh",
    spaet: "Die letzte Rakete war zu spät",
    ohne: "Ein Ring blieb ohne Rakete",
    zeit: "",
  };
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
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const S = state.S;
    const sekunden = `${Math.round((state.dauer || S.ms) / 1000)} Sekunden`;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      detail: [GRUND_TEXT[state.grund] || "", `${S.treffer} ${S.treffer === 1 ? "Ring" : "Ringe"} gezündet`, sekunden].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Feuerwerker",
    area: "geschwindigkeit",
    accent: "#FFB347",
    accentDark: "#b86e1c",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "fireworks", fassung: "f1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "fireworks", host, art: "tempo", fassung: "f1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Ein Finger irgendwo auf dem Bild: Er meint das Rohr, unter dem er liegt
  // (das nächste, das schiesst). Mehrere Finger zugleich gehen.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    tippe(rohrBei(event.clientX - r.left), event.timeStamp);
  });

  // Am Rechner: A links, S (oder Leertaste) Mitte, D rechts – oder die
  // Pfeile. Schiesst nur ein Rohr, nimmt jede dieser Tasten dieses.
  const TASTE = {
    a: 0, A: 0, ArrowLeft: 0, j: 0, J: 0,
    s: 1, S: 1, w: 1, W: 1, ArrowDown: 1, ArrowUp: 1, " ": 1, k: 1, K: 1,
    d: 2, D: 2, ArrowRight: 2, l: 2, L: 2,
  };
  document.addEventListener("keydown", (event) => {
    const rohr = TASTE[event.key];
    if (rohr === undefined) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    event.preventDefault();
    if (event.repeat) return;
    const S = state.S;
    const aktiv = S ? kern.rohreBei(S.W, S.ms) : [1];
    let ziel = rohr;
    if (!aktiv.includes(rohr)) {
      if (aktiv.length === 1) ziel = aktiv[0];
      else if (rohr === 1) return;
      else ziel = aktiv.reduce((b, r) => (Math.abs(r - rohr) < Math.abs(b - rohr) ? r : b), aktiv[0]);
    }
    tippe(ziel, event.timeStamp);
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });

  // Der Plan als Text: je Ring Rohr, Rakete, Erscheinen und Zünden (in
  // Halbschlägen) – für die Prüfung «derselbe Lauf».
  function kursText(n = 30) {
    const W = state.S.W;
    while (W.ringe.length < n) kern.anhaengen(W);
    return W.ringe.slice(0, n).map((r) => `${"LMR"[r.rohr]}${FARBE[r.k].name[0]}${r.erscheint}>${r.zuend.join("+")}@${Math.round(r.H)}`).join(" ");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappFeuerwerker = {
    K, kern, state, view, FARBE, takt, zeichnen, losGehts, tippe, rohrBei, kursText, X: (x) => X(x) / view.dpr, Y: (y) => Y(y) / view.dpr,
    // Der eingebaute Pilot spielt (true) oder die Finger (false).
    autopilot(an) { state.autopilot = Boolean(an); },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
