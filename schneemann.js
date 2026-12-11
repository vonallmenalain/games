/*
 * schneemann.js – Schneemann im Sommer.
 * ---------------------------------------------------------------------------
 * Ein Schneemann im Hochsommer, von oben und leicht schräg gesehen: Er muss
 * über einen sonnigen Dorfplatz, durch Café, Park, Veloweg, Strasse und Badi –
 * immer weiter hinauf. In der Sonne schmilzt er, im Schatten nicht (dort
 * kühlt er sogar leicht nach). Die Schatten wandern: Wolken ziehen mit dem
 * Wind, Sonnenschirme stehen oder klappen auf und zu, ein Baum wiegt im Wind,
 * Velofahrer und Lieferwagen flitzen vorbei, Leute mit Sonnenschirm
 * spazieren, ein Zeppelin zieht langsam über den Platz.
 *
 * Am Rechner geht der Schneemann dorthin, wo die Maus zeigt (oder mit den
 * Pfeiltasten). Am Handy führt ihn der Finger wie auf einem Touchpad: Er kann
 * irgendwo liegen, der Schneemann geht seine Bewegung eins zu eins mit –
 * höchstens so schnell, wie ein Schneemann watscheln kann (kleiner ist er
 * flinker). Loslassen heisst: Er bleibt stehen, wo er ist.
 *
 * Von unten kriecht die Mittagshitze nach, immer schneller: In ihrem
 * Flimmern schmilzt er rasch, dort hilft kein Schatten. Wer weit vorne geht,
 * treibt sie an (das Bild folgt ihm), wer zurückbleibt, wird von ihr
 * eingeholt. Gezählt werden die Meter. Unterwegs helfen wenige Dinge: ein
 * Eiswürfel, der Glacestand, der Nebel am Brunnen. Und manches heizt: der
 * heisse Asphalt der Strasse, ein Grill, der Rasensprenger mit warmem Wasser.
 * Ganz geschmolzen bleibt eine Pfütze mit Karotte, Hut und Knöpfen.
 *
 * Die Sonne steigt mit der Spielzeit: Am Morgen sind die Schatten lang und
 * gross, gegen Mittag kurz – und die Sonne brennt stärker. Der Weg führt sein
 * Vokabular eins nach dem andern ein, immer an derselben Stelle; danach
 * würfelt der Zufall (zufall.js – im Turnier für alle derselbe Weg), die
 * Schatten werden kleiner und schneller, die Sonnenstrecken länger.
 *
 * Gerechnet wird in festen Schritten (TAKT_MS) und in eigenen Einheiten: Der
 * Weg ist 64 breit, y zeigt hinauf, 4 Einheiten sind ein Meter. Der Kern
 * rechnet nur mit Grundrechenarten und Wurzeln (auch Sinus und Kosinus sind
 * hier Polynome) – so gibt derselbe Finger auf jedem Gerät denselben Lauf.
 * Der Finger zählt alle drei Schritte (33 ms, im Takt der Aufzeichnung): Die
 * Aufzeichnung (geist.js) hält genau diese Punkte fest, und wer einen Lauf
 * anschaut, sieht den Schneemann Schritt für Schritt wieder so gehen wie
 * damals.
 *
 * Die Gegner (geist.js) gehen als Schneemänner aus Licht mit (a, b: wohin
 * ihr Schneemann wollte, in halben Einheiten; c: 1 solange der Finger lag,
 * 4 sobald er geschmolzen war).
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "schneemann") return;

  const host = document.querySelector("#smr-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur der Weg – wo Schatten, Hilfen und Gefahren liegen. Was
  // nur fürs Bild da ist (Pflaster, Blumen, Tropfen), nimmt Math.random.
  const zufall = window.LernappZufall?.fuer?.("summerSnowman") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: der Weg, die Schatten, der Schneemann und die Hitze – ohne
  // Bild und ohne Ton. Dieselbe Saat und derselbe Finger geben denselben Lauf.
  function kernBauen(Z = {}) {
    const K = {
      // Der Weg: 64 breit, ein Abschnitt 50 hoch; 4 Einheiten sind ein Meter.
      W: 64, L: 50, M: 4,
      // Ein Schritt dauert 11 ms; der Finger zählt alle EIN Schritte (33 ms).
      TAKT_MS: 11, EIN: 3,
      // Der Schneemann: so schnell watschelt er (Einheiten je Sekunde), ganz
      // klein V_KLEIN schneller. Nicht näher als RAND an den Rand.
      V0: 21, V_KLEIN: 9, RAND: 2.5,
      // Das Schmelzen, als Anteil seiner ganzen Grösse je Sekunde: in der
      // Sonne am Morgen SONNE0, ab dem Mittag (MITTAG Sekunden Spielzeit)
      // SONNE_MAX; auf Asphalt mal ASPHALT. Im Schatten kühlt er nach
      // (KUEHL), im Nebel des Brunnens mehr (NEBEL). In der Mittagshitze
      // (HITZE), am Grill (GRILL, im Umkreis GRILL_R) und im Strahl des
      // Rasensprengers (SPRENGER) schmilzt er schneller – dort auch im
      // Schatten.
      SONNE0: 0.12, SONNE_MAX: 0.26, MITTAG: 110,
      ASPHALT: 1.7, KUEHL: 0.07, NEBEL: 0.3, HITZE: 0.8,
      GRILL: 0.4, GRILL_R: 9, SPRENGER: 0.6,
      // Die Hilfen: ein Eiswürfel gibt EIS, der Glacestand GLACE dazu – je
      // einmal, wer ihnen näher kommt als EIS_R, GLACE_R.
      EIS: 0.25, EIS_R: 3.4, GLACE: 0.5, GLACE_R: 6,
      // Die Sonne: wie lang ein Schatten fällt, je Einheit Höhe, am Morgen
      // (LANG0) und ab dem Mittag (LANG_MITTAG). Er fällt nach unten und ein
      // wenig nach links (SX, SY), und er ist um STRECK mal die Länge länger,
      // als das Ding breit ist.
      LANG0: 1.3, LANG_MITTAG: 0.45, SX: -0.3, SY: -1, STRECK: 0.3,
      // Die Mittagshitze: wo sie beginnt, wie schnell sie steigt (Einheiten
      // je Sekunde, und je Sekunde schneller, höchstens VH_MAX). Ist der
      // Schneemann weiter als VOR0 voraus, treibt er sie an (K_VOR je Einheit
      // darüber). Weiter als VOR_MAX geht er ihr nicht voraus, und höchstens
      // UNTER in sie hinein.
      H0: -20, VH0: 3.4, VH_A: 0.045, VH_MAX: 9.5,
      VOR0: 34, K_VOR: 0.07, VOR_MAX: 92, UNTER: 6,
      ...Z,
    };
    const { W, L } = K;
    const DT = K.TAKT_MS / 1000;
    const TAU = 6.283185307179586;
    const r2 = (v) => Math.round(v * 64) / 64;
    const mod = (a, b) => a - Math.floor(a / b) * b;
    const klemm = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

    // Sinus und Kosinus als Polynom (auf ±π gefaltet) – Math.sin rechnet
    // nicht jeder Browser bis aufs letzte Bit gleich.
    function sinus(x) {
      let a = mod(x + Math.PI, TAU) - Math.PI;
      // Auf ±π/2 spiegeln.
      if (a > Math.PI / 2) a = Math.PI - a;
      else if (a < -Math.PI / 2) a = -Math.PI - a;
      const q = a * a;
      return a * (1 - q / 6 * (1 - q / 20 * (1 - q / 42 * (1 - q / 72 * (1 - q / 110)))));
    }
    const kosinus = (x) => sinus(x + Math.PI / 2);
    const weich = (k) => k * k * (3 - 2 * k);

    // Ein Rauschen aus ganzen Zahlen.
    function rauschen(a, b) {
      let h = (a * 374761393 + b * 668265263) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      h ^= h >>> 16;
      return (h >>> 0) / 4294967296;
    }

    // -------------------------------------------------------------------------
    // Die Sonne
    // -------------------------------------------------------------------------
    // Wie weit der Tag ist: 0 am Morgen, 1 ab dem Mittag.
    const tag = (t) => klemm(t / K.MITTAG, 0, 1);
    const sonneBei = (t) => K.SONNE0 + (K.SONNE_MAX - K.SONNE0) * tag(t);
    // Die Schatten zur Zeit t: so weit fällt der eines Dings der Höhe 1
    // (ox, oy), so viel länger ist er (e).
    function licht(t) {
      const lang = K.LANG0 + (K.LANG_MITTAG - K.LANG0) * tag(t);
      return { lang, ox: K.SX * lang, oy: K.SY * lang, e: 1 + K.STRECK * lang };
    }

    // -------------------------------------------------------------------------
    // Der Weg: Abschnitt s reicht von s·L bis (s+1)·L.
    // -------------------------------------------------------------------------
    const neueWelt = (zahl) => ({ zahl, ab: [], n: 0 });
    function weltBis(Wt, s) {
      while (Wt.ab.length <= s) Wt.ab.push(abschnittBauen(Wt, Wt.ab.length));
      return Wt;
    }
    const abschnittBei = (Wt, y) => {
      const s = Math.max(0, Math.floor(y / L));
      weltBis(Wt, s);
      return Wt.ab[s];
    };

    // Ein Ding auf einer Spur: Es zieht mit vx quer über den Weg und kommt
    // nach span wieder – x läuft von -rand bis span - rand.
    const spurX = (o, t) => mod(o.x0 + o.vx * t, o.span) - o.rand;

    // Wie weit ein Klappschirm offen ist: Er steht offen, flattert (ab 0,48
    // seines Takts), klappt zu, bleibt zu und geht wieder auf.
    const KLAPP = { flattern: 0.46, zu: 0.58, unten: 0.7, auf: 0.84 };
    function offen(o, t) {
      if (!o.klapp) return 1;
      const p = mod(t / o.klapp.T + o.klapp.ph, 1);
      if (p < KLAPP.zu) return 1;
      if (p < KLAPP.unten) return 1 - weich((p - KLAPP.zu) / (KLAPP.unten - KLAPP.zu));
      if (p < KLAPP.auf) return 0;
      return weich((p - KLAPP.auf) / (1 - KLAPP.auf));
    }
    // Wie gross eine Schleierwolke gerade ist: Sie steht, löst sich auf,
    // ist weg und zieht sich wieder zusammen.
    const SCHLEIER = { weg: 0.56, leer: 0.7, da: 0.86 };
    function skala(o, t) {
      if (!o.schleier) return 1;
      const p = mod(t / o.schleier.T + o.schleier.ph, 1);
      if (p < SCHLEIER.weg) return 1;
      if (p < SCHLEIER.leer) return 1 - weich((p - SCHLEIER.weg) / (SCHLEIER.leer - SCHLEIER.weg));
      if (p < SCHLEIER.da) return 0;
      return weich((p - SCHLEIER.da) / (1 - SCHLEIER.da));
    }
    // Wohin der Baum gerade wiegt (nur sein Schatten und die Krone).
    const wiegen = (o, t) => o.amp * sinus(o.w * t + o.ph);
    // Wohin der Rasensprenger gerade spritzt (Richtung als Einheitsvektor).
    function strahl(o, t) {
      const a = o.w0 + o.amp * sinus(TAU * (t / o.T + o.ph));
      return { a, cx: kosinus(a), cy: sinus(a) };
    }

    // Liegt (x, y) im Schatten des Dings o – zur Zeit t, im Licht li?
    function schattig(o, x, y, t, li) {
      switch (o.art) {
        case "wolke": {
          const k = skala(o, t);
          if (k < 0.08) return false;
          const cx = spurX(o, t);
          for (const c of o.kreise) {
            const dx = x - cx - c.dx, dy = y - o.y - c.dy, r = c.r * k;
            if (dx * dx + dy * dy < r * r) return true;
          }
          return false;
        }
        case "zeppelin": {
          const dx = (x - spurX(o, t)) / o.rx, dy = (y - o.y) / o.ry;
          return dx * dx + dy * dy < 1;
        }
        case "ballon": {
          const dx = x - spurX(o, t), dy = y - o.y;
          return dx * dx + dy * dy < o.r * o.r;
        }
        case "schirm": case "leute": {
          const k = o.art === "schirm" ? offen(o, t) : 1;
          if (k < 0.2) return false;
          const px = o.art === "schirm" ? o.x : spurX(o, t);
          const rx = o.r * k, ry = o.r * k * li.e;
          const dx = (x - px - li.ox * o.h) / rx, dy = (y - o.y - li.oy * o.h) / ry;
          return dx * dx + dy * dy < 1;
        }
        case "baum": {
          const sx = wiegen(o, t) + li.ox * o.h, sy = li.oy * o.h;
          for (const c of o.kreise) {
            const dx = (x - o.x - c.dx - sx) / c.r, dy = (y - o.y - c.dy * li.e - sy) / (c.r * li.e);
            if (dx * dx + dy * dy < 1) return true;
          }
          return false;
        }
        case "stand": case "glace": {
          return imKasten(x, y, o.x + li.ox * o.h, o.y + li.oy * o.h, o.b, o.d * li.e, 1.6);
        }
        case "velo": {
          const dx = (x - spurX(o, t) - li.ox * o.h * 0.5) / (o.len / 2), dy = (y - o.y - li.oy * o.h * 0.5) / (o.b / 2 + li.lang * o.h * 0.5);
          return dx * dx + dy * dy < 1;
        }
        case "wagen": {
          return imKasten(x, y, spurX(o, t) + li.ox * o.h * 0.5, o.y + li.oy * o.h * 0.5, o.len / 2, o.b / 2 + li.lang * o.h * 0.5, 1.8);
        }
        default: return false;
      }
    }
    // Ein Kasten mit runden Ecken: Mitte, halbe Breite und Höhe, Rundung.
    function imKasten(x, y, cx, cy, hb, hh, r) {
      const dx = Math.max(Math.abs(x - cx) - (hb - r), 0), dy = Math.max(Math.abs(y - cy) - (hh - r), 0);
      return dx * dx + dy * dy < r * r;
    }

    // Was an der Stelle (x, y) zur Zeit t gilt: Schatten, Nebel, Asphalt,
    // Grill, Sprenger – und eine Hilfe in Reichweite.
    function lageBei(Wt, x, y, t, out = {}) {
      out.schatten = false; out.nebel = false; out.asphalt = false; out.grill = false; out.sprenger = false;
      const li = licht(t);
      const s0 = Math.max(0, Math.floor(y / L) - 1);
      weltBis(Wt, s0 + 2);
      for (let s = s0; s <= s0 + 2; s += 1) {
        const a = Wt.ab[s];
        if (!out.asphalt) for (const b of a.boden) if (b.art === "asphalt" && y >= b.y0 && y < b.y1) out.asphalt = true;
        for (const o of a.dinge) {
          if (y < o.yu || y > o.yo) continue;
          if (o.art === "brunnen") {
            const dx = x - o.x, dy = y - o.y;
            if (dx * dx + dy * dy < o.rn * o.rn) out.nebel = true;
          } else if (o.art === "grill") {
            const dx = x - o.x, dy = y - o.y;
            if (dx * dx + dy * dy < K.GRILL_R * K.GRILL_R) out.grill = true;
          } else if (o.art === "sprenger") {
            const dx = x - o.x, dy = y - o.y, d2 = dx * dx + dy * dy;
            if (d2 < o.len * o.len && d2 > 1) {
              const st = strahl(o, t), d = Math.sqrt(d2);
              if ((dx * st.cx + dy * st.cy) / d > o.cosHalb) out.sprenger = true;
            }
          } else if (!out.schatten && schattig(o, x, y, t, li)) out.schatten = true;
        }
      }
      return out;
    }

    // Wie schnell der Schneemann schmilzt (negativ) oder nachkühlt – und was
    // ihn am meisten schmelzen lässt.
    function rateVon(lage, imHitze, t, out = {}) {
      let rate = 0, art = "", stark = 0;
      if (imHitze) { rate = -K.HITZE; art = "hitze"; stark = K.HITZE; }
      else if (lage.nebel) rate = K.NEBEL;
      else if (lage.schatten) rate = K.KUEHL;
      else {
        const s = sonneBei(t) * (lage.asphalt ? K.ASPHALT : 1);
        rate = -s; art = lage.asphalt ? "asphalt" : "sonne"; stark = s;
      }
      if (lage.grill) { rate -= K.GRILL; if (K.GRILL > stark) { art = "grill"; stark = K.GRILL; } }
      if (lage.sprenger) { rate -= K.SPRENGER; if (K.SPRENGER > stark) { art = "sprenger"; stark = K.SPRENGER; } }
      out.rate = rate;
      out.art = art;
      return out;
    }

    // -------------------------------------------------------------------------
    // Die Abschnitte
    // -------------------------------------------------------------------------
    // Die ersten führen eins nach dem andern ein, immer an derselben Stelle:
    // Wolken, den Brunnen, Sonnenschirme, Bäume, Klappschirme, Velos, Leute
    // mit Schirm, den Glacestand, den Zeppelin, die Strasse, den Grill, den
    // Rasensprenger, Schleierwolken. Danach würfelt der Zufall.
    const THEMA = ["platz", "platz", "brunnen", "cafe", "cafe", "park", "cafe", "velo", "promenade", "markt", "platz", "strasse", "park", "badi", "platz"];
    const FARBEN = 5;

    function abschnittBauen(Wt, s) {
      const z = Wt.zahl;
      const y0 = s * L, y1 = y0 + L;
      // Wie weit die Steigerung ist: ab dem fünften Abschnitt bis zum 28.
      const g = klemm((s - 4) / 24, 0, 1);
      const gr = 1 - 0.33 * g;          // so viel kleiner werden die Schatten
      const tp = 1 + 0.9 * g;           // so viel schneller
      const a = { s, y0, y1, g, thema: THEMA[s] || "platz", dinge: [], boden: [] };
      const dazu = (o) => {
        o.id = s * 100 + a.dinge.length;
        a.dinge.push(o);
        return o;
      };
      const seite = () => (z() < 0.5 ? -1 : 1);

      // --- Bausteine ---
      const wolken = (y, vx, R, luecke, schleier = 0) => {
        // Eine Spur mit Wolken: so gross (R), so weit auseinander.
        const n = 2;
        const breit = 2 * R + luecke;
        const rand = R * 1.25 + 2;
        const span = Math.max(W + 2 * rand, n * breit);
        const x0 = z() * span;
        for (let i = 0; i < n; i += 1) {
          const kreise = [{ dx: 0, dy: 0, r: r2(R * 0.72) }];
          const m = 4 + Math.floor(z() * 3);
          for (let j = 0; j < m; j += 1) {
            const w = (j / m) * TAU + z() * 0.8;
            kreise.push({ dx: r2(kosinus(w) * R * 0.55), dy: r2(sinus(w) * R * 0.32), r: r2(R * (0.38 + z() * 0.18)) });
          }
          const o = dazu({ art: "wolke", y: r2(y), x0: r2(x0 + (i * span) / n + (z() - 0.5) * luecke * 0.4), vx: r2(vx), span: r2(span), rand: r2(rand), kreise, R: r2(R) });
          if (schleier) o.schleier = { T: r2(schleier), ph: r2((i + z() * 0.3) / n) };
          o.yu = o.y - R; o.yo = o.y + R;
        }
      };
      const schirm = (x, y, r, klapp = 0, ph = 0) => {
        const o = dazu({ art: "schirm", x: r2(x), y: r2(y), r: r2(r), h: 5, farbe: Math.floor(z() * FARBEN), klapp: klapp ? { T: r2(klapp), ph: r2(ph) } : null });
        o.yu = o.y - r * 1.5 - 5 * K.LANG0 - 1; o.yo = o.y + r;
        return o;
      };
      const baum = (x, y, R) => {
        const kreise = [{ dx: 0, dy: 0, r: r2(R * 0.7) }];
        for (let j = 0; j < 5; j += 1) {
          const w = (j / 5) * TAU + z();
          kreise.push({ dx: r2(kosinus(w) * R * 0.42), dy: r2(sinus(w) * R * 0.38), r: r2(R * (0.45 + z() * 0.15)) });
        }
        const o = dazu({ art: "baum", x: r2(x), y: r2(y), h: 10, R: r2(R), kreise, amp: r2(1.6 + z() * 0.8), w: r2(1.5 + z() * 0.6), ph: r2(z() * TAU) });
        o.yu = o.y - R * 1.6 - 10 * K.LANG0 - 3; o.yo = o.y + R * 1.6;
        return o;
      };
      const spur = (art, y, vx, abstand, extra) => {
        // Eine Spur mit Velos, Wagen, Leuten: abstand in Sekunden.
        const rand = extra.rand;
        const span = Math.max(W + 2 * rand, Math.abs(vx) * abstand);
        const n = Math.max(1, Math.round(span / (Math.abs(vx) * abstand)));
        const x0 = z() * span;
        for (let i = 0; i < n; i += 1) {
          const o = dazu({ art, y: r2(y), x0: r2(x0 + (i * span) / n), vx: r2(vx), span: r2(span), ...extra });
          o.yu = o.y - (extra.yu || 12); o.yo = o.y + (extra.yo || 4);
        }
      };
      const velos = (y, vx, abstand) => spur("velo", y, vx, abstand, { rand: 6, len: 7, b: 2.4, h: 3, farbe: Math.floor(z() * FARBEN), yu: 8, yo: 3 });
      const wagen = (y, vx, abstand) => {
        a.boden.push({ art: "asphalt", y0: y - 9, y1: y + 9 });
        spur("wagen", y, vx, abstand, { rand: 12, len: 18, b: 8, h: 5, farbe: Math.floor(z() * FARBEN), yu: 16, yo: 6 });
      };
      const leute = (y, vx, abstand) => spur("leute", y, vx, abstand, { rand: 6, r: 4.4, h: 4, farbe: Math.floor(z() * FARBEN), yu: 12, yo: 5 });
      const zeppelin = (y, vx) => {
        const rand = 30;
        const o = dazu({ art: "zeppelin", y: r2(y), x0: r2(z() * (W + 2 * rand)), vx: r2(vx), span: W + 2 * rand + 20, rand, rx: 26, ry: 8.5 });
        o.yu = o.y - 9; o.yo = o.y + 9;
      };
      const ballon = (y, vx) => {
        const rand = 12;
        const o = dazu({ art: "ballon", y: r2(y), x0: r2(z() * (W + 2 * rand)), vx: r2(vx), span: W + 2 * rand + 30, rand, r: 8 });
        o.yu = o.y - 9; o.yo = o.y + 9;
      };
      const stand = (x, y, b, d) => {
        const o = dazu({ art: "stand", x: r2(x), y: r2(y), b: r2(b), d: r2(d), h: 5, farbe: Math.floor(z() * FARBEN) });
        o.yu = o.y - d * 1.5 - 5 * K.LANG0 - 1; o.yo = o.y + d;
      };
      const eis = (x, y) => { const o = dazu({ art: "eis", x: r2(x), y: r2(y), hilfe: true }); o.yu = o.y - 4; o.yo = o.y + 4; };
      const glace = (x, y) => {
        const o = dazu({ art: "glace", x: r2(x), y: r2(y), b: 7, d: 4.5, h: 5, hilfe: true });
        o.yu = o.y - 4.5 * 1.5 - 5 * K.LANG0 - 7; o.yo = o.y + 5;
      };
      const brunnen = (x, y) => { const o = dazu({ art: "brunnen", x: r2(x), y: r2(y), rb: 5, rn: 11 }); o.yu = o.y - 11; o.yo = o.y + 11; };
      const grill = (x, y) => { const o = dazu({ art: "grill", x: r2(x), y: r2(y) }); o.yu = o.y - K.GRILL_R; o.yo = o.y + K.GRILL_R; };
      const sprenger = (x, y, T) => {
        // Er spritzt nach oben und schwenkt hin und her.
        const o = dazu({ art: "sprenger", x: r2(x), y: r2(y), len: 16, cosHalb: 0.94, w0: Math.PI / 2, amp: 1.25, T: r2(T), ph: r2(z()) });
        o.yu = o.y - 16; o.yo = o.y + 16;
      };

      // --- Die Einführung ---
      if (s === 0) {
        // Die Dorflinde: In ihrem Schatten steht er am Anfang.
        baum(36, y0 + 13, 14).amp = 0.8;
        wolken(y0 + 36, 2.2, 15, 5);
      } else if (s === 1) {
        wolken(y0 + 12, -2.5, 14, 7);
        wolken(y0 + 36, 2.3, 14, 8);
      } else if (s === 2) {
        brunnen(32 + (z() - 0.5) * 16, y0 + 18);
        wolken(y0 + 40, -2.7, 13.5, 9);
      } else if (s === 3) {
        const sx = seite();
        schirm(32 - sx * 16, y0 + 6, 7);
        schirm(32 + sx * 12, y0 + 10, 7);
        schirm(32 - sx * 2, y0 + 24, 7);
        schirm(32 + sx * 22, y0 + 28, 6.5);
        schirm(32 - sx * 18, y0 + 41, 6.5);
        schirm(32 + sx * 8, y0 + 44, 6.5);
      } else if (s === 4) {
        const sx = seite();
        schirm(32 - sx * 14, y0 + 8, 6.5);
        schirm(32 + sx * 10, y0 + 12, 6);
        schirm(32 + sx * 18, y0 + 26, 6.5);
        schirm(32 - sx * 8, y0 + 30, 6);
        schirm(32 - sx * 6, y0 + 44, 6.5);
        eis(32 + sx * 17, y0 + 43);
      } else if (s === 5) {
        const sx = seite();
        baum(32 - sx * 14, y0 + 12, 12);
        baum(32 + sx * 12, y0 + 26, 11);
        baum(32 - sx * 10, y0 + 43, 12);
      } else if (s === 6) {
        const sx = seite();
        schirm(32 - sx * 12, y0 + 8, 7, 5, 0);
        schirm(32 + sx * 12, y0 + 22, 7, 5, 0.33);
        schirm(32 - sx * 10, y0 + 38, 7, 5, 0.66);
        schirm(32 + sx * 24, y0 + 6, 5.5);
        schirm(32 - sx * 25, y0 + 26, 5.5);
      } else if (s === 7) {
        const sx = seite();
        velos(y0 + 15, 15 * sx, 3.2);
        velos(y0 + 33, -15 * sx, 3.6);
        schirm(32 - sx * 20, y0 + 25, 6.5);
        schirm(32 + sx * 6, y0 + 25, 6);
        schirm(32 + sx * 20, y0 + 45, 6.5);
        schirm(32 - sx * 8, y0 + 46, 6);
      } else if (s === 8) {
        const sx = seite();
        leute(y0 + 10, 4 * sx, 6);
        leute(y0 + 25, -3.6 * sx, 6.5);
        leute(y0 + 40, 4.4 * sx, 6);
        schirm(32 + sx * 25, y0 + 18, 5.5);
        schirm(32 - sx * 25, y0 + 33, 5.5);
      } else if (s === 9) {
        const sx = seite();
        glace(32 + sx * 20, y0 + 22);
        stand(32 - sx * 14, y0 + 10, 7, 4);
        stand(32 - sx * 8, y0 + 38, 7, 4);
        wolken(y0 + 30, 2.8 * sx, 12, 14);
      } else if (s === 10) {
        zeppelin(y0 + 26, 3.2 * seite());
        schirm(10 + z() * 8, y0 + 8, 6);
        schirm(46 + z() * 8, y0 + 44, 6);
      } else if (s === 11) {
        const sx = seite();
        wagen(y0 + 25, 11 * sx, 5.5);
        baum(32 - sx * 18, y0 + 6, 9);
        baum(32 + sx * 18, y0 + 45, 9);
      } else if (s === 12) {
        const sx = seite();
        grill(32 + sx * 12, y0 + 24);
        baum(32 - sx * 14, y0 + 20, 10.5);
        wolken(y0 + 42, -3 * sx, 12, 12);
      } else if (s === 13) {
        const sx = seite();
        sprenger(32 + sx * 4, y0 + 24, 4.2);
        schirm(32 - sx * 22, y0 + 10, 6);
        schirm(32 + sx * 22, y0 + 40, 6);
        eis(32 - sx * 20, y0 + 32);
      } else if (s === 14) {
        wolken(y0 + 14, 2.6, 13, 6, 7);
        wolken(y0 + 38, -2.6, 13, 6, 7.5);
      } else {
        // --- Danach: zwei Bausteine je Abschnitt, aus dem Zufall ---
        const halb = [y0 + 13, y0 + 37];
        const wahl = [];
        const topf = [
          ["wolken", 3], ["schleier", 1 + 2 * g], ["schirme", 2.5], ["klapp", 1 + 1.5 * g], ["baum", 1.6],
          ["velo", 1.3], ["leute", 1.4], ["wagen", 0.8 + 0.6 * g], ["markt", 1.1], ["luft", 0.7],
        ];
        const summe = topf.reduce((n, [, w]) => n + w, 0);
        for (const y of halb) {
          let r = z() * summe, art = topf[0][0];
          for (const [name, w] of topf) { r -= w; if (r <= 0) { art = name; break; } }
          // Zweimal hintereinander dasselbe Grosse nicht.
          if ((art === "wagen" || art === "luft") && wahl.includes(art)) art = "schirme";
          wahl.push(art);
          const sx = seite();
          const v = (lo, hi) => (lo + z() * (hi - lo)) * tp * sx;
          if (art === "wolken") wolken(y, v(2.4, 3.6), 13 * gr, 6 + 16 * g);
          else if (art === "schleier") wolken(y, v(2.2, 3.2), 13 * gr, 5 + 10 * g, 6.5 + z() * 2);
          else if (art === "schirme") {
            const n = z() < 0.5 ? 2 : 3;
            const r = 6.5 * gr;
            for (let i = 0; i < n; i += 1) schirm(8 + ((i + 0.3 + z() * 0.4) / n) * 48, y + (i % 2 ? 6 : -6) + (z() - 0.5) * 4, r);
          } else if (art === "klapp") {
            const T = 5 - 1.4 * g;
            const ph = z();
            schirm(14 + z() * 12, y - 6, 7 * gr, T, ph);
            schirm(38 + z() * 12, y + 6, 7 * gr, T, ph + 0.4 + z() * 0.2);
          } else if (art === "baum") baum(14 + z() * 36, y, 11 * gr);
          else if (art === "velo") { velos(y, v(15, 18), 3.4 - 0.8 * g); schirm(z() < 0.5 ? 10 : 54, y + 10, 6 * gr); }
          else if (art === "leute") { leute(y - 5, v(3.6, 5), 7 - 2 * g); leute(y + 6, -v(3.6, 5), 7.5 - 2 * g); }
          else if (art === "wagen") { wagen(y, v(10, 13), 5.5 - 1.5 * g); }
          else if (art === "markt") { stand(14 + z() * 10, y - 5, 7 * gr, 4); stand(40 + z() * 10, y + 6, 7 * gr, 4); }
          else if (z() < 0.55) zeppelin(y, v(2.8, 4)); else ballon(y, v(2.4, 3.6));
        }
        // Wie es dort aussieht, sagt, was dort ist (nur fürs Bild).
        a.thema = wahl.includes("wagen") ? "strasse" : wahl.includes("velo") ? "velo" : wahl.includes("markt") ? "markt"
          : wahl.includes("leute") ? "promenade" : wahl.includes("baum") ? "park" : wahl.includes("schirme") || wahl.includes("klapp") ? "cafe" : "platz";
        // Gefahren: mit der Steigerung häufiger – nie zwei im Abschnitt.
        const gef = z();
        if (gef < 0.12 + 0.25 * g) grill(10 + z() * 44, y0 + 25 + (z() - 0.5) * 10);
        else if (gef < 0.24 + 0.4 * g) sprenger(12 + z() * 40, y0 + 25 + (z() - 0.5) * 8, 4.5 - 1.2 * g);
        // Hilfen: alle sieben Abschnitte ein Brunnen, alle neun der
        // Glacestand – in festem Abstand; dazwischen ab und zu ein Eiswürfel.
        if (a.dinge.some((o) => o.art === "sprenger")) a.thema = "badi";
        else if (a.dinge.some((o) => o.art === "grill") && a.thema !== "strasse") a.thema = "park";
        if (s % 7 === 0) brunnen(12 + z() * 40, y0 + 25);
        else if (s % 9 === 4) glace(z() < 0.5 ? 12 : 52, y0 + 25);
        else if (z() < 0.35) eis(8 + z() * 48, y0 + 8 + z() * 34);
      }
      return a;
    }

    // -------------------------------------------------------------------------
    // Der Lauf
    // -------------------------------------------------------------------------
    // sn: der Schneemann – k wie viel von ihm noch da ist (1 ganz, 0 eine
    // Pfütze), schatten ob er gerade im Schatten steht. H: wo die Mittagshitze
    // ist. ziel: wohin er will. genommen: welche Hilfen schon weg sind.
    function neuerLauf(Wt) {
      weltBis(Wt, 2);
      const S = {
        W: Wt, tick: 0, ms: 0,
        sn: { x: 30, y: 0, vx: 0, vy: 0, k: 1, schatten: true, nebel: false, rate: 0, art: "" },
        ziel: { x: 30, y: 0 },
        H: K.H0, vH: K.VH0, maxY: 0, punkte: 0,
        aus: false, grund: "", ereignis: [], genommen: new Set(),
        eis: 0, glace: 0, sonneMs: 0,
      };
      return S;
    }

    const lage = {};
    const rate = {};
    function schritt(S, tx, ty) {
      S.ereignis.length = 0;
      if (S.aus) return;
      if (tx !== undefined) { S.ziel.x = tx; S.ziel.y = ty; }
      const sn = S.sn;
      const t = S.ms / 1000;
      // Wohin: nicht über den Rand, nicht weiter voraus als VOR_MAX, nicht
      // tiefer in die Hitze als UNTER.
      const zx = klemm(S.ziel.x, K.RAND, W - K.RAND);
      const zy = klemm(S.ziel.y, S.H - K.UNTER, S.H + K.VOR_MAX);
      const v = K.V0 + K.V_KLEIN * (1 - sn.k);
      const dx = zx - sn.x, dy = zy - sn.y, d = Math.sqrt(dx * dx + dy * dy);
      const weit = v * DT;
      if (d <= weit) { sn.vx = dx / DT; sn.vy = dy / DT; sn.x = zx; sn.y = zy; }
      else { sn.vx = (dx / d) * v; sn.vy = (dy / d) * v; sn.x += (dx / d) * weit; sn.y += (dy / d) * weit; }

      // Die Mittagshitze steigt – schneller, wer weit vorne geht.
      const vor = sn.y - S.H;
      S.vH = Math.min(K.VH_MAX, K.VH0 + K.VH_A * t) + K.K_VOR * Math.max(0, vor - K.VOR0);
      S.H += S.vH * DT;

      // Sonne oder Schatten?
      lageBei(S.W, sn.x, sn.y, t, lage);
      const imHitze = sn.y < S.H;
      rateVon(lage, imHitze, t, rate);
      const warSchatten = sn.schatten;
      sn.schatten = lage.schatten || lage.nebel;
      if (sn.schatten !== warSchatten && !imHitze) S.ereignis.push({ art: sn.schatten ? "schatten" : "sonne" });
      if (lage.nebel && !sn.nebel) S.ereignis.push({ art: "nebel" });
      sn.nebel = lage.nebel;
      sn.rate = rate.rate;
      sn.art = rate.art;
      if (rate.rate < 0) S.sonneMs += K.TAKT_MS;
      sn.k = Math.min(1, sn.k + rate.rate * DT);

      // Die Hilfen in Reichweite.
      for (let s = Math.max(0, Math.floor(sn.y / L) - 1); s <= Math.floor(sn.y / L) + 1; s += 1) {
        for (const o of S.W.ab[s].dinge) {
          if (!o.hilfe || S.genommen.has(o.id)) continue;
          const r = o.art === "eis" ? K.EIS_R : K.GLACE_R;
          // Der Glacestand gibt am Tresen, vor dem Kiosk.
          const hy = o.art === "eis" ? o.y : o.y - o.d - 2;
          const ex = sn.x - o.x, ey = sn.y - hy;
          if (ex * ex + ey * ey > r * r) continue;
          S.genommen.add(o.id);
          const vorher = sn.k;
          sn.k = Math.min(1, sn.k + (o.art === "eis" ? K.EIS : K.GLACE));
          if (o.art === "eis") S.eis += 1; else S.glace += 1;
          S.ereignis.push({ art: o.art, id: o.id, x: o.x, y: hy, mehr: sn.k - vorher });
        }
      }

      if (sn.y > S.maxY) S.maxY = sn.y;
      S.punkte = Math.max(0, Math.floor(S.maxY / K.M));
      S.ms += K.TAKT_MS;
      S.tick += 1;
      if (sn.k <= 0) {
        sn.k = 0;
        S.aus = true;
        S.grund = sn.art || "sonne";
        S.ereignis.push({ art: "aus", grund: S.grund });
      }
    }

    // Wie nah der Schneemann am Ende ist – und was ihn gerade schmelzen lässt.
    return {
      K, DT, TAU, neueWelt, weltBis, abschnittBei, neuerLauf, schritt, lageBei, rateVon, schattig, licht, sonneBei, tag,
      spurX, offen, skala, wiegen, strahl, sinus, kosinus, rauschen, KLAPP, SCHLEIER, imKasten,
    };
  }
  // --- Kern: Ende ---

  // --- Pilot: Anfang ---
  // Der Pilot: ein Schneemann, der den Weg kennt. Alle drei Lesungen
  // (100 ms) schaut er sich Ziele in Reichweite an – wie viel Sonne ihn der
  // Weg dorthin kostet, ob er dort eine Weile im Schatten bleibt, wie weit
  // es ihn voranbringt und wie nah die Hitze ist – und geht zum besten.
  // Für die Vorführung und die Prüfskripte.
  function pilotBauen(kern, o = {}) {
    const { K } = kern;
    const VORAN = o.voran ?? 0.006;      // so viel ist eine Einheit voran wert (in Grösse)
    const ABSTAND = o.abstand ?? 26;     // so weit will er der Hitze voraus sein
    const lage = {};
    const rate = {};
    const pilotNeu = (p = {}) => ({ n: 0, ziel: null, ...p });
    // Was es kostet, von (x, y) zur Zeit t gerade nach (gx, gy) zu gehen und
    // dort eine Weile zu warten.
    function kosten(S, x, y, gx, gy, t, v, Hv) {
      const dx = gx - x, dy = gy - y, d = Math.sqrt(dx * dx + dy * dy);
      const T = d / v;
      const n = Math.max(1, Math.ceil(T / 0.07));
      let k = 0, hilfe = 0;
      for (let i = 1; i <= n; i += 1) {
        const f = i / n, tt = t + T * f;
        const px = x + dx * f, py = y + dy * f;
        const H = S.H + Hv * (tt - t);
        kern.lageBei(S.W, px, py, tt, lage);
        kern.rateVon(lage, py < H, tt, rate);
        k -= rate.rate * (T / n);
      }
      // Dort warten: noch 0,9 s.
      for (let i = 1; i <= 3; i += 1) {
        const tt = t + T + i * 0.3;
        const H = S.H + Hv * (tt - t);
        kern.lageBei(S.W, gx, gy, tt, lage);
        kern.rateVon(lage, gy < H, tt, rate);
        k -= rate.rate * 0.3 * 0.8;
      }
      // Hilfen unterwegs.
      for (let s = Math.max(0, Math.floor(Math.min(y, gy) / K.L) - 1); s <= Math.floor(Math.max(y, gy) / K.L) + 1; s += 1) {
        for (const q of kern.abschnittBei(S.W, s * K.L + 1).dinge) {
          if (!q.hilfe || S.genommen.has(q.id)) continue;
          const hy = q.art === "eis" ? q.y : q.y - q.d - 2;
          const l2 = d * d || 1;
          const u = Math.max(0, Math.min(1, ((q.x - x) * dx + (hy - y) * dy) / l2));
          const ex = x + dx * u - q.x, ey = y + dy * u - hy;
          if (ex * ex + ey * ey < (q.art === "eis" ? K.EIS_R : K.GLACE_R) ** 2 * 0.7) hilfe += Math.min(1 - S.sn.k, q.art === "eis" ? K.EIS : K.GLACE);
        }
      }
      return { k: k - hilfe, T };
    }
    function ziel(S, p = null) {
      const sn = S.sn;
      const t = S.ms / 1000;
      const st = p || {};
      st.n = (st.n || 0) + 1;
      if (st.ziel && st.n % 3 !== 1) return st.ziel;
      const v = K.V0 + K.V_KLEIN * (1 - sn.k);
      const Hv = S.vH;
      let best = null, bw = -Infinity;
      const vorsicht = 1 + 1.5 * (1 - sn.k);
      for (let gx = -28; gx <= 28; gx += 4) {
        for (let gy = -12; gy <= 36; gy += 4) {
          const x = Math.max(K.RAND, Math.min(K.W - K.RAND, sn.x + gx));
          const y = Math.min(S.H + K.VOR_MAX - 2, sn.y + gy);
          const c = kosten(S, sn.x, sn.y, x, y, t, v, Hv);
          const vor = y - (S.H + Hv * (c.T + 0.9));
          let w = (y - sn.y) * VORAN - c.k * vorsicht;
          if (vor < ABSTAND) w -= (ABSTAND - vor) * 0.012;
          if (vor < 8) w -= (8 - vor) * 0.05;
          // Lieber nicht am Rand.
          w -= Math.max(0, 6 - Math.min(x, K.W - x)) * 0.002;
          if (st.ziel && Math.abs(st.ziel.x - x) < 3 && Math.abs(st.ziel.y - y) < 3) w += 0.004;
          if (w > bw) { bw = w; best = { x, y }; }
        }
      }
      st.ziel = best;
      return best;
    }
    return { pilotNeu, ziel, kosten };
  }
  // --- Pilot: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const { W, L } = K;
  const pilot = pilotBauen(kern);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const STURZ_MS = 1700;          // so lange sieht man die Pfütze, bevor die Tafel kommt
  // Der Finger als Touchpad, eins zu eins: Der Schneemann geht so weit wie
  // der Finger – aber nicht schneller, als er watscheln kann. Was der Finger
  // weiter zieht, als die LEINE reicht (Einheiten vor dem Schneemann),
  // verfällt: So läuft er nach dem Loslassen nicht lange nach, und wer
  // innehält, hält ihn an. Die Maus zeigt, wohin er geht.
  const VORN = 0.46, TOUCHPAD = 1;
  const LEINE = 2.5;
  const UNTEN = 12;               // so hoch über dem unteren Bildrand steht die Mittagshitze (Einheiten)
  const HOCH = 0.55;              // so weit hebt sich im Bild, was hoch ist – je Einheit Höhe
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.schneemann", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    S: null,                // der Lauf des Kerns: Weg, Schneemann, Mittagshitze
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der er ganz geschmolzen war
    dauer: 0,               // die Spielzeit (ms), zu der er ganz geschmolzen war
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    kam: 0,                 // der untere Bildrand auf dem Weg
    intro: 0,               // beim ersten Öffnen: Der Blick gleitet vom Platz zum Schneemann
    // Wohin der Schneemann will, wie die Aufzeichnung es hält: halbe
    // Einheiten, c 1 solange der Finger liegt.
    ziel: { a: 60, b: 0, c: 0 },
    band: 0,                // wie sichtbar «verbunden» ist (Finger liegt, Maus im Bild): 0 bis 1
    teile: [],              // Tropfen, Dampf, Nebel, Rauch, Flocken, Funkeln
    pfuetzen: [],           // die Spur, die er in der Sonne hinterlässt
    stoss: 0,
    verlust: null,          // die Pfütze am Schluss
    // Nur fürs Bild: wie er geht und schaut, wie kühl er aussieht.
    sn: { x: 30, y: 0, k: 1, blick: -Math.PI / 2, schritt: 0, tempo: 0, sch: 1, tropf: 0, spur: 0, hilfe: -9, sonnig: 0, dampf: 0, funkel: 0 },
    merk: new Map(),        // je Ding: was zuletzt war (Klappschirm, Velo, Wagen) – für den Ton
    tasten: { l: 0, r: 0, u: 0, d: 0 },
    tastenWar: false,
    losZeit: 0,
    neuling: true,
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
  let ersterStart = true;
  // Der Finger (oder die Maus): wo er liegt, in CSS-Pixeln der Leinwand; zx,
  // zh: wohin er den Schneemann gezogen hat (nur bei Berührung) – zx quer auf
  // dem Weg, zh über dem unteren Bildrand (Einheiten). Das Ziel hängt so am
  // Bild, nicht am Weg: Steigt das Bild mit der Hitze, steigt der
  // Schneemann unter dem ruhenden Finger mit.
  const zeiger = { da: false, x: 0, y: 0, art: "touch", id: null, zx: 0, zh: 0 };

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

  // Der Sommer: Grillen, von fern die Badi – und was nah ist: der Brunnen,
  // der Grill, der Rasensprenger, der Zeppelin. Und das leise Zischen, wenn
  // er in der Sonne steht.
  let kl = null;
  function kulisseAn() {
    kulisseAus();
    const k = klang();
    if (!k?.kulisse) return;
    kl = {
      sommer: k.kulisse("schneemann.sommer", { laut: 0 }),
      badi: k.kulisse("schneemann.badi", { laut: 0 }),
      zischen: k.kulisse("schneemann.zischen", { laut: 0 }),
      brunnen: k.kulisse("schneemann.brunnen", { laut: 0 }),
      grill: k.kulisse("schneemann.grill", { laut: 0 }),
      sprenger: k.kulisse("schneemann.sprenger", { laut: 0 }),
      zeppelin: k.kulisse("schneemann.zeppelin", { laut: 0 }),
    };
  }

  function kulisseAus() {
    if (!kl) return;
    Object.values(kl).forEach((x) => x?.stop?.());
    kl = null;
  }

  function klangTakt() {
    if (!kl) return;
    const S = state.S;
    const still = !S || state.phase === "bereit" || state.phase === "ende";
    if (still) { Object.values(kl).forEach((x) => x.laut(0)); return; }
    const sn = S.sn, t = S.ms / 1000;
    let badi = 0, brunnen = 0, grill = 0, sprenger = 0, zepp = 0;
    const s0 = Math.max(0, Math.floor(sn.y / L) - 2);
    for (let s = s0; s <= s0 + 4; s += 1) {
      const ab = kern.abschnittBei(S.W, s * L + 1);
      if (ab.thema === "badi") badi = Math.max(badi, 1 - Math.abs(ab.y0 + L / 2 - sn.y) / 110);
      for (const o of ab.dinge) {
        if (o.art === "brunnen") brunnen = Math.max(brunnen, 1 - Math.hypot(o.x - sn.x, o.y - sn.y) / 45);
        else if (o.art === "grill") grill = Math.max(grill, 1 - Math.hypot(o.x - sn.x, o.y - sn.y) / 32);
        else if (o.art === "sprenger") sprenger = Math.max(sprenger, 1 - Math.hypot(o.x - sn.x, o.y - sn.y) / 38);
        else if (o.art === "zeppelin") zepp = Math.max(zepp, 1 - Math.hypot(kern.spurX(o, t) - sn.x, o.y - sn.y) / 75);
      }
    }
    kl.sommer.laut(0.3);
    kl.badi.laut(0.08 + 0.32 * clamp(badi, 0, 1));
    kl.brunnen.laut(0.55 * clamp(brunnen, 0, 1));
    kl.grill.laut(0.6 * clamp(grill, 0, 1));
    kl.sprenger.laut(0.45 * clamp(sprenger, 0, 1));
    kl.zeppelin.laut(0.35 * clamp(zepp, 0, 1));
    const schmilzt = !state.endet && sn.rate < 0 ? clamp(-sn.rate / 0.7, 0, 1) : 0;
    kl.zischen.setze(schmilzt);
    kl.zischen.laut(schmilzt > 0 ? 0.22 + 0.5 * schmilzt : 0);
  }

  // ---------------------------------------------------------------------------
  // Teilchen: Tropfen, Spritzer, Dampf, Funkeln, Flocken, Nebel, Rauch
  // ---------------------------------------------------------------------------
  // x, y auf dem Weg, z über dem Boden (im Bild nach oben, Einheiten).
  function teil(art, x, y, z, vx, vy, vz, leben, r) {
    if (state.teile.length > (ruhig() ? 60 : 240)) return;
    state.teile.push({ art, x, y, z, vx, vy, vz, leben, max: leben, r });
  }

  function flocken(x, y, n) {
    const zahl = ruhig() ? Math.ceil(n / 3) : n;
    for (let i = 0; i < zahl; i += 1) {
      const w = Math.random() * TAU, v = 4 + Math.random() * 8;
      teil("flocke", x, y, 2 + Math.random() * 3, Math.cos(w) * v, Math.sin(w) * v * 0.6, 6 + Math.random() * 8, 0.7 + Math.random() * 0.5, 0.35 + Math.random() * 0.3);
    }
  }

  function funkeln(x, y, n) {
    const zahl = ruhig() ? Math.ceil(n / 2) : n;
    const k = 0.46 + 0.54 * state.sn.k;
    for (let i = 0; i < zahl; i += 1) {
      teil("funkel", x + (Math.random() - 0.5) * 5 * k, y + (Math.random() - 0.5) * 1.5, (1 + Math.random() * 8) * k, 0, 0, 0.5, 0.5 + Math.random() * 0.4, 0.5 + Math.random() * 0.4);
    }
  }

  // ---------------------------------------------------------------------------
  // Ereignisse aus dem Kern
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "schatten") {
        // Aus der Sonne in den Schatten: ein kühler Hauch – nur, wenn er eine
        // Weile in der Sonne stand.
        if (state.zeit - state.sn.sonnig > 0.6) ton("schneemann.kuehl", { laut: 0.2 }, 700);
        funkeln(S.sn.x, S.sn.y, 4);
      } else if (e.art === "sonne") {
        state.sn.sonnig = state.zeit;
      } else if (e.art === "nebel") {
        for (let i = 0; i < (ruhig() ? 3 : 8); i += 1) {
          teil("nebel", S.sn.x + (Math.random() - 0.5) * 6, S.sn.y + (Math.random() - 0.5) * 3, Math.random() * 3, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, 0.6, 1 + Math.random(), 1.4 + Math.random());
        }
      } else if (e.art === "eis" || e.art === "glace") {
        state.sn.hilfe = state.zeit;
        if (e.art === "eis") ton("schneemann.eis", { laut: 0.75 }, 0);
        else ton("schneemann.glace", { laut: 0.6 }, 0);
        flocken(e.x, e.y, e.art === "eis" ? 10 : 16);
        funkeln(S.sn.x, S.sn.y, 6);
        kids()?.vibrate?.(12);
      } else if (e.art === "aus") sturz(state.phase === "zuschauen");
    }
  }

  // Ganz geschmolzen: eine Pfütze mit Karotte, Hut und Knöpfen.
  function sturz(nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    // In der Aufzeichnung steht, dass hier Schluss war (c, Bit 4).
    if (state.phase === "spiel") gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | 4 });
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = S.grund || "sonne";
    state.verlust = { x: S.sn.x, y: S.sn.y, t0: state.zeit, blick: state.sn.blick, seite: Math.random() < 0.5 ? -1 : 1 };
    state.stoss = 0.35;
    ton("schneemann.schmelzen", { laut: 0.85 }, 0);
    for (let i = 0; i < (ruhig() ? 4 : 12); i += 1) {
      const w = Math.random() * TAU;
      teil("tropfen", S.sn.x, S.sn.y, 1 + Math.random() * 3, Math.cos(w) * (2 + Math.random() * 5), Math.sin(w) * (1 + Math.random() * 3), 8 + Math.random() * 10, 1.2, 0.22 + Math.random() * 0.12);
    }
    for (let i = 0; i < (ruhig() ? 2 : 7); i += 1) teil("dampf", S.sn.x + (Math.random() - 0.5) * 4, S.sn.y, 0.5 + Math.random(), 0.6, 0, 3 + Math.random() * 2, 1.4 + Math.random() * 0.8, 1 + Math.random() * 0.6);
    kids()?.vibrate?.([30, 40, 60]);
    if (nurBild) return;
    zeiger.da = false;
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Finger – alle drei Schritte gelesen und aufgezeichnet
  // ---------------------------------------------------------------------------
  // Wo auf dem Weg ein Punkt der Leinwand liegt (CSS-Pixel).
  function weltVon(cx, cy) {
    const m = view.m, dpr = view.dpr;
    const basis = view.ph + Math.round(state.kam * m);
    return { x: (cx * dpr - view.feldX0) / m - SEITE, y: (basis - cy * dpr) / m };
  }

  function tastenRichtung() {
    const t = state.tasten;
    const dx = t.r - t.l, dy = t.u - t.d;
    if (!dx && !dy) return null;
    const d = Math.hypot(dx, dy);
    return { x: dx / d, y: dy / d };
  }

  // Der Finger zählt alle drei Schritte (33 ms): Dort wird er gelesen und
  // aufgezeichnet – genau zur Spielzeit des Takts. Die Maus gibt den Ort,
  // ein Finger das Ziel, das er gezogen hat (an der Leine), die Pfeiltasten
  // eine Richtung; der Kern bekommt so oder so nur einen Punkt.
  function fingerLesen() {
    const S = state.S, sn = S.sn;
    let { a, b } = state.ziel;
    let c = 0;
    const richtung = state.autopilot ? null : tastenRichtung();
    if (state.autopilot) {
      const z = pilot.ziel(S, state.autopilot);
      a = Math.round(clamp(z.x, 0, W) * 2);
      b = Math.round(z.y * 2);
      c = 1;
    } else if (richtung) {
      a = Math.round(clamp(sn.x + richtung.x * LEINE * 1.4, 0, W) * 2);
      b = Math.round((sn.y + richtung.y * LEINE * 1.4) * 2);
      c = 1;
      state.tastenWar = true;
    } else if (zeiger.da) {
      let p;
      if (zeiger.art === "mouse") p = weltVon(zeiger.x, zeiger.y);
      else {
        // An der Leine: höchstens LEINE vor dem Schneemann – was der Finger
        // weiter gezogen hat, verfällt.
        const kam = S.H - UNTEN;
        p = { x: zeiger.zx, y: kam + zeiger.zh };
        const dx = p.x - sn.x, dy = p.y - sn.y, d = Math.hypot(dx, dy);
        if (d > LEINE) {
          p = { x: sn.x + (dx / d) * LEINE, y: sn.y + (dy / d) * LEINE };
          zeiger.zx = p.x;
          zeiger.zh = p.y - kam;
        }
      }
      a = Math.round(clamp(p.x, 0, W) * 2);
      b = Math.round(p.y * 2);
      c = 1;
    } else if (state.tastenWar) {
      // Taste los: Er bleibt stehen, wo er ist.
      state.tastenWar = false;
      a = Math.round(sn.x * 2);
      b = Math.round(sn.y * 2);
    }
    state.ziel = { a, b, c };
    gegner?.takt(state.punkte, state.ziel);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      kern.schritt(S, state.ziel.a / 2, state.ziel.b / 2);
      state.punkte = S.punkte;
      ereignisse(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) fingerLesen();
    }
    if (S.aus) state.rest = 0;
  }

  const winkel = (d) => d - Math.round(d / TAU) * TAU;

  function nebenbei(dt) {
    const S = state.S, sn = S.sn, v = state.sn;
    const t = S.ms / 1000;
    state.stoss = Math.max(0, state.stoss - dt * 2.6);
    state.intro = Math.max(0, state.intro - dt / 2.2);
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const verbunden = state.ziel.c & 1 && laeuft && !state.autopilot ? 1 : 0;
    state.band += (verbunden - state.band) * Math.min(1, dt * 12);

    // Wie er geht: Schritt, Blick, Tempo.
    const ddx = sn.x - v.x, ddy = sn.y - v.y, weg = Math.hypot(ddx, ddy);
    v.x = sn.x;
    v.y = sn.y;
    const tempo = dt > 0 ? Math.min(40, weg / dt) : 0;
    v.tempo += (tempo - v.tempo) * Math.min(1, dt * 10);
    if (weg > 0.005 && weg < 6) {
      const alt = Math.floor(v.schritt / Math.PI);
      v.schritt += weg * 1.3;
      if (Math.floor(v.schritt / Math.PI) !== alt && laeuft) ton("schneemann.schritt", { laut: 0.14 + 0.1 * sn.k, hoehe: alt % 2 ? 1 : 1.12 }, 90);
      v.blick += winkel(Math.atan2(ddy, ddx) - v.blick) * Math.min(1, dt * 9);
    } else if (weg < 6) {
      // Steht er, schaut er langsam wieder zu uns.
      v.blick += winkel(-Math.PI / 2 + 0.25 - v.blick) * Math.min(1, dt * 1.6);
      const ruhe = Math.round(v.schritt / Math.PI) * Math.PI;
      v.schritt += (ruhe - v.schritt) * Math.min(1, dt * 6);
    }
    v.sch += ((sn.schatten ? 1 : 0) - v.sch) * Math.min(1, dt * 9);
    v.k += (sn.k - v.k) * Math.min(1, dt * 10);

    // Schmilzt er, tropft es – und hinter ihm bleibt eine nasse Spur.
    if (laeuft && sn.rate < 0) {
      const stark = clamp(-sn.rate / 0.6, 0, 1);
      const sc = 0.46 + 0.54 * sn.k;
      v.tropf += dt * (3 + 20 * stark);
      while (v.tropf >= 1) {
        v.tropf -= 1;
        const w = Math.random() * TAU;
        teil("tropfen", sn.x + Math.cos(w) * 2 * sc, sn.y + Math.sin(w) * 0.6 * sc, (1.5 + Math.random() * 5.5) * sc, Math.cos(w) * 0.8, 0, -1 - Math.random() * 2, 2, 0.16 + Math.random() * 0.1);
      }
      v.spur += dt;
      if (v.spur > 0.3) {
        v.spur = 0;
        state.pfuetzen.push({ x: sn.x + (Math.random() - 0.5) * 0.8, y: sn.y - 0.3, r: (0.8 + 1.4 * stark) * (0.6 + 0.4 * sn.k), t0: state.zeit });
        if (state.pfuetzen.length > 60) state.pfuetzen.shift();
      }
      if (sn.art === "hitze" || sn.art === "grill" || sn.art === "asphalt" || sn.art === "sprenger" || stark > 0.45) {
        v.dampf += dt * (ruhig() ? 2 : 7);
        while (v.dampf >= 1) {
          v.dampf -= 1;
          teil("dampf", sn.x + (Math.random() - 0.5) * 2.5 * sc, sn.y, (6 + Math.random() * 3) * sc, 0.5 + Math.random(), 0, 3 + Math.random() * 2, 0.9 + Math.random() * 0.5, 0.7 + Math.random() * 0.5);
        }
      }
    } else if (laeuft && sn.schatten) {
      v.funkel += dt * (ruhig() ? 0.5 : 1.6);
      if (v.funkel >= 1) { v.funkel = 0; funkeln(sn.x, sn.y, 1); }
    }
    while (state.pfuetzen.length && state.zeit - state.pfuetzen[0].t0 > 7) state.pfuetzen.shift();

    // Was im Bild dampft, nebelt und raucht.
    if (!ruhig() || Math.random() < 0.3) {
      const von = Math.max(0, Math.floor((state.kam - 10) / L)), bis = Math.floor((state.kam + (view.sicht || 150) + 10) / L);
      for (let s = von; s <= bis; s += 1) {
        for (const o of kern.abschnittBei(S.W, s * L + 1).dinge) {
          if (o.art === "brunnen" && Math.random() < dt * 5) {
            const w = Math.random() * TAU, d = Math.sqrt(Math.random()) * o.rn * 0.85;
            teil("nebel", o.x + Math.cos(w) * d, o.y + Math.sin(w) * d, 0.5 + Math.random() * 2, (Math.random() - 0.5), (Math.random() - 0.5), 0.4, 1.6 + Math.random(), 1.6 + Math.random() * 1.2);
          } else if (o.art === "grill" && Math.random() < dt * 4) {
            teil("rauch", o.x + (Math.random() - 0.5) * 1.5, o.y, 3, 1.2 + Math.random() * 0.8, 0, 3.5 + Math.random() * 2, 1.8 + Math.random(), 0.9 + Math.random() * 0.5);
          }
        }
      }
    }

    // Die Teilchen.
    for (let i = state.teile.length - 1; i >= 0; i -= 1) {
      const p = state.teile[i];
      p.leben -= dt;
      if (p.leben <= 0) { state.teile.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.art === "tropfen") {
        p.vz -= 70 * dt;
        if (p.z <= 0) {
          state.teile.splice(i, 1);
          teil("spritzer", p.x, p.y, 0, 0, 0, 0, 0.35, p.r * 3);
          if (laeuft && Math.random() < 0.3) ton("schneemann.tropfen", { laut: 0.1 + Math.random() * 0.1, hoehe: 1.2 + Math.random() * 0.7 }, 120);
        }
      } else if (p.art === "flocke") {
        p.vz -= 26 * dt;
        p.vx *= 1 - dt * 1.5;
        p.vy *= 1 - dt * 1.5;
        if (p.z < 0) { p.z = 0; p.vz = 0; }
      }
    }

    geraeusche(S, t);
  }

  // Was vorbeifährt und was zuklappt, hört man – wenn es nah ist.
  function geraeusche(S, t) {
    if (!(state.phase === "spiel" || state.phase === "zuschauen") || state.endet) return;
    const sn = S.sn;
    const s0 = Math.max(0, Math.floor(sn.y / L) - 1);
    for (let s = s0; s <= s0 + 2; s += 1) {
      for (const o of kern.abschnittBei(S.W, s * L + 1).dinge) {
        if (o.art === "schirm" && o.klapp) {
          if (Math.abs(o.y - sn.y) > 26) continue;
          const k = kern.offen(o, t), alt = state.merk.get(o.id);
          if (alt !== undefined && Math.abs(o.x - sn.x) < 30) {
            if (alt > 0.99 && k <= 0.99) ton("schneemann.schirm", { laut: 0.28 }, 250);
            else if (alt < 0.01 && k >= 0.01) ton("schneemann.schirm", { laut: 0.22 }, 250);
          }
          state.merk.set(o.id, k);
        } else if (o.art === "velo" || o.art === "wagen") {
          const nah = o.art === "velo" ? 10 : 16;
          const dx = kern.spurX(o, t) - sn.x;
          const war = state.merk.get(o.id) || 0;
          if (Math.abs(o.y - sn.y) < nah && Math.abs(dx) < nah) {
            if (!war) ton(o.art === "velo" ? "schneemann.velo" : "schneemann.wagen", { laut: o.art === "velo" ? 0.35 : 0.4 }, 300);
            state.merk.set(o.id, 1);
          } else if (Math.abs(dx) > nah * 2 || Math.abs(o.y - sn.y) > nah * 2) state.merk.set(o.id, 0);
        }
      }
    }
  }

  function kameraTakt() {
    const S = state.S;
    // Das Bild steigt mit der Mittagshitze: Sie steht immer UNTEN über dem
    // unteren Rand. Beim ersten Öffnen gleitet der Blick erst vom Platz herab.
    // Läuft er weit voraus, geht das Bild mit, damit er sieht, was kommt:
    // Höchstens VORN der Sichthöhe liegt unter ihm.
    const intro = state.intro > 0 ? 60 * (state.intro * state.intro * (3 - 2 * state.intro)) : 0;
    const sicht = view.sicht || 150;
    state.kam = Math.max(S.H - UNTEN, S.sn.y - VORN * sicht) + intro;
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist er geschmolzen, läuft die Uhr weiter, und die Aufzeichnung hält den
    // letzten Ort fest: So sieht man das Ende beim Zuschauen so lange wie
    // damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | 4 });
    }
    if (state.S.punkte !== state.shownPunkte) {
      state.shownPunkte = state.S.punkte;
      shell.setCount(state.S.punkte);
    }
    nebenbei(dt);
    kameraTakt();
    kachelVoraus();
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
  const SEITE = 4;                 // links und rechts: Randstein und Häuser (Einheiten)
  const FELD_B = W + 2 * SEITE;
  const SICHT_MIN = 126;           // so viel Weg ist in der Höhe mindestens zu sehen
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, s: 4, m: 4, TH: 460, feldPx: 0, feldX0: 0, pw: 0, ph: 0, sicht: 150 };

  function buildPlatz() {
    const platz = shell.el("div", "smr-platz");
    feld = shell.el("div", "smr-feld");
    sonneZuletzt = -1;
    canvas = document.createElement("canvas");
    canvas.className = "smr-canvas";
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
    // Der Massstab: Der Weg füllt die Breite – ausser das Bild ist so flach,
    // dass man nicht mehr weit genug voraus sähe. Ein Abschnitt ist eine
    // ganze Zahl Bildpunkte hoch: So liegen die Kacheln ohne Naht aufeinander.
    const s0 = Math.min(cssW / FELD_B, (cssH - frei) / SICHT_MIN);
    view.TH = Math.max(60, Math.round(L * s0 * dpr));
    view.m = view.TH / L;
    view.s = view.m / dpr;
    view.feldPx = Math.round(FELD_B * view.m);
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    view.feldX0 = Math.round((view.pw - view.feldPx) / 2);
    view.sicht = (cssH - frei) / view.s;
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    kacheln.clear();
    bilder.clear();
    kronen.clear();
    schicht = null;
  }

  // ---------------------------------------------------------------------------
  // Vorgemaltes: Was sich nie ändert, wird einmal gemalt und dann nur noch
  // aufgelegt – je Abschnitt eine Kachel über die ganze Breite (Pflaster,
  // Rasen, Dächer, Brunnenbecken), dazu Schirme, Kronen, Stände, Velos und
  // der Schneemann als kleine Bilder. Auf dem iPhone rastert der Prozessor
  // jede Fläche; Muster und Verläufe in jedem Bild wären zu teuer.
  // ---------------------------------------------------------------------------
  // Ein eigener Zufall fürs Bild (je Abschnitt immer derselbe) – der Zufall
  // des Wegs bleibt unberührt.
  function zufallVon(saat) {
    let a = saat >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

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
  const kronen = new Map();
  let schicht = null;
  let sg = null;

  // Ein Rechteck mit runden Ecken – als Pfad (im Uhrzeigersinn, wie ellipse).
  function runde(q, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    q.moveTo(x + r, y);
    q.lineTo(x + w - r, y);
    q.arcTo(x + w, y, x + w, y + r, r);
    q.lineTo(x + w, y + h - r);
    q.arcTo(x + w, y + h, x + w - r, y + h, r);
    q.lineTo(x + r, y + h);
    q.arcTo(x, y + h, x, y + h - r, r);
    q.lineTo(x, y + r);
    q.arcTo(x, y, x + r, y, r);
    q.closePath();
  }
  const kreis = (q, x, y, r) => { q.moveTo(x + r, y); q.arc(x, y, Math.max(0.1, r), 0, TAU); };

  // Stoffe der Schirme, Markisen und Velos.
  const STOFF = [["#e5483c", "#fff5e8"], ["#2a84cc", "#f3f7fb"], ["#f4b43a", "#fff7df"], ["#2e9d73", "#f1f7ed"], ["#d8589a", "#fff0f7"]];
  const LACK = ["#f3f1ea", "#f6c531", "#d23b2f", "#3b7fc4", "#4f9a5a"];
  // Der Schatten: die Schicht wird multipliziert – das Pflaster bleibt
  // sichtbar, nur kühler und dunkler.
  const SCHATTEN_FARBE = "rgb(132,142,180)";

  // Ein weiches Licht (für Glanz und Schein).
  function scheinBild(farbe = "255,255,255") {
    return bild(`schein-${farbe}`, 64, 64, (q) => {
      const gr = q.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, `rgba(${farbe},1)`);
      gr.addColorStop(0.35, `rgba(${farbe},0.45)`);
      gr.addColorStop(1, `rgba(${farbe},0)`);
      q.fillStyle = gr;
      q.fillRect(0, 0, 64, 64);
    });
  }

  // Der Kontaktschatten am Fuss, der Schatten des Schneemanns, die Pfütze.
  function fussBild() {
    return bild("fuss", 64, 32, (q) => {
      q.translate(32, 16);
      q.scale(1, 0.5);
      const gr = q.createRadialGradient(0, 0, 0, 0, 0, 32);
      gr.addColorStop(0, "rgba(16,26,60,0.7)");
      gr.addColorStop(0.55, "rgba(16,26,60,0.35)");
      gr.addColorStop(1, "rgba(16,26,60,0)");
      q.fillStyle = gr;
      q.beginPath(); q.arc(0, 0, 32, 0, TAU); q.fill();
    });
  }

  function pfuetzeBild() {
    return bild("pfuetze", 96, 48, (q) => {
      q.translate(48, 24);
      q.scale(1, 0.5);
      const gr = q.createRadialGradient(-6, -8, 2, 0, 0, 46);
      gr.addColorStop(0, "rgba(232,246,255,0.75)");
      gr.addColorStop(0.5, "rgba(150,196,232,0.55)");
      gr.addColorStop(0.92, "rgba(96,140,190,0.5)");
      gr.addColorStop(1, "rgba(96,140,190,0)");
      q.fillStyle = gr;
      q.beginPath(); q.arc(0, 0, 46, 0, TAU); q.fill();
      q.strokeStyle = "rgba(255,255,255,0.7)";
      q.lineWidth = 3;
      q.beginPath(); q.arc(0, 0, 30, -2.4, -1.4); q.stroke();
    });
  }

  // Eine Schneekugel – im Schatten kühl und matt, in der Sonne nass und
  // glänzend. 96 Bildpunkte, verkleinert aufgelegt.
  function kugelBild(art) {
    const n = 96;
    return bild(`kugel-${art}`, n, n, (q) => {
      const r = n / 2 - 1;
      const sonne = art === "sonne";
      q.translate(n / 2, n / 2);
      let gr = q.createRadialGradient(r * 0.3, -r * 0.36, r * 0.04, 0, 0, r);
      gr.addColorStop(0, sonne ? "#ffffff" : "#fbfdff");
      gr.addColorStop(0.42, sonne ? "#f6f7f3" : "#e8f0fa");
      gr.addColorStop(0.82, sonne ? "#d7dde6" : "#bccde6");
      gr.addColorStop(1, sonne ? "#b3c2d6" : "#9cb3d8");
      q.fillStyle = gr;
      q.beginPath(); q.arc(0, 0, r, 0, TAU); q.fill();
      // Der Schnee: kleine Dellen und Körner.
      const z = zufallVon(sonne ? 11 : 12);
      for (let i = 0; i < 70; i += 1) {
        const w = z() * TAU, d = Math.sqrt(z()) * r * 0.92;
        const x = Math.cos(w) * d, y = Math.sin(w) * d;
        const licht = clamp(0.5 + (x - y) / (2.4 * r), 0, 1);
        q.fillStyle = licht > 0.55 ? "rgba(255,255,255,0.55)" : "rgba(120,145,190,0.16)";
        q.beginPath(); q.arc(x, y, 1 + z() * 2.2, 0, TAU); q.fill();
      }
      // Das kühle Licht des Himmels am Rand unten links.
      gr = q.createRadialGradient(-r * 0.5, r * 0.55, r * 0.1, -r * 0.5, r * 0.55, r * 0.9);
      gr.addColorStop(0, sonne ? "rgba(150,190,240,0.25)" : "rgba(150,190,245,0.35)");
      gr.addColorStop(1, "rgba(150,190,245,0)");
      q.fillStyle = gr;
      q.beginPath(); q.arc(0, 0, r, 0, TAU); q.fill();
      if (sonne) {
        // Nass: ein scharfer Glanz und Wasserbahnen.
        gr = q.createRadialGradient(r * 0.34, -r * 0.42, 0, r * 0.34, -r * 0.42, r * 0.3);
        gr.addColorStop(0, "rgba(255,255,255,1)");
        gr.addColorStop(0.4, "rgba(255,255,255,0.6)");
        gr.addColorStop(1, "rgba(255,255,255,0)");
        q.fillStyle = gr;
        q.beginPath(); q.arc(0, 0, r, 0, TAU); q.fill();
        q.strokeStyle = "rgba(255,255,255,0.55)";
        q.lineCap = "round";
        q.lineWidth = 2.2;
        for (const [x, l] of [[0.52, 0.38], [0.66, 0.24], [0.15, 0.3]]) {
          q.beginPath(); q.moveTo(x * r, -0.05 * r); q.lineTo(x * r * 0.98, (l + 0.1) * r); q.stroke();
        }
        q.fillStyle = "rgba(255,246,225,0.22)";
        q.beginPath(); q.arc(0, 0, r, -1.9, 0.2); q.lineTo(0, 0); q.fill();
      }
    });
  }

  // Ein Sonnenschirm von oben: zwölf Bahnen, am Rand gewellt, die Seite zur
  // Sonne (oben rechts) hell.
  function schirmBild(farbe, r) {
    const m = view.m;
    const R = r * m, w = Math.ceil(2 * R * 1.08 + 4), h = Math.ceil(2 * R * 1.08 * 0.86 + 4);
    return bild(`schirm${farbe}_${r}`, w, h, (q) => {
      const [c1, c2] = STOFF[farbe % STOFF.length];
      q.translate(w / 2, h / 2);
      q.scale(1, 0.86);
      const n = 12;
      for (let i = 0; i < n; i += 1) {
        const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU, am = (a0 + a1) / 2;
        q.beginPath();
        q.moveTo(0, 0);
        q.lineTo(Math.cos(a0) * R, Math.sin(a0) * R);
        q.quadraticCurveTo(Math.cos(am) * R * 1.09, Math.sin(am) * R * 1.09, Math.cos(a1) * R, Math.sin(a1) * R);
        q.closePath();
        q.fillStyle = i % 2 ? c2 : c1;
        q.fill();
      }
      const gr = q.createRadialGradient(R * 0.3, -R * 0.36, R * 0.04, R * 0.1, -R * 0.1, R * 1.15);
      gr.addColorStop(0, "rgba(255,255,236,0.5)");
      gr.addColorStop(0.45, "rgba(255,255,236,0.05)");
      gr.addColorStop(1, "rgba(50,24,60,0.34)");
      q.fillStyle = gr;
      q.beginPath(); q.arc(0, 0, R * 1.09, 0, TAU); q.fill();
      q.strokeStyle = "rgba(70,40,40,0.22)";
      q.lineWidth = Math.max(1, 0.1 * m);
      q.beginPath();
      for (let i = 0; i < n; i += 1) { const a = (i / n) * TAU; q.moveTo(0, 0); q.lineTo(Math.cos(a) * R, Math.sin(a) * R); }
      q.stroke();
      q.fillStyle = "#f6f1e4";
      q.beginPath(); q.arc(0, 0, 0.42 * m, 0, TAU); q.fill();
      q.fillStyle = "rgba(255,255,255,0.95)";
      q.beginPath(); q.arc(0.1 * m, -0.14 * m, 0.17 * m, 0, TAU); q.fill();
    });
  }

  // Die Krone eines Baums: Büschel um Büschel, oben rechts im Licht.
  function kroneBild(o) {
    let c = kronen.get(o.id);
    if (c) return c;
    const m = view.m, ext = o.R * 1.32;
    const n = Math.ceil(2 * ext * m);
    c = document.createElement("canvas");
    c.width = n;
    c.height = n;
    const q = c.getContext("2d");
    const z = zufallVon(o.id * 31 + 7);
    q.translate(n / 2, n / 2);
    // Die Sorte: Linde (hell), Kastanie (satt), Ahorn (gelblich).
    const SORTE = [[[52, 98, 40], [128, 178, 72]], [[36, 84, 38], [96, 158, 66]], [[66, 104, 36], [150, 186, 80]]][o.id % 3];
    const [d0, h0] = SORTE;
    const mix = (f, a = 1) => `rgba(${Math.round(d0[0] + (h0[0] - d0[0]) * f)},${Math.round(d0[1] + (h0[1] - d0[1]) * f)},${Math.round(d0[2] + (h0[2] - d0[2]) * f)},${a})`;
    // Unten der Schattenkranz, dann Büschel um Büschel von hinten nach vorn,
    // jedes mit Licht oben rechts und Schatten unten links.
    q.fillStyle = mix(-0.15);
    q.beginPath();
    for (const k of o.kreise) kreis(q, k.dx * m, -k.dy * m, k.r * m * 1.05);
    q.fill();
    const bueschel = [];
    const zahl = Math.round(14 + o.R * 5);
    for (let i = 0; i < zahl; i += 1) {
      const k = o.kreise[Math.floor(z() * o.kreise.length)];
      const w = z() * TAU, d = Math.sqrt(z()) * k.r * 0.72;
      const x = k.dx + Math.cos(w) * d, y = -k.dy + Math.sin(w) * d;
      bueschel.push({ x, y, r: 0.9 + z() * 0.9 + k.r * 0.12, f: z() });
    }
    bueschel.sort((p1, p2) => (p1.x - p1.y) - (p2.x - p2.y));
    for (const u of bueschel) {
      const x = u.x * m, y = u.y * m, r = u.r * m;
      const licht = clamp(0.5 + (u.x - u.y) / (2.4 * o.R), 0, 1);
      q.fillStyle = mix(0.05 + licht * 0.2, 0.9);
      q.beginPath(); q.arc(x - r * 0.2, y + r * 0.22, r, 0, TAU); q.fill();
      const gr = q.createRadialGradient(x + r * 0.32, y - r * 0.36, r * 0.1, x, y, r);
      gr.addColorStop(0, mix(0.55 + licht * 0.45 + u.f * 0.1));
      gr.addColorStop(1, mix(0.2 + licht * 0.4));
      q.fillStyle = gr;
      q.beginPath(); q.arc(x, y, r * 0.92, 0, TAU); q.fill();
    }
    // Einzelne Blätter am Rand und Glanzlichter.
    q.fillStyle = mix(1.1, 0.5);
    for (let i = 0; i < 40; i += 1) {
      const k = o.kreise[Math.floor(z() * o.kreise.length)];
      const w = -0.9 + (z() - 0.5) * 2, d = k.r * (0.3 + z() * 0.6);
      q.beginPath(); q.ellipse((k.dx + Math.cos(w) * d) * m, (-k.dy + Math.sin(w) * d) * m, (0.22 + z() * 0.2) * m, (0.14 + z() * 0.1) * m, z() * TAU, 0, TAU); q.fill();
    }
    q.fillStyle = mix(-0.3, 0.5);
    for (let i = 0; i < 30; i += 1) {
      const k = o.kreise[Math.floor(z() * o.kreise.length)];
      const w = 2.2 + (z() - 0.5) * 2, d = k.r * (0.75 + z() * 0.35);
      q.beginPath(); q.ellipse((k.dx + Math.cos(w) * d) * m, (-k.dy + Math.sin(w) * d) * m, (0.25 + z() * 0.2) * m, (0.16 + z() * 0.1) * m, z() * TAU, 0, TAU); q.fill();
    }
    kronen.set(o.id, c);
    return c;
  }

  // Ein Marktstand von vorn oben: Kisten mit Ware, darüber die Markise.
  function standBild(farbe, b, d, glace = false) {
    const m = view.m, hub = 5 * HOCH;
    const lx = (b + 1.2) * m, oben = (d + hub + (glace ? 6.5 : 1.4)) * m, unten = (d + 1) * m;
    const w = Math.ceil(2 * lx), h = Math.ceil(oben + unten);
    const c = bild(`stand${farbe}_${b}_${d}_${glace ? 1 : 0}`, w, h, (q) => {
      const [c1, c2] = glace ? ["#f08ab4", "#fff6fa"] : STOFF[farbe % STOFF.length];
      q.translate(lx, oben);
      // Die Front: Holz oder (Glace) hell, darauf die Ware.
      q.fillStyle = glace ? "#f4ecdf" : "#a8774c";
      q.fillRect(-b * m, (d - hub) * m, 2 * b * m, hub * m);
      q.strokeStyle = glace ? "rgba(120,90,70,0.25)" : "rgba(60,36,20,0.35)";
      q.lineWidth = Math.max(1, 0.12 * m);
      q.beginPath();
      for (let x = -b + 1.6; x < b; x += 1.6) { q.moveTo(x * m, (d - hub) * m); q.lineTo(x * m, d * m); }
      q.stroke();
      const z = zufallVon(farbe * 13 + b * 7 + (glace ? 99 : 0));
      if (glace) {
        // Das Fenster mit den Kübeln.
        q.fillStyle = "#4b3a46";
        runde(q, -b * 0.6 * m, (d - hub + 0.35) * m, b * 1.2 * m, hub * 0.55 * m, 0.4 * m); q.fill();
        const kuebel = ["#f6b2c8", "#fbf0d2", "#8a5a3c", "#bfe3b0", "#f7d36a"];
        for (let i = 0; i < 5; i += 1) {
          q.fillStyle = kuebel[i];
          q.beginPath(); q.ellipse((-b * 0.48 + i * b * 0.24) * m, (d - hub + 0.75) * m, 0.55 * m, 0.32 * m, 0, 0, TAU); q.fill();
        }
      } else {
        const WARE = ["#d8342c", "#f3c43a", "#5aa03c", "#f08a2e", "#7c3f8a", "#e9e2c8"];
        for (let k = 0; k < Math.floor(b / 1.7); k += 1) {
          const x0 = -b + 0.4 + k * 3.4;
          const ware = WARE[Math.floor(z() * WARE.length)];
          for (let i = 0; i < 6; i += 1) {
            q.fillStyle = ware;
            q.beginPath(); q.arc((x0 + 0.5 + (i % 3) * 0.95) * m, (d - hub + 0.45 + Math.floor(i / 3) * 0.6) * m, 0.42 * m, 0, TAU); q.fill();
          }
        }
      }
      // Die Markise (oder das Dach des Kiosks): Streifen, zur Sonne hell.
      const x0 = -(b + 0.4) * m, y0 = (-d - hub - 0.4) * m, bw = 2 * (b + 0.4) * m, bh = (2 * d + 0.9) * m;
      q.save();
      q.beginPath(); runde(q, x0, y0, bw, bh, 0.8 * m); q.clip();
      const st = 1.4 * m;
      for (let i = 0; x0 + i * st < x0 + bw; i += 1) { q.fillStyle = i % 2 ? c2 : c1; q.fillRect(x0 + i * st, y0, st + 1, bh); }
      const gr = q.createLinearGradient(x0 + bw, y0, x0, y0 + bh);
      gr.addColorStop(0, "rgba(255,255,230,0.35)");
      gr.addColorStop(0.5, "rgba(255,255,230,0)");
      gr.addColorStop(1, "rgba(40,20,50,0.3)");
      q.fillStyle = gr;
      q.fillRect(x0, y0, bw, bh);
      q.restore();
      // Der Volant vorne.
      for (let i = 0; x0 + i * st < x0 + bw - 1; i += 1) {
        q.fillStyle = i % 2 ? c2 : c1;
        q.beginPath(); q.arc(x0 + (i + 0.5) * st, y0 + bh, st / 2, 0, Math.PI); q.fill();
      }
      if (glace) {
        // Die grosse Glace auf dem Dach.
        const gx = 0, gy = (-hub - 0.6) * m;
        q.fillStyle = "#d9a45a";
        q.beginPath(); q.moveTo(gx - 1.6 * m, gy - 2.4 * m); q.lineTo(gx + 1.6 * m, gy - 2.4 * m); q.lineTo(gx, gy + 1.4 * m); q.closePath(); q.fill();
        q.strokeStyle = "rgba(120,70,20,0.5)";
        q.lineWidth = Math.max(1, 0.12 * m);
        q.beginPath();
        q.moveTo(gx - 1.1 * m, gy - 1.7 * m); q.lineTo(gx + 0.5 * m, gy + 0.1 * m);
        q.moveTo(gx + 1.1 * m, gy - 1.7 * m); q.lineTo(gx - 0.5 * m, gy + 0.1 * m);
        q.stroke();
        for (const [x, y, r, f] of [[-0.9, -2.9, 1.15, "#f6a5c0"], [0.95, -2.9, 1.1, "#fbf1d6"], [0, -4.1, 1.2, "#8a5a3c"]]) {
          q.fillStyle = f;
          q.beginPath(); q.arc(gx + x * m, gy + y * m, r * m, 0, TAU); q.fill();
          q.fillStyle = "rgba(255,255,255,0.55)";
          q.beginPath(); q.arc(gx + (x + 0.35) * m, gy + (y - 0.4) * m, r * 0.32 * m, 0, TAU); q.fill();
        }
        q.fillStyle = "#e23d4a";
        q.beginPath(); q.arc(gx + 0.35 * m, gy - 5.2 * m, 0.38 * m, 0, TAU); q.fill();
      }
    });
    c.ox = lx;
    c.oy = oben;
    return c;
  }

  // Ein Velo mit Fahrerin, von der Seite und etwas von oben.
  function veloBild(farbe, dir) {
    const m = view.m;
    const w = Math.ceil(9 * m), h = Math.ceil(6.4 * m);
    const c = bild(`velo${farbe}_${dir}`, w, h, (q) => {
      const [c1] = STOFF[farbe % STOFF.length];
      q.translate(w / 2, h * 0.8);
      q.scale(dir, 1);
      q.lineCap = "round";
      q.lineJoin = "round";
      q.strokeStyle = "#26262e";
      q.lineWidth = 0.26 * m;
      for (const x of [-2.6, 2.6]) { q.beginPath(); q.ellipse(x * m, 0, 1.25 * m, 0.55 * m, 0, 0, TAU); q.stroke(); }
      q.strokeStyle = "#3d4a5c";
      q.lineWidth = 0.22 * m;
      q.beginPath();
      q.moveTo(-2.6 * m, 0); q.lineTo(-0.7 * m, -1.1 * m); q.lineTo(1.7 * m, -1.1 * m); q.lineTo(2.6 * m, 0);
      q.moveTo(-0.7 * m, -1.1 * m); q.lineTo(0.2 * m, 0); q.lineTo(1.7 * m, -1.1 * m);
      q.moveTo(1.7 * m, -1.1 * m); q.lineTo(2 * m, -1.9 * m);
      q.stroke();
      // Beine, Körper, Arm, Kopf mit Helm.
      q.strokeStyle = "#2f3b52";
      q.lineWidth = 0.42 * m;
      q.beginPath(); q.moveTo(-0.5 * m, -2.1 * m); q.lineTo(0.5 * m, -0.9 * m); q.lineTo(0.2 * m, 0); q.stroke();
      q.fillStyle = c1;
      q.beginPath(); q.ellipse(-0.5 * m, -2.7 * m, 0.95 * m, 1.15 * m, 0.35, 0, TAU); q.fill();
      q.fillStyle = "rgba(255,255,255,0.3)";
      q.beginPath(); q.ellipse(-0.2 * m, -3.1 * m, 0.4 * m, 0.55 * m, 0.35, 0, TAU); q.fill();
      q.strokeStyle = "#e2b48c";
      q.lineWidth = 0.3 * m;
      q.beginPath(); q.moveTo(0, -3.1 * m); q.lineTo(2 * m, -1.95 * m); q.stroke();
      q.fillStyle = "#e9bc94";
      q.beginPath(); q.arc(0.55 * m, -4.05 * m, 0.62 * m, 0, TAU); q.fill();
      q.fillStyle = "#f2f2f2";
      q.beginPath(); q.arc(0.45 * m, -4.25 * m, 0.7 * m, Math.PI * 1.05, Math.PI * 2.05); q.fill();
    });
    c.ox = w / 2;
    c.oy = h * 0.8;
    return c;
  }

  // Ein Lieferwagen von oben vorn: Dach, die Seite zu uns, die Scheibe vorn.
  function wagenBild(farbe, dir) {
    const m = view.m, len = 18, b = 8, hub = 5 * HOCH;
    const lx = (len / 2 + 1) * m, oben = (b / 2 + hub + 0.8) * m, unten = (b / 2 + 1.2) * m;
    const w = Math.ceil(2 * lx), h = Math.ceil(oben + unten);
    const c = bild(`wagen${farbe}_${dir}`, w, h, (q) => {
      const lack = LACK[farbe % LACK.length];
      q.translate(lx, oben);
      q.scale(dir, 1);
      q.fillStyle = "#1e1f24";
      runde(q, -6.6 * m, (b / 2 - 0.6) * m, 2.8 * m, 1.3 * m, 0.5 * m);
      runde(q, 4 * m, (b / 2 - 0.6) * m, 2.8 * m, 1.3 * m, 0.5 * m);
      q.fill();
      // Die Seite.
      q.fillStyle = lack;
      q.fillRect(-len / 2 * m, (b / 2 - hub) * m, len * m, hub * m);
      q.fillStyle = "rgba(20,20,40,0.28)";
      q.fillRect(-len / 2 * m, (b / 2 - hub) * m, len * m, hub * m);
      q.fillStyle = "rgba(255,255,255,0.22)";
      q.fillRect(-len / 2 * m, (b / 2 - hub * 0.55) * m, len * m, 0.45 * m);
      q.fillStyle = "#33404f";
      runde(q, (len / 2 - 3.6) * m, (b / 2 - hub + 0.3) * m, 2.6 * m, 1.3 * m, 0.3 * m); q.fill();
      q.strokeStyle = "rgba(0,0,0,0.25)";
      q.lineWidth = Math.max(1, 0.1 * m);
      q.beginPath(); q.moveTo(-1 * m, (b / 2 - hub) * m); q.lineTo(-1 * m, b / 2 * m); q.stroke();
      // Das Dach.
      const x0 = -len / 2 * m, y0 = (-b / 2 - hub) * m;
      q.fillStyle = lack;
      q.beginPath(); runde(q, x0, y0, len * m, b * m, 1.4 * m); q.fill();
      const gr = q.createLinearGradient(x0 + len * m, y0, x0, y0 + b * m);
      gr.addColorStop(0, "rgba(255,255,240,0.4)");
      gr.addColorStop(0.6, "rgba(255,255,240,0)");
      gr.addColorStop(1, "rgba(20,20,50,0.22)");
      q.fillStyle = gr;
      q.beginPath(); runde(q, x0, y0, len * m, b * m, 1.4 * m); q.fill();
      // Die Kabine vorn: Scheibe.
      q.fillStyle = "#2c3a4c";
      q.beginPath();
      q.moveTo((len / 2 - 3.4) * m, y0 + 0.9 * m); q.lineTo((len / 2 - 0.8) * m, y0 + 1.4 * m);
      q.lineTo((len / 2 - 0.8) * m, y0 + (b - 1.4) * m); q.lineTo((len / 2 - 3.4) * m, y0 + (b - 0.9) * m);
      q.closePath(); q.fill();
      q.fillStyle = "rgba(200,230,255,0.35)";
      q.beginPath(); q.moveTo((len / 2 - 3) * m, y0 + 1.2 * m); q.lineTo((len / 2 - 1.6) * m, y0 + 1.5 * m); q.lineTo((len / 2 - 2.6) * m, y0 + 3 * m); q.closePath(); q.fill();
      q.strokeStyle = "rgba(0,0,0,0.18)";
      q.beginPath();
      for (let x = -len / 2 + 2; x < len / 2 - 4; x += 2.2) { q.moveTo(x * m, y0 + 0.8 * m); q.lineTo(x * m, y0 + (b - 0.8) * m); }
      q.stroke();
    });
    c.ox = lx;
    c.oy = oben;
    return c;
  }

  // Der Zeppelin und der Heissluftballon – hoch über dem Platz.
  function zeppelinBild(dir) {
    const m = view.m, rx = 25, ry = 7.2;
    const w = Math.ceil((2 * rx + 6) * m), h = Math.ceil((2 * ry + 6) * m);
    return bild(`zeppelin${dir}`, w, h, (q) => {
      q.translate(w / 2, h / 2 - 1 * m);
      q.scale(dir, 1);
      // Die Flossen hinten.
      q.fillStyle = "#c9ced8";
      q.beginPath(); q.moveTo(-rx * 0.72 * m, -ry * 0.4 * m); q.lineTo(-rx * 1.08 * m, -ry * 1.15 * m); q.lineTo(-rx * 0.98 * m, -ry * 0.15 * m); q.closePath(); q.fill();
      q.beginPath(); q.moveTo(-rx * 0.72 * m, ry * 0.4 * m); q.lineTo(-rx * 1.08 * m, ry * 1.15 * m); q.lineTo(-rx * 0.98 * m, ry * 0.15 * m); q.closePath(); q.fill();
      const gr = q.createLinearGradient(0, -ry * m, 0, ry * m);
      gr.addColorStop(0, "#fbfcfd");
      gr.addColorStop(0.45, "#dde2ea");
      gr.addColorStop(1, "#97a2b5");
      q.fillStyle = gr;
      q.beginPath(); q.ellipse(0, 0, rx * m, ry * m, 0, 0, TAU); q.fill();
      q.strokeStyle = "rgba(90,100,125,0.22)";
      q.lineWidth = Math.max(1, 0.12 * m);
      q.beginPath();
      for (let i = -3; i <= 3; i += 1) { const x = i * rx * 0.26; const k = Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)); q.moveTo(x * m, -ry * k * m); q.lineTo(x * m, ry * k * m); }
      q.stroke();
      q.fillStyle = "rgba(62,138,206,0.85)";
      q.beginPath(); q.ellipse(0, ry * 0.18 * m, rx * 0.86 * m, ry * 0.12 * m, 0, 0, TAU); q.fill();
      q.fillStyle = "rgba(255,255,255,0.6)";
      q.beginPath(); q.ellipse(rx * 0.2 * m, -ry * 0.55 * m, rx * 0.5 * m, ry * 0.16 * m, 0, 0, TAU); q.fill();
      // Die Gondel.
      q.fillStyle = "#e9e3d6";
      runde(q, rx * 0.12 * m, ry * 0.86 * m, rx * 0.28 * m, 1.6 * m, 0.7 * m); q.fill();
      q.fillStyle = "#3b4a5e";
      for (let i = 0; i < 4; i += 1) { q.fillRect((rx * 0.15 + i * 1.5) * m, (ry * 0.86 + 0.45) * m, 0.9 * m, 0.6 * m); }
    });
  }

  function ballonBild() {
    const m = view.m, r = 8;
    const w = Math.ceil((2 * r + 2) * m), h = Math.ceil((2 * r + 7) * m);
    return bild("ballon", w, h, (q) => {
      q.translate(w / 2, (r + 1) * m);
      const BAHN = ["#e5483c", "#f6c531", "#2a84cc", "#f6c531"];
      const n = 10;
      q.save();
      q.beginPath(); q.arc(0, 0, r * m, 0, TAU); q.clip();
      for (let i = 0; i < n; i += 1) {
        const x0 = -r + (i / n) * 2 * r;
        q.fillStyle = BAHN[i % BAHN.length];
        q.beginPath();
        q.ellipse(0, 0, Math.abs(x0) * m + 0.01, r * m, 0, 0, TAU);
        q.fill();
      }
      for (let i = 0; i < n; i += 1) {
        q.fillStyle = BAHN[i % BAHN.length];
        q.fillRect((-r + (i / n) * 2 * r) * m, -r * m, (2 * r / n) * m + 1, 2 * r * m);
      }
      const gr = q.createRadialGradient(r * 0.35 * m, -r * 0.4 * m, r * 0.1 * m, 0, 0, r * m);
      gr.addColorStop(0, "rgba(255,255,240,0.5)");
      gr.addColorStop(0.5, "rgba(255,255,240,0)");
      gr.addColorStop(1, "rgba(40,20,60,0.4)");
      q.fillStyle = gr;
      q.fillRect(-r * m, -r * m, 2 * r * m, 2 * r * m);
      q.restore();
      q.strokeStyle = "rgba(80,50,30,0.7)";
      q.lineWidth = Math.max(1, 0.12 * m);
      q.beginPath();
      q.moveTo(-r * 0.55 * m, r * 0.82 * m); q.lineTo(-0.9 * m, (r + 3) * m);
      q.moveTo(r * 0.55 * m, r * 0.82 * m); q.lineTo(0.9 * m, (r + 3) * m);
      q.stroke();
      q.fillStyle = "#8a5a33";
      runde(q, -1.1 * m, (r + 3) * m, 2.2 * m, 1.8 * m, 0.4 * m); q.fill();
    });
  }

  function grillBild() {
    const m = view.m;
    const w = Math.ceil(5 * m), h = Math.ceil(6 * m);
    const c = bild("grill", w, h, (q) => {
      q.translate(w / 2, h - 0.6 * m);
      q.strokeStyle = "#2a2a2e";
      q.lineWidth = 0.25 * m;
      q.beginPath(); q.moveTo(-1.2 * m, 0); q.lineTo(-0.5 * m, -2 * m); q.moveTo(1.2 * m, 0); q.lineTo(0.5 * m, -2 * m); q.moveTo(0, 0.2 * m); q.lineTo(0, -2 * m); q.stroke();
      const gr = q.createRadialGradient(0.5 * m, -3.6 * m, 0.2 * m, 0, -3 * m, 2 * m);
      gr.addColorStop(0, "#6a6a72");
      gr.addColorStop(1, "#141418");
      q.fillStyle = gr;
      q.beginPath(); q.ellipse(0, -3 * m, 1.9 * m, 1.6 * m, 0, 0, TAU); q.fill();
      q.fillStyle = "#2a1410";
      q.beginPath(); q.ellipse(0, -3.6 * m, 1.6 * m, 0.95 * m, 0, 0, TAU); q.fill();
    });
    c.ox = w / 2;
    c.oy = h - 0.6 * m;
    return c;
  }

  // Ein Eiswürfel: drei Seiten, innen Bläschen.
  function eisBild() {
    const m = view.m, a = 1.25;
    const w = Math.ceil(4 * m), h = Math.ceil(4.2 * m);
    return bild("eis", w, h, (q) => {
      q.translate(w / 2, h * 0.62);
      const P = (x, y) => [x * m, y * m];
      const fl = (pts, f) => { q.fillStyle = f; q.beginPath(); pts.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); q.fill(); };
      fl([P(-a, -a * 0.5), P(0, -a), P(a, -a * 0.5), P(0, 0)], "rgba(235,252,255,0.95)");
      fl([P(-a, -a * 0.5), P(0, 0), P(0, a * 1.1), P(-a, a * 0.6)], "rgba(150,210,240,0.9)");
      fl([P(0, 0), P(a, -a * 0.5), P(a, a * 0.6), P(0, a * 1.1)], "rgba(185,232,252,0.92)");
      q.strokeStyle = "rgba(255,255,255,0.9)";
      q.lineWidth = Math.max(1, 0.1 * m);
      q.beginPath(); q.moveTo(-a * m, -a * 0.5 * m); q.lineTo(0, 0); q.lineTo(a * m, -a * 0.5 * m); q.moveTo(0, 0); q.lineTo(0, a * 1.1 * m); q.stroke();
      q.fillStyle = "rgba(255,255,255,0.8)";
      for (const [x, y, r] of [[-0.4, 0.3, 0.14], [0.5, 0.2, 0.1], [0.3, 0.6, 0.12]]) { q.beginPath(); q.arc(x * m, y * m, r * m, 0, TAU); q.fill(); }
    });
  }

  // Ein kühler Schein am Boden (Eiswürfel, Glacestand), die Glut des Grills.
  function glutBild(farbe, r) {
    const m = view.m, R = Math.ceil(r * m);
    return bild(`glut${farbe}_${r}`, 2 * R, 2 * R, (q) => {
      const gr = q.createRadialGradient(R, R, 0, R, R, R);
      gr.addColorStop(0, `rgba(${farbe},0.75)`);
      gr.addColorStop(0.55, `rgba(${farbe},0.38)`);
      gr.addColorStop(0.9, `rgba(${farbe},0.12)`);
      gr.addColorStop(1, `rgba(${farbe},0)`);
      q.fillStyle = gr;
      q.scale(1, 1);
      q.fillRect(0, 0, 2 * R, 2 * R);
    });
  }

  // Die Mittagshitze: ein warmer Saum über ihrer Kante.
  function hitzeBand() {
    const h = Math.ceil(14 * view.m);
    return bild("hitze", view.pw, h, (q) => {
      const gr = q.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, "rgba(255,140,50,0)");
      gr.addColorStop(0.7, "rgba(255,130,45,0.14)");
      gr.addColorStop(1, "rgba(255,118,40,0.34)");
      q.fillStyle = gr;
      q.fillRect(0, 0, view.pw, h);
    });
  }

  // Der Brunnenstock: eine Säule mit Schale.
  function stockBild() {
    const m = view.m;
    const w = Math.ceil(4.4 * m), h = Math.ceil(7.6 * m);
    const c = bild("stock", w, h, (q) => {
      q.translate(w / 2, h - 0.5 * m);
      const gr = q.createLinearGradient(-0.8 * m, 0, 0.8 * m, 0);
      gr.addColorStop(0, "#8f949c");
      gr.addColorStop(0.6, "#d9dcdf");
      gr.addColorStop(1, "#b7bbc2");
      q.fillStyle = gr;
      q.fillRect(-0.75 * m, -5.2 * m, 1.5 * m, 5.2 * m);
      q.fillStyle = "#c8ccd2";
      q.beginPath(); q.ellipse(0, -5.4 * m, 1.9 * m, 0.75 * m, 0, 0, TAU); q.fill();
      q.fillStyle = "#7fc3e0";
      q.beginPath(); q.ellipse(0, -5.5 * m, 1.45 * m, 0.5 * m, 0, 0, TAU); q.fill();
      q.fillStyle = "#e8eaec";
      q.beginPath(); q.arc(0, -6.3 * m, 0.45 * m, 0, TAU); q.fill();
    });
    c.ox = w / 2;
    c.oy = h - 0.5 * m;
    return c;
  }

  // ---------------------------------------------------------------------------
  // Die Böden: nahtlose Muster, so hoch wie ein Abschnitt
  // ---------------------------------------------------------------------------
  const MUSTER = {
    // Kopfsteinpflaster: kleine, fast quadratische Granitsteine in leicht
    // versetzten Reihen, jeder ein wenig anders, mit Sand in den Fugen.
    pflaster(q, w, h, m, z) {
      q.fillStyle = "#a0947f";
      q.fillRect(0, 0, w, h);
      const reihen = 30, rh = h / reihen, fu = Math.max(1, 0.16 * m);
      const FARB = ["#bdb3a3", "#c6bba9", "#b2a897", "#cbbfab", "#b8ad9a", "#c2b6a2", "#aca292", "#c9c0b2", "#bfae98", "#b6ab9f"];
      const hell = new Path2D(), dunkel = new Path2D();
      for (let i = 0; i < reihen; i += 1) {
        let x = z() * w;
        const ende = x + w, y = i * rh;
        while (x < ende - 0.3 * m) {
          let sw = (0.95 + z() * 0.55) * rh;
          if (x + sw > ende) sw = ende - x;
          q.fillStyle = FARB[Math.floor(z() * FARB.length)];
          const dy = (z() - 0.5) * 0.12 * rh, ein = (z() * 0.5) * fu;
          for (const ox of [0, -w]) {
            const xx = x + ox;
            if (xx + sw < 0 || xx > w) continue;
            q.beginPath(); runde(q, xx + fu / 2 + ein, y + fu / 2 + dy + ein, sw - fu - 2 * ein, rh - fu - 2 * ein, 0.42 * rh); q.fill();
            hell.moveTo(xx + sw - fu * 2, y + fu * 1.3 + dy); hell.lineTo(xx + fu * 2, y + fu * 1.3 + dy); hell.lineTo(xx + fu * 1.3, y + rh * 0.5);
            dunkel.moveTo(xx + fu * 2, y + rh - fu * 1.2 + dy); dunkel.lineTo(xx + sw - fu * 2, y + rh - fu * 1.2 + dy); dunkel.lineTo(xx + sw - fu * 1.2, y + rh * 0.5);
          }
          x += sw;
        }
      }
      q.lineWidth = Math.max(1, 0.12 * m);
      q.lineJoin = "round";
      q.strokeStyle = "rgba(255,248,230,0.32)";
      q.stroke(hell);
      q.strokeStyle = "rgba(60,48,36,0.22)";
      q.stroke(dunkel);
      // Flecken und Körner: Der Platz ist alt.
      const p = new Path2D();
      for (let i = 0; i < 420; i += 1) { const x = z() * w, y = z() * h, r = (0.05 + z() * 0.08) * m; p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU); }
      q.fillStyle = "rgba(80,66,50,0.16)";
      q.fill(p);
      for (let i = 0; i < 7; i += 1) {
        const r = (1.5 + z() * 2.5) * m, x = z() * w, y = r + z() * (h - 2 * r);
        q.fillStyle = z() < 0.5 ? "rgba(255,246,222,0.07)" : "rgba(70,56,40,0.06)";
        for (const ox of [0, -w, w]) { q.beginPath(); q.ellipse(x + ox, y, r, r * 0.7, 0, 0, TAU); q.fill(); }
      }
    },
    // Grosse Sandsteinplatten (Café).
    platten(q, w, h, m, z) {
      q.fillStyle = "#c6b08a";
      q.fillRect(0, 0, w, h);
      const reihen = 20, rh = h / reihen, fu = Math.max(1, 0.12 * m);
      const FARB = ["#ead9b9", "#e3d0ad", "#eedfc4", "#dcc8a3", "#e7d4b2"];
      for (let i = 0; i < reihen; i += 1) {
        let x = (i % 2) * 2 * m + z() * m;
        const ende = x + w, y = i * rh;
        while (x < ende - 0.5 * m) {
          let sw = (3 + z() * 1.6) * m;
          if (x + sw > ende) sw = ende - x;
          q.fillStyle = FARB[Math.floor(z() * FARB.length)];
          for (const ox of [0, -w]) {
            const xx = x + ox;
            if (xx + sw < 0 || xx > w) continue;
            q.fillRect(xx + fu / 2, y + fu / 2, sw - fu, rh - fu);
          }
          x += sw;
        }
      }
      const p = new Path2D();
      for (let i = 0; i < 260; i += 1) { const r = (0.06 + z() * 0.1) * m; p.moveTo(z() * w + r, z() * h); p.arc(z() * w, z() * h, r, 0, TAU); }
      q.fillStyle = "rgba(150,120,80,0.25)";
      q.fill(p);
    },
    // Rasen, frisch gemäht: Bahnen, Halme, ein paar Gänseblümchen.
    rasen(q, w, h, m, z) {
      q.fillStyle = "#6fae45";
      q.fillRect(0, 0, w, h);
      q.fillStyle = "rgba(240,255,190,0.08)";
      for (let y = 0; y < h; y += 10 * m) q.fillRect(0, y, w, 5 * m);
      const dunkel = new Path2D(), hell = new Path2D();
      for (let i = 0; i < 1100; i += 1) {
        const x = z() * w, y = z() * h, l = (0.35 + z() * 0.4) * m, a = (z() - 0.5) * 0.9;
        const p = i % 2 ? dunkel : hell;
        p.moveTo(x, y); p.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l);
      }
      q.lineWidth = Math.max(1, 0.14 * m);
      q.strokeStyle = "rgba(38,92,30,0.4)";
      q.stroke(dunkel);
      q.strokeStyle = "rgba(200,240,130,0.4)";
      q.stroke(hell);
      for (let i = 0; i < 18; i += 1) {
        const x = z() * w, y = z() * h;
        q.fillStyle = "#ffffff";
        for (let k = 0; k < 5; k += 1) { const a = (k / 5) * TAU; q.beginPath(); q.arc(x + Math.cos(a) * 0.22 * m, y + Math.sin(a) * 0.22 * m, 0.16 * m, 0, TAU); q.fill(); }
        q.fillStyle = "#f4cc33";
        q.beginPath(); q.arc(x, y, 0.13 * m, 0, TAU); q.fill();
      }
    },
    // Kies: hell und körnig.
    kies(q, w, h, m, z) {
      q.fillStyle = "#dccba6";
      q.fillRect(0, 0, w, h);
      for (const [f, n] of [["rgba(150,128,96,0.45)", 900], ["rgba(255,250,236,0.6)", 700], ["rgba(190,165,128,0.6)", 700]]) {
        const p = new Path2D();
        for (let i = 0; i < n; i += 1) { const x = z() * w, y = z() * h, r = (0.08 + z() * 0.14) * m; p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU); }
        q.fillStyle = f;
        q.fill(p);
      }
    },
    // Asphalt: dunkel, mit hellen Körnern.
    asphalt(q, w, h, m, z) {
      q.fillStyle = "#55575e";
      q.fillRect(0, 0, w, h);
      for (const [f, n] of [["rgba(255,255,255,0.12)", 900], ["rgba(0,0,0,0.18)", 700]]) {
        const p = new Path2D();
        for (let i = 0; i < n; i += 1) { const x = z() * w, y = z() * h, r = (0.05 + z() * 0.1) * m; p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU); }
        q.fillStyle = f;
        q.fill(p);
      }
    },
    // Trottoir: helle Betonplatten.
    trottoir(q, w, h, m, z) {
      q.fillStyle = "#c9c2b6";
      q.fillRect(0, 0, w, h);
      q.strokeStyle = "rgba(120,110,100,0.3)";
      q.lineWidth = Math.max(1, 0.1 * m);
      q.beginPath();
      for (let y = 0; y < h; y += 2.5 * m) { q.moveTo(0, y); q.lineTo(w, y); }
      for (let x = 0; x < w; x += 2.5 * m) { q.moveTo(x, 0); q.lineTo(x, h); }
      q.stroke();
      const p = new Path2D();
      for (let i = 0; i < 300; i += 1) { const x = z() * w, y = z() * h, r = (0.05 + z() * 0.08) * m; p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU); }
      q.fillStyle = "rgba(90,80,70,0.18)";
      q.fill(p);
    },
    // Wasser: See oder Becken.
    see(q, w, h, m, z) {
      const gr = q.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, "#3f8fc4");
      gr.addColorStop(1, "#2f78b4");
      q.fillStyle = gr;
      q.fillRect(0, 0, w, h);
      const p = new Path2D();
      for (let i = 0; i < 90; i += 1) { const x = z() * w, y = z() * h, l = (0.8 + z() * 1.8) * m; p.moveTo(x, y); p.quadraticCurveTo(x + l / 2, y - 0.25 * m, x + l, y); }
      q.lineWidth = Math.max(1, 0.14 * m);
      q.strokeStyle = "rgba(220,240,255,0.45)";
      q.stroke(p);
    },
    becken(q, w, h, m, z) {
      q.fillStyle = "#53c6d8";
      q.fillRect(0, 0, w, h);
      const p = new Path2D();
      for (let i = 0; i < 70; i += 1) {
        const x = z() * w, y = z() * h, r = (0.6 + z() * 1.4) * m;
        p.moveTo(x, y); p.bezierCurveTo(x + r, y - r * 0.4, x + r * 1.2, y + r * 0.5, x + r * 2, y + r * 0.1);
      }
      q.lineWidth = Math.max(1, 0.12 * m);
      q.strokeStyle = "rgba(235,255,255,0.55)";
      q.stroke(p);
    },
  };

  function muster(name) {
    const m = view.m;
    const w = Math.max(8, Math.round(32 * m)), h = view.TH;
    return bild(`muster-${name}`, w, h, (q) => MUSTER[name](q, w, h, m, zufallVon(name.length * 977 + name.charCodeAt(0) * 31)));
  }

  const THEMA_BODEN = {
    start: "pflaster", platz: "pflaster", brunnen: "pflaster", markt: "pflaster", velo: "pflaster", strasse: "pflaster",
    cafe: "platten", park: "rasen", badi: "rasen", promenade: "kies",
  };
  // Was neben dem Weg ist: links, rechts.
  const THEMA_SEITE = {
    start: ["haeuser", "haeuser"], platz: ["haeuser", "haeuser"], brunnen: ["haeuser", "haeuser"], markt: ["haeuser", "haeuser"],
    cafe: ["haeuser", "haeuser"], velo: ["haeuser", "garten"], strasse: ["haeuser", "haeuser"], park: ["garten", "garten"],
    promenade: ["see", "garten"], badi: ["garten", "becken"],
  };

  // ---------------------------------------------------------------------------
  // Die Kacheln: je Abschnitt eine
  // ---------------------------------------------------------------------------
  const kacheln = new Map();
  function kachel(s) {
    let k = kacheln.get(s);
    if (k) return k;
    k = kachelMalen(s);
    kacheln.set(s, k);
    // Was weit unter dem Bild liegt, braucht niemand mehr.
    for (const alt of kacheln.keys()) if (alt < s - 3) kacheln.delete(alt);
    for (const id of kronen.keys()) if (id < (s - 4) * 100) kronen.delete(id);
    return k;
  }

  // Die nächste Kachel schon malen, bevor sie ins Bild kommt – eine je Bild.
  function kachelVoraus() {
    if (!view.TH || !state.S) return;
    const s = Math.floor((state.kam + view.ph / view.m) / L) + 1;
    if (!kacheln.has(s)) kachel(s);
  }

  function kachelMalen(s) {
    const S = state.S, m = view.m;
    const c = document.createElement("canvas");
    c.width = view.pw;
    c.height = view.TH;
    const q = c.getContext("2d");
    const y0 = s * L, y1 = y0 + L;
    const XK = (x) => view.feldX0 + (x + SEITE) * m;
    const YK = (y) => (y1 - y) * m;
    const ab = s >= 0 ? kern.abschnittBei(S.W, y0 + 1) : null;
    const thema = ab ? ab.thema : "start";
    const darunter = s >= 1 ? kern.abschnittBei(S.W, y0 - 1).thema : "start";
    const z = zufallVon(s * 7919 + 101);
    const xL = -view.feldX0 / m - SEITE - 1, xR = (view.pw - view.feldX0) / m - SEITE + 1;
    const [links, rechts] = THEMA_SEITE[thema] || THEMA_SEITE.platz;
    seiteMalen(q, XK, YK, y0, y1, -1, links, xL, z, s);
    seiteMalen(q, XK, YK, y0, y1, 1, rechts, xR, z, s);
    // Der Weg.
    q.save();
    q.beginPath(); q.rect(XK(0), 0, W * m, view.TH); q.clip();
    q.fillStyle = q.createPattern(muster(THEMA_BODEN[thema] || "pflaster"), "repeat");
    q.fillRect(XK(0), 0, W * m, view.TH);
    wegMalen(q, XK, YK, y0, y1, thema, ab, z);
    q.restore();
    // Die Randsteine links und rechts.
    q.fillStyle = "#e2ddd3";
    q.fillRect(XK(-1), 0, m, view.TH);
    q.fillRect(XK(W), 0, m, view.TH);
    q.fillStyle = "rgba(80,70,60,0.35)";
    q.fillRect(XK(-0.12), 0, 0.12 * m, view.TH);
    q.fillRect(XK(W), 0, 0.12 * m, view.TH);
    q.strokeStyle = "rgba(110,100,90,0.35)";
    q.lineWidth = Math.max(1, 0.1 * m);
    q.beginPath();
    for (let y = y0; y < y1; y += 2.5) { q.moveTo(XK(-1), YK(y)); q.lineTo(XK(0), YK(y)); q.moveTo(XK(W), YK(y)); q.lineTo(XK(W + 1), YK(y)); }
    q.stroke();
    // Wo das Thema wechselt, liegt ein Randstein quer.
    if (thema !== darunter) {
      q.fillStyle = "#dcd6cb";
      q.fillRect(XK(0), YK(y0) - 0.8 * m, W * m, 0.8 * m);
      q.fillStyle = "rgba(90,80,70,0.3)";
      q.fillRect(XK(0), YK(y0) - 0.12 * m, W * m, 0.12 * m);
      q.beginPath();
      for (let x = 2.5; x < W; x += 2.5) { q.moveTo(XK(x), YK(y0)); q.lineTo(XK(x), YK(y0) - 0.8 * m); }
      q.stroke();
    }
    // Die Meter: alle 25 m mit Kreide am Rand.
    for (let y = Math.ceil(y0 / 100) * 100; y < y1; y += 100) {
      if (y <= 0) continue;
      q.save();
      q.globalAlpha = 0.75;
      q.strokeStyle = "#ffffff";
      q.lineWidth = Math.max(1.5, 0.28 * m);
      q.lineCap = "round";
      q.beginPath();
      q.moveTo(XK(0.6), YK(y)); q.lineTo(XK(3.4), YK(y));
      q.moveTo(XK(W - 3.4), YK(y)); q.lineTo(XK(W - 0.6), YK(y));
      q.stroke();
      q.fillStyle = "#ffffff";
      q.font = `800 ${Math.round(1.8 * m)}px system-ui, sans-serif`;
      q.textBaseline = "bottom";
      q.textAlign = "left";
      q.fillText(`${y / K.M} m`, XK(0.8), YK(y) - 0.3 * m);
      q.textAlign = "right";
      q.fillText(`${y / K.M} m`, XK(W - 0.8), YK(y) - 0.3 * m);
      q.restore();
    }
    return c;
  }

  // Neben dem Weg: Häuser mit Ziegeldächern, Gärten, der See, das Becken
  // der Badi. dir -1 links, 1 rechts; d: wie weit vom Weg.
  function seiteMalen(q, XK, YK, y0, y1, dir, art, xRand, z, s) {
    const m = view.m;
    const ax = (d) => (dir < 0 ? -d : W + d);
    const streifen = (d0, d1, fill) => {
      const xa = XK(ax(d0)), xb = XK(ax(d1));
      q.fillStyle = fill;
      q.fillRect(Math.min(xa, xb), 0, Math.abs(xb - xa), view.TH);
    };
    const weit = dir < 0 ? -xRand : xRand - W;
    if (weit <= 1) return;
    if (art === "see") {
      streifen(1, 2.4, "#b9b2a6");
      streifen(2.4, weit + 1, q.createPattern(muster("see"), "repeat"));
      // Ein Ruderboot ab und zu.
      if (weit > 12 && z() < 0.6) {
        const bx = XK(ax(6 + z() * Math.min(20, weit - 8))), by = YK(y0 + 10 + z() * 30);
        q.save();
        q.translate(bx, by);
        q.rotate((z() - 0.5) * 0.8);
        q.fillStyle = "#a8683c";
        q.beginPath(); q.ellipse(0, 0, 1.6 * m, 4 * m, 0, 0, TAU); q.fill();
        q.fillStyle = "#d9b48a";
        q.beginPath(); q.ellipse(0, 0, 1.15 * m, 3.4 * m, 0, 0, TAU); q.fill();
        q.restore();
      }
      return;
    }
    if (art === "becken") {
      streifen(1, 3.2, "#eef3f4");
      q.strokeStyle = "rgba(120,160,170,0.4)";
      q.lineWidth = Math.max(1, 0.08 * m);
      q.beginPath();
      for (let y = y0; y < y1; y += 1.2) { q.moveTo(XK(ax(1)), YK(y)); q.lineTo(XK(ax(3.2)), YK(y)); }
      q.stroke();
      streifen(3.2, weit + 1, q.createPattern(muster("becken"), "repeat"));
      // Die Bahnen: Leinen rot-weiss.
      for (let d = 9; d < weit; d += 9) {
        const x = XK(ax(d));
        for (let y = y0; y < y1; y += 1) {
          q.fillStyle = Math.floor(y) % 4 < 2 ? "#e5483c" : "#f8f8f8";
          q.beginPath(); q.arc(x, YK(y), 0.3 * m, 0, TAU); q.fill();
        }
      }
      return;
    }
    if (art === "garten") {
      streifen(1, weit + 1, q.createPattern(muster("rasen"), "repeat"));
      // Die Hecke am Weg.
      const hx = XK(ax(2.2));
      q.fillStyle = "#2f6a2c";
      q.fillRect(hx - 1.1 * m, 0, 2.2 * m, view.TH);
      for (let y = y0; y < y1; y += 1.3) {
        q.fillStyle = "#3f8236";
        q.beginPath(); q.arc(hx + (z() - 0.5) * 0.6 * m, YK(y), (0.9 + z() * 0.4) * m, 0, TAU); q.fill();
        q.fillStyle = "rgba(170,220,110,0.5)";
        q.beginPath(); q.arc(hx + 0.35 * m, YK(y) - 0.3 * m, 0.4 * m, 0, TAU); q.fill();
      }
      // Büsche und Beete.
      for (let i = 0; i < Math.floor(weit / 6); i += 1) {
        const d = 6 + z() * (weit - 6), y = y0 + z() * L;
        const r = (1.6 + z() * 2.2) * m;
        const x = XK(ax(d)), yy = YK(y);
        q.fillStyle = "#3a7530";
        q.beginPath(); q.arc(x, yy, r, 0, TAU); q.fill();
        q.fillStyle = "#5c9a3f";
        q.beginPath(); q.arc(x + r * 0.2, yy - r * 0.2, r * 0.7, 0, TAU); q.fill();
        if (z() < 0.4) {
          const f = ["#e5483c", "#f6c531", "#d8589a", "#ffffff"][Math.floor(z() * 4)];
          q.fillStyle = f;
          for (let k = 0; k < 7; k += 1) { q.beginPath(); q.arc(x + (z() - 0.5) * r * 1.4, yy + (z() - 0.5) * r * 1.4, 0.25 * m, 0, TAU); q.fill(); }
        }
      }
      return;
    }
    // Häuser: das Trottoir, dahinter Gärten; darin Häuser in Zeilen, jedes
    // mit eigenem Dach und Schatten, und zwischen den Zeilen Höfe.
    streifen(1, 3, q.createPattern(muster("trottoir"), "repeat"));
    streifen(3, weit + 1, q.createPattern(muster("rasen"), "repeat"));
    let d = 3.8;
    while (d < weit + 1) {
      const tief = 9 + z() * 6;
      const xa = Math.min(ax(d), ax(d + tief)), xb = Math.max(ax(d), ax(d + tief));
      let y = y0 + 2.8 + z() * 1.5;
      while (y < y1 - 7) {
        const lang = Math.min(y1 - 0.6 - y, 7 + z() * 11);
        if (lang < 5) break;
        const e0 = xa + (z() < 0.3 ? z() * 2 : 0), e1 = xb - (z() < 0.3 ? z() * 2 : 0);
        haus(q, XK, YK, e0, e1, y, y + lang, z);
        y += lang + (z() < 0.4 ? 0.2 : 3 + z() * 4);
      }
      d += tief;
      if (d >= weit + 1) break;
      const hof = 4.5 + z() * 3;
      hofMalen(q, XK, YK, Math.min(ax(d), ax(d + hof)), Math.max(ax(d), ax(d + hof)), y0, y1, z);
      d += hof;
    }
  }

  // Ein Hof zwischen zwei Häuserzeilen: Bäume, ein Planschbecken, ein
  // Trampolin.
  function hofMalen(q, XK, YK, x0, x1, y0, y1, z) {
    const m = view.m, xm = (x0 + x1) / 2;
    const zahl = 1 + Math.floor(z() * 3);
    for (let i = 0; i < zahl; i += 1) {
      const y = y0 + 6 + z() * (L - 12), was = z();
      const x = XK(xm + (z() - 0.5) * (x1 - x0) * 0.4), yy = YK(y);
      if (was < 0.6) {
        const r = (1.8 + z() * 1.2) * m;
        q.fillStyle = "rgba(30,50,40,0.28)";
        q.beginPath(); q.arc(x - 0.6 * m, yy + 2 * m, r, 0, TAU); q.fill();
        q.fillStyle = "#2f6328";
        q.beginPath(); q.arc(x, yy, r, 0, TAU); q.fill();
        q.fillStyle = "#4e8c39";
        q.beginPath(); q.arc(x + r * 0.15, yy - r * 0.15, r * 0.78, 0, TAU); q.fill();
        q.fillStyle = "#79b04f";
        q.beginPath(); q.arc(x + r * 0.32, yy - r * 0.32, r * 0.42, 0, TAU); q.fill();
      } else if (was < 0.8) {
        const bw = 2.6 * m, bh = 3.8 * m;
        q.fillStyle = "#f4f1ea";
        runde(q, x - bw / 2 - 0.3 * m, yy - bh / 2 - 0.3 * m, bw + 0.6 * m, bh + 0.6 * m, 0.8 * m); q.fill();
        q.fillStyle = "#56c4dc";
        runde(q, x - bw / 2, yy - bh / 2, bw, bh, 0.6 * m); q.fill();
        q.strokeStyle = "rgba(255,255,255,0.6)";
        q.lineWidth = Math.max(1, 0.1 * m);
        q.beginPath(); q.moveTo(x - bw * 0.3, yy - bh * 0.1); q.quadraticCurveTo(x, yy - bh * 0.25, x + bw * 0.3, yy - bh * 0.1); q.stroke();
      } else {
        const r = 1.7 * m;
        q.fillStyle = "rgba(30,50,40,0.25)";
        q.beginPath(); q.arc(x - 0.4 * m, yy + 1.2 * m, r, 0, TAU); q.fill();
        q.fillStyle = "#2f6fb4";
        q.beginPath(); q.arc(x, yy, r, 0, TAU); q.fill();
        q.fillStyle = "#24262b";
        q.beginPath(); q.arc(x, yy, r * 0.8, 0, TAU); q.fill();
      }
    }
  }

  // Ein Haus von oben: Satteldach längs oder quer, ab und zu ein Walmdach
  // oder ein flaches Dach mit Kies; Kamin, Dachfenster, Sonnenzellen. Die
  // Sonne steht oben rechts: Was dorthin schaut, ist heller.
  const DACH = [["#c4613f", "#9a4430"], ["#cf7650", "#a3553a"], ["#b0533a", "#86392a"], ["#9b6450", "#734536"], ["#7a7982", "#56555d"], ["#c98a5a", "#9c6438"]];
  function haus(q, XK, YK, x0, x1, ya, yb, z) {
    const m = view.m;
    const rect = (a, b, c, d) => q.fillRect(XK(a), YK(d), (c - a) * m, (d - b) * m);
    const vieleck = (...pkt) => {
      q.beginPath();
      q.moveTo(XK(pkt[0]), YK(pkt[1]));
      for (let i = 2; i < pkt.length; i += 2) q.lineTo(XK(pkt[i]), YK(pkt[i + 1]));
      q.closePath();
      q.fill();
    };
    // Der Schatten fällt nach unten links.
    q.fillStyle = "rgba(34,44,58,0.3)";
    rect(x0 - 0.9, ya - 2.4, x1 - 0.9, yb - 2.4);
    const xm = (x0 + x1) / 2, ym = (ya + yb) / 2;
    if (z() < 0.16) {
      q.fillStyle = "#bdb8ad";
      rect(x0, ya, x1, yb);
      q.fillStyle = "#a39d92";
      const p = new Path2D();
      for (let i = 0; i < 50; i += 1) { const px = XK(x0 + z() * (x1 - x0)), py = YK(ya + z() * (yb - ya)); p.moveTo(px + 1.5, py); p.arc(px, py, 0.12 * m, 0, TAU); }
      q.fill(p);
      q.strokeStyle = "#dcd7cc";
      q.lineWidth = 0.4 * m;
      q.strokeRect(XK(x0) + 0.2 * m, YK(yb) + 0.2 * m, (x1 - x0 - 0.4) * m, (yb - ya - 0.4) * m);
      if (z() < 0.6) {
        // Ein Dachgarten oder die Lüftung.
        q.fillStyle = z() < 0.5 ? "#5c9a3f" : "#8e959c";
        rect(xm - 1.2, ym - 1.2, xm + 1.2, ym + 1.2);
      }
      return;
    }
    const [hell, dunkel] = DACH[Math.floor(z() * DACH.length)];
    const mitte = (a, b) => {
      const n = (c) => parseInt(c.slice(c.length === 7 ? 1 : 0), 16);
      const h = n(a), d = n(b);
      const f = (sh) => Math.round((((h >> sh) & 255) + ((d >> sh) & 255)) / 2);
      return `rgb(${f(16)},${f(8)},${f(0)})`;
    };
    const quer = (x1 - x0) > (yb - ya) ? z() < 0.75 : z() < 0.2;
    const walm = z() < 0.3;
    q.save();
    q.beginPath();
    q.rect(XK(x0), YK(yb), (x1 - x0) * m, (yb - ya) * m);
    q.clip();
    q.strokeStyle = "rgba(60,25,15,0.25)";
    q.lineWidth = Math.max(1, 0.1 * m);
    if (!quer) {
      // Der First längs: links dunkel, rechts hell.
      const e = walm ? (xm - x0) * 0.9 : 0;
      q.fillStyle = dunkel; rect(x0, ya, xm, yb);
      q.fillStyle = hell; rect(xm, ya, x1, yb);
      q.beginPath();
      for (let x = x0 + 0.75; x < x1; x += 0.75) { q.moveTo(XK(x), YK(yb)); q.lineTo(XK(x), YK(ya)); }
      q.stroke();
      if (walm) {
        q.fillStyle = mitte(hell, "#ecbfa2"); vieleck(x0, yb, x1, yb, xm, yb - e);
        q.fillStyle = mitte(dunkel, "#4e261b"); vieleck(x0, ya, x1, ya, xm, ya + e);
      }
      q.fillStyle = "rgba(255,232,205,0.55)";
      rect(xm - 0.18, ya + e, xm + 0.18, yb - e);
    } else {
      // Der First quer: unten dunkel, oben hell.
      const e = walm ? (ym - ya) * 0.9 : 0;
      q.fillStyle = dunkel; rect(x0, ya, x1, ym);
      q.fillStyle = hell; rect(x0, ym, x1, yb);
      q.beginPath();
      for (let y = ya + 0.75; y < yb; y += 0.75) { q.moveTo(XK(x0), YK(y)); q.lineTo(XK(x1), YK(y)); }
      q.stroke();
      if (walm) {
        q.fillStyle = mitte(hell, "#ecbfa2"); vieleck(x1, ya, x1, yb, x1 - e, ym);
        q.fillStyle = mitte(dunkel, "#4e261b"); vieleck(x0, ya, x0, yb, x0 + e, ym);
      }
      q.fillStyle = "rgba(255,232,205,0.55)";
      rect(x0 + e, ym - 0.18, x1 - e, ym + 0.18);
    }
    q.restore();
    q.strokeStyle = "rgba(50,22,12,0.4)";
    q.lineWidth = Math.max(1, 0.14 * m);
    q.strokeRect(XK(x0), YK(yb), (x1 - x0) * m, (yb - ya) * m);
    // Kamin, Sonnenzellen oder ein Dachfenster – auf der Sonnenseite.
    if (z() < 0.65) {
      const cx = x0 + 1.4 + z() * (x1 - x0 - 2.8), cy = ya + 1.4 + z() * (yb - ya - 2.8);
      q.fillStyle = "rgba(34,44,58,0.3)";
      rect(cx - 1.0, cy - 1.6, cx + 0.2, cy - 0.4);
      q.fillStyle = "#8b5b4a";
      rect(cx - 0.6, cy - 0.6, cx + 0.6, cy + 0.6);
      q.fillStyle = "#2c2220";
      rect(cx - 0.32, cy - 0.32, cx + 0.32, cy + 0.32);
    }
    const sx0 = quer ? x0 + 1 : xm + 0.6, sx1 = quer ? x1 - 1 : x1 - 0.6;
    const sy0 = quer ? ym + 0.6 : ya + 1, sy1 = quer ? yb - 0.6 : yb - 1;
    if (z() < 0.45 && sx1 - sx0 > 2.5 && sy1 - sy0 > 2.5) {
      const pw = Math.min(sx1 - sx0, 6), ph = Math.min(sy1 - sy0, 4.2);
      const px = sx0 + z() * (sx1 - sx0 - pw), py = sy0 + z() * (sy1 - sy0 - ph);
      q.fillStyle = "#24365a";
      rect(px, py, px + pw, py + ph);
      q.strokeStyle = "rgba(160,190,230,0.5)";
      q.lineWidth = Math.max(1, 0.08 * m);
      q.beginPath();
      for (let x = px + 1; x < px + pw - 0.1; x += 1) { q.moveTo(XK(x), YK(py + ph)); q.lineTo(XK(x), YK(py)); }
      for (let y = py + 1.4; y < py + ph - 0.1; y += 1.4) { q.moveTo(XK(px), YK(y)); q.lineTo(XK(px + pw), YK(y)); }
      q.stroke();
    } else if (z() < 0.6 && sx1 - sx0 > 1.6 && sy1 - sy0 > 2) {
      const fx = sx0 + z() * (sx1 - sx0 - 1.2), fy = sy0 + z() * (sy1 - sy0 - 1.6);
      q.fillStyle = "#4a5f78";
      rect(fx, fy, fx + 1.2, fy + 1.6);
      q.fillStyle = "rgba(220,240,255,0.55)";
      rect(fx + 0.15, fy + 0.8, fx + 0.55, fy + 1.45);
    }
  }

  // Was auf dem Weg liegt: Dolendeckel, Kreide, Tische, Velostreifen, die
  // Strasse, das Brunnenbecken, Badetücher.
  function wegMalen(q, XK, YK, y0, y1, thema, ab, z) {
    const m = view.m;
    const dinge = ab ? ab.dinge : [];
    const veloY = new Set();
    // Ein Dolendeckel, Flecken, ein paar Blätter.
    if (THEMA_BODEN[thema] === "pflaster" || thema === "cafe") {
      if (z() < 0.55) {
        const x = XK(6 + z() * (W - 12)), y = YK(y0 + 4 + z() * (L - 8));
        q.fillStyle = "#6b6a68";
        q.beginPath(); q.arc(x, y, 1.25 * m, 0, TAU); q.fill();
        q.strokeStyle = "#4b4a48";
        q.lineWidth = Math.max(1, 0.12 * m);
        q.beginPath(); q.arc(x, y, 0.9 * m, 0, TAU); q.arc(x, y, 0.45 * m, 0, TAU); q.stroke();
      }
      for (let i = 0; i < 4; i += 1) {
        q.fillStyle = ["#9c7a3a", "#7e9a3c", "#b88a3a"][i % 3];
        q.save();
        q.translate(XK(z() * W), YK(y0 + z() * L));
        q.rotate(z() * TAU);
        q.beginPath(); q.ellipse(0, 0, 0.45 * m, 0.22 * m, 0, 0, TAU); q.fill();
        q.restore();
      }
    }
    if (thema === "start") {
      // Kreide: ein Himmel-und-Hölle.
      q.save();
      q.strokeStyle = "rgba(255,255,255,0.7)";
      q.lineWidth = Math.max(1, 0.22 * m);
      const hx = 8, hy = y0 + 14;
      for (let i = 0; i < 5; i += 1) q.strokeRect(XK(hx + (i % 2 ? 0 : 0)), YK(hy + (i + 1) * 3), 3 * m, 3 * m);
      q.strokeStyle = "rgba(255,214,120,0.75)";
      q.beginPath(); q.arc(XK(50), YK(y0 + 20), 3 * m, 0, TAU); q.stroke();
      q.beginPath();
      for (let i = 0; i < 10; i += 1) { const a = (i / 10) * TAU; q.moveTo(XK(50) + Math.cos(a) * 4 * m, YK(y0 + 20) + Math.sin(a) * 4 * m); q.lineTo(XK(50) + Math.cos(a) * 5.6 * m, YK(y0 + 20) + Math.sin(a) * 5.6 * m); }
      q.stroke();
      q.restore();
    }
    if (thema === "park" || thema === "badi") {
      // Ein Kiesweg schlängelt sich hinauf.
      const pfad = new Path2D();
      const breite = 5;
      for (let y = y0 - 1; y <= y1 + 1; y += 1) { const x = 32 + 15 * Math.sin(y * 0.045); if (y === y0 - 1) pfad.moveTo(XK(x - breite), YK(y)); else pfad.lineTo(XK(x - breite), YK(y)); }
      for (let y = y1 + 1; y >= y0 - 1; y -= 1) { const x = 32 + 15 * Math.sin(y * 0.045); pfad.lineTo(XK(x + breite), YK(y)); }
      pfad.closePath();
      if (thema === "park") {
        q.fillStyle = q.createPattern(muster("kies"), "repeat");
        q.fill(pfad);
        q.strokeStyle = "rgba(60,100,40,0.5)";
        q.lineWidth = Math.max(1, 0.2 * m);
        q.stroke(pfad);
      }
      // Beete.
      for (let i = 0; i < 2; i += 1) {
        const yy = y0 + 8 + z() * (L - 16);
        const px = 32 + 15 * Math.sin(yy * 0.045);
        const x = px > 32 ? 6 + z() * 10 : W - 6 - z() * 10;
        q.fillStyle = "#7a5634";
        q.beginPath(); q.ellipse(XK(x), YK(yy), 4 * m, 2.4 * m, 0, 0, TAU); q.fill();
        const f = ["#e5483c", "#f6c531", "#d8589a", "#a368d6"][Math.floor(z() * 4)];
        for (let k = 0; k < 26; k += 1) {
          const a = z() * TAU, d = Math.sqrt(z());
          q.fillStyle = k % 3 ? f : "#4f8f36";
          q.beginPath(); q.arc(XK(x) + Math.cos(a) * d * 3.5 * m, YK(yy) + Math.sin(a) * d * 2 * m, 0.38 * m, 0, TAU); q.fill();
        }
      }
    }
    if (thema === "badi") {
      // Badetücher, ein Ball, Flipflops.
      for (let i = 0; i < 3; i += 1) {
        const x = 8 + z() * (W - 16), y = y0 + 6 + z() * (L - 12);
        q.save();
        q.translate(XK(x), YK(y));
        q.rotate((z() - 0.5) * 0.6);
        const [c1, c2] = STOFF[Math.floor(z() * STOFF.length)];
        q.fillStyle = c2;
        q.fillRect(-1.6 * m, -3.2 * m, 3.2 * m, 6.4 * m);
        q.fillStyle = c1;
        for (let k = 0; k < 4; k += 1) q.fillRect(-1.6 * m, (-3.2 + k * 1.7) * m, 3.2 * m, 0.8 * m);
        q.restore();
      }
      const bx = XK(10 + z() * (W - 20)), by = YK(y0 + 10 + z() * 30);
      for (let k = 0; k < 6; k += 1) {
        q.fillStyle = ["#e5483c", "#ffffff", "#2a84cc", "#ffffff", "#f6c531", "#ffffff"][k];
        q.beginPath(); q.moveTo(bx, by); q.arc(bx, by, 1 * m, (k / 6) * TAU, ((k + 1) / 6) * TAU); q.closePath(); q.fill();
      }
    }
    if (thema === "markt") {
      // Kreidelinien der Standplätze, Kistchen, Blätter.
      q.strokeStyle = "rgba(255,255,255,0.5)";
      q.lineWidth = Math.max(1, 0.15 * m);
      q.setLineDash([0.8 * m, 0.6 * m]);
      for (const o of dinge) if (o.art === "stand") q.strokeRect(XK(o.x - o.b - 1), YK(o.y + o.d + 1), (2 * o.b + 2) * m, (2 * o.d + 2) * m);
      q.setLineDash([]);
      for (const o of dinge) {
        if (o.art !== "stand") continue;
        for (const sx of [-1, 1]) {
          q.fillStyle = "#b98a55";
          q.fillRect(XK(o.x + sx * (o.b + 1.8)) - 0.9 * m, YK(o.y - o.d + 0.5) - 0.7 * m, 1.8 * m, 1.4 * m);
          q.fillStyle = ["#d8342c", "#5aa03c", "#f3c43a"][Math.floor(z() * 3)];
          for (let k = 0; k < 3; k += 1) { q.beginPath(); q.arc(XK(o.x + sx * (o.b + 1.8)) + (k - 1) * 0.5 * m, YK(o.y - o.d + 0.5), 0.3 * m, 0, TAU); q.fill(); }
        }
      }
    }
    for (const o of dinge) {
      if (o.art === "schirm") {
        // Unter dem Schirm: Tisch und Stühle.
        q.fillStyle = ["#e9e6df", "#c9a46c", "#8fa7b8"][o.id % 3];
        for (let k = 0; k < 3; k += 1) {
          const a = (k / 3) * TAU + o.id;
          q.beginPath(); runde(q, XK(o.x + Math.cos(a) * 2.4) - 0.65 * m, YK(o.y + Math.sin(a) * 2.4) - 0.65 * m, 1.3 * m, 1.3 * m, 0.3 * m); q.fill();
        }
        q.fillStyle = "#f4f2ec";
        q.beginPath(); q.arc(XK(o.x), YK(o.y), 1.4 * m, 0, TAU); q.fill();
        q.strokeStyle = "rgba(90,90,90,0.35)";
        q.lineWidth = Math.max(1, 0.1 * m);
        q.stroke();
      } else if (o.art === "baum") {
        // Die Baumscheibe: Erde, Gitter, der Stamm.
        q.fillStyle = "#6a5034";
        q.beginPath(); q.arc(XK(o.x), YK(o.y), 2.4 * m, 0, TAU); q.fill();
        q.strokeStyle = "rgba(40,40,40,0.5)";
        q.lineWidth = Math.max(1, 0.12 * m);
        q.beginPath(); q.arc(XK(o.x), YK(o.y), 2.4 * m, 0, TAU); q.arc(XK(o.x), YK(o.y), 1.7 * m, 0, TAU); q.stroke();
        q.fillStyle = "#6e4a2e";
        q.beginPath(); q.arc(XK(o.x), YK(o.y), 0.95 * m, 0, TAU); q.fill();
      } else if (o.art === "velo" && !veloY.has(o.y)) {
        // Der Velostreifen: Asphalt, gelbe Linien, Velo-Zeichen.
        veloY.add(o.y);
        q.fillStyle = q.createPattern(muster("asphalt"), "repeat");
        q.fillRect(XK(0), YK(o.y + 3), W * m, 6 * m);
        q.strokeStyle = "#f2c632";
        q.lineWidth = Math.max(1, 0.22 * m);
        q.setLineDash([1.6 * m, 1 * m]);
        q.beginPath(); q.moveTo(XK(0), YK(o.y + 2.6)); q.lineTo(XK(W), YK(o.y + 2.6)); q.moveTo(XK(0), YK(o.y - 2.6)); q.lineTo(XK(W), YK(o.y - 2.6)); q.stroke();
        q.setLineDash([]);
        for (let x = 10; x < W; x += 22) veloZeichen(q, XK(x), YK(o.y), m, Math.sign(o.vx));
      } else if (o.art === "brunnen") {
        brunnenMalen(q, XK, YK, o);
      } else if (o.art === "grill") {
        // Unter dem Grill: verbrannte Erde, daneben eine Decke.
        const gr = q.createRadialGradient(XK(o.x), YK(o.y), 0, XK(o.x), YK(o.y), 3 * m);
        gr.addColorStop(0, "rgba(40,30,20,0.45)");
        gr.addColorStop(1, "rgba(40,30,20,0)");
        q.fillStyle = gr;
        q.beginPath(); q.arc(XK(o.x), YK(o.y), 3 * m, 0, TAU); q.fill();
        const dx = o.x < 32 ? 1 : -1;
        const bx = XK(o.x + dx * 12) - 3 * m, by = YK(o.y + 3);
        for (let i = 0; i < 6; i += 1) {
          for (let j = 0; j < 6; j += 1) {
            q.fillStyle = (i + j) % 2 ? "#e5483c" : "#fbf4ea";
            q.fillRect(bx + i * m, by + j * m, m + 0.5, m + 0.5);
          }
        }
      } else if (o.art === "sprenger") {
        // Wohin er spritzen kann: nasser, dunkler Rasen.
        const half = Math.acos(o.cosHalb);
        q.fillStyle = "rgba(24,70,48,0.22)";
        q.beginPath(); q.moveTo(XK(o.x), YK(o.y));
        q.arc(XK(o.x), YK(o.y), o.len * m, -(o.w0 + o.amp + half), -(o.w0 - o.amp - half));
        q.closePath(); q.fill();
      }
    }
    for (const b of ab ? ab.boden : []) {
      if (b.art !== "asphalt") continue;
      // Die Strasse: Asphalt, Randsteine, Mittellinie, gelbe Fussgängerstreifen.
      q.fillStyle = q.createPattern(muster("asphalt"), "repeat");
      q.fillRect(XK(0), YK(b.y1), W * m, (b.y1 - b.y0) * m);
      q.fillStyle = "#dcd6cb";
      q.fillRect(XK(0), YK(b.y1), W * m, 0.7 * m);
      q.fillRect(XK(0), YK(b.y0) - 0.7 * m, W * m, 0.7 * m);
      q.strokeStyle = "rgba(255,255,255,0.85)";
      q.lineWidth = Math.max(1, 0.25 * m);
      q.setLineDash([3 * m, 2.5 * m]);
      const ym = (b.y0 + b.y1) / 2;
      q.beginPath(); q.moveTo(XK(0), YK(ym)); q.lineTo(XK(W), YK(ym)); q.stroke();
      q.setLineDash([]);
      const zx = 8 + z() * (W - 22);
      q.fillStyle = "#f2c632";
      for (let k = 0; k < 6; k += 1) q.fillRect(XK(zx + k * 1.8), YK(b.y1 - 1), 1 * m, (b.y1 - b.y0 - 2) * m);
    }
  }

  function veloZeichen(q, x, y, m, dir) {
    q.save();
    q.translate(x, y);
    q.strokeStyle = "#f2c632";
    q.lineWidth = Math.max(1, 0.18 * m);
    q.beginPath();
    q.arc(-1 * m, 0.4 * m, 0.6 * m, 0, TAU);
    q.moveTo(1.6 * m, 0.4 * m); q.arc(1 * m, 0.4 * m, 0.6 * m, 0, TAU);
    q.moveTo(-1 * m, 0.4 * m); q.lineTo(-0.2 * m, -0.4 * m); q.lineTo(0.8 * m, -0.4 * m); q.lineTo(1 * m, 0.4 * m);
    q.stroke();
    q.beginPath();
    q.moveTo((3 * dir) * m, 0); q.lineTo((4.6 * dir) * m, 0);
    q.moveTo((4 * dir) * m, -0.5 * m); q.lineTo((4.6 * dir) * m, 0); q.lineTo((4 * dir) * m, 0.5 * m);
    q.stroke();
    q.restore();
  }

  // Der Brunnen: Pflaster im Kreis, das Becken, der nasse Ring.
  function brunnenMalen(q, XK, YK, o) {
    const m = view.m, x = XK(o.x), y = YK(o.y);
    const gr = q.createRadialGradient(x, y, o.rb * m, x, y, o.rn * m);
    gr.addColorStop(0, "rgba(60,80,110,0.3)");
    gr.addColorStop(0.75, "rgba(60,80,110,0.14)");
    gr.addColorStop(1, "rgba(60,80,110,0)");
    q.fillStyle = gr;
    q.beginPath(); q.arc(x, y, o.rn * m, 0, TAU); q.fill();
    q.strokeStyle = "rgba(255,255,255,0.18)";
    q.lineWidth = Math.max(1, 0.12 * m);
    for (let r = o.rb + 1.4; r < o.rn; r += 1.4) { q.beginPath(); q.arc(x, y, r * m, 0, TAU); q.stroke(); }
    // Das Becken: Steinrand, Wasser.
    q.fillStyle = "#cfcac0";
    q.beginPath(); q.ellipse(x, y, (o.rb + 0.9) * m, (o.rb + 0.9) * m * 0.9, 0, 0, TAU); q.fill();
    q.fillStyle = "#a6a197";
    q.beginPath(); q.ellipse(x, y + 0.5 * m, (o.rb + 0.9) * m, (o.rb + 0.6) * m * 0.9, 0, 0, Math.PI); q.fill();
    const wg = q.createRadialGradient(x + o.rb * 0.3 * m, y - o.rb * 0.3 * m, 0, x, y, o.rb * m);
    wg.addColorStop(0, "#8fd8ee");
    wg.addColorStop(1, "#3c9cc6");
    q.fillStyle = wg;
    q.beginPath(); q.ellipse(x, y, o.rb * m, o.rb * m * 0.9, 0, 0, TAU); q.fill();
    q.fillStyle = "rgba(255,255,255,0.5)";
    q.beginPath(); q.ellipse(x + o.rb * 0.4 * m, y - o.rb * 0.45 * m, o.rb * 0.35 * m, o.rb * 0.12 * m, -0.3, 0, TAU); q.fill();
  }

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  let X = (x) => x;
  let Y = (y) => y;

  // Die Schatten: genau die Formen, mit denen der Kern rechnet – um d
  // Einheiten grösser (aussen weich) oder kleiner (innen satt).
  function schattenPfad(q, o, t, li, d) {
    const m = view.m;
    const ell = (cx, cy, rx, ry) => {
      const a = Math.max(0.05, rx + d) * m, b = Math.max(0.05, ry + d) * m;
      const sx = X(cx), sy = Y(cy);
      q.moveTo(sx + a, sy);
      q.ellipse(sx, sy, a, b, 0, 0, TAU);
    };
    const kasten = (cx, cy, hb, hh, r) => {
      const b = hb + d, h = hh + d;
      if (b <= 0 || h <= 0) return;
      runde(q, X(cx - b), Y(cy + h), 2 * b * m, 2 * h * m, Math.max(0.05, r + d) * m);
    };
    switch (o.art) {
      case "wolke": {
        const k = kern.skala(o, t);
        if (k < 0.08) return;
        const cx = kern.spurX(o, t);
        for (const c of o.kreise) ell(cx + c.dx, o.y + c.dy, c.r * k, c.r * k);
        return;
      }
      case "zeppelin": ell(kern.spurX(o, t), o.y, o.rx, o.ry); return;
      case "ballon": ell(kern.spurX(o, t), o.y, o.r, o.r); return;
      case "schirm": case "leute": {
        const k = o.art === "schirm" ? kern.offen(o, t) : 1;
        if (k < 0.2) return;
        const px = o.art === "schirm" ? o.x : kern.spurX(o, t);
        ell(px + li.ox * o.h, o.y + li.oy * o.h, o.r * k, o.r * k * li.e);
        return;
      }
      case "baum": {
        const sx = kern.wiegen(o, t) + li.ox * o.h, sy = li.oy * o.h;
        for (const c of o.kreise) ell(o.x + c.dx + sx, o.y + c.dy * li.e + sy, c.r, c.r * li.e);
        return;
      }
      case "stand": case "glace":
        kasten(o.x + li.ox * o.h, o.y + li.oy * o.h, o.b, o.d * li.e, 1.6);
        return;
      case "velo":
        ell(kern.spurX(o, t) + li.ox * o.h * 0.5, o.y + li.oy * o.h * 0.5, o.len / 2, o.b / 2 + li.lang * o.h * 0.5);
        return;
      case "wagen":
        kasten(kern.spurX(o, t) + li.ox * o.h * 0.5, o.y + li.oy * o.h * 0.5, o.len / 2, o.b / 2 + li.lang * o.h * 0.5, 1.8);
        return;
      default:
    }
  }

  // Alle Schatten in eine Schicht (so färben zwei, die sich überlappen,
  // nicht doppelt), aussen weich, und die Schicht dann kühl und blau aufs
  // Bild – nur über dem Weg.
  function zeichneSchatten(dinge, t, li) {
    const m = view.m;
    const x0 = Math.round(X(-1)), lw = Math.round((W + 2) * m), lh = canvas.height;
    if (!schicht || schicht.width !== lw || schicht.height !== lh) {
      schicht = document.createElement("canvas");
      schicht.width = lw;
      schicht.height = lh;
      sg = schicht.getContext("2d");
    }
    sg.setTransform(1, 0, 0, 1, 0, 0);
    sg.globalAlpha = 1;
    sg.clearRect(0, 0, lw, lh);
    sg.setTransform(1, 0, 0, 1, -x0, 0);
    sg.fillStyle = SCHATTEN_FARBE;
    for (const [d, a] of [[0.7, 0.15], [0.4, 0.235], [0.1, 0.31], [-0.2, 0.51], [-0.5, 1]]) {
      sg.globalAlpha = a;
      sg.beginPath();
      for (const o of dinge) schattenPfad(sg, o, t, li, d);
      sg.fill();
    }
    g.globalCompositeOperation = "multiply";
    g.drawImage(schicht, x0, 0);
    g.globalCompositeOperation = "source-over";
  }

  // Am Boden, unter den Schatten: die Spur, das Wasser im Becken, der
  // kühle Schein der Hilfen.
  function zeichneBoden(dinge, t) {
    const m = view.m;
    const pf = pfuetzeBild();
    for (const p of state.pfuetzen) {
      const a = 1 - (state.zeit - p.t0) / 7;
      if (a <= 0) continue;
      g.globalAlpha = 0.55 * a;
      const r = p.r * m;
      g.drawImage(pf, X(p.x) - r, Y(p.y) - r * 0.45, 2 * r, 0.9 * r);
    }
    g.globalAlpha = 1;
    const genommen = state.S.genommen;
    for (const o of dinge) {
      if (o.art === "brunnen") {
        g.strokeStyle = "#ffffff";
        g.lineWidth = Math.max(1, 0.15 * m);
        for (let i = 0; i < 3; i += 1) {
          const f = (state.zeit * 0.55 + i / 3) % 1;
          g.globalAlpha = (1 - f) * 0.55;
          g.beginPath(); g.ellipse(X(o.x), Y(o.y), (1.3 + f * 3.3) * m, (1.3 + f * 3.3) * m * 0.88, 0, 0, TAU); g.stroke();
        }
      } else if ((o.art === "eis" || o.art === "glace") && !genommen.has(o.id)) {
        const r = o.art === "eis" ? K.EIS_R : K.GLACE_R * 0.7;
        const hy = o.art === "eis" ? o.y : o.y - o.d - 2;
        const sp = glutBild("150,225,255", r);
        g.globalAlpha = 0.5 + 0.2 * Math.sin(state.zeit * 3 + o.id);
        g.drawImage(sp, X(o.x) - sp.width / 2, Y(hy) - sp.height / 2);
        if (o.art === "glace") {
          g.globalAlpha = 0.85;
          schneeflocke(X(o.x), Y(hy), 1.3 * m, "#ffffff");
        }
      }
    }
    g.globalAlpha = 1;
  }

  function schneeflocke(x, y, r, farbe) {
    g.strokeStyle = farbe;
    g.lineWidth = Math.max(1, r * 0.16);
    g.lineCap = "round";
    g.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU, cx = Math.cos(a), cy = Math.sin(a);
      g.moveTo(x, y); g.lineTo(x + cx * r, y + cy * r);
      const bx = x + cx * r * 0.6, by = y + cy * r * 0.6;
      g.moveTo(bx, by); g.lineTo(bx + Math.cos(a + 0.7) * r * 0.3, by + Math.sin(a + 0.7) * r * 0.3);
      g.moveTo(bx, by); g.lineTo(bx + Math.cos(a - 0.7) * r * 0.3, by + Math.sin(a - 0.7) * r * 0.3);
    }
    g.stroke();
  }

  // Was heizt, auch im Schatten sichtbar: die Glut um den Grill, der Fächer
  // des Rasensprengers.
  function zeichneGefahr(dinge, t) {
    const m = view.m;
    for (const o of dinge) {
      if (o.art === "grill") {
        const sp = glutBild("255,96,40", K.GRILL_R);
        g.globalAlpha = 0.5 + (ruhig() ? 0 : 0.12 * Math.sin(state.zeit * 3.1 + o.id));
        g.drawImage(sp, X(o.x) - sp.width / 2, Y(o.y) - sp.height / 2);
        g.globalAlpha = 0.5;
        g.strokeStyle = "#ffb070";
        g.lineWidth = Math.max(1, 0.2 * m);
        g.setLineDash([0.9 * m, 0.9 * m]);
        g.beginPath(); g.arc(X(o.x), Y(o.y), K.GRILL_R * m, 0, TAU); g.stroke();
        g.setLineDash([]);
      } else if (o.art === "sprenger") {
        const st = kern.strahl(o, t), half = Math.acos(o.cosHalb);
        g.globalAlpha = 0.3;
        g.fillStyle = "#e6f7ff";
        g.beginPath(); g.moveTo(X(o.x), Y(o.y));
        g.arc(X(o.x), Y(o.y), o.len * m, -st.a - half, -st.a + half);
        g.closePath(); g.fill();
      }
    }
    g.globalAlpha = 1;
  }

  // Der Schneemann wirft in der Sonne einen langen Schatten – im Schatten
  // keinen.
  function zeichneEigenschatten(li) {
    const v = state.sn, S = state.S;
    if (state.verlust) return;
    const sonne = 1 - v.sch;
    if (sonne < 0.03) return;
    const m = view.m, sc = 0.46 + 0.54 * v.k;
    const lang = li.lang * 7.5 * sc;
    const w = Math.atan2(-K.SY, K.SX);
    g.save();
    g.translate(X(S.sn.x), Y(S.sn.y));
    g.rotate(w);
    g.globalAlpha = 0.3 * sonne;
    g.drawImage(fussBild(), -0.8 * m * sc, -1.7 * m * sc, (lang + 1.6) * m, 3.4 * m * sc);
    g.restore();
    g.globalAlpha = 1;
  }

  // Der Schneemann: drei Kugeln, Schal, Hut, Karotte, Kohleknöpfe, Arme aus
  // Zweigen. Er watschelt, schaut, wohin er geht, und wird in der Sonne
  // kleiner, nasser und breiter.
  function zeichneSchneemann(x, y, v, o = {}) {
    const m = view.m;
    const alpha = o.alpha ?? 1;
    const k = clamp(v.k, 0, 1);
    const sc = (0.46 + 0.54 * k) * m;
    const geh = clamp(v.tempo / 12, 0, 1);
    const wipp = Math.sin(v.schritt) * 0.14 * geh;
    const hupf = Math.abs(Math.sin(v.schritt)) * 0.3 * geh;
    const matsch = clamp((0.42 - k) / 0.42, 0, 1);
    const sinken = o.sinken ?? 0;
    const fx = X(x), fy = Y(y);
    const r1 = 2.9, r2 = 2.1, r3 = 1.56;
    const sq = 1 + matsch * 0.45;
    if (!o.geist) {
      const pr = r1 * (0.95 + 0.9 * (1 - k) + sinken) * sc;
      g.globalAlpha = alpha * clamp(0.15 + 0.6 * (1 - k) + sinken, 0, 0.9);
      g.drawImage(pfuetzeBild(), fx - pr, fy - pr * 0.42, 2 * pr, pr * 0.84);
    }
    g.globalAlpha = alpha * (o.geist ? 0.25 : 0.55);
    g.drawImage(fussBild(), fx - r1 * 1.15 * sc * sq, fy - r1 * 0.42 * sc, 2.3 * r1 * sc * sq, 0.84 * r1 * sc);
    g.save();
    g.translate(fx, fy - hupf * sc);
    g.rotate(wipp);
    if (sinken > 0) g.scale(1 + sinken * 0.3, Math.max(0.02, 1 - sinken));
    const kS = kugelBild("schatten"), kL = kugelBild("sonne");
    const sonne = o.geist ? 0 : 1 - v.sch;
    const kugel = (cx, cy, rx, ry) => {
      g.globalAlpha = alpha;
      g.drawImage(kS, cx - rx, cy - ry, 2 * rx, 2 * ry);
      if (sonne > 0.02) { g.globalAlpha = alpha * sonne; g.drawImage(kL, cx - rx, cy - ry, 2 * rx, 2 * ry); }
      g.globalAlpha = alpha;
    };
    const rx1 = r1 * sc * sq, ry1 = (r1 * sc) / sq * 0.96, y1 = -ry1 * 0.9;
    const rx2 = r2 * sc * (1 + matsch * 0.2), ry2 = r2 * sc * (1 - matsch * 0.15), y2 = y1 - ry1 * 0.72 - ry2 * 0.72;
    const rx3 = r3 * sc, ry3 = r3 * sc, y3 = y2 - ry2 * 0.8 - ry3 * 0.74;
    const b = v.blick;
    const vorn = clamp(0.4 - Math.sin(b) * 0.8, 0, 1);    // wie sehr er zu uns schaut
    kugel(0, y1, rx1, ry1);
    // Die Arme: Zweige, die mitschwingen – vor dem Start winkt er.
    if (!o.geist) {
      g.strokeStyle = "#6b4a2b";
      g.lineCap = "round";
      g.lineWidth = Math.max(1, 0.24 * sc);
      for (const s of [-1, 1]) {
        let sw = Math.sin(v.schritt + (s > 0 ? 0 : Math.PI)) * 0.35 * geh;
        if (o.winken && s > 0) sw = -0.75 + Math.sin(state.zeit * 7) * 0.45;
        const ax = s * rx2 * 0.6, ay = y2 - ry2 * 0.1;
        const ex = s * rx2 * 2.15, ey = y2 - ry2 * (0.75 - sw) - (o.winken && s > 0 ? ry2 * 0.4 : 0);
        g.beginPath();
        g.moveTo(ax, ay); g.lineTo(ex, ey);
        const mx = ax + (ex - ax) * 0.68, my = ay + (ey - ay) * 0.68;
        g.moveTo(mx, my); g.lineTo(mx + s * 0.35 * sc, my - 0.55 * sc);
        g.moveTo(ex, ey); g.lineTo(ex + s * 0.4 * sc, ey - 0.25 * sc);
        g.moveTo(ex, ey); g.lineTo(ex + s * 0.15 * sc, ey + 0.4 * sc);
        g.stroke();
      }
    }
    kugel(0, y2, rx2, ry2);
    if (!o.geist) {
      // Kohleknöpfe.
      g.globalAlpha = alpha * vorn;
      g.fillStyle = "#26242a";
      const bx = Math.cos(b) * rx2 * 0.35;
      for (let j = -1; j <= 1; j += 1) { g.beginPath(); g.arc(bx, y2 + j * ry2 * 0.4 + ry2 * 0.05, 0.2 * sc, 0, TAU); g.fill(); }
      g.globalAlpha = alpha;
      // Der Schal, rot mit weissen Streifen, das Ende flattert.
      const ys = y2 - ry2 * 0.8;
      const flap = Math.sin(state.zeit * 9) * 0.25 * geh;
      g.fillStyle = "#cf3a2f";
      g.beginPath();
      g.moveTo(rx2 * 0.25, ys); g.lineTo(rx2 * 0.62, ys);
      g.lineTo(rx2 * (0.72 + flap), ys + 1.7 * sc); g.lineTo(rx2 * (0.35 + flap), ys + 1.6 * sc);
      g.closePath(); g.fill();
      g.beginPath(); g.ellipse(0, ys, rx2 * 0.86, 0.42 * sc, 0, 0, TAU); g.fill();
      g.strokeStyle = "rgba(255,255,255,0.85)";
      g.lineWidth = Math.max(1, 0.12 * sc);
      g.beginPath();
      for (let i = -2; i <= 2; i += 1) { g.moveTo(i * rx2 * 0.3, ys - 0.38 * sc); g.lineTo(i * rx2 * 0.3 + 0.12 * sc, ys + 0.38 * sc); }
      g.moveTo(rx2 * (0.32 + flap * 0.6), ys + 1.1 * sc); g.lineTo(rx2 * (0.7 + flap * 0.6), ys + 1.15 * sc);
      g.stroke();
    }
    kugel(0, y3, rx3, ry3);
    if (!o.geist) {
      // Das Gesicht: Kohleaugen, die Karotte, ein Lächeln aus Kohle.
      const ox = Math.cos(b) * 0.45 * rx3, oy = y3 + (-0.18 - Math.sin(b) * 0.28) * ry3;
      const e = 0.36 * rx3 * (0.55 + 0.45 * Math.max(0, -Math.sin(b)));
      const sicht = clamp(1.2 - Math.max(0, Math.sin(b)) * 0.9, 0.3, 1);
      g.globalAlpha = alpha * 0.28 * sicht;
      const wange = scheinBild("255,120,140");
      g.drawImage(wange, ox - e * 1.35 - 0.4 * sc, oy + 0.05 * ry3, 0.8 * sc, 0.6 * sc);
      g.drawImage(wange, ox + e * 1.35 - 0.4 * sc, oy + 0.05 * ry3, 0.8 * sc, 0.6 * sc);
      g.globalAlpha = alpha * sicht;
      g.fillStyle = "#1e1c22";
      for (const s of [-1, 1]) { g.beginPath(); g.arc(ox + s * e, oy - 0.18 * ry3, 0.15 * sc, 0, TAU); g.fill(); }
      g.fillStyle = "rgba(255,255,255,0.9)";
      for (const s of [-1, 1]) { g.beginPath(); g.arc(ox + s * e + 0.05 * sc, oy - 0.23 * ry3, 0.05 * sc, 0, TAU); g.fill(); }
      if (Math.sin(b) < 0.45) {
        g.fillStyle = "#1e1c22";
        for (let i = -2; i <= 2; i += 1) {
          const dx = i * 0.17 * rx3;
          g.beginPath(); g.arc(ox + dx, oy + 0.42 * ry3 - (i * i) * 0.035 * ry3, 0.075 * sc, 0, TAU); g.fill();
        }
      }
      g.globalAlpha = alpha;
      let kx = Math.cos(b) + 0.2, ky = -Math.sin(b) * 0.5 + 0.12;
      const kl = Math.hypot(kx, ky) || 1;
      kx /= kl; ky /= kl;
      const lang = r3 * sc * (0.55 + 0.6 * Math.abs(Math.cos(b)));
      const nx = ox, ny = oy + 0.05 * ry3, br = 0.17 * sc;
      g.fillStyle = "#f07a1f";
      g.beginPath();
      g.moveTo(nx - ky * br, ny + kx * br); g.lineTo(nx + kx * lang, ny + ky * lang); g.lineTo(nx + ky * br, ny - kx * br);
      g.closePath(); g.fill();
      g.strokeStyle = "rgba(150,60,10,0.6)";
      g.lineWidth = Math.max(1, 0.05 * sc);
      g.beginPath();
      for (const f of [0.3, 0.55]) { const px = nx + kx * lang * f, py = ny + ky * lang * f, w = br * (1 - f); g.moveTo(px - ky * w, py + kx * w); g.lineTo(px + ky * w * 0.3, py - kx * w * 0.3); }
      g.stroke();
    }
    // Der Hut: schwarz, mit rotem Band.
    const hx = Math.cos(b) * 0.06 * rx3, hy = y3 - ry3 * 0.78;
    g.save();
    g.translate(hx, hy);
    g.rotate(wipp * 0.6 + Math.cos(b) * 0.08);
    g.globalAlpha = alpha * (o.geist ? 0.6 : 1);
    g.fillStyle = "#1f1d24";
    g.beginPath(); g.ellipse(0, 0, rx3 * 1.05, rx3 * 0.3, 0, 0, TAU); g.fill();
    g.fillRect(-rx3 * 0.62, -ry3 * 1.15, rx3 * 1.24, ry3 * 1.15);
    g.fillStyle = "#3a3742";
    g.beginPath(); g.ellipse(0, -ry3 * 1.15, rx3 * 0.62, rx3 * 0.2, 0, 0, TAU); g.fill();
    if (!o.geist) {
      g.fillStyle = "#c8312a";
      g.fillRect(-rx3 * 0.62, -ry3 * 0.32, rx3 * 1.24, ry3 * 0.22);
      g.fillStyle = "rgba(255,255,255,0.22)";
      g.fillRect(rx3 * 0.3, -ry3 * 1.1, rx3 * 0.12, ry3 * 0.95);
    }
    g.restore();
    g.restore();
    // Gerade gekühlt: ein kühler Schein.
    const hilfe = state.zeit - v.hilfe;
    if (!o.geist && hilfe < 0.8) {
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = (1 - hilfe / 0.8) * 0.6;
      const r = 7 * sc;
      g.drawImage(scheinBild("150,220,255"), fx - r, fy - r * 1.5, 2 * r, 2 * r);
      g.globalCompositeOperation = "source-over";
    }
    g.globalAlpha = 1;
  }

  // Ganz geschmolzen: Er sinkt in die Pfütze; was bleibt, sind Karotte, Hut,
  // Kohle und zwei Zweige.
  function zeichnePfuetze() {
    const p = state.verlust, m = view.m;
    const t = state.zeit - p.t0;
    const sinken = clamp(t / 0.5, 0, 1);
    const x = X(p.x), y = Y(p.y);
    const r = (4.2 + 1.2 * clamp(t / 1.2, 0, 1)) * m;
    g.globalAlpha = clamp(0.5 + sinken * 0.4, 0, 0.9);
    g.drawImage(pfuetzeBild(), x - r, y - r * 0.42, 2 * r, r * 0.84);
    g.globalAlpha = 1;
    if (sinken < 1) zeichneSchneemann(p.x, p.y, { ...state.sn, k: 0, tempo: 0 }, { sinken });
    const k = clamp((t - 0.25) / 0.4, 0, 1);
    if (k <= 0) return;
    g.globalAlpha = k;
    const s = p.seite;
    // Zweige.
    g.strokeStyle = "#6b4a2b";
    g.lineWidth = Math.max(1, 0.22 * m);
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(x - 3.4 * m, y + 0.4 * m); g.lineTo(x - 1.3 * m, y - 0.5 * m);
    g.moveTo(x + 1.5 * m, y + 0.9 * m); g.lineTo(x + 3.8 * m, y + 0.1 * m);
    g.stroke();
    // Kohle.
    g.fillStyle = "#26242a";
    for (const [dx, dy] of [[-0.8, -0.6], [0.4, -0.9], [-0.1, 0.5], [1, 0.3], [-1.6, 0.4]]) { g.beginPath(); g.arc(x + dx * m, y + dy * m, 0.2 * m, 0, TAU); g.fill(); }
    // Die Karotte.
    g.fillStyle = "#f07a1f";
    g.beginPath();
    g.moveTo(x + s * 0.3 * m, y - 0.2 * m); g.lineTo(x + s * 2.4 * m, y + 0.5 * m); g.lineTo(x + s * 0.4 * m, y + 0.5 * m);
    g.closePath(); g.fill();
    // Der Hut, umgekippt.
    const hx = x - s * 1.9 * m, hy = y - 0.8 * m;
    g.fillStyle = "#1f1d24";
    g.beginPath(); g.ellipse(hx, hy, 1.5 * m, 0.55 * m, -s * 0.3, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(hx + s * 0.3 * m, hy - 0.2 * m, 0.95 * m, 0.75 * m, -s * 0.3, 0, TAU); g.fill();
    g.fillStyle = "#c8312a";
    g.beginPath(); g.ellipse(hx + s * 0.3 * m, hy - 0.2 * m, 0.95 * m, 0.75 * m, -s * 0.3, 0.3, 1.4); g.lineTo(hx + s * 0.3 * m, hy - 0.2 * m); g.fill();
    g.globalAlpha = 1;
  }

  // Wo ein Dach (Schirm, Krone, Markise) im Bild liegt: Mitte und halbe
  // Ausdehnung in Bildpunkten.
  function dachVon(o, t) {
    const m = view.m, hub = o.h * HOCH * m;
    switch (o.art) {
      case "schirm": return { cx: X(o.x), cy: Y(o.y) - hub, hx: o.r * m, hy: o.r * 0.86 * m };
      case "leute": return { cx: X(kern.spurX(o, t)), cy: Y(o.y) - hub, hx: o.r * m, hy: o.r * 0.86 * m };
      case "baum": return { cx: X(o.x + kern.wiegen(o, t)), cy: Y(o.y) - hub, hx: o.R * m, hy: o.R * m };
      case "stand": case "glace": return { cx: X(o.x), cy: Y(o.y) - hub, hx: o.b * m, hy: o.d * m };
      default: return null;
    }
  }
  // Ob ein Dach vor dem Schneemann liegt und ihn verdeckt – dann kommt es
  // halb durchsichtig hinter ihn: Man sieht ihn immer.
  function verdeckt(o, t) {
    const S = state.S;
    if (state.verlust || o.y >= S.sn.y) return false;
    const d = dachVon(o, t);
    if (!d) return false;
    const m = view.m, sc = 0.46 + 0.54 * state.sn.k;
    const sx = X(S.sn.x), sy = Y(S.sn.y);
    return Math.abs(sx - d.cx) < d.hx + 3 * sc * m && sy - 12 * sc * m < d.cy + d.hy && sy > d.cy - d.hy;
  }

  function zeichneSchirm(o, t, alpha = 1) {
    const m = view.m;
    const k = kern.offen(o, t);
    const sx = X(o.x), sy = Y(o.y), hub = o.h * HOCH * m;
    const [c1] = STOFF[o.farbe % STOFF.length];
    g.globalAlpha = alpha;
    g.strokeStyle = "#ebe5d8";
    g.lineWidth = Math.max(1, 0.3 * m);
    g.lineCap = "round";
    if (k < 0.22) {
      // Zugeklappt: der Schirmständer am Boden, darauf die Stange mit dem
      // gerollten Stoff (gestreift, mit Band) und dem Knauf.
      g.fillStyle = "#6f6a62";
      g.beginPath(); g.ellipse(sx, sy, 0.9 * m, 0.45 * m, 0, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx, sy - hub - 2.6 * m); g.stroke();
      const oben = sy - hub - 2.5 * m, unten = sy - hub * 0.3, b = 0.75 * m;
      const rolle = new Path2D();
      rolle.moveTo(sx - b * 0.55, oben + 0.3 * m);
      rolle.quadraticCurveTo(sx, oben - 0.2 * m, sx + b * 0.55, oben + 0.3 * m);
      rolle.lineTo(sx + b, oben + (unten - oben) * 0.62);
      rolle.lineTo(sx + 0.22 * m, unten);
      rolle.lineTo(sx - 0.22 * m, unten);
      rolle.lineTo(sx - b, oben + (unten - oben) * 0.62);
      rolle.closePath();
      g.fillStyle = c1;
      g.fill(rolle);
      g.save();
      g.clip(rolle);
      g.fillStyle = "rgba(255,255,255,0.85)";
      for (const d of [-0.45, 0.25]) g.fillRect(sx + d * b, oben, 0.28 * b, unten - oben);
      g.fillStyle = "rgba(0,0,0,0.16)";
      g.fillRect(sx - b, oben, b * 0.7, unten - oben);
      g.restore();
      g.fillStyle = "#f4efe4";
      g.fillRect(sx - b * 0.8, oben + (unten - oben) * 0.45, b * 1.6, 0.32 * m);
      g.beginPath(); g.arc(sx, oben - 0.25 * m, 0.32 * m, 0, TAU); g.fill();
    } else {
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx, sy - hub); g.stroke();
      let wob = 0;
      if (o.klapp) {
        const p = (((t / o.klapp.T + o.klapp.ph) % 1) + 1) % 1;
        if (p >= kern.KLAPP.flattern && p < kern.KLAPP.zu && !ruhig()) {
          wob = Math.sin(state.zeit * 34 + o.id) * 0.045;
        }
      }
      const sp = schirmBild(o.farbe, o.r);
      const w = sp.width * k * (1 + wob), h = sp.height * k * (1 - wob);
      g.drawImage(sp, sx - w / 2, sy - hub - h / 2 - (1 - k) * 2.2 * m, w, h);
    }
    g.globalAlpha = 1;
  }

  function zeichneLeute(o, t, alpha = 1) {
    const m = view.m;
    const x = kern.spurX(o, t), sx = X(x), sy = Y(o.y), hub = o.h * HOCH * m;
    if (sx < -10 * m || sx > canvas.width + 10 * m) return;
    const dir = Math.sign(o.vx) || 1;
    const ph = t * Math.abs(o.vx) * 1.5 + o.id;
    g.globalAlpha = alpha;
    // Die Beine unter dem Schirm.
    for (const i of [0, 1]) {
      const sw = Math.sin(ph + i * Math.PI) * 0.55 * m * dir;
      g.fillStyle = i ? "#3a3a48" : "#454556";
      g.beginPath(); g.ellipse(sx + sw + (i ? 0.3 : -0.3) * m, sy + 1.9 * m, 0.33 * m, 0.55 * m, 0, 0, TAU); g.fill();
    }
    const sp = schirmBild((o.farbe + 2) % STOFF.length, o.r);
    g.drawImage(sp, sx - sp.width / 2, sy - hub - sp.height / 2);
    g.globalAlpha = 1;
  }

  function zeichneBaum(o, t, alpha = 1) {
    const m = view.m;
    const sw = kern.wiegen(o, t);
    const sp = kroneBild(o);
    const cx = X(o.x + sw), cy = Y(o.y) - o.h * HOCH * m;
    g.globalAlpha = alpha;
    g.drawImage(sp, cx - sp.width / 2, cy - sp.height / 2);
    g.globalAlpha = 1;
  }

  function zeichneStand(o, alpha = 1) {
    const sp = standBild(o.farbe || 0, o.b, o.d, o.art === "glace");
    const cx = X(o.x), cy = Y(o.y);
    g.globalAlpha = alpha;
    g.drawImage(sp, cx - sp.ox, cy - sp.oy);
    g.globalAlpha = 1;
  }

  function zeichneFahrt(o, t) {
    const x = kern.spurX(o, t);
    const sx = X(x), sy = Y(o.y);
    if (sx < -14 * view.m || sx > canvas.width + 14 * view.m) return;
    const dir = o.vx < 0 ? -1 : 1;
    const sp = o.art === "velo" ? veloBild(o.farbe, dir) : wagenBild(o.farbe, dir);
    const hub = o.art === "velo" && !ruhig() ? Math.abs(Math.sin(t * 9 + o.id)) * 0.12 * view.m : 0;
    g.drawImage(sp, sx - sp.ox, sy - sp.oy - hub);
  }

  function zeichneGrill(o) {
    const m = view.m, sp = grillBild();
    const x = X(o.x), y = Y(o.y);
    g.drawImage(sp, x - sp.ox, y - sp.oy);
    // Die Glut flackert.
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.55 + (ruhig() ? 0 : 0.25 * Math.sin(state.zeit * 11 + o.id) * Math.sin(state.zeit * 7.3));
    g.drawImage(scheinBild("255,120,40"), x - 1.8 * m, y - 3.6 * m - 1.1 * m, 3.6 * m, 2.2 * m);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.fillStyle = "#c2593a";
    for (let i = 0; i < 3; i += 1) { g.beginPath(); g.ellipse(x + (i - 1) * 0.9 * m, y - 3.6 * m, 0.35 * m, 0.16 * m, 0.2, 0, TAU); g.fill(); }
  }

  function zeichneSprenger(o, t) {
    const m = view.m;
    const st = kern.strahl(o, t), half = Math.acos(o.cosHalb);
    const x = X(o.x), y = Y(o.y);
    // Der Strahl: Tropfen im Bogen.
    g.fillStyle = "#f4fbff";
    const n = ruhig() ? 8 : 18;
    for (let i = 0; i < n; i += 1) {
      const f = ((i + (state.zeit * 2.4) % 1) / n);
      const jit = (kern.rauschen(i, Math.floor(state.zeit * 24)) - 0.5) * half * 1.6;
      const a = st.a + jit;
      const d = f * o.len;
      const z = 4 * f * (1 - f) * 3.2;
      g.globalAlpha = 0.85 - f * 0.4;
      g.beginPath(); g.arc(x + Math.cos(a) * d * m, y - Math.sin(a) * d * m - z * m, (0.24 + 0.12 * (1 - f)) * m, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = "#3f7d3a";
    g.beginPath(); g.ellipse(x, y, 0.9 * m, 0.55 * m, 0, 0, TAU); g.fill();
    g.fillStyle = "#f2c632";
    g.beginPath(); g.arc(x, y - 0.4 * m, 0.45 * m, 0, TAU); g.fill();
    g.strokeStyle = "#9aa3ad";
    g.lineWidth = Math.max(1, 0.18 * m);
    g.beginPath(); g.moveTo(x, y - 0.4 * m); g.lineTo(x + Math.cos(st.a) * 0.9 * m, y - 0.6 * m - Math.sin(st.a) * 0.6 * m); g.stroke();
  }

  function zeichneBrunnen(o) {
    const m = view.m, sp = stockBild();
    const x = X(o.x), y = Y(o.y);
    g.drawImage(sp, x - sp.ox, y - sp.oy);
    // Wasser aus der Schale in vier Bogen.
    g.strokeStyle = "rgba(225,246,255,0.8)";
    g.lineWidth = Math.max(1, 0.22 * m);
    g.beginPath();
    for (const w of [0.6, 2.2, 3.8, 5.4]) {
      const ex = x + Math.cos(w) * 3.8 * m, ey = y + Math.sin(w) * 3.4 * m - 0.2 * m;
      g.moveTo(x + Math.cos(w) * 1.5 * m, y - 5.4 * m);
      g.quadraticCurveTo(x + Math.cos(w) * 3.2 * m, y - 6.2 * m, ex, ey);
    }
    g.stroke();
    g.fillStyle = "#ffffff";
    for (let i = 0; i < 8; i += 1) {
      const w = 0.6 + (i % 4) * 1.6, f = (state.zeit * 1.6 + i * 0.37) % 1;
      const px = x + Math.cos(w) * (1.5 + 2.3 * f) * m;
      const py = (y - 5.4 * m) * (1 - f) * (1 - f) + 2 * (1 - f) * f * (y - 6.2 * m) + f * f * (y + Math.sin(w) * 3.4 * m);
      g.globalAlpha = 0.8;
      g.beginPath(); g.arc(px, py, 0.16 * m, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  }

  function zeichneWaten(x, y) {
    const m = view.m, sc = (0.46 + 0.54 * clamp(state.sn.k, 0, 1)) * m;
    const fx = X(x), fy = Y(y) - 0.5 * sc, rx = 2.9 * sc * 1.3, ry = rx * 0.42;
    g.fillStyle = "rgba(84,184,226,0.62)";
    g.beginPath(); g.ellipse(fx, fy, rx, ry, 0, 0, TAU); g.fill();
    g.strokeStyle = "rgba(255,255,255,0.75)";
    g.lineWidth = Math.max(1, 0.16 * m);
    g.beginPath(); g.ellipse(fx, fy, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
    if (!ruhig()) {
      const f = (state.zeit * 0.9) % 1;
      g.globalAlpha = (1 - f) * 0.6;
      g.beginPath(); g.ellipse(fx, fy, rx * (1 + f * 0.7), ry * (1 + f * 0.7), 0, 0, TAU); g.stroke();
      g.globalAlpha = 1;
    }
  }

  function zeichneEis(o) {
    if (state.S.genommen.has(o.id)) return;
    const m = view.m, sp = eisBild();
    const bob = ruhig() ? 0 : Math.sin(state.zeit * 2.4 + o.id) * 0.2 * m;
    const x = X(o.x), y = Y(o.y);
    g.drawImage(sp, x - sp.width / 2, y - sp.height * 0.72 + bob);
    const f = (state.zeit * 0.8 + o.id * 0.13) % 1;
    if (f < 0.3) {
      const k = Math.sin((f / 0.3) * Math.PI);
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = k;
      const r = 1.6 * m * k;
      g.drawImage(scheinBild(), x + 0.5 * m - r / 2, y - 1.6 * m + bob - r / 2, r, r);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
    }
  }

  // Zeppelin und Ballon: hoch oben, über ihrem Schatten zur Sonne hin.
  function zeichneLuft(dinge, t, li) {
    const m = view.m, S = state.S;
    for (const o of dinge) {
      if (o.art !== "zeppelin" && o.art !== "ballon") continue;
      const hz = o.art === "zeppelin" ? 14 : 18;
      const x = kern.spurX(o, t) - li.ox * hz, y = o.y - li.oy * hz;
      const sx = X(x), sy = Y(y) - hz * HOCH * m;
      const sp = o.art === "zeppelin" ? zeppelinBild(o.vx < 0 ? -1 : 1) : ballonBild();
      if (sx + sp.width < 0 || sx - sp.width > canvas.width) continue;
      const nah = !state.verlust && Math.abs(X(S.sn.x) - sx) < sp.width / 2 && Math.abs(Y(S.sn.y) - 5 * m - sy) < sp.height / 2 + 4 * m;
      g.globalAlpha = nah ? 0.45 : 0.95;
      g.drawImage(sp, sx - sp.width / 2, sy - sp.height / 2);
    }
    g.globalAlpha = 1;
  }

  function zeichneTeile() {
    const m = view.m;
    for (const p of state.teile) {
      const k = p.leben / p.max;
      const sx = X(p.x), sy = Y(p.y) - p.z * m;
      if (p.art === "tropfen") {
        g.globalAlpha = 0.9;
        g.fillStyle = "#e4f4ff";
        g.beginPath(); g.ellipse(sx, sy, p.r * m * 0.75, p.r * m * 1.15, 0, 0, TAU); g.fill();
      } else if (p.art === "spritzer") {
        g.globalAlpha = k * 0.7;
        g.strokeStyle = "#e4f4ff";
        g.lineWidth = Math.max(1, 0.1 * m);
        g.beginPath(); g.ellipse(sx, sy, p.r * (1.3 - k) * m, p.r * (1.3 - k) * 0.45 * m, 0, 0, TAU); g.stroke();
      } else if (p.art === "dampf" || p.art === "nebel" || p.art === "rauch") {
        const a = p.art === "dampf" ? 0.32 : p.art === "nebel" ? 0.24 : 0.3;
        g.globalAlpha = a * Math.sin(k * Math.PI);
        const r = p.r * (2 - k) * m;
        g.drawImage(scheinBild(p.art === "rauch" ? "190,190,196" : "238,246,255"), sx - r, sy - r, 2 * r, 2 * r);
      } else if (p.art === "funkel") {
        const f = Math.sin(k * Math.PI);
        g.globalAlpha = f;
        g.strokeStyle = "#ffffff";
        g.lineWidth = Math.max(1, 0.1 * m);
        const r = p.r * m * f;
        g.beginPath(); g.moveTo(sx - r, sy); g.lineTo(sx + r, sy); g.moveTo(sx, sy - r); g.lineTo(sx, sy + r); g.stroke();
      } else if (p.art === "flocke") {
        g.globalAlpha = clamp(k * 2, 0, 1);
        schneeflocke(sx, sy, p.r * m, "#ffffff");
      }
    }
    g.globalAlpha = 1;
  }

  // Die Mittagshitze von unten: ein warmer Saum, darunter flimmert es.
  function zeichneHitze() {
    const S = state.S, m = view.m, pw = canvas.width, ph = canvas.height;
    const yH = Math.round(Y(S.H));
    const band = hitzeBand();
    if (yH - band.height >= ph) return;
    g.drawImage(band, 0, yH - band.height);
    if (yH < ph) {
      g.fillStyle = "rgba(255,118,40,0.34)";
      g.fillRect(0, yH, pw, ph - yH);
    }
    // Die Kante wabert, darunter flimmern Linien.
    g.lineWidth = Math.max(1, 0.25 * m);
    const n = 40;
    for (const [dy, a, f] of [[0, 0.55, "#fff1c8"], [2.2, 0.3, "#ffd29a"], [5, 0.22, "#ffd29a"], [8.5, 0.16, "#ffcf90"]]) {
      g.globalAlpha = a;
      g.strokeStyle = f;
      g.beginPath();
      for (let i = 0; i <= n; i += 1) {
        const x = (i / n) * pw;
        const w = ruhig() ? 0 : Math.sin(i * 0.9 + state.zeit * 3.2 + dy) * 0.35 * m + Math.sin(i * 0.37 - state.zeit * 2.1) * 0.25 * m;
        const y = yH + dy * m + w;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  // Die Sonne oben rechts ist eine Ebene über der Leinwand (styles.css,
  // .smr-feld::after): gegen Mittag heller.
  let sonneZuletzt = -1;
  function zeichneSonne(t) {
    const wert = Math.round((0.4 + 0.5 * kern.tag(t)) * 20) / 20;
    if (wert === sonneZuletzt || !feld) return;
    sonneZuletzt = wert;
    feld.style.setProperty("--smr-sonne", String(wert));
  }

  // Der Schnee, der noch da ist: oben in der Mitte, ein Balken in einer
  // Pille, mit Schneeflocke; schmilzt er, wird er warm und pulsiert.
  function zeichneAnzeige() {
    const S = state.S;
    if (!S) return;
    const dpr = view.dpr;
    const k = clamp(state.sn.k, 0, 1);
    const w = 132, h = 24, x0 = Math.round(view.cssW / 2 - w / 2), y0 = (view.frei || 0) + 10;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = "rgba(18,32,64,0.6)";
    g.beginPath(); runde(g, x0, y0, w, h, h / 2); g.fill();
    const schmilzt = S.sn.rate < 0 && !state.endet && state.phase !== "bereit";
    const puls = schmilzt && !ruhig() ? 0.5 + 0.5 * Math.sin(state.zeit * 9) : 0;
    schneeflocke(x0 + 13, y0 + h / 2, 7, schmilzt ? `rgba(255,${Math.round(200 - 60 * puls)},${Math.round(150 - 80 * puls)},1)` : "#eaf6ff");
    const bx = x0 + 26, bw = w - 36, by = y0 + 8, bh = 8;
    g.fillStyle = "rgba(255,255,255,0.16)";
    g.beginPath(); runde(g, bx, by, bw, bh, bh / 2); g.fill();
    const farbe = k > 0.5 ? "#eaf6ff" : k > 0.25 ? "#ffd48a" : "#ff8a62";
    g.fillStyle = farbe;
    if (k > 0.005) { g.beginPath(); runde(g, bx, by, Math.max(bh, bw * k), bh, bh / 2); g.fill(); }
    if (schmilzt) {
      g.globalAlpha = 0.35 + 0.4 * puls;
      g.fillStyle = "#ffb070";
      g.beginPath(); runde(g, bx + Math.max(0, bw * k - 10), by, Math.min(10, bw * k), bh, bh / 2); g.fill();
    }
    g.restore();
    g.globalAlpha = 1;
  }

  function zeichneGeister(liste) {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    orte.forEach((o) => {
      // Wem im Live-Modus zugeschaut wird, der ist der Schneemann selbst –
      // kein Geist dazu, nur sein Name (geist.js, namen).
      if (o.ziel) return;
      liste.push({ y: o.b / 2, art: "geist", o });
    });
    return orte;
  }

  function zeichnen() {
    if (!g || !state.S || !view.feldPx) return;
    const S = state.S, m = view.m;
    const pw = canvas.width, ph = canvas.height;
    const t = S.ms / 1000;
    const li = kern.licht(t);
    const wackel = ruhig() ? 0 : state.stoss * 1.2 * view.dpr;
    const dx = wackel ? Math.round(Math.sin(state.zeit * 71) * wackel) : 0;
    const dy = wackel ? Math.round(Math.cos(state.zeit * 57) * wackel) : 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    if (dx || dy) { g.fillStyle = "#b9ab95"; g.fillRect(0, 0, pw, ph); }
    const basis = ph + Math.round(state.kam * m) + dy;
    const x0 = view.feldX0 + dx;
    X = (x) => x0 + (x + SEITE) * m;
    Y = (y) => basis - y * m;
    const sicht = ph / m;
    const von = Math.floor(state.kam / L), bis = Math.floor((state.kam + sicht) / L);
    for (let s = von; s <= bis; s += 1) g.drawImage(kachel(s), dx, basis - (s + 1) * view.TH);

    // Was im Bild ist – oder dessen Schatten oder Krone ins Bild reicht.
    const unten = state.kam - 45, oben = state.kam + sicht + 14;
    const dinge = [];
    for (let s = Math.max(0, Math.floor(unten / L)); s <= Math.floor(oben / L); s += 1) {
      for (const o of kern.abschnittBei(S.W, s * L + 1).dinge) if (!(o.yo < unten || o.yu > oben)) dinge.push(o);
    }
    zeichneBoden(dinge, t);
    zeichneSchatten(dinge, t, li);
    zeichneGefahr(dinge, t);
    zeichneEigenschatten(li);

    // Verbunden: Solange ein Finger liegt (oder die Maus im Bild ist), liegt
    // ein feiner Ring um seinen Fuss – und die Maus zeigt, wohin er will.
    const band = state.band;
    if (band > 0.02 && !state.verlust) {
      const sx = X(S.sn.x), sy = Y(S.sn.y), sc = 0.46 + 0.54 * state.sn.k;
      g.globalAlpha = 0.7 * band;
      g.strokeStyle = "#ffffff";
      g.lineWidth = Math.max(1, 0.24 * m);
      g.beginPath(); g.ellipse(sx, sy, (3.3 + 0.2 * Math.sin(state.zeit * 5)) * sc * m, 1.3 * sc * m, 0, 0, TAU); g.stroke();
      const zx = state.ziel.a / 2, zy = state.ziel.b / 2;
      if (Math.hypot(zx - S.sn.x, zy - S.sn.y) > 2) {
        g.globalAlpha = 0.6 * band;
        g.fillStyle = "#ffffff";
        g.beginPath(); g.arc(X(zx), Y(zy), 0.45 * m, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
    }

    // Was steht – von hinten nach vorn.
    const liste = [];
    for (const o of dinge) {
      switch (o.art) {
        case "schirm": case "leute": case "baum": case "stand": case "glace":
          // Verdeckt ein Dach den Schneemann, kommt es halb durchsichtig
          // gleich hinter ihn.
          if (verdeckt(o, t)) liste.push({ y: S.sn.y + 1e-3, art: o.art, o, alpha: 0.55 });
          else liste.push({ y: o.y, art: o.art, o, alpha: 1 });
          break;
        case "velo": case "wagen": case "grill": case "sprenger": case "brunnen": case "eis":
          liste.push({ y: o.y, art: o.art, o });
          break;
        default:
      }
    }
    if (state.verlust) liste.push({ y: state.verlust.y, art: "pfuetze" });
    else liste.push({ y: S.sn.y, art: "schneemann" });
    const orte = zeichneGeister(liste) || [];
    liste.sort((a, b) => b.y - a.y);
    for (const e of liste) {
      const o = e.o;
      switch (e.art) {
        case "schirm": zeichneSchirm(o, t, e.alpha); break;
        case "leute": zeichneLeute(o, t, e.alpha); break;
        case "baum": zeichneBaum(o, t, e.alpha); break;
        case "stand": case "glace": zeichneStand(o, e.alpha); break;
        case "velo": case "wagen": zeichneFahrt(o, t); break;
        case "grill": zeichneGrill(o); break;
        case "sprenger": zeichneSprenger(o, t); break;
        case "brunnen": zeichneBrunnen(o); break;
        case "eis": zeichneEis(o); break;
        case "pfuetze": zeichnePfuetze(); break;
        case "schneemann": {
          zeichneSchneemann(S.sn.x, S.sn.y, state.sn, { winken: state.phase === "bereit" });
          // Steht er im Brunnenbecken, watet er: Wasser um den Bauch.
          const b = dinge.find((d) => d.art === "brunnen" && Math.hypot(d.x - S.sn.x, d.y - S.sn.y) < d.rb - 0.7);
          if (b) zeichneWaten(S.sn.x, S.sn.y);
          break;
        }
        case "geist":
          zeichneSchneemann(o.a / 2, o.b / 2, { k: 1, sch: 1, blick: o.da || o.db ? Math.atan2(o.db, o.da) : -Math.PI / 2, schritt: state.zeit * 6, tempo: 6, hilfe: -9 },
            { geist: true, alpha: 0.42 * o.blass });
          break;
        default:
      }
    }
    zeichneTeile();
    zeichneLuft(dinge, t, li);
    zeichneHitze();
    zeichneSonne(t);

    // Für Neue: Pfeile hinauf, solange er noch steht.
    if (state.neuling && !state.endet && state.phase !== "zuschauen" && (state.phase === "bereit" || state.zeit - state.losZeit < 4)) {
      const sx = X(S.sn.x), sy = Y(S.sn.y) - 13 * m;
      g.strokeStyle = "#ffffff";
      g.lineWidth = Math.max(1.5, 0.5 * m);
      g.lineJoin = "round";
      g.lineCap = "round";
      for (let i = 0; i < 3; i += 1) {
        const k = (state.zeit * 0.9 + i / 3) % 1;
        g.globalAlpha = Math.sin(k * Math.PI) * 0.75;
        const y = sy - k * 9 * m;
        g.beginPath(); g.moveTo(sx - 2 * m, y + 1.4 * m); g.lineTo(sx, y); g.lineTo(sx + 2 * m, y + 1.4 * m); g.stroke();
      }
      g.globalAlpha = 1;
    }
    zeichneAnzeige();
    if (orte.length) {
      const dpr = view.dpr;
      g.save();
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      window.LernappGeist.namen(g, orte.map((o) => {
        const dm = Math.round((o.b / 2 - S.sn.y) / K.M);
        return { ...o, sx: X(o.a / 2) / dpr, sy: Y(o.b / 2 + 11) / dpr, weit: dm ? `${dm > 0 ? "+" : ""}${dm} m` : "" };
      }), { breit: view.cssW, hoch: view.cssH });
      g.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf auf seinem eigenen Weg: Der Zufall hält die Saat
  // (geist.js, zuschauer), startRun baut damit denselben Weg, und der
  // Schneemann geht Schritt für Schritt neu – mit genau den Punkten, die er
  // damals bekam. So schmilzt er dort, wo er damals schmolz.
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
        if (o) state.ziel = { a: Math.round(o.a), b: Math.round(o.b), c: Math.round(o.c) || 0 };
        // Damals war hier Schluss (c, Bit 4) – auch wenn er hier noch steht
        // (eine sehr lange Aufzeichnung ist dünner).
        if (state.ziel.c & 4) { verlorenNach(S); break; }
      }
      kern.schritt(S, state.ziel.a / 2, state.ziel.b / 2);
      state.punkte = S.punkte;
      ereignisse(S);
      n += 1;
    }
    // Nach dem Ende ziehen die Schatten weiter, wie damals.
    if (state.endet) S.ms = Math.max(S.ms, t);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // Die Aufzeichnung sagt: Hier war Schluss.
  function verlorenNach(S) {
    if (state.endet) return;
    S.aus = true;
    S.grund = S.sn.art || "sonne";
    sturz(true);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt: mit dem ersten Tipp (oder Pfeil) – oder im Live-Modus
  // zum gemeinsamen Start (game-shell.js, live.los). Der Finger zählt schon
  // jetzt: Die erste Probe der Aufzeichnung ist sein Ort zur Spielzeit null.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    state.losZeit = state.zeit;
    state.intro = 0;
    shell.setPhase("play");
    fingerLesen();
    gegner?.los();
    kulisseAn();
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
    kern.weltBis(state.S.W, 4);
    state.phase = "bereit";
    state.punkte = 0;
    state.shownPunkte = -1;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.rest = 0;
    state.band = 0;
    state.teile = [];
    state.pfuetzen = [];
    state.stoss = 0;
    state.verlust = null;
    state.merk = new Map();
    const sn = state.S.sn;
    state.sn = { x: sn.x, y: sn.y, k: 1, blick: -Math.PI / 2 + 0.25, schritt: 0, tempo: 0, sch: 1, tropf: 0, spur: 0, hilfe: -9, sonnig: 0, dampf: 0, funkel: 0 };
    state.ziel = { a: Math.round(sn.x * 2), b: Math.round(sn.y * 2), c: 0 };
    state.tasten = { l: 0, r: 0, u: 0, d: 0 };
    state.tastenWar = false;
    state.losZeit = 0;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    state.intro = ersterStart && !zuschauer && !ruhig() ? 1 : 0;
    ersterStart = false;
    if (state.autopilot) state.autopilot = pilot.pilotNeu();
    zeiger.da = false;
    kacheln.clear();
    kronen.clear();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    // Am Handy wischt man irgendwo (wie auf einem Touchpad), am Rechner zeigt die Maus.
    const beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    const prompt = shell.el("p", "cm-prompt smr-prompt", beruehrung
      ? "Wisch irgendwo – der Schneemann geht mit. Bleib im Schatten: Die Sonne schmilzt ihn!"
      : "Der Schneemann geht zur Maus (oder mit den Pfeiltasten). Bleib im Schatten: Die Sonne schmilzt ihn!");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();
    nebenbei(0);
    kameraTakt();

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(800, 200 + ziel * 4);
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
    sonne: "In der Sonne geschmolzen",
    asphalt: "Auf dem heissen Asphalt geschmolzen",
    hitze: "Die Mittagshitze hat ihn eingeholt",
    grill: "Am Grill geschmolzen",
    sprenger: "Vom Rasensprenger zerflossen",
    zeit: "",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde, wenn die Zeit um ist.
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    zeiger.da = false;
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const S = state.S;
    const sekunden = `${Math.round((state.dauer || S.ms) / 1000)} Sekunden`;
    shell.showResult({
      label: "Deine Meter",
      points: punkte,
      detail: [
        GRUND_TEXT[state.grund] || "",
        sekunden,
        S.eis ? `${S.eis} Eiswürfel` : "",
        S.glace ? `${S.glace} Glace` : "",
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
    title: "Schneemann im Sommer",
    area: "geschwindigkeit",
    accent: "#5DB7E6",
    accentDark: "#2f7fae",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "summerSnowman", fassung: "s1", zufall, einheit: "Meter", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "summerSnowman", host, art: "tempo", fassung: "s1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Die Maus: Wo sie im Bild ist, geht der Schneemann hin. Der Finger (und
  // der Stift) wie auf einem Touchpad: Er kann irgendwo liegen – meist unten
  // im Bild –, und der Schneemann geht seine Bewegung mit, eins zu eins
  // (TOUCHPAD), höchstens so schnell, wie er watscheln kann. Aufsetzen packt
  // ihn dort, wo er ist; Absetzen und neu Ansetzen verschiebt nichts.
  function zeigerSetzen(event) {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    zeiger.x = event.clientX - r.left;
    zeiger.y = event.clientY - r.top;
    zeiger.art = event.pointerType || "touch";
  }
  const grenze = (v, d, lo, hi) => {
    const n = v + d;
    if (n > hi) return Math.max(hi, Math.min(v, n));
    if (n < lo) return Math.min(lo, Math.max(v, n));
    return n;
  };
  function fingerZieht(event) {
    if (!canvas || !view.s) return;
    const r = canvas.getBoundingClientRect();
    const x = event.clientX - r.left, y = event.clientY - r.top;
    const k = TOUCHPAD / view.s;
    zeiger.zx = grenze(zeiger.zx, (x - zeiger.x) * k, 0, W);
    zeiger.zh = grenze(zeiger.zh, -(y - zeiger.y) * k, 2, 400);
    zeiger.x = x;
    zeiger.y = y;
  }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    zeigerSetzen(event);
    // Der Finger packt den Schneemann dort, wo er ist.
    if (zeiger.art !== "mouse" && state.S) { zeiger.zx = state.S.sn.x; zeiger.zh = state.S.sn.y - (state.S.H - UNTEN); }
    zeiger.da = true;
    zeiger.id = event.pointerId;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  host.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") {
      if (state.phase === "zuschauen" || state.phase === "ende") return;
      zeigerSetzen(event);
      zeiger.da = true;
      return;
    }
    if (event.pointerId !== zeiger.id || !zeiger.da) return;
    fingerZieht(event);
  });
  const fingerWeg = (event) => {
    if (event.pointerType !== "mouse" && event.pointerId === zeiger.id) zeiger.da = false;
  };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  host.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") zeiger.da = false; });
  // Die Pfeiltasten: Er geht, solange eine gedrückt ist, in ihre Richtung.
  const TASTEN = { ArrowLeft: "l", ArrowRight: "r", ArrowUp: "u", ArrowDown: "d" };
  window.addEventListener("keydown", (event) => {
    const t = TASTEN[event.key];
    if (!t || event.target?.closest?.("input, textarea, select")) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    state.tasten[t] = 1;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  window.addEventListener("keyup", (event) => {
    const t = TASTEN[event.key];
    if (t) state.tasten[t] = 0;
  });
  window.addEventListener("blur", () => {
    zeiger.da = false;
    state.tasten = { l: 0, r: 0, u: 0, d: 0 };
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Der Weg als Text: die ersten n Abschnitte – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const Wt = state.S.W;
    kern.weltBis(Wt, n);
    const z = (v) => Math.round(v * 10) / 10;
    return Wt.ab.slice(0, n + 1).map((a) => [
      a.s,
      a.thema,
      a.dinge.map((o) => `${o.art.slice(0, 3)}${z(o.x ?? o.x0)}/${z(o.y)}${o.vx ? `~${z(o.vx)}` : ""}${o.klapp ? `k${z(o.klapp.T)}` : ""}${o.schleier ? `s${z(o.schleier.T)}` : ""}`).join(","),
    ].join(" ")).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappSchneemann = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, weltVon, TOUCHPAD, LEINE, UNTEN,
    // Wo ein Punkt des Wegs gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({
      x: (view.feldX0 + (x + SEITE) * view.m) / view.dpr,
      y: (view.ph + Math.round(state.kam * view.m) - y * view.m) / view.dpr,
    }),
    // Der eingebaute Pilot spielt (true) oder der Finger (false).
    autopilot(an) { state.autopilot = an ? pilot.pilotNeu() : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
