  const kern = kernBauen();
  const { K } = kern;

  /*
   * Der eingebaute Pilot (Vorführung, Prüfskripte): Er schaut fünf Sprünge
   * voraus über Felder, die niemand bedroht – ziehende Figuren an beiden Enden
   * ihrer Bahn –, bleibt gern nah am gebauten Weg und nimmt mit, was
   * daneben steht.
   */
  function pilotBauen(kern) {
    const { SPRUENGE, WERT } = kern;
    function wahl(S, tiefe = 5) {
      const p = kern.absprung(S);
      const gut = new Map();
      const zieher = [];
      for (let i = S.ab; i < S.W.figuren.length; i += 1) {
        const f = S.W.figuren[i];
        if (f.r0 > p.r + 22) break;
        if (f.zieht && !f.weg) zieher.push(f);
      }
      const trifft = (f, x, y, c, r) => {
        const dc = c - x, dr = r - y, m = Math.max(Math.abs(dc), Math.abs(dr));
        if (!m || m > K.REICH) return false;
        const gerade = dc === 0 || dr === 0, schraeg = Math.abs(dc) === Math.abs(dr);
        if (!((gerade && f.art !== "l") || (schraeg && f.art !== "t"))) return false;
        // Löcher und Säulen verstellen die Linie immer.
        for (let i = 1; i < m; i += 1) if (kern.da(S, x + Math.sign(dc) * i, y + Math.sign(dr) * i) !== kern.FELD) return false;
        return true;
      };
      const taugt = (c, r) => {
        const id = r * 8 + c;
        if (!gut.has(id)) {
          let w = kern.sicher(S, c, r) ? 1 : 0;
          if (w && !S.W.reihen.get(r).weg[c]) for (const f of zieher) if (f !== kern.figurBei(S, c, r) && (trifft(f, f.c0, f.r0, c, r) || trifft(f, f.c1, f.r1, c, r))) { w = 0; break; }
          gut.set(id, w);
        }
        return gut.get(id);
      };
      // Von welchen Feldern es zurück auf den Weg geht, und in wie vielen
      // Sprüngen – von den Feldern des Wegs her gerechnet.
      const heim = new Map();
      const offen = [];
      for (let r = Math.ceil(S.kante) + 1; r < p.r + 16; r += 1) for (let c = 0; c < kern.N; c += 1) if (S.W.reihen.get(r)?.weg[c]) { heim.set(r * 8 + c, 0); offen.push(c, r); }
      for (let i = 0; i < offen.length; i += 2) {
        const d = heim.get(offen[i + 1] * 8 + offen[i]);
        for (const [dc, dr] of SPRUENGE) {
          const c = offen[i] - dc, r = offen[i + 1] - dr;
          if (r < S.kante + 1 || r > p.r + 16 || heim.has(r * 8 + c) || !taugt(c, r)) continue;
          heim.set(r * 8 + c, d + 1);
          offen.push(c, r);
        }
      }
      const amWeg = (c, r) => { const d = heim.get(r * 8 + c); return d === undefined ? -5 : 0.9 - 0.5 * d; };
      const wert = (c, r, t) => {
        let best = -4;
        for (let k = 0; k < 6; k += 1) {
          const x = c + SPRUENGE[k][0], y = r + SPRUENGE[k][1];
          if (y < S.kante + 2 || !taugt(x, y)) continue;
          const f = kern.figurBei(S, x, y);
          let w = SPRUENGE[k][1] + (f ? WERT[f.art] * 0.5 : 0) + amWeg(x, y);
          if (t > 1) w += 0.9 * wert(x, y, t - 1);
          if (w > best) best = w;
        }
        return best;
      };
      let bk = -1, bw = -1e9;
      for (let k = 0; k < 8; k += 1) {
        const x = p.c + SPRUENGE[k][0], y = p.r + SPRUENGE[k][1];
        if (kern.da(S, x, y) !== kern.FELD || !taugt(x, y)) continue;
        const f = kern.figurBei(S, x, y);
        const w = SPRUENGE[k][1] + (f ? WERT[f.art] * 0.5 : 0) + 0.9 * wert(x, y, tiefe - 1) + amWeg(x, y) - (y < S.kante + 1.5 ? 6 : 0);
        if (w > bw) { bw = w; bk = k; }
      }
      return bk;
    }
    // denk: so lange (ms) überlegt er zwischen zwei Tipps.
    const pilotNeu = ({ denk = 330 } = {}) => ({ denk, naechst: 500 });
    function pilotTipp(P, S) {
      if (S.ms < P.naechst || S.schlange.length) return -1;
      const k = wahl(S);
      P.naechst = S.ms + (k < 0 ? 66 : P.denk);
      return k;
    }
    return { wahl, pilotNeu, pilotTipp };
  }
  const pilot = pilotBauen(kern);

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;
  // Eine feste Zahl zwischen 0 und 1 zu einer Zahl – nur fürs Bild.
  const hash01 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  const TOP_COUNT = 5;
  const TOD_MS = 1150;            // so lange sieht man das Ende, bevor die Tafel kommt
  const TREFFER = 0.24;           // so lange (s) braucht die Figur, die ihn schlägt
  const PROBE = K.TAKT_MS * K.EIN; // alle 33 ms eine Probe
  const ENDE = 64;                // in c: Hier war Schluss
  // Die Ansagen: Was neu kommt, steht kurz oben – für Neue mit der Regel dazu.
  const ANSAGEN = {
    1: ["Bauern: +1", "Bauern schlagen schräg nach vorn. Spring auf sie drauf: +1"],
    2: ["Läufer: +3", "Der Läufer trifft schräg, so weit frei ist"],
    3: ["Turm: +5", "Der Turm trifft gerade, so weit frei ist"],
    5: ["Das Tor – dahinter glüht es schwächer", "Das Tor – dahinter glühen die bedrohten Felder nur noch schwach"],
    6: ["Springer: +3", "Feindliche Springer treffen wie du"],
    7: ["Lücken im Brett", "Lücken im Brett – sie verstellen auch die Linien"],
    8: ["Dame: +9", "Die Dame trifft gerade und schräg"],
    9: ["König: +20", "Schlag den König: +20, und sein Heer zerfällt"],
    10: ["Säulen", "Säulen verstellen die Linien – auch dir den Platz"],
    11: ["Ab hier ohne Hilfe", "Ab hier ohne Hilfe: Lies die Linien selbst"],
    12: ["Ziehende Figuren", "Sie zieht hin und her – die Pfeile am Boden füllen sich"],
  };
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.roesselsprung", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",              // woran es endete
    nachzug: false,         // … weil eine Figur zog, während er stand
    endet: 0,               // die Bildzeit, zu der es endete
    dauer: 0,               // die Spielzeit (ms), zu der es endete
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    halt: 0,                // so lange (s) steht die Zeit noch still (ein Treffer)
    wartend: [],            // Tipps, die der nächste Schritt nimmt
    tipp: 0,                // der Tipp der laufenden drei Schritte (Aufzeichnung)
    probe: { a: 300, b: 0, c: 0 },
    taste: 0,               // der erste Pfeil: 1 hoch, 2 rechts, 3 runter, 4 links
    // Fürs Bild:
    landung: -9, aufDauer: 1, aufBis: 0, bereitAb: 0, treffer: TREFFER,
    linie: null, truemmer: [], tore: [], torBis: -1, blitz: 0, blitzNr: -1, stoss: 0, dt: 0.016,
    wellen: [], welle: new Float32Array(12), wellenfarbe: new Float32Array(9), tritt: new Float32Array(8),
    tritte: [{ x: 0, z: 0, t0: -9, m: 0 }, { x: 0, z: 0, t0: -9, m: 0 }],
    schubX: 0, schubZ: 0, steigt: -9,
    angesagt: new Set(),
    neuling: true,
    beruehrung: false,      // Finger (true) oder Maus – für den Satz vor dem Start
    ersterLauf: true,
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
    autopilotArt: {},
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let bild = null;          // das Bild: WebGL 2 (bildGl) oder 2D (bildZweid)
  let hud = null;
  let hudG = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klWind = null;
  let klRegen = null;
  let klGrollen = null;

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
    klang()?.ton?.(`roesselsprung.${id}`, o);
  }
  // Der Wind über den Wolken, der Regen im Gewitter, das Grollen der Kante.
  function kulisseAn() {
    kulisseAus();
    klWind = klang()?.kulisse?.("roesselsprung.wind", { laut: 0 }) || null;
    klRegen = klang()?.kulisse?.("roesselsprung.regen", { laut: 0 }) || null;
    klGrollen = klang()?.kulisse?.("roesselsprung.grollen", { laut: 0 }) || null;
  }
  function kulisseAus() {
    klWind?.stop();
    klRegen?.stop();
    klGrollen?.stop();
    klWind = null;
    klRegen = null;
    klGrollen = null;
  }
  function klangTakt() {
    if (!klWind && !klRegen && !klGrollen) return;
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    klWind?.setze?.(clamp(0.25 + kern.tempo(S.hoch) / 8, 0, 1));
    klWind?.laut?.(laeuft ? 0.3 : 0.12);
    klRegen?.laut?.(laeuft ? jetzt.regen * 0.4 : 0);
    // Je näher die Kante, desto lauter grollt es.
    const nah = laeuft ? clamp(1 - (S.r - S.kante) / 3.2, 0, 1) : 0;
    klGrollen?.setze?.(nah);
    klGrollen?.laut?.(nah * 0.7);
  }

