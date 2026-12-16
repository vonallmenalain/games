/*
 * doppelgaenger.js – Doppelgänger.
 * ---------------------------------------------------------------------------
 * Nachts im Uhrturm, von oben: Man steht auf der Rückseite des grossen
 * Zifferblatts, Mondlicht fällt durchs Milchglas, die Ziffern stehen
 * spiegelverkehrt, und die Schatten der Zeiger ziehen darüber.
 *
 * Eine Schleife dauert ein paar Sekunden (der Ring um das Zifferblatt, der
 * Schatten des grossen Zeigers): Hol den Schlüssel, dann geh durchs Tor. Dann
 * läuft die Zeit zurück – und in der nächsten Schleife geht jedes frühere Ich
 * seinen Weg noch einmal, genau so, wie man ihn gegangen ist, alle zugleich.
 * Wer einem davon begegnet, hat verloren, wer das Tor nicht rechtzeitig
 * erreicht, auch. Man kommt dort herein, wo man zuletzt hinausging; das
 * letzte Ich kommt also genau dorthin zurück.
 *
 * Punkte: je Schleife 10, dazu jede volle Sekunde, die noch auf der Uhr
 * stand. Schwerer wird es von selbst (jede Schleife ein Echo mehr), dazu ab
 * der vierten Schleife knapper (7 s bis 5,2 s) und mit weiteren Wegen.
 * Wer eng und kurz läuft, baut sich weniger Hindernisse.
 *
 * Gerechnet wird in ganzen Einheiten (2 cm) und festen Schritten von 33 ms –
 * genau im Takt der Aufzeichnung (geist.js): a, b, wo die Figur ist, c die
 * Schleife mal 8, dazu 1 mit Schlüssel, 2 während die Zeit zurückläuft, 4
 * am Schluss. Die Welt (Türen, Schlüssel, Zeiten) kommt nur aus der Saat
 * (zufall.js – im Turnier für alle dieselbe). Wer einen Lauf anschaut,
 * sieht die Schleifen Schritt für Schritt aus der Aufzeichnung neu
 * entstehen – mit genau denselben Echos, die ja selbst aufgezeichnet sind.
 *
 * Steuerung: Am Rechner läuft die Figur zur Maus (oder mit den Pfeiltasten,
 * WASD). Am Handy wie beim Zeitlupen-Ninja: Der Finger liegt irgendwo (auch
 * unten am Rand – er verdeckt nichts), ein Wisch gibt die Richtung, und die
 * Figur läuft darin weiter, solange der Finger liegt, auch wenn er still
 * ist – bis ein neuer Wisch sie umlenkt (ZUG_SCHRITT). Loslassen hält sie an.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "doppelgaenger") return;

  const host = document.querySelector("#dpg-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Welt – wo Tore und Schlüssel liegen. Funken und
  // Staub nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("doppelganger") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: das Zifferblatt, die Türen, Schlüssel und Tor jeder Schleife,
  // die Figur und ihre früheren Ichs – ohne Bild und ohne Ton. Gerechnet
  // wird in ganzen Einheiten (2 cm) und in festen Schritten von 33 ms, nur mit
  // Grundrechenarten und Wurzeln (Sinus als Reihe): dieselbe Saat und derselbe
  // Finger geben auf jedem Gerät dieselben Schleifen.
  function kernBauen(Z = {}) {
    const K = {
      TAKT_MS: 33,          // ein Schritt – zugleich eine Probe der Aufzeichnung
      RA: 500,              // Halbmesser des Zifferblatts (Einheiten zu 2 cm)
      RF: 32,               // Halbmesser einer Figur
      RAND: 468,            // so weit vom Mittelpunkt steht eine Figur höchstens (RA − RF)
      NABE: 62,             // die Achse der Zeiger in der Mitte – dort geht niemand durch
      V: 13,                // so weit kommt die Figur je Schritt (394 Einheiten je Sekunde)
      KOLL: 50,             // so nah dürfen sich zwei Mittelpunkte nicht kommen
      GRIFF: 52,            // so nah muss man an den Schlüssel
      TOR: 54,              // so nah ans offene Tor
      RUECK: 27,            // so viele Schritte läuft die Zeit zurück (0,9 s)
      TUEREN: 72,           // Plätze für Türen rund um das Zifferblatt (je 5°)
      START: 54,            // die erste Tür: unten (6 Uhr)
      ABSTAND: 3,           // so viele Plätze liegen zwischen zwei benutzten Türen mindestens
      // Die Schleifenzeit: erst grosszügig, dann knapper (ms).
      L0: 7000, L1: 5200, L2: 4600,
      // Ab welcher Schleife es schwerer wird und wann es voll schwer ist.
      Q_AB: 4, Q_BIS: 16,
      ...Z,
    };
    const TAU = 6.283185307179586;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

    // Sinus als Reihe – Math.sin rechnet nicht jeder Browser aufs letzte Bit gleich.
    function sinus(x) {
      let w = x - TAU * Math.round(x / TAU);
      if (w > Math.PI / 2) w = Math.PI - w;
      else if (w < -Math.PI / 2) w = -Math.PI - w;
      const w2 = w * w;
      let t = w, s = w;
      for (let i = 1; i < 11; i += 1) { t = (-t * w2) / ((2 * i) * (2 * i + 1)); s += t; }
      return s;
    }
    const cosinus = (x) => sinus(x + Math.PI / 2);

    // Ein Punkt (ganze Einheiten) höchstens r vom Mittelpunkt und mindestens
    // innen vom Mittelpunkt entfernt – gerundet und, wo die Rundung ihn über
    // die Grenze schob, um eine Einheit zurück.
    function grenze(x, y, r = K.RAND, innen = K.NABE + K.RF) {
      let d2 = x * x + y * y;
      if (d2 > r * r) {
        const k = r / Math.sqrt(d2);
        x = Math.round(x * k); y = Math.round(y * k);
        while (x * x + y * y > r * r) { if (Math.abs(x) >= Math.abs(y)) x -= Math.sign(x); else y -= Math.sign(y); }
      } else if (d2 < innen * innen) {
        if (d2 === 0) { y = -innen; } else {
          const k = innen / Math.sqrt(d2);
          x = Math.round(x * k); y = Math.round(y * k);
        }
        while (x * x + y * y < innen * innen) { if (Math.abs(x) >= Math.abs(y)) x += Math.sign(x) || 1; else y += Math.sign(y) || 1; }
      }
      return { x, y };
    }

    // Die Türplätze rund um das Zifferblatt: Platz j liegt bei j·5°, 0 rechts
    // (3 Uhr), gegen den Uhrzeigersinn; die y-Achse zeigt nach oben.
    const TUER = Array.from({ length: K.TUEREN }, (_, j) => {
      const w = (j * TAU) / K.TUEREN;
      return { j, w, ...grenze(Math.round(K.RAND * cosinus(w)), Math.round(K.RAND * sinus(w))) };
    });
    const platzAbstand = (a, b) => { const d = Math.abs(a - b) % K.TUEREN; return Math.min(d, K.TUEREN - d); };
    const abst = (ax, ay, bx, by) => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));

    // Wie weit die Runde ist: 0 bis Schleife Q_AB, 1 ab Q_BIS.
    const q = (n) => clamp((n - K.Q_AB) / (K.Q_BIS - K.Q_AB), 0, 1);
    function zeitFuer(n) {
      if (n <= K.Q_BIS) return Math.round(K.L0 + (K.L1 - K.L0) * q(n));
      return Math.max(K.L2, K.L1 - 50 * (n - K.Q_BIS));
    }

    // Die Welt: die Schleifen, eine nach der andern aus der Saat. Was darin
    // liegt, hängt nur von der Saat ab, nie davon, wie jemand spielt.
    function neueWelt(zahl) {
      return { zahl, schleifen: [null], benutzt: [K.START] };
    }

    function neueSchleife(W, n) {
      const zahl = W.zahl;
      const vor = W.schleifen[n - 1];
      const s = vor ? vor.g : K.START;
      const qq = q(n);
      // Das Tor: eine Tür, die noch nie benutzt wurde, ein gutes Stück
      // weiter am Rand – zu Beginn um 70° bis 110°, später bis gegenüber.
      const weitMax = Math.round(20 + 16 * qq);
      let g = -1;
      for (const mind of [K.ABSTAND, 2, 1, 0]) {
        const frei = [];
        for (let j = 0; j < K.TUEREN; j += 1) {
          const d = platzAbstand(j, s);
          if (d < 14 || d > weitMax) continue;
          if (W.benutzt.some((b) => platzAbstand(b, j) < Math.max(1, mind) || b === j)) continue;
          frei.push(j);
        }
        if (frei.length) { g = frei[Math.min(frei.length - 1, Math.floor(zahl() * frei.length))]; break; }
      }
      if (g < 0) g = (s + 36) % K.TUEREN;
      W.benutzt.push(g);
      const S0 = TUER[s], G0 = TUER[g];
      const sg = abst(S0.x, S0.y, G0.x, G0.y);
      // Der Schlüssel: nicht zu nah an der Tür, durch die man kommt, nicht zu
      // nah am Tor, und zu Beginn ohne grossen Umweg.
      const dsLo = 240 + 100 * qq, dsHi = 380 + 320 * qq;
      const dgLo = 220 + 120 * qq;
      const umweg = 220 + 520 * qq;
      let k = null;
      for (let versuch = 0; versuch < 400 && !k; versuch += 1) {
        const lose = versuch >= 300;
        const x = Math.round((zahl() * 2 - 1) * K.RAND), y = Math.round((zahl() * 2 - 1) * K.RAND);
        const r = Math.sqrt(x * x + y * y);
        if (r > K.RAND - 40 || r < K.NABE + K.RF + 40) continue;
        const ds = abst(x, y, S0.x, S0.y), dg = abst(x, y, G0.x, G0.y);
        if (lose) { if (ds >= 160 && dg >= 160) k = { x, y }; continue; }
        if (ds < dsLo || ds > dsHi || dg < dgLo || ds + dg - sg > umweg) continue;
        k = { x, y };
      }
      if (!k) k = { x: Math.round((S0.x + G0.x) / 4), y: Math.round((S0.y + G0.y) / 4) };
      const L = zeitFuer(n);
      return { n, s, g, kx: k.x, ky: k.y, L, schritte: Math.ceil(L / K.TAKT_MS) };
    }

    function schleife(W, n) {
      while (W.schleifen.length <= n) W.schleifen.push(neueSchleife(W, W.schleifen.length));
      return W.schleifen[n];
    }

    // Ein Lauf: die Figur an der ersten Tür, noch kein Echo.
    function neuerLauf(W) {
      const L1 = schleife(W, 1);
      const T = TUER[L1.s];
      return {
        W, n: 1, lage: "lauf", lt: 0, rueck: 0,
        x: T.x, y: T.y, schluessel: false,
        weg: { x: [T.x], y: [T.y] },    // der Weg dieser Schleife, ein Punkt je Schritt
        echos: [],                       // je geschaffte Schleife: { n, x: [], y: [], e (in der Tür), t (am Tor), griff }
        griff: -1,                       // wann in dieser Schleife der Schlüssel kam (Schritt)
        punkte: 0, bonus: 0, geschafft: 0,
        ms: 0, tick: 0, grund: "", wer: 0,
        ereignis: [],
      };
    }

    // Wo Echo E im Schritt i dieser Schleife steht – oder null, wenn es schon
    // durch sein Tor ist.
    function echoBei(E, i) {
      if (i > E.e || i < 0) return null;
      return { x: E.x[i], y: E.y[i] };
    }

    // Wie nah sich zwei Punkte kommen, die in einem Schritt geradlinig von a0
    // nach a1 und von b0 nach b1 gehen.
    function naechste(a0x, a0y, a1x, a1y, b0x, b0y, b1x, b1y) {
      const dx = a0x - b0x, dy = a0y - b0y;
      const vx = (a1x - a0x) - (b1x - b0x), vy = (a1y - a0y) - (b1y - b0y);
      const vv = vx * vx + vy * vy;
      let t = vv > 0 ? -(dx * vx + dy * vy) / vv : 0;
      t = clamp(t, 0, 1);
      const ex = dx + vx * t, ey = dy + vy * t;
      return Math.sqrt(ex * ex + ey * ey);
    }

    // Ein Schritt zum Ziel hin, höchstens V weit – liegt das Ziel näher als
    // V (und eine Einheit), genau dorthin. So läuft auch die Aufzeichnung
    // Punkt für Punkt genau so nach.
    function zug(x, y, zx, zy) {
      const dx = zx - x, dy = zy - y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d <= K.V + 1) return grenze(zx, zy);
      const k = K.V / d;
      return grenze(Math.round(x + dx * k), Math.round(y + dy * k));
    }

    // Durchs Tor: Der Weg dieser Schleife endet erst in der Tür – so geht
    // das Echo später genau dorthin, wo die nächste Schleife beginnt. Wer
    // dort stehen bleibt, dem kommt sein letztes Ich entgegen.
    function torGeschafft(S, T) {
      const n = S.weg.x.length;
      let x = S.weg.x[n - 1], y = S.weg.y[n - 1];
      for (let j = 0; j < 20 && (x !== T.x || y !== T.y); j += 1) {
        const p = zug(x, y, T.x, T.y);
        x = p.x; y = p.y;
        S.weg.x.push(x);
        S.weg.y.push(y);
      }
      S.echos.push({ n: S.n, x: S.weg.x, y: S.weg.y, e: S.weg.x.length - 1, t: S.lt, griff: S.griff, s: schleife(S.W, S.n).s, g: schleife(S.W, S.n).g });
    }

    function ende(S, grund, wer = 0) {
      S.lage = "aus";
      S.grund = grund;
      S.wer = wer;
      S.ereignis.push({ art: "aus", grund, wer, x: S.x, y: S.y });
    }

    // Ein Schritt (33 ms). ziel: wohin die Figur will ({ x, y } in Einheiten).
    function schritt(S, ziel) {
      S.ereignis = [];
      if (S.lage === "aus") return S;
      S.tick += 1;
      S.ms += K.TAKT_MS;
      const L = schleife(S.W, S.n);
      if (S.lage === "rueck") {
        // Die Zeit läuft zurück: Die Figur tritt in die Tür, durch die sie
        // eben ging – dort beginnt die nächste Schleife.
        const T = TUER[L.g];
        const p = zug(S.x, S.y, T.x, T.y);
        S.x = p.x; S.y = p.y;
        S.rueck += 1;
        if (S.rueck >= K.RUECK) {
          S.n += 1;
          schleife(S.W, S.n);
          S.x = T.x; S.y = T.y;
          S.lage = "lauf";
          S.lt = 0;
          S.rueck = 0;
          S.schluessel = false;
          S.griff = -1;
          S.weg = { x: [T.x], y: [T.y] };
          S.ereignis.push({ art: "schleife", n: S.n });
        }
        return S;
      }
      const x0 = S.x, y0 = S.y;
      const p = ziel ? zug(x0, y0, Math.round(ziel.x), Math.round(ziel.y)) : { x: x0, y: y0 };
      S.x = p.x; S.y = p.y;
      const i = S.lt;
      S.lt += 1;
      S.weg.x.push(S.x);
      S.weg.y.push(S.y);
      // Ein früheres Ich berührt?
      for (const E of S.echos) {
        if (i >= E.e) continue;
        const d = naechste(x0, y0, S.x, S.y, E.x[i], E.y[i], E.x[i + 1], E.y[i + 1]);
        if (d < K.KOLL) { ende(S, "echo", E.n); return S; }
      }
      if (!S.schluessel && abst(S.x, S.y, L.kx, L.ky) <= K.GRIFF) {
        S.schluessel = true;
        S.griff = S.lt;
        S.ereignis.push({ art: "schluessel", x: L.kx, y: L.ky });
      }
      const T = TUER[L.g];
      if (abst(S.x, S.y, T.x, T.y) <= K.TOR) {
        if (S.schluessel) {
          const rest = Math.max(0, L.schritte - S.lt) * K.TAKT_MS;
          const bonus = Math.floor(rest / 1000);
          torGeschafft(S, T);
          S.geschafft += 1;
          S.bonus += bonus;
          S.punkte += 10 + bonus;
          S.lage = "rueck";
          S.rueck = 0;
          S.schluessel = false;
          S.ereignis.push({ art: "tor", n: S.n, bonus, punkte: 10 + bonus, x: T.x, y: T.y, lt: S.lt });
          return S;
        }
        S.ereignis.push({ art: "zu" });
      }
      if (S.lt >= L.schritte) ende(S, "zeit");
      return S;
    }

    // Die Aufzeichnung: was in einem Schritt festgehalten wird – wo die Figur
    // ist (a, b) und c: die Schleife mal 8, dazu 1 mit Schlüssel, 2 während
    // die Zeit zurückläuft, 4 wenn Schluss ist.
    const lageC = (S) => S.n * 8 + (S.schluessel ? 1 : 0) + (S.lage === "rueck" ? 2 : 0) + (S.lage === "aus" ? 4 : 0);

    // Beim Zuschauen: ein Schritt aus der Aufzeichnung statt aus dem Finger.
    // Er baut dieselben Wege, Echos und Ereignisse wie das Spiel.
    function nachspielen(S, o) {
      S.ereignis = [];
      if (S.lage === "aus") return S;
      S.tick += 1;
      S.ms += K.TAKT_MS;
      const c = Math.round(o.c) || 0;
      const n = c >> 3, mitS = (c & 1) === 1, rueck = (c & 2) === 2, aus = (c & 4) === 4;
      const L = schleife(S.W, S.n);
      if (S.lage === "rueck") {
        if (!rueck && n > S.n) {
          S.n = n;
          const L2 = schleife(S.W, S.n);
          const T = TUER[L2.s];
          S.x = T.x; S.y = T.y;
          S.lage = "lauf"; S.lt = 0; S.rueck = 0; S.schluessel = false; S.griff = -1;
          S.weg = { x: [T.x], y: [T.y] };
          S.ereignis.push({ art: "schleife", n: S.n });
        } else {
          S.x = Math.round(o.a); S.y = Math.round(o.b);
          S.rueck += 1;
        }
        if (aus) ende(S, "zeit");
        return S;
      }
      const x0 = S.x, y0 = S.y;
      S.x = Math.round(o.a); S.y = Math.round(o.b);
      const i = S.lt;
      S.lt += 1;
      S.weg.x.push(S.x);
      S.weg.y.push(S.y);
      if (mitS && !S.schluessel) {
        S.schluessel = true;
        S.griff = S.lt;
        S.ereignis.push({ art: "schluessel", x: L.kx, y: L.ky });
      }
      if (rueck) {
        const T = TUER[L.g];
        const punkte = Math.max(0, Math.round(o.p ?? 0) - S.punkte);
        const bonus = Math.max(0, punkte - 10);
        torGeschafft(S, T);
        S.geschafft += 1;
        S.bonus += bonus;
        S.punkte += 10 + bonus;
        S.lage = "rueck"; S.rueck = 0; S.schluessel = false;
        S.ereignis.push({ art: "tor", n: S.n, bonus, punkte: 10 + bonus, x: T.x, y: T.y, lt: S.lt });
        return S;
      }
      if (aus) {
        // Woran es endete: an einem früheren Ich (dem nächsten) oder an der Zeit.
        let wer = 0, best = Infinity;
        for (const E of S.echos) {
          if (i >= E.e) continue;
          const d = naechste(x0, y0, S.x, S.y, E.x[i], E.y[i], E.x[i + 1], E.y[i + 1]);
          if (d < best) { best = d; wer = E.n; }
        }
        if (best < K.KOLL + 6 && S.lt < L.schritte) ende(S, "echo", wer);
        else ende(S, "zeit");
      }
      return S;
    }

    return {
      K, TUER, sinus, cosinus, grenze, neueWelt, schleife, neuerLauf, schritt, nachspielen, lageC,
      echoBei, naechste, zug, zeitFuer, q, abst, platzAbstand,
    };
  }
  // --- Kern: Ende ---

  // --- Pilot: Anfang ---
  // Der eingebaute Pilot: Er kennt die Wege der Echos und probiert in jedem
  // Schritt, welche Richtung ihn am weitesten bringt, ohne einem zu nahe zu
  // kommen (sicht Schritte voraus). Mit kürzerer Sicht, seltenerem Blick und
  // Streuung spielt er wie ein Mensch – für die Prüfung und die Vorführung.
  function pilotBauen(kern) {
    const K = kern.K;
    const RICHTUNGEN = Array.from({ length: 32 }, (_, i) => ({ x: Math.cos((i * Math.PI) / 16), y: Math.sin((i * Math.PI) / 16) }));
    const wuerfel = (saat) => { let a = saat >>> 0 || 1; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };

    function pilotNeu(o = {}) {
      return {
        sicht: o.sicht ?? 16, takt: o.takt ?? 1, rand: o.rand ?? 6, streu: o.streu ?? 0,
        tempo: o.tempo ?? 1, zahl: wuerfel(o.saat ?? 7), ziel: null, seit: 99, zoegern: o.zoegern ?? 0,
      };
    }

    // Wie gut ein Weg ist: erst k Schritte in Richtung d, dann geradewegs
    // zum Ziel. Gibt den kleinsten Abstand zu einem Echo und den Rest des Wegs.
    function probe(S, d, k, zx, zy, sicht, tempo) {
      let x = S.x, y = S.y;
      let frei = Infinity;
      let an = -1;
      const V = K.V * tempo;
      for (let j = 0; j < sicht; j += 1) {
        let tx, ty;
        if (j < k) { tx = x + d.x * V; ty = y + d.y * V; } else {
          const dx = zx - x, dy = zy - y, l = Math.sqrt(dx * dx + dy * dy);
          if (l <= V) { tx = zx; ty = zy; } else { tx = x + (dx / l) * V; ty = y + (dy / l) * V; }
        }
        const p = kern.grenze(tx, ty);
        const i = S.lt + j;
        for (const E of S.echos) {
          if (i >= E.e) continue;
          const dd = kern.naechste(x, y, p.x, p.y, E.x[i], E.y[i], E.x[i + 1], E.y[i + 1]);
          if (dd < frei) frei = dd;
        }
        x = p.x; y = p.y;
        if (an < 0 && (zx - x) * (zx - x) + (zy - y) * (zy - y) <= 4) an = j + 1;
      }
      const rest = Math.sqrt((zx - x) * (zx - x) + (zy - y) * (zy - y));
      return { frei, rest: an >= 0 ? an * V - 1e6 : rest };
    }

    function ziel(S, P) {
      if (S.lage !== "lauf") return { x: S.x, y: S.y };
      P.seit += 1;
      if (P.ziel && P.seit < P.takt) return P.ziel;
      P.seit = 0;
      const L = kern.schleife(S.W, S.n);
      const T = kern.TUER[L.g];
      const zx = S.schluessel ? T.x : L.kx, zy = S.schluessel ? T.y : L.ky;
      if (P.zoegern && S.lt < P.zoegern) { P.ziel = { x: S.x, y: S.y }; return P.ziel; }
      const kand = [];
      const k = Math.max(2, Math.round(P.sicht / 2));
      // Geradewegs zum Ziel zuerst: Bei Gleichstand gewinnt der kürzeste Weg.
      kand.push({ d: "gerade", ...probe(S, null, 0, zx, zy, P.sicht, P.tempo) });
      for (const kk of [2, k]) {
        for (const d of RICHTUNGEN) kand.push({ d, ...probe(S, d, kk, zx, zy, P.sicht, P.tempo) });
        kand.push({ d: null, ...probe(S, { x: 0, y: 0 }, kk, zx, zy, P.sicht, P.tempo) });
      }
      const sicher = kand.filter((c) => c.frei >= K.KOLL + P.rand);
      let wahl;
      if (sicher.length) wahl = sicher.reduce((a, b) => (b.rest < a.rest ? b : a));
      else wahl = kand.reduce((a, b) => (b.frei > a.frei ? b : a));
      let dx, dy;
      if (!wahl.d) { dx = 0; dy = 0; } else if (wahl.d === "gerade") {
        const l = Math.sqrt((zx - S.x) ** 2 + (zy - S.y) ** 2) || 1;
        dx = (zx - S.x) / l; dy = (zy - S.y) / l;
      } else { dx = wahl.d.x; dy = wahl.d.y; }
      if (P.streu && (dx || dy)) {
        const w = Math.atan2(dy, dx) + (P.zahl() * 2 - 1) * P.streu;
        dx = Math.cos(w); dy = Math.sin(w);
      }
      const weit = K.V * Math.max(2, P.takt);
      P.ziel = wahl.d ? { x: S.x + dx * weit, y: S.y + dy * weit } : { x: S.x, y: S.y };
      // Nah am Ziel: genau dorthin.
      if (wahl.d && Math.sqrt((zx - S.x) ** 2 + (zy - S.y) ** 2) < K.V * 2 && wahl.frei >= K.KOLL + P.rand) P.ziel = { x: zx, y: zy };
      return P.ziel;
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
  const ENDE_MS = 1500;           // so lange sieht man das Ende, bevor die Tafel kommt
  const WELT = 562;               // so weit reicht das Bild um die Mitte (Einheiten): Zifferblatt und Rand
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.doppelgaenger", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    grund: "",
    wer: 0,                 // welchem Ich man begegnet ist
    endet: 0,               // die Bildzeit, zu der die Runde endete
    dauer: 0,               // die Spielzeit (ms), zu der sie endete
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    k: 1,                   // wie weit zwischen dem letzten und dem jetzigen Schritt (fürs Bild)
    vor: null,              // die Figur einen Schritt zuvor
    blick: Math.PI / 2,     // wohin die Figur schaut (Welt, gegen den Uhrzeigersinn)
    gang: 0,                // der Schritt der Figur – fürs Wiegen
    rueckVon: 0,            // in welchem Schritt die letzte Schleife endete (für den Rücklauf)
    sek: -1,                // die letzte volle Sekunde auf der Uhr (für das Ticken)
    teile: [],              // Funken, Glanz
    wellen: [],             // Ringe, die sich ausbreiten
    zettel: [],             // «+14» über dem Tor
    blitz: 0,
    neuling: true,
    beruehrung: false,
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
    autopilotArt: {},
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
  let klHalle = null;
  let klRueck = null;
  // Der Zeiger: wo die Maus ist oder der Finger liegt (x, y in CSS-Pixeln).
  // Der Finger gibt eine Richtung (richtung, Einheitsvektor, y nach oben):
  // Sie gilt, bis er vom Anker (ankerX, ankerY) wieder ZUG_SCHRITT weit
  // gezogen wird – dann gilt die neue, und der Anker rückt nach.
  const ZUG_SCHRITT = 9;
  const zeiger = { da: false, art: "touch", id: null, x: 0, y: 0, ankerX: 0, ankerY: 0, richtung: null, maus: false };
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

  // Der Wind im Turm, leise. Und während die Zeit zurückläuft, ein Ton, der fällt.
  function kulisseAn() {
    kulisseAus();
    klHalle = klang()?.kulisse?.("doppelgaenger.halle", { laut: 0.16 }) || null;
    klHalle?.setze?.(0.25);
  }

  function kulisseAus() {
    klHalle?.stop();
    klRueck?.stop();
    klHalle = null;
    klRueck = null;
  }

  function rueckKlang(an) {
    if (an) {
      klRueck?.stop();
      klRueck = klang()?.kulisse?.("doppelgaenger.rueck", { laut: 0.32 }) || null;
      klRueck?.setze?.(1);
    } else {
      klRueck?.stop();
      klRueck = null;
    }
  }

  function klangTakt() {
    const S = state.S;
    if (klRueck && S?.lage === "rueck") klRueck.setze?.(1 - rueckAnteil());
  }

  // ---------------------------------------------------------------------------
  // Funken, Ringe, Zettel – in Einheiten der Welt
  // ---------------------------------------------------------------------------
  function teil(x, y, vx, vy, leben, r, farbe) {
    if (state.teile.length > 260) state.teile.shift();
    state.teile.push({ x, y, vx, vy, t: 0, leben, r, farbe });
  }
  function funken(x, y, n, farben, kraft = 1) {
    for (let i = 0; i < n; i += 1) {
      const w = Math.random() * TAU, v = (80 + Math.random() * 260) * kraft;
      teil(x, y, Math.cos(w) * v, Math.sin(w) * v, 0.35 + Math.random() * 0.5, 3 + Math.random() * 5, farben[i % farben.length]);
    }
  }
  function welle(x, y, farbe, r1 = 140, dauer = 0.6, breit = 6) {
    state.wellen.push({ x, y, farbe, r1, dauer, breit, t: 0 });
  }
  function teileTakt(dt) {
    const T = state.teile;
    for (let i = T.length - 1; i >= 0; i -= 1) {
      const p = T[i];
      p.t += dt;
      if (p.t >= p.leben) { T.splice(i, 1); continue; }
      p.vx *= 1 - dt * 3;
      p.vy *= 1 - dt * 3;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    const W = state.wellen;
    for (let i = W.length - 1; i >= 0; i -= 1) { W[i].t += dt; if (W[i].t >= W[i].dauer) W.splice(i, 1); }
    const Z = state.zettel;
    for (let i = Z.length - 1; i >= 0; i -= 1) { Z[i].t += dt; if (Z[i].t > 1.3) Z.splice(i, 1); }
    state.blitz = Math.max(0, state.blitz - dt * 2.5);
  }

  // ---------------------------------------------------------------------------
  // Was der Kern meldet – im Spiel und beim Zuschauen dasselbe
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "schluessel") {
        ton("doppelgaenger.schluessel", { laut: 0.55 }, 0);
        funken(e.x, e.y, 14, ["#ffe08a", "#ffd04a", "#fff6d8"]);
        welle(e.x, e.y, "255, 214, 110", 110, 0.45, 5);
        kids()?.vibrate?.(8);
      } else if (e.art === "zu") {
        ton("doppelgaenger.zu", { laut: 0.35 }, 450);
      } else if (e.art === "tor") {
        ton("doppelgaenger.tor", { laut: 0.6 }, 0);
        funken(e.x, e.y, 20, ["#ffe08a", "#ffb347", "#fff6d8"], 1.2);
        welle(e.x, e.y, "255, 200, 90", 220, 0.7, 8);
        state.zettel.push({ x: e.x, y: e.y, t: 0, text: `+${e.punkte}` });
        state.rueckVon = e.lt;
        state.sek = -1;
        rueckKlang(true);
        kids()?.vibrate?.(14);
      } else if (e.art === "schleife") {
        rueckKlang(false);
        state.vor = null;
        ton("doppelgaenger.los", { laut: 0.3 }, 0);
        const T = kern.TUER[kern.schleife(S.W, S.n).s];
        welle(T.x, T.y, "150, 220, 255", 120, 0.5, 5);
      } else if (e.art === "aus") schluss(e, state.phase === "zuschauen");
    }
  }

  // Die Uhr tickt jede volle Sekunde, die letzten drei heller.
  function tickTakt(S) {
    if (S.lage !== "lauf") return;
    const L = kern.schleife(S.W, S.n);
    const restMs = Math.max(0, (L.schritte - S.lt) * K.TAKT_MS);
    const sek = Math.ceil(restMs / 1000);
    if (state.sek < 0) { state.sek = sek; return; }
    if (sek !== state.sek) {
      state.sek = sek;
      if (sek <= 0) return;
      if (sek <= 3) ton("doppelgaenger.knapp", { laut: 0.32, hoehe: 1 + (3 - sek) * 0.12 }, 0);
      else ton("doppelgaenger.ticken", { laut: 0.4 }, 0);
    }
  }

  // Die Runde ist aus: einem früheren Ich begegnet oder die Zeit lief ab.
  function schluss(e, nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = e.grund;
    state.wer = e.wer || 0;
    rueckKlang(false);
    if (e.grund === "echo") {
      ton("doppelgaenger.begegnung", { laut: 0.8 }, 0);
      funken(S.x, S.y, 26, ["#e4dcff", "#b9a6ff", "#ffffff"], 1.4);
      welle(S.x, S.y, "200, 180, 255", 260, 0.8, 10);
      state.blitz = 1;
    } else {
      ton("doppelgaenger.glocke", { laut: 0.75, note: 45 }, 0);
      welle(0, 0, "255, 110, 90", K.RA, 1.1, 14);
    }
    kids()?.vibrate?.([30, 40, 60]);
    if (nurBild) return;
    zeiger.da = false;
    tasten.clear();
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Wohin die Figur will – jeden Schritt gelesen (33 ms)
  // ---------------------------------------------------------------------------
  function tastenRichtung() {
    let x = 0, y = 0;
    for (const t of tasten) {
      if (t === "l") x -= 1; else if (t === "r") x += 1; else if (t === "o") y += 1; else if (t === "u") y -= 1;
    }
    return { x, y };
  }

  function zielLesen() {
    const S = state.S;
    if (state.autopilot) return pilot.ziel(S, state.autopilot);
    const r = tastenRichtung();
    if (r.x || r.y) {
      const l = Math.hypot(r.x, r.y);
      return { x: S.x + (r.x / l) * 200, y: S.y + (r.y / l) * 200 };
    }
    if (tasten.size) return { x: S.x, y: S.y };
    if (zeiger.maus) return weltVon(zeiger.x, zeiger.y);
    const f = zeiger.da && zeiger.richtung;
    if (f) return { x: S.x + f.x * 200, y: S.y + f.y * 200 };
    return null;
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function merkeVor(S) {
    state.vor = { x: S.x, y: S.y, lage: S.lage };
  }

  function nachSchritt(S) {
    ereignisse(S);
    tickTakt(S);
    if (S.punkte !== state.punkte) {
      state.punkte = S.punkte;
      shell.setCount(state.punkte);
    }
  }

  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && S.lage !== "aus") {
      state.rest -= K.TAKT_MS;
      merkeVor(S);
      kern.schritt(S, zielLesen());
      // In der Aufzeichnung: wo die Figur jetzt ist und in welcher Lage.
      gegner?.takt(S.punkte, { a: S.x, b: S.y, c: kern.lageC(S) });
      nachSchritt(S);
    }
    if (S.lage === "aus") state.rest = 0;
    state.k = clamp(state.rest / K.TAKT_MS, 0, 1);
  }

  function nebenbei(dt) {
    teileTakt(dt);
    const S = state.S;
    // Die Figur schaut, wohin sie geht, und wiegt beim Gehen.
    const p = figurOrt();
    const v = state.vor;
    if (v && (S.lage === "lauf" || S.lage === "rueck")) {
      const dx = S.x - v.x, dy = S.y - v.y;
      if (dx * dx + dy * dy > 4) {
        const ziel = Math.atan2(dy, dx);
        let d = ziel - state.blick;
        d -= TAU * Math.round(d / TAU);
        state.blick += d * Math.min(1, dt * 14);
        state.gang += dt * 11;
      }
    }
    state.ort = p;
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist die Runde aus, läuft die Uhr weiter, und die Aufzeichnung hält den
    // letzten Ort fest: So sieht man das Ende beim Zuschauen so lange wie
    // damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") {
      const S = state.S;
      S.ms += dt * 1000;
      gegner?.takt(state.punkte, { a: S.x, b: S.y, c: kern.lageC(S) });
      state.k = 1;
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
  // cx, cy: die Mitte des Zifferblatts (CSS-Pixel); s: CSS-Pixel je Einheit,
  // m: Bildpunkte je Einheit; band: Platz über dem Zifferblatt für die Uhr
  // (hochkant). Hoch und quer zeigen dieselbe Welt, nur grösser oder kleiner.
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, pw: 0, ph: 0, s: 0.4, m: 0.4, cx: 0, cy: 0, band: 0 };
  const X = (x) => (view.cx + x * view.s) * view.dpr;
  const Y = (y) => (view.cy - y * view.s) * view.dpr;
  // Ein Punkt des Bildes (CSS-Pixel der Leinwand) in der Welt.
  const weltVon = (px, py) => ({ x: (px - view.cx) / view.s, y: -(py - view.cy) / view.s });

  function buildPlatz() {
    const platz = shell.el("div", "dpg-platz");
    feld = shell.el("div", "dpg-feld");
    canvas = document.createElement("canvas");
    canvas.className = "dpg-canvas";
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
    const hoehe = cssH - frei;
    // Hochkant: über dem Zifferblatt ein Band für Schleife und Uhr.
    view.band = hoehe - cssW > 64 ? 46 : 0;
    const seite = Math.max(60, Math.min(cssW - 6, hoehe - view.band - 6));
    view.s = seite / (2 * WELT);
    view.m = view.s * dpr;
    view.cx = cssW / 2;
    view.cy = frei + view.band + (hoehe - view.band) / 2;
    if (view.band) view.cy = Math.min(view.cy, frei + view.band + seite / 2 + Math.max(0, (hoehe - view.band - seite) * 0.35));
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    bilder.clear();
    grund = null;
    promptSetzen();
  }

  // Wo die Figur im Bild ist: zwischen dem letzten und dem jetzigen Schritt.
  function figurOrt() {
    const S = state.S;
    const V = state.vor;
    if (!V || state.endet || V.lage !== S.lage && S.lage === "lauf") return { x: S.x, y: S.y };
    const k = state.k;
    return { x: V.x + (S.x - V.x) * k, y: V.y + (S.y - V.y) * k };
  }

  // Der Rücklauf: wie weit er ist (0 bis 1, sanft).
  function rueckAnteil() {
    const S = state.S;
    if (S.lage !== "rueck") return 0;
    const u = clamp((S.rueck - 1 + state.k) / K.RUECK, 0, 1);
    return u * u * (3 - 2 * u);
  }

  // Die Zeit der Schleife, die gerade im Bild ist (in Schritten, mit Bruch):
  // im Lauf die Spielzeit, im Rücklauf rückwärts bis null.
  function bildZeit() {
    const S = state.S;
    if (state.phase === "bereit") return 0;
    if (S.lage === "rueck") return state.rueckVon * (1 - rueckAnteil());
    if (S.lage === "aus") return S.lt;
    return Math.max(0, S.lt - 1 + state.k);
  }

  // Wo ein Echo zur Zeit tau ist – oder null, wenn es schon durch sein Tor ist.
  function echoOrt(E, tau) {
    if (tau > E.e) return null;
    const i = Math.floor(tau);
    const f = tau - i;
    if (i >= E.e) return { x: E.x[E.e], y: E.y[E.e], i };
    return { x: E.x[i] + (E.x[i + 1] - E.x[i]) * f, y: E.y[i] + (E.y[i + 1] - E.y[i]) * f, i };
  }

  // ---------------------------------------------------------------------------
  // Vorgemaltes: der Dachstuhl, das Zifferblatt, die Figuren, Schlüssel, Türen.
  // Auf dem iPhone rastert der Prozessor jede Fläche – was sich nicht ändert,
  // wird einmal gemalt und dann 1:1 aufgelegt.
  // ---------------------------------------------------------------------------
  const bilder = new Map();
  let grund = null;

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

  function zufallVon(saat) {
    let a = saat >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Ein Zahnrad aus Messing, halb im Dunkel.
  function zahnrad(k, x, y, r, zaehne, dreh, hell = 1) {
    k.save();
    k.translate(x, y);
    k.rotate(dreh);
    k.beginPath();
    const n = zaehne * 2;
    for (let i = 0; i <= n * 2; i += 1) {
      const w = (i / (n * 2)) * TAU;
      const zahn = Math.floor(i / 2) % 2 === 0;
      const rr = zahn ? r : r * 0.88;
      if (i === 0) k.moveTo(Math.cos(w) * rr, Math.sin(w) * rr); else k.lineTo(Math.cos(w) * rr, Math.sin(w) * rr);
    }
    k.closePath();
    const lg = k.createLinearGradient(-r, -r, r, r);
    lg.addColorStop(0, `rgba(${Math.round(150 * hell)}, ${Math.round(118 * hell)}, ${Math.round(62 * hell)}, 1)`);
    lg.addColorStop(0.5, `rgba(${Math.round(92 * hell)}, ${Math.round(70 * hell)}, ${Math.round(36 * hell)}, 1)`);
    lg.addColorStop(1, `rgba(${Math.round(46 * hell)}, ${Math.round(34 * hell)}, ${Math.round(18 * hell)}, 1)`);
    k.fillStyle = lg;
    k.fill();
    k.lineWidth = Math.max(1, r * 0.02);
    k.strokeStyle = "rgba(255, 220, 150, 0.12)";
    k.stroke();
    // Speichen: Aussparungen
    k.fillStyle = "rgba(8, 6, 6, 0.85)";
    const sp = zaehne > 20 ? 6 : 4;
    for (let i = 0; i < sp; i += 1) {
      const w0 = (i / sp) * TAU + 0.18, w1 = ((i + 1) / sp) * TAU - 0.18;
      k.beginPath();
      k.arc(0, 0, r * 0.72, w0, w1);
      k.arc(0, 0, r * 0.3, w1, w0, true);
      k.closePath();
      k.fill();
    }
    k.beginPath();
    k.arc(0, 0, r * 0.16, 0, TAU);
    k.fillStyle = `rgba(${Math.round(170 * hell)}, ${Math.round(138 * hell)}, ${Math.round(80 * hell)}, 1)`;
    k.fill();
    k.beginPath();
    k.arc(0, 0, r * 0.06, 0, TAU);
    k.fillStyle = "#120d08";
    k.fill();
    k.restore();
  }

  // Das ganze Bild ohne alles, was sich bewegt: Dachstuhl, Zahnräder,
  // Mondlicht, das Zifferblatt von hinten mit Ziffern und Achse.
  function grundMalen() {
    const { pw, ph } = view;
    return bild(`grund:${pw}x${ph}:${view.m.toFixed(4)}`, pw, ph, (k) => {
      const m = view.m;
      const cx = view.cx * view.dpr, cy = view.cy * view.dpr;
      const R = K.RA * m;
      const rnd = zufallVon(20261216);
      // Der Dachstuhl: dunkle Bretter, darüber Balken.
      k.fillStyle = "#0c0a10";
      k.fillRect(0, 0, pw, ph);
      const brett = Math.max(10, 46 * m);
      for (let y = (cy % brett) - brett; y < ph; y += brett) {
        const t = 14 + Math.round(rnd() * 8);
        k.fillStyle = `rgb(${t + 6}, ${t}, ${t - 2})`;
        k.fillRect(0, y, pw, brett - Math.max(1, m * 2));
        for (let x = rnd() * 300 * m; x < pw; x += (180 + rnd() * 260) * m) {
          k.fillStyle = "rgba(0, 0, 0, 0.35)";
          k.fillRect(x, y, Math.max(1, m * 2), brett);
        }
      }
      // Balken quer über die Ecken.
      k.save();
      k.translate(cx, cy);
      for (const w of [0.78, 2.36, 3.93, 5.5]) {
        k.save();
        k.rotate(w);
        const lg = k.createLinearGradient(0, -34 * m, 0, 34 * m);
        lg.addColorStop(0, "#1d1612");
        lg.addColorStop(0.5, "#2c221b");
        lg.addColorStop(1, "#130e0b");
        k.fillStyle = lg;
        k.fillRect(R * 0.9, -34 * m, Math.max(pw, ph), 68 * m);
        k.fillStyle = "rgba(0, 0, 0, 0.4)";
        k.fillRect(R * 0.9, 30 * m, Math.max(pw, ph), 6 * m);
        k.restore();
      }
      k.restore();
      // Zahnräder in den Ecken und hinter dem Rand.
      zahnrad(k, cx - R * 1.12, cy - R * 0.98, R * 0.5, 28, 0.2, 0.85);
      zahnrad(k, cx - R * 0.62, cy - R * 1.22, R * 0.24, 14, 0.5, 0.7);
      zahnrad(k, cx + R * 1.16, cy + R * 0.94, R * 0.56, 30, 0.1, 0.8);
      zahnrad(k, cx + R * 1.18, cy - R * 1.02, R * 0.3, 16, 0.3, 0.6);
      zahnrad(k, cx - R * 1.2, cy + R * 1.05, R * 0.34, 18, 0.7, 0.65);
      zahnrad(k, cx + R * 0.66, cy + R * 1.26, R * 0.2, 12, 0.9, 0.6);
      // Der Schein des Zifferblatts auf den Balken.
      const schein = k.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.9);
      schein.addColorStop(0, "rgba(90, 130, 200, 0.22)");
      schein.addColorStop(1, "rgba(90, 130, 200, 0)");
      k.fillStyle = schein;
      k.fillRect(0, 0, pw, ph);
      // Dunkle Ecken.
      const ecke = k.createRadialGradient(cx, cy, R * 1.1, cx, cy, Math.hypot(pw, ph) * 0.62);
      ecke.addColorStop(0, "rgba(0, 0, 0, 0)");
      ecke.addColorStop(1, "rgba(0, 0, 0, 0.6)");
      k.fillStyle = ecke;
      k.fillRect(0, 0, pw, ph);

      // Der Rand: ein Eisenring mit Nieten.
      k.beginPath();
      k.arc(cx, cy, R + 20 * m, 0, TAU);
      const rand = k.createRadialGradient(cx, cy, R, cx, cy, R + 20 * m);
      rand.addColorStop(0, "#2b2620");
      rand.addColorStop(0.45, "#6b5a3e");
      rand.addColorStop(1, "#1c1812");
      k.fillStyle = rand;
      k.fill();
      for (let i = 0; i < 72; i += 1) {
        const w = (i / 72) * TAU;
        k.beginPath();
        k.arc(cx + Math.cos(w) * (R + 10 * m), cy + Math.sin(w) * (R + 10 * m), Math.max(1, 2.6 * m), 0, TAU);
        k.fillStyle = "rgba(255, 224, 170, 0.35)";
        k.fill();
      }

      // Das Glas: Mondlicht von hinten, oben links am hellsten.
      k.save();
      k.beginPath();
      k.arc(cx, cy, R, 0, TAU);
      k.clip();
      const glas = k.createRadialGradient(cx - R * 0.32, cy - R * 0.38, R * 0.05, cx, cy, R * 1.05);
      glas.addColorStop(0, "#7d9dce");
      glas.addColorStop(0.35, "#3f5f96");
      glas.addColorStop(0.75, "#22396a");
      glas.addColorStop(1, "#142447");
      k.fillStyle = glas;
      k.fillRect(cx - R, cy - R, 2 * R, 2 * R);
      // Die Scheiben: jede ein wenig anders hell.
      const ringe = [0, 0.34, 0.67, 0.9, 1.01];
      for (let ri = 0; ri < ringe.length - 1; ri += 1) {
        const n = ri === 0 ? 1 : 12;
        for (let i = 0; i < n; i += 1) {
          const w0 = (i / n) * TAU - Math.PI / 2, w1 = ((i + 1) / n) * TAU - Math.PI / 2;
          k.beginPath();
          k.arc(cx, cy, R * ringe[ri + 1], w0, w1);
          if (ri > 0) k.arc(cx, cy, R * ringe[ri], w1, w0, true); else k.lineTo(cx, cy);
          k.closePath();
          const a = (rnd() - 0.45) * 0.09;
          k.fillStyle = a > 0 ? `rgba(220, 235, 255, ${a.toFixed(3)})` : `rgba(4, 10, 30, ${(-a).toFixed(3)})`;
          k.fill();
        }
      }
      // Schlieren im Glas.
      k.lineCap = "round";
      for (let i = 0; i < 26; i += 1) {
        const r0 = R * (0.15 + rnd() * 0.8), w0 = rnd() * TAU, lang = 0.1 + rnd() * 0.35;
        k.beginPath();
        k.arc(cx, cy, r0, w0, w0 + lang);
        k.strokeStyle = `rgba(210, 228, 255, ${(0.03 + rnd() * 0.05).toFixed(3)})`;
        k.lineWidth = Math.max(1, (2 + rnd() * 5) * m);
        k.stroke();
      }
      // Der Mond hinter dem Glas.
      const mond = k.createRadialGradient(cx - R * 0.45, cy - R * 0.5, 0, cx - R * 0.45, cy - R * 0.5, R * 0.55);
      mond.addColorStop(0, "rgba(235, 242, 255, 0.34)");
      mond.addColorStop(0.4, "rgba(200, 220, 255, 0.12)");
      mond.addColorStop(1, "rgba(200, 220, 255, 0)");
      k.fillStyle = mond;
      k.fillRect(cx - R, cy - R, 2 * R, 2 * R);
      // Das Gitter aus Eisen: Speichen und Ringe.
      k.strokeStyle = "rgba(8, 12, 28, 0.78)";
      k.lineWidth = Math.max(1.2, 7 * m);
      for (const rr of [0.34, 0.67, 0.9]) {
        k.beginPath();
        k.arc(cx, cy, R * rr, 0, TAU);
        k.stroke();
      }
      for (let i = 0; i < 12; i += 1) {
        const w = (i / 12) * TAU - Math.PI / 2;
        k.beginPath();
        k.moveTo(cx + Math.cos(w) * R * 0.34, cy + Math.sin(w) * R * 0.34);
        k.lineTo(cx + Math.cos(w) * R, cy + Math.sin(w) * R);
        k.stroke();
      }
      k.strokeStyle = "rgba(160, 190, 240, 0.14)";
      k.lineWidth = Math.max(0.8, 2 * m);
      for (const rr of [0.34, 0.67, 0.9]) {
        k.beginPath();
        k.arc(cx, cy, R * rr - 4 * m, 0, TAU);
        k.stroke();
      }
      // Die Minutenstriche – von hinten dunkel.
      for (let i = 0; i < 60; i += 1) {
        const w = (i / 60) * TAU - Math.PI / 2;
        const lang = i % 5 === 0 ? 0.075 : 0.035;
        k.beginPath();
        k.moveTo(cx + Math.cos(w) * R * (0.985 - lang), cy + Math.sin(w) * R * (0.985 - lang));
        k.lineTo(cx + Math.cos(w) * R * 0.985, cy + Math.sin(w) * R * 0.985);
        k.strokeStyle = "rgba(6, 10, 26, 0.7)";
        k.lineWidth = Math.max(1, (i % 5 === 0 ? 9 : 4) * m);
        k.stroke();
      }
      // Die Ziffern, von hinten gesehen: spiegelverkehrt, und die Drei links.
      const ZIFFERN = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
      k.font = `700 ${Math.round(62 * m)}px Georgia, "Times New Roman", serif`;
      k.textAlign = "center";
      k.textBaseline = "middle";
      for (let h = 0; h < 12; h += 1) {
        const w = -Math.PI / 2 - (h / 12) * TAU;
        const x = cx + Math.cos(w) * R * 0.785, y = cy + Math.sin(w) * R * 0.785;
        k.save();
        k.translate(x, y);
        k.rotate(w + Math.PI / 2);
        k.scale(-1, 1);
        k.fillStyle = "rgba(200, 220, 255, 0.1)";
        k.fillText(ZIFFERN[h], 0, 3 * m);
        k.fillStyle = "rgba(6, 10, 28, 0.62)";
        k.fillText(ZIFFERN[h], 0, 0);
        k.restore();
      }
      // Ein dunkler Saum am Rand.
      const saum = k.createRadialGradient(cx, cy, R * 0.82, cx, cy, R);
      saum.addColorStop(0, "rgba(4, 8, 24, 0)");
      saum.addColorStop(1, "rgba(4, 8, 24, 0.5)");
      k.fillStyle = saum;
      k.fillRect(cx - R, cy - R, 2 * R, 2 * R);
      k.restore();

      // Die Achse in der Mitte: Messing.
      const N = K.NABE * m;
      k.beginPath();
      k.arc(cx + 6 * m, cy + 8 * m, N, 0, TAU);
      k.fillStyle = "rgba(0, 0, 0, 0.45)";
      k.fill();
      const nabe = k.createRadialGradient(cx - N * 0.35, cy - N * 0.4, N * 0.1, cx, cy, N);
      nabe.addColorStop(0, "#f1d28c");
      nabe.addColorStop(0.45, "#a57d3c");
      nabe.addColorStop(1, "#3d2c14");
      k.beginPath();
      k.arc(cx, cy, N, 0, TAU);
      k.fillStyle = nabe;
      k.fill();
      k.lineWidth = Math.max(1, 3 * m);
      k.strokeStyle = "rgba(30, 20, 8, 0.8)";
      for (const rr of [0.72, 0.42]) {
        k.beginPath();
        k.arc(cx, cy, N * rr, 0, TAU);
        k.stroke();
      }
      k.beginPath();
      k.arc(cx, cy, N * 0.2, 0, TAU);
      k.fillStyle = "#2a1d0c";
      k.fill();
    });
  }

  // Ein weiches Licht (vorgemalt), r in Bildpunkten.
  function licht(farbe, r) {
    const rr = Math.max(4, Math.round(r));
    return bild(`licht:${farbe}:${rr}`, rr * 2, rr * 2, (k) => {
      const lg = k.createRadialGradient(rr, rr, 0, rr, rr, rr);
      lg.addColorStop(0, `rgba(${farbe}, 0.9)`);
      lg.addColorStop(0.35, `rgba(${farbe}, 0.35)`);
      lg.addColorStop(1, `rgba(${farbe}, 0)`);
      k.fillStyle = lg;
      k.fillRect(0, 0, rr * 2, rr * 2);
    });
  }

  // Die Figur von oben, Blick nach rechts (+x): Mantel, Schal, Hut, Laterne.
  // Das Echo ist dieselbe Figur, aber kalt und durchscheinend.
  const FARBE = {
    ich: { mantel: "#d8843a", hell: "#f6b35e", dunkel: "#7a3d16", hut: "#2a1e18", hutHell: "#4d3a2e", schal: "#2fb6a6", rand: "rgba(30, 12, 4, 0.85)" },
    echo: { mantel: "#cfc6ff", hell: "#f5f2ff", dunkel: "#7c6fc4", hut: "#5b4f9c", hutHell: "#8a7fd0", schal: "#a99cf0", rand: "rgba(30, 20, 80, 0.9)" },
  };
  function figurBild(art) {
    const R = K.RF * view.m;
    const gr = Math.ceil(R * 2.8);
    return bild(`figur:${art}:${gr}`, gr, gr, (k, w, h) => {
      const F = FARBE[art];
      k.translate(w / 2, h / 2);
      k.lineWidth = Math.max(1, R * 0.09);
      // Schal, der hinten weht.
      k.beginPath();
      k.moveTo(-R * 0.25, R * 0.18);
      k.quadraticCurveTo(-R * 0.85, R * 0.32, -R * 1.18, R * 0.05);
      k.quadraticCurveTo(-R * 0.85, R * 0.12, -R * 0.3, R * 0.02);
      k.closePath();
      k.fillStyle = F.schal;
      k.fill();
      k.strokeStyle = F.rand;
      k.stroke();
      // Arme.
      for (const s of [-1, 1]) {
        k.beginPath();
        k.ellipse(R * 0.12, s * R * 0.74, R * 0.36, R * 0.2, 0, 0, TAU);
        k.fillStyle = F.dunkel;
        k.fill();
        k.stroke();
      }
      // Der Mantel (Schultern).
      k.beginPath();
      k.ellipse(-R * 0.08, 0, R * 0.62, R * 0.86, 0, 0, TAU);
      const lg = k.createLinearGradient(-R * 0.7, -R * 0.8, R * 0.6, R * 0.8);
      lg.addColorStop(0, F.hell);
      lg.addColorStop(0.55, F.mantel);
      lg.addColorStop(1, F.dunkel);
      k.fillStyle = lg;
      k.fill();
      k.strokeStyle = F.rand;
      k.stroke();
      // Der Kragen mit Schal.
      k.beginPath();
      k.ellipse(R * 0.04, 0, R * 0.3, R * 0.5, 0, 0, TAU);
      k.fillStyle = F.schal;
      k.fill();
      // Der Hut: Krempe und Kopf.
      k.beginPath();
      k.ellipse(R * 0.18, 0, R * 0.52, R * 0.5, 0, 0, TAU);
      k.fillStyle = F.hut;
      k.fill();
      k.stroke();
      k.beginPath();
      k.arc(R * 0.16, 0, R * 0.32, 0, TAU);
      const hg = k.createRadialGradient(R * 0.06, -R * 0.12, R * 0.02, R * 0.16, 0, R * 0.34);
      hg.addColorStop(0, F.hutHell);
      hg.addColorStop(1, F.hut);
      k.fillStyle = hg;
      k.fill();
      // Ein Hutband.
      k.beginPath();
      k.arc(R * 0.16, 0, R * 0.34, -1.2, 1.2);
      k.strokeStyle = art === "ich" ? "#b0442a" : "#9d8fe8";
      k.lineWidth = Math.max(1, R * 0.07);
      k.stroke();
      if (art === "ich") {
        // Die Laterne vorne rechts.
        k.beginPath();
        k.arc(R * 0.62, R * 0.72, R * 0.2, 0, TAU);
        k.fillStyle = "#ffe8a6";
        k.fill();
        k.lineWidth = Math.max(1, R * 0.06);
        k.strokeStyle = "#5a3a12";
        k.stroke();
        k.beginPath();
        k.arc(R * 0.62, R * 0.72, R * 0.09, 0, TAU);
        k.fillStyle = "#ffffff";
        k.fill();
      }
    });
  }

  // Der Schatten unter einer Figur (dreht nicht mit).
  function schattenBild() {
    const R = K.RF * view.m;
    const gr = Math.ceil(R * 2.4);
    return bild(`schatten:${gr}`, gr, gr, (k, w, h) => {
      const lg = k.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, R * 1.1);
      lg.addColorStop(0, "rgba(2, 4, 14, 0.45)");
      lg.addColorStop(1, "rgba(2, 4, 14, 0)");
      k.fillStyle = lg;
      k.fillRect(0, 0, w, h);
    });
  }

  // Der Schlüssel aus Messing: Reide, Halm, Bart.
  function schluesselBild() {
    const R = K.RF * view.m;
    const w0 = Math.ceil(R * 2.6), h0 = Math.ceil(R * 1.4);
    return bild(`schluessel:${w0}`, w0, h0, (k, w, h) => {
      k.translate(w / 2, h / 2);
      const lg = k.createLinearGradient(0, -R * 0.5, 0, R * 0.5);
      lg.addColorStop(0, "#fff0b0");
      lg.addColorStop(0.45, "#e9b244");
      lg.addColorStop(1, "#8a5a14");
      k.fillStyle = lg;
      k.strokeStyle = "rgba(60, 34, 4, 0.9)";
      k.lineWidth = Math.max(1, R * 0.07);
      // Reide (Ring) links.
      k.beginPath();
      k.arc(-R * 0.78, 0, R * 0.42, 0, TAU);
      k.arc(-R * 0.78, 0, R * 0.18, 0, TAU, true);
      k.fill("evenodd");
      k.stroke();
      // Halm.
      k.beginPath();
      k.rect(-R * 0.38, -R * 0.1, R * 1.5, R * 0.2);
      k.fill();
      k.stroke();
      // Bart.
      k.beginPath();
      k.moveTo(R * 0.7, R * 0.08);
      k.lineTo(R * 0.7, R * 0.46);
      k.lineTo(R * 0.86, R * 0.46);
      k.lineTo(R * 0.86, R * 0.26);
      k.lineTo(R * 0.98, R * 0.26);
      k.lineTo(R * 0.98, R * 0.4);
      k.lineTo(R * 1.12, R * 0.4);
      k.lineTo(R * 1.12, R * 0.08);
      k.closePath();
      k.fill();
      k.stroke();
    });
  }

  // Eine Tür im Rand, nach aussen (+x) offen. art: zu (Tor ohne Schlüssel),
  // offen (Tor mit Schlüssel), start (hier kam man herein), alt (schon benutzt).
  function tuerBild(art) {
    const R = K.RF * view.m;
    const w0 = Math.ceil(R * 2.2), h0 = Math.ceil(R * 3.2);
    return bild(`tuer:${art}:${w0}`, w0, h0, (k, w, h) => {
      k.translate(w * 0.42, h / 2);
      const tief = R * 0.9, breit = R * 1.32;
      k.beginPath();
      k.moveTo(-tief, -breit);
      k.lineTo(R * 0.3, -breit);
      k.arc(R * 0.3, 0, breit, -Math.PI / 2, Math.PI / 2);
      k.lineTo(-tief, breit);
      k.closePath();
      if (art === "offen") {
        const lg = k.createLinearGradient(-tief, 0, R * 1.6, 0);
        lg.addColorStop(0, "#fff4c8");
        lg.addColorStop(0.5, "#ffc44e");
        lg.addColorStop(1, "#d97a10");
        k.fillStyle = lg;
      } else if (art === "zu") k.fillStyle = "#1b1208";
      else if (art === "start") k.fillStyle = "#0e2236";
      else k.fillStyle = "#07080f";
      k.fill();
      k.lineWidth = Math.max(1.5, R * 0.16);
      k.strokeStyle = art === "offen" ? "#fff0b8" : art === "zu" ? "#d99a3a" : art === "start" ? "#7cc6f0" : "#3d3656";
      k.stroke();
      if (art === "zu") {
        // Ein Vorhängeschloss.
        k.lineWidth = Math.max(1, R * 0.1);
        k.strokeStyle = "#e9b244";
        k.beginPath();
        k.arc(R * 0.05, 0, R * 0.26, Math.PI * 0.5, Math.PI * 1.5, false);
        k.stroke();
        k.fillStyle = "#e9b244";
        k.fillRect(-R * 0.45, -R * 0.36, R * 0.42, R * 0.72);
        k.fillStyle = "#3a2508";
        k.fillRect(-R * 0.28, -R * 0.06, R * 0.12, R * 0.12);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  function sprite(b, x, y, w = 0, alpha = 1) {
    if (alpha <= 0) return;
    g.globalAlpha = alpha;
    if (w) {
      const c = Math.cos(w), s = Math.sin(w);
      g.setTransform(c, s, -s, c, x, y);
      g.drawImage(b, -b.width / 2, -b.height / 2);
      g.setTransform(1, 0, 0, 1, 0, 0);
    } else g.drawImage(b, Math.round(x - b.width / 2), Math.round(y - b.height / 2));
    g.globalAlpha = 1;
  }

  function lichtAuf(farbe, x, y, r, alpha) {
    if (alpha <= 0) return;
    const b = licht(farbe, r);
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = alpha;
    g.drawImage(b, x - b.width / 2, y - b.height / 2);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  // Der Schatten eines Zeigers auf dem Glas: von der Achse bis lang, w im Bild.
  function zeiger_(w, lang, breit, farbe) {
    const m = view.m, cx = X(0), cy = Y(0);
    const c = Math.cos(w), s = Math.sin(w);
    const L = lang * m, B = breit * m;
    g.beginPath();
    g.moveTo(cx - c * L * 0.18 - s * B * 0.9, cy - s * L * 0.18 + c * B * 0.9);
    g.lineTo(cx + c * L * 0.8 - s * B * 0.7, cy + s * L * 0.8 + c * B * 0.7);
    g.lineTo(cx + c * L, cy + s * L);
    g.lineTo(cx + c * L * 0.8 + s * B * 0.7, cy + s * L * 0.8 - c * B * 0.7);
    g.lineTo(cx - c * L * 0.18 + s * B * 0.9, cy - s * L * 0.18 - c * B * 0.9);
    g.closePath();
    g.fillStyle = farbe;
    g.fill();
  }

  // Der Winkel des grossen Zeigers (im Bild): oben bei null, von hinten
  // gesehen läuft er gegen den Uhrzeigersinn; beim Rücklauf zurück.
  function zeigerWinkel() {
    const S = state.S;
    const L = kern.schleife(S.W, S.n);
    if (S.lage === "rueck") return -Math.PI / 2 - (state.rueckVon / L.schritte) * (1 - rueckAnteil()) * TAU;
    return -Math.PI / 2 - clamp(bildZeit() / L.schritte, 0, 1) * TAU;
  }

  function zeichneUhr() {
    const S = state.S;
    const L = kern.schleife(S.W, S.n);
    const m = view.m, cx = X(0), cy = Y(0);
    const w = zeigerWinkel();
    // Der kleine Zeiger zeigt auf die Schleife, der grosse auf die Zeit.
    zeiger_(-Math.PI / 2 - (((S.n - 1) % 12 + 1) / 12) * TAU, K.RA * 0.52, 26, "rgba(3, 6, 18, 0.36)");
    zeiger_(w, K.RA * 0.86, 18, "rgba(3, 6, 18, 0.42)");
    // Der Ring um das Zifferblatt: die Zeit, die bleibt.
    const r = (K.RA + 10) * m;
    g.lineCap = "butt";
    g.beginPath();
    g.arc(cx, cy, r, 0, TAU);
    g.strokeStyle = "rgba(0, 0, 0, 0.45)";
    g.lineWidth = 12 * m;
    g.stroke();
    const restMs = (L.schritte - bildZeit()) * K.TAKT_MS;
    let farbe = "255, 199, 90";
    if (S.lage === "rueck") farbe = "130, 220, 255";
    else if (restMs < 1500 && state.phase !== "bereit") farbe = "255, 96, 74";
    const ende = -Math.PI / 2 - TAU;
    if (w > ende + 1e-3) {
      g.beginPath();
      g.arc(cx, cy, r, w, ende, true);
      g.strokeStyle = `rgba(${farbe}, 0.28)`;
      g.lineWidth = 20 * m;
      g.stroke();
      g.beginPath();
      g.arc(cx, cy, r, w, ende, true);
      g.strokeStyle = `rgb(${farbe})`;
      g.lineWidth = 8 * m;
      g.stroke();
    }
  }

  // Die Türen: alle schon benutzten dunkel, die Tür dieser Schleife kühl,
  // das Tor golden – verschlossen, bis man den Schlüssel hat.
  function zeichneTueren() {
    const S = state.S;
    const L = kern.schleife(S.W, S.n);
    const m = view.m;
    const benutzt = new Set(S.echos.map((E) => E.g));
    benutzt.add(K.START);
    const tuer = (j, art, alpha = 1) => {
      const T = kern.TUER[j];
      const rr = (K.RA + 6) / K.RAND;
      sprite(tuerBild(art), X(T.x * rr), Y(T.y * rr), -T.w, alpha);
    };
    for (const j of benutzt) if (j !== L.s && j !== L.g) tuer(j, "alt", 0.9);
    tuer(L.s, "start");
    const offen = S.schluessel || (S.lage === "rueck");
    const T = kern.TUER[L.g];
    const puls = 0.5 + 0.5 * Math.sin(state.zeit * 6);
    const rr = (K.RA - 20) / K.RAND;
    if (offen) lichtAuf("255, 190, 80", X(T.x * rr), Y(T.y * rr), 150 * m, 0.55 + puls * 0.25);
    else lichtAuf("255, 170, 70", X(T.x * rr), Y(T.y * rr), 90 * m, 0.22 + puls * 0.08);
    tuer(L.g, offen ? "offen" : "zu");
  }

  function zeichneSchluessel() {
    const S = state.S;
    if (S.lage !== "lauf" || S.schluessel) return;
    const L = kern.schleife(S.W, S.n);
    const m = view.m;
    const x = X(L.kx), y = Y(L.ky);
    const schwebe = Math.sin(state.zeit * 3.2) * 3 * m;
    lichtAuf("255, 205, 90", x, y, 70 * m, 0.5 + 0.15 * Math.sin(state.zeit * 4));
    sprite(schluesselBild(), x, y + schwebe, Math.sin(state.zeit * 1.3) * 0.5 - 0.4);
  }

  // Die Echos: ihr Weg der letzten halben Sekunde als feine Spur, wohin sie
  // gleich gehen als Punkte, die Figur durchscheinend mit ihrer Nummer.
  function zeichneEchos() {
    const S = state.S;
    if (!S.echos.length) return;
    const m = view.m;
    const tau = bildZeit();
    const rueck = S.lage === "rueck";
    const spur = rueck ? 40 : 15;
    const orte = [];
    g.lineCap = "round";
    g.lineJoin = "round";
    for (const E of S.echos) {
      const o = echoOrt(E, tau);
      if (!o) continue;
      orte.push({ E, o });
      // Die Spur.
      const i0 = Math.max(0, Math.floor(tau) - spur);
      g.beginPath();
      g.moveTo(X(E.x[i0]), Y(E.y[i0]));
      for (let i = i0 + 1; i <= Math.min(E.e, Math.floor(tau)); i += 1) g.lineTo(X(E.x[i]), Y(E.y[i]));
      g.lineTo(X(o.x), Y(o.y));
      g.strokeStyle = rueck ? "rgba(150, 225, 255, 0.45)" : "rgba(205, 195, 255, 0.32)";
      g.lineWidth = Math.max(1, 5 * m);
      g.stroke();
      // Wohin es gleich geht: drei Punkte (0,15 s, 0,3 s, 0,45 s voraus).
      if (!rueck && state.phase !== "bereit") {
        for (let j = 1; j <= 3; j += 1) {
          const ii = Math.floor(tau) + j * 5;
          if (ii > E.e) break;
          g.beginPath();
          g.arc(X(E.x[ii]), Y(E.y[ii]), Math.max(1, (6 - j) * m), 0, TAU);
          g.fillStyle = `rgba(225, 215, 255, ${(0.5 - j * 0.12).toFixed(2)})`;
          g.fill();
        }
      }
    }
    const schatten = schattenBild();
    const bildE = figurBild("echo");
    for (const { E, o } of orte) sprite(schatten, X(o.x) + 5 * m, Y(o.y) - 7 * m, 0, 0.6);
    for (const { E, o } of orte) {
      // Blickrichtung aus dem Weg.
      const a = Math.max(0, o.i - 2), b = Math.min(E.e, o.i + 3);
      const dx = E.x[b] - E.x[a], dy = E.y[b] - E.y[a];
      const w = dx * dx + dy * dy > 9 ? Math.atan2(dy, dx) : (E.blick ?? Math.PI / 2);
      E.blick = w;
      // Kurz vor dem Tor verblasst es, im Rücklauf leuchtet es kalt.
      const weg = E.e - tau;
      const alpha = (weg < 3 ? clamp(weg / 3, 0, 1) * 0.5 + 0.2 : 0.78) * (rueck ? 0.9 : 1);
      sprite(bildE, X(o.x), Y(o.y), -w, alpha);
    }
    // Die Nummern.
    const px = Math.max(9, Math.round(15 * m));
    g.font = `800 ${px}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const { E, o } of orte) {
      const x = X(o.x) + 20 * m, y = Y(o.y) - 22 * m;
      g.beginPath();
      g.arc(x, y, px * 0.68, 0, TAU);
      g.fillStyle = "rgba(24, 16, 64, 0.78)";
      g.fill();
      g.fillStyle = "#e9e3ff";
      g.fillText(String(E.n), x, y + px * 0.04);
    }
  }

  function zeichneFigur() {
    const S = state.S;
    const m = view.m;
    const p = state.ort || { x: S.x, y: S.y };
    const x = X(p.x), y = Y(p.y);
    let alpha = 1;
    if (state.endet && state.grund === "zeit") alpha = clamp(1 - (state.zeit - state.endet) * 0.6, 0.25, 1);
    if (state.endet && state.grund === "echo") alpha = 0.6 + 0.4 * Math.abs(Math.sin((state.zeit - state.endet) * 14));
    lichtAuf("255, 196, 120", x + 14 * m, y - 18 * m, 120 * m, 0.42 * alpha);
    sprite(schattenBild(), x + 5 * m, y + 7 * m, 0, 0.7 * alpha);
    const wiegen = Math.sin(state.gang) * 0.12;
    sprite(figurBild("ich"), x, y, -(state.blick + wiegen), alpha);
    // Mit Schlüssel: er schwebt über dem Kopf.
    if (S.schluessel && S.lage === "lauf") {
      sprite(schluesselBild(), x, y - 34 * m + Math.sin(state.zeit * 5) * 2 * m, -0.5, 0.95);
    }
  }

  // Wohin die Maus die Figur zieht – ein feiner Ring. Wo der Finger liegt:
  // ein leiser Ring, und gilt eine Richtung, ein Pfeil dorthin.
  function zeichneZiel() {
    const S = state.S;
    if (state.phase !== "spiel" || state.endet || state.autopilot || S.lage !== "lauf") return;
    const m = view.m;
    if (zeiger.maus) {
      const w = weltVon(zeiger.x, zeiger.y);
      const p = kern.grenze(Math.round(w.x), Math.round(w.y));
      if (Math.hypot(p.x - S.x, p.y - S.y) < 30) return;
      g.beginPath();
      g.arc(X(p.x), Y(p.y), 14 * m, 0, TAU);
      g.strokeStyle = "rgba(255, 220, 160, 0.45)";
      g.lineWidth = Math.max(1, 3 * m);
      g.stroke();
      return;
    }
    if (!zeiger.da) return;
    const d = view.dpr;
    const x = zeiger.x * d, y = zeiger.y * d;
    g.save();
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    g.arc(x, y, 26 * d, 0, TAU);
    g.fillStyle = "rgba(8, 6, 14, 0.22)";
    g.fill();
    g.strokeStyle = "rgba(255, 228, 180, 0.4)";
    g.lineWidth = 1.5 * d;
    g.stroke();
    const r = zeiger.richtung;
    if (r) {
      const ux = r.x, uy = -r.y;
      const sx = x + ux * 40 * d, sy = y + uy * 40 * d;
      g.strokeStyle = "rgba(255, 236, 200, 0.8)";
      g.lineWidth = 3 * d;
      g.beginPath();
      g.moveTo(x + ux * 12 * d, y + uy * 12 * d);
      g.lineTo(sx, sy);
      g.moveTo(sx - (ux * 9 + uy * 7) * d, sy - (uy * 9 - ux * 7) * d);
      g.lineTo(sx, sy);
      g.lineTo(sx - (ux * 9 - uy * 7) * d, sy - (uy * 9 + ux * 7) * d);
      g.stroke();
    }
    g.restore();
  }

  // Für Neue: eine gestrichelte Linie zum Schlüssel, dann zum Tor.
  function zeichneHilfe() {
    const S = state.S;
    if (!state.neuling || S.n > 2 || S.lage !== "lauf" || state.endet || state.phase === "zuschauen") return;
    const L = kern.schleife(S.W, S.n);
    const T = kern.TUER[L.g];
    const z = S.schluessel ? T : { x: L.kx, y: L.ky };
    const p = state.ort || S;
    const m = view.m;
    g.setLineDash([10 * m, 12 * m]);
    g.lineDashOffset = -state.zeit * 40 * m;
    g.beginPath();
    g.moveTo(X(p.x), Y(p.y));
    g.lineTo(X(z.x), Y(z.y));
    g.strokeStyle = "rgba(255, 224, 150, 0.45)";
    g.lineWidth = Math.max(1, 4 * m);
    g.stroke();
    g.setLineDash([]);
  }

  function zeichneTeile() {
    const m = view.m;
    g.globalCompositeOperation = "lighter";
    for (const p of state.teile) {
      const a = 1 - p.t / p.leben;
      g.globalAlpha = a;
      g.fillStyle = p.farbe;
      const r = Math.max(1, p.r * m);
      g.fillRect(X(p.x) - r / 2, Y(p.y) - r / 2, r, r);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    for (const W of state.wellen) {
      const k = W.t / W.dauer;
      g.beginPath();
      g.arc(X(W.x), Y(W.y), Math.max(1, (20 + (W.r1 - 20) * (1 - (1 - k) * (1 - k))) * m), 0, TAU);
      g.strokeStyle = `rgba(${W.farbe}, ${(0.7 * (1 - k)).toFixed(3)})`;
      g.lineWidth = Math.max(1, W.breit * m * (1 - k * 0.5));
      g.stroke();
    }
    const d = view.dpr;
    g.font = `800 ${Math.round(22 * d)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const z of state.zettel) {
      const k = z.t / 1.3;
      const x = X(z.x * 0.82), y = Y(z.y * 0.82) - k * 40 * d;
      g.globalAlpha = clamp(1.6 - k * 1.6, 0, 1);
      g.lineWidth = 4 * d;
      g.strokeStyle = "rgba(30, 16, 4, 0.8)";
      g.strokeText(z.text, x, y);
      g.fillStyle = "#ffd56b";
      g.fillText(z.text, x, y);
    }
    g.globalAlpha = 1;
  }

  // Oben: die Schleife und wie viel Zeit bleibt. Vor dem Start steht dort
  // der Satz mit der Regel – dann noch nichts.
  function zeichneAnzeige() {
    if (state.phase === "bereit") return;
    const S = state.S;
    const L = kern.schleife(S.W, S.n);
    const d = view.dpr;
    const y = (view.frei + (view.band ? view.band / 2 + 4 : 24)) * d;
    const rand = 14 * d;
    const restMs = Math.max(0, (L.schritte - bildZeit()) * K.TAKT_MS);
    const knapp = restMs < 1500 && S.lage === "lauf" && state.phase !== "bereit";
    g.textBaseline = "middle";
    const schrift = (px, gewicht = 800) => `${gewicht} ${Math.round(px * d)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    const text = (t, x, yy, farbe, ausr) => {
      g.textAlign = ausr;
      g.fillStyle = "rgba(0, 0, 0, 0.55)";
      g.fillText(t, x + 1.5 * d, yy + 1.5 * d);
      g.fillStyle = farbe;
      g.fillText(t, x, yy);
    };
    g.font = schrift(19);
    text(`Schleife ${S.n}`, rand, y - 6 * d, "#f3e6c8", "left");
    g.font = schrift(12, 600);
    const n = S.echos.length;
    text(n ? `${n} ${n === 1 ? "früheres Ich" : "frühere Ichs"}` : "noch allein", rand, y + 13 * d, "rgba(225, 215, 255, 0.85)", "left");
    g.font = schrift(26);
    const sek = S.lage === "rueck" ? "↺" : `${(Math.floor(restMs / 100) / 10).toFixed(1).replace(".", ",")} s`;
    text(sek, view.pw - rand, y, knapp ? "#ff7a62" : S.lage === "rueck" ? "#9fe4ff" : "#ffd27a", "right");
  }

  // Die Gegner (Platz 1, Bestmarke, im Live-Modus die anderen): nur ein
  // kleines Licht mit Namen, wo ihre Figur ging – keine Figur, damit sie
  // niemand für ein Echo hält.
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const m = view.m;
    // Wem gerade zugeschaut wird, der ist die Figur selbst – kein Geist.
    const sichtbar = orte.filter((o) => !o.ziel);
    sichtbar.forEach((o) => {
      if (o.ziel) return;
      g.beginPath();
      g.arc(X(o.a), Y(o.b), Math.max(2, 9 * m), 0, TAU);
      g.fillStyle = "rgba(255, 255, 255, 0.28)";
      g.fill();
      g.lineWidth = Math.max(1, 2.5 * m);
      g.strokeStyle = o.farbe || "rgba(255, 255, 255, 0.6)";
      g.stroke();
    });
    const dpr = view.dpr;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    window.LernappGeist.namen(g, sichtbar.map((o) => ({ ...o, sx: X(o.a) / dpr, sy: Y(o.b + 30) / dpr })), { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.drawImage(grundMalen(), 0, 0);
    zeichneUhr();
    zeichneTueren();
    zeichneSchluessel();
    zeichneHilfe();
    zeichneEchos();
    zeichneGeister();
    zeichneFigur();
    zeichneZiel();
    zeichneTeile();
    if (state.blitz > 0) {
      const p = state.ort || state.S;
      lichtAuf("210, 190, 255", X(p.x), Y(p.y), 260 * view.m, state.blitz * 0.8);
    }
    zeichneAnzeige();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Welt: Der Zufall hält die
  // Saat (geist.js, zuschauer), startRun baut damit dieselben Türen und
  // Schlüssel, und die Figur geht Schritt für Schritt aus der Aufzeichnung
  // – die Echos sind ihre eigenen Wege von damals.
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
    while (S.lage !== "aus" && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      const ms = S.ms + K.TAKT_MS;
      const o = lauf.ort(ms);
      if (!o) break;
      merkeVor(S);
      kern.nachspielen(S, { a: o.a, b: o.b, c: o.c, p: lauf.wert(ms) });
      nachSchritt(S);
      n += 1;
    }
    state.k = S.lage === "aus" ? 1 : clamp((t - S.ms) / K.TAKT_MS, 0, 1);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt: mit dem ersten Tipp, Klick oder Pfeil – oder im
  // Live-Modus zum gemeinsamen Start (game-shell.js, live.los). Die erste
  // Probe der Aufzeichnung ist die Figur an der ersten Tür.
  function losGehts() {
    if (state.phase !== "bereit") return;
    const S = state.S;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    gegner?.takt(0, { a: S.x, b: S.y, c: kern.lageC(S) });
    gegner?.los();
    kulisseAn();
    ton("doppelgaenger.los", { laut: 0.45 }, 0);
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.wer = 0;
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.rest = 0;
    state.k = 1;
    state.vor = null;
    state.ort = null;
    state.blick = Math.PI / 2;
    state.gang = 0;
    state.rueckVon = 0;
    state.sek = -1;
    state.teile = [];
    state.wellen = [];
    state.zettel = [];
    state.blitz = 0;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    zeiger.da = false;
    zeiger.richtung = null;
    tasten.clear();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt dpg-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();
    promptSetzen();
    nebenbei(0);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem Start: die ganze Regel.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const wie = state.beruehrung
      ? "Wisch irgendwo mit dem Finger – die Figur läuft in diese Richtung, bis du loslässt"
      : "Die Figur läuft zur Maus (oder mit den Pfeiltasten)";
    const text = `${wie}: Hol den Schlüssel und geh durchs Tor, bevor die Uhr abläuft. Dann läuft die Zeit zurück – und jedes frühere Ich geht seinen Weg noch einmal. Begegne keinem.`;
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

  function grundText() {
    if (state.grund === "echo") return `Deinem ${state.wer}. Ich begegnet`;
    if (state.grund === "zeit") return "Die Zeit ist abgelaufen";
    return "";
  }

  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    zeiger.da = false;
    zeiger.richtung = null;
    tasten.clear();
    const S = state.S;
    const punkte = S.punkte;
    state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Die schnellste Schleife – neutrale Statistik.
    const schnell = S.echos.length ? Math.min(...S.echos.map((E) => E.t)) * K.TAKT_MS / 1000 : 0;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${S.geschafft} ${S.geschafft === 1 ? "Schleife" : "Schleifen"} × 10`, punkte: S.geschafft * 10 },
        { was: "Restzeit (volle Sekunden)", punkte: S.bonus },
      ],
      detail: [
        grundText(),
        schnell ? `schnellste Schleife ${schnell.toFixed(1).replace(".", ",")} s` : "",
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
    title: "Doppelgänger",
    area: "geschwindigkeit",
    accent: "#E8A94E",
    accentDark: "#9a6420",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "doppelganger", fassung: "d1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "doppelganger", host, art: "tempo", fassung: "d1", zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Die Maus: Wo sie im Bild ist, läuft die Figur hin. Der Finger (und der
  // Stift) wie beim Zeitlupen-Ninja: Er liegt irgendwo, ein Wisch gibt die
  // Richtung, und sie gilt, solange er liegt – auch still –, bis ein neuer
  // Wisch sie ändert. Loslassen hält die Figur an.
  function zeigerSetzen(event) {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    zeiger.x = event.clientX - r.left;
    zeiger.y = event.clientY - r.top;
    zeiger.art = event.pointerType || "touch";
  }
  // Ist der Finger seit dem Anker ZUG_SCHRITT weit gezogen, gilt genau diese
  // Richtung, und der Anker rückt nach – die nächste misst ab hier.
  function fingerZieht(event) {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    zeiger.x = event.clientX - r.left;
    zeiger.y = event.clientY - r.top;
    const dx = zeiger.x - zeiger.ankerX;
    const dy = zeiger.ankerY - zeiger.y;
    const l = Math.hypot(dx, dy);
    if (l < ZUG_SCHRITT) return;
    zeiger.richtung = { x: dx / l, y: dy / l };
    zeiger.ankerX = zeiger.x;
    zeiger.ankerY = zeiger.y;
  }
  function fingerLos() {
    zeiger.da = false;
    zeiger.id = null;
    zeiger.richtung = null;
  }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    zeigerSetzen(event);
    if (zeiger.art === "mouse") {
      zeiger.maus = true;
    } else {
      zeiger.maus = false;
      zeiger.ankerX = zeiger.x;
      zeiger.ankerY = zeiger.y;
      zeiger.richtung = null;
    }
    zeiger.da = true;
    zeiger.id = event.pointerId;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  host.addEventListener("pointermove", (event) => {
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (event.pointerType !== "mouse") return;
    zeigerSetzen(event);
    if (state.phase === "spiel") zeiger.maus = true;
  });
  // Der Finger darf beim Wischen aus dem Bild gleiten: gelesen wird überall.
  window.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse" || event.pointerId !== zeiger.id || !zeiger.da) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    fingerZieht(event);
  });
  const fingerWeg = (event) => {
    if (event.pointerType !== "mouse" && event.pointerId === zeiger.id) fingerLos();
  };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  host.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") zeiger.maus = false; });
  window.addEventListener("blur", () => { fingerLos(); tasten.clear(); });

  const TASTEN = {
    ArrowLeft: "l", ArrowRight: "r", ArrowUp: "o", ArrowDown: "u",
    a: "l", d: "r", w: "o", s: "u", A: "l", D: "r", W: "o", S: "u",
  };
  document.addEventListener("keydown", (event) => {
    const t = TASTEN[event.key];
    if (!t) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    tasten.add(t);
    zeiger.maus = false;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  document.addEventListener("keyup", (event) => {
    const t = TASTEN[event.key];
    if (t) tasten.delete(t);
  });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Welt als Text: die ersten n Schleifen – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const W = state.S.W;
    const zeilen = [];
    for (let i = 1; i <= n; i += 1) {
      const L = kern.schleife(W, i);
      zeilen.push(`${i} ${L.s}>${L.g} K${L.kx},${L.ky} ${L.L}`);
    }
    return zeilen.join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappDoppelgaenger = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot,
    // Wo ein Punkt der Welt gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({ x: X(x) / view.dpr, y: Y(y) / view.dpr }),
    // Der eingebaute Pilot spielt (true, oder { sicht, takt, rand, streu }) oder der Finger (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
