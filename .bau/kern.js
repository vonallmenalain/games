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
