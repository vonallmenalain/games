/*
 * lawinenpieps.js – Lawinenpieps.
 * ---------------------------------------------------------------------------
 * Ein Lawinenkegel am Hang, von oben gesehen, im klaren Winterlicht. Unter
 * dem Schnee liegt jemand, und sein Suchgerät sendet. Deines empfängt es:
 * oben im Bild zeigt es die Distanz und einen Pfeil, und es piepst, immer
 * schneller, je näher du kommst.
 *
 * Der Sender ist ein Dipol, der irgendwie im Schnee liegt. Der Pfeil folgt
 * darum nicht der geraden Linie, sondern der Feldlinie – er führt im Bogen
 * hin. Wer das versteht, kürzt ab. Ausserhalb der Reichweite (40 m) zeigt
 * das Gerät nichts: Dann geht man den Kegel ab, bis es anschlägt. Unter
 * 3 m verschwindet der Pfeil, und es bleibt die Zahl – die Feinsuche: Wo sie
 * am kleinsten ist, liegt er darunter. Kleiner als die Tiefe, in der er
 * liegt, wird sie nie. Dort sondiert man (der Knopf unten rechts, am
 * Rechner auch ein Klick oder die Leertaste): Trifft die Sonde, wird
 * gegraben – halten –, sonst bleibt ein Loch im Schnee, und man sticht
 * daneben noch einmal.
 *
 * Jede Lawine ist ein Level mit einer Überlebensuhr. Wer einen Verschütteten
 * ausgräbt, bekommt die Sekunden, die seine Uhr noch zeigt, als Punkte. Läuft
 * sie ab, bevor alle draussen sind, ist die Runde vorbei.
 *
 * Die Lawinen führen eins nach dem andern ein, immer an derselben Stelle:
 * erst nah und flach, dann von unten, ohne Signal am Start (3), tief
 * verschüttet (4), mit starkem Bogen (5), zwei Verschüttete (6), Schollen,
 * die bremsen (7), ein Helfer, dessen Handy stört (8) – geht man zu ihm
 * hin, schaltet er es aus –, und drei Verschüttete (10). Danach würfelt der
 * Zufall (zufall.js – im Turnier für alle dieselben Lawinen), die Kegel
 * werden grösser, die Verschüttungen tiefer und die Uhren knapper.
 *
 * Bei mehreren zeigt das Gerät den stärksten. Ist er ausgegraben, markiert
 * es ihn von selbst und sucht den nächsten.
 *
 * Gerechnet wird in festen Schritten von 33 ms, in Metern; der Retter steht
 * auf einem Raster von 2 cm. Am Handy führt ihn der Finger wie auf einem
 * Touchpad – eins zu eins, so weit und so schnell wie der Finger, nur nicht
 * schneller, als man im Schnee rennen kann. Am Rechner geht er zur Maus
 * (oder mit den Pfeiltasten). Die Aufzeichnung (geist.js) hält je Schritt
 * fest, wo er stand (a, b in 2 cm), und in c, ob der Knopf gedrückt war
 * (Bit 1), ob die Runde vorbei ist (Bit 2) und wie oft er gedrückt wurde
 * (ab Bit 4). Wer einen Lauf anschaut, sieht ihn Schritt für Schritt gleich.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "lawinenpieps") return;

  const host = document.querySelector("#lp-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Lawinen – je Lawine eine Saat, aus der Kegel,
  // Verschüttete, Schollen, Bäume und Helfer kommen. Schneestaub, Glitzer
  // und der Hubschrauber nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("avalancheBeacon") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: die Lawinen, der Retter, die Sonde, die Uhr – ohne Bild und
  // ohne Ton. Nur Grundrechenarten und Wurzeln: Dieselbe Saat gibt auf jedem
  // Gerät dieselben Lawinen, und dieselben Schritte denselben Lauf.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt dauert 33 ms – so oft liest das Spiel den Finger und
      // zeichnet geist.js auf. Der Retter steht auf einem Raster von 2 cm.
      TAKT_MS: 33, RASTER: 50,
      // So schnell rennt er höchstens (m/s): im Pulver ausserhalb, auf dem
      // Kegel etwas langsamer, über eine Scholle mühsam.
      V: 6.5, V_KEGEL: 0.85, V_SCHOLLE: 0.42, R_FIGUR: 0.35,
      // Das Gerät: Reichweite, ab wann der Pfeil verschwindet (Feinsuche),
      // und wo die Feldlinien in die Nähe übergehen (m).
      REICHWEITE: 40, FEIN: 3, NAH: 3, FERN: 8,
      // Die Sonde: wie nah am Sender sie treffen muss (m) und wie lange ein
      // Stich dauert. Graben: Grundzeit und je Meter Tiefe (ms), und alle so
      // viele ms fliegt eine Schaufel Schnee.
      TREFFER: 0.6, SONDE_MS: 462, GRAB_MS: 528, GRAB_PRO_M: 1386, SCHAUFEL_MS: 330,
      // Nach dem Ausgraben steht er einen Moment, und zwischen zwei Lawinen
      // liegen der Wechsel und der Blick auf den neuen Kegel (ms).
      RUHE_MS: 264, GESCHAFFT_MS: 1320, INTRO_MS: 1188,
      // Das Handy des Helfers stört bis so weit (m); so nah, und er schaltet
      // es aus.
      STOER_R: 9, STOER_AUS: 1.6,
      // Die Überlebensuhr: so viel mal die Zeit eines sauberen Laufs, plus so
      // viele Sekunden – beides sinkt je Lawine bis zum Boden.
      UHR_F0: 2.3, UHR_FZUG: 0.09, UHR_FMIN: 1.32, UHR_C0: 14, UHR_CZUG: 1.3, UHR_CMIN: 1,
      // Für die saubere Zeit: so lange sucht man fein (s).
      FEIN_S: 2.2,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const RS = K.RASTER;
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

    // Ein Zufall mit eigener Saat (je Lawine), nur aus ganzen Zahlen.
    function prng(saat) {
      let a = saat >>> 0;
      return () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    // Ein Rauschen aus ganzen Zahlen: für die Störung des Handys.
    function rauschen(a, b) {
      let h = (a * 374761393 + b * 668265263) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      h ^= h >>> 16;
      return (h >>> 0) / 4294967296;
    }
    // Eine Richtung ohne Winkelfunktionen: ein Punkt in der Scheibe,
    // auf die Länge eins gebracht.
    function richtung(z) {
      for (let i = 0; i < 40; i += 1) {
        const x = z() * 2 - 1, y = z() * 2 - 1, r2 = x * x + y * y;
        if (r2 > 0.04 && r2 <= 1) { const r = Math.sqrt(r2); return { x: x / r, y: y / r }; }
      }
      return { x: 1, y: 0 };
    }
    // Um den Winkel α drehen, gegeben t = tan(α/2): cos und sin aus t.
    function drehe(u, t, sg) {
      const c = (1 - t * t) / (1 + t * t), s = (2 * t / (1 + t * t)) * sg;
      return { x: u.x * c - u.y * s, y: u.x * s + u.y * c };
    }

    // -------------------------------------------------------------------------
    // Das Gerät: Distanz und Pfeil zu einem Sender
    // -------------------------------------------------------------------------
    // Der Sender liegt in der Tiefe h, seine Achse (mx, my) waagrecht. Das
    // Feld eines Dipols zeigt in Richtung 3(m·r̂)r̂ − m; der Pfeil ist dessen
    // waagrechter Teil, so gedreht, dass er zum Sender hin weist – er folgt
    // der Feldlinie. Die Distanz rechnet ein Gerät aus der Feldstärke, die
    // längs der Achse grösser ist als quer dazu: In der Ferne liest es darum
    // je nach Lage bis zu gut einem Zehntel mehr oder weniger. Nah (unter NAH
    // Metern waagrecht) misst es den wahren Abstand zum Sender: Direkt
    // darüber zeigt es die Tiefe – weniger nie.
    function signalVon(o, x, y) {
      const rx = x - o.x, ry = y - o.y, rz = o.h;
      const rho2 = rx * rx + ry * ry;
      const r2 = rho2 + rz * rz;
      const r = Math.sqrt(r2);
      const rho = Math.sqrt(rho2);
      const md = o.mx * rx + o.my * ry;
      const k = (3 * md) / r2;
      const bx = k * rx - o.mx, by = k * ry - o.my;
      const bl = Math.sqrt(bx * bx + by * by);
      let ax = 0, ay = 0;
      if (bl > 1e-9) {
        const s = -(bx * rx + by * ry) >= 0 ? 1 : -1;
        ax = (s * bx) / bl; ay = (s * by) / bl;
      } else if (rho > 1e-9) { ax = -rx / rho; ay = -ry / rho; }
      // cos²θ zur Achse, und daraus (1 + 3cos²θ)^(−1/6), genähert.
      const c2 = (md * md) / r2;
      const fern = r * 1.12 * (1 - 0.3601 * c2 + 0.1538 * c2 * c2);
      const w = clamp((rho - K.NAH) / (K.FERN - K.NAH), 0, 1);
      return { D: r + (fern - r) * w, ax, ay, rho };
    }

    // Wie das Gerät die Zahl zeigt: ab 10 m ganze Meter, darunter Zehntel.
    const anzeige = (D) => (D >= 10 ? Math.round(D) : Math.round(D * 10) / 10);

    // -------------------------------------------------------------------------
    // Die Lawinen
    // -------------------------------------------------------------------------
    // Was Lawine n bringt. Jedes Neue kommt zuerst allein, in fester Folge.
    // ab: wie weit der erste Verschüttete vom Start liegt (m); bogen: wie
    // schief seine Achse zur Linie zum Start steht, als tan(α/2) – 0 führt
    // gerade hin, 1 (90°) im grössten Bogen.
    function plan(n, z) {
      const p = { n, opfer: 1, ab: 15, tief: [0.8, 0.8], bogen: [0, 0.12], schollen: 0, stoer: false, start: "oben", neu: "" };
      if (n === 1) p.neu = "erste";
      else if (n === 2) Object.assign(p, { ab: 22, tief: [1, 1], bogen: [0.08, 0.25], start: "unten" });
      else if (n === 3) Object.assign(p, { ab: 54, tief: [1, 1], bogen: [0, 0.25], start: "oben", neu: "weit" });
      else if (n === 4) Object.assign(p, { ab: 24, tief: [1.8, 1.8], bogen: [0, 0.25], start: "seite", neu: "tief" });
      else if (n === 5) Object.assign(p, { ab: 28, tief: [1.2, 1.2], bogen: [0.78, 1], start: "seite", neu: "bogen" });
      else if (n === 6) Object.assign(p, { opfer: 2, ab: 18, tief: [1, 1.3], bogen: [0, 0.4], start: "oben", neu: "zwei" });
      else if (n === 7) Object.assign(p, { ab: 26, tief: [1.2, 1.4], bogen: [0.2, 0.55], schollen: 1, start: "unten", neu: "schollen" });
      else if (n === 8) Object.assign(p, { ab: 28, tief: [1.2, 1.4], bogen: [0.2, 0.55], stoer: true, start: "oben", neu: "stoer" });
      else if (n === 9) Object.assign(p, { opfer: 2, ab: 22, tief: [1, 1.8], bogen: [0.3, 0.9], schollen: 1, start: "seite" });
      else if (n === 10) Object.assign(p, { opfer: 3, ab: 18, tief: [1, 1.6], bogen: [0, 0.8], start: "oben", neu: "drei" });
      else {
        const k = n - 10;
        const w = z();
        p.opfer = w < (k < 6 ? 0.4 : 0.3) ? 1 : w < (k < 6 ? 0.8 : 0.7) ? 2 : 3;
        p.ab = Math.min(46, 20 + k * 1.6) + (z() - 0.5) * 10;
        p.tief = [1, Math.min(2.5, 1.5 + k * 0.08)];
        p.bogen = [0.15, 1];
        p.schollen = z() < 0.75 ? Math.min(2, 0.8 + k * 0.08) : 0;
        p.stoer = z() < 0.35;
        p.start = ["oben", "unten", "seite"][Math.floor(z() * 3)];
        if (z() < 0.25) { p.ab = 50 + z() * 14; p.start = z() < 0.5 ? "oben" : "unten"; }
      }
      return p;
    }

    // Wie lange ein sauberer Lauf zu diesem Verschütteten braucht: der Weg
    // der Feldlinie entlang (in Schritten von einem halben Meter, bis die
    // Feinsuche beginnt), dazu Feinsuche, ein Stich und das Graben.
    function feldweg(o, x, y) {
      let l = 0;
      for (let i = 0; i < 600; i += 1) {
        const s = signalVon(o, x, y);
        if (s.rho < K.NAH) return l + s.rho;
        x += s.ax * 0.5; y += s.ay * 0.5; l += 0.5;
      }
      return l;
    }
    const grabMs = (h) => K.GRAB_MS + Math.round((h * K.GRAB_PRO_M) / K.TAKT_MS) * K.TAKT_MS;

    // Der Kegel: Rand links und rechts alle zwei Meter, von y = 0 (oben, wo
    // die Sturzbahn in die Ablagerung übergeht) bis zum Fuss bei y = lang.
    // Oben die Sturzbahn bis zum Anriss.
    function kegelBauen(L, z) {
      const { lang, breit } = L;
      const n = Math.ceil(lang / 2) + 1;
      L.xl = []; L.xr = [];
      const tm = 0.58 + z() * 0.12;
      const a = 0.42;
      // Ein Rand, der sich langsam windet: ein paar Buckel, aufsummiert.
      const buckel = () => {
        const b = [];
        for (let k = 0; k < 4; k += 1) b.push({ y: z() * lang, h: (z() * 2 - 1) * 0.09, w: 6 + z() * 10 });
        return (y) => {
          let s = 0;
          for (const q of b) { const u = (y - q.y) / q.w; if (u > -1 && u < 1) s += q.h * (1 - u * u) * (1 - u * u); }
          return s;
        };
      };
      const bl = buckel(), br = buckel();
      const sw = (z() * 2 - 1) * 0.08 * breit;
      for (let i = 0; i < n; i += 1) {
        const y = Math.min(lang, i * 2);
        const t = y / lang;
        let f;
        if (t < tm) { const u = t / tm; f = a + (1 - a) * (1 - (1 - u) * (1 - u)); } else { const u = (t - tm) / (1 - tm); f = Math.sqrt(Math.max(0, 1 - u * u)); }
        const c = sw * t * t;
        const hw = (breit / 2) * f;
        L.xl.push(c - hw * (1 + bl(y)));
        L.xr.push(c + hw * (1 + br(y)));
      }
      L.bahnB = (breit / 2) * a;
    }

    function rand(L, y) {
      if (y <= 0) return [-L.bahnB, L.bahnB];
      if (y >= L.lang) { const i = L.xl.length - 1; return [L.xl[i], L.xr[i]]; }
      const f = y / 2, i = Math.floor(f), k = f - i;
      const j = Math.min(L.xl.length - 1, i + 1);
      return [L.xl[i] + (L.xl[j] - L.xl[i]) * k, L.xr[i] + (L.xr[j] - L.xr[i]) * k];
    }
    function imKegel(L, x, y) {
      if (y < 0 || y > L.lang) return false;
      const [a, b] = rand(L, y);
      return x > a && x < b;
    }
    // Die Sturzbahn zwischen Anriss und Kegel.
    function inBahn(L, x, y) {
      if (y >= 0 || y < -L.bahn) return false;
      return x > -L.bahnB - 1 && x < L.bahnB + 1;
    }

    function lawineBauen(n, saat) {
      const z = prng(saat);
      const p = plan(n, z);
      const L = { n, saat, p, opfer: [], schollen: [], baeume: [], steine: [], helfer: null };
      // Grösse: lang genug, dass der erste in der verlangten Distanz liegt.
      let lang;
      if (p.start === "oben") lang = (p.ab + 6) / 0.85;
      else if (p.start === "unten") lang = (p.ab + 6) / 0.78;
      else lang = p.ab * 1.25 + 12;
      lang = Math.max(46, lang + 8 * (p.opfer - 1));
      L.lang = Math.round(lang);
      L.breit = Math.round(clamp(0.62 * L.lang, 34, 84));
      L.bahn = Math.round(26 + z() * 16);
      kegelBauen(L, z);
      // Der Start: oben in der Sturzbahn, unten vor dem Fuss oder an der Seite.
      let sx, sy;
      if (p.start === "oben") { sx = (z() * 2 - 1) * 2.5; sy = -6; }
      else if (p.start === "unten") { sx = (z() * 2 - 1) * 3; sy = L.lang + 5; }
      else {
        sy = L.lang * (0.35 + z() * 0.25);
        const [a, b] = rand(L, sy);
        if (z() < 0.5) sx = a - 5; else sx = b + 5;
      }
      L.start = { x: Math.round(sx * RS) / RS, y: Math.round(sy * RS) / RS };
      // Ein Punkt im Kegel, nicht zu nah am Rand.
      const imInnern = () => {
        const y = L.lang * (0.18 + z() * 0.74);
        const [a, b] = rand(L, y);
        return { x: a + (b - a) * (0.14 + z() * 0.72), y };
      };
      const tiefe = () => Math.round((p.tief[0] + (p.tief[1] - p.tief[0]) * z()) * 10) / 10;
      // Der erste: so nah wie möglich an der verlangten Distanz.
      let best = null, bestF = Infinity;
      for (let i = 0; i < 600; i += 1) {
        const q = imInnern();
        const f = Math.abs(Math.hypot(q.x - L.start.x, q.y - L.start.y) - p.ab);
        if (f < bestF) { bestF = f; best = q; }
        if (f < p.ab * 0.05) break;
      }
      {
        const u0 = { x: L.start.x - best.x, y: L.start.y - best.y };
        const ul = Math.sqrt(u0.x * u0.x + u0.y * u0.y) || 1;
        const t = p.bogen[0] + (p.bogen[1] - p.bogen[0]) * z();
        const m = drehe({ x: u0.x / ul, y: u0.y / ul }, t, z() < 0.5 ? -1 : 1);
        L.opfer.push({ x: Math.round(best.x * 100) / 100, y: Math.round(best.y * 100) / 100, h: tiefe(), mx: m.x, my: m.y, bogen: t });
      }
      // Die weiteren: im Kegel, mindestens 9 m voneinander.
      for (let k = 1; k < p.opfer; k += 1) {
        let q = null;
        for (let i = 0; i < 400; i += 1) {
          const c = imInnern();
          const ok = L.opfer.every((o) => Math.hypot(c.x - o.x, c.y - o.y) >= 9) && Math.hypot(c.x - L.start.x, c.y - L.start.y) >= 12;
          if (ok) { q = c; break; }
        }
        if (!q) q = imInnern();
        const m = richtung(z);
        L.opfer.push({ x: Math.round(q.x * 100) / 100, y: Math.round(q.y * 100) / 100, h: tiefe(), mx: m.x, my: m.y, bogen: -1 });
      }
      // Der Helfer mit dem Handy: zwischen Start und dem ersten, 6 bis 8 m
      // vor ihm, etwas daneben.
      if (p.stoer) {
        const o = L.opfer[0];
        const ux = L.start.x - o.x, uy = L.start.y - o.y, ul = Math.sqrt(ux * ux + uy * uy) || 1;
        const d = 6 + z() * 2, q = (2 + z() * 1.5) * (z() < 0.5 ? -1 : 1);
        L.helfer = { x: Math.round((o.x + (ux / ul) * d - (uy / ul) * q) * 10) / 10, y: Math.round((o.y + (uy / ul) * d + (ux / ul) * q) * 10) / 10 };
      }
      // Die Schollen: im Kegel, nicht über einem Verschütteten, nicht am
      // Start und nicht beim Helfer.
      const zahl = Math.round((p.schollen * L.lang * L.breit) / 85);
      for (let i = 0, tries = 0; i < zahl && tries < zahl * 30; tries += 1) {
        const y = L.lang * (0.04 + z() * 0.94);
        const [a, b] = rand(L, y);
        const x = a + (b - a) * (0.06 + z() * 0.88);
        const r = Math.round((0.8 + z() * 1.3) * 10) / 10;
        const frei = L.opfer.every((o) => Math.hypot(x - o.x, y - o.y) > r + 1.8)
          && Math.hypot(x - L.start.x, y - L.start.y) > r + 2.5
          && (!L.helfer || Math.hypot(x - L.helfer.x, y - L.helfer.y) > r + 1.5)
          && L.schollen.every((s) => Math.hypot(x - s.x, y - s.y) > (r + s.r) * 0.85);
        if (!frei) continue;
        L.schollen.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, r, v: Math.floor(z() * 6) });
        i += 1;
      }
      // Bäume an beiden Seiten, ausserhalb der Lawine; Felsen am Rand.
      for (const seite of [-1, 1]) {
        for (let y = -L.bahn - 30; y < L.lang + 40;) {
          const [a, b] = rand(L, Math.max(-1, y));
          const rk = seite < 0 ? Math.min(a, -L.bahnB * 1.6) : Math.max(b, L.bahnB * 1.6);
          const n2 = 1 + Math.floor(z() * 3);
          for (let k = 0; k < n2; k += 1) {
            const x = rk + seite * (5 + z() * 22);
            const yy = y + (z() - 0.5) * 5;
            const r = 1.1 + z() * 1.2;
            if (L.baeume.every((t) => Math.hypot(t.x - x, t.y - yy) > (t.r + r) * 0.7)) {
              L.baeume.push({ x: Math.round(x * 10) / 10, y: Math.round(yy * 10) / 10, r: Math.round(r * 10) / 10, v: Math.floor(z() * 3) });
            }
          }
          y += 4 + z() * 7;
        }
      }
      for (let i = 0; i < 6; i += 1) {
        const y = -L.bahn * 0.8 + z() * (L.lang + L.bahn * 0.8);
        const [a, b] = rand(L, Math.max(-1, y));
        const seite = z() < 0.5 ? -1 : 1;
        const x = (seite < 0 ? Math.min(a, -L.bahnB) : Math.max(b, L.bahnB)) + seite * (2 + z() * 6);
        const r = Math.round((0.7 + z() * 1.1) * 10) / 10;
        if (Math.hypot(x - L.start.x, y - L.start.y) < r + 3) continue;
        L.steine.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, r, v: Math.floor(z() * 3) });
      }
      // Die Grenzen, in denen er sich bewegt.
      let xmin = -L.bahnB, xmax = L.bahnB;
      for (let i = 0; i < L.xl.length; i += 1) { xmin = Math.min(xmin, L.xl[i]); xmax = Math.max(xmax, L.xr[i]); }
      L.box = { x0: Math.floor(xmin - 24), x1: Math.ceil(xmax + 24), y0: -L.bahn - 6, y1: L.lang + 26 };
      // Die Uhr: der Weg zu jedem der Reihe nach – wie das Gerät sie zeigt,
      // den stärksten zuerst –, dazu Feinsuche, Stich und Graben.
      let x = L.start.x, y = L.start.y, weg = 0, arbeit = 0;
      const offen = L.opfer.map((_, i) => i);
      while (offen.length) {
        let bi = 0, bd = Infinity;
        offen.forEach((i, j) => { const d = signalVon(L.opfer[i], x, y).D; if (d < bd) { bd = d; bi = j; } });
        const o = L.opfer[offen[bi]];
        weg += feldweg(o, x, y);
        arbeit += K.FEIN_S + K.SONDE_MS / 1000 + grabMs(o.h) / 1000;
        x = o.x; y = o.y;
        offen.splice(bi, 1);
      }
      L.ideal = Math.round((weg / (K.V * K.V_KEGEL) + arbeit) * 10) / 10;
      const f = Math.max(K.UHR_FMIN, K.UHR_F0 - K.UHR_FZUG * (n - 1));
      const c = Math.max(K.UHR_CMIN, K.UHR_C0 - K.UHR_CZUG * (n - 1));
      L.uhr = Math.ceil(L.ideal * f + c) * 1000;
      return L;
    }

    // Die Welt: die Lawinen der Reihe nach, jede mit einer Saat aus dem Zufall.
    function neueWelt(zahl) { return { zahl, lawinen: [] }; }
    function lawineBis(Wt, n) {
      while (Wt.lawinen.length < n) {
        const saat = Math.floor(Wt.zahl() * 4294967296) >>> 0;
        Wt.lawinen.push(lawineBauen(Wt.lawinen.length + 1, saat));
      }
      return Wt.lawinen[n - 1];
    }

    // Wie schnell es hier geht: im Pulver, auf dem Kegel, über eine Scholle.
    function tempoBei(L, x, y) {
      for (const s of L.schollen) {
        const dx = x - s.x, dy = y - s.y;
        if (dx * dx + dy * dy < s.r * s.r) return K.V_SCHOLLE;
      }
      return imKegel(L, x, y) ? K.V_KEGEL : 1;
    }

    // -------------------------------------------------------------------------
    // Der Lauf
    // -------------------------------------------------------------------------
    function neuerLauf(Wt) {
      const S = {
        W: Wt, n: 0, L: null, tick: 0, ms: 0, a: 0, b: 0,
        phase: "intro", phaseMs: 0, uhr: 0,
        punkte: 0, gerettetZahl: 0, stiche: 0, druckN: 0,
        sonde: null, fund: null, ruheBis: 0, gerettet: [], loecher: [], stoerAus: false, lock: -1,
        geraet: { da: false, D: 0, ax: 0, ay: 1, rho: 0, n: 0, stoer: 0, rD: 0, rW: 0, fein: false, anzeige: null },
        aus: false, grund: "", ereignis: [],
      };
      naechste(S);
      S.ereignis.length = 0;
      return S;
    }

    function naechste(S) {
      S.n += 1;
      const L = lawineBis(S.W, S.n);
      S.L = L;
      S.a = Math.round(L.start.x * RS);
      S.b = Math.round(L.start.y * RS);
      S.phase = "intro";
      S.phaseMs = 0;
      S.uhr = L.uhr;
      S.sonde = null;
      S.fund = null;
      S.ruheBis = 0;
      S.gerettet = L.opfer.map(() => false);
      S.loecher = [];
      S.stoerAus = false;
      S.lock = -1;
      geraetTakt(S);
      S.ereignis.push({ art: "lawine", n: S.n });
    }

    // Steht er gerade fest (Sonde, Graben, kurz nach dem Ausgraben)?
    const fest = (S) => S.phase !== "suche" || S.aus || Boolean(S.sonde) || Boolean(S.fund) || S.ms < S.ruheBis;

    // Wohin er in diesem Schritt kommt, wenn er zum Ziel (tx, ty) will – im
    // Spiel; beim Zuschauen steht es in der Aufzeichnung. Ganze Rasterpunkte.
    function gehen(S, tx, ty) {
      if (fest(S) || !Number.isFinite(tx) || !Number.isFinite(ty)) return { a: S.a, b: S.b };
      const L = S.L;
      const x = S.a / RS, y = S.b / RS;
      const dx = tx - x, dy = ty - y, d = Math.sqrt(dx * dx + dy * dy);
      const v = K.V * tempoBei(L, x, y) * DT;
      let nx = tx, ny = ty;
      if (d > v) { nx = x + (dx / d) * v; ny = y + (dy / d) * v; }
      // Bäume und Felsen: daran vorbei.
      for (const liste of [L.baeume, L.steine]) {
        for (const t of liste) {
          const rr = (liste === L.baeume ? 0.55 : t.r * 0.8) + K.R_FIGUR;
          const ex = nx - t.x, ey = ny - t.y, e2 = ex * ex + ey * ey;
          if (e2 >= rr * rr) continue;
          const e = Math.sqrt(e2) || 1e-6;
          nx = t.x + (ex / e) * rr; ny = t.y + (ey / e) * rr;
        }
      }
      nx = clamp(nx, L.box.x0, L.box.x1);
      ny = clamp(ny, L.box.y0, L.box.y1);
      return { a: Math.round(nx * RS), b: Math.round(ny * RS) };
    }

    // Das Gerät in diesem Schritt: welchen Sender es zeigt (den stärksten,
    // und den hält es, bis er ausgegraben ist oder aus der Reichweite fällt),
    // Distanz, Pfeil – und wie stark das Handy stört.
    function geraetTakt(S) {
      const L = S.L, g = S.geraet;
      const x = S.a / RS, y = S.b / RS;
      let best = -1, bd = Infinity, n = 0, lockS = null, bestS = null;
      for (let i = 0; i < L.opfer.length; i += 1) {
        if (S.gerettet[i]) continue;
        const s = signalVon(L.opfer[i], x, y);
        if (s.D > K.REICHWEITE) continue;
        n += 1;
        if (i === S.lock) lockS = s;
        if (s.D < bd) { bd = s.D; best = i; bestS = s; }
      }
      if (!lockS) { S.lock = best; lockS = bestS; }
      g.n = n;
      g.da = Boolean(lockS);
      let st = 0;
      if (L.helfer && !S.stoerAus) {
        const hx = x - L.helfer.x, hy = y - L.helfer.y;
        st = clamp(1 - Math.sqrt(hx * hx + hy * hy) / K.STOER_R, 0, 1);
      }
      g.stoer = st;
      g.rD = 0; g.rW = 0;
      if (lockS) {
        g.ax = lockS.ax; g.ay = lockS.ay; g.rho = lockS.rho;
        let D = lockS.D;
        if (st > 0) {
          const q = S.tick >> 2;
          g.rD = (rauschen(q, 17) * 2 - 1) * st * 0.6;
          g.rW = (rauschen(q, 29) * 2 - 1) * st * 1.3;
          D *= 1 + g.rD;
        }
        g.D = D;
        g.fein = D < K.FEIN;
        g.anzeige = anzeige(D);
      } else {
        g.D = 0; g.fein = false; g.anzeige = null;
      }
    }

    // Ein Schritt. (a, b): wo er jetzt steht (Raster), c: der Knopf – Bit 1
    // gehalten, ab Bit 4 wie oft gedrückt (die letzten sechs Bits).
    function schritt(S, a, b, c = 0) {
      S.ereignis.length = 0;
      if (S.aus) return;
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      const n = (c >> 2) & 63;
      const druck = n !== S.druckN;
      S.druckN = n;
      const halten = (c & 1) === 1;
      if (S.phase === "intro") {
        S.phaseMs += K.TAKT_MS;
        if (S.phaseMs >= K.INTRO_MS) { S.phase = "suche"; S.phaseMs = 0; S.ereignis.push({ art: "los", n: S.n }); }
        geraetTakt(S);
        return;
      }
      if (S.phase === "geschafft") {
        S.phaseMs += K.TAKT_MS;
        if (S.phaseMs >= K.GESCHAFFT_MS) naechste(S);
        return;
      }
      const L = S.L;
      if (!fest(S)) { S.a = a; S.b = b; }
      const x = S.a / RS, y = S.b / RS;
      S.uhr -= K.TAKT_MS;
      // Das Handy des Helfers: Wer zu ihm hingeht, dem schaltet er es aus.
      if (L.helfer && !S.stoerAus) {
        const hx = x - L.helfer.x, hy = y - L.helfer.y;
        if (hx * hx + hy * hy < K.STOER_AUS * K.STOER_AUS) { S.stoerAus = true; S.ereignis.push({ art: "handy" }); }
      }
      // Die Sonde: ein Druck sticht, wo er steht.
      if (druck && !S.sonde && !S.fund && S.ms >= S.ruheBis) {
        S.sonde = { x, y, bis: S.ms + K.SONDE_MS };
        S.stiche += 1;
        S.ereignis.push({ art: "sonde", x, y });
      }
      if (S.sonde && S.ms >= S.sonde.bis) {
        const so = S.sonde;
        S.sonde = null;
        let hit = -1, hd = K.TREFFER * K.TREFFER;
        L.opfer.forEach((o, i) => {
          if (S.gerettet[i]) return;
          const dx = so.x - o.x, dy = so.y - o.y, d2 = dx * dx + dy * dy;
          if (d2 <= hd) { hd = d2; hit = i; }
        });
        if (hit >= 0) {
          const o = L.opfer[hit];
          S.fund = { i: hit, x: so.x, y: so.y, ms: 0, noetig: grabMs(o.h), schaufeln: 0 };
          S.ereignis.push({ art: "treffer", i: hit, x: so.x, y: so.y, h: o.h });
        } else {
          S.loecher.push({ x: so.x, y: so.y });
          S.ereignis.push({ art: "daneben", x: so.x, y: so.y });
        }
      }
      // Graben, solange der Knopf gehalten wird.
      if (S.fund && halten) {
        const f = S.fund;
        f.ms += K.TAKT_MS;
        const k = Math.floor(f.ms / K.SCHAUFEL_MS);
        if (k > f.schaufeln) { f.schaufeln = k; S.ereignis.push({ art: "schaufel", x: f.x, y: f.y }); }
        if (f.ms >= f.noetig) {
          const pts = Math.max(0, Math.ceil(S.uhr / 1000));
          S.gerettet[f.i] = true;
          S.punkte += pts;
          S.gerettetZahl += 1;
          S.fund = null;
          S.ruheBis = S.ms + K.RUHE_MS;
          if (S.lock === f.i) S.lock = -1;
          S.ereignis.push({ art: "gerettet", i: f.i, x: f.x, y: f.y, punkte: pts, rest: S.uhr });
          if (S.gerettet.every(Boolean)) {
            S.phase = "geschafft";
            S.phaseMs = 0;
            S.ereignis.push({ art: "geschafft", n: S.n });
            geraetTakt(S);
            return;
          }
        }
      }
      geraetTakt(S);
      if (S.uhr <= 0) {
        S.uhr = 0;
        S.aus = true;
        S.grund = "zeit";
        S.ereignis.push({ art: "aus" });
      }
    }

    return {
      K, DT, RS, prng, rauschen, plan, signalVon, anzeige, neueWelt, lawineBis, lawineBauen, rand, imKegel, inBahn, tempoBei,
      neuerLauf, gehen, schritt, fest, feldweg, grabMs,
    };
  }
  // --- Kern: Ende ---

  // --- Pilot: Anfang ---
  // Der Pilot: ein Retter, der nur weiss, was sein Gerät zeigt und was er
  // sieht (den Kegel). Ohne Signal geht er den Kegel der Mitte nach ab; mit
  // Signal folgt er dem Pfeil; unter 3 m sucht er im Kreuz die kleinste Zahl
  // – erst in der Richtung, aus der er kam, dann quer dazu – und sticht dort.
  // Trifft er nicht, sticht er im Kreis darum herum. Für die Vorführung und
  // die Prüfskripte.
  function pilotBauen(kern) {
    const { K, RS } = kern;
    const FEIN_V = 1.6;   // so schnell sucht er fein (m/s)
    function pilotNeu(o = {}) {
      return { n: 0, modus: "", wp: [], fein: null, spirale: null, zuletzt: { x: 0, y: 1 }, warte: 0, druck: false, qx: NaN, qy: NaN, qd: 0, qn: 0, ...o };
    }
    // Die Zahl, wie man sie abliest (gerundet).
    const lies = (S) => S.geraet.anzeige;

    function ziel(S, P) {
      const x = S.a / RS, y = S.b / RS;
      const L = S.L;
      const raus = (tx, ty, druck = false, halten = false) => ({ x: tx, y: ty, druck, halten });
      // Angekommen ist er, wo er hinwollte – oder wo er nicht mehr
      // weiterkommt, wenn es nah ist (ein Baum, eine unruhige Hand).
      const da = (q) => {
        const d = Math.hypot(q.x - x, q.y - y);
        if (d <= 0.03) return true;
        if (P.qx !== q.x || P.qy !== q.y) { P.qx = q.x; P.qy = q.y; P.qd = d; P.qn = 0; }
        else if (d < P.qd - 0.01) { P.qd = d; P.qn = 0; } else P.qn += 1;
        return P.qn >= 14 && d < 0.9;
      };
      if (P.n !== S.n) {
        Object.assign(P, pilotNeu(), { n: S.n });
        // Ohne Signal: der Mitte des Kegels nach, zum ferneren Ende.
        const oben = { x: 0, y: 2 }, unten = { x: 0, y: L.lang - 4 };
        const dOben = Math.hypot(x - oben.x, y - oben.y), dUnten = Math.hypot(x - unten.x, y - unten.y);
        const mitte = { x: (kern.rand(L, Math.max(0, Math.min(L.lang, y)))[0] + kern.rand(L, Math.max(0, Math.min(L.lang, y)))[1]) / 2, y: Math.max(2, Math.min(L.lang - 4, y)) };
        P.wp = dOben < dUnten ? [mitte, unten, oben] : [mitte, oben, unten];
      }
      if (S.phase !== "suche") return raus(x, y);
      if (S.fund) return raus(x, y, false, true);
      if (S.sonde || S.ms < S.ruheBis) return raus(x, y);
      const g = S.geraet;
      // Ein Neuer im Gerät (der vorige ist ausgegraben): von vorn.
      if (P.lock !== S.lock) { P.lock = S.lock; P.fein = null; P.spirale = null; }
      if (!g.da) {
        P.fein = null;
        while (P.wp.length && Math.hypot(P.wp[0].x - x, P.wp[0].y - y) < 2) P.wp.shift();
        const w = P.wp[0] || { x: 0, y: L.lang / 2 };
        return raus(w.x, w.y);
      }
      // Das Handy des Helfers stört: erst zu ihm hin, dann weiter.
      if (L.helfer && !S.stoerAus && g.stoer > 0) return raus(L.helfer.x, L.helfer.y);
      const D = lies(S);
      if (!P.fein && !g.fein) {
        P.zuletzt = { x: g.ax, y: g.ay };
        // Mit der Störung des Handys dreht der Pfeil – er liest ihn so, wie er steht.
        let ax = g.ax, ay = g.ay;
        if (g.rW) { const c = Math.cos(g.rW), s = Math.sin(g.rW); [ax, ay] = [ax * c - ay * s, ax * s + ay * c]; }
        return raus(x + ax * 2, y + ay * 2);
      }
      // Feinsuche im Kreuz. Wo die Zahl am kleinsten war, merkt er sich –
      // seine Spur im Schnee zeigt es ihm.
      if (!P.fein) {
        const u = P.zuletzt;
        P.fein = { achsen: [u, { x: -u.y, y: u.x }], k: 0, richtung: 1, min: Infinity, lauf: [], start: { x, y }, gewechselt: false, ziel: null, runde: 0, min0: Infinity };
        P.best = { D: Infinity, x, y };
      }
      const f = P.fein;
      if (D < P.best.D - 1e-9) P.best = { D, x, y };
      if (f.ziel) {
        // Zur Mitte des kleinsten Wertes gehen, dann quer dazu – und nach
        // dem Kreuz dort stechen, wo es am kleinsten war.
        if (!da(f.ziel)) return raus(f.ziel.x, f.ziel.y);
        f.ziel = null;
        if (f.k === 0) {
          f.min0 = f.min;
          f.k = 1; f.richtung = 1; f.min = Infinity; f.lauf = []; f.start = { x, y }; f.gewechselt = false;
        } else if (f.runde === 0 && f.min < f.min0 - 0.25) {
          // Quer wurde es noch deutlich kleiner: noch ein Kreuz von hier.
          f.runde = 1; f.k = 0; f.richtung = 1; f.min = Infinity; f.lauf = []; f.start = { x, y }; f.gewechselt = false;
        } else {
          P.spirale = { mitte: { x: P.best.x, y: P.best.y }, D: P.best.D, i: 0 };
          f.k = 2;
        }
      }
      if (f.k === 2) {
        const sp = P.spirale;
        // Unterwegs eine deutlich kleinere Zahl: dort von vorn.
        if (P.best.D < sp.D - 0.1) { sp.mitte = { x: P.best.x, y: P.best.y }; sp.D = P.best.D; sp.i = 0; }
        const punkte = spiralPunkte(sp.mitte);
        if (sp.i >= punkte.length) { P.fein = null; P.spirale = null; return raus(x, y); }
        const q = punkte[sp.i];
        if (!da(q)) return raus(q.x, q.y);
        sp.i += 1;
        return raus(x, y, true);
      }
      // Längs einer Achse: weitergehen, solange die Zahl sinkt; steigt sie
      // deutlich (oder ist er ein Stück darüber hinaus), zurück zur Mitte
      // der kleinsten Stelle.
      const ax = f.achsen[f.k];
      if (D < f.min - 1e-9) { f.min = D; f.lauf = [{ x, y }]; } else if (Math.abs(D - f.min) < 1e-9) f.lauf.push({ x, y });
      const ende = f.lauf[f.lauf.length - 1];
      const hinter = ende ? Math.hypot(x - ende.x, y - ende.y) : 0;
      const weit = Math.hypot(x - f.start.x, y - f.start.y);
      if (D >= f.min + 0.3 || (D > f.min + 0.1 && hinter > 0.8) || weit > 5) {
        if (!f.gewechselt && f.lauf.length && Math.hypot(f.lauf[0].x - f.start.x, f.lauf[0].y - f.start.y) < 0.3) {
          // Gleich am Anfang wurde es grösser: in die andere Richtung.
          f.richtung = -f.richtung; f.gewechselt = true; f.start = { x, y };
        } else {
          const a0 = f.lauf[0] || { x, y }, b0 = ende || { x, y };
          f.ziel = { x: (a0.x + b0.x) / 2, y: (a0.y + b0.y) / 2 };
          return raus(f.ziel.x, f.ziel.y);
        }
      }
      const v = FEIN_V * K.TAKT_MS / 1000;
      return raus(x + ax.x * v * f.richtung, y + ax.y * v * f.richtung);
    }

    // Die Stiche im Kreis: erst die Mitte, dann einen halben Meter darum,
    // dann einen ganzen.
    function spiralPunkte(m) {
      const p = [{ x: m.x, y: m.y }];
      for (const [r, n] of [[0.45, 6], [0.9, 10], [1.35, 14]]) {
        for (let i = 0; i < n; i += 1) {
          const w = (i / n) * Math.PI * 2;
          p.push({ x: Math.round((m.x + Math.cos(w) * r) * RS) / RS, y: Math.round((m.y + Math.sin(w) * r) * RS) / RS });
        }
      }
      return p;
    }

    return { pilotNeu, ziel };
  }
  // --- Pilot: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const RS = kern.RS;
  const pilot = pilotBauen(kern);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const STURZ_MS = 1700;          // so lange sieht man das Ende, bevor die Tafel kommt
  // Der Finger als Touchpad: So weit wie der Finger auf dem Bild zieht, will
  // der Retter gehen – eins zu eins. Schneller als er rennen kann, geht er
  // nicht; was der Finger mehr zieht, als er nachkommt, verfällt jenseits
  // von VORSPRUNG Metern (sonst liefe er nach dem Loslassen noch lange nach).
  const TOUCHPAD = 1;
  const VORSPRUNG = 1.2;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.lawinenpieps", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    endet: 0,               // die Bildzeit, zu der die Uhr ablief
    dauer: 0,               // die Spielzeit (ms) dazu
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    // Was in diesem Schritt gilt, wie die Aufzeichnung es hält: wo er steht
    // (Raster), c Bit 1 Knopf gehalten, Bit 2 vorbei, ab Bit 4 die Drücke.
    ziel: { a: 0, b: 0, c: 0 },
    druecke: 0,             // wie oft der Knopf gedrückt wurde
    halten: false,          // ob er gerade gehalten wird
    kam: { x: 0, y: 0, z: 16 },
    vor: { x: 0, y: 0 },    // wo er im vorigen Schritt stand – das Bild gleitet dazwischen
    spur: [],               // seine Spur im Schnee (je Lawine)
    figur: { w: Math.PI / 2, lauf: 0, tempo: 0, zurueck: 0 },
    piepsBei: 0,            // wann das Gerät das nächste Mal piepst (Bildzeit)
    piepsZuletzt: -9,
    schrittBei: 0,
    teile: [],
    anzeigen: [],           // +Punkte über einem Ausgegrabenen
    meldung: null,          // kurz im Gerät: «Treffer 1,4 m», «kein Treffer»
    gerettetBild: [],       // je Verschüttetem der Lawine: wann er ausgegraben war (Bildzeit)
    graben: null,           // die Grube, die gerade wächst (fürs Bild)
    sondeBild: null,        // die Sonde, die gerade sticht
    stoss: 0,
    weiss: 0,               // der Schneestaub zwischen zwei Lawinen (0 bis 1)
    heli: null,             // der Schatten eines Hubschraubers, der vorüberzieht
    heliBei: 6,
    losZeit: 0,
    lawineZeit: 0,          // wann die jetzige Lawine kam (Bildzeit)
    neuling: true,
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let g = null;
  let knopf = null;
  let banner = null;
  let schleier = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klWind = null;
  let klStoer = null;
  // Der Finger (oder die Maus): wo er liegt, in CSS-Pixeln der Leinwand; tx,
  // ty: wohin er den Retter gezogen hat (Meter, nur bei Berührung).
  const zeiger = { da: false, x: 0, y: 0, art: "touch", id: null, tx: 0, ty: 0 };
  const tasten = { links: false, rechts: false, hoch: false, runter: false };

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

  // Der Wind am Hang, leise; und das Knistern des Handys, sobald es stört.
  function kulisseAn() {
    kulisseAus();
    klWind = klang()?.kulisse?.("lawinenpieps.wind", { laut: 0.22 }) || null;
    klWind?.setze?.(0.25);
    klStoer = klang()?.kulisse?.("lawinenpieps.stoerung", { laut: 0 }) || null;
  }

  function kulisseAus() {
    klWind?.stop();
    klStoer?.stop();
    klWind = null;
    klStoer = null;
  }

  // Das Gerät piepst: je näher, desto schneller und ein wenig höher. Ohne
  // Signal schweigt es.
  function piepsTakt() {
    const S = state.S;
    const g0 = S?.geraet;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet && S && S.phase === "suche";
    if (!laeuft || !g0.da) { state.piepsBei = Math.max(state.piepsBei, state.zeit + 0.15); return; }
    if (state.zeit < state.piepsBei) return;
    const D = g0.D;
    const abstand = clamp(0.085 + D * 0.026, 0.1, 1.15);
    const hoehe = D < K.FEIN ? 1.12 + (K.FEIN - D) * 0.07 : clamp(1 + (12 - D) * 0.01, 0.92, 1.1);
    ton("lawinenpieps.pieps", { laut: 0.5 + (g0.fein ? 0.1 : 0), hoehe }, 0);
    state.piepsZuletzt = state.zeit;
    state.piepsBei = state.zeit + abstand;
  }

  // ---------------------------------------------------------------------------
  // Teilchen: Pulver, Aushub, Glitzer, Schneestaub
  // ---------------------------------------------------------------------------
  function teil(art, x, y, vx, vy, leben, r, z = 0, vz = 0) {
    if (state.teile.length > (ruhig() ? 60 : 260)) return;
    state.teile.push({ art, x, y, z, vx, vy, vz, leben, max: leben, r });
  }

  function aushub(x, y, n, richtung = 1) {
    const zahl = ruhig() ? Math.ceil(n / 3) : n;
    for (let i = 0; i < zahl; i += 1) {
      const w = (Math.random() - 0.5) * 1.4;
      teil("klumpen", x + (Math.random() - 0.5) * 0.4, y, Math.sin(w) * (1 + Math.random() * 2), richtung * (2 + Math.random() * 2.5), 0.55 + Math.random() * 0.25, 0.09 + Math.random() * 0.1, 0.2, 3.5 + Math.random() * 2.5);
    }
  }

  function staub(x, y, n, v = 2) {
    const zahl = ruhig() ? Math.ceil(n / 3) : n;
    for (let i = 0; i < zahl; i += 1) {
      const w = Math.random() * TAU;
      const s = v * (0.3 + Math.random());
      teil("staub", x, y, Math.cos(w) * s, Math.sin(w) * s * 0.7, 0.5 + Math.random() * 0.5, 0.25 + Math.random() * 0.3);
    }
  }

  function funkeln(x, y, n) {
    const zahl = ruhig() ? Math.ceil(n / 3) : n;
    for (let i = 0; i < zahl; i += 1) {
      const w = Math.random() * TAU;
      const s = 1 + Math.random() * 2.5;
      teil("funke", x, y, Math.cos(w) * s, Math.sin(w) * s, 0.7 + Math.random() * 0.6, 0.06 + Math.random() * 0.05, 0.3, 2 + Math.random() * 2);
    }
  }

  // ---------------------------------------------------------------------------
  // Was am Kegel geschieht
  // ---------------------------------------------------------------------------
  const NEU_TEXT = {
    erste: ["Folge dem Pfeil", "Unter 3 m: die kleinste Zahl suchen, dort sondieren"],
    weit: ["Noch kein Signal", "Geh den Kegel ab, bis das Gerät anschlägt"],
    tief: ["Tief verschüttet", "Die Zahl sinkt nicht unter seine Tiefe"],
    bogen: ["Der Pfeil führt im Bogen", "Er folgt der Feldlinie – wer es weiss, kürzt ab"],
    zwei: ["Zwei Verschüttete", "Das Gerät zeigt den stärksten, dann den nächsten"],
    schollen: ["Schollen", "Darüber kommst du nur langsam voran"],
    stoer: ["Ein Helfer mit Handy", "Es stört dein Gerät – geh hin, dann schaltet er es aus"],
    drei: ["Drei Verschüttete", "Einer nach dem andern"],
  };
  function zeigeBanner(n) {
    if (!banner) return;
    const L = state.S.L;
    const neu = NEU_TEXT[L.p.neu];
    const wer = L.opfer.length === 1 ? "1 Verschütteter" : `${L.opfer.length} Verschüttete`;
    banner.querySelector(".lp-banner-titel").textContent = `Lawine ${n}`;
    banner.querySelector(".lp-banner-wer").textContent = `${wer} · ${Math.round(L.uhr / 1000)} s`;
    banner.querySelector(".lp-banner-neu").textContent = neu ? `${neu[0]} – ${neu[1]}` : "";
    banner.classList.toggle("ist-neu", Boolean(neu));
    banner.classList.add("ist-da");
  }
  function bannerWeg() { banner?.classList.remove("ist-da"); }

  function neueLawineBild() {
    const S = state.S;
    state.spur = [{ x: S.a / RS, y: S.b / RS }];
    state.vor = { x: S.a / RS, y: S.b / RS };
    state.gerettetBild = S.L.opfer.map(() => 0);
    state.gerettetOrt = S.L.opfer.map(() => null);
    // Bäume und Felsen in einer Liste, von hinten nach vorn.
    state.dinge = [...S.L.baeume.map((t) => ({ ...t, baum: true })), ...S.L.steine.map((t) => ({ ...t, baum: false })), ...waldVon(S.L)].sort((a, b) => a.y - b.y);
    state.handyAus = 0;
    state.graben = null;
    state.sondeBild = null;
    state.meldung = null;
    state.anzeigen = [];
    state.lawineZeit = state.zeit;
    state.figur.w = Math.PI / 2;
    if (zeiger.art !== "mouse") { zeiger.tx = S.a / RS; zeiger.ty = S.b / RS; }
    vorbereitet.clear();
    zeigeBanner(S.n);
    ton("lawinenpieps.lawine", { laut: 0.5 }, 0);
  }

  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "lawine") neueLawineBild();
      else if (e.art === "los") state.bannerBis = state.zeit + (S.n === 1 ? 2.6 : 1.4);
      else if (e.art === "sonde") {
        state.sondeBild = { x: e.x, y: e.y, t0: state.zeit };
        ton("lawinenpieps.sonde", { laut: 0.7 }, 0);
      } else if (e.art === "daneben") {
        state.meldung = { text: "kein Treffer", t0: state.zeit, gut: false };
        staub(e.x, e.y, 3, 0.6);
      } else if (e.art === "treffer") {
        state.meldung = { text: `Treffer · ${String(e.h.toFixed(1)).replace(".", ",")} m`, t0: state.zeit, gut: true };
        state.graben = { x: e.x, y: e.y, i: e.i, t0: state.zeit, k: 0 };
        ton("lawinenpieps.treffer", { laut: 0.8 }, 0);
        kids()?.vibrate?.(20);
      } else if (e.art === "schaufel") {
        ton("lawinenpieps.schaufel", { laut: 0.6 }, 0);
        aushub(e.x, e.y + 0.3, 5);
      } else if (e.art === "gerettet") {
        state.punkte = S.punkte;
        shell.setCount(S.punkte);
        state.gerettetBild[e.i] = state.zeit;
        state.gerettetOrt[e.i] = { x: e.x, y: e.y };
        state.graben = null;
        state.anzeigen.push({ x: e.x, y: e.y - 0.6, t0: state.zeit, punkte: e.punkte });
        ton("lawinenpieps.fund", { laut: 0.8 }, 0);
        funkeln(e.x, e.y, 18);
        kids()?.vibrate?.([12, 40, 18]);
      } else if (e.art === "handy") {
        ton("lawinenpieps.handy", { laut: 0.6 }, 0);
        state.handyAus = state.zeit;
        state.meldung = { text: "Handy aus", t0: state.zeit, gut: true };
      } else if (e.art === "aus") sturz(state.phase === "zuschauen");
    }
  }

  // Die Uhr ist abgelaufen.
  function sturz(nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    // In der Aufzeichnung steht, dass hier Schluss war (c, Bit 2).
    if (state.phase === "spiel") gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | 2 });
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = S.grund || "zeit";
    state.stoss = 0.4;
    state.halten = false;
    knopfZeigen();
    ton("lawinenpieps.aus", { laut: 0.8 }, 0);
    kids()?.vibrate?.([30, 50, 60]);
    if (nurBild) return;
    zeiger.da = false;
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }

  // ---------------------------------------------------------------------------
  // Finger, Maus und Tasten – in jedem Schritt gelesen und aufgezeichnet
  // ---------------------------------------------------------------------------
  // Wo im Schnee ein Punkt der Leinwand liegt (CSS-Pixel).
  function weltVon(cx, cy) {
    return { x: state.kam.x + (cx - view.cssW / 2) / state.kam.z, y: state.kam.y + (cy - view.mitteY) / state.kam.z };
  }

  // Der Finger zählt in jedem Schritt (33 ms): Dort wird er gelesen, der
  // Retter geht dorthin, wo er hin will (so weit es im Schnee geht), und die
  // Aufzeichnung hält fest, wo er nun steht und was der Knopf tut.
  function fingerLesen() {
    const S = state.S;
    const x = S.a / RS, y = S.b / RS;
    let tx = x, ty = y;
    if (state.autopilot) {
      const z = pilot.ziel(S, state.autopilot);
      tx = z.x; ty = z.y;
      if (z.druck) state.druecke += 1;
      state.halten = z.halten;
    } else if (kern.fest(S)) {
      // Er steht (Sonde, Graben): Der Finger zieht ihn nicht fort.
      zeiger.tx = x; zeiger.ty = y;
    } else if (zeiger.da && zeiger.art === "mouse") {
      const p = weltVon(zeiger.x, zeiger.y);
      tx = p.x; ty = p.y;
    } else if (zeiger.da) {
      // Nicht weiter voraus als VORSPRUNG – was der Finger mehr zog, verfällt.
      const dx = zeiger.tx - x, dy = zeiger.ty - y, d = Math.hypot(dx, dy);
      if (d > VORSPRUNG) { zeiger.tx = x + (dx / d) * VORSPRUNG; zeiger.ty = y + (dy / d) * VORSPRUNG; }
      tx = zeiger.tx; ty = zeiger.ty;
    } else if (tasten.links || tasten.rechts || tasten.hoch || tasten.runter) {
      const dx = (tasten.rechts ? 1 : 0) - (tasten.links ? 1 : 0), dy = (tasten.runter ? 1 : 0) - (tasten.hoch ? 1 : 0);
      const d = Math.hypot(dx, dy) || 1;
      tx = x + (dx / d) * 1.5; ty = y + (dy / d) * 1.5;
    } else {
      zeiger.tx = x; zeiger.ty = y;
    }
    const p = kern.gehen(S, tx, ty);
    const c = (state.halten ? 1 : 0) | ((state.druecke & 63) << 2);
    state.ziel = { a: p.a, b: p.b, c };
    gegner?.takt(state.punkte, state.ziel);
  }

  // Der Knopf: drücken sticht, halten gräbt.
  function drueckeKnopf() {
    if (state.phase === "zuschauen" || state.phase === "ende" || state.autopilot) return;
    if (state.phase === "bereit") { if (!shell.live) losGehts(); return; }
    if (state.endet) return;
    state.druecke += 1;
    state.halten = true;
    knopfZeigen();
  }
  function lasseKnopf() {
    if (state.autopilot || state.phase === "zuschauen") return;
    state.halten = false;
    knopfZeigen();
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      state.vor = { x: S.a / RS, y: S.b / RS };
      kern.schritt(S, state.ziel.a, state.ziel.b, state.ziel.c);
      ereignisse(S);
      if (S.aus) break;
      fingerLesen();
    }
    if (S.aus) state.rest = 0;
  }

  // Wie weit das Bild zwischen zwei Schritten steht (0 bis 1).
  const zwischen = () => (state.phase === "spiel" && !state.endet ? clamp(state.rest / K.TAKT_MS, 0, 1) : 1);
  function figurOrt() {
    const S = state.S;
    const k = zwischen();
    const x = S.a / RS, y = S.b / RS;
    if (Math.hypot(x - state.vor.x, y - state.vor.y) > 3) return { x, y };
    return { x: state.vor.x + (x - state.vor.x) * k, y: state.vor.y + (y - state.vor.y) * k };
  }

  function nebenbei(dt) {
    const S = state.S;
    state.stoss = Math.max(0, state.stoss - dt * 2.6);
    // Der Retter: Er schaut, wohin er geht – steht er, in die Richtung des Pfeils.
    const f = state.figur;
    const p = figurOrt();
    const sp = state.figPrev ? Math.hypot(p.x - state.figPrev.x, p.y - state.figPrev.y) / Math.max(dt, 1e-3) : 0;
    const dx = state.figPrev ? p.x - state.figPrev.x : 0, dy = state.figPrev ? p.y - state.figPrev.y : 0;
    state.figPrev = p;
    f.tempo += (Math.min(sp, 9) - f.tempo) * Math.min(1, dt * 10);
    let wz = f.w;
    if (sp > 0.6 && Math.hypot(dx, dy) > 1e-4) wz = Math.atan2(dy, dx);
    else if (state.graben || S.sonde) { const q = state.graben || S.sonde; wz = Math.atan2(q.y - p.y + 0.0001, q.x - p.x + 0.0001); if (Math.hypot(q.y - p.y, q.x - p.x) < 0.05) wz = f.w; }
    else if (S.geraet.da && !S.geraet.fein && S.phase === "suche") wz = Math.atan2(S.geraet.ay, S.geraet.ax);
    let d = wz - f.w;
    d = (((d + Math.PI) % TAU) + TAU) % TAU - Math.PI;
    f.w += d * Math.min(1, dt * (sp > 0.6 ? 12 : 5));
    f.lauf += f.tempo * dt * 2.2;
    // Bei Sonde und Grube tritt er einen Schritt zurück, damit man sie sieht.
    const zurueck = S.sonde || state.graben || S.phase === "geschafft" || S.ms < S.ruheBis ? 1 : 0;
    f.zurueck += (zurueck - f.zurueck) * Math.min(1, dt * 8);
    // Schritte im Schnee, und hinter ihm Pulver.
    if (f.tempo > 1 && state.zeit >= state.schrittBei) {
      state.schrittBei = state.zeit + clamp(1.25 / f.tempo, 0.15, 0.4);
      const imKegel = kern.imKegel(S.L, p.x, p.y);
      ton("lawinenpieps.schritt", { laut: clamp(0.18 + f.tempo * 0.03, 0.2, 0.42), hoehe: imKegel ? 0.85 : 1.05 }, 0);
      if (f.tempo > 3 && !ruhig()) teil("pulver", p.x - Math.cos(f.w) * 0.3, p.y - Math.sin(f.w) * 0.3, -Math.cos(f.w) * 0.6, -Math.sin(f.w) * 0.6, 0.6, 0.22);
    }
    // Die Spur: alle 0,3 m ein Punkt.
    const sl = state.spur[state.spur.length - 1];
    if (!sl || Math.hypot(sl.x - p.x, sl.y - p.y) > 0.3) {
      if (sl && Math.hypot(sl.x - p.x, sl.y - p.y) > 6) state.spur = [];
      state.spur.push({ x: p.x, y: p.y });
      if (state.spur.length > 1600) state.spur.splice(0, 200);
    }
    // Die Grube wächst beim Graben.
    if (state.graben && S.fund) state.graben.k = S.fund.ms / S.fund.noetig;
    // Teilchen.
    for (let i = state.teile.length - 1; i >= 0; i -= 1) {
      const t = state.teile[i];
      t.leben -= dt;
      if (t.leben <= 0) { state.teile.splice(i, 1); continue; }
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      if (t.art === "klumpen" || t.art === "funke") {
        t.vz -= 12 * dt;
        t.z = Math.max(0, t.z + t.vz * dt);
        if (t.z <= 0) { t.vx *= 0.6; t.vy *= 0.6; }
      } else if (t.art === "drift") {
        t.vx += (Math.random() - 0.5) * dt * 2;
      } else { t.vx *= 1 - dt * 1.5; t.vy *= 1 - dt * 1.5; }
    }
    // Feiner Triebschnee, der über den Hang zieht.
    if (!ruhig() && state.phase !== "ende" && Math.random() < dt * 9) {
      const w = view.cssW / state.kam.z, h = view.cssH / state.kam.z;
      teil("drift", state.kam.x - w * 0.6, state.kam.y + (Math.random() - 0.5) * h, 3 + Math.random() * 3, 0.6 + Math.random(), 4 + Math.random() * 3, 0.05 + Math.random() * 0.05);
    }
    // Der Schatten eines Hubschraubers, ab und zu.
    if (!state.heli && state.zeit > state.heliBei && state.phase !== "bereit") {
      const w = view.cssW / state.kam.z;
      const von = Math.random() < 0.5 ? -1 : 1;
      state.heli = { x: state.kam.x - von * (w * 0.8 + 20), y: state.kam.y + (Math.random() - 0.5) * 20, vx: von * (13 + Math.random() * 5), vy: (Math.random() - 0.5) * 3, t: 0 };
    }
    if (state.heli) {
      const hl = state.heli;
      hl.x += hl.vx * dt; hl.y += hl.vy * dt; hl.t += dt;
      if (hl.t > 14) { state.heli = null; state.heliBei = state.zeit + 22 + Math.random() * 25; }
    }
    // Der Schneestaub zwischen den Lawinen.
    const weissZiel = S.phase === "geschafft" && S.phaseMs >= K.GESCHAFFT_MS - 400 ? 1 : 0;
    if (state.bannerBis && state.zeit > state.bannerBis) { state.bannerBis = 0; bannerWeg(); }
    state.weiss += (weissZiel - state.weiss) * Math.min(1, dt * (weissZiel ? 9 : 3.5));
    if (schleier) {
      const o = state.weiss < 0.01 ? 0 : Math.round(state.weiss * 100) / 100;
      if (schleier.__o !== o) { schleier.style.opacity = String(o); schleier.__o = o; }
    }
    // Das Knistern, solange das Handy stört.
    klStoer?.laut((state.phase === "spiel" || state.phase === "zuschauen") && !state.endet ? clamp(S.geraet.stoer * 1.4, 0, 0.9) : 0);
  }

  // ---------------------------------------------------------------------------
  // Die Kamera: über dem Retter, und je näher er dem Sender kommt, desto
  // näher. Zu Beginn jeder Lawine zeigt sie den ganzen Kegel.
  // ---------------------------------------------------------------------------
  function kameraZiel() {
    const S = state.S, L = S.L;
    const p = figurOrt();
    // Der ganze Kegel samt Start: so gross, dass er hineinpasst.
    const bx0 = Math.min(L.start.x, ...L.xl) - 4, bx1 = Math.max(L.start.x, ...L.xr) + 4;
    const by0 = Math.min(L.start.y, -6) - 4, by1 = Math.max(L.start.y, L.lang) + 4;
    const zUeber = Math.min(view.cssW / (bx1 - bx0), view.freiH / (by1 - by0));
    const ueber = { x: (bx0 + bx1) / 2, y: (by0 + by1) / 2 + (view.mitteY - view.freiMitte) / zUeber, z: zUeber };
    // Nah am Sender: näher heran (die Feinsuche braucht feine Schritte).
    const gD = S.geraet.da ? S.geraet.D : 99;
    const nah = S.fund || state.graben ? 1 : clamp((7 - gD) / (7 - K.FEIN - 0.4), 0, 1);
    const z = view.zBasis * Math.pow(view.zFein / view.zBasis, nah * nah * (3 - 2 * nah));
    const spiel = { x: p.x, y: p.y, z };
    if (state.phase === "bereit") return ueber;
    if (S.phase === "intro") {
      const k = clamp((S.phaseMs - K.INTRO_MS * 0.45) / (K.INTRO_MS * 0.55), 0, 1);
      const e = k * k * (3 - 2 * k);
      return { x: ueber.x + (spiel.x - ueber.x) * e, y: ueber.y + (spiel.y - ueber.y) * e, z: ueber.z * Math.pow(spiel.z / ueber.z, e), hart: true };
    }
    // Sonst folgt sie ihm erst, wenn er aus der Mitte des Bildes geht: So
    // steht die Maus still über dem Schnee, wo sie ist (er geht hin und
    // bleibt), und der Finger schiebt ihn wie einen Zeiger.
    const k = state.kam;
    const hx = (view.cssW * 0.24) / z, hy = (view.freiH * 0.2) / z;
    let cx = k.x, cy = k.y;
    if (p.x < cx - hx) cx = p.x + hx; else if (p.x > cx + hx) cx = p.x - hx;
    if (p.y < cy - hy) cy = p.y + hy; else if (p.y > cy + hy) cy = p.y - hy;
    return { x: cx, y: cy, z };
  }

  function kameraTakt(dt, sofort = false) {
    const ziel = kameraZiel();
    const k = state.kam;
    if (sofort || ziel.hart) { k.x = ziel.x; k.y = ziel.y; k.z = ziel.z; return; }
    if (state.endet) return;
    const a = 1 - Math.exp(-dt * 7);
    k.x += (ziel.x - k.x) * a;
    k.y += (ziel.y - k.y) * a;
    k.z *= Math.pow(ziel.z / k.z, 1 - Math.exp(-dt * 3.2));
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist die Uhr abgelaufen, läuft die Zeit weiter, und die Aufzeichnung
    // hält den letzten Ort fest: So sieht man das Ende beim Zuschauen so
    // lange wie damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | 2 });
    }
    nebenbei(dt);
    kameraTakt(dt);
    piepsTakt();
    knopfZeigen();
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
  // Die Leinwand
  // ---------------------------------------------------------------------------
  // Oben das Gerät (unter der Leiste der Seite), unten rechts der Knopf. Der
  // Retter steht in der Mitte dazwischen. zBasis: so viele CSS-Pixel je
  // Meter, solange er sucht (gut 24 m über die kurze Seite); zFein: in der
  // Feinsuche (gut 8 m).
  const view = { dpr: 1, cssW: 0, cssH: 0, pw: 0, ph: 0, frei: 0, freiH: 0, freiMitte: 0, mitteY: 0, zBasis: 16, zFein: 40, hudY: 0, hudH: 74, unten: 96 };

  function buildPlatz() {
    const platz = shell.el("div", "lp-platz");
    feld = shell.el("div", "lp-feld");
    canvas = document.createElement("canvas");
    canvas.className = "lp-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");
    schleier = shell.el("div", "lp-weiss");
    schleier.__o = 0;
    banner = shell.el("div", "lp-banner");
    banner.append(shell.el("div", "lp-banner-titel"), shell.el("div", "lp-banner-wer"), shell.el("div", "lp-banner-neu"));
    // Der Knopf: drücken sticht die Sonde, halten gräbt.
    knopf = document.createElement("button");
    knopf.type = "button";
    knopf.className = "lp-knopf";
    knopf.innerHTML = `<svg class="lp-knopf-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/></svg>`
      + `<svg class="lp-knopf-bild" viewBox="0 0 48 48" aria-hidden="true"><path class="lp-sonde" d="M24 4v34M18 38h12M24 38l0 6"/><path class="lp-schaufel" d="M24 4v20M18 4h12M16 24h16l-2 12a6 6 0 0 1-12 0z"/></svg>`
      + `<span class="lp-knopf-text">Sondieren</span>`;
    knopf.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      try { knopf.setPointerCapture(event.pointerId); } catch { /* egal */ }
      drueckeKnopf();
    });
    const los = () => lasseKnopf();
    knopf.addEventListener("pointerup", los);
    knopf.addEventListener("pointercancel", los);
    knopf.addEventListener("lostpointercapture", los);
    knopf.addEventListener("contextmenu", (event) => event.preventDefault());
    platz.append(feld, schleier, banner, knopf);
    return platz;
  }

  // Was der Knopf gerade tut: Sondieren, Graben (mit dem Fortschritt im
  // Ring) – und ob er gedrückt ist.
  const knopfStand = { art: "", an: null, k: -1, fein: null };
  function knopfZeigen() {
    if (!knopf) return;
    const S = state.S;
    const graben = Boolean(S?.fund) || Boolean(state.graben && !state.endet);
    const art = graben ? "graben" : "sonde";
    if (art !== knopfStand.art) {
      knopfStand.art = art;
      knopf.classList.toggle("ist-graben", graben);
      knopf.querySelector(".lp-knopf-text").textContent = graben ? "Halten: graben" : "Sondieren";
      knopf.setAttribute("aria-label", graben ? "Graben – halten" : "Sondieren");
    }
    const an = state.halten && !state.endet;
    if (an !== knopfStand.an) { knopfStand.an = an; knopf.classList.toggle("ist-an", an); }
    const k = graben && S?.fund ? Math.round((S.fund.ms / S.fund.noetig) * 50) / 50 : 0;
    if (k !== knopfStand.k) { knopfStand.k = k; knopf.style.setProperty("--lp-k", String(k)); }
    const fein = Boolean(S && S.phase === "suche" && S.geraet.fein && !S.fund && !state.endet);
    if (fein !== knopfStand.fein) { knopfStand.fein = fein; knopf.classList.toggle("ist-fein", fein); }
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.min(cssH * 0.25, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    view.hudH = cssW < 520 ? 70 : 78;
    view.hudY = frei + 8;
    view.unten = Math.min(118, Math.max(84, cssW * 0.22));
    const oben = view.hudY + view.hudH + 8;
    view.freiH = Math.max(60, cssH - oben - 18);
    view.freiMitte = oben + view.freiH / 2;
    // Der Retter steht etwas über der Mitte des freien Bildes (unten liegt
    // der Knopf und meist der Daumen).
    view.mitteY = oben + (cssH - oben - view.unten * 0.55) * 0.5;
    const kurz = Math.max(120, Math.min(cssW, cssH - oben));
    view.zBasis = kurz / 24;
    view.zFein = kurz / 8.5;
    host.style.setProperty("--lp-oben", `${Math.round(view.hudY + view.hudH + 14)}px`);
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    bilder.clear();
    geraetBilder.clear();
  }

  // ---------------------------------------------------------------------------
  // Vorgemaltes. Der Boden kommt in Kacheln (512 Bildpunkte), je nach
  // Massstab in einer von vier Stufen – gemalt, wenn sie zum ersten Mal ins
  // Bild kommen, höchstens zwei je Bild (sonst eine gröbere, vergrössert).
  // Bäume, Felsen und Schatten als kleine Bilder je Massstab.
  // ---------------------------------------------------------------------------
  function zufallVon(saat) {
    let a = saat >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Ein fester Zufall je Zelle der Welt – so passen die Kacheln aneinander.
  const hz = (i, j, k = 0) => kern.rauschen(i * 92821 + k * 7 + 13, j * 68917 + k * 31 + (state.S?.L.saat & 0xffff));

  const KACHEL = 512;
  const STUFEN = [8, 16, 32, 64];      // Bildpunkte je Meter
  const vorbereitet = new Map();       // die Kacheln des Bodens
  let gemalt = 0;                      // wie viele in diesem Bild
  const bilder = new Map();
  function bild(key, w, h, malen) {
    let b = bilder.get(key);
    if (b) return b;
    if (bilder.size > 90) bilder.clear();
    b = document.createElement("canvas");
    b.width = Math.max(1, Math.ceil(w));
    b.height = Math.max(1, Math.ceil(h));
    malen(b.getContext("2d"), b.width, b.height);
    bilder.set(key, b);
    return b;
  }

  // Die Farben des Winters: Schnee im Licht, im Schatten blau.
  const F = { schnee: "#eef3f9", bahn: "#e3eaf2", kegel: "#dfe7f0" };

  // Der Umriss der Lawine: links und rechts je eine Linie von der
  // Bruchkante die Sturzbahn hinab und um den Kegel herum. Unter y = 0 sind
  // es die Ränder des Kerns (xl, xr) – dort bremst der Kegel –, darüber
  // eine Rinne, die sich leicht windet und in den Kegel öffnet.
  function umriss(L) {
    if (L.__umriss) return L.__umriss;
    const rz = zufallVon(L.saat ^ 0x2545f491);
    const p1 = rz() * TAU, p2 = rz() * TAU, p3 = rz() * TAU, p4 = rz() * TAU;
    const mae = 1 + rz() * 2;
    const li = [], re = [];
    const n = Math.ceil(L.bahn);
    for (let k = 0; k < n; k += 1) {
      const y = -L.bahn + k;
      const t = k / n;
      const w = L.bahnB * (1.06 - 0.16 * Math.sin(t * Math.PI));
      const mitte = Math.sin(y * 0.09 + p1) * mae * (1 - t);
      let l = mitte - w + Math.sin(y * 0.31 + p2) * 0.5 + Math.sin(y * 0.73 + p3) * 0.2;
      let r = mitte + w + Math.sin(y * 0.29 + p4) * 0.5 + Math.sin(y * 0.67 + p1) * 0.2;
      // Unten genau in die Ränder des Kegels.
      const e = t * t * t * t;
      l += (L.xl[0] - (-L.bahnB * 1.06 + Math.sin(p2) * 0.5 + Math.sin(p3) * 0.2)) * e;
      r += (L.xr[0] - (L.bahnB * 1.06 + Math.sin(p4) * 0.5 + Math.sin(p1) * 0.2)) * e;
      li.push([l, y]); re.push([r, y]);
    }
    for (let i = 0; i < L.xl.length; i += 1) {
      const y = Math.min(L.lang, i * 2);
      li.push([L.xl[i], y]); re.push([L.xr[i], y]);
    }
    L.__umriss = { li, re };
    return L.__umriss;
  }

  // Ein Linienzug, weich durch die Mitten seiner Punkte.
  function weich(q, pk, start = true) {
    if (start) q.moveTo(pk[0][0], pk[0][1]); else q.lineTo(pk[0][0], pk[0][1]);
    for (let i = 1; i < pk.length - 1; i += 1) {
      q.quadraticCurveTo(pk[i][0], pk[i][1], (pk[i][0] + pk[i + 1][0]) / 2, (pk[i][1] + pk[i + 1][1]) / 2);
    }
    q.lineTo(pk[pk.length - 1][0], pk[pk.length - 1][1]);
  }
  function lawinenPfad(q, L, dx = 0, dy = 0) {
    const { li, re } = umriss(L);
    const v = (pk) => (dx || dy ? pk.map(([x, y]) => [x + dx, y + dy]) : pk);
    q.beginPath();
    weich(q, v(li));
    weich(q, v(re).slice().reverse(), false);
    q.closePath();
  }

  // Der Boden einer Kachel: Pulver mit Wellen, alte Skispuren, die
  // Sturzbahn unter dem Anriss und der Kegel mit seinen Brocken und Schollen.
  function kachelMalen(q, B, ix, iy) {
    const L = state.S.L;
    const T = KACHEL / B;
    const x0 = ix * T, y0 = iy * T, x1 = x0 + T, y1 = y0 + T;
    q.setTransform(B, 0, 0, B, -x0 * B, -y0 * B);
    q.fillStyle = F.schnee;
    q.fillRect(x0, y0, T, T);
    // Weiche Wellen im Hang: grosse, kaum sichtbare Flecken in Licht und Schatten.
    const zw = 9;
    for (let i = Math.floor(x0 / zw) - 1; i <= Math.floor(x1 / zw) + 1; i += 1) {
      for (let j = Math.floor(y0 / zw) - 1; j <= Math.floor(y1 / zw) + 1; j += 1) {
        const cx = (i + hz(i, j, 1)) * zw, cy = (j + hz(i, j, 2)) * zw, r = 4 + hz(i, j, 3) * 6;
        const hell = hz(i, j, 4) < 0.5;
        const gr = q.createRadialGradient(cx, cy, 0, cx, cy, r);
        gr.addColorStop(0, hell ? "rgba(255,255,255,0.6)" : "rgba(120,146,190,0.08)");
        gr.addColorStop(1, hell ? "rgba(255,255,255,0)" : "rgba(120,146,190,0)");
        q.fillStyle = gr;
        q.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      }
    }
    // Windgangeln im Pulver: kurze Bögen, Licht oben, Schatten unten.
    if (B >= 16) {
      const zg = 2.2;
      q.lineCap = "round";
      for (let i = Math.floor(x0 / zg) - 1; i <= Math.floor(x1 / zg) + 1; i += 1) {
        for (let j = Math.floor(y0 / zg) - 1; j <= Math.floor(y1 / zg) + 1; j += 1) {
          if (hz(i, j, 5) < 0.5) continue;
          const cx = (i + hz(i, j, 6)) * zg, cy = (j + hz(i, j, 7)) * zg, l = 0.4 + hz(i, j, 8) * 0.9;
          q.lineWidth = 0.06;
          q.strokeStyle = "rgba(118,142,184,0.16)";
          q.beginPath(); q.moveTo(cx - l, cy + 0.04); q.quadraticCurveTo(cx, cy - 0.2, cx + l, cy + 0.06); q.stroke();
          q.strokeStyle = "rgba(255,255,255,0.9)";
          q.beginPath(); q.moveTo(cx - l * 0.9, cy - 0.05); q.quadraticCurveTo(cx, cy - 0.28, cx + l * 0.9, cy - 0.03); q.stroke();
        }
      }
    }
    skispuren(q, L, B);
    const { li, re } = umriss(L);
    const ya = -L.bahn - 4, yb = L.lang + 3;
    if (y1 < ya || y0 > yb) return;
    // Die Lawine liegt höher als der Hang daneben: Ihr Schatten fällt nach
    // rechts unten, links oben ein heller Wulst.
    q.fillStyle = "rgba(78,108,160,0.16)";
    lawinenPfad(q, L, 0.8, 1.0); q.fill();
    q.fillStyle = "rgba(78,108,160,0.1)";
    lawinenPfad(q, L, 1.8, 2.0); q.fill();
    q.fillStyle = F.kegel;
    lawinenPfad(q, L); q.fill();
    q.save();
    lawinenPfad(q, L); q.clip();
    // In der Sturzbahn ist die alte Schneedecke blank gefegt: heller, glatt.
    const gb = q.createLinearGradient(0, -L.bahn, 0, 6);
    gb.addColorStop(0, "rgba(246,249,253,0.85)");
    gb.addColorStop(0.8, "rgba(240,245,251,0.5)");
    gb.addColorStop(1, "rgba(240,245,251,0)");
    q.fillStyle = gb;
    q.fillRect(x0, Math.max(y0, -L.bahn - 2), T, Math.min(y1, 6) - Math.max(y0, -L.bahn - 2));
    // Fliessrinnen: lange, weiche Furchen von oben bis in den Kegel.
    q.lineCap = "round";
    for (let k = 0; k < 22; k += 1) {
      const u = (k + hz(k, 1, 30)) / 22;
      const ph = hz(k, 2, 30) * TAU;
      q.lineWidth = 0.1 + hz(k, 3, 30) * 0.22;
      q.strokeStyle = `rgba(104,132,178,${0.05 + hz(k, 4, 30) * 0.07})`;
      q.beginPath();
      let erst = true;
      const yA = -L.bahn + 1 + hz(k, 5, 30) * L.bahn * 0.5, yB = L.lang * (0.55 + hz(k, 6, 30) * 0.45);
      for (let y = yA; y <= yB; y += 1.5) {
        const i = Math.min(li.length - 1, y < 0 ? Math.round(y + L.bahn) : Math.ceil(L.bahn) + Math.round(y / 2));
        const a = li[Math.max(0, i)][0], b = re[Math.max(0, i)][0];
        const x = a + (b - a) * (0.06 + u * 0.88) + Math.sin(y * 0.12 + ph) * 0.5;
        if (erst) { q.moveTo(x, y); erst = false; } else q.lineTo(x, y);
      }
      q.stroke();
    }
    // Die Brocken: kleine Knollen und Blöcke, im Kegel dicht, gegen den Fuss
    // und die Ränder hin grösser; oben in der Bahn nur vereinzelt.
    const zk = B >= 64 ? 0.42 : B >= 32 ? 0.6 : B >= 16 ? 1 : 1.8;
    for (let i = Math.floor(x0 / zk) - 1; i <= Math.floor(x1 / zk) + 1; i += 1) {
      for (let j = Math.floor(Math.max(y0, ya) / zk) - 1; j <= Math.floor(Math.min(y1, yb) / zk) + 1; j += 1) {
        const y = (j + hz(i, j, 17)) * zk;
        if (y > L.lang) continue;
        const x = (i + hz(i, j, 16)) * zk;
        let a, b;
        if (y >= 0) [a, b] = kern.rand(L, y);
        else { const k = Math.max(0, Math.min(li.length - 1, Math.round(y + L.bahn))); a = li[k][0]; b = re[k][0]; }
        if (x < a - 0.2 || x > b + 0.2) continue;
        const t = y < 0 ? 0 : y / L.lang;
        const rand = Math.min(x - a, b - x) / Math.max(1, (b - a) / 2);
        const dicht = y < 0 ? 0.06 + 0.25 * ((y + L.bahn) / L.bahn) ** 3 : 0.42 + t * 0.4 + (rand < 0.18 ? 0.3 : 0);
        if (hz(i, j, 18) > dicht) continue;
        const gross = hz(i, j, 20);
        const s = (0.05 + hz(i, j, 19) * 0.11 + t * 0.07 + (rand < 0.18 ? 0.05 : 0) + (gross < 0.06 ? 0.18 + t * 0.15 : 0)) * Math.max(1, zk / 0.6);
        brocken(q, x, y, s, B, i * 7919 + j * 104729 + (state.S?.L.saat & 0xfff));
      }
    }
    q.restore();
    // Die Ränder: links (gegen das Licht) ein heller Wulst, rechts unten
    // der Schatten der Kante.
    q.lineCap = "round";
    q.lineJoin = "round";
    q.lineWidth = 0.35;
    q.strokeStyle = "rgba(255,255,255,0.9)";
    q.beginPath(); weich(q, li.map(([x, y]) => [x - 0.1, y - 0.1])); q.stroke();
    q.beginPath(); weich(q, re.slice(0, Math.ceil(L.bahn)).map(([x, y]) => [x - 0.12, y])); q.stroke();
    q.lineWidth = 0.22;
    q.strokeStyle = "rgba(92,120,166,0.22)";
    q.beginPath(); weich(q, re.slice(Math.ceil(L.bahn)).map(([x, y]) => [x + 0.15, y + 0.1])); q.stroke();
    q.beginPath(); weich(q, li.slice(0, Math.ceil(L.bahn)).map(([x, y]) => [x + 0.25, y])); q.stroke();
    // Der Anriss: die Bruchkante der Schneebrettlawine, quer über dem Hang.
    if (y0 < -L.bahn + 4 && y1 > -L.bahn - 4) anrissMalen(q, L, B);
    // Die Schollen: grosse Blöcke, über die man nur mühsam kommt.
    for (const sc of L.schollen) {
      if (sc.x + sc.r + 3 < x0 || sc.x - sc.r - 3 > x1 || sc.y + sc.r + 3 < y0 || sc.y - sc.r - 3 > y1) continue;
      schollenMalen(q, sc, B);
    }
  }

  // Ein Brocken Lawinenschnee: kantig-rund, oben links im Licht, unten
  // rechts ein blauer Schatten.
  function brocken(q, x, y, s, B, saat) {
    if (s * B < 3) {
      q.fillStyle = "rgba(86,116,166,0.25)";
      q.fillRect(x + s * 0.25, y + s * 0.35, s * 1.5, s * 1.2);
      q.fillStyle = "#f7fafd";
      q.fillRect(x - s * 0.6, y - s * 0.6, s * 1.3, s * 1.1);
      return;
    }
    const rz = zufallVon(saat);
    const n = 5 + Math.floor(rz() * 3);
    const dreh = rz() * TAU;
    const pk = [];
    for (let i = 0; i < n; i += 1) {
      const w = dreh + (i / n) * TAU;
      const r = s * (0.72 + rz() * 0.45);
      pk.push([Math.cos(w) * r, Math.sin(w) * r * 0.82]);
    }
    const pfad = (dx, dy, k) => {
      q.beginPath();
      for (let i = 0; i < n; i += 1) {
        const px = x + pk[i][0] * k + dx, py = y + pk[i][1] * k + dy;
        if (i === 0) q.moveTo(px, py); else q.lineTo(px, py);
      }
      q.closePath();
    };
    q.fillStyle = "rgba(76,106,158,0.32)";
    pfad(s * 0.45, s * 0.55, 1.05); q.fill();
    q.fillStyle = "#c9d6e6";
    pfad(s * 0.08, s * 0.12, 1); q.fill();
    q.fillStyle = "#f4f7fb";
    pfad(-s * 0.08, -s * 0.12, 0.86); q.fill();
    if (s * B > 7) {
      q.fillStyle = "#ffffff";
      pfad(-s * 0.28, -s * 0.32, 0.42); q.fill();
    }
  }

  // Eine Scholle: ein kantiger Block, oben im Licht, die Seiten im Schatten.
  function schollenMalen(q, sc, B) {
    const rz = zufallVon(sc.v * 7919 + Math.round(sc.x * 10) * 31 + Math.round(sc.y * 10));
    const n = 6 + Math.floor(rz() * 3);
    const pk = [];
    for (let i = 0; i < n; i += 1) {
      const w = (i / n) * TAU + rz() * 0.5;
      const r = sc.r * (0.72 + rz() * 0.32);
      pk.push([sc.x + Math.cos(w) * r, sc.y + Math.sin(w) * r * 0.85]);
    }
    const hoch = 0.35 + sc.r * 0.22;
    const pfad = (dx, dy) => {
      q.beginPath();
      pk.forEach(([x, y], i) => (i ? q.lineTo(x + dx, y + dy) : q.moveTo(x + dx, y + dy)));
      q.closePath();
    };
    // Der lange Schatten nach rechts unten.
    q.fillStyle = "rgba(70,100,154,0.3)";
    pfad(hoch * 1.3, hoch * 1.1); q.fill();
    // Die Seiten (nach unten verschoben), dann die Fläche oben.
    q.fillStyle = "#a9bbd2";
    pfad(0, 0); q.fill();
    q.fillStyle = "#c3d1e2";
    pfad(-hoch * 0.25, -hoch * 0.55); q.fill();
    q.fillStyle = "#edf2f8";
    pfad(-hoch * 0.35, -hoch * 0.9); q.fill();
    if (B >= 16) {
      q.lineWidth = Math.max(0.04, 1.2 / B);
      q.strokeStyle = "rgba(255,255,255,0.95)";
      q.beginPath();
      const [ax, ay] = pk[Math.floor(n * 0.5)], [bx, by] = pk[Math.floor(n * 0.75)];
      q.moveTo(ax - hoch * 0.35, ay - hoch * 0.9); q.lineTo(bx - hoch * 0.35, by - hoch * 0.9); q.stroke();
      // Risse und Körner in der Fläche.
      q.strokeStyle = "rgba(120,146,190,0.35)";
      q.lineWidth = Math.max(0.03, 0.8 / B);
      q.beginPath();
      q.moveTo(sc.x - sc.r * 0.4 - hoch * 0.35, sc.y - hoch * 0.9 + sc.r * 0.1);
      q.lineTo(sc.x + sc.r * 0.1 - hoch * 0.35, sc.y - hoch * 0.9 - sc.r * 0.15);
      q.lineTo(sc.x + sc.r * 0.35 - hoch * 0.35, sc.y - hoch * 0.9 + sc.r * 0.2);
      q.stroke();
    }
  }

  function anrissMalen(q, L, B) {
    const { li, re } = umriss(L);
    const xa = li[0][0] - 4, xb = re[0][0] + 4, w = (xb - xa) / 2, xm = (xa + xb) / 2;
    const pk = [];
    for (let x = xa, i = 0; x <= xb + 0.01; x += 0.9, i += 1) {
      const u = (x - xm) / w;
      pk.push([x, -L.bahn - 1.2 + u * u * 1.6 + (hz(i, 7, 22) - 0.5) * 0.5]);
    }
    const linie = (dy) => { q.beginPath(); pk.forEach(([x, yy], i) => (i ? q.lineTo(x, yy + dy) : q.moveTo(x, yy + dy))); };
    // Die Bruchfläche: eine Wand von gut einem Meter, nach unten blau.
    q.fillStyle = "#b5c5db";
    linie(0);
    for (let i = pk.length - 1; i >= 0; i -= 1) q.lineTo(pk[i][0], pk[i][1] + 1.2 + hz(i, 8, 22) * 0.3);
    q.closePath(); q.fill();
    q.fillStyle = "#d3deeb";
    linie(0);
    for (let i = pk.length - 1; i >= 0; i -= 1) q.lineTo(pk[i][0], pk[i][1] + 0.5);
    q.closePath(); q.fill();
    if (B >= 16) {
      q.lineWidth = Math.max(0.03, 0.9 / B);
      q.strokeStyle = "rgba(96,122,168,0.35)";
      for (const t of [0.65, 0.92]) { linie(t); q.stroke(); }
    }
    q.lineWidth = 0.14;
    q.strokeStyle = "#5f789e";
    linie(0); q.stroke();
    q.lineWidth = 0.22;
    q.strokeStyle = "rgba(255,255,255,0.95)";
    linie(-0.16); q.stroke();
    // Abgebrochene Brocken unter der Kante.
    for (let i = 0; i < pk.length; i += 1) {
      if (hz(i, 9, 22) < 0.45) continue;
      brocken(q, pk[i][0] + hz(i, 10, 22) - 0.5, pk[i][1] + 1.7 + hz(i, 11, 22) * 3, 0.18 + hz(i, 12, 22) * 0.3, B, i * 31 + 7);
    }
  }

  // Zwei, drei alte Spuren von oben, in Bögen – sie enden am Anriss.
  function skispuren(q, L, B) {
    const rz = zufallVon(L.saat ^ 0x5bd1e995);
    const zahl = 2 + Math.floor(rz() * 2);
    q.lineCap = "round";
    for (let k = 0; k < zahl; k += 1) {
      let x = (rz() * 2 - 1) * (L.bahnB + 14);
      const amp = 3 + rz() * 5, wl = 9 + rz() * 6, ph = rz() * TAU;
      const yEnde = L.box.y1 + 4;
      const pfad = (dx) => {
        q.beginPath();
        for (let y = L.box.y0 - 4, i = 0; y <= yEnde; y += 0.8, i += 1) {
          const xx = x + Math.sin(y / wl * TAU + ph) * amp + dx;
          if (i === 0) q.moveTo(xx, y); else q.lineTo(xx, y);
        }
      };
      q.lineWidth = 0.12;
      q.strokeStyle = "rgba(96,124,170,0.22)";
      pfad(-0.11); q.stroke();
      pfad(0.11); q.stroke();
      if (B >= 16) {
        q.lineWidth = 0.05;
        q.strokeStyle = "rgba(255,255,255,0.8)";
        pfad(-0.2); q.stroke();
        pfad(0.02); q.stroke();
      }
      x += 0;
    }
  }

  // Der Wald weiter draussen: nur fürs Bild (dorthin kommt der Retter nie).
  function waldVon(L) {
    const rz = zufallVon(L.saat ^ 0x68e31da4);
    const wald = [];
    for (const seite of [-1, 1]) {
      for (let y = L.box.y0 - 40; y < L.box.y1 + 40;) {
        const [a, b] = kern.rand(L, Math.max(-1, Math.min(L.lang, y)));
        const rk = seite < 0 ? Math.min(a, -L.bahnB * 1.6) : Math.max(b, L.bahnB * 1.6);
        const n = 2 + Math.floor(rz() * 3);
        for (let k = 0; k < n; k += 1) {
          wald.push({ x: Math.round((rk + seite * (27 + rz() * 30)) * 10) / 10, y: Math.round((y + (rz() - 0.5) * 4) * 10) / 10, r: Math.round((1.4 + rz() * 1.7) * 10) / 10, v: Math.floor(rz() * 3), baum: true });
        }
        y += 3 + rz() * 4;
      }
    }
    return wald;
  }

  // Eine Kachel des Bodens – aus dem Vorrat, oder neu gemalt (höchstens zwei
  // je Bild; sonst null).
  function kachel(B, ix, iy, muss = false) {
    const key = `${B}:${ix}:${iy}`;
    let k = vorbereitet.get(key);
    if (k) { vorbereitet.delete(key); vorbereitet.set(key, k); return k; }
    if (!muss && gemalt >= 2) return null;
    gemalt += 1;
    if (vorbereitet.size >= 44) {
      const alt = vorbereitet.keys().next().value;
      k = vorbereitet.get(alt);
      vorbereitet.delete(alt);
    } else {
      k = document.createElement("canvas");
      k.width = KACHEL;
      k.height = KACHEL;
    }
    const q = k.getContext("2d");
    q.setTransform(1, 0, 0, 1, 0, 0);
    kachelMalen(q, B, ix, iy);
    vorbereitet.set(key, k);
    return k;
  }

  // ---------------------------------------------------------------------------
  // Kleine Bilder: Bäume, Felsen, der Hubschrauber, das Gerät
  // ---------------------------------------------------------------------------
  // Der Massstab einer Figur, gerundet auf Drittel-Oktaven: P Bildpunkte je Meter.
  const stufe = (P) => Math.pow(2, Math.round(Math.log2(Math.max(2, P)) * 3) / 3);

  // Eine Fichte von oben, leicht schräg: Ringe von Zweigen, darauf Schnee.
  function baumBild(v, P) {
    const R = 1;                       // gemalt für r = 1 m, P Bildpunkte je Meter
    const w = (R * 2 + 0.6) * P, h = (R * 2 + 1.2) * P;
    return bild(`baum${v}:${P}`, w, h, (q) => {
      const rz = zufallVon(v * 977 + 5);
      q.translate(w / 2, h / 2 + 0.3 * P);
      q.scale(P, P);
      const gruen = [["#1f3a2b", "#2c5139", "#3c6a48"], ["#213827", "#2f4d33", "#466b45"], ["#1c3330", "#2a4a44", "#3a6258"]][v % 3];
      for (let t = 0; t < 4; t += 1) {
        const r = R * (1 - t * 0.21);
        const oy = -t * 0.24;
        const n = 9 + t;
        q.fillStyle = gruen[Math.min(2, t)];
        q.beginPath();
        for (let i = 0; i < n * 2; i += 1) {
          const a = (i / (n * 2)) * TAU + t * 0.4;
          const rr = i % 2 ? r * (0.55 + rz() * 0.1) : r * (0.92 + rz() * 0.1);
          const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.86 + oy;
          if (i === 0) q.moveTo(x, y); else q.lineTo(x, y);
        }
        q.closePath(); q.fill();
        // Schnee auf den Zweigen, oben links im Licht.
        q.fillStyle = t === 3 ? "#f7fafd" : "rgba(244,248,252,0.92)";
        for (let i = 0; i < n; i += 1) {
          const a = (i / n) * TAU + t * 0.4 + 0.2;
          const lichtSeite = Math.cos(a + 2.4);
          if (lichtSeite < -0.2 && t < 3) continue;
          const rr = r * (0.55 + rz() * 0.3);
          q.beginPath();
          q.ellipse(Math.cos(a) * rr, Math.sin(a) * rr * 0.86 + oy, r * 0.17, r * 0.09, a, 0, TAU);
          q.fill();
        }
      }
      q.fillStyle = "#fbfdff";
      q.beginPath(); q.arc(-0.05, -0.8, 0.09, 0, TAU); q.fill();
    });
  }

  // Der lange, weiche Schatten eines Baums nach rechts unten.
  function baumSchattenBild(P) {
    const w = 4.4 * P, h = 3.2 * P;
    return bild(`bs:${P}`, w, h, (q) => {
      q.translate(w * 0.32, h * 0.36);
      q.scale(P, P);
      q.rotate(0.62);
      q.fillStyle = "rgba(64,92,146,0.26)";
      q.beginPath(); q.ellipse(1.1, 0, 1.9, 0.82, 0, 0, TAU); q.fill();
      q.fillStyle = "rgba(64,92,146,0.14)";
      q.beginPath(); q.ellipse(1.5, 0, 2.3, 1.05, 0, 0, TAU); q.fill();
    });
  }

  function felsBild(v, P) {
    const w = 2.8 * P, h = 2.6 * P;
    return bild(`fels${v}:${P}`, w, h, (q) => {
      const rz = zufallVon(v * 313 + 11);
      q.translate(w * 0.42, h * 0.45);
      q.scale(P, P);
      const pk = [];
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * TAU + rz() * 0.4;
        pk.push([Math.cos(a) * (0.8 + rz() * 0.25), Math.sin(a) * (0.7 + rz() * 0.2)]);
      }
      const pfad = (dx, dy, s = 1) => { q.beginPath(); pk.forEach(([x, y], i) => (i ? q.lineTo(x * s + dx, y * s + dy) : q.moveTo(x * s + dx, y * s + dy))); q.closePath(); };
      q.fillStyle = "rgba(64,92,146,0.3)";
      pfad(0.45, 0.4, 1.05); q.fill();
      q.fillStyle = "#5c6068";
      pfad(0, 0); q.fill();
      q.fillStyle = "#7b8089";
      pfad(-0.08, -0.14, 0.86); q.fill();
      q.fillStyle = "#f4f8fc";
      q.beginPath();
      q.moveTo(pk[4][0] * 0.9, pk[4][1] * 0.7 - 0.1);
      for (let i = 5; i <= 8; i += 1) { const [x, y] = pk[i % 8]; q.lineTo(x * 0.85 - 0.05, y * 0.8 - 0.15); }
      q.quadraticCurveTo(0, -0.05, pk[4][0] * 0.9, pk[4][1] * 0.7 - 0.1);
      q.fill();
    });
  }

  // Ein Schein (für das Handy, die Funken): weiss in der Mitte, aussen nichts.
  function scheinBild(farbe) {
    return bild(`schein${farbe}`, 64, 64, (q) => {
      const gr = q.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, farbe);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      q.fillStyle = gr;
      q.fillRect(0, 0, 64, 64);
    });
  }

  // Der Schatten des Hubschraubers: Rumpf, Heck und die Scheibe des Rotors.
  function heliBild(P) {
    const w = 15 * P, h = 15 * P;
    return bild(`heli:${P}`, w, h, (q) => {
      q.translate(w / 2, h / 2);
      q.scale(P, P);
      q.fillStyle = "rgba(40,60,104,0.5)";
      q.beginPath(); q.ellipse(0, 0, 2.2, 1.1, 0, 0, TAU); q.fill();
      q.fillRect(-6.4, -0.22, 4.6, 0.44);
      q.fillRect(-6.6, -0.9, 0.35, 1.8);
      q.globalAlpha = 0.35;
      q.beginPath(); q.arc(0, 0, 5.4, 0, TAU); q.fill();
    });
  }

  // Das Gerät oben im Bild: das Gehäuse einmal gemalt, je Grösse.
  const geraetBilder = new Map();
  // Die Zahl, wie das Gerät sie zeigt: ab 10 m ganze Meter, darunter mit
  // einer Stelle nach dem Komma (auch «4,0»).
  const zahlText = (d) => (d >= 10 ? String(d) : d.toFixed(1).replace(".", ","));

  function gehaeuseBild(w, h) {
    const key = `${w}x${h}`;
    let b = geraetBilder.get(key);
    if (b) return b;
    const dpr = view.dpr;
    b = document.createElement("canvas");
    b.width = Math.ceil((w + 16) * dpr);
    b.height = Math.ceil((h + 16) * dpr);
    const q = b.getContext("2d");
    q.scale(dpr, dpr);
    q.translate(8, 6);
    const rr = (x, y, ww, hh, r) => { q.beginPath(); q.roundRect ? q.roundRect(x, y, ww, hh, r) : q.rect(x, y, ww, hh); };
    q.fillStyle = "rgba(20,30,52,0.35)";
    rr(2, 4, w, h, 16); q.fill();
    const gr = q.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#ffab45");
    gr.addColorStop(1, "#e2700f");
    q.fillStyle = gr;
    rr(0, 0, w, h, 16); q.fill();
    q.strokeStyle = "rgba(255,236,200,0.7)";
    q.lineWidth = 1.2;
    rr(1, 1, w - 2, h - 2, 15); q.stroke();
    // Das Fenster.
    q.fillStyle = "#18202c";
    rr(8, 7, w - 16, h - 14, 10); q.fill();
    const gl = q.createLinearGradient(0, 7, 0, h * 0.55);
    gl.addColorStop(0, "rgba(255,255,255,0.09)");
    gl.addColorStop(1, "rgba(255,255,255,0)");
    q.fillStyle = gl;
    rr(8, 7, w - 16, h * 0.5, 10); q.fill();
    geraetBilder.set(key, b);
    return b;
  }

  // Welt → Bildpunkte der Leinwand (Gerätepixel).
  let ZK = 1, OX = 0, OY = 0;
  const X = (x) => OX + x * ZK;
  const Y = (y) => OY + y * ZK;
  let malStart = 0;

  function bodenZeichnen() {
    const need = ZK * 0.8;
    const B = STUFEN.find((b) => b >= need) || STUFEN[STUFEN.length - 1];
    const T = KACHEL / B;
    const wx0 = -OX / ZK, wx1 = (view.pw - OX) / ZK, wy0 = -OY / ZK, wy1 = (view.ph - OY) / ZK;
    for (let iy = Math.floor(wy0 / T); iy <= Math.floor(wy1 / T); iy += 1) {
      for (let ix = Math.floor(wx0 / T); ix <= Math.floor(wx1 / T); ix += 1) {
        const x0 = Math.round(X(ix * T)), x1 = Math.round(X((ix + 1) * T));
        const y0 = Math.round(Y(iy * T)), y1 = Math.round(Y((iy + 1) * T));
        const k = kachel(B, ix, iy, false);
        if (k) { g.drawImage(k, x0, y0, x1 - x0, y1 - y0); continue; }
        // Noch nicht gemalt: eine gröbere, vergrössert – oder nur Schnee.
        let ok = false;
        for (let s = STUFEN.indexOf(B) - 1; s >= 0 && !ok; s -= 1) {
          const B2 = STUFEN[s], T2 = KACHEL / B2;
          const jx = Math.floor((ix * T) / T2), jy = Math.floor((iy * T) / T2);
          const k2 = vorbereitet.get(`${B2}:${jx}:${jy}`);
          if (!k2) continue;
          const sx = (ix * T - jx * T2) * B2, sy = (iy * T - jy * T2) * B2;
          g.drawImage(k2, sx, sy, T * B2, T * B2, x0, y0, x1 - x0, y1 - y0);
          ok = true;
        }
        if (!ok) { g.fillStyle = F.schnee; g.fillRect(x0, y0, x1 - x0, y1 - y0); }
      }
    }
  }

  // Seine Spur: Tritte, links und rechts im Wechsel.
  function spurZeichnen() {
    const sp = state.spur;
    if (sp.length < 2) return;
    const wx0 = -OX / ZK - 1, wx1 = (view.pw - OX) / ZK + 1, wy0 = -OY / ZK - 1, wy1 = (view.ph - OY) / ZK + 1;
    if (ZK < 14) {
      g.strokeStyle = "rgba(84,110,156,0.3)";
      g.lineWidth = Math.max(1, 0.35 * ZK);
      g.lineJoin = "round";
      g.beginPath();
      sp.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y))));
      g.stroke();
      return;
    }
    g.fillStyle = "rgba(78,104,152,0.3)";
    const r = Math.max(1, 0.075 * ZK), l = Math.max(1.4, 0.13 * ZK);
    g.beginPath();
    for (let i = 1; i < sp.length; i += 1) {
      const p = sp[i];
      if (p.x < wx0 || p.x > wx1 || p.y < wy0 || p.y > wy1) continue;
      const q = sp[i - 1];
      const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1;
      const s = i % 2 ? 1 : -1;
      const x = X(p.x - (dy / d) * 0.12 * s), y = Y(p.y + (dx / d) * 0.12 * s);
      g.moveTo(x + l, y);
      g.ellipse(x, y, l, r, Math.atan2(dy, dx), 0, TAU);
    }
    g.fill();
  }

  // Die Löcher der Sonde, die nichts trafen.
  function loecherZeichnen() {
    const S = state.S;
    if (!S.loecher.length) return;
    const r = Math.max(1, 0.05 * ZK);
    g.fillStyle = "rgba(70,96,146,0.55)";
    g.beginPath();
    for (const l of S.loecher) { g.moveTo(X(l.x) + r, Y(l.y)); g.arc(X(l.x), Y(l.y), r, 0, TAU); }
    g.fill();
    if (ZK > 20) {
      g.strokeStyle = "rgba(255,255,255,0.85)";
      g.lineWidth = Math.max(1, 0.03 * ZK);
      g.beginPath();
      for (const l of S.loecher) { g.moveTo(X(l.x) + r * 2.2, Y(l.y)); g.arc(X(l.x), Y(l.y), r * 2.2, 0, TAU); }
      g.stroke();
    }
  }

  // Eine Grube: Aushub ringsum, innen blau. k von 0 bis 1.
  function grubeZeichnen(x, y, k, saat) {
    const rp = 0.3 + 0.72 * k;
    const cx = X(x), cy = Y(y);
    const rz = zufallVon(saat);
    // Der Aushub: Klumpen ringsum, vor allem unten (dorthin wirft er).
    const n = 8 + Math.round(k * 10);
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * TAU + rz() * 0.4;
      const rr = rp * (1.25 + rz() * 0.45) + (Math.sin(a) > 0 ? 0.25 * k : 0);
      const s = (0.12 + rz() * 0.16) * (0.6 + k * 0.6) * ZK;
      const px = cx + Math.cos(a) * rr * ZK * 1.1, py = cy + Math.sin(a) * rr * ZK * 0.85;
      g.fillStyle = "rgba(78,108,160,0.3)";
      g.beginPath(); g.ellipse(px + s * 0.4, py + s * 0.45, s, s * 0.8, 0, 0, TAU); g.fill();
      g.fillStyle = "#f6f9fd";
      g.beginPath(); g.ellipse(px, py, s, s * 0.78, 0, 0, TAU); g.fill();
    }
    g.fillStyle = "#8fa6c6";
    g.beginPath(); g.ellipse(cx, cy, rp * 1.1 * ZK, rp * 0.85 * ZK, 0, 0, TAU); g.fill();
    g.fillStyle = "#6c86ad";
    g.beginPath(); g.ellipse(cx + rp * 0.18 * ZK, cy + rp * 0.2 * ZK, rp * 0.78 * ZK, rp * 0.58 * ZK, 0, 0, TAU); g.fill();
    g.strokeStyle = "rgba(255,255,255,0.9)";
    g.lineWidth = Math.max(1, 0.07 * ZK);
    g.beginPath(); g.ellipse(cx, cy, rp * 1.1 * ZK, rp * 0.85 * ZK, 0, Math.PI * 0.85, Math.PI * 1.75); g.stroke();
  }

  // Wer ausgegraben ist, liegt neben der Grube in der goldenen Decke.
  function geretteterZeichnen(o, i, seit) {
    const cx = X(o.x + 1.25), cy = Y(o.y - 0.15);
    const ein = clamp(seit / 0.5, 0, 1);
    const Z = ZK;
    g.save();
    g.translate(cx, cy);
    g.rotate(-0.25 + (i % 2) * 0.4);
    g.globalAlpha = ein;
    g.fillStyle = "rgba(70,100,150,0.3)";
    g.beginPath(); g.ellipse(0.12 * Z, 0.14 * Z, 0.9 * Z, 0.34 * Z, 0, 0, TAU); g.fill();
    g.fillStyle = "#d8a53a";
    g.beginPath(); g.ellipse(0, 0, 0.82 * Z, 0.3 * Z, 0, 0, TAU); g.fill();
    g.fillStyle = "#f3cc63";
    g.beginPath(); g.ellipse(-0.08 * Z, -0.06 * Z, 0.66 * Z, 0.2 * Z, 0, 0, TAU); g.fill();
    g.strokeStyle = "rgba(255,246,206,0.9)";
    g.lineWidth = Math.max(1, 0.035 * Z);
    g.beginPath();
    g.moveTo(-0.5 * Z, -0.1 * Z); g.lineTo(-0.2 * Z, 0.05 * Z); g.lineTo(0.1 * Z, -0.12 * Z); g.lineTo(0.4 * Z, 0.04 * Z);
    g.stroke();
    // Der Kopf mit Mütze.
    g.fillStyle = ["#3f6fb5", "#7a3f8f", "#2f8a6a"][i % 3];
    g.beginPath(); g.arc(0.92 * Z, -0.02 * Z, 0.15 * Z, 0, TAU); g.fill();
    g.fillStyle = "#f1d2b4";
    g.beginPath(); g.arc(0.98 * Z, 0.02 * Z, 0.08 * Z, 0, TAU); g.fill();
    g.restore();
  }

  // Ein Mensch von oben, leicht schräg: Beine am Boden, darüber Rumpf, Arme
  // und Kopf. w: wohin er schaut; lauf: die Phase der Schritte.
  function menschZeichnen(x, y, w, lauf, tempo, fs, farbe) {
    const Z = ZK * fs;
    const cx = X(x), cy = Y(y);
    g.fillStyle = "rgba(60,88,140,0.28)";
    g.beginPath(); g.ellipse(cx + 0.3 * Z, cy + 0.32 * Z, 0.46 * Z, 0.22 * Z, 0.62, 0, TAU); g.fill();
    const c = Math.cos(w), s = Math.sin(w);
    const sw = Math.sin(lauf) * clamp(tempo / 4, 0, 1) * 0.22;
    // Die Beine.
    g.strokeStyle = farbe.hose;
    g.lineCap = "round";
    g.lineWidth = 0.13 * Z;
    for (const [q, v] of [[-0.1, sw], [0.1, -sw]]) {
      const bx = cx + (-s * q) * Z, by = cy + (c * q) * Z;
      g.beginPath(); g.moveTo(bx, by - 0.16 * Z); g.lineTo(bx + c * v * Z, by + s * v * Z); g.stroke();
    }
    // Oben: Rumpf, Rucksack, Arme, Kopf – um die Höhe nach oben gerückt.
    const ux = cx, uy = cy - 0.34 * Z;
    g.save();
    g.translate(ux, uy);
    g.rotate(w);
    if (farbe.rucksack) {
      g.fillStyle = farbe.rucksackDunkel;
      g.beginPath(); g.ellipse(-0.24 * Z, 0, 0.15 * Z, 0.21 * Z, 0, 0, TAU); g.fill();
      g.fillStyle = farbe.rucksack;
      g.beginPath(); g.ellipse(-0.26 * Z, -0.03 * Z, 0.11 * Z, 0.16 * Z, 0, 0, TAU); g.fill();
    }
    g.fillStyle = farbe.jacke;
    g.beginPath(); g.ellipse(0, 0, 0.17 * Z, 0.27 * Z, 0, 0, TAU); g.fill();
    g.fillStyle = farbe.jackeLicht;
    g.beginPath(); g.ellipse(-0.03 * Z, -0.06 * Z, 0.1 * Z, 0.17 * Z, 0, 0, TAU); g.fill();
    // Die Arme nach vorn, zum Gerät (oder zur Sonde, zur Schaufel).
    g.strokeStyle = farbe.jacke;
    g.lineWidth = 0.09 * Z;
    const hx = farbe.hand?.x ?? 0.3, hy = farbe.hand?.y ?? 0;
    g.beginPath(); g.moveTo(0.02 * Z, -0.2 * Z); g.lineTo(hx * Z, (hy - 0.06) * Z); g.stroke();
    g.beginPath(); g.moveTo(0.02 * Z, 0.2 * Z); g.lineTo(hx * Z, (hy + 0.06) * Z); g.stroke();
    if (farbe.geraet) {
      g.fillStyle = farbe.geraet;
      g.fillRect((hx - 0.02) * Z, (hy - 0.07) * Z, 0.14 * Z, 0.14 * Z);
      if (farbe.blink) {
        g.fillStyle = "#fff6c8";
        g.beginPath(); g.arc((hx + 0.05) * Z, hy * Z, 0.035 * Z, 0, TAU); g.fill();
      }
    }
    g.fillStyle = farbe.muetze;
    g.beginPath(); g.arc(0.03 * Z, 0, 0.125 * Z, 0, TAU); g.fill();
    g.fillStyle = "rgba(255,255,255,0.85)";
    g.beginPath(); g.arc(-0.01 * Z, -0.02 * Z, 0.045 * Z, 0, TAU); g.fill();
    g.restore();
  }

  const RETTER = { hose: "#272b35", jacke: "#24406f", jackeLicht: "#3a5e96", rucksack: "#e23b30", rucksackDunkel: "#a8241d", muetze: "#f0b43a", geraet: "#ff8a1e" };
  const HELFER = { hose: "#33363f", jacke: "#e9b82c", jackeLicht: "#f7d65c", muetze: "#c2412f", geraet: "#cfe9ff", hand: { x: 0.26, y: 0 } };

  // Wie gross die Figuren gezeichnet werden: in der Übersicht etwas
  // grösser, als sie wären – sonst sähe man sie am Handy kaum.
  const figurMass = () => clamp(15 / (0.6 * (ZK / view.dpr)), 1, 1.75);

  function retterZeichnen() {
    const S = state.S, f = state.figur;
    const p = figurOrt();
    const fs = figurMass();
    const c = Math.cos(f.w), s = Math.sin(f.w);
    // Bei Sonde und Grube steht er einen Schritt zurück.
    const zx = p.x - c * f.zurueck * 0.55, zy = p.y - s * f.zurueck * 0.55;
    const farbe = { ...RETTER, blink: S.geraet.da && state.zeit - state.piepsZuletzt < 0.08 };
    const sonde = S.sonde || (state.sondeBild && state.zeit - state.sondeBild.t0 < 0.55 ? state.sondeBild : null);
    if (sonde || state.graben) { farbe.hand = { x: 0.42, y: 0 }; farbe.geraet = null; }
    menschZeichnen(zx, zy, f.w, f.lauf, f.tempo, fs, farbe);
    const Z = ZK * fs;
    const hx = X(zx) + c * 0.42 * Z, hy = Y(zy) - 0.34 * Z + s * 0.42 * Z;
    if (sonde && !state.graben) {
      // Die Sonde: von den Händen in den Schnee.
      const k = clamp((state.zeit - sonde.t0) / 0.3, 0, 1);
      const px = X(sonde.x), py = Y(sonde.y);
      g.strokeStyle = "#c9d2dc";
      g.lineWidth = Math.max(1.2, 0.04 * ZK);
      g.beginPath(); g.moveTo(hx, hy - (1 - k) * 0.4 * Z); g.lineTo(px, py); g.stroke();
      g.fillStyle = "rgba(70,96,146,0.6)";
      g.beginPath(); g.arc(px, py, Math.max(1.2, 0.06 * ZK), 0, TAU); g.fill();
    } else if (state.graben) {
      // Die Schaufel: Sie fährt in die Grube und wirft den Schnee hinaus.
      const gb = state.graben;
      const schwung = state.endet ? 0 : Math.sin(state.zeit * 10) * 0.5 + 0.5;
      const bx = X(gb.x) + (schwung - 0.5) * 0.4 * ZK, by = Y(gb.y) - schwung * 0.35 * ZK;
      g.strokeStyle = "#5a4634";
      g.lineWidth = Math.max(1.2, 0.05 * ZK);
      g.beginPath(); g.moveTo(hx, hy); g.lineTo(bx, by); g.stroke();
      g.fillStyle = "#d33a2c";
      g.beginPath(); g.ellipse(bx, by, 0.13 * ZK, 0.1 * ZK, Math.atan2(by - hy, bx - hx), 0, TAU); g.fill();
    }
  }

  function helferZeichnen() {
    const S = state.S, L = S.L, h = L.helfer;
    if (!h) return;
    const fs = figurMass();
    const an = !S.stoerAus;
    // Er schaut zum Hang hinauf, aufs Handy.
    menschZeichnen(h.x, h.y, -Math.PI / 2 + 0.3, 0, 0, fs, { ...HELFER, geraet: an ? "#d8f1ff" : "#4a5260" });
    const Z = ZK * fs;
    const px = X(h.x) + Math.cos(-Math.PI / 2 + 0.3) * 0.3 * Z, py = Y(h.y) - 0.34 * Z + Math.sin(-Math.PI / 2 + 0.3) * 0.3 * Z;
    if (an) {
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.55 + 0.2 * Math.sin(state.zeit * 6);
      const r = 0.7 * Z;
      g.drawImage(scheinBild("rgba(150,220,255,0.9)"), px - r, py - r, 2 * r, 2 * r);
      g.globalCompositeOperation = "source-over";
      // Die Störung: Wellen, so weit sie reicht.
      g.strokeStyle = "#7fc8ee";
      g.lineWidth = Math.max(1, 0.06 * ZK);
      for (let i = 0; i < 3; i += 1) {
        const k = ((state.zeit * 0.45 + i / 3) % 1);
        g.globalAlpha = (1 - k) * 0.4;
        g.beginPath(); g.ellipse(X(h.x), Y(h.y), k * K.STOER_R * ZK, k * K.STOER_R * ZK * 0.92, 0, 0, TAU); g.stroke();
      }
      g.globalAlpha = 1;
    } else if (state.handyAus && state.zeit - state.handyAus < 1.6) {
      const k = (state.zeit - state.handyAus) / 1.6;
      g.globalAlpha = 1 - k;
      g.strokeStyle = "#7fc8ee";
      g.lineWidth = Math.max(1, 0.08 * ZK);
      g.beginPath(); g.arc(px, py, (0.3 + k * 0.8) * Z, 0, TAU); g.stroke();
      g.globalAlpha = 1;
    }
  }

  function baeumeUndFelsen(liste, schatten) {
    const wx0 = -OX / ZK - 4, wx1 = (view.pw - OX) / ZK + 4, wy0 = -OY / ZK - 4, wy1 = (view.ph - OY) / ZK + 4;
    for (const t of liste) {
      if (t.x < wx0 || t.x > wx1 || t.y < wy0 || t.y > wy1) continue;
      const P = stufe(t.r * ZK);
      const k = (t.r * ZK) / P;
      if (t.baum) {
        if (schatten) {
          const b = baumSchattenBild(P);
          g.drawImage(b, X(t.x) - b.width * 0.32 * k, Y(t.y) - b.height * 0.36 * k, b.width * k, b.height * k);
        } else {
          const b = baumBild(t.v, P);
          g.drawImage(b, X(t.x) - (b.width / 2) * k, Y(t.y) - (b.height / 2 + 0.3 * P) * k, b.width * k, b.height * k);
        }
      } else if (!schatten) {
        const b = felsBild(t.v, P);
        g.drawImage(b, X(t.x) - b.width * 0.42 * k, Y(t.y) - b.height * 0.45 * k, b.width * k, b.height * k);
      }
    }
  }

  // Glitzer im Pulver: ein paar Kristalle blitzen auf, wo die Sonne steht.
  function glitzer() {
    if (ruhig() || ZK < 18) return;
    const zg = 2.6;
    const wx0 = -OX / ZK, wx1 = (view.pw - OX) / ZK, wy0 = -OY / ZK, wy1 = (view.ph - OY) / ZK;
    g.globalCompositeOperation = "lighter";
    g.fillStyle = "#ffffff";
    for (let i = Math.floor(wx0 / zg); i <= Math.floor(wx1 / zg); i += 1) {
      for (let j = Math.floor(wy0 / zg); j <= Math.floor(wy1 / zg); j += 1) {
        const h = hz(i, j, 40);
        if (h > 0.16) continue;
        const a = Math.sin(state.zeit * (1.2 + h * 5) + h * 90);
        if (a < 0.75) continue;
        const k = (a - 0.75) * 4;
        const x = X((i + hz(i, j, 41)) * zg), y = Y((j + hz(i, j, 42)) * zg);
        const r = (0.5 + k * 1.6) * view.dpr;
        g.globalAlpha = k * 0.9;
        g.fillRect(x - r, y - 0.5 * view.dpr, 2 * r, view.dpr);
        g.fillRect(x - 0.5 * view.dpr, y - r, view.dpr, 2 * r);
      }
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  function teileZeichnen() {
    for (const t of state.teile) {
      const k = t.leben / t.max;
      const x = X(t.x), y = Y(t.y);
      if (t.art === "klumpen") {
        const r = t.r * ZK;
        g.globalAlpha = Math.min(1, k * 3);
        g.fillStyle = "rgba(78,108,160,0.3)";
        g.beginPath(); g.arc(x + r * 0.3, y + r * 0.3, r, 0, TAU); g.fill();
        g.fillStyle = "#f7fafd";
        g.beginPath(); g.arc(x, y - t.z * ZK * 0.5, r, 0, TAU); g.fill();
      } else if (t.art === "funke") {
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = k;
        g.fillStyle = "#ffd979";
        const r = Math.max(1, t.r * ZK);
        g.beginPath(); g.arc(x, y - t.z * ZK * 0.5, r, 0, TAU); g.fill();
        g.globalCompositeOperation = "source-over";
      } else if (t.art === "drift") {
        g.globalAlpha = Math.min(1, k * 2) * 0.55;
        g.strokeStyle = "#ffffff";
        g.lineWidth = Math.max(1, t.r * ZK * 0.6);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - t.vx * 0.12 * ZK, y - t.vy * 0.12 * ZK); g.stroke();
      } else {
        const r = t.r * ZK * (1.6 - k * 0.6);
        g.globalAlpha = k * (t.art === "staub" ? 0.6 : 0.75);
        g.fillStyle = "#ffffff";
        g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      }
    }
    g.globalAlpha = 1;
  }

  // +Punkte über einem Ausgegrabenen: so viele Sekunden zeigte seine Uhr noch.
  function anzeigenZeichnen() {
    const dpr = view.dpr;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    for (let i = state.anzeigen.length - 1; i >= 0; i -= 1) {
      const a = state.anzeigen[i];
      const t = state.zeit - a.t0;
      if (t > 1.9) { state.anzeigen.splice(i, 1); continue; }
      const sc = t < 0.15 ? 0.6 + (t / 0.15) * 0.4 : 1;
      g.globalAlpha = 1 - (t / 1.9) ** 2;
      g.font = `900 ${Math.round(26 * dpr * sc)}px system-ui, sans-serif`;
      g.lineWidth = 5 * dpr;
      g.strokeStyle = "rgba(24,36,64,0.8)";
      const x = X(a.x), y = Y(a.y) - (40 + t * 34) * dpr;
      g.strokeText(`+${a.punkte}`, x, y);
      g.fillStyle = "#ffd979";
      g.fillText(`+${a.punkte}`, x, y);
    }
    g.globalAlpha = 1;
  }

  // Der Pfeil des Geräts auch beim Retter – ein Winkel vor ihm am Boden,
  // damit das Auge bei ihm bleiben kann. In der Feinsuche steht dort die Zahl.
  function pfeilBeimRetter() {
    const S = state.S, g0 = S.geraet;
    if (S.phase !== "suche" || state.endet || !g0.da || S.fund) return;
    const p = figurOrt();
    const dpr = view.dpr;
    if (!g0.fein) {
      let ax = g0.ax, ay = g0.ay;
      if (g0.rW) { const c = Math.cos(g0.rW), s = Math.sin(g0.rW); [ax, ay] = [ax * c - ay * s, ax * s + ay * c]; }
      const d = 34 * dpr + 0.35 * ZK;
      const cx = X(p.x) + ax * d, cy = Y(p.y) - 0.2 * ZK + ay * d;
      const l = 12 * dpr;
      g.lineCap = "round";
      g.lineJoin = "round";
      g.lineWidth = 6 * dpr;
      g.strokeStyle = "rgba(30,42,70,0.35)";
      const pfad = () => {
        g.beginPath();
        g.moveTo(cx - ax * l - ay * l * 0.8, cy - ay * l + ax * l * 0.8);
        g.lineTo(cx, cy);
        g.lineTo(cx - ax * l + ay * l * 0.8, cy - ay * l - ax * l * 0.8);
      };
      pfad(); g.stroke();
      g.lineWidth = 3.6 * dpr;
      g.strokeStyle = "#ff8a1e";
      pfad(); g.stroke();
    } else {
      const text = zahlText(g0.anzeige);
      const x = X(p.x), y = Y(p.y) + 26 * dpr + 0.25 * ZK;
      g.font = `800 ${Math.round(15 * dpr)}px system-ui, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      const w = g.measureText(text).width + 14 * dpr;
      g.fillStyle = "rgba(24,32,44,0.72)";
      g.beginPath();
      if (g.roundRect) g.roundRect(x - w / 2, y - 11 * dpr, w, 22 * dpr, 11 * dpr); else g.rect(x - w / 2, y - 11 * dpr, w, 22 * dpr);
      g.fill();
      g.fillStyle = "#ffe2b8";
      g.fillText(text, x, y + 0.5 * dpr);
    }
  }

  // Wo ein Finger liegt: ein feiner Schein, wohin er den Retter zieht.
  function zielZeichnen() {
    const S = state.S;
    if (state.phase !== "spiel" || state.endet || state.autopilot || !zeiger.da || zeiger.art === "mouse" || kern.fest(S)) return;
    const x = X(state.ziel.a / RS), y = Y(state.ziel.b / RS);
    g.globalAlpha = 0.5;
    g.fillStyle = "#ffffff";
    g.beginPath(); g.arc(x, y, Math.max(3 * view.dpr, 0.12 * ZK), 0, TAU); g.fill();
    g.globalAlpha = 1;
  }

  // Ist die Uhr abgelaufen, zeigt sich, wo die anderen lagen.
  function wardaZeichnen() {
    const S = state.S;
    if (!state.endet) return;
    const k = clamp((state.zeit - state.endet) / 0.6, 0, 1);
    S.L.opfer.forEach((o, i) => {
      if (S.gerettet[i]) return;
      const x = X(o.x), y = Y(o.y);
      const r = (0.6 + 0.15 * Math.sin(state.zeit * 5)) * ZK + 6 * view.dpr;
      g.globalAlpha = 0.85 * k;
      g.strokeStyle = "#ff6a3d";
      g.lineWidth = 3 * view.dpr;
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
      g.fillStyle = "#ff6a3d";
      g.beginPath(); g.arc(x, y, 3 * view.dpr, 0, TAU); g.fill();
    });
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Oben: das Gerät, links die Lawine und wer noch fehlt, rechts die Uhr
  // ---------------------------------------------------------------------------
  function hudZeichnen() {
    const S = state.S, g0 = S.geraet, dpr = view.dpr;
    const w = Math.round(Math.min(236, view.cssW * 0.56)), h = view.hudH;
    const x0 = Math.round(view.cssW / 2 - w / 2), y0 = Math.round(view.hudY);
    const gb = gehaeuseBild(w, h);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(gb, Math.round((x0 - 8) * dpr), Math.round((y0 - 6) * dpr));
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sx = x0 + 8, sy = y0 + 7, sw = w - 16, sh = h - 14;
    const laeuft = S.phase === "suche" && !state.endet;
    const leuchten = g0.da && state.zeit - state.piepsZuletzt < 0.09;
    // Links im Fenster: der Pfeil – oder in der Feinsuche ein Kreuz.
    const pcx = sx + sh * 0.55 + 2, pcy = sy + sh / 2;
    const stoerFlacker = g0.stoer > 0.02 && Math.sin(state.zeit * 31) > 0.3 - g0.stoer;
    if (g0.da && !g0.fein) {
      let ax = g0.ax, ay = g0.ay;
      if (g0.rW) { const c = Math.cos(g0.rW), s = Math.sin(g0.rW); [ax, ay] = [ax * c - ay * s, ax * s + ay * c]; }
      const l = sh * 0.36;
      g.save();
      g.translate(pcx, pcy);
      g.rotate(Math.atan2(ay, ax));
      g.fillStyle = leuchten ? "#ffe9c4" : "#ffb35c";
      g.beginPath();
      g.moveTo(l, 0); g.lineTo(-l * 0.2, -l * 0.62); g.lineTo(-l * 0.05, -l * 0.2); g.lineTo(-l * 0.85, -l * 0.2);
      g.lineTo(-l * 0.85, l * 0.2); g.lineTo(-l * 0.05, l * 0.2); g.lineTo(-l * 0.2, l * 0.62);
      g.closePath(); g.fill();
      g.restore();
    } else if (g0.da) {
      g.strokeStyle = leuchten ? "#ffe9c4" : "#ffb35c";
      g.lineWidth = 2.5;
      const l = sh * 0.3;
      g.beginPath(); g.arc(pcx, pcy, l * 0.6, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(pcx - l, pcy); g.lineTo(pcx + l, pcy); g.moveTo(pcx, pcy - l); g.lineTo(pcx, pcy + l); g.stroke();
    } else {
      g.fillStyle = "rgba(255,179,92,0.35)";
      for (let i = 0; i < 3; i += 1) {
        const k = laeuft ? ((state.zeit * 1.3 + i * 0.33) % 1) : 0.5;
        g.globalAlpha = laeuft ? 0.25 + 0.6 * Math.sin(k * Math.PI) : 0.4;
        g.beginPath(); g.arc(pcx - 9 + i * 9, pcy, 2.6, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
    }
    // Rechts die Zahl (Meter).
    const nx = sx + sh * 1.1 + 4;
    g.textBaseline = "alphabetic";
    g.textAlign = "left";
    if (g0.da) {
      const text = zahlText(g0.anzeige);
      g.font = `800 ${Math.round(sh * 0.52)}px ui-monospace, "SF Mono", Menlo, monospace`;
      g.fillStyle = stoerFlacker ? "rgba(255,226,184,0.45)" : "#ffe2b8";
      g.fillText(text, nx, sy + sh * 0.64);
      const tw = g.measureText(text).width;
      g.font = `700 ${Math.round(sh * 0.24)}px system-ui, sans-serif`;
      g.fillStyle = "rgba(255,226,184,0.7)";
      g.fillText("m", nx + tw + 3, sy + sh * 0.64);
    } else {
      g.font = `700 ${Math.round(sh * 0.22)}px system-ui, sans-serif`;
      g.fillStyle = "rgba(255,226,184,0.6)";
      g.fillText(laeuft || state.phase === "bereit" ? "kein Signal" : "", nx, sy + sh * 0.56);
    }
    // Unten im Fenster: Signale, Störung oder was die Sonde fand.
    g.font = `700 ${Math.round(Math.max(9, sh * 0.19))}px system-ui, sans-serif`;
    const zy = sy + sh - 6;
    const me = state.meldung;
    if (me && state.zeit - me.t0 < 1.5) {
      g.fillStyle = me.gut ? "#9ff0b4" : "#ffb39a";
      g.fillText(me.text, nx, zy);
    } else if (g0.stoer > 0.02) {
      g.fillStyle = stoerFlacker ? "#ff9b80" : "rgba(255,155,128,0.55)";
      g.fillText("Störung", nx, zy);
    } else if (g0.n > 1) {
      g.fillStyle = "rgba(255,226,184,0.75)";
      g.fillText(`${g0.n} Signale`, nx, zy);
    } else if (g0.fein && laeuft) {
      g.fillStyle = "rgba(255,226,184,0.75)";
      g.fillText("fein suchen", nx, zy);
    }
    // Links daneben: welche Lawine, und wer noch fehlt.
    const lx = x0 - 10, ly = y0 + 10;
    g.textAlign = "right";
    g.textBaseline = "top";
    g.font = "800 12px system-ui, sans-serif";
    g.lineWidth = 3;
    g.strokeStyle = "rgba(24,36,64,0.55)";
    g.lineJoin = "round";
    const lt = `Lawine ${S.n}`;
    g.strokeText(lt, lx, ly);
    g.fillStyle = "#ffffff";
    g.fillText(lt, lx, ly);
    const n = S.L.opfer.length;
    for (let i = 0; i < n; i += 1) {
      const cx = lx - 7 - (n - 1 - i) * 17, cy = ly + 30;
      const da = S.gerettet[i];
      g.fillStyle = "rgba(24,36,64,0.5)";
      g.beginPath(); g.arc(cx, cy, 7.5, 0, TAU); g.fill();
      g.fillStyle = da ? "#f3cc63" : "rgba(255,255,255,0.25)";
      g.beginPath(); g.arc(cx, cy, 6, 0, TAU); g.fill();
      if (!da) {
        g.strokeStyle = "#ffffff";
        g.lineWidth = 1.6;
        g.beginPath(); g.arc(cx, cy, 6, 0, TAU); g.stroke();
      }
    }
    // Rechts: die Überlebensuhr.
    const r = Math.min(25, h * 0.36);
    const ucx = x0 + w + 12 + r, ucy = y0 + h / 2;
    const rest = Math.max(0, S.uhr), voll = S.L.uhr;
    const sek = Math.ceil(rest / 1000);
    const knapp = laeuft && sek <= 5;
    g.fillStyle = "rgba(20,30,52,0.6)";
    g.beginPath(); g.arc(ucx, ucy, r, 0, TAU); g.fill();
    g.strokeStyle = "rgba(255,255,255,0.16)";
    g.lineWidth = 4;
    g.beginPath(); g.arc(ucx, ucy, r - 3.5, 0, TAU); g.stroke();
    const farbe = sek > 10 ? "#ffffff" : sek > 5 ? "#ffc46a" : "#ff6a4a";
    g.strokeStyle = farbe;
    g.lineCap = "round";
    if (rest > 0) { g.beginPath(); g.arc(ucx, ucy, r - 3.5, -Math.PI / 2, -Math.PI / 2 + TAU * (rest / voll)); g.stroke(); }
    const zuck = knapp ? 1 + 0.12 * Math.max(0, Math.sin(state.zeit * TAU)) : 1;
    g.save();
    g.translate(ucx, ucy);
    g.scale(zuck, zuck);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `900 ${Math.round(r * 0.78)}px system-ui, sans-serif`;
    g.fillStyle = farbe;
    g.fillText(String(sek), 0, 1);
    g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    const S = state.S, L = S.L, dpr = view.dpr;
    gemalt = 0;
    malStart = performance.now();
    const wackel = ruhig() ? 0 : state.stoss * 3 * dpr;
    const dx = wackel ? Math.round(Math.sin(state.zeit * 71) * wackel) : 0;
    const dy = wackel ? Math.round(Math.cos(state.zeit * 57) * wackel) : 0;
    ZK = state.kam.z * dpr;
    OX = Math.round((view.cssW / 2) * dpr - state.kam.x * ZK) + dx;
    OY = Math.round(view.mitteY * dpr - state.kam.y * ZK) + dy;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    bodenZeichnen();
    spurZeichnen();
    loecherZeichnen();
    // Gruben und Ausgegrabene.
    L.opfer.forEach((o, i) => {
      if (S.gerettet[i]) grubeZeichnen((state.gerettetOrt[i] || o).x, (state.gerettetOrt[i] || o).y, 1, i * 7919 + 3);
    });
    if (state.graben && !S.gerettet[state.graben.i]) grubeZeichnen(state.graben.x, state.graben.y, state.graben.k, state.graben.i * 7919 + 3);
    L.opfer.forEach((o, i) => {
      if (S.gerettet[i]) geretteterZeichnen(state.gerettetOrt[i] || o, i, state.zeit - (state.gerettetBild[i] || 0));
    });
    // Schatten der Bäume, dann alles, was steht – von hinten nach vorn.
    baeumeUndFelsen(state.dinge, true);
    glitzer();
    const p = figurOrt();
    const hinten = [], vorn = [];
    for (const t of state.dinge) (t.y < p.y ? hinten : vorn).push(t);
    const helferVorn = L.helfer && L.helfer.y >= p.y;
    baeumeUndFelsen(hinten, false);
    if (L.helfer && !helferVorn) helferZeichnen();
    zielZeichnen();
    retterZeichnen();
    if (helferVorn) helferZeichnen();
    baeumeUndFelsen(vorn, false);
    teileZeichnen();
    pfeilBeimRetter();
    wardaZeichnen();
    // Der Schatten des Hubschraubers zieht über alles.
    if (state.heli) {
      const hl = state.heli;
      const P = stufe(ZK);
      const b = heliBild(P);
      const k = ZK / P;
      g.save();
      g.translate(X(hl.x), Y(hl.y));
      g.rotate(Math.atan2(hl.vy, hl.vx));
      g.globalAlpha = 0.55 * clamp(hl.t / 1.5, 0, 1) * clamp((14 - hl.t) / 1.5, 0, 1);
      g.drawImage(b, -b.width / 2 * k, -b.height / 2 * k, b.width * k, b.height * k);
      g.restore();
      g.globalAlpha = 1;
    }
    anzeigenZeichnen();
    namenZeichnen();
    hudZeichnen();
  }

  // Die Gegner: Als Geister im Bild verrieten sie, wo die Verschütteten
  // liegen – sie zeigen sich nur als Punkte oben. Wem im Live-Modus
  // zugeschaut wird, der ist der Retter selbst: kein Geist dazu, nur sein
  // Name an der Figur (geist.js, namen).
  function namenZeichnen() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    const schild = [];
    orte.forEach((o) => {
      if (!o.ziel) return;
      const p = figurOrt();
      schild.push({ ...o, sx: X(p.x) / view.dpr, sy: Y(p.y - 1.1) / view.dpr, weit: "" });
    });
    if (!schild.length || !window.LernappGeist?.namen) return;
    g.save();
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    window.LernappGeist.namen(g, schild, { breit: view.cssW, hoch: view.cssH, oben: view.frei });
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf an seinen eigenen Lawinen: Der Zufall hält die
  // Saat (geist.js, zuschauer), startRun baut damit dieselben Lawinen, und
  // der Retter geht Schritt für Schritt, wo er damals ging – mit denselben
  // Drücken auf den Knopf. Sonde, Graben und Uhr rechnet der Kern neu.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
    knopfZeigen();
  }

  function zuschauenTakt() {
    const lauf = zuschauer?.lauf;
    const S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      const o = lauf.ort(S.ms);
      if (o) state.ziel = { a: Math.round(o.a), b: Math.round(o.b), c: Math.round(o.c) || 0 };
      // Damals war hier Schluss (c, Bit 2) – auch wenn die Uhr hier noch
      // läuft (eine sehr lange Aufzeichnung ist dünner).
      if (state.ziel.c & 2) { S.aus = true; S.grund = "zeit"; sturz(true); break; }
      state.halten = (state.ziel.c & 1) === 1;
      state.vor = { x: S.a / RS, y: S.b / RS };
      kern.schritt(S, state.ziel.a, state.ziel.b, state.ziel.c);
      ereignisse(S);
      n += 1;
    }
    knopfZeigen();
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Tipp (oder Druck auf den Knopf) – im
  // Live-Modus zum gemeinsamen Start (game-shell.js, live.los). Der Finger
  // zählt schon jetzt: Die erste Probe der Aufzeichnung ist sein Ort zur
  // Spielzeit null.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    state.losZeit = state.zeit;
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
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.rest = 0;
    state.druecke = 0;
    state.halten = false;
    state.teile = [];
    state.anzeigen = [];
    state.stoss = 0;
    state.weiss = 0;
    state.heli = null;
    state.heliBei = 5 + Math.random() * 6;
    state.losZeit = 0;
    state.bannerBis = 0;
    state.piepsBei = 0;
    state.piepsZuletzt = -9;
    state.figPrev = null;
    state.figur = { w: Math.PI / 2, lauf: 0, tempo: 0, zurueck: 0 };
    state.ziel = { a: state.S.a, b: state.S.b, c: 0 };
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu();
    zeiger.da = false;
    tasten.links = tasten.rechts = tasten.hoch = tasten.runter = false;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    const prompt = shell.el("p", "cm-prompt lp-prompt", beruehrung
      ? "Wisch irgendwo – der Retter geht mit. Der Knopf sondiert, halten gräbt."
      : "Der Retter geht zur Maus. Klick sondiert, halten gräbt – auch Pfeiltasten und Leertaste.");
    shell.play.append(prompt, buildPlatz());
    knopfStand.art = ""; knopfStand.an = null; knopfStand.k = -1; knopfStand.fein = null;
    view.cssW = 0;
    view.cssH = 0;
    messen();
    neueLawineBild();
    knopfZeigen();
    nebenbei(0);
    kameraTakt(0, true);
    // Der Kegel in der Übersicht: gleich ganz gemalt.
    ZK = state.kam.z * view.dpr;
    const B = STUFEN.find((b) => b >= ZK * 0.8) || STUFEN[STUFEN.length - 1];
    const T = KACHEL / B, L = state.S.L;
    for (let iy = Math.floor((L.box.y0 - 10) / T); iy <= Math.floor((L.box.y1 + 10) / T); iy += 1) {
      for (let ix = Math.floor((L.box.x0 - 10) / T); ix <= Math.floor((L.box.x1 + 10) / T); ix += 1) kachel(B, ix, iy, true);
    }

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4);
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

  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde auch, wenn die gemeinsame Zeit um ist.
    if (!state.grund) state.grund = "stopp";
    state.phase = "ende";
    zeiger.da = false;
    state.halten = false;
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Darunter, wie es kam: welche Lawine, wie viele ausgegraben, wie lange.
    const S = state.S;
    const zahl = S.gerettetZahl;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      detail: [
        state.grund === "zeit" ? "Die Überlebenszeit ist abgelaufen" : "",
        `Lawine ${S.n}`,
        zahl === 1 ? "1 ausgegraben" : `${zahl} ausgegraben`,
        `${Math.round((state.dauer || S.ms) / 1000)} Sekunden`,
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
    title: "Lawinenpieps",
    area: "problemloesen",
    accent: "#FF8A1E",
    accentDark: "#b85a08",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "avalancheBeacon", fassung: "l1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  // Die Gegner zeigen sich nur als Punkte oben – im Bild verrieten sie, wo
  // die Verschütteten liegen.
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "avalancheBeacon", host, art: "tempo", fassung: "l1", zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Der Finger wie auf einem Touchpad: Er kann irgendwo liegen – meist
  // unten im Bild –, und der Retter geht mit seiner Bewegung mit, genau so
  // weit (TOUCHPAD) und so schnell, wie er im Schnee kann. Das Ziel liegt
  // in der Welt (die Kamera folgt ihm ja). Aufsetzen packt ihn, wo er
  // steht. Die Maus: Wo sie im Bild ist, geht er hin; ein Klick sondiert,
  // halten gräbt.
  function zeigerSetzen(event) {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    zeiger.x = event.clientX - r.left;
    zeiger.y = event.clientY - r.top;
    zeiger.art = event.pointerType || "touch";
  }
  function fingerZieht(event) {
    if (!canvas || !state.kam.z) return;
    const r = canvas.getBoundingClientRect();
    const x = event.clientX - r.left, y = event.clientY - r.top;
    const k = TOUCHPAD / state.kam.z;
    zeiger.tx += (x - zeiger.x) * k;
    zeiger.ty += (y - zeiger.y) * k;
    zeiger.x = x;
    zeiger.y = y;
  }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    zeigerSetzen(event);
    zeiger.da = true;
    zeiger.id = event.pointerId;
    if (zeiger.art !== "mouse" && state.S) { zeiger.tx = state.S.a / RS; zeiger.ty = state.S.b / RS; }
    if (state.phase === "bereit") { if (!shell.live) losGehts(); return; }
    // Die Maus: Ein Klick sticht die Sonde, Halten gräbt.
    if (zeiger.art === "mouse" && event.button === 0) drueckeKnopf();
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
    if (event.pointerType === "mouse") { if (state.halten && event.button === 0) lasseKnopf(); return; }
    if (event.pointerId === zeiger.id) zeiger.da = false;
  };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  host.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") zeiger.da = false; });
  window.addEventListener("blur", () => { zeiger.da = false; tasten.links = tasten.rechts = tasten.hoch = tasten.runter = false; if (state.halten) lasseKnopf(); });

  // Die Tasten: Pfeile (oder WASD) gehen, Leertaste und Enter sondieren –
  // gehalten graben sie.
  const RICHTUNG = { ArrowLeft: "links", KeyA: "links", ArrowRight: "rechts", KeyD: "rechts", ArrowUp: "hoch", KeyW: "hoch", ArrowDown: "runter", KeyS: "runter" };
  const KNOPF = new Set(["Space", "Enter", "NumpadEnter"]);
  window.addEventListener("keydown", (event) => {
    if (!host.isConnected || event.metaKey || event.ctrlKey || event.altKey) return;
    const el = document.activeElement;
    if (el && el !== document.body && !host.contains(el)) return;
    if (el && el.closest?.("input, textarea, select, .cm-overlay, .cm-result")) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    const r = RICHTUNG[event.code];
    if (r) {
      event.preventDefault();
      tasten[r] = true;
      zeiger.da = false;
      if (state.phase === "bereit" && !shell.live) losGehts();
      return;
    }
    if (KNOPF.has(event.code)) {
      event.preventDefault();
      if (event.repeat) return;
      drueckeKnopf();
    }
  });
  window.addEventListener("keyup", (event) => {
    const r = RICHTUNG[event.code];
    if (r) tasten[r] = false;
    if (KNOPF.has(event.code) && state.halten && !state.autopilot) lasseKnopf();
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Lawinen als Text: die ersten n – für die Prüfung «dieselbe Welt».
  function kursText(n = 10) {
    const z = (v) => Math.round(v * 10) / 10;
    const zeilen = [];
    for (let i = 1; i <= n; i += 1) {
      const L = kern.lawineBis(state.S.W, i);
      zeilen.push([
        i, `K${L.lang}x${L.breit}`, `S${z(L.start.x)}/${z(L.start.y)}`, `U${L.uhr / 1000}`,
        L.opfer.map((o) => `o${z(o.x)}/${z(o.y)}h${o.h}`).join(","),
        L.schollen.length ? `s${L.schollen.length}` : "",
        L.helfer ? `H${z(L.helfer.x)}/${z(L.helfer.y)}` : "",
      ].filter((t) => t !== "").join(" "));
    }
    return zeilen.join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappLawinenpieps = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, weltVon, TOUCHPAD, VORSPRUNG,
    // Wo ein Punkt im Schnee gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({
      x: view.cssW / 2 + (x - state.kam.x) * state.kam.z,
      y: view.mitteY + (y - state.kam.y) * state.kam.z,
    }),
    // Der eingebaute Pilot spielt (true) oder der Finger (false).
    autopilot(an) { state.autopilot = an ? pilot.pilotNeu() : null; },
    halte: (saat) => zufall.halte?.(saat),
    knopf: () => knopf,
  };
})();
