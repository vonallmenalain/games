/*
 * drehwelt.js – Drehwelt.
 * ---------------------------------------------------------------------------
 * Ein Schacht voller steinerner Kammern, eine unter der andern, und in der
 * obersten eine Murmel aus Glas. Sie fällt immer nach unten – nur wo unten
 * ist, bestimmt der Daumen: Links tippen kippt die ganze Kammer um eine
 * Vierteldrehung nach links (gegen den Uhrzeiger), rechts tippen nach rechts
 * (am Rechner Pfeil links/rechts oder A/D). Die Murmel rollt dann, bis sie an
 * einen Stein stösst.
 *
 * In jeder Kammer leuchtet ein Ausgang. Fällt die Murmel hindurch, ist die
 * Kammer geschafft und sie fällt in die nächste. Stösst sie an einen
 * Stachel, zerspringt sie.
 *
 * Und es rieselt: In jeder Kammer läuft ein Zähler von 10 auf 0. Er hält
 * die 10 so lange, wie der kürzeste Weg ohne Zögern dauert (und ein wenig
 * mehr), dann zählt er zügig herunter – und im Gleichschritt fällt aus einem
 * Loch in der Rückwand Sand in die Kammer. Was der Zähler zeigt, wenn die
 * Murmel durch den Ausgang fällt, sind die Punkte der Kammer: wer schnell
 * ist, holt 10. Steht er auf 0, ist die Kammer voll und die Murmel
 * verschüttet. Mit jeder Kammer zählt er etwas schneller.
 *
 * Die Kammern kommen aus dem Zufall (zufall.js – im Turnier für alle
 * dieselben) und sind gesucht: Jede ist lösbar, und aus keiner Lage, in die
 * man geraten kann, gibt es keinen Weg mehr hinaus. Ein falscher Zug kostet
 * also Zeit – oder, wo ein Stachel wartet, die Runde. Die erste braucht eine
 * Drehung, dann zwei, drei und bald sechs und mehr; ab der vierten Kammer
 * liegen Stacheln auf Fehlwegen.
 *
 * Gerechnet wird in festen Schritten (TAKT) und in Feldern: Eine Kammer ist
 * N mal N Felder gross, x nach rechts, y nach unten, die Mitte eines Feldes
 * liegt bei +0,5. Der Winkel zählt in Vierteldrehungen gegen den Uhrzeiger.
 *
 * Die Gegner (geist.js) rollen als Murmeln aus Licht mit, wenn sie dieselben
 * Kammern hatten (dieselbe Saat, so im Turnier) und gerade in derselben sind
 * (a, b: der Ort in Zehnteln eines Feldes, c: die
 * Vierteldrehungen der Kammer mal 4 und darunter 1, wenn ein Stachel die
 * Murmel zerschlagen hat, 2, wenn der Sand sie verschüttet hat, und darüber
 * die geschafften Kammern mal KAMMER_C). Die besten Läufe lassen sich
 * anschauen (?zuschauen=): Dieselbe Saat baut dieselben Kammern.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "drehwelt") return;

  const host = document.querySelector("#dw-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Kammern. Sand, Splitter und Funken nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("spinWorld") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: Kammern, Rutschen und Suche, ohne Bild und ohne Ton.
  function kernBauen(Z = {}) {
    const K = {
      TAKT: 1 / 240,
      // Eine Vierteldrehung dauert so lange; liegt schon der nächste Tipp
      // bereit, geht alles um SCHNELL schneller.
      DREH: 0.2, SCHNELL: 1.8,
      // Die Murmel fällt mit diesem Anfangstempo und dieser Beschleunigung
      // (Felder je Sekunde).
      FALL_V0: 4, FALL_A: 120,
      // Von Kammer zu Kammer: so lange fällt sie durch den Schacht.
      RAUS: 0.62, REIN_V0: 9,
      // Der Rahmen um die Kammer und der Abstand der Kammern im Schacht.
      RAHMEN: 0.55, ABSTAND: 10.6, R_KUGEL: 0.36,
      // Der Zähler je Kammer: Er steht zuerst auf ZAEHLER und hält ihn so
      // lange, wie der kürzeste Weg ohne Zögern dauert (bestzeit), und HALT
      // dazu. Dann zählt er stetig auf null, in LAUF Sekunden je Zug des
      // kürzesten Wegs und einen mehr – mit jeder Kammer etwas schneller
      // (nach LAUF_ZUG Kammern noch gut ein Drittel). Der Sand steigt mit.
      ZAEHLER: 10, HALT: 0.1, LAUF: 3, LAUF_ZUG: 10,
      // In c der Aufzeichnung stehen über den Drehungen die geschafften
      // Kammern, mal so viel.
      KAMMER_C: 1024,
      // Ab welcher Kammer Stacheln kommen, auch am Rand.
      STACHEL_AB: 4, RAND_AB: 8,
      ...Z,
    };
    const DX = [0, -1, 0, 1];
    const DY = [1, 0, -1, 0];
    const mod4 = (v) => ((v % 4) + 4) % 4;

    // Was in Kammer nr verlangt wird: Grösse, wie viele Drehungen der kürzeste
    // Weg braucht, wie viele Stachelfallen an ihm liegen und wie dicht Steine
    // und Stacheln sitzen.
    function plan(nr) {
      const N = nr <= 3 ? 5 : nr <= 9 ? 6 : nr <= 18 ? 7 : 8;
      const m = nr === 1 ? [1, 1] : nr <= 3 ? [2, 2] : nr <= 5 ? [2, 3] : nr <= 8 ? [3, 4] : nr <= 12 ? [4, 5] : nr <= 18 ? [5, 6] : [6, 8];
      const fallen = nr < K.STACHEL_AB ? 0 : nr <= 6 ? 1 : nr <= 10 ? 2 : nr <= 16 ? 3 : 4;
      const block = nr < K.STACHEL_AB ? 0 : Math.min(0.1, 0.04 + (nr - K.STACHEL_AB) * 0.004);
      const rand = nr < K.RAND_AB ? 0 : Math.min(0.12, 0.03 + (nr - K.RAND_AB) * 0.007);
      return { N, m, fallen, block, rand };
    }

    // Ein eigener Würfel je Kammer: Wie viele Zahlen die eine braucht, ändert
    // nichts an der nächsten.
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
    const saatFuer = (saat, nr) => (Math.imul((saat >>> 0) ^ 0x9e3779b9, 2654435761) + Math.imul(nr, 40503) + nr * 7919) >>> 0;

    // Die Murmel liegt im Feld (x, y) und fällt in Richtung g (0 nach unten,
    // 1 nach links, 2 nach oben, 3 nach rechts – in der Kammer gemessen): Wo
    // bleibt sie liegen, und warum? «halt» an einem Stein, «raus» durch den
    // Ausgang, «tot» an einem Stachel.
    function rutsch(k, x, y, g) {
      const N = k.N;
      let d = 0;
      for (;;) {
        const nx = x + DX[g], ny = y + DY[g];
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) {
          const j = g % 2 === 0 ? x : y;
          if (k.aus.seite === g && k.aus.j === j) return { x, y, art: "raus", d };
          if (k.rand[g][j]) return { x, y, art: "tot", d };
          return { x, y, art: "halt", d };
        }
        const z = k.z[ny * N + nx];
        if (z === 1) return { x, y, art: "halt", d };
        if (z === 2) return { x, y, art: "tot", d };
        x = nx;
        y = ny;
        d += 1;
      }
    }

    // Alle Lagen, in die man von (x, y, g) aus geraten kann, und wohin jeder
    // Zug führt: zu einer Lage, hinaus (-1) oder an einen Stachel (-2).
    // Dazu, wie viele Züge es von jeder Lage noch hinaus sind (ohne Weg: -1).
    function suche(k, x0, y0, g0) {
      const N = k.N;
      const id = (x, y, g) => (y * N + x) * 4 + g;
      const n = N * N * 4;
      const erreicht = new Int16Array(n).fill(-1);
      const folge = new Int32Array(n * 2).fill(-3);
      const liste = [];
      const s0 = id(x0, y0, g0);
      erreicht[s0] = 0;
      liste.push(s0);
      for (let i = 0; i < liste.length; i += 1) {
        const s = liste[i];
        const g = s % 4, zelle = (s - g) / 4;
        const x = zelle % N, y = (zelle - x) / N;
        for (let w = 0; w < 2; w += 1) {
          const g2 = mod4(g + (w === 0 ? 1 : -1));
          const r = rutsch(k, x, y, g2);
          if (r.art === "raus") folge[s * 2 + w] = -1;
          else if (r.art === "tot") folge[s * 2 + w] = -2;
          else {
            const t = id(r.x, r.y, g2);
            folge[s * 2 + w] = t;
            if (erreicht[t] < 0) { erreicht[t] = erreicht[s] + 1; liste.push(t); }
          }
        }
      }
      // Rückwärts: wie viele Züge noch hinaus.
      const rest = new Int16Array(n).fill(-1);
      let geaendert = true;
      while (geaendert) {
        geaendert = false;
        for (const s of liste) {
          let best = rest[s];
          for (let w = 0; w < 2; w += 1) {
            const t = folge[s * 2 + w];
            const v = t === -1 ? 1 : t >= 0 && rest[t] >= 0 ? rest[t] + 1 : -1;
            if (v > 0 && (best < 0 || v < best)) best = v;
          }
          if (best !== rest[s]) { rest[s] = best; geaendert = true; }
        }
      }
      return { N, id, liste, folge, rest, erreicht, s0 };
    }

    // Der nächste Zug auf dem kürzesten Weg hinaus: 1 links, -1 rechts, 0 keiner.
    function naechsterZug(k, x, y, g) {
      const S = suche(k, x, y, g);
      const s = S.s0;
      let best = 0, bestV = 1e9;
      for (let w = 0; w < 2; w += 1) {
        const t = S.folge[s * 2 + w];
        const v = t === -1 ? 1 : t >= 0 && S.rest[t] >= 0 ? S.rest[t] + 1 : 1e9;
        if (v < bestV) { bestV = v; best = w === 0 ? 1 : -1; }
      }
      return best;
    }

    // Eine Kammer bauen: Steine, Stacheln, Eingang oben, Ausgang irgendwo am
    // Rand – und so lange neu würfeln, bis sie verlangt, was der Plan sagt.
    function kammerBauen(nr, saat) {
      const z = wuerfel(saatFuer(saat, nr));
      const P = plan(nr);
      const N = P.N;
      let mLo = P.m[0], mHi = P.m[1], fallen = P.fallen;
      let beste = null;
      for (let versuch = 0; versuch < 6000; versuch += 1) {
        // Wird es lange nichts, wird der Plan etwas milder.
        if (versuch === 2500 || versuch === 4000) { mLo = Math.max(1, mLo - 1); fallen = Math.max(0, fallen - 1); }
        const dicht = 0.17 + z() * 0.13;
        const k = { nr, N, z: new Uint8Array(N * N), rand: [0, 1, 2, 3].map(() => new Uint8Array(N)), ein: 0, aus: { seite: 0, j: 0 }, start: null, m: 0, fallen: 0 };
        for (let i = 0; i < N * N; i += 1) {
          if (z() < dicht) k.z[i] = 1;
          else if (P.block && z() < P.block) k.z[i] = 2;
        }
        if (P.rand) for (let s = 0; s < 4; s += 1) for (let j = 0; j < N; j += 1) if (z() < P.rand) k.rand[s][j] = 1;
        k.ein = Math.floor(z() * N);
        if (k.z[k.ein]) continue;
        k.rand[2][k.ein] = 0;
        const seite = Math.floor(z() * 4);
        const j = Math.floor(z() * N);
        if (seite === 2 && Math.abs(j - k.ein) < 2) continue;
        const innen = seite === 0 ? (N - 1) * N + j : seite === 1 ? j * N : seite === 2 ? j : j * N + N - 1;
        if (k.z[innen]) continue;
        k.aus = { seite, j };
        k.rand[seite][j] = 0;
        // Die Murmel fällt durch den Eingang hinein: Wo liegt sie dann?
        const r0 = rutsch(k, k.ein, 0, 0);
        if (r0.art !== "halt") continue;
        const S = suche(k, r0.x, r0.y, 0);
        const m = S.rest[S.s0];
        if (m < mLo || m > mHi) continue;
        // Aus jeder Lage, in die man geraten kann, führt ein Weg hinaus.
        if (S.liste.some((s) => S.rest[s] < 0)) continue;
        // Fallen: Lagen auf einem kürzesten Weg, in denen ein Zug an einen
        // Stachel führt.
        let f = 0;
        for (const s of S.liste) {
          if (S.erreicht[s] + S.rest[s] !== m) continue;
          for (let w = 0; w < 2; w += 1) if (S.folge[s * 2 + w] === -2) f += 1;
        }
        if (f < fallen) continue;
        k.start = { x: r0.x, y: r0.y, d: r0.d };
        k.m = m;
        k.fallen = f;
        k.lagen = S.liste.length;
        beste = k;
        break;
      }
      if (!beste) {
        // Der Notbehelf, den es nie brauchen sollte: eine leere Kammer mit
        // dem Ausgang rechts unten.
        const k = { nr, N, z: new Uint8Array(N * N), rand: [0, 1, 2, 3].map(() => new Uint8Array(N)), ein: 0, aus: { seite: 3, j: N - 1 }, start: { x: 0, y: N - 1, d: N - 1 }, m: 1, fallen: 0, lagen: 0 };
        beste = k;
      }
      // Der Zähler der Kammer: wie lange er die 10 hält und wie lange er
      // danach bis null braucht.
      beste.best = bestzeit(beste);
      beste.halt = beste.best + K.HALT;
      beste.lauf = laufJeZug(nr) * (beste.m + 1);
      return beste;
    }

    // Wie lange die Murmel für lang Felder braucht, wenn sie aus der Ruhe fällt.
    const fallZeit = (lang) => (lang > 0 ? (Math.sqrt(K.FALL_V0 * K.FALL_V0 + 2 * K.FALL_A * lang) - K.FALL_V0) / K.FALL_A : 0);

    // Wie lange der kürzeste Weg aus der Kammer ohne Zögern dauert: je Zug
    // eine Drehung und der Fall bis an die Wand, beim letzten durch den
    // Ausgang bis unter den Rahmen.
    function bestzeit(k) {
      const S = suche(k, k.start.x, k.start.y, 0);
      let s = S.s0, t = 0;
      for (let n = 0; n < 64 && s >= 0; n += 1) {
        let w = 0, bestV = 1e9;
        for (let i = 0; i < 2; i += 1) {
          const f = S.folge[s * 2 + i];
          const v = f === -1 ? 1 : f >= 0 && S.rest[f] >= 0 ? S.rest[f] + 1 : 1e9;
          if (v < bestV) { bestV = v; w = i; }
        }
        const g = s % 4, zelle = (s - g) / 4;
        const x = zelle % k.N, y = (zelle - x) / k.N;
        const r = rutsch(k, x, y, mod4(g + (w === 0 ? 1 : -1)));
        t += K.DREH;
        if (r.art === "raus") return t + fallZeit(r.d + 0.5 + K.RAHMEN + 0.45);
        if (r.art !== "halt") break;
        t += fallZeit(r.d);
        s = S.folge[s * 2 + w];
      }
      return t;
    }

    // Wie viele Sekunden je Zug der Zähler in Kammer nr zum Herunterzählen
    // braucht: LAUF in der ersten, dann immer weniger.
    const laufJeZug = (nr) => K.LAUF * Math.exp(-(nr - 1) / K.LAUF_ZUG);

    // Der Zähler, nachdem die Murmel t Sekunden in Kammer k war (ohne den
    // Fall hinein): ZAEHLER, dann stetig hinunter bis 0.
    const zaehlerBei = (k, t) => (t <= k.halt ? K.ZAEHLER : Math.max(0, (K.ZAEHLER * (k.halt + k.lauf - t)) / k.lauf));
    // Was er zeigt – und was die Kammer an Punkten gibt: aufgerundet, also
    // 0 erst, wenn die Kammer voll ist.
    const zaehlerZahl = (w) => Math.ceil(w);

    function kammer(S, nr) {
      if (!S.kammern[nr]) S.kammern[nr] = kammerBauen(nr, S.saat);
      return S.kammern[nr];
    }

    // -----------------------------------------------------------------------
    // Der Lauf
    // -----------------------------------------------------------------------
    function neuerLauf(saat) {
      // punkte: was die Kammern zusammen gaben; zaehler: wo der Zähler der
      // Kammer steht; inKammer: wie lange die Murmel schon in ihr ist.
      const S = {
        saat: saat >>> 0, kammern: [], nr: 1, punkte: 0, uhr: 0, zaehler: K.ZAEHLER, inKammer: 0, aktiv: 0,
        k: null, phase: "ruhe", t: 0, b: { x: 0, y: 0 }, q: 0, g: 0, winkel: 0, vonW: 0, zuW: 0,
        weg: null, raus: null, wunsch: [], zuege: 0, ereignis: [], aus: false, grund: "", alt: null,
      };
      S.k = kammer(S, 1);
      S.b.x = S.k.start.x + 0.5;
      S.b.y = S.k.start.y + 0.5;
      return S;
    }

    // Lage der Murmel als Feld.
    const feldX = (S) => Math.floor(S.b.x);
    const feldY = (S) => Math.floor(S.b.y);

    function ende(S, grund) {
      S.aus = true;
      S.grund = grund;
      S.wunsch.length = 0;
      S.ereignis.push({ art: "aus", grund });
    }

    function drehen(S, w) {
      S.q += w;
      S.g = mod4(S.q);
      S.zuege += 1;
      S.vonW = S.winkel;
      S.zuW = S.q * 90;
      S.phase = "dreh";
      S.t = 0;
      S.ereignis.push({ art: "dreh", w });
    }

    function fallen(S) {
      const k = S.k;
      const x = feldX(S), y = feldY(S);
      const r = rutsch(k, x, y, S.g);
      if (r.d === 0 && r.art === "halt") {
        S.phase = "ruhe";
        S.ereignis.push({ art: "fest" });
        return;
      }
      const lang = r.d + (r.art === "tot" ? 0.5 - K.R_KUGEL : r.art === "raus" ? 0.5 + K.RAHMEN + 0.45 : 0);
      S.weg = { x0: x + 0.5, y0: y + 0.5, g: S.g, lang, art: r.art, v: 0 };
      S.phase = "fall";
      S.t = 0;
      S.ereignis.push({ art: "rollt", d: r.d });
    }

    // Durch den Ausgang: Die Kammer ist geschafft, die Murmel fällt in die
    // nächste. Ihr Ort wird dorthin umgerechnet (deren Feld, ungedreht).
    function geschafft(S) {
      const alt = S.k;
      const w = (S.winkel * Math.PI) / 180;
      const cs = Math.cos(w), sn = Math.sin(w);
      const ox = S.b.x - alt.N / 2, oy = S.b.y - alt.N / 2;
      // Im Schacht: gedreht um den Winkel (gegen den Uhrzeiger, y nach unten).
      const wx = ox * cs + oy * sn;
      const wy = -ox * sn + oy * cs;
      // Die Punkte: was der Zähler zeigt. Der nächste steht wieder auf 10.
      const gewinn = Math.max(1, zaehlerZahl(S.zaehler));
      S.punkte += gewinn;
      S.zaehler = K.ZAEHLER;
      S.inKammer = 0;
      // Was noch wartete, galt der alten Kammer.
      S.wunsch.length = 0;
      S.alt = { k: alt, winkel: S.winkel, nr: S.nr };
      S.nr += 1;
      S.k = kammer(S, S.nr);
      const N = S.k.N;
      S.q = 0;
      S.g = 0;
      S.winkel = 0;
      S.vonW = 0;
      S.zuW = 0;
      const x0 = N / 2 + wx, y0 = N / 2 + wy - K.ABSTAND;
      S.raus = { x0, y0, x1: S.k.ein + 0.5, y1: -0.5 };
      S.b.x = x0;
      S.b.y = y0;
      S.phase = "raus";
      S.t = 0;
      S.ereignis.push({ art: "kammer", nr: S.nr - 1, gewinn });
    }

    function schritt(S) {
      S.ereignis.length = 0;
      S.uhr += K.TAKT;
      if (S.aus) return;
      const tempo = S.wunsch.length ? K.SCHNELL : 1;
      // Der Zähler läuft, solange die Murmel in der Kammer ist – nicht beim
      // Fall von einer in die nächste.
      if (S.phase === "ruhe" || S.phase === "dreh" || S.phase === "fall") {
        S.aktiv += K.TAKT;
        S.inKammer += K.TAKT;
        S.zaehler = zaehlerBei(S.k, S.inKammer);
        if (S.zaehler <= 0) { S.zaehler = 0; ende(S, "sand"); return; }
      }
      if (S.phase === "ruhe") {
        if (S.wunsch.length) drehen(S, S.wunsch.shift());
      } else if (S.phase === "dreh") {
        S.t += (K.TAKT * tempo) / K.DREH;
        const k = Math.min(1, S.t);
        S.winkel = S.vonW + (S.zuW - S.vonW) * (k * k * (3 - 2 * k));
        if (S.t >= 1) { S.winkel = S.zuW; fallen(S); }
      } else if (S.phase === "fall") {
        S.t += K.TAKT * tempo;
        const W = S.weg;
        const s = Math.min(W.lang, K.FALL_V0 * S.t + 0.5 * K.FALL_A * S.t * S.t);
        W.v = K.FALL_V0 + K.FALL_A * S.t;
        S.b.x = W.x0 + DX[W.g] * s;
        S.b.y = W.y0 + DY[W.g] * s;
        if (s >= W.lang) {
          if (W.art === "halt") {
            S.phase = "ruhe";
            S.ereignis.push({ art: "klack", v: W.v });
          } else if (W.art === "tot") {
            ende(S, "stachel");
          } else geschafft(S);
        }
      } else if (S.phase === "raus") {
        S.t += K.TAKT / K.RAUS;
        const k = Math.min(1, S.t);
        const R = S.raus;
        const kx = k * k * (3 - 2 * k);
        S.b.x = R.x0 + (R.x1 - R.x0) * kx;
        S.b.y = R.y0 + (R.y1 - R.y0) * (k * k);
        if (S.t >= 1) {
          // Durch den Eingang hinein und hinunter bis dorthin, wo sie liegen bleibt.
          S.b.x = R.x1;
          S.b.y = R.y1;
          S.weg = { x0: R.x1, y0: R.y1, g: 0, lang: S.k.start.d + 1, art: "halt", v: K.REIN_V0 };
          S.phase = "rein";
          S.t = 0;
          S.ereignis.push({ art: "ein" });
        }
      } else if (S.phase === "rein") {
        S.t += K.TAKT;
        const W = S.weg;
        const vor = S.b.y;
        const s = Math.min(W.lang, K.REIN_V0 * S.t + 0.5 * K.FALL_A * S.t * S.t);
        W.v = K.REIN_V0 + K.FALL_A * S.t;
        S.b.y = W.y0 + s;
        if (vor < 0.55 && S.b.y >= 0.55) S.ereignis.push({ art: "zu" });
        if (s >= W.lang) {
          S.phase = "ruhe";
          S.alt = null;
          S.ereignis.push({ art: "klack", v: W.v });
        }
      }
    }

    // Ein Tipp: 1 links (gegen den Uhrzeiger), -1 rechts. Höchstens zwei
    // warten, bis die Murmel liegt.
    function tippen(S, w) {
      if (S.aus || S.wunsch.length >= 2) return false;
      S.wunsch.push(w);
      return true;
    }

    // Der Zustand der Kammer als Text: für die Prüfung «dieselben Kammern».
    function kammerText(k) {
      const N = k.N;
      const zeilen = [];
      for (let y = 0; y < N; y += 1) {
        let z = "";
        for (let x = 0; x < N; x += 1) z += ".#^"[k.z[y * N + x]];
        zeilen.push(z);
      }
      const rand = k.rand.map((r) => [...r].join("")).join("/");
      // Dazu der Zähler: wie lange er die 10 hält und wie lange er dann läuft.
      return `${k.nr}:${N} e${k.ein} a${k.aus.seite}.${k.aus.j} m${k.m} f${k.fallen} z${k.halt.toFixed(2)}/${k.lauf.toFixed(2)} ${zeilen.join("|")} ${rand}`;
    }

    // c der Aufzeichnung: die Vierteldrehungen mal 4, das Ende (1 Stachel,
    // 2 Sand) und darüber die geschafften Kammern mal KAMMER_C – und zurück.
    const cVon = (kammern, q, flagge) => kammern * K.KAMMER_C + Math.max(-127, Math.min(127, q)) * 4 + flagge;
    function cLesen(c) {
      const kammern = Math.round(c / K.KAMMER_C);
      const rest = c - kammern * K.KAMMER_C;
      const flagge = mod4(rest);
      return { kammern, q: (rest - flagge) / 4, flagge };
    }

    return {
      K, DX, DY, mod4, plan, wuerfel, saatFuer, rutsch, suche, naechsterZug, kammerBauen, kammer,
      fallZeit, bestzeit, laufJeZug, zaehlerBei, zaehlerZahl, cVon, cLesen,
      neuerLauf, schritt, tippen, ende, kammerText,
    };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const STURZ_MS = 1250;          // so lange sieht man, wie die Murmel zerspringt oder verschüttet wird
  const PROBE_MS = 33;            // so dicht liegen die Proben (geist.js, TAKT_MS)
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.drehwelt", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    punkte: 0,              // was die Kammern zusammen gaben
    grund: "",
    endet: 0,               // die Bildzeit, zu der die Runde endete
    dauer: 0,               // die Spielzeit, zu der sie endete
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb
    kamY: 0,                // wohin das Bild im Schacht schaut (Felder, Mitte)
    zoom: 1,                // Massstab während des Falls von Kammer zu Kammer
    sand: 0,                // wie voll die Kammer im Bild ist (0 leer, 1 voll)
    sandAlt: 0,             // wie voll die vorige, die gerade abrinnt
    welle: 0,               // die Neigung der Sandfläche (Grad) …
    welleV: 0,              // … und wie schnell sie sich ändert
    winkelVor: 0,           // der Winkel im letzten Bild (für die Welle)
    stoss: 0,
    splitter: [],
    koerner: [],
    staub: [],
    // Der Zähler am Rand: welche Zahl er zuletzt zeigte und seit wann (für
    // das kurze Aufspringen), und was die letzte Kammer gab – das steht im
    // Zähler, bis die Murmel in der nächsten liegt.
    zahl: 10,
    zahlSeit: -1,
    gewinn: 0,
    gewinnSeit: -1,
    neuling: false,
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
    // Beim Zuschauen: der Winkel der Kammer, wie ihn die Aufzeichnung will.
    schau: { q: 0, winkel: 0, kammern: 0, punkte: 0, basis: 0, seit: 0 },
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let hinweisEl = null;
  let g = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klSand = null;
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
  function ton(id, o = {}, pause = 60) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }

  function sandAn() {
    klSand = klang()?.kulisse?.("drehwelt.sand", { laut: 0 }) || null;
  }

  function sandAus() {
    klSand?.stop();
    klSand = null;
  }

  // ---------------------------------------------------------------------------
  // Splitter, Körner, Staub
  // ---------------------------------------------------------------------------
  // Alles in Feldern der aktuellen Kammer, aber ungedreht im Schacht:
  // x, y vom Mittelpunkt der Kammer aus.
  function splitterStoss(x, y, n, tempo, farbe) {
    const zahl = ruhig() ? Math.ceil(n / 3) : n;
    for (let i = 0; i < zahl; i += 1) {
      if (state.splitter.length > 140) break;
      const w = Math.random() * TAU;
      const v = tempo * (0.3 + Math.random() * 0.7);
      state.splitter.push({ x, y, vx: Math.cos(w) * v, vy: Math.sin(w) * v - tempo * 0.4, leben: 0.5 + Math.random() * 0.6, max: 1.1, farbe, dreh: Math.random() * TAU, dv: (Math.random() - 0.5) * 20, gr: 0.05 + Math.random() * 0.09 });
    }
  }

  function staubStoss(x, y, n) {
    if (ruhig()) return;
    for (let i = 0; i < n; i += 1) {
      if (state.staub.length > 60) break;
      const seite = Math.random() < 0.5 ? -1 : 1;
      state.staub.push({ x: x + seite * (0.15 + Math.random() * 0.2), y: y - 0.05, vx: seite * (0.6 + Math.random() * 1.2), vy: -0.1 - Math.random() * 0.3, leben: 0.35 + Math.random() * 0.35, max: 0.7, r: 0.06 + Math.random() * 0.08 });
    }
  }

  // Ein Feld der Kammer (lx, ly) im Schacht, vom Mittelpunkt der Kammer aus –
  // gedreht um den Winkel (gegen den Uhrzeiger).
  function imSchacht(k, winkel, lx, ly) {
    const w = (winkel * Math.PI) / 180;
    const cs = Math.cos(w), sn = Math.sin(w);
    const ox = lx - k.N / 2, oy = ly - k.N / 2;
    return { x: ox * cs + oy * sn, y: -ox * sn + oy * cs };
  }

  // ---------------------------------------------------------------------------
  // Was in der Kammer geschieht
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "dreh") {
        ton("drehwelt.dreh", { laut: 0.45, hoehe: e.w > 0 ? 0.94 : 1.06 }, 40);
        kids()?.vibrate?.(5);
      } else if (e.art === "klack") {
        ton("drehwelt.klack", { laut: clamp(e.v / 30, 0.25, 0.9), hoehe: 0.9 + Math.random() * 0.2 }, 40);
        const p = imSchacht(S.k, S.winkel, S.b.x, S.b.y);
        staubStoss(p.x, p.y + K.R_KUGEL, Math.round(clamp(e.v / 6, 2, 7)));
        state.stoss = Math.max(state.stoss, clamp(e.v / 60, 0, 0.35));
      } else if (e.art === "kammer") kammerGeschafft(e);
      else if (e.art === "zu") ton("drehwelt.zu", { laut: 0.6 }, 80);
      else if (e.art === "aus") sturz();
    }
  }

  // Eine Kammer ist geschafft: Ihre Punkte stehen im Zähler, bis die Murmel
  // in der nächsten liegt. Dazu nur ein leiser Klick – keine Glocke, die
  // nach der zwanzigsten Kammer nervt.
  function kammerGeschafft(e) {
    state.punkte = state.S.punkte;
    shell.setCount(state.punkte);
    state.gewinn = e.gewinn;
    state.gewinnSeit = state.zeit;
    ton("drehwelt.durch", { laut: 0.7 }, 0);
    ton("drehwelt.kammer", { laut: 0.5 }, 0);
    kids()?.vibrate?.(12);
    state.sandAlt = state.sand;
    state.sand = 0;
  }

  // Das Ende: Ein Stachel zerschlägt die Murmel, oder der Sand verschüttet sie.
  function sturz(nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    if (state.phase === "spiel") gegner?.takt(state.punkte, ortJetzt());
    state.endet = state.zeit || 1e-3;
    state.dauer = S.uhr;
    state.grund = S.grund || "stachel";
    sandAus();
    const p = imSchacht(S.k, S.winkel, S.b.x, S.b.y);
    if (state.grund === "stachel") {
      state.stoss = 1;
      ton("drehwelt.stachel", { laut: 1 }, 0);
      splitterStoss(p.x, p.y, 26, 9, 0);
      splitterStoss(p.x, p.y, 10, 6, 1);
      kids()?.vibrate?.([30, 40, 60]);
    } else {
      state.stoss = 0.6;
      ton("drehwelt.begraben", { laut: 1 }, 0);
      staubStoss(p.x, p.y, 10);
      kids()?.vibrate?.([20, 30, 80]);
    }
    if (nurBild) return;
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Pilot: Er kennt den kürzesten Weg und tippt, wenn die Murmel liegt –
  // nach einer kurzen Bedenkzeit. Für die Vorführung und die Prüfskripte.
  // ---------------------------------------------------------------------------
  const pilotNeu = (denken = 0.45) => ({ seit: 0, denken });
  function pilot(S, P) {
    if (S.phase !== "ruhe" || S.wunsch.length) { P.seit = 0; return 0; }
    P.seit += K.TAKT;
    if (P.seit < P.denken) return 0;
    P.seit = 0;
    return kern.naechsterZug(S.k, Math.floor(S.b.x), Math.floor(S.b.y), S.g);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S;
    state.rest += dt;
    while (state.rest >= K.TAKT && !S.aus) {
      state.rest -= K.TAKT;
      if (state.autopilot) {
        const w = pilot(S, state.autopilot);
        if (w) kern.tippen(S, w);
      }
      kern.schritt(S);
      ereignisse(S);
    }
    if (S.aus) state.rest = 0;
  }

  // Was die Aufzeichnung festhält: der Ort der Murmel in der Kammer, die
  // Vierteldrehungen, am Schluss, woran sie zerbrach, und darüber, wie viele
  // Kammern geschafft sind (kern.cVon). Die Punkte gehen extra mit.
  const ortJetzt = () => {
    const S = state.S;
    const flagge = S.aus ? (S.grund === "sand" ? 2 : 1) : 0;
    return { a: Math.round(S.b.x * 10), b: Math.round(S.b.y * 10), c: kern.cVon(S.nr - 1, S.q, flagge) };
  };

  function nebenbei(dt) {
    const S = state.S;
    state.stoss = Math.max(0, state.stoss - dt * 3);
    // Der Sand im Bild steht, wo der Zähler steht – 10 leer, 0 voll, im
    // Gleichschritt. Nur am Schluss rinnt er sanft nach, bis die Kammer voll
    // ist (beim Zuschauen kann der Zähler dort springen).
    const imSpiel = state.phase === "spiel" || state.phase === "zuschauen";
    const ziel = state.endet && state.grund === "sand" ? 1 : imSpiel || state.phase === "ende" ? 1 - S.zaehler / K.ZAEHLER : 0;
    const inUebergang = S.phase === "raus" || S.phase === "rein";
    if (state.endet) state.sand += clamp(ziel - state.sand, -2.5 * dt, 2.5 * dt);
    else state.sand = ziel;
    state.sandAlt = Math.max(0, state.sandAlt - dt * 1.6);
    // Die Sandfläche: Dreht sich die Kammer, kippt sie ein Stück mit und
    // pendelt sich wieder waagrecht ein.
    const winkel = sichtWinkel();
    const dw = winkel - state.winkelVor;
    state.winkelVor = winkel;
    if (Math.abs(dw) < 60) state.welle += dw * 0.65;
    state.welleV += (-46 * state.welle - 8.5 * state.welleV) * dt;
    state.welle = clamp(state.welle + state.welleV * dt, -40, 40);
    // Splitter, Staub und die Körner, die aus dem Loch rieseln.
    for (let i = state.splitter.length - 1; i >= 0; i -= 1) {
      const f = state.splitter[i];
      f.leben -= dt;
      if (f.leben <= 0) { state.splitter.splice(i, 1); continue; }
      f.vy += 16 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.dreh += f.dv * dt;
    }
    for (let i = state.staub.length - 1; i >= 0; i -= 1) {
      const d = state.staub[i];
      d.leben -= dt;
      if (d.leben <= 0) { state.staub.splice(i, 1); continue; }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 1.2 * dt;
    }
    // Es rieselt, sobald der Zähler läuft – solange er die 10 hält, noch nicht.
    const rieselt = imSpiel && !state.endet && !inUebergang && S.zaehler < K.ZAEHLER && state.sand < 0.995 && !ruhig();
    if (rieselt) {
      for (let n = 0; n < 2; n += 1) {
        if (state.koerner.length > 80 || Math.random() > dt * 70) continue;
        state.koerner.push({ dx: (Math.random() - 0.5) * 0.12, t: 0, v: 0.5 + Math.random() * 0.8, leben: 1 });
      }
    }
    for (let i = state.koerner.length - 1; i >= 0; i -= 1) {
      const k = state.koerner[i];
      k.t += dt;
      k.v += 26 * dt;
      if (k.t > 1.2) state.koerner.splice(i, 1);
    }
  }

  // Der Winkel, unter dem die aktuelle Kammer im Bild steht (Grad, gegen den Uhrzeiger).
  function sichtWinkel() {
    if (state.phase === "zuschauen") return state.schau.winkel;
    return state.S ? state.S.winkel : 0;
  }

  // Das Bild folgt der Kammer, beim Fall in die nächste mit der Murmel.
  function kameraTakt(dt, sofort = false) {
    const S = state.S;
    let ziel = 0;
    let zoomZiel = 1;
    if (S.phase === "raus") {
      const k = clamp(S.t, 0, 1);
      const e = k * k * (3 - 2 * k);
      ziel = -K.ABSTAND * (1 - e);
      zoomZiel = lerp(mFuer(S.alt?.k?.N || S.k.N) / mFuer(S.k.N), 1, e);
    }
    if (sofort) { state.kamY = ziel; state.zoom = zoomZiel; return; }
    state.kamY = ziel;
    state.zoom = zoomZiel;
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(dt);
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Während die Murmel zerspringt, läuft die Uhr weiter: So sieht man das
    // Ende beim Zuschauen so lange wie damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") state.S.uhr += dt;
    nebenbei(dt);
    kameraTakt(dt);
    zaehlerTakt();
    const S = state.S;
    const still = state.phase === "bereit" || state.endet || S.phase === "raus" || S.phase === "rein" || S.zaehler >= K.ZAEHLER;
    klSand?.laut(still ? 0 : 0.18 + state.sand * 0.6);
    if (state.phase === "spiel" && !state.endet) gegner?.takt(state.punkte, ortJetzt());
    knoepfeTakt();
  }

  // Was der Zähler zeigt. Springt die Zahl um, merkt er sich wann (sie springt
  // kurz auf); bei 3, 2 und 1 tickt es leise.
  function zaehlerTakt() {
    const S = state.S;
    const zahl = state.phase === "bereit" ? K.ZAEHLER : kern.zaehlerZahl(S.zaehler);
    if (zahl === state.zahl) return;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    if (laeuft && zahl < state.zahl && zahl >= 1 && zahl <= 3) ton("drehwelt.tick", { laut: 0.32 + (4 - zahl) * 0.1, hoehe: 1.18 - zahl * 0.06 }, 0);
    state.zahl = zahl;
    state.zahlSeit = state.zeit;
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
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, hinweis: 0, cx: 0, cy: 0, m: 40, pw: 0, ph: 0 };

  // Wie gross ein Feld einer Kammer mit N Feldern im Bild ist (Bildpunkte):
  // Die Kammer füllt die Breite oder die Höhe, je nachdem, was knapper ist.
  function mFuer(N) {
    const aussen = N + 2 * K.RAHMEN;
    const breit = view.cssW - 20;
    const hoch = view.cssH - view.frei - 34;
    return Math.max(8, Math.min(breit / (aussen + 0.5), hoch / (aussen + 1.3))) * view.dpr;
  }

  function pfeilZeichen(rechts) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const p = document.createElementNS(ns, "path");
    // Ein Bogen mit Spitze: gegen den Uhrzeiger (links) oder mit ihm (rechts).
    p.setAttribute("d", "M18.5 13.5A7 7 0 1 1 13 5.6V3l4.6 4-4.6 4V8.1a4.6 4.6 0 1 0 3.2 5.4z");
    p.setAttribute("fill", "currentColor");
    if (!rechts) p.setAttribute("transform", "translate(24 0) scale(-1 1)");
    svg.append(p);
    return svg;
  }

  function buildPlatz() {
    const platz = shell.el("div", "dw-platz");
    feld = shell.el("div", "dw-feld");
    canvas = document.createElement("canvas");
    canvas.className = "dw-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");
    const tipp = shell.el("div", "dw-tipp");
    tipp.setAttribute("aria-hidden", "true");
    knopfLinks = shell.el("span", "dw-knopf dw-knopf-links");
    knopfRechts = shell.el("span", "dw-knopf dw-knopf-rechts");
    knopfLinks.append(pfeilZeichen(false));
    knopfRechts.append(pfeilZeichen(true));
    tipp.append(knopfLinks, knopfRechts);
    feld.append(tipp);
    platz.append(feld);
    return platz;
  }

  let grund = null;
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    // Wie weit der Hinweis oben (nur vor dem Start zu sehen) ins Bild reicht:
    // Der Zähler steht, wo Platz ist, darunter – man soll ihn schon sehen.
    let hinweis = 0;
    try {
      const r = hinweisEl?.getBoundingClientRect();
      if (r && r.height > 0) hinweis = Math.max(0, Math.round(r.bottom - canvas.getBoundingClientRect().top));
    } catch { hinweis = 0; }
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei && hinweis === view.hinweis) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    view.hinweis = hinweis;
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    canvas.width = view.pw;
    canvas.height = view.ph;
    view.cx = Math.round(view.pw / 2);
    // Die Kammer sitzt in der Mitte der freien Fläche, etwas darüber: Unten
    // sieht man schon den Deckel der nächsten.
    view.cy = Math.round((frei * dpr + view.ph) / 2 - 8 * dpr);
    grund = null;
    kammerBilder.clear();
    kugelCache = null;
    fackelCache = null;
  }

  // ---------------------------------------------------------------------------
  // Vorgemalt: der Schacht, die Kammern, die Murmel, der Sand
  // ---------------------------------------------------------------------------
  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  // Ein fester Würfel für alles, was nur gut aussehen soll: So sieht dieselbe
  // Kammer nach dem Neumalen gleich aus.
  function bildWuerfel(saat) {
    return kern.wuerfel(saat);
  }

  // Der Schacht: dunkle Quader, von unten warm angeleuchtet. Eine Kachel so
  // hoch wie der Abstand zweier Kammern – sie wiederholt sich.
  function grundBild() {
    if (grund && grund.m === mFuer(6)) return grund;
    const m = mFuer(6);
    const w = view.pw;
    const h = Math.max(8, Math.round(K.ABSTAND * m));
    const c = leinwand(w, h);
    const x = c.getContext("2d");
    const verlauf = x.createLinearGradient(0, 0, 0, h);
    verlauf.addColorStop(0, "#0f0b09");
    verlauf.addColorStop(0.5, "#17110d");
    verlauf.addColorStop(1, "#0f0b09");
    x.fillStyle = verlauf;
    x.fillRect(0, 0, w, h);
    const z = bildWuerfel(77);
    const qh = Math.max(6, Math.round(m * 0.95));
    const qw = Math.max(10, Math.round(m * 1.9));
    for (let reihe = 0, y = 0; y < h; reihe += 1, y += qh) {
      const ver = (reihe % 2) * (qw / 2);
      for (let xx = -qw + ver; xx < w + qw; xx += qw) {
        const hell = 15 + Math.floor(z() * 10);
        x.fillStyle = `rgb(${hell + 9},${hell + 4},${hell})`;
        x.fillRect(xx + 1, y + 1, qw - 2, qh - 2);
        x.fillStyle = "rgba(255,200,140,0.04)";
        x.fillRect(xx + 1, y + 1, qw - 2, Math.max(1, qh * 0.08));
      }
    }
    // Zwei eiserne Schienen, an denen die Kammern hängen.
    for (const sx of [0.12, 0.88]) {
      const xx = Math.round(w * sx);
      const bw = Math.max(3, Math.round(m * 0.14));
      x.fillStyle = "#1f1916";
      x.fillRect(xx - bw, 0, bw * 2, h);
      x.fillStyle = "rgba(255,190,120,0.09)";
      x.fillRect(xx - bw, 0, Math.max(1, bw * 0.5), h);
    }
    grund = { c, m, h };
    return grund;
  }

  // Die Fackeln am Schacht: ein eiserner Halter mit Schale, die Flamme und
  // ihr warmes Licht – alles vorgemalt, im Bild nur gestreckt und aufaddiert.
  let fackelCache = null;
  function fackelBilder() {
    const m = mFuer(6);
    if (fackelCache && fackelCache.m === m) return fackelCache;
    // Der Halter: Wandplatte, Arm, Schale mit Glut.
    const hw = m * 0.9, hh = m * 1.3;
    const halter = leinwand(hw, hh);
    let x = halter.getContext("2d");
    const mx = hw / 2;
    x.fillStyle = "#2a201a";
    x.fillRect(mx - m * 0.16, hh * 0.55, m * 0.32, hh * 0.4);
    x.strokeStyle = "rgba(200,150,80,0.55)";
    x.lineWidth = Math.max(1, m * 0.03);
    x.strokeRect(mx - m * 0.16, hh * 0.55, m * 0.32, hh * 0.4);
    x.fillStyle = "#16110e";
    x.fillRect(mx - m * 0.05, hh * 0.3, m * 0.1, hh * 0.45);
    const schale = x.createLinearGradient(mx - m * 0.3, 0, mx + m * 0.3, 0);
    schale.addColorStop(0, "#1a1310");
    schale.addColorStop(0.45, "#5c4634");
    schale.addColorStop(1, "#140e0b");
    x.fillStyle = schale;
    x.beginPath();
    x.moveTo(mx - m * 0.32, hh * 0.12);
    x.lineTo(mx + m * 0.32, hh * 0.12);
    x.lineTo(mx + m * 0.16, hh * 0.33);
    x.lineTo(mx - m * 0.16, hh * 0.33);
    x.closePath();
    x.fill();
    x.fillStyle = "#d9a44f";
    x.fillRect(mx - m * 0.33, hh * 0.1, m * 0.66, Math.max(1, m * 0.05));
    const glut = x.createRadialGradient(mx, hh * 0.12, 1, mx, hh * 0.12, m * 0.3);
    glut.addColorStop(0, "#fff1b0");
    glut.addColorStop(0.5, "#ff8a2a");
    glut.addColorStop(1, "rgba(160,40,0,0)");
    x.fillStyle = glut;
    x.beginPath(); x.ellipse(mx, hh * 0.12, m * 0.3, m * 0.08, 0, 0, TAU); x.fill();
    // Die Flamme: ein Tropfen, innen fast weiss, aussen rotorange.
    const fw = m * 0.7, fh = m * 1.25;
    const flamme = leinwand(fw, fh);
    x = flamme.getContext("2d");
    const tropfen = (b, h, farbe) => {
      x.fillStyle = farbe;
      x.beginPath();
      x.moveTo(fw / 2, fh - h);
      x.bezierCurveTo(fw / 2 + b * 0.25, fh - h * 0.62, fw / 2 + b * 0.62, fh - h * 0.3, fw / 2, fh - 1);
      x.bezierCurveTo(fw / 2 - b * 0.62, fh - h * 0.3, fw / 2 - b * 0.25, fh - h * 0.62, fw / 2, fh - h);
      x.fill();
    };
    const aussen = x.createLinearGradient(0, fh, 0, 0);
    aussen.addColorStop(0, "rgba(255,120,30,0.95)");
    aussen.addColorStop(0.6, "rgba(230,70,20,0.6)");
    aussen.addColorStop(1, "rgba(180,30,10,0)");
    tropfen(fw, fh * 0.98, aussen);
    const innen = x.createLinearGradient(0, fh, 0, fh * 0.3);
    innen.addColorStop(0, "rgba(255,250,215,1)");
    innen.addColorStop(0.7, "rgba(255,200,90,0.85)");
    innen.addColorStop(1, "rgba(255,160,60,0)");
    tropfen(fw * 0.55, fh * 0.62, innen);
    // Das Licht: ein grosser warmer Hof.
    const lr = m * 2.8;
    const hof = leinwand(lr * 2, lr * 2);
    x = hof.getContext("2d");
    const hg = x.createRadialGradient(lr, lr, 1, lr, lr, lr);
    hg.addColorStop(0, "rgba(255,170,80,0.42)");
    hg.addColorStop(0.25, "rgba(255,140,60,0.16)");
    hg.addColorStop(0.6, "rgba(200,90,30,0.05)");
    hg.addColorStop(1, "rgba(200,90,30,0)");
    x.fillStyle = hg;
    x.fillRect(0, 0, lr * 2, lr * 2);
    fackelCache = { m, halter, flamme, hof };
    return fackelCache;
  }

  // Hochkant: so weit von der Mitte hängen die Fackeln zwischen den Kammern
  // (halb: die halbe Kammer mit Rahmen) – links bleibt Platz für den Zähler.
  const fackelAbHoch = (halb) => Math.min(view.pw * 0.22, halb * 0.6);

  // Wo die Fackeln hängen: Ist neben der Kammer Platz (quer), dann links und
  // rechts von ihr, sonst zwischen zwei Kammern. Sie wandern mit dem Schacht.
  function fackelOrte() {
    const mm = aktM();
    const halb = (state.S.k.N / 2 + K.RAHMEN + 0.15) * mm;
    const platz = view.pw / 2 - halb;
    const orte = [];
    const i0 = Math.floor(state.kamY / K.ABSTAND) - 1;
    for (let i = i0; i <= i0 + 3; i += 1) {
      let y, ab;
      if (platz > 2.2 * mm) {
        y = schachtY(i * K.ABSTAND) - 0.6 * mm;
        ab = halb + Math.min(platz / 2, 1.8 * mm);
      } else {
        y = schachtY((i + 0.5) * K.ABSTAND) + 0.2 * mm;
        ab = fackelAbHoch(halb);
      }
      if (y < -4 * mm || y > view.ph + 4 * mm) continue;
      orte.push({ x: view.cx - ab, y, n: i * 2 }, { x: view.cx + ab, y, n: i * 2 + 1 });
    }
    return orte;
  }

  function zeichneFackeln(licht) {
    const f = fackelBilder();
    const s = aktM() / f.m;
    const t = state.zeit;
    const still = ruhig();
    for (const o of fackelOrte()) {
      const hw = f.halter.width * s, hh = f.halter.height * s;
      const schale = o.y + hh * 0.12;
      if (!licht) {
        g.drawImage(f.halter, o.x - hw / 2, o.y, hw, hh);
        continue;
      }
      const ph = o.n * 1.7;
      const flacker = still ? 0 : Math.sin(t * 11 + ph) * 0.5 + Math.sin(t * 23.7 + ph * 2.3) * 0.3 + Math.sin(t * 5.3 + ph) * 0.2;
      g.globalCompositeOperation = "lighter";
      const lr = f.hof.width * s * (1 + flacker * 0.04);
      g.globalAlpha = 0.8 + flacker * 0.12;
      g.drawImage(f.hof, o.x - lr / 2, schale - lr / 2, lr, lr);
      const fw = f.flamme.width * s * (1 - flacker * 0.06), fh = f.flamme.height * s * (1 + flacker * 0.12);
      const neig = still ? 0 : Math.sin(t * 3.1 + ph) * fw * 0.06;
      g.globalAlpha = 0.95;
      g.drawImage(f.flamme, o.x - fw / 2 + neig, schale - fh + fh * 0.08, fw, fh);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    }
  }

  // Ein Stein der Kammer: Granit mit Fase, Licht von oben links.
  function stein(x, px, py, z, w) {
    const f = Math.max(1, z * 0.09);
    const t = 74 + Math.floor(w() * 16);
    x.fillStyle = `rgb(${t + 12},${t + 2},${t - 10})`;
    x.fillRect(px, py, z, z);
    x.fillStyle = "rgba(255,232,190,0.26)";
    x.beginPath();
    x.moveTo(px, py); x.lineTo(px + z, py); x.lineTo(px + z - f, py + f); x.lineTo(px + f, py + f); x.lineTo(px + f, py + z - f); x.lineTo(px, py + z);
    x.closePath();
    x.fill();
    x.fillStyle = "rgba(24,10,2,0.46)";
    x.beginPath();
    x.moveTo(px + z, py + z); x.lineTo(px, py + z); x.lineTo(px + f, py + z - f); x.lineTo(px + z - f, py + z - f); x.lineTo(px + z - f, py + f); x.lineTo(px + z, py);
    x.closePath();
    x.fill();
    // Ein paar Sprenkel und ein feiner Riss.
    for (let i = 0; i < 6; i += 1) {
      x.fillStyle = w() < 0.5 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.18)";
      const s = Math.max(1, z * (0.03 + w() * 0.04));
      x.fillRect(px + f + w() * (z - 2 * f - s), py + f + w() * (z - 2 * f - s), s, s);
    }
    if (w() < 0.35) {
      x.strokeStyle = "rgba(0,0,0,0.3)";
      x.lineWidth = Math.max(1, z * 0.025);
      x.beginPath();
      const a = px + f + w() * (z - 2 * f), b = py + f + w() * (z * 0.4);
      x.moveTo(a, b);
      x.lineTo(a + (w() - 0.5) * z * 0.4, b + z * 0.25);
      x.lineTo(a + (w() - 0.5) * z * 0.5, b + z * 0.45);
      x.stroke();
    }
  }

  // Eine Stachelspitze: von (bx, by) in Richtung (dx, dy), Breite b.
  function spitze(x, bx, by, dx, dy, lang, b) {
    const nx = -dy, ny = dx;
    const gr = x.createLinearGradient(bx, by, bx + dx * lang, by + dy * lang);
    gr.addColorStop(0, "#3a3532");
    gr.addColorStop(0.5, "#b9b4ae");
    gr.addColorStop(0.78, "#ff6a2a");
    gr.addColorStop(1, "#ffe08a");
    x.fillStyle = gr;
    x.beginPath();
    x.moveTo(bx + nx * b / 2, by + ny * b / 2);
    x.lineTo(bx + dx * lang, by + dy * lang);
    x.lineTo(bx - nx * b / 2, by - ny * b / 2);
    x.closePath();
    x.fill();
  }

  // Die Bilder einer Kammer bei Feldgrösse m: hinten (die Rückwand, vor der
  // der Sand liegt) und vorn (Rahmen, Steine, Stacheln, Ausgang).
  const kammerBilder = new Map();
  function kammerBild(k) {
    const m = Math.round(mFuer(k.N) * 100) / 100;
    const schluessel = `${k.nr}`;
    const da = kammerBilder.get(schluessel);
    if (da && da.m === m) return da;
    const N = k.N;
    const z = m;
    const rahmen = K.RAHMEN * z;
    const rand = Math.ceil(rahmen + z * 0.6);
    const aussen = Math.ceil(N * z + 2 * rand);
    const o = rand;              // wo das Innere beginnt
    const w = bildWuerfel(k.nr * 7919 + 13);

    // Hinten: Schieferwand mit feinen Fugen, in der Mitte eine eingemeisselte Rosette.
    const hinten = leinwand(aussen, aussen);
    const h = hinten.getContext("2d");
    const v = h.createRadialGradient(o + N * z / 2, o + N * z * 0.42, z * 0.5, o + N * z / 2, o + N * z / 2, N * z * 0.8);
    v.addColorStop(0, "#3d2d21");
    v.addColorStop(1, "#160f0b");
    h.fillStyle = v;
    h.fillRect(o, o, N * z, N * z);
    h.strokeStyle = "rgba(0,0,0,0.28)";
    h.lineWidth = Math.max(1, z * 0.03);
    for (let i = 1; i < N; i += 1) {
      h.beginPath(); h.moveTo(o + i * z, o); h.lineTo(o + i * z, o + N * z); h.stroke();
      h.beginPath(); h.moveTo(o, o + i * z); h.lineTo(o + N * z, o + i * z); h.stroke();
    }
    h.strokeStyle = "rgba(255,200,120,0.09)";
    h.lineWidth = Math.max(1, z * 0.05);
    const mx = o + N * z / 2, my = o + N * z / 2;
    for (let r = 1; r <= 3; r += 1) { h.beginPath(); h.arc(mx, my, N * z * 0.12 * r, 0, TAU); h.stroke(); }
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU;
      h.beginPath(); h.moveTo(mx + Math.cos(a) * N * z * 0.12, my + Math.sin(a) * N * z * 0.12); h.lineTo(mx + Math.cos(a) * N * z * 0.36, my + Math.sin(a) * N * z * 0.36); h.stroke();
    }
    for (let i = 0; i < N * N * 2; i += 1) {
      h.fillStyle = w() < 0.5 ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.25)";
      const s = Math.max(1, z * 0.04);
      h.fillRect(o + w() * N * z, o + w() * N * z, s, s);
    }
    // Das Loch, aus dem der Sand rieselt: oben in der Mitte der Rückwand.
    const lx = o + N * z / 2, ly = o + z * 0.32;
    h.fillStyle = "#050406";
    h.beginPath(); h.ellipse(lx, ly, z * 0.2, z * 0.11, 0, 0, TAU); h.fill();
    h.strokeStyle = "rgba(232,182,92,0.55)";
    h.lineWidth = Math.max(1, z * 0.035);
    h.stroke();

    // Vorn: der Rahmen, die Steine, Stacheln, Eingang und Ausgang.
    const vorn = leinwand(aussen, aussen);
    const x = vorn.getContext("2d");
    // Der Rahmen: vier Balken aus dunklem Stein mit Messingkanten.
    const rv = x.createLinearGradient(0, 0, aussen, aussen);
    rv.addColorStop(0, "#56443a");
    rv.addColorStop(0.5, "#3a2d25");
    rv.addColorStop(1, "#221914");
    x.fillStyle = rv;
    x.beginPath();
    x.rect(o - rahmen, o - rahmen, N * z + 2 * rahmen, N * z + 2 * rahmen);
    x.rect(o + N * z, o, -N * z, N * z);
    x.fill("evenodd");
    x.strokeStyle = "#c89b4a";
    x.lineWidth = Math.max(1, z * 0.05);
    x.strokeRect(o - rahmen, o - rahmen, N * z + 2 * rahmen, N * z + 2 * rahmen);
    x.strokeStyle = "rgba(200,155,74,0.6)";
    x.lineWidth = Math.max(1, z * 0.03);
    x.strokeRect(o, o, N * z, N * z);
    // Nieten an den Ecken.
    for (const [cx, cy] of [[o - rahmen / 2, o - rahmen / 2], [o + N * z + rahmen / 2, o - rahmen / 2], [o - rahmen / 2, o + N * z + rahmen / 2], [o + N * z + rahmen / 2, o + N * z + rahmen / 2]]) {
      const ng = x.createRadialGradient(cx - rahmen * 0.12, cy - rahmen * 0.12, 1, cx, cy, rahmen * 0.32);
      ng.addColorStop(0, "#ffe2a0");
      ng.addColorStop(1, "#7a5a22");
      x.fillStyle = ng;
      x.beginPath(); x.arc(cx, cy, rahmen * 0.3, 0, TAU); x.fill();
    }
    // Wo am Rand ein Feld liegt (Seite s, Platz j): das Stück Rahmen davor.
    const randStueck = (s, j) => {
      if (s === 0) return { x: o + j * z, y: o + N * z, w: z, h: rahmen, dx: 0, dy: -1 };
      if (s === 2) return { x: o + j * z, y: o - rahmen, w: z, h: rahmen, dx: 0, dy: 1 };
      if (s === 1) return { x: o - rahmen, y: o + j * z, w: rahmen, h: z, dx: 1, dy: 0 };
      return { x: o + N * z, y: o + j * z, w: rahmen, h: z, dx: -1, dy: 0 };
    };
    // Der Ausgang: eine Lücke im Rahmen, aus der türkises Licht fällt.
    {
      const r = randStueck(k.aus.seite, k.aus.j);
      x.clearRect(r.x, r.y, r.w, r.h);
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      const lg = x.createRadialGradient(cx, cy, 1, cx, cy, z * 1.1);
      lg.addColorStop(0, "rgba(150,255,240,0.75)");
      lg.addColorStop(0.4, "rgba(60,220,210,0.28)");
      lg.addColorStop(1, "rgba(60,220,210,0)");
      x.fillStyle = lg;
      x.fillRect(cx - z * 1.1, cy - z * 1.1, z * 2.2, z * 2.2);
      // Zwei Messingpfosten links und rechts der Lücke.
      x.fillStyle = "#e0b45c";
      const p = Math.max(2, z * 0.07);
      if (r.dx === 0) { x.fillRect(r.x - p / 2, r.y, p, r.h); x.fillRect(r.x + r.w - p / 2, r.y, p, r.h); }
      else { x.fillRect(r.x, r.y - p / 2, r.w, p); x.fillRect(r.x, r.y + r.h - p / 2, r.w, p); }
    }
    // Der Eingang oben: ein Pfropfen aus hellerem Stein.
    {
      const r = randStueck(2, k.ein);
      x.fillStyle = "#7a6656";
      x.fillRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
      x.fillStyle = "rgba(255,240,210,0.18)";
      x.fillRect(r.x + 1, r.y + 1, r.w - 2, Math.max(1, r.h * 0.2));
    }
    // Stacheln im Rahmen: Sie ragen ins Feld davor.
    for (let s = 0; s < 4; s += 1) {
      for (let j = 0; j < N; j += 1) {
        if (!k.rand[s][j]) continue;
        const r = randStueck(s, j);
        x.fillStyle = "#2c2522";
        x.fillRect(r.x, r.y, r.w, r.h);
        x.strokeStyle = "rgba(200,155,74,0.7)";
        x.lineWidth = Math.max(1, z * 0.03);
        x.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
        const kante = { x: r.dx === 0 ? r.x : r.dx > 0 ? r.x + r.w : r.x, y: r.dy === 0 ? r.y : r.dy > 0 ? r.y + r.h : r.y };
        for (let i = 0; i < 3; i += 1) {
          const t = (i + 0.5) / 3;
          // Die Spitzen sitzen im Rahmen und ragen nur ein wenig ins Feld:
          // So weit, dass eine ruhende Murmel sie nicht berührt.
          const bx = (r.dx === 0 ? kante.x + t * z : kante.x) - r.dx * z * 0.3;
          const by = (r.dx === 0 ? kante.y : kante.y + t * z) - r.dy * z * 0.3;
          spitze(x, bx, by, r.dx, r.dy, z * 0.41, z * 0.28);
        }
      }
    }
    // Ein weicher Schatten um jeden Stein, auf Wand und Sand.
    x.save();
    x.shadowColor = "rgba(0,0,0,0.6)";
    x.shadowBlur = z * 0.3;
    x.fillStyle = "rgba(0,0,0,0.6)";
    for (let i = 0; i < N * N; i += 1) {
      if (k.z[i] !== 1) continue;
      x.fillRect(o + (i % N) * z + 2, o + Math.floor(i / N) * z + 2, z - 4, z - 4);
    }
    x.restore();
    // Die Steine und die Stachelblöcke.
    for (let yy = 0; yy < N; yy += 1) {
      for (let xx = 0; xx < N; xx += 1) {
        const art = k.z[yy * N + xx];
        const px = o + xx * z, py = o + yy * z;
        if (art === 1) stein(x, px, py, z, w);
        else if (art === 2) {
          // Ein eiserner Block mit Stacheln nach allen vier Seiten.
          const e = z * 0.2;
          const eg = x.createLinearGradient(px, py, px + z, py + z);
          eg.addColorStop(0, "#4b4d57");
          eg.addColorStop(1, "#1d1e24");
          x.fillStyle = eg;
          x.fillRect(px + e, py + e, z - 2 * e, z - 2 * e);
          x.strokeStyle = "rgba(255,255,255,0.18)";
          x.lineWidth = Math.max(1, z * 0.03);
          x.strokeRect(px + e, py + e, z - 2 * e, z - 2 * e);
          for (let i = 0; i < 2; i += 1) {
            const t = e + (i + 0.5) * ((z - 2 * e) / 2);
            spitze(x, px + t, py + e, 0, -1, e * 0.95, z * 0.2);
            spitze(x, px + t, py + z - e, 0, 1, e * 0.95, z * 0.2);
            spitze(x, px + e, py + t, -1, 0, e * 0.95, z * 0.2);
            spitze(x, px + z - e, py + t, 1, 0, e * 0.95, z * 0.2);
          }
          const ng = x.createRadialGradient(px + z / 2, py + z / 2, 1, px + z / 2, py + z / 2, z * 0.14);
          ng.addColorStop(0, "#ffb36b");
          ng.addColorStop(1, "#5a2a14");
          x.fillStyle = ng;
          x.beginPath(); x.arc(px + z / 2, py + z / 2, z * 0.11, 0, TAU); x.fill();
        }
      }
    }
    const bild = { m, hinten, vorn, aussen, o, N };
    kammerBilder.set(schluessel, bild);
    if (kammerBilder.size > 6) {
      const alt = [...kammerBilder.keys()].map(Number).sort((a, b) => a - b);
      for (const nr of alt.slice(0, kammerBilder.size - 6)) kammerBilder.delete(String(nr));
    }
    return bild;
  }

  // Die Murmel: Glas, milchig-blau mit einem Kobaltfaden und hellem Glanz.
  let kugelCache = null;
  function kugelBild(farbe = "") {
    const m = mFuer(6);
    if (!kugelCache || kugelCache.m !== m) kugelCache = { m, bilder: new Map() };
    const da = kugelCache.bilder.get(farbe);
    if (da) return da;
    const r = Math.max(4, K.R_KUGEL * m * 1.12);
    const c = leinwand(r * 2 + 4, r * 2 + 4);
    const x = c.getContext("2d");
    const cx = c.width / 2, cy = c.height / 2;
    if (farbe) {
      const gg = x.createRadialGradient(cx, cy, 1, cx, cy, r);
      gg.addColorStop(0, "rgba(255,255,255,0.95)");
      gg.addColorStop(0.5, farbe);
      gg.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = gg;
      x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
    } else {
      const k = x.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
      k.addColorStop(0, "#f2fbff");
      k.addColorStop(0.35, "#8fc6ff");
      k.addColorStop(0.8, "#2b5fd0");
      k.addColorStop(1, "#14275e");
      x.fillStyle = k;
      x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
      // Der Faden im Glas.
      x.save();
      x.beginPath(); x.arc(cx, cy, r * 0.92, 0, TAU); x.clip();
      x.strokeStyle = "rgba(255,190,90,0.85)";
      x.lineWidth = Math.max(1, r * 0.16);
      x.beginPath();
      x.moveTo(cx - r * 0.7, cy + r * 0.3);
      x.bezierCurveTo(cx - r * 0.2, cy - r * 0.6, cx + r * 0.2, cy + r * 0.7, cx + r * 0.75, cy - r * 0.25);
      x.stroke();
      x.restore();
      // Glanz und Lichtkante.
      x.fillStyle = "rgba(255,255,255,0.9)";
      x.beginPath(); x.ellipse(cx - r * 0.35, cy - r * 0.42, r * 0.26, r * 0.15, -0.6, 0, TAU); x.fill();
      x.strokeStyle = "rgba(200,235,255,0.5)";
      x.lineWidth = Math.max(1, r * 0.08);
      x.beginPath(); x.arc(cx, cy, r * 0.9, 0.2, 1.6); x.stroke();
    }
    kugelCache.bilder.set(farbe, c);
    return c;
  }

  // Das Licht der Murmel und des Ausgangs: ein weicher Fleck, aufaddiert.
  let lichtCache = null;
  function lichtBild() {
    const m = mFuer(6);
    if (lichtCache && lichtCache.m === m) return lichtCache.c;
    const r = Math.max(8, m * 1.4);
    const c = leinwand(r * 2, r * 2);
    const x = c.getContext("2d");
    const gg = x.createRadialGradient(r, r, 1, r, r, r);
    gg.addColorStop(0, "rgba(255,255,255,0.6)");
    gg.addColorStop(0.3, "rgba(255,255,255,0.22)");
    gg.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = gg;
    x.fillRect(0, 0, r * 2, r * 2);
    lichtCache = { m, c };
    return c;
  }

  // Der Sand: goldene Körner als Muster.
  let sandMuster = null;
  function sandFuellung() {
    const m = mFuer(6);
    if (sandMuster && sandMuster.m === m) return sandMuster.p;
    const s = 96;
    const c = leinwand(s, s);
    const x = c.getContext("2d");
    x.fillStyle = "#c9953f";
    x.fillRect(0, 0, s, s);
    const w = bildWuerfel(4242);
    for (let i = 0; i < 900; i += 1) {
      const hell = w();
      x.fillStyle = hell < 0.4 ? "rgba(120,74,22,0.35)" : hell < 0.8 ? "rgba(255,214,140,0.35)" : "rgba(255,246,210,0.55)";
      const r = 0.6 + w() * 1.3;
      x.fillRect(w() * s, w() * s, r, r);
    }
    sandMuster = { m, p: g.createPattern(c, "repeat") };
    return sandMuster.p;
  }

  // ---------------------------------------------------------------------------
  // Malen
  // ---------------------------------------------------------------------------
  // Die Kammer im Schacht: Mitte bei (0, i·ABSTAND), das Bild schaut auf kamY.
  const schachtY = (dy) => view.cy + (dy - state.kamY) * aktM();
  const aktM = () => mFuer(state.S.k.N) * state.zoom;

  // Die vier Ecken des Inneren einer Kammer im Bild (Mitte cx, cy; halbe
  // Seite h; Winkel w in Grad gegen den Uhrzeiger).
  function ecken(cx, cy, h, w) {
    const r = (w * Math.PI) / 180;
    const cs = Math.cos(r), sn = Math.sin(r);
    return [[-h, -h], [h, -h], [h, h], [-h, h]].map(([x, y]) => [cx + x * cs + y * sn, cy - x * sn + y * cs]);
  }

  // Ein Vieleck abschneiden: was unterhalb der Linie liegt (v·p ≥ c).
  function abschneiden(punkte, vx, vy, c) {
    const aus = [];
    for (let i = 0; i < punkte.length; i += 1) {
      const a = punkte[i], b = punkte[(i + 1) % punkte.length];
      const da = a[0] * vx + a[1] * vy - c, db = b[0] * vx + b[1] * vy - c;
      if (da >= 0) aus.push(a);
      if ((da >= 0) !== (db >= 0)) {
        const t = da / (da - db);
        aus.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    return aus;
  }
  const flaeche = (p) => {
    let s = 0;
    for (let i = 0; i < p.length; i += 1) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; }
    return Math.abs(s) / 2;
  };

  // Der Sand in einer Kammer: unterhalb einer Fläche, die (fast) waagrecht
  // liegt, so hoch, dass er den Anteil voll des Inneren füllt.
  function zeichneSand(cx, cy, h, w, voll, neigung, mitStrom) {
    if (voll <= 0.002) return;
    const poly = ecken(cx, cy, h, w);
    const r = (neigung * Math.PI) / 180;
    const vx = Math.sin(r), vy = Math.cos(r);
    const ganz = 4 * h * h;
    let lo = -h * 1.5 + cx * vx + cy * vy, hi = h * 1.5 + cx * vx + cy * vy;
    let stueck = poly;
    if (voll >= 0.999) stueck = poly;
    else {
      for (let i = 0; i < 22; i += 1) {
        const mitte = (lo + hi) / 2;
        const p = abschneiden(poly, vx, vy, mitte);
        if (flaeche(p) > voll * ganz) lo = mitte; else hi = mitte;
      }
      stueck = abschneiden(poly, vx, vy, (lo + hi) / 2);
    }
    if (stueck.length < 3) return;
    g.save();
    g.translate(cx, cy);
    g.beginPath();
    stueck.forEach(([x, y], i) => (i ? g.lineTo(x - cx, y - cy) : g.moveTo(x - cx, y - cy)));
    g.closePath();
    g.fillStyle = sandFuellung();
    g.fill();
    // Oben heller, wo das Licht auf die Körner fällt.
    if (voll < 0.999) {
      const c = (lo + hi) / 2;
      const oben = stueck.filter(([x, y]) => Math.abs(x * vx + y * vy - c) < 0.5);
      if (oben.length >= 2) {
        g.strokeStyle = "rgba(255,232,170,0.85)";
        g.lineWidth = Math.max(1.5, h * 0.025);
        g.beginPath();
        g.moveTo(oben[0][0] - cx, oben[0][1] - cy);
        g.lineTo(oben[oben.length - 1][0] - cx, oben[oben.length - 1][1] - cy);
        g.stroke();
      }
    }
    g.restore();
    return mitStrom && voll < 0.999 ? (lo + hi) / 2 : null;
  }

  // Eine Kammer malen: hinten, Sand, vorn. Gibt zurück, wo ihre Mitte im Bild ist.
  function zeichneKammer(k, dy, winkel, voll, licht = 1, strom = false) {
    const bild = kammerBild(k);
    // Alle Kammern liegen im selben Schacht: Ein Feld ist überall gleich gross.
    const mm = aktM();
    const s = mm / bild.m;
    const cx = view.cx;
    const cy = schachtY(dy);
    const halb = (bild.aussen / 2) * s;
    if (cy + halb * 1.5 < 0 || cy - halb * 1.5 > view.ph) return null;
    const r = (-winkel * Math.PI) / 180;
    g.save();
    g.translate(cx, cy);
    g.rotate(r);
    g.scale(s, s);
    g.globalAlpha = licht;
    g.drawImage(bild.hinten, -bild.aussen / 2, -bild.aussen / 2);
    g.restore();
    let flaecheC = null;
    if (voll > 0) flaecheC = zeichneSand(cx, cy, (k.N * mm) / 2, winkel, voll, k === state.S.k ? state.welle : 0, strom) ?? null;
    if (strom) zeichneStrom(k, cx, cy, mm, winkel, flaecheC);
    g.save();
    g.translate(cx, cy);
    g.rotate(r);
    g.scale(s, s);
    g.globalAlpha = licht;
    g.drawImage(bild.vorn, -bild.aussen / 2, -bild.aussen / 2);
    g.restore();
    return { cx, cy, mm };
  }

  // Der Sand, der aus dem Loch in der Rückwand rieselt: ein feiner Faden
  // bis auf die Fläche, dazu einzelne Körner.
  function zeichneStrom(k, cx, cy, mm, winkel, flaecheC) {
    if (state.endet || ruhig()) return;
    const S = state.S;
    if (state.phase !== "spiel" && state.phase !== "zuschauen") return;
    if (S.phase === "raus" || S.phase === "rein") return;
    const p = imSchacht(k, winkel, k.N / 2, 0.32);
    const lx = cx + p.x * mm, ly = cy + p.y * mm;
    // Wo der Faden aufschlägt: auf der Sandfläche oder am Boden des Inneren.
    const pol = ecken(cx, cy, (k.N * mm) / 2, winkel);
    let boden = -1e9;
    for (const q of pol) boden = Math.max(boden, q[1]);
    let bis = boden;
    if (flaecheC !== null) {
      const r = (state.welle * Math.PI) / 180;
      const vx = Math.sin(r), vy = Math.cos(r);
      bis = Math.min(boden, (flaecheC - lx * vx) / vy);
    }
    if (bis <= ly + 2) return;
    g.save();
    g.globalAlpha = 0.7;
    g.strokeStyle = "#e7b865";
    g.lineWidth = Math.max(1.5, mm * 0.05);
    g.beginPath();
    g.moveTo(lx, ly);
    g.lineTo(lx, bis);
    g.stroke();
    g.globalAlpha = 0.9;
    g.fillStyle = "#ffd98f";
    for (const kk of state.koerner) {
      const y = ly + (kk.v * kk.t) * mm * 0.8 + kk.t * kk.t * 4 * mm;
      if (y > bis) continue;
      g.fillRect(lx + kk.dx * mm - 1, y, Math.max(1.5, mm * 0.04), Math.max(1.5, mm * 0.04));
    }
    g.restore();
  }

  function zeichneKugel(px, py, mm, farbe = "", alpha = 1) {
    const bild = kugelBild(farbe);
    const s = mm / mFuer(6);
    const w = bild.width * s, h = bild.height * s;
    g.globalAlpha = alpha;
    g.drawImage(bild, px - w / 2, py - h / 2, w, h);
    g.globalAlpha = 1;
  }

  function zeichneGeister(akt) {
    if (!gegner || state.phase === "bereit" || !akt) return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const ms = gegner.zeit();
    const k = state.S.k;
    const zeigen = [];
    orte.forEach((o) => {
      if (o.ziel) return;
      // Nur wer dieselben Kammern hatte (dieselbe Saat, im Turnier alle) –
      // in einer andern Kammer läge seine Murmel womöglich in einem Stein.
      if (!Number.isInteger(o.lauf?.saat) || o.lauf.saat !== zufall.saat?.()) return;
      // Und nur, wer gerade in derselben Kammer ist (c zählt die geschafften).
      if (kern.cLesen(Math.round(o.c) || 0).kammern !== state.S.nr - 1) return;
      const p = imSchacht(k, sichtWinkel(), o.a / 10, o.b / 10);
      const sx = akt.cx + p.x * akt.mm, sy = akt.cy + p.y * akt.mm;
      zeichneKugel(sx, sy, akt.mm, o.farbe, 0.5 * o.blass);
      zeigen.push({ ...o, sx: sx / view.dpr, sy: (sy - K.R_KUGEL * akt.mm - 4) / view.dpr });
    });
    if (!zeigen.length) return;
    g.save();
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    window.LernappGeist.namen(g, zeigen, { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  // Der Hinweis für Neulinge: In der ersten Kammer zeigt ein Bogen, wohin.
  function zeichneHinweis(akt) {
    if (!state.neuling || !akt || state.S.nr > 1 || state.endet) return;
    if (state.phase !== "bereit" && state.phase !== "spiel") return;
    const S = state.S;
    if (S.phase !== "ruhe" || S.zuege > 0) return;
    const w = kern.naechsterZug(S.k, Math.floor(S.b.x), Math.floor(S.b.y), S.g);
    if (!w) return;
    const puls = 0.55 + 0.45 * Math.sin(state.zeit * 5);
    const r = (S.k.N / 2 + K.RAHMEN + 0.35) * akt.mm;
    g.save();
    g.translate(akt.cx, akt.cy);
    g.globalAlpha = 0.5 + 0.4 * puls;
    g.strokeStyle = "#9ff5e6";
    g.lineWidth = Math.max(3, akt.mm * 0.12);
    g.lineCap = "round";
    // Ein Viertelbogen an der Seite, zu der es geht, mit Spitze nach unten.
    const seite = w > 0 ? -1 : 1;
    const a0 = seite < 0 ? Math.PI * 1.15 : -Math.PI * 0.15;
    const a1 = seite < 0 ? Math.PI * 0.75 : Math.PI * 0.25;
    g.beginPath();
    g.arc(0, 0, r, a0, a1, seite > 0 ? false : true);
    g.stroke();
    const ex = Math.cos(a1) * r, ey = Math.sin(a1) * r;
    const tx = seite < 0 ? Math.sin(a1) : -Math.sin(a1), ty = seite < 0 ? -Math.cos(a1) : Math.cos(a1);
    g.fillStyle = "#9ff5e6";
    g.beginPath();
    g.moveTo(ex + tx * akt.mm * 0.4, ey + ty * akt.mm * 0.4);
    g.lineTo(ex - ty * akt.mm * 0.25, ey + tx * akt.mm * 0.25);
    g.lineTo(ex + ty * akt.mm * 0.25, ey - tx * akt.mm * 0.25);
    g.closePath();
    g.fill();
    g.restore();
  }

  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    const S = state.S;
    const pw = view.pw, ph = view.ph;
    const wackel = ruhig() ? 0 : state.stoss * 5 * view.dpr;
    const dx = wackel ? Math.round(Math.sin(state.zeit * 71) * wackel) : 0;
    const dy = wackel ? Math.round(Math.cos(state.zeit * 57) * wackel) : 0;
    g.setTransform(1, 0, 0, 1, dx, dy);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    // Der Schacht, eine Kachel über der andern.
    const gb = grundBild();
    const mm = aktM();
    const kachelH = gb.h * (mm / gb.m);
    const versatz = (((view.cy - state.kamY * mm) % kachelH) + kachelH) % kachelH;
    for (let y = versatz - kachelH; y < ph; y += kachelH) g.drawImage(gb.c, 0, Math.round(y), pw, Math.ceil(kachelH) + 1);
    // Die Halter der Fackeln hängen hinter den Kammern, ihr Licht fällt darüber.
    zeichneFackeln(false);

    // Die nächste Kammer unten, noch dunkel; die vorige oben, die abrinnt.
    const naechste = kern.kammer(S, S.nr + 1);
    const imUebergang = S.phase === "raus";
    zeichneKammer(naechste, K.ABSTAND, 0, 0, 0.55);
    if (S.alt) zeichneKammer(S.alt.k, -K.ABSTAND, S.alt.winkel, state.sandAlt, 0.85);
    const winkel = sichtWinkel();
    const akt = zeichneKammer(S.k, 0, winkel, state.sand, 1, !imUebergang);
    zeichneFackeln(true);

    // Das Licht des Ausgangs pulsiert.
    if (akt) {
      const k = S.k;
      const s = k.aus.seite, j = k.aus.j;
      const lx = s === 0 || s === 2 ? j + 0.5 : s === 1 ? -K.RAHMEN / 2 : k.N + K.RAHMEN / 2;
      const ly = s === 1 || s === 3 ? j + 0.5 : s === 2 ? -K.RAHMEN / 2 : k.N + K.RAHMEN / 2;
      const p = imSchacht(k, winkel, lx, ly);
      const licht = lichtBild();
      const puls = 0.55 + 0.25 * Math.sin(state.zeit * 3.2);
      const gross = akt.mm * 2.2;
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = puls;
      g.drawImage(licht, akt.cx + p.x * akt.mm - gross / 2, akt.cy + p.y * akt.mm - gross / 2, gross, gross);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    }

    zeichneGeister(akt);

    // Der Staub, den die Murmel beim Aufschlagen aufwirbelt – hinter ihr.
    if (akt && state.staub.length) {
      g.fillStyle = "#e9c98a";
      for (const d of state.staub) {
        g.globalAlpha = 0.3 * clamp(d.leben / d.max, 0, 1);
        g.beginPath();
        g.arc(akt.cx + d.x * akt.mm, akt.cy + d.y * akt.mm, d.r * akt.mm * (1.8 - d.leben), 0, TAU);
        g.fill();
      }
      g.globalAlpha = 1;
    }
    // Die Murmel.
    const versunken = state.endet ? clamp((state.zeit - state.endet) / 0.35, 0, 1) : 0;
    if (akt && !(state.grund === "stachel" && state.endet)) {
      const p = imSchacht(S.k, winkel, S.b.x, S.b.y);
      const px = akt.cx + p.x * akt.mm, py = akt.cy + p.y * akt.mm;
      const licht = lichtBild();
      const gross = akt.mm * 1.6;
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.35 * (1 - versunken);
      g.drawImage(licht, px - gross / 2, py - gross / 2, gross, gross);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      zeichneKugel(px, py, akt.mm, "", 1 - versunken * 0.85);
    }
    zeichneHinweis(akt);

    // Splitter und Staub.
    if (akt) {
      for (const f of state.splitter) {
        const a = clamp(f.leben / f.max, 0, 1);
        g.globalAlpha = a;
        g.fillStyle = f.farbe ? "#ffcf7a" : "#bfe2ff";
        g.save();
        g.translate(akt.cx + f.x * akt.mm, akt.cy + f.y * akt.mm);
        g.rotate(f.dreh);
        const s = f.gr * akt.mm;
        g.beginPath();
        g.moveTo(-s, -s * 0.4); g.lineTo(s, 0); g.lineTo(-s * 0.3, s * 0.6);
        g.closePath();
        g.fill();
        g.restore();
      }
      g.globalAlpha = 1;
    }

    // Wird es knapp (der Zähler unter 3), glimmt der Rand.
    const knapp = state.phase === "spiel" && !state.endet && S.zaehler < 3 && S.phase !== "raus" && S.phase !== "rein";
    if (knapp && !ruhig()) {
      const a = (1 - S.zaehler / 3) * (0.5 + 0.5 * Math.sin(state.zeit * 9));
      g.globalAlpha = 0.5 * a;
      g.strokeStyle = "#ffb347";
      g.lineWidth = 6 * view.dpr;
      g.strokeRect(3 * view.dpr, (view.frei + 3) * view.dpr, pw - 6 * view.dpr, ph - (view.frei + 6) * view.dpr);
      g.globalAlpha = 1;
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    zeichneZaehler();
  }

  // ---------------------------------------------------------------------------
  // Der Zähler
  // ---------------------------------------------------------------------------
  // Wo er steht (Bildpunkte): Ist neben der Kammer Platz (quer), über der
  // linken Fackel – zwischen dem oberen Rand und ihrer Flamme. Hochkant füllt
  // die Kammer die Breite, und die Fackeln hängen zwischen den Kammern: Dann
  // steht er links über der Kammer, neben der oberen linken Fackel. Gerechnet
  // mit der grössten Kammer und der kleinsten, damit er nie wandert. Reicht
  // der Platz, steht er unter dem Hinweis, der vor dem Start oben steht.
  function zaehlerOrt() {
    const d = view.dpr;
    const m6 = mFuer(6), m5 = mFuer(5);
    const halb = (3 + K.RAHMEN + 0.15) * m6;
    const platz = view.pw / 2 - halb;
    const quer = platz > 2.2 * m6;
    // Bis wohin er höchstens reicht: die Flamme der linken Fackel (quer,
    // fackelOrte, zeichneFackeln) oder der Deckel der Kammer (hochkant).
    const unten = quer ? view.cy - 1.8 * m5 : view.cy - (2.5 + K.RAHMEN) * m5;
    const rand = view.frei * d;
    const unterHinweis = (view.hinweis + 6) * d;
    const oben = unterHinweis > rand && unten - unterHinweis >= 58 * d ? unterHinweis : rand;
    if (quer) {
      const x = view.cx - (halb + Math.min(platz / 2, 1.8 * m6));
      const r = clamp(Math.min(0.85 * m6, (unten - oben) * 0.4, platz * 0.42), 24 * d, 64 * d);
      const y = clamp((oben + unten) / 2, oben + r + 4 * d, Math.max(oben + r + 4 * d, unten - r - 4 * d));
      return { x, y, r, quer };
    }
    // Hochkant: links neben der oberen Fackel.
    const fackel = view.cx - fackelAbHoch((2.5 + K.RAHMEN + 0.15) * m5) - 0.42 * m5;
    const r = clamp(Math.min((unten - oben) * 0.4, (fackel - 8 * d) / 2), 22 * d, 52 * d);
    const y = clamp(oben + (unten - oben) * 0.45, oben + r + 4 * d, Math.max(oben + r + 4 * d, unten - r - 6 * d));
    return { x: 8 * d + r, y, r, quer };
  }

  // Der Zähler: eine dunkle Scheibe mit Messingrand, darin die Zahl, rundum
  // ein Ring, der mit dem Sand abnimmt. Unter 3 wird er rot und pulsiert.
  // Beim Fall in die nächste Kammer steht darin, was die letzte gab.
  function zeichneZaehler() {
    const S = state.S;
    if (!S) return;
    const { x, y, r } = zaehlerOrt();
    const still = ruhig();
    const uebergang = (S.phase === "raus" || S.phase === "rein") && state.gewinn > 0 && !state.endet;
    const w = state.phase === "bereit" ? K.ZAEHLER : S.zaehler;
    const zahl = uebergang ? state.gewinn : state.zahl;
    const knapp = !uebergang && zahl <= 3;
    // Springt die Zahl um, ist sie kurz grösser.
    const alter = state.zeit - state.zahlSeit;
    const spring = still || state.zahlSeit < 0 ? 0 : clamp(1 - alter / 0.22, 0, 1);
    const puls = knapp && !state.endet && !still ? 0.5 + 0.5 * Math.sin(state.zeit * 12) : 0;
    g.save();
    // Die Scheibe.
    const scheibe = g.createRadialGradient(x, y - r * 0.3, r * 0.1, x, y, r);
    scheibe.addColorStop(0, "rgba(46,34,24,0.92)");
    scheibe.addColorStop(1, "rgba(14,10,8,0.9)");
    g.fillStyle = scheibe;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
    g.lineWidth = Math.max(1.5, r * 0.05);
    g.strokeStyle = "rgba(227,166,74,0.55)";
    g.stroke();
    // Der Ring: voll bei 10, leer bei 0 – wie der Sand, nur umgekehrt.
    const farbe = uebergang ? "#9ff5c8" : knapp ? (zahl <= 1 ? "#ff4d2e" : "#ff7a3a") : "#ffd98f";
    const ringR = r * 0.84;
    g.lineCap = "round";
    g.lineWidth = Math.max(2, r * 0.1);
    g.strokeStyle = "rgba(255,217,143,0.13)";
    g.beginPath();
    g.arc(x, y, ringR, 0, TAU);
    g.stroke();
    const anteil = uebergang ? 1 : clamp(w / K.ZAEHLER, 0, 1);
    if (anteil > 0.002) {
      g.strokeStyle = farbe;
      g.globalAlpha = 0.85 + 0.15 * puls;
      g.beginPath();
      g.arc(x, y, ringR, -Math.PI / 2, -Math.PI / 2 + TAU * anteil);
      g.stroke();
      g.globalAlpha = 1;
    }
    // Die Zahl – beim Fall in die nächste Kammer mit Plus davor.
    const text = uebergang ? `+${zahl}` : String(zahl);
    const gross = r * (text.length > 2 ? 0.78 : 0.98) * (1 + 0.16 * spring + 0.06 * puls);
    g.font = `800 ${Math.round(gross)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const ty = y + r * 0.04;
    if (knapp || uebergang) {
      g.shadowColor = farbe;
      g.shadowBlur = r * (0.35 + 0.3 * puls + 0.4 * spring);
    }
    g.lineJoin = "round";
    g.lineWidth = Math.max(2, r * 0.1);
    g.strokeStyle = "rgba(20,10,2,0.9)";
    g.strokeText(text, x, ty);
    g.shadowBlur = 0;
    g.fillStyle = uebergang ? "#d8ffe9" : knapp ? farbe : "#ffe7b0";
    g.fillText(text, x, ty);
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf: Die Saat baut dieselben Kammern, die Murmel
  // liegt Bild für Bild dort, wo sie war, und die Kammer dreht sich, wie es
  // die Aufzeichnung sagt.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    state.schau = { q: 0, winkel: 0, kammern: 0, punkte: 0, basis: 0, seit: 0, bewegt: 0, vx: 0, vy: 0 };
    shell.setPhase("play");
    zuschauer.los();
    sandAn();
  }

  // Wo die Murmel die Kammer durch den Ausgang verlässt – im Feld der
  // nächsten Kammer, wie es kern.geschafft rechnet. Beim Zuschauen kommt der
  // Fall von Kammer zu Kammer daraus, nicht aus der Aufzeichnung: Deren Proben
  // liegen hier einmal im Feld der alten und einmal in dem der neuen Kammer.
  function rausVon(alt, neu) {
    const N = alt.N, s = alt.aus.seite, j = alt.aus.j;
    const lang = 0.5 + K.RAHMEN + 0.45;
    const x = (s === 1 ? 0.5 : s === 3 ? N - 0.5 : j + 0.5) + kern.DX[s] * lang;
    const y = (s === 2 ? 0.5 : s === 0 ? N - 0.5 : j + 0.5) + kern.DY[s] * lang;
    const p = imSchacht(alt, s * 90, x, y);
    return { x0: neu.N / 2 + p.x, y0: neu.N / 2 + p.y - K.ABSTAND, x1: neu.ein + 0.5, y1: -0.5 };
  }

  function zuschauenTakt(dt) {
    const s = zuschauer.stand();
    if (!s) return;
    if (state.endet || s.t < 2 * PROBE_MS) { zuschauer.weiter(); return; }
    const S = state.S;
    const sch = state.schau;
    const uhrVor = S.uhr;
    S.uhr = s.t / 1000;
    const vergangen = Math.max(0, S.uhr - uhrVor);
    // c: die geschafften Kammern, die Drehungen und das Ende (kern.cLesen).
    const { kammern, q, flagge } = kern.cLesen(Math.round(s.c) || 0);
    const punkte = Math.max(0, Math.round(s.punkte));
    // Eine neue Kammer: wie beim Spielen durch den Ausgang hinunter. Was sie
    // gab, steht in den Punkten der Aufzeichnung (kam mehr als eine auf
    // einmal – wer spät zuschaut –, gehört alles der letzten). Die Punkte
    // liegen in eigenen Proben und können eine Probe später kommen als die
    // Kammer: Darum gilt, was gleich danach dort steht.
    if (kammern > sch.kammern) {
      while (sch.kammern < kammern) {
        sch.kammern += 1;
        const alt = S.k;
        // Hinaus ging es nach unten: Die Kammer stand mit dem Ausgang dort.
        const ende = Math.round((sch.winkel / 90 - alt.aus.seite) / 4) * 4 + alt.aus.seite;
        S.alt = { k: alt, winkel: ende * 90, nr: S.nr };
        S.nr += 1;
        S.k = kern.kammer(S, S.nr);
        S.raus = rausVon(alt, S.k);
      }
      const bald = zuschauer.lauf?.wert?.(s.t + PROBE_MS + 8);
      const neu = Math.max(sch.punkte, punkte, Number.isFinite(bald) ? Math.round(bald) : 0);
      const gewinn = Math.max(1, neu - sch.basis);
      sch.punkte = neu;
      sch.basis = neu;
      S.punkte = sch.punkte;
      S.zaehler = K.ZAEHLER;
      S.inKammer = 0;
      kammerGeschafft({ nr: sch.kammern, gewinn });
      sch.q = 0;
      sch.winkel = 0;
      S.q = 0;
      S.phase = "raus";
      S.t = 0;
      sch.seit = 0;
    } else if (punkte > sch.punkte) {
      // Kamen die Punkte früher als die Kammer (oder später als gedacht):
      // Die Zahl oben zieht nach, was die Kammer gab, bleibt.
      sch.punkte = punkte;
      S.punkte = punkte;
      state.punkte = punkte;
      shell.setCount(punkte);
    }
    // Der Fall von Kammer zu Kammer: hinaus, durch den Eingang hinein und
    // hinunter, bis sie liegt – so, wie kern.schritt ihn rechnet.
    if (S.phase === "raus" || S.phase === "rein") {
      sch.seit += vergangen;
      const R = S.raus;
      if (S.phase === "raus") {
        const k = Math.min(1, sch.seit / K.RAUS);
        S.t = k;
        const kx = k * k * (3 - 2 * k);
        S.b.x = R.x0 + (R.x1 - R.x0) * kx;
        S.b.y = R.y0 + (R.y1 - R.y0) * (k * k);
        if (k >= 1) { S.phase = "rein"; S.t = 0; sch.seit -= K.RAUS; }
      }
      if (S.phase === "rein") {
        const tau = sch.seit;
        const lang = S.k.start.d + 1;
        const weg = Math.min(lang, K.REIN_V0 * tau + 0.5 * K.FALL_A * tau * tau);
        const vor = S.b.y;
        S.b.x = R.x1;
        S.b.y = R.y1 + weg;
        if (vor < 0.55 && S.b.y >= 0.55) ton("drehwelt.zu", { laut: 0.6 }, 80);
        if (weg >= lang) { S.phase = "ruhe"; S.alt = null; ton("drehwelt.klack", { laut: 0.6 }, 40); }
      }
      sch.bewegt = 0;
      sch.vx = 0;
      sch.vy = 0;
    } else {
      // Der Zähler läuft wie im Spiel, solange die Murmel in der Kammer ist –
      // auf null erst, wenn die Aufzeichnung sagt, dass der Sand sie hat.
      S.inKammer += vergangen;
      S.zaehler = Math.max(flagge === 2 ? 0 : 0.01, kern.zaehlerBei(S.k, S.inKammer));
      // Kurz bevor es in die nächste Kammer geht, mischen die Proben schon
      // deren Feld hinein: Dann fällt die Murmel einfach weiter, wie sie fiel.
      const bald = zuschauer.lauf?.wert?.(s.t + PROBE_MS + 8);
      const gleichWeg = Number.isFinite(bald) && Math.round(bald) > punkte && !flagge;
      if (gleichWeg) {
        S.b.x += sch.vx * vergangen;
        S.b.y += sch.vy * vergangen;
      } else {
        // Die Drehung: Ändert sich q, dreht die Kammer dorthin – so schnell,
        // wie sie es im Spiel höchstens tat.
        if (q !== sch.q) {
          ton("drehwelt.dreh", { laut: 0.45, hoehe: q > sch.q ? 0.94 : 1.06 }, 40);
          sch.q = q;
          S.q = q;
        }
        // Die Murmel: wo sie war. Liegt sie danach still, klackt sie.
        const nx = (s.a || 0) / 10, ny = (s.b || 0) / 10;
        const bewegt = Math.hypot(nx - S.b.x, ny - S.b.y);
        if (sch.bewegt > 0.02 && bewegt < 0.002) ton("drehwelt.klack", { laut: 0.6 }, 60);
        sch.bewegt = bewegt;
        if (vergangen > 0) { sch.vx = (nx - S.b.x) / vergangen; sch.vy = (ny - S.b.y) / vergangen; }
        S.b.x = nx;
        S.b.y = ny;
      }
    }
    const ziel = sch.q * 90;
    const schritt = (90 / (K.DREH / K.SCHNELL)) * dt;
    sch.winkel += clamp(ziel - sch.winkel, -schritt, schritt);
    S.winkel = sch.winkel;
    if (flagge) {
      S.aus = true;
      S.grund = flagge === 2 ? "sand" : "stachel";
      if (flagge === 2) S.zaehler = 0;
      sturz(true);
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) sandAus();
  }

  // ---------------------------------------------------------------------------
  // Die Daumen
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    gegner?.los();
    sandAn();
    kids()?.vibrate?.(8);
  }

  let leuchtBis = [0, 0];
  function tippen(w) {
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (state.phase === "bereit") {
      if (shell.live) return;
      losGehts();
    }
    if (state.endet) return;
    kern.tippen(state.S, w);
    leuchtBis[w > 0 ? 0 : 1] = performance.now() + 160;
    knoepfeTakt();
  }

  function knoepfeTakt() {
    const jetzt = performance.now();
    knopfLinks?.classList.toggle("ist-an", jetzt < leuchtBis[0]);
    knopfRechts?.classList.toggle("ist-an", jetzt < leuchtBis[1]);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function startRun() {
    clearStep();
    stopLoop();
    sandAus();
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
    state.kamY = 0;
    state.zoom = 1;
    state.sand = 0;
    state.sandAlt = 0;
    state.welle = 0;
    state.welleV = 0;
    state.winkelVor = 0;
    state.stoss = 0;
    state.splitter = [];
    state.koerner = [];
    state.staub = [];
    state.zahl = K.ZAEHLER;
    state.zahlSeit = -1;
    state.gewinn = 0;
    state.gewinnSeit = -1;
    state.schau = { q: 0, winkel: 0, kammern: 0, punkte: 0, basis: 0, seit: 0, bewegt: 0, vx: 0, vy: 0 };
    state.neuling = !(Number(store.read()?.runs) >= 3);
    if (state.autopilot) state.autopilot = pilotNeu(state.autopilot.denken);
    leuchtBis = [0, 0];
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt dw-prompt", "Links oder rechts tippen dreht die Kammer. Die Murmel fällt immer nach unten – schnell hinaus durchs Licht: Der Zähler gibt bis zu 10 Punkte.");
    hinweisEl = prompt;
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

  const GRUND_TEXT = { stachel: "Ein Stachel hat die Murmel zerschlagen", sand: "Der Sand hat die Murmel verschüttet", zeit: "" };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    sandAus();
    if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde, wenn die Zeit des Abends um ist.
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const kammern = state.S.nr - 1;
    const wie = `${kammern} ${kammern === 1 ? "Kammer" : "Kammern"}, ${Math.round(state.dauer || state.S.uhr)} Sekunden`;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      detail: [GRUND_TEXT[state.grund] || "", wie].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Drehwelt",
    area: "problemloesen",
    accent: "#E3A64A",
    accentDark: "#a8742a",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "spinWorld", fassung: "t2", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "spinWorld", host, art: "tempo", fassung: "t2", alle: true, zufall, uhr: () => (state.S ? state.S.uhr * 1000 : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Jeder Tipp zählt für die Hälfte des Bildes, auf der er aufsetzt.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    const r = host.getBoundingClientRect();
    tippen(event.clientX < r.left + r.width / 2 ? 1 : -1);
  });

  const TASTE = { a: 1, A: 1, ArrowLeft: 1, d: -1, D: -1, ArrowRight: -1 };
  document.addEventListener("keydown", (event) => {
    const w = TASTE[event.key];
    if (!w) return;
    if (document.activeElement?.tagName === "BUTTON") return;
    event.preventDefault();
    if (event.repeat) return;
    tippen(w);
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); sandAus(); });

  // Die ersten Kammern als Text – für die Prüfung «dieselben Kammern».
  function kursText(n = 12) {
    const S = state.S;
    const zeilen = [];
    for (let i = 1; i <= n; i += 1) zeilen.push(kern.kammerText(kern.kammer(S, i)));
    return zeilen.join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappDrehwelt = {
    K, kern, state, view, takt, zeichnen, tippen, losGehts, kursText, pilot, pilotNeu, zaehlerOrt,
    // Der eingebaute Pilot spielt (mit dieser Bedenkzeit je Zug) oder die Daumen.
    autopilot(an, denken = 0.45) { state.autopilot = an ? pilotNeu(denken) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
