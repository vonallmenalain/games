/*
 * haengebruecke.js – Hängebrücke.
 * ---------------------------------------------------------------------------
 * Eine alte Seilbrücke führt durch eine Schlucht im Morgengrauen, hinauf in
 * den Nebel, ohne Ende. Viele Bretter fehlen, manche sind morsch – und hinter
 * der Wanderin reisst die Brücke: Brett um Brett trudelt in die Tiefe, und
 * der Riss holt auf, immer schneller.
 *
 * Zwei Eingaben: Links (oder A, Pfeil links) ist ein Schritt aufs nächste
 * Brett, rechts (D, Pfeil rechts) ein Sprung über das nächste hinweg. Was man
 * schneller tippt, als sie geht, merkt sie sich (SCHLANGE) – nichts geht
 * verloren.
 *
 * Drei Arten Bretter:
 *
 *   heil     braun und fest. Drauf darf man treten und springen.
 *   Loch     da fehlt das Brett, unten ist nur Nebel. Wer hineintritt,
 *            stürzt – darüber springt man.
 *   morsch   dasselbe Holz, aber in Stücke gebrochen, mit Rissen und
 *            Spalten. Es trägt einen Schritt, aber keinen Sprung, und wer
 *            darauf stehen bleibt, bricht ein (MORSCH_HAELT). Darüber
 *            springen darf man.
 *
 * Ein Sprung trägt zwei Bretter weit und dauert nur wenig länger als ein
 * Schritt: Wer springt, wo er kann, ist schneller – aber nur, wenn er sieht,
 * worauf er landet. Gezählt wird das weiteste Brett, das sie erreicht hat.
 *
 * Gebaut wird die Brücke aus dem Zufall (zufall.js; im Turnier für alle
 * dieselbe) – Stück um Stück, mit heilen Brettern dazwischen, die mit der
 * Strecke weniger werden. Jedes Stück führt der Reihe nach ein, was neu ist:
 * erst einzelne Löcher, dann ein morsches Brett, dann Sprung hinter Sprung,
 * morsche Bretter zu zweit, Löcher gleich hinter morschen. Schaffbar ist es
 * immer: Hinter jedem Loch liegt ein heiles Brett, nie fehlen zwei
 * nacheinander, und mehr als drei morsche liegen nie beisammen.
 *
 * Der Riss beginnt knapp drei Bretter hinter dem Start und rückt in Brettern
 * je Sekunde vor – je weiter sie gekommen ist, desto schneller (tempoRiss:
 * von RISS_V0 gegen RISS_VMAX). Weiter als RISS_FERN Bretter bleibt er nie
 * zurück: Er sitzt ihr von Anfang an im Nacken, man sieht ihn unten im Bild
 * die Bretter verschlingen, und Vorsprung lässt sich nicht horten. Stehen
 * bleiben liegt am Anfang anderthalb Sekunden drin, später kaum noch eine.
 *
 * Gerechnet wird in festen Schritten (TAKT); wer dieselben Eingaben zur
 * selben Zeit gibt, sieht denselben Lauf. Die Gegner (geist.js) gehen als
 * Wanderer aus Licht mit (a: ihr Ort in Hundertstelbrettern, b: der Riss,
 * c: 1 im Sprung, 2 auf einem morschen Brett, 4 der Sturz), und die besten
 * Läufe lassen sich anschauen (?zuschauen=): mit derselben Saat dieselbe
 * Brücke.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "haengebruecke") return;

  const host = document.querySelector("#hb-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Brücke – welches Brett heil, morsch oder weg ist.
  // Nebel, Splitter und Wind nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("ropeBridge") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: die Brücke und die Wanderin, ohne Bild und ohne Ton.
  function kernBauen() {
    const K = {
      TAKT: 1 / 240,
      SCHRITT: 0.24,        // so lange dauert ein Schritt aufs nächste Brett (s)
      SPRUNG: 0.34,         // und so lange ein Sprung über eines hinweg
      HOCH: 0.7,            // so hoch springt sie (ein Brett ist 1 lang)
      MORSCH_HAELT: 0.8,    // so lange trägt ein morsches Brett, wer darauf steht
      RISS_V0: 1.8,         // Bretter je Sekunde, mit denen der Riss beginnt
      RISS_VMAX: 6,         // so schnell würde er zuletzt …
      RISS_H: 500,          // … und auf halbem Weg dorthin ist er bei Brett 500
      RISS_START: -2.7,     // hier beginnt er (der Fels liegt hinter Brett −7)
      RISS_FERN: 2.7,       // weiter bleibt er nie zurück
      SCHLANGE: 4,          // so viele Eingaben merkt sie sich voraus
      START: 5,             // die ersten Bretter sind heil
      MORSCH_AB: 30,        // ab hier gibt es morsche Bretter
    };
    const GUT = 0;
    const LOCH = 1;
    const MORSCH = 2;
    const ZEICHEN = { G: GUT, L: LOCH, M: MORSCH };

    // Die Stücke, aus denen die Brücke besteht – jedes hinter ein paar heilen
    // Brettern. Was ab einem Brett möglich wird, kommt dort das erste Mal für
    // sich (neu), danach würfelt der Zufall nach Gewicht.
    const STUECKE = [
      { s: "L", ab: 0, w: 3 },
      { s: "M", ab: K.MORSCH_AB, w: 2 },
      { s: "LGL", ab: 46, w: 2 },
      { s: "MM", ab: 56, w: 1.5 },
      { s: "ML", ab: 66, w: 1.5 },
      { s: "LGM", ab: 76, w: 1.5 },
      { s: "MGM", ab: 86, w: 1.5 },
      { s: "MGL", ab: 96, w: 1.5 },
      { s: "LGLGL", ab: 110, w: 1.2 },
      { s: "MLGM", ab: 122, w: 1.2 },
      { s: "MMGL", ab: 134, w: 1.2 },
      { s: "LGMM", ab: 146, w: 1.2 },
    ];

    // Wie viele heile Bretter vor einem Stück liegen (von, bis).
    function luecke(n) {
      if (n < 30) return [3, 5];
      if (n < 56) return [2, 4];
      if (n < 96) return [1, 3];
      return [1, 2];
    }

    function neueBruecke(zahl) {
      return { b: [], zahl, neu: 0 };
    }

    function anhaengen(B) {
      if (B.b.length < K.START) {
        while (B.b.length < K.START) B.b.push(GUT);
        return;
      }
      const [lo, hi] = luecke(B.b.length);
      const gap = lo + Math.min(hi - lo, Math.floor(B.zahl() * (hi - lo + 1)));
      for (let i = 0; i < gap; i += 1) B.b.push(GUT);
      const da = B.b.length;
      let st = null;
      if (B.neu < STUECKE.length && da >= STUECKE[B.neu].ab) {
        st = STUECKE[B.neu];
        B.neu += 1;
      } else {
        const moeglich = STUECKE.filter((x) => da >= x.ab);
        let z = B.zahl() * moeglich.reduce((s, x) => s + x.w, 0);
        st = moeglich.find((x) => (z -= x.w) < 0) || moeglich[moeglich.length - 1];
      }
      for (const ch of st.s) B.b.push(ZEICHEN[ch]);
    }

    function brueckeBis(B, i) {
      while (B.b.length <= i) anhaengen(B);
    }

    // Hinter dem Start liegen heile Bretter bis zum Fels.
    function brett(B, i) {
      if (i < 0) return GUT;
      brueckeBis(B, i);
      return B.b[i];
    }

    function neuerLauf(B) {
      brueckeBis(B, 80);
      return {
        B,
        uhr: 0,
        tick: 0,
        p: 0,               // das Brett, auf dem sie steht (oder von dem sie kommt)
        pos: 0,             // wo sie ist, in Brettern
        zug: null,          // { art: 1 Schritt | 2 Sprung, von, nach, t0, dauer }
        schlange: [],
        riss: K.RISS_START,
        gerissen: Math.floor(K.RISS_START),
        aus: false,
        grund: "",
        hoch: 0,
        morschSeit: -1,     // seit wann sie auf einem morschen Brett steht
        zuege: 0,
        spruenge: 0,
        ereignis: [],
      };
    }

    // Wie schnell der Riss kommt, hängt davon ab, wie weit sie ist: je weiter,
    // desto schneller – erst rasch, dann langsamer gegen RISS_VMAX.
    const tempoRiss = (hoch) => K.RISS_V0 + (K.RISS_VMAX - K.RISS_V0) * hoch / (hoch + K.RISS_H);
    const glatt = (k) => k * k * (3 - 2 * k);

    function eingabe(S, art) {
      if (S.aus || S.schlange.length >= K.SCHLANGE) return false;
      S.schlange.push(art === 2 ? 2 : 1);
      return true;
    }

    function losZiehen(S) {
      const art = S.schlange.shift();
      const von = S.p;
      S.zug = { art, von, nach: von + art, t0: S.uhr, dauer: art === 1 ? K.SCHRITT : K.SPRUNG };
      if (brett(S.B, von) === MORSCH) S.ereignis.push({ art: "broeckelt", i: von });
      S.morschSeit = -1;
      S.zuege += 1;
      if (art === 2) S.spruenge += 1;
      S.ereignis.push({ art: art === 1 ? "schritt" : "sprung", von, nach: von + art });
    }

    function fallen(S, grund) {
      S.aus = true;
      S.grund = grund;
      S.ereignis.push({ art: "sturz", grund, i: S.p });
    }

    function landen(S) {
      const z = S.zug;
      S.zug = null;
      S.p = z.nach;
      S.pos = z.nach;
      brueckeBis(S.B, S.p + 80);
      const b = S.B.b[S.p];
      if (b === LOCH) { fallen(S, "loch"); return; }
      if (b === MORSCH && z.art === 2) {
        S.ereignis.push({ art: "bricht", i: S.p });
        fallen(S, "morsch");
        return;
      }
      if (b === MORSCH) {
        S.morschSeit = S.uhr;
        S.ereignis.push({ art: "knarrt", i: S.p });
      }
      S.ereignis.push({ art: "landet", i: S.p, sprung: z.art === 2 });
      if (S.p > S.hoch) {
        S.hoch = S.p;
        S.ereignis.push({ art: "brett", i: S.p });
      }
    }

    function schritt(S) {
      S.ereignis.length = 0;
      if (S.aus) return;
      S.tick += 1;
      S.uhr = S.tick * K.TAKT;
      if (!S.zug && S.schlange.length) losZiehen(S);
      if (S.zug) {
        const z = S.zug;
        const k = (S.uhr - z.t0) / z.dauer;
        if (k >= 1 - 1e-9) {
          landen(S);
          if (S.aus) return;
          if (S.schlange.length) losZiehen(S);
        } else {
          S.pos = z.von + (z.nach - z.von) * (z.art === 1 ? glatt(k) : k);
        }
      }
      // Wer auf einem morschen Brett stehen bleibt, bricht ein.
      if (!S.zug && S.morschSeit >= 0 && S.uhr - S.morschSeit > K.MORSCH_HAELT) {
        S.ereignis.push({ art: "bricht", i: S.p });
        fallen(S, "morsch");
        return;
      }
      // Der Riss: Was hinter ihm liegt, ist weg.
      S.riss = Math.max(S.riss + tempoRiss(S.hoch) * K.TAKT, S.pos - K.RISS_FERN);
      while (S.gerissen < Math.floor(S.riss)) {
        S.gerissen += 1;
        S.ereignis.push({ art: "reisst", i: S.gerissen });
      }
      const inDerLuft = S.zug && S.zug.art === 2;
      if (!inDerLuft && S.riss > S.pos) fallen(S, "riss");
    }

    // Der eingebaute Pilot: springt, wo er heil landet, sonst ein Schritt.
    // Für Vorführung und Prüfung.
    function pilot(S) {
      if (S.aus || S.zug || S.schlange.length) return 0;
      if (brett(S.B, S.p + 1) === LOCH) return 2;
      if (brett(S.B, S.p + 2) === GUT) return 2;
      return 1;
    }

    // Ob eine Brücke bis n die Regeln hält, nach denen sie gebaut ist.
    function gueltig(B, n) {
      brueckeBis(B, n + 2);
      const b = B.b;
      for (let i = 0; i < K.START; i += 1) if (b[i] !== GUT) return false;
      let morsch = 0;
      for (let i = 0; i <= n; i += 1) {
        if (b[i] === LOCH && (b[i + 1] !== GUT || b[i - 1] === LOCH)) return false;
        morsch = b[i] === MORSCH ? morsch + 1 : 0;
        if (morsch > 3) return false;
      }
      return true;
    }

    return {
      K, GUT, LOCH, MORSCH, STUECKE, luecke, neueBruecke, brueckeBis, brett, neuerLauf,
      eingabe, schritt, pilot, gueltig, tempoRiss, glatt,
    };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const { K, GUT, LOCH, MORSCH } = kern;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const STURZ_MS = 1300;          // so lange sieht man sie fallen, bevor die Tafel kommt
  const PROBE_MS = 33;            // so dicht liegen die Proben (geist.js, TAKT_MS)
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.haengebruecke", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns: Brücke, Wanderin, Riss
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der sie stürzte
    dauer: 0,               // die Spielzeit dazu
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,
    kamZ: 0,                // wo die Kamera hinschaut (in Brettern)
    weg: new Set(),         // morsche Bretter, die hinter ihr zerbröckelt sind
    fallend: [],            // Bretter, die in die Tiefe trudeln
    splitter: [],
    flocken: [],            // was der Wind durchs Bild trägt
    fall: null,             // wie sie stürzt: { t0, grund }
    sprungVon: 0,
    schau: { springt: false, von: 0, morsch: false, p: 0, zug: 0 },
    neuling: false,
    gezeigt: { loch: 0, morsch: 0 },
    hinweis: null,
    hinweisFuer: -1,
    gedrueckt: { links: 0, rechts: 0 },
    autopilot: false,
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
  let klWind = null;
  let klGrollen = null;
  let knopfLinks = null;
  let knopfRechts = null;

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
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }

  function kulissenAn() {
    if (!klWind) klWind = klang()?.kulisse?.("haengebruecke.wind", { laut: 0.35 }) || null;
    if (!klGrollen) klGrollen = klang()?.kulisse?.("haengebruecke.grollen", { laut: 0 }) || null;
  }

  function kulissenAus() {
    klWind?.stop();
    klWind = null;
    klGrollen?.stop();
    klGrollen = null;
  }

  // Wie nah der Riss ist: 0,3, solange er so weit zurück ist, wie er kann
  // (RISS_FERN) – ganz weg ist er nie –, 1 knapp hinter ihren Fersen.
  const gefahr = () => (state.S ? 0.3 + 0.7 * clamp((K.RISS_FERN - (state.S.pos - state.S.riss)) / (K.RISS_FERN - 0.5), 0, 1) : 0);

  // ---------------------------------------------------------------------------
  // Was in die Tiefe fällt
  // ---------------------------------------------------------------------------
  const hash01 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  function brettFaellt(i, morsch = false, schub = 0) {
    if (state.fallend.length > 40) state.fallend.shift();
    state.fallend.push({
      i, morsch, t0: state.zeit, x: windX(i, state.zeit),
      wx: (hash01(i * 3.1) - 0.5) * 3.2, wz: (hash01(i * 5.7) - 0.5) * 2.4 + schub,
      vx: (hash01(i * 7.3) - 0.5) * 1.4,
    });
  }

  function splitterStoss(i, n, farbe) {
    if (ruhig()) n = Math.min(n, 4);
    for (let k = 0; k < n; k += 1) {
      if (state.splitter.length > 90) state.splitter.shift();
      state.splitter.push({
        x: windX(i, state.zeit) + (Math.random() - 0.5) * 2.6, y: 0.05, z: i + (Math.random() - 0.5) * 0.5,
        vx: (Math.random() - 0.5) * 2.4, vy: 1 + Math.random() * 2.2, vz: (Math.random() - 0.5) * 1.6,
        leben: 0.8 + Math.random() * 0.6, max: 1.4, farbe,
        w: Math.random() * TAU, dw: (Math.random() - 0.5) * 14,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Ton, Splitter, Zahl
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "schritt") ton("haengebruecke.schritt", { laut: 0.55, hoehe: 0.92 + Math.random() * 0.16 }, 40);
      else if (e.art === "sprung") { state.sprungVon = e.von; ton("haengebruecke.sprung", { laut: 0.7 }, 40); }
      else if (e.art === "landet") { if (e.sprung) ton("haengebruecke.landen", { laut: 0.75 }, 40); }
      else if (e.art === "knarrt") ton("haengebruecke.morsch", { laut: 0.8 }, 60);
      else if (e.art === "broeckelt") {
        state.weg.add(e.i);
        brettFaellt(e.i, true);
        splitterStoss(e.i, 6, 1);
        ton("haengebruecke.bruch", { laut: 0.35, hoehe: 1.2 }, 80);
      } else if (e.art === "bricht") {
        state.weg.add(e.i);
        brettFaellt(e.i, true, -0.4);
        splitterStoss(e.i, 14, 1);
        ton("haengebruecke.bruch", { laut: 1 }, 0);
      } else if (e.art === "reisst") {
        if (kern.brett(S.B, e.i) !== LOCH && !state.weg.has(e.i)) {
          brettFaellt(e.i, kern.brett(S.B, e.i) === MORSCH, 0.6);
          splitterStoss(e.i, 5, kern.brett(S.B, e.i) === MORSCH ? 1 : 0);
        }
        ton("haengebruecke.reissen", { laut: 0.35 + gefahr() * 0.45, hoehe: 0.85 + Math.random() * 0.3 }, 110);
      } else if (e.art === "brett") {
        state.punkte = S.hoch;
        shell.setCount(state.punkte);
      } else if (e.art === "sturz") sturz();
    }
  }

  // Sie stürzt: ins Loch, mit dem morschen Brett oder mit dem Riss.
  function sturz(nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    if (state.phase === "spiel") gegner?.takt(state.punkte, { a: Math.round(S.pos * 100), b: Math.round(S.riss * 100), c: ortC() + 4 });
    state.endet = state.zeit || 1e-3;
    state.dauer = S.uhr;
    state.grund = S.grund || "riss";
    state.fall = { t0: state.zeit, grund: state.grund, i: Math.round(S.pos), pos: S.pos };
    if (state.grund === "riss" && !state.weg.has(Math.round(S.pos))) { state.weg.add(Math.round(S.pos)); brettFaellt(Math.round(S.pos)); }
    ton("haengebruecke.fall", { laut: 1 }, 0);
    kids()?.vibrate?.([30, 40, 70]);
    klGrollen?.laut(0);
    if (nurBild) return;
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }

  // Was die Aufzeichnung ausser dem Ort festhält: im Sprung (1), auf
  // morschem Holz (2), gestürzt (4, in sturz) und der wievielte Zug (8
  // wechselt mit jedem – so trennt das Zuschauen auch Sprünge, die
  // unmittelbar aufeinander folgen).
  const ortC = () => {
    const S = state.S;
    return (S.zug?.art === 2 ? 1 : 0) + (!S.zug && S.morschSeit >= 0 ? 2 : 0) + (S.zuege & 1) * 8;
  };

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S;
    state.rest += dt;
    while (state.rest >= K.TAKT && !S.aus) {
      state.rest -= K.TAKT;
      if (state.autopilot) {
        const art = kern.pilot(S);
        if (art) kern.eingabe(S, art);
      }
      kern.schritt(S);
      ereignisse(S);
    }
    if (S.aus) state.rest = 0;
  }

  function nebenbei(dt) {
    for (let i = state.splitter.length - 1; i >= 0; i -= 1) {
      const s = state.splitter[i];
      s.leben -= dt;
      if (s.leben <= 0) { state.splitter.splice(i, 1); continue; }
      s.vy -= 9 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.w += s.dw * dt;
    }
    for (let i = state.fallend.length - 1; i >= 0; i -= 1) {
      if (state.zeit - state.fallend[i].t0 > 3) state.fallend.splice(i, 1);
    }
    // Wind: Fasern und Blüten ziehen quer durchs Bild.
    if (!ruhig() && state.flocken.length < 18 && Math.random() < dt * 7) {
      state.flocken.push({ x: -0.05, y: Math.random(), v: 0.18 + Math.random() * 0.22, w: Math.random() * TAU, leben: 1 });
    }
    for (let i = state.flocken.length - 1; i >= 0; i -= 1) {
      const f = state.flocken[i];
      f.x += f.v * dt;
      f.y += Math.sin(state.zeit * 2 + f.w) * 0.02 * dt;
      f.w += dt * 3;
      if (f.x > 1.08) state.flocken.splice(i, 1);
    }
  }

  // Die Kamera folgt ihr – nicht im Sturz – und hängt ein Stück zurück
  // (KAM_ZURUECK): So sieht man unten im Bild, wie hinter ihr die Bretter
  // in die Tiefe gehen.
  const KAM_ZURUECK = 0.7;
  function kameraTakt(dt, sofort = false) {
    const S = state.S;
    if (!S) return;
    if (state.endet) return;
    const ziel = S.pos - KAM_ZURUECK;
    state.kamZ = sofort ? ziel : state.kamZ + (ziel - state.kamZ) * (1 - Math.exp(-dt * 10));
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(dt);
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Während sie fällt, läuft die Uhr weiter: So sieht man den Sturz beim
    // Zuschauen so lange wie damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") state.S.uhr += dt;
    nebenbei(dt);
    kameraTakt(dt);
    hinweisStellen();
    klGrollen?.laut(state.endet || state.phase === "bereit" ? 0 : gefahr() * 0.9);
    const jetzt = state.zeit;
    if (knopfLinks) {
      knopfLinks.classList.toggle("ist-an", jetzt - state.gedrueckt.links < 0.14);
      knopfLinks.classList.toggle("ist-hinweis", state.hinweis === "morsch");
    }
    if (knopfRechts) {
      knopfRechts.classList.toggle("ist-an", jetzt - state.gedrueckt.rechts < 0.14);
      knopfRechts.classList.toggle("ist-hinweis", state.hinweis === "sprung");
    }
    if (state.phase === "spiel" && !state.endet) {
      const S = state.S;
      gegner?.takt(state.punkte, { a: Math.round(S.pos * 100), b: Math.round(S.riss * 100), c: ortC() });
    }
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
  }

  // ---------------------------------------------------------------------------
  // Der Hinweis: Wer noch kaum gespielt hat, sieht die ersten zwei Löcher
  // und die ersten zwei morschen Bretter vorgemacht.
  // ---------------------------------------------------------------------------
  function hinweisStellen() {
    state.hinweis = null;
    if (!state.neuling || state.phase !== "spiel" || state.endet) return;
    const S = state.S;
    if (S.zug || S.schlange.length) return;
    const vor = kern.brett(S.B, S.p + 1);
    const art = vor === LOCH ? "loch" : vor === MORSCH ? "morsch" : "";
    if (!art) return;
    if (state.hinweisFuer !== S.p + 1) {
      if (state.gezeigt[art] >= 2) return;
      state.gezeigt[art] += 1;
      state.hinweisFuer = S.p + 1;
    }
    state.hinweis = art === "loch" ? "sprung" : "morsch";
  }

  // ---------------------------------------------------------------------------
  // Die Fläche und die Kamera
  // ---------------------------------------------------------------------------
  // Die Kamera steht hinter ihr und über ihr und schaut schräg hinab: So
  // liegt die Brücke weit voraus im Bild und führt nach oben in den Nebel.
  // Quer steht sie tiefer und näher: Sonst wäre sie klein, oder der Himmel
  // wäre weg.
  const CAM = { BACK: 4.2, H: 5.2, NEIG: 36 * Math.PI / 180 };
  let SIN = Math.sin(CAM.NEIG);
  let COS = Math.cos(CAM.NEIG);
  const HALB = 1.5;                // die halbe Länge eines Bretts (quer)
  const GELAENDER = 1.62;          // wo die Handseile hängen (quer)
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, W: 0, H: 0, F: 400, cx: 0, cy: 0, yh: 0 };

  function buildPlatz() {
    const platz = shell.el("div", "hb-platz");
    feld = shell.el("div", "hb-feld");
    canvas = document.createElement("canvas");
    canvas.className = "hb-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");
    // Die zwei Knöpfe: links ein Schritt, rechts ein Sprung. Gedrückt wird
    // die ganze Hälfte des Bildes; die Knöpfe zeigen nur, wo.
    const tipp = shell.el("div", "hb-tipp");
    tipp.setAttribute("aria-hidden", "true");
    knopfLinks = shell.el("span", "hb-knopf hb-knopf-links");
    knopfRechts = shell.el("span", "hb-knopf hb-knopf-rechts");
    knopfLinks.append(knopfZeichen(false));
    knopfRechts.append(knopfZeichen(true));
    tipp.append(knopfLinks, knopfRechts);
    feld.append(tipp);
    platz.append(feld);
    return platz;
  }

  // Ein Schritt: ein Brett und ein Pfeil darauf. Ein Sprung: ein Bogen über eines.
  function knopfZeichen(sprung) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const pfad = (d, breit, fuell = "none") => {
      const p = document.createElementNS(ns, "path");
      p.setAttribute("d", d);
      p.setAttribute("fill", fuell);
      p.setAttribute("stroke", "currentColor");
      p.setAttribute("stroke-width", String(breit));
      p.setAttribute("stroke-linecap", "round");
      p.setAttribute("stroke-linejoin", "round");
      svg.append(p);
    };
    if (sprung) {
      pfad("M3 19h4M10 19h4M17 19h4", 2.2);
      pfad("M5 16C7 6 17 6 19 15", 2);
      pfad("M16.2 13.6l2.9 1.7 1.2-3.1", 2);
    } else {
      pfad("M4 19h5M15 19h5", 2.2);
      pfad("M7 15c2-6 8-6 10-1", 2);
      pfad("M14.4 12.4l2.8 1.8 1.1-3", 2);
    }
    return svg;
  }

  let hintergrund = null;
  let tiefe = null;
  let nebelBild = null;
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
    const hochkant = cssH >= cssW * 0.9;
    Object.assign(CAM, hochkant
      ? { BACK: 4.2, H: 5.2, NEIG: 36 * Math.PI / 180 }
      : { BACK: 3.4, H: 3.6, NEIG: 24 * Math.PI / 180 });
    SIN = Math.sin(CAM.NEIG);
    COS = Math.cos(CAM.NEIG);
    const r = (dz) => (CAM.H * COS - dz * SIN) / (dz * COS + CAM.H * SIN);
    const rP = r(CAM.BACK);
    // Hochkant: Wo sie im Bild steht (yP), und dass hinter ihr noch gut zwei
    // Bretter zu sehen sind – dort kommt der Riss heran. Quer: Wo sie steht
    // und wo der Himmel beginnt.
    const yP = frei + (cssH - frei) * (hochkant ? 0.7 : 0.72);
    let F = hochkant
      ? (cssH - yP) / (r(CAM.BACK - 2.6) - rP)
      : (yP - (frei + (cssH - frei) * 0.12)) / (rP + SIN / COS);
    // Das Brett unter ihr höchstens gut zwei Drittel so breit wie das Bild.
    F = Math.min(F, (cssW * 0.36 * (CAM.BACK * COS + CAM.H * SIN)) / HALB);
    view.F = F * dpr;
    view.cx = (cssW / 2) * dpr;
    view.cy = (yP - F * rP) * dpr;
    view.yh = view.cy - view.F * (SIN / COS);
    if (canvas.width !== view.W) canvas.width = view.W;
    if (canvas.height !== view.H) canvas.height = view.H;
    hintergrund = null;
    tiefe = null;
    nebelBild = null;
  }

  // Ein Punkt der Welt im Bild: x quer, y hinauf (das Deck liegt bei 0),
  // z die Strecke in Brettern. d ist die Tiefe, s der Massstab.
  function P(x, y, z, kamZ = state.kamZ) {
    const dz = z - (kamZ - CAM.BACK);
    const dy = CAM.H - y;
    const d = Math.max(0.25, dz * COS + dy * SIN);
    const v = dy * COS - dz * SIN;
    return { x: view.cx + (view.F * x) / d, y: view.cy + (view.F * v) / d, d, s: view.F / d };
  }

  // Der Wind wiegt die Brücke quer, und wo sie steht, hängt sie durch.
  function windX(z, t) {
    return 0.13 * Math.sin(z * 0.21 + t * 1.15) * (0.65 + 0.35 * Math.sin(t * 0.37 + 1));
  }
  function deckY(z) {
    const S = state.S;
    const da = S ? (state.endet ? state.fall.i : S.pos) : 0;
    const d = z - da;
    // Wo sie steht, hängt die Brücke durch – und zum Riss hin sackt sie ab:
    // Ihm fehlt der Halt. Kommt er nah, sinkt auch ihr Brett.
    const zumRiss = S ? Math.max(0, z - S.riss) : 99;
    return -0.13 * Math.exp(-(d * d) / 5) - 0.55 * Math.exp(-zumRiss * 1.5);
  }

  // ---------------------------------------------------------------------------
  // Farben
  // ---------------------------------------------------------------------------
  const NEBEL = [214, 168, 166];
  const HOLZ = [146, 96, 54];
  const HOLZ_HELL = [222, 166, 108];
  const SEIL = [206, 170, 118];
  const rgb = (c, a = 1) => (a >= 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
  const misch = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  const dunst = (d) => clamp((d - 7.5) / 22, 0, 1) ** 0.85;

  // ---------------------------------------------------------------------------
  // Vorgemaltes: der Himmel, die Felswände und die Tiefe – einmal gemalt,
  // dann nur noch eins zu eins aufgelegt.
  // ---------------------------------------------------------------------------
  function hintergrundMalen() {
    const c = document.createElement("canvas");
    c.width = view.W;
    c.height = view.H;
    const q = c.getContext("2d");
    const W = view.W;
    const H = view.H;
    const yh = view.yh;
    const k = (y) => clamp(y / H, 0, 1);
    let gr = q.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, "#1d2349");
    gr.addColorStop(k(yh - H * 0.12), "#4b3f6e");
    gr.addColorStop(k(yh), "#f0a27a");
    gr.addColorStop(k(yh + H * 0.06), "#c98c95");
    gr.addColorStop(k(yh + H * 0.3), "#4c5078");
    gr.addColorStop(1, "#11182c");
    q.fillStyle = gr;
    q.fillRect(0, 0, W, H);
    // Ein paar Sterne, die noch nicht verblasst sind.
    q.fillStyle = "rgba(255,240,220,0.75)";
    for (let i = 0; i < 40; i += 1) {
      const x = hash01(i * 11.3) * W;
      const y = hash01(i * 17.9) * (yh - H * 0.1);
      if (y < 0) continue;
      const r = (0.4 + hash01(i * 3.7) * 0.9) * view.dpr;
      q.globalAlpha = 0.25 + hash01(i * 5.1) * 0.5;
      q.beginPath();
      q.arc(x, y, r, 0, TAU);
      q.fill();
    }
    q.globalAlpha = 1;
    // Die Sonne geht am Ende der Schlucht auf.
    gr = q.createRadialGradient(view.cx, yh, 0, view.cx, yh, Math.max(W, H) * 0.55);
    gr.addColorStop(0, "rgba(255,222,170,0.95)");
    gr.addColorStop(0.08, "rgba(255,190,140,0.6)");
    gr.addColorStop(0.35, "rgba(240,150,140,0.18)");
    gr.addColorStop(1, "rgba(240,150,140,0)");
    q.fillStyle = gr;
    q.fillRect(0, 0, W, H);
    // Die Felswände der Schlucht, drei Reihen hintereinander: die fernen hoch
    // und hell im Gegenlicht, die nahen dunkel und dicht an der Brücke. Sie
    // laufen parallel zur Brücke – im Bild also alle zum selben Punkt.
    const reihen = [
      { x: 31, oben: 34, farbe: [118, 92, 130], licht: [255, 200, 160] },
      { x: 17.5, oben: 17, farbe: [70, 54, 92], licht: [250, 176, 136] },
      { x: 9.6, oben: 6.5, farbe: [36, 30, 56], licht: [242, 156, 120] },
    ];
    // Nur, was vor der Kamera liegt.
    const Q = (x, y, dz) => {
      const dy = CAM.H - y;
      const d = dz * COS + dy * SIN;
      if (d < 0.6) return null;
      return { x: view.cx + (view.F * x) / d, y: view.cy + (view.F * (dy * COS - dz * SIN)) / d, d };
    };
    const TIEF = -90;
    const FERNE = [236, 170, 160];
    const SCHLUND = [22, 24, 50];
    for (const [n, r] of reihen.entries()) {
      for (const seite of [-1, 1]) {
        // Die Kante oben, zackig, von nah bis fern.
        const kante = [];
        for (let i = 0; i <= 96; i += 1) {
          const dz = 1 + i * i * 0.07;
          const zack = (hash01(i * 13.7 + n * 91 + seite * 7) - 0.5) * (3 + n) + Math.sin(i * 0.9 + n * 2) * 1.4;
          kante.push({ dz, x: seite * (r.x + (hash01(i * 2.3 + n * 5 + seite) - 0.5) * 2.4), y: r.oben + zack });
        }
        // Die Wand in Streifen, von fern nach nah: Jeder Streifen ist eine
        // Felsrippe, mal heller, mal dunkler, und je weiter weg, desto mehr
        // verschwindet er im Licht.
        for (let i = kante.length - 2; i >= 0; i -= 1) {
          const a = kante[i];
          const b = kante[i + 1];
          const pa = Q(a.x, a.y, a.dz);
          const pb = Q(b.x, b.y, b.dz);
          const ua = Q(a.x * 0.97, TIEF, a.dz);
          const ub = Q(b.x * 0.97, TIEF, b.dz);
          if (!pa || !pb || !ua || !ub) continue;
          const ferne = clamp((pa.d - 6) / 70, 0, 1) ** 0.7;
          const rippe = (hash01(i * 7.7 + n * 3 + seite * 1.9) - 0.5) * 0.5;
          const fels = misch(r.farbe, rippe > 0 ? r.licht : [6, 6, 18], Math.abs(rippe) * (n === 2 ? 0.55 : 0.35));
          const oben = misch(misch(fels, r.licht, 0.22), FERNE, ferne * 0.85);
          const mitte = misch(fels, FERNE, ferne * 0.6);
          const unten = misch(misch(fels, SCHLUND, 0.75), [70, 64, 104], ferne * 0.5);
          const y0 = Math.min(pa.y, pb.y);
          const y1 = Math.max(ua.y, ub.y);
          gr = q.createLinearGradient(0, y0, 0, Math.max(y0 + 1, y1));
          gr.addColorStop(0, rgb(oben));
          gr.addColorStop(0.3, rgb(mitte));
          gr.addColorStop(1, rgb(unten));
          q.fillStyle = gr;
          q.strokeStyle = gr;
          q.lineWidth = view.dpr;
          q.beginPath();
          q.moveTo(pa.x, pa.y);
          q.lineTo(pb.x, pb.y);
          q.lineTo(ub.x, ub.y);
          q.lineTo(ua.x, ua.y);
          q.closePath();
          q.fill();
          q.stroke();
        }
        // Das Gegenlicht auf der Kante, zur Sonne hin heller.
        for (let i = 0; i < kante.length - 1; i += 1) {
          const pa = Q(kante[i].x, kante[i].y, kante[i].dz);
          const pb = Q(kante[i + 1].x, kante[i + 1].y, kante[i + 1].dz);
          if (!pa || !pb) continue;
          const ferne = clamp((pa.d - 6) / 60, 0, 1);
          q.strokeStyle = rgb(misch(r.licht, [255, 236, 200], ferne), (0.35 + ferne * 0.5) * (1 - n * 0.12));
          q.lineWidth = Math.max(1, (2.4 - n * 0.5) * (1 - ferne * 0.5)) * view.dpr;
          q.beginPath();
          q.moveTo(pa.x, pa.y);
          q.lineTo(pb.x, pb.y);
          q.stroke();
        }
        // Bänder im Fels, die zum Licht hin laufen.
        q.lineWidth = view.dpr;
        for (let s = 0; s < 6; s += 1) {
          const y = r.oben - 4 - s * (4 + n * 3) - hash01(s * 5 + n) * 3;
          q.strokeStyle = rgb(misch(r.farbe, [0, 0, 0], 0.4), 0.2);
          q.beginPath();
          let erst = true;
          for (let i = 0; i <= 30; i += 1) {
            const p = Q(seite * (r.x - 0.3), y + Math.sin(i * 0.7 + s) * 0.5, 4 + i * i * 0.6);
            if (!p) continue;
            if (erst) { q.moveTo(p.x, p.y); erst = false; } else q.lineTo(p.x, p.y);
          }
          q.stroke();
        }
      }
      // Zwischen den Reihen liegt Dunst: Er macht die Tiefe.
      const dicht = [0.5, 0.36, 0][n];
      if (dicht) {
        gr = q.createLinearGradient(0, yh - H * 0.06, 0, H);
        gr.addColorStop(0, "rgba(250,196,168,0)");
        gr.addColorStop(0.04, `rgba(250,196,168,${dicht})`);
        gr.addColorStop(0.3, `rgba(170,140,180,${dicht * 0.45})`);
        gr.addColorStop(1, "rgba(60,60,100,0)");
        q.fillStyle = gr;
        q.fillRect(0, yh - H * 0.06, W, H);
      }
    }
    // Das Licht am Ende der Schlucht liegt über allem.
    gr = q.createRadialGradient(view.cx, yh, 0, view.cx, yh, Math.max(W, H) * 0.36);
    gr.addColorStop(0, "rgba(255,226,190,0.7)");
    gr.addColorStop(0.25, "rgba(250,190,160,0.22)");
    gr.addColorStop(1, "rgba(220,150,160,0)");
    q.fillStyle = gr;
    q.fillRect(0, 0, W, H);
    // Unten die Tiefe: Dort wird es dunkel.
    gr = q.createLinearGradient(0, yh + (H - yh) * 0.35, 0, H);
    gr.addColorStop(0, "rgba(14,16,36,0)");
    gr.addColorStop(1, "rgba(10,12,30,0.6)");
    q.fillStyle = gr;
    q.fillRect(0, 0, W, H);
    return c;
  }

  // Ein Nebelfetzen, einmal gemalt.
  function nebelMalen() {
    const n = Math.round(160 * view.dpr);
    const c = document.createElement("canvas");
    c.width = n;
    c.height = Math.round(n * 0.45);
    const q = c.getContext("2d");
    q.scale(1, 0.45);
    const gr = q.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    gr.addColorStop(0, "rgba(232,214,226,0.55)");
    gr.addColorStop(0.5, "rgba(214,196,214,0.22)");
    gr.addColorStop(1, "rgba(214,196,214,0)");
    q.fillStyle = gr;
    q.fillRect(0, 0, n, n);
    return c;
  }

  // Der Schatten, der von unten kommt, wenn der Riss nah ist.
  function tiefeMalen() {
    const c = document.createElement("canvas");
    c.width = view.W;
    c.height = Math.max(1, Math.round(view.H * 0.42));
    const q = c.getContext("2d");
    const gr = q.createLinearGradient(0, 0, 0, c.height);
    gr.addColorStop(0, "rgba(40,6,18,0)");
    gr.addColorStop(0.55, "rgba(70,10,24,0.45)");
    gr.addColorStop(1, "rgba(36,4,14,0.85)");
    q.fillStyle = gr;
    q.fillRect(0, 0, c.width, c.height);
    return c;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: die Felsnadeln und der Nebel unter der Brücke
  // ---------------------------------------------------------------------------
  function zeichneNadeln(t) {
    // Aus der Tiefe ragen Felsnadeln neben der Brücke auf – sie ziehen
    // vorbei und zeigen, wie schnell es vorangeht.
    const z0 = Math.floor((state.kamZ - 4) / 9);
    for (let n = z0 + 7; n >= z0; n -= 1) {
      const seite = hash01(n * 4.1) < 0.5 ? -1 : 1;
      const x = seite * (4.6 + hash01(n * 2.9) * 4);
      const z = n * 9 + hash01(n * 6.3) * 5;
      const hoehe = 1.5 + hash01(n * 8.1) * 5;
      const breit = 1.3 + hash01(n * 1.7) * 1.3;
      const oben = P(x, hoehe, z);
      if (oben.d < 1.5) continue;
      const nebel = dunst(oben.d) * 0.8;
      if (nebel >= 0.78) continue;
      // Oben im Licht, nach unten in der Tiefe verschwunden.
      const fuss = P(x, -40, z);
      const gr = g.createLinearGradient(0, oben.y, 0, Math.max(oben.y + 1, Math.min(fuss.y, view.H)));
      gr.addColorStop(0, rgb(misch([120, 84, 104], NEBEL, nebel)));
      gr.addColorStop(0.18, rgb(misch([46, 36, 64], NEBEL, nebel * 0.9)));
      gr.addColorStop(1, rgb(misch([16, 16, 38], [70, 64, 104], nebel * 0.5)));
      g.fillStyle = gr;
      g.beginPath();
      const zacken = 7;
      for (let i = 0; i <= zacken; i += 1) {
        const k = i / zacken;
        const y = lerp(-40, hoehe, k);
        const w = breit * (1 - k * 0.82) * (0.8 + hash01(n * 9 + i) * 0.4);
        const p = P(x - w, y, z);
        if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y);
      }
      for (let i = zacken; i >= 0; i -= 1) {
        const k = i / zacken;
        const y = lerp(-40, hoehe, k);
        const w = breit * (1 - k * 0.82) * (0.8 + hash01(n * 13 + i) * 0.4);
        const p = P(x + w, y, z);
        g.lineTo(p.x, p.y);
      }
      g.closePath();
      g.fill();
      // Das Morgenlicht auf der Seite zur Sonne.
      const spitze = P(x, hoehe, z);
      const mitte = P(x + breit * 0.4 * -seite, hoehe * 0.3 - 2, z);
      g.strokeStyle = rgb(misch([236, 160, 132], NEBEL, nebel), 0.55);
      g.lineWidth = Math.max(1, spitze.s * 0.06);
      g.beginPath();
      g.moveTo(spitze.x, spitze.y);
      g.lineTo(mitte.x, mitte.y);
      g.stroke();
      // Oben ein Krüppelföhre.
      if (hash01(n * 3.3) < 0.6) {
        const s = spitze.s;
        g.fillStyle = rgb(misch([24, 30, 40], NEBEL, nebel));
        for (let j = 0; j < 3; j += 1) {
          const w = (0.55 - j * 0.14) * s;
          const y = spitze.y - (0.2 + j * 0.32) * s;
          g.beginPath();
          g.moveTo(spitze.x - w, y + 0.18 * s);
          g.lineTo(spitze.x + w, y + 0.18 * s);
          g.lineTo(spitze.x, y - 0.3 * s);
          g.closePath();
          g.fill();
        }
      }
    }
    // Nebelfetzen unter der Brücke, die ihr entgegenziehen.
    if (!nebelBild) nebelBild = nebelMalen();
    const m0 = Math.floor((state.kamZ - 3) / 5);
    for (let n = m0 + 6; n >= m0; n -= 1) {
      const z = n * 5 + hash01(n * 7.7) * 3;
      const x = (hash01(n * 3.9) - 0.5) * 9 + Math.sin(t * 0.2 + n) * 0.8;
      const p = P(x, -2.6 - hash01(n * 2.2) * 2, z);
      if (p.d < 2) continue;
      const w = 7 * p.s;
      const h = w * 0.45;
      g.globalAlpha = (1 - dunst(p.d)) * 0.8;
      g.drawImage(nebelBild, p.x - w / 2, p.y - h / 2, w, h);
    }
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: die Brücke
  // ---------------------------------------------------------------------------
  // Das Seil unter den Brettern (an jedem Ende eines), quer über die Löcher.
  function zeichneTrageseile(von, bis, t) {
    for (const seite of [-1, 1]) {
      g.strokeStyle = rgb(misch(SEIL, [60, 44, 30], 0.35));
      g.lineWidth = Math.max(1, P(0, 0, state.kamZ).s * 0.05);
      g.beginPath();
      let erst = true;
      for (let z = bis; z >= von; z -= 0.5) {
        const p = P(windX(z, t) + seite * (HALB - 0.12), deckY(z) - 0.08, z);
        if (erst) { g.moveTo(p.x, p.y); erst = false; } else g.lineTo(p.x, p.y);
      }
      g.stroke();
    }
  }

  // Ein Brett: die Oberseite, die Kante zur Kamera und die Maserung.
  function zeichneBrett(i, t) {
    const S = state.S;
    const art = kern.brett(S.B, i);
    if (art === LOCH || state.weg.has(i)) return;
    const ox = windX(i, t) + (hash01(i * 1.3) - 0.5) * 0.12;
    if (art === MORSCH) {
      // Wer auf einem morschen Brett steht, drückt es durch.
      let druck = -1;
      if (S.morschSeit >= 0 && S.p === i && !S.zug) druck = clamp((S.uhr - S.morschSeit) / K.MORSCH_HAELT, 0, 1);
      if (state.phase === "zuschauen" && state.schau.morsch && state.schau.p === i) druck = 0.6;
      zeichneMorsch(i, ox, deckY(i) + (druck >= 0 ? -0.04 - 0.05 * druck : 0), Math.max(0, druck));
      return;
    }
    const y = deckY(i);
    const tief = 0.39 + (hash01(i * 2.7) - 0.5) * 0.04;
    const l = -HALB + (hash01(i * 4.4) - 0.5) * 0.14;
    const r = HALB + (hash01(i * 6.1) - 0.5) * 0.14;
    const dreh = (hash01(i * 9.2) - 0.5) * 0.06;
    const a = P(ox + l, y, i - tief + dreh * l);
    const ax = a.x; const ay = a.y; const d = a.d;
    const b = P(ox + r, y, i - tief + dreh * r);
    const bx = b.x; const by = b.y;
    const c = P(ox + r, y, i + tief + dreh * r);
    const cx = c.x; const cy = c.y;
    const e = P(ox + l, y, i + tief + dreh * l);
    const ex = e.x; const ey = e.y;
    const nebel = dunst(d);
    if (nebel >= 0.995) return;
    const ton0 = (hash01(i * 3.3) - 0.5) * 0.18;
    const farbe = misch(HOLZ, ton0 > 0 ? HOLZ_HELL : [40, 26, 16], Math.abs(ton0));
    const k = P(ox + l, y - 0.11, i - tief + dreh * l);
    const m = P(ox + r, y - 0.11, i - tief + dreh * r);
    // Die Kante zur Kamera.
    g.fillStyle = rgb(misch(misch(farbe, [20, 12, 8], 0.55), NEBEL, nebel));
    g.beginPath();
    g.moveTo(ax, ay);
    g.lineTo(bx, by);
    g.lineTo(m.x, m.y);
    g.lineTo(k.x, k.y);
    g.closePath();
    g.fill();
    // Die Oberseite: zur Sonne hin heller.
    g.fillStyle = rgb(misch(farbe, NEBEL, nebel));
    g.beginPath();
    g.moveTo(ax, ay);
    g.lineTo(bx, by);
    g.lineTo(cx, cy);
    g.lineTo(ex, ey);
    g.closePath();
    g.fill();
    if (d > 20) return;
    const fein = 1 - clamp((d - 9) / 11, 0, 1);
    // Die Kante zur Sonne glänzt.
    g.strokeStyle = rgb(misch(HOLZ_HELL, NEBEL, nebel), 0.75 * fein);
    g.lineWidth = Math.max(1, a.s * 0.025);
    g.beginPath();
    g.moveTo(ex, ey);
    g.lineTo(cx, cy);
    g.stroke();
    if (fein > 0.2) {
      // Maserung.
      g.strokeStyle = rgb([70, 42, 22], 0.35 * fein);
      g.lineWidth = Math.max(1, a.s * 0.012);
      g.beginPath();
      for (let j = 1; j <= 2; j += 1) {
        const v = j / 3 + (hash01(i * 19 + j) - 0.5) * 0.12;
        g.moveTo(lerp(ax, ex, v), lerp(ay, ey, v));
        g.lineTo(lerp(bx, cx, v), lerp(by, cy, v));
      }
      g.stroke();
    }
  }

  // Ein morsches Brett: dasselbe Holz, aber in drei Stücke gebrochen. Zwischen
  // ihnen klaffen zackige Spalten, das Mittelstück ist abgesackt und hat einen
  // Biss verloren, die Enden hängen zum Bruch hin – so sieht man schon von
  // weitem, dass es keinen Sprung aushält. druck (0 bis 1): Wer darauf steht,
  // drückt es weiter durch, bis es bricht.
  function zeichneMorsch(i, ox, y, druck) {
    const tief = 0.37 + (hash01(i * 2.7) - 0.5) * 0.04;
    const l = -HALB + 0.04 + (hash01(i * 4.4) - 0.5) * 0.12;
    const r = HALB - 0.1 + (hash01(i * 6.1) - 0.5) * 0.12;
    const dreh = (hash01(i * 9.2) - 0.5) * 0.08;
    // Ein Punkt auf dem Brett: u quer (0 links, 1 rechts), v in die Tiefe
    // (0 vorn, zur Kamera; 1 hinten), dy hebt oder senkt ihn.
    const pkt = (u, v, dy) => {
      const x = lerp(l, r, u);
      return P(ox + x, y + dy, i + lerp(-tief, tief, v) + dreh * x);
    };
    const mitte = pkt(0.5, 0, 0);
    const nebel = dunst(mitte.d);
    if (nebel >= 0.995) return;
    const fein = mitte.d > 20 ? 0 : 1 - clamp((mitte.d - 9) / 11, 0, 1);
    const ton0 = (hash01(i * 3.3) - 0.5) * 0.18;
    // Dasselbe Braun wie die anderen Bretter, nur etwas verwittert.
    const farbe = misch(misch(HOLZ, [64, 44, 30], 0.18), ton0 > 0 ? HOLZ_HELL : [40, 26, 16], Math.abs(ton0));
    const ton = (c, k = 1) => rgb(misch(c, NEBEL, nebel), k);
    // Die Bruchlinien: zackig, und die beiden Seiten eines Bruchs passen
    // nicht mehr genau aufeinander.
    const VS = [0, 0.25, 0.5, 0.75, 1];
    const spalt = 0.03 + druck * 0.035;
    const bruch = (b, seite, n) => VS.map((v, k) => [b + seite * spalt + (hash01(i * 23 + n * 5 + k) - 0.5) * 0.09, v]);
    const b1 = 0.3 + hash01(i * 5.1) * 0.08;
    const b2 = 0.62 + hash01(i * 5.7) * 0.08;
    const L1 = bruch(b1, -1, 1); const R1 = bruch(b1, 1, 2);
    const L2 = bruch(b2, -1, 3); const R2 = bruch(b2, 1, 4);
    // Wie die Stücke hängen: die Enden zum Bruch hin, die Mitte tief.
    const fallA = 0.03 + druck * 0.05;
    const dyL = (u) => -fallA * (u / b1) ** 1.5;
    const dyR = (u) => -fallA * ((1 - u) / (1 - b2)) ** 1.5;
    const kipp = (hash01(i * 7.7) - 0.5) * 0.06;
    const dyM = (u) => -0.08 - druck * 0.09 + kipp * (u - 0.5) / 0.3;
    // Die drei Stücke als Umriss (vorn links beginnend, gegen den Uhrzeiger
    // im Brett), dazu ihre Vorderkante und ihre Bruchkante zur Mitte.
    const ecke = hash01(i * 8.8) < 0.5;
    const links = [[0, 0], L1[0], L1[1], L1[2], L1[3], L1[4], ...(ecke ? [[0.12, 1], [0.05, 0.86], [0, 0.66]] : [[0, 1]])];
    const rechts = [R2[0], ...(ecke ? [[1, 0]] : [[0.9, 0], [0.94, 0.16], [1, 0.3]]), [1, 1], R2[4], R2[3], R2[2], R2[1]];
    const biss = hash01(i * 12.1) < 0.5;
    const mitteU = biss
      ? [R1[0], L2[0], L2[1], L2[2], [L2[2][0] - 0.07, 0.62], [lerp(b1, b2, 0.55), 0.8], [lerp(b1, b2, 0.42), 1], R1[4], R1[3], R1[2], R1[1]]
      : [R1[0], L2[0], L2[1], L2[2], L2[3], L2[4], [lerp(b1, b2, 0.6), 1], [lerp(b1, b2, 0.45), 0.8], [R1[2][0] + 0.07, 0.6], R1[2], R1[1]];
    const stuecke = [
      { pts: mitteU, dy: dyM, vorn: [R1[0][0], L2[0][0]], bruch: null },
      { pts: links, dy: dyL, vorn: [0, L1[0][0]], bruch: L1 },
      { pts: rechts, dy: dyR, vorn: [R2[0][0], ecke ? 1 : 0.9], bruch: R2 },
    ];
    for (const st of stuecke) {
      const s = st.pts.map(([u, v]) => pkt(u, v, st.dy(u)));
      // Die Bruchkante zur Mitte: frisches, helleres Holz quer zur Faser.
      if (st.bruch) {
        g.fillStyle = ton(misch(farbe, HOLZ_HELL, 0.3));
        g.beginPath();
        st.bruch.forEach(([u, v], k) => {
          const p = pkt(u, v, st.dy(u));
          if (k) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y);
        });
        for (let k = st.bruch.length - 1; k >= 0; k -= 1) {
          const [u, v] = st.bruch[k];
          const p = pkt(u, v, st.dy(u) - 0.1);
          g.lineTo(p.x, p.y);
        }
        g.closePath();
        g.fill();
      }
      // Die Kante zur Kamera.
      const [u0, u1] = st.vorn;
      const a = pkt(u0, 0, st.dy(u0)); const b = pkt(u1, 0, st.dy(u1));
      const bu = pkt(u1, 0, st.dy(u1) - 0.11); const au = pkt(u0, 0, st.dy(u0) - 0.11);
      g.fillStyle = ton(misch(farbe, [20, 12, 8], 0.55));
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.lineTo(bu.x, bu.y);
      g.lineTo(au.x, au.y);
      g.closePath();
      g.fill();
      // Die Oberseite.
      g.fillStyle = ton(st.bruch ? farbe : misch(farbe, [40, 26, 16], 0.12));
      g.beginPath();
      s.forEach((p, k) => (k ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
      g.closePath();
      g.fill();
      if (fein <= 0) continue;
      // Splitter am Bruch: helle Spitzen, die in die Spalte ragen.
      if (st.bruch) {
        const nachRechts = st === stuecke[1];
        g.fillStyle = ton(misch(HOLZ_HELL, farbe, 0.3), 0.85 * fein);
        g.beginPath();
        for (let k = 0; k < 4; k += 1) {
          const v0 = 0.1 + k * 0.22 + hash01(i * 29 + k) * 0.08;
          const kk = Math.min(3, Math.floor(v0 * 4));
          const f = v0 * 4 - kk;
          const u0b = lerp(st.bruch[kk][0], st.bruch[kk + 1][0], f);
          const spitze = (nachRechts ? 1 : -1) * (0.02 + hash01(i * 31 + k) * 0.035);
          const p1 = pkt(u0b, v0 - 0.05, st.dy(u0b));
          const p2 = pkt(u0b + spitze, v0, st.dy(u0b) - 0.01);
          const p3 = pkt(u0b, v0 + 0.05, st.dy(u0b));
          g.moveTo(p1.x, p1.y);
          g.lineTo(p2.x, p2.y);
          g.lineTo(p3.x, p3.y);
        }
        g.fill();
      }
      // Risse längs der Faser, dunkel und zackig.
      const uA = Math.min(...st.pts.map((p) => p[0])) + 0.02;
      const uB = Math.max(...st.pts.map((p) => p[0])) - 0.02;
      g.strokeStyle = ton([34, 20, 10], 0.9 * fein);
      g.lineWidth = Math.max(1, mitte.s * 0.022);
      g.beginPath();
      for (let j = 0; j < 2; j += 1) {
        const v = 0.3 + j * 0.38 + (hash01(i * 37 + j + uA * 9) - 0.5) * 0.14;
        const von = lerp(uA, uB, hash01(i * 41 + j + uA * 7) * 0.3);
        const bis = lerp(uA, uB, 0.7 + hash01(i * 43 + j + uA * 5) * 0.3);
        for (let k = 0; k <= 3; k += 1) {
          const u = lerp(von, bis, (k + (k % 3 ? hash01(i * 59 + j * 4 + k) - 0.5 : 0) * 0.5) / 3);
          const p = pkt(u, v + (hash01(i * 61 + j * 4 + k) - 0.5) * 0.22, st.dy(u));
          if (k) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y);
        }
      }
      g.stroke();
      // Faule Stellen.
      g.fillStyle = ton([52, 32, 18], 0.45 * fein);
      const u = lerp(uA, uB, 0.3 + hash01(i * 47 + uA * 3) * 0.4);
      const p = pkt(u, 0.35 + hash01(i * 53 + uA) * 0.3, st.dy(u));
      g.beginPath();
      g.ellipse(p.x, p.y, mitte.s * 0.09, mitte.s * 0.035, 0, 0, TAU);
      g.fill();
    }
  }

  // Die Handseile, die Hängeseile zu jedem Brett und am Riss die losen Enden.
  function zeichneGelaender(von, bis, t) {
    const S = state.S;
    for (const seite of [-1, 1]) {
      // Die Hängeseile, von fern nach nah.
      for (let i = bis; i >= von; i -= 1) {
        const ox = windX(i, t);
        const oben = P(ox + seite * GELAENDER, deckY(i) + handY(i), i);
        const ox1 = oben.x; const oy1 = oben.y; const d = oben.d;
        const nebel = dunst(d);
        if (nebel > 0.97) continue;
        const unten = P(ox + seite * (HALB - 0.12), deckY(i) - 0.06, i);
        g.strokeStyle = rgb(misch(SEIL, NEBEL, nebel), 0.85);
        g.lineWidth = Math.max(1, oben.s * 0.022);
        g.beginPath();
        g.moveTo(ox1, oy1);
        g.lineTo(unten.x, unten.y);
        g.stroke();
      }
      // Das Handseil.
      g.strokeStyle = rgb(misch(SEIL, [255, 220, 170], 0.25));
      g.lineWidth = Math.max(1.2, P(0, 0, state.kamZ).s * 0.06);
      g.beginPath();
      let erst = true;
      for (let z = bis; z >= von; z -= 0.5) {
        const p = P(windX(z, t) + seite * GELAENDER, deckY(z) + handY(z), z);
        if (erst) { g.moveTo(p.x, p.y); erst = false; } else g.lineTo(p.x, p.y);
      }
      g.stroke();
      // Am Riss hängen die Enden lose hinab und schwingen.
      if (S && S.riss > von - 3) {
        const z = S.riss;
        const schwing = Math.sin(t * 5 + seite) * 0.3;
        g.strokeStyle = rgb(SEIL, 0.9);
        for (const h of [handY(z), -0.08]) {
          const a = P(windX(z, t) + seite * (h > 0 ? GELAENDER : HALB - 0.12), deckY(z) + h, z);
          g.lineWidth = Math.max(1, a.s * 0.05);
          g.beginPath();
          g.moveTo(a.x, a.y);
          const m = P(windX(z, t) + seite * (GELAENDER + 0.2) + schwing, deckY(z) + h - 1.4, z - 0.6);
          const e = P(windX(z, t) + seite * (GELAENDER - 0.1) + schwing * 1.6, deckY(z) + h - 2.6, z - 0.9);
          g.quadraticCurveTo(m.x, m.y, e.x, e.y);
          g.stroke();
        }
      }
    }
  }

  // Die Handseile hängen zwischen den Pfosten durch – alle zwölf Bretter
  // steht ein Paar.
  function handY(z) {
    const k = ((z % 12) + 12) % 12 / 12;
    return 1.08 - 0.22 * Math.sin(k * Math.PI);
  }

  function zeichnePfosten(von, bis, t) {
    for (let n = Math.floor(bis / 12); n * 12 >= von; n -= 1) {
      const z = n * 12;
      if (z < von || z > bis) continue;
      for (const seite of [-1, 1]) {
        const ox = windX(z, t) + seite * (GELAENDER + 0.08);
        const fuss = P(ox, deckY(z) - 0.25, z);
        const fx = fuss.x; const fy = fuss.y;
        const kopf = P(ox, deckY(z) + 1.32, z);
        const nebel = dunst(kopf.d);
        if (nebel > 0.97) continue;
        g.strokeStyle = rgb(misch([76, 50, 30], NEBEL, nebel));
        g.lineWidth = Math.max(1.5, kopf.s * 0.14);
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(fx, fy);
        g.lineTo(kopf.x, kopf.y);
        g.stroke();
        g.strokeStyle = rgb(misch([200, 140, 90], NEBEL, nebel), 0.6);
        g.lineWidth = Math.max(1, kopf.s * 0.035);
        g.beginPath();
        g.moveTo(fx - seite * kopf.s * 0.04, fy);
        g.lineTo(kopf.x - seite * kopf.s * 0.04, kopf.y);
        g.stroke();
        g.lineCap = "butt";
      }
    }
  }

  // Bretter, die in die Tiefe trudeln.
  function zeichneFallende(t) {
    for (const f of state.fallend) {
      const tau = state.zeit - f.t0;
      const y = -4.5 * tau * tau;
      const wx = f.wx * tau;
      const wz = f.wz * tau;
      const x0 = f.x + f.vx * tau;
      const ecken = [[-HALB, -0.38], [HALB, -0.38], [HALB, 0.38], [-HALB, 0.38]].map(([x, z]) => {
        // Gedreht um die Längsachse (wz) und um die Hochachse (wx).
        const cz = Math.cos(wz);
        const sz = Math.sin(wz);
        const cx = Math.cos(wx);
        const sx = Math.sin(wx);
        const x1 = x * cx - z * sx;
        const z1 = x * sx + z * cx;
        const yy = x1 * sz;
        const xx = x1 * cz;
        return P(x0 + xx, y + yy, f.i + z1);
      }).map((p) => [p.x, p.y, p.d]);
      const nebel = clamp(dunst(ecken[0][2]) + tau * 0.32, 0, 1);
      if (nebel >= 0.99) continue;
      g.fillStyle = rgb(misch(f.morsch ? misch(HOLZ, [64, 44, 30], 0.18) : HOLZ, [150, 150, 180], nebel * 0.9));
      g.globalAlpha = 1 - nebel * 0.85;
      g.beginPath();
      ecken.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.closePath();
      g.fill();
    }
    g.globalAlpha = 1;
  }

  function zeichneSplitter() {
    if (!state.splitter.length) return;
    g.lineCap = "round";
    for (const s of state.splitter) {
      const p = P(s.x, s.y, s.z);
      const l = p.s * 0.12;
      g.globalAlpha = clamp(s.leben / s.max * 1.4, 0, 1);
      g.strokeStyle = s.farbe ? "#6e4a2c" : "#9a6a3e";
      g.lineWidth = Math.max(1, p.s * 0.03);
      g.beginPath();
      g.moveTo(p.x - Math.cos(s.w) * l, p.y - Math.sin(s.w) * l);
      g.lineTo(p.x + Math.cos(s.w) * l, p.y + Math.sin(s.w) * l);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.lineCap = "butt";
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: die Wanderin (von hinten)
  // ---------------------------------------------------------------------------
  // Wie sie gerade steht: aus dem Lauf – oder beim Zuschauen aus der
  // Aufzeichnung.
  function haltung() {
    const S = state.S;
    let pos = S.pos;
    let hoch = 0;
    let hocke = 0;
    let arme = 0;
    let gang = 0;
    let neig = 0;
    const springt = state.phase === "zuschauen" ? state.schau.springt : S.zug?.art === 2;
    if (springt) {
      const von = state.phase === "zuschauen" ? state.schau.von : S.zug.von;
      const k = clamp((pos - von) / 2, 0, 1);
      hoch = 4 * K.HOCH * k * (1 - k);
      hocke = k < 0.15 ? 1 - k / 0.15 : k > 0.85 ? (k - 0.85) / 0.15 : 0;
      arme = Math.sin(k * Math.PI);
      neig = 0.12;
    } else {
      const f = pos - Math.floor(pos);
      gang = f;
      hoch = Math.sin(f * Math.PI) * 0.06;
    }
    let fallY = 0;
    let dreh = 0;
    if (state.fall) {
      const tau = state.zeit - state.fall.t0;
      fallY = -6 * tau * tau;
      dreh = tau * 1.6;
      arme = 1;
      pos = state.fall.pos;
    }
    return { pos, y: deckY(pos) + hoch + fallY, hocke, arme, gang, neig, dreh, springt };
  }

  function figur(x, y, s, h, licht = null) {
    // x, y: die Füsse im Bild; s: Bildpunkte je Einheit.
    const t = state.zeit;
    g.save();
    g.translate(x, y);
    if (h.dreh) g.rotate(Math.sin(h.dreh * 2) * 0.4);
    const hk = h.hocke * 0.16;
    const sw = Math.sin(h.gang * TAU) * (h.springt ? 0 : 1);
    const fuss = 0.13 * s;
    const huefte = (0.62 - hk) * s;
    const schulter = (1.0 - hk) * s;
    const kopf = (1.15 - hk) * s;
    const farbe = (c) => (licht ? licht : c);
    if (licht) g.globalAlpha *= 0.55;
    // Beine.
    g.lineCap = "round";
    g.strokeStyle = farbe("#3a3326");
    g.lineWidth = 0.11 * s;
    for (const seite of [-1, 1]) {
      const vor = seite * sw * 0.07 * s;
      const knie = h.hocke * seite * 0.08 * s;
      g.beginPath();
      g.moveTo(seite * 0.08 * s, -huefte);
      g.lineTo(seite * fuss + knie, -huefte * 0.5 + vor * 0.5);
      g.lineTo(seite * fuss, -0.04 * s + vor);
      g.stroke();
    }
    // Schuhe.
    g.fillStyle = farbe("#241a12");
    for (const seite of [-1, 1]) {
      const vor = seite * sw * 0.07 * s;
      g.beginPath();
      g.ellipse(seite * fuss, -0.02 * s + vor, 0.07 * s, 0.045 * s, 0, 0, TAU);
      g.fill();
    }
    // Arme: Sie schwingen mit, im Sprung gehen sie auseinander.
    g.strokeStyle = farbe("#2b6f78");
    g.lineWidth = 0.09 * s;
    for (const seite of [-1, 1]) {
      const auf = h.arme;
      const pendel = -seite * sw * 0.08 * s;
      g.beginPath();
      g.moveTo(seite * 0.19 * s, -schulter + 0.04 * s);
      g.quadraticCurveTo(seite * (0.27 + auf * 0.2) * s, -schulter + (0.25 - auf * 0.2) * s + pendel,
        seite * (0.25 + auf * 0.32) * s, -schulter + (0.46 - auf * 0.55) * s + pendel);
      g.stroke();
    }
    // Die Jacke.
    g.fillStyle = farbe("#2f7f86");
    g.beginPath();
    g.moveTo(-0.17 * s, -huefte + 0.02 * s);
    g.lineTo(0.17 * s, -huefte + 0.02 * s);
    g.lineTo(0.21 * s, -schulter);
    g.quadraticCurveTo(0, -schulter - 0.07 * s, -0.21 * s, -schulter);
    g.closePath();
    g.fill();
    // Der Rucksack mit der Rolle obendrauf.
    g.fillStyle = farbe("#8a4f2a");
    const rw = 0.16 * s;
    g.beginPath();
    if (g.roundRect) g.roundRect(-rw, -schulter + 0.02 * s, rw * 2, (schulter - huefte) * 0.85, 0.05 * s);
    else g.rect(-rw, -schulter + 0.02 * s, rw * 2, (schulter - huefte) * 0.85);
    g.fill();
    if (!licht) {
      g.fillStyle = "#6d3c1f";
      g.fillRect(-rw * 0.75, -schulter + 0.2 * s, rw * 1.5, 0.05 * s);
      g.fillStyle = "#d8c49a";
      g.beginPath();
      g.ellipse(0, -schulter + 0.01 * s, rw * 1.15, 0.055 * s, 0, 0, TAU);
      g.fill();
    }
    // Kopf und Mütze.
    g.fillStyle = farbe("#5a3a26");
    g.beginPath();
    g.arc(0, -kopf, 0.11 * s, 0, TAU);
    g.fill();
    g.fillStyle = farbe("#c8432f");
    g.beginPath();
    g.arc(0, -kopf - 0.02 * s, 0.112 * s, Math.PI * 1.02, Math.PI * 1.98);
    g.lineTo(0.112 * s, -kopf + 0.01 * s);
    g.lineTo(-0.112 * s, -kopf + 0.01 * s);
    g.closePath();
    g.fill();
    g.beginPath();
    g.arc(0, -kopf - 0.14 * s, 0.04 * s, 0, TAU);
    g.fill();
    // Der Schal flattert im Wind nach rechts.
    if (!licht) {
      g.strokeStyle = "#e0a030";
      g.lineWidth = 0.05 * s;
      g.beginPath();
      g.moveTo(0.05 * s, -kopf + 0.12 * s);
      g.bezierCurveTo(0.2 * s, -kopf + (0.1 + Math.sin(t * 9) * 0.04) * s,
        0.3 * s, -kopf + (0.16 + Math.sin(t * 11 + 1) * 0.05) * s,
        0.42 * s, -kopf + (0.12 + Math.sin(t * 13 + 2) * 0.07) * s);
      g.stroke();
    }
    g.restore();
  }

  function zeichneWanderin(t) {
    const h = haltung();
    const p = P(windX(h.pos, t), h.y, h.pos);
    if (p.d < 0.6) return;
    // Ihr Schatten auf dem Brett.
    if (!state.fall && h.y > -0.3) {
      const sp = P(windX(h.pos, t), deckY(h.pos), h.pos);
      g.fillStyle = "rgba(20,12,10,0.35)";
      g.beginPath();
      g.ellipse(sp.x, sp.y, 0.3 * sp.s * (1 - h.y * 0.3), 0.09 * sp.s, 0, 0, TAU);
      g.fill();
    }
    figur(p.x, p.y, p.s, h);
  }

  function zeichneGeister(t) {
    if (!gegner || state.phase === "bereit") return [];
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    const namen = [];
    orte.forEach((o) => {
      if (o.ziel) return;
      const pos = o.a / 100;
      const c = Math.round(o.c) || 0;
      if (pos < state.kamZ - CAM.BACK + 1.5) return;
      const p = P(windX(pos, t), deckY(pos) + (c & 4 ? -1 : 0), pos);
      g.globalAlpha = 0.6 * o.blass;
      figur(p.x, p.y, p.s, { hocke: 0, arme: c & 1 ? 1 : 0, gang: pos % 1, neig: 0, dreh: 0, springt: Boolean(c & 1) }, o.farbe);
      g.globalAlpha = 1;
      namen.push({ ...o, sx: p.x / view.dpr, sy: (p.y - 1.45 * p.s) / view.dpr, weit: `${Math.round(pos - state.S.pos) > 0 ? "+" : ""}${Math.round(pos - state.S.pos)}` });
    });
    return namen;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: Hinweise
  // ---------------------------------------------------------------------------
  function zeichneHinweis(t) {
    const hw = state.hinweis;
    if (!hw) return;
    const S = state.S;
    const k = 0.55 + 0.45 * Math.sin(t * 6);
    g.save();
    let ziel = null;
    let text = "";
    if (hw === "sprung") {
      // Ein Bogen neben ihr über das Loch und ein Ring, wo sie landet.
      const ox = (i) => windX(i, t);
      const a = P(ox(S.p) + 0.85, deckY(S.p) + 0.3, S.p);
      const m = P(ox(S.p + 1) + 0.85, deckY(S.p + 1) + 2.2, S.p + 1);
      const e = P(ox(S.p + 2) + 0.85, deckY(S.p + 2) + 0.1, S.p + 2);
      g.strokeStyle = `rgba(255,236,170,${0.6 + 0.4 * k})`;
      g.lineWidth = Math.max(2, a.s * 0.07);
      g.setLineDash([a.s * 0.16, a.s * 0.11]);
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.quadraticCurveTo(m.x, m.y, e.x, e.y);
      g.stroke();
      g.setLineDash([]);
      ziel = P(ox(S.p + 2), deckY(S.p + 2), S.p + 2);
      g.strokeStyle = `rgba(255,226,150,${0.5 + 0.45 * k})`;
      text = "Loch: rechts tippen und drüberspringen";
    } else {
      // Ein Ring ums morsche Brett: drauftreten, nicht stehen bleiben.
      ziel = P(windX(S.p + 1, t), deckY(S.p + 1), S.p + 1);
      g.strokeStyle = `rgba(255,186,120,${0.5 + 0.45 * k})`;
      text = "Morsch: links drauf und sofort weiter";
    }
    g.lineWidth = Math.max(2, ziel.s * 0.05);
    g.beginPath();
    g.ellipse(ziel.x, ziel.y, ziel.s * 1.9, ziel.s * 0.5, 0, 0, TAU);
    g.stroke();
    // Der Satz steht über dem Brett, um das es geht.
    const gross = Math.round(clamp(view.cssH * 0.026, 11, 15) * view.dpr);
    g.font = `800 ${gross}px system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "bottom";
    g.lineJoin = "round";
    g.lineWidth = 3 * view.dpr;
    g.strokeStyle = "rgba(20,24,40,0.8)";
    const halb = g.measureText(text).width / 2;
    const x = clamp(ziel.x, halb + 8, view.W - halb - 8);
    const y = ziel.y - ziel.s * (hw === "sprung" ? 1.5 : 1.35);
    g.strokeText(text, x, y);
    g.fillStyle = hw === "sprung" ? "#fff1cf" : "#ffe2c4";
    g.fillText(text, x, y);
    g.restore();
  }

  function zeichneFlocken() {
    if (!state.flocken.length) return;
    g.fillStyle = "rgba(255,236,220,0.65)";
    for (const f of state.flocken) {
      const x = f.x * view.W;
      const y = f.y * view.H;
      const r = 1.3 * view.dpr;
      g.save();
      g.translate(x, y);
      g.rotate(f.w);
      g.fillRect(-r * 2, -r * 0.4, r * 4, r * 0.8);
      g.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: alles
  // ---------------------------------------------------------------------------
  function zeichnen() {
    if (!g || !state.S) return;
    const t = state.zeit;
    const S = state.S;
    if (!hintergrund) hintergrund = hintergrundMalen();
    g.setTransform(1, 0, 0, 1, 0, 0);
    // Bebt die Brücke, wenn der Riss nah ist?
    const bebt = state.endet ? 0 : gefahr();
    const rx = bebt > 0.35 && !ruhig() ? Math.sin(t * 47) * (bebt - 0.35) * 4 * view.dpr : 0;
    const ry = bebt > 0.35 && !ruhig() ? Math.sin(t * 61 + 1) * (bebt - 0.35) * 3 * view.dpr : 0;
    g.drawImage(hintergrund, 0, 0);
    g.save();
    g.translate(rx, ry);
    zeichneNadeln(t);
    zeichneFallende(t);
    // Was von der Brücke zu sehen ist: vom Riss (oder knapp hinter der
    // Kamera) bis weit voraus in den Nebel.
    const kamZ = state.kamZ;
    const von = Math.max(Math.floor(S.riss) + 1, Math.floor(kamZ - CAM.BACK + 1.2));
    const bis = Math.floor(kamZ + 40);
    kern.brueckeBis(S.B, bis + 2);
    zeichneTrageseile(Math.max(S.riss, kamZ - CAM.BACK + 0.8), bis, t);
    zeichnePfosten(von, bis, t);
    // Die Wanderin kommt nach ihrem Brett ins Bild: Was näher liegt,
    // verdeckt sie, wenn sie fällt.
    const figurBei = Math.round(haltung().pos);
    let namen = [];
    for (let i = bis; i >= von; i -= 1) {
      zeichneBrett(i, t);
      if (i === figurBei) {
        zeichneSplitter();
        namen = zeichneGeister(t);
        zeichneWanderin(t);
      }
    }
    if (figurBei < von || figurBei > bis) {
      zeichneSplitter();
      namen = zeichneGeister(t);
      zeichneWanderin(t);
    }
    zeichneGelaender(von, bis, t);
    zeichneHinweis(t);
    g.restore();
    zeichneFlocken();
    // Der Riss kommt: Von unten wird es dunkel.
    if (bebt > 0.02) {
      if (!tiefe) tiefe = tiefeMalen();
      // Je näher, desto höher steigt das Dunkel – und es pocht.
      const puls = ruhig() ? 1 : 0.85 + 0.15 * Math.sin(t * (6 + bebt * 6));
      const h = tiefe.height * (0.45 + 0.55 * bebt);
      g.globalAlpha = Math.min(1, bebt * 1.2) * puls;
      g.drawImage(tiefe, 0, view.H - h, view.W, h);
      g.globalAlpha = 1;
    }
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
  // Ein aufgezeichneter Lauf über seine eigene Brücke: Der Zufall hält die
  // Saat (geist.js, zuschauer), startRun baut damit dieselbe Brücke, und die
  // Wanderin steht Bild für Bild dort, wo sie war; der Riss auch.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulissenAn();
  }

  function zuschauenTakt() {
    const s = zuschauer.stand();
    if (!s) return;
    // Die allererste Probe ist leer (geist.js schreibt sie vor dem ersten
    // Ort): Bis die zweite da ist, steht sie am Start.
    if (state.endet || s.t < 2 * PROBE_MS) { zuschauer.weiter(); return; }
    const S = state.S;
    const sc = state.schau;
    const c = Math.round(s.c) || 0;
    const vor = S.pos;
    S.uhr = s.t / 1000;
    S.pos = Math.max(0, s.a / 100);
    const riss = s.b / 100;
    if (riss > S.riss) S.riss = riss;
    while (S.gerissen < Math.floor(S.riss)) {
      S.gerissen += 1;
      if (kern.brett(S.B, S.gerissen) !== LOCH && !state.weg.has(S.gerissen)) {
        brettFaellt(S.gerissen, kern.brett(S.B, S.gerissen) === MORSCH, 0.6);
        splitterStoss(S.gerissen, 5, kern.brett(S.B, S.gerissen) === MORSCH ? 1 : 0);
      }
      ton("haengebruecke.reissen", { laut: 0.35 + gefahr() * 0.45 }, 110);
    }
    const springt = Boolean(c & 1);
    // Ein Sprung landet – auch, wenn gleich der nächste folgt.
    const zug = (c >> 3) & 1;
    if (sc.springt && (!springt || zug !== sc.zug) && !(c & 4)) ton("haengebruecke.landen", { laut: 0.75 }, 40);
    // Ein neuer Zug beginnt (c, Bit 8, wechselt mit jedem): Was sie
    // verlässt, zerbröckelt, wenn es morsch ist.
    if (zug !== sc.zug) {
      sc.zug = zug;
      sc.von = Math.round(vor);
      if (kern.brett(S.B, sc.von) === MORSCH && !state.weg.has(sc.von)) { state.weg.add(sc.von); brettFaellt(sc.von, true); splitterStoss(sc.von, 6, 1); }
      if (springt) ton("haengebruecke.sprung", { laut: 0.7 }, 40);
      else ton("haengebruecke.schritt", { laut: 0.55 }, 40);
    }
    sc.springt = springt;
    const morsch = Boolean(c & 2);
    if (morsch && !sc.morsch) ton("haengebruecke.morsch", { laut: 0.8 }, 60);
    sc.morsch = morsch;
    sc.p = Math.round(S.pos);
    S.p = springt ? sc.von : Math.round(S.pos);
    const punkte = Math.max(0, Math.round(s.punkte));
    if (punkte > state.punkte) {
      state.punkte = punkte;
      shell.setCount(punkte);
    }
    // Hier stürzte sie (c, Bit 4): Die Tafel kommt danach (geist.js).
    if (c & 4) {
      const i = Math.round(S.pos);
      const b = kern.brett(S.B, i);
      S.grund = S.riss > S.pos - 0.05 && b !== LOCH ? "riss" : b === LOCH ? "loch" : b === MORSCH ? "morsch" : "riss";
      if (S.grund === "morsch") { state.weg.add(i); brettFaellt(i, true, -0.4); splitterStoss(i, 14, 1); ton("haengebruecke.bruch", { laut: 1 }, 0); }
      sc.springt = false;
      sturz(true);
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulissenAus();
  }

  // ---------------------------------------------------------------------------
  // Die Daumen
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Tipp – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    gegner?.los();
    kulissenAn();
    ton("haengebruecke.reissen", { laut: 0.6, hoehe: 0.8 }, 0);
    kids()?.vibrate?.(8);
  }

  function druecken(seite) {
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (state.phase === "bereit") {
      if (shell.live) return;
      losGehts();
    }
    if (state.endet) return;
    state.gedrueckt[seite] = state.zeit;
    kern.eingabe(state.S, seite === "rechts" ? 2 : 1);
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
    state.S = kern.neuerLauf(kern.neueBruecke(() => zufall.zahl()));
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.rest = 0;
    state.weg = new Set();
    state.fallend = [];
    state.splitter = [];
    state.fall = null;
    state.sprungVon = 0;
    state.schau = { springt: false, von: 0, morsch: false, p: 0, zug: 0 };
    state.neuling = !(Number(store.read()?.runs) >= 3);
    state.gezeigt = { loch: 0, morsch: 0 };
    state.hinweis = null;
    state.hinweisFuer = -1;
    state.gedrueckt = { links: -9, rechts: -9 };
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt hb-prompt", "Links: ein Brett vor. Rechts: eins überspringen. Ein morsches Brett trägt dich nur kurz und keinen Sprung. Hinter dir reisst die Brücke.");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();
    kameraTakt(0, true);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 8);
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
    loch: "Ins Leere getreten",
    morsch: "Das morsche Brett ist gebrochen",
    riss: "Die Brücke ist unter dir gerissen",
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
    const sekunden = `${Math.round(state.dauer || state.S.uhr)} Sekunden`;
    shell.showResult({
      label: "Deine Bretter",
      points: punkte,
      detail: [GRUND_TEXT[state.grund] || "", sekunden].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Hängebrücke",
    area: "geschwindigkeit",
    accent: "#E9915C",
    accentDark: "#a85a2e",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "ropeBridge", fassung: "t1", zufall, einheit: "Bretter", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "ropeBridge", host, art: "tempo", fassung: "t1", alle: true, zufall, uhr: () => (state.S ? state.S.uhr * 1000 : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Links ein Schritt, rechts ein Sprung – je nachdem, auf welcher Hälfte
  // des Bildes der Finger aufsetzt.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    const r = host.getBoundingClientRect();
    druecken(event.clientX < r.left + r.width / 2 ? "links" : "rechts");
  });

  const TASTE_SEITE = { a: "links", A: "links", ArrowLeft: "links", d: "rechts", D: "rechts", ArrowRight: "rechts" };
  document.addEventListener("keydown", (event) => {
    const seite = TASTE_SEITE[event.key];
    if (!seite) return;
    if (document.activeElement?.tagName === "BUTTON") return;
    event.preventDefault();
    if (event.repeat) return;
    druecken(seite);
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });

  // Die Brücke als Text: G heil, L Loch, M morsch – für die Prüfung
  // «derselbe Lauf».
  function kursText(n = 80) {
    const B = state.S.B;
    kern.brueckeBis(B, n);
    return B.b.slice(0, n).map((b) => "GLM"[b]).join("");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappHaengebruecke = {
    K, kern, state, view, takt, zeichnen, druecken, losGehts, kursText, gefahr, P,
    // Der eingebaute Pilot spielt (true) oder die Daumen (false).
    autopilot(an) { state.autopilot = Boolean(an); },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
