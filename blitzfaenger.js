/*
 * blitzfaenger.js – Blitzfänger.
 * ---------------------------------------------------------------------------
 * Ein Bergdorf in der Gewitternacht, von der Seite gesehen: Dächer, ein
 * Bauernhaus, der Stall, die Kirche mit dem Turm, Tannen und Kühe auf der
 * Weide, darüber schwere Wolken und Regen. Aus der Wolke tastet sich der
 * Leitblitz in Stufen herab und verästelt sich, schwach leuchtend. Dann
 * schlägt der Hauptast ein – grell, mit Nachleuchten, und das Dorf ist kurz
 * erhellt.
 *
 * Eine Regel: Ein Tipp setzt den Blitzableiter. Gezählt wird nur, wo (quer
 * über das Dorf); oben oder unten ist gleich – am besten tippt man unten auf
 * die Wiese, dort verdeckt der Finger nichts. Kein Umsetzen: Je Leitblitz
 * steht ein Ableiter, und die Entscheidung zählt. Steht er höchstens K.R
 * neben dem Einschlag, fängt er den Blitz. Sonst schlägt es ein, und ein
 * Leben ist weg (drei hat man); dort brennt es bis zum Schluss.
 *
 * Wer früh setzt, bekommt mehr: Der Wert eines Fangs ist die Zeit, die dem
 * Leitblitz beim Setzen noch blieb – 10 Punkte ganz am Anfang, 1 kurz vor dem
 * Einschlag (wert). Sobald für jeden laufenden Leitblitz ein Ableiter steht,
 * stösst er K.EILE-mal so schnell herab: Wer früh entscheidet, ist schneller
 * durch – und die nächsten Blitze kommen früher.
 *
 * Lesbar, nicht Glück: Der Hauptast ist der hellste und dickste, und er
 * folgt einer ruhigen Bahn (ohne Wind gerade, mit Wind gebogen), um die seine
 * Stufen nur zacken. Wer die Bahn liest, sieht früh, wohin er zielt.
 * Seitenäste sind blass und langsamer; sie versiegen in der Luft. Die
 * Täuschäste (ab K.TAEUSCH_AB) stossen schneller vor als der Hauptast und
 * führen lange – aber sie sind blasser als er, und sie versiegen, bevor sie
 * unten sind. Der Wind (ab K.WIND_AB, in Stufen von -2 bis 2, zu sehen am
 * Regen, an den Tannen und am Rauch) biegt alle Äste gleich: je Stufe K.WIND_K
 * bis zum Boden. Doppelblitze (ab K.DOPPEL_AB): zwei Leitblitze, zwei
 * Ableiter. Der Wanderer mit dem Schirm (ab K.WANDERER_AB): Zielt der Blitz
 * näher als K.A an ihm vorbei, springt er auf den Schirm – nur ein Ableiter
 * beim Wanderer fängt ihn dann. Jedes davon kommt zuerst allein, mit einem
 * Satz dazu; die Vorwarnung wird von Blitz zu Blitz kürzer.
 *
 * Gerechnet wird in festen Schritten (K.TAKT_MS) mit einer eigenen Uhr je
 * Gruppe (tau), nur mit Grundrechenarten: Dieselbe Saat (zufall.js – im
 * Turnier für alle dieselbe Welt) gibt dieselben Blitze in derselben Folge,
 * dieselben Tipps geben auf jedem Gerät denselben Lauf. Die Tipps zählen alle
 * K.EIN Schritte (33 ms, im Takt der Aufzeichnung): Die Aufzeichnung
 * (geist.js) hält fest, wo der zuletzt gesetzte Ableiter steht (a, Promille
 * der Dorfbreite) und wie viele es sind (b); c ist 4, sobald das letzte Leben
 * weg ist. Wer einen Lauf anschaut, sieht ihn Schritt für Schritt neu
 * entstehen.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "blitzfaenger") return;

  const host = document.querySelector("#bz-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Blitze – wo sie beginnen, wohin sie zielen, ihre
  // Äste, der Wind und der Wanderer. Regen, Funken und Rauch nehmen
  // Math.random.
  const zufall = window.LernappZufall?.fuer?.("lightningRod") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // Ein kleiner, fester Würfel (mulberry32) – für alles, was aus einer Saat
  // folgt.
  function wuerfelVon(saat) {
    let a = saat >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // --- Kern: Anfang ---
  // Der Kern: die Blitze, die Ableiter, die Leben und die Punkte – ohne Bild
  // und ohne Ton.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt dauert 11 ms; die Tipps zählen alle EIN Schritte (33 ms).
      TAKT_MS: 11, EIN: 3,
      // Das Dorf ist B breit (Einheiten), die Wolke H darüber. So nah am Rand
      // schlägt nichts ein (RAND). So weit fängt ein Ableiter: anfangs R0,
      // ab R_AB enger, ab R_BIS R1 (man sieht es am Bogen um den Ableiter).
      B: 100, H: 60, RAND: 7, R0: 10, R1: 7, R_AB: 8, R_BIS: 18,
      // So nah zieht der Wanderer einen Blitz auf seinen Schirm (A); er geht
      // WANDER_V Einheiten je Sekunde.
      A: 11, WANDER_V: 5,
      LEBEN: 3, WERT: 10,
      // Stehen alle Ableiter, stösst der Leitblitz so viel schneller herab.
      EILE: 2.5,
      // Bis zum ersten Leitblitz, und die Pause vor jeder Gruppe (ms):
      // anfangs, zuletzt (ab PAUSE_BIS); vor etwas Neuem NEU_MS länger (Zeit
      // für den Satz dazu).
      VOR_MS: 1300, PAUSE0: 1100, PAUSE1: 620, PAUSE_BIS: 60, NEU_MS: 1100,
      // Wie lange ein Leitblitz von der Wolke bis zum Boden braucht (ms der
      // Gruppenuhr): T0 zu Beginn, je Gruppe T_EIN weniger bis KURVE_AB, dann
      // gleichmässig bis T1 bei KURVE_BIS, danach je Gruppe T_NACH weniger,
      // nie unter T_MIN.
      T0: 1750, T_EIN: 14, T1: 700, T_NACH: 3, T_MIN: 560, KURVE_AB: 8, KURVE_BIS: 72,
      // So lange dauert eine Stufe etwa (ms) – daraus die Zahl der Stufen.
      STUFE_MS: 72, STUFEN_MIN: 9, STUFEN_MAX: 24,
      // Wann was dazukommt (Nummer der Gruppe, ab 0), jedes zuerst allein.
      AESTE_AB: 8, TAEUSCH_AB: 15, WIND_AB: 22, DOPPEL_AB: 30, WANDERER_AB: 38, MIX_AB: 44,
      // Der Wind: so weit biegt eine Stufe die Bahn bis zum Boden (Einheiten).
      WIND_K: 6,
      // So weit zielt der Hauptast höchstens schräg (Einheiten quer über die
      // ganze Höhe): anfangs, mit mehr Ästen, später.
      DRIFT0: 10, DRIFT1: 22, DRIFT2: 34,
      // So weit springt eine Stufe neben die ruhige Bahn: anfangs, zuletzt.
      ZACKE0: 1.6, ZACKE1: 2.6,
      ...Z,
    };
    const { B, H } = K;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    // -------------------------------------------------------------------------
    // Die Kurve
    // -------------------------------------------------------------------------
    const kurveQ = (g) => clamp((g - K.KURVE_AB) / (K.KURVE_BIS - K.KURVE_AB), 0, 1);
    function dauerVon(g) {
      const ab = K.T0 - K.T_EIN * K.KURVE_AB;
      if (g < K.KURVE_AB) return K.T0 - K.T_EIN * g;
      if (g <= K.KURVE_BIS) return ab + (K.T1 - ab) * kurveQ(g);
      return Math.max(K.T_MIN, K.T1 - K.T_NACH * (g - K.KURVE_BIS));
    }
    const pauseVon = (g) => K.PAUSE0 + (K.PAUSE1 - K.PAUSE0) * clamp(g / K.PAUSE_BIS, 0, 1);
    const rVon = (g) => K.R0 + (K.R1 - K.R0) * clamp((g - K.R_AB) / (K.R_BIS - K.R_AB), 0, 1);

    // -------------------------------------------------------------------------
    // Die Welt: Gruppe um Gruppe (eine Gruppe sind ein oder zwei Leitblitze,
    // die zusammen kommen). Jede bekommt ihre eigene Saat aus dem Würfel der
    // Welt; was sie ist, folgt aus ihrer Nummer und dieser Saat.
    // -------------------------------------------------------------------------
    function neueWelt(zahl) {
      return { zahl, gruppen: [], windJetzt: 0, wanderer: null };
    }

    function gruppe(W, g) {
      while (W.gruppen.length <= g) gruppeNeu(W);
      return W.gruppen[g];
    }

    // Was in Gruppe g vorkommt.
    function merkmale(W, g, r) {
      const q = kurveQ(g);
      const m = {
        T: Math.round(dauerVon(g)), pause: Math.round(pauseVon(g)),
        aeste: 0, astLang: 3, taeusch: false, wind: 0, doppel: false, versatz: 0,
        wanderer: false, zieht: false, drift: K.DRIFT0, zacke: K.ZACKE0 + (K.ZACKE1 - K.ZACKE0) * q, neu: "",
      };
      // Äste: anfangs höchstens einer, kurz; dann mehr und länger.
      if (g < K.AESTE_AB) {
        m.aeste = r() < 0.55 ? 1 : 0;
      } else {
        m.aeste = 2 + Math.floor(r() * (2 + Math.min(3, (g - K.AESTE_AB) / 10)));
        m.astLang = 4 + Math.floor(Math.min(4, (g - K.AESTE_AB) / 9));
        m.drift = g < K.TAEUSCH_AB ? K.DRIFT1 : K.DRIFT2;
      }
      if (g === K.AESTE_AB) m.neu = "aeste";
      // Täuschäste: die ersten zwei allein, dann jeder zweite, später öfter.
      if (g >= K.TAEUSCH_AB) {
        if (g < K.TAEUSCH_AB + 2) { m.taeusch = true; m.aeste = 1; }
        else m.taeusch = r() < (g < K.WIND_AB ? 0.5 : Math.min(0.62, 0.38 + (g - K.WIND_AB) * 0.006));
        if (g === K.TAEUSCH_AB) m.neu = "taeusch";
      }
      // Wind: je vier Gruppen eine Stufe – zuerst sanft (±1), dann auch ±2.
      if (g >= K.WIND_AB) {
        const k = g - K.WIND_AB;
        if (k % 4 === 0) {
          const blk = k / 4;
          let w;
          if (blk === 0) w = r() < 0.5 ? -1 : 1;
          else if (blk === 1) w = -W.windJetzt || (r() < 0.5 ? -1 : 1);
          else {
            const z = r();
            w = z < 0.2 ? -2 : z < 0.44 ? -1 : z < 0.56 ? 0 : z < 0.8 ? 1 : 2;
          }
          W.windJetzt = w;
        }
        m.wind = W.windJetzt;
        // Der Wind zuerst allein.
        if (g < K.WIND_AB + 2) { m.taeusch = false; }
        if (g === K.WIND_AB) m.neu = "wind";
      }
      // Doppelblitze: die ersten zwei gleichzeitig, ohne Wind und Täuschast.
      if (g >= K.DOPPEL_AB) {
        if (g < K.DOPPEL_AB + 2) {
          m.doppel = true; m.wind = 0; m.taeusch = false; m.aeste = Math.min(m.aeste, 2);
          if (g === K.DOPPEL_AB) m.neu = "doppel";
        } else if (g < K.WANDERER_AB) {
          m.doppel = g % 2 === 1;
          if (m.doppel && g >= K.DOPPEL_AB + 4) m.versatz = 0.15 + 0.3 * r();
        } else if (g >= K.WANDERER_AB + 4) {
          m.doppel = r() < Math.min(0.42, 0.24 + (g - K.MIX_AB) * 0.005);
          if (m.doppel && r() < 0.5) m.versatz = 0.1 + 0.35 * r();
        }
      }
      // Der Wanderer: vier Gruppen lang ab WANDERER_AB (die ersten zwei zieht
      // er den Blitz sicher an, ohne Wind), dann alle zehn Gruppen wieder.
      const wGruppe = (g >= K.WANDERER_AB && g < K.WANDERER_AB + 4) || (g >= K.WANDERER_AB + 10 && (g - K.WANDERER_AB - 10) % 10 < 4);
      if (wGruppe) {
        m.wanderer = true;
        m.doppel = false;
        m.versatz = 0;
        if (g < K.WANDERER_AB + 2) { m.zieht = true; m.wind = 0; m.taeusch = false; }
        else m.zieht = r() < 0.55;
        if (g === K.WANDERER_AB) m.neu = "wanderer";
      }
      return m;
    }

    // Die ruhige Bahn des Hauptasts: x(u) = x0 + a·u + b·u² mit u = 0 an der
    // Wolke, 1 am Boden; b ist der Wind.
    function gruppeNeu(W) {
      const g = W.gruppen.length;
      const saat = Math.floor(W.zahl() * 4294967296) >>> 0;
      const r = wuerfelVon(saat);
      const m = merkmale(W, g, r);
      const G = { g, saat, T: m.T, pause: m.pause + (m.neu ? K.NEU_MS : 0), wind: m.wind, doppel: m.doppel, neu: m.neu, wanderer: null, blitze: [], ende: 0 };

      // Der Wanderer: Er geht mit WANDER_V durch die Gruppen seines Gangs –
      // in der Gruppe nach ihrer Uhr, in der Pause davor nach der Wanduhr.
      if (m.wanderer) {
        const vor = W.gruppen[g - 1];
        if (vor?.wanderer) {
          const x = vor.wanderer.xa + vor.wanderer.dir * K.WANDER_V * (vor.ende + m.pause) / 1000;
          G.wanderer = { xa: x, dir: vor.wanderer.dir, erst: false };
        } else {
          const dir = r() < 0.5 ? 1 : -1;
          G.wanderer = { xa: dir > 0 ? 16 + 8 * r() : 84 - 8 * r(), dir, erst: true };
        }
      }

      const anzahl = m.doppel ? 2 : 1;
      const belegt = [];
      for (let i = 0; i < anzahl; i += 1) {
        const s = i === 0 ? 0 : Math.round(m.versatz * m.T);
        G.blitze.push(blitzNeu(G, m, r, i, s, belegt));
      }
      G.ende = Math.max(...G.blitze.map((b) => b.s + b.T));
      W.gruppen.push(G);
      return G;
    }

    // Wo der Wanderer zur Gruppenzeit tau steht.
    const wandererX = (G, tau) => (G.wanderer ? G.wanderer.xa + G.wanderer.dir * K.WANDER_V * tau / 1000 : null);

    function blitzNeu(G, m, r, i, s, belegt) {
      const T = m.T;
      const b = K.WIND_K * m.wind;
      const tEin = s + T;
      const wx = wandererX(G, tEin);
      // Wo er einschlagen soll (xs, die ruhige Bahn) und wo er wirklich
      // einschlägt (ziel: beim Wanderer, wenn er ihn anzieht).
      let xs = 50;
      let ziel = 50;
      let x0 = 50;
      // Zwei Leitblitze zielen weniger schräg: So kreuzen sie sich nicht.
      const drift = m.doppel ? Math.min(m.drift, 14) : m.drift;
      let gut = false;
      for (let versuch = 0; versuch < 40 && !gut; versuch += 1) {
        if (m.wanderer && m.zieht && i === 0) {
          ziel = clamp(wx, K.RAND, B - K.RAND);
          const seite = r() < 0.5 ? -1 : 1;
          xs = ziel + seite * (4 + r() * (K.A - 5.5));
          if (xs < K.RAND || xs > B - K.RAND) xs = ziel - seite * (4 + r() * (K.A - 5.5));
        } else {
          xs = K.RAND + r() * (B - 2 * K.RAND);
          ziel = xs;
        }
        x0 = xs - b + (r() * 2 - 1) * drift;
        gut = x0 >= 10 && x0 <= B - 10 && xs >= K.RAND && xs <= B - K.RAND
          && belegt.every((o) => Math.abs(o.ziel - ziel) >= 32 && Math.abs(o.x0 - x0) >= 20)
          && (!m.wanderer || (m.zieht && i === 0) || Math.abs(xs - wx) >= K.A + 5);
      }
      // Notfalls gerade herab, an eine freie Stelle: weit genug vom anderen
      // Einschlag und vom Wanderer.
      for (let versuch = 0; versuch < 200 && !gut; versuch += 1) {
        xs = K.RAND + r() * (B - 2 * K.RAND);
        ziel = xs;
        x0 = clamp(xs - b, 10, B - 10);
        gut = belegt.every((o) => Math.abs(o.ziel - ziel) >= 32)
          && (!m.wanderer || Math.abs(xs - wx) >= K.A + 5);
      }
      belegt.push({ ziel, x0 });
      const N = clamp(Math.round(T / K.STUFE_MS), K.STUFEN_MIN, K.STUFEN_MAX);
      const B0 = { x0, xs, ziel, b, N, T, s, J: m.zacke };
      const haupt = hauptBahn(r, B0);
      const aeste = [{ art: "haupt", hell: 1, knoten: haupt }];
      const wb = b / (H * H);
      // Seitenäste: blass und langsamer – sie versiegen in der Luft.
      const n = m.aeste + (i > 0 ? 0 : 0);
      for (let k = 0; k < n; k += 1) {
        const f = 1 + Math.floor(r() * Math.max(1, N - 4));
        const p = haupt[f];
        const seite = r() < 0.5 ? -1 : 1;
        const steil = steigungBei(B0, p.y) + seite * (0.55 + 0.85 * r());
        const tempo = 0.42 + 0.3 * r();
        const lang = 2 + Math.floor(r() * (m.astLang - 1));
        const ast = astBahn(r, haupt, f, { steil, tempo, n: lang, wb, art: "ast", hell: 0.36 + 0.1 * r() });
        if (ast.knoten.length > 1) aeste.push(ast);
        // Ab und zu ein Zweig am Ast.
        if (ast.knoten.length > 2 && r() < 0.35 + 0.2 * kurveQ(G.g)) {
          const f2 = 1 + Math.floor(r() * (ast.knoten.length - 1));
          const zw = astBahn(r, ast.knoten, f2, { steil: steil + seite * (0.5 + 0.6 * r()), tempo: tempo * 0.9, n: 1 + Math.floor(r() * 3), wb, art: "zweig", hell: 0.26, stufe: tStufe(haupt) });
          if (zw.knoten.length > 1) aeste.push(zw);
        }
      }
      // Der Täuschast: zweigt früh ab, stösst schneller vor als der Hauptast,
      // führt lange – und versiegt, bevor er unten ist. Er zielt weit weg vom
      // Einschlag und ist blasser als der Hauptast.
      if (m.taeusch && i === 0) {
        const f = 1 + Math.floor(r() * 2);
        const p = haupt[f];
        let xd = ziel;
        for (let versuch = 0; versuch < 30 && Math.abs(xd - ziel) < 28; versuch += 1) xd = 8 + r() * (B - 16);
        if (Math.abs(xd - ziel) < 28) xd = ziel < B / 2 ? Math.min(B - 8, ziel + 32) : Math.max(8, ziel - 32);
        const tiefeF = H - p.y;
        const rest = H - tiefeF;
        const steil = (xd - p.x - wb * rest * rest) / rest;
        const endeU = 0.62 + 0.2 * r();
        const tempo = 1.55 + 0.3 * r();
        const n2 = Math.max(3, Math.round((endeU * H - tiefeF) / (H / N)));
        const ast = astBahn(r, haupt, f, { steil, tempo, n: n2, wb, art: "taeusch", hell: 0.6, gleich: H / N });
        if (ast.knoten.length > 1) {
          aeste.push(ast);
          if (r() < 0.6) {
            const f2 = 1 + Math.floor(r() * (ast.knoten.length - 1));
            const zw = astBahn(r, ast.knoten, f2, { steil: steil + (r() < 0.5 ? -1 : 1) * (0.6 + 0.5 * r()), tempo: 0.5, n: 1 + Math.floor(r() * 2), wb, art: "zweig", hell: 0.26, stufe: tStufe(haupt) });
            if (zw.knoten.length > 1) aeste.push(zw);
          }
        }
      }
      return {
        id: `${G.g}.${i}`, g: G.g, i, s, T, x0, xs, ziel, wind: m.wind, aeste,
        wanderer: Boolean(G.wanderer), zieht: Boolean(m.wanderer && m.zieht && i === 0),
        // Für den Piloten: wo der Wanderer beim Einschlag steht.
        wx,
      };
    }

    // Wie steil die ruhige Bahn bei der Höhe y quer geht (Einheiten quer je
    // Einheit Höhe).
    function steigungBei(B0, y) {
      const u = 1 - y / H;
      const a = B0.xs - B0.x0 - B0.b;
      return (a + 2 * B0.b * u) / H;
    }

    const tStufe = (haupt) => (haupt[haupt.length - 1].t - haupt[0].t) / (haupt.length - 1);

    // Die Stufen des Hauptasts: ungleich lang und ungleich schnell (ruckartig),
    // je um bis zu J neben der ruhigen Bahn; die letzte genau auf dem Ziel.
    // Zieht ihn der Wanderer an, biegt das letzte Viertel zu ihm.
    function hauptBahn(r, B0) {
      const { N } = B0;
      const du = [];
      const dt = [];
      let su = 0;
      let st = 0;
      for (let i = 0; i < N; i += 1) {
        const a = 0.7 + 0.6 * r();
        const c = 0.55 + 0.9 * r();
        du.push(a); su += a;
        dt.push(c); st += c;
      }
      const a = B0.xs - B0.x0 - B0.b;
      const knoten = [{ x: B0.x0, y: H, t: B0.s, k1: 0, k2: 0 }];
      let u = 0;
      let t = 0;
      for (let i = 0; i < N; i += 1) {
        u += du[i] / su;
        t += dt[i] / st;
        if (i === N - 1) { u = 1; t = 1; }
        let x = B0.x0 + a * u + B0.b * u * u;
        if (i < N - 1) x += (r() * 2 - 1) * B0.J * (i === 0 ? 0.5 : 1);
        if (B0.ziel !== B0.xs && u > 0.72) {
          const v = (u - 0.72) / 0.28;
          x += (B0.ziel - B0.xs) * v * v * (3 - 2 * v);
        }
        if (i === N - 1) x = B0.ziel;
        knoten.push({ x, y: H * (1 - u), t: B0.s + t * B0.T, k1: r() * 2 - 1, k2: r() * 2 - 1 });
      }
      return knoten;
    }

    // Ein Ast aus Knoten f einer Bahn: steil quer je Einheit Tiefe, der Wind
    // biegt ihn wie den Hauptast (wb), tempo im Verhältnis zum Hauptast.
    // gleich: gleich hohe Stufen, so hoch wie die des Hauptasts im Mittel (der
    // Täuschast) – so ist er genau tempo-mal so schnell wie der Hauptast.
    function astBahn(r, bahn, f, { steil, tempo, n, wb, art, hell, gleich = 0, stufe = null }) {
      const p = bahn[f];
      const dy0 = H / (K.STUFEN_MIN + 6);
      const ts = stufe ?? tStufe(bahn);
      const knoten = [{ x: p.x, y: p.y, t: p.t, k1: 0, k2: 0 }];
      let y = p.y;
      let t = p.t;
      let tiefe = 0;
      const tiefe0 = H - p.y;
      for (let k = 0; k < n; k += 1) {
        const dy = gleich || dy0 * (0.7 + 0.6 * r());
        if (y - dy < 3) break;
        y -= dy;
        tiefe += dy;
        // Der Wind biegt nach der Tiefe unter der Wolke – wie beim Hauptast.
        const wind = wb * ((tiefe0 + tiefe) * (tiefe0 + tiefe) - tiefe0 * tiefe0) - 2 * wb * tiefe0 * tiefe;
        const x = p.x + steil * tiefe + wind + (r() * 2 - 1) * (gleich ? 0.9 : 1.2);
        t += (gleich ? ts * (dy / gleich) : ts * (dy / (H / 18)) * (0.75 + 0.5 * r())) / tempo;
        knoten.push({ x, y, t, k1: r() * 2 - 1, k2: r() * 2 - 1 });
      }
      return { art, hell, knoten };
    }

    // -------------------------------------------------------------------------
    // Ein Lauf
    // -------------------------------------------------------------------------
    function neuerLauf(W) {
      return {
        W, ms: 0, tick: 0,
        G: null,          // die laufende Gruppe (oder null in der Pause)
        gNr: -1,          // die Nummer der letzten begonnenen Gruppe
        tau: 0,           // die Uhr der Gruppe (ms)
        akt: [],          // die Leitblitze der Gruppe: { def, an, ein, fang }
        ruten: [],        // die Ableiter der Gruppe: { x, xp, ms, pVon, fing }
        naechsteAb: K.VOR_MS, pauseAb: 0,
        leben: K.LEBEN, punkte: 0, gefangen: 0, verfehlt: 0, wertSumme: 0,
        doppelt: 0, wanderer: 0,
        taps: 0, letzteX: 0,
        spur: [],         // jeder Ableiter: [Spielzeit, Promille]
        aus: false, grund: "",
        ereignis: [],
      };
    }

    // Der Wert eines Ableiters für einen Leitblitz: 10 ganz am Anfang, 1 kurz
    // vor dem Einschlag – nach dem Anteil, der beim Setzen schon vorbei war.
    const wertVon = (anteil) => clamp(Math.ceil(K.WERT * (1 - anteil) - 1e-9), 1, K.WERT);
    const anteil = (S, a) => clamp((S.tau - a.def.s) / a.def.T, 0, 1);

    function gestartet(S) {
      let n = 0;
      for (const a of S.akt) if (a.an) n += 1;
      return n;
    }
    const offen = (S) => S.akt.some((a) => a.an && !a.ein);

    // Darf jetzt ein Ableiter gesetzt werden? Je laufendem Leitblitz einer.
    const darfSetzen = (S) => Boolean(S.G) && !S.aus && offen(S) && S.ruten.length < gestartet(S);

    // Ein Tipp: der Ableiter bei xp (Promille der Dorfbreite). Gibt ihn
    // zurück – oder null, wenn gerade keiner gesetzt werden darf.
    function tippe(S, xp) {
      if (!darfSetzen(S)) return null;
      const p = clamp(Math.round(xp), 0, 1000);
      const pVon = {};
      for (const a of S.akt) if (a.an && !a.ein) pVon[a.def.id] = anteil(S, a);
      const rute = { x: p / 10, xp: p, ms: S.ms, pVon, fing: null };
      S.ruten.push(rute);
      S.spur.push([S.ms, p]);
      S.taps += 1;
      S.letzteX = p;
      return rute;
    }

    function gruppeLos(S) {
      S.gNr += 1;
      S.G = gruppe(S.W, S.gNr);
      S.tau = 0;
      S.ruten = [];
      S.akt = S.G.blitze.map((def) => ({ def, an: false, ein: false, fang: null }));
      starten(S);
    }

    function starten(S) {
      for (const a of S.akt) {
        if (!a.an && S.tau >= a.def.s) {
          a.an = true;
          S.ereignis.push({ art: "start", a });
        }
      }
    }

    function einschlag(S, a) {
      a.ein = true;
      const x = a.def.ziel;
      const R = rVon(a.def.g);
      let beste = null;
      for (const r of S.ruten) {
        if (r.fing) continue;
        const d = Math.abs(r.x - x);
        if (d <= R + 1e-9 && (!beste || d < Math.abs(beste.x - x))) beste = r;
      }
      if (beste) {
        beste.fing = a.def.id;
        const w = beste.pVon[a.def.id] !== undefined ? wertVon(beste.pVon[a.def.id]) : 1;
        a.fang = { rute: beste, wert: w };
        S.punkte += w;
        S.gefangen += 1;
        S.wertSumme += w;
        if (a.def.zieht) S.wanderer += 1;
        S.ereignis.push({ art: "fang", a, rute: beste, wert: w, x });
      } else {
        S.leben -= 1;
        S.verfehlt += 1;
        S.ereignis.push({ art: "einschlag", a, x, wanderer: a.def.zieht });
        if (S.leben <= 0) {
          S.aus = true;
          S.grund = a.def.zieht ? "wanderer" : "dach";
          S.ereignis.push({ art: "ende", a });
        }
      }
    }

    function gruppeAus(S) {
      const G = S.G;
      if (G.blitze.length > 1 && S.akt.every((a) => a.fang)) S.doppelt += 1;
      S.G = null;
      S.pauseAb = S.ms;
      S.naechsteAb = S.ms + gruppe(S.W, S.gNr + 1).pause;
      S.ereignis.push({ art: "pause", g: G.g });
    }

    // Ein Schritt. Die Uhr der Gruppe läuft K.EILE-mal so schnell, sobald
    // für jeden begonnenen Leitblitz ein Ableiter steht.
    function schritt(S) {
      S.ereignis.length = 0;
      if (S.aus) return;
      S.tick += 1;
      S.ms += K.TAKT_MS;
      if (!S.G) {
        if (S.ms >= S.naechsteAb) gruppeLos(S);
        return;
      }
      const eile = offen(S) && S.ruten.length >= gestartet(S);
      S.tau += K.TAKT_MS * (eile ? K.EILE : 1);
      starten(S);
      for (const a of S.akt) {
        if (a.an && !a.ein && S.tau >= a.def.s + a.def.T) {
          einschlag(S, a);
          if (S.aus) return;
        }
      }
      if (S.akt.every((a) => a.ein)) gruppeAus(S);
    }

    // Wo der Wanderer gerade ist: { x, dir, da (0…1) } oder null – in der
    // Gruppe nach ihrer Uhr, in der Pause davor kommt er (oder geht).
    function wandererBei(S) {
      if (S.G) {
        if (!S.G.wanderer) return null;
        return { x: wandererX(S.G, S.tau), dir: S.G.wanderer.dir, da: 1, geht: true };
      }
      const vor = S.gNr >= 0 ? gruppe(S.W, S.gNr) : null;
      const nach = gruppe(S.W, S.gNr + 1);
      const p = nach.pause > 0 ? clamp((S.ms - S.pauseAb) / nach.pause, 0, 1) : 1;
      if (nach.wanderer) {
        const x = nach.wanderer.xa - nach.wanderer.dir * K.WANDER_V * (S.naechsteAb - S.ms) / 1000;
        return { x, dir: nach.wanderer.dir, da: nach.wanderer.erst && S.gNr >= 0 ? p : nach.wanderer.erst ? 1 : 1, geht: true };
      }
      if (vor?.wanderer) {
        const x = wandererX(vor, vor.ende) + vor.wanderer.dir * K.WANDER_V * (S.ms - S.pauseAb) / 1000;
        return { x, dir: vor.wanderer.dir, da: 1 - p, geht: true };
      }
      return null;
    }

    // Die Welt als Text: die ersten n Gruppen – für die Prüfung «dieselbe Welt».
    function weltText(W, n) {
      const z = (v) => Math.round(v * 10) / 10;
      const zeilen = [];
      for (let g = 0; g < n; g += 1) {
        const G = gruppe(W, g);
        zeilen.push([
          g, G.T, `w${G.wind}`, G.wanderer ? `W${z(G.wanderer.xa)}` : "",
          ...G.blitze.map((b) => `${z(b.x0)}>${z(b.ziel)}${b.zieht ? "*" : ""}/${b.aeste.length}${b.aeste.some((a) => a.art === "taeusch") ? "t" : ""}@${b.s}`),
        ].filter((t) => t !== "").join(" "));
      }
      return zeilen.join("\n");
    }

    return {
      K, neueWelt, gruppe, neuerLauf, schritt, tippe, darfSetzen, wertVon, anteil, wandererBei, wandererX, weltText, dauerVon, pauseVon, rVon,
    };
  }
  // --- Kern: Ende ---

  // --- Pilot: Anfang ---
  // Der Pilot spielt, was ein Mensch sieht: die Stufen des hellsten Asts bis
  // jetzt, den Wind am Regen, den Wanderer und wie er geht. Er legt durch die
  // sichtbaren Stufen die Bahn (mit dem Wind gebogen) und setzt dorthin, wo
  // sie den Boden trifft – sobald ab des Leitblitzes vorbei ist, verzug ms
  // später, um streu gestreut. taeuscht: wie oft er statt des hellsten dem
  // vordersten Ast folgt (ein Mensch, der nicht genau hinsieht); windBlind:
  // ob er den Wind übersieht; wandererBlind: ob er den Wanderer übersieht.
  function pilotBauen(kern) {
    const { K } = kern;
    const normal = (z) => Math.sqrt(-2 * Math.log(Math.max(1e-9, z()))) * Math.cos(2 * Math.PI * z());
    function pilotNeu({ ab = 0.4, verzug = 0, streu = 0, saat = 7, taeuscht = 0, windBlind = false, wandererBlind = false, schaetz = 0 } = {}) {
      return { ab, verzug, streu, z: wuerfelVon(saat), taeuscht, windBlind, wandererBlind, schaetz, plan: new Map() };
    }

    function schaetze(S, a, p) {
      const def = a.def;
      let ast = def.aeste[0];
      if (p.taeuscht > 0) {
        // Wer nicht genau hinsieht, folgt dem Ast, der am weitesten unten ist.
        let tiefste = ast;
        let yMin = Infinity;
        for (const b of def.aeste) {
          const sicht = b.knoten.filter((q) => q.t <= S.tau);
          const y = sicht.length ? sicht[sicht.length - 1].y : Infinity;
          if (y < yMin) { yMin = y; tiefste = b; }
        }
        if (tiefste !== ast && p.z() < p.taeuscht) ast = tiefste;
      }
      const sicht = ast.knoten.filter((q) => q.t <= S.tau);
      const x0 = sicht[0].x;
      const y0 = sicht[0].y;
      const wb = p.windBlind ? 0 : (K.WIND_K * def.wind) / (K.H * K.H);
      // Bahn x(d) = x0 + s·d + wb·d² durch die sichtbaren Stufen (d: Tiefe
      // unter dem ersten Knoten), s nach den kleinsten Quadraten.
      let num = 0;
      let den = 0;
      for (const q of sicht.slice(1)) {
        const d = y0 - q.y;
        num += (q.x - x0 - wb * d * d) * d;
        den += d * d;
      }
      const s = den > 0 ? num / den : 0;
      const D = y0;
      let x = x0 + s * D + wb * D * D;
      if (!p.wandererBlind && def.wanderer && def.wx !== null && Math.abs(x - def.wx) <= K.A) x = def.wx;
      return x;
    }

    // Alle K.EIN Schritte: ein Tipp (Promille) oder null.
    function ziel(S, p) {
      if (!S.G) return null;
      for (const a of S.akt) {
        if (!a.an || a.ein || p.plan.has(a.def.id)) continue;
        const frac = kern.anteil(S, a);
        if (frac < p.ab) continue;
        let x = schaetze(S, a, p);
        // Je früher, desto unsicherer die Schätzung (schaetz), dazu der Finger (streu).
        if (p.schaetz) x += normal(p.z) * p.schaetz * (1 - frac);
        if (p.streu) x += normal(p.z) * p.streu;
        p.plan.set(a.def.id, { x, wann: S.ms + p.verzug, getan: false });
      }
      let naechster = null;
      for (const q of p.plan.values()) {
        if (!q.getan && S.ms >= q.wann && (!naechster || q.wann < naechster.wann)) naechster = q;
      }
      if (!naechster) return null;
      naechster.getan = true;
      return Math.round(Math.max(0, Math.min(K.B, naechster.x)) * 10);
    }
    return { pilotNeu, ziel };
  }
  // --- Pilot: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const STURZ_MS = 1700;          // so lange sieht man das Feuer, bevor die Tafel kommt
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.blitzfaenger", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // Die Sätze zu dem, was neu dazukommt (kern, merkmale: neu).
  const NEU_TEXT = {
    aeste: "Mehr Äste – der hellste schlägt ein",
    taeusch: "Täuschast: führt, ist aber blass – und versiegt",
    wind: "Wind: Er biegt den Blitz mit dem Regen",
    doppel: "Doppelblitz: zwei Ableiter",
    wanderer: "Wanderer mit Schirm: Nahe bei ihm springt der Blitz auf ihn",
  };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der das letzte Leben ging
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    tipps: [],              // wartende Tipps (Promille), gelesen alle EIN Schritte
    ziel: { a: 0, b: 0, c: 0 },
    ruten: [],              // die Ableiter im Bild
    leiter: [],             // die Leitblitze im Bild: { def, a, an, ein, zeit, fang }
    flash: 0,               // wie hell das Dorf gerade ist (0…1)
    flashZeit: -9,
    teile: [],              // Funken, Glut, Rauch, Spritzer
    feuer: [],              // brennende Stellen
    zahlen: [],             // aufsteigende «+7»
    wind: 0,                // der Wind im Bild (folgt dem der Gruppe)
    hinweis: null,          // { text, ab }
    neuling: true,
    beruehrung: false,
    maus: { da: false, x: 0, y: 0 },
    autopilot: null,
    autopilotArt: null,
    leben: K.LEBEN,
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let g = null;
  let frame = null;
  let last = 0;
  let gegner = null;
  let zuschauer = null;
  let klRegen = null;
  let klKnistern = null;
  let promptEl = null;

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

  function kulisseAn() {
    kulisseAus();
    klRegen = klang()?.kulisse?.("blitzfaenger.regen", { laut: 0.6 }) || null;
    klKnistern = klang()?.kulisse?.("blitzfaenger.knistern", { laut: 0 }) || null;
  }

  function kulisseAus() {
    klRegen?.stop();
    klKnistern?.stop();
    klRegen = null;
    klKnistern = null;
  }

  // Das Knistern folgt den Leitblitzen: je mehr und je schneller, desto dichter.
  function klangTakt() {
    if (!klKnistern) return;
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    let n = 0;
    let eile = false;
    if (laeuft && S.G) {
      for (const a of S.akt) if (a.an && !a.ein) n += 1;
      eile = n > 0 && S.ruten.length >= S.akt.filter((a) => a.an).length;
    }
    klKnistern.setze(n ? clamp(0.35 + 0.25 * n + (eile ? 0.3 : 0), 0, 1) : 0);
    klKnistern.laut(n ? 0.7 : 0);
    klRegen?.setze?.(0.45 + 0.1 * Math.abs(state.wind));
  }

  // ---------------------------------------------------------------------------
  // Teilchen: Funken, Glut, Rauch und Spritzer – nur fürs Auge (Math.random).
  // ---------------------------------------------------------------------------
  function teil(art, x, y, vx, vy, leben, r, extra = {}) {
    if (state.teile.length > 420) return;
    state.teile.push({ art, x, y, vx, vy, t: 0, leben, r, ...extra });
  }

  // Funken an einer Stelle (CSS-Pixel).
  function funken(x, y, n, kraft = 1, farbe = "blau") {
    const k = ruhig() ? 0.4 : 1;
    for (let i = 0; i < Math.round(n * k); i += 1) {
      const w = Math.random() * TAU;
      const v = (40 + Math.random() * 160) * kraft;
      teil("funke", x, y, Math.cos(w) * v, Math.sin(w) * v - 60 * kraft, 0.25 + Math.random() * 0.45, 1 + Math.random() * 1.6, { farbe });
    }
  }

  function teileTakt(dt) {
    const L = state.teile;
    const wind = state.wind;
    for (let i = L.length - 1; i >= 0; i -= 1) {
      const p = L[i];
      p.t += dt;
      if (p.t >= p.leben) { L.splice(i, 1); continue; }
      if (p.art === "funke") {
        p.vy += 260 * dt;
        p.vx *= 1 - dt * 1.5;
      } else if (p.art === "glut") {
        p.vy -= 18 * dt;
        p.vx += (wind * 14 - p.vx) * dt * 0.8;
      } else if (p.art === "rauch") {
        p.vy += (-22 - p.vy) * dt * 0.6;
        p.vx += (wind * 16 + 3 - p.vx) * dt * 0.5;
        p.r += dt * (p.wachsen ?? 8);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  const zittern = (muster) => { if (!state.stumm) kids()?.vibrate?.(muster); };

  // ---------------------------------------------------------------------------
  // Was im Kern geschah – fürs Bild und den Ton. Spielen und Zuschauen gehen
  // denselben Weg (die Vorführung vor dem Start auch, aber stumm).
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "start") {
        state.leiter.push({ def: e.a.def, a: e.a, zeit: state.zeit, ein: -1, fang: null });
        const G = S.G;
        if (G && !state.stumm && e.a.def.i === 0 && G.neu && NEU_TEXT[G.neu] && (!state.hinweis || state.hinweis.text !== NEU_TEXT[G.neu])) {
          // Der Satz steht schon in der Pause davor (pauseTakt) – hier nur,
          // falls er noch fehlt.
          state.hinweis = { text: NEU_TEXT[G.neu], ab: state.zeit, g: G.g };
        }
      } else if (e.art === "fang") {
        const L = state.leiter.find((l) => l.a === e.a);
        if (L) { L.ein = state.zeit; L.fang = e.rute; }
        const R = state.ruten.find((r) => r.k === e.rute);
        if (R) { R.fing = state.zeit; R.wert = e.wert; }
        blitzHell(e.x, true);
        const o = rutenSpitze(e.rute.x);
        funken(o.x, o.y, 26, 1.1, "blau");
        state.zahlen.push({ text: `+${e.wert}`, x: o.x, y: o.y - 18, zeit: state.zeit });
        ton("blitzfaenger.fang", { laut: 0.9 }, 0);
        donnern(e.x, 0.5);
        zittern(12);
      } else if (e.art === "einschlag") {
        const L = state.leiter.find((l) => l.a === e.a);
        if (L) L.ein = state.zeit;
        blitzHell(e.x, false);
        anzuenden(e.x, e.wanderer);
        ton("blitzfaenger.einschlag", { laut: 1 }, 0);
        ton("blitzfaenger.brand", { laut: 0.7, verzoegerung: 0.12 }, 0);
        donnern(e.x, 1);
        if (state.stumm) continue;
        state.leben = S.leben;
        zittern([30, 40, 30]);
      } else if (e.art === "ende" && !state.stumm) {
        state.leben = 0;
        ende(S.grund, state.phase === "zuschauen");
      }
    }
  }

  // Der Donner rollt nach: je weiter vom Mittelpunkt, desto später.
  function donnern(x, laut) {
    const weit = Math.abs(x - K.B / 2) / (K.B / 2);
    ton("blitzfaenger.donner", { laut: laut * (0.9 - 0.3 * weit), verzoegerung: 0.35 + 0.7 * weit }, 0);
  }

  // Das Dorf leuchtet kurz auf – über die vorgemalte, erhellte Fassung.
  // Höchstens alle FLASH_ABSTAND Sekunden neu (so nie mehr als drei Mal in
  // einer Sekunde): Schlägt ein Doppelblitz kurz nacheinander ein, leuchtet
  // das Dorf nur einmal auf.
  const FLASH_ABSTAND = 0.4;
  function blitzHell(x, fang) {
    if (state.zeit - state.flashZeit < FLASH_ABSTAND) return;
    state.flashZeit = state.zeit;
    state.flashX = x;
    state.flashStark = (fang ? 0.85 : 1) * (state.stumm ? 0.55 : 1);
  }

  // Es brennt: am Dach, das dort steht – oder im Gras.
  function anzuenden(x, wanderer) {
    const ort = gebaeudeBei(x);
    state.feuer.push({ x, ort, zeit: state.zeit, wanderer: Boolean(wanderer), saat: Math.random() * 1000 });
    const o = einschlagOrt(x);
    funken(o.x, o.y, 40, 1.4, "gold");
    for (let i = 0; i < 8; i += 1) teil("rauch", o.x + (Math.random() - 0.5) * 12, o.y - 4, (Math.random() - 0.5) * 20, -20 - Math.random() * 20, 2 + Math.random() * 1.5, 5 + Math.random() * 5, { dunkel: 0.6 });
  }

  // ---------------------------------------------------------------------------
  // Eingabe und Aufzeichnung
  // ---------------------------------------------------------------------------
  // Alle EIN Schritte: ein wartender Tipp wird gesetzt (wenn er darf), und die
  // Aufzeichnung bekommt den Stand – genau zur Spielzeit des Takts.
  function tippLesen() {
    const S = state.S;
    let xp = null;
    if (state.autopilot) xp = pilot.ziel(S, state.autopilot);
    while (xp === null && state.tipps.length) {
      xp = state.tipps.shift();
      if (!kern.darfSetzen(S)) xp = null;
    }
    if (xp !== null) {
      const r = kern.tippe(S, xp);
      if (r) ruteGesetzt(r);
    }
    state.ziel = { a: S.letzteX, b: S.taps, c: 0 };
    gegner?.takt(state.punkte, state.ziel);
  }

  function ruteGesetzt(r, S = state.S) {
    let wert = 1;
    for (const id of Object.keys(r.pVon)) wert = Math.max(wert, kern.wertVon(r.pVon[id]));
    state.ruten.push({ k: r, x: r.x, zeit: state.zeit, wert, fing: -1, gNr: S.gNr });
    ton("blitzfaenger.setzen", { laut: 0.8 }, 0);
    const o = rutenSpitze(r.x);
    funken(o.x, o.y + 4, 6, 0.4, "blau");
    zittern(8);
  }

  function nachSchritt(S) {
    ereignisse(S);
    if (S.punkte !== state.punkte) {
      state.punkte = S.punkte;
      shell.setCount(state.punkte);
    }
  }

  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      kern.schritt(S);
      nachSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) tippLesen();
    }
    if (S.aus) state.rest = 0;
  }

  // Zwischen den Gruppen: der Satz zum Neuen, schon in der Pause davor.
  function pauseTakt() {
    const S = state.S;
    if (!S || S.G || S.aus) return;
    const nach = kern.gruppe(S.W, S.gNr + 1);
    if (nach.neu && NEU_TEXT[nach.neu] && S.ms - (S.gNr >= 0 ? S.pauseAb : 0) > 150) {
      if (!state.hinweis || state.hinweis.text !== NEU_TEXT[nach.neu]) state.hinweis = { text: NEU_TEXT[nach.neu], ab: state.zeit, g: S.gNr + 1 };
    }
  }

  function nebenbei(dt) {
    teileTakt(dt);
    const S = bildLauf();
    // Der Wind im Bild folgt dem der Gruppe (in der Pause schon dem der nächsten).
    const G = S?.G || (S ? kern.gruppe(S.W, S.gNr + 1) : null);
    const w = G?.wind || 0;
    state.wind += (w - state.wind) * Math.min(1, dt * 1.6);
    pauseTakt();
    // Rauch aus den Kaminen und den Bränden, Glut.
    if (Math.random() < dt * 3) {
      for (const k of kamine()) teil("rauch", k.x + (Math.random() - 0.5) * 2, k.y, 0, -10, 2.4 + Math.random(), 2 + Math.random() * 1.5, { dunkel: 0.16, wachsen: 4, hell: true });
    }
    for (const f of state.feuer) {
      const o = feuerOrt(f);
      if (Math.random() < dt * (ruhig() ? 4 : 9)) teil("rauch", o.x + (Math.random() - 0.5) * o.w * 0.6, o.y - o.h * 0.6, (Math.random() - 0.5) * 8, -18 - Math.random() * 14, 2.4 + Math.random() * 1.6, 4 + Math.random() * 5, { dunkel: 0.7 });
      if (Math.random() < dt * (ruhig() ? 3 : 8)) teil("glut", o.x + (Math.random() - 0.5) * o.w * 0.7, o.y - o.h * 0.4, (Math.random() - 0.5) * 16, -30 - Math.random() * 30, 0.8 + Math.random() * 0.9, 1 + Math.random() * 1.2);
    }
    // Funken an den Spitzen der Ableiter, solange ein Leitblitz läuft.
    if (S?.G) {
      for (const R of state.ruten) {
        if (R.fing >= 0 || R.gNr !== S.gNr) continue;
        if (Math.random() < dt * 10) {
          const o = rutenSpitze(R.x);
          teil("funke", o.x, o.y, (Math.random() - 0.5) * 40, -Math.random() * 40, 0.15 + Math.random() * 0.2, 0.8 + Math.random(), { farbe: "blau" });
        }
      }
    }
  }

  // Vor dem Start: Eine Vorführung auf einer eigenen Welt zeigt, worum es
  // geht – ein Leitblitz wächst, ein Ableiter steht, der Blitz wird gefangen.
  // Nie vom Anfang an, sonst meint man, die eigene Runde laufe schon: Sie ist
  // still vorgespult, mitten ins Gewitter.
  // Stumm, mit gedämpftem Licht; die Runde selbst beginnt mit dem ersten Tipp
  // auf ihrer eigenen Welt.
  const DEMO_AB = 26, DEMO_BIS = 38;    // von der 27. bis zur 39. Entladung
  function neueVorfuehrung() {
    for (let versuch = 0; versuch < 8; versuch += 1) {
      const saat = Math.floor(Math.random() * 4294967296) >>> 0, S = kern.neuerLauf(kern.neueWelt(wuerfelVon(saat))), p = pilot.pilotNeu({ ab: 0.48, saat: saat ^ 0x5bd1 });
      for (let n = 0; n < 9000 && !S.aus && (S.gNr < DEMO_AB || S.G); n += 1) {
        kern.schritt(S);
        if (S.tick % K.EIN === 0) { const x = pilot.ziel(S, p); if (x !== null) kern.tippe(S, x); }
      }
      S.ereignis.length = 0; S.leben = K.LEBEN - 1;
      state.demo = S; state.demoPilot = p; state.demoRest = 0;
      if (!S.aus) break;
    }
    // Ein Haus brennt schon.
    const x = 18 + Math.random() * 64;
    state.feuer = [{ x, ort: gebaeudeBei(x), zeit: state.zeit - 1, wanderer: false, saat: Math.random() * 1000 }];
  }

  function vorfuehrungTakt(dt) {
    if (!state.demo || state.demo.aus || (state.demo.gNr >= DEMO_BIS && !state.demo.G)) neueVorfuehrung();
    const D = state.demo;
    state.demoRest = Math.min(state.demoRest + dt * 1000, 200);
    state.stumm = true;
    try {
      while (state.demoRest >= K.TAKT_MS && !D.aus) {
        state.demoRest -= K.TAKT_MS;
        kern.schritt(D);
        ereignisse(D);
        if (D.tick % K.EIN === 0) {
          const xp = pilot.ziel(D, state.demoPilot);
          const r = xp === null ? null : kern.tippe(D, xp);
          if (r) ruteGesetzt(r, D);
        }
      }
    } finally {
      state.stumm = false;
    }
  }

  function vorfuehrungAus() {
    state.demo = null;
    state.leiter = [];
    state.ruten = [];
    state.zahlen = [];
    state.feuer = [];
    state.hinweis = null;
    state.flashZeit = -9;
  }

  // Was im Bild läuft: vor dem Start die Vorführung, sonst der Lauf.
  const bildLauf = () => (state.phase === "bereit" && state.demo) || state.S;

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "bereit") vorfuehrungTakt(dt);
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist das letzte Leben weg, läuft die Uhr weiter, und die Aufzeichnung
    // hält das Ende fest: So sieht man es beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, { ...state.ziel, c: 4 });
    }
    nebenbei(dt);
    klangTakt();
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
  // Die Fläche
  // ---------------------------------------------------------------------------
  // In Bildpunkten: links, wo das Dorf beginnt (x = 0), sx je Einheit quer,
  // bs je Einheit an Häusern und Tannen (beide Richtungen), wolke, wo die
  // Leitblitze beginnen (y = H), boden, wo sie enden (y = 0).
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, sicher: 0, pw: 0, ph: 0, links: 0, breit: 0, sx: 4, bs: 4, wolke: 0, boden: 0, fuss: 0, sy: 4, hoch: false, dorf: null };

  function buildPlatz() {
    const platz = shell.el("div", "bz-platz");
    feld = shell.el("div", "bz-feld");
    canvas = document.createElement("canvas");
    canvas.className = "bz-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");
    platz.append(feld);
    return platz;
  }

  let sicherPx = null;
  function sicherUnten() {
    if (sicherPx !== null) return sicherPx;
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;left:0;bottom:0;width:0;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none";
    document.body.append(probe);
    sicherPx = probe.offsetHeight || 0;
    probe.remove();
    return sicherPx;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    const sicher = Math.min(40, sicherUnten());
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei && sicher === view.sicher) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    view.sicher = sicher;
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    view.hoch = cssH > cssW * 1.15;
    // Unten die Wiese (fuss), darüber das Dorf; oben die Wolke unter den
    // Knöpfen. Quer höchstens anderthalbmal so breit wie hoch – daneben
    // Wald an steilen Hängen.
    const fuss = clamp(cssH * 0.075, 34, 64) + sicher;
    const boden = cssH - fuss;
    const wolke = frei + clamp(cssH * 0.085, 42, 78);
    const hoehe = boden - wolke;
    const breit = Math.min(cssW, hoehe * 1.5);
    const links = (cssW - breit) / 2;
    view.links = links * dpr;
    view.breit = breit * dpr;
    view.sx = (breit / K.B) * dpr;
    // Hochkant stehen weniger Häuser, dafür grössere (DORF_HOCH).
    const f = clamp(hoehe / breit, 1, 1.5);
    view.dorf = f > 1.2 ? DORF_HOCH : DORF;
    view.bs = Math.min((breit / K.B) * (f > 1.2 ? 1.5 : 1), hoehe / 80) * dpr;
    view.wolke = Math.round(wolke * dpr);
    view.boden = Math.round(boden * dpr);
    view.fuss = fuss * dpr;
    view.sy = (view.boden - view.wolke) / K.H;
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    bilder.clear();
    promptSetzen();
  }

  // Welt → Bildpunkte.
  const X = (x) => view.links + x * view.sx;
  const Y = (y) => view.boden - y * view.sy;
  // CSS-Pixel → Einheit quer.
  const einheitVon = (cssX) => (cssX * view.dpr - view.links) / view.sx;

  // ---------------------------------------------------------------------------
  // Das Dorf: fest, von links nach rechts. cx in Einheiten des Dorfs, alles
  // andere in Hauseinheiten (bs). Es steht auf jedem Bildschirm gleich da –
  // nur quer etwas lockerer.
  // ---------------------------------------------------------------------------
  const DORF = [
    { art: "tanne", cx: 2.5, w: 4.6, h: 11 },
    { art: "tanne", cx: 6.8, w: 3.8, h: 8 },
    { art: "bauernhaus", cx: 14, w: 10.5, h: 4.6, dach: 4.2, kamin: 2.2 },
    { art: "tanne", cx: 21.3, w: 3.6, h: 9.5 },
    { art: "stall", cx: 28, w: 10, h: 4.2, dach: 3.8 },
    { art: "haus", cx: 37, w: 6.6, h: 5.4, dach: 3.2, kamin: -1.4 },
    { art: "kirche", cx: 46, w: 9, h: 5.2, dach: 3.4 },
    { art: "turm", cx: 51.6, w: 3.4, h: 11, dach: 5 },
    { art: "haus", cx: 59, w: 7.2, h: 5, dach: 3.4, kamin: 1.6 },
    { art: "linde", cx: 65, w: 5.6, h: 7 },
    { art: "weide", cx: 75, w: 16, h: 0 },
    { art: "chalet", cx: 87.6, w: 8.2, h: 5.6, dach: 2.6, kamin: 2 },
    { art: "tanne", cx: 94.2, w: 4.2, h: 10 },
    { art: "tanne", cx: 98.2, w: 3.6, h: 7 },
  ];
  // Hochkant: dieselbe Art Dorf, weniger Häuser, jedes anderthalbmal so gross
  // (cx in Einheiten des Dorfs, die Grössen in Hauseinheiten).
  const DORF_HOCH = [
    { art: "tanne", cx: 2.6, w: 3.6, h: 8.5 },
    { art: "bauernhaus", cx: 14, w: 10, h: 4.6, dach: 4.2, kamin: 2.2 },
    { art: "tanne", cx: 25.6, w: 3.4, h: 8 },
    { art: "kirche", cx: 36.8, w: 9, h: 5.2, dach: 3.4 },
    { art: "turm", cx: 45.6, w: 3.4, h: 11, dach: 5 },
    { art: "haus", cx: 56.6, w: 7, h: 5, dach: 3.4, kamin: 1.6 },
    { art: "weide", cx: 72, w: 10, h: 0 },
    { art: "chalet", cx: 88.4, w: 8.2, h: 5.6, dach: 2.6, kamin: 2 },
    { art: "tanne", cx: 98.4, w: 3.4, h: 7.5 },
  ];
  const UEBER = 0.6; // Dachüberstand (Hauseinheiten)

  // Wie hoch an Stelle lx (Hauseinheiten von der Mitte) das Gebäude ist.
  function profil(b, lx) {
    const a = Math.abs(lx);
    if (b.art === "tanne") return a <= b.w / 2 ? b.h * (1 - a / (b.w / 2)) + 0.6 : -1;
    if (b.art === "linde") return a <= b.w / 2 ? 1.6 + (b.h - 1.6) * Math.sqrt(Math.max(0, 1 - (a / (b.w / 2)) ** 2)) : -1;
    if (b.art === "weide") return -1;
    if (b.art === "turm") {
      if (a > b.w / 2) return -1;
      return b.h + b.dach * (1 - a / (b.w / 2));
    }
    const halb = b.w / 2 + UEBER;
    if (a > halb) return -1;
    return b.h + b.dach * (1 - a / halb);
  }

  // Die Oberkante bei x (Einheiten) in Bildpunkten, und was dort steht.
  function oberkante(x) {
    const px = X(x);
    let h = 0;
    let wer = null;
    for (const b of view.dorf) {
      const lx = (px - X(b.cx)) / view.bs;
      const p = profil(b, lx);
      if (p > h) { h = p; wer = b; }
    }
    return { y: view.boden - h * view.bs, wer };
  }

  function gebaeudeBei(x) {
    return oberkante(x).wer;
  }

  // Wo ein Einschlag bei x im Bild endet (CSS-Pixel).
  function einschlagOrt(x) {
    return { x: X(x) / view.dpr, y: oberkante(x).y / view.dpr };
  }

  // Der Ableiter steht auf dem, was bei x steht; seine Spitze (CSS-Pixel).
  const STAB = 7;   // Hauseinheiten
  function rutenSpitze(x) {
    const o = oberkante(x);
    return { x: X(x) / view.dpr, y: (o.y - STAB * view.bs) / view.dpr, fuss: o.y / view.dpr };
  }

  function kamine() {
    const raus = [];
    for (const b of view.dorf) {
      if (!b.kamin) continue;
      const lx = b.kamin;
      const top = view.boden - (profil(b, lx) + 1.2) * view.bs;
      raus.push({ x: (X(b.cx) + lx * view.bs) / view.dpr, y: top / view.dpr });
    }
    return raus;
  }

  // Wo ein Feuer brennt (CSS-Pixel): x, y die Oberkante, w und h wie gross.
  function feuerOrt(f) {
    const b = f.ort;
    if (b && b.art !== "weide") {
      const px = X(f.x);
      const lx = clamp((px - X(b.cx)) / view.bs, -b.w * 0.3, b.w * 0.3);
      const top = view.boden - profil(b, lx) * view.bs;
      return { x: (X(b.cx) + lx * view.bs) / view.dpr, y: top / view.dpr + 3, w: Math.min(b.w, 7) * view.bs / view.dpr, h: 5 * view.bs / view.dpr };
    }
    return { x: X(f.x) / view.dpr, y: view.boden / view.dpr, w: 4 * view.bs / view.dpr, h: 3.2 * view.bs / view.dpr };
  }

  // ---------------------------------------------------------------------------
  // Vorgemaltes: der Himmel mit Bergen, Wald und Dorf – dunkel und erhellt –,
  // die Wolken (ein Band, das langsam zieht), Leuchtpunkte. Auf dem iPhone
  // rastert der Prozessor jede Fläche: Was sich nicht ändert, wird einmal
  // gemalt und dann 1:1 aufgelegt.
  // ---------------------------------------------------------------------------
  const bilder = new Map();
  function bild(key, w, h, malen) {
    let c = bilder.get(key);
    if (c) return c;
    c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    malen(c.getContext("2d"), c.width, c.height);
    bilder.set(key, c);
    return c;
  }

  // Ein Leuchtpunkt: weiss in der Mitte, aussen durchsichtig, in einer Farbe.
  function glanz(farbe, gr = 64) {
    return bild(`glanz-${farbe}-${gr}`, gr, gr, (q, w) => {
      const r = w / 2;
      const v = q.createRadialGradient(r, r, 0, r, r, r);
      v.addColorStop(0, farbe);
      v.addColorStop(0.25, farbe.replace(/[\d.]+\)$/, "0.45)"));
      v.addColorStop(1, farbe.replace(/[\d.]+\)$/, "0)"));
      q.fillStyle = v;
      q.fillRect(0, 0, w, w);
    });
  }

  // Die Farben, dunkel und erhellt (vom Blitz von oben, kalt).
  const PAL = {
    dunkel: {
      himmel: ["#070914", "#0f1228", "#1b1c3a", "#262646"],
      bergFern: "#1c1f3d", bergFernSchnee: "#2c3156", bergNah: "#141731", bergNahSchnee: "#232a4a",
      wald: "#0b1220", waldRand: "#101a2a",
      wiese: "#0d1a17", wieseRand: "#16261f", fuss: "#08100e",
      wand: "#2a2638", wandHell: "#353047", holz: "#2a1d1e", holzHell: "#3a2826", dach: "#16141f", dachRand: "#2b2a40",
      kirche: "#3d3c55", turmDach: "#1d2a33", stein: "#2d2c3c", tanne: "#0a1712", tanneRand: "#11221a", linde: "#0e1c15",
      zaun: "#2a2422", kuh: "#20202a", kuhFleck: "#d9d6e8",
    },
    hell: {
      himmel: ["#2a2f5e", "#4a5290", "#7076b4", "#8a8cc2"],
      bergFern: "#565d97", bergFernSchnee: "#b5bde8", bergNah: "#3a4176", bergNahSchnee: "#8f9bd0",
      wald: "#1e2b45", waldRand: "#38507a",
      wiese: "#1f3a36", wieseRand: "#3f6a5e", fuss: "#142422",
      wand: "#5c5a7e", wandHell: "#8a88b0", holz: "#4c3a40", holzHell: "#76606a", dach: "#2c2c46", dachRand: "#8f96cc",
      kirche: "#8a8bb6", turmDach: "#3c5a6e", stein: "#5c5c7e", tanne: "#16302a", tanneRand: "#3a6a5a", linde: "#1e3c30",
      zaun: "#5a4c4a", kuh: "#3c3c4e", kuhFleck: "#eeeefa",
    },
  };

  // Der Hintergrund: Himmel, Berge, Wald, Dorf und Wiese – ohne Wolken.
  function hintergrund(hell) {
    return bild(`grund-${hell ? "hell" : "dunkel"}`, view.pw, view.ph, (q, w, h) => {
      const P = hell ? PAL.hell : PAL.dunkel;
      const rnd = wuerfelVon(20261211);
      // Himmel.
      const v = q.createLinearGradient(0, 0, 0, view.boden);
      v.addColorStop(0, P.himmel[0]);
      v.addColorStop(0.35, P.himmel[1]);
      v.addColorStop(0.75, P.himmel[2]);
      v.addColorStop(1, P.himmel[3]);
      q.fillStyle = v;
      q.fillRect(0, 0, w, h);
      // Ferne Berge, nahe Berge.
      const hb = view.boden - view.wolke;
      bergKette(q, w, view.boden - hb * 0.5, view.boden - hb * 0.18, P.bergFern, P.bergFernSchnee, 5, 31);
      bergKette(q, w, view.boden - hb * 0.34, view.boden - hb * 0.08, P.bergNah, P.bergNahSchnee, 4, 77);
      // Wald an den Hängen: hinten eine Reihe Tannen, an den Rändern steil.
      waldHang(q, w, P, rnd);
      // Ein Hauch Dunst über dem Dorf (warm, von den Fenstern).
      if (!hell) {
        const rad = Math.max(view.breit * 0.6, 24 * view.bs);
        const d = q.createRadialGradient(view.links + view.breit / 2, view.boden, 0, view.links + view.breit / 2, view.boden, rad);
        d.addColorStop(0, "rgba(255,170,90,0.08)");
        d.addColorStop(1, "rgba(255,170,90,0)");
        q.fillStyle = d;
        // Über den ganzen Kreis gemalt – sonst bliebe oben eine Kante.
        q.fillRect(0, view.boden - rad, w, rad);
      }
      // Das Dorf.
      for (const b of view.dorf) gebaeude(q, b, P, hell, rnd);
      // Die Wiese unten, mit Grasbüscheln, Pfützen und einem Weg.
      wiese(q, w, h, P, hell, rnd);
    });
  }

  // Eine Bergkette: ein Grat aus Mittelpunktverschiebung, darüber Schnee
  // bis zu einer ausgefransten Schneegrenze, am Grat ein heller Saum.
  function bergKette(q, w, yTop, yFuss, farbe, schnee, spitzen, saat) {
    const r = wuerfelVon(saat);
    let pts = [];
    for (let i = 0; i <= spitzen; i += 1) {
      const x = (i / spitzen) * w * 1.1 - w * 0.05;
      pts.push([x, yTop + (yFuss - yTop) * (0.05 + 0.6 * r())]);
    }
    let weite = (yFuss - yTop) * 0.4;
    while (pts[1][0] - pts[0][0] > 5 * view.dpr) {
      const neu = [pts[0]];
      for (let i = 1; i < pts.length; i += 1) {
        const [x0, y0] = pts[i - 1];
        const [x1, y1] = pts[i];
        neu.push([(x0 + x1) / 2, Math.min(yFuss, Math.max(yTop - (yFuss - yTop) * 0.1, (y0 + y1) / 2 + (r() - 0.5) * weite))]);
        neu.push(pts[i]);
      }
      pts = neu;
      weite *= 0.5;
    }
    const umriss = () => {
      q.beginPath();
      q.moveTo(-10, view.boden + 2);
      for (const [x, y] of pts) q.lineTo(x, y);
      q.lineTo(w + 10, view.boden + 2);
      q.closePath();
    };
    umriss();
    q.fillStyle = farbe;
    q.fill();
    // Schnee: oberhalb der Schneegrenze, im Umriss.
    q.save();
    umriss();
    q.clip();
    const grenze = yTop + (yFuss - yTop) * 0.24;
    q.fillStyle = schnee;
    q.beginPath();
    q.moveTo(-10, yTop - 50);
    q.lineTo(w + 10, yTop - 50);
    let welle = 0;
    for (let x = w + 10; x >= -10; x -= 5 * view.dpr) {
      welle = Math.max(-1, Math.min(1, welle + (r() - 0.5) * 0.35));
      q.lineTo(x, grenze + welle * (yFuss - yTop) * 0.09);
    }
    q.closePath();
    q.fill();
    // Ein dunkler Hauch über dem Fuss: Dunst im Tal.
    const v = q.createLinearGradient(0, yFuss - (yFuss - yTop) * 0.4, 0, view.boden);
    v.addColorStop(0, "rgba(10,12,30,0)");
    v.addColorStop(1, "rgba(10,12,30,0.45)");
    q.fillStyle = v;
    q.fillRect(-10, yTop - 50, w + 20, view.boden - yTop + 60);
    q.restore();
    // Der Saum am Grat.
    q.strokeStyle = schnee;
    q.globalAlpha = 0.5;
    q.lineWidth = Math.max(1, view.dpr);
    q.beginPath();
    pts.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y)));
    q.stroke();
    q.globalAlpha = 1;
  }

  // Eine Tanne als Silhouette: Stufen aus Dreiecken.
  function tanneMalen(q, x, fuss, breit, hoch, farbe, rand) {
    const stufen = Math.max(3, Math.round(hoch / (breit * 0.55)));
    q.fillStyle = farbe;
    q.beginPath();
    for (let i = 0; i < stufen; i += 1) {
      const t0 = i / stufen;
      const yU = fuss - hoch * 0.12 - (hoch * 0.88) * t0 * 0.92;
      const yO = fuss - hoch * 0.12 - (hoch * 0.88) * Math.min(1, (t0 + 1.6 / stufen));
      const b = breit * (1 - t0 * 0.85) / 2;
      q.moveTo(x - b, yU);
      q.lineTo(x, yO);
      q.lineTo(x + b, yU);
    }
    q.closePath();
    q.fill();
    q.fillRect(x - breit * 0.06, fuss - hoch * 0.14, breit * 0.12, hoch * 0.14);
    if (rand) {
      q.strokeStyle = rand;
      q.lineWidth = Math.max(1, breit * 0.04);
      q.beginPath();
      for (let i = 0; i < stufen; i += 1) {
        const t0 = i / stufen;
        const yU = fuss - hoch * 0.12 - (hoch * 0.88) * t0 * 0.92;
        const yO = fuss - hoch * 0.12 - (hoch * 0.88) * Math.min(1, (t0 + 1.6 / stufen));
        const b = breit * (1 - t0 * 0.85) / 2;
        q.moveTo(x - b * 0.2, yO + (yU - yO) * 0.2);
        q.lineTo(x, yO);
      }
      q.stroke();
    }
  }

  function waldHang(q, w, P, rnd) {
    const y0 = view.boden;
    const r = wuerfelVon(53);
    // Hinten eine Reihe Wald über die ganze Breite.
    q.fillStyle = P.wald;
    q.beginPath();
    q.moveTo(0, y0);
    const reihe = view.bs * 6;
    for (let x = -10; x <= w + 10; x += reihe * 0.5) q.lineTo(x, y0 - reihe * (0.9 + 0.5 * r()));
    q.lineTo(w, y0);
    q.closePath();
    q.fill();
    for (let x = -10; x <= w + 10; x += view.bs * 2.6) {
      const hh = view.bs * (5 + 4 * r());
      tanneMalen(q, x + r() * view.bs, y0 - reihe * 0.5, view.bs * (2.4 + r()), hh, P.wald, null);
    }
    // An den Rändern (quer) steigt der Hang steil an, voller Tannen.
    const seiten = [[0, view.links, 1], [view.links + view.breit, w, -1]];
    for (const [a, b, dir] of seiten) {
      if (b - a < 4) continue;
      q.fillStyle = P.wald;
      q.beginPath();
      if (dir > 0) {
        q.moveTo(a, y0);
        q.lineTo(a, y0 - (b - a) * 0.75 - view.bs * 8);
        q.quadraticCurveTo(b - (b - a) * 0.4, y0 - view.bs * 8, b + view.bs * 3, y0);
      } else {
        q.moveTo(b, y0);
        q.lineTo(b, y0 - (b - a) * 0.75 - view.bs * 8);
        q.quadraticCurveTo(a + (b - a) * 0.4, y0 - view.bs * 8, a - view.bs * 3, y0);
      }
      q.closePath();
      q.fill();
      for (let k = 0; k < (b - a) / (view.bs * 2); k += 1) {
        const t = r();
        const x = a + (b - a) * t;
        const hang = dir > 0 ? (1 - t) : t;
        const yb = y0 - ((b - a) * 0.75 + view.bs * 8) * hang * hang * 0.95;
        tanneMalen(q, x, yb + view.bs * 2, view.bs * (2.5 + 1.5 * r()), view.bs * (6 + 5 * r()), P.tanne, P.tanneRand);
      }
    }
    void rnd;
  }

  // Ein beleuchtetes Fenster: warmes Licht, ein weicher Schein darum.
  function fenster(q, x, y, bw, bh, hell, rnd, an = true) {
    const s = view.bs;
    if (an) {
      const sp = glanz("rgba(255,190,110,0.5)", 64);
      q.save();
      q.globalCompositeOperation = "lighter";
      q.globalAlpha = hell ? 0.35 : 0.7;
      q.drawImage(sp, x + bw / 2 - bw * 2, y + bh / 2 - bh * 2, bw * 4, bh * 4);
      q.restore();
    }
    q.fillStyle = an ? (rnd() < 0.3 ? "#ffd894" : "#ffc36e") : "#1b1d2e";
    q.fillRect(x, y, bw, bh);
    q.fillStyle = an ? "rgba(140,70,30,0.55)" : "rgba(0,0,0,0.3)";
    q.fillRect(x + bw / 2 - s * 0.06, y, s * 0.12, bh);
    q.fillRect(x, y + bh * 0.45, bw, s * 0.1);
  }

  function gebaeude(q, b, P, hell, rnd) {
    const s = view.bs;
    const cx = X(b.cx);
    const y0 = view.boden;
    if (b.art === "tanne") { tanneMalen(q, cx, y0 + s * 0.2, b.w * s, b.h * s, P.tanne, P.tanneRand); return; }
    if (b.art === "linde") {
      q.fillStyle = P.holz;
      q.fillRect(cx - s * 0.35, y0 - s * 2.2, s * 0.7, s * 2.2);
      q.fillStyle = P.linde;
      for (let i = 0; i < 9; i += 1) {
        const a = (i / 9) * TAU;
        q.beginPath();
        q.arc(cx + Math.cos(a) * b.w * s * 0.28, y0 - s * 4.4 + Math.sin(a) * s * 1.6, s * 1.6, 0, TAU);
        q.fill();
      }
      q.beginPath();
      q.arc(cx, y0 - s * 4.6, s * 2.3, 0, TAU);
      q.fill();
      return;
    }
    if (b.art === "weide") { weide(q, b, P, rnd); return; }
    if (b.art === "turm") {
      const w2 = (b.w * s) / 2;
      q.fillStyle = P.kirche;
      q.fillRect(cx - w2, y0 - b.h * s, w2 * 2, b.h * s);
      // Kanten und Schallfenster.
      q.fillStyle = P.wandHell;
      q.fillRect(cx - w2, y0 - b.h * s, w2 * 0.25, b.h * s);
      q.fillStyle = "#14121c";
      q.beginPath();
      q.moveTo(cx - w2 * 0.4, y0 - b.h * s + s * 3.2);
      q.lineTo(cx - w2 * 0.4, y0 - b.h * s + s * 1.6);
      q.quadraticCurveTo(cx, y0 - b.h * s + s * 1.0, cx + w2 * 0.4, y0 - b.h * s + s * 1.6);
      q.lineTo(cx + w2 * 0.4, y0 - b.h * s + s * 3.2);
      q.closePath();
      q.fill();
      // Das Zifferblatt, schwach beleuchtet.
      const zy = y0 - b.h * s + s * 4.6;
      q.fillStyle = hell ? "#e8e4d0" : "#c9b98a";
      q.beginPath();
      q.arc(cx, zy, w2 * 0.55, 0, TAU);
      q.fill();
      q.strokeStyle = "#3a3020";
      q.lineWidth = Math.max(1, s * 0.12);
      q.beginPath();
      q.moveTo(cx, zy);
      q.lineTo(cx, zy - w2 * 0.4);
      q.moveTo(cx, zy);
      q.lineTo(cx + w2 * 0.3, zy + w2 * 0.1);
      q.stroke();
      // Der spitze Helm mit Kugel und Kreuz.
      q.fillStyle = P.turmDach;
      q.beginPath();
      q.moveTo(cx - w2 - s * 0.3, y0 - b.h * s);
      q.lineTo(cx, y0 - (b.h + b.dach) * s);
      q.lineTo(cx + w2 + s * 0.3, y0 - b.h * s);
      q.closePath();
      q.fill();
      q.strokeStyle = P.dachRand;
      q.lineWidth = Math.max(1, s * 0.15);
      q.beginPath();
      q.moveTo(cx - w2 - s * 0.3, y0 - b.h * s);
      q.lineTo(cx, y0 - (b.h + b.dach) * s);
      q.stroke();
      q.strokeStyle = hell ? "#d8d0a0" : "#8a7a50";
      q.lineWidth = Math.max(1, s * 0.14);
      q.beginPath();
      q.moveTo(cx, y0 - (b.h + b.dach) * s);
      q.lineTo(cx, y0 - (b.h + b.dach + 1.4) * s);
      q.moveTo(cx - s * 0.45, y0 - (b.h + b.dach + 1) * s);
      q.lineTo(cx + s * 0.45, y0 - (b.h + b.dach + 1) * s);
      q.stroke();
      return;
    }
    const w2 = (b.w * s) / 2;
    const hw = b.h * s;
    const dachY = y0 - hw;
    const ueber = UEBER * s;
    const holz = b.art === "stall" || b.art === "chalet";
    // Wand.
    q.fillStyle = b.art === "kirche" ? P.kirche : holz ? P.holz : P.wand;
    q.fillRect(cx - w2, dachY, w2 * 2, hw);
    if (holz) {
      q.strokeStyle = "rgba(0,0,0,0.25)";
      q.lineWidth = Math.max(1, s * 0.08);
      q.beginPath();
      for (let x = cx - w2 + s * 0.7; x < cx + w2; x += s * 0.7) { q.moveTo(x, dachY); q.lineTo(x, y0); }
      q.stroke();
    }
    if (b.art === "bauernhaus") {
      // Unten Stein, oben Holz (Riegel).
      q.fillStyle = P.stein;
      q.fillRect(cx - w2, y0 - hw * 0.45, w2 * 2, hw * 0.45);
      q.fillStyle = P.holz;
      q.fillRect(cx - w2, dachY, w2 * 2, hw * 0.55);
    }
    // Schatten unter dem Dach.
    q.fillStyle = "rgba(0,0,0,0.28)";
    q.fillRect(cx - w2, dachY, w2 * 2, s * 0.6);
    // Fenster.
    if (b.art === "stall") {
      q.fillStyle = P.holzHell;
      q.fillRect(cx - s * 1.8, y0 - s * 3.2, s * 3.6, s * 3.2);
      q.strokeStyle = "rgba(0,0,0,0.35)";
      q.lineWidth = Math.max(1, s * 0.12);
      q.beginPath();
      q.moveTo(cx - s * 1.8, y0 - s * 3.2);
      q.lineTo(cx + s * 1.8, y0);
      q.moveTo(cx + s * 1.8, y0 - s * 3.2);
      q.lineTo(cx - s * 1.8, y0);
      q.stroke();
      fenster(q, cx + w2 - s * 2.2, y0 - s * 3.4, s * 1.1, s * 0.9, hell, rnd, true);
      // Heu im Giebel.
      q.fillStyle = hell ? "#a89a5a" : "#5a4a2a";
      q.beginPath();
      q.moveTo(cx - s * 1.2, dachY);
      q.lineTo(cx, dachY - s * 1.6);
      q.lineTo(cx + s * 1.2, dachY);
      q.closePath();
      q.fill();
    } else if (b.art === "kirche") {
      for (let k = -1; k <= 1; k += 1) {
        const fx = cx + k * s * 2.4 - s * 0.55;
        q.fillStyle = "#ffcf7a";
        q.beginPath();
        q.moveTo(fx, y0 - s * 1.2);
        q.lineTo(fx, y0 - s * 3.4);
        q.quadraticCurveTo(fx + s * 0.55, y0 - s * 4.1, fx + s * 1.1, y0 - s * 3.4);
        q.lineTo(fx + s * 1.1, y0 - s * 1.2);
        q.closePath();
        q.fill();
        const sp = glanz("rgba(255,190,110,0.5)", 64);
        q.save();
        q.globalCompositeOperation = "lighter";
        q.globalAlpha = hell ? 0.3 : 0.55;
        q.drawImage(sp, fx - s * 1.6, y0 - s * 4.6, s * 4.2, s * 4.2);
        q.restore();
      }
    } else {
      const reihen = b.h > 5 ? 2 : 1;
      const spalten = Math.max(2, Math.floor(b.w / 2.4));
      for (let rr = 0; rr < reihen; rr += 1) {
        for (let c = 0; c < spalten; c += 1) {
          const fx = cx - w2 + (w2 * 2) * ((c + 0.5) / spalten) - s * 0.55;
          const fy = y0 - hw + s * (0.95 + rr * 2.2);
          fenster(q, fx, fy, s * 1.1, s * 1.15, hell, rnd, rnd() < 0.72);
        }
      }
      // Tür.
      q.fillStyle = P.holzHell;
      q.fillRect(cx - s * 0.6 + (b.art === "chalet" ? s * 1.4 : 0), y0 - s * 1.9, s * 1.2, s * 1.9);
      if (b.art === "chalet") {
        // Balkon mit Geranien.
        q.fillStyle = P.holzHell;
        q.fillRect(cx - w2 - s * 0.3, dachY + s * 2.6, w2 * 2 + s * 0.6, s * 0.35);
        q.fillStyle = hell ? "#e06070" : "#9a2e3a";
        for (let x = cx - w2; x < cx + w2; x += s * 0.55) q.fillRect(x, dachY + s * 2.35, s * 0.32, s * 0.3);
      }
    }
    // Dach mit hellem First und Schnee? – nein, Regen: ein nasser Glanz.
    q.fillStyle = P.dach;
    q.beginPath();
    q.moveTo(cx - w2 - ueber, dachY + s * 0.15);
    q.lineTo(cx, dachY - b.dach * s);
    q.lineTo(cx + w2 + ueber, dachY + s * 0.15);
    q.closePath();
    q.fill();
    q.strokeStyle = P.dachRand;
    q.lineWidth = Math.max(1, s * 0.2);
    q.beginPath();
    q.moveTo(cx - w2 - ueber, dachY + s * 0.15);
    q.lineTo(cx, dachY - b.dach * s);
    q.lineTo(cx + w2 + ueber, dachY + s * 0.15);
    q.stroke();
    // Ziegelreihen.
    q.strokeStyle = "rgba(255,255,255,0.05)";
    q.lineWidth = Math.max(1, s * 0.08);
    q.beginPath();
    for (let k = 1; k < 4; k += 1) {
      const t = k / 4;
      q.moveTo(cx - (w2 + ueber) * (1 - t), dachY - b.dach * s * t);
      q.lineTo(cx + (w2 + ueber) * (1 - t), dachY - b.dach * s * t);
    }
    q.stroke();
    if (b.kamin) {
      const kx = cx + b.kamin * s;
      const ky = y0 - (profil(b, b.kamin) + 1.2) * s;
      q.fillStyle = P.stein;
      q.fillRect(kx - s * 0.45, ky, s * 0.9, s * 1.6);
      q.fillStyle = "rgba(0,0,0,0.4)";
      q.fillRect(kx - s * 0.55, ky - s * 0.1, s * 1.1, s * 0.3);
    }
  }

  function weide(q, b, P, rnd) {
    const s = view.bs;
    const y0 = view.boden;
    const a = X(b.cx - b.w / 2);
    const e = X(b.cx + b.w / 2);
    // Der Zaun.
    q.strokeStyle = P.zaun;
    q.lineWidth = Math.max(1, s * 0.22);
    q.beginPath();
    for (let x = a; x <= e + 1; x += s * 2.2) { q.moveTo(x, y0); q.lineTo(x, y0 - s * 1.5); }
    q.moveTo(a, y0 - s * 1.2); q.lineTo(e, y0 - s * 1.2);
    q.moveTo(a, y0 - s * 0.6); q.lineTo(e, y0 - s * 0.6);
    q.stroke();
    // Drei Kühe, grasend.
    for (const [t, dir] of b.w > 12 ? [[0.22, 1], [0.55, -1], [0.83, 1]] : [[0.3, 1], [0.74, -1]]) {
      const x = a + (e - a) * t;
      kuh(q, x, y0 - s * 0.1, s * 0.95, dir, P);
    }
    void rnd;
  }

  function kuh(q, x, y, s, dir, P) {
    q.save();
    q.translate(x, y);
    q.scale(dir, 1);
    q.fillStyle = P.kuh;
    q.beginPath();
    q.ellipse(0, -s * 1.5, s * 1.6, s * 0.75, 0, 0, TAU);
    q.fill();
    q.fillRect(-s * 1.3, -s * 1.2, s * 0.32, s * 1.2);
    q.fillRect(-s * 0.7, -s * 1.2, s * 0.32, s * 1.2);
    q.fillRect(s * 0.6, -s * 1.2, s * 0.32, s * 1.2);
    q.fillRect(s * 1.1, -s * 1.2, s * 0.32, s * 1.2);
    // Kopf unten im Gras.
    q.beginPath();
    q.ellipse(s * 1.85, -s * 0.85, s * 0.42, s * 0.6, 0.5, 0, TAU);
    q.fill();
    q.fillStyle = P.kuhFleck;
    q.globalAlpha = 0.5;
    q.beginPath();
    q.ellipse(-s * 0.4, -s * 1.7, s * 0.5, s * 0.32, 0.3, 0, TAU);
    q.ellipse(s * 0.7, -s * 1.4, s * 0.35, s * 0.28, -0.2, 0, TAU);
    q.fill();
    q.restore();
  }

  function wiese(q, w, h, P, hell, rnd) {
    const y0 = view.boden;
    const v = q.createLinearGradient(0, y0, 0, h);
    v.addColorStop(0, P.wieseRand);
    v.addColorStop(0.18, P.wiese);
    v.addColorStop(1, P.fuss);
    q.fillStyle = v;
    q.fillRect(0, y0, w, h - y0);
    // Ein Weg quer durchs Bild, etwas heller.
    q.fillStyle = hell ? "rgba(150,150,190,0.18)" : "rgba(120,110,140,0.1)";
    q.beginPath();
    q.moveTo(0, y0 + view.fuss * 0.28);
    q.bezierCurveTo(w * 0.3, y0 + view.fuss * 0.2, w * 0.6, y0 + view.fuss * 0.42, w, y0 + view.fuss * 0.3);
    q.lineTo(w, y0 + view.fuss * 0.46);
    q.bezierCurveTo(w * 0.6, y0 + view.fuss * 0.58, w * 0.3, y0 + view.fuss * 0.36, 0, y0 + view.fuss * 0.44);
    q.closePath();
    q.fill();
    // Pfützen, in denen sich die Fenster spiegeln.
    const r = wuerfelVon(91);
    for (let i = 0; i < 7; i += 1) {
      const px = r() * w;
      const py = y0 + view.fuss * (0.3 + 0.35 * r());
      const pw = view.bs * (3 + 4 * r());
      const g2 = q.createLinearGradient(0, py - view.bs * 0.5, 0, py + view.bs * 0.5);
      g2.addColorStop(0, hell ? "rgba(180,190,255,0.35)" : "rgba(90,90,140,0.35)");
      g2.addColorStop(1, hell ? "rgba(120,130,200,0.15)" : "rgba(255,180,100,0.12)");
      q.fillStyle = g2;
      q.beginPath();
      q.ellipse(px, py, pw, view.bs * 0.45, 0, 0, TAU);
      q.fill();
    }
    // Grasbüschel.
    q.strokeStyle = hell ? "#4f8a74" : "#1d3a2e";
    q.lineWidth = Math.max(1, view.dpr);
    q.beginPath();
    for (let i = 0; i < w / (view.dpr * 7); i += 1) {
      const gx = r() * w;
      const gy = y0 + 2 + r() * (h - y0 - 4);
      const l = view.dpr * (3 + 4 * r());
      q.moveTo(gx, gy);
      q.lineTo(gx - l * 0.3, gy - l);
      q.moveTo(gx, gy);
      q.lineTo(gx + l * 0.25, gy - l * 0.9);
    }
    q.stroke();
    void rnd;
  }

  // Die Wolken: ein Band oben, das sich wiederholt (es zieht langsam) – flache
  // Ballen in Schichten, oben schwer und dunkel, unten etwas heller und
  // ausgefranst, mit einem Hauch Licht vom Dorf. Hell: dieselben Ballen, vom
  // Blitz von innen erleuchtet.
  function wolkenBand(hell) {
    const bw = Math.round(view.pw * 1.25);
    const bh = Math.round(view.wolke + (view.boden - view.wolke) * 0.14);
    return bild(`wolken-${hell ? "hell" : "dunkel"}`, bw, bh, (q, w, h) => {
      const r = wuerfelVon(4242);
      const unten = view.wolke;
      const d = view.dpr;
      // Eine dunkle Decke oben.
      const v = q.createLinearGradient(0, 0, 0, unten);
      v.addColorStop(0, hell ? "rgba(62,68,122,1)" : "rgba(6,7,16,1)");
      v.addColorStop(0.55, hell ? "rgba(78,84,140,0.96)" : "rgba(12,13,28,0.97)");
      v.addColorStop(1, hell ? "rgba(92,98,156,0)" : "rgba(20,22,42,0)");
      q.fillStyle = v;
      q.fillRect(0, 0, w, unten);
      // Ein Ballen: eine flache Ellipse, innen dicht, aussen weich.
      const ballen = (x, y, rad, flach, innen, aussen, alpha) => {
        for (const dx of [0, -w, w]) {
          const xx = x + dx;
          if (xx + rad < 0 || xx - rad > w) continue;
          q.save();
          q.translate(xx, y);
          q.scale(1, flach);
          const gr = q.createRadialGradient(0, 0, 0, 0, 0, rad);
          gr.addColorStop(0, innen);
          gr.addColorStop(0.62, innen);
          gr.addColorStop(1, aussen);
          q.globalAlpha = alpha;
          q.fillStyle = gr;
          q.beginPath();
          q.arc(0, 0, rad, 0, TAU);
          q.fill();
          q.restore();
        }
      };
      // Schichten von oben nach unten: [Anzahl, Mitte (Anteil von unten),
      // Radius min, max, Farbe dunkel, Farbe hell].
      const schichten = [
        [18, 0.35, 70, 130, [14, 15, 32], [88, 94, 150]],
        [26, 0.62, 48, 96, [19, 20, 40], [104, 110, 168]],
        [34, 0.84, 34, 70, [25, 26, 48], [124, 130, 188]],
        [40, 0.98, 22, 46, [31, 32, 56], [146, 152, 208]],
      ];
      for (const [n, mitte, rMin, rMax, dunkel, licht] of schichten) {
        const [cr, cg, cb] = hell ? licht : dunkel;
        for (let i = 0; i < n; i += 1) {
          const x = r() * w;
          const rad = (rMin + r() * (rMax - rMin)) * d;
          const y = unten * mitte + (r() - 0.5) * rad * 0.5;
          const k = 0.85 + 0.3 * r();
          const innen = `rgba(${Math.round(cr * k)},${Math.round(cg * k)},${Math.round(cb * k)},1)`;
          const aussen = `rgba(${cr},${cg},${cb},0)`;
          ballen(x, y, rad, 0.55 + 0.15 * r(), innen, aussen, 0.95);
          // Die Unterseite: ein Hauch heller (dunkel: warm vom Dorf).
          const lu = hell ? "rgba(200,206,255,0.5)" : "rgba(70,60,80,0.45)";
          ballen(x + rad * 0.1, y + rad * 0.32, rad * 0.7, 0.35, lu, lu.replace(/[\d.]+\)$/, "0)"), 0.6);
        }
      }
      // Fetzen unter dem Saum.
      for (let i = 0; i < 26; i += 1) {
        const x = r() * w;
        const rad = (14 + 30 * r()) * d;
        const y = unten + (4 + 22 * r()) * d;
        const c = hell ? "rgba(150,156,210,0.7)" : "rgba(30,31,54,0.75)";
        ballen(x, y, rad, 0.28, c, c.replace(/[\d.]+\)$/, "0)"), 0.8);
      }
    });
  }

  // Eine Flamme (ein Tropfen von Gelb nach Rot), vorgemalt.
  function flammeBild() {
    return bild("flamme", 48, 96, (q, w, h) => {
      const v = q.createRadialGradient(w / 2, h * 0.78, 2, w / 2, h * 0.7, h * 0.62);
      v.addColorStop(0, "rgba(255,250,210,1)");
      v.addColorStop(0.25, "rgba(255,210,90,0.95)");
      v.addColorStop(0.6, "rgba(255,110,30,0.7)");
      v.addColorStop(1, "rgba(200,40,10,0)");
      q.fillStyle = v;
      q.beginPath();
      q.moveTo(w / 2, 0);
      q.bezierCurveTo(w * 0.9, h * 0.45, w, h * 0.75, w / 2, h);
      q.bezierCurveTo(0, h * 0.75, w * 0.1, h * 0.45, w / 2, 0);
      q.fill();
    });
  }

  // Ein weicher Rauchballen: hell (aus dem Kamin, vom Fenster beschienen)
  // oder dunkel (vom Brand).
  function rauchBild(hell) {
    return bild(`rauch-${hell ? "hell" : "dunkel"}`, 64, 64, (q, w) => {
      const v = q.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      const [r, gg, b] = hell ? [150, 148, 175] : [40, 34, 44];
      v.addColorStop(0, `rgba(${r},${gg},${b},0.5)`);
      v.addColorStop(0.5, `rgba(${r},${gg},${b},0.26)`);
      v.addColorStop(1, `rgba(${r},${gg},${b},0)`);
      q.fillStyle = v;
      q.fillRect(0, 0, w, w);
    });
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  // Der Weg eines Asts im Bild bis zur Zeit tau: die Stufen, dazwischen kleine
  // Zacken. Die Höhe zählt von der Wolke bis zur Oberkante des Dorfs an
  // dieser Stelle: So kommt der Hauptast genau beim Einschlag auf dem Dach
  // an, auch über dem Kirchturm.
  function astPunkte(ast, tau, bisRute = null, ganz = false) {
    const kn = ast.knoten;
    const pts = [];
    const knick = Math.max(1.5, Math.min(view.sx, view.sy) * 0.5);
    let vor = null;
    for (let i = 0; i < kn.length; i += 1) {
      const k = kn[i];
      if (!ganz && k.t > tau) break;
      let px = X(k.x);
      const ok = oberkante(k.x).y;
      let py = view.wolke + (1 - k.y / K.H) * (ok - view.wolke);
      if (i === kn.length - 1 && bisRute) {
        const sp = rutenSpitze(bisRute.x);
        px = sp.x * view.dpr;
        py = sp.y * view.dpr;
      }
      if (vor) {
        const dx = px - vor[0];
        const dy = py - vor[1];
        const l = Math.hypot(dx, dy) || 1;
        const nx = -dy / l;
        const ny = dx / l;
        const w1 = 0.3 + 0.25 * Math.abs(k.k2);
        pts.push([vor[0] + dx * w1 + nx * k.k1 * knick, vor[1] + dy * w1 + ny * k.k1 * knick]);
      }
      pts.push([px, py]);
      vor = [px, py];
    }
    return pts;
  }

  function linie(pts, breite, farbe, alpha) {
    if (pts.length < 2 || alpha <= 0.002) return;
    g.globalAlpha = Math.min(1, alpha);
    g.strokeStyle = farbe;
    g.lineWidth = breite;
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i += 1) g.lineTo(pts[i][0], pts[i][1]);
    g.stroke();
  }

  // Der Leitblitz: blass und zittrig, der Hauptast heller und dicker; die
  // jüngste Stufe blitzt kurz auf.
  function zeichneLeiter(L, tau) {
    const d = view.dpr;
    const def = L.def;
    for (let k = def.aeste.length - 1; k >= 0; k -= 1) {
      const ast = def.aeste[k];
      const pts = astPunkte(ast, tau);
      if (pts.length < 2) continue;
      let alpha = ast.hell;
      if (ast.art === "taeusch") {
        // Er versiegt: kurz nach seiner letzten Stufe verblasst er.
        const letzte = ast.knoten[ast.knoten.length - 1].t;
        if (tau > letzte + 60) alpha *= clamp(1 - (tau - letzte - 60) / 260, 0, 1);
      }
      if (alpha <= 0.01) continue;
      if (ast.art === "haupt") {
        linie(pts, 10 * d, "#5f7fe0", 0.1);
        linie(pts, 4.2 * d, "#b4c8ff", 0.42);
        linie(pts, 2.1 * d, "#ffffff", 1);
      } else if (ast.art === "taeusch") {
        linie(pts, 3 * d, "#8a7ad8", 0.12 * alpha);
        linie(pts, 1.1 * d, "#c9bdff", 0.75 * alpha);
      } else {
        linie(pts, 2.4 * d, "#8070d0", 0.1 * alpha);
        linie(pts, 0.9 * d, "#bfb2ff", 0.75 * alpha);
      }
      // Die jüngste Stufe blitzt auf.
      const kn = ast.knoten;
      let j = 0;
      while (j + 1 < kn.length && kn[j + 1].t <= tau) j += 1;
      if (j > 0 && tau - kn[j].t < 55) {
        const last2 = pts.slice(-3);
        linie(last2, (ast.art === "haupt" ? 3.4 : 1.6) * d, "#ffffff", ast.art === "haupt" ? 0.9 : 0.35 * alpha);
      }
      // Ein Leuchten an der Spitze – am Hauptast hell, an den Ästen kaum.
      const sp = pts[pts.length - 1];
      const gr = (ast.art === "haupt" ? 16 : 6) * d;
      g.globalAlpha = (ast.art === "haupt" ? 0.85 : 0.3) * alpha;
      g.drawImage(glanz("rgba(190,210,255,1)", 64), sp[0] - gr, sp[1] - gr, gr * 2, gr * 2);
    }
    // Wo er aus der Wolke kommt, glimmt sie.
    const o = [X(def.x0), view.wolke];
    const gr = 60 * d;
    g.globalAlpha = 0.28;
    g.drawImage(glanz("rgba(150,160,255,1)", 64), o[0] - gr, o[1] - gr * 0.6, gr * 2, gr * 1.4);
  }

  // Der Einschlag: der Hauptast grell, mit Nachleuchten; die Äste kurz mit.
  function zeichneEinschlag(L, seit) {
    const d = view.dpr;
    const def = L.def;
    const e = seit < 0.09 ? 1 : Math.max(0, 1 - (seit - 0.09) / 0.4);
    const nach = Math.max(0, 1 - seit / 1.1);
    if (e <= 0 && nach <= 0) return false;
    const stark = ruhig() ? 0.55 : 1;
    const pts = astPunkte(def.aeste[0], Infinity, L.fang, true);
    if (e > 0) {
      linie(pts, 18 * d, "#7f9cff", 0.09 * e * stark);
      linie(pts, 6 * d, "#d6e2ff", 0.4 * e * stark);
      linie(pts, 2.4 * d, "#ffffff", e);
      for (let k = 1; k < def.aeste.length; k += 1) {
        const ast = def.aeste[k];
        if (ast.art === "taeusch") continue;
        linie(astPunkte(ast, Infinity, null, false), 1.4 * d, "#e6e0ff", 0.6 * e * ast.hell * 2);
      }
      // Der Lichtball am Einschlag.
      const sp = pts[pts.length - 1];
      const gr = 70 * d * (0.6 + 0.4 * e);
      g.globalAlpha = 0.75 * e * stark;
      g.drawImage(glanz("rgba(200,215,255,1)", 64), sp[0] - gr, sp[1] - gr, gr * 2, gr * 2);
    }
    // Das Nachbild: violett, dünn.
    linie(pts, 1.6 * d, "#b49cff", 0.45 * nach * nach);
    return true;
  }

  function zeichneHimmel() {
    const t = state.zeit;
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.drawImage(hintergrund(false), 0, 0);
    // Erhellt, solange ein Einschlag leuchtet (höchstens bis FLASH).
    const seit = state.zeit - state.flashZeit;
    const max = (ruhig() ? 0.16 : 0.5) * (state.flashStark || 1);
    const f = seit < 0.06 ? 1 : Math.max(0, 1 - (seit - 0.06) / 0.5);
    state.flash = f * f * max;
    if (state.flash > 0.01) {
      g.globalAlpha = state.flash;
      g.drawImage(hintergrund(true), 0, 0);
      g.globalAlpha = 1;
    }
    // Die Wolken ziehen langsam (zweimal gemalt, nahtlos).
    const band = wolkenBand(false);
    const v = (t * 5 * view.dpr) % band.width;
    g.drawImage(band, -v, 0);
    g.drawImage(band, band.width - v, 0);
    if (state.flash > 0.01) {
      const hb = wolkenBand(true);
      g.globalAlpha = Math.min(1, state.flash * 1.25);
      g.drawImage(hb, -v, 0);
      g.drawImage(hb, hb.width - v, 0);
      g.globalAlpha = 1;
    }
  }

  // Der Regen: drei Schichten Striche, je ein Pfad – schräg mit dem Wind.
  const REGEN = (() => {
    const r = wuerfelVon(777);
    return [0, 1, 2].map((s) => Array.from({ length: [120, 72, 34][s] }, () => [r(), r()]));
  })();
  function zeichneRegen() {
    const d = view.dpr;
    const w = view.pw;
    const h = view.ph;
    const schraeg = state.wind * 0.16;
    g.globalCompositeOperation = "source-over";
    const schichten = [
      { v: 520, l: 9, b: 0.8, a: 0.16, f: "#9fb0e8" },
      { v: 780, l: 15, b: 1, a: 0.2, f: "#b6c4f2" },
      { v: 1100, l: 24, b: 1.3, a: 0.24, f: "#c8d4ff" },
    ];
    const t = state.zeit;
    for (let s = 0; s < 3; s += 1) {
      const S = schichten[s];
      const dy = S.l * d;
      const dx = dy * schraeg;
      g.globalAlpha = S.a * (ruhig() ? 0.6 : 1) + state.flash * 0.3;
      g.strokeStyle = S.f;
      g.lineWidth = S.b * d;
      g.beginPath();
      const hoehe = h + dy;
      for (const [rx, ry] of REGEN[s]) {
        const y = ((ry * hoehe + t * S.v * d) % hoehe) - dy;
        const x = ((rx * (w + h * 0.4) + (y + dy) * schraeg) % (w + h * 0.4)) - h * 0.2;
        g.moveTo(x, y);
        g.lineTo(x + dx, y + dy);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  // Ein Feuer: Flammen, die flackern, ein Schein darum, Rauch steigt auf.
  function zeichneFeuer() {
    if (!state.feuer.length) return;
    const d = view.dpr;
    const fl = flammeBild();
    const t = state.zeit;
    g.globalCompositeOperation = "lighter";
    for (const f of state.feuer) {
      const o = feuerOrt(f);
      const an = clamp((t - f.zeit) / 0.5, 0.2, 1);
      // Der Schein.
      const flacker = 0.85 + 0.15 * Math.sin(t * 9 + f.saat) * Math.sin(t * 5.3 + f.saat * 2);
      const gr = (o.w * 1.6 + 30) * d * an;
      g.globalAlpha = 0.45 * flacker * an;
      g.drawImage(glanz("rgba(255,140,50,1)", 64), o.x * d - gr, (o.y - o.h * 0.4) * d - gr, gr * 2, gr * 2);
      // Die Flammen.
      const n = 5;
      for (let i = 0; i < n; i += 1) {
        const k = (i + 0.5) / n - 0.5;
        const hh = o.h * d * an * (0.75 + 0.35 * Math.sin(t * (7 + i) + f.saat + i * 1.7)) * (1 - Math.abs(k) * 0.9);
        const ww = hh * 0.5;
        g.globalAlpha = 0.85;
        g.drawImage(fl, o.x * d + k * o.w * d * 0.8 - ww / 2, o.y * d - hh, ww, hh);
      }
    }
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
  }

  function zeichneTeile() {
    const d = view.dpr;
    const rbHell = rauchBild(true);
    const rbDunkel = rauchBild(false);
    g.globalCompositeOperation = "source-over";
    for (const p of state.teile) {
      if (p.art !== "rauch") continue;
      const a = Math.sin(Math.PI * Math.min(1, p.t / p.leben)) * (p.dunkel ?? 0.5);
      g.globalAlpha = a;
      const r = p.r * d * 1.6;
      g.drawImage(p.hell ? rbHell : rbDunkel, p.x * d - r, p.y * d - r, r * 2, r * 2);
    }
    g.globalCompositeOperation = "lighter";
    for (const p of state.teile) {
      if (p.art === "rauch") continue;
      const k = 1 - p.t / p.leben;
      const farbe = p.art === "glut" ? "rgba(255,150,60,1)" : p.farbe === "gold" ? "rgba(255,210,120,1)" : "rgba(170,200,255,1)";
      const r = p.r * d * (p.art === "glut" ? 2.2 : 2.6);
      g.globalAlpha = k;
      g.drawImage(glanz(farbe, 32), p.x * d - r, p.y * d - r, r * 2, r * 2);
    }
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
  }

  // Ein Ableiter: ein Kupferstab mit Spitze auf dem Dach (oder ein Mast im
  // Gras). Scharf gestellt glimmt die Spitze, und ein Bogen zeigt, wie weit
  // er fängt.
  function zeichneRute(R) {
    const d = view.dpr;
    const o = rutenSpitze(R.x);
    const S = bildLauf();
    const t = state.zeit;
    const scharf = R.fing < 0 && S?.G && R.gNr === S.gNr;
    const weg = R.fing >= 0 ? clamp(1 - (t - R.fing - 1.2) / 0.6, 0, 1) : scharf ? 1 : clamp(1 - (t - R.zeit - 0.3) / 0.6, 0, 1);
    if (weg <= 0) return false;
    const auf = clamp((t - R.zeit) / 0.12, 0, 1);
    const x = o.x * d;
    const y = o.y * d;
    const fuss = o.fuss * d;
    const spitze = fuss + (y - fuss) * auf;
    g.globalAlpha = weg;
    // Der Fangbereich: ein flacher Bogen über der Oberkante.
    if (scharf) {
      const rx = kern.rVon(R.gNr) * view.sx;
      g.strokeStyle = "rgba(150,190,255,0.45)";
      g.lineWidth = 1.2 * d;
      g.setLineDash([4 * d, 5 * d]);
      g.beginPath();
      g.ellipse(x, fuss, rx, Math.min(rx * 0.5, 34 * d), 0, Math.PI, TAU);
      g.stroke();
      g.setLineDash([]);
    }
    // Der Stab.
    g.strokeStyle = "#1a1210";
    g.lineWidth = 3.2 * d;
    g.beginPath();
    g.moveTo(x, fuss);
    g.lineTo(x, spitze);
    g.stroke();
    g.strokeStyle = R.fing >= 0 ? "#ffe2b0" : "#d98a4a";
    g.lineWidth = 1.6 * d;
    g.beginPath();
    g.moveTo(x, fuss);
    g.lineTo(x, spitze);
    g.stroke();
    // Die Spitze.
    g.fillStyle = "#f0b070";
    g.beginPath();
    g.arc(x, spitze, 2.2 * d, 0, TAU);
    g.fill();
    if (scharf || R.fing >= 0) {
      const puls = R.fing >= 0 ? clamp(1 - (t - R.fing) / 0.8, 0, 1) * 1.5 : 0.55 + 0.25 * Math.sin(t * 18 + R.x);
      const gr = (R.fing >= 0 ? 30 : 12) * d;
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = weg * puls;
      g.drawImage(glanz("rgba(160,200,255,1)", 64), x - gr, spitze - gr, gr * 2, gr * 2);
      g.globalCompositeOperation = "source-over";
    }
    // Was er bringt (der Wert beim Setzen) – über der Spitze.
    if (scharf) {
      g.globalAlpha = weg;
      g.font = `700 ${Math.round(12 * d)}px system-ui, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "bottom";
      g.fillStyle = "rgba(10,12,26,0.6)";
      g.fillText(`+${R.wert}`, x + d, spitze - 6 * d + d);
      g.fillStyle = "#ffd36a";
      g.fillText(`+${R.wert}`, x, spitze - 6 * d);
    }
    g.globalAlpha = 1;
    return true;
  }

  // Die Geister: wo die anderen ihren letzten Ableiter gesetzt haben – ein
  // blasser Stab in ihrer Farbe, darüber ihr Name (geist.js, namen). Sie
  // spielen dieselbe Welt, nur in ihrem eigenen Tempo.
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = (window.LernappGeist?.orte?.(gegner) || []).filter((o) => o.ziel || o.b > 0);
    if (!orte.length) return;
    const d = view.dpr;
    orte.forEach((o) => {
      // Wem im Live-Modus zugeschaut wird, der spielt hier selbst – kein
      // Geist dazu, nur sein Name.
      if (o.ziel) return;
      const sp = rutenSpitze(clamp(o.a / 10, 0, K.B));
      g.globalAlpha = 0.5 * o.blass;
      g.strokeStyle = o.farbe;
      g.fillStyle = o.farbe;
      g.lineWidth = 2 * d;
      g.beginPath();
      g.moveTo(sp.x * d, sp.fuss * d);
      g.lineTo(sp.x * d, sp.y * d);
      g.stroke();
      g.beginPath();
      g.arc(sp.x * d, sp.y * d, 3 * d, 0, TAU);
      g.fill();
    });
    g.globalAlpha = 1;
    g.save();
    g.setTransform(d, 0, 0, d, 0, 0);
    window.LernappGeist.namen(g, orte.map((o) => {
      const sp = rutenSpitze(clamp(o.a / 10, 0, K.B));
      return { ...o, sx: sp.x, sy: sp.y - 24, weit: "" };
    }), { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  // Der Wanderer mit dem Schirm. Läuft ein Leitblitz, knistert der Schirm,
  // und ein schwacher Kreis zeigt, wie weit er anzieht.
  function zeichneWanderer() {
    const S = state.S;
    if (!S || state.phase === "bereit") return;
    const w = kern.wandererBei(S);
    if (!w || w.da <= 0) return;
    const d = view.dpr;
    const s = view.bs;
    const x = X(w.x);
    const y = view.boden + view.fuss * 0.32;
    const t = state.zeit;
    const schritt = Math.sin(t * 9);
    const getroffen = state.feuer.find((f) => f.wanderer && t - f.zeit < 2.5);
    g.save();
    g.globalAlpha = w.da;
    if (S.G && !getroffen) {
      const rx = K.A * view.sx;
      g.strokeStyle = "rgba(255,220,140,0.35)";
      g.lineWidth = 1.2 * d;
      g.setLineDash([3 * d, 6 * d]);
      g.beginPath();
      g.ellipse(x, y, rx, Math.min(rx * 0.25, 14 * d), 0, 0, TAU);
      g.stroke();
      g.setLineDash([]);
    }
    g.translate(x, y);
    g.scale(w.dir, 1);
    const k = s * 0.9;
    // Beine, Körper, Rucksack, Kopf.
    g.strokeStyle = "#1a1820";
    g.lineCap = "round";
    g.lineWidth = k * 0.55;
    g.beginPath();
    g.moveTo(0, -k * 3.2);
    g.lineTo(schritt * k * 0.8, 0);
    g.moveTo(0, -k * 3.2);
    g.lineTo(-schritt * k * 0.8, 0);
    g.stroke();
    g.fillStyle = getroffen ? "#2a2020" : "#b23a3a";
    g.fillRect(-k * 0.6, -k * 5.6, k * 1.3, k * 2.6);
    g.fillStyle = getroffen ? "#201818" : "#5a4630";
    g.fillRect(-k * 1.2, -k * 5.4, k * 0.7, k * 1.9);
    g.fillStyle = getroffen ? "#3a3030" : "#e2b89a";
    g.beginPath();
    g.arc(k * 0.1, -k * 6.3, k * 0.6, 0, TAU);
    g.fill();
    if (getroffen) {
      // Die Haare stehen ihm zu Berge.
      g.strokeStyle = "#e8e0c0";
      g.lineWidth = k * 0.15;
      g.beginPath();
      for (let i = -2; i <= 2; i += 1) { g.moveTo(k * 0.1 + i * k * 0.2, -k * 6.8); g.lineTo(k * 0.1 + i * k * 0.4, -k * 7.8); }
      g.stroke();
    }
    // Der Schirm, mit Spitze.
    g.strokeStyle = "#2a2a30";
    g.lineWidth = k * 0.18;
    g.beginPath();
    g.moveTo(k * 0.6, -k * 4.6);
    g.lineTo(k * 0.9, -k * 8.6);
    g.stroke();
    g.fillStyle = getroffen ? "#2a2a2a" : "#2f6fb0";
    g.beginPath();
    g.moveTo(k * 0.9 - k * 2.6, -k * 7.9);
    g.quadraticCurveTo(k * 0.9, -k * 10.4, k * 0.9 + k * 2.6, -k * 7.9);
    g.closePath();
    g.fill();
    g.strokeStyle = "#cfd8e8";
    g.beginPath();
    g.moveTo(k * 0.9, -k * 9.2);
    g.lineTo(k * 0.9, -k * 10.2);
    g.stroke();
    g.restore();
    // Elmsfeuer an der Spitze, solange ein Leitblitz läuft.
    if (S.G && !getroffen) {
      const gr = 9 * d * (0.7 + 0.3 * Math.sin(t * 23));
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.8 * w.da;
      g.drawImage(glanz("rgba(170,200,255,1)", 64), x + w.dir * k * 0.9 - gr, y - k * 10.2 - gr, gr * 2, gr * 2);
      g.globalCompositeOperation = "source-over";
    }
    g.globalAlpha = 1;
  }

  // Die Werte über der Wolke: wo ein Leitblitz beginnt, was ein Ableiter
  // jetzt noch bringt – ein Kreis, der abläuft, mit der Zahl.
  function zeichneWerte() {
    const S = bildLauf();
    if (!S?.G || state.endet) return;
    const d = view.dpr;
    const eile = S.ruten.length >= S.akt.filter((a) => a.an).length;
    if (eile) return;
    for (const a of S.akt) {
      if (!a.an || a.ein) continue;
      const anteil = kern.anteil(S, a);
      const wert = kern.wertVon(anteil);
      const x = X(a.def.x0);
      const y = view.wolke - 22 * d;
      const r = 12 * d;
      g.globalAlpha = 0.9;
      g.fillStyle = "rgba(8,10,24,0.55)";
      g.beginPath();
      g.arc(x, y, r + 3 * d, 0, TAU);
      g.fill();
      g.strokeStyle = "rgba(255,211,106,0.25)";
      g.lineWidth = 2.5 * d;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.stroke();
      g.strokeStyle = "#ffd36a";
      g.beginPath();
      g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - anteil));
      g.stroke();
      g.fillStyle = "#ffe6a8";
      g.font = `700 ${Math.round(13 * d)}px system-ui, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(String(wert), x, y + 0.5 * d);
    }
    g.globalAlpha = 1;
  }

  // Die Leben: drei Häuschen oben links auf einem dunklen Schild; ein
  // verlorenes brennt.
  function zeichneLeben() {
    const d = view.dpr;
    const leben = bildLauf()?.leben ?? K.LEBEN;
    const s = 10 * d;
    const schritt = s * 2.6;
    const x0 = 12 * d;
    const y0 = view.frei * d + 12 * d;
    const bw = schritt * K.LEBEN + s * 0.9;
    const bh = s * 2.7;
    g.globalAlpha = 0.85;
    g.fillStyle = "rgba(8,10,24,0.62)";
    g.beginPath();
    if (g.roundRect) g.roundRect(x0, y0, bw, bh, bh / 2);
    else g.rect(x0, y0, bw, bh);
    g.fill();
    g.strokeStyle = "rgba(255,255,255,0.14)";
    g.lineWidth = d;
    g.stroke();
    for (let i = 0; i < K.LEBEN; i += 1) {
      const x = x0 + s * 0.9 + i * schritt;
      const y = y0 + s * 1.25;
      const da = i < leben;
      g.globalAlpha = 1;
      g.fillStyle = da ? "#4a4466" : "#2a1c1c";
      g.fillRect(x, y, s * 1.6, s * 1.05);
      g.fillStyle = da ? "#25223a" : "#160c0c";
      g.beginPath();
      g.moveTo(x - s * 0.28, y + s * 0.06);
      g.lineTo(x + s * 0.8, y - s * 0.9);
      g.lineTo(x + s * 1.88, y + s * 0.06);
      g.closePath();
      g.fill();
      if (da) {
        g.fillStyle = "#ffc36e";
        g.fillRect(x + s * 0.55, y + s * 0.32, s * 0.5, s * 0.45);
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = 0.35;
        g.drawImage(glanz("rgba(255,180,90,1)", 32), x + s * 0.8 - s, y + s * 0.55 - s, s * 2, s * 2);
        g.globalCompositeOperation = "source-over";
      } else {
        g.globalCompositeOperation = "lighter";
        const f = 0.7 + 0.3 * Math.sin(state.zeit * 11 + i);
        g.globalAlpha = 0.95 * f;
        g.drawImage(flammeBild(), x + s * 0.25, y - s * 1.5, s * 1.1, s * 2.2);
        g.globalCompositeOperation = "source-over";
      }
    }
    g.globalAlpha = 1;
  }

  // Die aufsteigenden Punkte eines Fangs.
  function zeichneZahlen() {
    const d = view.dpr;
    const L = state.zahlen;
    for (let i = L.length - 1; i >= 0; i -= 1) {
      const z = L[i];
      const t = state.zeit - z.zeit;
      if (t > 1.3) { L.splice(i, 1); continue; }
      const a = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.7) / 0.6);
      g.globalAlpha = a;
      g.font = `800 ${Math.round(20 * d)}px system-ui, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "rgba(10,12,26,0.6)";
      g.fillText(z.text, z.x * d + 1.5 * d, (z.y - t * 34) * d + 1.5 * d);
      g.fillStyle = "#ffd36a";
      g.fillText(z.text, z.x * d, (z.y - t * 34) * d);
    }
    g.globalAlpha = 1;
  }

  // Ein Satz in einer Glasblase, oben in der Mitte.
  function blase(text, y, alpha) {
    const d = view.dpr;
    g.font = `600 ${Math.round(13 * d)}px system-ui, sans-serif`;
    const w = Math.min(view.pw - 20 * d, g.measureText(text).width + 28 * d);
    const h = 30 * d;
    const x = view.pw / 2 - w / 2;
    g.globalAlpha = alpha * 0.85;
    g.fillStyle = "rgba(12,14,30,0.78)";
    g.beginPath();
    g.roundRect?.(x, y, w, h, h / 2);
    if (!g.roundRect) g.rect(x, y, w, h);
    g.fill();
    g.strokeStyle = "rgba(255,255,255,0.18)";
    g.lineWidth = d;
    g.stroke();
    g.globalAlpha = alpha;
    g.fillStyle = "#eef0ff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, view.pw / 2, y + h / 2 + 0.5 * d, w - 16 * d);
    g.globalAlpha = 1;
  }

  function zeichneHinweis() {
    const d = view.dpr;
    const h = state.hinweis;
    // Der Satz zum Neuen steht in der Pause davor und verblasst, sobald die
    // Gruppe beginnt – wo die Leitblitze aus der Wolke kommen, ist dann frei.
    if (h && state.S) {
      const S = state.S;
      let a = Math.min(1, (state.zeit - h.ab) / 0.25);
      if (S.gNr >= h.g) a *= S.G ? clamp(1 - (S.tau - 250) / 350, 0, 1) : 0;
      if (a <= 0 && S.gNr >= h.g) state.hinweis = null;
      else if (a > 0) blase(h.text, view.wolke + 26 * d, a);
    }
    // Für Neue: in den ersten Gruppen, was zu tun ist.
    const S = state.S;
    if (state.neuling && state.phase === "spiel" && S && S.gNr <= 1 && !state.autopilot) {
      const text = state.beruehrung ? "Tipp dorthin, wo der hellste Ast einschlägt – je früher, desto mehr" : "Klick dorthin, wo der hellste Ast einschlägt – je früher, desto mehr";
      blase(text, view.boden + view.fuss * 0.5 - 15 * d - view.sicher * d * 0.5, 0.9);
    }
  }

  // Am Rechner: wo die Maus zielt – ein blasser Stab.
  function zeichneMaus() {
    const S = state.S;
    if (!state.maus.da || state.beruehrung || state.phase !== "spiel" || state.autopilot || !S || !kern.darfSetzen(S)) return;
    const d = view.dpr;
    const x = clamp(einheitVon(state.maus.x), 0, K.B);
    const o = rutenSpitze(x);
    g.globalAlpha = 0.45;
    g.strokeStyle = "#d98a4a";
    g.lineWidth = 1.6 * d;
    g.setLineDash([3 * d, 3 * d]);
    g.beginPath();
    g.moveTo(o.x * d, o.fuss * d);
    g.lineTo(o.x * d, o.y * d);
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = 1;
  }

  function zeichnen() {
    if (!g || !state.S) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    zeichneHimmel();
    const S = bildLauf();
    // Die Leitblitze und Einschläge – Licht auf Licht.
    g.globalCompositeOperation = "lighter";
    for (let i = state.leiter.length - 1; i >= 0; i -= 1) {
      const L = state.leiter[i];
      if (L.ein < 0) {
        const tau = S.G && S.akt.includes(L.a) ? S.tau : Infinity;
        zeichneLeiter(L, tau);
      } else if (!zeichneEinschlag(L, state.zeit - L.ein)) state.leiter.splice(i, 1);
    }
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    zeichneFeuer();
    zeichneGeister();
    for (let i = state.ruten.length - 1; i >= 0; i -= 1) {
      if (!zeichneRute(state.ruten[i])) state.ruten.splice(i, 1);
    }
    zeichneWanderer();
    zeichneTeile();
    zeichneRegen();
    zeichneMaus();
    zeichneWerte();
    zeichneLeben();
    zeichneZahlen();
    zeichneHinweis();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf auf seiner eigenen Welt: Der Zufall hält die
  // Saat (geist.js, zuschauer), startRun baut damit dieselben Blitze, und die
  // Ableiter kommen zur selben Spielzeit an denselben Ort.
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
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      if (S.tick % K.EIN === 0) {
        const o = lauf.ort(S.ms);
        if (o) {
          const b = Math.round(o.b) || 0;
          if (b > S.taps) {
            const r = kern.tippe(S, Math.round(o.a));
            if (r) ruteGesetzt(r);
          }
          const c = Math.round(o.c) || 0;
          state.ziel = { a: Math.round(o.a), b, c };
          // Damals war hier Schluss (c, Bit 4) – auch wenn der Lauf hier
          // noch geht (eine sehr lange Aufzeichnung ist dünner).
          if (c & 4) { ende("dach", true); break; }
        }
      }
      kern.schritt(S);
      nachSchritt(S);
      n += 1;
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Tipp – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los). Die erste Probe der
  // Aufzeichnung ist der Stand zur Spielzeit null.
  function losGehts() {
    if (state.phase !== "bereit") return;
    vorfuehrungAus();
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    tippLesen();
    gegner?.los();
    kulisseAn();
    kids()?.vibrate?.(8);
  }

  function startRun() {
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.zeit = 0;
    state.rest = 0;
    state.tipps = [];
    state.ziel = { a: 0, b: 0, c: 0 };
    state.ruten = [];
    state.leiter = [];
    state.flash = 0;
    state.flashZeit = -9;
    state.teile = [];
    state.feuer = [];
    state.zahlen = [];
    state.wind = 0;
    state.hinweis = null;
    state.leben = K.LEBEN;
    state.demo = null;
    state.stumm = false;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt bz-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    sicherPx = null;
    messen();
    promptSetzen();
    nebenbei(0);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function promptSetzen() {
    if (!promptEl) return;
    const text = state.beruehrung
      ? "Tipp aufs Dorf, wo der hellste Ast einschlagen wird – ein Tipp, ein Ableiter. Je früher, desto mehr Punkte."
      : "Klick aufs Dorf, wo der hellste Ast einschlagen wird – ein Klick, ein Ableiter. Je früher, desto mehr Punkte.";
    if (promptEl.textContent !== text) promptEl.textContent = text;
    const oben = view.frei ? `${Math.round(view.frei + 70)}px` : "";
    if (promptEl.style.top !== oben) promptEl.style.top = oben;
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

  // Das letzte Leben ist weg: Man sieht das Feuer, dann kommt die Tafel – beim
  // Zuschauen bringt sie geist.js.
  function ende(grund, nurBild = false) {
    if (state.endet) return;
    state.endet = state.zeit;
    state.grund = grund || "dach";
    kids()?.vibrate?.([40, 60, 40]);
    if (nurBild || state.phase === "zuschauen") return;
    window.setTimeout(() => { if (state.phase === "spiel") finish(); }, STURZ_MS);
  }

  const GRUND_TEXT = {
    dach: "Das dritte Mal eingeschlagen",
    wanderer: "Der Blitz traf den Wanderer",
    zeit: "",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const S = state.S;
    const schnitt = S.gefangen ? (S.wertSumme / S.gefangen) : 0;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      detail: [
        GRUND_TEXT[state.grund] || "",
        `${S.gefangen} ${S.gefangen === 1 ? "Blitz" : "Blitze"} gefangen`,
        S.gefangen ? `im Schnitt ${schnitt.toFixed(1).replace(".", ",")} Punkte je Fang` : "",
        S.doppelt ? `${S.doppelt} ${S.doppelt === 1 ? "Doppelblitz" : "Doppelblitze"} ganz gefangen` : "",
      ].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Blitzfänger",
    area: "konzentration",
    accent: "#9FC3FF",
    accentDark: "#4d6fa8",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "lightningRod", fassung: "b1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "lightningRod", host, art: "tempo", fassung: "b1", zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Finger, Maus, Stift: Ein Tipp setzt den Ableiter – gezählt wird nur, wo
  // quer über das Dorf. Der erste Tipp beginnt die Runde.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (!canvas) return;
    if (event.pointerType && event.pointerType !== "mouse") state.beruehrung = true;
    const r = canvas.getBoundingClientRect();
    if (state.phase === "bereit") {
      if (!shell.live) losGehts();
      return;
    }
    if (state.phase !== "spiel" || state.endet || state.autopilot) return;
    const x = clamp(einheitVon(event.clientX - r.left), 0, K.B);
    state.tipps.push(Math.round(x * 10));
    if (state.tipps.length > 4) state.tipps.shift();
  });
  host.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || !canvas) return;
    const r = canvas.getBoundingClientRect();
    state.maus.x = event.clientX - r.left;
    state.maus.y = event.clientY - r.top;
    state.maus.da = true;
  });
  host.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") state.maus.da = false; });

  window.addEventListener("resize", () => { sicherPx = null; messen(); });
  window.addEventListener("orientationchange", () => { sicherPx = null; messen(); });
  window.addEventListener("pagehide", () => { stopLoop(); kulisseAus(); });

  // Die Welt als Text: die ersten n Gruppen – für die Prüfung «dieselbe Welt».
  const kursText = (n = 40) => kern.weltText(state.S.W, n);

  // Für die Prüfskripte und die Vorführung.
  window.LernappBlitzfaenger = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot,
    // Wo eine Stelle des Dorfs im Bild steht (CSS-Pixel der Leinwand).
    bildX: (x) => X(x) / view.dpr,
    bodenY: () => view.boden / view.dpr,
    rutenSpitze,
    // Der eingebaute Pilot spielt (true oder seine Art) oder der Finger (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
