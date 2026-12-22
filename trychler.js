/*
 * trychler.js – Trychler.
 * ---------------------------------------------------------------------------
 * Altjahrswoche im Haslital: Der Trychler zieht mit der schweren Glocke durch
 * die Nacht und vertreibt die Geister. Das Bild ist ein Holzschnitt, der lebt:
 * Der Schnee besteht aus gestochenen Linien, die im Licht dünner und im
 * Dunkeln dicker werden – und jeder Schlag der Glocke fährt als Welle durch
 * sie hindurch, reisst den Nebel auf und trägt den Zug an den nächsten Ort.
 *
 * Eine Regel: Der Finger führt den Trychler, die Glocke schwingt am Riemen
 * hinterher. Nur eine schnelle Glocke vertreibt Geister (K.SCHNELL – dann
 * glüht sie und schlägt an). Der n-te Geist im selben Schwung zählt n Punkte,
 * jeder nimmt ihr etwas Schwung (K.BREMSE). Berührt ein Geist den Trychler,
 * ist die Runde vorbei.
 *
 * Die Glocke: Arm und Riemen federn (K.ARM), der Riemen hält sie bei K.L0 und
 * lenkt ihren Schwung in den Bogen um (K.UMLENK), und jeder Ruck des Trychlers
 * gibt ihr einen Gegenschwung mit (K.WURF) – darum reisst ein kurzer Gegenruck
 * sie kräftig herum. Was zählt, ist ihr Tempo über den Boden UND gegen den
 * Trychler: Hinterherziehen reicht nicht. Wer immer in dieselbe Richtung
 * dreht, dem wickelt sich der Riemen um den Leib (K.FREI, K.JE_WICKEL): Er
 * wird kürzer, und ganz aufgewickelt steckt man K.WIRR_MS lang fest.
 *
 * Die Geister (K.ARTEN) kommen von den Rändern, jede Art zuerst allein:
 *   irr     Irrlichter, langsam, in Reihen und Ketten – laden zum Schwung ein
 *   maske   lauert ausser Reichweite, weicht der Glocke aus und stösst zu,
 *           sobald die Glocke auf der falschen Seite ist
 *   geiss   die Schnabelgeiss: bleibt stehen, zielt (Linie im Schnee), schiesst
 *           vor und ist dann ausser Atem
 *   hetz    ein Rudel Nachthunde von einer Seite
 *   bozen   gross, wirft die Glocke zurück: voller Schwung oder zwei Treffer,
 *           zählt dreifach
 * Dazu die Orte (K.ORTE: Dorfplatz, Waldrand, Schlucht, Kirchplatz um
 * Mitternacht) und Nebel (K.NEBEL), in dem man nur sieht, was nah am Licht ist.
 *
 * Gerechnet wird in festen Schritten von 33 ms auf einem Platz von 100 × 160
 * Einheiten, nur mit Grundrechenarten und Wurzeln. Der Plan der Geister kommt
 * aus der Saat (zufall.js – im Turnier für alle derselbe) und hängt an der
 * Spielzeit. Aufgezeichnet wird je Schritt, wohin der Finger den Trychler
 * führt (geist.js: a, b in Viertel-Einheiten, c = 1 am Schluss); wer einen Lauf
 * anschaut, sieht ihn Schritt für Schritt neu entstehen. Fürs Bild rechnet
 * kern.vorschau von jedem letzten Schritt bis zu diesem Bild weiter, mit dem
 * Finger, wie er jetzt steht: Jede Eingabe wirkt im selben Bild.
 *
 * Gezeichnet wird auf zwei Leinwänden: unten der Holzschnitt (WebGL, ein
 * einziges Programm, siehe SCHNITT_FS), darüber Figuren und Funken (2D). Ohne
 * WebGL – oder wo es zu zäh ist – liegt unten derselbe Holzschnitt als
 * vorgemaltes Bild. Im Querformat liegt die Welt gedreht im Bild, sie bleibt
 * dieselbe.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "trychler") return;

  const host = document.querySelector("#tyl-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall baut nur den Plan der Nacht: welche Geister wann von wo kommen.
  // Schnee, Funken und Bild nehmen Math.random oder feste Saaten.
  const zufall = window.LernappZufall?.fuer?.("bellRinger") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: der Platz, der Trychler, die Glocke am Riemen, die Geister und
  // der Plan der Nacht – ohne Bild und ohne Ton. Gerechnet wird in festen
  // Schritten von 33 ms (je vier Teilschritte für den Riemen), nur mit
  // Grundrechenarten und Wurzeln: dieselbe Saat und derselbe Finger geben auf
  // jedem Gerät dieselbe Runde.
  function kernBauen(Z = {}) {
    const K = {
      TAKT_MS: 33,          // ein Schritt – zugleich eine Probe der Aufzeichnung
      TEILE: 4,             // so viele Teilschritte für Figur und Glocke
      W: 100, H: 160,       // der Platz (Einheiten; hochkant 100 breit)
      RAND: 5,              // so weit vom Rand bleibt der Trychler
      QU: 4,                // das Ziel des Fingers zählt in Viertel-Einheiten
      RF: 2.3,              // Halbmesser des Trychlers für Berührungen
      VMAX: 135,            // so schnell rennt er höchstens (Einheiten je Sekunde)
      ZUG: 24,              // wie straff er dem Finger folgt (1/s)
      FASS: 60,             // wie rasch er sein Tempo ändert (1/s)
      // Die Glocke am Riemen
      L0: 17,               // so lang ist der Riemen, wenn der Arm gestreckt ist
      WURF: 0.4,            // so viel von jedem Ruck gibt der Arm der Glocke als Gegenschwung mit
      LRUHE: 3,             // so nah am Leib ruht die Glocke; weiter draussen zieht der Arm
      ARM: 75,              // … mit so viel Kraft (1/s²)
      LMIN: 7,              // aufgewickelt noch so lang
      RB: 4.3,              // so weit um die Glocke trifft sie
      LEIB: 3,              // näher kommt die Glocke dem Leib nicht
      REIB: 2.0,            // so rasch verliert sie Schwung (1/s)
      UMLENK: 0.62,         // so viel vom Schwung nach aussen geht am straffen Riemen in den Bogen
      SCHNELL: 70,          // ab diesem Tempo vertreibt sie
      VOLL: 135,            // ab diesem Tempo ist es voller Schwung (Bozen)
      VDECKEL: 250,
      BREMSE: 0.87,         // so viel Tempo bleibt ihr nach einem Treffer
      // Der Riemen wickelt sich auf (Umdrehungen)
      FREI: 1.2,            // so viele Umdrehungen sind frei
      JE_WICKEL: 5.4,       // je weitere Umdrehung so viel kürzer
      LOESEN: 3,            // andersherum geht es so viel schneller wieder auf
      RUHE_LOS: 1.1,        // ohne Schwung lockert er sich (Umdrehungen je Sekunde)
      WIRR_MS: 1100,        // so lange steckt man fest, wenn er ganz aufgewickelt ist
      WIRR_TEMPO: 0.4,
      // Die Geister
      ANLAUF: 1.3, NAH: 34,  // weiter weg als NAH eilen sie herbei, bis zu so viel schneller
      KOMMT_MS: 900,        // so lange nimmt ein Geist am Rand Gestalt an
      ARTEN: {
        irr: { r: 2.9, v: 12.5, je: 0.12, zug: 2.6 },
        hetz: { r: 2.4, v: 21, je: 0.15, zug: 1.9 },
        maske: { r: 3.2, v: 25, je: 0.12, zug: 4.5 },
        geiss: { r: 3.0, v: 22, je: 0.12, zug: 3.5 },
        bozen: { r: 6.2, v: 9, je: 0.07, zug: 1.6 },
      },
      TREFF: 0.78,          // so viel seines Halbmessers zählt beim Berühren
      GEISTER_MAX: 46,
      // Die Wellen ab Sekunde 60: alle DICHT ms eine, je Sekunde DICHT_JE ms früher
      DICHT: 5000, DICHT_JE: 27, DICHT_MIN: 1500,
      // Die Maske: lauert ausser Reichweite, weicht aus, stösst in die Lücke
      M_WEIT: 28, M_FLUCHT: 58, M_WARTE: 1500, M_ZUCKT: 380, M_STOSS: 62, M_STOSS_MS: 720,
      // Die Schnabelgeiss: zielt, schiesst vor, ist dann ausser Atem
      G_WEIT: 38, G_ZIEL: 1150, G_ZIEL0: 1450, G_FEST: 0.7, G_STOSS: 118, G_STOSS_MS: 560, G_MUEDE: 1250,
      // Der Bozen
      B_WANKT: 620, B_WURF: 10,
      // Die Nacht: wo der Zug wann ist (ms), und wann Nebel liegt
      ORTE: [0, 27000, 57000, 90000],
      NEBEL: [[60000, 78000], [104000, 118000]],
      MITTERNACHT: 90000,
      ...Z,
    };
    const PI = 3.141592653589793;
    const TAU = 6.283185307179586;
    const H = K.TAKT_MS / 1000;
    const h = H / K.TEILE;
    const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

    // Der Winkel eines Vektors als Reihe – Math.atan2 rechnet nicht jeder
    // Browser aufs letzte Bit gleich.
    function winkel(y, x) {
      const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y;
      if (ax === 0 && ay === 0) return 0;
      const z = ax >= ay ? ay / ax : ax / ay;
      const q = z * z;
      let w = z * (0.99998660 + q * (-0.33262347 + q * (0.19354346 + q * (-0.11643287 + q * (0.05265332 - q * 0.01172120)))));
      if (ay > ax) w = PI / 2 - w;
      if (x < 0) w = PI - w;
      return y < 0 ? -w : w;
    }
    // Eine weiche Welle ohne Sinus: Periode 1, Werte −1 bis 1.
    function welle(u) {
      const f = u - Math.floor(u);
      const d = f < 0.5 ? f * 4 - 1 : 3 - f * 4;
      return d * (1.5 - 0.5 * d * d);
    }

    // -------------------------------------------------------------------------
    // Der Plan der Nacht: wann welche Geister von wo kommen. Er hängt nur an
    // der Saat und der Spielzeit, nie daran, wie jemand spielt.
    // -------------------------------------------------------------------------
    // Eine Seite des Platzes: 0 oben, 1 rechts, 2 unten, 3 links; u läuft 0–1.
    function randOrt(seite, u) {
      if (seite === 0) return { x: K.W * u, y: -1, nx: 0, ny: 1 };
      if (seite === 2) return { x: K.W * u, y: K.H + 1, nx: 0, ny: -1 };
      if (seite === 1) return { x: K.W + 1, y: K.H * u, nx: -1, ny: 0 };
      return { x: -1, y: K.H * u, nx: 1, ny: 0 };
    }

    function neuerPlan(zahl) {
      const P = { zahl, liste: [], bis: 0, n: 0, seite: Math.floor(zahl() * 4) % 4, i: 0 };
      const T = Math.floor;
      const wahl = (n) => T(zahl() * n) % n;
      // Die nächste Seite: nie zweimal dieselbe.
      const seite = () => { P.seite = (P.seite + 1 + wahl(3)) % 4; return P.seite; };
      const gegen = (s) => (s + 2) % 4;
      const lang = (s) => (s % 2 === 0 ? K.W : K.H);
      function setze(t, art, s, u, dazu = 0) {
        const o = randOrt(s, clamp(u, 0.06, 0.94));
        P.liste.push({ t: Math.round(t), art, x: o.x, y: o.y, nx: o.nx, ny: o.ny, w: zahl(), dazu });
      }
      // Nebeneinander: eine Reihe, die zu einem weiten Schwung einlädt.
      const reihe = (t, art, n, s, eng = 7.5) => {
        const u0 = 0.3 + zahl() * 0.4;
        for (let i = 0; i < n; i += 1) setze(t, art, s, u0 + ((i - (n - 1) / 2) * eng) / lang(s));
      };
      // Hintereinander: eine Kette von einem Ort.
      const kette = (t, art, n, s, abstand = 480) => {
        const u0 = 0.22 + zahl() * 0.56;
        for (let i = 0; i < n; i += 1) setze(t + i * abstand, art, s, u0);
      };
      const zange = (t, art, n) => { const s = seite(); reihe(t, art, n, s); reihe(t, art, n, gegen(s)); };
      const einzeln = (t, art, dazu = 0) => setze(t, art, seite(), 0.25 + zahl() * 0.5, dazu);

      // Der feste Anfang: jede Art zuerst allein, an fester Stelle.
      setze(500, "irr", 0, 0.5);
      reihe(4300, "irr", 2, 1 + 2 * wahl(2));
      reihe(8300, "irr", 3, seite());
      kette(12200, "irr", 3, seite());
      einzeln(16000, "maske", 1);
      reihe(20200, "irr", 3, seite());
      einzeln(20800, "maske");
      // Ort 2, der Waldrand
      einzeln(28200, "geiss", 1);
      reihe(33200, "irr", 4, seite());
      einzeln(34000, "geiss");
      reihe(38600, "hetz", 5, seite(), 8.5);
      einzeln(43000, "maske");
      einzeln(43300, "maske");
      einzeln(47600, "bozen", 1);
      kette(51200, "irr", 4, seite(), 420);
      einzeln(53000, "geiss");
      // Ort 3, die Schlucht – es zieht Nebel auf
      zange(58600, "irr", 3);
      P.bis = 63200;

      // Danach Wellen aus dem Topf, immer dichter.
      const weiter = () => {
        const t = P.bis;
        const s = t / 1000;
        P.n += 1;
        const mehr = T((s - 60) / 26);           // alle 26 s einer mehr
        const spaet = s > 90;
        const w = zahl();
        if (P.n % 5 === 0) {
          einzeln(t, "bozen");
          if (spaet) reihe(t + 700, "irr", 3 + mehr, seite());
          if (s > 130) einzeln(t + 900, "bozen");
        } else if (w < 0.2) {
          zange(t, "irr", 3 + T(mehr / 2));
          if (spaet) einzeln(t + 600, "maske");
        } else if (w < 0.4) {
          reihe(t, "hetz", 7 + mehr, seite(), 8);
          if (spaet) reihe(t + 1300, "hetz", 5 + mehr, seite(), 8);
        } else if (w < 0.6) {
          for (let i = 0; i < 2 + T((mehr + 1) / 2); i += 1) einzeln(t + i * 260, "maske");
          reihe(t + 400, "irr", 2 + mehr, seite());
        } else if (w < 0.8) {
          for (let i = 0; i < 2 + T(mehr / 2); i += 1) einzeln(t + i * 420, "geiss");
          reihe(t + 300, "irr", 2 + mehr, seite());
        } else {
          kette(t, "irr", 4 + mehr, seite(), 380);
          einzeln(t + 500, spaet ? "geiss" : "maske");
          if (spaet) einzeln(t + 800, "maske");
        }
        P.bis += Math.max(K.DICHT_MIN, K.DICHT - (s - 60) * K.DICHT_JE);
      };
      // Der Plan reicht immer bis zur Zeit ms.
      P.reicheBis = (ms) => {
        let neu = false;
        while (P.bis < ms) { weiter(); neu = true; }
        if (neu || !P.sortiert) { P.liste.sort((a, b) => a.t - b.t); P.sortiert = true; }
      };
      P.reicheBis(64000);
      return P;
    }

    // -------------------------------------------------------------------------
    // Ein Lauf
    // -------------------------------------------------------------------------
    function neuerLauf(plan) {
      return {
        plan, pi: 0, ms: 0, tick: 0, aus: false, grund: "", wer: null,
        // Der Trychler und sein Ziel (vor diesem Schritt, in Einheiten)
        x: K.W / 2, y: K.H * 0.6, vx: 0, vy: 0, zx: K.W / 2, zy: K.H * 0.6,
        // Die Glocke
        bx: K.W / 2 + 6, by: K.H * 0.6 + 4, bvx: 0, bvy: 0, straff: 0,
        wickel: 0,            // wie weit der Riemen aufgewickelt ist (rad, mit Vorzeichen)
        wirr: 0,              // noch so lange steckt er fest (ms)
        // Der Schwung
        laeuft: false, n: 0, sinn: 0, bogen: 0, zurueck: 0,
        F: [], id: 0, starr: 0,
        punkte: 0, vertrieben: 0, bozen: 0, bonus: 0, best: 0,
        ereignis: [],
      };
    }

    const eingabe = (x, y) => ({
      a: Math.round(clamp(x, K.RAND, K.W - K.RAND) * K.QU),
      b: Math.round(clamp(y, K.RAND, K.H - K.RAND) * K.QU),
    });

    // Wie lang der Riemen gerade ist.
    function laenge(S) {
      const w = (S.wickel < 0 ? -S.wickel : S.wickel) / TAU - K.FREI;
      return w <= 0 ? K.L0 : Math.max(K.LMIN, K.L0 - w * K.JE_WICKEL);
    }
    const VOLL_WICKEL = (K.FREI + (K.L0 - K.LMIN) / K.JE_WICKEL) * TAU;

    // Das Tempo, das zählt: Die Glocke muss sich über den Boden UND gegen den
    // Trychler bewegen – hinterherziehen reicht nicht, liegen lassen auch nicht.
    function tempo(S) {
      const a = S.bvx * S.bvx + S.bvy * S.bvy;
      const dx = S.bvx - S.vx, dy = S.bvy - S.vy;
      const b = dx * dx + dy * dy;
      return Math.sqrt(a < b ? a : b);
    }

    // Ein Teilschritt von dt Sekunden für Figur und Glocke, das Ziel bei (zx, zy).
    // Gibt zurück, um welchen Winkel die Glocke um den Leib ging.
    function bewege(S, zx, zy, dt) {
      const kv = S.wirr > 0 ? K.WIRR_TEMPO : 1;
      let wx = (zx - S.x) * K.ZUG, wy = (zy - S.y) * K.ZUG;
      const w = Math.sqrt(wx * wx + wy * wy), vm = K.VMAX * kv;
      if (w > vm) { wx *= vm / w; wy *= vm / w; }
      const f = Math.min(1, dt * K.FASS);
      const ax = (wx - S.vx) * f, ay = (wy - S.vy) * f;
      S.vx += ax;
      S.vy += ay;
      const dx0 = S.bx - S.x, dy0 = S.by - S.y;
      S.x += S.vx * dt;
      S.y += S.vy * dt;
      if (S.wirr > 0) {
        // Verwickelt: Die Glocke hängt am Leib und dreht mit ihm zurück.
        const s = S.wickel < 0 ? 1 : -1;
        const l = Math.sqrt(dx0 * dx0 + dy0 * dy0) || 1;
        const c = 9 * dt * s;
        let nx = dx0 / l - (dy0 / l) * c, ny = dy0 / l + (dx0 / l) * c;
        const m = Math.sqrt(nx * nx + ny * ny) || 1;
        nx /= m; ny /= m;
        const r = l + (5.2 - l) * Math.min(1, dt * 12);
        S.bx = S.x + nx * r; S.by = S.y + ny * r;
        S.bvx = S.vx; S.bvy = S.vy;
        S.straff = 1;
        return 0;
      }
      // Die Glocke fliegt, bremst, und der Riemen hält sie.
      const br = Math.max(0, 1 - K.REIB * dt);
      S.bvx = S.bvx * br - ax * K.WURF; S.bvy = S.bvy * br - ay * K.WURF;
      // Arm und Riemen federn: Was weiter weg ist als LRUHE, wird herangerissen –
      // darum genügt ein kurzer Ruck, und die Glocke fliegt.
      const l0 = Math.sqrt(dx0 * dx0 + dy0 * dy0);
      if (l0 > K.LRUHE) {
        const z = (K.ARM * (l0 - K.LRUHE) * dt) / l0;
        S.bvx -= dx0 * z; S.bvy -= dy0 * z;
      }
      S.bx += S.bvx * dt;
      S.by += S.bvy * dt;
      let dx = S.bx - S.x, dy = S.by - S.y;
      let r = Math.sqrt(dx * dx + dy * dy);
      if (r < K.LEIB) {
        if (r < 1e-6) { dx = 0; dy = 1; r = 1; }
        S.bx = S.x + (dx / r) * K.LEIB; S.by = S.y + (dy / r) * K.LEIB;
        dx = S.bx - S.x; dy = S.by - S.y; r = K.LEIB;
      }
      const L = laenge(S);
      S.straff = r / L;
      if (r > L) {
        const nx = dx / r, ny = dy / r;
        S.bx = S.x + nx * L; S.by = S.y + ny * L;
        const rel = (S.bvx - S.vx) * nx + (S.bvy - S.vy) * ny;
        if (rel > 0) {
          const aus = S.bvx * nx + S.bvy * ny;      // was sie selbst nach aussen fliegt
          S.bvx -= nx * rel; S.bvy -= ny * rel;
          if (aus > 0) {
            // Der straffe Riemen lenkt sie in den Bogen um.
            const e = (aus < rel ? aus : rel) * K.UMLENK;
            const tx = -ny, ty = nx;
            const q = S.bvx * tx + S.bvy * ty;
            const qv = (S.bvx - S.vx) * tx + (S.bvy - S.vy) * ty;
            const sinn = qv > 0 || (qv === 0 && S.sinn >= 0) ? 1 : -1;
            const neu = Math.sqrt(q * q + e * e);
            S.bvx += tx * (sinn * neu - q); S.bvy += ty * (sinn * neu - q);
          }
        }
        dx = S.bx - S.x; dy = S.by - S.y;
      }
      const v2 = S.bvx * S.bvx + S.bvy * S.bvy;
      if (v2 > K.VDECKEL * K.VDECKEL) { const k = K.VDECKEL / Math.sqrt(v2); S.bvx *= k; S.bvy *= k; }
      return winkel(dx0 * dy - dy0 * dx, dx0 * dx + dy0 * dy);
    }

    // Der Riemen wickelt sich auf und ab.
    function wickle(S, dw, v, dt) {
      if (S.wirr > 0) return;
      if (S.wickel === 0 || (dw > 0) === (S.wickel > 0)) S.wickel += dw;
      else {
        const neu = S.wickel + dw * K.LOESEN;
        S.wickel = (neu > 0) === (S.wickel > 0) ? neu : dw * 0.5;
      }
      if (v < K.SCHNELL * 0.6) {
        const ab = K.RUHE_LOS * TAU * dt;
        S.wickel = S.wickel > ab ? S.wickel - ab : S.wickel < -ab ? S.wickel + ab : 0;
      }
      if (S.wickel > VOLL_WICKEL || S.wickel < -VOLL_WICKEL) {
        S.wirr = K.WIRR_MS;
        S.laeuft = false; S.n = 0;
        S.ereignis.push({ art: "wirr", x: S.x, y: S.y });
      }
    }

    // Ein Schwung: vom Tempo über SCHNELL, bis sie wieder langsam ist, die
    // Richtung wechselt oder ganz herum ist.
    function schwung(S, dw, v) {
      if (!S.laeuft) {
        if (v >= K.SCHNELL && S.wirr <= 0) {
          S.laeuft = true; S.n = 0; S.bogen = 0; S.zurueck = 0; S.sinn = dw >= 0 ? 1 : -1;
          S.ereignis.push({ art: "schwung", v, x: S.bx, y: S.by });
        }
        return;
      }
      if (v < K.SCHNELL * 0.82) { S.laeuft = false; S.n = 0; return; }
      const mit = dw * S.sinn;
      if (mit >= 0) { S.bogen += mit; S.zurueck = Math.max(0, S.zurueck - mit); } else S.zurueck -= mit;
      if (S.zurueck > 0.7 || S.bogen > TAU) {
        if (S.zurueck > 0.7) S.sinn = -S.sinn;
        S.n = 0; S.bogen = 0; S.zurueck = 0;
        S.ereignis.push({ art: "schwung", v, x: S.bx, y: S.by });
      }
    }

    // Der Geist ist vertrieben – der wievielte in diesem Schwung?
    function vertreibe(S, F) {
      S.n += 1;
      const p = F.art === "bozen" ? S.n * 3 : S.n;
      S.punkte += p;
      S.vertrieben += 1;
      if (F.art === "bozen") S.bozen += 1;
      S.bonus += p - (F.art === "bozen" ? 3 : 1);
      if (S.n > S.best) S.best = S.n;
      F.weg = true;
      S.ereignis.push({ art: "weg", id: F.id, typ: F.art, x: F.x, y: F.y, n: S.n, p, vx: S.bvx, vy: S.bvy });
    }

    function treffer(S, F, v) {
      if (F.art === "bozen") {
        if (F.wankt > 0) return;
        const voll = v >= K.VOLL;
        F.leben -= voll ? 2 : 1;
        // Er wirft die Glocke zurück.
        const dx = S.bx - F.x, dy = S.by - F.y, r = Math.sqrt(dx * dx + dy * dy) || 1;
        const nx = dx / r, ny = dy / r;
        const an = S.bvx * nx + S.bvy * ny;
        if (F.leben <= 0) { vertreibe(S, F); S.bvx *= 0.7; S.bvy *= 0.7; S.starr = 2; return; }
        if (an < 0) { S.bvx -= nx * an * 1.75; S.bvy -= ny * an * 1.75; }
        F.wankt = K.B_WANKT;
        F.vx = -nx * K.B_WURF * 3; F.vy = -ny * K.B_WURF * 3;
        S.starr = 1;
        S.ereignis.push({ art: "prall", id: F.id, x: F.x + nx * F.r, y: F.y + ny * F.r, vx: S.bvx, vy: S.bvy });
        return;
      }
      vertreibe(S, F);
      S.bvx *= K.BREMSE; S.bvy *= K.BREMSE;
    }

    function setzeGeist(S, p) {
      if (S.F.length >= K.GEISTER_MAX) return;
      const A = K.ARTEN[p.art];
      S.id += 1;
      S.F.push({
        id: S.id, art: p.art, x: p.x, y: p.y, vx: p.nx * 3, vy: p.ny * 3, nx: p.nx, ny: p.ny,
        r: A.r, w: p.w, neu: p.dazu, z: "kommt", t: 0, warte: 0, zx: 0, zy: 0, leben: p.art === "bozen" ? 2 : 1, wankt: 0, weg: false,
        dreh: p.w < 0.5 ? -1 : 1,
      });
      S.ereignis.push({ art: "kommt", typ: p.art, x: p.x, y: p.y, neu: p.dazu, id: S.id });
    }

    // Wohin ein Geist im nächsten Schritt will – entscheidet am Ende jedes Schritts.
    function denke(S, F, v) {
      const A = K.ARTEN[F.art];
      const s = S.ms / 1000;
      const eile = S.ms >= K.MITTERNACHT ? 1.12 : 1;
      const V = (A.v + A.je * s) * eile;
      F.t += K.TAKT_MS;
      if (F.z === "kommt") {
        if (F.t >= K.KOMMT_MS) { F.z = "da"; F.t = 0; F.warte = 0; S.ereignis.push({ art: "da", typ: F.art, id: F.id }); }
        else { F.vx = F.nx * 5; F.vy = F.ny * 5; }
        return;
      }
      const dx = S.x - F.x, dy = S.y - F.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      const ux = dx / d, uy = dy / d;
      let wx, wy, zug = A.zug;
      const Vw = V * (1 + K.ANLAUF * clamp((d - K.NAH) / 30, 0, 1));
      if (F.art === "irr" || F.art === "hetz") {
        const q = welle(s * (F.art === "irr" ? 0.45 : 0.8) + F.w) * (F.art === "irr" ? 0.4 : 0.3);
        wx = (ux - uy * q) * Vw; wy = (uy + ux * q) * Vw;
      } else if (F.art === "bozen") {
        if (F.wankt > 0) {
          F.wankt -= K.TAKT_MS;
          F.vx *= 0.88; F.vy *= 0.88;
          return;
        }
        wx = ux * Vw; wy = uy * Vw;
      } else if (F.art === "maske") {
        if (F.z === "zuckt") {
          wx = -ux * 6; wy = -uy * 6; zug = 9;
          if (F.t >= K.M_ZUCKT) { F.z = "stoss"; F.t = 0; F.zx = ux; F.zy = uy; }
        } else if (F.z === "stoss") {
          // Sie lenkt nur wenig nach.
          const kx = F.zx + ux * 0.06, ky = F.zy + uy * 0.06, l = Math.sqrt(kx * kx + ky * ky) || 1;
          F.zx = kx / l; F.zy = ky / l;
          const vs = (K.M_STOSS + s * 0.22) * eile;
          wx = F.zx * vs; wy = F.zy * vs; zug = 14;
          if (F.t >= K.M_STOSS_MS) { F.z = "da"; F.t = 0; F.warte = 0; }
        } else {
          // Lauern: den Abstand halten, um ihn herum schleichen, der schnellen
          // Glocke ausweichen – und auf die Lücke warten.
          const weit = K.M_WEIT;
          const zu = clamp((d - weit) / 8, -1, 1);
          wx = ux * V * zu - uy * F.dreh * V * 0.45; wy = uy * V * zu + ux * F.dreh * V * 0.45;
          const gx = F.x - S.bx, gy = F.y - S.by, g = Math.sqrt(gx * gx + gy * gy) || 1;
          if (v >= K.SCHNELL * 0.8 && g < 17) { wx = (gx / g) * K.M_FLUCHT; wy = (gy / g) * K.M_FLUCHT; zug = 8; }
          if (d < weit + 7) F.warte += K.TAKT_MS;
          const dahinter = ((S.bx - S.x) * -ux + (S.by - S.y) * -uy) < 2;
          const geduld = (F.neu ? 1.5 : 1) * K.M_WARTE * Math.max(0.45, 1 - s * 0.0045);
          if (F.warte > geduld && d < weit + 7 && (dahinter || v < 40)) { F.z = "zuckt"; F.t = 0; S.ereignis.push({ art: "zuckt", id: F.id, x: F.x, y: F.y }); }
          // Am Rand nicht hinausweichen.
          if (F.x < 3 && wx < 0) wx = 0; if (F.x > K.W - 3 && wx > 0) wx = 0;
          if (F.y < 3 && wy < 0) wy = 0; if (F.y > K.H - 3 && wy > 0) wy = 0;
        }
      } else {
        // Die Schnabelgeiss
        const ziel = (F.neu ? K.G_ZIEL0 : K.G_ZIEL) * Math.max(0.55, 1 - s * 0.0035);
        if (F.z === "zielt") {
          wx = 0; wy = 0; zug = 12;
          if (F.t < ziel * K.G_FEST) { F.zx = ux; F.zy = uy; }
          if (F.t >= ziel) { F.z = "stoss"; F.t = 0; S.ereignis.push({ art: "stoss", id: F.id, x: F.x, y: F.y }); }
        } else if (F.z === "stoss") {
          const vs = (K.G_STOSS + s * 0.25) * eile;
          wx = F.zx * vs; wy = F.zy * vs; zug = 26;
          if (F.t >= K.G_STOSS_MS) { F.z = "muede"; F.t = 0; }
          else if ((F.x < 1 && wx < 0) || (F.x > K.W - 1 && wx > 0) || (F.y < 1 && wy < 0) || (F.y > K.H - 1 && wy > 0)) { F.z = "muede"; F.t = 0; }
        } else if (F.z === "muede") {
          wx = 0; wy = 0; zug = 7;
          if (F.t >= K.G_MUEDE * Math.max(0.5, 1 - s * 0.004)) { F.z = "da"; F.t = 0; }
        } else {
          const zu = clamp((d - K.G_WEIT) / 6, -1, 1);
          wx = ux * V * zu; wy = uy * V * zu;
          if (F.x < 2 && wx < 0) wx = 0; if (F.x > K.W - 2 && wx > 0) wx = 0;
          if (F.y < 2 && wy < 0) wy = 0; if (F.y > K.H - 2 && wy > 0) wy = 0;
          if (F.t > 400 && d < K.G_WEIT + 6) { F.z = "zielt"; F.t = 0; F.zx = ux; F.zy = uy; S.ereignis.push({ art: "zielt", id: F.id, x: F.x, y: F.y, ziel }); }
        }
      }
      const f = Math.min(1, zug * H);
      F.vx += (wx - F.vx) * f;
      F.vy += (wy - F.vy) * f;
    }

    // Geister derselben Welle bleiben nebeneinander: Sie drängen sich sanft weg.
    function abstand(S) {
      const F = S.F;
      for (let i = 0; i < F.length; i += 1) {
        const A = F[i];
        if (A.z === "stoss") continue;
        for (let j = i + 1; j < F.length; j += 1) {
          const B = F[j];
          if (B.z === "stoss") continue;
          const dx = B.x - A.x, dy = B.y - A.y;
          const soll = (A.r + B.r) * 1.12;
          const d2 = dx * dx + dy * dy;
          if (d2 >= soll * soll || d2 === 0) continue;
          const d = Math.sqrt(d2);
          const k = ((soll - d) / d) * 0.16;
          if (A.art !== "bozen") { A.x -= dx * k; A.y -= dy * k; }
          if (B.art !== "bozen") { B.x += dx * k; B.y += dy * k; }
        }
      }
    }

    // Ein Schritt (33 ms). ein: das Ziel des Fingers ({ a, b } in Viertel-Einheiten).
    function schritt(S, ein) {
      S.ereignis = [];
      if (S.aus) return S;
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      const x1 = ein.a / K.QU, y1 = ein.b / K.QU;
      const x0 = S.zx, y0 = S.zy;
      const steht = S.starr > 0;
      if (steht) S.starr -= 1;
      let v = 0;
      for (let j = 1; j <= K.TEILE; j += 1) {
        const u = j / K.TEILE;
        const dw = bewege(S, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, h);
        v = tempo(S);
        wickle(S, dw, v, h);
        schwung(S, dw, v);
        const schnell = v >= K.SCHNELL && S.wirr <= 0;
        for (let i = 0; i < S.F.length; i += 1) {
          const F = S.F[i];
          if (F.weg) continue;
          if (!steht) { F.x += F.vx * h; F.y += F.vy * h; }
          if (F.z === "kommt") continue;
          if (schnell) {
            const gx = F.x - S.bx, gy = F.y - S.by, rr = F.r + K.RB;
            if (gx * gx + gy * gy < rr * rr) { treffer(S, F, tempo(S)); if (F.weg) continue; }
          }
          const fx = F.x - S.x, fy = F.y - S.y, rf = K.RF + F.r * K.TREFF;
          if (fx * fx + fy * fy < rf * rf) {
            S.aus = true; S.grund = F.art; S.wer = F;
            S.ereignis.push({ art: "aus", typ: F.art, x: F.x, y: F.y });
            break;
          }
        }
        if (S.aus) break;
      }
      S.zx = x1; S.zy = y1;
      if (S.wirr > 0) {
        S.wirr -= K.TAKT_MS;
        S.wickel *= 0.93;
        if (S.wirr <= 0) { S.wirr = 0; S.wickel = 0; S.ereignis.push({ art: "frei", x: S.x, y: S.y }); }
      }
      if (S.ereignis.length) S.F = S.F.filter((F) => !F.weg);
      if (S.aus) return S;
      for (const F of S.F) denke(S, F, v);
      abstand(S);
      S.plan.reicheBis(S.ms + 8000);
      const P = S.plan.liste;
      while (S.pi < P.length && P[S.pi].t <= S.ms) { setzeGeist(S, P[S.pi]); S.pi += 1; }
      return S;
    }

    // Für das Bild: Figur und Glocke rest ms nach dem letzten Schritt, mit dem
    // Finger, wie er jetzt gerade steht – so wirkt jede Eingabe im selben Bild.
    const bildS = {};
    function vorschau(S, zx, zy, rest) {
      const B = bildS;
      B.x = S.x; B.y = S.y; B.vx = S.vx; B.vy = S.vy;
      B.bx = S.bx; B.by = S.by; B.bvx = S.bvx; B.bvy = S.bvy;
      B.wickel = S.wickel; B.wirr = S.wirr; B.sinn = S.sinn; B.straff = S.straff;
      if (S.aus) return B;
      let t = clamp(rest / 1000, 0, H);
      const t0 = t;
      let weg = 0;
      while (t > 1e-5) {
        const dt = Math.min(h, t);
        weg += dt;
        const u = t0 > 0 ? weg / t0 : 1;
        bewege(B, S.zx + (zx - S.zx) * u, S.zy + (zy - S.zy) * u, dt);
        t -= dt;
      }
      return B;
    }

    const ortBei = (ms) => { let i = 0; while (i + 1 < K.ORTE.length && ms >= K.ORTE[i + 1]) i += 1; return i; };
    // Wie dicht der Nebel ist (0–1), sanft ein- und ausgeblendet.
    function nebel(ms) {
      let k = 0;
      for (const [a, b] of K.NEBEL) k = Math.max(k, Math.min(clamp((ms - a) / 3000, 0, 1), clamp((b - ms) / 2500, 0, 1)));
      return k;
    }

    return { K, clamp, winkel, welle, neuerPlan, neuerLauf, eingabe, schritt, vorschau, laenge, tempo, bewege, wickle, schwung, ortBei, nebel, VOLL_WICKEL, TAU };
  }
  // --- Kern: Ende ---

  // --- Pilot: Anfang ---
  // Der eingebaute Pilot probiert in Gedanken ein paar Handbewegungen aus
  // (stehen, gehen, Stoss, Stoss und zurück, Bogen) und nimmt die, die ihm am
  // meisten bringt: Geister im selben Schwung, ohne einem zu nahe zu kommen.
  // Mit Verzögerung, kürzerer Sicht, weniger Einfällen und zitternder Hand
  // spielt er wie ein Mensch – für die Prüfung, die Kurve und die Vorführung.
  function pilotBauen(kern) {
    const K = kern.K;
    const h = K.TAKT_MS / 1000;
    const TAU = Math.PI * 2;
    const wuerfel = (saat) => { let a = (saat >>> 0) || 1; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
    const glatt = (u) => { const w = u < 0 ? 0 : u > 1 ? 1 : u; return w * w * (3 - 2 * w); };

    function pilotNeu(o = {}) {
      return {
        sehen: o.sehen ?? 0,          // so viele ms alt ist, was er sieht
        einfaelle: o.einfaelle ?? 26, // so viele Bewegungen probiert er
        weit: o.weit ?? 20,           // so viele Schritte voraus
        streu: o.streu ?? 0,          // die Hand zittert: Winkel (rad) und Länge (Anteil)
        takt: o.takt ?? 5,            // so viele Schritte mindestens zwischen zwei Entschlüssen
        mut: o.mut ?? 1,              // wie viel ihm Punkte gegen Abstand wert sind
        neu: o.neu ?? 0,              // so lange (ms) stutzt er vor einer Art, die er noch nie sah
        patzer: o.patzer ?? 0,        // Anteil der Entschlüsse, die gar nicht passen
        zahl: wuerfel(o.saat ?? 7), film: [], geste: null, seit: 0, gesehen: {}, warte: 0,
      };
    }

    // Eine Geste: Teile [Schritte, dx, dy] nacheinander, vom Ort (x, y) aus.
    function gesteBei(G, i, aus) {
      let x = G.x, y = G.y, t = i;
      for (const T of G.teile) {
        const u = glatt(t / T[0]);
        x += T[1] * u; y += T[2] * u;
        t -= T[0];
        if (t <= 0) break;
      }
      aus.x = x < K.RAND ? K.RAND : x > K.W - K.RAND ? K.W - K.RAND : x;
      aus.y = y < K.RAND ? K.RAND : y > K.H - K.RAND ? K.H - K.RAND : y;
      return aus;
    }

    const P1 = { x: 0, y: 0 }, P2 = { x: 0, y: 0 };
    const B = {};
    const geister = [];
    // Wie gut ist die Geste? Rechnet Figur und Glocke voraus, die Geister
    // geradeaus weiter (zu ihm hin, wie er sie zuletzt sah).
    function probe(S, sicht, G, P) {
      for (const k of ["x", "y", "vx", "vy", "bx", "by", "bvx", "bvy", "wickel", "wirr", "sinn", "straff"]) B[k] = S[k];
      B.laeuft = S.laeuft; B.n = S.n; B.bogen = S.bogen; B.zurueck = S.zurueck; B.ereignis = [];
      const dt = h / 2;
      let wert = 0, naechst = 99, letzt = 0;
      const n = sicht.length;
      for (let i = 0; i < n; i += 1) {
        const F = sicht[i];
        let q = geister[i];
        if (!q) { q = {}; geister[i] = q; }
        q.x = F.x; q.y = F.y; q.vx = F.vx; q.vy = F.vy; q.r = F.r; q.art = F.art; q.z = F.z; q.da = true; q.v = Math.sqrt(F.vx * F.vx + F.vy * F.vy); q.t = F.t; q.leben = F.leben; q.zx = F.zx; q.zy = F.zy;
      }
      gesteBei(G, 0, P1);
      for (let i = 1; i <= P.weit; i += 1) {
        gesteBei(G, i, P2);
        for (let j = 1; j <= 2; j += 1) {
          const zx = P1.x + (P2.x - P1.x) * j * 0.5, zy = P1.y + (P2.y - P1.y) * j * 0.5;
          const dw = kern.bewege(B, zx, zy, dt);
          const v = kern.tempo(B);
          kern.wickle(B, dw, v, dt);
          kern.schwung(B, dw, v);
          const schnell = v >= K.SCHNELL * 1.06 && B.wirr <= 0;
          for (let k = 0; k < n; k += 1) {
            const q = geister[k];
            if (!q.da) continue;
            if (q.art === "irr" || q.art === "hetz" || q.art === "bozen") {
              const dx = B.x - q.x, dy = B.y - q.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
              const kv = Math.max(q.v, 6);
              q.vx += ((dx / d) * kv - q.vx) * 0.05; q.vy += ((dy / d) * kv - q.vy) * 0.05;
            } else if (q.art === "geiss" && q.z === "zielt" && i > 8) { q.vx = q.zx * K.G_STOSS; q.vy = q.zy * K.G_STOSS; }
            q.x += q.vx * dt; q.y += q.vy * dt;
            if (q.z === "kommt" && i < (K.KOMMT_MS - q.t) / K.TAKT_MS) continue;
            if (schnell) {
              const gx = q.x - B.bx, gy = q.y - B.by, rr = q.r + K.RB - 0.5;
              if (gx * gx + gy * gy < rr * rr) {
                if (q.art === "bozen" && v < K.VOLL && q.leben > 1) { q.leben = 1; wert += 1.5; B.bvx *= -0.6; B.bvy *= -0.6; continue; }
                q.da = false; B.n += 1; wert += (0.6 + B.n) * (q.art === "bozen" ? 2.5 : 1) * (1 - i / (P.weit * 2.2));
                B.bvx *= K.BREMSE; B.bvy *= K.BREMSE;
                continue;
              }
            }
            const fx = q.x - B.x, fy = q.y - B.y, d = Math.sqrt(fx * fx + fy * fy) - q.r * K.TREFF - K.RF;
            if (d < 0) return -1000 + i * 10 + wert;
            if (d < naechst) naechst = d;
          }
          if (B.wirr > 0) wert -= 0.6;
        }
        P1.x = P2.x; P1.y = P2.y;
      }
      if (naechst < 9) letzt -= (9 - naechst) * 0.45;
      // Lieber in der Mitte als am Rand, lieber wenig Weg.
      const mx = (B.x - K.W / 2) / K.W, my = (B.y - K.H / 2) / K.H;
      letzt -= (mx * mx + my * my) * 3.2;
      const w = Math.abs(B.wickel) / TAU;
      if (w > 1) letzt -= (w - 1) * 1.6;
      return wert * P.mut + letzt - G.kosten;
    }

    function neueGeste(x, y, teile, kosten) { return { x, y, teile, kosten }; }

    function waehle(S, sicht, P, ziel) {
      let best = null, bw = -1e9;
      const nimm = (G) => { const w = probe(S, sicht, G, P); if (w > bw) { bw = w; best = G; } };
      const z = P.zahl;
      nimm(neueGeste(ziel.x, ziel.y, [[1, 0, 0]], 0));
      // Auf die Nächsten gezielt und ringsum.
      const nah = sicht.slice().sort((a, b) => ((a.x - S.x) ** 2 + (a.y - S.y) ** 2) - ((b.x - S.x) ** 2 + (b.y - S.y) ** 2));
      for (let i = 0; i < P.einfaelle; i += 1) {
        const F = nah[i % Math.max(1, Math.min(3, nah.length))];
        let w = F && z() < 0.7 ? Math.atan2(F.y - S.y, F.x - S.x) + (Math.floor(z() * 5) - 2) * 0.35 : z() * TAU;
        const art = i % 5;
        const l = 9 + z() * 15;
        const c = Math.cos(w), s = Math.sin(w);
        if (art === 0) nimm(neueGeste(ziel.x, ziel.y, [[5, c * l, s * l]], 0.25));
        else if (art === 1) nimm(neueGeste(ziel.x, ziel.y, [[5, c * l, s * l], [5, -c * l * 0.8, -s * l * 0.8]], 0.3));
        else if (art === 2) nimm(neueGeste(ziel.x, ziel.y, [[4, -c * l * 0.6, -s * l * 0.6], [5, c * l, s * l]], 0.3));
        else if (art === 3) { const k = z() < 0.5 ? 1 : -1; nimm(neueGeste(ziel.x, ziel.y, [[4, c * l * 0.7, s * l * 0.7], [5, -s * l * 0.7 * k, c * l * 0.7 * k]], 0.3)); }
        else nimm(neueGeste(ziel.x, ziel.y, [[12, c * l * 1.6, s * l * 1.6]], 0.15));
      }
      P.wert = bw;
      return best;
    }

    const aus = { x: 0, y: 0 };
    // Das Ziel für den nächsten Schritt, in Einheiten.
    function ziel(S, P) {
      // Was er sieht: der Stand von vor `sehen` ms, die Geister in Gedanken weitergerechnet.
      P.film.push(S.F.map((F) => ({ id: F.id, art: F.art, x: F.x, y: F.y, vx: F.vx, vy: F.vy, r: F.r, z: F.z, t: F.t, leben: F.leben, zx: F.zx, zy: F.zy })));
      const alt = Math.round(P.sehen / K.TAKT_MS);
      if (P.film.length > alt + 1) P.film.shift();
      const jetzt = { x: S.zx, y: S.zy };
      P.seit += 1;
      if (P.warte > 0) P.warte -= 1;
      const G = P.geste;
      const dauer = G ? G.teile.reduce((a, T) => a + T[0], 0) : 0;
      if (!G || P.seit >= Math.max(P.takt, G.fest || 0) || P.seit >= dauer) {
        const nebel = kern.nebel(S.ms);
        const sicht = [];
        for (const F of P.film[0]) {
          if (nebel > 0.5 && P.sehen > 0 && (F.x - S.x) ** 2 + (F.y - S.y) ** 2 > 30 * 30) continue;
          if (P.neu && !P.gesehen[F.art]) { P.gesehen[F.art] = 1; P.warte = Math.round(P.neu / K.TAKT_MS); }
          const v = P.sehen / 1000;
          sicht.push({ ...F, x: F.x + F.vx * v, y: F.y + F.vy * v });
        }
        if (P.warte > 0 && P.zahl() < 0.7) { P.geste = neueGeste(jetzt.x, jetzt.y, [[3, 0, 0]], 0); P.seit = 0; } else {
          let N = waehle(S, sicht, P, jetzt);
          if (P.patzer && P.zahl() < P.patzer) { const w = P.zahl() * TAU, l = 6 + P.zahl() * 14; N = neueGeste(jetzt.x, jetzt.y, [[5, Math.cos(w) * l, Math.sin(w) * l]], 0); }
          if (P.streu) {
            const a = (P.zahl() + P.zahl() - 1) * P.streu * 1.4, m = 1 + (P.zahl() + P.zahl() - 1) * P.streu * 0.8;
            const c = Math.cos(a) * m, s = Math.sin(a) * m;
            N = neueGeste(N.x, N.y, N.teile.map((T) => [Math.max(2, Math.round(T[0] * (1 + (P.zahl() - 0.5) * P.streu * 1.2))), T[1] * c - T[2] * s, T[1] * s + T[2] * c]), 0);
          }
          P.geste = N;
          P.seit = 0;
        }
      }
      P.seit = P.seit || 0;
      return gesteBei(P.geste, P.seit + 1, aus);
    }

    // Drei nachgebildete Menschen – und der Pilot der Vorführung.
    const STUFEN = {
      neuling: { sehen: 300, einfaelle: 5, weit: 13, streu: 0.6, takt: 9, neu: 1100, patzer: 0.2, mut: 0.8 },
      geuebt: { sehen: 250, einfaelle: 10, weit: 16, streu: 0.38, takt: 7, neu: 350, patzer: 0.07, mut: 0.9 },
      koenner: { sehen: 220, einfaelle: 22, weit: 19, streu: 0.2, takt: 5, neu: 0, patzer: 0.015, mut: 1 },
    };

    return { pilotNeu, ziel, STUFEN };
  }
  // --- Pilot: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const clamp = kern.clamp;
  const TAU = Math.PI * 2;
  const misch = (a, b, k) => a + (b - a) * k;

  const FASSUNG = "t1";
  const TOP_COUNT = 5;
  const ENDE_MS = 1150;           // so lange sieht man das Ende, bevor die Tafel kommt
  const ENDE = 1;                 // c in der Aufzeichnung: die Runde ist aus
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.trychler", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const TEILE_MAX = 220;
  const SPUR_MAX = 54;
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der die Runde endete
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was seit dem letzten Schritt vergangen ist (ms)
    zx: 50, zy: 96,         // wohin der Finger den Trychler gerade führt
    ein: { a: 200, b: 384 },
    ort: 0,                 // welcher Ort im Bild ist
    versatz: null,
    wechsel: null,          // der Übergang zum nächsten: { von, nach, x, y, t }
    spur: [], spurN: 0,     // wo die Glocke eben war (Ring aus SPUR_MAX Punkten)
    teile: [], teilI: 0,    // Funken und Fetzen (fester Vorrat)
    risse: [],              // Geister, die eben zerreissen
    wellen: [],             // Klangwellen im Schnee
    zettel: [],             // «+3» am Ort des Geschehens
    kommen: new Map(),      // Geist-Nummer → wann er im Bild erschien
    flocken: [],
    stoss: 0,               // Rütteln (0–1)
    glut: 0,                // wie hell die Glocke glüht (0–1)
    laut: 0,                // der letzte Schlag klingt nach (0–1)
    gang: 0, neig: 0, neigY: 0, blick: 1, stauch: 0, schal: [],
    tafel: null,            // der Name des Orts, kurz eingeblendet
    neuling: true,
    gelernt: {},            // welche Hinweise schon standen
    hinweis: null,
    beruehrung: false,
    autopilot: null, autopilotArt: {},
  };
  for (let i = 0; i < TEILE_MAX; i += 1) state.teile.push({ da: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, leben: 1, r: 1, art: 0, farbe: "#fff", w: 0, dw: 0 });
  for (let i = 0; i < SPUR_MAX; i += 1) state.spur.push({ x: 0, y: 0, fx: 0, fy: 0, v: 0, t: -9 });
  for (let i = 0; i < 5; i += 1) state.schal.push({ x: 0, y: 0, vx: 0, vy: 0 });

  let shell = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klWind = null;
  // Der Finger: Er führt die Figur um seinen Weg, nie an seinen Ort – er darf
  // also liegen, wo er will, und verdeckt nichts. Die Maus zeigt den Ort selbst.
  const zeiger = { id: null, x: 0, y: 0, maus: false };
  const tasten = new Set();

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
    klWind = klang()?.kulisse?.("trychler.wind", { laut: 0.3 }) || null;
    klWind?.setze?.(0.15);
  }
  function kulisseAus() {
    klWind?.stop();
    klWind = null;
  }
  function klangTakt() {
    if (!klWind) return;
    klWind.setze?.(clamp(0.12 + state.ort * 0.13 + kern.nebel(state.S.ms) * 0.2, 0, 1));
  }
  // Der Schlag der Treichel: tief und dunkel; je mehr Schwung, desto heller.
  const LEITER = [50, 53, 55, 57, 60, 62, 65, 67, 69, 72, 74, 77];

  // ---------------------------------------------------------------------------
  // Funken, Fetzen, Wellen – in Einheiten der Welt; z ist die Höhe
  // ---------------------------------------------------------------------------
  // art: 0 Funke, 1 Schneebrocken, 2 Holzspan, 3 Dampf
  function teil(art, x, y, z, vx, vy, vz, leben, r, farbe) {
    const p = state.teile[state.teilI];
    state.teilI = (state.teilI + 1) % TEILE_MAX;
    p.da = true; p.art = art; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz;
    p.t = 0; p.leben = leben; p.r = r; p.farbe = farbe;
    p.w = Math.random() * TAU; p.dw = (Math.random() - 0.5) * 16;
  }
  function spruehe(art, n, x, y, z, kraft, vx, vy, farben, r = 0.6) {
    for (let i = 0; i < n; i += 1) {
      const w = Math.random() * TAU, v = (0.25 + Math.random()) * kraft;
      teil(art, x, y, z, Math.cos(w) * v + vx, Math.sin(w) * v + vy, 6 + Math.random() * kraft * 0.7, 0.35 + Math.random() * 0.55, r * (0.6 + Math.random() * 0.9), farben[i % farben.length]);
    }
  }
  // Eine Klangwelle: kraft 0–1,5.
  function klangwelle(x, y, kraft, art = 0) {
    const W = state.wellen;
    if (W.length >= WELLEN_MAX) W.shift();
    W.push({ x, y, r: art === 1 ? 0 : 3, kraft, t: 0, art });
  }
  const WELLEN_MAX = 6;

  function teileTakt(dt) {
    for (const p of state.teile) {
      if (!p.da) continue;
      p.t += dt;
      if (p.t >= p.leben) { p.da = false; continue; }
      const luft = p.art === 3 ? 2.6 : 1.8;
      p.vx *= 1 - dt * luft; p.vy *= 1 - dt * luft;
      p.vz -= dt * (p.art === 3 ? -4 : p.art === 0 ? 26 : 46);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.w += p.dw * dt;
      if (p.z < 0) { p.z = 0; p.vz *= -0.25; p.vx *= 0.5; p.vy *= 0.5; }
    }
    const W = state.wellen;
    for (let i = W.length - 1; i >= 0; i -= 1) {
      const w = W[i];
      w.t += dt;
      w.r += dt * (w.art === 1 ? 105 : 92) * (1 - 0.35 * Math.min(1, w.t));
      if (w.t > (w.art === 1 ? 2.4 : 1.15)) W.splice(i, 1);
    }
    const R = state.risse;
    for (let i = R.length - 1; i >= 0; i -= 1) { R[i].t += dt; if (R[i].t > 0.55) R.splice(i, 1); }
    const Z = state.zettel;
    for (let i = Z.length - 1; i >= 0; i -= 1) { Z[i].t += dt; if (Z[i].t > 1) Z.splice(i, 1); }
    if (state.tafel) { state.tafel.t += dt; if (state.tafel.t > 2.4) state.tafel = null; }
    state.stoss = Math.max(0, state.stoss - dt * 3.4);
    state.laut = Math.max(0, state.laut - dt * 1.6);
    state.stauch = Math.max(0, state.stauch - dt * 5);
  }

  // ---------------------------------------------------------------------------
  // Was der Kern meldet – im Spiel und beim Zuschauen dasselbe
  // ---------------------------------------------------------------------------
  const GEISTFARBEN = ["#d9fff3", "#7ff5dc", "#36c9b4"];
  const HOLZ = ["#e9d3a0", "#b5763b", "#ff6a2a"];
  // «+3» am Ort – neben den «+2» desselben Schwungs, nie darüber.
  function zettel(e) {
    const Z = state.zettel;
    let qx = QX(e.x, e.y), qy = QY(e.x, e.y);
    const s = qx > view.qw * 0.5 ? -1 : 1;
    for (let i = 0; i < 8; i += 1) {
      const v = Z.find((q) => q.t < 0.75 && Math.abs(q.qx - qx) < 10.5 && Math.abs(q.qy - q.t * 9 - qy) < 7);
      if (!v) break;
      qx += 5.5 * s; qy -= 3.2;
    }
    Z.push({ qx, qy, t: 0, text: `+${e.p}`, n: e.n });
  }
  // Ein Geist reisst auf.
  function wegBild(e) {
    const vx = e.vx * 0.22, vy = e.vy * 0.22;
    const gross = e.typ === "bozen" ? 2.2 : 1;
    spruehe(0, Math.round(7 * gross), e.x, e.y, 5, 26 * gross, vx * 1.6, vy * 1.6, GEISTFARBEN, 0.55);
    if (e.typ === "maske" || e.typ === "bozen" || e.typ === "geiss") spruehe(2, Math.round(6 * gross), e.x, e.y, 6, 24 * gross, vx * 1.4, vy * 1.4, HOLZ, 0.9);
    else spruehe(3, 3, e.x, e.y, 4, 9, vx, vy, GEISTFARBEN, 1.5);
    state.risse.push({ art: e.typ, x: e.x, y: e.y, vx: e.vx, vy: e.vy, t: 0, w: Math.random() });
    if (state.risse.length > 14) state.risse.shift();
    zettel(e);
    klangwelle(e.x, e.y, e.typ === "bozen" ? 1.5 : Math.min(1.1, 0.5 + e.n * 0.12));
    if (e.n >= 3 || e.typ === "bozen") state.stoss = Math.max(state.stoss, e.typ === "bozen" ? 1 : 0.25 + e.n * 0.07);
  }
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "schwung") {
        const k = clamp((e.v - K.SCHNELL) / 110, 0, 1);
        ton("trychler.schlag", { laut: 0.2 + k * 0.22, note: 55 + Math.round(k * 4) }, 240);
        if (state.laut < 0.55) klangwelle(e.x, e.y, 0.3 + k * 0.55);
        state.laut = 1;
      } else if (e.art === "weg") {
        const i = Math.min(LEITER.length - 1, e.n - 1 + (e.typ === "bozen" ? 2 : 0));
        ton("trychler.treffer", { laut: 0.3 + Math.min(0.2, e.n * 0.03), note: LEITER[i] }, 25);
        ton("trychler.weg", { laut: 0.28 }, 60);
        wegBild(e);
        state.kommen.delete(e.id);
        kids()?.vibrate?.(e.typ === "bozen" ? 24 : 9);
      } else if (e.art === "prall") {
        ton("trychler.prall", { laut: 0.6, hoehe: 0.8 }, 60);
        spruehe(2, 10, e.x, e.y, 7, 34, e.vx * 0.2, e.vy * 0.2, HOLZ, 0.8);
        spruehe(0, 8, e.x, e.y, 7, 40, 0, 0, ["#ffe9a8", "#ffb43a"], 0.6);
        klangwelle(e.x, e.y, 1.2);
        state.stoss = Math.max(state.stoss, 0.7);
        kids()?.vibrate?.(18);
      } else if (e.art === "kommt") {
        if (e.typ === "bozen") ton("trychler.bozen", { laut: 0.5, hoehe: 0.75 }, 300);
        else if (e.typ !== "irr") ton("trychler.kommt", { laut: 0.2 }, 420);
        state.kommen.set(e.id, state.zeit);
        if (e.neu) neueArt(e);
      } else if (e.art === "zuckt") ton("trychler.zuckt", { laut: 0.42 }, 90);
      else if (e.art === "stoss") ton("trychler.stoss", { laut: 0.4 }, 60);
      else if (e.art === "wirr") {
        ton("trychler.wirr", { laut: 0.5 }, 200);
        spruehe(1, 9, e.x, e.y, 2, 20, 0, 0, ["#ffffff", "#cfd2ff"], 0.8);
        kids()?.vibrate?.([12, 30, 12]);
        hinweisSetzen("wirr", 1.6);
      } else if (e.art === "aus") rundeAus(state.phase === "zuschauen");
    }
  }

  // Für Neue: kurze Sätze am Ort, je einmal in einer Runde.
  const HINWEISE = {
    los: ["Ruck hin und zurück –", "die Glocke schwingt mit"],
    schnell: ["Glüht sie, vertreibt sie"],
    mehr: ["Mehrere im selben Schwung:", "+1 +2 +3"],
    maske: ["Die Maske weicht aus –", "und stösst in die Lücke"],
    geiss: ["Schnabelgeiss: weg aus der Linie!"],
    bozen: ["Bozen: voller Schwung", "oder zweimal treffen"],
    wirr: ["Verwickelt! Dreh", "auch andersherum"],
  };
  function hinweisSetzen(name, sek) {
    if (!state.neuling || state.gelernt[name] || state.phase !== "spiel") return;
    state.gelernt[name] = true;
    state.hinweis = { zeilen: HINWEISE[name], t: 0, sek };
  }
  function neueArt(e) {
    if (HINWEISE[e.typ]) hinweisSetzen(e.typ, 3.4);
  }
  function hinweisTakt(dt) {
    const H = state.hinweis;
    if (H) { H.t += dt; if (H.t > H.sek) state.hinweis = null; }
    if (state.phase !== "spiel" || !state.neuling) return;
    const ms = state.S.ms;
    if (ms > 250) hinweisSetzen("los", 3);
    if (ms > 3700 && !state.hinweis) hinweisSetzen("schnell", 2.4);
    if (ms > 8600 && !state.hinweis) hinweisSetzen("mehr", 3);
  }

  // Die Runde ist aus: Ein Geist hat den Trychler berührt.
  function rundeAus(nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    state.endet = state.zeit || 1e-3;
    state.grund = S.grund;
    state.stoss = 1;
    ton("trychler.aus", { laut: 0.7 }, 0);
    ton("trychler.ort", { laut: 0.5, note: 36, verzoegerung: 0.05 }, 0);
    spruehe(1, 16, S.x, S.y, 3, 30, 0, 0, ["#ffffff", "#cfd2ff"], 1);
    spruehe(0, 14, S.x, S.y, 6, 36, 0, 0, ["#ff6a2a", "#ffd27a"], 0.7);
    state.wellen.length = 0;
    klangwelle(S.x, S.y, 1.5);
    kids()?.vibrate?.([30, 40, 60]);
    if (nurBild) return;
    zeiger.id = null;
    tasten.clear();
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // Der Zug zieht weiter: Eine grosse Glockenwelle trägt den neuen Ort herein.
  const ORTSNAMEN = ["Dorfplatz", "Waldrand", "Schlucht", "Kirchplatz, Mitternacht"];
  function ortTakt(S) {
    const soll = kern.ortBei(S.ms + 500);
    if (soll === state.ort || state.wechsel) return;
    // Noch nicht fertig gemalt? Dann kommt er ein paar Bilder später.
    if (!ortDa(soll) && S.ms < K.ORTE[soll] + 9000) { orte.eilt = soll; return; }
    ortWechseln(soll, S.x, S.y);
  }
  function ortWechseln(nach, x, y) {
    state.wechsel = { von: state.ort, nach, x, y, t: 0 };
    state.ort = nach;
    state.tafel = { text: ORTSNAMEN[nach], t: 0 };
    klangwelle(x, y, 1.5, 1);
    state.stoss = Math.max(state.stoss, 0.5);
    if (nach === 3) for (let i = 0; i < 4; i += 1) klang()?.ton?.("trychler.ort", { laut: 0.55, note: 40, verzoegerung: i * 1.15 });
    else ton("trychler.ort", { laut: 0.55, note: 43 - nach }, 0);
  }

  // ---------------------------------------------------------------------------
  // Der Finger, die Maus, die Tasten – jeden Schritt gelesen
  // ---------------------------------------------------------------------------
  const tastenRichtung = { x: 0, y: 0 };
  function tastenLesen() {
    let x = 0, y = 0;
    for (const t of tasten) {
      if (t === "l") x -= 1; else if (t === "r") x += 1; else if (t === "o") y -= 1; else if (t === "u") y += 1;
    }
    const l = Math.hypot(x, y) || 1;
    // Die Tasten meinen das Bild; die Welt liegt im Querformat gedreht darin.
    tastenRichtung.x = view.quer ? -y / l : x / l;
    tastenRichtung.y = view.quer ? x / l : y / l;
    return x !== 0 || y !== 0;
  }
  function zielSetzen(x, y) {
    state.zx = clamp(x, K.RAND, K.W - K.RAND);
    state.zy = clamp(y, K.RAND, K.H - K.RAND);
  }
  function zielLesen() {
    const S = state.S;
    if (state.autopilot) {
      const o = pilot.ziel(S, state.autopilot);
      zielSetzen(o.x, o.y);
    } else if (tasten.size) {
      if (tastenLesen()) zielSetzen(S.x + tastenRichtung.x * 9, S.y + tastenRichtung.y * 9);
      state.tastenZog = true;
    } else if (state.tastenZog) {
      state.tastenZog = false;
      zielSetzen(S.x, S.y);
    }
    state.ein = kern.eingabe(state.zx, state.zy);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function nachSchritt(S) {
    ereignisse(S);
    if (!state.endet) ortTakt(S);
    if (S.punkte !== state.punkte) {
      state.punkte = S.punkte;
      shell.setCount(state.punkte);
    }
    if (state.kommen.size > S.F.length + 30) state.kommen.clear();
    // Der Schnabel klappert immer höher, solange die Geiss zielt.
    for (const F of S.F) {
      if (F.art !== "geiss" || F.z !== "zielt") continue;
      const i = Math.floor((F.t - 120) / 190);
      if (i >= 0 && i < 5 && (F.t - 120) - i * 190 < K.TAKT_MS) ton("trychler.schnabel", { laut: 0.2 + i * 0.04, hoehe: 0.8 + i * 0.06 }, 40);
    }
  }

  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 300);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      zielLesen();
      // Die Probe k der Aufzeichnung ist die Eingabe des Schritts k → k + 1.
      gegner?.takt(S.punkte, { a: state.ein.a, b: state.ein.b, c: 0 });
      kern.schritt(S, state.ein);
      nachSchritt(S);
    }
    if (S.aus) state.rest = 0;
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Nach dem Ende steht das Bild noch einen Moment; die Aufzeichnung läuft
    // so lange weiter, damit man es auch beim Zuschauen sieht.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, { a: state.ein.a, b: state.ein.b, c: ENDE });
    } else if (state.phase === "bereit") bereitTakt(dt);
    nebenbei(dt);
    klangTakt();
  }

  // Wo Figur und Glocke in diesem Bild sind – vom letzten Schritt weitergerechnet.
  let jetzt = null;
  function nebenbei(dt) {
    const S = state.S;
    jetzt = kern.vorschau(S, state.zx, state.zy, state.endet ? 0 : state.rest);
    // Aus der Schau in den Lauf: Er gleitet an seinen Platz.
    const V = state.versatz;
    if (V) {
      V.t += dt;
      const k = Math.max(0, 1 - V.t / 0.22);
      jetzt.x += V.x * k * k; jetzt.y += V.y * k * k; jetzt.bx += V.x * k * k; jetzt.by += V.y * k * k;
      if (k === 0) state.versatz = null;
    }
    const v = kern.tempo(jetzt);
    const heiss = !state.endet && S.wirr <= 0 && v >= K.SCHNELL * (S.laeuft ? 0.82 : 1);
    state.glut += ((heiss ? clamp(0.55 + (v - K.SCHNELL) / 160, 0.55, 1) : 0) - state.glut) * Math.min(1, dt * (heiss ? 26 : 9));
    // Die Spur der Glocke: im Bogen um ihn herum, feiner als die Bilder.
    if (dt > 0) {
      const L = state.spur[state.spurN];
      const n = state.zeit - L.t > 0.1 ? 1 : 3;
      const rx = L.x - L.fx, ry = L.y - L.fy, r0 = Math.hypot(rx, ry) || 1;
      const qx = jetzt.bx - jetzt.x, qy = jetzt.by - jetzt.y, r1 = Math.hypot(qx, qy) || 1;
      const w0 = Math.atan2(ry, rx);
      let dw = Math.atan2(qy, qx) - w0;
      if (dw > Math.PI) dw -= TAU; else if (dw < -Math.PI) dw += TAU;
      const t0 = L.t, fx0 = L.fx, fy0 = L.fy, x0 = L.x, y0 = L.y;
      for (let i = 1; i <= n; i += 1) {
        const u = i / n, r = misch(r0, r1, u), w = w0 + dw * u;
        state.spurN = (state.spurN + 1) % SPUR_MAX;
        const p = state.spur[state.spurN];
        p.fx = misch(fx0, jetzt.x, u); p.fy = misch(fy0, jetzt.y, u);
        // Nah am Leib fliegt sie gerade durch, weiter draussen im Bogen.
        if (i === n || Math.min(r0, r1) < 7) { p.x = misch(x0, jetzt.bx, u); p.y = misch(y0, jetzt.by, u); } else { p.x = p.fx + Math.cos(w) * r; p.y = p.fy + Math.sin(w) * r; }
        p.v = !state.endet && S.wirr <= 0 && v > K.SCHNELL * 0.6 ? v : 0;
        p.t = n === 1 ? state.zeit : misch(t0, state.zeit, u);
      }
    }
    figurTakt(dt, v);
    teileTakt(dt);
    hinweisTakt(dt);
    if (state.wechsel) { state.wechsel.t += dt; if (state.wechsel.t > 1.5) state.wechsel = null; }
    gitterTakt(dt);
  }

  // Die Haltung: Er neigt sich in den Lauf, geht, der Schal weht nach.
  function figurTakt(dt, v) {
    const b = jetzt;
    // im Bild gedacht: nach rechts, nach unten
    const vx = view.quer ? b.vy : b.vx, vy = view.quer ? -b.vx : b.vy;
    const v0 = Math.hypot(vx, vy);
    state.gang += dt * (3 + Math.min(22, v0 * 0.35)) * (v0 > 5 ? 1 : 0);
    if (v0 > 9) {
      const alt = Math.floor(state.schritt || 0);
      state.schritt = (state.schritt || 0) + dt * v0 * 0.11;
      if (Math.floor(state.schritt) !== alt && !state.endet && state.phase !== "bereit") {
        ton("trychler.schritt", { laut: 0.16, hoehe: 0.85 + Math.random() * 0.3 }, 90);
        if (v0 > 60) spruehe(1, 2, b.x, b.y, 0.5, 8, -b.vx * 0.12, -b.vy * 0.12, ["#ffffff", "#cfd2ff"], 0.5);
      }
    }
    const f = Math.min(1, dt * 16);
    state.neig += (clamp(vx / 135, -1, 1) - state.neig) * f;
    state.neigY += (clamp(vy / 135, -1, 1) - state.neigY) * f;
    if (Math.abs(vx) > 18) state.blick = vx > 0 ? 1 : -1;
    // Der Schal: eine kleine Kette
    let px = 0, py = 0;
    const s = Math.min(dt, 0.033);
    for (let i = 0; i < state.schal.length; i += 1) {
      const q = state.schal[i];
      const zx = px - vx * 0.012 - state.blick * 0.85, zy = py - vy * 0.008 + 0.35 + Math.sin(state.zeit * 5 + i) * 0.12;
      q.vx += (zx - q.x) * 120 * s; q.vy += (zy - q.y) * 120 * s;
      q.vx *= 1 - 9 * s; q.vy *= 1 - 9 * s;
      q.x += q.vx * s; q.y += q.vy * s;
      px = q.x; py = q.y;
    }
    void v;
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    vorratTakt();
    takt(dt);
    zeichnen();
    gueteTakt(now);
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // Zwei Leinwände: unten der Holzschnitt (WebGL), darüber die Figuren (2D).
  // s: CSS-Pixel je Einheit, m: Bildpunkte je Einheit; ox, oy: wo die Ecke des
  // Platzes liegt (Bildpunkte). quer: die Welt liegt gedreht im Bild.
  // qw, qh: der Platz, wie er im Bild liegt (Einheiten).
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, pw: 0, ph: 0, s: 4, m: 4, quer: false, ox: 0, oy: 0, qw: 100, qh: 160, mk: "" };
  const ruck = { x: 0, y: 0 };
  let feld = null;
  let schnitt = null;      // die Leinwand des Holzschnitts
  let canvas = null;       // die Leinwand der Figuren
  let g = null;

  const QX = (x, y) => (view.quer ? y : x);
  const QY = (x, y) => (view.quer ? K.W - x : y);
  const SX = (x, y) => view.ox + QX(x, y) * view.m + ruck.x;
  const SY = (x, y) => view.oy + QY(x, y) * view.m + ruck.y;
  // Ein Weg im Bild (CSS-Pixel) in der Welt.
  const wegWelt = (dx, dy) => (view.quer ? { x: -dy, y: dx } : { x: dx, y: dy });
  function weltVon(cssX, cssY) {
    const qx = (cssX * view.dpr - view.ox) / view.m, qy = (cssY * view.dpr - view.oy) / view.m;
    return view.quer ? { x: K.W - qy, y: qx } : { x: qx, y: qy };
  }
  // So viele Einheiten läuft er je CSS-Pixel des Fingers: am Handy gut
  // anderthalbmal so weit wie der Finger, auf grossen Schirmen etwas mehr.
  const verstaerkung = () => Math.max(1.65 / view.s, 0.27);

  function buildPlatz() {
    const platz = shell.el("div", "tyl-platz");
    feld = shell.el("div", "tyl-feld");
    if (!canvas) grafikStarten();
    feld.append(schnitt, canvas);
    platz.append(feld);
    return platz;
  }

  // So viele Bildpunkte je CSS-Pixel: höchstens 2, auf grossen Schirmen und
  // ohne WebGL weniger – und noch etwas weniger, wenn es zäh wird (gueteTakt).
  function feinheit(cssW, cssH, ohneGl = !licht.ok) {
    const deckel = ohneGl ? 1.35e6 : state.beruehrung ? 2.4e6 : 5.2e6;
    const d = Math.min(shellApi.geraetDpr?.() || window.devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(deckel / (cssW * cssH))));
    return Math.round(Math.max(0.6, d * licht.fein) * 100) / 100;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = feinheit(cssW, cssH);
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) { schnittMessen(); return; }
    const neu = cssW !== view.cssW || cssH !== view.cssH;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.frei = frei;
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    view.quer = cssW > cssH * 1.05;
    view.qw = view.quer ? K.H : K.W;
    view.qh = view.quer ? K.W : K.H;
    // Oben bleibt ein Band für den Ort: Berge, Häuser, Tannen, Kirche.
    const oben = frei + (view.quer ? clamp(cssH * 0.14, 30, 120) : clamp(cssH * (cssW > 560 ? 0.11 : 0.08), 34, 130));
    const unten = view.quer ? 10 : 8;
    view.s = Math.min((cssW - (view.quer ? 24 : 0)) / view.qw, (cssH - oben - unten) / view.qh);
    const rest = cssH - view.qh * view.s;
    view.m = view.s * dpr;
    view.ox = Math.round(((cssW - view.qw * view.s) / 2) * dpr);
    view.oy = Math.round(Math.max(oben, rest - Math.max(unten, (rest - oben) * 0.2)) * dpr);
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    bilder.clear();
    orte.figur = 0;
    view.mk = view.m.toFixed(2);
    if (neu || !orte.masse) orteVerwerfen();
    gitterNeu();
    schnittMessen();
    promptSetzen();
  }

  // ---------------------------------------------------------------------------
  // Das Gitter: Nebel, Tritte im Schnee, Geisterlicht und warmes Licht –
  // grob gerechnet (eine Zelle 1,6 Einheiten), weich aufgelegt.
  // ---------------------------------------------------------------------------
  const ZELLE = 1.6, UEBER = 30;
  const gitter = { w: 0, h: 0, nebel: null, tritt: null, kalt: null, warm: null, px: null };
  function gitterNeu() {
    const w = Math.ceil((view.qw + UEBER * 2) / ZELLE), h = Math.ceil((view.qh + UEBER * 2) / ZELLE);
    if (gitter.w === w && gitter.h === h) return;
    gitter.w = w; gitter.h = h;
    const n = w * h;
    gitter.nebel = new Float32Array(n); gitter.tritt = new Float32Array(n);
    gitter.kalt = new Float32Array(n); gitter.warm = new Float32Array(n);
    gitter.px = new Uint8Array(n * 4);
  }
  // Ein weicher Fleck: art kalt, warm oder tritt; Halbmesser r (Einheiten).
  function fleck(liste, x, y, r, stark) {
    const qx = (QX(x, y) + UEBER) / ZELLE - 0.5, qy = (QY(x, y) + UEBER) / ZELLE - 0.5, rr = r / ZELLE;
    const x0 = Math.max(0, Math.ceil(qx - rr)), x1 = Math.min(gitter.w - 1, Math.floor(qx + rr));
    const y0 = Math.max(0, Math.ceil(qy - rr)), y1 = Math.min(gitter.h - 1, Math.floor(qy + rr));
    const r2 = 1 / (rr * rr);
    for (let j = y0; j <= y1; j += 1) {
      const dy = j - qy;
      let i = j * gitter.w + x0;
      for (let k = x0; k <= x1; k += 1, i += 1) {
        const dx = k - qx, f = 1 - (dx * dx + dy * dy) * r2;
        if (f > 0) liste[i] += f * f * stark;
      }
    }
  }
  // Nebel wegreissen: ein Ring um (x, y).
  function nebelRing(x, y, r, breit, stark) {
    const qx = (QX(x, y) + UEBER) / ZELLE - 0.5, qy = (QY(x, y) + UEBER) / ZELLE - 0.5, R = r / ZELLE, B = breit / ZELLE;
    const a = R + B, x0 = Math.max(0, Math.ceil(qx - a)), x1 = Math.min(gitter.w - 1, Math.floor(qx + a));
    const y0 = Math.max(0, Math.ceil(qy - a)), y1 = Math.min(gitter.h - 1, Math.floor(qy + a));
    for (let j = y0; j <= y1; j += 1) {
      for (let k = x0; k <= x1; k += 1) {
        const dx = k - qx, dy = j - qy, d = Math.abs(Math.sqrt(dx * dx + dy * dy) - R) / B;
        if (d < 1) gitter.nebel[j * gitter.w + k] *= 1 - stark * (1 - d);
      }
    }
  }
  const nebelBei = (x, y) => {
    const i = Math.round((QX(x, y) + UEBER) / ZELLE - 0.5), j = Math.round((QY(x, y) + UEBER) / ZELLE - 0.5);
    if (i < 0 || j < 0 || i >= gitter.w || j >= gitter.h) return 0;
    return gitter.nebel[j * gitter.w + i];
  };

  function gitterTakt(dt) {
    const S = state.S;
    if (!gitter.w || !S) return;
    const { nebel, tritt, kalt, warm, px } = gitter;
    const n = kern.nebel(state.phase === "bereit" ? 0 : S.ms);
    const zu = Math.min(1, dt * 0.55), weg = 1 - Math.min(1, dt * 0.02);
    const N = nebel.length;
    for (let i = 0; i < N; i += 1) {
      nebel[i] += (n - nebel[i]) * (n < nebel[i] ? Math.min(1, dt * 1.6) : zu);
      tritt[i] *= weg;
      kalt[i] = 0; warm[i] = 0;
    }
    const b = jetzt;
    const v0 = Math.hypot(b.vx, b.vy);
    if (state.phase !== "bereit") {
      if (v0 > 8) fleck(tritt, b.x, b.y, 2.6, dt * Math.min(9, v0 * 0.12));
      const vb = Math.hypot(b.bvx, b.bvy);
      if (vb > 8 && vb < K.SCHNELL * 1.2) fleck(tritt, b.bx, b.by, 2.4, dt * 4);
    }
    if (n > 0.02) {
      for (const w of state.wellen) nebelRing(w.x, w.y, w.r, 5, Math.min(1, dt * 14 * Math.min(1, w.kraft)));
      nebelRing(b.x, b.y, 0, 15, Math.min(1, dt * 5));
      if (state.glut > 0.3) nebelRing(b.bx, b.by, 0, 9, Math.min(1, dt * 14));
      for (const f of fackeln()) nebelRing(f.x, f.y, 0, 17, Math.min(1, dt * 4));
    }
    // Licht: die Fackeln flackern, die Glocke glüht, die Geister schimmern.
    const z = state.zeit;
    for (const f of fackeln()) fleck(warm, f.x, f.y, 27, 0.62 + 0.09 * Math.sin(z * 9 + f.w) + 0.06 * Math.sin(z * 23 + f.w * 3));
    fleck(warm, b.x, b.y, 30, state.endet ? 0.7 * Math.max(0, 1 - (z - state.endet) * 1.6) : 0.7);
    if (state.glut > 0.02) fleck(warm, b.bx, b.by, 15 + state.glut * 9, state.glut * 0.85);
    for (const F of S.F) {
      const r = F.art === "bozen" ? 17 : F.art === "hetz" ? 7 : 10;
      const k = F.z === "kommt" ? Math.min(1, F.t / K.KOMMT_MS) : 1;
      fleck(kalt, F.x, F.y, r, 0.6 * k);
    }
    for (const r of state.risse) fleck(kalt, r.x, r.y, 15, 1.2 * (1 - r.t / 0.55));
    for (let i = 0, j = 0; i < N; i += 1, j += 4) {
      px[j] = Math.min(255, nebel[i] * 255);
      px[j + 1] = Math.min(255, tritt[i] * 255);
      px[j + 2] = Math.min(255, kalt[i] * 200);
      px[j + 3] = Math.min(255, warm[i] * 160);
    }
  }

  // Wo die Fackeln stecken (Welt): am Rand des Platzes, je Ort anders.
  const FACKELN = [
    [[3, 30], [97, 30], [3, 118], [97, 118]],
    [[3, 52], [97, 80], [3, 130], [82, 2]],
    [[97, 24], [3, 76], [97, 128]],
    [[3, 20], [97, 20], [3, 80], [97, 80], [3, 140], [97, 140]],
  ].map((l, o) => l.map(([x, y], i) => ({ x, y, w: o * 3 + i * 2.1 })));
  // Wie weit die grosse Glockenwelle beim Ortswechsel schon ist (Einheiten).
  function wechselRadius() {
    const u = state.wechsel ? state.wechsel.t / 1.5 : 1;
    return u * (0.5 + 0.5 * u) * 230;
  }
  // Während des Wechsels: innen schon die neuen Fackeln, aussen noch die alten.
  let fackelListe = null, fackelZeit = -1;
  function fackeln() {
    const W = state.wechsel;
    if (!W) return FACKELN[state.ort];
    if (fackelZeit === state.zeit && fackelListe) return fackelListe;
    const r = wechselRadius() - 8, innen = (f) => Math.hypot(f.x - W.x, f.y - W.y) < r;
    fackelZeit = state.zeit;
    fackelListe = [...FACKELN[W.von].filter((f) => !innen(f)), ...FACKELN[W.nach].filter(innen)];
    return fackelListe;
  }

  // ---------------------------------------------------------------------------
  // Die Farben der Orte: Tinte, Schnee im Dunkeln, Schnee im Licht, Nebel, Glanz
  // ---------------------------------------------------------------------------
  const F3 = (hex) => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255];
  const FARBEN = [
    // Dorfplatz: tiefes Blauviolett, rosa Berge, gelber Mond
    { tinte: "#17103f", schnee: "#5a63c9", licht: "#fff0cf", nebel: "#6d79d8", geist: "#46f0d2" },
    // Waldrand: Flaschengrün und Pfirsich
    { tinte: "#04242c", schnee: "#2f8c8a", licht: "#ffeccb", nebel: "#4fa9a0", geist: "#a8ffd9" },
    // Schlucht: kaltes Blau, Magenta am Himmel
    { tinte: "#0a0f33", schnee: "#4a7fd6", licht: "#fdf1e0", nebel: "#7fa9e6", geist: "#62ffe0" },
    // Kirchplatz um Mitternacht: Blutmond
    { tinte: "#23061f", schnee: "#b1356a", licht: "#ffe3b0", nebel: "#c65a86", geist: "#4dffe0" },
  ].map((f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, F3(v)])));

  // ---------------------------------------------------------------------------
  // WebGL: der Holzschnitt
  // ---------------------------------------------------------------------------
  // Ein einziges Programm über die ganze Fläche. p ist der Ort in Einheiten;
  // die Klangwellen verschieben ihn, damit verbiegen sich die Stichlinien. Ton
  // ist, wie hell es dort ist: Je heller, desto dünner die Linien der Tinte.
  const SCHNITT_VS = "attribute vec2 aO; varying vec2 vO; void main() { vO = aO; gl_Position = vec4(aO * 2.0 - 1.0, 0.0, 1.0); }";
  const SCHNITT_FS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec2 vO;
    uniform sampler2D uA, uB, uGitter, uRausch;
    uniform vec2 uGr, uOf, uGitterGr;
    uniform vec4 uWelle[${WELLEN_MAX}];
    uniform vec3 uFa[5], uFb[5];
    uniform vec3 uWechsel;
    uniform float uZeit, uKante, uTod, uMisch;
    uniform vec2 uTodOrt;

    vec3 ort(sampler2D T, vec2 uv, vec2 p, vec4 gi, vec4 n, vec4 n2, float kamm, vec3 f0, vec3 f1, vec3 f2, vec3 f4) {
      vec4 s = texture2D(T, uv);
      float phi = p.y * 0.36 + (n.r - 0.5) * 7.0 + (n.g - 0.5) * 1.5;
      float tri = abs(fract(phi) - 0.5) * 2.0 + (n2.r - 0.5) * 0.6;
      float warm = gi.a * 1.55;
      float ton = 0.1 + (n.b - 0.5) * 0.5 + warm * 0.95 + gi.b * 0.42 + kamm * 1.05 - gi.g * 0.5;
      ton = min(ton, 0.9 + 0.12 * (n2.b - 0.5)) - uTod * (1.0 - clamp(kamm, 0.0, 0.9));
      float w = smoothstep(tri - uKante, tri + uKante, ton);
      vec3 hell = mix(f1, f2, clamp(warm * 1.25 + kamm * 1.1, 0.0, 1.0));
      vec3 c = mix(f0, hell, w);
      c += f4 * gi.b * (0.16 + 0.34 * w);
      vec3 sz = s.rgb * (0.86 + warm * 0.4 + max(kamm, 0.0) * 0.6 - uTod * 0.55) + f4 * gi.b * 0.12 * s.a;
      return sz + c * (1.0 - s.a);
    }

    void main() {
      vec2 q = vO * uGr;
      q.y = uGr.y - q.y;
      q += uOf;
      vec2 d = vec2(0.0);
      float kamm = 0.0;
      for (int i = 0; i < ${WELLEN_MAX}; i++) {
        vec4 w = uWelle[i];
        if (w.w > 0.001) {
          vec2 e = q - w.xy;
          float r = length(e) + 0.001;
          float x = (r - w.z) * 0.24;
          float a = w.w * exp(-x * x);
          float a2 = w.w * 0.45 * exp(-(x + 2.6) * (x + 2.6));
          d += e / r * (a * (1.0 - x * 1.1) - a2) * 2.7;
          kamm += a - a2 * 0.5;
        }
      }
      vec2 p = q - d;
      vec2 uv = (p - uOf) / uGr;
      uv.y = 1.0 - uv.y;
      vec4 gi = texture2D(uGitter, (q + ${UEBER.toFixed(1)}) / uGitterGr);
      vec4 n = texture2D(uRausch, p * 0.0105);
      vec4 n2 = texture2D(uRausch, p * vec2(0.055, 0.12));
      vec3 c;
      float k = 1.0;
      if (uMisch > 0.0) k = smoothstep(uWechsel.z - 5.0 - n2.g * 7.0, uWechsel.z - 7.0 - n2.g * 7.0, length(q - uWechsel.xy));
      if (k > 0.999) c = ort(uA, uv, p, gi, n, n2, kamm, uFa[0], uFa[1], uFa[2], uFa[4]);
      else if (k < 0.001) c = ort(uB, uv, p, gi, n, n2, kamm, uFb[0], uFb[1], uFb[2], uFb[4]);
      else c = mix(ort(uB, uv, p, gi, n, n2, kamm, uFb[0], uFb[1], uFb[2], uFb[4]), ort(uA, uv, p, gi, n, n2, kamm, uFa[0], uFa[1], uFa[2], uFa[4]), k);
      // Nebel: ziehende Schwaden, auch sie gestochen.
      if (gi.r > 0.01) {
        vec4 m = texture2D(uRausch, q * vec2(0.008, 0.013) + vec2(uZeit * 0.012, uZeit * 0.004));
        vec4 m2 = texture2D(uRausch, q * vec2(0.019, 0.03) - vec2(uZeit * 0.02, 0.0));
        float dicht = clamp(gi.r * (0.5 + m.r * 0.75 + (m2.g - 0.5) * 0.6), 0.0, 1.0);
        float st = abs(fract(q.y * 0.3 + m.g * 6.0 + m2.r * 1.5) - 0.5) * 2.0;
        float li = smoothstep(0.25, 0.75, st + dicht * 0.4);
        c = mix(c, uFa[3] * (0.62 + 0.3 * li) + uFa[4] * gi.b * 0.2, dicht * 0.88);
      }
      // Am Schluss schlägt die Tinte über dem Platz zusammen.
      if (uTod > 0.0) {
        float r = length(q - uTodOrt);
        c = mix(c, uFa[0] * 0.55, clamp(uTod * 1.25 - 26.0 / (r + 14.0) + 0.35, 0.0, 0.74) * (1.0 - clamp(kamm, 0.0, 0.8)) * step(0.001, uTod));
      }
      vec2 e = vO - 0.5;
      c *= 1.0 - dot(e, e) * 0.42;
      gl_FragColor = vec4(c, 1.0);
    }`;

  const licht = { gl: null, ok: false, geht: false, fein: 1, stufe: 0, anfang: 16, prog: null, u: {}, tex: {}, guete: 1, traege: false, mittel: 16, zaeh: 0, letzt: 0, w: 0, h: 0 };
  // Das weiche Rauschen, aus dem Linien, Schwaden und Holz entstehen (kachelt).
  let rauschPx = null;
  const RN = 128;
  function rauschen() {
    if (rauschPx) return rauschPx;
    const zahl = wuerfel(4711);
    const px = new Uint8Array(RN * RN * 4);
    const lagen = [[4, 1], [8, 0.5], [16, 0.25], [32, 0.12]];
    for (let k = 0; k < 4; k += 1) {
      const F = new Float32Array(RN * RN);
      let summe = 0;
      for (const [z, a] of lagen) {
        const G = Float32Array.from({ length: z * z }, () => zahl());
        summe += a;
        for (let y = 0; y < RN; y += 1) {
          const v = (y / RN) * z, j = Math.floor(v), fy = v - j, wy = fy * fy * (3 - 2 * fy);
          for (let x = 0; x < RN; x += 1) {
            const u = (x / RN) * z, i = Math.floor(u), fx = u - i, wx = fx * fx * (3 - 2 * fx);
            const p = G[j * z + i], q = G[j * z + (i + 1) % z], r = G[((j + 1) % z) * z + i], s = G[((j + 1) % z) * z + (i + 1) % z];
            F[y * RN + x] += a * (p + (q - p) * wx + (r + (s - r) * wx - p - (q - p) * wx) * wy);
          }
        }
      }
      let lo = 1e9, hi = -1e9;
      for (const v of F) { if (v < lo) lo = v; if (v > hi) hi = v; }
      void summe;
      for (let i = 0; i < F.length; i += 1) px[i * 4 + k] = Math.round(((F[i] - lo) / (hi - lo)) * 255);
    }
    rauschPx = px;
    return px;
  }
  function wuerfel(saat) {
    let a = saat >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function grafikStarten() {
    schnitt = document.createElement("canvas");
    schnitt.className = "tyl-schnitt";
    schnitt.setAttribute("aria-hidden", "true");
    canvas = document.createElement("canvas");
    canvas.className = "tyl-canvas";
    canvas.setAttribute("aria-hidden", "true");
    g = canvas.getContext("2d");
    const wahl = { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: false };
    try {
      licht.gl = schnitt.getContext("webgl2", wahl) || schnitt.getContext("webgl", wahl);
      if (licht.gl) glBauen();
    } catch (fehler) { console.warn(fehler); licht.ok = false; }
    schnitt.addEventListener("webglcontextlost", (event) => { event.preventDefault(); licht.ok = false; licht.geht = false; orte.ersatz = null; orte.arbeit = null; });
    schnitt.addEventListener("webglcontextrestored", () => {
      if (licht.aus) return;
      try { glBauen(); orteVerwerfen(); } catch (fehler) { console.warn(fehler); }
    });
  }

  function glTextur(filter, wiederholen) {
    const gl = licht.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wiederholen ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wiederholen ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    return t;
  }
  function glBauen() {
    const gl = licht.gl;
    const bau = (art, text) => {
      const s = gl.createShader(art);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "Shader");
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, bau(gl.VERTEX_SHADER, SCHNITT_VS));
    gl.attachShader(p, bau(gl.FRAGMENT_SHADER, SCHNITT_FS));
    gl.bindAttribLocation(p, 0, "aO");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "Programm");
    licht.prog = p;
    licht.u = {};
    for (const n of ["uA", "uB", "uGitter", "uRausch", "uGr", "uOf", "uGitterGr", "uWelle", "uFa", "uFb", "uWechsel", "uZeit", "uKante", "uTod", "uMisch", "uTodOrt"]) licht.u[n] = gl.getUniformLocation(p, n) || gl.getUniformLocation(p, `${n}[0]`);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 2, 0, 0, 2]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    licht.tex = { ort: [null, null, null, null], gitter: glTextur(gl.LINEAR, false), rausch: glTextur(gl.LINEAR, true) };
    gl.bindTexture(gl.TEXTURE_2D, licht.tex.rausch);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, RN, RN, 0, gl.RGBA, gl.UNSIGNED_BYTE, rauschen());
    // Rechnet hier der Prozessor statt einer Grafikkarte? Dann von Anfang an gröber.
    try {
      const inf = gl.getExtension("WEBGL_debug_renderer_info");
      const name = String(gl.getParameter(inf ? inf.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || "");
      licht.traege = /swiftshader|llvmpipe|software|basic render/i.test(name);
    } catch { licht.traege = false; }
    if (licht.traege && licht.guete > 0.5) licht.guete = 0.5;
    licht.ok = true;
    licht.w = 0;
  }

  const SCHNITT_PIXEL = 2.4e6;
  function schnittMessen() {
    if (!licht.ok) { if (schnitt && schnitt.width !== 2 && !licht.gl) schnitt.width = 2; return; }
    const k = Math.min(1, Math.sqrt(SCHNITT_PIXEL / Math.max(1, view.pw * view.ph))) * licht.guete;
    const w = Math.max(2, Math.round(view.pw * k)), h = Math.max(2, Math.round(view.ph * k));
    if (licht.w === w && licht.h === h) return;
    licht.w = w; licht.h = h;
    schnitt.width = w; schnitt.height = h;
  }

  // Wird es zäh, malt der Holzschnitt gröber, dann auch die Figuren. Bringt das
  // alles nichts (ein Handy im Stromsparmodus zeigt ohnehin nur 30 Bilder),
  // wird wieder fein gemalt. Und wo gar nichts hilft (kein Grafikchip), kommt
  // das gemalte Bild an seine Stelle – sobald es fertig ist (vorratTakt).
  const STUFEN_GL = [[1, 1], [0.78, 1], [0.61, 1], [0.5, 0.85], [0.5, 0.7]];
  function gueteTakt(now) {
    const d = licht.letzt ? now - licht.letzt : 0;
    licht.letzt = now;
    if (licht.geht || !d || d > 200 || document.hidden || licht.fest || state.phase === "ende") return;
    licht.mittel += (d - licht.mittel) * 0.07;
    licht.zaeh = licht.mittel > (licht.traege || !licht.ok ? 27 : 21) ? licht.zaeh + d : 0;
    if (licht.zaeh < 700) return;
    const mittel = licht.mittel;
    licht.zaeh = 0;
    licht.mittel = 16;
    if (!licht.ok) {
      if (licht.fein > 0.65) licht.fein *= 0.8;
      return;
    }
    if (licht.traege) {
      if (licht.guete > 0.35) licht.guete = 0.35; else licht.geht = true;
      return;
    }
    if (!licht.stufe) licht.anfang = mittel;
    if (licht.stufe < STUFEN_GL.length - 1) licht.stufe += 1;
    else if (mittel > licht.anfang * 0.88) { licht.stufe = 0; licht.fest = true; }
    else if (mittel > 48) { licht.fein = 1; licht.geht = true; return; }
    [licht.guete, licht.fein] = STUFEN_GL[licht.stufe];
  }
  // Das gemalte Bild steht: Der Holzschnitt aus dem Grafikchip geht.
  function lichtAus() {
    licht.ok = false; licht.aus = true; licht.geht = false;
    orte.arbeit = null; orte.ersatz = null;
    if (schnitt) { schnitt.width = 2; schnitt.height = 2; }
  }

  const wellenPx = new Float32Array(WELLEN_MAX * 4);
  function farbenPx(o) {
    const f = FARBEN[o];
    if (!f.px) f.px = new Float32Array([...f.tinte, ...f.schnee, ...f.licht, ...f.nebel, ...f.geist]);
    return f.px;
  }
  // Wie weit die Tinte am Schluss zusammengeschlagen ist (0–1).
  const todAnteil = () => (state.endet ? clamp((state.zeit - state.endet) * 1.7, 0, 1) : 0);

  function schnittMalen() {
    const gl = licht.gl, u = licht.u, T = licht.tex;
    const W = state.wechsel;
    const a = state.ort;
    ortSofort(a);
    if (W) ortSofort(W.von);
    gl.viewport(0, 0, licht.w, licht.h);
    gl.useProgram(licht.prog);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.ort[a]); gl.uniform1i(u.uA, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.ort[W ? W.von : a]); gl.uniform1i(u.uB, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, T.gitter);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (T.gw !== gitter.w || T.gh !== gitter.h) {
      T.gw = gitter.w; T.gh = gitter.h;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gitter.w, gitter.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, gitter.px);
    } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gitter.w, gitter.h, gl.RGBA, gl.UNSIGNED_BYTE, gitter.px);
    gl.uniform1i(u.uGitter, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, T.rausch); gl.uniform1i(u.uRausch, 3);
    gl.uniform2f(u.uGr, view.pw / view.m, view.ph / view.m);
    gl.uniform2f(u.uOf, -(view.ox + ruck.x) / view.m, -(view.oy + ruck.y) / view.m);
    gl.uniform2f(u.uGitterGr, gitter.w * ZELLE, gitter.h * ZELLE);
    wellenPx.fill(0);
    const still = ruhig() ? 0.45 : 1;
    for (let i = 0; i < state.wellen.length; i += 1) {
      const w = state.wellen[i];
      const leben = w.art === 1 ? 2.4 : 1.15;
      const k = Math.max(0, 1 - w.t / leben);
      wellenPx[i * 4] = QX(w.x, w.y); wellenPx[i * 4 + 1] = QY(w.x, w.y);
      wellenPx[i * 4 + 2] = w.r; wellenPx[i * 4 + 3] = w.kraft * k * (0.35 + 0.65 * k) * still;
    }
    gl.uniform4fv(u.uWelle, wellenPx);
    gl.uniform3fv(u.uFa, farbenPx(a));
    gl.uniform3fv(u.uFb, farbenPx(W ? W.von : a));
    gl.uniform1f(u.uMisch, W ? 1 : 0);
    gl.uniform3f(u.uWechsel, W ? QX(W.x, W.y) : 0, W ? QY(W.x, W.y) : 0, W ? wechselRadius() : 999);
    gl.uniform1f(u.uZeit, state.zeit % 1000);
    gl.uniform1f(u.uKante, clamp((0.72 / view.m) * (view.pw / licht.w) * 1.15, 0.03, 0.5));
    gl.uniform1f(u.uTod, todAnteil() * 0.8);
    gl.uniform2f(u.uTodOrt, QX(state.S.x, state.S.y), QY(state.S.x, state.S.y));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ---------------------------------------------------------------------------
  // Die Orte: je ein Bild von allem, was um den Platz herum steht
  // ---------------------------------------------------------------------------
  const orte = { masse: null, grund: [null, null, null, null], hell: [null, null, null, null], naechst: 0, arbeit: null, figur: 0, eilt: -1 };
  function orteVerwerfen() {
    orte.arbeit = null;
    orte.ersatz = null;
    orte.grund = [null, null, null, null];
    orte.hell = [null, null, null, null];
    if (licht.gl && licht.tex.ort) licht.tex.ort.forEach((t, i) => { if (t) { licht.gl.deleteTexture(t); licht.tex.ort[i] = null; } });
    orte.masse = view.cssW ? { w: view.cssW, h: view.cssH } : null;
    orte.naechst = state.zeit + 0.5;
  }
  const ORT_PIXEL = 2.6e6;
  // Die Umgebung eines Orts, durchsichtig, wo der Schnee liegt – in Häppchen.
  function* umgebungMalen(o) {
    const k0 = Math.min(1, Math.sqrt(ORT_PIXEL / (view.pw * view.ph)));
    const c = document.createElement("canvas");
    c.width = Math.max(2, Math.round(view.pw * k0));
    c.height = Math.max(2, Math.round(view.ph * k0));
    const k = c.getContext("2d");
    k.scale(c.width / view.cssW, c.height / view.cssH);
    yield* ortMalen(k, o);
    yield;
    const gl = licht.gl;
    const t = glTextur(gl.LINEAR, false);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    licht.tex.ort[o] = t;
    c.width = 1; c.height = 1;
  }
  // Ohne WebGL: derselbe Holzschnitt, einmal von Hand gerechnet, mit den
  // Fackeln als festem Licht – und ein zweites Mal der Schnee allein im vollen
  // Licht (hell). Daraus scheint er um den Trychler und in den Klangwellen durch.
  function* grundMalen(o) {
    const c = document.createElement("canvas");
    // So fein, wie die Leinwand ohne WebGL ist (view passt sich erst danach an).
    const dpr = feinheit(view.cssW, view.cssH, true), je = dpr / view.dpr, teiler = 2;
    c.width = Math.round(view.cssW * dpr); c.height = Math.round(view.cssH * dpr);
    const k = c.getContext("2d");
    const w = Math.ceil(c.width / teiler), h = Math.ceil(c.height / teiler);
    const ox = (view.ox * je) / teiler, oy = (view.oy * je) / teiler;
    const b = document.createElement("canvas");
    b.width = w; b.height = h;
    const kb = b.getContext("2d");
    const bild1 = kb.createImageData(w, h);
    const bild2 = kb.createImageData(w, h), px2 = bild2.data;
    const px = bild1.data, R = rauschen(), f = FARBEN[o], M = (view.m * je) / teiler;
    const lies = (x, y, i) => R[((Math.floor(y * RN) & (RN - 1)) * RN + (Math.floor(x * RN) & (RN - 1))) * 4 + i] / 255;
    const weich = (x, y, i) => {
      const u = x * RN - 0.5, v = y * RN - 0.5, a = Math.floor(u), c0 = Math.floor(v), fx = u - a, fy = v - c0;
      const q = (p, r) => R[((r & (RN - 1)) * RN + (p & (RN - 1))) * 4 + i] / 255;
      return (q(a, c0) * (1 - fx) + q(a + 1, c0) * fx) * (1 - fy) + (q(a, c0 + 1) * (1 - fx) + q(a + 1, c0 + 1) * fx) * fy;
    };
    const L = FACKELN[o].map((q) => [QX(q.x, q.y), QY(q.x, q.y)]);
    const kante = 0.9 / M;
    for (let y = 0; y < h; y += 1) {
      const qy = (y - oy) / M;
      if (y % 6 === 0) yield;
      for (let x = 0; x < w; x += 1) {
        const qx = (x - ox) / M;
        let warm = 0.03;
        for (const [lx, ly] of L) { const d = 1 - ((qx - lx) ** 2 + (qy - ly) ** 2) / 1100; if (d > 0) warm += d * d * 0.55; }
        const phi = qy * 0.36 + (weich(qx * 0.0105, qy * 0.0105, 0) - 0.5) * 7 + (weich(qx * 0.0105, qy * 0.0105, 1) - 0.5) * 1.5;
        const tri = Math.abs(phi - Math.floor(phi) - 0.5) * 2 + (lies(qx * 0.055, qy * 0.12, 0) - 0.5) * 0.6;
        const t = 0.1 + (weich(qx * 0.0105, qy * 0.0105, 2) - 0.5) * 0.5;
        const a = clamp((Math.min(t + warm * 0.95, 0.9) - tri + kante) / (2 * kante), 0, 1);
        const a2 = clamp((Math.min(t + 0.85, 0.92) - tri + kante) / (2 * kante), 0, 1);
        const hk = clamp(warm * 1.25, 0, 1);
        const i = (y * w + x) * 4;
        for (let j = 0; j < 3; j += 1) {
          px[i + j] = 255 * (f.tinte[j] + (f.schnee[j] + (f.licht[j] - f.schnee[j]) * hk - f.tinte[j]) * a);
          px2[i + j] = 255 * (f.tinte[j] + (f.licht[j] - f.tinte[j]) * a2);
        }
        px[i + 3] = 255; px2[i + 3] = 255;
      }
    }
    kb.putImageData(bild1, 0, 0);
    k.imageSmoothingEnabled = true;
    k.drawImage(b, 0, 0, w * teiler, h * teiler);
    k.scale(dpr, dpr);
    yield* ortMalen(k, o);
    yield;
    // Im hellen Bild steht nur der Schnee: Was rundherum steht, fällt heraus.
    const e = document.createElement("canvas");
    e.width = w; e.height = h;
    const ke = e.getContext("2d");
    ke.scale(dpr / teiler, dpr / teiler);
    yield* ortMalen(ke, o);
    kb.putImageData(bild2, 0, 0);
    kb.globalCompositeOperation = "destination-out";
    kb.drawImage(e, 0, 0);
    orte.hell[o] = { c: b, teiler: teiler / dpr, muster: g.createPattern(b, "no-repeat") };
    orte.grund[o] = c;
  }
  const ortDa = (o) => Boolean(licht.ok ? licht.tex.ort[o] : orte.grund[o]);
  // Jetzt sofort: für den Ort, der gerade gebraucht wird.
  function ortSofort(o) {
    if (ortDa(o)) return;
    const A = orte.arbeit && orte.arbeit.o === o ? orte.arbeit : { o, lauf: licht.ok ? umgebungMalen(o) : grundMalen(o) };
    orte.arbeit = null;
    while (!A.lauf.next().done) { /* weiter */ }
  }
  const ortGrund = (o) => { ortSofort(o); return orte.grund[o]; };
  // Die nächsten Orte entstehen im Voraus, je Bild ein paar Millisekunden –
  // und jede Figur wird einmal gemalt, bevor sie gebraucht wird.
  const FIGUREN = Object.entries({ irr: 8, hetz: 6, maske: 2, geiss: 4, bozen: 2 }).flatMap(([a, n]) => Array.from({ length: n }, (_, i) => [a, i]));
  function vorratTakt() {
    if (!view.pw || state.phase === "ende") return;
    if (orte.figur < FIGUREN.length) { geistBild(...FIGUREN[orte.figur]); orte.figur += 1; return; }
    if (licht.geht) {
      // Der Wechsel zum gemalten Bild: zuerst fertig malen, dann tauschen.
      if (!orte.ersatz) orte.ersatz = { o: state.ort, lauf: grundMalen(state.ort) };
      const bis = performance.now() + 5;
      while (performance.now() < bis) if (orte.ersatz.lauf.next().done) { lichtAus(); break; }
      return;
    }
    if (state.zeit < orte.naechst) return;
    if (!orte.arbeit) {
      const o = [state.ort, orte.eilt, 0, 1, 2, 3].find((i) => i >= 0 && !ortDa(i));
      if (o === undefined) { orte.naechst = state.zeit + 3; return; }
      orte.arbeit = { o, lauf: licht.ok ? umgebungMalen(o) : grundMalen(o) };
    }
    const bis = performance.now() + (state.phase === "bereit" ? 6 : 2.5);
    while (performance.now() < bis) if (orte.arbeit.lauf.next().done) { orte.arbeit = null; break; }
  }

  // ---------------------------------------------------------------------------
  // Holzschnitt von Hand: Kerben, Flächen, Häuser, Tannen, Felsen, Kirche
  // ---------------------------------------------------------------------------
  // Eine Kerbe: ein Stich, der spitz ansetzt, breiter wird und spitz ausläuft.
  function kerbe(k, x0, y0, x1, y1, breit, bug = 0) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l, ny = dx / l, mx = (x0 + x1) / 2 + nx * bug, my = (y0 + y1) / 2 + ny * bug;
    k.moveTo(x0, y0);
    k.quadraticCurveTo(mx + nx * breit, my + ny * breit, x1, y1);
    k.quadraticCurveTo(mx - nx * breit, my - ny * breit, x0, y0);
  }
  function vieleck(k, p) {
    k.beginPath();
    for (let i = 0; i < p.length; i += 1) { if (i) k.lineTo(p[i][0], p[i][1]); else k.moveTo(p[i][0], p[i][1]); }
    k.closePath();
  }

  // Der Himmel: flache Bänder mit gestochenen Kanten, darin der Mond mit Strahlen.
  function himmel(k, z, W, hy, baender, mond) {
    k.fillStyle = baender[0];
    k.fillRect(0, 0, W, hy + 1);
    k.save(); k.beginPath(); k.rect(0, 0, W, hy + 1); k.clip();
    const n = baender.length;
    for (let i = 1; i < n; i += 1) {
      const y = hy * (0.18 + (0.82 * i) / n);
      k.fillStyle = baender[i];
      k.beginPath();
      k.rect(0, y, W, hy + 1 - y);
      for (let x = -20; x < W + 20; x += 16 + z() * 26) kerbe(k, x - 14 - z() * 30, y + (z() - 0.5) * 9, x + 22 + z() * 40, y + (z() - 0.5) * 9, 1.4 + z() * 2.4);
      k.fill();
    }
    if (mond) {
      k.fillStyle = mond.strahl;
      k.beginPath();
      const m = 58;
      for (let i = 0; i < m; i += 1) {
        const w = (i / m) * TAU + z() * 0.06, a = mond.r * (1.16 + (i % 2) * 0.12 + z() * 0.08), b = a + mond.r * (0.7 + (i % 3) * 0.55 + z() * 1.5);
        kerbe(k, mond.x + Math.cos(w) * a, mond.y + Math.sin(w) * a, mond.x + Math.cos(w) * b, mond.y + Math.sin(w) * b, mond.r * 0.045);
      }
      k.fill();
      k.beginPath(); k.arc(mond.x, mond.y, mond.r, 0, TAU);
      k.fillStyle = mond.farbe; k.fill();
      k.save(); k.clip();
      k.fillStyle = mond.schatten;
      k.beginPath();
      for (let i = 0; i < 15; i += 1) {
        const y = mond.y - mond.r + (i / 14) * mond.r * 2;
        kerbe(k, mond.x + mond.r * (0.1 + z() * 0.5), y, mond.x + mond.r * 1.15, y + mond.r * 0.1, mond.r * (0.03 + z() * 0.035), mond.r * 0.06);
      }
      k.fill();
      k.beginPath(); k.arc(mond.x - mond.r * 0.35, mond.y - mond.r * 0.2, mond.r * 0.16, 0, TAU); k.arc(mond.x - mond.r * 0.05, mond.y + mond.r * 0.42, mond.r * 0.1, 0, TAU);
      k.fill();
      k.restore();
    }
    k.restore();
  }
  function sterne(k, z, W, hy, n, farbe) {
    k.fillStyle = farbe;
    k.beginPath();
    for (let i = 0; i < n; i += 1) {
      const x = z() * W, y = z() * hy * 0.55, r = 1 + z() * 2.6;
      kerbe(k, x - r, y, x + r, y, r * 0.22);
      kerbe(k, x, y - r * 1.2, x, y + r * 1.2, r * 0.22);
    }
    k.fill();
  }

  // Berge: ein Grat, die Mondseite hell gestochen, die andere dunkel.
  function berge(k, z, W, y0, hoch, breit, f) {
    const p = [[-breit, y0 + 2]];
    const spitzen = [];
    let x = -breit * (0.3 + z() * 0.5), oben = false;
    while (x < W + breit) {
      const y = oben ? y0 - hoch * (0.62 + z() * 0.38) : y0 - hoch * (0.05 + z() * 0.3);
      p.push([x, y]);
      if (oben) spitzen.push([x, y]);
      x += breit * (0.42 + z() * 0.3);
      oben = !oben;
    }
    p.push([W + breit, y0 + 2]);
    vieleck(k, p);
    k.fillStyle = f.dunkel; k.fill();
    k.save(); k.clip();
    for (const [sx, sy] of spitzen) {
      // die helle Flanke
      const b = breit * 0.62, zack = [[sx, sy - 2]];
      const n = 7;
      for (let i = 1; i <= n; i += 1) zack.push([sx + (b * i) / n + (i % 2 ? 3 : -4), sy + ((y0 + 14 - sy) * i) / n]);
      zack.push([sx - b * 0.1, y0 + 30]);
      for (let i = n; i >= 1; i -= 1) zack.push([sx - b * 0.13 * ((i % 2) + 0.2) + (b * 0.1 * (n - i)) / n, sy + ((y0 + 14 - sy) * i) / n]);
      vieleck(k, zack);
      k.fillStyle = f.hell; k.fill();
      k.fillStyle = f.dunkel;
      k.beginPath();
      for (let i = 0; i < 9; i += 1) { const u = (i + z()) / 9, yy = sy + (y0 + 10 - sy) * u; kerbe(k, sx + b * u * 0.12, yy, sx + b * (u * 0.55 + 0.28), yy + hoch * (0.2 + z() * 0.12), 1 + z() * 1.7, -4); }
      k.fill();
      k.fillStyle = f.mittel;
      k.beginPath();
      for (let i = 0; i < 9; i += 1) { const u = (i + z()) / 9, yy = sy + (y0 + 10 - sy) * u; kerbe(k, sx - b * u * 0.25, yy, sx - b * (u * 0.7 + 0.16), yy + hoch * (0.16 + z() * 0.14), 0.8 + z() * 1.5, 4); }
      k.fill();
    }
    k.restore();
  }

  // Eine Tanne: Etagen mit Zacken, Schnee auf den Ästen, Kerben dazwischen.
  function tanne(k, z, x, y, h, f) {
    const b = h * 0.27, n = Math.max(4, Math.round(3 + h / 32));
    k.fillStyle = f.dunkel;
    k.fillRect(x - h * 0.022, y - h * 0.12, h * 0.044, h * 0.13);
    for (let i = n - 1; i >= 0; i -= 1) {
      const u = (i + 1) / n, yo = y - h + (h * 0.9 * i) / n - h * 0.02, yu = y - h + h * 0.92 * u, w = b * (0.22 + 0.78 * u);
      const p = [[x, yo]];
      const m = 5 + i;
      for (let j = 0; j <= m; j += 1) { const q = j / m, xx = x + w - 2 * w * q; p.push([xx, yu + (j % 2 ? -h * 0.03 : h * 0.018) - Math.sin(q * Math.PI) * h * 0.012]); }
      vieleck(k, p);
      k.fillStyle = f.dunkel; k.fill();
      k.fillStyle = f.schnee;
      k.beginPath();
      kerbe(k, x + 0.5, yo + h * 0.012, x + w * 0.9, yu - h * 0.012, h * 0.014 + w * 0.05, -h * 0.012);
      if (i > 0) kerbe(k, x - w * 0.1, yo + h * 0.05, x + w * 0.42, yu - h * 0.004, h * 0.01, -2);
      k.fill();
      k.fillStyle = f.kerbe;
      k.beginPath();
      kerbe(k, x - 1, yo + h * 0.03, x - w * 0.8, yu - h * 0.012, h * 0.008, h * 0.01);
      kerbe(k, x - w * 0.12, yo + h * 0.07, x - w * 0.38, yu - h * 0.005, h * 0.007, 2);
      k.fill();
    }
  }

  // Ein Haus: der Giebel zum Platz, dunkles Holz, Fenster voller Licht, Schnee
  // auf dem Dach.
  function haus(k, z, x, y, w, h, f, o = {}) {
    const x0 = x - w / 2, x1 = x + w / 2, trauf = y - h * 0.56, first = y - h, u = w * 0.13;
    // Sockel und Wand
    k.fillStyle = f.holz;
    vieleck(k, [[x0, y + 2], [x0, trauf], [x, first + h * 0.06], [x1, trauf], [x1, y + 2]]); k.fill();
    k.fillStyle = f.sockel;
    k.fillRect(x0, y - h * 0.15, w, h * 0.15 + 2);
    k.fillStyle = f.holz;
    k.beginPath();
    for (let i = 0; i < 9; i += 1) { const sx = x0 + z() * w; kerbe(k, sx, y - h * (0.02 + z() * 0.11), sx + w * (0.08 + z() * 0.1), y - h * (0.02 + z() * 0.11), 0.9); }
    k.fill();
    // Balken
    k.save();
    vieleck(k, [[x0, y - h * 0.15], [x0, trauf], [x, first + h * 0.08], [x1, trauf], [x1, y - h * 0.15]]); k.clip();
    k.fillStyle = f.kerbe;
    k.beginPath();
    const n = Math.max(6, Math.round(h / 9));
    for (let i = 0; i < n; i += 1) {
      const yy = y - h * 0.15 - (h * 0.78 * (i + 0.5)) / n;
      let xx = x0 - 4;
      while (xx < x1) { const l = w * (0.18 + z() * 0.34); kerbe(k, xx, yy + (z() - 0.5), xx + l, yy + (z() - 0.5), 0.55 + z() * 0.5); xx += l + 3 + z() * 6; }
    }
    k.fill();
    k.restore();
    // Fenster
    const reihen = o.reihen ?? 2, spalten = o.spalten ?? 3;
    const fw = w * (0.62 / spalten) * 0.62, fh = Math.min(h * 0.13, fw * 1.35);
    for (let r = 0; r < reihen; r += 1) {
      const nn = r === reihen - 1 && reihen > 1 ? Math.max(1, spalten - 1) : spalten;
      for (let i = 0; i < nn; i += 1) {
        const cx = x + (i - (nn - 1) / 2) * w * (0.8 / spalten), cy = y - h * (0.25 + r * 0.22);
        const an = z() < (o.licht ?? 0.86);
        k.fillStyle = f.laden;
        k.fillRect(cx - fw * 0.98, cy - fh / 2, fw * 0.4, fh); k.fillRect(cx + fw * 0.58, cy - fh / 2, fw * 0.4, fh);
        k.fillStyle = an ? f.fenster : f.sockel;
        k.fillRect(cx - fw / 2, cy - fh / 2, fw, fh);
        if (an) { k.fillStyle = f.fensterHell; k.fillRect(cx - fw / 2, cy - fh * 0.1, fw, fh * 0.6); }
        k.fillStyle = f.holz;
        k.fillRect(cx - 0.6, cy - fh / 2, 1.2, fh); k.fillRect(cx - fw / 2, cy - fh * 0.12, fw, 1.1);
        k.fillStyle = f.schnee;
        k.beginPath(); kerbe(k, cx - fw * 0.72, cy + fh * 0.56, cx + fw * 0.72, cy + fh * 0.56, fh * 0.13, -1); k.fill();
      }
    }
    // Türe
    if (o.tuer !== false) {
      const tw = w * 0.15, tx = x + (o.tuerX ?? -0.28) * w;
      k.fillStyle = f.fenster; k.fillRect(tx - tw / 2, y - h * 0.17, tw, h * 0.17 + 1);
      k.fillStyle = f.holz; k.fillRect(tx - tw * 0.38, y - h * 0.15, tw * 0.76, h * 0.15 + 1);
    }
    // Dach mit Schnee
    const dick = h * 0.085;
    k.fillStyle = f.dach;
    vieleck(k, [[x0 - u, trauf + h * 0.06], [x, first - h * 0.01], [x1 + u, trauf + h * 0.06], [x1 + u, trauf + h * 0.11], [x, first + h * 0.055], [x0 - u, trauf + h * 0.11]]); k.fill();
    k.fillStyle = f.schnee;
    k.beginPath();
    k.moveTo(x0 - u * 1.12, trauf + h * 0.065);
    k.quadraticCurveTo(x0 - u * 1.25, trauf + h * 0.065 - dick, x0 - u * 0.6, trauf - dick * 0.6);
    k.quadraticCurveTo(x - w * 0.16, first + h * 0.02 - dick, x, first - dick * 1.5);
    k.quadraticCurveTo(x + w * 0.16, first + h * 0.02 - dick, x1 + u * 0.6, trauf - dick * 0.6);
    k.quadraticCurveTo(x1 + u * 1.25, trauf + h * 0.065 - dick, x1 + u * 1.12, trauf + h * 0.065);
    k.lineTo(x, first + h * 0.0);
    k.closePath(); k.fill();
    k.fillStyle = f.schneeSchatten;
    k.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const q = (i + 0.4 + z() * 0.4) / 6, ax = x0 - u + (x - x0 + u) * q, ay = trauf + h * 0.05 + (first - trauf - h * 0.06) * q;
      kerbe(k, ax, ay - 0.6, ax + w * 0.1, ay - h * 0.095 - 0.6, 0.9 + z() * 0.9);
    }
    for (let i = 0; i < 4; i += 1) { const q = (i + 0.5) / 4; const ax = x + (x1 + u - x) * q, ay = first + (trauf - first + h * 0.05) * q; kerbe(k, ax, ay - dick * 0.25, ax + w * 0.08, ay + h * 0.05, 0.7 + z() * 0.6); }
    k.fill();
    // Kamin mit Rauch
    if (o.rauch) {
      const cx = x + w * 0.22, cy = first + h * 0.13;
      k.fillStyle = f.dach; k.fillRect(cx - w * 0.035, cy - h * 0.13, w * 0.07, h * 0.14);
      k.fillStyle = f.schnee; k.fillRect(cx - w * 0.045, cy - h * 0.145, w * 0.09, h * 0.025);
      k.fillStyle = o.rauch;
      k.beginPath();
      for (let i = 0; i < 4; i += 1) kerbe(k, cx + i * 2, cy - h * (0.16 + i * 0.1), cx + w * (0.05 + i * 0.05), cy - h * (0.32 + i * 0.12), 2 + i * 0.9, i % 2 ? -5 : 5);
      k.fill();
    }
  }

  // Die Kirche: ein spitzer Helm, das Zifferblatt auf Mitternacht.
  function kirche(k, z, x, y, h, f) {
    const w = h * 0.2, helm = h * 0.42;
    // Schiff
    const sw = h * 0.5, sh = h * 0.3;
    k.fillStyle = f.holz;
    vieleck(k, [[x, y + 2], [x, y - sh], [x + sw, y - sh], [x + sw, y + 2]]); k.fill();
    k.fillStyle = f.schnee;
    vieleck(k, [[x, y - sh + 3], [x + w * 0.3, y - sh * 1.62], [x + sw * 0.93, y - sh * 1.62], [x + sw * 1.06, y - sh + 3]]); k.fill();
    k.fillStyle = f.schneeSchatten;
    k.beginPath();
    for (let i = 0; i < 13; i += 1) { const xx = x + w * 0.4 + ((sw - w * 0.3) * i) / 13; kerbe(k, xx, y - sh * (1.5 - z() * 0.25), xx + 2 + z() * 3, y - sh * (1.02 + z() * 0.1), 1 + z() * 1.2); }
    k.fill();
    for (let i = 0; i < 4; i += 1) {
      const cx = x + w * 0.75 + i * (sw - w * 0.7) / 4 + 3, fw = h * 0.026, fh = h * 0.1;
      k.fillStyle = f.fenster;
      k.beginPath(); k.moveTo(cx - fw, y - sh * 0.22); k.lineTo(cx - fw, y - sh * 0.22 - fh); k.quadraticCurveTo(cx, y - sh * 0.22 - fh * 1.6, cx + fw, y - sh * 0.22 - fh); k.lineTo(cx + fw, y - sh * 0.22); k.fill();
    }
    // Turm
    k.fillStyle = f.turm ?? f.holz;
    k.fillRect(x - w / 2, y - h + helm, w, h - helm + 2);
    k.fillStyle = f.kerbe;
    k.beginPath();
    for (let i = 0; i < 26; i += 1) { const yy = y - z() * (h - helm), xx = x - w / 2 + z() * w * 0.7; kerbe(k, xx, yy, xx + w * (0.15 + z() * 0.25), yy + (z() - 0.5) * 2, 0.5 + z() * 0.7); }
    k.fill();
    k.fillStyle = f.dach;
    vieleck(k, [[x - w * 0.66, y - h + helm + 2], [x, y - h], [x + w * 0.66, y - h + helm + 2]]); k.fill();
    k.fillStyle = f.schnee;
    k.beginPath(); kerbe(k, x + 1, y - h + 4, x + w * 0.6, y - h + helm, w * 0.07, -2); kerbe(k, x + w * 0.05, y - h + helm * 0.35, x + w * 0.3, y - h + helm * 0.98, w * 0.05); k.fill();
    // Zifferblatt
    const zy = y - h + helm + w * 0.55, zr = w * 0.36;
    k.fillStyle = f.fensterHell; k.beginPath(); k.arc(x, zy, zr, 0, TAU); k.fill();
    k.fillStyle = f.holz;
    for (let i = 0; i < 12; i += 1) { const a = (i / 12) * TAU; k.beginPath(); k.arc(x + Math.cos(a) * zr * 0.8, zy + Math.sin(a) * zr * 0.8, zr * 0.07, 0, TAU); k.fill(); }
    k.fillRect(x - zr * 0.07, zy - zr * 0.78, zr * 0.14, zr * 0.86);
    // Schallfenster
    k.fillStyle = f.fenster; k.fillRect(x - w * 0.16, zy + w * 0.62, w * 0.32, w * 0.42);
    k.fillStyle = f.holz; for (let i = 0; i < 4; i += 1) k.fillRect(x - w * 0.18, zy + w * (0.66 + i * 0.1), w * 0.36, w * 0.045);
    k.strokeStyle = f.dach; k.lineWidth = Math.max(1, h * 0.008);
    k.beginPath(); k.moveTo(x, y - h - h * 0.05); k.lineTo(x, y - h + 3); k.moveTo(x - h * 0.018, y - h - h * 0.032); k.lineTo(x + h * 0.018, y - h - h * 0.032); k.stroke();
  }

  // Eine Felswand: Schichten, die schräg in die Tiefe fallen. seite −1 links, 1 rechts.
  function fels(k, z, p, f, schraeg) {
    vieleck(k, p);
    k.fillStyle = f.dunkel; k.fill();
    k.save(); k.clip();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const w = x1 - x0, h = y1 - y0;
    for (const [farbe, n, d] of [[f.mittel, 46, 2.2], [f.hell, 20, 1.5]]) {
      k.fillStyle = farbe;
      k.beginPath();
      const m = Math.max(8, Math.round((n * w * h) / 26000));
      for (let i = 0; i < m; i += 1) {
        const x = x0 + z() * w, y = y0 + z() * h, l = 16 + z() * 44;
        kerbe(k, x, y, x + l * 0.35 * schraeg, y + l, d * (0.5 + z() * 1.1), (z() - 0.5) * 10);
      }
      k.fill();
    }
    k.restore();
  }

  // Der Übergang vom Gebauten in den Schnee: dunkle Kerben nach unten.
  function schattenKante(k, z, x0, x1, y, h, farbe) {
    k.fillStyle = farbe;
    k.beginPath();
    for (let x = x0; x < x1; x += 5 + z() * 7) kerbe(k, x, y - 4, x + (z() - 0.3) * 14, y + h * (0.4 + z() * 0.8), 2.2 + z() * 2.6);
    k.fill();
  }
  function schneewehe(k, z, x0, x1, y, h, f) {
    k.fillStyle = f.schnee;
    k.beginPath();
    k.moveTo(x0, y + h);
    const n = Math.max(2, Math.round((x1 - x0) / 60));
    for (let i = 0; i < n; i += 1) { const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n; k.quadraticCurveTo((a + b) / 2, y - h * (0.4 + z() * 0.9), b, y + h * (0.1 + z() * 0.3)); }
    k.lineTo(x1, y + h * 1.4); k.lineTo(x0, y + h * 1.4);
    k.closePath(); k.fill();
    k.fillStyle = f.schneeSchatten;
    k.beginPath();
    for (let x = x0; x < x1; x += 9 + z() * 12) kerbe(k, x, y + h * (0.25 + z() * 0.5), x + 16 + z() * 22, y + h * (0.6 + z() * 0.7), 1 + z() * 1.7);
    k.fill();
  }

  const HOLZDORF = { holz: "#1c0f33", sockel: "#3b2a66", kerbe: "#4b2f63", laden: "#c2352f", fenster: "#ff8f1f", fensterHell: "#ffd257", dach: "#120a26", schnee: "#efeaff", schneeSchatten: "#8488dc" };
  const HOLZROT = { holz: "#16040f", sockel: "#451026", kerbe: "#5d1a33", laden: "#7c1626", fenster: "#ff9a24", fensterHell: "#ffdf6e", dach: "#0d0209", schnee: "#ffc7b4", schneeSchatten: "#c9476a", turm: "#1e0713" };
  const TANNEDORF = { dunkel: "#141037", schnee: "#dfe0ff", kerbe: "#4b51b5" };
  const TANNEWALD = { dunkel: "#021418", schnee: "#d6f5e4", kerbe: "#2b8582" };
  const TANNEROT = { dunkel: "#14040f", schnee: "#ffc0b0", kerbe: "#8c2347" };

  // Malt die Umgebung des Orts o in CSS-Pixeln. Wo Schnee liegt, bleibt es
  // leer. In Häppchen (yield): Während gespielt wird, bleibt je Bild nur wenig Zeit.
  function* ortMalen(k, o) {
    const z = wuerfel(900 + o * 77 + (view.quer ? 5 : 0));
    const W = view.cssW, H = view.cssH, s = view.s;
    const fx = view.ox / view.dpr, fy = view.oy / view.dpr, fw = view.qw * s, fh = view.qh * s;
    const hy = fy + s * 1.2;                       // hier beginnt der Schnee
    const gr = Math.max(hy, W > 560 ? 165 : 120);                  // Massstab der Kulisse
    const seite = Math.max(0, fx);                 // so breit ist der Rand links und rechts
    const einheit = clamp(gr / 170, 0.62, 1.15);
    if (o === 0) {
      himmel(k, z, W, hy, ["#0c3a57", "#14586d", "#2a857f", "#7fbf94"], { x: W * (view.quer ? 0.71 : 0.74), y: hy * 0.36, r: gr * 0.17, farbe: "#ffe38a", schatten: "#f2a950", strahl: "#58a894" }); yield;
      berge(k, z, W, hy, gr * 0.62, gr * 0.95, { dunkel: "#4a2478", mittel: "#8a3f9a", hell: "#f0739a" }); yield;
      const n = Math.max(4, Math.round(W / (96 * einheit)));
      for (let i = 0; i < n + 1; i += 1) if (z() < 0.8) { tanne(k, z, (W * (i + 0.5 * z())) / n, hy + 1, gr * (0.3 + z() * 0.2), TANNEDORF); yield; }
      const breite = W / n;
      for (let i = 0; i < n; i += 1) {
        const w = breite * (0.66 + z() * 0.16), h = gr * (0.42 + z() * 0.13);
        haus(k, z, breite * (i + 0.5) + (z() - 0.5) * 8, hy + 3, w, h, HOLZDORF, { spalten: w > 70 ? 3 : 2, rauch: i % 2 ? "#3f8f90" : null, tuerX: z() < 0.5 ? -0.28 : 0.28 }); yield;
      }
      schattenKante(k, z, 0, W, hy + 5, 13, "rgba(16, 9, 46, 0.85)"); yield;
      yield* seiten(k, z, seite, hy, H, (x, y, b, li) => { if (z() < 0.55) haus(k, z, x, y, b * 0.86, b * 1.02, HOLZDORF, { spalten: 2, reihen: 2, tuerX: li ? 0.26 : -0.26 }); else tanne(k, z, x, y, b * 1.2, TANNEDORF); }, "rgba(16, 9, 46, 0.7)");
    } else if (o === 1) {
      himmel(k, z, W, hy, ["#08312f", "#0f4f48", "#1e7a66", "#69b08a"], { x: W * (view.quer ? 0.3 : 0.28), y: hy * 0.42, r: gr * 0.2, farbe: "#ffc99a", schatten: "#e98462", strahl: "#3c9a7e" }); yield;
      berge(k, z, W, hy, gr * 0.42, gr * 0.7, { dunkel: "#0d3a44", mittel: "#1c6468", hell: "#4aa695" }); yield;
      for (const [lage, n0, h0, hell] of [[-7, 26, 0.5, 0], [0, 40, 0.72, 1], [6, 62, 0.92, 2]]) {
        const n = Math.max(3, Math.round(W / (n0 * einheit)));
        for (let i = 0; i <= n; i += 1) { tanne(k, z, (W * (i + (z() - 0.5) * 0.7)) / n, hy + lage * 0.6 + 2, gr * h0 * (0.72 + z() * 0.42), hell === 0 ? { dunkel: "#0a3a3c", schnee: "#4fa592", kerbe: "#176060" } : TANNEWALD); yield; }
      }
      schattenKante(k, z, 0, W, hy + 5, 20, "rgba(2, 18, 22, 0.85)"); yield;
      yield* seiten(k, z, seite, hy, H, (x, y, b) => tanne(k, z, x, y, b * (1.05 + z() * 0.75), TANNEWALD), "rgba(2, 18, 22, 0.7)", 0.42);
    } else if (o === 2) {
      himmel(k, z, W, hy, ["#3a1163", "#8a1f7a", "#e0467f", "#ff9b7a"], { x: W * 0.565, y: hy * 0.36, r: gr * 0.13, farbe: "#fff1d0", schatten: "#ffb58a", strahl: "#ff8f8a" }); yield;
      const F = { dunkel: "#0b1140", mittel: "#2f49ab", hell: "#8db6f2" }, G = { dunkel: "#141c5e", mittel: "#3c57bd", hell: "#6f95e0" };
      fels(k, z, [[-5, -5], [W * 0.38, -5], [W * 0.43, hy * 0.35], [W * 0.4, hy * 0.6], [W * 0.46, hy + 4], [-5, hy + 4]], G, 1); yield;
      fels(k, z, [[W + 5, -5], [W * 0.68, -5], [W * 0.61, hy * 0.3], [W * 0.64, hy * 0.62], [W * 0.57, hy + 4], [W + 5, hy + 4]], G, -1); yield;
      // Der gefrorene Wasserfall stürzt aus der linken Wand
      const wx = W * 0.455, wb = Math.min(W * 0.06, 40), wo = hy * 0.56;
      k.fillStyle = "#d8efff";
      vieleck(k, [[wx - wb * 0.5, wo], [wx + wb * 0.35, wo + 3], [wx + wb * 0.6, wo + (hy - wo) * 0.55], [wx + wb * 1.25, hy + 6], [wx - wb * 0.9, hy + 6]]); k.fill();
      k.fillStyle = "#5f8fdc";
      k.beginPath();
      for (let i = 0; i < 17; i += 1) { const q = z(); kerbe(k, wx + wb * (q * 0.8 - 0.45), wo + 4 + z() * (hy - wo) * 0.3, wx + wb * (q * 2 - 0.85), hy + 4, 0.8 + z() * 1.6); }
      k.fill();
      fels(k, z, [[-5, -5], [W * 0.2, -5], [W * 0.27, hy * 0.4], [W * 0.23, hy * 0.7], [W * 0.33, hy + 6], [-5, hy + 6]], F, 1); yield;
      fels(k, z, [[W + 5, -5], [W * 0.84, -5], [W * 0.75, hy * 0.36], [W * 0.79, hy * 0.7], [W * 0.68, hy + 6], [W + 5, hy + 6]], F, -1); yield;
      // Eiszapfen von oben
      k.fillStyle = "#cfe6ff";
      k.beginPath();
      for (let i = 0; i < W / 11; i += 1) { const x = z() * W, l = gr * (0.05 + z() * 0.16); if (Math.abs(x / W - 0.52) > 0.16) { k.moveTo(x - 2.6, 0); k.lineTo(x + 2.6, 0); k.lineTo(x + 0.4, l + view.frei * 0.3); } }
      k.fill();
      schattenKante(k, z, 0, W, hy + 6, 18, "rgba(8, 12, 50, 0.85)"); yield;
      if (seite > 14) {
        for (const li of [1, 0]) {
          const p = [], r = seite * 0.94;
          for (let i = 0; i <= 14; i += 1) p.push([li ? r * (0.72 + z() * 0.36) : W - r * (0.72 + z() * 0.36), hy + ((H - hy + 10) * i) / 14]);
          p.push([li ? -5 : W + 5, H + 10], [li ? -5 : W + 5, hy - 4]);
          fels(k, z, p, F, li ? 1 : -1); yield;
        }
      }
    } else {
      himmel(k, z, W, hy, ["#2a0620", "#560f30", "#941d3c", "#d94a3c"], { x: W * (view.quer ? 0.34 : 0.33), y: hy * 0.52, r: gr * 0.3, farbe: "#ff6138", schatten: "#c22a34", strahl: "#a82540" }); yield;
      sterne(k, z, W, hy, Math.round(W / 26), "#ff9c86"); yield;
      berge(k, z, W, hy, gr * 0.36, gr * 0.75, { dunkel: "#380a2a", mittel: "#6d1740", hell: "#a82b50" }); yield;
      const kx = W * (view.quer ? 0.6 : 0.63);
      const n = Math.max(3, Math.round(W / (112 * einheit)));
      for (let i = 0; i < n * 2; i += 1) { const x = z() * W; if (Math.abs(x - kx) > gr * 0.35) tanne(k, z, x, hy + 2, gr * (0.24 + z() * 0.2), TANNEROT); yield; }
      for (let i = 0; i < n; i += 1) { const x = (W * (i + 0.5)) / n; if (Math.abs(x - kx - gr * 0.12) > gr * 0.42) haus(k, z, x, hy + 3, (W / n) * 0.74, gr * (0.36 + z() * 0.1), HOLZROT, { spalten: 2 }); yield; }
      kirche(k, z, kx, hy + 3, Math.min(gr * 0.96, (hy - view.frei * 0.5) * 0.93), HOLZROT); yield;
      schattenKante(k, z, 0, W, hy + 5, 15, "rgba(24, 4, 20, 0.85)"); yield;
      // Grabkreuze und Mauern am Rand
      yield* seiten(k, z, seite, hy, H, (x, y, b, li) => { if (z() < 0.5) haus(k, z, x, y, b * 0.84, b * 1.0, HOLZROT, { spalten: 2, tuerX: li ? 0.26 : -0.26 }); else tanne(k, z, x, y, b * 1.25, TANNEROT); }, "rgba(24, 4, 20, 0.7)");
    }
    // Ganz vorn, unten am Rand: verschneite Äste, dunkel und nah.
    const f = [TANNEDORF, TANNEWALD, { dunkel: "#0a0f3a", schnee: "#b9d6ff", kerbe: "#2f49ab" }, TANNEROT][o];
    const u = H - (fy + fh);
    vorn(k, z, W, H, Math.max(14, u * 0.95 + 5), f);
  }

  // Links und rechts des Platzes stehen Dinge hintereinander, von oben nach
  // unten, in versetzten Reihen.
  function* seiten(k, z, breit, hy, H, ding, schatten, dichte = 0.62) {
    if (breit < 16) return;
    const b = Math.min(breit, 150);
    for (const li of [true, false]) {
      const liste = [];
      const m = Math.max(1, Math.round((breit / b) * (dichte < 0.5 ? 2 : 1)));
      for (let i = 0; i < m; i += 1) {
        const u = breit * ((i + 0.5) / m) - b * (m > 1 ? 0.12 : 0.1);
        let y = hy + b * (0.55 + z() * 0.4);
        while (y < H + b * 1.3) {
          const x = u + (z() - 0.5) * b * (dichte < 0.5 ? 0.3 : 0.08);
          liste.push([li ? x : view.cssW - x, y, b * (0.84 + z() * 0.3)]);
          y += b * (dichte + 0.12 + z() * 0.35) * 1.5;
        }
      }
      liste.sort((p, q) => p[1] - q[1]);
      for (const [x, y, g1] of liste) {
        schattenKante(k, z, x - g1 * 0.45, x + g1 * 0.45, y + 3, 10, schatten);
        ding(x, y, g1, li);
        yield;
      }
    }
  }
  function vorn(k, z, W, H, h, f) {
    k.fillStyle = f.dunkel;
    k.beginPath();
    k.moveTo(0, H);
    let x = -10;
    k.lineTo(-10, H - h * 0.4);
    while (x < W + 20) { const b = 16 + z() * 26, t = h * (0.45 + z() * 0.75); k.lineTo(x + b * 0.5, H - t); k.lineTo(x + b * 0.62, H - t * 0.45); x += b; }
    k.lineTo(W + 20, H); k.closePath(); k.fill();
    k.fillStyle = f.schnee;
    k.beginPath();
    for (x = 0; x < W; x += 14 + z() * 22) { const t = h * (0.3 + z() * 0.45); kerbe(k, x, H - t * 0.5, x + 12 + z() * 16, H - t, 1.4 + z() * 1.6, -2); }
    k.fill();
    k.fillStyle = f.kerbe;
    k.beginPath();
    for (x = 0; x < W; x += 12 + z() * 16) kerbe(k, x, H - 1, x + 6 + z() * 8, H - h * (0.25 + z() * 0.3), 0.9 + z());
    k.fill();
  }

  // ---------------------------------------------------------------------------
  // Vorgemaltes: Geister, Glocke, Fackeln, Licht – einmal in Bildpunkten gemalt
  // ---------------------------------------------------------------------------
  const bilder = new Map();
  function bild(key, w, h, malen) {
    let b = bilder.get(key);
    if (b) return b;
    b = document.createElement("canvas");
    b.width = Math.max(1, Math.ceil(w));
    b.height = Math.max(1, Math.ceil(h));
    malen(b.getContext("2d"), b.width, b.height);
    bilder.set(key, b);
    return b;
  }
  // Ein Bild in Einheiten: bw × bh gross, der Fuss bei (bw / 2, bh − fuss).
  function einheitBild(key, bw, bh, fuss, malen) {
    const m = view.m;
    const b = bild(`${key}:${view.mk}`, bw * m, bh * m, (k) => {
      k.scale(m, m);
      k.translate(bw / 2, bh - fuss);
      k.lineJoin = "round"; k.lineCap = "round";
      malen(k);
    });
    b.fx = (bw / 2) * m; b.fy = (bh - fuss) * m;
    return b;
  }

  const TINTE = "#0b0a26", KALT = "#7dffe6", KALT2 = "#25b8a6", BEIN = "#f4dfae", ROT = "#e03524", GLUT = "#ffb52e";
  // Umriss, Tinte, Fläche – so steht jede Figur klar vor dem Schnee.
  function druck(k, pfad, farbe, rand = KALT, dick = 1.15) {
    k.beginPath(); pfad();
    if (rand) { k.strokeStyle = rand; k.lineWidth = dick; k.stroke(); }
    k.strokeStyle = TINTE; k.lineWidth = 0.72; k.stroke();
    k.fillStyle = farbe; k.fill();
  }
  function kerben(k, farbe, liste) {
    k.fillStyle = farbe;
    k.beginPath();
    for (const q of liste) kerbe(k, q[0], q[1], q[2], q[3], q[4], q[5] || 0);
    k.fill();
  }
  function auge(k, x, y, r, farbe = GLUT, weit = 1) {
    k.fillStyle = TINTE;
    k.beginPath(); k.ellipse(x, y, r * 1.15, r * weit, 0, 0, TAU); k.fill();
    k.fillStyle = farbe;
    k.beginPath(); k.arc(x, y, r * 0.52, 0, TAU); k.fill();
    k.fillStyle = "#fff6d0";
    k.beginPath(); k.arc(x - r * 0.12, y - r * 0.15, r * 0.2, 0, TAU); k.fill();
  }

  function geistBild(art, i) {
    if (art === "irr") {
      return einheitBild(`irr${i}`, 12, 15, 1.6, (k) => {
        const p = (i / 8) * TAU, w1 = Math.sin(p) * 1.1, w2 = Math.sin(p + 1.7) * 1.4, w3 = Math.cos(p) * 0.6;
        druck(k, () => {
          k.moveTo(0, 0.2);
          k.bezierCurveTo(3.4, 0.2, 4.2, -3.2, 3.1, -5.6);
          k.bezierCurveTo(2.7, -7, 3.6, -7.9, 3.2 + w3, -9.2);
          k.bezierCurveTo(2, -8.6, 1.5, -8, 1.2, -7.6);
          k.bezierCurveTo(1.6, -9.4, 0.8, -10.8, w2, -12.4);
          k.bezierCurveTo(-0.4 + w1 * 0.3, -10.4, -1.5, -9.6, -1.5, -7.9);
          k.bezierCurveTo(-1.9, -8.4, -2.4, -8.7, -3.2 - w3, -9);
          k.bezierCurveTo(-2.9, -7.6, -3.2, -6.6, -3.4, -5.4);
          k.bezierCurveTo(-4.2, -2.8, -3.2, 0.2, 0, 0.2);
        }, "#3fe3cc");
        k.fillStyle = "#c9fff3";
        k.beginPath();
        k.moveTo(0, -0.7);
        k.bezierCurveTo(2.3, -0.7, 2.9, -3.2, 2.1, -5);
        k.bezierCurveTo(1.6, -6.3, 0.9, -7.2, 0.5 + w2 * 0.5, -9.2);
        k.bezierCurveTo(-0.4, -7.4, -1.7, -6.6, -2.2, -5);
        k.bezierCurveTo(-2.9, -3, -2.2, -0.7, 0, -0.7);
        k.fill();
        kerben(k, "#128d86", [[2.9, -1, 2.6, -6, 0.22, 0.4], [-2.9, -1.2, -2.7, -5.8, 0.22, -0.4], [0.9, -5.6, 0.6 + w2 * 0.4, -9.4, 0.2, 0.3], [-0.9, -5.8, -0.7, -8.4, 0.18, -0.2]]);
        auge(k, -1.05, -3.7, 0.92, "#ff6a1f", 1.35); auge(k, 1.15, -3.7, 0.92, "#ff6a1f", 1.35);
        k.fillStyle = TINTE; k.beginPath(); k.ellipse(0.05, -1.7, 0.6, 0.72 + w3 * 0.3, 0, 0, TAU); k.fill();
      });
    }
    if (art === "hetz") {
      return einheitBild(`hetz${i}`, 13, 10, 1.4, (k) => {
        const p = (i / 6) * TAU, a = Math.sin(p), b = Math.sin(p + 2.2), hub = -Math.abs(Math.cos(p)) * 0.9;
        k.translate(0, hub);
        const bein = (x, s, l) => { k.beginPath(); k.moveTo(x, -2.6); k.quadraticCurveTo(x + s * 1.2, -1.2, x + s * 2.4, l); k.strokeStyle = KALT; k.lineWidth = 1.7; k.stroke(); k.strokeStyle = "#17225c"; k.lineWidth = 0.95; k.stroke(); };
        bein(-2.6, a, -hub * 0.7); bein(-1.9, -a * 0.8, -hub * 0.9); bein(2.2, b, -hub * 0.7); bein(2.9, -b * 0.8, -hub * 0.9);
        druck(k, () => {
          k.moveTo(5.9, -4.1);
          k.lineTo(4.3, -5.3); k.lineTo(4.5, -7.4); k.lineTo(3.2, -5.9); k.lineTo(2.4, -7.1); k.lineTo(2, -5.4);
          k.lineTo(0.9, -6.2); k.lineTo(0.2, -5); k.lineTo(-1, -5.9); k.lineTo(-1.6, -4.8); k.lineTo(-3, -5.4); k.lineTo(-3.2, -4.4);
          k.quadraticCurveTo(-4.8, -5.4 - a * 0.5, -5.9, -7 - a);
          k.quadraticCurveTo(-5.6, -3.8, -3.8, -2.4);
          k.quadraticCurveTo(-0.6, -1.6, 2.2, -2.2);
          k.quadraticCurveTo(3.6, -2, 4.4, -2.8); k.lineTo(6.1, -3);
          k.closePath();
        }, "#22307c");
        kerben(k, "#6f8bff", [[-3.2, -3.6, -0.6, -4.2, 0.2, 0.2], [-1, -2.6, 1.6, -3, 0.18], [0.2, -4.2, 2.2, -4.6, 0.2], [2.6, -3, 3.6, -5, 0.18, 0.2]]);
        auge(k, 4.1, -4.5, 0.72, "#ff5a1f");
        kerben(k, BEIN, [[4.6, -3.2, 5, -2.5, 0.22], [5.3, -3.2, 5.6, -2.6, 0.2]]);
      });
    }
    if (art === "maske") {
      return einheitBild(`maske${i}`, 16, 17, 1.8, (k) => {
        const z = wuerfel(31);
        // Zotteln
        const fell = [];
        const n = 26;
        for (let j = 0; j < n; j += 1) { const w = -Math.PI * 0.5 + ((j + 0.5) / n) * TAU, r = (j % 2 ? 6.4 : 4.9) + z() * 0.7, sy = Math.sin(w); fell.push([Math.cos(w) * r * 0.86, -6.4 + sy * r * (sy > 0 ? 1.12 : 0.96)]); }
        druck(k, () => { fell.forEach(([x, y], j) => (j ? k.lineTo(x, y) : k.moveTo(x, y))); k.closePath(); }, "#3a1a2b");
        const q = [];
        for (let j = 0; j < 30; j += 1) { const w = z() * TAU, r0 = 3.4 + z() * 0.7, r1 = r0 + 1 + z() * 1.6; q.push([Math.cos(w) * r0 * 0.86, -6.4 + Math.sin(w) * r0, Math.cos(w + 0.1) * r1 * 0.86, -6.4 + Math.sin(w + 0.1) * r1 * 1.04, 0.16 + z() * 0.12]); }
        kerben(k, "#c9823b", q);
        // Hörner
        for (const s of [-1, 1]) druck(k, () => { k.moveTo(s * 1.6, -10); k.quadraticCurveTo(s * 3.6, -11.2, s * 3.6, -14); k.quadraticCurveTo(s * 1.6, -13, s * 0.7, -10.4); k.closePath(); }, BEIN, null);
        // Das Gesicht aus Holz
        druck(k, () => {
          k.moveTo(0, -11.2); k.bezierCurveTo(3.4, -11.3, 4, -8.6, 3.5, -6.2); k.bezierCurveTo(3.1, -3.6, 1.8, -1.6, 0, -1.4); k.bezierCurveTo(-1.8, -1.6, -3.1, -3.6, -3.5, -6.2); k.bezierCurveTo(-4, -8.6, -3.4, -11.3, 0, -11.2);
        }, i ? "#ffcf7a" : "#ecc98a", null);
        kerben(k, "#7b3a1c", [[-2.6, -10, -0.4, -9.2, 0.3, -0.5], [2.6, -10, 0.4, -9.2, 0.3, 0.5], [-3.1, -6, -1.6, -4.6, 0.2, 0.4], [3.1, -6, 1.6, -4.6, 0.2, -0.4], [-3.2, -7.2, -2.4, -4.6, 0.16], [3.2, -7.2, 2.4, -4.6, 0.16], [-0.9, -10.9, -0.7, -9.6, 0.14], [0.8, -10.9, 0.7, -9.7, 0.14]]);
        // Die Nase
        k.fillStyle = "#b9602a"; k.beginPath(); k.moveTo(-0.5, -8.4); k.lineTo(0.5, -8.4); k.lineTo(1.1, -5.7); k.quadraticCurveTo(0, -5, -1.1, -5.7); k.closePath(); k.fill();
        kerben(k, "#fff0c4", [[-0.1, -8.2, -0.5, -5.9, 0.16]]);
        auge(k, -1.75, -7.7, 1.02, i ? "#ff3b1f" : GLUT, 0.86); auge(k, 1.75, -7.7, 1.02, i ? "#ff3b1f" : GLUT, 0.86);
        // Das Maul
        const m = i ? 1.6 : 0.62;
        k.fillStyle = ROT; k.beginPath(); k.ellipse(0, -3.8, 2.25, m + 0.42, 0, 0, TAU); k.fill();
        k.fillStyle = TINTE; k.beginPath(); k.ellipse(0, -3.8, 1.85, m, 0, 0, TAU); k.fill();
        k.fillStyle = "#fff3d0";
        for (const [x, w0, o] of [[-1.25, 0.5, 1], [-0.3, 0.55, 1], [0.75, 0.6, 1], [-0.75, 0.5, -1], [0.4, 0.55, -1]]) { k.beginPath(); k.moveTo(x - w0 / 2, -3.8 - o * m * 0.92); k.lineTo(x + w0 / 2, -3.8 - o * m * 0.92); k.lineTo(x, -3.8 - o * m * 0.05); k.fill(); }
      });
    }
    if (art === "geiss") {
      return einheitBild(`geiss${i}`, 34, 24, 2.4, (k) => {
        const stoss = i === 2, zielt = i === 1, muede = i === 3;
        if (stoss) k.transform(1, 0, -0.42, 1, 0, 0);
        // Das Tuch
        druck(k, () => {
          k.moveTo(-4.4, 0); k.lineTo(-3.3, -1); k.lineTo(-2.1, 0.1); k.lineTo(-0.9, -1); k.lineTo(0.4, 0.1); k.lineTo(1.7, -1); k.lineTo(3, 0.1);
          k.bezierCurveTo(3.4, -4, 2.8, -7.4, 1.6, -9.4); k.bezierCurveTo(0, -10.6, -2.6, -10, -3.4, -8); k.bezierCurveTo(-4.6, -5.4, -4.6, -3, -4.4, 0);
        }, "#e9e2ff");
        kerben(k, "#6a62b8", [[-3.4, -1.6, -2.7, -8, 0.3, -0.3], [-2, -1, -1.4, -8.6, 0.34, 0.2], [-0.6, -1.6, -0.1, -8.4, 0.28], [0.8, -1, 0.8, -7.6, 0.32, 0.3], [2.1, -1.4, 1.7, -6.8, 0.24, 0.2]]);
        kerben(k, ROT, [[-4.1, -3.2, 2.9, -3.2, 0.34, 0.5], [-4, -2.4, 3, -2.4, 0.2, 0.5]]);
        // Der Hals und der Kopf mit dem langen Schnabel
        k.save();
        k.translate(0.4, -9);
        k.rotate(stoss ? 0.75 : zielt ? -0.42 : muede ? 1.35 : 0.12);
        druck(k, () => { k.moveTo(-1.5, 0.8); k.quadraticCurveTo(-1.5, -2.6, -0.7, -4.6); k.lineTo(1.5, -4.4); k.quadraticCurveTo(1.6, -2, 1.6, 0.8); k.closePath(); }, "#d8cffa", null);
        kerben(k, "#6a62b8", [[-0.6, 0.2, -0.1, -3.8, 0.2], [0.7, 0.2, 0.7, -3.6, 0.2]]);
        k.translate(0.3, -5.4);
        k.rotate(stoss ? -0.7 : zielt ? 0.5 : muede ? -0.75 : 0);
        for (const s of [0, 1]) druck(k, () => { k.moveTo(-0.7 - s, -0.8); k.quadraticCurveTo(-2 - s, -3.2, -4.6 - s * 0.6, -3.2 + s); k.quadraticCurveTo(-3 - s, -1.6, -1.8 - s * 0.6, 0.2); k.closePath(); }, s ? "#c79a55" : BEIN, null);
        const auf = zielt ? 0.42 : stoss ? 0.24 : muede ? 0.16 : 0.05;
        // Unterschnabel, Oberschnabel
        k.save(); k.rotate(auf); druck(k, () => { k.moveTo(0.4, 0.5); k.lineTo(8.6, 0.95); k.lineTo(1, 1.7); k.closePath(); }, "#b8541f"); k.restore();
        k.fillStyle = ROT; k.beginPath(); k.moveTo(0.8, 0.3); k.lineTo(7, 0.3 + auf * 3); k.lineTo(1, 1.1); k.fill();
        k.save(); k.rotate(-auf * 0.55);
        druck(k, () => { k.moveTo(-1.9, 0.9); k.quadraticCurveTo(-2.4, -1.7, 0.2, -2); k.quadraticCurveTo(2, -1.9, 2.8, -0.9); k.lineTo(9.6, 0.35); k.lineTo(1.4, 1.1); k.closePath(); }, "#f0a544");
        kerben(k, "#8a3d14", [[2.6, -0.4, 8.4, 0.25, 0.18, 0.1], [-1.4, 0.2, 0.2, 0.5, 0.18]]);
        auge(k, 0.5, -0.75, 0.82, zielt || stoss ? "#ff2f1a" : muede ? "#7a6a4a" : GLUT);
        k.restore();
        k.restore();
      });
    }
    // Der Bozen
    return einheitBild(`bozen${i}`, 30, 33, 3, (k) => {
      const z = wuerfel(77);
      const fell = [];
      const n = 34;
      for (let j = 0; j < n; j += 1) { const w = -Math.PI * 0.5 + ((j + 0.5) / n) * TAU, r = (j % 2 ? 11.4 : 8.8) + z() * 1.2, sy = Math.sin(w); fell.push([Math.cos(w) * r * 0.88, -9.6 + sy * r * (sy > 0 ? 0.92 : 1)]); }
      druck(k, () => { fell.forEach(([x, y], j) => (j ? k.lineTo(x, y) : k.moveTo(x, y))); k.closePath(); }, "#241233", KALT, 1.8);
      const q = [];
      for (let j = 0; j < 58; j += 1) { const w = z() * TAU, r0 = 5.8 + z() * 1.8, r1 = r0 + 1.6 + z() * 2.4; q.push([Math.cos(w) * r0 * 0.88, -9.6 + Math.sin(w) * r0 * 0.95, Math.cos(w + 0.08) * r1 * 0.88, -9.6 + Math.sin(w + 0.08) * r1 * 0.95, 0.24 + z() * 0.18]); }
      kerben(k, "#7d4fb0", q);
      for (const s of [-1, 1]) {
        if (i && s > 0) { druck(k, () => { k.moveTo(2.6, -16); k.lineTo(6.4, -18.6); k.lineTo(6, -17); k.lineTo(6.8, -16.2); k.lineTo(4, -14); k.closePath(); }, BEIN, null); continue; }
        druck(k, () => { k.moveTo(s * 2.4, -16); k.bezierCurveTo(s * 7, -17, s * 10.4, -20, s * 9.4, -26.5); k.bezierCurveTo(s * 7.6, -22.6, s * 4.8, -21, s * 1.2, -17.6); k.closePath(); }, BEIN, KALT, 1.4);
        kerben(k, "#a8712e", [[s * 3.6, -17.4, s * 4.6, -15.8, 0.24], [s * 5.4, -18.8, s * 6.6, -17, 0.24], [s * 7, -20.6, s * 8.6, -19.4, 0.22], [s * 8.2, -22.8, s * 9.4, -22.2, 0.18]]);
      }
      druck(k, () => {
        k.moveTo(0, -18.4); k.bezierCurveTo(5.4, -18.6, 7, -14.6, 6.2, -10.8); k.bezierCurveTo(5.6, -6.6, 3.6, -3, 0, -2.2); k.bezierCurveTo(-3.6, -3, -5.6, -6.6, -6.2, -10.8); k.bezierCurveTo(-7, -14.6, -5.4, -18.6, 0, -18.4);
      }, "#d93422", null);
      kerben(k, "#7a0f1c", [[-4.8, -16.2, -0.8, -14.2, 0.55, -1], [4.8, -16.2, 0.8, -14.2, 0.55, 1], [-5.6, -10.6, -3, -7.4, 0.36, 0.8], [5.6, -10.6, 3, -7.4, 0.36, -0.8], [-1.4, -17.8, -1, -15.6, 0.24], [1.4, -17.8, 1, -15.6, 0.24], [-5, -8.4, -3.4, -5.4, 0.3], [5, -8.4, 3.4, -5.4, 0.3]]);
      kerben(k, "#ff9a62", [[-5.6, -13.4, -4.8, -9, 0.3], [-3.6, -17, -1.8, -17.6, 0.26], [3.6, -17, 1.8, -17.6, 0.22]]);
      k.fillStyle = "#9c1a1c"; k.beginPath(); k.moveTo(-0.9, -13.6); k.lineTo(0.9, -13.6); k.lineTo(2.1, -9.2); k.quadraticCurveTo(0, -7.8, -2.1, -9.2); k.closePath(); k.fill();
      kerben(k, "#ff9a62", [[-0.3, -13.2, -0.9, -9.6, 0.3]]);
      auge(k, -3, -12.4, 1.75, "#ffd23a", 0.8); auge(k, 3, -12.4, 1.75, "#ffd23a", 0.8);
      k.fillStyle = TINTE; k.beginPath(); k.ellipse(0, -6, 3.6, 1.75, 0, 0, TAU); k.fill();
      k.fillStyle = "#fff3d0";
      for (const [x, w0, o, l] of [[-2.4, 0.9, 1, 1.5], [-0.8, 0.8, 1, 0.9], [0.8, 0.8, 1, 0.9], [2.4, 0.9, 1, 1.5], [-1.6, 0.8, -1, 1], [1.6, 0.8, -1, 1]]) { k.beginPath(); k.moveTo(x - w0 / 2, -6 - o * 1.5); k.lineTo(x + w0 / 2, -6 - o * 1.5); k.lineTo(x, -6 - o * (1.5 - l)); k.fill(); }
      druck(k, () => { k.moveTo(-1.1, -5.4); k.quadraticCurveTo(-1.6, -2, 0.2, -0.8); k.quadraticCurveTo(1.8, -2, 1.1, -5.4); k.closePath(); }, "#ff5a6a", null);
      if (i) {
        k.strokeStyle = TINTE; k.lineWidth = 0.7;
        k.beginPath(); k.moveTo(1.6, -18.4); k.lineTo(0.6, -15.6); k.lineTo(2.2, -13.8); k.lineTo(1, -11.4); k.lineTo(2.9, -9.2); k.lineTo(2, -7); k.stroke();
        k.strokeStyle = KALT; k.lineWidth = 0.28; k.stroke();
      }
    });
  }

  // Die Treichel: gehämmertes Blech, bauchig, der Mund schmal. Aufgehängt bei (0, 0).
  function treichelBild(heiss) {
    return einheitBild(`treichel${heiss}`, 13, 13, 10.6, (k) => {
      const F = heiss ? { blech: "#ffc23a", hell: "#fff8d4", kerbe: "#d2560f", band: "#fff0a8", rand: "#fff3b0" } : { blech: "#c98a34", hell: "#ffe2a0", kerbe: "#5e2c16", band: "#eebc5c", rand: "#ffd98a" };
      druck(k, () => { k.moveTo(-1.6, 1.7); k.lineTo(-1.4, 0.2); k.quadraticCurveTo(0, -0.9, 1.4, 0.2); k.lineTo(1.6, 1.7); k.closePath(); }, "#6b2a1c", F.rand, 1);
      druck(k, () => {
        k.moveTo(-2.3, 1.5); k.quadraticCurveTo(0, 0.8, 2.3, 1.5);
        k.bezierCurveTo(4.6, 2.6, 4.9, 5.4, 4.2, 7.2); k.quadraticCurveTo(3.7, 8.5, 2.9, 9.4);
        k.quadraticCurveTo(0, 10.2, -2.9, 9.4); k.quadraticCurveTo(-3.7, 8.5, -4.2, 7.2); k.bezierCurveTo(-4.9, 5.4, -4.6, 2.6, -2.3, 1.5);
      }, F.blech, F.rand, 1.2);
      kerben(k, F.kerbe, [[3.4, 2.8, 3.7, 7.6, 0.5, 0.6], [2.4, 2.2, 2.7, 8.6, 0.32, 0.5], [1.2, 2, 1.5, 6.2, 0.18, 0.2], [-3.6, 6.8, -2.6, 8.8, 0.24]]);
      kerben(k, F.hell, [[-3.3, 3.2, -3.1, 7.2, 0.5, -0.5], [-2, 2.3, -1.9, 6, 0.3, -0.3], [-0.6, 2, -0.6, 4.4, 0.18]]);
      k.fillStyle = F.band; k.beginPath(); kerbe(k, -4.3, 6.1, 4.3, 6.1, 0.5, 0.7); k.fill();
      kerben(k, F.kerbe, [[-3, 6.4, -2.4, 6.9, 0.2], [-1.4, 6.7, -0.8, 7.1, 0.2], [0.4, 6.7, 1, 7.1, 0.2], [2, 6.4, 2.6, 6.9, 0.2]]);
      k.fillStyle = TINTE; k.beginPath(); k.ellipse(0, 9.35, 2.7, 0.62, 0, 0, TAU); k.fill();
      k.fillStyle = F.hell; k.beginPath(); k.arc(0.2, 9.8, 0.62, 0, TAU); k.fill();
    });
  }

  // Ein weicher Schein in einer Farbe – vorgemalt, mit «lighter» aufgelegt.
  function schein(farbe, r) {
    const gr = Math.max(8, Math.round((r * view.m) / 8) * 8);
    return bild(`schein:${farbe}:${gr}`, gr * 2, gr * 2, (k) => {
      const lg = k.createRadialGradient(gr, gr, 0, gr, gr, gr);
      lg.addColorStop(0, `rgba(${farbe}, 0.85)`); lg.addColorStop(0.35, `rgba(${farbe}, 0.32)`); lg.addColorStop(1, `rgba(${farbe}, 0)`);
      k.fillStyle = lg; k.fillRect(0, 0, gr * 2, gr * 2);
    });
  }
  function scheinAuf(farbe, x, y, r, a) {
    if (a <= 0.01) return;
    const b = schein(farbe, r);
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = Math.min(1, a);
    g.drawImage(b, Math.round(x - b.width / 2), Math.round(y - b.height / 2));
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  // Eine Fackel im Schnee: 8 Bilder der Flamme.
  function fackelBild(i) {
    return einheitBild(`fackel${i}`, 9, 19, 1.4, (k) => {
      const p = (i / 8) * TAU, a = Math.sin(p) * 0.9, b = Math.sin(p * 2 + 1) * 0.7;
      druck(k, () => { k.moveTo(-0.7, 0.3); k.lineTo(-0.55, -8); k.lineTo(0.75, -8); k.lineTo(0.7, 0.3); k.closePath(); }, "#5a2a18", null);
      kerben(k, "#c67a3a", [[-0.2, -0.6, -0.1, -7, 0.14]]);
      k.fillStyle = "#ff5a1f";
      k.beginPath(); k.moveTo(-1.7, -7.4); k.bezierCurveTo(-2.7, -10, -1.6 + b, -11.6, -1 + a, -13.4); k.bezierCurveTo(-0.4, -12.2, 0.4 + a, -14, 0.9 + a * 1.3, -16.2); k.bezierCurveTo(1.4, -13.4, 2.9 - b * 0.4, -10.6, 1.8, -7.4); k.closePath(); k.fill();
      k.fillStyle = "#ffc23a";
      k.beginPath(); k.moveTo(-1.1, -7.4); k.bezierCurveTo(-1.7, -9.4, -0.6 + b * 0.5, -10.6, 0.1 + a, -13); k.bezierCurveTo(0.7, -10.8, 1.8, -9.6, 1.2, -7.4); k.closePath(); k.fill();
      k.fillStyle = "#fff7cf";
      k.beginPath(); k.moveTo(-0.5, -7.4); k.quadraticCurveTo(-0.7, -9, 0.1 + a * 0.4, -10.4); k.quadraticCurveTo(0.9, -9, 0.6, -7.4); k.closePath(); k.fill();
      druck(k, () => { k.rect(-1.2, -8, 2.5, 1.1); }, "#2a1420", null);
    });
  }

  // ---------------------------------------------------------------------------
  // Der Trychler – jedes Bild neu gezeichnet, in seiner Haltung
  // ---------------------------------------------------------------------------
  // hx, hy: wohin die Glocke zieht (Bild, −1 bis 1). Der Fuss bei (0, 0),
  // Einheiten; oben ist −y. tot: 0–1, wie weit er schon gestürzt ist.
  function trychlerMalen(k, hx, hy, o) {
    const { gang, neig, neigY, blick, lauf, wickel, wirr, tot, vorn } = o;
    const s = Math.sin(gang), c = Math.cos(gang), wipp = -Math.abs(s) * 0.55 * lauf;
    k.save();
    k.lineJoin = "round"; k.lineCap = "round";
    if (tot > 0) k.rotate(blick * -tot * 1.45);
    k.transform(1, 0, -neig * 0.34, 1 + neigY * 0.05, 0, 0);
    const RAND = "#ffe9b8";
    // Beine
    const bein = (x, a, hell) => {
      const fx = x + a * 1.9 * lauf * blick, fy = -Math.max(0, a * c > 0 ? Math.abs(c) * 0.9 : 0) * lauf * (a > 0 ? 1 : 0.4);
      k.beginPath(); k.moveTo(x, -5.2 + wipp); k.quadraticCurveTo(x + a * 0.5 * blick * lauf, -2.6, fx, fy - 0.7);
      k.strokeStyle = TINTE; k.lineWidth = 2.5; k.stroke();
      k.strokeStyle = hell ? "#4a3a7a" : "#33285c"; k.lineWidth = 1.5; k.stroke();
      k.beginPath(); k.ellipse(fx + blick * 0.5, fy - 0.45, 1.6, 0.82, 0, 0, TAU);
      k.fillStyle = "#1c1030"; k.fill(); k.strokeStyle = TINTE; k.lineWidth = 0.4; k.stroke();
    };
    bein(-1.05, -s, false); bein(1.05, s, true);
    k.translate(0, wipp);
    // Schal hinter dem Körper
    const schal = state.schal;
    k.beginPath(); k.moveTo(-blick * 0.6, -11.2);
    for (const q of schal) k.lineTo(clamp(q.x, -7, 7) - blick * 0.6, clamp(q.y, -4, 5) - 11.2);
    k.strokeStyle = TINTE; k.lineWidth = 2.1; k.stroke();
    k.strokeStyle = "#e8382a"; k.lineWidth = 1.3; k.stroke();
    // Das weisse Hirtenhemd, weit und schwingend
    const w = neig * -0.7 + s * 0.25 * lauf;
    const hemd = () => {
      k.moveTo(-1.9, -11.5);
      k.bezierCurveTo(-3.4, -9.8, -3.5 + w * 0.4, -6.8, -3.7 + w, -4.3);
      k.quadraticCurveTo(-1.9 + w, -3.4, 0 + w, -3.9); k.quadraticCurveTo(1.9 + w, -3.3, 3.7 + w, -4.4);
      k.bezierCurveTo(3.5 + w * 0.4, -6.8, 3.4, -9.8, 1.9, -11.5);
      k.closePath();
    };
    k.beginPath(); hemd(); k.strokeStyle = RAND; k.lineWidth = 1.05; k.stroke(); k.strokeStyle = TINTE; k.lineWidth = 0.66; k.stroke();
    k.fillStyle = "#fbf4e4"; k.fill();
    kerben(k, "#7a6fc0", [[-2.6 + w * 0.6, -4.6, -1.9, -9, 0.24, -0.2], [-1.1 + w * 0.7, -4.4, -0.8, -7.8, 0.26], [0.9 + w * 0.7, -4.3, 0.7, -7.4, 0.24], [2.5 + w * 0.6, -4.7, 1.9, -8.8, 0.28, 0.3]]);
    // Fellweste und Gurt
    k.beginPath(); k.moveTo(-1.9, -11.6); k.lineTo(-2.95, -9); k.lineTo(-2.5, -7.4); k.lineTo(-1.7, -8); k.lineTo(-1.1, -7.2); k.lineTo(-0.5, -11.3); k.closePath();
    k.moveTo(1.9, -11.6); k.lineTo(2.95, -9); k.lineTo(2.5, -7.4); k.lineTo(1.7, -8); k.lineTo(1.1, -7.2); k.lineTo(0.5, -11.3); k.closePath();
    k.fillStyle = "#7a4426"; k.fill(); k.strokeStyle = TINTE; k.lineWidth = 0.35; k.stroke();
    kerben(k, "#d18c4c", [[-2.4, -9.8, -2, -8.2, 0.16], [-1.4, -10.6, -1.3, -8.6, 0.14], [2.4, -9.8, 2, -8.2, 0.16], [1.4, -10.6, 1.3, -8.6, 0.14]]);
    // Um den Leib gewickelter Riemen
    const um = Math.min(3, Math.max(0, Math.abs(wickel) / TAU - K.FREI * 0.75) + (wirr > 0 ? 1.2 : 0));
    for (let i = 0; i < um; i += 1) {
      const y = -5.7 - i * 1.5, a = Math.min(1, um - i);
      k.globalAlpha = a;
      k.beginPath(); k.moveTo(-3.5, y - 0.4); k.quadraticCurveTo(0, y + 1.3, 3.5, y - 0.5);
      k.strokeStyle = TINTE; k.lineWidth = 1.7; k.stroke(); k.strokeStyle = "#a63c1f"; k.lineWidth = 1.05; k.stroke();
      k.fillStyle = "#ffd98a"; for (let j = -1; j <= 1; j += 1) { k.beginPath(); k.arc(j * 1.9, y + 0.42 - Math.abs(j) * 0.35, 0.24, 0, TAU); k.fill(); }
      k.globalAlpha = 1;
    }
    // Der Kopf: Bart, Hut mit Feder – wer nach oben läuft, zeigt den Rücken
    const hinten = neigY < -0.45 && Math.abs(neig) < 0.75;
    k.save();
    k.translate(neig * 0.5, -12.9); k.rotate(neig * 0.16 + (wirr > 0 ? Math.sin(state.zeit * 22) * 0.2 : 0));
    k.beginPath(); k.arc(0, 0, 1.75, 0, TAU); k.fillStyle = hinten ? "#5a2f1c" : "#f2b98a"; k.strokeStyle = TINTE; k.lineWidth = 0.6; k.stroke(); k.fill();
    if (!hinten) {
      k.fillStyle = "#6b3820"; k.beginPath(); k.moveTo(-1.6, 0.1); k.quadraticCurveTo(-1.3, 2.6, blick * 0.5, 2.7); k.quadraticCurveTo(1.4, 2.5, 1.6, 0.1); k.quadraticCurveTo(blick * 0.3, 1.1, -1.6, 0.1); k.fill();
      k.fillStyle = TINTE; k.beginPath(); k.arc(blick * 0.95, -0.35, 0.24, 0, TAU); k.arc(blick * 0.05, -0.35, 0.24, 0, TAU); k.fill();
      k.fillStyle = "#e58a63"; k.beginPath(); k.arc(blick * 0.75, 0.3, 0.42, 0, TAU); k.fill();
    }
    // Schal am Hals
    k.fillStyle = "#e8382a"; k.beginPath(); k.ellipse(0, 1.9, 2, 0.72, 0, 0, TAU); k.fill(); k.strokeStyle = TINTE; k.lineWidth = 0.3; k.stroke();
    k.beginPath(); k.ellipse(0, -0.95, 2.85, 0.78, 0, 0, TAU); k.moveTo(-1.65, -1); k.quadraticCurveTo(-1.7, -3.3, -0.3, -3.1); k.quadraticCurveTo(0.2, -2.8, 0.6, -3.1); k.quadraticCurveTo(1.7, -3.2, 1.65, -1); k.closePath();
    k.strokeStyle = RAND; k.lineWidth = 0.9; k.stroke(); k.strokeStyle = TINTE; k.lineWidth = 0.55; k.stroke();
    k.fillStyle = "#2a1c52"; k.fill();
    kerben(k, "#8f7fe0", [[-1.2, -1.6, -0.9, -2.8, 0.16], [-2.2, -1.1, 0.4, -1.25, 0.12]]);
    k.fillStyle = "#e8382a"; k.fillRect(-1.6, -1.75, 3.2, 0.5);
    kerben(k, "#fff4d6", [[-blick * 1.3, -1.6, -blick * 2.7, -4.4, 0.3, 0.4]]);
    k.restore();
    // Arme: beide Hände am Riemen
    const ax = hx * 3.3, ay = -8.4 + hy * 2.3;
    for (const q of [-1, 1]) {
      k.beginPath(); k.moveTo(q * 2, -10.6); k.quadraticCurveTo(q * 2.9 + hx, -8.6 + hy * 0.6, ax + q * 0.35, ay);
      k.strokeStyle = TINTE; k.lineWidth = 2.05; k.stroke(); k.strokeStyle = q > 0 ? "#fbf4e4" : "#d9d0f0"; k.lineWidth = 1.3; k.stroke();
    }
    k.beginPath(); k.arc(ax, ay, 0.82, 0, TAU); k.fillStyle = "#f2b98a"; k.fill(); k.strokeStyle = TINTE; k.lineWidth = 0.4; k.stroke();
    k.restore();
    void vorn;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: die Ebene der Figuren
  // ---------------------------------------------------------------------------
  const SCHRIFT = '"Arial Black", "Segoe UI Black", system-ui, -apple-system, "Segoe UI", sans-serif';
  const reihe = [];        // was der Tiefe nach gezeichnet wird: { y, art, ding }
  let reiheN = 0;
  function einreihen(y, art, ding) {
    let q = reihe[reiheN];
    if (!q) { q = { y: 0, art: 0, ding: null }; reihe[reiheN] = q; }
    q.y = y; q.art = art; q.ding = ding;
    let i = reiheN;
    reiheN += 1;
    while (i > 0 && reihe[i - 1].y > q.y) { reihe[i] = reihe[i - 1]; i -= 1; }
    reihe[i] = q;
  }

  function schatten(x, y, r, a) {
    const b = bild(`schatten:${Math.round(r * view.m)}`, r * 2 * view.m, r * 1.1 * view.m, (k, w, h) => {
      k.fillStyle = "rgba(8, 6, 32, 0.62)";
      k.beginPath(); k.ellipse(w / 2, h / 2, w * 0.48, h * 0.46, 0, 0, TAU); k.fill();
    });
    g.globalAlpha = a;
    g.drawImage(b, Math.round(x - b.width / 2), Math.round(y - b.height / 2));
    g.globalAlpha = 1;
  }

  // Wo ein Geist in diesem Bild steht (rest ms nach dem letzten Schritt).
  const restSek = () => (state.endet || state.S.starr > 0 || state.phase === "bereit" ? 0 : state.rest / 1000);

  // Wie gut man einen Geist im Nebel sieht (0,1–1).
  function sicht(F) {
    const n = nebelBei(F.x, F.y);
    return n < 0.05 ? 1 : clamp(1.15 - n * 1.25, 0.05, 1);
  }

  function zeichneGeist(F) {
    const m = view.m, z = state.zeit, r = restSek();
    const x = F.x + F.vx * r, y = F.y + F.vy * r;
    const sx = SX(x, y), sy = SY(x, y);
    const vx = view.quer ? F.vy : F.vx, vy = view.quer ? -F.vx : F.vy;
    let i = 0, spiegel = 1, dreh = 0, sw = 1, sh = 1, hoch = 0, a = 1;
    if (F.z === "kommt") { const u = clamp((F.t + state.rest) / K.KOMMT_MS, 0, 1); a = u * u; sh = 0.4 + 0.6 * u; sw = 1.5 - 0.5 * u; }
    if (F.art === "irr") {
      i = Math.floor(z * 11 + F.w * 8) % 8;
      hoch = 1.2 + Math.sin(z * 3.4 + F.w * 9) * 0.6;
      dreh = clamp(vx * 0.012, -0.35, 0.35);
    } else if (F.art === "hetz") {
      i = Math.floor(z * 15 + F.w * 6) % 6;
      spiegel = vx < 0 ? -1 : 1;
      dreh = clamp(vy * 0.006, -0.3, 0.3) * spiegel;
    } else if (F.art === "maske") {
      const an = F.z === "zuckt" || F.z === "stoss";
      i = an ? 1 : 0;
      hoch = 1 + Math.sin(z * 2.6 + F.w * 9) * 0.7;
      dreh = clamp(vx * 0.01, -0.4, 0.4) + Math.sin(z * 2 + F.w * 7) * 0.05;
      if (F.z === "zuckt") { const u = F.t / K.M_ZUCKT; sw = 1 + 0.22 * u; sh = 1 - 0.14 * u; dreh += Math.sin(z * 55) * 0.06; }
      if (F.z === "stoss") { sw = 0.9; sh = 1.14; }
    } else if (F.art === "geiss") {
      i = F.z === "zielt" ? 1 : F.z === "stoss" ? 2 : F.z === "muede" ? 3 : 0;
      const wx = F.z === "da" || F.z === "kommt" ? state.S.x - F.x : F.zx, wy = F.z === "da" || F.z === "kommt" ? state.S.y - F.y : F.zy;
      const bx = view.quer ? wy : wx;
      spiegel = bx < 0 ? -1 : 1;
      if (F.z === "da") { hoch = Math.abs(Math.sin(z * 7 + F.w * 5)) * 0.9; dreh = Math.sin(z * 7 + F.w * 5) * 0.05; }
      if (F.z === "zielt") { sw = 1 + Math.sin(z * 40) * 0.02; sh = 0.94; }
      if (F.z === "muede") { sh = 0.95 + Math.sin(z * 8) * 0.03; }
    } else {
      i = F.leben < 2 ? 1 : 0;
      const t = z * 3 + F.w * 6;
      hoch = Math.abs(Math.sin(t)) * 0.8; dreh = Math.sin(t) * 0.055;
      if (F.wankt > 0) { dreh += Math.sin(z * 30) * 0.12 * (F.wankt / K.B_WANKT); sw = 1.06; sh = 0.94; }
    }
    // Am Schluss sieht man, wer es war: Er wächst über ihn, die anderen verblassen.
    if (state.endet) {
      const u = clamp((z - state.endet) * 3, 0, 1);
      if (F === state.S.wer) { sw *= 1 + 0.35 * u; sh *= 1 + 0.35 * u; hoch += 5 * u; dreh += Math.sin(z * 26) * 0.07 * u; } else a *= 1 - 0.75 * u;
    }
    const s0 = state.endet && F === state.S.wer ? 1 : sicht(F);
    schatten(sx, sy, F.r * 1.25, 0.8 * a * s0);
    const b = geistBild(F.art, i);
    const c = Math.cos(dreh), s = Math.sin(dreh);
    if (s0 < 0.99) {
      // Im Nebel: nur die Augen glimmen
      const ho = F.art === "bozen" ? 12.4 : F.art === "geiss" ? 14 : F.art === "maske" ? 8 : F.art === "hetz" ? 4.5 : 4.5;
      const w = F.art === "bozen" ? 3 : 1.5;
      g.fillStyle = "#ff7a2a";
      g.globalAlpha = (1 - s0) * a;
      g.beginPath(); g.arc(sx - w * m, sy - (ho + hoch) * m, m * 0.62, 0, TAU); g.arc(sx + w * m, sy - (ho + hoch) * m, m * 0.62, 0, TAU); g.fill();
    }
    g.globalAlpha = a * s0;
    g.setTransform(c * sw * spiegel, s * sw * spiegel, -s * sh, c * sh, sx, sy - hoch * m);
    g.drawImage(b, -b.fx, -b.fy);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
  }

  // Die Linie der Schnabelgeiss im Schnee: Sie füllt sich, dann schiesst sie vor.
  function zeichneZiele(S) {
    const m = view.m;
    if (state.endet && state.zeit - state.endet > 0.3) return;
    for (const F of S.F) {
      if (F.art !== "geiss" || (F.z !== "zielt" && F.z !== "stoss")) continue;
      const ziel = (F.neu ? K.G_ZIEL0 : K.G_ZIEL) * Math.max(0.55, 1 - S.ms / 1000 * 0.0035);
      const u = F.z === "stoss" ? 1 : clamp((F.t + state.rest) / ziel, 0, 1);
      const l = 66, a = F.z === "stoss" ? 0.5 * (1 - F.t / K.G_STOSS_MS) : 0.35 + 0.5 * u;
      const x0 = SX(F.x, F.y), y0 = SY(F.x, F.y), x1 = SX(F.x + F.zx * l, F.y + F.zy * l), y1 = SY(F.x + F.zx * l, F.y + F.zy * l);
      g.globalAlpha = a;
      g.fillStyle = u >= K.G_FEST ? "#ff4a2a" : "#ffb52e";
      g.beginPath();
      const n = 9;
      const dx = (x1 - x0) / n, dy = (y1 - y0) / n, w = 1.1 * m * (0.6 + u * 0.8);
      const e = Math.hypot(dx, dy) || 1, nx = -dy / e, ny = dx / e;
      for (let i = 1; i <= Math.ceil(n * Math.min(1, 0.35 + u)); i += 1) {
        const ax = x0 + dx * i, ay = y0 + dy * i;
        g.moveTo(ax + dx * 0.42, ay + dy * 0.42);
        g.lineTo(ax - dx * 0.2 + nx * w * 1.6, ay - dy * 0.2 + ny * w * 1.6);
        g.lineTo(ax, ay);
        g.lineTo(ax - dx * 0.2 - nx * w * 1.6, ay - dy * 0.2 - ny * w * 1.6);
      }
      g.fill();
      g.globalAlpha = 1;
    }
  }

  // Zerrissene Geister: das Bild in zwei Hälften, die auseinanderfliegen.
  function zeichneRisse() {
    const m = view.m;
    for (const r of state.risse) {
      const u = r.t / 0.55, a = 1 - u;
      const b = geistBild(r.art, r.art === "bozen" || r.art === "maske" ? 1 : 0);
      const v = Math.hypot(r.vx, r.vy) || 1;
      const vx = (view.quer ? r.vy : r.vx) / v, vy = (view.quer ? -r.vx : r.vy) / v;
      const x = SX(r.x, r.y), y = SY(r.x, r.y);
      const hoehe = b.fy * 0.5;
      for (const q of [-1, 1]) {
        const w = q * u * (1.1 + r.w), weit = (4 + 15 * (1 - (1 - u) * (1 - u))) * m;
        const px = x + (vx * weit + -vy * q * weit * 0.45), py = y - hoehe + (vy * weit + vx * q * weit * 0.45) - Math.sin(u * 3) * 3 * m;
        const k = 1 + u * 0.25;
        g.globalAlpha = a;
        g.setTransform(Math.cos(w) * k, Math.sin(w) * k, -Math.sin(w) * k, Math.cos(w) * k, px, py);
        const halb = Math.round(b.width / 2);
        if (q < 0) g.drawImage(b, 0, 0, halb, b.height, -b.fx, -b.fy + hoehe, halb, b.height);
        else g.drawImage(b, halb, 0, b.width - halb, b.height, -b.fx + halb, -b.fy + hoehe, b.width - halb, b.height);
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
    }
  }

  // Der Schwung der Glocke: eine Sichel aus Licht hinter ihr, vorn so breit wie
  // die Glocke, hinten spitz – darin gestochene Linien wie im Holz.
  const GLOCKE_HOCH = 6.5;
  const SPUR_S = 0.26;
  const sichel = Array.from({ length: SPUR_MAX }, () => ({ x: 0, y: 0, nx: 0, ny: 0, u: 0 }));
  let sichelN = 0;
  function sichelBauen() {
    const m = view.m, z = state.zeit;
    sichelN = 0;
    let weg = 0;
    for (let i = 0; i < SPUR_MAX; i += 1) {
      const p = state.spur[(state.spurN - i + SPUR_MAX) % SPUR_MAX];
      const alt = (z - p.t) / SPUR_S;
      if (alt >= 1 || p.v <= 0) break;
      const x = SX(p.x, p.y), y = SY(p.x, p.y) - (GLOCKE_HOCH - 5) * m;
      if (sichelN) {
        const v = sichel[sichelN - 1], l = Math.hypot(x - v.x, y - v.y);
        if (l < 0.6 * m) continue;
        weg += l;
      }
      const q = sichel[sichelN];
      q.x = x; q.y = y; q.u = alt;
      sichelN += 1;
    }
    if (sichelN < 2 || weg < 4 * m) { sichelN = 0; return; }
    // Glätten: ein Zug, keine Zacken.
    for (let k = 0; k < 2; k += 1) {
      let vx = sichel[0].x, vy = sichel[0].y;
      for (let i = 1; i < sichelN - 1; i += 1) {
        const q = sichel[i], n = sichel[i + 1], x = q.x, y = q.y;
        q.x = (vx + 2 * x + n.x) / 4; q.y = (vy + 2 * y + n.y) / 4;
        vx = x; vy = y;
      }
    }
    for (let i = 0; i < sichelN; i += 1) {
      const a = sichel[Math.max(0, i - 1)], b = sichel[Math.min(sichelN - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      sichel[i].nx = -(b.y - a.y) / l; sichel[i].ny = (b.x - a.x) / l;
      // Auch der Ort der letzten Punkte zählt: gleichmässig spitz auslaufen.
      sichel[i].u = Math.max(sichel[i].u, i / (sichelN - 1));
    }
  }
  // Ein Band von ab0 bis ab1 quer zur Bahn (in Einheiten, −1 bis 1 über die Breite).
  function band(ab0, ab1, breit, bis) {
    const m = view.m;
    g.beginPath();
    for (let i = 0; i < sichelN; i += 1) { const p = sichel[i], b = breit * m * Math.sqrt(Math.max(0, 1 - p.u / bis)) * ab0; if (i) g.lineTo(p.x + p.nx * b, p.y + p.ny * b); else g.moveTo(p.x + p.nx * b, p.y + p.ny * b); }
    for (let i = sichelN - 1; i >= 0; i -= 1) { const p = sichel[i], b = breit * m * Math.sqrt(Math.max(0, 1 - p.u / bis)) * ab1; g.lineTo(p.x + p.nx * b, p.y + p.ny * b); }
    g.closePath(); g.fill();
  }
  function zeichneSpur() {
    if (state.endet) return;
    sichelBauen();
    if (!sichelN || state.glut < 0.05) return;
    const B = K.RB * (0.6 + 0.4 * Math.min(1, state.glut * 1.6));
    g.globalAlpha = Math.min(0.95, state.glut * 2.2);
    g.fillStyle = TINTE; band(-1.18, 1.18, B, 1.04);
    g.fillStyle = "#ff8a1f"; band(-1, 1, B, 1);
    g.fillStyle = "#ffc93f"; band(-0.78, 0.86, B, 0.86);
    g.fillStyle = "#fff6cf"; band(-0.12, 0.66, B, 0.62);
    g.fillStyle = "#b8400f"; band(-0.62, -0.5, B, 0.95); band(-0.3, -0.22, B, 0.8); band(0.76, 0.84, B, 0.9);
    g.globalAlpha = 1;
  }

  function zeichneRiemenUndGlocke(vorn) {
    const b = jetzt, m = view.m, S = state.S;
    const fx = SX(b.x, b.y), fy = SY(b.x, b.y), gx = SX(b.bx, b.by), gy0 = SY(b.bx, b.by);
    const dx = gx - fx, dy = gy0 - fy, d = Math.hypot(dx, dy) || 1;
    const hx = dx / d, hy = dy / d;
    const v = kern.tempo(b);
    // Je schneller, desto höher fliegt sie; ihr Mund zeigt nach aussen.
    const zug = clamp(d / m / K.L0, 0, 1) * clamp(v / 90, 0, 1);
    const hoch = GLOCKE_HOCH + zug * 2.5;
    const x1 = fx + hx * 3.3 * m + state.neig * 2.4 * m, y1 = fy - 8.4 * m + hy * 2.3 * m;
    const x2 = gx, y2 = gy0 - hoch * m;
    const slack = Math.max(0, 1 - d / m / kern.laenge(S)) * 5 * m;
    const w = Math.atan2(-hx * zug, 0.55 + hy * zug * 0.9 + (1 - zug) * 0.6);
    if (state.endet) return;
    // Der Riemen: breites Leder mit Messingnieten
    g.lineCap = "round";
    g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + slack, x2, y2);
    g.strokeStyle = TINTE; g.lineWidth = 2.3 * m; g.stroke();
    g.strokeStyle = "#ffe0a0"; g.lineWidth = 1.7 * m; g.stroke();
    g.strokeStyle = "#a63c1f"; g.lineWidth = 1.15 * m; g.stroke();
    g.fillStyle = "#ffd98a";
    const n = Math.max(1, Math.round(d / m / 3));
    g.beginPath();
    for (let i = 1; i < n; i += 1) {
      const u = i / n, a = (1 - u) * (1 - u), c = 2 * u * (1 - u), e = u * u;
      const px = a * x1 + c * (x1 + x2) / 2 + e * x2, py = a * y1 + c * ((y1 + y2) / 2 + slack) + e * y2;
      g.moveTo(px + 0.34 * m, py); g.arc(px, py, 0.34 * m, 0, TAU);
    }
    g.fill();
    const glut = state.glut;
    if (glut > 0.03) scheinAuf("255, 176, 60", x2 - Math.sin(w) * 5 * m, y2 + Math.cos(w) * 5 * m, 13, glut * 0.75);
    const t = treichelBild(glut > 0.35 ? 1 : 0);
    const st = 1 + state.laut * 0.08;
    g.setTransform(Math.cos(w) * st, Math.sin(w) * st, -Math.sin(w) * st, Math.cos(w) * st, x2, y2);
    g.drawImage(t, -t.fx, -t.fy);
    g.setTransform(1, 0, 0, 1, 0, 0);
    void vorn;
  }

  function zeichneFigur() {
    const b = jetzt, m = view.m;
    const x = SX(b.x, b.y), y = SY(b.x, b.y);
    const dx = SX(b.bx, b.by) - x, dy = SY(b.bx, b.by) - y, d = Math.hypot(dx, dy) || 1;
    const vorn = dy >= 0;
    const tot = state.endet ? clamp((state.zeit - state.endet) * 3.2, 0, 1) : 0;
    schatten(x, y, 4.2, 0.85);
    schatten(SX(b.bx, b.by), SY(b.bx, b.by), 3.2, state.endet ? 0 : 0.7);
    if (!vorn) zeichneRiemenUndGlocke(false);
    g.save();
    g.translate(x, y);
    g.scale(m, m);
    trychlerMalen(g, dx / d, dy / d, {
      gang: state.gang, neig: state.neig, neigY: state.neigY, blick: state.blick, lauf: clamp(Math.hypot(b.vx, b.vy) / 40, 0, 1),
      wickel: b.wickel, wirr: state.S.wirr, tot, vorn,
    });
    g.restore();
    if (vorn) zeichneRiemenUndGlocke(true);
    // Die Glocke liegt nach dem Sturz im Schnee.
    if (state.endet) {
      const u = state.zeit - state.endet, t = treichelBild(0), w = 1.35 + Math.sin(u * 18) * 0.3 * Math.max(0, 1 - u * 1.6);
      const gx = SX(b.bx, b.by), gy = SY(b.bx, b.by);
      g.setTransform(Math.cos(w), Math.sin(w), -Math.sin(w), Math.cos(w), gx + 3 * m, gy - 3 * m);
      g.drawImage(t, -t.fx, -t.fy);
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
  }

  function zeichneTeile() {
    const m = view.m;
    for (const p of state.teile) {
      if (!p.da) continue;
      const k = p.t / p.leben, a = k < 0.6 ? 1 : (1 - k) / 0.4;
      const x = SX(p.x, p.y), y = SY(p.x, p.y) - p.z * m;
      g.globalAlpha = a;
      g.fillStyle = p.farbe;
      const r = p.r * m;
      if (p.art === 0) {
        // Ein Funke: ein kurzer Stich in Flugrichtung
        const vx = view.quer ? p.vy : p.vx, vy = (view.quer ? -p.vx : p.vy) - p.vz * 0.7, l = Math.hypot(vx, vy) || 1, q = r * (1.4 + l * 0.05);
        g.beginPath(); g.moveTo(x + (vx / l) * q, y + (vy / l) * q); g.lineTo(x - (vy / l) * r * 0.42, y + (vx / l) * r * 0.42); g.lineTo(x - (vx / l) * q, y - (vy / l) * q); g.lineTo(x + (vy / l) * r * 0.42, y - (vx / l) * r * 0.42); g.fill();
      } else if (p.art === 3) {
        // Ein Fetzen Geisterlicht: ein Häkchen, das sich dreht.
        const w = p.w * 0.6, q = r * (1.1 + k * 0.9), c = Math.cos(w) * q, s = Math.sin(w) * q;
        g.beginPath(); g.moveTo(x - c * 1.5, y - s * 1.5); g.quadraticCurveTo(x - s * 1.7, y + c * 1.7, x + c * 1.5, y + s * 1.5); g.quadraticCurveTo(x - s * 0.7, y + c * 0.7, x - c * 1.5, y - s * 1.5); g.fill();
      } else {
        const c = Math.cos(p.w) * r, s = Math.sin(p.w) * r, h = p.art === 2 ? 0.4 : 0.8;
        g.beginPath(); g.moveTo(x + c, y + s); g.lineTo(x - s * h, y + c * h); g.lineTo(x - c, y - s); g.lineTo(x + s * h, y - c * h); g.fill();
      }
    }
    g.globalAlpha = 1;
  }

  // Der Schnee, der fällt: drei Tiefen, vorn gross und schnell.
  function flockenNeu() {
    state.flocken = [];
    const n = clamp(Math.round((view.cssW * view.cssH) / 9000), 34, 90);
    for (let i = 0; i < n; i += 1) state.flocken.push({ x: Math.random(), y: Math.random(), t: 0.35 + Math.random() * 0.9, w: Math.random() * TAU });
  }
  function zeichneSchnee(dt) {
    const d = view.dpr, W = view.pw, H = view.ph;
    const wind = [0.012, 0.03, -0.05, 0.07][state.ort];
    g.fillStyle = state.ort === 3 ? "#ffd9c4" : "#ffffff";
    g.beginPath();
    for (const f of state.flocken) {
      f.y += dt * f.t * 0.09; f.x += dt * (wind * f.t + Math.sin(state.zeit * 0.9 + f.w) * 0.012);
      if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
      if (f.x > 1.02) f.x = -0.02; else if (f.x < -0.02) f.x = 1.02;
      const x = f.x * W, y = f.y * H, r = f.t * 1.75 * d;
      g.moveTo(x, y - r); g.lineTo(x + r * 0.62, y); g.lineTo(x, y + r); g.lineTo(x - r * 0.62, y);
    }
    g.globalAlpha = 0.72;
    g.fill();
    g.globalAlpha = 1;
  }

  function zeichneZettel() {
    const d = view.dpr;
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (const z of state.zettel) {
      const u = z.t, auf = u < 0.12 ? 0.5 + (u / 0.12) * 0.75 : u < 0.2 ? 1.25 - ((u - 0.12) / 0.08) * 0.25 : 1;
      const px = Math.round((17 + Math.min(z.n, 8) * 3.6) * d * clamp(view.s / 4.4, 0.92, 1.5));
      const x = clamp(view.ox + z.qx * view.m, 30 * d, view.pw - 30 * d), y = Math.max((view.frei + 20) * d, view.oy + (z.qy - 10 - u * 9) * view.m);
      g.globalAlpha = clamp((1 - u) * 3, 0, 1);
      g.font = `900 ${Math.round((px * auf) / 2) * 2}px ${SCHRIFT}`;
      g.lineWidth = px * 0.24; g.strokeStyle = TINTE; g.strokeText(z.text, x, y);
      g.fillStyle = z.n >= 4 ? "#ff7a2a" : z.n >= 2 ? "#ffc93f" : "#ffffff";
      g.fillText(z.text, x, y);
    }
    g.globalAlpha = 1;
  }

  // Der Name des Orts, wenn der Zug dort ankommt.
  function zeichneTafel() {
    const T = state.tafel;
    if (!T) return;
    const d = view.dpr, u = T.t;
    const a = clamp(Math.min(u * 4, (2.4 - u) * 2.2), 0, 1);
    const px = Math.round(clamp(view.cssW * 0.08, 26, 46) * d);
    const y = Math.max((view.frei + 30) * d, view.oy - 4 * view.m) + px * 1.4;
    g.globalAlpha = a;
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    g.font = `900 ${px}px ${SCHRIFT}`;
    g.lineWidth = px * 0.3; g.strokeStyle = TINTE; g.strokeText(T.text, view.pw / 2, y);
    g.fillStyle = "#fff1d0"; g.fillText(T.text, view.pw / 2, y);
    g.globalAlpha = 1;
  }

  function zeichneHinweis() {
    const H = state.hinweis;
    if (!H || state.endet) return;
    const d = view.dpr, u = H.t, a = clamp(Math.min(u * 5, (H.sek - u) * 3), 0, 1);
    const px = Math.round(15 * d * clamp(view.s / 4.4, 1, 1.35));
    const y0 = view.oy + view.qh * view.m * 0.86;
    g.globalAlpha = a;
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    g.font = `800 ${px}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    H.zeilen.forEach((t, i) => {
      const y = y0 + i * px * 1.25;
      g.lineWidth = px * 0.34; g.strokeStyle = "rgba(11, 10, 38, 0.92)"; g.strokeText(t, view.pw / 2, y);
      g.fillStyle = "#fff6de"; g.fillText(t, view.pw / 2, y);
    });
    g.globalAlpha = 1;
  }

  // Die Gegner (Platz 1, Bestmarke, im Live-Modus die anderen): ein kleines
  // Licht mit Namen, wo ihr Trychler ging.
  function zeichneGegner() {
    if (!gegner || state.phase === "bereit") return;
    const orteG = window.LernappGeist?.orte?.(gegner) || [];
    if (!orteG.length) return;
    const m = view.m, sichtbar = orteG.filter((o) => !o.ziel);
    for (const o of sichtbar) {
      const x = SX(o.a / K.QU, o.b / K.QU), y = SY(o.a / K.QU, o.b / K.QU);
      g.beginPath(); g.arc(x, y - 2 * m, Math.max(2, 1.5 * m), 0, TAU);
      g.fillStyle = "rgba(255, 255, 255, 0.35)"; g.fill();
      g.lineWidth = Math.max(1, 0.4 * m); g.strokeStyle = o.farbe || "rgba(255, 255, 255, 0.7)"; g.stroke();
    }
    const dpr = view.dpr;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    window.LernappGeist.namen(g, sichtbar.map((o) => ({ ...o, sx: SX(o.a / K.QU, o.b / K.QU) / dpr, sy: SY(o.a / K.QU, o.b / K.QU) / dpr + 6 })), { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  // Ohne WebGL: die Klangwellen als gestochene Ringe, der Nebel als Schwaden.
  let lichtBlatt = null;
  function lichtFleck(H, x, y, r, a) {
    if (a <= 0.02) return;
    const je = H.teiler * view.dpr, n = Math.max(8, Math.round(r / je)), q = n * 2;
    if (!lichtBlatt) { const c = document.createElement("canvas"); c.width = 2; c.height = 2; lichtBlatt = { c, k: c.getContext("2d"), n: 0, maske: new Map() }; }
    if (lichtBlatt.c.width < q) { lichtBlatt.c.width = q; lichtBlatt.c.height = q; }
    if (!lichtBlatt.maske.has(n)) {
      if (lichtBlatt.maske.size > 6) lichtBlatt.maske.clear();
      const c = document.createElement("canvas"); c.width = q; c.height = q;
      const k = c.getContext("2d"), lg = k.createRadialGradient(n, n, 0, n, n, n);
      lg.addColorStop(0, "#000"); lg.addColorStop(0.5, "rgba(0, 0, 0, 0.85)"); lg.addColorStop(0.8, "rgba(0, 0, 0, 0.3)"); lg.addColorStop(1, "rgba(0, 0, 0, 0)");
      k.fillStyle = lg; k.fillRect(0, 0, q, q);
      lichtBlatt.maske.set(n, c);
    }
    const k = lichtBlatt.k, sx = Math.round((x - ruck.x) / je) - n, sy = Math.round((y - ruck.y) / je) - n;
    k.globalCompositeOperation = "source-over";
    k.clearRect(0, 0, q, q);
    k.drawImage(H.c, -sx, -sy);
    k.globalCompositeOperation = "destination-in";
    k.drawImage(lichtBlatt.maske.get(n), 0, 0);
    g.globalAlpha = Math.min(1, a);
    g.drawImage(lichtBlatt.c, 0, 0, q, q, sx * je + ruck.x, sy * je + ruck.y, q * je, q * je);
    g.globalAlpha = 1;
  }
  function grundAuf(c) {
    if (c.width === view.pw && c.height === view.ph) g.drawImage(c, ruck.x, ruck.y);
    else g.drawImage(c, ruck.x, ruck.y, view.pw, view.ph);
  }
  // Der Nebel: das Gitter als kleines Bild, weich darübergezogen.
  let schwaden = null;
  function nebel2D() {
    const w = gitter.w, h = gitter.h, m = view.m;
    if (!schwaden || schwaden.c.width !== w || schwaden.c.height !== h) {
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const k = c.getContext("2d");
      schwaden = { c, k, bild: k.createImageData(w, h) };
    }
    const px = schwaden.bild.data, f = FARBEN[state.ort].nebel, R = rauschen(), z = state.zeit;
    for (let y = 0; y < h; y += 1) {
      const ry = (Math.floor(y * 2.1 + z * 0.8) & (RN - 1)) * RN;
      const rand = Math.min(1, y / 14, (h - 1 - y) / 6);      // oben und unten läuft er aus
      for (let x = 0; x < w; x += 1) {
        const n = gitter.nebel[y * w + x], i = (y * w + x) * 4;
        if (n < 0.01) { px[i + 3] = 0; continue; }
        const r = R[(ry + (Math.floor(x * 1.3 + z * 2.4) & (RN - 1))) * 4] / 255;
        const l = 170 + r * 70;
        px[i] = f[0] * l; px[i + 1] = f[1] * l; px[i + 2] = f[2] * l;
        px[i + 3] = 255 * rand * Math.min(0.86, n * (0.55 + r * 0.6));
      }
    }
    schwaden.k.putImageData(schwaden.bild, 0, 0);
    g.imageSmoothingEnabled = true;
    g.drawImage(schwaden.c, view.ox + ruck.x - UEBER * m, view.oy + ruck.y - UEBER * m, w * ZELLE * m, h * ZELLE * m);
  }
  function grund2D() {
    const W = state.wechsel, a = ortGrund(state.ort);
    if (W) {
      const r = wechselRadius() * view.m;
      grundAuf(ortGrund(W.von));
      g.save(); g.beginPath(); g.arc(SX(W.x, W.y), SY(W.x, W.y), Math.max(1, r), 0, TAU); g.clip();
      grundAuf(a); g.restore();
    } else grundAuf(a);
    const b = jetzt, m = view.m, H = orte.hell[state.ort], je = H.teiler * view.dpr;
    // Das Licht: Aus dem hellen Schnee ein weicher Fleck um Figur und Glocke …
    lichtFleck(H, SX(b.x, b.y), SY(b.x, b.y), 27 * m, state.endet ? 0.25 : 0.95);
    if (state.glut > 0.1) lichtFleck(H, SX(b.bx, b.by), SY(b.bx, b.by), 21 * m, state.glut);
    // … und Ringe, wo die Klangwellen durchfahren.
    for (const w of state.wellen) {
      const k = 1 - w.t / (w.art === 1 ? 2.4 : 1.15);
      if (k <= 0.02) continue;
      g.setTransform(je, 0, 0, je, ruck.x, ruck.y);
      g.strokeStyle = H.muster;
      for (let i = 0; i < 3; i += 1) {
        g.globalAlpha = clamp(k * (0.4 + 0.6 * k) * w.kraft * (0.3 + i * 0.16), 0, 1);
        g.lineWidth = ((11 - i * 3.4) * m) / je;
        g.beginPath(); g.arc((SX(w.x, w.y) - ruck.x) / je, (SY(w.x, w.y) - ruck.y) / je, Math.max(1, w.r * m) / je, 0, TAU); g.stroke();
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    g.globalAlpha = 1;
    if (kern.nebel(state.S.ms) > 0.02 && state.phase !== "bereit") nebel2D();
    if (state.endet) { g.globalAlpha = todAnteil() * 0.55; g.fillStyle = "#0b0a26"; g.fillRect(0, 0, view.pw, view.ph); g.globalAlpha = 1; }
  }

  let bildZuletzt = 0;
  function zeichnen() {
    if (!g || !state.S || !view.pw || !jetzt) return;
    const S = state.S;
    const dt = clamp(state.zeit - bildZuletzt, 0, 0.05);
    bildZuletzt = state.zeit;
    const wack = ruhig() ? 0 : state.stoss * state.stoss * 1.25 * view.m;
    ruck.x = wack ? Math.round(Math.sin(state.zeit * 71) * wack) : 0;
    ruck.y = wack ? Math.round(Math.cos(state.zeit * 57) * wack) : 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    if (licht.ok) { schnittMalen(); g.clearRect(0, 0, view.pw, view.ph); } else grund2D();
    if (!state.flocken.length) flockenNeu();
    zeichneZiele(S);
    // Der Tiefe nach: Fackeln, Geister, der Trychler
    reiheN = 0;
    for (const f of fackeln()) einreihen(SY(f.x, f.y), 0, f);
    // Am Schluss steht hinter ihm, wer ihn erwischt hat.
    for (const q of S.F) einreihen(state.endet && q === S.wer ? SY(jetzt.x, jetzt.y) - 0.5 : SY(q.x, q.y), 1, q);
    einreihen(SY(jetzt.x, jetzt.y), 2, null);
    zeichneSpur();
    for (let i = 0; i < reiheN; i += 1) {
      const q = reihe[i];
      if (q.art === 0) {
        const x = SX(q.ding.x, q.ding.y), y = q.y, b = fackelBild(Math.floor(state.zeit * 12 + q.ding.w * 3) % 8);
        scheinAuf("255, 140, 50", x, y - 11 * view.m, 9, 0.6);
        g.drawImage(b, Math.round(x - b.fx), Math.round(y - b.fy));
      } else if (q.art === 1) zeichneGeist(q.ding);
      else zeichneFigur();
    }
    zeichneRisse();
    zeichneGegner();
    zeichneTeile();
    zeichneSchnee(dt);
    zeichneZettel();
    zeichneTafel();
    zeichneHinweis();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Nacht: Der Zufall hält die Saat
  // (geist.js, zuschauer), die Aufzeichnung sagt Schritt für Schritt, wohin der
  // Finger führte – der Kern rechnet daraus genau dieselbe Runde.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    laufBeginnen();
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
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      const o = lauf.ort(S.ms);
      if (o) {
        if (Math.round(o.c) & ENDE) { S.aus = true; rundeAus(true); break; }
        state.ein = { a: Math.round(o.a), b: Math.round(o.b) };
      }
      kern.schritt(S, state.ein);
      nachSchritt(S);
      n += 1;
    }
    if (state.endet) state.rest = 0;
    else {
      // Zwischen zwei Schritten: die nächste Probe ist, wohin der Finger geht.
      state.rest = clamp(t - S.ms, 0, K.TAKT_MS);
      const o = lauf.ort(S.ms), u = state.rest / K.TAKT_MS;
      if (o && !S.aus) { state.zx = misch(S.zx, Math.round(o.a) / K.QU, u); state.zy = misch(S.zy, Math.round(o.b) / K.QU, u); }
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Vor dem Start: Hinter dem Satz zieht schon ein Trychler durch die Nacht –
  // man sieht die ganze Regel, bevor man sie liest.
  // ---------------------------------------------------------------------------
  function schauNeu() {
    const liste = [];
    const zahl = Math.random;
    for (let i = 0; i < 60; i += 1) {
      const s = Math.floor(zahl() * 4), u = 0.2 + zahl() * 0.6, n = 1 + Math.floor(zahl() * 3);
      for (let j = 0; j < n; j += 1) {
        const q = u + (j - (n - 1) / 2) * 0.075;
        const o = s === 0 ? [K.W * q, -1, 0, 1] : s === 1 ? [K.W + 1, K.H * q, -1, 0] : s === 2 ? [K.W * q, K.H + 1, 0, -1] : [-1, K.H * q, 1, 0];
        liste.push({ t: 100 + i * 2300, art: "irr", x: o[0], y: o[1], nx: o[2], ny: o[3], w: zahl(), dazu: 0 });
      }
    }
    state.S = kern.neuerLauf({ liste, reicheBis() {} });
    state.schau = pilot.pilotNeu({ einfaelle: 18, weit: 18, saat: 1 + Math.floor(zahl() * 1e6) });
  }
  function bereitTakt(dt) {
    state.rest = Math.min(state.rest + dt * 1000, 120);
    while (state.rest >= K.TAKT_MS) {
      state.rest -= K.TAKT_MS;
      const S = state.S;
      const o = pilot.ziel(S, state.schau);
      zielSetzen(o.x, o.y);
      kern.schritt(S, kern.eingabe(state.zx, state.zy));
      for (const e of S.ereignis) schauBild(e);
      if (S.aus || S.ms > 120000) schauNeu();
    }
  }
  // Was die Schau zeigt – stumm.
  function schauBild(e) {
    if (e.art === "schwung") { if (state.laut < 0.55) klangwelle(e.x, e.y, 0.3 + clamp((e.v - K.SCHNELL) / 110, 0, 1) * 0.55); state.laut = 1; }
    else if (e.art === "weg") wegBild(e);
  }

  // Der Lauf selbst beginnt: Ein Schlag fegt die Schau weg.
  function laufBeginnen() {
    const alt = state.S, x = alt.x, y = alt.y;
    for (const F of alt.F) state.risse.push({ art: F.art, x: F.x, y: F.y, vx: F.x - x, vy: F.y - y, t: 0, w: Math.random() });
    state.S = kern.neuerLauf(state.plan);
    state.versatz = { x: x - state.S.x, y: y - state.S.y, t: 0 };
    state.zettel.length = 0;
    state.zx = state.S.x; state.zy = state.S.y;
    state.ein = kern.eingabe(state.zx, state.zy);
    state.rest = 0;
    state.schau = null;
    klangwelle(x, y, 1.3);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Tipp, Klick oder Pfeil – oder im
  // Live-Modus zum gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    laufBeginnen();
    if (zeiger.maus) mausFuehrt();
    shell.setPhase("play");
    gegner?.los();
    kulisseAn();
    ton("trychler.schlag", { laut: 0.45, note: 55 }, 0);
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.plan = kern.neuerPlan(() => zufall.zahl());
    state.phase = "bereit";
    schauNeu();
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.zeit = 0;
    state.rest = 0;
    state.ort = 0;
    state.wechsel = null;
    state.versatz = null;
    state.zx = K.W / 2; state.zy = K.H * 0.6;
    for (const p of state.teile) p.da = false;
    for (const p of state.spur) { p.v = 0; p.t = -9; }
    state.risse.length = 0;
    state.wellen.length = 0;
    state.zettel.length = 0;
    state.stoss = 0;
    state.glut = 0;
    state.laut = 0;
    state.tafel = null;
    state.hinweis = null;
    state.gelernt = {};
    state.tastenZog = false;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    zeiger.id = null;
    tasten.clear();
    bildZuletzt = 0;
    orte.naechst = 0;
    if (gitter.nebel) { gitter.nebel.fill(0); gitter.tritt.fill(0); }
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt tyl-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    // Gleich gross wie vorher? Dann sind Orte und Figuren schon gemalt.
    messen();
    promptSetzen();
    nebenbei(0);
    klangwelle(K.W / 2, K.H * 0.6, 1.5);

    last = performance.now();
    licht.letzt = 0;
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem Start: die ganze Regel.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const wie = state.beruehrung ? "Zieh irgendwo: Der Trychler läuft mit" : "Der Trychler läuft zur Maus (oder mit den Pfeiltasten)";
    const text = `${wie}, seine Glocke schwingt am Riemen hinterher. Nur eine schnelle Glocke vertreibt Geister – lass dich nicht berühren.`;
    if (promptEl.textContent !== text) promptEl.textContent = text;
  }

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

  const GRUND = {
    irr: "Ein Irrlicht hat dich berührt",
    hetz: "Ein Nachthund hat dich erwischt",
    maske: "Eine Maske hat dich erwischt",
    geiss: "Die Schnabelgeiss hat dich erwischt",
    bozen: "Der Bozen hat dich erwischt",
  };

  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    if (state.phase === "bereit") laufBeginnen();
    state.phase = "ende";
    zeiger.id = null;
    tasten.clear();
    const S = state.S;
    const punkte = S.punkte;
    state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const klein = S.vertrieben - S.bozen;
    const rechnung = [{ was: `${klein} ${klein === 1 ? "Geist" : "Geister"}`, punkte: klein }];
    if (S.bozen) rechnung.push({ was: `${S.bozen} Bozen × 3`, punkte: S.bozen * 3 });
    rechnung.push({ was: "Mehrere im selben Schwung", punkte: S.bonus });
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung,
      detail: [
        GRUND[state.grund] || "",
        `${Math.round((S.tick * K.TAKT_MS) / 1000)} s`,
        S.best > 1 ? `bester Schwung ${S.best} Geister` : "",
      ].filter(Boolean).join("\u00a0· "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Trychler",
    area: "geschwindigkeit",
    accent: "#FFB02E",
    accentDark: "#a8521a",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "bellRinger", fassung: FASSUNG, zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "bellRinger", host, art: "tempo", fassung: FASSUNG, alle: true, zufall, uhr: () => (state.S && state.phase !== "bereit" ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Der Finger führt den Trychler um seinen Weg, etwas verstärkt: Er liegt, wo
  // er will. Das Ziel bleibt am Rand des Platzes stehen und rutscht nach –
  // wer umkehrt, kehrt sofort um. Die Maus zeigt den Ort selbst.
  function imFeld(event) {
    const r = canvas.getBoundingClientRect();
    return { x: event.clientX - r.left, y: event.clientY - r.top };
  }
  function mausFuehrt() {
    const o = weltVon(zeiger.x, zeiger.y);
    zielSetzen(o.x, o.y);
  }
  function fingerLos() { zeiger.id = null; }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "zuschauen" || state.phase === "ende" || state.endet) return;
    const p = imFeld(event);
    zeiger.maus = event.pointerType === "mouse";
    zeiger.x = p.x; zeiger.y = p.y;
    zeiger.id = event.pointerId;
    tasten.clear();
    if (state.tastenZog) { state.tastenZog = false; zielSetzen(state.S.x, state.S.y); }
    if (state.phase === "bereit") { if (!shell.live) losGehts(); } else if (zeiger.maus) mausFuehrt();
  });
  // Der Finger darf aus dem Bild gleiten: gelesen wird überall.
  window.addEventListener("pointermove", (event) => {
    if (state.phase !== "spiel" || state.endet || !canvas) return;
    if (event.pointerType === "mouse") {
      const p = imFeld(event);
      zeiger.x = p.x; zeiger.y = p.y;
      zeiger.maus = true;
      tasten.clear();
      state.tastenZog = false;
      if (!state.autopilot) mausFuehrt();
      return;
    }
    if (event.pointerId !== zeiger.id) return;
    const p = imFeld(event), k = verstaerkung();
    const w = wegWelt((p.x - zeiger.x) * k, (p.y - zeiger.y) * k);
    zeiger.x = p.x; zeiger.y = p.y;
    if (!state.autopilot) zielSetzen(state.zx + w.x, state.zy + w.y);
  });
  const fingerWeg = (event) => { if (event.pointerId === zeiger.id && event.pointerType !== "mouse") fingerLos(); };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  window.addEventListener("blur", () => { fingerLos(); tasten.clear(); });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });

  const TASTEN = {
    ArrowLeft: "l", ArrowRight: "r", ArrowUp: "o", ArrowDown: "u",
    a: "l", d: "r", w: "o", s: "u", A: "l", D: "r", W: "o", S: "u",
  };
  document.addEventListener("keydown", (event) => {
    const t = TASTEN[event.key];
    if (!t || event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    zeiger.maus = false;
    if (state.phase === "bereit" && !shell.live) losGehts();
    if (!state.endet) tasten.add(t);
  });
  document.addEventListener("keyup", (event) => {
    const t = TASTEN[event.key];
    if (t) tasten.delete(t);
  });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Der Plan der Nacht als Text: die ersten n Geister – für die Prüfung
  // «dieselbe Welt».
  function kursText(n = 40) {
    state.plan.reicheBis(150000);
    return state.plan.liste.slice(0, n).map((p) => `${p.t} ${p.art} ${p.x.toFixed(2)},${p.y.toFixed(2)} ${p.w.toFixed(4)}`).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappTrychler = {
    K, kern, state, view, pilot, licht, takt, zeichnen, losGehts, kursText,
    get zuschauer() { return zuschauer; },
    // Wo ein Punkt der Welt gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({ x: SX(x, y) / view.dpr, y: SY(x, y) / view.dpr }),
    // Der eingebaute Pilot spielt (true, oder eine Stufe wie pilot.STUFEN.geuebt).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    // Volle Güte des Holzschnitts, auch wo der Prozessor ihn rechnet (für
    // Standbilder und die Vorführung); oder ganz ohne WebGL (für die Prüfung).
    guete(g1) {
      licht.fest = true;
      if (g1 > 0) { licht.guete = g1; licht.w = 0; schnittMessen(); } else lichtAus();
    },
    // Die nächste Runde in einer festen Nacht – und gleich dorthin.
    halte: (saat) => zufall.halte?.(saat),
    neu: startRun,
  };
})();
