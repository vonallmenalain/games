/*
 * tresor.js – Tresor.
 * ---------------------------------------------------------------------------
 * Nachts im Tresorraum einer Bank: eine schwere Stahltür mit Nieten, in der
 * Mitte ein grosses Zahlenschloss aus Messing, eine Taschenlampe leuchtet
 * darauf, Staub tanzt im Licht, hinten an der Wand die Laserschranken. Ein
 * Zeiger läuft gleichmässig ums Schloss, irgendwo leuchtet eine Kerbe. Wer
 * tippt, während der Zeiger in der Kerbe steht, lässt das Schloss einrasten:
 * Der Zeiger kehrt um, ein Riegel fährt zurück, und die nächste Kerbe leuchtet.
 * Wer daneben tippt oder den Zeiger an der Kerbe vorbeilässt, löst den Alarm
 * aus – die Runde ist vorbei.
 *
 * Jeder Tresor hat so viele Kerben, wie er Riegel hat: der erste drei, jeder
 * weitere einen mehr. Ist der letzte Riegel zurück, schwingt die Tür auf, das
 * Gold glänzt, und die Tür fällt wieder ins Schloss – der nächste Tresor:
 * schneller, mit schmaleren Kerben, die enger beieinander liegen. Jede Kerbe
 * zählt einen Punkt, jeder offene Tresor fünf dazu.
 *
 * Die ersten fünf Tresore haben nur gewöhnliche Kerben: Nach jedem Klick
 * kehrt der Zeiger um. In festem Takt kommt danach mehr dazu: ab dem sechsten
 * Tresor endet jeder mit einer Doppelkerbe (zwei Kerben hintereinander,
 * dazwischen kehrt der Zeiger nicht um – die zweite ist schon zu sehen, ein
 * Pfeil zeigt «weiter»; erst gut eine halbe Sekunde auseinander, dann
 * näher), ab dem achten wandert die zweite Kerbe langsam (die Pfeilchen
 * zeigen wohin), ab dem zehnten schnappt die dritte hinter dem Zeiger zu,
 * sobald er ihre Mitte überquert (der helle Strich) – sie gilt nur bis
 * dorthin.
 *
 * Wo die Kerben liegen, kommt aus dem Zufall (zufall.js – im Turnier für alle
 * dasselbe): Jede liegt eine bestimmte Laufzeit des Zeigers hinter der
 * vorigen. Gerechnet wird in festen Schritten (TAKT_MS, acht je 33 ms) in
 * Umdrehungen. Die Aufzeichnung (geist.js) hält alle 33 ms fest, wie oft
 * schon getippt wurde (a), in welchem Schritt zuletzt (b) und das Ende (c) –
 * zwischen zwei gezählten Tipps liegen immer mehr als acht Schritte. Beim
 * Zuschauen (?zuschauen=) läuft derselbe Zeiger Schritt für Schritt neu, und
 * die Tipps fallen in genau dieselben Schritte.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "tresor") return;

  const host = document.querySelector("#trs-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Kerben. Funken und Staub nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("safeCrack") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: Zeiger, Kerben, Tresore und Pilot – ohne Bild und ohne Ton.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt der Rechnung (ms); alle EIN Schritte (33 ms) eine Probe
      // in der Aufzeichnung.
      TAKT_MS: 33 / 8, EIN: 8,
      // Der Zeiger (Umdrehungen je s): erst V0, je Tresor V_PLUS mehr, bis V_MAX.
      V0: 0.26, V_PLUS: 0.055, V_MAX: 1.2,
      // Die Kerbe (Umdrehungen): erst B0 breit, je Tresor mal B_FAKTOR, nie
      // schmaler als B_MIN.
      B0: 0.085, B_FAKTOR: 0.83, B_MIN: 0.012,
      // Was man nicht sieht: So viel früher und später (s Zeigerlauf) zählt
      // ein Tipp noch – das Auge sieht den Zeiger immer ein wenig zu spät.
      FRUEH: 0.025, SPAET: 0.04,
      // Wie weit die nächste Kerbe liegt (s Zeigerlauf): zwischen T_LO und
      // T_HI, je Tresor näher (T_LO_N, T_HI_N), bis T_LO_MIN und T_HI_MIN.
      // Die erste Kerbe jedes Tresors liegt ERSTE weit (je Tresor ERSTE_N näher).
      T_LO: 0.95, T_LO_N: 0.08, T_LO_MIN: 0.3,
      T_HI: 1.6, T_HI_N: 0.1, T_HI_MIN: 0.7,
      ERSTE: 1.25, ERSTE_N: 0.05, ERSTE_MIN: 0.8,
      // Kerben je Tresor: Nummer + KERBEN_PLUS. Jede zählt einen Punkt, ein
      // offener Tresor BONUS.
      KERBEN_PLUS: 2, BONUS: 5,
      // Nach einem Klick zählt so viele Schritte lang kein Tipp (ein Doppeltipp).
      SPERRE: 12,
      // So lange (ms) schwingt die Tür auf und wieder zu.
      OFFEN_MS: 1500,
      // Der Takt der Besonderheiten: Doppelkerbe, Wanderkerbe, Schnappkerbe ab
      // diesem Tresor – die ersten fünf haben nur gewöhnliche Kerben. Die
      // Wanderkerbe wandert mit WANDER mal dem Tempo des Zeigers, die
      // Schnappkerbe ist SCHNAPP mal so breit – und gilt nur bis zur Mitte
      // (mit der halben unsichtbaren Gnade dahinter, aber nie weiter als
      // SCHNAPP_REST ihrer Breite: Sie schnappt zu, solange der Zeiger noch
      // in ihr steht).
      DOPPEL_AB: 6, WANDER_AB: 8, SCHNAPP_AB: 10, WANDER: 0.22, SCHNAPP: 2, SCHNAPP_REST: 0.45,
      // Der Abstand der zweiten Kerbe einer Doppelkerbe (s Zeigerlauf): im
      // ersten Tresor mit Doppelkerbe DOPPEL_T bis DOPPEL_T + DOPPEL_T_PLUS,
      // je Tresor DOPPEL_T_N näher, nie unter DOPPEL_T_MIN.
      DOPPEL_T: 0.55, DOPPEL_T_N: 0.04, DOPPEL_T_MIN: 0.32, DOPPEL_T_PLUS: 0.1,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const OFFEN_SCHRITTE = Math.round(K.OFFEN_MS / K.TAKT_MS);
    const klemm = (v, a, b) => Math.max(a, Math.min(b, v));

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
    // Ein eigener Würfel je Tresor.
    const saatFuer = (saat, nr) => (Math.imul((saat >>> 0) ^ 0x85ebca6b, 2654435761) + Math.imul(nr, 40503) + nr * 7919) >>> 0;

    const tempo = (n) => Math.min(K.V_MAX, K.V0 + K.V_PLUS * (n - 1));
    const breiteBei = (n) => Math.max(K.B_MIN, K.B0 * Math.pow(K.B_FAKTOR, n - 1));
    const kerbenZahl = (n) => n + K.KERBEN_PLUS;
    const reiseVon = (n) => Math.max(K.T_LO_MIN, K.T_LO - K.T_LO_N * (n - 1));
    const reiseBis = (n) => Math.max(K.T_HI_MIN, K.T_HI - K.T_HI_N * (n - 1));
    const ersteBei = (n) => Math.max(K.ERSTE_MIN, K.ERSTE - K.ERSTE_N * (n - 1));
    const doppelBei = (n) => Math.max(K.DOPPEL_T_MIN, K.DOPPEL_T - K.DOPPEL_T_N * (n - K.DOPPEL_AB));

    // Was die Kerbe i im Tresor n ist: «» (gewöhnlich), «doppel1»/«doppel2»
    // (die letzten zwei ab DOPPEL_AB), «wander» (die zweite ab WANDER_AB),
    // «schnapp» (die dritte ab SCHNAPP_AB).
    function artBei(n, i, zahl) {
      if (n >= K.DOPPEL_AB && i === zahl - 1) return "doppel2";
      if (n >= K.DOPPEL_AB && i === zahl - 2) return "doppel1";
      if (n >= K.WANDER_AB && i === 1) return "wander";
      if (n >= K.SCHNAPP_AB && i === 2) return "schnapp";
      return "";
    }

    // Der Plan eines Tresors: je Kerbe die Art, die Laufzeit des Zeigers
    // dorthin (s) und – für die Wanderkerbe – in welche Richtung sie wandert
    // (1 mit dem Zeiger, -1 ihm entgegen). Jede Kerbe würfelt gleich oft.
    function plan(saat, n) {
      const r = wuerfel(saatFuer(saat, n));
      const zahl = kerbenZahl(n);
      const liste = [];
      for (let i = 0; i < zahl; i += 1) {
        const art = artBei(n, i, zahl);
        const u = r();
        const seite = r() < 0.5 ? -1 : 1;
        let t = reiseVon(n) + (reiseBis(n) - reiseVon(n)) * u;
        if (i === 0) t = ersteBei(n);
        if (art === "doppel2") t = doppelBei(n) + K.DOPPEL_T_PLUS * u;
        if (art === "wander") t = Math.max(t, 0.9);
        liste.push({ i, art, t, seite: art === "wander" ? seite : 0 });
      }
      return liste;
    }

    // Wie schnell der Zeiger auf die Kerbe zukommt (Umdrehungen je s).
    const zuTempo = (n, k) => tempo(n) * (1 - K.WANDER * (k?.seite || 0));

    function kerbeBauen(S, i, von) {
      const p = S.plan[i];
      const v = tempo(S.n);
      let breite = breiteBei(S.n);
      if (p.art === "schnapp") breite *= K.SCHNAPP;
      const fahrt = 1 - K.WANDER * p.seite;
      const d = klemm(p.t * v * fahrt, breite + 0.05, 0.9);
      return {
        i, art: p.art, seite: p.seite, breite, d,
        mitte: von + S.dir * d,
        // Die Wanderkerbe zieht mit (seite 1) oder gegen den Zeiger (-1).
        drift: p.seite * K.WANDER * v * S.dir,
      };
    }

    // Wo die zweite Kerbe einer Doppelkerbe liegen wird – für das Bild.
    function vorschau(S) {
      const k = S.kerbe;
      if (!k || k.art !== "doppel1" || S.i + 1 >= S.plan.length) return null;
      return kerbeBauen(S, S.i + 1, k.mitte);
    }

    function tresorBeginnen(S, n) {
      S.n = n;
      S.i = 0;
      S.plan = plan(S.saat, n);
      S.w = 0;
      S.dir = 1;
      S.offen = 0;
      S.kerbe = kerbeBauen(S, 0, 0);
    }

    function neuerLauf(saat) {
      const S = {
        saat: saat >>> 0, tick: 0, ms: 0, w: 0, dir: 1, n: 1, i: 0, plan: null, kerbe: null,
        punkte: 0, kerben: 0, tresore: 0, tipps: 0, letzterTipp: -1, sperre: 0, offen: 0,
        aus: false, grund: "", ereignis: [],
      };
      tresorBeginnen(S, 1);
      return S;
    }

    // Wo der Zeiger zur Kerbe steht (Umdrehungen, positiv: schon über der
    // Mitte hinaus), und von wo bis wo ein Tipp zählt.
    const lage = (S) => (S.kerbe ? (S.w - S.kerbe.mitte) * S.dir : -1);
    function fenster(S) {
      const k = S.kerbe;
      const v = zuTempo(S.n, k);
      return {
        von: -k.breite / 2 - K.FRUEH * v,
        bis: k.art === "schnapp" ? Math.min(K.SPAET * v * 0.5, k.breite * K.SCHNAPP_REST) : k.breite / 2 + K.SPAET * v,
      };
    }

    function ende(S, grund) {
      if (S.aus) return;
      S.aus = true;
      S.grund = grund;
      S.ereignis.push({ art: "aus", grund });
    }

    // Ein Tipp – vor dem Schritt S.tick. Ob er zählt (false: Sperre, die Tür
    // ist offen oder es ist vorbei).
    function tippen(S) {
      if (S.aus || S.offen > 0 || S.sperre > 0 || !S.kerbe) return false;
      S.tipps += 1;
      S.letzterTipp = S.tick;
      const p = lage(S);
      const f = fenster(S);
      if (p < f.von || p > f.bis) { ende(S, "daneben"); return true; }
      const k = S.kerbe;
      S.kerben += 1;
      S.punkte += 1;
      S.sperre = K.SPERRE;
      S.ereignis.push({ art: "klick", i: k.i, n: S.n, w: k.mitte, breite: k.breite, kerbe: k, genau: p });
      if (k.art !== "doppel1") S.dir = -S.dir;
      S.i += 1;
      if (S.i >= S.plan.length) {
        S.tresore += 1;
        S.punkte += K.BONUS;
        S.offen = OFFEN_SCHRITTE;
        S.kerbe = null;
        S.ereignis.push({ art: "offen", n: S.n });
      } else S.kerbe = kerbeBauen(S, S.i, k.mitte);
      return true;
    }

    function schritt(S) {
      if (S.aus) return;
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      if (S.sperre > 0) S.sperre -= 1;
      if (S.offen > 0) {
        S.offen -= 1;
        if (S.offen === 0) {
          tresorBeginnen(S, S.n + 1);
          S.ereignis.push({ art: "neu", n: S.n });
        }
        return;
      }
      S.w += S.dir * tempo(S.n) * DT;
      const k = S.kerbe;
      if (k.drift) k.mitte += k.drift * DT;
      if (lage(S) > fenster(S).bis) ende(S, "vorbei");
    }

    // Wie weit die Tür offen ist: 0 zu … 1 (nach dem Klick auf die letzte Kerbe).
    const offenAnteil = (S) => (S.offen > 0 ? 1 - S.offen / OFFEN_SCHRITTE : 0);

    // Der Pilot tippt, wenn der Zeiger auf der Mitte steht – bei der
    // Schnappkerbe ein wenig davor. ziel verschiebt das (Umdrehungen).
    const pilotZiel = (S) => (S.kerbe?.art === "schnapp" ? -S.kerbe.breite * 0.25 : 0);
    function pilotWill(S, extra = 0) {
      if (S.aus || S.offen > 0 || S.sperre > 0 || !S.kerbe) return false;
      return lage(S) >= pilotZiel(S) + extra;
    }

    // Ein Spieler mit Hand: Er tippt um streu (s) gestreut neben die Mitte;
    // liegt die Kerbe kurz hinter der vorigen (unter 0.7 s), streut er mehr
    // (reakt). Ohne Bild, für die Prüfung der Kurve.
    function spielen(saat, P = {}, bisMs = 400000) {
      const S = neuerLauf(saat);
      const r = wuerfel(((P.saat ?? 1) * 7919 + 13) >>> 0);
      const gauss = () => {
        const u = Math.max(1e-9, r()), v = r();
        return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
      };
      let kerbe = null;
      let schwelle = 0;
      while (!S.aus && S.ms < bisMs) {
        if (S.kerbe && S.kerbe !== kerbe) {
          kerbe = S.kerbe;
          const v = zuTempo(S.n, kerbe);
          const reise = kerbe.d / v;
          const sigma = (P.streu ?? 0.03) * (1 + (P.reakt ?? 1) * Math.max(0, 0.7 - reise) / 0.7);
          schwelle = gauss() * sigma * v;
        }
        if (!P.nichts && pilotWill(S, schwelle)) tippen(S);
        schritt(S);
        S.ereignis.length = 0;
      }
      return { punkte: S.punkte, ms: S.ms, tresore: S.tresore, kerben: S.kerben, grund: S.grund, n: S.n };
    }

    // Was die Aufzeichnung trägt: c das Ende (1 daneben, 2 vorbei).
    const FLAGGE = { daneben: 1, vorbei: 2 };
    const GRUND = { 1: "daneben", 2: "vorbei" };

    return {
      K, DT, OFFEN_SCHRITTE, wuerfel, saatFuer, tempo, breiteBei, kerbenZahl, reiseVon, reiseBis, ersteBei, doppelBei, artBei, plan,
      zuTempo, kerbeBauen, vorschau, neuerLauf, lage, fenster, ende, tippen, schritt, offenAnteil, pilotZiel, pilotWill,
      spielen, FLAGGE, GRUND,
    };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const ALARM_MS = 1600;          // so lange heult der Alarm vor der Tafel
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.tresor", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // Die Tür, in Radien der Tür: der Knauf, die Zahlen, die Striche, die Spur
  // der Kerben, die Messingscheibe, der Nietenkranz.
  const R_KNAUF = 0.15, R_ZAHL = 0.375, R_STRICH0 = 0.45, R_STRICH1 = 0.555;
  const R_SPUR0 = 0.57, R_SPUR1 = 0.69, R_SCHEIBE = 0.745, R_NIET = 0.885, R_RAHMEN = 1.17;

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der der Alarm losging
    dauer: 0,               // die Spielzeit dazu (s)
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    tippQ: [],              // Tipps, die noch in ihren Schritt fallen (Spielzeit ms)
    ziel: { a: 0, b: 0, c: 0 },
    funken: [], blitze: [], ringe: [], muenzen: [],
    riegelZeit: -9,         // wann zuletzt ein Riegel zurückfuhr
    offenK: 0,              // wie weit die Tür im letzten Bild offen war
    ruck: 0,                // ein kleiner Stoss der Tür beim Klick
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
  let klRaum = null;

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
    if (!klRaum) klRaum = klang()?.kulisse?.("tresor.raum", { laut: 0.16 }) || null;
  }

  function kulisseAus() {
    klRaum?.stop();
    klRaum = null;
  }

  // ---------------------------------------------------------------------------
  // Was am Schloss geschieht
  // ---------------------------------------------------------------------------
  function nachSchritt(S) {
    for (const e of S.ereignis) {
      if (e.art === "klick") klick(e);
      else if (e.art === "offen") {
        ton("tresor.offen", { laut: 0.55 }, 0);
        kids()?.vibrate?.([12, 30, 12]);
      } else if (e.art === "aus") sturz(e.grund, state.phase !== "spiel");
    }
    S.ereignis.length = 0;
    if (S.punkte !== state.punkte) {
      state.punkte = S.punkte;
      shell.setCount(state.punkte);
    }
  }

  // Das Schloss rastet ein: ein Klick, Funken an der Kerbe, ein Riegel fährt
  // zurück.
  function klick(e) {
    ton("tresor.klick", { laut: 0.8, hoehe: 1 + Math.min(10, e.i) * 0.045 + Math.min(12, e.n - 1) * 0.02 }, 0);
    kids()?.vibrate?.(7);
    state.riegelZeit = state.zeit;
    state.ruck = 1;
    state.blitze.push({ w: e.w, breite: e.breite, art: e.kerbe.art, t0: state.zeit });
    state.ringe.push({ t0: state.zeit });
    funkenStoss(e.w, ruhig() ? 4 : 14);
  }

  function funkenStoss(w, n) {
    const R = view.R;
    const a = TAU * w - TAU / 4;
    const r = R * (R_SPUR0 + R_SPUR1) / 2;
    const x = view.cx + Math.cos(a) * r, y = view.cy + Math.sin(a) * r;
    for (let i = 0; i < n; i += 1) {
      const aa = a + (Math.random() - 0.5) * 1.6;
      const v = R * (0.6 + Math.random() * 1.6);
      state.funken.push({ x, y, vx: Math.cos(aa) * v, vy: Math.sin(aa) * v - R * 0.3, leben: 0.3 + Math.random() * 0.35, alt: 0, gold: Math.random() < 0.6 });
    }
  }

  // Der Alarm: daneben getippt oder vorbeigelassen.
  function sturz(grund, nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    state.ziel = { a: S.tipps, b: S.letzterTipp + 1, c: kern.FLAGGE[grund] || 1 };
    if (state.phase === "spiel") gegner?.takt(S.punkte, state.ziel);
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms / 1000;
    state.grund = grund;
    ton("tresor.alarm", { laut: 0.9 }, 0);
    kids()?.vibrate?.([40, 50, 40, 50, 80]);
    if (nurBild || state.phase !== "spiel") return;
    state.tippQ = [];
    clearStep();
    stepTimer = window.setTimeout(finish, ALARM_MS);
  }

  // ---------------------------------------------------------------------------
  // Die Hand: Tipps fallen in den Schritt, zu dem sie kamen
  // ---------------------------------------------------------------------------
  // a: wie oft gezählt getippt wurde, b: im wievielten Schritt zuletzt (+1),
  // c: das Ende (kern.FLAGGE).
  function aufzeichnen() {
    const S = state.S;
    state.ziel = { a: S.tipps, b: S.letzterTipp + 1, c: 0 };
    gegner?.takt(S.punkte, state.ziel);
  }

  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      if (state.tippQ.length && S.ms >= state.tippQ[0] - 1e-9) {
        state.tippQ.shift();
        kern.tippen(S);
        nachSchritt(S);
        if (S.aus) break;
      } else if (state.autopilot && kern.pilotWill(S, state.autopilot.ziel || 0)) {
        kern.tippen(S);
        nachSchritt(S);
      }
      kern.schritt(S);
      nachSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) aufzeichnen();
    }
    if (S.aus) state.rest = 0;
  }

  function druecken(zeitpunkt) {
    if (state.phase === "zuschauen" || state.phase === "ende" || state.endet) return;
    if (state.phase === "bereit") {
      if (!shell.live) losGehts();
      return;
    }
    if (state.autopilot) return;
    const S = state.S;
    const spaeter = clamp((Number(zeitpunkt) || performance.now()) - last, 0, 50);
    state.tippQ.push(S.ms + state.rest + spaeter);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Nach dem Alarm läuft die Uhr weiter, und die Aufzeichnung hält das
    // Ende fest: So sieht man es beim Zuschauen so lange wie damals.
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

  // Die Tür: Sie schwingt auf, das Gold glänzt, sie fällt wieder zu.
  const tuerZeiten = { auf0: 0.08, auf1: 0.45, zu0: 0.7, zu1: 0.95 };
  function tuerWinkel(k) {
    const T = tuerZeiten;
    if (k <= T.auf0 || k >= T.zu1) return 0;
    if (k < T.auf1) { const u = (k - T.auf0) / (T.auf1 - T.auf0); return 1 - (1 - u) * (1 - u) * (1 - u); }
    if (k < T.zu0) return 1;
    const u = (k - T.zu0) / (T.zu1 - T.zu0);
    return 1 - u * u;
  }

  function nebenbei(dt) {
    const S = state.S;
    // Die Tür: Klänge an ihren Wendepunkten (auch beim Zuschauen).
    const k = S ? kern.offenAnteil(S) : 0;
    const vorher = state.offenK;
    const quer = (x) => vorher < x && k >= x;
    if (k > 0) {
      if (quer(tuerZeiten.auf0)) ton("tresor.tuer", { laut: 0.5, hoehe: 1.25 }, 0);
      if (quer(tuerZeiten.auf1 - 0.05)) { ton("tresor.gold", { laut: 0.5 }, 0); muenzenStoss(); }
      if (quer(tuerZeiten.zu1)) { ton("tresor.tuer", { laut: 0.85 }, 0); ton("tresor.riegel", { laut: 0.6 }, 0); state.ruck = 1.4; }
    }
    state.offenK = k;
    state.ruck = Math.max(0, state.ruck - dt * 7);
    // Funken, Münzen, Blitze und Ringe.
    const R = view.R;
    state.funken = state.funken.filter((f) => {
      f.alt += dt;
      f.vy += R * 2.6 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      return f.alt < f.leben;
    });
    state.muenzen = state.muenzen.filter((m) => {
      m.alt += dt;
      m.vy += R * 1.8 * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      return m.alt < m.leben;
    });
    state.blitze = state.blitze.filter((b) => state.zeit - b.t0 < 0.3);
    state.ringe = state.ringe.filter((r) => state.zeit - r.t0 < 0.4);
  }

  function muenzenStoss() {
    if (ruhig()) return;
    const R = view.R;
    for (let i = 0; i < 14; i += 1) {
      state.muenzen.push({
        x: view.cx + (Math.random() - 0.5) * R * 0.9, y: view.cy + R * 0.2,
        vx: (Math.random() - 0.5) * R * 1.2, vy: -R * (1.3 + Math.random() * 0.9),
        leben: 0.8 + Math.random() * 0.3, alt: 0, dreh: Math.random() * TAU,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Bühne
  // ---------------------------------------------------------------------------
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, pw: 0, ph: 0, cx: 0, cy: 0, R: 0 };

  function buildPlatz() {
    const platz = shell.el("div", "trs-platz");
    feld = shell.el("div", "trs-feld");
    canvas = document.createElement("canvas");
    canvas.className = "trs-canvas";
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
    const oben = frei * dpr;
    const hoch = view.ph - oben;
    view.R = Math.round(Math.max(30, Math.min(view.pw * 0.405, hoch * 0.345)));
    view.cx = Math.round(view.pw / 2);
    view.cy = Math.round(oben + hoch * 0.54);
    bilder = null;
  }

  // ---------------------------------------------------------------------------
  // Vorgemalt: die Wand mit Rahmen und Licht, die Tür, das Innere
  // ---------------------------------------------------------------------------
  let bilder = null;

  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  function alleBilder() {
    if (bilder) return bilder;
    bilder = { hinten: hintenBild(), tuer: tuerBild(), innen: innenBild(), schilder: new Map() };
    return bilder;
  }

  function niete(x, cx, cy, r, hell = 1) {
    const gr = x.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    gr.addColorStop(0, `rgba(235,240,245,${0.95 * hell})`);
    gr.addColorStop(0.45, `rgba(130,138,148,${hell})`);
    gr.addColorStop(1, `rgba(38,42,48,${hell})`);
    x.fillStyle = "rgba(0,0,0,0.45)";
    x.beginPath();
    x.arc(cx + r * 0.25, cy + r * 0.35, r * 1.05, 0, TAU);
    x.fill();
    x.fillStyle = gr;
    x.beginPath();
    x.arc(cx, cy, r, 0, TAU);
    x.fill();
  }

  // Die Wand des Tresorraums: Stahlplatten mit Nieten, der Rahmen der Tür
  // mit seinen Bolzen, die Scharniere, die Rundumleuchte, die Sender der
  // Laserschranken – und das Licht der Taschenlampe.
  function hintenBild() {
    const { pw, ph, cx, cy, R, dpr } = view;
    const c = leinwand(pw, ph);
    const x = c.getContext("2d");
    const wf = kern.wuerfel(4711);
    let gr = x.createLinearGradient(0, 0, 0, ph);
    gr.addColorStop(0, "#1b232c");
    gr.addColorStop(0.55, "#121820");
    gr.addColorStop(1, "#0a0d12");
    x.fillStyle = gr;
    x.fillRect(0, 0, pw, ph);
    // Die Platten.
    const boden = cy + R * 1.42;
    const pb = Math.max(70 * dpr, R * 0.92), ph2 = pb * 0.72;
    const x0 = cx - Math.ceil(cx / pb + 1) * pb, y0 = cy - Math.ceil(cy / ph2 + 1) * ph2 - ph2 * 0.5;
    for (let yy = y0; yy < boden; yy += ph2) {
      for (let xx = x0; xx < pw; xx += pb) {
        const t = wf();
        const pg = x.createLinearGradient(xx, yy, xx + pb, yy + ph2);
        pg.addColorStop(0, `rgb(${30 + t * 8},${38 + t * 8},${47 + t * 9})`);
        pg.addColorStop(1, `rgb(${18 + t * 5},${23 + t * 6},${30 + t * 6})`);
        x.fillStyle = pg;
        x.fillRect(xx + 1.5 * dpr, yy + 1.5 * dpr, pb - 3 * dpr, Math.min(ph2, boden - yy) - 3 * dpr);
        x.fillStyle = "rgba(255,255,255,0.05)";
        x.fillRect(xx + 1.5 * dpr, yy + 1.5 * dpr, pb - 3 * dpr, 1 * dpr);
        x.fillRect(xx + 1.5 * dpr, yy + 1.5 * dpr, 1 * dpr, ph2 - 3 * dpr);
        x.fillStyle = "rgba(0,0,0,0.5)";
        x.fillRect(xx, yy + ph2 - 1.5 * dpr, pb, 1.5 * dpr);
        x.fillRect(xx + pb - 1.5 * dpr, yy, 1.5 * dpr, ph2);
        const nr = Math.max(1.6 * dpr, R * 0.018);
        for (const [ax, ay] of [[0.07, 0.1], [0.93, 0.1], [0.07, 0.9], [0.93, 0.9], [0.5, 0.1], [0.5, 0.9]]) {
          if (yy + ay * ph2 < boden) niete(x, xx + ax * pb, yy + ay * ph2, nr, 0.75);
        }
      }
    }
    // Der Boden: dunkler Stein mit einem Glanz.
    if (boden < ph) {
      gr = x.createLinearGradient(0, boden, 0, ph);
      gr.addColorStop(0, "#0d1116");
      gr.addColorStop(1, "#050608");
      x.fillStyle = gr;
      x.fillRect(0, boden, pw, ph - boden);
      x.fillStyle = "rgba(160,180,200,0.08)";
      x.fillRect(0, boden, pw, 1.5 * dpr);
      x.strokeStyle = "rgba(120,140,160,0.05)";
      x.lineWidth = 1 * dpr;
      for (let i = -12; i <= 12; i += 1) {
        x.beginPath();
        x.moveTo(cx + i * R * 0.35, boden);
        x.lineTo(cx + i * R * 1.4, ph);
        x.stroke();
      }
    }
    // Der Rahmen der Tür: ein dicker Stahlring, innen ein dunkler Spalt.
    const rr = R * R_RAHMEN;
    x.fillStyle = "rgba(0,0,0,0.55)";
    x.beginPath();
    x.arc(cx + R * 0.03, cy + R * 0.05, rr * 1.02, 0, TAU);
    x.fill();
    gr = x.createLinearGradient(cx - rr, cy - rr, cx + rr, cy + rr);
    gr.addColorStop(0, "#8d969f");
    gr.addColorStop(0.45, "#4c545d");
    gr.addColorStop(1, "#1e2328");
    x.fillStyle = gr;
    x.beginPath();
    x.arc(cx, cy, rr, 0, TAU);
    x.fill();
    x.strokeStyle = "rgba(255,255,255,0.12)";
    x.lineWidth = 1.2 * dpr;
    x.beginPath();
    x.arc(cx, cy, rr - 1 * dpr, Math.PI * 0.9, Math.PI * 1.6);
    x.stroke();
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * TAU + 0.2;
      const bx = cx + Math.cos(a) * R * 1.095, by = cy + Math.sin(a) * R * 1.095;
      const br = Math.max(2.5 * dpr, R * 0.034);
      x.fillStyle = "rgba(0,0,0,0.4)";
      x.beginPath();
      for (let j = 0; j < 6; j += 1) {
        const aa = (j / 6) * TAU + a;
        x.lineTo(bx + Math.cos(aa) * br * 1.1 + br * 0.2, by + Math.sin(aa) * br * 1.1 + br * 0.3);
      }
      x.fill();
      const bg = x.createLinearGradient(bx - br, by - br, bx + br, by + br);
      bg.addColorStop(0, "#c3cad1");
      bg.addColorStop(1, "#3c434a");
      x.fillStyle = bg;
      x.beginPath();
      for (let j = 0; j < 6; j += 1) {
        const aa = (j / 6) * TAU + a;
        x.lineTo(bx + Math.cos(aa) * br, by + Math.sin(aa) * br);
      }
      x.fill();
    }
    // Der Spalt um die Tür.
    x.fillStyle = "#040506";
    x.beginPath();
    x.arc(cx, cy, R * 1.025, 0, TAU);
    x.fill();
    // Die Scharniere links.
    for (const dy of [-0.52, 0.52]) {
      const hx = cx - R * 1.2, hy = cy + dy * R - R * 0.11, hw = R * 0.2, hh = R * 0.22;
      gr = x.createLinearGradient(hx, hy, hx + hw, hy);
      gr.addColorStop(0, "#2a3036");
      gr.addColorStop(0.5, "#a3abb3");
      gr.addColorStop(1, "#353b42");
      x.fillStyle = "rgba(0,0,0,0.5)";
      x.fillRect(hx + R * 0.02, hy + R * 0.03, hw, hh);
      x.fillStyle = gr;
      x.fillRect(hx, hy, hw, hh);
      x.fillStyle = "rgba(255,255,255,0.18)";
      x.fillRect(hx, hy, hw, 1 * dpr);
    }
    // Die Rundumleuchte über der Tür (aus).
    const lx = cx, ly = cy - R * 1.36, lr = R * 0.1;
    x.fillStyle = "#23282e";
    x.fillRect(lx - lr * 1.3, ly + lr * 0.55, lr * 2.6, lr * 0.5);
    gr = x.createRadialGradient(lx - lr * 0.3, ly - lr * 0.2, lr * 0.1, lx, ly + lr * 0.3, lr * 1.1);
    gr.addColorStop(0, "#7a2a26");
    gr.addColorStop(1, "#2a0c0b");
    x.fillStyle = gr;
    x.beginPath();
    x.arc(lx, ly + lr * 0.55, lr, Math.PI, 0);
    x.fill();
    // Die Sender der Laserschranken, links und rechts.
    for (const ly2 of laserHoehen()) {
      for (const sx of [0, 1]) {
        const ex = sx ? pw - R * 0.09 : R * 0.03, ew = R * 0.06, eh = R * 0.08;
        x.fillStyle = "#1a1e23";
        x.fillRect(ex, ly2 - eh / 2, ew, eh);
        x.fillStyle = "rgba(255,255,255,0.08)";
        x.fillRect(ex, ly2 - eh / 2, ew, 1 * dpr);
        x.fillStyle = "#5a1512";
        x.beginPath();
        x.arc(sx ? ex : ex + ew, ly2, eh * 0.22, 0, TAU);
        x.fill();
      }
    }
    // Das Licht der Taschenlampe: ein Kegel von oben rechts und ein warmer
    // Fleck auf der Tür.
    x.save();
    x.globalCompositeOperation = "lighter";
    const qx = pw * 0.98, qy = -R * 0.3;
    gr = x.createLinearGradient(qx, qy, cx - R * 0.4, cy + R * 0.8);
    gr.addColorStop(0, "rgba(255,240,205,0.10)");
    gr.addColorStop(1, "rgba(255,240,205,0.015)");
    x.fillStyle = gr;
    x.beginPath();
    x.moveTo(qx - R * 0.08, qy);
    x.lineTo(qx + R * 0.08, qy);
    x.lineTo(cx + R * 1.5, cy + R * 1.3);
    x.lineTo(cx - R * 1.45, cy + R * 0.55);
    x.closePath();
    x.fill();
    gr = x.createRadialGradient(cx + R * 0.25, cy - R * 0.2, R * 0.1, cx + R * 0.1, cy, R * 2.1);
    gr.addColorStop(0, "rgba(255,236,200,0.16)");
    gr.addColorStop(1, "rgba(255,236,200,0)");
    x.fillStyle = gr;
    x.fillRect(0, 0, pw, ph);
    x.restore();
    // Dunkle Ecken.
    gr = x.createRadialGradient(cx, cy, R * 0.9, cx, cy, Math.hypot(pw, ph) * 0.62);
    gr.addColorStop(0, "rgba(0,0,0,0)");
    gr.addColorStop(1, "rgba(0,0,0,0.6)");
    x.fillStyle = gr;
    x.fillRect(0, 0, pw, ph);
    return c;
  }

  const laserHoehen = () => [view.cy - view.R * 0.82, view.cy + view.R * 0.12, view.cy + view.R * 0.98];

  // Die Tür: gebürsteter Stahl, ein Nietenkranz, die Messingscheibe mit
  // hundert Strichen und den Zahlen, der Knauf. Gemalt um ihre Mitte.
  function tuerBild() {
    const { R, dpr } = view;
    const S = Math.ceil(R * 2.06) + 4;
    const c = leinwand(S, S);
    const x = c.getContext("2d");
    const o = S / 2;
    const wf = kern.wuerfel(99);
    let gr = x.createRadialGradient(o - R * 0.35, o - R * 0.4, R * 0.08, o, o, R);
    gr.addColorStop(0, "#c4ccd4");
    gr.addColorStop(0.4, "#858e98");
    gr.addColorStop(0.82, "#474e56");
    gr.addColorStop(1, "#2b3036");
    x.fillStyle = gr;
    x.beginPath();
    x.arc(o, o, R, 0, TAU);
    x.fill();
    // Gebürstet: feine Ringe, hell und dunkel.
    x.lineWidth = Math.max(1, dpr * 0.8);
    for (let i = 0; i < 150; i += 1) {
      const r = R * (0.12 + 0.86 * (i / 150));
      const t = wf();
      x.strokeStyle = t < 0.5 ? `rgba(255,255,255,${0.02 + t * 0.06})` : `rgba(0,0,0,${0.02 + (t - 0.5) * 0.08})`;
      x.beginPath();
      x.arc(o, o, r, 0, TAU);
      x.stroke();
    }
    // Der Glanz des gebürsteten Stahls: zwei Fächer.
    x.lineWidth = R * 0.012;
    for (let i = 0; i < 70; i += 1) {
      const r = R * (0.2 + 0.77 * (i / 70));
      for (const [mitte, hell] of [[-Math.PI * 0.75, 0.05], [Math.PI * 0.25, 0.03]]) {
        x.strokeStyle = `rgba(255,255,255,${hell})`;
        x.beginPath();
        x.arc(o, o, r, mitte - 0.28, mitte + 0.28);
        x.stroke();
        x.beginPath();
        x.arc(o, o, r, mitte - 0.12, mitte + 0.12);
        x.stroke();
      }
    }
    // Der Rand: eine Fase, oben links hell, unten rechts dunkel.
    gr = x.createLinearGradient(o - R, o - R, o + R, o + R);
    gr.addColorStop(0, "rgba(255,255,255,0.55)");
    gr.addColorStop(0.5, "rgba(120,128,136,0.2)");
    gr.addColorStop(1, "rgba(0,0,0,0.6)");
    x.strokeStyle = gr;
    x.lineWidth = R * 0.045;
    x.beginPath();
    x.arc(o, o, R * 0.975, 0, TAU);
    x.stroke();
    // Eine Rille um den Nietenkranz.
    for (const [r, farbe] of [[0.805, "rgba(0,0,0,0.5)"], [0.812, "rgba(255,255,255,0.18)"], [0.955, "rgba(0,0,0,0.45)"]]) {
      x.strokeStyle = farbe;
      x.lineWidth = Math.max(1, dpr);
      x.beginPath();
      x.arc(o, o, R * r, 0, TAU);
      x.stroke();
    }
    for (let i = 0; i < 28; i += 1) {
      const a = (i / 28) * TAU;
      niete(x, o + Math.cos(a) * R * R_NIET, o + Math.sin(a) * R * R_NIET, Math.max(2 * dpr, R * 0.026));
    }
    // Die Messingscheibe wirft einen Schatten.
    x.fillStyle = "rgba(0,0,0,0.45)";
    x.beginPath();
    x.arc(o + R * 0.025, o + R * 0.035, R * (R_SCHEIBE + 0.02), 0, TAU);
    x.fill();
    // Der Griffrand: geriffelt.
    gr = x.createLinearGradient(o - R, o - R, o + R, o + R);
    gr.addColorStop(0, "#e9c879");
    gr.addColorStop(1, "#5b3f15");
    x.fillStyle = gr;
    x.beginPath();
    x.arc(o, o, R * R_SCHEIBE, 0, TAU);
    x.fill();
    x.lineWidth = Math.max(1, R * 0.008);
    for (let i = 0; i < 160; i += 1) {
      const a = (i / 160) * TAU;
      x.strokeStyle = i % 2 ? "rgba(60,38,10,0.55)" : "rgba(255,236,180,0.35)";
      x.beginPath();
      x.moveTo(o + Math.cos(a) * R * (R_SPUR1 + 0.008), o + Math.sin(a) * R * (R_SPUR1 + 0.008));
      x.lineTo(o + Math.cos(a) * R * (R_SCHEIBE - 0.004), o + Math.sin(a) * R * (R_SCHEIBE - 0.004));
      x.stroke();
    }
    // Das Zifferblatt aus Messing.
    gr = x.createRadialGradient(o - R * 0.22, o - R * 0.28, R * 0.05, o, o, R * R_SPUR1);
    gr.addColorStop(0, "#f8e3a4");
    gr.addColorStop(0.45, "#d8aa52");
    gr.addColorStop(1, "#8f6526");
    x.fillStyle = gr;
    x.beginPath();
    x.arc(o, o, R * R_SPUR1, 0, TAU);
    x.fill();
    // Die Spur der Kerben: ein dunkleres Band.
    gr = x.createRadialGradient(o, o, R * R_SPUR0, o, o, R * R_SPUR1);
    gr.addColorStop(0, "#4a3311");
    gr.addColorStop(0.5, "#634618");
    gr.addColorStop(1, "#3a280d");
    x.fillStyle = gr;
    x.beginPath();
    x.arc(o, o, R * R_SPUR1, 0, TAU);
    x.arc(o, o, R * R_SPUR0, 0, TAU, true);
    x.fill();
    for (const [r, farbe] of [[R_SPUR0, "rgba(255,230,160,0.45)"], [R_SPUR1, "rgba(30,18,4,0.8)"]]) {
      x.strokeStyle = farbe;
      x.lineWidth = Math.max(1, dpr * 1.1);
      x.beginPath();
      x.arc(o, o, R * r, 0, TAU);
      x.stroke();
    }
    // Hundert Striche, eingraviert.
    for (let i = 0; i < 100; i += 1) {
      const a = (i / 100) * TAU - TAU / 4;
      const lang = i % 10 === 0 ? 1 : i % 5 === 0 ? 0.62 : 0.36;
      const r0 = R * (R_STRICH1 - (R_STRICH1 - R_STRICH0) * lang), r1 = R * R_STRICH1;
      const ca = Math.cos(a), sa = Math.sin(a);
      x.lineWidth = Math.max(1, R * (i % 10 === 0 ? 0.011 : 0.007));
      x.strokeStyle = "rgba(255,240,200,0.55)";
      x.beginPath();
      x.moveTo(o + ca * r0 + dpr * 0.8, o + sa * r0 + dpr * 0.8);
      x.lineTo(o + ca * r1 + dpr * 0.8, o + sa * r1 + dpr * 0.8);
      x.stroke();
      x.strokeStyle = "#3b260c";
      x.beginPath();
      x.moveTo(o + ca * r0, o + sa * r0);
      x.lineTo(o + ca * r1, o + sa * r1);
      x.stroke();
    }
    x.font = `700 ${Math.max(8, Math.round(R * 0.085))}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    x.textAlign = "center";
    x.textBaseline = "middle";
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * TAU - TAU / 4;
      const tx = o + Math.cos(a) * R * R_ZAHL, ty = o + Math.sin(a) * R * R_ZAHL;
      x.fillStyle = "rgba(255,240,200,0.6)";
      x.fillText(String(i * 10), tx + dpr * 0.8, ty + dpr * 0.8);
      x.fillStyle = "#3b260c";
      x.fillText(String(i * 10), tx, ty);
    }
    // Die Marke oben: ein kleines Dreieck aus Stahl am Rand.
    x.fillStyle = "#d9dee3";
    x.beginPath();
    x.moveTo(o, o - R * (R_SCHEIBE + 0.005));
    x.lineTo(o - R * 0.03, o - R * (R_SCHEIBE + 0.055));
    x.lineTo(o + R * 0.03, o - R * (R_SCHEIBE + 0.055));
    x.closePath();
    x.fill();
    // Der Knauf.
    x.fillStyle = "rgba(0,0,0,0.4)";
    x.beginPath();
    x.arc(o + R * 0.015, o + R * 0.025, R * R_KNAUF, 0, TAU);
    x.fill();
    gr = x.createRadialGradient(o - R * 0.05, o - R * 0.06, R * 0.01, o, o, R * R_KNAUF);
    gr.addColorStop(0, "#fff0c2");
    gr.addColorStop(0.5, "#c89640");
    gr.addColorStop(1, "#6a4716");
    x.fillStyle = gr;
    x.beginPath();
    x.arc(o, o, R * R_KNAUF, 0, TAU);
    x.fill();
    x.strokeStyle = "rgba(60,38,10,0.7)";
    x.lineWidth = Math.max(1, dpr);
    x.beginPath();
    x.arc(o, o, R * R_KNAUF * 0.7, 0, TAU);
    x.stroke();
    return c;
  }

  // Das Innere: eine dunkle Nische, Fächer, ein Stapel Goldbarren und
  // Bündel Banknoten – warm beleuchtet.
  function innenBild() {
    const { R, dpr } = view;
    const S = Math.ceil(R * 2.06) + 4;
    const c = leinwand(S, S);
    const x = c.getContext("2d");
    const o = S / 2;
    x.save();
    x.beginPath();
    x.arc(o, o, R * 1.02, 0, TAU);
    x.clip();
    let gr = x.createRadialGradient(o, o - R * 0.2, R * 0.1, o, o, R * 1.05);
    gr.addColorStop(0, "#3a2c1a");
    gr.addColorStop(0.7, "#17110a");
    gr.addColorStop(1, "#060403");
    x.fillStyle = gr;
    x.fillRect(0, 0, S, S);
    // Schliessfächer hinten.
    const fw = R * 0.3, fh = R * 0.2;
    for (let yy = o - R; yy < o - R * 0.05; yy += fh) {
      for (let xx = o - R * 1.05; xx < o + R; xx += fw) {
        x.fillStyle = "rgba(120,96,60,0.18)";
        x.fillRect(xx + 2 * dpr, yy + 2 * dpr, fw - 4 * dpr, fh - 4 * dpr);
        x.fillStyle = "rgba(0,0,0,0.35)";
        x.fillRect(xx + 2 * dpr, yy + fh - 3 * dpr, fw - 4 * dpr, 1.5 * dpr);
        x.fillStyle = "rgba(230,200,140,0.3)";
        x.fillRect(xx + fw * 0.42, yy + fh * 0.45, fw * 0.16, fh * 0.1);
      }
    }
    // Das Brett.
    const brett = o + R * 0.36;
    x.fillStyle = "#5c4320";
    x.fillRect(o - R, brett, R * 2, R * 0.05);
    x.fillStyle = "rgba(255,220,150,0.35)";
    x.fillRect(o - R, brett, R * 2, 1.2 * dpr);
    x.fillStyle = "#1a120a";
    x.fillRect(o - R, brett + R * 0.05, R * 2, R);
    // Goldbarren, gestapelt: 4, 3, 2.
    const bw = R * 0.27, bh = R * 0.1;
    [4, 3, 2].forEach((zahl, reihe) => {
      const y = brett - (reihe + 1) * bh;
      for (let i = 0; i < zahl; i += 1) {
        const bx = o - (zahl * bw) / 2 + i * bw;
        x.beginPath();
        x.moveTo(bx + bw * 0.12, y);
        x.lineTo(bx + bw * 0.88, y);
        x.lineTo(bx + bw - 1 * dpr, y + bh);
        x.lineTo(bx + 1 * dpr, y + bh);
        x.closePath();
        const bg = x.createLinearGradient(bx, y, bx, y + bh);
        bg.addColorStop(0, "#fff4b8");
        bg.addColorStop(0.35, "#f4c84a");
        bg.addColorStop(1, "#a8740c");
        x.fillStyle = bg;
        x.fill();
        x.strokeStyle = "rgba(90,58,6,0.8)";
        x.lineWidth = Math.max(1, dpr * 0.8);
        x.stroke();
        x.fillStyle = "rgba(255,255,235,0.55)";
        x.fillRect(bx + bw * 0.16, y + bh * 0.12, bw * 0.68, Math.max(1, bh * 0.1));
      }
    });
    // Banknoten links und rechts.
    for (const seite of [-1, 1]) {
      for (let j = 0; j < 3; j += 1) {
        const nx = o + seite * R * 0.72 - R * 0.17, ny = brett - R * 0.065 * (j + 1);
        x.fillStyle = j % 2 ? "#4f8a52" : "#5e9c5f";
        x.fillRect(nx, ny, R * 0.34, R * 0.06);
        x.fillStyle = "rgba(220,240,210,0.35)";
        for (let s = 1; s < 4; s += 1) x.fillRect(nx, ny + (R * 0.06 * s) / 4, R * 0.34, Math.max(1, dpr * 0.6));
        x.fillStyle = "#efe6cf";
        x.fillRect(nx + R * 0.14, ny - 1 * dpr, R * 0.06, R * 0.06 + 2 * dpr);
      }
    }
    // Warmes Licht von oben.
    x.globalCompositeOperation = "lighter";
    gr = x.createRadialGradient(o, o - R * 0.1, R * 0.05, o, o + R * 0.1, R * 0.95);
    gr.addColorStop(0, "rgba(255,205,110,0.32)");
    gr.addColorStop(1, "rgba(255,205,110,0)");
    x.fillStyle = gr;
    x.fillRect(0, 0, S, S);
    x.restore();
    // Die Kante der Öffnung.
    x.strokeStyle = "rgba(0,0,0,0.85)";
    x.lineWidth = R * 0.06;
    x.beginPath();
    x.arc(o, o, R * 0.99, 0, TAU);
    x.stroke();
    return c;
  }

  // Das Messingschild unten auf der Tür: «TRESOR Nº n».
  function schildBild(n) {
    const B = alleBilder();
    if (B.schilder.has(n)) return B.schilder.get(n);
    const { R, dpr } = view;
    const w = Math.ceil(R * 0.56), h = Math.ceil(R * 0.13);
    const c = leinwand(w + 4, h + 4);
    const x = c.getContext("2d");
    const gr = x.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#f1d690");
    gr.addColorStop(1, "#9a7230");
    x.fillStyle = "rgba(0,0,0,0.45)";
    x.fillRect(3, 3, w, h);
    x.fillStyle = gr;
    x.fillRect(1, 1, w, h);
    x.strokeStyle = "rgba(70,45,10,0.8)";
    x.lineWidth = Math.max(1, dpr);
    x.strokeRect(1.5, 1.5, w - 1, h - 1);
    const text = `TRESOR Nº ${n}`;
    let gross = Math.max(7, Math.round(h * 0.52));
    x.font = `800 ${gross}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    const passt = (w * 0.74) / Math.max(1, x.measureText(text).width);
    if (passt < 1) gross = Math.max(6, Math.floor(gross * passt));
    x.font = `800 ${gross}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillStyle = "rgba(255,245,215,0.6)";
    x.fillText(text, 1 + w / 2 + dpr * 0.7, 1 + h / 2 + dpr * 0.7);
    x.fillStyle = "#3b260c";
    x.fillText(text, 1 + w / 2, 1 + h / 2);
    for (const sx of [0.07, 0.93]) niete(x, 1 + w * sx, 1 + h / 2, Math.max(1.4 * dpr, h * 0.12));
    B.schilder.set(n, c);
    return c;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  const winkel = (w) => TAU * w - TAU / 4;
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
  const MIN_SCHEIN = 0.035;       // so breit (Umdrehungen) leuchtet auch eine schmale Kerbe
  const FARBE = { "": [110, 236, 255], doppel1: [110, 236, 255], doppel2: [110, 236, 255], wander: [150, 255, 190], schnapp: [215, 130, 255], alarm: [255, 64, 52] };

  function ringStueck(r0, r1, a0, a1) {
    g.beginPath();
    g.arc(view.cx, view.cy, r1, a0, a1);
    g.arc(view.cx, view.cy, r0, a1, a0, true);
    g.closePath();
  }

  // Eine Kerbe: ein Schlitz in der Spur, der leuchtet.
  function zeichneKerbe(k, hell, alarm, neben = false) {
    const { R, cx, cy, dpr } = view;
    const r0 = R * R_SPUR0, r1 = R * R_SPUR1, rm = (r0 + r1) / 2, dick = r1 - r0;
    const a0 = winkel(k.mitte - k.breite / 2), a1 = winkel(k.mitte + k.breite / 2);
    const f = alarm ? FARBE.alarm : FARBE[k.art] || FARBE[""];
    const kern2 = [Math.round(f[0] + (255 - f[0]) * 0.55), Math.round(f[1] + (255 - f[1]) * 0.55), Math.round(f[2] + (255 - f[2]) * 0.55)];
    ringStueck(r0 - dpr, r1 + dpr, a0, a1);
    g.fillStyle = "#05080a";
    g.fill();
    g.lineCap = "butt";
    // Der Schein: auch um eine schmale Kerbe mindestens so breit wie MIN_SCHEIN.
    const am = (a0 + a1) / 2, halb = Math.max((a1 - a0) / 2, TAU * MIN_SCHEIN / 2);
    g.save();
    g.globalCompositeOperation = "lighter";
    // Drei Lagen, nach aussen breiter und blasser: ein weicher Rand.
    for (const [spann, dicke, a] of [[1.7, 2.5, 0.06], [1.35, 2, 0.11], [1, 1.45, 0.3]]) {
      g.strokeStyle = rgba(f, (neben ? a * 0.7 : a) * hell);
      g.lineWidth = dick * dicke;
      g.beginPath();
      g.arc(cx, cy, rm, am - halb * spann, am + halb * spann);
      g.stroke();
    }
    g.restore();
    if (!neben) {
      g.strokeStyle = rgba(kern2, 0.92 * Math.min(1, hell));
      g.lineWidth = dick * 0.78;
      g.beginPath();
      g.arc(cx, cy, rm, a0, a1);
      g.stroke();
    }
    // Die Kanten.
    g.strokeStyle = rgba([255, 255, 255], (neben ? 0.55 : 0.85) * Math.min(1, hell));
    g.lineWidth = Math.max(1, 1.4 * dpr);
    g.beginPath();
    for (const a of [a0, a1]) {
      g.moveTo(cx + Math.cos(a) * (r0 - 2 * dpr), cy + Math.sin(a) * (r0 - 2 * dpr));
      g.lineTo(cx + Math.cos(a) * (r1 + 2 * dpr), cy + Math.sin(a) * (r1 + 2 * dpr));
    }
    g.stroke();
    if (neben) return;
    if (k.art === "schnapp") {
      // Der Strich in der Mitte: bis dorthin gilt sie.
      const am = winkel(k.mitte);
      g.strokeStyle = "rgba(255,255,255,0.95)";
      g.lineWidth = Math.max(1.5, 2.4 * dpr);
      g.beginPath();
      g.moveTo(cx + Math.cos(am) * (r0 - 5 * dpr), cy + Math.sin(am) * (r0 - 5 * dpr));
      g.lineTo(cx + Math.cos(am) * (r1 + 5 * dpr), cy + Math.sin(am) * (r1 + 5 * dpr));
      g.stroke();
      // Die Zähne an den Kanten.
      g.fillStyle = "#e8c070";
      for (const [a, s] of [[a0, 1], [a1, -1]]) {
        const z = (dick * 0.5) / rm * s;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        g.lineTo(cx + Math.cos(a + z) * (r1 - dick * 0.2), cy + Math.sin(a + z) * (r1 - dick * 0.2));
        g.lineTo(cx + Math.cos(a) * (r1 - dick * 0.45), cy + Math.sin(a) * (r1 - dick * 0.45));
        g.closePath();
        g.fill();
      }
    } else if (k.art === "wander") {
      // Pfeilchen: wohin sie wandert.
      const s = Math.sign(k.drift) || 1;
      const lauf = (state.zeit * 1.6) % 1;
      g.strokeStyle = "rgba(20,60,40,0.9)";
      g.lineWidth = Math.max(1.2, 1.8 * dpr);
      g.beginPath();
      for (let j = 0; j < 2; j += 1) {
        const u = (j + lauf) / 2;
        const w = k.mitte - k.breite * 0.35 * s + k.breite * 0.7 * s * u;
        const a = winkel(w), b = (dick * 0.28) / rm * s;
        g.moveTo(cx + Math.cos(a - b) * (rm - dick * 0.25), cy + Math.sin(a - b) * (rm - dick * 0.25));
        g.lineTo(cx + Math.cos(a) * rm, cy + Math.sin(a) * rm);
        g.lineTo(cx + Math.cos(a - b) * (rm + dick * 0.25), cy + Math.sin(a - b) * (rm + dick * 0.25));
      }
      g.stroke();
    }
  }

  function zeichneKerben(alarm) {
    const S = state.S;
    if (!S.kerbe || S.offen > 0) return;
    const k = S.kerbe;
    const puls = 0.85 + 0.15 * Math.sin(state.zeit * 6);
    const drin = Math.abs(kern.lage(S)) < k.breite / 2;
    const v = kern.vorschau(S);
    if (v) {
      // Die zweite Kerbe der Doppelkerbe – schon zu sehen, ein Bogen
      // verbindet die beiden, und ein Pfeil in seiner Mitte zeigt: weiter in
      // dieselbe Richtung, hier kehrt der Zeiger nicht um.
      zeichneKerbe(v, 1, false, true);
      const { R, cx, cy, dpr } = view;
      const rb = R * (R_SPUR0 - 0.03);
      const w0 = k.mitte, w1 = v.mitte;
      const am = winkel((w0 + w1) / 2), s = S.dir, b = (7 * dpr) / rb * s;
      // Erst dunkel darunter, dann hell: auf dem Messing gut zu sehen.
      g.lineCap = "round";
      g.lineJoin = "round";
      for (const [farbe, dicke] of [["rgba(8,26,32,0.6)", 3.6], ["rgba(140,242,255,0.95)", 1.8]]) {
        g.strokeStyle = farbe;
        g.lineWidth = Math.max(1, dicke * dpr);
        g.setLineDash([3 * dpr, 4 * dpr]);
        g.beginPath();
        g.arc(cx, cy, rb, winkel(Math.min(w0, w1)), winkel(Math.max(w0, w1)));
        g.stroke();
        g.setLineDash([]);
        g.lineWidth = Math.max(1.2, (dicke + 0.6) * dpr);
        g.beginPath();
        g.moveTo(cx + Math.cos(am - b) * (rb - 6 * dpr), cy + Math.sin(am - b) * (rb - 6 * dpr));
        g.lineTo(cx + Math.cos(am + b * 0.5) * rb, cy + Math.sin(am + b * 0.5) * rb);
        g.lineTo(cx + Math.cos(am - b) * (rb + 6 * dpr), cy + Math.sin(am - b) * (rb + 6 * dpr));
        g.stroke();
      }
      g.lineCap = "butt";
    }
    zeichneKerbe(k, (drin ? 1.35 : 1) * puls, alarm);
    // Für Neulinge: ein Ring um die erste Kerbe.
    if (state.neuling && S.n === 1 && S.i < 2 && !alarm) {
      const { R, dpr } = view;
      const p = 0.5 + 0.5 * Math.sin(state.zeit * 5);
      ringStueck(R * R_SPUR0 - (4 + 3 * p) * dpr, R * R_SPUR1 + (4 + 3 * p) * dpr, winkel(k.mitte - k.breite / 2) - 0.05, winkel(k.mitte + k.breite / 2) + 0.05);
      g.strokeStyle = `rgba(255,255,255,${0.3 + 0.4 * p})`;
      g.lineWidth = Math.max(1, 1.5 * dpr);
      g.stroke();
    }
  }

  function zeichneBlitze() {
    const { R, cx, cy } = view;
    for (const b of state.blitze) {
      const u = (state.zeit - b.t0) / 0.3;
      const r0 = R * R_SPUR0, r1 = R * R_SPUR1;
      const breit = b.breite * (1 + u * 0.6);
      ringStueck(r0 - u * R * 0.03, r1 + u * R * 0.05, winkel(b.w - breit / 2), winkel(b.w + breit / 2));
      g.fillStyle = `rgba(255,252,235,${(1 - u) * 0.95})`;
      g.fill();
    }
    for (const r of state.ringe) {
      const u = (state.zeit - r.t0) / 0.4;
      g.strokeStyle = `rgba(255,224,150,${(1 - u) * 0.5})`;
      g.lineWidth = R * 0.02 * (1 - u) + 1;
      g.beginPath();
      g.arc(cx, cy, R * (R_SCHEIBE + 0.02 + u * 0.2), 0, TAU);
      g.stroke();
    }
  }

  // Der Zeiger: ein Stahlblatt vom Knauf zur Spur, mit leuchtender Spitze und
  // einer Spur hinter sich.
  function zeichneZeiger(w, dir, laeuft, alarm) {
    const { R, cx, cy, dpr } = view;
    const S = state.S;
    if (laeuft && !ruhig()) {
      const v = kern.tempo(S.n);
      const lang = Math.min(0.12, v * 0.13);
      const rm = R * (R_SPUR0 + R_SPUR1) / 2;
      g.lineCap = "butt";
      g.lineWidth = R * (R_SPUR1 - R_SPUR0) * 0.45;
      for (let j = 0; j < 7; j += 1) {
        const wa = w - dir * lang * (j / 7), wb = w - dir * lang * ((j + 1) / 7);
        g.strokeStyle = `rgba(255,238,200,${0.2 * (1 - j / 7)})`;
        g.beginPath();
        g.arc(cx, cy, rm, winkel(Math.min(wa, wb)), winkel(Math.max(wa, wb)));
        g.stroke();
      }
    }
    const a = winkel(w);
    const ca = Math.cos(a), sa = Math.sin(a);
    const nx = -sa, ny = ca;
    const spitze = R * (R_SPUR1 + 0.015), schwanz = R * 0.2;
    const blatt = (dx, dy) => {
      g.beginPath();
      g.moveTo(cx + dx - ca * schwanz + nx * R * 0.035, cy + dy - sa * schwanz + ny * R * 0.035);
      g.lineTo(cx + dx + nx * R * 0.045, cy + dy + ny * R * 0.045);
      g.lineTo(cx + dx + ca * spitze + nx * R * 0.006, cy + dy + sa * spitze + ny * R * 0.006);
      g.lineTo(cx + dx + ca * spitze - nx * R * 0.006, cy + dy + sa * spitze - ny * R * 0.006);
      g.lineTo(cx + dx - nx * R * 0.045, cy + dy - ny * R * 0.045);
      g.lineTo(cx + dx - ca * schwanz - nx * R * 0.035, cy + dy - sa * schwanz - ny * R * 0.035);
      g.closePath();
    };
    blatt(R * 0.02, R * 0.03);
    g.fillStyle = "rgba(0,0,0,0.38)";
    g.fill();
    blatt(0, 0);
    g.fillStyle = "#cfd5db";
    g.fill();
    // Die eine Hälfte dunkler: eine Kante.
    g.beginPath();
    g.moveTo(cx - ca * schwanz, cy - sa * schwanz);
    g.lineTo(cx + ca * spitze, cy + sa * spitze);
    g.lineTo(cx + ca * spitze - nx * R * 0.006, cy + sa * spitze - ny * R * 0.006);
    g.lineTo(cx - nx * R * 0.045, cy - ny * R * 0.045);
    g.lineTo(cx - ca * schwanz - nx * R * 0.035, cy - sa * schwanz - ny * R * 0.035);
    g.closePath();
    g.fillStyle = "rgba(60,68,78,0.55)";
    g.fill();
    // Die Spitze leuchtet.
    const tx = cx + ca * R * (R_SPUR0 + R_SPUR1) / 2, ty = cy + sa * R * (R_SPUR0 + R_SPUR1) / 2;
    const f = alarm ? [255, 70, 55] : [255, 236, 190];
    g.fillStyle = rgba(f, 0.22);
    g.beginPath();
    g.arc(tx, ty, R * 0.045, 0, TAU);
    g.fill();
    g.fillStyle = rgba(f, 0.95);
    g.beginPath();
    g.arc(tx, ty, Math.max(1.5 * dpr, R * 0.014), 0, TAU);
    g.fill();
    // Die Kappe.
    g.fillStyle = "#2b2f34";
    g.beginPath();
    g.arc(cx, cy, R * 0.07, 0, TAU);
    g.fill();
    g.fillStyle = "#d4dae0";
    g.beginPath();
    g.arc(cx - R * 0.012, cy - R * 0.014, R * 0.045, 0, TAU);
    g.fill();
  }

  // Die Riegel am Rand der Tür: einer je Kerbe. Bei jedem Klick fährt einer
  // zurück.
  function zeichneRiegel(k) {
    const S = state.S;
    const { R, cx, cy, dpr } = view;
    const zahl = S.offen > 0 ? kern.kerbenZahl(S.n + 1) : S.plan.length;
    const raus = (j) => {
      if (S.offen > 0) return k >= tuerZeiten.zu1 ? (k - tuerZeiten.zu1) / (1 - tuerZeiten.zu1) : 0;
      if (j < S.i - 1) return 0;
      if (j === S.i - 1) return 1 - clamp((state.zeit - state.riegelZeit) / 0.14, 0, 1);
      return 1;
    };
    const h = R * 0.085;
    for (let j = 0; j < zahl; j += 1) {
      const e = raus(j);
      if (e <= 0.01) continue;
      const a = (j / zahl) * TAU + 0.35;
      g.save();
      g.translate(cx, cy);
      g.rotate(a);
      const x0 = R * 0.95, len = R * 0.15 * e;
      g.fillStyle = "rgba(0,0,0,0.55)";
      g.fillRect(x0, -h / 2 + R * 0.018, len, h);
      // Eine Stange aus Chrom: hell in der Mitte, dunkel an den Kanten.
      g.fillStyle = "#59616a";
      g.fillRect(x0, -h / 2, len, h);
      g.fillStyle = "#b9c1c9";
      g.fillRect(x0, -h * 0.32, len, h * 0.4);
      g.fillStyle = "#eef2f5";
      g.fillRect(x0, -h * 0.22, len, h * 0.12);
      g.fillStyle = "#2c3238";
      g.fillRect(x0 + len - Math.max(1, dpr * 1.5), -h / 2, Math.max(1, dpr * 1.5), h);
      g.restore();
    }
  }

  // Die Tür, wie weit sie offen ist (0 … 1): um das Scharnier links gedreht.
  function zeichneTuer(B, auf) {
    const { R, cx, cy } = view;
    const T = B.tuer;
    const ox = cx - T.width / 2, oy = cy - T.height / 2;
    const ruck = state.ruck > 0 && !ruhig() ? state.ruck * R * 0.006 : 0;
    if (auf <= 0) {
      g.drawImage(T, ox + ruck, oy + ruck * 0.5);
      return;
    }
    const sx = Math.cos(auf * Math.PI * 0.62);
    const hx = cx - R * 1.02;
    g.save();
    if (sx > 0.02) {
      g.setTransform(sx, 0, 0, 1, hx * (1 - sx), 0);
      g.drawImage(T, ox, oy);
      schildZeichnen();
      g.fillStyle = `rgba(0,0,0,${(1 - sx) * 0.55})`;
      g.beginPath();
      g.arc(cx, cy, R, 0, TAU);
      g.fill();
    } else if (sx < -0.02) {
      // Die Rückseite der Tür: dunkler Stahl mit Querstreben.
      g.setTransform(-sx, 0, 0, 1, hx * (1 + sx), 0);
      const gr = g.createLinearGradient(cx - R, 0, cx + R, 0);
      gr.addColorStop(0, "#1c2025");
      gr.addColorStop(1, "#4a525a");
      g.fillStyle = gr;
      g.beginPath();
      g.arc(cx, cy, R, 0, TAU);
      g.fill();
      g.strokeStyle = "rgba(150,160,170,0.5)";
      g.lineWidth = R * 0.05;
      g.beginPath();
      g.arc(cx, cy, R * 0.93, 0, TAU);
      g.stroke();
      // Das Getriebe der Riegel: ein Handrad mit Speichen.
      g.strokeStyle = "#7d868f";
      g.lineWidth = R * 0.05;
      g.beginPath();
      g.arc(cx, cy, R * 0.42, 0, TAU);
      for (let j = 0; j < 4; j += 1) {
        const a = (j / 4) * TAU + 0.4;
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(a) * R * 0.42, cy + Math.sin(a) * R * 0.42);
      }
      g.stroke();
      g.fillStyle = "#9aa3ac";
      g.beginPath();
      g.arc(cx, cy, R * 0.1, 0, TAU);
      g.fill();
    }
    g.restore();
  }

  function schildZeichnen() {
    const S = state.S;
    const { R, cx, cy, dpr } = view;
    const n = S.offen > 0 && kern.offenAnteil(S) >= tuerZeiten.zu0 ? S.n + 1 : S.n;
    const c = schildBild(n);
    const sx = Math.round(cx - c.width / 2), sy = Math.round(cy + R * 0.745);
    g.drawImage(c, sx, sy);
    // Die Lämpchen: so viele Kerben, wie der Tresor hat; die geschafften leuchten.
    const zahl = S.offen > 0 ? (n === S.n ? S.plan.length : kern.kerbenZahl(n)) : S.plan.length;
    const fertig = S.offen > 0 ? (n === S.n ? zahl : 0) : S.i;
    const lr = Math.max(2 * dpr, R * 0.022), abst = lr * 3;
    const y = sy + c.height + lr * 2.2;
    for (let j = 0; j < zahl; j += 1) {
      const x = cx + (j - (zahl - 1) / 2) * abst;
      g.fillStyle = j < fertig ? "rgba(120,255,170,0.25)" : "rgba(0,0,0,0)";
      if (j < fertig) { g.beginPath(); g.arc(x, y, lr * 2, 0, TAU); g.fill(); }
      g.fillStyle = j < fertig ? "#8dffb6" : "#1c2a22";
      g.beginPath();
      g.arc(x, y, lr, 0, TAU);
      g.fill();
    }
  }

  // Staub im Licht der Taschenlampe.
  const STAUB = Array.from({ length: 34 }, (_, i) => {
    const r = kern.wuerfel(1000 + i);
    return { x: r(), y: r(), s: 0.4 + r() * 0.8, p: r() * TAU, gross: 0.6 + r() * 1.2 };
  });
  function zeichneStaub() {
    if (ruhig()) return;
    const { pw, R, cx, cy, dpr } = view;
    const t = state.zeit;
    for (const d of STAUB) {
      const u = (d.y + t * 0.012 * d.s) % 1;
      const x = cx - R * 1.2 + (d.x * 2.6 + Math.sin(t * 0.35 * d.s + d.p) * 0.05) * R + u * R * 0.5;
      const y = cy - R * 1.5 + u * R * 3.0;
      if (x < 0 || x > pw) continue;
      const a = 0.18 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.3 * d.s + d.p));
      const s = d.gross * dpr * 1.3;
      g.fillStyle = `rgba(255,240,210,${a.toFixed(3)})`;
      g.fillRect(x, y, s, s);
    }
  }

  function zeichneLaser(alarm, puls) {
    const { pw, R, dpr } = view;
    for (const y of laserHoehen()) {
      const a = alarm ? 0.55 + 0.45 * puls : 0.32 + 0.05 * Math.sin(state.zeit * 9 + y);
      g.fillStyle = `rgba(255,40,40,${(a * 0.16).toFixed(3)})`;
      g.fillRect(R * 0.09, y - 3 * dpr, pw - R * 0.18, 6 * dpr);
      g.fillStyle = `rgba(255,70,60,${a.toFixed(3)})`;
      g.fillRect(R * 0.09, y - 0.6 * dpr, pw - R * 0.18, 1.2 * dpr);
    }
  }

  // Der Alarm: die Rundumleuchte dreht, ein roter Schein um die Tür.
  function zeichneAlarm(puls) {
    const { R, cx, cy, pw, ph } = view;
    const lx = cx, ly = cy - R * 1.36 + R * 0.05;
    const L = Math.hypot(pw, ph);
    const phi = state.zeit * 7;
    g.save();
    g.globalCompositeOperation = "lighter";
    for (const s of [0, Math.PI]) {
      const a = phi + s;
      const gr = g.createRadialGradient(lx, ly, R * 0.05, lx, ly, L * 0.7);
      gr.addColorStop(0, "rgba(255,50,40,0.32)");
      gr.addColorStop(1, "rgba(255,50,40,0)");
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(lx, ly);
      g.lineTo(lx + Math.cos(a - 0.2) * L, ly + Math.sin(a - 0.2) * L * 0.55);
      g.lineTo(lx + Math.cos(a + 0.2) * L, ly + Math.sin(a + 0.2) * L * 0.55);
      g.closePath();
      g.fill();
    }
    g.restore();
    g.fillStyle = `rgba(255,${60 + 60 * puls},50,1)`;
    g.beginPath();
    g.arc(lx, ly + R * 0.5 * 0.1, R * 0.1, Math.PI, 0);
    g.fill();
    g.strokeStyle = `rgba(255,50,40,${(0.25 + 0.3 * puls).toFixed(3)})`;
    g.lineWidth = R * 0.05;
    g.beginPath();
    g.arc(cx, cy, R * 1.06, 0, TAU);
    g.stroke();
  }

  function zeichneTeile() {
    const { dpr, R } = view;
    g.lineCap = "round";
    for (const f of state.funken) {
      const u = f.alt / f.leben;
      g.strokeStyle = f.gold ? `rgba(255,210,110,${(1 - u).toFixed(3)})` : `rgba(255,255,240,${(1 - u).toFixed(3)})`;
      g.lineWidth = Math.max(1, 1.6 * dpr * (1 - u * 0.5));
      g.beginPath();
      g.moveTo(f.x, f.y);
      g.lineTo(f.x - f.vx * 0.025, f.y - f.vy * 0.025);
      g.stroke();
    }
    for (const m of state.muenzen) {
      const u = m.alt / m.leben;
      const breit = Math.abs(Math.cos(m.dreh + m.alt * 12));
      g.fillStyle = `rgba(255,205,80,${(1 - u * u).toFixed(3)})`;
      g.beginPath();
      g.ellipse(m.x, m.y, Math.max(0.5, R * 0.035 * breit), R * 0.035, 0, 0, TAU);
      g.fill();
    }
  }

  // Das Gold glitzert, solange die Tür offen ist.
  function zeichneGlitzern(auf) {
    if (ruhig()) return;
    const { R, cx, cy, dpr } = view;
    const orte = [[-0.2, 0.08], [0.15, 0.17], [0.32, 0.27], [-0.4, 0.27], [0.02, 0.06], [-0.05, 0.27]];
    orte.forEach(([ox, oy], i) => {
      const s = Math.max(0, Math.sin(state.zeit * 5 + i * 1.7)) * auf;
      if (s < 0.1) return;
      const x = cx + ox * R, y = cy + oy * R, l = R * 0.05 * s;
      g.strokeStyle = `rgba(255,255,230,${(0.9 * s).toFixed(3)})`;
      g.lineWidth = Math.max(1, dpr);
      g.beginPath();
      g.moveTo(x - l, y);
      g.lineTo(x + l, y);
      g.moveTo(x, y - l);
      g.lineTo(x, y + l);
      g.stroke();
    });
  }

  // Die Gegner mit demselben Schloss: Ihr Zeiger läuft nebenher neu (aus
  // ihrer Aufzeichnung), und ein farbiger Punkt am Rand der Scheibe zeigt,
  // wo er gerade steht.
  let geisterLaeufe = new WeakMap();
  const leer = (S) => { S.ereignis.length = 0; };
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const { R, cx, cy, dpr } = view;
    const ms = state.S.ms;
    const zeigen = [];
    orte.forEach((o) => {
      if (o.ziel) return;
      if (!o.lauf?.ort || !Number.isInteger(o.lauf?.saat) || o.lauf.saat !== zufall.saat?.()) return;
      let Sg = geisterLaeufe.get(o.lauf);
      if (!Sg) { Sg = kern.neuerLauf(state.S.saat); geisterLaeufe.set(o.lauf, Sg); }
      nachspielen(Sg, o.lauf, Math.min(ms, o.lauf.dauer || ms), leer, 4000);
      const w = Sg.offen > 0 ? 0 : Sg.w;
      const a = winkel(w), r = R * (R_SCHEIBE + 0.04);
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      g.globalAlpha = 0.85 * o.blass;
      g.fillStyle = o.farbe;
      g.beginPath();
      g.arc(x, y, Math.max(2.5 * dpr, R * 0.028), 0, TAU);
      g.fill();
      g.globalAlpha = 1;
      zeigen.push({ ...o, sx: (cx + Math.cos(a) * r * 1.16) / dpr, sy: (cy + Math.sin(a) * r * 1.16) / dpr });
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
    const S = state.S;
    const alarm = Boolean(state.endet);
    const puls = 0.5 + 0.5 * Math.sin(state.zeit * 14);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(B.hinten, 0, 0);
    zeichneLaser(alarm, puls);
    const k = kern.offenAnteil(S);
    const auf = tuerWinkel(k);
    if (auf > 0) {
      g.drawImage(B.innen, view.cx - B.innen.width / 2, view.cy - B.innen.height / 2);
      zeichneGlitzern(auf);
    } else zeichneRiegel(k);
    zeichneTuer(B, auf);
    if (auf <= 0) {
      schildZeichnen();
      zeichneKerben(alarm);
      zeichneBlitze();
      const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !alarm && S.offen === 0;
      zeichneZeiger(S.offen > 0 ? 0 : S.w, S.dir, laeuft, alarm);
    }
    zeichneGeister();
    zeichneTeile();
    zeichneStaub();
    if (alarm) zeichneAlarm(puls);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf: Derselbe Zeiger läuft Schritt für Schritt neu,
  // und jeder Tipp fällt in den Schritt, in dem er damals kam.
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
  // Tipp mehr, und fiel der letzte in diesen Schritt, wird hier getippt.
  function nachspielen(S, lauf, bis, jeSchritt, max = 2000) {
    const probe = K.TAKT_MS * K.EIN;
    let n = 0;
    while (!S.aus && S.ms + K.TAKT_MS <= bis + 1e-6 && n < max) {
      if (S.tick > 0 && S.tick % K.EIN === 0) {
        const c = Math.round(lauf.ort(S.ms)?.c) || 0;
        // Damals war hier Schluss.
        if (c && kern.GRUND[c]) { kern.ende(S, kern.GRUND[c]); jeSchritt(S); break; }
      }
      const o = lauf.ort(probe * (Math.floor(S.tick / K.EIN) + 1));
      if (o && Math.round(o.a) > S.tipps && Math.round(o.b) === S.tick + 1) {
        kern.tippen(S);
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
  // Die Runde beginnt mit dem ersten Tipp – oder im Live-Modus zum
  // gemeinsamen Start. Der erste Tipp startet nur, er zählt nicht.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    state.tippQ = [];
    shell.setPhase("play");
    aufzeichnen();
    gegner?.los();
    kulisseAn();
    ton("tresor.los", { laut: 0.6 }, 0);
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
    state.tippQ = [];
    state.ziel = { a: 0, b: 0, c: 0 };
    state.funken = [];
    state.blitze = [];
    state.ringe = [];
    state.muenzen = [];
    state.riegelZeit = -9;
    state.offenK = 0;
    state.ruck = 0;
    state.neuling = !(Number(store.read()?.runs) >= 3);
    geisterLaeufe = new WeakMap();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt trs-prompt", "Tippe, sobald der Zeiger in der leuchtenden Kerbe steht – er kehrt um, und die nächste leuchtet. Wer daneben tippt oder die Kerbe vorbeilässt, löst den Alarm aus.");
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
    daneben: "Daneben getippt – Alarm",
    vorbei: "Kerbe verpasst – Alarm",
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
    state.tippQ = [];
    const S = state.S;
    const punkte = S.punkte;
    state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Unter der Zahl, wie sie zustande kam: die Kerben und die Tresore.
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${S.kerben} ${S.kerben === 1 ? "Kerbe" : "Kerben"}`, punkte: S.kerben },
        { was: `${S.tresore} ${S.tresore === 1 ? "Tresor" : "Tresore"} offen`, mal: `× ${K.BONUS}`, punkte: S.tresore * K.BONUS },
      ],
      detail: [GRUND_TEXT[state.grund] || "", `${Math.round(state.dauer || S.ms / 1000)} Sekunden`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Tresor",
    area: "geschwindigkeit",
    accent: "#D9A441",
    accentDark: "#8a6420",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "safeCrack", fassung: "r2", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "safeCrack", host, art: "tempo", fassung: "r2", zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Tippen: irgendwo auf die Bühne, nur nicht auf einen Knopf.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input, select, textarea, .cm-overlay")) return;
    if (event.button !== undefined && event.button > 0) return;
    druecken(event.timeStamp);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== " " && event.code !== "Space") return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (event.repeat) return;
    druecken(event.timeStamp);
  });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Kerben als Text: die ersten n – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const S = state.S;
    const teile = [];
    for (let tr = 1; teile.length < n; tr += 1) {
      kern.plan(S.saat, tr).forEach((p) => teile.push(`${tr}:${p.art || "-"}:${p.t.toFixed(4)}:${p.seite}`));
    }
    return teile.slice(0, n).join(" ");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappTresor = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, druecken,
    // Wo ein Punkt der Spur gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (w) => {
      const r = view.R * (R_SPUR0 + R_SPUR1) / 2, a = winkel(w);
      return { x: (view.cx + Math.cos(a) * r) / view.dpr, y: (view.cy + Math.sin(a) * r) / view.dpr };
    },
    // Der eingebaute Pilot tippt (true, oder { ziel }) oder die Hand (false).
    autopilot(an) {
      state.autopilot = an ? (typeof an === "object" ? an : {}) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
