/*
 * flohzirkus.js – Flohzirkus.
 * ---------------------------------------------------------------------------
 * Ein alter Flohzirkus unter der Lupe, nachts im grossen Zelt: unten die
 * Manege mit Sägemehl, Messing und rotem Samt, darüber die Zeltbahnen, die
 * Lichterketten und Scheinwerfer, die Trapeze und Netze, die Kuppel – und
 * ganz oben, durch die Spitze des Zelts, der Nachthimmel. Ein Floh mit
 * Zylinder springt hinauf, so hoch er kann.
 *
 * Er springt aber nicht von selbst: Ein Strich mit dem Finger (oder mit der
 * Maus) spannt einen Seidenfaden, vom Anfang des Strichs bis zu seinem Ende,
 * höchstens K.L0 … K.L1 lang. Fällt der Floh darauf, federt er ab – immer
 * senkrecht zum Faden und immer gleich stark (K.V): flach gespannt geht es
 * gerade hinauf, schräg gespannt zur Seite. Ein Faden hält genau einen
 * Sprung, und es gibt immer nur einen: Ein neuer Strich ersetzt den alten,
 * sobald er lang genug ist (K.L_MIN). Ein Faden fängt nur von oben – wer
 * ihn über dem steigenden Floh spannt, legt ihm den nächsten bereit.
 *
 * Das Bild steigt mit (K.U0 … K.U1, je höher, desto schneller) und folgt
 * dem Floh, wenn er höher springt. Wer unten aus dem Bild fällt, hat
 * verloren – ebenso, wer an ein Messer, eine Flamme, eine Jonglierkeule, die
 * Messerscheibe oder den brennenden Rand eines Feuerreifens kommt. Wer
 * mitten durch einen Feuerreifen hinaufspringt, bekommt K.BONUS Punkte.
 *
 * Punkte: jeder Zentimeter über der Manege einer, dazu die Feuerreifen.
 *
 * Die Welt liegt in Abschnitten zu K.HS Zentimetern; die ersten K.FREI sind
 * frei. Jedes Hindernis kommt zuerst allein, in fester Folge; jeder fünfte
 * Abschnitt (K.RING_ALLE) trägt einen Feuerreifen – vorhersehbar. Danach
 * mischt die Saat, und es wird enger und schneller: längere Messer,
 * dichtere Kerzen, schnellere Keulen und Scheiben, wandernde Reifen.
 *
 * Gerechnet wird in festen Schritten (TAKT_MS) und in Zentimetern, nur mit
 * Grundrechenarten und Wurzeln (auch Sinus und Kosinus der bewegten Dinge
 * sind hier als Polynom gerechnet): dieselbe Saat (zufall.js – im Turnier für
 * alle dieselbe Welt) und derselbe Finger geben auf jedem Gerät denselben
 * Flug. Der Finger zählt alle drei Schritte (33 ms, im Takt der
 * Aufzeichnung): Die Aufzeichnung (geist.js) hält genau diese Proben fest,
 * und wer einen Lauf anschaut, sieht ihn Schritt für Schritt neu entstehen.
 *
 * Die Gegner (geist.js) springen als blasse Flöhe mit (a, b: wo ihr Floh war,
 * in halben Zentimetern; c: der Finger – 0 frei, sonst Ort und ob er liegt,
 * 2 nach dem Ende).
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "flohzirkus") return;

  const host = document.querySelector("#flz-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Welt – was in welchem Abschnitt hängt und wo.
  // Funken, Staub und Sägemehl nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("fleaCircus") || {
    fest: false, neu() {}, zahl: Math.random, halte() {},
  };

  // --- Kern: Anfang ---
  // Der Kern: die Welt, der Floh, der Faden und das Bild – ohne Bild und
  // ohne Ton. Längen in Zentimetern, Zeiten in Sekunden.
  function kernBauen(Z = {}) {
    const K = {
      // Die Manege ist W breit, überall gleich (die Zeltmasten links und
      // rechts sind die Wände).
      W: 30,
      // Ein Schritt dauert 11 ms; der Finger zählt alle EIN Schritte (33 ms).
      TAKT_MS: 11, EIN: 3,
      // Schwerkraft und die Kraft, mit der ein Faden den Floh wegfedert:
      // flach gespannt fliegt er V² / 2G (knapp 16 cm) hoch.
      G: 106, V: 58,
      // R: so weit über dem Faden fängt er den Floh. RH: so dick ist der Floh
      // für alles, was ihm schadet. ENDE: über die Enden des Fadens hinaus
      // fängt er noch so weit.
      R: 1.0, RH: 0.75, ENDE: 0.8,
      // In der Luft bremst er waagrecht (je Sekunde); an den Zeltmasten prallt
      // er mit WAND des Tempos ab.
      LUFT: 0.25, WAND: 0.6,
      // Der Faden: ab L_MIN gespannt, höchstens L0 lang – über die Höhe von
      // L_AB bis L_BIS kürzer bis L1.
      L_MIN: 2.2, L0: 15, L1: 7.5, L_AB: 120, L_BIS: 1300,
      // Das Podest in der Manege: Darauf sitzt der Floh, und es federt wie ein
      // Faden, solange es im Bild ist.
      PODEST_Y: 4, PODEST_B: 3.4,
      // Das Bild: Sein unterer Rand (cam) beginnt bei CAM0 und steigt mit U0,
      // ab U_AB schneller, bis U1 bei U_BIS. Springt der Floh höher als
      // FOLGE über den Rand, zieht es nach (FOLGE_K je Sekunde).
      CAM0: -6, U0: 3.5, U1: 20, U_AB: 40, U_BIS: 1500, FOLGE: 30, FOLGE_K: 7,
      // Darüber wird es je Zentimeter noch um U_NACH schneller – bis kein
      // Floh mehr mitkommt.
      U_NACH: 0.008,
      // Das Bild wartet, bis der erste Faden gespannt ist – höchstens WARTE ms.
      WARTE: 5000,
      // Die Welt: die ersten FREI cm frei, dann Abschnitte zu HS cm. Jeder
      // RING_ALLE-te (ab RING_AB) trägt einen Feuerreifen. Über D_BIS
      // Abschnitte wird sie schwerer.
      FREI: 70, HS: 30, RING_ALLE: 5, RING_AB: 2, D_BIS: 45,
      // So viele Punkte bringt ein Feuerreifen.
      BONUS: 30,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const PI = 3.141592653589793;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const laenge = (x, y) => Math.sqrt(x * x + y * y);

    // Sinus einer Drehung (t in ganzen Umdrehungen) – als Polynom, damit er
    // auf jedem Gerät auf das letzte Bit gleich ist (Math.sin ist es nicht).
    function sinT(t) {
      let x = t - Math.floor(t);
      if (x >= 0.5) x -= 1;
      if (x > 0.25) x = 0.5 - x;
      else if (x < -0.25) x = -0.5 - x;
      const a = x * 2 * PI;
      const a2 = a * a;
      return a * (1 - (a2 / 6) * (1 - (a2 / 20) * (1 - (a2 / 42) * (1 - a2 / 72))));
    }
    const cosT = (t) => sinT(t + 0.25);

    // -------------------------------------------------------------------------
    // Schwierigkeit
    // -------------------------------------------------------------------------
    // Wie schwer ein Abschnitt ist: 0 am Anfang, 1 nach D_BIS Abschnitten –
    // erst sanft, dann zügig.
    function schwere(k) {
      const q = clamp(k / K.D_BIS, 0, 1);
      return q * q * (3 - 2 * q) * 0.55 + q * 0.45;
    }
    // Wie schnell das Bild steigt (cm/s), wenn sein unterer Rand bei cam ist:
    // erst gemächlich, in der Mitte zügig, oben so schnell, wie ein Floh
    // kaum steigen kann.
    function tempo(cam) {
      const q = clamp((cam - K.U_AB) / (K.U_BIS - K.U_AB), 0, 1);
      return K.U0 + (K.U1 - K.U0) * (0.7 * q * q * (3 - 2 * q) + 0.3 * q) + Math.max(0, cam - K.U_BIS) * K.U_NACH;
    }
    // Wie lang ein Faden höchstens ist, wenn der Floh schon hoch war.
    function fadenMax(hoch) {
      const q = clamp((hoch - K.L_AB) / (K.L_BIS - K.L_AB), 0, 1);
      return lerp(K.L0, K.L1, q);
    }

    // -------------------------------------------------------------------------
    // Die Welt
    // -------------------------------------------------------------------------
    // Ein Abschnitt hat eine Art (fürs Bild und die Prüfung) und Teile: was
    // dem Floh schadet. Teile sind Kapseln (eine Strecke mit Radius), Kreise,
    // und bewegte Dinge, die ihren Ort aus der Spielzeit rechnen: Keulen,
    // Scheiben und Reifen.
    function neueWelt(rnd) {
      return { rnd, ab: [], dinge: [] };
    }

    // Die Ordnung, in der alles zuerst allein kommt (Abschnitt → Art).
    const ERSTMALS = { 0: "messer", 1: "leer", 3: "kerze", 4: "messer", 5: "fackel", 6: "messer2", 8: "kerzen", 9: "keulen", 10: "gasse", 14: "scheibe" };

    function abschnittBauen(Wt, k) {
      const r = Wt.rnd;
      const z = () => r();
      const von = (a, b) => a + (b - a) * z();
      const y0 = K.FREI + k * K.HS;
      const d = schwere(k);
      const W = K.W;
      const A = { k, y0, y1: y0 + K.HS, d, art: "leer", teile: [], deko: [] };
      const seite = () => (z() < 0.5 ? -1 : 1);
      // Ein Messer an der Wand: Griff in der Leiste, die Klinge zeigt in die
      // Manege. l: wie weit es hineinragt.
      const messer = (s, y, l) => {
        const xa = s < 0 ? 0 : W;
        const xb = s < 0 ? l : W - l;
        A.teile.push({ typ: "kapsel", x0: xa, y0: y, x1: xb, y1: y, r: 0.45, grund: "messer", s });
      };
      // Ein Kerzenleuchter: eine Messingstange an einem Seil, darauf Kerzen.
      const leuchter = (cx, y, n, abstand) => {
        const xs = [];
        for (let i = 0; i < n; i += 1) xs.push(cx + (i - (n - 1) / 2) * abstand);
        const xa = xs[0] - 1.6, xb = xs[xs.length - 1] + 1.6;
        A.teile.push({ typ: "kapsel", x0: xa, y0: y, x1: xb, y1: y, r: 0.45, grund: "kerze", stange: true });
        for (const x of xs) {
          A.teile.push({ typ: "kapsel", x0: x, y0: y + 0.4, x1: x, y1: y + 2.6, r: 0.6, grund: "kerze", kerze: true });
          A.teile.push({ typ: "kreis", x, y: y + 3.8, r: 1.0, grund: "kerze", flamme: true });
        }
      };
      const fackel = (s, y) => {
        const x = s < 0 ? 2.4 : W - 2.4;
        A.teile.push({ typ: "kapsel", x0: s < 0 ? 0 : W, y0: y - 1.2, x1: x, y1: y, r: 0.4, grund: "fackel", halter: true });
        A.teile.push({ typ: "kreis", x, y: y + 2.2, r: 1.5, grund: "fackel", flamme: true, s });
      };
      // Jonglierkeulen auf einem Bogen von xa nach xb (Scheitel h über y),
      // zurück unten durch. T: eine Runde (s), n Keulen gleich verteilt.
      const keulen = (y, xa, xb, h, T, n, versatz) => {
        A.teile.push({ typ: "keulen", y, xa, xb, h, T, n, versatz, r: 1.25, grund: "keule" });
      };
      const scheibe = (x, y, rs, l, n, w, versatz) => {
        A.teile.push({ typ: "scheibe", x, y, rs, l, n, w, versatz, grund: "scheibe" });
      };

      let art;
      if (k % K.RING_ALLE === K.RING_AB) art = "reifen";
      else if (ERSTMALS[k] !== undefined) art = ERSTMALS[k];
      else {
        const arten = ["messer", "messer2", "gasse", "kerzen", "fackel"];
        if (k > 9) arten.push("keulen");
        if (k > 14) arten.push("scheibe", "keulen");
        if (k > 11) arten.push("gasse");
        art = z() < lerp(0.3, 0.06, d) ? "leer" : arten[Math.floor(z() * arten.length)];
        // Später kommen zwei Dinge in einen Abschnitt.
        if (k >= 20 && art !== "leer" && z() < lerp(0, 0.55, clamp((k - 20) / 20, 0, 1))) art += "+";
      }
      A.art = art;
      const basis = art.replace("+", "");
      const mitte = y0 + K.HS / 2;
      if (basis === "messer") {
        messer(seite(), y0 + von(10, 20), 8 + 9 * d + von(0, 3) * (k > 0 ? 1 : 0));
      } else if (basis === "messer2") {
        const s = seite(), y = y0 + von(8, 12), l = 8 + 8 * d + von(0, 2);
        messer(s, y, l);
        messer(s, y + von(6, 8), l + von(-2, 2));
      } else if (basis === "gasse") {
        const s = seite(), y = y0 + von(6, 9), l = 9 + 8 * d + von(0, 2);
        messer(s, y, l);
        messer(-s, y + von(12, 16) - 3 * d, l + von(-1.5, 1.5));
      } else if (basis === "kerze" || basis === "kerzen") {
        const n = basis === "kerze" ? 1 : (d > 0.45 && z() < 0.6 ? 3 : 2);
        const ab = n === 1 ? 0 : lerp(8, 7, d) + von(0, 1.5);
        const breite = (n - 1) * ab;
        const cx = von(5 + breite / 2, W - 5 - breite / 2);
        leuchter(cx, y0 + von(8, 14), n, ab);
      } else if (basis === "fackel") {
        const s = seite();
        fackel(s, y0 + von(8, 14));
        if (d > 0.25 && z() < 0.6) fackel(-s, y0 + von(18, 22));
      } else if (basis === "keulen") {
        const T = lerp(3.0, 1.9, d) + von(-0.15, 0.15);
        const n = d > 0.4 ? 3 : 2;
        keulen(y0 + von(8, 11), 1.5, W - 1.5, lerp(7, 9.5, d), T, n, z());
      } else if (basis === "scheibe") {
        const rs = 3.0, l = lerp(4, 5.2, d);
        const x = z() < 0.5 ? von(rs + l + 2, W / 2 - 1) : von(W / 2 + 1, W - rs - l - 2);
        const w = (z() < 0.5 ? -1 : 1) * lerp(0.2, 0.38, d);
        scheibe(x, mitte, rs, l, d > 0.5 ? 4 : 3, w, z());
      } else if (basis === "reifen") {
        // Der erste Reifen ist ein Geschenk: weit, mitten über der Manege –
        // wer flach spannt, springt gerade hindurch.
        const a = lerp(7.5, 4.6, d) + (k < 5 ? 1.5 : 0);
        const bewegt = k > 12;
        const amp = bewegt ? lerp(2, 7, d) : 0;
        const x = k < 5 ? W / 2 : von(a + amp + 2.5, W - a - amp - 2.5);
        A.teile.push({ typ: "reifen", x, y: mitte, a, amp, T: lerp(3.6, 2.4, d), versatz: z(), r: 0.7, grund: "reifen", nr: Wt.dinge.length });
        // Neben dem Reifen später eine Fackel oder ein kurzes Messer.
        if (d > 0.3 && z() < 0.5) {
          const s = x < W / 2 ? 1 : -1;
          messer(s, mitte + von(-11, -8), 6 + 4 * d);
        }
      }
      if (art.endsWith("+")) {
        // Das zweite Ding: oben im Abschnitt, klein.
        const extra = ["fackel", "kerze", "messer"][Math.floor(z() * 3)];
        if (extra === "fackel") fackel(seite(), y0 + von(22, 25));
        else if (extra === "kerze") leuchter(von(6, W - 6), y0 + von(21, 23), 1, 0);
        else messer(seite(), y0 + von(24, 27), 6 + 5 * d);
      }
      for (const t of A.teile) { t.ab = k; Wt.dinge.push(t); }
      return A;
    }

    // Die Welt bis zur Höhe y bauen (in fester Reihenfolge: Abschnitt für
    // Abschnitt, egal, wer zuerst fragt).
    function weltBis(Wt, y) {
      while (K.FREI + Wt.ab.length * K.HS < y) Wt.ab.push(abschnittBauen(Wt, Wt.ab.length));
    }

    function abschnittBei(Wt, y) {
      const k = Math.floor((y - K.FREI) / K.HS);
      if (k < 0) return null;
      weltBis(Wt, y + 1);
      return Wt.ab[k] || null;
    }

    // -------------------------------------------------------------------------
    // Bewegte Dinge: wo sie zur Spielzeit ms sind
    // -------------------------------------------------------------------------
    // Eine Keule i: oben im Bogen hinüber (70 % der Runde), unten zurück.
    function keulenOrt(t, i, ms) {
      let s = ms / 1000 / t.T + t.versatz + i / t.n;
      s -= Math.floor(s);
      if (s < 0.7) {
        const u = s / 0.7;
        return { x: t.xa + (t.xb - t.xa) * u, y: t.y + 4 * t.h * u * (1 - u), s };
      }
      const u = (s - 0.7) / 0.3;
      return { x: t.xb - (t.xb - t.xa) * u, y: t.y - 1.2 * 4 * u * (1 - u), s };
    }
    // Die Messerscheibe: Winkel (in Umdrehungen) zur Spielzeit.
    const scheibeWinkel = (t, ms) => t.versatz + (t.w * ms) / 1000;
    // Ein Feuerreifen: wo seine Mitte steht.
    const reifenX = (t, ms) => t.x + (t.amp ? t.amp * sinT(ms / 1000 / t.T + t.versatz) : 0);

    // Abstand eines Punkts zu einer Strecke.
    function abstandStrecke(px, py, x0, y0, x1, y1) {
      const dx = x1 - x0, dy = y1 - y0;
      const ll = dx * dx + dy * dy;
      let u = ll > 0 ? ((px - x0) * dx + (py - y0) * dy) / ll : 0;
      u = clamp(u, 0, 1);
      return laenge(px - (x0 + dx * u), py - (y0 + dy * u));
    }

    // Trifft der Floh (bei x, y) dieses Teil zur Spielzeit ms?
    function trifft(t, x, y, ms) {
      const rh = K.RH;
      if (t.typ === "kapsel") return abstandStrecke(x, y, t.x0, t.y0, t.x1, t.y1) < t.r + rh;
      if (t.typ === "kreis") return laenge(x - t.x, y - t.y) < t.r + rh;
      if (t.typ === "keulen") {
        if (y < t.y - 4 || y > t.y + t.h + 2) return false;
        for (let i = 0; i < t.n; i += 1) {
          const o = keulenOrt(t, i, ms);
          if (laenge(x - o.x, y - o.y) < t.r + rh) return true;
        }
        return false;
      }
      if (t.typ === "scheibe") {
        const dx = x - t.x, dy = y - t.y;
        const d = laenge(dx, dy);
        if (d > t.rs + t.l + rh + 0.5) return false;
        if (d < t.rs + rh) return true;
        const w0 = scheibeWinkel(t, ms);
        for (let i = 0; i < t.n; i += 1) {
          const w = w0 + i / t.n;
          const c = cosT(w), s = sinT(w);
          if (abstandStrecke(x, y, t.x + c * t.rs, t.y + s * t.rs, t.x + c * (t.rs + t.l), t.y + s * (t.rs + t.l)) < 0.4 + rh) return true;
        }
        return false;
      }
      if (t.typ === "reifen") {
        const cx = reifenX(t, ms);
        return laenge(x - (cx - t.a), y - t.y) < t.r + rh || laenge(x - (cx + t.a), y - t.y) < t.r + rh;
      }
      return false;
    }

    // -------------------------------------------------------------------------
    // Der Lauf
    // -------------------------------------------------------------------------
    function neuerLauf(Wt) {
      weltBis(Wt, 200);
      return {
        W: Wt, tick: 0, ms: 0, aus: false, verlust: null, ereignis: [],
        fx: K.W / 2, fy: K.PODEST_Y + K.R, vx: 0, vy: 0, gestartet: false,
        cam: K.CAM0, bild: false,
        faden: null, zug: null, c: 0,
        hoch: K.PODEST_Y + K.R, punkte: Math.floor(K.PODEST_Y + K.R), reifen: 0, spruenge: 0, faeden: 0, wand: 0,
        geschafft: [],
      };
    }

    function sturz(S, wie, teil = null) {
      if (S.aus) return;
      S.aus = true;
      S.verlust = { wie, x: S.fx, y: S.fy, vx: S.vx, vy: S.vy, teil };
      S.ereignis.push({ art: "sturz", wie, teil });
    }

    // Ein Faden von (x0, y0) nach (x1, y1): seine Richtung und die Seite, von
    // der er fängt (die Normale zeigt nach oben).
    function fadenAus(x0, y0, x1, y1) {
      const len = laenge(x1 - x0, y1 - y0);
      const tx = (x1 - x0) / len, ty = (y1 - y0) / len;
      let nx = -ty, ny = tx;
      if (ny < 0 || (ny === 0 && nx * (K.W / 2 - (x0 + x1) / 2) < 0)) { nx = -nx; ny = -ny; }
      return { x0, y0, x1, y1, len, tx, ty, nx, ny, fertig: false };
    }

    // Aus dem Strich, der gerade gezogen wird, den Faden: höchstens so lang,
    // wie er sein darf. Erst ab L_MIN ist er gespannt – bis dahin bleibt der
    // alte.
    function zugSpannen(S) {
      const Z = S.zug;
      if (!Z || Z.verbraucht) return;
      let dx = Z.x1 - Z.x0, dy = Z.y1 - Z.y0;
      const l = laenge(dx, dy);
      if (l < K.L_MIN) return;
      const max = fadenMax(S.hoch);
      if (l > max) { dx *= max / l; dy *= max / l; }
      const neu = !Z.gespannt;
      S.faden = fadenAus(Z.x0, Z.y0, Z.x0 + dx, Z.y0 + dy);
      S.faden.zug = Z;
      Z.gespannt = true;
      if (neu) {
        S.faeden += 1;
        S.ereignis.push({ art: "faden" });
      }
    }

    function zugEnde(S) {
      const Z = S.zug;
      if (!Z) return;
      if (S.faden && S.faden.zug === Z) S.faden.fertig = true;
      S.zug = null;
    }

    // Der Finger, alle EIN Schritte: c = 0 frei; sonst c = 2 · (qx + 256 · qy)
    // + liegt, qx = 5 · x + 40, qy = 5 · (y − cam) – Fünftelzentimeter, y vom
    // unteren Bildrand aus. Liegt er (Bit 1), beginnt ein Strich oder geht
    // weiter; liegt er nicht mehr, endet der Strich an diesem Ort. 2: Die
    // Runde ist vorbei (nur in der Aufzeichnung).
    function eingabe(S, c) {
      S.c = c;
      if (S.aus) return;
      if (!c || c === 2) { zugEnde(S); return; }
      const unten = c & 1;
      const q = (c - unten) / 2;
      const qx = q % 256;
      const qy = (q - qx) / 256;
      const x = (qx - 40) / 5;
      const y = S.cam + qy / 5;
      if (unten) {
        if (!S.zug) S.zug = { x0: x, y0: y, x1: x, y1: y, verbraucht: false, gespannt: false };
        else { S.zug.x1 = x; S.zug.y1 = y; }
        zugSpannen(S);
      } else {
        if (S.zug) {
          S.zug.x1 = x;
          S.zug.y1 = y;
          zugSpannen(S);
        }
        zugEnde(S);
      }
    }
    // Und zurück: der Code für einen Ort (x, y in der Welt) zur Höhe cam.
    function code(x, y, cam, unten) {
      const qx = clamp(Math.round(x * 5) + 40, 10, 255);
      const qy = clamp(Math.round((y - cam) * 5), 0, 1023);
      return 2 * (qx + 256 * qy) + (unten ? 1 : 0);
    }

    // Der Floh trifft den Faden: Er federt senkrecht weg, immer gleich stark.
    function fadenTakt(S, px, py) {
      const f = S.faden;
      if (!f) return false;
      const vn = S.vx * f.nx + S.vy * f.ny;
      if (vn >= 0) return false;
      const d0 = (px - f.x0) * f.nx + (py - f.y0) * f.ny;
      const d1 = (S.fx - f.x0) * f.nx + (S.fy - f.y0) * f.ny;
      if (!(d1 < K.R && d0 > -0.2)) return false;
      const s = (S.fx - f.x0) * f.tx + (S.fy - f.y0) * f.ty;
      if (s < -K.ENDE || s > f.len + K.ENDE) return false;
      S.fx += (K.R - d1) * f.nx;
      S.fy += (K.R - d1) * f.ny;
      S.vx = f.nx * K.V;
      S.vy = f.ny * K.V;
      S.spruenge += 1;
      S.ereignis.push({ art: "sprung", x: S.fx, y: S.fy, s: clamp(s / f.len, 0, 1), len: f.len, nx: f.nx, ny: f.ny, faden: f });
      if (f.zug) f.zug.verbraucht = true;
      S.faden = null;
      return true;
    }

    function podestTakt(S, py) {
      if (S.vy >= 0 || Math.abs(S.fx - K.W / 2) > K.PODEST_B) return;
      const oben = K.PODEST_Y + K.R;
      if (S.fy < oben && py >= oben - 0.05) {
        S.fy = oben;
        S.vx *= 0.5;
        S.vy = K.V;
        S.spruenge += 1;
        S.ereignis.push({ art: "podest", x: S.fx, y: S.fy });
      }
    }

    // Ein Schritt. c: der Finger, wenn er in diesem Schritt gelesen wurde
    // (eingabe kommt vorher).
    function schritt(S) {
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      S.ereignis = [];
      if (S.aus) return;
      if (!S.gestartet) {
        S.gestartet = true;
        S.vy = K.V;
        S.ereignis.push({ art: "los" });
      }
      weltBis(S.W, S.cam + 160);
      // Das Bild steigt (sobald der erste Faden hält), und es folgt dem Floh
      // nach oben.
      if (!S.bild && (S.faeden > 0 || S.ms >= K.WARTE)) S.bild = true;
      if (S.bild) S.cam += tempo(S.cam) * DT;
      const ziel = S.fy - K.FOLGE;
      if (ziel > S.cam) S.cam += (ziel - S.cam) * Math.min(1, K.FOLGE_K * DT);
      // Der Floh fliegt.
      const px = S.fx, py = S.fy;
      S.vy -= K.G * DT;
      S.vx -= S.vx * K.LUFT * DT;
      S.fx += S.vx * DT;
      S.fy += S.vy * DT;
      if (S.fx < K.RH) { S.fx = K.RH; S.vx = Math.abs(S.vx) * K.WAND; S.wand += 1; S.ereignis.push({ art: "wand", x: S.fx, y: S.fy }); }
      if (S.fx > K.W - K.RH) { S.fx = K.W - K.RH; S.vx = -Math.abs(S.vx) * K.WAND; S.wand += 1; S.ereignis.push({ art: "wand", x: S.fx, y: S.fy }); }
      if (!fadenTakt(S, px, py) && S.cam < K.PODEST_Y + 2) podestTakt(S, py);
      // Was ihm schadet: alle Teile der Abschnitte um ihn.
      const k = Math.floor((S.fy - K.FREI) / K.HS);
      for (let j = k - 1; j <= k + 1; j += 1) {
        const A = j >= 0 ? S.W.ab[j] : null;
        if (!A) continue;
        for (const t of A.teile) {
          if (trifft(t, S.fx, S.fy, S.ms)) { sturz(S, t.grund, t); return; }
          // Mitten durch einen Feuerreifen hinauf: Punkte.
          if (t.typ === "reifen" && py < t.y && S.fy >= t.y && !S.geschafft.includes(t.nr)) {
            const cx = reifenX(t, S.ms);
            if (Math.abs(S.fx - cx) < t.a - t.r) {
              S.geschafft.push(t.nr);
              S.reifen += 1;
              S.ereignis.push({ art: "reifen", x: S.fx, y: S.fy, teil: t });
            }
          }
        }
      }
      if (S.fy - K.RH < 0) { sturz(S, "boden"); return; }
      if (S.fy > S.hoch) S.hoch = S.fy;
      S.punkte = Math.floor(S.hoch + 1e-9) + K.BONUS * S.reifen;
      if (S.fy < S.cam - K.R) { sturz(S, "tief"); return; }
      // Ein fertiger Faden, der tief unter dem Bild liegt, ist weg.
      if (S.faden && S.faden.fertig && Math.max(S.faden.y0, S.faden.y1) < S.cam - 6) S.faden = null;
    }

    // Eine Kopie des Laufs, um vorauszurechnen (Pilot, Vorschau im Bild).
    // Die Welt teilen sich beide: Sie wird ohnehin in fester Folge gebaut.
    function klon(S) {
      const Z = S.zug ? { ...S.zug } : null;
      let f = null;
      if (S.faden) { f = { ...S.faden }; f.zug = S.faden.zug === S.zug ? Z : null; }
      return { ...S, zug: Z, faden: f, ereignis: [], geschafft: [...S.geschafft], verlust: S.verlust ? { ...S.verlust } : null };
    }

    // Nur für den Piloten und die Prüfung: einen Faden direkt spannen.
    function setzeFaden(S, x0, y0, x1, y1) {
      S.faden = fadenAus(x0, y0, x1, y1);
      S.faden.fertig = true;
    }

    return {
      K, DT, PI, sinT, cosT, schwere, tempo, fadenMax, neueWelt, weltBis, abschnittBei, keulenOrt, scheibeWinkel, reifenX,
      trifft, neuerLauf, sturz, eingabe, code, schritt, klon, setzeFaden, fadenAus, abstandStrecke,
    };
  }
  // --- Kern: Ende ---

  // --- Pilot: Anfang ---
  // Der eingebaute Pilot (Vorführung, Prüfskripte): Er rechnet mit dem Kern
  // selbst durch, wo er den nächsten Faden spannt – knapp unter dem Scheitel
  // des Flohs, flach oder schräg, je nachdem, was danach kommt –, und zieht
  // ihn dann wie ein Finger: Anfang, ein paar Proben, Ende. Mit verzug,
  // streu und zittern spielt er wie ein Mensch: später, ungenauer.
  function pilotBauen(kern) {
    const { K } = kern;
    const pilotNeu = (o = {}) => ({
      verzug: 0, streu: 0, zittern: 0, vorsicht: 6, lang: 9, proben: 2, tiefen: [1.5, 4, 8, 13], winkel: [-36, -27, -18, -9, 0, 9, 18, 27, 36],
      wuerfel: null, plan: null, zug: null, warte: 0, ...o,
    });
    const DEG = kern.PI / 180;

    // Ein zufälliger Wert für die menschliche Streuung (eigene Folge, damit
    // die Welt nicht mitwürfelt).
    const zz = (p) => {
      if (!p.wuerfel) return Math.random();
      return p.wuerfel();
    };

    // Wohin fliegt er, bis er wieder fällt – und wie gut ist das?
    function bewerte(S, f, tief = true) {
      const T = kern.klon(S);
      kern.setzeFaden(T, f.x0, f.y0, f.x1, f.y1);
      let gefedert = false;
      let scheitel = null;
      let nah = 99;
      for (let n = 0; n < 260; n += 1) {
        kern.schritt(T);
        if (T.aus) return { tot: true, wert: -1e6 + n };
        for (const e of T.ereignis) if (e.art === "sprung") gefedert = true;
        if (gefedert && T.vy <= 0) { scheitel = { x: T.fx, y: T.fy }; break; }
        if (gefedert) nah = Math.min(nah, T.fy - T.cam);
      }
      if (!gefedert || !scheitel) return { tot: true, wert: -5e5 };
      let wert = scheitel.y + 30 * T.reifen - 0.5 * Math.max(0, 14 - (scheitel.y - T.cam)) - 0.06 * Math.abs(scheitel.x - K.W / 2);
      if (tief) {
        // Und danach? Ein flacher Faden unter dem nächsten Scheitel – hält er?
        let gut = -1e5;
        for (const w of [0, -20, 20]) {
          const r = weiter(T, w);
          if (r > gut) gut = r;
          if (gut > -1e4) break;
        }
        wert += gut > -1e4 ? 0 : -2e4;
      }
      return { tot: false, wert, scheitel };
    }

    function weiter(T, w) {
      const f = vorschlag(T, 3, w);
      if (!f) return -1e5;
      const U = kern.klon(T);
      kern.setzeFaden(U, f.x0, f.y0, f.x1, f.y1);
      let gefedert = false;
      for (let n = 0; n < 200; n += 1) {
        kern.schritt(U);
        if (U.aus) return -1e5;
        for (const e of U.ereignis) if (e.art === "sprung") gefedert = true;
        if (gefedert && U.vy <= 0) return U.fy;
      }
      return gefedert ? U.fy : -1e5;
    }

    // Ein Faden tief unter dem Scheitel (oder, wenn er schon fällt, unter
    // ihm), w Grad geneigt, halb so lang wie erlaubt (höchstens 9 cm).
    function vorschlag(S, tief, w, lang = 9) {
      let x = S.fx, y = S.fy, vx = S.vx, vy = S.vy;
      // Der Scheitel (oder: wo er jetzt ist, wenn er schon fällt).
      if (vy > 0) {
        const t = vy / K.G;
        x += vx * t;
        y += (vy * vy) / (2 * K.G);
      }
      const yc = y - tief;
      if (yc < S.cam + 2.5) return null;
      // Wo ist er auf dieser Höhe (beim Fallen)?
      const vf = Math.sqrt(Math.max(0, vy > 0 ? 0 : vy * vy) + 2 * K.G * Math.max(0, (vy > 0 ? y : S.fy) - yc));
      const tf = (vf - (vy > 0 ? 0 : -vy)) / K.G;
      const xc = Math.max(1, Math.min(K.W - 1, x + (vy > 0 ? vx : S.vx) * tf));
      const l = Math.min(lang, kern.fadenMax(S.hoch) * 0.85);
      const c = Math.cos(w * DEG), s = Math.sin(w * DEG);
      return { x0: xc - (c * l) / 2, y0: yc - (s * l) / 2, x1: xc + (c * l) / 2, y1: yc + (s * l) / 2 };
    }

    // Ein Faden, um seine Mitte um w Grad gedreht und um dx, dy verschoben.
    function gedreht(f, w, dx = 0, dy = 0) {
      const mx = (f.x0 + f.x1) / 2, my = (f.y0 + f.y1) / 2;
      const c = Math.cos(w * DEG), s = Math.sin(w * DEG);
      const r = (px, py) => [mx + dx + (px - mx) * c - (py - my) * s, my + dy + (px - mx) * s + (py - my) * c];
      const [x0, y0] = r(f.x0, f.y0);
      const [x1, y1] = r(f.x1, f.y1);
      return { x0, y0, x1, y1 };
    }

    function planen(S, p) {
      let best = null;
      for (const tief of p.tiefen) {
        for (const w of p.winkel) {
          const f = vorschlag(S, tief, w, p.lang);
          if (!f) continue;
          let b = bewerte(S, f, true);
          // Vorsichtig: Hält der Plan auch, wenn der Strich etwas schief oder
          // daneben gerät? Dann zählt der schlechteste Fall.
          if (p.vorsicht && b.wert > -1e4) {
            for (const [dw, dx] of [[-p.vorsicht, -0.3 * p.vorsicht / 6], [p.vorsicht, 0.3 * p.vorsicht / 6]]) {
              const v = bewerte(S, gedreht(f, dw, dx), false);
              if (v.wert < b.wert) b = { ...b, wert: v.wert };
            }
          }
          if (!best || b.wert > best.wert) best = { ...b, f, tief, w };
        }
      }
      if (!best) {
        // Er fällt schon tief: dann gleich unter ihm.
        const f = vorschlag(S, 1.2, 0) || { x0: S.fx - 4, y0: S.fy - 3, x1: S.fx + 4, y1: S.fy - 3 };
        best = { f, wert: -1e6 };
      }
      return best;
    }

    // Der Code für diese Probe.
    function ziel(S, p) {
      if (S.aus || !S.gestartet) return 0;
      if (p.zug) {
        const z = p.zug;
        z.i += 1;
        if (z.i > z.n) { p.zug = null; return kern.code(z.x1, z.y1, S.cam, false); }
        const u = z.i / z.n;
        return kern.code(z.x0 + (z.x1 - z.x0) * u, z.y0 + (z.y1 - z.y0) * u, S.cam, true);
      }
      // Ein Faden, der unter dem Bild liegt, trägt nichts mehr.
      const braucht = !S.faden || Math.max(S.faden.y0, S.faden.y1) < S.cam + 1;
      if (!braucht) { p.warte = 0; return 0; }
      // Ein Mensch sieht erst nach einer Weile, dass er einen neuen braucht.
      p.warte += K.EIN * K.TAKT_MS;
      if (p.warte < p.verzug) return 0;
      const b = planen(S, p);
      let { x0, y0, x1, y1 } = b.f;
      if (p.streu) {
        const dx = (zz(p) - 0.5) * 2 * p.streu, dy = (zz(p) - 0.5) * 2 * p.streu;
        x0 += dx; x1 += dx; y0 += dy; y1 += dy;
      }
      if (p.zittern) {
        const w = (zz(p) - 0.5) * 2 * p.zittern * DEG;
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
        const c = Math.cos(w), s = Math.sin(w);
        const r = (px, py) => [mx + (px - mx) * c - (py - my) * s, my + (px - mx) * s + (py - my) * c];
        [x0, y0] = r(x0, y0);
        [x1, y1] = r(x1, y1);
      }
      p.warte = 0;
      p.zug = { x0, y0, x1, y1, i: 0, n: Math.max(1, p.proben) };
      return kern.code(x0, y0, S.cam, true);
    }

    return { pilotNeu, ziel, planen, vorschlag, bewerte };
  }
  // --- Pilot: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const STURZ_MS = 1400;          // so lange sieht man den Sturz, bevor die Tafel kommt
  const W_SICHT = 32;             // so viel Breite zeigt das Bild mindestens (cm): Manege und Masten
  const H_MIN = 52;               // so viel Höhe mindestens (cm)
  const P_ZELT = 0.3;             // so schnell zieht das Zelt hinten mit (Parallaxe)
  const KACHEL = 512;             // das Zelt wird in Kacheln zu so vielen Bildpunkten gemalt
  const FLOH = 1.7;               // so viel grösser als sein Leib zeigt die Lupe den Floh
  const VORSCHAU_N = 100;         // so weit (Schritte) rechnet das Bild voraus, wohin er fliegt
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.flohzirkus", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  const FADEN = "#fff3d2";
  const MESSING = "#d9a441";
  const MESSING_H = "#f8dc8c";
  const MESSING_D = "#7a5418";
  const SAMT = "#8a1526";
  const SAMT_D = "#3e0711";
  const GLUT = "#ffb347";
  const SILBER = "#dfe6ee";

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der er stürzte
    dauer: 0,               // die Spielzeit (ms), zu der er stürzte
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    ziel: { a: 0, b: 0, c: 0 },   // was die Aufzeichnung zuletzt bekam
    vor: null,              // Floh und Bild einen Schritt zuvor – fürs Bild dazwischen
    teile: [],              // Sägemehl, Funken, Fasern, Konfetti, Rauch
    schilder: [],           // «+30» über einem Feuerreifen
    stoss: 0,
    verlust: null,          // wie er stürzte, fürs Bild
    sprungT: -9,            // wann er zuletzt abfederte (Bildzeit)
    sprungN: [0, 1],        // in welche Richtung
    twang: null,            // der Faden, der eben nachschwingt
    vorschau: null,         // wohin er fliegt (vorausgerechnet)
    vorschauBild: 0,
    neuling: true,
    beruehrung: false,      // Finger (true) oder Maus – für den Satz vor dem Start
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
    autopilotArt: {},
    blick: 1,               // wohin der Floh schaut (1 rechts, −1 links)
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
  let klZelt = null;
  let klFeuer = null;
  // Der Finger (oder die Maus): x, y in CSS-Pixeln der Leinwand, solange er
  // liegt. warte: was seit der letzten Probe geschah – wo er aufsetzte, wo er
  // losliess –, damit auch ein schneller Strich zwischen zwei Proben ganz
  // ankommt. aktiv: ein Strich läuft (sein Anfang ist schon gelesen). cam:
  // wo das Bild beim Aufsetzen stand – der ganze Strich zählt, wie er auf
  // dem Glas gezogen wurde: Steigt das Bild unterdessen, kippt er nicht.
  const zeiger = { da: false, id: null, x: 0, y: 0, art: "touch", warte: [], aktiv: false, cam: 0 };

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

  // Das Raunen im Zelt und das Knistern der Flammen in der Nähe.
  function kulisseAn() {
    kulisseAus();
    klZelt = klang()?.kulisse?.("flohzirkus.zelt", { laut: 0 }) || null;
    klFeuer = klang()?.kulisse?.("flohzirkus.knistern", { laut: 0 }) || null;
  }

  function kulisseAus() {
    klZelt?.stop();
    klFeuer?.stop();
    klZelt = null;
    klFeuer = null;
  }

  // Wie nah die nächste Flamme ist (cm) – für das Knistern.
  function flammeNah(S) {
    let nah = 99;
    const k0 = Math.floor((S.fy - K.FREI) / K.HS);
    for (let k = k0 - 1; k <= k0 + 1; k += 1) {
      const A = k >= 0 ? S.W.ab[k] : null;
      if (!A) continue;
      for (const t of A.teile) {
        if (t.flamme) nah = Math.min(nah, Math.hypot(S.fx - t.x, S.fy - t.y));
        else if (t.typ === "reifen") nah = Math.min(nah, Math.hypot(S.fx - kern.reifenX(t, S.ms), (S.fy - t.y) * 1.5));
      }
    }
    return nah;
  }

  function klangTakt() {
    if (!klZelt && !klFeuer) return;
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    klZelt?.setze?.(laeuft ? clamp(0.3 + kern.tempo(S.cam) / 40, 0, 0.8) : 0);
    klZelt?.laut?.(laeuft ? 0.32 : 0);
    const nah = laeuft ? flammeNah(S) : 99;
    const f = clamp(1 - (nah - 2) / 12, 0, 1);
    klFeuer?.setze?.(f);
    klFeuer?.laut?.(laeuft ? f * 0.6 : 0);
  }

  // ---------------------------------------------------------------------------
  // Teilchen: Sägemehl, Funken, Fasern, Konfetti, Rauch
  // ---------------------------------------------------------------------------
  // x, y in cm (Welt), v in cm/s.
  function teil(art, x, y, vx, vy, leben, r, farbe) {
    if (state.teile.length > 240) state.teile.shift();
    state.teile.push({ art, x, y, vx, vy, leben, max: leben, r, farbe, w: Math.random() * TAU, dw: (Math.random() - 0.5) * 14 });
  }
  const wenige = (n) => (ruhig() ? Math.ceil(n / 3) : n);

  function saegemehl(x, y, n, kraft = 1) {
    for (let i = 0; i < wenige(n); i += 1) {
      teil("mehl", x + (Math.random() - 0.5) * 3, y, (Math.random() - 0.5) * 22 * kraft, (Math.random() * 18 + 6) * kraft, 0.6 + Math.random() * 0.5, 0.1 + Math.random() * 0.12, Math.random() < 0.5 ? "#d8b47a" : "#b98a52");
    }
  }

  function funken(x, y, n, kraft = 1) {
    for (let i = 0; i < wenige(n); i += 1) {
      const w = Math.random() * TAU;
      const v = (4 + Math.random() * 16) * kraft;
      teil("funke", x, y, Math.cos(w) * v, Math.sin(w) * v + 8, 0.4 + Math.random() * 0.5, 0.08 + Math.random() * 0.08, Math.random() < 0.4 ? "#fff1b0" : GLUT);
    }
  }

  // Der Faden reisst: ein paar Fasern stieben weg (gegen die Richtung des
  // Flohs).
  function fasern(x, y, n, nx, ny) {
    for (let i = 0; i < wenige(n); i += 1) {
      const s = (Math.random() - 0.5) * 2;
      teil("faser", x + ny * s * 1.5, y - nx * s * 1.5, -nx * (4 + Math.random() * 8) + ny * s * 10, -ny * (4 + Math.random() * 8) - nx * s * 10, 0.35 + Math.random() * 0.3, 0.3 + Math.random() * 0.4, FADEN);
    }
  }

  function konfetti(x, y, n) {
    const farben = ["#ffd54a", "#ff6b6b", "#6bd0ff", "#b98cff", "#7bea8e", "#ffffff"];
    for (let i = 0; i < wenige(n); i += 1) {
      const w = Math.random() * TAU;
      const v = 8 + Math.random() * 22;
      teil("konfetti", x, y, Math.cos(w) * v, Math.sin(w) * v * 0.7 + 12, 0.9 + Math.random() * 0.7, 0.16 + Math.random() * 0.1, farben[i % farben.length]);
    }
  }

  function rauch(x, y, n) {
    for (let i = 0; i < wenige(n); i += 1) {
      teil("rauch", x + (Math.random() - 0.5) * 1.5, y + Math.random(), (Math.random() - 0.5) * 6, 4 + Math.random() * 6, 0.9 + Math.random() * 0.6, 0.5 + Math.random() * 0.6, "#5a4d4a");
    }
  }

  function teileTakt(dt) {
    const T = state.teile;
    for (let i = T.length - 1; i >= 0; i -= 1) {
      const t = T[i];
      t.leben -= dt;
      if (t.leben <= 0) { T.splice(i, 1); continue; }
      if (t.art === "rauch") {
        t.vx *= 1 - dt * 1.5;
        t.vy = t.vy * (1 - dt * 0.8) + dt * 3;
        t.r += dt * 1.2;
      } else if (t.art === "funke") {
        t.vx *= 1 - dt * 2.5;
        t.vy = t.vy * (1 - dt * 2.5) + dt * 6;
      } else if (t.art === "konfetti") {
        t.vx *= 1 - dt * 2.2;
        t.vy = t.vy * (1 - dt * 2.2) - dt * 22;
      } else if (t.art === "faser") {
        t.vx *= 1 - dt * 3;
        t.vy = t.vy * (1 - dt * 3) - dt * 10;
      } else {
        t.vy -= 60 * dt;
      }
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.w += t.dw * dt;
    }
    const Sch = state.schilder;
    for (let i = Sch.length - 1; i >= 0; i -= 1) {
      Sch[i].leben -= dt;
      Sch[i].y += dt * 5;
      if (Sch[i].leben <= 0) Sch.splice(i, 1);
    }
  }

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Ton und Bild
  // ---------------------------------------------------------------------------
  function ereignisse(S, ab = 0) {
    for (let i = ab; i < S.ereignis.length; i += 1) {
      const e = S.ereignis[i];
      if (e.art === "sprung") {
        state.sprungT = state.zeit;
        state.sprungN = [e.nx, e.ny];
        state.twang = { x0: e.faden.x0, y0: e.faden.y0, x1: e.faden.x1, y1: e.faden.y1, s: e.s, nx: e.nx, ny: e.ny, t0: state.zeit };
        // Je höher, desto heller klingt der Faden.
        ton("flohzirkus.faden", { laut: 0.6, hoehe: 0.85 + clamp(S.fy / 1600, 0, 0.45) }, 40);
        fasern(e.x - e.nx * K.R, e.y - e.ny * K.R, 4, e.nx, e.ny);
        kids()?.vibrate?.(6);
      } else if (e.art === "podest") {
        state.sprungT = state.zeit;
        state.sprungN = [0, 1];
        ton("flohzirkus.podest", { laut: 0.35 }, 80);
        saegemehl(e.x, K.PODEST_Y + 0.2, 3, 0.5);
      } else if (e.art === "faden") {
        ton("flohzirkus.spannen", { laut: 0.35 }, 60);
      } else if (e.art === "wand") {
        ton("flohzirkus.wand", { laut: 0.3 }, 120);
        funken(e.x < K.W / 2 ? 0 : K.W, e.y, 3, 0.4);
      } else if (e.art === "reifen") {
        ton("flohzirkus.reifen", { laut: 0.7 }, 0);
        konfetti(e.x, e.y + 1, 26);
        funken(e.x, e.y, 8, 0.8);
        state.schilder.push({ text: `+${K.BONUS}`, x: kern.reifenX(e.teil, S.ms), y: e.teil.y + 2.5, leben: 1.1, max: 1.1 });
        kids()?.vibrate?.(14);
      } else if (e.art === "sturz") sturz(e.wie, state.phase === "zuschauen");
    }
  }

  const FEUER = new Set(["kerze", "fackel", "reifen"]);
  // Er ist gestürzt: an ein Messer, eine Flamme, eine Keule, die Scheibe, den
  // Rand eines Reifens – oder aus dem Bild gefallen.
  function sturz(wie, nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    // In der Aufzeichnung steht, dass hier Schluss war (c = 2).
    if (state.phase === "spiel") gegner?.takt(state.punkte, { ...state.ziel, c: 2 });
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = wie;
    const v = S.verlust || { x: S.fx, y: S.fy, vx: S.vx, vy: S.vy };
    const feuer = FEUER.has(wie);
    const seite = v.vx >= 0 ? -1 : 1;
    const V = { wie, t0: state.zeit, x: v.x, y: v.y, vx: v.vx, vy: v.vy, w: 0, dw: 0, verkohlt: feuer, hut: null };
    if (wie === "tief" || wie === "boden") {
      ton("flohzirkus.fall", { laut: 0.75 }, 0);
      if (wie === "boden") { saegemehl(v.x, 0.1, 14, 1.2); V.vy = 0; V.vx = 0; }
      V.dw = 2;
    } else {
      // Er prallt ab, der Hut fliegt.
      V.vx = seite * (10 + Math.random() * 6);
      V.vy = 22;
      V.dw = seite * (9 + Math.random() * 4);
      V.hut = { x: v.x + 0.3, y: v.y + 0.9, vx: -seite * 6 + (Math.random() - 0.5) * 6, vy: 30, w: 0, dw: (Math.random() - 0.5) * 16 };
      state.stoss = 0.8;
      if (feuer) {
        ton("flohzirkus.feuer", { laut: 0.85 }, 0);
        funken(v.x, v.y, 18, 1.2);
        rauch(v.x, v.y, 8);
      } else if (wie === "keule") {
        ton("flohzirkus.keule", { laut: 0.9 }, 0);
        V.vx = seite * 22;
      } else {
        ton("flohzirkus.messer", { laut: 0.9 }, 0);
        funken(v.x, v.y, 6, 0.6);
      }
    }
    state.verlust = V;
    kids()?.vibrate?.([30, 40, 60]);
    if (nurBild) return;
    fingerWeg();
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Finger – alle drei Schritte gelesen und aufgezeichnet
  // ---------------------------------------------------------------------------
  // Wo ein Punkt der Leinwand (CSS-Pixel) in der Welt liegt – so, wie das
  // Bild sie zuletzt zeigte (oder: als das Bild bei cam stand).
  function weltVon(cssX, cssY, cam = view.camR) {
    const d = view.dpr;
    return { x: (cssX * d - view.mx) / view.m + K.W / 2, y: cam + (view.by - cssY * d) / view.m };
  }

  function fingerWeg() {
    zeiger.da = false;
    zeiger.id = null;
    zeiger.warte = [];
    zeiger.aktiv = false;
  }

  // Der Code für diese Probe (kern.eingabe): was seit der letzten Probe
  // geschah, der Reihe nach; sonst, wo der Finger liegt; sonst 0.
  function fingerCode(S) {
    if (state.autopilot) return pilot.ziel(S, state.autopilot);
    if (zeiger.warte.length) {
      const e = zeiger.warte.shift();
      zeiger.aktiv = e.unten;
      return kern.code(e.x, e.y, S.cam, e.unten);
    }
    if (zeiger.aktiv && zeiger.da) {
      const w = weltVon(zeiger.x, zeiger.y, zeiger.cam);
      return kern.code(w.x, w.y, S.cam, true);
    }
    zeiger.aktiv = false;
    return 0;
  }

  // Der Finger zählt alle drei Schritte (33 ms): Dort wird er gelesen und
  // aufgezeichnet – genau zur Spielzeit des Takts. a, b: wo der Floh ist
  // (halbe cm); c: der Finger (kern.eingabe).
  function fingerLesen() {
    const S = state.S;
    const c = fingerCode(S);
    const n = S.ereignis.length;
    kern.eingabe(S, c);
    ereignisse(S, n);
    state.ziel = { a: Math.round(S.fx * 2), b: Math.round(S.fy * 2), c };
    gegner?.takt(state.punkte, state.ziel);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function merkeVor(S) {
    state.vor = { fx: S.fx, fy: S.fy, cam: S.cam };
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
      merkeVor(S);
      kern.schritt(S);
      nachSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) fingerLesen();
    }
    if (S.aus) state.rest = 0;
  }

  // Vorausgerechnet: wohin er fliegt – solange ein Faden gespannt ist, der
  // ihn noch nicht getragen hat. So sieht man vor dem Aufprall, wohin der
  // Faden ihn schickt.
  function vorschauTakt() {
    const S = state.S;
    state.vorschau = null;
    if (state.endet || !(state.phase === "spiel" || state.phase === "zuschauen") || !S.faden) return;
    const T = kern.klon(S);
    const punkte = [];
    let gefedert = -1;
    let ende = null;
    for (let n = 1; n <= VORSCHAU_N; n += 1) {
      kern.schritt(T);
      if (T.aus) { ende = T.verlust.wie; punkte.push([T.fx, T.fy]); break; }
      for (const e of T.ereignis) if (e.art === "sprung" || e.art === "podest") gefedert = punkte.length;
      if (n % 3 === 0) punkte.push([T.fx, T.fy]);
      if (gefedert >= 0 && punkte.length - gefedert > 16) break;
    }
    if (gefedert < 0) return;
    state.vorschau = { punkte, ab: gefedert, ende };
  }

  function nebenbei(dt) {
    state.stoss = Math.max(0, state.stoss - dt * 2.4);
    teileTakt(dt);
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    if (laeuft) {
      if (Math.abs(S.vx) > 3) state.blick = S.vx > 0 ? 1 : -1;
      // Funken über den Flammen in der Nähe.
      if (!ruhig() && Math.random() < dt * 9) {
        const k0 = Math.floor((S.cam + 20 - K.FREI) / K.HS);
        const A = k0 >= 0 ? S.W.ab[k0 + Math.floor(Math.random() * 3) - 1] : null;
        const f = A?.teile.filter((t) => t.flamme);
        if (f?.length) {
          const t = f[Math.floor(Math.random() * f.length)];
          teil("funke", t.x + (Math.random() - 0.5) * t.r, t.y + t.r, (Math.random() - 0.5) * 3, 5 + Math.random() * 6, 0.5 + Math.random() * 0.5, 0.06 + Math.random() * 0.05, Math.random() < 0.5 ? "#fff1b0" : GLUT);
        }
      }
    }
    if (state.verlust) {
      const V = state.verlust;
      if (V.wie !== "boden") {
        V.vy -= K.G * 0.85 * dt;
        V.x += V.vx * dt;
        V.y += V.vy * dt;
        V.w += V.dw * dt;
        V.vx *= 1 - dt * 0.6;
      }
      if (V.hut) {
        const h = V.hut;
        h.vy -= K.G * 0.6 * dt;
        h.vx *= 1 - dt * 1.2;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.w += h.dw * dt;
      }
      if (V.verkohlt && !ruhig() && Math.random() < dt * 14) rauch(V.x, V.y, 1);
    }
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist er gestürzt, läuft die Uhr weiter, und die Aufzeichnung hält den
    // letzten Ort fest: So sieht man das Ende beim Zuschauen so lange wie
    // damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, { ...state.ziel, c: 2 });
    }
    nebenbei(dt);
    state.vorschauBild += 1;
    if (state.vorschauBild % 2 === 0) vorschauTakt();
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
  // In Bildpunkten: m je cm; mx, wo die Mitte der Manege steht; by, wo der
  // untere Rand des Bildes (cam) liegt – darunter nur noch der Abgrund (und
  // die Geste des Handys). camR: wo das Bild zuletzt stand (cm).
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, sicher: 0, s: 12, m: 24, pw: 0, ph: 0, mx: 0, by: 0, camR: K.CAM0, hoch: 50, halbB: 16 };

  function buildPlatz() {
    const platz = shell.el("div", "flz-platz");
    feld = shell.el("div", "flz-feld");
    canvas = document.createElement("canvas");
    canvas.className = "flz-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");
    platz.append(feld);
    return platz;
  }

  // Wie viel am unteren Bildrand frei bleiben muss (die Geste des Handys) –
  // gemessen, sobald sich die Grösse ändert.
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
    const sicher = Math.min(48, sicherUnten());
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei && sicher === view.sicher) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    view.sicher = sicher;
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    // Der Massstab: Die Manege mit ihren Masten füllt die Breite – höchstens
    // so gross, dass darüber H_MIN cm Platz haben (quer: eine Säule in der
    // Mitte, links und rechts das Zelt).
    const s = Math.min(cssW / W_SICHT, (cssH - frei - sicher) / H_MIN);
    view.s = s;
    view.m = s * dpr;
    view.mx = Math.round((cssW / 2) * dpr);
    view.by = Math.round((cssH - sicher) * dpr);
    view.hoch = (cssH - sicher) / s;
    view.halbB = cssW / 2 / s;
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    bilder.clear();
    kacheln.clear();
    promptSetzen();
  }

  // ---------------------------------------------------------------------------
  // Vorgemaltes: das Zelt in Kacheln, die Masten, die Manege, die Flammen,
  // der Lichtschein. Auf dem iPhone rastert der Prozessor jede Fläche – was
  // sich nicht ändert, wird einmal gemalt und dann nur noch aufgelegt, 1:1.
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

  // Farben mischen: "#rrggbb" → [r, g, b] und zurück.
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const mische = (a, b, t) => {
    const A = rgb(a), B = rgb(b);
    return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * clamp(t, 0, 1))).join(",")})`;
  };
  // Eine Farbe je Höhe aus Stützstellen [höhe, farbe].
  function verlauf(stuetzen, h) {
    if (h <= stuetzen[0][0]) return mische(stuetzen[0][1], stuetzen[0][1], 0);
    for (let i = 1; i < stuetzen.length; i += 1) {
      if (h <= stuetzen[i][0]) {
        const [h0, f0] = stuetzen[i - 1];
        const [h1, f1] = stuetzen[i];
        return mische(f0, f1, (h - h0) / (h1 - h0));
      }
    }
    const l = stuetzen[stuetzen.length - 1][1];
    return mische(l, l, 0);
  }

  // Das Zelt hinten, nach der Höhe (in Welt-cm: hinten ist alles P_ZELT mal
  // so hoch): unten der Samtvorhang der Manege, dann die Zeltbahnen mit den
  // Lichterketten, die Seile, Trapeze und Wimpel, die Kuppel, die zur
  // Spitze zusammenläuft – und über dem Ring der Spitze der Nachthimmel.
  const VORHANG_BIS = 250;
  const KUPPEL_AB = 1400;
  const SPITZE = 1950;
  const ZELT_GRUND = [[-100, "#16050a"], [0, "#2b0910"], [240, "#3a0c15"], [300, "#2a1016"], [800, "#211220"], [1400, "#17142c"], [SPITZE - 10, "#121638"], [SPITZE + 10, "#0d1640"], [2600, "#070a22"], [4000, "#03040c"]];

  // Wie weit die Zeltbahnen auseinander stehen (Faktor): in der Kuppel
  // laufen sie zur Spitze zusammen.
  const bahnFaktor = (h) => (h < KUPPEL_AB ? 1 : clamp(1 - 0.88 * ((h - KUPPEL_AB) / (SPITZE - KUPPEL_AB)) ** 1.3, 0.12, 1));

  const kacheln = new Map();
  function kachel(j) {
    let b = kacheln.get(j);
    if (b) return b;
    b = document.createElement("canvas");
    b.width = view.pw;
    b.height = KACHEL;
    zeltMalen(b.getContext("2d"), view.pw, KACHEL, j);
    kacheln.set(j, b);
    // Nur die nahen bleiben.
    if (kacheln.size > 10) {
      let weit = null;
      for (const k of kacheln.keys()) if (weit === null || Math.abs(k - j) > Math.abs(weit - j)) weit = k;
      kacheln.delete(weit);
    }
    return b;
  }

  function zeltMalen(q, w, h, j) {
    const m = view.m;
    const yb0 = (j * KACHEL) / m;           // unten (hintere cm)
    const yb1 = ((j + 1) * KACHEL) / m;     // oben
    const hw0 = yb0 / P_ZELT, hw1 = yb1 / P_ZELT;
    const LY = (yb) => (yb1 - yb) * m;      // wo eine hintere Höhe in der Kachel liegt
    const LX = (xb) => view.mx + xb * m;
    const HY = (hw) => LY(hw * P_ZELT);     // … und eine Welt-Höhe
    const breit = w / m / 2 + 2;            // so weit reicht die Kachel links und rechts (cm)
    // Der Grund.
    const gr = q.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, verlauf(ZELT_GRUND, hw1));
    gr.addColorStop(1, verlauf(ZELT_GRUND, hw0));
    q.fillStyle = gr;
    q.fillRect(0, 0, w, h);
    const sieht = (a, b) => b >= hw0 - 40 && a <= hw1 + 40;

    // Der Samtvorhang: Falten, unten Fransen, oben die Schabracke aus Gold.
    if (sieht(-100, VORHANG_BIS + 30)) {
      const fb = 2.6;
      const y0 = HY(VORHANG_BIS + 10), y1 = h;
      for (let x = -Math.ceil(breit / fb) * fb; x < breit; x += fb) {
        const f = q.createLinearGradient(LX(x), 0, LX(x + fb), 0);
        f.addColorStop(0, "rgba(10,0,4,0.55)");
        f.addColorStop(0.35, "rgba(190,40,60,0.22)");
        f.addColorStop(0.55, "rgba(230,80,90,0.16)");
        f.addColorStop(1, "rgba(10,0,4,0.5)");
        q.fillStyle = f;
        q.fillRect(LX(x), Math.max(0, y0), fb * m + 1, y1 - Math.max(0, y0));
      }
      // Die Schabracke: Bögen aus Samt mit Goldborte und Quasten.
      const yv = HY(VORHANG_BIS);
      if (yv > -4 * m && yv < h + 4 * m) {
        const bb = 4.2;
        for (let x = -Math.ceil(breit / bb) * bb; x < breit; x += bb) {
          q.fillStyle = SAMT;
          q.beginPath();
          q.moveTo(LX(x), yv - 2.2 * m);
          q.lineTo(LX(x + bb), yv - 2.2 * m);
          q.lineTo(LX(x + bb), yv - 0.4 * m);
          q.quadraticCurveTo(LX(x + bb / 2), yv + 1.6 * m, LX(x), yv - 0.4 * m);
          q.closePath();
          q.fill();
          q.strokeStyle = MESSING;
          q.lineWidth = Math.max(1, 0.22 * m);
          q.beginPath();
          q.moveTo(LX(x + bb), yv - 0.4 * m);
          q.quadraticCurveTo(LX(x + bb / 2), yv + 1.6 * m, LX(x), yv - 0.4 * m);
          q.stroke();
          // Die Quaste.
          q.fillStyle = MESSING_H;
          q.beginPath();
          q.moveTo(LX(x), yv - 0.4 * m);
          q.lineTo(LX(x) - 0.3 * m, yv + 0.9 * m);
          q.lineTo(LX(x) + 0.3 * m, yv + 0.9 * m);
          q.closePath();
          q.fill();
        }
        q.fillStyle = "#2a0710";
        q.fillRect(0, yv - 3.4 * m, w, 1.2 * m);
        q.fillStyle = MESSING_D;
        q.fillRect(0, yv - 2.3 * m, w, 0.15 * m);
      }
      // Die Rampenlichter unten am Vorhang.
      const yr = HY(12);
      if (yr > -2 * m && yr < h + 2 * m) {
        q.globalCompositeOperation = "lighter";
        for (let x = -Math.ceil(breit / 3) * 3 + 1.5; x < breit; x += 3) {
          const r = q.createRadialGradient(LX(x), yr, 0, LX(x), yr, 2.2 * m);
          r.addColorStop(0, "rgba(255,200,120,0.55)");
          r.addColorStop(0.25, "rgba(255,150,80,0.18)");
          r.addColorStop(1, "rgba(255,120,60,0)");
          q.fillStyle = r;
          q.fillRect(LX(x) - 2.2 * m, yr - 2.2 * m, 4.4 * m, 4.4 * m);
        }
        q.globalCompositeOperation = "source-over";
      }
      // Zwei Scheinwerferkegel, die sich über der Manege kreuzen.
      q.globalCompositeOperation = "lighter";
      for (const s of [-1, 1]) {
        const ax = LX(s * 17), ay = HY(VORHANG_BIS - 20);
        const ex = LX(-s * 3), ey = HY(-20);
        const kg = q.createLinearGradient(ax, ay, ex, ey);
        kg.addColorStop(0, "rgba(255,240,200,0.22)");
        kg.addColorStop(0.6, "rgba(255,220,160,0.08)");
        kg.addColorStop(1, "rgba(255,210,150,0.02)");
        q.fillStyle = kg;
        q.beginPath();
        q.moveTo(ax - 0.5 * m, ay);
        q.lineTo(ax + 0.5 * m, ay);
        q.lineTo(ex + 6 * m, ey);
        q.lineTo(ex - 6 * m, ey);
        q.closePath();
        q.fill();
      }
      q.globalCompositeOperation = "source-over";
    }

    // Die Zeltbahnen: rot und cremeweiss, im Dunkeln; in der Kuppel laufen
    // sie zur Spitze zusammen.
    if (sieht(VORHANG_BIS, SPITZE)) {
      const bb = 3.4;
      const n = Math.ceil(breit / bb) + 2;
      const schritte = 8;
      const ha = Math.max(hw0, VORHANG_BIS + 10), hb = Math.min(hw1, SPITZE);
      if (hb > ha) {
        for (let i = -n; i < n; i += 1) {
          q.fillStyle = i % 2 === 0 ? "rgba(150,26,40,0.5)" : "rgba(222,206,180,0.16)";
          q.beginPath();
          for (let k = 0; k <= schritte; k += 1) {
            const hh = ha + ((hb - ha) * k) / schritte;
            const x = LX(i * bb * bahnFaktor(hh));
            if (k === 0) q.moveTo(x, HY(hh)); else q.lineTo(x, HY(hh));
          }
          for (let k = schritte; k >= 0; k -= 1) {
            const hh = ha + ((hb - ha) * k) / schritte;
            q.lineTo(LX((i + 1) * bb * bahnFaktor(hh)), HY(hh));
          }
          q.closePath();
          q.fill();
        }
        // Die Nähte.
        q.strokeStyle = "rgba(0,0,0,0.35)";
        q.lineWidth = Math.max(1, 0.08 * m);
        for (let i = -n; i <= n; i += 1) {
          q.beginPath();
          for (let k = 0; k <= schritte; k += 1) {
            const hh = ha + ((hb - ha) * k) / schritte;
            const x = LX(i * bb * bahnFaktor(hh));
            if (k === 0) q.moveTo(x, HY(hh)); else q.lineTo(x, HY(hh));
          }
          q.stroke();
        }
        // Nach oben wird es dunkler.
        const d = q.createLinearGradient(0, HY(ha), 0, HY(hb));
        const dunkel = (hh) => clamp((hh - VORHANG_BIS) / 1500, 0, 0.55);
        d.addColorStop(0, `rgba(8,4,16,${dunkel(ha)})`);
        d.addColorStop(1, `rgba(8,4,16,${dunkel(hb)})`);
        q.fillStyle = d;
        q.fillRect(0, HY(hb), w, HY(ha) - HY(hb));
      }
    }

    // Seile, Trapeze, Netz und Wimpel – zwischen Zeltwand und Kuppel.
    if (sieht(780, KUPPEL_AB + 200)) {
      // Das Netz.
      const n0 = 840, n1 = 880;
      if (sieht(n0, n1)) {
        q.strokeStyle = "rgba(230,220,200,0.22)";
        q.lineWidth = Math.max(1, 0.06 * m);
        const ma = 1.1;
        for (let x = -breit - 4; x < breit + 4; x += ma) {
          q.beginPath();
          q.moveTo(LX(x), HY(n1));
          q.lineTo(LX(x + (n1 - n0) * P_ZELT), HY(n0));
          q.moveTo(LX(x), HY(n0));
          q.lineTo(LX(x + (n1 - n0) * P_ZELT), HY(n1));
          q.stroke();
        }
        q.strokeStyle = "rgba(240,230,210,0.4)";
        q.lineWidth = Math.max(1, 0.12 * m);
        q.beginPath();
        q.moveTo(0, HY(n1));
        q.lineTo(w, HY(n1));
        q.stroke();
      }
      // Trapeze: zwei Seile von oben, eine Stange.
      for (let i = 0; i < 6; i += 1) {
        const r = zufallVon(9000 + i);
        const hh = 950 + i * 85;
        if (!sieht(hh - 10, hh + 200)) continue;
        const x = (r() - 0.5) * Math.min(2 * breit - 6, 26);
        const bw = 1.6 + r() * 0.8;
        q.strokeStyle = "rgba(210,190,150,0.55)";
        q.lineWidth = Math.max(1, 0.07 * m);
        q.beginPath();
        q.moveTo(LX(x - bw), 0); q.lineTo(LX(x - bw), HY(hh));
        q.moveTo(LX(x + bw), 0); q.lineTo(LX(x + bw), HY(hh));
        q.stroke();
        q.strokeStyle = "#6b4a2a";
        q.lineWidth = Math.max(2, 0.28 * m);
        q.lineCap = "round";
        q.beginPath();
        q.moveTo(LX(x - bw - 0.1), HY(hh));
        q.lineTo(LX(x + bw + 0.1), HY(hh));
        q.stroke();
        q.strokeStyle = MESSING;
        q.lineWidth = Math.max(1, 0.12 * m);
        q.beginPath();
        q.moveTo(LX(x - bw - 0.15), HY(hh)); q.lineTo(LX(x - bw + 0.2), HY(hh));
        q.moveTo(LX(x + bw - 0.2), HY(hh)); q.lineTo(LX(x + bw + 0.15), HY(hh));
        q.stroke();
        q.lineCap = "butt";
      }
      // Schräge Halteseile.
      q.strokeStyle = "rgba(200,180,140,0.3)";
      q.lineWidth = Math.max(1, 0.06 * m);
      for (let i = 0; i < 8; i += 1) {
        const r = zufallVon(7000 + i);
        const ha = 820 + i * 80, hb = ha + 260 + r() * 140;
        if (!sieht(ha, hb)) continue;
        const xa = (r() < 0.5 ? -1 : 1) * (breit + 2), xb = (r() - 0.5) * 10;
        q.beginPath();
        q.moveTo(LX(xa), HY(ha));
        q.lineTo(LX(xb), HY(hb));
        q.stroke();
      }
    }

    // Lichterketten (Zeltwand) und Wimpelketten (oben): Bögen quer übers Zelt.
    const KETTE_AB = 330, KETTE_ALLE = 72;
    const iA = Math.max(0, Math.floor((hw0 - 60 - KETTE_AB) / KETTE_ALLE));
    const iB = Math.floor((hw1 + 60 - KETTE_AB) / KETTE_ALLE);
    for (let i = iA; i <= iB; i += 1) {
      const hh = KETTE_AB + i * KETTE_ALLE;
      if (hh > SPITZE - 120) break;
      const wimpel = hh > 900;
      const r = zufallVon(5000 + i);
      const spann = wimpel ? 14 + r() * 6 : 9 + r() * 5;      // Abstand der Aufhängungen (cm hinten)
      const durch = wimpel ? 2.4 : 1.8;                        // Durchhang (cm hinten)
      const versatz = r() * spann;
      const fak = bahnFaktor(hh);
      q.lineWidth = Math.max(1, 0.07 * m);
      q.strokeStyle = wimpel ? "rgba(220,200,170,0.5)" : "rgba(60,40,30,0.9)";
      for (let x0 = -breit - spann + versatz - (breit % spann); x0 < breit + spann; x0 += spann) {
        const xa = x0 * fak, xb = (x0 + spann) * fak;
        const ya = hh * P_ZELT, yt = ya - durch;
        q.beginPath();
        q.moveTo(LX(xa), LY(ya));
        q.quadraticCurveTo(LX((xa + xb) / 2), LY(yt - durch), LX(xb), LY(ya));
        q.stroke();
        // Auf dem Bogen: Lämpchen oder Wimpel.
        const n = Math.max(3, Math.round((xb - xa) / (wimpel ? 1.3 : 1.15)));
        for (let k = 1; k < n; k += 1) {
          const u = k / n;
          const x = xa + (xb - xa) * u;
          const y = ya - 4 * durch * u * (1 - u);
          if (wimpel) {
            q.fillStyle = ["#c8323f", "#e7b43a", "#2f7bbf", "#3f9b5a", "#e9e0cc"][(k + i) % 5];
            q.globalAlpha = 0.75;
            q.beginPath();
            q.moveTo(LX(x - 0.45), LY(y + 0.05));
            q.lineTo(LX(x + 0.45), LY(y + 0.05));
            q.lineTo(LX(x), LY(y - 1.1));
            q.closePath();
            q.fill();
            q.globalAlpha = 1;
          } else {
            q.globalCompositeOperation = "lighter";
            const gx = LX(x), gy = LY(y - 0.25);
            const rg = q.createRadialGradient(gx, gy, 0, gx, gy, 1.4 * m);
            rg.addColorStop(0, "rgba(255,220,140,0.5)");
            rg.addColorStop(0.3, "rgba(255,170,80,0.14)");
            rg.addColorStop(1, "rgba(255,150,60,0)");
            q.fillStyle = rg;
            q.fillRect(gx - 1.4 * m, gy - 1.4 * m, 2.8 * m, 2.8 * m);
            q.globalCompositeOperation = "source-over";
            q.fillStyle = (k + i) % 3 === 0 ? "#fff0c0" : (k + i) % 3 === 1 ? "#ffd27a" : "#ffb0a0";
            q.beginPath();
            q.arc(gx, gy, Math.max(1.2, 0.2 * m), 0, TAU);
            q.fill();
          }
        }
      }
    }

    // Der Ring der Spitze – darüber der Himmel.
    if (sieht(SPITZE - 30, SPITZE + 30)) {
      const yr = HY(SPITZE);
      q.fillStyle = MESSING_D;
      q.fillRect(0, yr - 0.6 * m, w, 1.4 * m);
      q.fillStyle = MESSING;
      q.fillRect(0, yr - 0.6 * m, w, 0.45 * m);
      q.fillStyle = "rgba(255,240,200,0.5)";
      q.fillRect(0, yr - 0.55 * m, w, Math.max(1, 0.1 * m));
      // Nieten.
      q.fillStyle = MESSING_H;
      for (let x = -breit; x < breit; x += 1.5) {
        q.beginPath();
        q.arc(LX(x), yr + 0.35 * m, Math.max(1, 0.12 * m), 0, TAU);
        q.fill();
      }
    }

    // Sterne, und der Mond.
    if (hw1 > SPITZE) {
      const r = zufallVon(3100 + j);
      const n = Math.round((w / m) * (yb1 - yb0) * 0.09);
      for (let i = 0; i < n; i += 1) {
        const x = r() * w;
        const yb = yb0 + r() * (yb1 - yb0);
        if (yb / P_ZELT < SPITZE + 8) continue;
        const hell = 0.25 + r() * 0.75;
        q.fillStyle = `rgba(${220 + Math.round(r() * 35)},${220 + Math.round(r() * 35)},255,${hell})`;
        const rr = Math.max(0.8, (0.04 + r() * 0.07) * m);
        q.fillRect(x, LY(yb), rr, rr);
      }
      const mh = 2350;
      if (sieht(mh - 60, mh + 60)) {
        const mx = LX(Math.min(breit - 5, 9)), my = HY(mh);
        const rg = q.createRadialGradient(mx, my, 0, mx, my, 9 * m);
        rg.addColorStop(0, "rgba(255,250,220,0.35)");
        rg.addColorStop(0.3, "rgba(200,210,255,0.08)");
        rg.addColorStop(1, "rgba(160,180,255,0)");
        q.fillStyle = rg;
        q.fillRect(mx - 9 * m, my - 9 * m, 18 * m, 18 * m);
        q.fillStyle = "#fff6da";
        q.beginPath();
        q.arc(mx, my, 2.4 * m, 0, TAU);
        q.fill();
        q.fillStyle = verlauf(ZELT_GRUND, mh);
        q.beginPath();
        q.arc(mx + 0.9 * m, my - 0.5 * m, 2.1 * m, 0, TAU);
        q.fill();
      }
    }
  }

  // Ein Mast: Messing mit Zentimetern (innen) – ein Stück zu 10 cm, das immer
  // wieder aufgelegt wird.
  const MAST_B = 1.0;
  function mastBild(rechts) {
    const m = view.m;
    return bild(`mast${rechts ? 1 : 0}`, MAST_B * m + 2, 10 * m, (q, w, h) => {
      const gr = q.createLinearGradient(0, 0, w, 0);
      gr.addColorStop(0, rechts ? "#5a3a12" : "#3a2508");
      gr.addColorStop(rechts ? 0.25 : 0.55, MESSING_H);
      gr.addColorStop(rechts ? 0.5 : 0.75, MESSING);
      gr.addColorStop(1, rechts ? "#3a2508" : "#5a3a12");
      q.fillStyle = gr;
      q.fillRect(0, 0, w, h);
      // Zentimeter: kurz, jeder fünfte länger, an der Innenkante.
      q.fillStyle = "rgba(40,22,4,0.85)";
      for (let i = 0; i < 10; i += 1) {
        const y = Math.round(i * m);
        const l = (i % 5 === 0 ? 0.55 : 0.28) * m;
        q.fillRect(rechts ? 0 : w - l, y, l, Math.max(1, Math.round(0.07 * m)));
      }
    });
  }

  // Die Manege: Sägemehl, vorne die Bande aus Samt und Messing.
  function manegeBild() {
    const m = view.m;
    return bild("manege", view.pw, 9 * m, (q, w, h) => {
      const gr = q.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, "#d1a568");
      gr.addColorStop(0.35, "#a8763f");
      gr.addColorStop(1, "#4a2a12");
      q.fillStyle = gr;
      q.fillRect(0, 0, w, h);
      const r = zufallVon(77);
      for (let i = 0; i < (w * h) / 90; i += 1) {
        q.fillStyle = r() < 0.5 ? "rgba(255,230,170,0.35)" : "rgba(80,45,15,0.35)";
        const s = Math.max(1, r() * 0.16 * m);
        q.fillRect(r() * w, r() * h, s * 1.6, s);
      }
      // Die Bande.
      const y = 3.2 * m;
      q.fillStyle = SAMT_D;
      q.fillRect(0, y, w, 3.4 * m);
      const sg = q.createLinearGradient(0, y, 0, y + 3.4 * m);
      sg.addColorStop(0, "rgba(255,90,110,0.35)");
      sg.addColorStop(0.5, "rgba(160,20,40,0.15)");
      sg.addColorStop(1, "rgba(0,0,0,0.3)");
      q.fillStyle = sg;
      q.fillRect(0, y, w, 3.4 * m);
      q.fillStyle = MESSING;
      q.fillRect(0, y - 0.35 * m, w, 0.5 * m);
      q.fillStyle = "rgba(255,245,210,0.6)";
      q.fillRect(0, y - 0.32 * m, w, Math.max(1, 0.1 * m));
      // Sterne auf der Bande.
      q.fillStyle = MESSING_H;
      for (let x = view.mx % (4 * m) - 2 * m; x < w + 2 * m; x += 4 * m) {
        stern(q, x, y + 1.7 * m, 0.55 * m, 0.24 * m);
      }
    });
  }

  function stern(q, x, y, ra, ri) {
    q.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const w = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? ri : ra;
      q.lineTo(x + Math.cos(w) * r, y + Math.sin(w) * r);
    }
    q.closePath();
    q.fill();
  }

  // Eine Flamme (Tropfen: innen weiss, aussen rot) und ihr Schein.
  function flammeBild() {
    const m = view.m;
    return bild("flamme", 1.4 * m, 2.6 * m, (q, w, h) => {
      const cx = w / 2;
      const form = () => {
        q.beginPath();
        q.moveTo(cx, 0);
        q.bezierCurveTo(cx + w * 0.18, h * 0.3, cx + w * 0.5, h * 0.55, cx + w * 0.42, h * 0.78);
        q.bezierCurveTo(cx + w * 0.34, h * 1.0, cx - w * 0.34, h * 1.0, cx - w * 0.42, h * 0.78);
        q.bezierCurveTo(cx - w * 0.5, h * 0.55, cx - w * 0.18, h * 0.3, cx, 0);
        q.closePath();
      };
      const gr = q.createRadialGradient(cx, h * 0.78, 0, cx, h * 0.6, h * 0.62);
      gr.addColorStop(0, "#ffffff");
      gr.addColorStop(0.22, "#fff3a8");
      gr.addColorStop(0.5, "#ffb13b");
      gr.addColorStop(0.85, "#e8431c");
      gr.addColorStop(1, "rgba(200,30,10,0.4)");
      q.fillStyle = gr;
      form();
      q.fill();
    });
  }

  function scheinBild() {
    const m = view.m;
    const r = 4 * m;
    return bild("schein", 2 * r, 2 * r, (q, w) => {
      const gr = q.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      gr.addColorStop(0, "rgba(255,190,90,0.55)");
      gr.addColorStop(0.3, "rgba(255,140,50,0.2)");
      gr.addColorStop(1, "rgba(255,100,30,0)");
      q.fillStyle = gr;
      q.fillRect(0, 0, w, w);
    });
  }

  // Das Licht auf dem Floh: der Verfolger-Scheinwerfer.
  function spotBild() {
    const m = view.m;
    const r = 7 * m;
    return bild("spot", 2 * r, 2 * r, (q, w) => {
      const gr = q.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      gr.addColorStop(0, "rgba(255,246,220,0.32)");
      gr.addColorStop(0.45, "rgba(255,236,200,0.12)");
      gr.addColorStop(1, "rgba(255,230,190,0)");
      q.fillStyle = gr;
      q.fillRect(0, 0, w, w);
    });
  }

  // Unten: der Abgrund – wer dahinter fällt, ist weg.
  function abgrundBild() {
    const h = Math.round(3.2 * view.m) + (view.ph - view.by);
    return bild("abgrund", view.pw, h, (q, w) => {
      const gr = q.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, "rgba(10,2,6,0)");
      gr.addColorStop(0.55, "rgba(10,2,6,0.55)");
      gr.addColorStop(1, "rgba(6,0,3,0.92)");
      q.fillStyle = gr;
      q.fillRect(0, 0, w, h);
    });
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  let X = (x) => x;
  let Y = (y) => y;

  // Wo Floh und Bild gerade stehen (zwischen zwei Schritten).
  function orte() {
    const S = state.S;
    const kk = state.phase === "spiel" && !state.endet ? clamp(state.rest / K.TAKT_MS, 0, 1) : 1;
    const v = state.vor && state.phase === "spiel" ? state.vor : { fx: S.fx, fy: S.fy, cam: S.cam };
    return { fx: v.fx + (S.fx - v.fx) * kk, fy: v.fy + (S.fy - v.fy) * kk, cam: v.cam + (S.cam - v.cam) * kk };
  }

  function zeichneZelt(camR) {
    const m = view.m;
    const C = Math.round(camR * P_ZELT * m);
    const B = view.by;
    const j0 = Math.floor((B + C - view.ph) / KACHEL);
    const j1 = Math.floor((B + C) / KACHEL);
    for (let j = j0; j <= j1; j += 1) g.drawImage(kachel(j), 0, B + C - (j + 1) * KACHEL);
    // Die nächste Kachel schon malen, bevor sie ins Bild kommt.
    if (!kacheln.has(j1 + 1)) kachel(j1 + 1);
  }

  function zeichneMasten(camR) {
    const m = view.m;
    const yTop = camR + view.hoch + 1;
    const l = mastBild(false), r = mastBild(true);
    const xl = Math.round(X(-MAST_B)), xr = Math.round(X(K.W));
    for (let y = Math.floor((camR - 10) / 10) * 10; y < yTop; y += 10) {
      const py = Math.round(Y(y + 10));
      g.drawImage(l, xl, py, l.width, Math.round(Y(y)) - py);
      g.drawImage(r, xr, py, r.width, Math.round(Y(y)) - py);
    }
    // Ein Schild alle 50 cm.
    g.font = `700 ${Math.round(Math.max(9 * view.dpr, 0.62 * m))}px Georgia, "Times New Roman", serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (let y = Math.max(50, Math.ceil(camR / 50) * 50); y < yTop; y += 50) {
      const py = Y(y);
      const text = String(y);
      const bw = g.measureText(text).width + 0.4 * m, bh = Math.max(12 * view.dpr, 0.85 * m);
      // Ein Schildchen innen am Mast, mit einem Strich zur Marke.
      for (const [xs, s] of [[X(0) + bw / 2 + 1, 1], [X(K.W) - bw / 2 - 1, -1]]) {
        g.fillStyle = "rgba(42,7,16,0.85)";
        g.fillRect(xs - bw / 2, py - bh / 2, bw, bh);
        g.fillStyle = MESSING;
        g.fillRect(xs - bw / 2, py - bh / 2, bw, Math.max(1, 0.06 * m));
        g.fillRect(xs - bw / 2, py + bh / 2 - Math.max(1, 0.06 * m), bw, Math.max(1, 0.06 * m));
        g.fillStyle = MESSING_H;
        g.fillText(text, xs, py + 1);
        void s;
      }
    }
  }

  function zeichneManege(camR) {
    if (camR > 12) return;
    const m = view.m;
    const b = manegeBild();
    g.drawImage(b, 0, Math.round(Y(0.3)));
    // Das Podest: eine Trommel aus Samt und Messing.
    const x0 = X(K.W / 2 - K.PODEST_B), x1 = X(K.W / 2 + K.PODEST_B);
    const yo = Y(K.PODEST_Y), yu = Y(0);
    const sg = g.createLinearGradient(x0, 0, x1, 0);
    sg.addColorStop(0, SAMT_D);
    sg.addColorStop(0.4, "#c02a3e");
    sg.addColorStop(1, SAMT_D);
    g.fillStyle = sg;
    g.fillRect(x0, yo, x1 - x0, yu - yo);
    g.fillStyle = MESSING;
    g.fillRect(x0 - 0.1 * m, yu - 0.5 * m, x1 - x0 + 0.2 * m, 0.5 * m);
    g.fillRect(x0 - 0.15 * m, yo - 0.1 * m, x1 - x0 + 0.3 * m, 0.45 * m);
    g.fillStyle = "rgba(255,245,210,0.65)";
    g.fillRect(x0 - 0.15 * m, yo - 0.1 * m, x1 - x0 + 0.3 * m, Math.max(1, 0.1 * m));
    g.fillStyle = MESSING_H;
    stern(g, (x0 + x1) / 2, (yo + yu) / 2 + 0.1 * m, 0.8 * m, 0.35 * m);
  }

  // Die Hindernisse eines Abschnitts.
  function zeichneAbschnitt(A, ms, camR, hinten) {
    const m = view.m;
    for (const t of A.teile) {
      if (t.typ === "kapsel" && t.grund === "messer") { if (!hinten) zeichneMesser(t); }
      else if (t.typ === "kapsel" && t.stange) { if (hinten) zeichneLeuchter(t, camR); }
      else if (t.typ === "kapsel" && t.kerze) { if (hinten) zeichneKerze(t); }
      else if (t.typ === "kapsel" && t.halter) { if (hinten) zeichneHalter(t); }
      else if (t.typ === "kreis" && t.flamme) { if (!hinten) zeichneFlamme(t.x, t.y, t.r, t.x * 7.3 + t.y); }
      else if (t.typ === "keulen") { if (!hinten) zeichneKeulen(t, ms); else zeichneKeulenBahn(t); }
      else if (t.typ === "scheibe") { if (hinten) zeichneScheibe(t, ms); }
      else if (t.typ === "reifen") zeichneReifen(t, ms, hinten, camR);
    }
    void m;
  }

  function zeichneMesser(t) {
    const m = view.m;
    const s = t.s;              // −1: aus der linken Wand
    const xa = X(t.x0), xb = X(t.x1), y = Y(t.y0);
    const hb = 0.5 * m;         // halbe Breite der Klinge am Heft
    // Der Griff steckt in einer Messingschelle am Mast.
    const gl = 2.2 * m * -s;
    g.fillStyle = "#3b2414";
    g.fillRect(Math.min(xa, xa - gl), y - 0.32 * m, Math.abs(gl), 0.64 * m);
    g.fillStyle = MESSING;
    g.fillRect(xa - 0.25 * m, y - 0.55 * m, 0.5 * m, 1.1 * m);
    // Die Klinge: Silber mit Glanzkante.
    const kg = g.createLinearGradient(0, y - hb, 0, y + hb);
    kg.addColorStop(0, "#ffffff");
    kg.addColorStop(0.45, SILBER);
    kg.addColorStop(0.55, "#8b97a6");
    kg.addColorStop(1, "#5d6876");
    g.fillStyle = kg;
    g.beginPath();
    g.moveTo(xa, y - hb);
    g.lineTo(xb - s * 0.0, y - hb * 0.15);
    g.lineTo(xb, y + hb * 0.1);
    g.lineTo(xa, y + hb);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(255,255,255,0.8)";
    g.lineWidth = Math.max(1, 0.06 * m);
    g.beginPath();
    g.moveTo(xa, y - hb + 0.5);
    g.lineTo(xb, y - hb * 0.15);
    g.stroke();
  }

  function zeichneLeuchter(t, camR) {
    const m = view.m;
    const xa = X(t.x0), xb = X(t.x1), y = Y(t.y0);
    const xm = (xa + xb) / 2;
    // Das Seil hinauf aus dem Bild.
    g.strokeStyle = "rgba(200,180,140,0.7)";
    g.lineWidth = Math.max(1, 0.08 * m);
    g.beginPath();
    g.moveTo(xm, y);
    g.lineTo(xm, Y(camR + view.hoch + 2));
    g.moveTo(xm, y - 1.2 * m);
    g.lineTo(xa + 0.3 * m, y);
    g.moveTo(xm, y - 1.2 * m);
    g.lineTo(xb - 0.3 * m, y);
    g.stroke();
    const bg = g.createLinearGradient(0, y - 0.45 * m, 0, y + 0.45 * m);
    bg.addColorStop(0, MESSING_H);
    bg.addColorStop(0.5, MESSING);
    bg.addColorStop(1, MESSING_D);
    g.fillStyle = bg;
    g.beginPath();
    g.roundRect?.(xa, y - 0.4 * m, xb - xa, 0.8 * m, 0.4 * m);
    if (!g.roundRect) g.rect(xa, y - 0.4 * m, xb - xa, 0.8 * m);
    g.fill();
  }

  function zeichneKerze(t) {
    const m = view.m;
    const x = X(t.x0), y0 = Y(t.y0), y1 = Y(t.y1);
    const kg = g.createLinearGradient(x - 0.5 * m, 0, x + 0.5 * m, 0);
    kg.addColorStop(0, "#c9b48c");
    kg.addColorStop(0.4, "#fff6e0");
    kg.addColorStop(1, "#b39a70");
    g.fillStyle = kg;
    g.fillRect(x - 0.5 * m, y1, 1.0 * m, y0 - y1);
    // Ein Wachstropfen und der Docht.
    g.fillStyle = "#fff8ea";
    g.beginPath();
    g.ellipse(x + 0.25 * m, y1 + 0.4 * m, 0.16 * m, 0.4 * m, 0, 0, TAU);
    g.fill();
    g.strokeStyle = "#2a1a10";
    g.lineWidth = Math.max(1, 0.08 * m);
    g.beginPath();
    g.moveTo(x, y1);
    g.lineTo(x, y1 - 0.35 * m);
    g.stroke();
  }

  function zeichneHalter(t) {
    const m = view.m;
    g.strokeStyle = MESSING;
    g.lineWidth = Math.max(2, 0.3 * m);
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(X(t.x0), Y(t.y0));
    g.lineTo(X(t.x1), Y(t.y1));
    g.stroke();
    // Die Fackel: ein Holzstab mit Pech.
    g.strokeStyle = "#4a2c14";
    g.lineWidth = Math.max(2, 0.45 * m);
    g.beginPath();
    g.moveTo(X(t.x1), Y(t.y1 - 0.6));
    g.lineTo(X(t.x1), Y(t.y1 + 1.2));
    g.stroke();
    g.fillStyle = "#1c120c";
    g.beginPath();
    g.ellipse(X(t.x1), Y(t.y1 + 1.2), 0.42 * m, 0.3 * m, 0, 0, TAU);
    g.fill();
    g.lineCap = "butt";
  }

  // Eine Flamme mit Schein; r: wie gross sie trifft (cm).
  function zeichneFlamme(x, y, r, phase) {
    const m = view.m;
    const t = state.zeit;
    const fl = ruhig() ? 0 : Math.sin(t * 13 + phase) * 0.08 + Math.sin(t * 21 + phase * 1.7) * 0.05;
    const sc = scheinBild();
    const sr = (2.2 + r * 1.6) * m * (1 + fl);
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.85;
    g.drawImage(sc, X(x) - sr, Y(y) - sr, 2 * sr, 2 * sr);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    const fb = flammeBild();
    const w = r * 1.7 * m * (1 - fl * 0.5), h = r * 3.0 * m * (1 + fl);
    g.drawImage(fb, X(x) - w / 2 + fl * 0.4 * m, Y(y) - h * 0.72, w, h);
  }

  function zeichneKeulenBahn(t) {
    const m = view.m;
    g.fillStyle = "rgba(255,240,210,0.18)";
    const r = Math.max(1, 0.09 * m);
    for (let i = 0; i < 40; i += 1) {
      const o = kern.keulenOrt(t, 0, ((i / 40 - t.versatz) * t.T * 1000));
      g.fillRect(X(o.x) - r / 2, Y(o.y) - r / 2, r, r);
    }
  }

  function zeichneKeulen(t, ms) {
    const m = view.m;
    for (let i = 0; i < t.n; i += 1) {
      const o = kern.keulenOrt(t, i, ms);
      // Die Keule dreht sich zweimal je Bogen.
      const w = o.s * TAU * 2 + i;
      g.save();
      g.translate(X(o.x), Y(o.y));
      g.rotate(w);
      const L = 1.6 * m;
      g.fillStyle = "#f4efe6";
      g.beginPath();
      g.ellipse(0, -0.35 * L, 0.36 * L, 0.6 * L, 0, 0, TAU);
      g.fill();
      g.fillRect(-0.12 * L, 0, 0.24 * L, 0.75 * L);
      g.beginPath();
      g.arc(0, 0.8 * L, 0.16 * L, 0, TAU);
      g.fill();
      g.fillStyle = i % 2 ? "#2f6fbf" : "#d23a46";
      g.fillRect(-0.34 * L, -0.45 * L, 0.68 * L, 0.16 * L);
      g.fillRect(-0.12 * L, 0.3 * L, 0.24 * L, 0.12 * L);
      g.restore();
    }
  }

  function zeichneScheibe(t, ms) {
    const m = view.m;
    const cx = X(t.x), cy = Y(t.y);
    // Die Achse aus der nächsten Wand.
    const wand = t.x < K.W / 2 ? X(0) : X(K.W);
    g.strokeStyle = MESSING_D;
    g.lineWidth = Math.max(2, 0.4 * m);
    g.beginPath();
    g.moveTo(wand, cy);
    g.lineTo(cx, cy);
    g.stroke();
    const w0 = kern.scheibeWinkel(t, ms) * TAU;
    // Die Klingen.
    for (let i = 0; i < t.n; i += 1) {
      const w = w0 + (i * TAU) / t.n;
      g.save();
      g.translate(cx, cy);
      g.rotate(-w);
      const a = t.rs * m, b = (t.rs + t.l) * m;
      const kg = g.createLinearGradient(0, -0.4 * m, 0, 0.4 * m);
      kg.addColorStop(0, "#ffffff");
      kg.addColorStop(0.5, SILBER);
      kg.addColorStop(1, "#6b7684");
      g.fillStyle = kg;
      g.beginPath();
      g.moveTo(a - 0.2 * m, -0.42 * m);
      g.lineTo(b - 0.6 * m, -0.3 * m);
      g.lineTo(b, 0);
      g.lineTo(b - 0.6 * m, 0.3 * m);
      g.lineTo(a - 0.2 * m, 0.42 * m);
      g.closePath();
      g.fill();
      g.restore();
    }
    // Die Scheibe: eine Zielscheibe aus Holz.
    const ringe = ["#f1e4c8", SAMT, "#f1e4c8", SAMT, MESSING];
    ringe.forEach((f, i) => {
      g.fillStyle = f;
      g.beginPath();
      g.arc(cx, cy, t.rs * m * (1 - i * 0.2), 0, TAU);
      g.fill();
    });
    g.strokeStyle = "#3b2414";
    g.lineWidth = Math.max(1, 0.15 * m);
    g.beginPath();
    g.arc(cx, cy, t.rs * m, 0, TAU);
    g.stroke();
    // Ein Strich, damit man das Drehen sieht.
    g.strokeStyle = "rgba(40,20,10,0.5)";
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(-w0) * t.rs * m, cy + Math.sin(-w0) * t.rs * m);
    g.stroke();
  }

  // Ein Feuerreifen: flach hängend, von vorn etwas von unten gesehen. Die
  // hintere Hälfte vor dem Floh gemalt (hinten), die vordere danach.
  function zeichneReifen(t, ms, hinten, camR) {
    const m = view.m;
    const cx = X(kern.reifenX(t, ms)), cy = Y(t.y);
    const a = t.a * m, b = 1.1 * m;
    if (hinten) {
      // Die Ketten hinauf.
      g.strokeStyle = "rgba(190,170,130,0.6)";
      g.lineWidth = Math.max(1, 0.07 * m);
      g.beginPath();
      g.moveTo(cx - a, cy);
      g.lineTo(cx - a * 0.4, Y(camR + view.hoch + 2));
      g.moveTo(cx + a, cy);
      g.lineTo(cx + a * 0.4, Y(camR + view.hoch + 2));
      g.stroke();
      // Der Schein.
      const sc = scheinBild();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.7;
      g.drawImage(sc, cx - a * 1.5, cy - a * 0.9, a * 3, a * 1.8);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    }
    // Der Ring (halb): Messing.
    g.strokeStyle = MESSING;
    g.lineWidth = Math.max(2, t.r * 0.9 * m);
    g.beginPath();
    g.ellipse(cx, cy, a, b, 0, hinten ? Math.PI : 0, hinten ? TAU : Math.PI);
    g.stroke();
    g.strokeStyle = hinten ? "rgba(90,60,20,0.6)" : "rgba(255,240,200,0.6)";
    g.lineWidth = Math.max(1, 0.12 * m);
    g.beginPath();
    g.ellipse(cx, cy, a, b, 0, hinten ? Math.PI : 0, hinten ? TAU : Math.PI);
    g.stroke();
    // Flammen ringsum.
    const n = Math.max(8, Math.round(t.a * 2.2));
    for (let i = 0; i < n; i += 1) {
      const w = (i / n) * TAU + 0.2;
      const s = Math.sin(w);
      if (hinten ? s > 0 : s <= 0) continue;
      const fx = kern.reifenX(t, ms) + Math.cos(w) * t.a;
      const fy = t.y - s * 1.1 * 1 / 1;
      zeichneFlammeKlein(fx, fy, i * 1.9);
    }
  }

  function zeichneFlammeKlein(x, y, phase) {
    const m = view.m;
    const fl = ruhig() ? 0 : Math.sin(state.zeit * 15 + phase) * 0.12;
    const fb = flammeBild();
    const w = 0.85 * m, h = 1.6 * m * (1 + fl);
    g.drawImage(fb, X(x) - w / 2, Y(y) - h * 0.82, w, h);
  }

  // Der Faden: ein glänzender Seidenfaden zwischen zwei Messingnadeln.
  function zeichneFaden(f, alpha = 1, kurz = false) {
    const m = view.m;
    const xa = X(f.x0), ya = Y(f.y0), xb = X(f.x1), yb = Y(f.y1);
    g.lineCap = "round";
    g.globalAlpha = alpha * (kurz ? 0.45 : 1);
    if (!kurz) {
      g.strokeStyle = "rgba(255,220,150,0.28)";
      g.lineWidth = Math.max(3, 0.5 * m);
      g.beginPath();
      g.moveTo(xa, ya);
      g.lineTo(xb, yb);
      g.stroke();
    }
    g.strokeStyle = FADEN;
    g.lineWidth = Math.max(1.5, 0.13 * m);
    g.setLineDash(kurz ? [0.3 * m, 0.3 * m] : []);
    g.beginPath();
    g.moveTo(xa, ya);
    g.lineTo(xb, yb);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = MESSING_H;
    for (const [x, y] of [[xa, ya], [xb, yb]]) {
      g.beginPath();
      g.arc(x, y, Math.max(2, 0.2 * m), 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    g.lineCap = "butt";
  }

  // Der Faden, der eben getragen hat: Er schwingt kurz nach und vergeht.
  function zeichneTwang() {
    const T = state.twang;
    if (!T) return;
    const t = state.zeit - T.t0;
    if (t > 0.32) { state.twang = null; return; }
    const m = view.m;
    const k = 1 - t / 0.32;
    const aus = Math.sin(t * 70) * k * 0.9;
    const mx = T.x0 + (T.x1 - T.x0) * T.s - T.nx * aus;
    const my = T.y0 + (T.y1 - T.y0) * T.s - T.ny * aus;
    g.globalAlpha = k;
    g.strokeStyle = FADEN;
    g.lineWidth = Math.max(1.5, 0.12 * m);
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(X(T.x0), Y(T.y0));
    g.quadraticCurveTo(X(mx), Y(my), X(T.x1), Y(T.y1));
    g.stroke();
    g.globalAlpha = 1;
    g.lineCap = "butt";
  }

  function zeichneFaeden() {
    const S = state.S;
    if (S.faden) zeichneFaden(S.faden);
    const Z = S.zug;
    // Ein Strich, der noch zu kurz ist: gestrichelt.
    if (Z && !Z.gespannt && !Z.verbraucht) zeichneFaden({ x0: Z.x0, y0: Z.y0, x1: Z.x1, y1: Z.y1 }, 1, true);
    // Vom Faden zum Finger, wenn er weiter zieht, als der Faden reicht.
    if (Z && S.faden && S.faden.zug && !Z.verbraucht && state.phase === "spiel" && zeiger.da) {
      const w = weltVon(zeiger.x, zeiger.y, zeiger.cam);
      const dx = w.x - S.faden.x1, dy = w.y - S.faden.y1;
      if (dx * dx + dy * dy > 0.6) {
        const m = view.m;
        g.fillStyle = "rgba(255,243,210,0.4)";
        const r = Math.max(1.5, 0.1 * m);
        const l = Math.hypot(dx, dy);
        for (let u = 0.6; u < l; u += 0.5) g.fillRect(X(S.faden.x1 + (dx * u) / l) - r / 2, Y(S.faden.y1 + (dy * u) / l) - r / 2, r, r);
      }
    }
    zeichneTwang();
  }

  // Wohin der Floh fliegt: Punkte bis zum Faden und ein Stück danach.
  function zeichneVorschau() {
    const V = state.vorschau;
    if (!V) return;
    const m = view.m;
    const r = Math.max(1.5, 0.13 * m);
    V.punkte.forEach(([x, y], i) => {
      if (i < V.ab) return;
      const k = 1 - (i - V.ab) / 18;
      g.globalAlpha = clamp(k, 0, 1) * 0.55;
      g.fillStyle = V.ende && i === V.punkte.length - 1 ? "#ff7a6a" : FADEN;
      g.beginPath();
      g.arc(X(x), Y(y), r, 0, TAU);
      g.fill();
    });
    g.globalAlpha = 1;
  }

  // Der Floh. Lokal in cm (y nach unten), mit FLOH vergrössert, schaut nach
  // rechts (blick −1: gespiegelt). steigt: die Beine angezogen.
  function zeichneFloh(x, y, o = {}) {
    const m = view.m;
    const { blick = 1, kipp = 0, steigt = true, quetsch = 0, alpha = 1, farbe = null, hut = true, verkohlt = false, auge = 1 } = o;
    g.save();
    g.globalAlpha = alpha;
    g.translate(X(x), Y(y));
    g.rotate(kipp);
    g.scale(blick * m * FLOH * (1 + quetsch * 0.25), m * FLOH * (1 - quetsch * 0.22));
    const lw = 0.06;
    // Die Hinterbeine: gross, mit Knie.
    const bein = (hx, hy, kx, ky, fx, fy, dick) => {
      g.strokeStyle = verkohlt ? "#1a1412" : farbe || "#5a3018";
      g.lineWidth = dick;
      g.lineCap = "round";
      g.lineJoin = "round";
      g.beginPath();
      g.moveTo(hx, hy);
      g.lineTo(kx, ky);
      g.lineTo(fx, fy);
      g.stroke();
    };
    if (steigt) {
      bein(-0.15, 0.2, -0.55, -0.2, -0.75, 0.42, 0.13);
      bein(0.1, 0.25, -0.2, 0.1, -0.35, 0.5, 0.09);
    } else {
      bein(-0.15, 0.2, -0.6, 0.05, -0.45, 0.75, 0.13);
      bein(0.1, 0.25, -0.05, 0.45, 0.05, 0.75, 0.09);
    }
    bein(0.32, 0.18, 0.5, 0.45, 0.58, 0.68, 0.07);
    // Der Leib: glänzend braun, mit Ringen.
    const lg = g.createLinearGradient(0, -0.5, 0, 0.5);
    if (verkohlt) {
      lg.addColorStop(0, "#3a3432");
      lg.addColorStop(1, "#0c0a0a");
    } else if (farbe) {
      lg.addColorStop(0, "#ffffff");
      lg.addColorStop(0.35, farbe);
      lg.addColorStop(1, farbe);
    } else {
      lg.addColorStop(0, "#b8743e");
      lg.addColorStop(0.35, "#7a4020");
      lg.addColorStop(1, "#2e170a");
    }
    g.fillStyle = lg;
    g.beginPath();
    g.ellipse(-0.08, 0.02, 0.6, 0.44, -0.3, 0, TAU);
    g.fill();
    g.strokeStyle = "rgba(20,8,2,0.45)";
    g.lineWidth = lw;
    for (const sx of [-0.42, -0.2, 0.02]) {
      g.beginPath();
      g.arc(sx + 0.75, 0.1, 0.78, Math.PI * 0.86, Math.PI * 1.12);
      g.stroke();
    }
    g.fillStyle = "rgba(255,240,220,0.5)";
    g.beginPath();
    g.ellipse(-0.2, -0.22, 0.22, 0.08, -0.4, 0, TAU);
    g.fill();
    // Der Kopf.
    g.fillStyle = verkohlt ? "#221c1a" : farbe || "#6a361a";
    g.beginPath();
    g.ellipse(0.46, -0.22, 0.27, 0.24, -0.2, 0, TAU);
    g.fill();
    // Rüssel und Fühler.
    g.strokeStyle = verkohlt ? "#1a1412" : farbe || "#3a1c0c";
    g.lineWidth = 0.05;
    g.beginPath();
    g.moveTo(0.66, -0.12);
    g.quadraticCurveTo(0.8, 0.05, 0.74, 0.22);
    g.moveTo(0.5, -0.42);
    g.quadraticCurveTo(0.6, -0.75, 0.88, -0.78);
    g.stroke();
    // Das Auge.
    if (auge > 0) {
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.ellipse(0.56, -0.27, 0.12, 0.12 * auge, 0, 0, TAU);
      g.fill();
      g.fillStyle = "#111";
      g.beginPath();
      g.arc(0.6, -0.27, 0.06 * Math.max(0.3, auge), 0, TAU);
      g.fill();
    }
    // Der Zylinder.
    if (hut) zeichneHut(0.36, -0.44, -0.25, verkohlt);
    g.restore();
  }

  function zeichneHut(x, y, w, verkohlt = false) {
    g.save();
    g.translate(x, y);
    g.rotate(w);
    g.fillStyle = verkohlt ? "#0c0a0a" : "#141018";
    g.beginPath();
    g.ellipse(0, 0, 0.3, 0.07, 0, 0, TAU);
    g.fill();
    g.fillRect(-0.18, -0.4, 0.36, 0.4);
    g.beginPath();
    g.ellipse(0, -0.4, 0.18, 0.05, 0, 0, TAU);
    g.fill();
    g.fillStyle = verkohlt ? "#3a2222" : "#c8323f";
    g.fillRect(-0.18, -0.13, 0.36, 0.09);
    g.fillStyle = "rgba(255,255,255,0.22)";
    g.fillRect(-0.12, -0.38, 0.06, 0.34);
    g.restore();
  }

  function flohOptionen(S, t) {
    const seit = state.zeit - state.sprungT;
    const quetsch = seit < 0.14 && !ruhig() ? (1 - seit / 0.14) : 0;
    const kipp = clamp(S.vx / 90, -0.45, 0.45) * state.blick;
    // Blinzeln alle paar Sekunden.
    const b = (t * 0.37) % 1;
    const auge = b < 0.03 ? 0.15 : 1;
    return { blick: state.blick, kipp, steigt: S.vy > 0, quetsch, auge };
  }

  function zeichneVerlust() {
    const V = state.verlust;
    const S = state.S;
    zeichneFloh(V.x, V.y, { blick: state.blick, kipp: V.w, steigt: false, hut: !V.hut, verkohlt: V.verkohlt, auge: V.verkohlt ? 0.1 : 1 });
    if (V.hut) {
      const m = view.m;
      g.save();
      g.translate(X(V.hut.x), Y(V.hut.y));
      g.scale(m * FLOH, m * FLOH);
      zeichneHut(0, 0, V.hut.w, V.verkohlt);
      g.restore();
    }
    void S;
  }

  // Staub, der im Licht schwebt – in einer eigenen Ebene zwischen Zelt und
  // Manege (P_STAUB), die nur dort neu gesät wird, wo sie aus dem Bild geht.
  const P_STAUB = 0.6;
  const staeubchen = [];
  function zeichneStaub(camR) {
    const m = view.m;
    const unten = camR * P_STAUB - 1, oben = camR * P_STAUB + view.hoch + 1, h = oben - unten;
    const n = ruhig() ? 10 : 30;
    while (staeubchen.length < n) staeubchen.push({ x: (Math.random() - 0.5) * 2 * view.halbB, y: unten + Math.random() * h, r: 0.04 + Math.random() * 0.06, ph: Math.random() * TAU });
    const t = state.zeit;
    for (const d of staeubchen) {
      if (d.y < unten) { d.y += h; d.x = (Math.random() - 0.5) * 2 * view.halbB; }
      else if (d.y > oben) d.y -= h;
      const x = view.mx + (d.x + Math.sin(t * 0.5 + d.ph) * 0.8) * m;
      const y = view.by - (d.y + Math.sin(t * 0.3 + d.ph * 2) * 0.5 - camR * P_STAUB) * m;
      g.globalAlpha = 0.18 + 0.22 * (0.5 + 0.5 * Math.sin(t * 1.3 + d.ph * 3));
      g.fillStyle = "#ffe9c4";
      const r = Math.max(1, d.r * m);
      g.fillRect(x, y, r, r);
    }
    g.globalAlpha = 1;
  }

  function zeichneTeile() {
    const m = view.m;
    for (const t of state.teile) {
      const k = clamp(t.leben / t.max, 0, 1);
      const x = X(t.x), y = Y(t.y), r = Math.max(1, t.r * m);
      if (t.art === "funke") {
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = k;
        g.fillStyle = t.farbe;
        g.fillRect(x - r / 2, y - r / 2, r, r);
        g.globalCompositeOperation = "source-over";
      } else if (t.art === "rauch") {
        g.globalAlpha = k * 0.45;
        g.fillStyle = t.farbe;
        g.beginPath();
        g.arc(x, y, r, 0, TAU);
        g.fill();
      } else if (t.art === "faser") {
        g.globalAlpha = k * 0.9;
        g.strokeStyle = t.farbe;
        g.lineWidth = Math.max(1, 0.06 * m);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(t.w) * r, y + Math.sin(t.w) * r);
        g.stroke();
      } else {
        g.globalAlpha = Math.min(1, k * 2);
        g.fillStyle = t.farbe;
        g.save();
        g.translate(x, y);
        g.rotate(t.w);
        g.fillRect(-r, -r * 0.5, 2 * r, r);
        g.restore();
      }
    }
    g.globalAlpha = 1;
    // «+30» über dem Reifen.
    for (const s of state.schilder) {
      const k = clamp(s.leben / s.max, 0, 1);
      g.globalAlpha = Math.min(1, k * 2.5);
      g.font = `italic 700 ${Math.max(14, Math.round(0.9 * m))}px Georgia, "Times New Roman", serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineWidth = Math.max(2, 0.18 * m);
      g.strokeStyle = "rgba(40,10,0,0.8)";
      g.strokeText(s.text, X(s.x), Y(s.y));
      g.fillStyle = MESSING_H;
      g.fillText(s.text, X(s.x), Y(s.y));
    }
    g.globalAlpha = 1;
  }

  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const S = state.S;
    orte.forEach((o) => {
      if (o.ziel) return;
      const x = o.a / 2, y = o.b / 2;
      zeichneFloh(x, y, { blick: (o.da || 0) < 0 ? -1 : 1, steigt: (o.db || 0) > 0, alpha: 0.4 * o.blass, farbe: o.farbe, hut: true });
    });
    const dpr = view.dpr;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    window.LernappGeist.namen(g, orte.map((o) => {
      const d = Math.round(o.b / 2 - S.fy);
      return { ...o, sx: X(o.a / 2) / dpr, sy: Y(o.b / 2 + 2.2) / dpr, weit: d ? `${d > 0 ? "+" : ""}${d} cm` : "" };
    }), { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  // Für Neue, solange kein Faden gespannt war: ein Strich unter dem Floh,
  // den ein Finger zieht.
  function zeichneHilfe(fx, fy) {
    const S = state.S;
    if (S.faeden > 0 || state.endet || state.phase === "zuschauen" || state.autopilot) return;
    const m = view.m;
    const t = state.zeit % 1.6;
    const u = clamp(t / 0.9, 0, 1);
    const y = K.PODEST_Y + 9;
    const x0 = K.W / 2 - 5, x1 = K.W / 2 + 5;
    g.globalAlpha = 0.55 * (t < 1.3 ? 1 : 1 - (t - 1.3) / 0.3);
    g.strokeStyle = FADEN;
    g.lineWidth = Math.max(1.5, 0.12 * m);
    g.setLineDash([0.35 * m, 0.3 * m]);
    g.beginPath();
    g.moveTo(X(x0), Y(y));
    g.lineTo(X(x0 + (x1 - x0) * u), Y(y));
    g.stroke();
    g.setLineDash([]);
    // Der Finger: ein Kreis, der zieht.
    g.fillStyle = "rgba(255,255,255,0.8)";
    g.beginPath();
    g.arc(X(x0 + (x1 - x0) * u), Y(y), Math.max(8, 0.7 * m), 0, TAU);
    g.fill();
    g.globalAlpha = 1;
    void fx; void fy;
  }

  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    const S = state.S, m = view.m;
    const wackel = ruhig() ? 0 : state.stoss * 0.12 * m;
    const dx = wackel ? Math.round(Math.sin(state.zeit * 71) * wackel) : 0;
    const dy = wackel ? Math.round(Math.cos(state.zeit * 57) * wackel) : 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    const o = orte();
    const camR = o.cam;
    view.camR = camR;
    X = (x) => view.mx + (x - K.W / 2) * m + dx;
    Y = (y) => view.by - (y - camR) * m + dy;
    zeichneZelt(camR);
    // Der Verfolger-Scheinwerfer auf dem Floh.
    const fx = state.verlust ? state.verlust.x : o.fx, fy = state.verlust ? state.verlust.y : o.fy;
    const sp = spotBild();
    g.globalCompositeOperation = "lighter";
    g.drawImage(sp, X(fx) - sp.width / 2, Y(fy) - sp.height / 2);
    g.globalCompositeOperation = "source-over";
    zeichneStaub(camR);
    zeichneManege(camR);
    // Was im Bild ist: die Abschnitte von unten bis oben.
    const kA = Math.max(0, Math.floor((camR - 12 - K.FREI) / K.HS));
    const kB = Math.floor((camR + view.hoch + 12 - K.FREI) / K.HS);
    kern.weltBis(S.W, K.FREI + (kB + 1) * K.HS);
    const ms = S.ms;
    for (let k = kA; k <= kB; k += 1) if (S.W.ab[k]) zeichneAbschnitt(S.W.ab[k], ms, camR, true);
    zeichneMasten(camR);
    zeichneGeister();
    zeichneVorschau();
    zeichneFaeden();
    // Der Floh.
    if (state.verlust) zeichneVerlust();
    else {
      const fo = flohOptionen(S, state.zeit);
      if (state.phase === "bereit") fo.steigt = false;
      zeichneFloh(o.fx, o.fy, fo);
    }
    for (let k = kA; k <= kB; k += 1) if (S.W.ab[k]) zeichneAbschnitt(S.W.ab[k], ms, camR, false);
    zeichneTeile();
    zeichneHilfe(o.fx, o.fy);
    // Unten der Abgrund.
    const ab = abgrundBild();
    g.drawImage(ab, 0, view.ph - ab.height);
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf auf seiner eigenen Welt: Der Zufall hält die
  // Saat (geist.js, zuschauer), startRun baut damit dieselbe Welt, und der
  // Floh springt Schritt für Schritt neu – mit genau den Strichen, die der
  // Finger damals zog.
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
        const c = o ? Math.round(o.c) || 0 : 0;
        // Damals war hier Schluss (c = 2) – auch wenn der Floh hier noch
        // springt (eine sehr lange Aufzeichnung ist dünner).
        if (c === 2) { verlorenNach(S); break; }
        const e0 = S.ereignis.length;
        kern.eingabe(S, c);
        ereignisse(S, e0);
        state.ziel = { a: Math.round(S.fx * 2), b: Math.round(S.fy * 2), c };
      }
      merkeVor(S);
      kern.schritt(S);
      nachSchritt(S);
      n += 1;
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // Die Aufzeichnung sagt «hier war Schluss», der Lauf selbst noch nicht.
  function verlorenNach(S) {
    if (state.endet) return;
    kern.sturz(S, "tief");
    sturz("tief", true);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt: mit dem ersten Tipp – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los). Der Finger zählt schon jetzt:
  // Die erste Probe der Aufzeichnung ist er zur Spielzeit null.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    fingerLesen();
    gegner?.los();
    kulisseAn();
    ton("flohzirkus.los", { laut: 0.5 }, 0);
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
    state.punkte = state.S.punkte;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.rest = 0;
    state.ziel = { a: Math.round(state.S.fx * 2), b: Math.round(state.S.fy * 2), c: 0 };
    state.vor = null;
    state.teile = [];
    state.schilder = [];
    state.stoss = 0;
    state.verlust = null;
    state.sprungT = -9;
    state.twang = null;
    state.vorschau = null;
    state.blick = 1;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    fingerWeg();
    shell.setCount(state.punkte);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt flz-prompt", "");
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

  // Der Satz vor dem ersten Tipp.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const wie = state.beruehrung ? "Zieh einen Strich unter den Floh" : "Zieh mit gedrückter Maustaste einen Strich unter den Floh";
    const text = `${wie}: Der Faden federt ihn hoch – flach gespannt gerade hinauf, schräg zur Seite. Jeder Faden hält einen Sprung.`;
    if (promptEl.textContent !== text) promptEl.textContent = text;
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 2);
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
    tief: "Aus dem Bild gefallen",
    boden: "Ins Sägemehl gefallen",
    messer: "In ein Messer gesprungen",
    kerze: "An einer Kerze verbrannt",
    fackel: "An einer Fackel verbrannt",
    keule: "Von einer Keule getroffen",
    scheibe: "An der Messerscheibe hängen geblieben",
    reifen: "Am Rand des Feuerreifens verbrannt",
    zeit: "",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    fingerWeg();
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Gleich unter der Zahl, wie sie zustande kam: die Höhe in Zentimetern
    // und die Feuerreifen. Darunter, woran es endete, und die Sprünge.
    const S = state.S;
    const reifen = Math.max(0, Math.min(S.reifen, Math.floor(punkte / K.BONUS)));
    const hoehe = punkte - K.BONUS * reifen;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${hoehe} cm hoch`, punkte: hoehe },
        { was: `${reifen} ${reifen === 1 ? "Feuerreifen" : "Feuerreifen"}`, mal: `× ${K.BONUS}`, punkte: K.BONUS * reifen },
      ],
      detail: [
        GRUND_TEXT[state.grund] || "",
        `${S.spruenge} ${S.spruenge === 1 ? "Sprung" : "Sprünge"}`,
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
    title: "Flohzirkus",
    area: "geschwindigkeit",
    accent: "#E0A43A",
    accentDark: "#8f5f14",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "fleaCircus", fassung: "f1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "fleaCircus", host, art: "tempo", fassung: "f1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Finger, Maus, Stift: Ein Strich beginnt, wo er aufsetzt, und endet, wo
  // er loslässt. Nur ein Finger zählt.
  function zeigerSetzen(event) {
    const r = canvas.getBoundingClientRect();
    zeiger.x = event.clientX - r.left;
    zeiger.y = event.clientY - r.top;
    zeiger.art = event.pointerType || "touch";
  }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (!canvas || state.phase === "zuschauen" || state.phase === "ende" || state.endet) return;
    if (zeiger.da) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    zeigerSetzen(event);
    zeiger.da = true;
    zeiger.id = event.pointerId;
    zeiger.cam = view.camR;
    const w = weltVon(zeiger.x, zeiger.y, zeiger.cam);
    zeiger.warte.push({ unten: true, x: w.x, y: w.y });
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  host.addEventListener("pointermove", (event) => {
    if (event.pointerId !== zeiger.id || !zeiger.da) return;
    zeigerSetzen(event);
  });
  const loslassen = (event) => {
    if (event.pointerId !== zeiger.id || !zeiger.da) return;
    zeigerSetzen(event);
    zeiger.da = false;
    zeiger.id = null;
    if (state.endet || state.phase === "ende" || state.phase === "zuschauen") return;
    const w = weltVon(zeiger.x, zeiger.y, zeiger.cam);
    zeiger.warte.push({ unten: false, x: w.x, y: w.y });
  };
  window.addEventListener("pointerup", loslassen);
  window.addEventListener("pointercancel", loslassen);
  window.addEventListener("blur", () => {
    if (!zeiger.da) return;
    zeiger.da = false;
    zeiger.id = null;
    const w = weltVon(zeiger.x, zeiger.y, zeiger.cam);
    zeiger.warte.push({ unten: false, x: w.x, y: w.y });
  });

  // Leertaste oder Enter: nur zum Start – gespannt wird mit Finger oder Maus.
  document.addEventListener("keydown", (event) => {
    if (event.key !== " " && event.key !== "Enter") return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase !== "bereit" || shell.live) return;
    event.preventDefault();
    losGehts();
  });

  window.addEventListener("resize", () => { sicherPx = null; messen(); });
  window.addEventListener("orientationchange", () => { sicherPx = null; messen(); });
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Welt als Text: die ersten n Abschnitte – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const Wt = state.S.W;
    kern.weltBis(Wt, K.FREI + (n + 1) * K.HS);
    const z = (v) => Math.round(v * 10) / 10;
    return Wt.ab.slice(0, n).map((a) => [
      a.k, a.art,
      a.teile.map((t) => {
        if (t.typ === "kapsel") return `${t.grund[0]}${z(t.x0)},${z(t.y0)}-${z(t.x1)},${z(t.y1)}`;
        if (t.typ === "kreis") return `o${z(t.x)},${z(t.y)}`;
        if (t.typ === "keulen") return `K${z(t.y)}/${z(t.T)}/${t.n}`;
        if (t.typ === "scheibe") return `S${z(t.x)},${z(t.y)}/${t.n}`;
        return `R${z(t.x)},${z(t.y)}/${z(t.a)}/${z(t.amp)}`;
      }).join(" "),
    ].join(" ")).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappFlohzirkus = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot,
    // Wo ein Punkt der Welt gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({ x: X(x) / view.dpr, y: Y(y) / view.dpr }),
    weltVon,
    // Der eingebaute Pilot spielt (true, oder seine Art) oder der Finger (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
