/*
 * wunderkerzen.js – Wunderkerzen.
 * ---------------------------------------------------------------------------
 * Silvester am See, eine Minute vor Mitternacht. In jeder Hand eine brennende
 * Wunderkerze, vor jeder eine Figur aus Licht: links zum Beispiel ein Kreis,
 * rechts eine Linie rauf und runter. Auf jeder Figur wandert ein Licht, und
 * beide Kerzen müssen ihm zugleich folgen, so genau wie möglich – das alte
 * Spiel «mit der einen Hand auf den Kopf klopfen, mit der anderen auf dem
 * Bauch kreisen».
 *
 * Gesteuert wird mit zwei Fingern: Jeder liegt irgendwo auf seiner Hälfte, die
 * Kerze folgt seiner Bewegung eins zu eins. So liegt nie ein Finger auf der
 * Linie. Am Rechner führt die Maus eine Kerze (die Seite, auf der man
 * klickt), die andere geht mit W A S D oder den Pfeilen; ohne Maus W A S D
 * links und die Pfeile rechts.
 *
 * Punkte: Auf jeder Figur sitzen Perlen. Je genauer man von einer zur nächsten
 * fuhr, desto mehr zählt sie (1 bis 3) und desto heller klingt sie. Ist die
 * Figur zu, steigt sie als Rakete auf und zerplatzt am Himmel – in genau der
 * Form, die man gezeichnet hat. Alle Perlen golden: +5. Mitternacht: +20.
 *
 * Wer neben der Linie fährt, dessen Flamme wird kleiner, und genau fahren
 * lässt sie wieder wachsen. Erlischt eine Kerze, ist die Runde aus.
 *
 * Nach einer Weile wechselt eine Figur, immer nur auf einer Seite: Die nächste
 * steht vorher als gestrichelte Vorschau da, mit Namen und Uhr, und gilt ab
 * dem Augenblick, in dem das Licht die alte Runde schliesst (PLAN). Dazu
 * kommen im Takt springende, schaukelnde, wandernde und atmende Figuren und
 * solche, deren Linie erlischt. Um Mitternacht läuten die Glocken.
 *
 * Die Welt – wann welche Figur kommt und wo das Licht gerade ist – hängt nur
 * an Saat und Zeit (zufall.js; im Turnier für alle dieselbe). Der Kern rechnet
 * in Schritten von 33 ms und schaut abwechselnd nach links und rechts; er
 * kennt vom Finger nur, wie weit die Kerze vom Licht weg ist, gerundet auf
 * 1/32 Einheit. Genau diese zwei Zahlen (a, b) werden aufgezeichnet
 * (geist.js), dazu c = 1, wo Schluss war. Beim Zuschauen entsteht daraus
 * Schritt für Schritt derselbe Lauf.
 *
 * Gemalt wird mit WebGL 2: Alpen und Dorf sind einmal vorgemalt, der Shader
 * legt Himmel, Licht und den See dazu, in dem sich alles spiegelt, auch das
 * Feuerwerk (es wird zuerst in ein eigenes kleines Bild gemalt). Linien,
 * Funken und Raketen sind Vierecke aus einem Bogen. Ohne WebGL
 * (?ohne-webgl=1) malt eine 2D-Leinwand dasselbe einfacher.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "wunderkerzen") return;

  const host = document.querySelector("#wun-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: welche Figur wann kommt. Funken nehmen Math.random, das Dorf
  // eine eigene feste Saat.
  const zufall = window.LernappZufall?.fuer?.("sparklers") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: die Figuren, das Licht darauf, die zwei Flammen und die Punkte –
  // ohne Bild und ohne Ton. Einheiten: Eine Figur ist etwa zwei hoch, ihre
  // Mitten liegen bei x = -1.25 (links) und +1.25 (rechts), y zeigt nach oben.
  function kernBauen(Z = {}) {
    const K = {
      TAKT_MS: 33, Q: 32, MITTE: 1.25,
      // Tempo des Lichts (Einheiten/s) am Anfang und nach je einer Minute.
      V: [1.55, 2.85, 3.75, 4.5],
      // Bis so weit neben der Linie ist es noch ganz genau (E1), ab so weit
      // zählt es nicht mehr (E0).
      E1: [0.13, 0.095, 0.08, 0.07], E0: [0.54, 0.37, 0.30, 0.26],
      // So viel (s) darf die Kerze dem Licht nach- oder voraushinken: das
      // hell leuchtende Stück der Linie.
      NACH: 0.24, VOR: 0.17,
      // Die Flamme: Ab dieser Genauigkeit wächst sie, darunter schwindet sie;
      // je Sekunde höchstens um so viel.
      GLEICH: 0.46, HEIL: 0.115, BRENN: [0.29, 0.66, 1.0, 1.4],
      // Punkte: ab dieser Genauigkeit 1, 2, 3 je Perle; alle golden.
      STUFEN: [0.26, 0.54, 0.8], GANZ: 5, MITTERNACHT: 60, NEUJAHR: 20,
      // Wechsel: der erste, dann alle … Sekunden (am Anfang, je Minute); so
      // lange vorher steht die nächste Figur da.
      ERSTER: 8.5, ALLE: [6.3, 4.6, 3.7, 3.1], WARN: [3.0, 2.3, 1.9, 1.6],
      // Kerze an Kerze (s Pause dazwischen)
      FUNKE: 0.36, FUNKE_PAUSE: 9, FUNKE_PLUS: 0.42,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const wurzel = Math.sqrt;
    const klemm = (v, a, b) => (v < a ? a : v > b ? b : v);
    const lerp = (a, b, k) => a + (b - a) * k;
    const PI = Math.PI;
    const weich = (k) => { k = klemm(k, 0, 1); return k * k * (3 - 2 * k); };
    // Sinus nur mit Grundrechenarten: auf jedem Gerät dieselbe Zahl.
    function sinus(x) {
      x -= 2 * PI * Math.round(x / (2 * PI));
      if (x > PI / 2) x = PI - x;
      if (x < -PI / 2) x = -PI - x;
      const y = x * x;
      return x * (1 - y / 6 * (1 - y / 20 * (1 - y / 42 * (1 - y / 72 * (1 - y / 110)))));
    }
    const kosinus = (x) => sinus(x + PI / 2);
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
    // Eine Zahl je Minute, dazwischen gleitend; danach geht es gleich weiter.
    function kurve(l, q) {
      const n = l.length - 1;
      if (q >= n) { const v = l[n] + (l[n] - l[n - 1]) * 0.8 * (q - n); return l[n] > l[n - 1] ? v : Math.max(l[n] * 0.55, v); }
      const i = Math.floor(q);
      return lerp(l[i], l[i + 1], q - i);
    }

    // -------------------------------------------------------------------------
    // Die Figuren: geschlossene Wege, die oben beginnen. ecken: Punkte mit
    // geraden Strecken; kurve: Punkte aus einer Formel. perlen: wo Perlen
    // sitzen (Anteil der Zeit, gleichmässig). leicht: wie schnell das Licht
    // darauf im Vergleich geht.
    // -------------------------------------------------------------------------
    const spiegelRueck = (l) => [...l, ...l.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
    const rundum = (n, f) => Array.from({ length: n }, (_, i) => f(2 * PI * i / n));
    const sternEcken = () => { const l = []; for (let i = 0; i < 10; i += 1) { const r = i % 2 ? 0.46 : 1, w = PI * i / 5; l.push([r * sinus(w), r * kosinus(w)]); } return l; };
    const spiralWeg = () => { const l = []; const n = 70; for (let i = 0; i <= n; i += 1) { const k = i / n, r = 1 - 0.74 * k, w = 2 * PI * 1.5 * k; l.push([r * sinus(w), r * kosinus(w)]); } return [...l, ...l.slice(1, -1).reverse()]; };
    const FIGUREN = [
      { name: "Linie", id: "linie", perlen: 2, punkte: [[0, 1], [0, -1]], leicht: 1 },
      { name: "Kreis", id: "kreis", perlen: 4, punkte: rundum(96, (w) => [sinus(w), kosinus(w)]), leicht: 1.06 },
      { name: "Viereck", id: "viereck", perlen: 4, punkte: [[0, 0.88], [0.88, 0.88], [0.88, -0.88], [-0.88, -0.88], [-0.88, 0.88]], leicht: 1 },
      { name: "Dreieck", id: "dreieck", perlen: 3, punkte: [[0, 1], [0.98, -0.72], [-0.98, -0.72]], leicht: 1 },
      { name: "Acht", id: "acht", perlen: 4, punkte: rundum(96, (w) => [0.62 * sinus(2 * w), kosinus(w)]), leicht: 1.02 },
      { name: "Stern", id: "stern", perlen: 5, punkte: sternEcken(), leicht: 0.9 },
      { name: "Herz", id: "herz", perlen: 4, punkte: rundum(96, (w) => { const s = sinus(w); return [1.0 * s * s * s, (13 * kosinus(w) - 5 * kosinus(2 * w) - 2 * kosinus(3 * w) - kosinus(4 * w) + 2.2) / 14.6]; }), leicht: 1 },
      { name: "Sanduhr", id: "sanduhr", perlen: 4, punkte: [[0, 0.92], [0.8, 0.92], [-0.8, -0.92], [0.8, -0.92], [-0.8, 0.92]], leicht: 1 },
      { name: "Tanne", id: "tanne", perlen: 4, punkte: spiegelRueck([[0, 1], [0.46, 0.32], [0.2, 0.32], [0.7, -0.34], [0.32, -0.34], [0.9, -0.95], [0, -0.95]]), leicht: 0.92 },
      { name: "Kreuz", id: "kreuz", perlen: 4, punkte: [[0, 1], [0.35, 1], [0.35, 0.35], [1, 0.35], [1, -0.35], [0.35, -0.35], [0.35, -1], [-0.35, -1], [-0.35, -0.35], [-1, -0.35], [-1, 0.35], [-0.35, 0.35], [-0.35, 1]], leicht: 0.95 },
      { name: "Zopf", id: "zopf", perlen: 4, punkte: [[0, 1], [0.66, 0.5], [-0.66, -0.5], [0, -1], [0.66, -0.5], [-0.66, 0.5]], leicht: 0.98 },
      { name: "Schnecke", id: "schnecke", perlen: 6, punkte: spiralWeg(), leicht: 1.1 },
    ];
    const NR = {}; FIGUREN.forEach((f, i) => { NR[f.id] = i; });
    // Jede Figur als Tabelle: Ort je Zeitanteil. Vor Ecken bremst das Licht ein
    // wenig, so wie es auch eine Hand tut.
    const N = 240;
    for (const f of FIGUREN) {
      const p = f.punkte, n = p.length, M = 720, X = [], Y = [];
      let ganz = 0; const lang = [];
      for (let i = 0; i < n; i += 1) { const a = p[i], b = p[(i + 1) % n], l = wurzel((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2); lang.push(l); ganz += l; }
      let i = 0, vor = 0;
      for (let k = 0; k <= M; k += 1) {
        const s = ganz * k / M;
        while (i < n - 1 && s > vor + lang[i]) { vor += lang[i]; i += 1; }
        const a = p[i], b = p[(i + 1) % n], u = klemm((s - vor) / lang[i], 0, 1);
        X.push(lerp(a[0], b[0], u)); Y.push(lerp(a[1], b[1], u));
      }
      const w = Math.max(3, Math.round(M * 0.13 / ganz)), zeit = [0];
      for (let k = 0; k < M; k += 1) {
        const v = (k - w + M) % M, z = (k + w) % M, ax = X[k] - X[v], ay = Y[k] - Y[v], bx = X[z] - X[k], by = Y[z] - Y[k];
        const c = (ax * bx + ay * by) / (wurzel((ax * ax + ay * ay) * (bx * bx + by * by)) + 1e-9);
        zeit.push(zeit[k] + 1 + 1.15 * (1 - c));
      }
      const T = zeit[M];
      f.lang = ganz; f.x = new Float64Array(N + 1); f.y = new Float64Array(N + 1);
      for (let k = 0, j = 0; k <= N; k += 1) {
        const soll = T * k / N;
        while (j < M - 1 && zeit[j + 1] < soll) j += 1;
        const u = klemm((soll - zeit[j]) / (zeit[j + 1] - zeit[j]), 0, 1);
        f.x[k] = lerp(X[j], X[j + 1], u); f.y[k] = lerp(Y[j], Y[j + 1], u);
      }
      f.bremse = T / M;
    }

    // -------------------------------------------------------------------------
    // Die Welt: Runde für Runde, je Seite. Ein Abschnitt (seg) sagt, welche
    // Figur, in welcher Richtung (sp), wie schnell und mit welcher Zutat.
    // -------------------------------------------------------------------------
    // PLAN: die ersten Wechsel, immer an derselben Stelle. Danach würfelt die
    // Saat Figur und Zutat.
    const PLAN = [
      ["viereck"], ["dreieck"], ["acht"], ["linie+takt"], ["stern"], ["herz"],
      ["viereck+schaukel"], ["kreis+dunkel"], ["kreuz", "tanne"], ["acht+wander"],
    ];
    const MISCH = ["kreis", "viereck", "dreieck", "acht", "stern", "herz", "sanduhr", "tanne", "kreuz", "zopf", "schnecke", "linie"];
    const ZUTAT = ["takt", "schaukel", "wander", "dunkel", "atem"];
    const TAKTFEST = { linie: 1, kreis: 1, viereck: 1, dreieck: 1, stern: 1, sanduhr: 1 };

    function neueWelt(zahl) {
      const saat = Math.floor(zahl() * 4294967296) >>> 0;
      const W = { saat, wechsel: [], seiten: [] };
      const seg = (id, art, sp, tempo) => ({ f: NR[id], id, art, sp, tempo, nr: 0, wann: 0 });
      W.anfang = [seg("kreis", "", -1, 1), seg("linie", "", 1, FIGUREN[0].lang * FIGUREN[0].bremse / (FIGUREN[1].lang * FIGUREN[1].bremse) * FIGUREN[1].leicht)];
      W.seiten = [0, 1].map((h) => ({ runden: [], h, seg: W.anfang[h], naechster: h === 0 ? 1 : 2 }));
      return W;
    }
    // Der k-te Wechsel (k = 1, 2, …): ungerade links, gerade rechts.
    function wechsel(W, k) {
      while (W.wechsel.length < k) {
        const n = W.wechsel.length + 1, r = wuerfel((W.saat ^ Math.imul(n, 0x9e3779b1)) >>> 0), davor = W.wechsel[n - 2];
        const wann = davor ? davor.wann + kurve(K.ALLE, davor.wann / 60) * (0.92 + 0.16 * r()) : K.ERSTER;
        let id, art = "";
        const eigen = n >= 3 ? W.wechsel[n - 3] : W.anfang[n - 1];
        const andere = davor || W.anfang[1];
        const a = r(), b = r(), c = r(), d = r();
        if (n <= PLAN.length) { const l = PLAN[n - 1]; [id, art = ""] = l[Math.floor(a * l.length)].split("+"); }
        else {
          const wahl = MISCH.filter((x) => x !== eigen.id && x !== andere.id);
          id = wahl[Math.floor(a * wahl.length)];
          const stufe = klemm((wann - 60) / 80, 0, 1);
          if (b < 0.4 + 0.45 * stufe) { const z = ZUTAT.filter((x) => (x !== "takt" || TAKTFEST[id]) && (x !== "dunkel" || (id !== "schnecke" && id !== "zopf"))); art = z[Math.floor(c * z.length)]; }
          if (id === "linie" && !art) art = "takt";
        }
        W.wechsel.push({ nr: n, h: (n - 1) & 1, wann, f: NR[id], id, art, sp: d < 0.5 ? 1 : -1, tempo: 0.9 + 0.24 * r() });
      }
      return W.wechsel[k - 1];
    }
    // Die Runde einer Seite, in der die Zeit t (s) liegt. Eine Runde: ab t0,
    // d Sekunden; dann, wenn wann erreicht ist, gilt der nächste Abschnitt.
    // warn: ab wann die nächste Figur dasteht, gilt: ab wann sie zählt.
    function rundeAnhaengen(W, Q) {
      const v = Q.runden[Q.runden.length - 1];
      const t0 = v ? v.t0 + v.d : 0;
      let seg = v ? v.seg : Q.seg, neu = false, rx = 0, ry = 0;
      if (v?.letzte) {
        seg = v.next; neu = true;
        const e = FIGUREN[v.seg.f], a = FIGUREN[seg.f];
        rx = e.x[N] * v.seg.sp - a.x[0] * seg.sp; ry = e.y[N] - a.y[0];
        Q.naechster += 2;
      }
      const f = FIGUREN[seg.f];
      let d = f.lang * f.bremse / (kurve(K.V, t0 / 60) * seg.tempo * f.leicht);
      if (seg.art === "takt") d *= 1.12;
      if (!v) d += ANLAUF / 2;
      const next = wechsel(W, Q.naechster), warn = kurve(K.WARN, t0 / 60);
      // Wie viele Runden noch? So viele, dass die Vorschau lang genug steht.
      const R = { t0, d, seg, neu, rx, ry, next: null, warn: 0, gilt: 0, letzte: false, nr: Q.runden.length };
      if (v?.next && !v.letzte) { R.next = v.next; R.warn = v.warn; R.gilt = v.gilt; R.noch = v.noch - 1; }
      else {
        const noch = Math.max(1, Math.ceil(warn / d - 0.02));
        if (t0 + noch * d >= next.wann) { R.next = next; R.noch = noch; R.gilt = t0 + noch * d; R.warn = Math.max(t0, R.gilt - warn - 1.2); }
      }
      if (R.next) { R.letzte = R.noch <= 1; if (!R.letzte) R.gilt = t0 + R.noch * d; else R.gilt = t0 + d; }
      Q.runden.push(R);
      return R;
    }
    const ANLAUF = 1.8;
    function runde(W, h, t) {
      const Q = W.seiten[h], l = Q.runden;
      if (!l.length) rundeAnhaengen(W, Q);
      while (l[l.length - 1].t0 + l[l.length - 1].d <= t) rundeAnhaengen(W, Q);
      let i = l.length - 1;
      while (i > 0 && l[i].t0 > t) i -= 1;
      return l[i];
    }
    // Der Zeitanteil der Runde (0 … 1) zur Zeit t; am Anfang läuft das Licht
    // langsam an, im Takt springt es von Perle zu Perle.
    function anteil(R, t) {
      let z = t - R.t0;
      if (R.nr === 0) { z = z < ANLAUF ? z * z / (2 * ANLAUF) : z - ANLAUF / 2; return klemm(z / (R.d - ANLAUF / 2), 0, 1); }
      const u = klemm(z / R.d, 0, 1);
      if (R.seg.art !== "takt") return u;
      const n = FIGUREN[R.seg.f].perlen, i = Math.min(n - 1, Math.floor(u * n)), k = u * n - i;
      return (i + weich((k - 0.34) / 0.66)) / n;
    }
    // Der Ort auf der Figur beim Anteil u, ohne Zutaten.
    function auf(R, u, z) {
      const f = FIGUREN[R.seg.f], k = u * N, i = Math.min(N - 1, Math.floor(k)), a = k - i;
      z.x = (f.x[i] + (f.x[i + 1] - f.x[i]) * a) * R.seg.sp;
      z.y = f.y[i] + (f.y[i + 1] - f.y[i]) * a;
      return z;
    }
    // Die Zutaten bewegen die ganze Figur und sind am Ende der Runde wieder
    // bei null, damit der Wechsel nie springt. form: Mitte, Drehung, Grösse.
    const FORM = { x: 0, y: 0, c: 1, s: 0, g: 1 };
    function form(R, h, t, F = FORM) {
      const u = klemm((t - R.t0) / R.d, 0, 1);
      F.x = (h ? 1 : -1) * K.MITTE; F.y = 0; F.c = 1; F.s = 0; F.g = 1;
      const art = R.seg.art;
      if (art === "schaukel") { const w = 0.62 * sinus(2 * PI * u); F.c = kosinus(w); F.s = sinus(w); }
      else if (art === "wander") { F.x += (h ? 1 : -1) * 0.02 * sinus(2 * PI * u); F.y = 0.34 * sinus(2 * PI * u); }
      else if (art === "atem") { const k = sinus(PI * u); F.g = 1 - 0.42 * k * k; }
      return F;
    }
    // Wo das Licht zur Zeit t ist – auf dem Weg, wie er zur Zeit tf liegt.
    const P0 = { x: 0, y: 0 };
    function ort(W, h, t, z, tf = t) {
      const R = runde(W, h, Math.max(0, t));
      auf(R, anteil(R, Math.max(0, t)), P0);
      if (R.neu) { const k = (t - R.t0) / 0.42; if (k < 1) { const e = 1 - weich(k); P0.x += R.rx * e; P0.y += R.ry * e; } }
      // Bleibt die Figur dieselbe, liegt auch das Stück der nächsten Runde
      // schon dort, wo die Figur jetzt gerade steht.
      let F; if (t === tf) F = form(R, h, t); else { const Q = runde(W, h, Math.max(0, tf)); F = Q.seg === R.seg ? form(Q, h, tf) : form(R, h, klemm(tf, R.t0, R.t0 + R.d)); }
      const x = P0.x * F.g, y = P0.y * F.g;
      z.x = F.x + x * F.c - y * F.s; z.y = F.y + x * F.s + y * F.c;
      return z;
    }
    // Wie weit der Punkt (x, y) vom leuchtenden Stück der Linie weg ist.
    const P1 = { x: 0, y: 0 };
    function daneben(W, h, t, x, y) {
      let best = 1e9, ax = 0, ay = 0; const n = 10;
      for (let i = 0; i <= n; i += 1) {
        ort(W, h, t - K.NACH + (K.NACH + K.VOR) * i / n, P1, t);
        if (i) {
          const bx = P1.x - ax, by = P1.y - ay, l = bx * bx + by * by, u = l > 1e-12 ? klemm(((x - ax) * bx + (y - ay) * by) / l, 0, 1) : 0;
          const dx = x - ax - bx * u, dy = y - ay - by * u, d = dx * dx + dy * dy;
          if (d < best) best = d;
        }
        ax = P1.x; ay = P1.y;
      }
      return wurzel(best);
    }

    // -------------------------------------------------------------------------
    // Der Lauf
    // -------------------------------------------------------------------------
    function neuerLauf(W) {
      return {
        W, tick: 0, ms: 0, punkte: 0, aus: false, grund: "", ereignis: [], neujahr: false,
        perlen: 0, perlPunkte: 0, ganze: 0, ganzPunkte: 0, figuren: 0, neuPunkte: 0, pSumme: 0, pZahl: 0, funkeAb: 0, funken: 0,
        hand: [0, 1].map((h) => ({ h, flamme: 1, p: 1, ab: 0, summe: 0, zahl: 0, perle: 0, stufen: [], runde: 0, x: (h ? 1 : -1) * K.MITTE, y: 1, weg: [] })),
      };
    }
    const L = { x: 0, y: 0 };
    // Ein Schritt: (a, b) ist, wie weit die Kerze dieser Seite vom Licht weg
    // ist, in 1/Q Einheiten.
    function schritt(S, a, b) {
      S.ereignis.length = 0;
      if (S.aus) return;
      S.tick += 1; S.ms = S.tick * K.TAKT_MS;
      const t = S.ms / 1000, h = S.tick & 1, H = S.hand[h], W = S.W, q = t / 60;
      ort(W, h, t, L);
      const x = L.x + a / K.Q, y = L.y + b / K.Q;
      H.x = x; H.y = y;
      // Wie genau?
      const e = daneben(W, h, t, x, y), e1 = kurve(K.E1, q), e0 = kurve(K.E0, q), p = klemm((e0 - e) / (e0 - e1), 0, 1);
      H.ab = e; H.p = p;
      S.pSumme += p; S.pZahl += 1;
      // Ist eine Perle erreicht? Dann zählt der Weg seit der letzten.
      const R = runde(W, h, t);
      if (R.nr !== H.runde) {
        perle(S, H, W.seiten[h].runden[H.runde]);
        rundeZu(S, H, W.seiten[h].runden[H.runde]);
        H.runde = R.nr; H.perle = 0; H.stufen = []; H.weg = [];
        if (R.neu) S.ereignis.push({ art: "wechsel", h, seg: R.seg });
      } else {
        const n = FIGUREN[R.seg.f].perlen, u = (t - R.t0) / R.d, i = Math.min(n - 1, Math.floor((R.nr === 0 ? anteil(R, t) : u) * n + 1e-9));
        if (i > H.perle) perle(S, H, R);
      }
      H.summe += p; H.zahl += 1;
      H.weg.push(x, y, p);
      if (R.next && !R.gesagt && t >= R.warn) { R.gesagt = true; if (H.gesagt !== R.next.nr) { H.gesagt = R.next.nr; S.ereignis.push({ art: "vorschau", h, seg: R.next, gilt: R.gilt }); } }
      // Die Flamme
      const vorher = H.flamme;
      H.flamme = klemm(H.flamme + 2 * DT * (p >= K.GLEICH ? K.HEIL * (p - K.GLEICH) / (1 - K.GLEICH) : -kurve(K.BRENN, q) * (K.GLEICH - p) / K.GLEICH), 0, 1);
      if (H.flamme < 0.34 && vorher >= 0.34) S.ereignis.push({ art: "schwach", h });
      // Kerze an Kerze
      const O = S.hand[1 - h], dx = x - O.x, dy = y - O.y;
      if (t >= S.funkeAb && dx * dx + dy * dy < K.FUNKE * K.FUNKE && (H.flamme > 0 || O.flamme > 0)) {
        const m = klemm(Math.max(H.flamme, O.flamme) * 0.5 + Math.min(H.flamme, O.flamme) * 0.5 + K.FUNKE_PLUS, 0, 1);
        H.flamme = Math.max(H.flamme, m); O.flamme = Math.max(O.flamme, m); S.funkeAb = t + K.FUNKE_PAUSE; S.funken += 1;
        S.ereignis.push({ art: "funke", x: (x + O.x) / 2, y: (y + O.y) / 2 });
      }
      if (!S.neujahr && t >= K.MITTERNACHT) { S.neujahr = true; S.neuPunkte = K.NEUJAHR; S.punkte += K.NEUJAHR; S.ereignis.push({ art: "neujahr", plus: K.NEUJAHR }); }
      if (H.flamme <= 0) ende(S, h ? "rechts" : "links");
    }
    function perle(S, H, R) {
      const p = H.zahl ? H.summe / H.zahl : 0, n = p >= K.STUFEN[2] ? 3 : p >= K.STUFEN[1] ? 2 : p >= K.STUFEN[0] ? 1 : 0;
      H.summe = 0; H.zahl = 0; H.stufen.push(n); H.perle += 1;
      S.punkte += n; S.perlPunkte += n; if (n) S.perlen += 1;
      S.ereignis.push({ art: "perle", h: H.h, n, p, i: H.perle, seg: R.seg });
    }
    function rundeZu(S, H, R) {
      const gut = H.stufen.reduce((s, v) => s + v, 0), n = H.stufen.length, ganz = gut === 3 * n;
      const plus = ganz ? (n > 2 ? K.GANZ : 2) : 0;
      S.figuren += 1; if (ganz) { S.ganze += 1; S.ganzPunkte += plus; S.punkte += plus; }
      S.ereignis.push({ art: "figur", h: H.h, seg: R.seg, guete: gut / (3 * n), ganz, plus, weg: H.weg, t0: R.t0, d: R.d });
    }
    function ende(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund }); }

    // -------------------------------------------------------------------------
    // Der Pilot: führt beide Kerzen mit einem weichen, saatfesten Fehler.
    // -------------------------------------------------------------------------
    function pilotNeu(o = {}) {
      const r = wuerfel((o.saat ?? 5) * 7919 + 11);
      return { fehler: o.fehler ?? 0.05, spaet: o.spaet ?? 0.03, bis: o.bis ?? Infinity, ph: Array.from({ length: 8 }, () => r() * 2 * PI) };
    }
    // Wohin der Pilot die Kerze h zur Zeit t hält.
    function pilotHand(W, p, h, t, z) {
      ort(W, h, t - p.spaet, z, t);
      if (t > p.bis) { z.y -= Math.min(2.5, (t - p.bis) * 1.2); return z; }
      const f = p.fehler, a = p.ph, i = h * 4;
      z.x += f * (sinus(1.7 * t + a[i]) * 0.7 + sinus(4.3 * t + a[i + 1]) * 0.4);
      z.y += f * (sinus(2.1 * t + a[i + 2]) * 0.7 + sinus(3.7 * t + a[i + 3]) * 0.4);
      return z;
    }
    // Von einem Ort zur Zahl, die aufgezeichnet wird – für den nächsten Schritt.
    function alsZahl(S, x, y, z) {
      const n = S.tick + 1, h = n & 1;
      ort(S.W, h, n * K.TAKT_MS / 1000, z);
      z.h = h; z.a = Math.round(klemm(x - z.x, -4, 4) * K.Q); z.b = Math.round(klemm(y - z.y, -4, 4) * K.Q);
      return z;
    }

    return { K, DT, N, FIGUREN, NR, PLAN, klemm, lerp, weich, sinus, kosinus, wuerfel, kurve, neueWelt, wechsel, runde, anteil, auf, form, ort, daneben, neuerLauf, schritt, ende, pilotNeu, pilotHand, alsZahl };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const { K, FIGUREN } = kern;
  const TAU = Math.PI * 2;
  const clamp = kern.klemm, lerp = kern.lerp, weich = kern.weich;
  const naeher = (v, ziel, k) => v + (ziel - v) * Math.min(1, k);

  const TOP_COUNT = 5;
  const ENDE_MS = 1200;           // so lange sieht man den Schluss, bevor die Tafel kommt
  const NEULING = 3;              // so viele Runden lang helfen kurze Sätze
  // Was neu kommt, steht beim ersten Mal kurz zwischen den Figuren und den Händen.
  const ANSAGEN = {
    anfang: "Bleib mit jeder Flamme in ihrem Ring",
    wechsel: "Gestrichelt: So geht es gleich weiter",
    takt: "Im Takt: Das Licht springt von Perle zu Perle",
    schaukel: "Die Figur schaukelt",
    wander: "Die Figur wandert auf und ab",
    dunkel: "Die Linie erlischt: Folge dem Ring",
    atem: "Die Figur atmet",
    schwach0: "Links erlischt gleich die Flamme!",
    schwach1: "Rechts erlischt gleich die Flamme!",
  };
  const ZUTAT = { takt: "im Takt", schaukel: "schaukelt", wander: "wandert", dunkel: "im Dunkeln", atem: "atmet" };
  // Nehmt Abschied, Brüder (Auld Lang Syne, 18. Jahrhundert): Jede gut
  // getroffene Perle, links oder rechts, läutet den nächsten Ton.
  const LIED = [-5, 0, 0, 0, 4, 2, 0, 2, 4, 0, 0, 4, 7, 9, 9, 7, 4, 4, 0, 2, 0, 2, 4, 0, -3, -3, -5, 0, 9, 7, 4, 4, 0, 2, 0, 2, 9, 7, 4, 4, 7, 9, 9, 7, 4, 4, 0, 2, 0, 2, 4, 0, -3, -3, -5, 0];
  // Die Farbe jeder Hand: links Gold, rechts Eisblau.
  const SEITE = [[1, 0.74, 0.32], [0.36, 0.82, 1]];
  const PERLE = [[0.34, 0.36, 0.5], [0.86, 0.5, 0.3], [0.86, 0.92, 1], [1, 0.84, 0.3]];

  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.wunderkerzen", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    demo: null,             // vor dem Start: ein Lauf, der sich selbst vorführt
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der die Runde endete
    dauer: 0,               // die Spielzeit (ms), zu der sie endete
    zeit: 0,                // die Bildzeit (s) – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    ort: { a: 0, b: 0, c: 0 },
    ton: 0,                 // der wievielte Ton des Lieds
    stoss: 0,               // Rütteln
    rauch: 0,               // Pulverdampf über dem See (0 … 1)
    dunkel: 0,              // am Schluss wird es dunkel
    ansage: null,
    angesagt: new Set(),
    neuling: true,
    beruehrung: false,
    autopilot: null,
    autopilotArt: {},
  };
  // Die zwei Hände: wo die Kerzen im Bild sind (Einheiten), wer sie führt.
  const hand = [0, 1].map((h) => ({
    h, x: 0, y: 0, vx: 0, vy: 0, lx: 0, ly: 0,    // die Spitze, ihr Tempo (Tasten), wo sie beim letzten Bild war
    wer: "", id: null, px: 0, py: 0,              // finger | maus | tasten; der Zeiger in CSS-Pixeln
    ox: 0, oy: 0,                                 // Maus: der Versatz, der nach dem Klick vergeht
    flamme: 1, p: 1, glut: 0,                     // was das Bild zeigt (gleitend)
    links: false, rechts: false, hoch: false, tief: false,
  }));

  let shell = null, feld = null, canvas = null, hud = null, g = null;
  let frame = null, last = 0, stepTimer = null, gegner = null, zuschauer = null, promptEl = null;

  const lauf = () => state.demo?.S || state.S;
  // Die Zeit, zu der das Bild gehört (s).
  const jetztZeit = () => { const S = lauf(); return state.endet ? state.dauer / 1000 : (S.tick * K.TAKT_MS + (state.demo ? state.demo.rest : state.rest)) / 1000; };

  function clearStep() { if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; } }
  function stopLoop() { if (frame) { window.cancelAnimationFrame(frame); frame = null; } }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o = {}, pause = 40) {
    if (state.demo) return;
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }
  let klSee = null;
  const klKerze = [null, null];
  function kulisseAn() {
    kulisseAus();
    klSee = klang()?.kulisse?.("wunderkerzen.see", { laut: 0.5 }) || null;
    for (let h = 0; h < 2; h += 1) klKerze[h] = klang()?.kulisse?.(h ? "wunderkerzen.kerze" : "wunderkerzen.flamme", { laut: 0.4 }) || null;
  }
  function kulisseAus() { klSee?.stop(); klSee = null; for (let h = 0; h < 2; h += 1) { klKerze[h]?.stop(); klKerze[h] = null; } }
  function klangTakt() {
    if (!klSee && !klKerze[0]) return;
    const S = state.S, aus = state.phase === "ende" ? 0 : 1, sek = S.ms / 1000;
    klSee?.laut?.(aus * (0.4 + 0.4 * state.rauch));
    klSee?.setze?.(clamp(sek < K.MITTERNACHT ? 0.55 * sek / K.MITTERNACHT : 1 - 0.4 * clamp((sek - 75) / 60, 0, 1), 0, 1));
    // Je kräftiger die Flamme, desto heller und dichter prasselt sie.
    for (let h = 0; h < 2; h += 1) { const H = hand[h]; klKerze[h]?.laut?.(aus * (state.endet && H.flamme < 0.05 ? 0 : 0.25 + 0.5 * H.flamme)); klKerze[h]?.setze?.(clamp(0.1 + 0.6 * H.flamme * H.p + 0.3 * H.flamme, 0, 1)); }
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // R: CSS-Pixel je Einheit; (mx, my): die Mitte zwischen den Figuren; H: das
  // Ufer gegenüber; T: Mass für das Dorf; gx, gy: vom Funken zum Griff (px,
  // links; rechts gespiegelt).
  const view = {
    dpr: 1, cssW: 0, cssH: 0, frei: 0, pw: 0, ph: 0, hd: 1, R: 70, mx: 0, my: 0, H: 0, T: 60, hoch: true, gx: 0, gy: 200, mW: 0, mH: 0,
    guete: 1, langsam: 0, schnell: 0, schnitt: 0.016, vorher: 0, seit: 0, zaeh: 0, wieder: 0, fest: false,
  };
  const X = (x) => view.mx + x * view.R;
  const Y = (y) => view.my - y * view.R;

  function buildPlatz() {
    const platz = shell.el("div", "wun-platz");
    feld = shell.el("div", "wun-feld");
    if (gl && view.zaeh > 2.5) auf2d();
    if (!canvas) grafikStarten();
    if (!hud) {
      hud = document.createElement("canvas");
      hud.className = "wun-hud";
      hud.setAttribute("aria-hidden", "true");
      g = hud.getContext("2d");
    }
    feld.append(canvas, hud);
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
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight);
    const dpr = clamp(Math.min(shellApi.geraetDpr(), Math.sqrt((gl ? 3.0e6 : 0.7e6) / (cssW * cssH))), 0.7, 2.5);
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && cssW === view.mW && cssH === view.mH;
    const frei = laeuft ? view.frei : Math.min(cssH * 0.3, shell?.frei?.(feld) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    const andere = cssW !== view.mW || cssH !== view.mH || frei !== view.frei || !land;
    Object.assign(view, { cssW, cssH, dpr, frei, mW: cssW, mH: cssH });
    view.pw = Math.max(2, Math.round(cssW * dpr * view.guete));
    view.ph = Math.max(2, Math.round(cssH * dpr * view.guete));
    const sicher = Math.min(40, sicherUnten()), hoehe = cssH - frei - sicher;
    view.hoch = hoehe > cssW * 1.02;
    view.mx = cssW / 2;
    if (view.hoch) {
      // Hochkant liegen die Finger unter den Figuren: Dort ist Platz für den
      // ganzen Weg, und nichts wird verdeckt.
      view.R = Math.min(cssW / 4.82, (hoehe - 60) / 5.7, 132);
      const R = view.R; view.gy = 1.95 * R + Math.max(34, R * 0.5); view.gx = R * 0.12;
      view.my = Math.min(cssH - sicher - 24 - view.gy - R, frei + hoehe * 0.6);
    } else {
      // Quer liegen sie aussen neben den Figuren.
      view.R = Math.min(hoehe / 4.2, cssW / 5.6, 132);
      const R = view.R, finger = state.beruehrung;
      view.gx = -Math.max(R * 1.1, Math.min(R * (finger ? 2 : 1.5), cssW / 2 - R * 2.25 - 34)); view.gy = R * (finger ? 0.2 : 0.85);
      view.my = Math.min(cssH - sicher - R * 1.4, frei + hoehe * 0.66);
    }
    view.H = Math.round(view.my - view.R * 1.24);
    view.T = Math.min(view.R * 1.05, (view.H - frei) / 2.5);
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    view.hd = Math.min(2, Math.max(1, shellApi.geraetDpr()));
    const hw = Math.round(cssW * view.hd), hh = Math.round(cssH * view.hd);
    if (hud.width !== hw) hud.width = hw;
    if (hud.height !== hh) hud.height = hh;
    hudText = "";
    if (andere) landMalen();
  }

  // Die Güte: Bleiben Bilder länger aus, malt das Spiel mit weniger Bildpunkten.
  function gueteTakt(sekunden) {
    if (view.fest || state.phase === "bereit" || sekunden > 0.2 || document.hidden) { view.langsam = 0; return; }
    view.schnitt += (sekunden - view.schnitt) * 0.06;
    // Hat weniger Auflösung nichts gebracht und kommt genau jedes zweite Bild,
    // spart das Gerät Strom (30 Bilder je Sekunde): zurück zur vollen Schärfe.
    if (view.vorher) {
      view.seit += sekunden;
      if (view.seit > 1.3) {
        if (view.schnitt > 0.0315 && view.schnitt < 0.0352 && view.schnitt > view.vorher * 0.93) { view.guete = 1; view.fest = true; view.cssW = 0; }
        view.vorher = 0;
      }
      return;
    }
    if (sekunden > 0.0215) view.langsam += sekunden;
    else view.langsam = Math.max(0, view.langsam - sekunden * 0.6);
    if (sekunden < 0.0185) view.schnell += sekunden; else view.schnell = 0;
    let neu = view.guete;
    if (gl && view.guete < 0.5 && sekunden > 0.036) view.zaeh += sekunden;
    if (view.langsam > 0.9) { neu = Math.max(0.45, view.guete * 0.82); if (neu < view.guete) { view.vorher = view.schnitt; view.seit = 0; } }
    else if (view.schnell > 12 && view.guete < 0.99 && view.wieder < 1) { neu = Math.min(1, view.guete / 0.82); view.wieder += 1; }
    if (neu === view.guete) return;
    view.guete = neu; view.langsam = 0; view.schnell = 0; view.cssW = 0;
  }

  // ---------------------------------------------------------------------------
  // Vorgemaltes: Alpen, Dorf und Kirche am anderen Ufer. Feste Würfel: jedes
  // Mal gleich.
  // ---------------------------------------------------------------------------
  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  }
  function eckForm(c, farbe, p) { c.fillStyle = farbe; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); }
  function zug(c, farbe, b, p, kappe = "round") { c.strokeStyle = farbe; c.lineWidth = b; c.lineCap = kappe; c.lineJoin = "round"; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); }
  function rund(c, farbe, x, y, rx, ry = rx, w = 0) { c.fillStyle = farbe; c.beginPath(); c.ellipse(x, y, rx, ry, w, 0, TAU); c.fill(); }
  function schimmer(c, x, y, r, farbe, a) { const v = c.createRadialGradient(x, y, 0, x, y, r); v.addColorStop(0, `rgba(${farbe},${a})`); v.addColorStop(0.35, `rgba(${farbe},${a * 0.42})`); v.addColorStop(1, `rgba(${farbe},0)`); c.fillStyle = v; c.fillRect(x - r, y - r, 2 * r, 2 * r); }

  let land = null;                 // das gemalte Ufer (nur bis H)
  let grat = null;                 // wo der Himmel aufhört (für die Sterne)
  const uhr = { x: 0, y: 0, r: 10 };
  const STERNE = Array.from({ length: 90 }, () => ({ x: 0, y: 0, r: 1, a: 0, w: 0, f: 1 }));

  // Eine Bergkette: Gipfel wie Zelte, links vom Licht gestreift, rechts im
  // Schatten, mit gezackten Schneefeldern.
  function bergkette(c, r, { W, H, fuss, hoehe, abstand, oben, unten, licht, schatten, rau }) {
    const G = [];
    for (let x = -abstand * (0.4 + 0.5 * r()); x < W + abstand; x += abstand * (0.62 + 0.6 * r())) G.push({ x, h: hoehe * (0.5 + 0.5 * r()), l: 0.75 + 0.5 * r(), r: 0.75 + 0.5 * r() });
    const steil = hoehe / abstand * 1.25, schritt = 4, n = Math.ceil(W / schritt) + 1, y = new Float32Array(n), wer = new Int16Array(n);
    let z1 = 0, z2 = 0;
    for (let i = 0; i < n; i += 1) {
      const x = i * schritt; let h = fuss, w = -1;
      G.forEach((b, k) => { const v = b.h - Math.abs(x - b.x) * steil * (x < b.x ? b.l : b.r); if (v > h) { h = v; w = k; } });
      z1 += (r() - 0.5) * rau - z1 * 0.25; z2 = lerp(z2, z1, 0.5);
      y[i] = H - h - z2; wer[i] = w;
    }
    const weg = () => { c.beginPath(); c.moveTo(-2, H + 2); for (let i = 0; i < n; i += 1) c.lineTo(i * schritt, y[i]); c.lineTo(W + 8, H + 2); c.closePath(); };
    const v = c.createLinearGradient(0, H - hoehe, 0, H); v.addColorStop(0, oben); v.addColorStop(1, unten);
    weg(); c.fillStyle = v; c.fill();
    c.save(); weg(); c.clip();
    G.forEach((b) => {
      const top = H - b.h, tief = b.h * 0.98;
      // Schattenseite
      const p = [b.x, top - 6]; let x = b.x;
      for (let k = 1; k <= 7; k += 1) { x += (r() - 0.42) * abstand * 0.1; p.push(x, top + tief * k / 7); }
      p.push(b.x + tief / (steil * b.r) + 30, H + 4, b.x + 20, top - 10); eckForm(c, schatten, p);
      // Schnee fängt das Licht
      for (let k = 0; k < 7; k += 1) {
        const q = (k + r()) / 7, yy = top + tief * q * 0.75, xl = b.x - (tief * q * 0.75) / (steil * b.l) * (0.15 + 0.75 * r()), l = tief * (0.10 + 0.16 * r());
        eckForm(c, licht, [xl, yy, xl + l * 0.28, yy + l * 0.12, xl + l * 0.1, yy + l, xl - l * 0.16, yy + l * 0.72]);
      }
    });
    c.restore();
    return (x) => y[clamp(Math.round(x / schritt), 0, n - 1)];
  }
  function tanne(c, x, y, h, farbe) { eckForm(c, farbe, [x, y - h, x + h * 0.2, y - h * 0.5, x + h * 0.1, y - h * 0.5, x + h * 0.27, y, x - h * 0.27, y, x - h * 0.1, y - h * 0.5, x - h * 0.2, y - h * 0.5]); }
  function haus(c, r, x, y, b, h) {
    const d = h * (0.5 + 0.3 * r()), quer = r() < 0.5;
    c.fillStyle = `rgb(${38 + r() * 26 | 0},${36 + r() * 16 | 0},${62 + r() * 18 | 0})`; c.fillRect(x - b / 2, y - h, b, h + 1);
    if (quer) eckForm(c, "#8795c8", [x - b * 0.6, y - h, x - b * 0.44, y - h - d * 0.8, x + b * 0.44, y - h - d * 0.8, x + b * 0.6, y - h]);
    else { eckForm(c, "rgb(46,42,70)", [x - b / 2, y - h, x, y - h - d, x + b / 2, y - h]); zug(c, "#a9b6e2", Math.max(1.4, h * 0.14), [x - b * 0.6, y - h + 1, x, y - h - d, x + b * 0.6, y - h + 1]); }
    const n = Math.max(1, Math.round(b / (h * 0.42))), e = b / (n + 0.4);
    for (let j = 0; j < (h > 13 ? 2 : 1); j += 1) for (let i = 0; i < n; i += 1) {
      if (r() < 0.24) continue;
      const fx = x - b / 2 + e * (i + 0.45), fy = y - h * (j ? 0.42 : 0.86), w = Math.max(1.6, e * 0.46), k = Math.max(1.8, h * 0.24);
      schimmer(c, fx + w / 2, fy + k / 2, k * 2.4, "255,170,80", 0.4);
      c.fillStyle = r() < 0.8 ? "#ffcf7d" : "#ffe9b4"; c.fillRect(fx, fy, w, k);
    }
  }
  function kirche(c, x, y, u) {
    // Schiff
    c.fillStyle = "#3a3c66"; c.fillRect(x + u * 0.2, y - u * 0.62, u * 1.02, u * 0.62);
    eckForm(c, "#93a1d2", [x + u * 0.2, y - u * 0.6, x + u * 0.32, y - u * 1.0, x + u * 1.12, y - u * 1.0, x + u * 1.3, y - u * 0.6]);
    eckForm(c, "rgba(40,48,96,0.35)", [x + u * 0.2, y - u * 0.6, x + u * 0.32, y - u * 1.0, x + u * 0.55, y - u * 1.0, x + u * 0.5, y - u * 0.6]);
    for (let i = 0; i < 3; i += 1) { const fx = x + u * (0.48 + 0.25 * i); schimmer(c, fx, y - u * 0.32, u * 0.3, "255,176,84", 0.55); c.fillStyle = "#ffd488"; c.beginPath(); c.moveTo(fx - u * 0.05, y - u * 0.16); c.lineTo(fx - u * 0.05, y - u * 0.4); c.arc(fx, y - u * 0.4, u * 0.05, Math.PI, 0); c.lineTo(fx + u * 0.05, y - u * 0.16); c.closePath(); c.fill(); }
    // Turm, von den Lampen angestrahlt
    const b = u * 0.3, v = c.createLinearGradient(0, y - u * 1.42, 0, y); v.addColorStop(0, "#6a6a98"); v.addColorStop(0.55, "#8d7f98"); v.addColorStop(1, "#e2b684");
    c.fillStyle = v; c.fillRect(x - b, y - u * 1.42, 2 * b, u * 1.42 + 1);
    const s = c.createLinearGradient(x - b, 0, x + b, 0); s.addColorStop(0, "rgba(255,226,180,0.18)"); s.addColorStop(0.5, "rgba(0,0,0,0)"); s.addColorStop(1, "rgba(14,16,52,0.6)"); c.fillStyle = s; c.fillRect(x - b, y - u * 1.42, 2 * b, u * 1.42 + 1);
    c.fillStyle = "#1b1e44"; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(x + k * u * 0.11 - u * 0.055, y - u * 0.36); c.lineTo(x + k * u * 0.11 - u * 0.055, y - u * 0.5); c.arc(x + k * u * 0.11, y - u * 0.5, u * 0.055, Math.PI, 0); c.lineTo(x + k * u * 0.11 + u * 0.055, y - u * 0.36); c.closePath(); c.fill(); }
    c.fillStyle = "#c9cfee"; c.fillRect(x - b * 1.12, y - u * 1.46, 2.24 * b, u * 0.06);
    // Der spitze Helm mit Schnee, Kugel und Hahn
    eckForm(c, "#39406f", [x - b * 1.14, y - u * 1.45, x - b * 0.62, y - u * 1.72, x, y - u * 2.42, x + b * 0.62, y - u * 1.72, x + b * 1.14, y - u * 1.45]);
    eckForm(c, "#b9c4ec", [x - b * 1.14, y - u * 1.45, x - b * 0.62, y - u * 1.72, x, y - u * 2.42, x - b * 0.12, y - u * 1.74, x - b * 0.3, y - u * 1.45]);
    zug(c, "#ffd98c", Math.max(1, u * 0.018), [x, y - u * 2.4, x, y - u * 2.54]); rund(c, "#ffe2a0", x, y - u * 2.54, Math.max(1.2, u * 0.03));
    // Das Zifferblatt: gross, hell, damit man die Zeit sieht
    uhr.x = x; uhr.y = y - u * 1.08; uhr.r = u * 0.245;
    schimmer(c, x, uhr.y, uhr.r * 2.6, "255,220,150", 0.6);
    rund(c, "#5b4630", x, uhr.y, uhr.r * 1.1); rund(c, "#fff3d6", x, uhr.y, uhr.r);
    for (let i = 0; i < 12; i += 1) { const w = i * TAU / 12, a = uhr.r * (i % 3 ? 0.8 : 0.68), e = uhr.r * 0.92; zug(c, "#4a3726", uhr.r * (i % 3 ? 0.055 : 0.1), [x + Math.sin(w) * a, uhr.y - Math.cos(w) * a, x + Math.sin(w) * e, uhr.y - Math.cos(w) * e], "butt"); }
  }
  function landMalen() {
    const W = view.cssW, H = view.H, u = view.T, f = Math.min(gl ? 2 : 1, Math.sqrt((gl ? 1.9e6 : 0.6e6) / (W * H))), r = kern.wuerfel(2612);
    const k = leinwand(W * f, H * f), c = k.getContext("2d", { willReadFrequently: !gl });
    c.setTransform(k.width / W, 0, 0, k.height / H, 0, 0);
    const hoehe = Math.min((H - view.frei) * 0.62, u * 1.75);
    const fern = bergkette(c, r, { W, H, fuss: u * 0.5, hoehe, abstand: Math.max(u * 1.5, W / 9), oben: "#8c9bd6", unten: "#2c376f", licht: "rgba(214,224,255,0.5)", schatten: "rgba(26,32,82,0.62)", rau: u * 0.05 });
    const v = c.createLinearGradient(0, H - hoehe * 0.6, 0, H); v.addColorStop(0, "rgba(60,74,140,0)"); v.addColorStop(1, "rgba(74,82,150,0.6)"); c.save(); c.globalCompositeOperation = "source-atop"; c.fillStyle = v; c.fillRect(0, 0, W, H); c.restore();
    const nah = bergkette(c, r, { W, H, fuss: u * 0.3, hoehe: hoehe * 0.5, abstand: Math.max(u * 1.9, W / 7), oben: "#3a4684", unten: "#161d48", licht: "rgba(150,166,224,0.28)", schatten: "rgba(10,14,46,0.5)", rau: u * 0.07 });
    grat = (x) => Math.min(fern(x), nah(x));
    for (let i = 0; i < W / 5; i += 1) { const x = r() * W, y = lerp(nah(x), H, 0.35 + 0.5 * r()); tanne(c, x, y, u * (0.07 + 0.08 * r()), `rgba(${14 + r() * 16 | 0},${20 + r() * 18 | 0},${54 + r() * 24 | 0},0.9)`); }
    // Schneehang, darauf das Dorf
    c.fillStyle = "#6f7dba"; c.beginPath(); c.moveTo(-2, H + 2); for (let x = -2; x <= W + 8; x += 8) c.lineTo(x, H - u * (0.17 + 0.09 * Math.sin(x / (u * 1.7) + 1) + 0.05 * Math.sin(x / (u * 0.6)) + 0.16 * Math.exp(-(((x - W / 2) / (u * 2.1)) ** 2)))); c.lineTo(W + 8, H + 2); c.closePath(); c.fill();
    const sv = c.createLinearGradient(0, H - u * 0.45, 0, H); sv.addColorStop(0, "rgba(40,48,104,0)"); sv.addColorStop(1, "rgba(26,30,80,0.75)"); c.save(); c.globalCompositeOperation = "source-atop"; c.fillStyle = sv; c.fillRect(0, H - u * 0.45, W, u * 0.45); c.restore();
    const reihe = [];
    for (let x = u * 0.2; x < W; x += u * (0.3 + 0.24 * r())) { const d = Math.abs(x - W / 2) / u; if (r() < clamp(1.25 - d * 0.16, 0.22, 1)) reihe.push([x, H - u * (0.05 + 0.24 * r() * Math.exp(-((d / 2.6) ** 2)))]); }
    reihe.sort((a, b) => a[1] - b[1]);
    const zeige = ([x, y]) => { const m = u * (0.15 + 0.07 * r()); if (r() < 0.2) tanne(c, x, y, m * 1.9, "#1a2350"); else haus(c, r, x, y, m * (1.3 + 0.7 * r()), m); };
    reihe.filter(([, y]) => y < H - u * 0.14).forEach(zeige);
    kirche(c, W / 2, H - u * 0.1, u);
    reihe.filter(([, y]) => y >= H - u * 0.14).forEach(zeige);
    // Die Promenade: Mauer, Laternen, Leute
    c.fillStyle = "#1a1f4a"; c.fillRect(0, H - u * 0.055, W, u * 0.055 + 1); c.fillStyle = "#a4b1e0"; c.fillRect(0, H - u * 0.066, W, Math.max(1, u * 0.016));
    for (let x = u * 0.35 * r(); x < W; x += u * (0.42 + 0.1 * r())) { zug(c, "#20264f", Math.max(0.8, u * 0.014), [x, H - u * 0.05, x, H - u * 0.2]); schimmer(c, x, H - u * 0.21, u * 0.17, "255,196,110", 0.8); rund(c, "#fff0c4", x, H - u * 0.21, Math.max(1, u * 0.02)); }
    for (let i = 0; i < W / (u * 0.16); i += 1) { const d = r() - 0.5, x = W / 2 + d * Math.abs(d) * W * 2.2, m = u * (0.055 + 0.02 * r()); rund(c, "#0f1234", x, H - u * 0.05 - m * 0.4, m * 0.24, m * 0.5); rund(c, "#141842", x, H - u * 0.05 - m, m * 0.17); }
    land = k;
    // Die Sterne: nur, wo Himmel ist.
    const q = kern.wuerfel(77);
    for (const s of STERNE) { s.x = q() * W; const y0 = grat(s.x) - 4; s.y = q() * Math.max(10, y0); s.r = 0.6 + 1.3 * q() ** 3; s.a = 0.25 + 0.75 * q(); s.w = q() * TAU; s.f = 0.8 + 2.6 * q(); }
    if (gl) { if (bild.ok && !gl.isContextLost()) landHochladen(); } else zweiDBild.stufe = -1;
  }

  // ---------------------------------------------------------------------------
  // Der Bogen: alle kleinen Bilder auf einer Leinwand, rechts die Wörter
  // ---------------------------------------------------------------------------
  const BB = 2048, BH = 1024;
  const R = {
    halo: [0, 0, 256, 256], stern: [256, 0, 256, 256], ring: [512, 0, 256, 256], reif: [768, 0, 256, 256],
    funke: [0, 260, 256, 32], strich: [260, 260, 32, 64], schein: [296, 260, 32, 128], voll: [336, 264, 24, 24], perle: [368, 260, 64, 64], pfeil: [436, 260, 64, 64], kern: [504, 260, 64, 64], flocke: [572, 260, 64, 64],
    rauch: [640, 260, 192, 192], dampfer: [0, 400, 400, 130], hand0: [0, 540, 230, 300], hand1: [240, 540, 230, 300], aermel: [480, 540, 128, 256],
  };
  const SCHRIFT = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
  "0123456789+".split("").forEach((z, i) => { R[`z${z}`] = [620 + (i % 5) * 78, 540 + Math.floor(i / 5) * 118, 76, 114]; });
  const WOERTER = [...FIGUREN.map((f) => f.name), ...Object.values(ZUTAT)];
  WOERTER.forEach((w, i) => { R[`w${w}`] = [1030 + (i % 2) * 506, 4 + Math.floor(i / 2) * 84, 500, 80]; });
  const WEITE = {};
  let bogen = null;
  function handschuh(c, farbe, dunkel, muster) {
    // Eine Faust im gestrickten Fäustling, der Daumen liegt über dem Draht.
    c.lineJoin = "round";
    const form = new Path2D("M62 118 C52 76 70 30 118 26 C168 22 190 60 186 108 C184 140 176 164 168 182 L74 182 C68 164 65 142 62 118 Z");
    const v = c.createLinearGradient(50, 20, 200, 190); v.addColorStop(0, farbe); v.addColorStop(1, dunkel);
    c.fillStyle = v; c.fill(form);
    c.save(); c.clip(form);
    // Maschen
    c.strokeStyle = "rgba(255,255,255,0.13)"; c.lineWidth = 2;
    for (let y = 30; y < 190; y += 9) for (let x = 50; x < 200; x += 11) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 5, y + 6); c.lineTo(x + 10, y); c.stroke(); }
    // Norwegerband
    c.fillStyle = muster; c.fillRect(40, 128, 170, 5); c.fillRect(40, 168, 170, 5);
    for (let i = 0; i < 6; i += 1) { const x = 62 + i * 25; for (const [a, b] of [[0, -11], [0, 0], [0, 11], [-7, -6], [7, -6], [-7, 6], [7, 6]]) c.fillRect(x + a - 3, 150 + b - 3, 6, 6); }
    c.fillStyle = "rgba(10,8,40,0.28)"; c.beginPath(); c.ellipse(196, 120, 40, 110, 0.12, 0, TAU); c.fill();
    c.restore();
    // Finger angedeutet, Daumen darüber
    c.strokeStyle = "rgba(0,0,0,0.22)"; c.lineWidth = 4; c.lineCap = "round"; for (const y of [62, 88]) { c.beginPath(); c.moveTo(134, y); c.quadraticCurveTo(162, y - 3, 184, y + 4); c.stroke(); }
    const d = new Path2D("M70 120 C62 88 78 62 104 58 C130 55 140 78 128 94 C116 108 104 112 100 132 C96 150 76 146 70 120 Z");
    c.fillStyle = farbe; c.fill(d); c.strokeStyle = "rgba(0,0,0,0.3)"; c.lineWidth = 3; c.stroke(d);
    c.strokeStyle = "rgba(255,255,255,0.35)"; c.lineWidth = 5; c.beginPath(); c.moveTo(84, 82); c.quadraticCurveTo(94, 68, 110, 67); c.stroke();
    // Bündchen mit Schnee
    c.fillStyle = muster; c.beginPath(); c.roundRect(60, 180, 122, 52, 14); c.fill();
    c.strokeStyle = "rgba(60,60,110,0.35)"; c.lineWidth = 4; for (let x = 72; x < 178; x += 13) { c.beginPath(); c.moveTo(x, 186); c.lineTo(x, 226); c.stroke(); }
    c.strokeStyle = "rgba(255,240,210,0.7)"; c.lineWidth = 5; c.beginPath(); c.moveTo(72, 66); c.quadraticCurveTo(86, 34, 122, 31); c.stroke();
  }
  function bogenMalen() {
    if (bogen) return bogen;
    bogen = leinwand(BB, BH);
    const c = bogen.getContext("2d");
    const bei = (n, f) => { const q = R[n]; c.save(); c.translate(q[0], q[1]); c.beginPath(); c.rect(0, 0, q[2], q[3]); c.clip(); f(q[2], q[3]); c.restore(); };
    const strahl = (n, st) => bei(n, (w, h) => { const v = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); for (const [k, a] of st) v.addColorStop(k, `rgba(255,255,255,${a})`); c.fillStyle = v; c.fillRect(0, 0, w, h); });
    strahl("halo", [[0, 1], [0.08, 0.72], [0.2, 0.36], [0.4, 0.13], [0.7, 0.03], [1, 0]]);
    strahl("kern", [[0, 1], [0.34, 1], [0.5, 0.6], [0.72, 0.16], [1, 0]]);
    strahl("flocke", [[0, 1], [0.6, 0.95], [0.85, 0.35], [1, 0]]);
    bei("stern", (w, h) => {
      c.translate(w / 2, h / 2); c.globalCompositeOperation = "lighter";
      for (let i = 0; i < 4; i += 1) { c.save(); c.rotate(i * Math.PI / 4); const l = i % 2 ? 62 : 126, v = c.createLinearGradient(-l, 0, l, 0); v.addColorStop(0, "rgba(255,255,255,0)"); v.addColorStop(0.5, "rgba(255,255,255,1)"); v.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = v; c.beginPath(); c.moveTo(-l, 0); c.quadraticCurveTo(0, i % 2 ? -7 : -10, l, 0); c.quadraticCurveTo(0, i % 2 ? 7 : 10, -l, 0); c.fill(); c.restore(); }
      const v = c.createRadialGradient(0, 0, 0, 0, 0, 40); v.addColorStop(0, "rgba(255,255,255,0.9)"); v.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = v; c.fillRect(-40, -40, 80, 80);
    });
    // ring: eine Druckwelle, innen offen; reif: der scharfe Ring um das Licht (Halbmesser 0.36 des Bilds)
    strahl("ring", [[0, 0], [0.55, 0.0], [0.74, 0.22], [0.8, 0.9], [0.84, 0.5], [1, 0]]);
    bei("reif", (w, h) => { c.strokeStyle = "rgba(255,255,255,0.22)"; c.lineWidth = 34; c.beginPath(); c.arc(w / 2, h / 2, w * 0.36, 0, TAU); c.stroke(); c.lineWidth = 22; c.stroke(); c.strokeStyle = "#fff"; c.lineWidth = 11; c.stroke(); });
    bei("funke", (w, h) => { const v = c.createLinearGradient(0, 0, w, 0); v.addColorStop(0, "rgba(255,255,255,0)"); v.addColorStop(0.6, "rgba(255,255,255,0.75)"); v.addColorStop(0.93, "rgba(255,255,255,1)"); v.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = v; c.beginPath(); c.moveTo(0, h / 2); c.quadraticCurveTo(w * 0.7, 2, w * 0.94, h * 0.26); c.quadraticCurveTo(w, h / 2, w * 0.94, h * 0.74); c.quadraticCurveTo(w * 0.7, h - 2, 0, h / 2); c.fill(); });
    const quer = (n, st) => bei(n, (w, h) => { const v = c.createLinearGradient(0, 0, 0, h); for (const [k, a] of st) { v.addColorStop(0.5 - k / 2, `rgba(255,255,255,${a})`); v.addColorStop(0.5 + k / 2, `rgba(255,255,255,${a})`); } c.fillStyle = v; c.fillRect(0, 0, w, h); });
    quer("strich", [[1, 0], [0.8, 0.06], [0.56, 0.8], [0.4, 1], [0, 1]]);
    quer("schein", [[1, 0], [0.7, 0.05], [0.4, 0.22], [0.2, 0.55], [0, 1]]);
    bei("voll", (w, h) => { c.fillStyle = "#fff"; c.fillRect(0, 0, w, h); });
    bei("perle", (w, h) => { const v = c.createRadialGradient(w * 0.4, h * 0.36, 1, w / 2, h / 2, w * 0.44); v.addColorStop(0, "#fff"); v.addColorStop(0.35, "#f2f4ff"); v.addColorStop(0.8, "#aab0d0"); v.addColorStop(1, "#666c96"); rund(c, "rgba(0,0,20,0.45)", w / 2, h / 2, w * 0.49); rund(c, v, w / 2, h / 2, w * 0.41); });
    bei("pfeil", (w, h) => { c.strokeStyle = "#fff"; c.lineWidth = 11; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); c.moveTo(w * 0.32, h * 0.2); c.lineTo(w * 0.68, h * 0.5); c.lineTo(w * 0.32, h * 0.8); c.stroke(); });
    bei("rauch", (w, h) => { const r = kern.wuerfel(5); for (let i = 0; i < 26; i += 1) { const a = r() * TAU, d = r() * w * 0.24, q = w * (0.1 + 0.14 * r()), x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d, v = c.createRadialGradient(x, y, 0, x, y, q); v.addColorStop(0, "rgba(255,255,255,0.17)"); v.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = v; c.fillRect(0, 0, w, h); } });
    // Der alte Raddampfer mit Lichterketten
    bei("dampfer", (w, h) => {
      const y = h * 0.86; eckForm(c, "#151a40", [w * 0.03, y - 20, w * 0.97, y - 24, w * 0.9, y, w * 0.09, y]); zug(c, "#c7d0f2", 2, [w * 0.04, y - 21, w * 0.96, y - 25]);
      c.fillStyle = "#2a2f5e"; c.fillRect(w * 0.16, y - 44, w * 0.62, 24); c.fillStyle = "#343a6c"; c.fillRect(w * 0.24, y - 62, w * 0.42, 18); c.fillStyle = "#3f1f35"; c.fillRect(w * 0.42, y - 96, 16, 36); c.fillStyle = "#e8d8c0"; c.fillRect(w * 0.42, y - 86, 16, 6);
      rund(c, "#1a1f48", w * 0.45, y - 10, 24, 20); for (let i = 0; i < 7; i += 1) zug(c, "#5b659c", 2, [w * 0.45, y - 10, w * 0.45 + Math.cos(i * 0.9) * 21, y - 10 + Math.sin(i * 0.9) * 17]);
      for (let i = 0; i < 17; i += 1) { c.fillStyle = "#ffd07a"; c.fillRect(w * 0.18 + i * 14.4, y - 38, 8, 10); if (i > 1 && i < 13) c.fillRect(w * 0.18 + i * 14.4, y - 57, 7, 8); }
      const kette = (x0, y0, x1, y1) => { for (let i = 0; i <= 16; i += 1) { const k = i / 16, x = lerp(x0, x1, k), yy = lerp(y0, y1, k) + Math.sin(k * Math.PI) * 10; schimmer(c, x, yy, 7, "255,214,140", 0.9); rund(c, "#fff4d0", x, yy, 1.7); } };
      kette(w * 0.05, y - 26, w * 0.44, y - 104); kette(w * 0.46, y - 104, w * 0.95, y - 30);
    });
    bei("hand0", () => handschuh(c, "#e23b45", "#8f1530", "#fff2e4"));
    bei("hand1", () => handschuh(c, "#2f7fd0", "#17407f", "#eef6ff"));
    bei("aermel", (w, h) => { const v = c.createLinearGradient(0, 0, w, 0); v.addColorStop(0, "#2b3060"); v.addColorStop(0.35, "#1d2148"); v.addColorStop(1, "#0b0d26"); c.fillStyle = v; c.beginPath(); c.moveTo(10, 0); c.lineTo(w - 10, 0); c.quadraticCurveTo(w, h * 0.5, w, h); c.lineTo(0, h); c.quadraticCurveTo(0, h * 0.5, 10, 0); c.fill(); c.strokeStyle = "rgba(160,176,240,0.3)"; c.lineWidth = 4; c.beginPath(); c.moveTo(12, 4); c.quadraticCurveTo(3, h * 0.5, 3, h); c.stroke(); });
    c.textAlign = "center"; c.textBaseline = "alphabetic"; c.lineJoin = "round";
    for (const z of "0123456789+") bei(`z${z}`, (w, h) => { c.font = `700 104px ${SCHRIFT}`; c.fillStyle = "#fff"; c.fillText(z, w / 2, h * 0.79); });
    for (const t of WOERTER) bei(`w${t}`, (w, h) => { c.font = `italic 700 58px ${SCHRIFT}`; c.strokeStyle = "rgba(8,8,40,0.55)"; c.lineWidth = 9; c.strokeText(t, w / 2, h * 0.68); c.fillStyle = "#fff"; c.fillText(t, w / 2, h * 0.68); WEITE[t] = c.measureText(t).width; });
    return bogen;
  }

  // ---------------------------------------------------------------------------
  // Die Stimmung: von der tiefen Nacht über den Pulverdampf um Mitternacht bis
  // in den ersten Morgen. o, u: Himmel oben und am Berg; d: Dunst; l: wie hell
  // das Land.
  // ---------------------------------------------------------------------------
  const STIMMUNG = [
    { s: 0, o: [0.012, 0.028, 0.10], u: [0.085, 0.14, 0.34], d: [0.20, 0.27, 0.50], l: [0.62, 0.68, 0.86] },
    { s: 40, o: [0.022, 0.026, 0.12], u: [0.15, 0.14, 0.38], d: [0.30, 0.26, 0.52], l: [0.66, 0.66, 0.86] },
    { s: 60, o: [0.05, 0.03, 0.16], u: [0.36, 0.17, 0.36], d: [0.62, 0.34, 0.44], l: [0.92, 0.76, 0.82] },
    { s: 85, o: [0.015, 0.06, 0.17], u: [0.08, 0.30, 0.38], d: [0.20, 0.48, 0.50], l: [0.70, 0.86, 0.90] },
    { s: 120, o: [0.05, 0.05, 0.20], u: [0.42, 0.24, 0.42], d: [0.66, 0.42, 0.48], l: [0.90, 0.80, 0.88] },
    { s: 165, o: [0.10, 0.18, 0.40], u: [0.86, 0.50, 0.36], d: [0.92, 0.64, 0.50], l: [1.10, 0.94, 0.90] },
    { s: 230, o: [0.24, 0.42, 0.70], u: [1.0, 0.80, 0.58], d: [1.0, 0.86, 0.72], l: [1.25, 1.15, 1.10] },
  ];
  const JETZT = { o: [0, 0, 0], u: [0, 0, 0], d: [0, 0, 0], l: [0, 0, 0] };
  function stimmungStellen(s) {
    let i = 0; while (i < STIMMUNG.length - 2 && s > STIMMUNG[i + 1].s) i += 1;
    const A = STIMMUNG[i], B = STIMMUNG[i + 1], k = weich((s - A.s) / (B.s - A.s)), n = 1 - 0.55 * state.dunkel;
    for (const f of ["o", "u", "d", "l"]) for (let j = 0; j < 3; j += 1) JETZT[f][j] = lerp(A[f][j], B[f][j], k) * n;
  }

  // ---------------------------------------------------------------------------
  // WebGL 2: Himmel, Ufer und See als ein Rechteck; das Feuerwerk zuerst in ein
  // eigenes Bild, damit sich der See darin spiegeln kann; alles andere als
  // Stapel von Vierecken aus dem Bogen
  // ---------------------------------------------------------------------------
  const VS_SEE = `#version 300 es
  in vec2 aOrt; out vec2 vUv; out vec2 vW; uniform vec4 uMass;
  void main() { vUv = aOrt; vW = vec2((aOrt.x - 0.5) * uMass.x, aOrt.y * uMass.y); gl_Position = vec4(aOrt.x * 2.0 - 1.0, 1.0 - aOrt.y * 2.0, 0.0, 1.0); }`;
  // Einheiten von vW: Breite und Höhe in R; uMass.z das Ufer, uMass.w die Zeit.
  // Zweimal übersetzt: Himmel und Ufer – und der See, der beides spiegelt.
  const fsSee = (see) => `#version 300 es
  ${see ? "#define SEE" : ""}
  precision highp float;
  uniform sampler2D uLand, uFeuer, uRausch;
  uniform vec4 uMass; uniform vec3 uO, uU, uD, uL; uniform vec3 uBlitz[3]; uniform vec3 uBlitzF[3]; uniform vec3 uKerze[2]; uniform vec3 uKerzeF[2]; uniform float uRauch;
  in vec2 vUv; in vec2 vW; out vec4 farbe;
  void main() {
    float H = uMass.z, t = uMass.w; vec2 p = vW;
  #ifdef SEE
    // Im See: was darüber ist, gespiegelt und von kleinen Wellen gebrochen
    float tief = max(0.0, vW.y - H), nahe = tief / (tief + 1.1);
    vec2 wo = vec2(vW.x * mix(0.30, 0.13, nahe), 0.9 * log(1.0 + tief * 2.4));
    float n1 = texture(uRausch, wo * vec2(1.0, 2.6) + vec2(t * 0.011, -t * 0.030)).r;
    float n2 = texture(uRausch, wo * vec2(2.1, 7.4) + vec2(-t * 0.019, t * 0.052)).g;
    float w = (n1 + n2 - 1.0), wolke = n1;
    p = vec2(vW.x + w * (0.10 + 0.34 * nahe), clamp(H - tief * 0.80 - w * (0.10 + 0.55 * nahe), 0.01, H - 0.012));
  #else
    float wolke = texture(uRausch, p * vec2(0.045, 0.075) + vec2(t * 0.0022, 0.0)).r * 0.6 + texture(uRausch, p * vec2(0.11, 0.17) - vec2(t * 0.004, t * 0.001)).g * 0.4;
  #endif
    float k = p.y / H;
    // Himmel mit Dunst, der im Licht der Raketen aufleuchtet
    vec3 col = mix(uO, uU, k * k * 0.9 + 0.1 * k);
    float dunst = (0.10 + 0.55 * uRauch) * smoothstep(0.30, 0.75, wolke) * smoothstep(0.0, 0.45, k + 0.25 * uRauch);
    vec3 schein = vec3(0.0);
    for (int i = 0; i < 3; i++) { vec2 z = p - uBlitz[i].xy; float q = dot(z, z); schein += uBlitzF[i] * (uBlitz[i].z / (1.0 + q * 0.9)); }
    col += uD * dunst + schein * (0.10 + 1.1 * dunst);
  #ifdef SEE
    vec4 ufer = texture(uLand, vec2(p.x / uMass.x + 0.5, k), 1.2 + 3.6 * nahe);
  #else
    vec4 ufer = texture(uLand, vec2(vUv.x, k));
  #endif
    col = col * (1.0 - ufer.a) + ufer.rgb * (uL + schein * 0.9);
  #ifdef SEE
    vec2 f = vec2(p.x / uMass.x + 0.5, 1.0 - k);
    vec3 feuer = 1.1 * texture(uFeuer, f + vec2(0.0, 0.012)).rgb + 0.8 * texture(uFeuer, f + vec2(0.0, -0.03)).rgb;
    float glanz = mix(0.80, 0.40, nahe);
    col = col * glanz * (0.90 + 0.7 * w) + feuer * mix(0.75, 0.42, nahe) + mix(uU, vec3(0.05, 0.10, 0.30), 0.6) * (0.10 + 0.20 * nahe * smoothstep(0.35, 0.8, n1 * 0.6 + n2 * 0.4));
    // Die Kerzen: ein warmer Schein und Glitzer auf den Wellen darunter
    float korn = smoothstep(0.60, 0.92, n2 * 0.75 + n1 * 0.45);
    for (int i = 0; i < 2; i++) { vec2 z = vW - uKerze[i].xy; float q = dot(z, z), s = z.x + w * 0.5; col += uKerzeF[i] * uKerze[i].z * (0.085 / (0.45 + q * 1.3) + korn * exp(-s * s * 4.0) * smoothstep(-0.4, 0.8, z.y) * 0.62 / (1.0 + 0.30 * max(0.0, z.y))); }
    col *= 1.0 - 0.40 * smoothstep(1.6, 5.4, tief);
  #endif
    vec2 r = vUv - 0.5; col *= 1.05 - 0.75 * dot(r, r);
    // Ein Hauch Korn gegen Streifen im Verlauf
    col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5) - 0.5) * 0.012;
    farbe = vec4(col, 1.0);
  }`;
  const VS_STAPEL = `#version 300 es
  in vec2 aOrt; in vec2 aUv; in vec4 aTon; in vec4 aZu; uniform vec2 uBild; out vec2 vUv; out vec4 vTon; out float vZu;
  void main() { vUv = aUv; vTon = aTon; vZu = aZu.x; vec2 s = aOrt / uBild; gl_Position = vec4(s.x * 2.0 - 1.0, 1.0 - s.y * 2.0, 0.0, 1.0); }`;
  const FS_STAPEL = `#version 300 es
  precision mediump float;
  uniform sampler2D uBogen; in vec2 vUv; in vec4 vTon; in float vZu; out vec4 farbe;
  void main() { vec4 c = texture(uBogen, vUv) * vTon.a; farbe = vec4(c.rgb * vTon.rgb, c.a * (1.0 - vZu)); }`;

  const bild = { ok: false, verloren: false, prog: {}, tex: {}, vao: null, puffer: null, seeVao: null, fbo: null, fw: 0, fh: 0 };
  let gl = null, zweiD = null;
  const ECKEN = 4 * 5200, WORTE = 5;
  const F32 = new Float32Array(ECKEN * WORTE), U32 = new Uint32Array(F32.buffer);
  let ecken = 0, tonJetzt = 0xffffffff, zuJetzt = 0;

  function programm(vs, fs, namen) {
    const teil = (art, q) => { const s = gl.createShader(art); gl.shaderSource(s, q); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) || "Shader"); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, teil(gl.VERTEX_SHADER, vs)); gl.attachShader(p, teil(gl.FRAGMENT_SHADER, fs));
    ["aOrt", "aUv", "aTon", "aZu"].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) || "Programm");
    const u = { p }; for (const n of namen) u[n] = gl.getUniformLocation(p, n);
    return u;
  }
  function textur(was, { wdh = false, mip = false } = {}) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    const c = was instanceof HTMLCanvasElement;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, c);
    if (c) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, was);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, was.b, was.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, was.d);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const r = wdh ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, r); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, r);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    return t;
  }
  // Kachelbares Rauschen: zwei verschiedene Wolken und ein feines Korn.
  let rauschDaten = null;
  function rauschMalen() {
    if (rauschDaten) return rauschDaten;
    const n = 256, d = new Uint8Array(n * n * 4), r = kern.wuerfel(77);
    const lage = (q) => { const w = new Float32Array(q * q); for (let i = 0; i < w.length; i += 1) w[i] = r(); return (x, y) => { const X0 = x * q / n, Y0 = y * q / n, i = Math.floor(X0), j = Math.floor(Y0); let a = X0 - i, b = Y0 - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const p = (u, v) => w[(v % q) * q + (u % q)]; return (p(i, j) * (1 - a) + p(i + 1, j) * a) * (1 - b) + (p(i, j + 1) * (1 - a) + p(i + 1, j + 1) * a) * b; }; };
    const wolke = () => { const l = [4, 8, 16, 32, 64].map(lage), f = new Float32Array(n * n); let lo = 9, hi = -9; for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) { let v = 0, k = 0.5; for (const q of l) { v += q(x, y) * k; k *= 0.52; } f[y * n + x] = v; if (v < lo) lo = v; if (v > hi) hi = v; } return f.map((v) => (v - lo) / (hi - lo)); };
    const a = wolke(), b = wolke();
    for (let i = 0; i < n * n; i += 1) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = r() * 255; d[i * 4 + 3] = 255; }
    rauschDaten = { b: n, h: n, d };
    return rauschDaten;
  }
  function grafikBauen() {
    bild.prog.see = [false, true].map((see) => programm(VS_SEE, fsSee(see), ["uMass", "uLand", "uFeuer", "uRausch", "uO", "uU", "uD", "uL", "uBlitz", "uBlitzF", "uKerze", "uKerzeF", "uRauch"]));
    bild.prog.stapel = programm(VS_STAPEL, FS_STAPEL, ["uBild", "uBogen"]);
    bild.tex.bogen = textur(bogenMalen(), { mip: true });
    bild.tex.rausch = textur(rauschMalen(), { wdh: true, mip: true });
    bild.tex.land = null; bild.tex.feuer = null; bild.fbo = null; bild.fw = 0;
    bild.seeVao = gl.createVertexArray(); gl.bindVertexArray(bild.seeVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    bild.vao = gl.createVertexArray(); gl.bindVertexArray(bild.vao);
    bild.puffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bild.puffer); gl.bufferData(gl.ARRAY_BUFFER, F32.byteLength, gl.DYNAMIC_DRAW);
    const w = WORTE * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, w, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, w, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, w, 12);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, w, 16);
    const ix = new Uint16Array(ECKEN / 4 * 6); for (let i = 0, k = 0; i < ECKEN; i += 4, k += 6) { ix[k] = i; ix[k + 1] = i + 1; ix[k + 2] = i + 2; ix[k + 3] = i; ix[k + 4] = i + 2; ix[k + 5] = i + 3; }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    bild.ok = true;
    if (land) landHochladen();
  }
  function landHochladen() { if (bild.tex.land) gl.deleteTexture(bild.tex.land); bild.tex.land = textur(land, { mip: true }); }
  function feuerBild() {
    const fw = Math.max(16, Math.min(720, Math.round(view.pw * 0.4))), fh = Math.max(16, Math.round(fw * view.H / view.cssW));
    if (bild.fbo && bild.fw === fw && bild.fh === fh) return;
    if (bild.tex.feuer) gl.deleteTexture(bild.tex.feuer);
    bild.tex.feuer = textur({ b: fw, h: fh, d: null });
    bild.fbo ||= gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, bild.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, bild.tex.feuer, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    bild.fw = fw; bild.fh = fh;
  }
  function grafikStarten() {
    canvas = document.createElement("canvas");
    canvas.className = "wun-canvas";
    canvas.setAttribute("aria-hidden", "true");
    // ?ohne-webgl=1 zeigt das einfachere Bild (für die Prüfung).
    const ohne = new URLSearchParams(window.location.search).get("ohne-webgl") === "1";
    try {
      gl = ohne ? null : canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
      if (gl) grafikBauen();
    } catch (fehler) {
      console.error(fehler);
      gl = null; bild.ok = false;
      canvas = canvas.cloneNode(false);
    }
    if (!gl) { bogenMalen(); zweiD = canvas.getContext("2d", { alpha: false }); return; }
    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); bild.ok = false; bild.verloren = true; });
    canvas.addEventListener("webglcontextrestored", () => { try { grafikBauen(); bild.verloren = false; } catch (fehler) { console.warn(fehler); } });
  }
  // Malt ein Rechner WebGL ohne Grafikkarte, bleibt es auch mit wenig
  // Bildpunkten zäh: Dann nimmt die nächste Runde die 2D-Leinwand.
  function auf2d() {
    const neu = canvas.cloneNode(false);
    canvas.replaceWith(neu); canvas = neu;
    gl = null; bild.ok = false;
    zweiD = canvas.getContext("2d", { alpha: false });
    Object.assign(view, { zaeh: 0, guete: 1, langsam: 0, schnell: 0, vorher: 0, cssW: 0, schnitt: 0.016 });
    land = null;
  }

  // Der Pinsel: Farbe, dann Vierecke aus dem Bogen (CSS-Bildpunkte). zu: 0 deckt,
  // 1 leuchtet dazu.
  const TON = { r: 1, g: 1, b: 1, a: 1, zu: 0 };
  const b8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);
  function farbe(r, gg, b, a = 1, zu = 0) {
    if (gl) { tonJetzt = ((b8(a) << 24) | (b8(b) << 16) | (b8(gg) << 8) | b8(r)) >>> 0; zuJetzt = b8(zu); } else { TON.r = r; TON.g = gg; TON.b = b; TON.a = clamp(a, 0, 1); TON.zu = zu; }
  }
  const UX = 65535 / BB, UY = 65535 / BH;
  function ecke(x, y, u, v) { const i = ecken * WORTE; F32[i] = x; F32[i + 1] = y; U32[i + 2] = ((v << 16) | u) >>> 0; U32[i + 3] = tonJetzt; U32[i + 4] = zuJetzt; ecken += 1; }
  function viereck(q, x, y, ax, ay, bx, by) {
    if (!gl) { viereck2d(q, x, y, ax, ay, bx, by); return; }
    if (ecken + 4 > ECKEN) return;
    const a = ((q[0] + 0.6) * UX) | 0, b = ((q[0] + q[2] - 0.6) * UX) | 0, c = ((q[1] + 0.6) * UY) | 0, d = ((q[1] + q[3] - 0.6) * UY) | 0;
    ecke(x, y, a, c); ecke(x + ax, y + ay, b, c); ecke(x + ax + bx, y + ay + by, b, d); ecke(x + bx, y + by, a, d);
  }
  const mitte = (q, x, y, w, h) => viereck(q, x - w / 2, y - h / 2, w, 0, 0, h);
  const punkt = (q, x, y, r) => viereck(q, x - r, y - r, 2 * r, 0, 0, 2 * r);
  function gedreht(q, x, y, w, h, rad) { const c = Math.cos(rad), s = Math.sin(rad), lx = -w / 2, ly = -h / 2; viereck(q, x + lx * c - ly * s, y + lx * s + ly * c, w * c, w * s, -h * s, h * c); }
  // Ein Streif von (x, y) in die Richtung (dx, dy), Breite b; der helle Kopf liegt am Ende.
  function streif(x, y, dx, dy, b) { const l = Math.hypot(dx, dy) || 1, nx = -dy / l * b, ny = dx / l * b; viereck(R.funke, x - nx / 2, y - ny / 2, dx, dy, nx, ny); }
  function wort(t, x, y, h) { const q = R[`w${t}`]; if (q) mitte(q, x, y, h * q[2] / q[3], h); }

  // Ein Linienzug durch n Punkte (BX, BY), Breite b, in einer Farbe – oder mit
  // einer eigenen je Punkt (BC, fertig verpackt). Die Stösse sind auf Gehrung.
  const LMAX = 260;
  const BX = new Float32Array(LMAX), BY = new Float32Array(LMAX), BC = new Uint32Array(LMAX), BBR = new Float32Array(LMAX), NX = new Float32Array(LMAX), NY = new Float32Array(LMAX);
  function linienzug(n, b, q = R.strich, zu = false, je = false) {
    if (n < 2) return;
    if (!gl) { linie2d(n, b, q, zu, je); return; }
    if (ecken + 4 * n > ECKEN) return;
    for (let i = 0; i < n; i += 1) {
      const v = i ? i - 1 : zu ? n - 1 : -1, z = i < n - 1 ? i + 1 : zu ? 0 : -1;
      let ax = 0, ay = 0, bx = 0, by = 0;
      if (v >= 0) { ax = BX[i] - BX[v]; ay = BY[i] - BY[v]; const l = Math.hypot(ax, ay) || 1; ax /= l; ay /= l; }
      if (z >= 0) { bx = BX[z] - BX[i]; by = BY[z] - BY[i]; const l = Math.hypot(bx, by) || 1; bx /= l; by /= l; }
      if (v < 0) { ax = bx; ay = by; } if (z < 0) { bx = ax; by = ay; }
      let mx = -(ay + by), my = ax + bx; const l = Math.hypot(mx, my);
      if (l < 0.2) { mx = -ay; my = ax; } else { mx /= l; my /= l; const c = Math.max(0.5, -ay * mx + ax * my); mx /= c; my /= c; }
      NX[i] = mx; NY[i] = my;
    }
    const ux = ((q[0] + q[2] / 2) * UX) | 0, va = ((q[1] + 0.6) * UY) | 0, vb = ((q[1] + q[3] - 0.6) * UY) | 0, t = tonJetzt;
    for (let i = 0; i < (zu ? n : n - 1); i += 1) {
      const j = (i + 1) % n, h = (je ? BBR[i] : b) / 2, k = (je ? BBR[j] : b) / 2;
      if (je) tonJetzt = BC[i];
      ecke(BX[i] + NX[i] * h, BY[i] + NY[i] * h, ux, va);
      if (je) tonJetzt = BC[j];
      ecke(BX[j] + NX[j] * k, BY[j] + NY[j] * k, ux, va); ecke(BX[j] - NX[j] * k, BY[j] - NY[j] * k, ux, vb);
      if (je) tonJetzt = BC[i];
      ecke(BX[i] - NX[i] * h, BY[i] - NY[i] * h, ux, vb);
    }
    tonJetzt = t;
  }
  const packen = (r, gg, b, a) => ((b8(a) << 24) | (b8(b) << 16) | (b8(gg) << 8) | b8(r)) >>> 0;

  function stapelLaden() {
    gl.bindVertexArray(bild.vao); gl.bindBuffer(gl.ARRAY_BUFFER, bild.puffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, U32, 0, ecken * WORTE);
  }
  function stapelMalen(h) {
    if (!ecken) return;
    const P = bild.prog.stapel; gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bild.tex.bogen); gl.uniform1i(P.uBogen, 0);
    gl.uniform2f(P.uBild, view.cssW, h);
    gl.bindVertexArray(bild.vao); gl.enable(gl.BLEND); gl.drawElements(gl.TRIANGLES, (ecken / 4) * 6, gl.UNSIGNED_SHORT, 0);
  }
  const BL = new Float32Array(9), BF = new Float32Array(9), KZ = new Float32Array(6), KF = new Float32Array(6);
  // Der Himmel liegt schon im Stapel: erst klein für die Spiegelung, dann
  // Ufer und See, dann derselbe Stapel scharf darüber.
  function seeZeigen() {
    feuerBild(); stapelLaden();
    gl.bindFramebuffer(gl.FRAMEBUFFER, bild.fbo); gl.viewport(0, 0, bild.fw, bild.fh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    stapelMalen(view.H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, view.pw, view.ph);
    gl.disable(gl.BLEND); gl.bindVertexArray(bild.seeVao);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bild.tex.land); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, bild.tex.feuer); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, bild.tex.rausch);
    const ufer = Math.round(view.ph * (1 - view.H / view.cssH));
    gl.enable(gl.SCISSOR_TEST);
    bild.prog.see.forEach((P, see) => {
      gl.useProgram(P.p); gl.scissor(0, see ? 0 : ufer, view.pw, see ? ufer : view.ph - ufer);
      gl.uniform1i(P.uLand, 0); gl.uniform1i(P.uFeuer, 1); gl.uniform1i(P.uRausch, 2);
      gl.uniform4f(P.uMass, view.cssW / view.R, view.cssH / view.R, view.H / view.R, state.zeit % 900);
      gl.uniform3fv(P.uO, JETZT.o); gl.uniform3fv(P.uU, JETZT.u); gl.uniform3fv(P.uD, JETZT.d); gl.uniform3fv(P.uL, JETZT.l); gl.uniform1f(P.uRauch, state.rauch);
      gl.uniform3fv(P.uBlitz, BL); gl.uniform3fv(P.uBlitzF, BF); if (P.uKerze) { gl.uniform3fv(P.uKerze, KZ); gl.uniform3fv(P.uKerzeF, KF); }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
    gl.disable(gl.SCISSOR_TEST);
    stapelMalen(view.cssH);
    ecken = 0;
  }

  // ---------------------------------------------------------------------------
  // Ohne WebGL: Himmel, Ufer und Spiegelung einmal gemalt (alle paar Sekunden
  // neu, wenn die Stimmung wechselt), die Vierecke einzeln
  // ---------------------------------------------------------------------------
  const zweiDBild = { c: null, stufe: -1 };
  const rgb = (f, k = 1) => `rgb(${b8(f[0] * k)},${b8(f[1] * k)},${b8(f[2] * k)})`;
  function see2d(sek) {
    const Q = zweiDBild, stufe = Math.floor(sek / 8) + (state.dunkel > 0.5 ? 1000 : 0), m = view.pw / view.cssW;
    if (Q.stufe !== stufe || !Q.c || Q.c.width !== view.pw) {
      Q.stufe = stufe; Q.c = leinwand(view.pw, view.ph);
      const c = Q.c.getContext("2d"), H = view.H, W = view.cssW; c.setTransform(m, 0, 0, m, 0, 0);
      let v = c.createLinearGradient(0, 0, 0, H); v.addColorStop(0, rgb(JETZT.o)); v.addColorStop(0.6, rgb([0, 1, 2].map((i) => lerp(JETZT.o[i], JETZT.u[i], 0.45)))); v.addColorStop(1, rgb(JETZT.u)); c.fillStyle = v; c.fillRect(0, 0, W, H + 1);
      c.drawImage(land, 0, 0, W, H);
      c.save(); c.translate(0, 2 * H); c.scale(1, -1); c.beginPath(); c.rect(0, 2 * H - view.cssH, W, view.cssH - H); c.clip(); c.fillStyle = v; c.fillRect(0, 0, W, H + 1); c.drawImage(land, 0, 0, W, H); if (view.cssH > 2 * H) { c.fillStyle = rgb(JETZT.o); c.fillRect(0, 2 * H - view.cssH, W, view.cssH - 2 * H + 1); } c.restore();
      v = c.createLinearGradient(0, H, 0, view.cssH); v.addColorStop(0, "rgba(4,8,26,0.36)"); v.addColorStop(0.5, "rgba(4,8,26,0.72)"); v.addColorStop(1, "rgba(3,5,18,0.88)"); c.fillStyle = v; c.fillRect(0, H, W, view.cssH - H);
      const r = kern.wuerfel(9); for (let i = 0; i < 90; i += 1) { const y = H + (view.cssH - H) * r() ** 1.6, l = (6 + 50 * r()) * (0.3 + (y - H) / (view.cssH - H)); c.fillStyle = `rgba(170,190,255,${0.03 + 0.05 * r()})`; c.fillRect(r() * W - l / 2, y, l, 1.4); }
    }
    const c = zweiD; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.drawImage(Q.c, 0, 0);
  }
  // Weisse Lichter werden je Farbe einmal getönt und aufgehoben.
  const getoent = new Map();
  function getoentes(q) {
    const r = Math.min(15, Math.round(TON.r * 15)), gg = Math.min(15, Math.round(TON.g * 15)), b = Math.min(15, Math.round(TON.b * 15));
    if (r === 15 && gg === 15 && b === 15) return null;
    const key = (q[0] * 2048 + q[1]) * 4096 + (r << 8 | gg << 4 | b);
    let c = getoent.get(key); if (c) return c;
    if (getoent.size > 260) getoent.clear();
    const f = Math.min(1, 128 / Math.max(q[2], q[3])); c = leinwand(q[2] * f, q[3] * f);
    const x = c.getContext("2d"); x.drawImage(bogenMalen(), q[0], q[1], q[2], q[3], 0, 0, c.width, c.height);
    x.globalCompositeOperation = "multiply"; x.fillStyle = `rgb(${r * 17}, ${gg * 17}, ${b * 17})`; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = "destination-in"; x.drawImage(bogenMalen(), q[0], q[1], q[2], q[3], 0, 0, c.width, c.height);
    getoent.set(key, c); return c;
  }
  function viereck2d(q, x, y, ax, ay, bx, by) {
    if (TON.a <= 0.01) return;
    const c = zweiD, m = view.pw / view.cssW;
    c.globalAlpha = TON.a; c.globalCompositeOperation = TON.zu > 0.5 ? "lighter" : "source-over";
    c.setTransform(ax * m, ay * m, bx * m, by * m, x * m, y * m);
    const t = getoentes(q);
    if (t) c.drawImage(t, 0, 0, 1, 1); else c.drawImage(bogenMalen(), q[0], q[1], q[2], q[3], 0, 0, 1, 1);
  }
  function linie2d(n, b, q, zu, je) {
    const c = zweiD, m = view.pw / view.cssW, breit = q === R.schein ? 0.5 : 0.62;
    c.setTransform(m, 0, 0, m, 0, 0); c.globalCompositeOperation = TON.zu > 0.5 ? "lighter" : "source-over"; c.lineJoin = "round"; c.lineCap = "round";
    if (!je) { c.globalAlpha = TON.a * (q === R.schein ? 0.35 : 1); c.strokeStyle = rgb([TON.r, TON.g, TON.b]); c.lineWidth = b * breit; c.beginPath(); c.moveTo(BX[0], BY[0]); for (let i = 1; i < n; i += 1) c.lineTo(BX[i], BY[i]); if (zu) c.closePath(); c.stroke(); return; }
    for (let i = 0; i < n - 1; i += 4) { const z = BC[i]; c.globalAlpha = (z >>> 24) / 255 * (q === R.schein ? 0.35 : 1); c.strokeStyle = `rgb(${z & 255},${z >>> 8 & 255},${z >>> 16 & 255})`; c.lineWidth = Math.max(0.5, BBR[i] * breit); c.beginPath(); c.moveTo(BX[i], BY[i]); for (let j = i + 1; j <= Math.min(n - 1, i + 4); j += 1) c.lineTo(BX[j], BY[j]); c.stroke(); }
  }

  // ---------------------------------------------------------------------------
  // Teilchen, Ringe, Zahlen (gedeckelt, wiederverwendet; CSS-Pixel)
  // ---------------------------------------------------------------------------
  const TEILE = Array.from({ length: 240 }, () => ({ art: 0, x: 0, y: 0, vx: 0, vy: 0, leben: 0, dauer: 1, r: 2, w: 0, cr: 1, cg: 1, cb: 1 }));
  let teilNr = 0;
  const FUNKE = 0, RAUCH = 1, GLUT = 2;
  function teil(art, x, y, vx, vy, dauer, r, cr, cg, cb) {
    const p = TEILE[teilNr]; teilNr = (teilNr + 1) % TEILE.length;
    p.art = art; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.leben = dauer; p.dauer = dauer; p.r = r; p.w = Math.random() * TAU; p.cr = cr; p.cg = cg; p.cb = cb;
  }
  function teileTakt(dt) {
    const m = view.R;
    for (const p of TEILE) {
      if (p.leben <= 0) continue;
      p.leben -= dt;
      const k = Math.exp(-(p.art === RAUCH ? 1.1 : p.art === GLUT ? 1.4 : 2.6) * dt); p.vx *= k; p.vy *= k;
      p.vy += (p.art === RAUCH ? -0.3 : p.art === GLUT ? 1.5 : 4.2) * m * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
  }
  function zeichneTeile() {
    for (const p of TEILE) {
      if (p.leben <= 0) continue;
      const k = p.leben / p.dauer;
      if (p.art === FUNKE) { farbe(p.cr, p.cg, p.cb, Math.min(1, k * 1.7), 1); const l = 0.045; streif(p.x - p.vx * l, p.y - p.vy * l, p.vx * l, p.vy * l, p.r * 1.6); }
      else if (p.art === GLUT) { farbe(p.cr, p.cg, p.cb, Math.min(1, k * 1.6) * (0.6 + 0.4 * Math.random()), 1); punkt(R.kern, p.x, p.y, p.r * (0.6 + k)); }
      else { farbe(p.cr, p.cg, p.cb, 0.55 * k * Math.min(1, (1 - k) * 8), 0); const r = p.r * (2.2 - 1.2 * k); gedreht(R.rauch, p.x, p.y, 2 * r, 2 * r, p.w + (1 - k)); }
    }
  }
  const RINGE = Array.from({ length: 12 }, () => ({ x: 0, y: 0, r: 10, t0: -9, d: 0.5, cr: 1, cg: 1, cb: 1 }));
  let ringNr = 0;
  function ringAuf(x, y, r, c, d = 0.5) { const q = RINGE[ringNr]; ringNr = (ringNr + 1) % RINGE.length; q.x = x; q.y = y; q.r = r; q.t0 = state.zeit; q.d = d; q.cr = c[0]; q.cg = c[1]; q.cb = c[2]; }
  function zeichneRinge() {
    for (const q of RINGE) { const t = (state.zeit - q.t0) / q.d; if (t < 0 || t > 1) continue; const e = 1 - (1 - t) ** 3; farbe(q.cr, q.cg, q.cb, (1 - t) ** 1.4 * 0.9, 1); punkt(R.ring, q.x, q.y, q.r * (0.25 + e) / 0.8); }
  }
  const ZAHLEN = Array.from({ length: 10 }, () => ({ n: 0, x: 0, y: 0, h: 20, t0: -9, d: 1, c: PERLE[3] }));
  let zahlNr = 0;
  function zahl(n, x, y, h, d = 1.1, c = PERLE[3]) { const z = ZAHLEN[zahlNr]; zahlNr = (zahlNr + 1) % ZAHLEN.length; Object.assign(z, { n, x: clamp(x, h, view.cssW - h), y: Math.max(y, view.frei + h * 0.7), h, d, c, t0: state.zeit }); }
  function zeichneZahlen() {
    for (const z of ZAHLEN) {
      const t = state.zeit - z.t0; if (t < 0 || t > z.d) continue;
      const k = t / z.d, h = z.h * (t < 0.1 ? 0.4 + 8 * t : 1 + 0.2 * Math.exp(-(t - 0.1) * 12)), b = h * 0.56, s = `+${z.n}`; let x = z.x - (s.length - 1) * b / 2; const y = z.y - z.h * 0.5 * (1 - (1 - k) ** 2);
      for (const c of s) { farbe(0.03, 0.03, 0.16, 0.6 * Math.min(1, (1 - k) * 3), 0); mitte(R[`z${c}`], x + 1.5, y + 2, h * 0.68, h * 1.02); farbe(z.c[0], z.c[1], z.c[2], Math.min(1, (1 - k) * 3), 0); mitte(R[`z${c}`], x, y, h * 0.667, h); x += b; }
    }
  }

  // ---------------------------------------------------------------------------
  // Feuerwerk. Eine Rakete steigt von (x0, y0) nach (x1, y1) und zerplatzt in
  // ihrer Form: der gezeichneten Figur (dx, dy, wie genau dort) oder, bei den
  // Raketen aus dem Dorf, einer Kugel.
  // ---------------------------------------------------------------------------
  const FMAX = 60;
  const RAKETEN = Array.from({ length: 18 }, () => ({ da: false, t0: 0, steig: 0.5, x0: 0, y0: 0, x1: 0, y1: 0, n: 0, form: new Float32Array(FMAX * 3), r: 50, c: [1, 1, 1], c2: [1, 1, 1], eigen: false, gold: false, plus: 0, guete: 1, platzt: false, lang: 1.9, w: 0 }));
  let raketeNr = 0;
  const BUNT = [[[1, 0.76, 0.32], [1, 0.36, 0.28], [1, 0.52, 0.72], [1, 0.60, 0.22]], [[0.38, 0.86, 1], [0.46, 1, 0.56], [0.74, 0.56, 1], [0.60, 0.80, 1]]];
  function rakete(o) {
    let q = null;
    for (let i = 0; i < RAKETEN.length; i += 1) { const z = RAKETEN[(raketeNr + i) % RAKETEN.length]; if (!z.da) { q = z; raketeNr = (raketeNr + i + 1) % RAKETEN.length; break; } }
    if (!q) { if (!o.eigen) return null; q = RAKETEN.find((z) => !z.eigen) || RAKETEN[raketeNr]; }
    Object.assign(q, { da: true, t0: state.zeit, steig: 0.5, gold: false, plus: 0, guete: 1, platzt: false, lang: 1.9, w: Math.random() * TAU, eigen: false }, o);
    return q;
  }
  // Aus dem Weg einer Runde (x, y, genau …) wird das Bild am Himmel.
  function figurRakete(e) {
    const w = e.weg, m = w.length / 3, h = e.h; if (m < 6) return;
    const q = rakete({ eigen: true, gold: e.ganz, plus: e.plus, guete: e.guete, steig: 0.5, lang: e.ganz ? 2.3 : 1.9 });
    if (!q) return;
    const offen = FIGUREN[e.seg.f].id === "linie", n = offen ? 40 : FMAX; q.n = n;
    for (let i = 0; i < n; i += 1) {
      const k = i / n * (m - (offen ? 1 : 0)), a = Math.floor(k) % m, b = (a + 1) % m, u = k - Math.floor(k);
      q.form[i * 3] = lerp(w[a * 3], w[b * 3], u) - (h ? 1 : -1) * K.MITTE; q.form[i * 3 + 1] = lerp(w[a * 3 + 1], w[b * 3 + 1], u); q.form[i * 3 + 2] = lerp(w[a * 3 + 2], w[b * 3 + 2], u);
    }
    const oben = view.frei + 6, unten = view.H - view.T * 0.35, platz = unten - oben, r = Math.min(view.R * 1.08, platz * 0.38) * (0.7 + 0.3 * e.guete + (e.ganz ? 0.14 : 0)), seite = h ? 1 : -1;
    const innen = view.R * 0.62 + r * 0.5, aussen = Math.max(innen + 1, Math.min(view.cssW / 2 - r * 1.04, view.R * 3.6));
    q.r = r; q.x0 = X(w[w.length - 3]); q.y0 = Y(w[w.length - 2]);
    q.x1 = view.mx + seite * lerp(innen, aussen, Math.random()); q.y1 = lerp(oben + r * 1.02, Math.max(oben + r * 1.05, unten - r * 0.9), Math.random() ** 1.3);
    const f = BUNT[h][(Math.random() * 4) | 0]; q.c = e.ganz ? [1, 0.84, 0.42] : f; q.c2 = e.ganz ? [1, 1, 0.9] : BUNT[h][(Math.random() * 4) | 0];
    ton("wunderkerzen.rakete", { laut: 0.28 + 0.3 * e.guete, hoehe: (h ? 1.12 : 0.94) * (0.95 + Math.random() * 0.1) }, 0);
  }
  function dorfRakete(gross = 0.5, xx = null) {
    const r = view.R * (0.26 + 0.6 * gross) * (0.7 + 0.5 * Math.random()), oben = view.frei + 4, x = xx ?? Math.random() * view.cssW;
    const q = rakete({ steig: 0.55 + 0.3 * Math.random(), lang: 1.5 + 0.8 * gross, guete: 0.8 }); if (!q) return;
    q.r = r; q.x0 = x + (Math.random() - 0.5) * r; q.y0 = view.H; q.x1 = x; q.y1 = lerp(oben + r * 0.8, view.H - view.T * (0.9 + 0.6 * Math.random()), clamp(Math.random() * 0.8 + 0.5 * (1 - gross), 0, 1));
    const n = Math.round(22 + 22 * gross); q.n = n; const art = Math.random();
    for (let i = 0; i < n; i += 1) { const w = i * 2.39996, d = art < 0.4 ? (i % 3 ? 1 : 0.5) : Math.sqrt((i + 0.6) / n); q.form[i * 3] = Math.cos(w) * d; q.form[i * 3 + 1] = Math.sin(w) * d; q.form[i * 3 + 2] = 0.9; }
    q.c = BUNT[(Math.random() * 2) | 0][(Math.random() * 4) | 0]; q.c2 = BUNT[(Math.random() * 2) | 0][(Math.random() * 4) | 0];
  }
  function raketenTakt() {
    for (const q of RAKETEN) {
      if (!q.da) continue;
      const t = state.zeit - q.t0;
      if (!q.platzt && t >= q.steig) {
        q.platzt = true; state.rauch = Math.min(1, state.rauch + 0.02);
        if (q.eigen) {
          ton("wunderkerzen.knall", { laut: (q.gold ? 0.85 : 0.42 + 0.22 * q.guete), hoehe: (q.gold ? 0.86 : 1.02) * (0.94 + Math.random() * 0.12), gold: q.gold }, 0);
          if (q.plus) zahl(q.plus, q.x1, q.y1, Math.max(24, view.R * 0.44));
          if (q.gold) state.stoss = Math.max(state.stoss, 0.35);
        } else if (state.phase !== "bereit") ton("wunderkerzen.fern", { laut: 0.16 + 0.3 * q.r / view.R, hoehe: 0.85 + Math.random() * 0.35 }, 90);
      }
      if (t > q.steig + q.lang) q.da = false;
    }
  }
  function zeichneRaketen() {
    let nr = 0; BL.fill(0); BF.fill(0);
    for (const q of RAKETEN) {
      if (!q.da) continue;
      const t = state.zeit - q.t0;
      if (t < q.steig) {
        const k = t / q.steig, e = 1 - (1 - k) ** 1.8, v = Math.max(0, k - 0.16), f = 1 - (1 - v) ** 1.8, bx = Math.sin(k * 9 + q.w) * 2 * (1 - k), x = lerp(q.x0, q.x1, e) + bx, y = lerp(q.y0, q.y1, e), xx = lerp(q.x0, q.x1, f), yy = lerp(q.y0, q.y1, f), s = q.eigen ? 1 : 0.5;
        farbe(1, 0.78, 0.42, 0.85 * s, 1); streif(xx, yy, x - xx, y - yy, (q.eigen ? 7 : 4) * view.R / 80);
        farbe(1, 0.93, 0.7, s, 1); punkt(R.halo, x, y, view.R * 0.16 * (q.eigen ? 1 : 0.5));
        if (q.eigen && Math.random() < 0.5) teil(GLUT, x, y, (Math.random() - 0.5) * 40, 20 + Math.random() * 40, 0.4, 1.3, 1, 0.7, 0.3);
        continue;
      }
      // Der Knall: Die Sterne schiessen hinaus, bremsen ab und sinken dann
      // langsam, jeder mit einem Schweif aus Glut.
      const s = t - q.steig, k = Math.min(1, s / 0.62), e = 1 - (1 - k) ** 3, zur = s < 0.5 ? 0.075 : 0.075 + 0.5 * Math.min(1, (s - 0.5) * 1.6), sv = Math.max(0, s - zur), ev = 1 - (1 - Math.min(1, sv / 0.62)) ** 3, g0 = view.R * (q.eigen ? 0.115 : 0.09), fall = s * s * g0, fv = sv * sv * g0;
      const lang = q.lang, aus = s < lang * 0.42 ? 1 : 1 - (s - lang * 0.42) / (lang * 0.58), weiss = Math.max(0, 1 - s * 3.4), dick = (q.gold ? 1.45 : q.eigen ? 1.25 : 0.8) * clamp(view.R / 80, 0.75, 1.5);
      const blitz = Math.exp(-s * 5) * (q.gold ? 1.6 : q.eigen ? 0.6 + 0.5 * q.guete : 0.5) * q.r / view.R;
      if (blitz > 0.02) {
        farbe(q.c[0], q.c[1], q.c[2], blitz * 0.5, 1); punkt(R.halo, q.x1, q.y1, q.r * 1.9);
        const i = nr % 3; nr += 1; if (blitz > BL[i * 3 + 2]) { BL[i * 3] = (q.x1 - view.cssW / 2) / view.R; BL[i * 3 + 1] = q.y1 / view.R; BL[i * 3 + 2] = blitz * (ruhig() ? 0.4 : 1); for (let j = 0; j < 3; j += 1) BF[i * 3 + j] = 0.35 + 0.65 * q.c[j]; }
      }
      for (let i = 0; i < q.n; i += 1) {
        const p = q.form[i * 3 + 2], dx = q.form[i * 3] * q.r, dy = -q.form[i * 3 + 1] * q.r, matt = q.eigen && p < 0.4, f2 = matt ? 2.2 : 0.8 + 0.4 * ((i * 7 % 5) / 4);
        const x = q.x1 + dx * e, y = q.y1 + dy * e + fall * f2, c = i % 3 === 0 ? q.c2 : q.c;
        let a = aus * (matt ? 0.28 + p * 0.6 : 1); if (s > 0.6) a *= 0.62 + 0.38 * Math.sin(state.zeit * 24 + i * 2.3 + q.w); if (a <= 0.02) continue;
        const cr = lerp(matt ? 0.8 : c[0], 1, weiss), cg = lerp(matt ? 0.3 : c[1], 1, weiss), cb = lerp(matt ? 0.18 : c[2], 1, weiss);
        const vx = x - (q.x1 + dx * ev), vy = y - (q.y1 + dy * ev + fv * f2);
        if (vx * vx + vy * vy > 5) { const z = s < 0.5 ? 1.35 : 1, gl2 = clamp((s - 0.4) * 2, 0, 0.7); farbe(lerp(cr, 1, gl2), lerp(cg, 0.62, gl2), lerp(cb, 0.24, gl2), a * 0.85, 1); streif(x - vx * z, y - vy * z, vx * z, vy * z, (s < 0.5 ? 3.6 : 3) * dick); }
        farbe(cr, cg, cb, a, 1); punkt(R.kern, x, y, (matt ? 1.5 : 2.4) * dick); if (!matt) { farbe(c[0], c[1], c[2], a * (q.eigen ? 0.42 : 0.24), 1); punkt(R.halo, x, y, (q.eigen ? 11 : 7) * dick); }
        if (q.gold && s > 0.35 && (i + ((state.zeit * 20) | 0)) % 7 === 0) { farbe(1, 0.96, 0.8, a, 1); gedreht(R.stern, x + dx * 0.05, y + (i % 4) * 5 * dick, 13 * dick, 13 * dick, i); }
      }
    }
  }

  // Schnee: ein paar Flocken, weit vorne gross und weich, hinten fein.
  const SCHNEE = Array.from({ length: 34 }, (_, i) => { const z = ((i * 0.618) % 1); return { x: (i * 0.7548) % 1, y: (i * 0.5698) % 1, z, w: i * 1.7 }; });
  function zeichneSchnee(vorne) {
    const zeit = state.zeit * (ruhig() ? 0.4 : 1), k = clamp(view.R / 80, 0.7, 1.5);
    for (const f of SCHNEE) {
      if (f.z > 0.66 !== vorne) continue;
      const v = (10 + 26 * f.z) * k, h = view.cssH + 20, y = ((f.y * h + zeit * v) % h) - 10, x = (((f.x * view.cssW + Math.sin(zeit * 0.5 + f.w) * 14 * (0.4 + f.z) * k + zeit * 4 * f.z) % view.cssW) + view.cssW) % view.cssW;
      if (!vorne && y > view.H) continue;
      farbe(0.86, 0.92, 1, vorne ? 0.30 : 0.55, 0.2); punkt(vorne ? R.halo : R.kern, x, y, (vorne ? 3.4 + 3 * f.z : 0.9 + 1.2 * f.z) * k);
    }
  }

  // Die Gegner stehen drüben am Ufer, je mit zwei kleinen Wunderkerzen, und
  // malen im Kleinen, was ihre Hände damals taten; erlischt eine, wird es dunkel.
  const PLAETZE = [-0.98, 0.98, -1.62, 1.62, -2.12, 2.12, -0.56, 0.56], namen = [];
  const hexRgb = (h) => (/^#[0-9a-f]{6}$/i.test(h || "") ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) : [0.85, 0.78, 1]);
  function zeichneGegner(S) {
    namen.length = 0;
    if (!gegner || state.phase === "bereit" || state.demo) return;
    const r = view.R, k = r * 0.13; let i = 0;
    (window.LernappGeist?.orte?.(gegner) || []).forEach((o) => {
      if (o.ziel) return;
      if (i >= PLAETZE.length) return;
      const x = view.mx + PLAETZE[i] * r, y = view.H, f = hexRgb(o.farbe), al = o.blass ?? 1, ms = Math.min(gegner.zeit(), o.lauf.dauer), vorbei = o.lauf.fertig(ms); i += 1;
      farbe(f[0], f[1], f[2], al * 0.9, 0); mitte(R.strich, x, y - r * 0.12, r * 0.13, r * 0.30); punkt(R.kern, x, y - r * 0.29, r * 0.068);
      for (let h = 0; h < 2; h += 1) {
        const n = Math.floor(ms / K.TAKT_MS), m = Math.max(1, n - ((n + h) & 1)), q = o.lauf.ort(m * K.TAKT_MS); if (!q) continue;
        kern.ort(S.W, h, m * kern.DT, P2); const s = h ? 1 : -1, hx = x + s * r * 0.17 + (P2.x - s * K.MITTE + q.a / K.Q) * k, hy = y - r * 0.40 - (P2.y + q.b / K.Q) * k;
        const ax = x + s * r * 0.05, ay = y - r * 0.2, dx = hx - ax, dy = hy - ay, l = Math.hypot(dx, dy) || 1, b = r * 0.035;
        farbe(f[0], f[1], f[2], al * 0.8, 0); viereck(R.strich, ax + dy / l * b / 2, ay - dx / l * b / 2, dx, dy, -dy / l * b, dx / l * b);
        if (vorbei) continue;
        const hell = al * clamp(1.1 - Math.hypot(q.a, q.b) / K.Q * 1.5, 0.25, 1); farbe(1, 0.8, 0.5, 0.7 * hell, 1); punkt(R.halo, hx, hy, r * 0.17); farbe(1, 0.95, 0.8, hell, 1); gedreht(R.stern, hx, hy, r * 0.32, r * 0.32, Math.random() * 3); punkt(R.kern, hx, hy, r * 0.025);
      }
      namen.push({ ...o, sx: x, sy: y - r * 0.66 - 14 * (((i - 1) >> 1) % 3), weit: "" });
    });
  }

  // ---------------------------------------------------------------------------
  // Der Himmel: Sterne, Schiff, Turmuhr, Raketen
  // ---------------------------------------------------------------------------
  function zeichneHimmel(t) {
    const hell = clamp(1 - (t - 130) / 50, 0, 1) * (1 - 0.6 * state.rauch) * (1 - 0.4 * state.dunkel);
    if (hell > 0.02) for (const s of STERNE) { const a = s.a * hell * (0.7 + 0.3 * Math.sin(state.zeit * s.f + s.w)); farbe(0.86, 0.91, 1, a, 1); punkt(R.kern, s.x, s.y, s.r * 1.25); }
    // Der Dampfer fährt langsam vorbei
    const b = view.T * 1.25, weg = (state.zeit * 5 + view.cssW * 0.16) % (view.cssW + 2 * b) - b, wx = Math.max(weg, -b);
    farbe(1, 1, 1, 1, 0); mitte(R.dampfer, wx, view.H - b * 0.105, b, b * 0.325);
    zeichneSchnee(false);
    zeichneRaketen();
    // Die Uhr am Turm: eine Minute vor Mitternacht geht es los.
    const { x, y, r } = uhr, zeiger = (w, l, b2, zur) => gedreht(R.voll, x + Math.sin(w) * r * (l - zur) / 2, y - Math.cos(w) * r * (l - zur) / 2, r * (l + zur), b2, w - Math.PI / 2);
    const m = (59 + t / 60) * TAU / 60, nach = state.neujahrT ? clamp(1 - (state.zeit - state.neujahrT) / 3, 0, 1) : 0;
    if (nach > 0) { farbe(1, 0.86, 0.5, nach * 0.9, 1); punkt(R.halo, x, y, r * (3 + 2 * Math.sin(state.zeit * 9))); }
    farbe(0.16, 0.10, 0.10, 1, 0); zeiger(((23 + (59 + t / 60) / 60) % 12) * TAU / 12, 0.54, Math.max(1.6, r * 0.13), 0.1); zeiger(m, 0.8, Math.max(1.3, r * 0.09), 0.12);
    farbe(0.88, 0.10, 0.12, 1, 0); zeiger(t * TAU / 60, 0.88, Math.max(1.1, r * 0.055), 0.2); punkt(R.kern, x, y, Math.max(2, r * 0.13));
  }

  // ---------------------------------------------------------------------------
  // Die Figuren
  // ---------------------------------------------------------------------------
  const F0 = { x: 0, y: 0, c: 1, s: 0, g: 1 }, P2 = { x: 0, y: 0 }, P3 = { x: 0, y: 0 }, FN = { x: 0, y: 0, c: 1, s: 0, g: 1 };
  const bx = (F, x, y) => X(F.x + (x * F.c - y * F.s) * F.g), by = (F, x, y) => Y(F.y + (x * F.s + y * F.c) * F.g);
  // Die ganze Linie der Figur in die Punkte des Linienzugs.
  function figurPunkte(f, sp, F) {
    const p = f.punkte, offen = f.id === "linie" || f.id === "schnecke", n = f.id === "linie" ? 2 : offen ? 71 : p.length;
    for (let i = 0; i < n; i += 1) { BX[i] = bx(F, p[i][0] * sp, p[i][1]); BY[i] = by(F, p[i][0] * sp, p[i][1]); }
    return offen ? -n : n;
  }
  function zeichneFigur(S, h, t) {
    const W = S.W, Q = kern.runde(W, h, t), f = FIGUREN[Q.seg.f], C = SEITE[h], F = kern.form(Q, h, t, F0), r = view.R, sp = Q.seg.sp;
    const auf = Q.neu ? weich((t - Q.t0) / 0.3) : 1, aus = 1 - state.dunkel;
    let hell = 1;
    if (Q.seg.art === "dunkel") hell = Q.neu ? clamp(1.7 - 2.4 * (t - Q.t0) / Q.d, 0, 1) * (0.8 + 0.2 * Math.sin(state.zeit * 31)) : 0;
    const n = figurPunkte(f, sp, F), zu = n > 0, m = Math.abs(n), al = auf * hell * aus;
    if (al > 0.01) {
      farbe(C[0], C[1], C[2], 0.20 * al, 1); linienzug(m, r * 0.30, R.schein, zu);
      farbe(lerp(C[0], 1, 0.42), lerp(C[1], 1, 0.42), lerp(C[2], 1, 0.42), 0.62 * al, 0.35); linienzug(m, Math.max(3.4, r * 0.058), R.strich, zu);
    }
    // Das helle Stück ums Licht: Dort soll die Flamme sein. Davor glimmt die
    // Linie schon an, damit man sieht, wohin es geht.
    const vor = Q.seg.art === "dunkel" ? 0.42 : 0.62, s0 = Math.max(0, t - K.NACH);
    let k = 0; const ganz = 22;
    for (let i = 0; i <= ganz; i += 1) {
      const z = s0 + (t + vor - s0) * i / ganz; kern.ort(W, h, z, P2, t); BX[k] = X(P2.x); BY[k] = Y(P2.y);
      if (k && Math.abs(BX[k] - BX[k - 1]) + Math.abs(BY[k] - BY[k - 1]) < 0.35) continue;
      const a = z < t ? (z - s0) / Math.max(0.01, t - s0) : z < t + K.VOR ? 1 : 1 - (z - t - K.VOR) / (vor - K.VOR);
      BC[k] = packen(lerp(1, C[0], 0.4), lerp(1, C[1], 0.4), lerp(1, C[2], 0.4), (0.15 + 0.85 * a) * aus); BBR[k] = r * (0.05 + 0.11 * a); k += 1;
    }
    farbe(1, 1, 1, 1, 0.7);
    if (k > 1) linienzug(k, 0, R.strich, false, true);
    // Pfeile laufen voraus und zeigen die Richtung.
    for (const d of [0.36, 0.52]) { if (d > vor) continue; kern.ort(W, h, t + d, P2, t); kern.ort(W, h, t + d + 0.05, P3, t); const dx = P3.x - P2.x, dy = P3.y - P2.y; if (dx * dx + dy * dy < 1e-5) continue; farbe(1, 1, 1, (0.95 - d) * aus, 0.3); gedreht(R.pfeil, X(P2.x), Y(P2.y), r * 0.26, r * 0.26, Math.atan2(-dy, dx)); }
    // Die Perlen
    const H = S.hand[h], np = f.perlen;
    if (hell > 0.03 || Q.seg.art === "dunkel") for (let i = 1; i <= np; i += 1) {
      const a = kern.auf(Q, i / np, P2), x = bx(F, a.x, a.y), y = by(F, a.x, a.y), da = H.runde === Q.nr && i <= H.stufen.length, c = da ? PERLE[H.stufen[i - 1]] : null, e = perlPop[h][i] ? Math.exp(-(state.zeit - perlPop[h][i]) * 7) : 0;
      if (c) { farbe(c[0], c[1], c[2], 0.5 * aus * auf, 1); punkt(R.halo, x, y, r * (0.17 + 0.2 * e)); farbe(c[0], c[1], c[2], aus * auf, 0); } else farbe(0.78, 0.84, 1, 0.9 * aus * auf, 0);
      punkt(R.perle, x, y, r * (0.066 + 0.07 * e));
    }
  }
  const perlPop = [new Float64Array(8), new Float64Array(8)];
  // Was gleich kommt: gestrichelt, mit Namen und Countdown.
  function zeichneVorschau(S, h, t) {
    const Q = kern.runde(S.W, h, t); if (!Q.next || t < Q.warn || state.endet) return;
    const f = FIGUREN[Q.next.f], r = view.R, sek = Q.gilt - t, ein = weich((t - Q.warn) / 0.35), puls = 0.72 + 0.28 * Math.sin(state.zeit * 9), N = kern.N;
    FN.x = (h ? 1 : -1) * K.MITTE;
    const n = Math.round(f.lang * 6.5), teilen = f.id === "linie" || f.id === "schnecke" ? 0.5 : 1;
    farbe(0.98, 0.62, 1, ein * puls * 0.92, 0.2);
    for (let i = 0; i < n * teilen; i += 1) {
      const u = (i + 0.2) / n * N, v = Math.min(N, u + 0.55 / n * N), i0 = Math.floor(u), i1 = Math.min(N - 1, Math.floor(v)), a = u - i0, b = v - i1;
      const x0 = X(FN.x + lerp(f.x[i0], f.x[i0 + 1], a) * Q.next.sp), y0 = Y(lerp(f.y[i0], f.y[i0 + 1], a)), x1 = X(FN.x + lerp(f.x[i1], f.x[i1 + 1], b) * Q.next.sp), y1 = Y(lerp(f.y[i1], f.y[i1 + 1], b));
      const l = Math.hypot(x1 - x0, y1 - y0); if (l < 0.5) continue;
      const nx = -(y1 - y0) / l * r * 0.075, ny = (x1 - x0) / l * r * 0.075; viereck(R.strich, x0 - nx / 2, y0 - ny / 2, x1 - x0, y1 - y0, nx, ny);
    }
    // Der Name in der Mitte, darunter 3, 2, 1
    const x = X(FN.x), z = Math.ceil(sek), zut = Q.next.art ? ZUTAT[Q.next.art] : "", mal = (w, y, hh, a) => { const g0 = Math.min(hh, 1.72 * r * 80 / (WEITE[w] || 200)); farbe(1, 0.86, 1, a, 0); wort(w, x, y, g0); };
    const tief = z <= 3 ? 0 : -r * 0.12;
    mal(f.name, Y(0.40) - tief, r * 0.52, ein); if (zut) mal(zut, Y(0.10) - tief, r * 0.36, ein * 0.95);
    if (z <= 3 && z > 0) { const u = z - sek, gr = r * (0.62 + 0.4 * Math.exp(-u * 9)); farbe(0.05, 0.03, 0.18, 0.5, 0); mitte(R[`z${z}`], x + 1.5, Y(-0.34) + 2, gr * 0.68, gr * 1.02); farbe(1, 0.78, 1, 0.95 * (1 - 0.55 * u), 0); mitte(R[`z${z}`], x, Y(-0.34), gr * 0.667, gr); }
  }

  // ---------------------------------------------------------------------------
  // Die Kerzen: Handschuh, Draht, Lichtspur, Flamme mit Funken
  // ---------------------------------------------------------------------------
  const SPURLANG = 1.15, SPUR = [0, 1].map(() => ({ x: new Float32Array(200), y: new Float32Array(200), p: new Float32Array(200), t: new Float64Array(200), n: 0, kopf: 0 }));
  function spurTakt() {
    for (let h = 0; h < 2; h += 1) {
      const S = SPUR[h], H = hand[h]; if (H.flamme <= 0.01) continue;
      if (S.n && state.zeit - S.t[(S.kopf + 199) % 200] < 0.0075) continue;
      S.x[S.kopf] = H.x; S.y[S.kopf] = H.y; S.p[S.kopf] = H.p; S.t[S.kopf] = state.zeit; S.kopf = (S.kopf + 1) % 200; S.n = Math.min(200, S.n + 1);
    }
  }
  function zeichneSpur(h) {
    const S = SPUR[h], C = SEITE[h], r = view.R; let k = 0, lx = 0, ly = 0;
    for (let j = 0; j < S.n; j += 1) {
      const i = (S.kopf - 1 - j + 400) % 200, alt = (state.zeit - S.t[i]) / SPURLANG; if (alt > 1) break;
      const x = X(S.x[i]), y = Y(S.y[i]); if (k && Math.abs(x - lx) + Math.abs(y - ly) < 1.2) continue; lx = x; ly = y;
      const p = S.p[i], u = clamp((p - 0.25) / 0.5, 0, 1), w = clamp((p - 0.7) / 0.3, 0, 1) * 0.55, a = (1 - alt) ** 1.3;
      BX[k] = x; BY[k] = y; BBR[k] = r * (0.05 + 0.13 * (1 - alt)); BC[k] = packen(1 * (1 - u) + lerp(C[0], 1, w) * u, 0.16 * (1 - u) + lerp(C[1], 1, w) * u, 0.10 * (1 - u) + lerp(C[2], 1, w) * u, a * 0.95); k += 1; if (k >= LMAX) break;
    }
    if (k < 2) return;
    farbe(1, 1, 1, 1, 1); linienzug(k, 0, R.strich, false, true);
    for (let i = 0; i < k; i += 1) { BBR[i] *= 3.4; const z = BC[i]; BC[i] = ((((z >>> 24) * 0.34) | 0) << 24 | (z & 0xffffff)) >>> 0; }
    linienzug(k, 0, R.schein, false, true);
  }
  function griff(h) { P3.x = X(hand[h].x) + (h ? -view.gx : view.gx); P3.y = Y(hand[h].y) + view.gy; return P3; }
  function zeichneHand(h) {
    const H = hand[h], r = view.R, x = X(H.x), y = Y(H.y), G = griff(h), sx = h ? -1 : 1, dx = G.x - x, dy = G.y - y, l = Math.hypot(dx, dy), w = Math.atan2(dx, dy);
    // Ärmel: vom Bündchen schräg nach aussen aus dem Bild
    const b = r * 0.80, hh = b * 300 / 230, tilt = -w * 0.8, c = Math.cos(tilt), s = Math.sin(tilt);
    const o = (u, v, z) => { const px = (u - 0.51) * b * sx, py = (v - 0.25) * hh; z.x = G.x + px * c - py * s; z.y = G.y + px * s + py * c; return z; };
    o(0.53, 0.72, P2); const ax = P2.x, ay = P2.y, wi = Math.atan2(dx - sx * r * 0.55, dy), aw = b * 0.62, al = r * 3.2;
    farbe(1, 1, 1, 1, 0); viereck(R.aermel, ax - Math.cos(wi) * aw / 2, ay + Math.sin(wi) * aw / 2, Math.cos(wi) * aw, -Math.sin(wi) * aw, Math.sin(wi) * al, Math.cos(wi) * al);
    // Draht: grau, oben glüht er – je kräftiger die Flamme, desto länger
    farbe(0.58, 0.60, 0.74, 0.95, 0); const nx = -dy / l, ny = dx / l, d = Math.max(2.4, r * 0.034); viereck(R.strich, x - nx * d / 2, y - ny * d / 2, dx * 1.06, dy * 1.06, nx * d, ny * d);
    const g0 = H.flamme * 0.62 * r / l; if (g0 > 0.01) { const rot = clamp((0.45 - H.flamme) / 0.3, 0, 1); farbe(1, lerp(0.62, 0.24, rot), lerp(0.24, 0.08, rot), 0.95, 1); const e = d * 2.1; viereck(R.strich, x - nx * e / 2, y - ny * e / 2, dx * g0, dy * g0, nx * e, ny * e); farbe(1, 0.5, 0.18, 0.45, 1); const q = d * 6; viereck(R.schein, x - nx * q / 2, y - ny * q / 2, dx * g0, dy * g0, nx * q, ny * q); }
    // Der Fäustling
    farbe(1, 1, 1, 1, 0); viereck(h ? R.hand1 : R.hand0, o(0, 0, P2).x, P2.y, b * sx * c, b * sx * s, -hh * s, hh * c);
    // Warmes Licht der Flamme auf der Wolle
    farbe(1, 0.7, 0.36, 0.20 * H.flamme, 1); punkt(R.halo, G.x, G.y - hh * 0.1, r * 0.7);
  }
  function zeichneFlamme(h) {
    const H = hand[h], r = view.R, x = X(H.x), y = Y(H.y), f = H.flamme, p = H.p; if (f <= 0.005) return;
    const rot = clamp((0.42 - f) / 0.3, 0, 1) * 0.8 + clamp((0.4 - p) / 0.4, 0, 1) * 0.3, gross = (0.35 + 0.65 * f) * (0.72 + 0.28 * p), zit = ruhig() ? 1 : 0.92 + 0.16 * Math.random();
    farbe(1, lerp(0.70, 0.30, rot), lerp(0.34, 0.10, rot), 0.55 * gross * zit, 1); punkt(R.halo, x, y, r * 1.05 * gross);
    // Die Funken: in jedem Bild neue Strahlen, wie bei einer echten Wunderkerze
    const n = Math.round((ruhig() ? 9 : 9 + 21 * gross) * (gl ? 1 : 0.6));
    for (let i = 0; i < n; i += 1) {
      const w = Math.random() * TAU, z = Math.random(), l = r * (0.10 + 0.50 * z * z) * gross, a = r * 0.03 + l * 0.35 * Math.random(), c = Math.cos(w), s = Math.sin(w), g1 = Math.random();
      farbe(1, lerp(0.95, 0.42, rot) - 0.22 * g1, lerp(0.74, 0.14, rot) - 0.42 * g1, 0.95, 1); streif(x + c * a, y + s * a, c * l, s * l, r * (0.022 + 0.026 * Math.random()));
      if (z > 0.62) { const e = r * 0.05 * (0.6 + Math.random()); farbe(1, lerp(0.94, 0.5, rot), lerp(0.7, 0.2, rot), 0.9, 1); gedreht(R.stern, x + c * (a + l), y + s * (a + l), e * 4, e * 4, w); }
    }
    farbe(1, lerp(0.95, 0.55, rot), lerp(0.8, 0.3, rot), zit, 1); punkt(R.kern, x, y, r * (0.055 + 0.05 * gross)); farbe(1, 1, 1, 0.9 * gross, 1); punkt(R.kern, x, y, r * 0.05);
  }
  // Der Ring ums Licht: Darin soll die Flamme sein. Ist sie es nicht, zieht
  // sich ein Faden vom Funken zum Ring.
  function zeichneRing(S, h, t) {
    const H = hand[h], C = SEITE[h], r = view.R; kern.ort(S.W, h, t, P2); const x = X(P2.x), y = Y(P2.y), hx = X(H.x), hy = Y(H.y), ab = clamp((0.62 - H.p) / 0.5, 0, 1), aus = 1 - state.dunkel;
    if (ab > 0.03 && state.phase !== "bereit") { const dx = x - hx, dy = y - hy, l = Math.hypot(dx, dy); if (l > r * 0.16) { const b = r * 0.05, nx = -dy / l * b, ny = dx / l * b; farbe(1, 0.45, 0.3, ab * 0.75 * aus, 0.4); viereck(R.strich, hx - nx / 2, hy - ny / 2, dx, dy, nx, ny); } }
    const puls = state.phase === "bereit" && !state.demo ? 1 + 0.12 * Math.sin(state.zeit * 5) : 1, g1 = r * 0.175 / 0.36 * puls;
    farbe(0.02, 0.03, 0.12, 0.35 * aus, 0); punkt(R.halo, x, y, g1 * 0.9);
    farbe(lerp(C[0], 1, 0.5 - 0.5 * ab), lerp(C[1], 1 - 0.5 * ab, 0.5), lerp(C[2], 1 - 0.7 * ab, 0.5), aus, 0.15); punkt(R.reif, x, y, g1);
  }

  // ---------------------------------------------------------------------------
  // Schrift: der kurze Satz unter den Figuren
  // ---------------------------------------------------------------------------
  let hudText = "";
  const SATZ = "\"Inter\", system-ui, -apple-system, \"Segoe UI\", sans-serif";
  function zeichneHud() {
    const A = state.ansage; let a = 0, text = "";
    if (A) { const t = state.zeit - A.t0; a = Math.round(clamp(Math.min(t * 6, (A.dauer - t) * 4), 0, 1) * 10) / 10; text = A.text; }
    const wer = namen.map((o) => `${o.name}${Math.round(o.blass * 8)}`).join("|"), key = a > 0 || wer ? `${a > 0 ? text : ""}|${a}|${wer}` : ""; if (key === hudText) return; hudText = key;
    g.setTransform(view.hd, 0, 0, view.hd, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, view.cssW, view.cssH);
    if (wer) window.LernappGeist.namen(g, namen, { breit: view.cssW, hoch: view.cssH });
    if (a <= 0) return;
    let gr = clamp(view.cssW * 0.044, 15, 21); g.font = `800 ${gr}px ${SATZ}`; const w = g.measureText(text).width, max = view.cssW - 24; if (w > max) { gr *= max / w; g.font = `800 ${gr}px ${SATZ}`; }
    const y = Math.min(view.cssH - gr * 0.8, Y(-1) + Math.max(gr * 1.25, view.R * 0.27));
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.globalAlpha = a; g.lineWidth = gr * 0.36; g.strokeStyle = "rgba(6, 9, 34, 0.8)"; g.strokeText(text, view.cssW / 2, y); g.fillStyle = "#fff0cf"; g.fillText(text, view.cssW / 2, y); g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Ein Bild
  // ---------------------------------------------------------------------------
  function zeichnen() {
    if (gl && (!bild.ok || gl.isContextLost())) return;
    if (!land) return;
    const S = lauf(), t = Math.max(0, jetztZeit()), sek = t;
    stimmungStellen(sek);
    const mx = view.mx, my = view.my, st = ruhig() ? 0 : state.stoss * state.stoss * view.R * 0.05;
    if (st > 0.2) { view.mx += Math.sin(state.zeit * 91) * st; view.my += Math.cos(state.zeit * 77) * st; }
    ecken = 0;
    if (!gl) see2d(sek);
    zeichneHimmel(t); zeichneGegner(S);
    for (let h = 0; h < 2; h += 1) { const H = hand[h]; KZ[h * 3] = (X(H.x) - view.cssW / 2) / view.R; KZ[h * 3 + 1] = Y(H.y) / view.R; KZ[h * 3 + 2] = H.flamme * (0.9 + 0.1 * Math.random()); KF[h * 3] = 1; KF[h * 3 + 1] = 0.66; KF[h * 3 + 2] = 0.32; }
    if (gl) seeZeigen();
    for (let h = 0; h < 2; h += 1) zeichneHand(h);
    for (let h = 0; h < 2; h += 1) { zeichneFigur(S, h, t); zeichneSpur(h); zeichneVorschau(S, h, t); }
    for (let h = 0; h < 2; h += 1) { zeichneRing(S, h, t); zeichneFlamme(h); }
    if (state.phase === "bereit") zeichneGriffe();
    zeichneTeile(); zeichneRinge(); zeichneSchnee(true); zeichneZahlen();
    if (gl) { stapelLaden(); stapelMalen(view.cssH); }
    ecken = 0;
    view.mx = mx; view.my = my;
    zeichneHud();
  }
  // Vor dem Start: Hier gehören die Finger hin.
  function zeichneGriffe() {
    if (!state.beruehrung) return;
    for (let h = 0; h < 2; h += 1) { if (hand[h].wer) continue; const G = griff(h), k = (state.zeit * 0.9 + h * 0.5) % 1, C = SEITE[h]; farbe(C[0], C[1], C[2], (1 - k) * 0.9, 0.6); punkt(R.reif, G.x, G.y + view.R * 0.05, view.R * (0.7 + 0.9 * k)); }
  }
  function effekteLeeren() {
    for (const p of TEILE) p.leben = 0; for (const q of RINGE) q.t0 = -9; for (const z of ZAHLEN) z.t0 = -9; for (const q of RAKETEN) q.da = false;
    for (const s of SPUR) s.n = 0; for (const l of perlPop) l.fill(0);
    state.stoss = 0; hudText = "?";
  }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Ton
  // ---------------------------------------------------------------------------
  function sagen(was, dauer = 2.5, nochmal = false) {
    if (state.demo || !ANSAGEN[was] || (!nochmal && state.angesagt.has(was))) return;
    state.angesagt.add(was); state.ansage = { text: ANSAGEN[was], t0: state.zeit, dauer };
  }
  function ereignisse(S) {
    const spiel = state.phase === "spiel", t = S.ms / 1000, r = view.R;
    for (const e of S.ereignis) {
      if (e.art === "perle") {
        const Q = S.W.seiten[e.h].runden[S.hand[e.h].runde], f = FIGUREN[e.seg.f], a = kern.auf({ seg: e.seg }, e.i / f.perlen, P2), F = kern.form(Q.seg === e.seg ? Q : { seg: { art: "" }, t0: 0, d: 1 }, e.h, t, F0), x = bx(F, a.x, a.y), y = by(F, a.x, a.y), c = PERLE[e.n];
        perlPop[e.h][e.i] = state.zeit;
        if (e.n) {
          for (let i = 0; i < 3 + 3 * e.n; i += 1) { const w = Math.random() * TAU, v = r * (0.6 + 1.8 * Math.random()); teil(FUNKE, x, y, Math.cos(w) * v, Math.sin(w) * v, 0.25 + 0.25 * Math.random(), r * 0.022, c[0], c[1], c[2]); }
          ton("wunderkerzen.ton", { note: 65 + LIED[state.ton % LIED.length] + (e.h ? 12 : 0), laut: 0.3 + 0.2 * e.n, hell: e.n }, 0); state.ton += 1;
        } else ton("wunderkerzen.daneben", { laut: 0.5 }, 60);
      } else if (e.art === "figur") {
        if (e.guete > 0.12) figurRakete(e);
        else { const x = X((e.h ? 1 : -1) * K.MITTE), y = Y(1); for (let i = 0; i < 5; i += 1) teil(RAUCH, x, y, (Math.random() - 0.5) * 30, -20 - 20 * Math.random(), 0.9, r * 0.22, 0.4, 0.42, 0.55); }
      } else if (e.art === "vorschau") {
        ton("wunderkerzen.ansage", { laut: 0.55, hoehe: e.h ? 1.19 : 1 }, 0); if (state.neuling) sagen("wechsel");
      } else if (e.art === "wechsel") {
        const x = X((e.h ? 1 : -1) * K.MITTE), y = Y(1), v = S.W.seiten[e.h].runden[S.hand[e.h].runde - 1], f = FIGUREN[v.seg.f];
        ton("wunderkerzen.wechsel", { laut: 0.6, hoehe: e.h ? 1.12 : 0.94 }, 0); ringAuf(x, y, r * 0.9, [1, 0.7, 1], 0.45);
        // Die alte Linie zerfällt in Glut.
        for (let i = 0; i < 34; i += 1) { const j = Math.floor(kern.N * i / 34); teil(GLUT, X((e.h ? 1 : -1) * K.MITTE + f.x[j] * v.seg.sp), Y(f.y[j]), (Math.random() - 0.5) * r * 0.5, (Math.random() - 0.6) * r * 0.5, 0.5 + 0.5 * Math.random(), r * 0.022, SEITE[e.h][0], SEITE[e.h][1], SEITE[e.h][2]); }
        if (e.seg.art) sagen(e.seg.art);
      } else if (e.art === "schwach") {
        ton("wunderkerzen.schwach", { laut: 0.7 }, 0); sagen(`schwach${e.h}`, 1.5, t > (state.schwachT[e.h] || 0)); state.schwachT[e.h] = t + 12;
      } else if (e.art === "funke") {
        const x = X(e.x), y = Y(e.y); ringAuf(x, y, r * 1.4, [1, 0.9, 0.6], 0.5); state.stoss = Math.max(state.stoss, 0.6); ton("wunderkerzen.anzuenden", { laut: 0.9 }, 0); if (spiel) kids()?.vibrate?.(14);
        for (let i = 0; i < 46; i += 1) { const w = Math.random() * TAU, v = r * (1 + 5 * Math.random()); teil(FUNKE, x, y, Math.cos(w) * v, Math.sin(w) * v, 0.3 + 0.5 * Math.random(), r * 0.03, 1, 0.85, 0.5); }
      } else if (e.art === "neujahr") {
        state.neujahrT = state.zeit; state.stoss = 0.7; state.rauch = 1; zahl(e.plus, uhr.x, uhr.y - uhr.r * 1.6, Math.max(34, r * 0.62), 2.2);
        ton("wunderkerzen.glocken", { laut: 0.9 }, 0); ton("wunderkerzen.jubel", { laut: 0.6, verzoegerung: 0.25 }, 0); state.ansage = { text: "Prosit Neujahr!", t0: state.zeit, dauer: 2.6 };
        for (let i = 0; i < 4; i += 1) dorfRakete(0.8, view.cssW * (0.12 + 0.25 * i + 0.05 * Math.random()));
        if (spiel) kids()?.vibrate?.([20, 60, 20, 60, 40]);
      } else if (e.art === "ende") schlussBild(S, e.grund, state.phase === "zuschauen");
    }
  }

  // Eine Kerze ist erloschen: ein Zischen, Rauch, die Lichter gehen aus.
  function schlussBild(S, grund, nurBild = false) {
    if (state.demo) { state.demo = null; return; }
    if (state.endet) return;
    state.endet = state.zeit || 1e-3; state.dauer = S.ms; state.grund = grund; state.ansage = null; state.stoss = 0.8;
    const h = grund === "rechts" ? 1 : 0, x = X(hand[h].x), y = Y(hand[h].y), r = view.R;
    if (grund !== "aus") {
      for (let i = 0; i < 12; i += 1) teil(RAUCH, x + (Math.random() - 0.5) * 8, y, (Math.random() - 0.5) * r * 0.4, -r * (0.3 + 0.8 * Math.random()), 1.1 + 0.8 * Math.random(), r * (0.16 + 0.2 * Math.random()), 0.46, 0.48, 0.62);
      for (let i = 0; i < 22; i += 1) { const w = Math.random() * TAU, v = r * (0.4 + 2.4 * Math.random()); teil(GLUT, x, y, Math.cos(w) * v, Math.sin(w) * v, 0.6 + 0.6 * Math.random(), r * 0.024, 1, 0.42, 0.14); }
      ringAuf(x, y, r * 1.1, [1, 0.35, 0.2], 0.5); hand[h].flamme = 0;
      ton("wunderkerzen.ende", { laut: 0.95 }, 0);
    }
    if (nurBild) return;
    kids()?.vibrate?.([30, 40, 60]); clearStep(); stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Die Hände
  // ---------------------------------------------------------------------------
  const Z1 = { x: 0, y: 0 }, Z2 = { x: 0, y: 0 }, ZA = { x: 0, y: 0, a: 0, b: 0, h: 0 };
  // Jede Kerze bleibt auf ihrer Seite; bis zur Mitte (und ein Haar darüber) darf sie.
  function klemmen(H) { const s = H.h ? 1 : -1; H.x = s * clamp(H.x * s, -0.12, 2.6); H.y = clamp(H.y, -1.65, 1.65); }
  function handStart(H, sofort = true) { if (sofort) { H.x = (H.h ? 1 : -1) * K.MITTE; H.y = 1; } H.vx = 0; H.vy = 0; }
  // Die Tasten: Wer die Richtung drückt, in die das Licht läuft, fährt mit ihm
  // mit und findet auf die Linie zurück; jede andere führt davon weg.
  function tastenHand(H, dt, t) {
    const S = state.S; let kx = (H.rechts ? 1 : 0) - (H.links ? 1 : 0), ky = (H.hoch ? 1 : 0) - (H.tief ? 1 : 0); const l = Math.hypot(kx, ky); if (l) { kx /= l; ky /= l; }
    kern.ort(S.W, H.h, t, Z1); kern.ort(S.W, H.h, t + 0.03, Z2, t); let tx = (Z2.x - Z1.x) / 0.03, ty = (Z2.y - Z1.y) / 0.03; const v = Math.hypot(tx, ty); if (v > 0.05) { tx /= v; ty /= v; }
    let zx = 0, zy = 0;
    if (l) {
      const m = v > 0.05 ? kx * tx + ky * ty : -1;
      if (m > 0.34) {
        const ex = Z1.x - H.x, ey = Z1.y - H.y, laengs = ex * tx + ey * ty, qx = ex - laengs * tx, qy = ey - laengs * ty, zu = v * (1 + clamp(laengs * 3, -0.7, 1.4));
        zx = tx * zu + qx * 4.5 + (kx - tx * m) * v * 0.32; zy = ty * zu + qy * 4.5 + (ky - ty * m) * v * 0.32;
      } else { const u = Math.max(1.1, v * 0.9); zx = kx * u; zy = ky * u; }
    }
    const k = 1 - Math.exp(-dt / 0.035); H.vx += (zx - H.vx) * k; H.vy += (zy - H.vy) * k; H.x += H.vx * dt; H.y += H.vy * dt; klemmen(H);
  }
  function haendeTakt(dt, t) {
    for (const H of hand) {
      H.lx = H.x; H.ly = H.y;
      if (H.wer === "tasten") tastenHand(H, dt, t);
      else if (H.wer === "maus") { const k = Math.exp(-dt / 0.16); H.ox *= k; H.oy *= k; H.x = (H.px - view.mx) / view.R + H.ox; H.y = (view.my - H.py) / view.R + H.oy; klemmen(H); }
    }
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function nachSchritt(S) {
    if (S.ereignis.length) ereignisse(S);
    if (S.punkte !== state.punkte) { state.punkte = S.punkte; shell.setCount(state.punkte); }
  }
  function spielTakt(dt) {
    const S = state.S, ms = dt * 1000;
    if (!state.autopilot) haendeTakt(dt, (S.ms + state.rest) / 1000 + dt);
    state.rest = Math.min(state.rest + ms, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      const n = S.tick + 1, h = n & 1, H = hand[h]; let x, y;
      if (state.autopilot) { kern.pilotHand(S.W, state.autopilot, h, n * kern.DT, Z1); x = Z1.x; y = Z1.y; }
      else { const k = ms > 0 ? clamp(1 - state.rest / ms, 0, 1) : 1; x = lerp(H.lx, H.x, k); y = lerp(H.ly, H.y, k); }
      kern.alsZahl(S, x, y, ZA);
      kern.schritt(S, ZA.a, ZA.b);
      state.ort = { a: ZA.a, b: ZA.b, c: S.aus ? 1 : 0 };
      nachSchritt(S);
      gegner?.takt(state.punkte, state.ort);
    }
    if (S.aus) state.rest = 0;
    else if (state.autopilot) for (const H of hand) { kern.pilotHand(S.W, state.autopilot, H.h, jetztZeit(), Z1); H.x = Z1.x; H.y = Z1.y; }
  }

  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon. Geprüfte Läufe, still vorgespult: Zu sehen ist er erst weit nach Mitternacht.
  const DEMO_SAATEN = [3, 4, 5], DEMO_AB = 62000, DEMO_S = 36;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length;
    const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), D = state.demo = { S, p: kern.pilotNeu({ fehler: 0.05, saat }), rest: 0 };
    while (!S.aus && S.ms < DEMO_AB) demoSchritt(D, true);
    S.ereignis.length = 0;
  }
  function demoSchritt(D, still = false) {
    const n = D.S.tick + 1; kern.pilotHand(D.S.W, D.p, n & 1, n * kern.DT, Z1); kern.alsZahl(D.S, Z1.x, Z1.y, ZA); kern.schritt(D.S, ZA.a, ZA.b); if (!still && D.S.ereignis.length) ereignisse(D.S);
  }
  function demoTakt(dt) {
    // Liegt schon ein Finger, wartet alles auf den zweiten.
    if (hand[0].wer || hand[1].wer) { if (state.demo) { state.demo = null; for (const H of hand) if (!H.wer) handStart(H); effekteLeeren(); } haendeTakt(dt, 0); promptSetzen(); return; }
    if (!state.demo) demoNeu();
    const D = state.demo; D.rest = Math.min(D.rest + dt * 1000, 200);
    while (D.rest >= K.TAKT_MS) { D.rest -= K.TAKT_MS; demoSchritt(D); if (!state.demo) return; }
    if (D.S.ms > DEMO_AB + DEMO_S * 1000) { demoNeu(); return; }
    for (const H of hand) { kern.pilotHand(D.S.W, D.p, H.h, jetztZeit(), Z1); H.x = Z1.x; H.y = Z1.y; }
  }

  const tick = [0, 0]; let naechste = 2;
  function nebenbei(dt) {
    const S = lauf(), t = jetztZeit(), sek = t;
    state.stoss = Math.max(0, state.stoss - dt * 3.2);
    state.dunkel = naeher(state.dunkel, state.endet ? 1 : 0, dt * (state.endet ? 2.6 : 20));
    state.rauch = naeher(state.rauch, sek < K.MITTERNACHT ? 0.05 + 0.3 * (sek / K.MITTERNACHT) ** 2 : clamp(0.75 - (sek - 70) / 160, 0.2, 0.75), dt * 0.25);
    for (const H of hand) {
      const Q = S.hand[H.h]; H.p = naeher(H.p, state.phase === "bereit" && !state.demo ? 1 : Q.p, dt * 14);
      H.flamme = state.endet ? (Q.flamme <= 0 ? 0 : naeher(H.flamme, 0, dt * 3.4)) : naeher(H.flamme, Math.max(0.04, Q.flamme), dt * 9);
      // Glut, die abfällt; neben der Linie qualmt es.
      const x = X(H.x), y = Y(H.y), r = view.R;
      if (H.flamme > 0.05 && Math.random() < dt * (16 + 34 * H.flamme)) { const w = Math.random() * TAU, v = r * (0.5 + 2.2 * Math.random()); teil(FUNKE, x, y, Math.cos(w) * v, Math.sin(w) * v - r * 0.3, 0.35 + 0.45 * Math.random(), r * 0.022, 1, 0.75 - 0.35 * (1 - H.p), 0.35 * H.p + 0.08); }
      if (state.phase !== "bereit" && !state.endet && H.p < 0.35 && Math.random() < dt * 14) teil(RAUCH, x, y, (Math.random() - 0.5) * r * 0.3, -r * 0.5, 0.8, r * 0.13, 0.42, 0.40, 0.52);
      // 3, 2, 1 vor dem Wechsel
      if (!state.demo && state.phase !== "bereit" && !state.endet) { const R0 = kern.runde(S.W, H.h, t), z = R0.next && t >= R0.warn ? Math.ceil(R0.gilt - t) : 0; if (z !== tick[H.h]) { tick[H.h] = z; if (z > 0 && z <= 3) ton("wunderkerzen.tick", { hoehe: (H.h ? 1.19 : 1) * [1, 1.26, 1.12, 1][z], laut: 0.5 }, 0); } }
    }
    // Das Dorf zündet auch Raketen: vorher einzelne, ab Mitternacht der ganze Himmel.
    naechste -= dt;
    if (naechste <= 0 && !state.endet) {
      const nach = sek - K.MITTERNACHT, fest = nach >= 0 && nach < 7; dorfRakete(fest ? 0.4 + 0.6 * Math.random() : nach >= 0 ? 0.2 + 0.5 * Math.random() : 0.05 + 0.25 * sek / 60 * Math.random());
      naechste = (fest ? 0.22 : nach >= 0 ? 0.7 : 3.4 - 2.2 * sek / 60) * (0.6 + 0.8 * Math.random());
    }
    if (state.ansage && state.zeit - state.ansage.t0 > state.ansage.dauer) state.ansage = null;
    raketenTakt(); teileTakt(dt); spurTakt();
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist die Runde aus, läuft die Uhr weiter, und die Aufzeichnung hält das
    // Ende fest: So sieht man es beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") { state.S.ms += dt * 1000; gegner?.takt(state.punkte, state.ort); }
    nebenbei(dt);
    klangTakt();
  }
  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    gueteTakt((now - last) / 1000);
    const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
    messen(); takt(dt); zeichnen();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Welt: Der Zufall hält die Saat
  // (geist.js, zuschauer), und Schritt für Schritt entsteht derselbe Lauf neu.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.demo = null; effekteLeeren(); for (const H of hand) handStart(H);
    state.phase = "zuschauen"; state.neuling = false;
    shell.setPhase("play"); zuschauer.los(); kulisseAn();
  }
  function zuschauenTakt() {
    const L = zuschauer?.lauf, S = state.S;
    if (!L?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), L.dauer); let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 400) {
      const o = L.ort(S.ms + K.TAKT_MS); if (!o) break;
      kern.schritt(S, Math.round(o.a), Math.round(o.b)); nachSchritt(S); n += 1;
      if (!S.aus && Math.round(o.c) === 1) { S.ereignis.length = 0; kern.ende(S, "aus"); ereignisse(S); }
    }
    state.rest = state.endet ? 0 : clamp(t - S.ms, 0, K.TAKT_MS);
    // Zwischen zwei Proben derselben Hand gleitet die Kerze.
    if (!state.endet) for (const H of hand) {
      const jetzt = S.ms + state.rest, n1 = S.tick + 1 + ((S.tick + 1 + H.h) & 1), n0 = n1 - 2, a = n0 > 0 ? L.ort(n0 * K.TAKT_MS) : null, b = n1 * K.TAKT_MS <= L.dauer ? L.ort(n1 * K.TAKT_MS) : a, k = clamp((jetzt - n0 * K.TAKT_MS) / (2 * K.TAKT_MS), 0, 1);
      kern.ort(S.W, H.h, jetzt / 1000, Z1); H.x = Z1.x + lerp(a?.a || 0, b?.a || 0, k) / K.Q; H.y = Z1.y + lerp(a?.b || 0, b?.b || 0, k) / K.Q;
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt, sobald beide Finger liegen (oder mit Klick oder Taste),
  // im Live-Modus zum gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    const vorher = Boolean(state.demo);
    state.phase = "spiel"; state.demo = null; state.rest = 0; state.ansage = null;
    if (vorher) { effekteLeeren(); for (const H of hand) handStart(H); }
    for (const H of hand) { H.lx = H.x; H.ly = H.y; H.flamme = 1; H.p = 1; }
    naechste = 1.6; tick[0] = tick[1] = 0;
    shell.setPhase("play"); gegner?.los(); kulisseAn(); kids()?.vibrate?.(8);
    ton("wunderkerzen.anzuenden", { laut: 0.7 }, 0);
    for (const H of hand) ringAuf(X(H.x), Y(H.y), view.R * 0.7, SEITE[H.h], 0.4);
    if (state.neuling) sagen("anfang", 2.8);
  }

  function startRun() {
    clearStep(); stopLoop(); kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, {
      phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ort: { a: 0, b: 0, c: 0 }, ton: 0, stoss: 0, rauch: 0.05, dunkel: 0,
      ansage: null, angesagt: new Set(), schwachT: [0, 0], neujahrT: 0,
    });
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING;
    if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {});
    for (const H of hand) { Object.assign(H, { wer: "", id: null, ox: 0, oy: 0, flamme: 1, p: 1, links: false, rechts: false, hoch: false, tief: false }); handStart(H); }
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt wun-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0; view.mW = 0; sicherPx = null;
    messen(); effekteLeeren(); demoNeu(); naechste = 0.8; promptSetzen();
    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem Start.
  function promptSetzen() {
    if (!promptEl) return;
    const eine = hand[0].wer ? "rechts" : hand[1].wer ? "links" : "";
    const text = eine ? `Jetzt auch ${eine} einen Finger auflegen`
      : state.beruehrung ? "Links und rechts je einen Finger auflegen und beiden Ringen zugleich folgen. Erlischt eine Kerze, ist es aus."
        : "Mit der Maus dem einen Ring folgen, mit W A S D oder den Pfeilen zugleich dem anderen. Erlischt eine Kerze, ist es aus.";
    if (promptEl.textContent !== text) promptEl.textContent = text;
    const oben = `${Math.round(view.hoch ? Math.max(view.frei + 8, view.H - view.T * 2.75 - promptEl.offsetHeight) : view.frei + 8)}px`;
    if (promptEl.style.top !== oben) promptEl.style.top = oben;
  }

  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score");
    if (!zahlEl) return;
    if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4), start = performance.now();
    zahlEl.textContent = "0";
    const weiter = (now) => {
      if (!zahlEl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(weiter);
    };
    window.requestAnimationFrame(weiter);
  }

  const GRUND_TEXT = { links: "Links erloschen", rechts: "Rechts erloschen", aus: "" };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep(); stopLoop(); kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    const punkte = state.punkte, S = state.S;
    // Die Aufzeichnung reicht bis zur Tafel, auch wenn das Gerät am Schluss
    // stockte: Beim Zuschauen sieht man das Ende gleich lange.
    if (state.endet) { S.ms = Math.max(S.ms, state.dauer + ENDE_MS); gegner?.takt(punkte, state.ort); }
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: S.ganzPunkte || S.neuPunkte ? [
        { was: `${S.perlen} ${S.perlen === 1 ? "Perle" : "Perlen"}`, punkte: S.perlPunkte },
        S.ganzPunkte ? { was: `${S.ganze} ${S.ganze === 1 ? "Figur" : "Figuren"} ganz in Gold`, punkte: S.ganzPunkte } : null,
        S.neuPunkte ? { was: "Mitternacht erlebt", punkte: S.neuPunkte } : null,
      ].filter(Boolean) : null,
      detail: [GRUND_TEXT[state.grund] || "", S.pZahl ? `${Math.round(100 * S.pSumme / S.pZahl)} % genau` : "", `${Math.round((state.dauer || S.ms) / 1000)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Wunderkerzen",
    area: "geschwindigkeit",
    accent: "#F2B84B",
    accentDark: "#1c2a5c",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "sparklers", fassung: "w1", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "sparklers", host, art: "tempo", fassung: "w1", zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten
  // ---------------------------------------------------------------------------
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return { x: event.clientX - r.left, y: event.clientY - r.top }; };
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.button > 0 || state.phase === "zuschauen" || state.phase === "ende") return;
    const o = ortIm(event); let H = hand[o.x < view.cssW / 2 ? 0 : 1];
    if (event.pointerType === "mouse") {
      // Die Maus nimmt die Kerze, auf deren Seite man klickt; die andere geht mit den Tasten.
      if (H.wer === "maus" || state.endet) return;
      const A = hand[1 - H.h]; H.wer = "maus"; H.px = o.x; H.py = o.y; if (A.wer !== "finger") A.wer = "tasten";
      if (state.phase === "bereit") { if (state.demo) for (const Q of hand) handStart(Q); }
      H.ox = H.x - (o.x - view.mx) / view.R; H.oy = H.y - (view.my - o.y) / view.R;
      if (state.phase === "bereit" && !shell.live) losGehts();
      return;
    }
    // Ein Finger je Kerze. Liegen beide auf derselben Seite, nimmt der zweite die andere.
    if (H.wer === "finger" && H.id !== null) H = hand[1 - H.h];
    if (H.wer === "finger" && H.id !== null) return;
    try { host.setPointerCapture?.(event.pointerId); } catch {}
    Object.assign(H, { wer: "finger", id: event.pointerId, px: o.x, py: o.y });
    if (state.phase === "bereit") {
      if (state.demo) for (const Q of hand) handStart(Q);
      if (hand[0].wer && hand[1].wer) { if (!shell.live) losGehts(); } else ton("wunderkerzen.anzuenden", { laut: 0.35, hoehe: 1.2 }, 0);
    }
  });
  window.addEventListener("pointermove", (event) => {
    for (const H of hand) {
      if (H.wer === "maus" ? event.pointerType !== "mouse" : H.wer !== "finger" || H.id !== event.pointerId) continue;
      const o = ortIm(event);
      if (H.wer === "finger" && !state.endet && state.phase !== "zuschauen" && !state.autopilot) { H.x += (o.x - H.px) / view.R; H.y -= (o.y - H.py) / view.R; klemmen(H); }
      H.px = o.x; H.py = o.y;
    }
  });
  // Hebt man ihn ab, bleibt die Kerze stehen; aufsetzen kann man überall wieder.
  const fingerWeg = (event) => { for (const H of hand) if (H.wer === "finger" && H.id === event.pointerId) { H.id = null; if (state.phase === "bereit") { H.wer = ""; handStart(H); } } };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const tastenLos = () => { for (const H of hand) H.links = H.rechts = H.hoch = H.tief = false; };
  window.addEventListener("blur", tastenLos);

  // W A S D führen die linke, die Pfeile die rechte Kerze. Hält die Maus eine,
  // führen beide Sätze die andere.
  const TASTEN = { KeyA: [0, "links"], KeyD: [0, "rechts"], KeyW: [0, "hoch"], KeyS: [0, "tief"], ArrowLeft: [1, "links"], ArrowRight: [1, "rechts"], ArrowUp: [1, "hoch"], ArrowDown: [1, "tief"] };
  function taste(event, an) {
    const was = TASTEN[event.code] || TASTEN[event.key]; if (!was) return false;
    const h = hand[was[0]].wer === "maus" || hand[was[0]].wer === "finger" ? 1 - was[0] : was[0], H = hand[h];
    H[was[1]] = an; return true;
  }
  document.addEventListener("keydown", (event) => {
    if (!TASTEN[event.code] && !TASTEN[event.key]) return;
    if (document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende" || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (event.repeat) return;
    if (state.phase === "bereit") { for (const H of hand) if (!H.wer) H.wer = "tasten"; if (!shell.live) losGehts(); }
    for (const H of hand) if (!H.wer) H.wer = "tasten";
    taste(event, true);
  });
  document.addEventListener("keyup", (event) => { taste(event, false); });

  window.addEventListener("resize", () => { sicherPx = null; messen(); promptSetzen(); });
  window.addEventListener("orientationchange", () => { sicherPx = null; messen(); promptSetzen(); });
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Welt als Text: die ersten n Wechsel und Runden – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const z = (v) => Math.round(v * 1000) / 1000, W = state.S.W, raus = [];
    for (let k = 1; k <= n; k += 1) { const w = kern.wechsel(W, k); raus.push(`${k} ${w.h ? "R" : "L"} ${w.id}${w.art ? `+${w.art}` : ""} ${w.sp} ${z(w.wann)} ${z(w.tempo)}`); }
    const l = [0, 1].map((h) => { const o = []; for (let t = 0; t < 40;) { const Q = kern.runde(W, h, t); o.push(`${Q.seg.id}@${z(Q.t0)}/${z(Q.d)}`); t = Q.t0 + Q.d + 1e-6; } return o.join(","); });
    return [...raus, ...l].join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappWunderkerzen = {
    K, kern, state, view, hand, takt, zeichnen, losGehts, kursText, bild, uhr,
    grafik: () => (gl ? "webgl2" : "2d"),
    // Ein Bildpunkt lesen erzwingt das Rastern (für Zeitmessungen).
    fertigMalen: () => { if (gl) { const p = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); return p[0]; } return zweiD.getImageData(0, 0, 1, 1).data[0]; },
    // Wo ein Punkt der Welt im Bild steht (CSS-Pixel der Leinwand); wo das Licht einer Seite gerade ist.
    bildVon: (x, y) => ({ x: X(x), y: Y(y) }),
    licht: (h, t = jetztZeit()) => ({ ...kern.ort(lauf().W, h, t, { x: 0, y: 0 }) }),
    // Der eingebaute Pilot spielt (true, oder { fehler, spaet, bis, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
