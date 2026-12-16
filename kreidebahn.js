/*
 * kreidebahn.js – Kreidebahn.
 * ---------------------------------------------------------------------------
 * Eine Schiefertafel bei Nacht, darauf in Kreide ein Gebirge: Sterne, Mond,
 * Berge und Tannen, Felszacken von unten und Überhänge von oben. Ein
 * Schlitten mit Fahrer saust nach rechts – auf der Linie, die die Kreide vor
 * ihm zeichnet.
 *
 * Die Kreide steht in festem Abstand vor dem Schlitten (K.D) und hinterlässt
 * die Linie, auf der er gleich fährt. Gesteuert wird nur ihre Höhe – mit der
 * Höhe des Fingers. Der Finger kann irgendwo liegen, am besten links hinter
 * dem Schlitten: Dort verdeckt er nichts, was noch kommt. Halten heisst, die
 * Kreide liegt auf der Tafel und zeichnet; Loslassen heisst, sie ist
 * abgehoben – keine Linie, und der Schlitten springt über die Lücke. Am
 * Rechner Maustaste halten und bewegen, oder die Leertaste halten und mit den
 * Pfeiltasten hinauf und hinunter. Die Kreide geht nie aus.
 *
 * Steil heisst schnell, bergauf bremst. Wer zu wenig Schwung hat, bleibt
 * stehen und kippt. Ohne Linie fliegt der Schlitten; wer zu steil auf die
 * Linie prallt, gegen den Fels fährt oder unten aus der Tafel fällt, stürzt.
 * Kreide haftet nicht auf Fels: Eine Linie in den Fels bricht dort ab. Über
 * Zacken führt eine Rampe – oder ein Sprung; zwischen Zacken und Überhängen
 * hindurch führen enge Tore, Gassen und Slaloms. Und alle hundert Meter ist
 * die Tafel nass gewischt (K.NASS_*): Dort hält keine Kreide. Wer hinüber
 * will, holt vorher Schwung, zeichnet eine Schanze und landet dahinter auf
 * seiner eigenen Linie. Die nassen Stellen werden länger; ein Schild sagt
 * K.ANSAGE Meter vorher, wann und wie lang – in Metern, auf jedem Bildschirm
 * gleich.
 *
 * Punkte: jeder Meter einer, in der Luft zwei.
 *
 * Die Kamera folgt dem Schlitten nur waagrecht. Senkrecht steht die Tafel
 * still – genauer: Sie fällt mit dem Hang nach rechts ab (K.S0 bis K.S1), und
 * das Bild zeigt sie von dort aus. Eine ruhige Fingerhöhe zeichnet so eine
 * ruhige Höhe auf der Tafel, und eine Linie, die im Bild waagrecht liegt,
 * führt sanft bergab – sie trägt den Schlitten in gleichmässiger Fahrt.
 *
 * Gerechnet wird in festen Schritten (TAKT_MS) und in Metern, nur mit
 * Grundrechenarten und Wurzeln: dieselbe Saat (zufall.js – im Turnier für
 * alle dieselbe Welt) und derselbe Finger geben auf jedem Gerät dieselbe
 * Fahrt. Der Finger zählt alle drei Schritte (33 ms, im Takt der
 * Aufzeichnung): Die Aufzeichnung (geist.js) hält genau diese Höhen fest,
 * und wer einen Lauf anschaut, sieht ihn Schritt für Schritt neu entstehen.
 *
 * Die Gegner (geist.js) fahren als blasse Schlitten mit (a, b: wo ihr
 * Schlitten war, in Dezimetern; c: die Höhe des Fingers in Promille mal 8,
 * dazu 1 solange er lag und 4 nach dem Sturz).
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "kreidebahn") return;

  const host = document.querySelector("#kb-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Welt – wo die Felsen stehen und wie die Bahn liegt.
  // Wo die nassen Stellen sind, steht fest (alle K.NASS_ALLE Meter). Staub,
  // Sterne und Schraffuren nehmen Math.random oder feste Zahlen.
  const zufall = window.LernappZufall?.fuer?.("chalkTrack") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: die Welt, die Linie, der Schlitten und die Kreide – ohne Bild
  // und ohne Ton.
  function kernBauen(Z = {}) {
    const K = {
      // Die Tafel ist H hoch (Meter, von ihrem unteren Rand gemessen). Die
      // Kreide steht D vor dem Schlitten; VOR vor der Kreide wird die Welt
      // sichtbar – auf jedem Bildschirm gleich weit.
      H: 9, D: 4.5, VOR: 7,
      // Die Linie: alle DX ein Punkt, ab X0 (dort beginnt die Startrampe).
      DX: 0.1, X0: -16, RAMPE_BIS: 7, RAMPE_Y: 5.6, RAMPE_FALL: 0.077,
      // Ein Schritt dauert 11 ms; der Finger zählt alle EIN Schritte (33 ms).
      TAKT_MS: 11, EIN: 3,
      // Schwerkraft, Reibung der Kufen und Fahrtwind (je Quadrat des Tempos).
      G: 9.5, MU: 0.02, ZUG: 0.0105,
      // Der Hang: Die Tafel fällt nach rechts ab, erst mit S0, nach XS Metern
      // mit S1. Dazwischen wird er stetig steiler.
      S0: 0.1, S1: 0.17, XS: 800,
      // Die Kreide: so tief und so hoch steht sie höchstens; PEN_W, wie straff
      // sie dem Finger folgt (eine gedämpfte Feder, rad/s) – gleich nach der
      // Startrampe, AUSLAUF Meter lang, weicher (PEN_W0): Wo auch immer der
      // Finger liegt, die Linie biegt dorthin, statt eine Wand zu ziehen.
      PEN_MIN: 0.35, PEN_MAX: 8.65, PEN_W: 20, PEN_W0: 7, AUSLAUF: 3.5,
      // Der Schlitten: Bis SNAP über der Linie bleibt er an ihr; was weiter
      // als TOL darunter ist, unterfährt er. Prallt er schneller als VN_LAND
      // (aus der Luft) oder VN_WAND (auf der Linie) gegen sie, stürzt er.
      // Unter V_STEH bleibt er stehen und kippt. V_START ist der Anschub.
      // Unter TIEFE ist er aus der Tafel gefallen.
      SNAP: 0.03, TOL: 0.4, VN_LAND: 5.5, VN_WAND: 7.5, V_STEH: 0.5, V_START: 6, TIEFE: -0.9,
      // Wo er an Fels stösst: Kreise längs (t) und quer (n) zur Kufe, mit Radius.
      KREISE: [[0.62, 0.14, 0.13], [-0.6, 0.14, 0.13], [0.05, 0.55, 0.3], [-0.05, 1.02, 0.19]],
      HOCH: 1.25,
      // Die Welt: Die ersten EINSTIEG Meter sind frei, danach wird sie über
      // RAMPE Meter schwerer (q von 0 bis 1) – erst sanft, dann zügig (KURVE).
      EINSTIEG: 36, RAMPE: 440, KURVE: 1.15,
      // Der Anlauf vor jedem Hindernis (Meter): anfangs, zuletzt, dazu Streuung.
      ANLAUF0: 9, ANLAUF1: 2, STREU0: 4, STREU1: 2,
      // Wie viel Luft unter der Kufe (über dem Zacken) und über dem Kopf
      // (unter dem Überhang) die Bahn mindestens lässt: anfangs, zuletzt.
      FREI_U0: 1.5, FREI_U1: 0.5, FREI_O0: 1.7, FREI_O1: 0.55,
      // Die vorgeschlagene Bahn steigt höchstens so steil (im Bild) – bergauf
      // kostet Schwung.
      // Sie sucht eine mittlere Höhe (BAHN_MITTE, vor einer nassen Stelle
      // BAHN_HOCH), gestreut um BAHN_STREU.
      STEIG: 0.08, FALL: 0.7, BAHN_MIN: 1.4, BAHN_MAX: 7.2, BAHN_MITTE: 4.4, BAHN_HOCH: 5.4, BAHN_STREU: 2.6,
      // Die nassen Stellen: Ab NASS_AB alle NASS_ALLE Meter ist die Tafel
      // nass gewischt – dort hält keine Kreide. Die erste ist NASS_L0 lang,
      // jede weitere NASS_DL länger, höchstens NASS_L1. Davor bleibt so viel
      // frei (anfangs, zuletzt), danach NASS_FREI. Der Vorschlag davor: auf
      // Höhe, NASS_TAUCH Meter hinunter (NASS_TAUCH_S je Meter, im Bild), um
      // Schwung zu holen, dann eine Schanze (NASS_SCH_L lang, NASS_SCH_H
      // hoch); dahinter ein Landehang (NASS_HANG_L lang, NASS_HANG_H tief).
      NASS_AB: 100, NASS_ALLE: 100, NASS_L0: 4, NASS_DL: 0.5, NASS_L1: 9.5,
      NASS_ANLAUF0: 24, NASS_ANLAUF1: 13, NASS_FREI: 7,
      NASS_TAUCH: 10, NASS_TAUCH_S: 0.25, NASS_SCH_L: 3, NASS_SCH_H: 1, NASS_HANG_L: 4, NASS_HANG_H: 0.6,
      // Wie viel tiefer als der Absprung die vorgeschlagene Landung liegt
      // (am Ende der nassen Stelle): NASS_LANDE0, dazu NASS_LANDE_L je Meter.
      NASS_LANDE0: 1, NASS_LANDE_L: 0.06,
      // So weit vorher (Meter, vom Schlitten aus) steht das Schild «nass in … m».
      ANSAGE: 50,
      ...Z,
    };
    const { H, D, DX, X0 } = K;
    const DT = K.TAKT_MS / 1000;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, t) => a + (b - a) * t;

    // -------------------------------------------------------------------------
    // Der Hang: Wo die Tafel bei x liegt (ihr unterer Rand, in Metern über dem
    // Anfang) und wie steil sie dort fällt.
    // -------------------------------------------------------------------------
    const ds = K.S1 - K.S0;
    function hangBei(x) {
      if (x <= 0) return K.S0;
      if (x >= K.XS) return K.S1;
      return K.S0 + (ds * x) / K.XS;
    }
    const BASIS_XS = -(K.S0 * K.XS + (ds * K.XS) / 2);
    function basis(x) {
      if (x <= 0) return -K.S0 * x;
      if (x <= K.XS) return -(K.S0 * x + (ds * x * x) / (2 * K.XS));
      return BASIS_XS - K.S1 * (x - K.XS);
    }

    // -------------------------------------------------------------------------
    // Die nassen Stellen: fest, ohne Zufall – die k-te (ab null) beginnt bei
    // NASS_AB + k·NASS_ALLE und wird mit jeder länger.
    // -------------------------------------------------------------------------
    const nassX = (k) => K.NASS_AB + K.NASS_ALLE * k;
    const nassLang = (k) => Math.min(K.NASS_L1, K.NASS_L0 + K.NASS_DL * k);
    const nassStelle = (k) => ({ k, x0: nassX(k), x1: nassX(k) + nassLang(k), lang: nassLang(k) });
    // Die nächste nasse Stelle, die bei x noch nicht vorbei ist.
    function nassVor(x) {
      let k = Math.max(0, Math.floor((x - K.NASS_AB) / K.NASS_ALLE));
      if (x >= nassX(k) + nassLang(k)) k += 1;
      return nassStelle(k);
    }
    const inNass = (x) => {
      const w = nassVor(x);
      return x >= w.x0 && x < w.x1;
    };

    // -------------------------------------------------------------------------
    // Die Welt: Abschnitte, jeder mit einem Hindernis, einer nassen Stelle
    // oder nichts, dazu die vorgeschlagene Bahn (pfad) – eine Höhe, auf der
    // sich alles passieren lässt. Alle Höhen auf der Tafel gemessen.
    // -------------------------------------------------------------------------
    const neueWelt = (zahl) => ({ zahl, ab: [], felsen: [], pfad: [[K.X0, K.RAMPE_Y + K.RAMPE_FALL * (K.RAMPE_BIS - K.X0)], [K.RAMPE_BIS, K.RAMPE_Y]], x: 0, p: K.RAMPE_Y, n: 0, nk: 0 });
    const schwere = (x) => clamp((x - K.EINSTIEG) / K.RAMPE, 0, 1) ** K.KURVE;
    // Die ersten Hindernisse kommen in fester Folge – jedes zuerst für sich,
    // breit; dann die engen Folgen.
    const EINFUEHRUNG = ["zacke", "ueberhang", "tor", "zacke", "reihe", "welle", "tor", "kamin", "slalom", "gasse", "tor"];
    // Danach würfelt die Welt, mit der Zeit öfter die engen.
    const ARTEN = ["zacke", "ueberhang", "tor", "reihe", "welle", "kamin", "slalom", "gasse"];
    const gewicht = (art, q) => ({
      zacke: 1.6 - q, ueberhang: 1.3 - 0.6 * q, tor: 1.6 + q, reihe: 1, welle: 0.9, kamin: 0.9, slalom: 0.5 + 1.6 * q, gasse: 0.4 + 2 * q,
    })[art];

    function pfadPunkt(W, x, p) {
      const l = W.pfad[W.pfad.length - 1];
      if (x <= l[0] + 1e-6) { l[1] = p; return; }
      W.pfad.push([x, p]);
    }

    function pfadBei(W, x) {
      const P = W.pfad;
      if (x <= P[0][0]) return P[0][1];
      let lo = 0, hi = P.length - 1;
      if (x >= P[hi][0]) return P[hi][1];
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m][0] <= x) lo = m; else hi = m; }
      const a = P[lo], b = P[hi];
      return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
    }

    // Ein Zacken von unten: Fuss bei xa, Breite w, Spitze top. Er reicht
    // höchstens 0.8 vor xa und 0.7 hinter xa + w.
    function zacke(W, ab, xa, w, top) {
      const z = W.zahl;
      const p = [
        [xa - 0.45 - z() * 0.35, 0],
        [xa + w * 0.12, top * (0.42 + z() * 0.2)],
        [xa + w * (0.24 + z() * 0.1), top * (0.72 + z() * 0.12)],
        [xa + w * (0.46 + z() * 0.1), top],
        [xa + w * (0.66 + z() * 0.1), top * (0.78 + z() * 0.12)],
        [xa + w * 0.88, top * (0.45 + z() * 0.2)],
        [xa + w + 0.35 + z() * 0.35, 0],
      ];
      const f = { art: "unten", p, x0: p[0][0], x1: p[p.length - 1][0], spitze: top, s: ab.s, n: W.n0 + ab.felsen.length };
      ab.felsen.push(f);
      return f;
    }

    // Ein Überhang von oben: Unterkante bei unten. Er reicht höchstens 0.8
    // vor xa und 0.7 hinter xa + w.
    function ueberhang(W, ab, xa, w, unten) {
      const z = W.zahl;
      const o = H + 0.4;
      const p = [
        [xa - 0.5 - z() * 0.3, o],
        [xa + w * 0.1, unten + (H - unten) * (0.45 + z() * 0.2)],
        [xa + w * (0.26 + z() * 0.1), unten + 0.2 + z() * 0.25],
        [xa + w * (0.5 + z() * 0.12), unten],
        [xa + w * (0.76 + z() * 0.08), unten + 0.25 + z() * 0.3],
        [xa + w * 0.92, unten + (H - unten) * (0.4 + z() * 0.2)],
        [xa + w + 0.4 + z() * 0.3, o],
      ];
      const f = { art: "oben", p, x0: p[0][0], x1: p[p.length - 1][0], spitze: unten, s: ab.s, n: W.n0 + ab.felsen.length };
      ab.felsen.push(f);
      return f;
    }

    // Ein Hindernis, erst geplant: die Masse (gewürfelt), und wie weit es
    // hinter seinem Anfang höchstens reicht (weit). So lässt sich prüfen, ob
    // es vor die nächste nasse Stelle passt, bevor ein Fels entsteht.
    function planen(W, art, q) {
      const z = W.zahl;
      const freiU = lerp(K.FREI_U0, K.FREI_U1, q);
      const freiO = lerp(K.FREI_O0, K.FREI_O1, q);
      const P = { art, freiU, freiO };
      if (art === "zacke") { P.w = lerp(1.3, 2.2, q) + z() * 1.2; P.weit = P.w + 0.7; }
      else if (art === "ueberhang") { P.w = lerp(1.5, 2.6, q) + z() * 1.4; P.weit = P.w + 0.7; }
      else if (art === "tor") { P.w = lerp(1.6, 2.4, q) + z() * 0.9; P.dx = -0.2 + z() * 0.4; P.weit = P.w + 0.7 + Math.max(0, P.dx); }
      else if (art === "reihe") {
        const n = 2 + Math.floor(z() * lerp(1.6, 3, q));
        P.teile = [];
        P.weit = 0;
        for (let i = 0; i < n; i += 1) {
          const t = { w: 1 + z() * 0.8, tief: z() * 0.5, luecke: lerp(1.4, 0.6, q) + z() * 1.2 };
          P.teile.push(t);
          P.weit += t.w + 0.7 + (i < n - 1 ? t.luecke : 0);
        }
      } else if (art === "welle" || art === "kamin") {
        P.w1 = 1.3 + z() * 0.9;
        P.gap = lerp(6, 3, q) + z() * 1.5;
        P.w2 = art === "welle" ? 1.4 + z() * 1.2 : 1.2 + z() * 0.8;
        P.dy = z();
        P.weit = P.w1 + 0.4 + 0.7 + P.gap + P.w2 + 0.7;
      } else if (art === "slalom") {
        // Über einen Zacken, unter einem Überhang durch, über den nächsten
        // Zacken: Die Bahn muss hinunter (d) und wieder hinauf (e).
        P.w1 = 1.1 + z() * 0.6;
        P.g1 = lerp(4.5, 2.6, q) + z() * 1;
        P.w2 = 1.2 + z() * 0.7;
        P.g2 = lerp(4.6, 2.8, q) + z() * 1;
        P.w3 = 1.1 + z() * 0.6;
        P.d = freiO + 0.45 + z() * 0.4;
        P.e = freiU + 0.45 + z() * 0.35;
        P.weit = P.w1 + 0.7 + P.g1 + P.w2 + 0.7 + P.g2 + P.w3 + 0.7;
      } else if (art === "gasse") {
        // Ein Engpass: Zacken unten und Überhänge oben, dicht an dicht – die
        // Bahn schlängelt sich durch.
        const lang = lerp(4.5, 9, q) + z() * 2;
        const n = Math.max(2, Math.round(lang / 2.2));
        P.ws = lang / n;
        P.teile = [];
        for (let i = 0; i < n; i += 1) P.teile.push({ dy: (z() - 0.5) * lerp(0.3, 0.8, q), dx: (z() - 0.5) * 0.4 });
        P.weit = lang + 0.9;
      }
      return P;
    }

    // Das geplante Hindernis bei xa, die Bahn dort auf p1. Gibt zurück, wo
    // es endet und wo die Bahn dann liegt.
    function bauen(W, ab, P, xa, p1) {
      const { freiU, freiO } = P;
      const maxUeber = H - K.HOCH - freiO - 0.9;
      const minZacke = freiU + 0.9;
      let xe = xa, pe = p1;
      if (P.art === "zacke") {
        xe = zacke(W, ab, xa, P.w, p1 - freiU).x1;
      } else if (P.art === "ueberhang") {
        xe = ueberhang(W, ab, xa, P.w, p1 + K.HOCH + freiO).x1;
      } else if (P.art === "tor") {
        const a = zacke(W, ab, xa, P.w, p1 - freiU);
        const b = ueberhang(W, ab, xa + P.dx, P.w, p1 + K.HOCH + freiO);
        xe = Math.max(a.x1, b.x1);
      } else if (P.art === "reihe") {
        let x = xa;
        for (const t of P.teile) {
          const f = zacke(W, ab, x, t.w, p1 - freiU - t.tief);
          xe = f.x1;
          x = f.x1 + t.luecke;
        }
      } else if (P.art === "welle") {
        // Über einen Zacken, dann tiefer unter einem Überhang durch.
        const a = zacke(W, ab, xa, P.w1, p1 - freiU);
        const p2 = clamp(p1 - 0.8 - P.dy * 1.4, K.BAHN_MIN, maxUeber);
        const xb = a.x1 + P.gap;
        pfadPunkt(W, a.x1 + 0.3, p1);
        pfadPunkt(W, xb - 0.8, p2);
        xe = ueberhang(W, ab, xb, P.w2, p2 + K.HOCH + freiO).x1;
        pe = p2;
      } else if (P.art === "kamin") {
        // Unter einem Überhang durch, dann über einen Zacken: dazwischen
        // steigt es ein wenig.
        const a = ueberhang(W, ab, xa, P.w1 + 0.4, p1 + K.HOCH + freiO);
        const p2 = clamp(p1 + K.STEIG * (P.gap - 1), minZacke, K.BAHN_MAX);
        const xb = a.x1 + P.gap;
        pfadPunkt(W, a.x1 + 0.3, p1);
        pfadPunkt(W, xb - 0.8, p2);
        xe = zacke(W, ab, xb, P.w2, p2 - freiU).x1;
        pe = p2;
      } else if (P.art === "slalom") {
        const a = zacke(W, ab, xa, P.w1, p1 - freiU);
        const p2 = p1 - P.d;
        const xb = a.x1 + P.g1;
        pfadPunkt(W, xa + P.w1 * 0.8, p1);
        pfadPunkt(W, xb - 0.2, p2);
        const b = ueberhang(W, ab, xb, P.w2, p2 + K.HOCH + freiO);
        const p3 = p2 + P.e;
        const xc = b.x1 + P.g2;
        pfadPunkt(W, xb + P.w2 * 0.8, p2);
        pfadPunkt(W, xc - 0.5, p3);
        xe = zacke(W, ab, xc, P.w3, p3 - freiU).x1;
        pe = p3;
      } else if (P.art === "gasse") {
        let x = xa;
        P.teile.forEach((t, i) => {
          const p = clamp(p1 + t.dy, minZacke, maxUeber);
          const a = zacke(W, ab, x, P.ws * 0.9, p - freiU);
          const b = ueberhang(W, ab, x + t.dx, P.ws * 0.9, p + K.HOCH + freiO);
          pfadPunkt(W, x + P.ws * 0.45, p);
          xe = Math.max(a.x1, b.x1);
          pe = p;
          x += P.ws;
        });
      }
      return { xe, pe };
    }

    // Die nasse Stelle k: davor frei – erst auf Höhe, dann hinunter, um
    // Schwung zu holen, zuletzt die Schanze; dahinter der Landehang.
    function nassBauen(W, ab) {
      const z = W.zahl;
      const w = nassStelle(W.nk);
      W.nk += 1;
      const { x0, p0 } = ab;
      ab.art = "nass";
      ab.nass = w;
      const xs = w.x0 - K.NASS_SCH_L;
      const tauch = Math.min(K.NASS_TAUCH, Math.max(4, xs - x0 - 5));
      const xt = xs - tauch;
      // Wie viel tiefer die Landung liegt als der Absprung – je länger die
      // nasse Stelle, desto mehr.
      const sprung = K.NASS_LANDE0 + K.NASS_LANDE_L * w.lang;
      // So hoch muss der Abstieg beginnen, damit der Landehang über dem
      // Boden der Bahn endet; so hoch kommt die Bahn bis dorthin.
      const boden = K.BAHN_MIN + K.NASS_HANG_H + sprung - K.NASS_SCH_H;
      const rauf = Math.min(K.BAHN_MAX, p0 + (0.14 + hangBei(x0) - K.S0) * Math.max(0, xt - x0 - 1));
      const pA = Math.min(rauf, clamp(5.2 + z() * 0.9, boden, K.BAHN_MAX));
      const pS = Math.min(pA, Math.max(pA - K.NASS_TAUCH_S * tauch, boden));
      const pT = pS + K.NASS_SCH_H;
      const pL = pT - sprung;
      const pE = Math.max(1, pL - K.NASS_HANG_H);
      pfadPunkt(W, xt, pA);
      pfadPunkt(W, xs, pS);
      // Über der nassen Stelle hält keine Kreide. Die Bahn steigt dort noch
      // ein Stück weiter, damit, wer ihr folgt, die Schanze nicht vor ihrem
      // Ende abrundet; dann liegt sie schon auf der Höhe der Landung.
      pfadPunkt(W, w.x0, pT);
      pfadPunkt(W, w.x0 + 1.2, pT + (1.2 * K.NASS_SCH_H) / K.NASS_SCH_L);
      pfadPunkt(W, Math.min(w.x0 + 2.4, w.x1 - 1), pL);
      pfadPunkt(W, w.x1, pL);
      pfadPunkt(W, w.x1 + K.NASS_HANG_L, pE);
      ab.x1 = w.x1 + K.NASS_FREI;
      W.x = ab.x1;
      W.p = pE;
      return ab;
    }

    function abschnittNeu(W) {
      const z = W.zahl;
      const s = W.ab.length;
      const x0 = W.x;
      const p0 = W.p;
      const q = schwere(x0);
      const ab = { s, x0, x1: x0, p0, art: "-", q, felsen: [] };
      W.ab.push(ab);
      W.n0 = W.felsen.length;
      // Der Anfang: frei, die Bahn wandert sanft.
      if (x0 < K.EINSTIEG) {
        const len = 12;
        const p1 = s === 0 ? K.RAMPE_Y : clamp(p0 + (z() - 0.5) * 1.4, 4, 6.4);
        pfadPunkt(W, x0 + len, p1);
        ab.x1 = x0 + len;
        W.x = ab.x1;
        W.p = p1;
        return ab;
      }
      // Vor der nächsten nassen Stelle bleibt der Anlauf frei: Passt kein
      // Hindernis mehr davor, kommt sie jetzt.
      const nx = nassX(W.nk);
      const grenze = nx - lerp(K.NASS_ANLAUF0, K.NASS_ANLAUF1, schwere(nx));
      if (grenze - x0 < 6) return nassBauen(W, ab);
      let art;
      if (W.n < EINFUEHRUNG.length) art = EINFUEHRUNG[W.n];
      else {
        let summe = 0;
        for (const a of ARTEN) summe += gewicht(a, q);
        let r = z() * summe;
        art = ARTEN[ARTEN.length - 1];
        for (const a of ARTEN) { r -= gewicht(a, q); if (r < 0) { art = a; break; } }
      }
      let anlauf = lerp(K.ANLAUF0, K.ANLAUF1, q) + z() * lerp(K.STREU0, K.STREU1, q);
      let P = planen(W, art, q);
      // Passt es nicht mehr vor die nasse Stelle: etwas Kürzeres, mit
      // knapperem Anlauf – oder gleich die nasse Stelle.
      if (x0 + anlauf + P.weit + 1.2 > grenze) {
        P = planen(W, z() < 0.5 ? "zacke" : "ueberhang", q);
        anlauf = Math.max(Math.min(anlauf, 2.5 + 3 * (1 - q)), grenze - 1.2 - P.weit - x0);
        if (x0 + anlauf + P.weit + 1.2 > grenze + 1e-9) return nassBauen(W, ab);
      }
      art = P.art;
      W.n += 1;
      ab.art = art;
      const { freiU, freiO } = P;
      // Wie hoch die Bahn am Hindernis liegt: erreichbar (steigen kostet
      // Schwung, fallen nicht), und so, dass Zacken und Überhang Platz haben.
      // Kommt bald eine nasse Stelle, eher hoch – für den Schwung.
      const minZacke = freiU + 0.9;
      const maxUeber = H - K.HOCH - freiO - 0.9;
      let lo = K.BAHN_MIN, hi = K.BAHN_MAX;
      if (art === "zacke" || art === "reihe" || art === "welle") lo = Math.max(lo, minZacke);
      if (art === "ueberhang" || art === "kamin") hi = Math.min(hi, maxUeber);
      if (art === "tor" || art === "gasse") { lo = Math.max(lo, minZacke); hi = Math.min(hi, maxUeber); }
      if (art === "slalom") { lo = Math.max(minZacke, K.BAHN_MIN + P.d); hi = Math.min(K.BAHN_MAX - P.e + P.d, maxUeber + P.d); }
      // Die ersten Zacken sind niedrig.
      if (W.n === 1) hi = Math.min(hi, minZacke + 0.6);
      if (W.n === 4) hi = Math.min(hi, minZacke + 1.6);
      // Die Bahn sucht eine mittlere Höhe (vor einer nassen Stelle eine
      // höhere – von dort holt man Schwung), mit Streuung. Steigen darf sie
      // nur sanft; je steiler die Tafel fällt, desto mehr.
      const rauf = p0 + (K.STEIG + hangBei(x0) - K.S0) * (anlauf - 1);
      const runter = p0 - K.FALL * (anlauf - 1);
      const ziel = (grenze - x0 < 40 ? K.BAHN_HOCH : K.BAHN_MITTE) + (z() - 0.5) * K.BAHN_STREU;
      const p1 = clamp(clamp(ziel, runter, rauf), lo, hi);
      const xa = x0 + anlauf;
      pfadPunkt(W, xa - 1, p1);
      const { xe, pe } = bauen(W, ab, P, xa, p1);
      pfadPunkt(W, xe + 0.8, pe);
      // Die Felsen der Reihe nach (wo sie beginnen) – so findet sie die Suche.
      ab.felsen.sort((a, b) => a.x0 - b.x0);
      for (const f of ab.felsen) W.felsen.push(f);
      ab.x1 = xe + 1.2;
      W.x = ab.x1;
      W.p = pe;
      return ab;
    }

    function weltBis(W, x) {
      while (W.x < x) abschnittNeu(W);
    }

    function abschnittBei(W, x) {
      weltBis(W, x + 1);
      const A = W.ab;
      let lo = 0, hi = A.length - 1;
      while (hi > lo) { const m = (lo + hi + 1) >> 1; if (A[m].x0 <= x) lo = m; else hi = m - 1; }
      return A[lo];
    }

    // -------------------------------------------------------------------------
    // Fels: Die Zacken sind von unten, die Überhänge von oben Höhenprofile.
    // -------------------------------------------------------------------------
    function profil(f, x) {
      const p = f.p;
      for (let i = 1; i < p.length; i += 1) {
        if (x <= p[i][0]) {
          const a = p[i - 1], b = p[i];
          return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
        }
      }
      return p[p.length - 1][1];
    }

    // Der letzte Fels, der vor x beginnt (Felsen beginnen der Reihe nach).
    function felsVor(W, x) {
      const F = W.felsen;
      let lo = 0, hi = F.length - 1;
      if (hi < 0 || F[0].x0 > x) return -1;
      while (hi > lo) { const m = (lo + hi + 1) >> 1; if (F[m].x0 <= x) lo = m; else hi = m - 1; }
      return lo;
    }

    // Wie hoch bei x der Fels von unten reicht (-Infinity: keiner) und wie
    // tief der von oben (Infinity: keiner).
    function felsUnten(W, x) {
      let best = -Infinity;
      for (let i = felsVor(W, x); i >= 0; i -= 1) {
        const f = W.felsen[i];
        if (f.x0 < x - 16) break;
        if (f.art === "unten" && x <= f.x1) best = Math.max(best, profil(f, x));
      }
      return best;
    }
    function felsOben(W, x) {
      let best = Infinity;
      for (let i = felsVor(W, x); i >= 0; i -= 1) {
        const f = W.felsen[i];
        if (f.x0 < x - 16) break;
        if (f.art === "oben" && x <= f.x1) best = Math.min(best, profil(f, x));
      }
      return best;
    }
    const imFels = (W, x, y) => y < felsUnten(W, x) + 0.03 || y > felsOben(W, x) - 0.03;

    // -------------------------------------------------------------------------
    // Die Linie: je DX eine Höhe auf der Tafel, NaN wo keine Kreide liegt.
    // -------------------------------------------------------------------------
    const idx = (x) => Math.floor((x - X0) / DX + 1e-9);
    function linieRel(S, x) {
      const i = idx(x);
      const L = S.L;
      if (i < 0 || i + 1 > S.bis) return null;
      const a = L[i], b = L[i + 1];
      if (a !== a || b !== b) return null;
      const f = (x - (X0 + i * DX)) / DX;
      return a + (b - a) * f;
    }
    // Die Steigung der Linie bei x, auf der Welt gemessen (mit dem Hang).
    function steigung(S, x) {
      const i = idx(x);
      const xa = X0 + i * DX;
      return (basis(xa + DX) + S.L[i + 1] - basis(xa) - S.L[i]) / DX;
    }

    function neuerLauf(Wt) {
      weltBis(Wt, 60);
      const S = {
        W: Wt, tick: 0, ms: 0, L: [], bis: -1,
        sx: 0, sy: 0, vx: 0, vy: 0, tx: 1, ty: 0, auf: true,
        pen: { x: K.D, y: K.RAMPE_Y, vy: 0, unten: false, fels: false, nass: false, rampe: true },
        ziel: Math.round(((K.RAMPE_Y - K.PEN_MIN) / (K.PEN_MAX - K.PEN_MIN)) * 1000), drueck: 0,
        aus: false, verlust: null, ereignis: [],
        boden: 0, luft: 0, punkte: 0, spruenge: 0, luftAb: -1, abX: 0, spitze: 0, nassGeschafft: 0,
      };
      // Die Startrampe: ein sanfter Hang, von der Lehrerin vorgezeichnet.
      for (let i = 0; X0 + i * DX <= K.RAMPE_BIS + 1e-9; i += 1) {
        S.L[i] = K.RAMPE_Y + K.RAMPE_FALL * (K.RAMPE_BIS - (X0 + i * DX));
        S.bis = i;
      }
      S.sy = basis(0) + linieRel(S, 0);
      const m = steigung(S, 0);
      const l = Math.sqrt(1 + m * m);
      S.tx = 1 / l;
      S.ty = m / l;
      return S;
    }

    // Der Schlitten setzt sich in Bewegung (mit dem ersten Schritt).
    function anschub(S) {
      S.vx = K.V_START * S.tx;
      S.vy = K.V_START * S.ty;
    }

    // Er stürzt. Fällt er aus der Tafel, nachdem er vor einer nassen Stelle
    // abgesprungen und über ihren Anfang hinaus geflogen ist, kam er nicht
    // hinüber (nass) – ob er zu kurz sprang oder unter der Linie dahinter
    // durchflog.
    function sturz(S, wie) {
      if (S.aus) return;
      S.aus = true;
      const w = nassVor(S.abX);
      const nass = wie === "tiefe" && !S.auf && S.sx >= w.x0 - 0.3;
      S.verlust = { wie, x: S.sx, y: S.sy, vx: S.vx, vy: S.vy, nass };
      S.ereignis.push({ art: "sturz", wie });
    }

    // Die Kreide: Sie folgt dem Finger wie an einer gedämpften Feder. Wird sie
    // aufgesetzt, springt sie an die Stelle des Fingers – über der Startrampe
    // setzt sie auf deren Linie an.
    function kreideTakt(S) {
      const P = S.pen;
      const zy = K.PEN_MIN + ((K.PEN_MAX - K.PEN_MIN) * S.ziel) / 1000;
      const unten = Boolean(S.drueck);
      if (unten && !P.unten) { P.y = zy; P.vy = 0; P.yAlt = undefined; }
      P.unten = unten;
      const w = P.x < K.RAMPE_BIS + K.AUSLAUF ? K.PEN_W0 : K.PEN_W;
      P.vy += (w * w * (zy - P.y) - 2 * w * P.vy) * DT;
      P.y += P.vy * DT;
      if (P.y < K.PEN_MIN) { P.y = K.PEN_MIN; P.vy = 0; }
      if (P.y > K.PEN_MAX) { P.y = K.PEN_MAX; P.vy = 0; }
      if (P.rampe && P.x <= K.RAMPE_BIS && unten) {
        P.y = K.RAMPE_Y + K.RAMPE_FALL * (K.RAMPE_BIS - P.x);
        P.vy = 0;
      }
    }

    // Die Kreide rückt von x0 nach x1 (dort steht sie auf y1) und zieht die
    // Linie – wo sie aufliegt und weder auf Fels noch auf Nassem steht.
    function ziehen(S, x0, y0, x1, y1) {
      const P = S.pen;
      const L = S.L;
      const bis = idx(x1);
      for (let i = S.bis + 1; i <= bis; i += 1) {
        const x = X0 + i * DX;
        const f = x1 > x0 ? clamp((x - x0) / (x1 - x0), 0, 1) : 1;
        const y = y0 + (y1 - y0) * f;
        let v = NaN;
        if (!P.unten) { P.fels = false; P.nass = false; }
        else if (inNass(x)) {
          P.fels = false;
          if (!P.nass) { P.nass = true; S.ereignis.push({ art: "nass", x, y }); }
        } else if (imFels(S.W, x, y)) {
          P.nass = false;
          if (!P.fels) { P.fels = true; S.ereignis.push({ art: "fels", x, y }); }
        } else {
          P.fels = false;
          P.nass = false;
          v = y;
        }
        L[i] = v;
      }
      if (bis > S.bis) S.bis = bis;
    }

    function felsTakt(S) {
      const W = S.W;
      for (const [a, b, r] of K.KREISE) {
        const cx = S.sx + a * S.tx - b * S.ty;
        const cy = S.sy + a * S.ty + b * S.tx - basis(cx);
        for (const [dx, dy] of [[0, r], [-0.7 * r, 0.71 * r], [0.7 * r, 0.71 * r]]) {
          const x = cx + dx;
          if (cy - dy < felsUnten(W, x) || cy + dy > felsOben(W, x)) return true;
        }
      }
      return false;
    }

    function schlittenTakt(S) {
      let vx = S.vx;
      let vy = S.vy - K.G * DT;
      let v = Math.sqrt(vx * vx + vy * vy);
      if (v > 1e-9) {
        const brems = ((S.auf ? K.MU * K.G * S.tx : 0) + K.ZUG * v * v) * DT;
        const k = v > brems ? (v - brems) / v : 0;
        vx *= k;
        vy *= k;
      }
      const nx = S.sx + vx * DT;
      let ny = S.sy + vy * DT;
      const war = S.auf;
      let auf = false;
      const hr = linieRel(S, nx);
      if (hr !== null) {
        const h = basis(nx) + hr;
        const ar = linieRel(S, S.sx);
        const ref = ar !== null ? basis(S.sx) + ar : h;
        if ((war ? ny <= h + K.SNAP : ny <= h) && S.sy >= ref - K.TOL) {
          const m = steigung(S, nx);
          const l = Math.sqrt(1 + m * m);
          const tx = 1 / l, ty = m / l;
          const vt = vx * tx + vy * ty;
          const vn = vy * tx - vx * ty;
          if (vn < -(war ? K.VN_WAND : K.VN_LAND)) {
            S.sx = nx; S.sy = h; S.vx = vx; S.vy = vy;
            sturz(S, war ? "wand" : "landung");
            return;
          }
          if (!war) {
            S.ereignis.push({ art: "landung", vn: -vn, x: nx, y: h });
            if (S.ms - S.luftAb >= 250) S.spruenge += 1;
            // Über eine nasse Stelle gesprungen?
            const w = nassVor(S.abX);
            if (nx >= w.x1 && S.abX < w.x1) S.nassGeschafft += 1;
          }
          vx = vt * tx;
          vy = vt * ty;
          ny = h;
          auf = true;
          S.tx = tx;
          S.ty = ty;
          if (vt < K.V_STEH) {
            S.sx = nx; S.sy = ny; S.vx = vx; S.vy = vy; S.auf = true;
            sturz(S, "stehen");
            return;
          }
        }
      }
      if (!auf) {
        if (war) { S.luftAb = S.ms; S.abX = S.sx; S.ereignis.push({ art: "absprung", x: S.sx, y: S.sy }); }
        // In der Luft dreht er sich langsam in die Flugrichtung.
        v = Math.sqrt(vx * vx + vy * vy);
        if (v > 0.5) {
          let tx = S.tx * 0.97 + (vx / v) * 0.03;
          let ty = S.ty * 0.97 + (vy / v) * 0.03;
          const l = Math.sqrt(tx * tx + ty * ty);
          S.tx = tx / l;
          S.ty = ty / l;
        }
      }
      const dx = nx - S.sx;
      if (auf) S.boden += dx; else S.luft += dx;
      S.sx = nx;
      S.sy = ny;
      S.vx = vx;
      S.vy = vy;
      S.auf = auf;
      S.punkte = Math.floor(S.boden + 2 * S.luft + 1e-9);
      v = Math.sqrt(vx * vx + vy * vy);
      if (v > S.spitze) S.spitze = v;
    }

    // Ein Schritt. ziel (Promille der Höhe) und drueck (0, 1): der Finger,
    // wenn er in diesem Schritt gelesen wurde.
    function schritt(S, ziel, drueck) {
      if (S.tick === 0) anschub(S);
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      S.ereignis = [];
      if (ziel !== undefined) { S.ziel = ziel; S.drueck = drueck ? 1 : 0; }
      if (S.aus) return;
      weltBis(S.W, S.sx + K.D + K.VOR + 40);
      kreideTakt(S);
      const P = S.pen;
      const x0 = P.x, y0 = P.yAlt ?? P.y;
      schlittenTakt(S);
      if (S.aus) return;
      if (felsTakt(S)) { sturz(S, "fels"); return; }
      if (S.sy - basis(S.sx) < K.TIEFE) { sturz(S, "tiefe"); return; }
      const x1 = S.sx + K.D;
      if (x1 > K.RAMPE_BIS) P.rampe = false;
      ziehen(S, x0, y0, x1, P.y);
      P.x = x1;
      P.yAlt = P.y;
    }

    // Eine Kopie des Laufs, um vorauszurechnen (Pilot, Flugbogen im Bild).
    // Von der Linie nimmt sie nur das Stück ab dem Schlitten mit.
    function klon(S) {
      const L = [];
      for (let i = Math.max(0, idx(S.sx) - 3); i <= S.bis; i += 1) L[i] = S.L[i];
      return { ...S, L, pen: { ...S.pen }, ereignis: [], verlust: S.verlust ? { ...S.verlust } : null };
    }

    return {
      K, DT, basis, hangBei, schwere, neueWelt, weltBis, abschnittBei, pfadBei, profil, felsUnten, felsOben, imFels,
      nassX, nassLang, nassVor, inNass, linieRel, steigung, neuerLauf, anschub, schritt, sturz, idx, klon,
    };
  }
  // --- Kern: Ende ---

  // --- Pilot: Anfang ---
  // Der eingebaute Pilot (Vorführung, Prüfskripte): Er hält die Kreide auf der
  // vorgeschlagenen Bahn, ein Stück voraus, weil die Kreide dem Finger
  // nachläuft. Vor einer nassen Stelle rechnet er den Sprung durch (mit dem
  // Kern selbst, auf einer Kopie des Laufs) und setzt die Kreide dahinter so
  // tief an, dass der Schlitten heil landet.
  // Mit springen zieht er auch vor Zacken eine kleine Schanze, hebt die
  // Kreide ab und setzt sie hinter dem Fels wieder auf – wenn der Sprung
  // durchgerechnet hält.
  function pilotBauen(kern) {
    const { K } = kern;
    const pilotNeu = (o = {}) => ({ voraus: 0.09, springen: false, sprung: null, versucht: -1, nassVersucht: -1, ...o });
    const promille = (y) => Math.round(Math.max(0, Math.min(1000, ((y - K.PEN_MIN) / (K.PEN_MAX - K.PEN_MIN)) * 1000)));

    // Die Zacken des nächsten Hindernisses vor x – bis zum ersten Überhang.
    function zackenVor(S, x) {
      const ab = kern.abschnittBei(S.W, x + 4);
      const oben = ab.felsen.find((f) => f.art === "oben");
      const z = ab.felsen.filter((f) => f.art === "unten" && f.x1 > x - 0.5 && (!oben || f.x1 < oben.x0 + 0.3));
      return z.length ? z : null;
    }

    // Wohin die Kreide soll: auf die Bahn, vor einem Zacken eine Schanze
    // hinauf, nach einem Sprung von tiefer wieder zur Bahn.
    function hoehe(S, p, x) {
      const W = S.W;
      let y = kern.pfadBei(W, x);
      const b = p.sprung;
      if (b && b.fang) {
        // Hinter der nassen Stelle die Linie knapp unter dem Flug, so steil
        // wie er, dann flacher und zurück zur Bahn. Die Kreide liegt schon
        // vorher auf (ab), wo sie nicht hält: So läuft sie nicht nach.
        const F = b.fang, u = x - F.x;
        if (x < F.ab) return y;
        if (u <= F.r) return F.y + F.m * (u - (Math.max(0, u) ** 2) / (2 * F.r));
        const yf = F.y + (F.m * F.r) / 2;
        return yf + (y - yf) * Math.min(1, (u - F.r) / 4);
      }
      if (b && x >= b.ab) y -= b.tief * Math.max(0, 1 - (x - b.bis) / 5);
      else if (p.springen && !b) {
        const z = zackenVor(S, x);
        if (z && z[0].x0 > x - 0.3) {
          const r = z[0].x0 - x;
          if (r < 3.5) y = Math.min(y + 0.6 * (1 - Math.max(0, r) / 3.5), kern.felsOben(W, x) - K.HOCH - 0.3);
        }
      }
      return y;
    }

    function zielVon(S, p) {
      const P = S.pen;
      const x = P.x + Math.max(0, S.vx) * p.voraus;
      const b = p.sprung;
      // Über Zacken hebt er die Kreide ab; über nassen Stellen nicht (sie
      // hält dort ohnehin nicht).
      const d = b && !b.nass && P.x < b.bis ? 0 : 1;
      return { t: promille(hoehe(S, p, x)), d };
    }

    // Der Flug über die nasse Stelle w, wenn die Kreide bis dorthin der Bahn
    // folgt: die Orte (Höhe auf der Tafel) ab kurz vor ihrem Ende.
    function flug(S, p, w) {
      const T = kern.klon(S);
      const bahn = [];
      let z = null;
      for (let n = 0; n < 450 && !T.aus && T.sx < w.x1 + 6; n += 1) {
        if (T.tick % K.EIN === 0 || !z) {
          z = T.pen.x < w.x0 ? { t: promille(kern.pfadBei(T.W, T.pen.x + Math.max(0, T.vx) * p.voraus)), d: 1 } : { t: T.ziel, d: 0 };
        }
        kern.schritt(T, z.t, z.d);
        if (!T.auf && T.sx > w.x1 - 1) bahn.push([T.sx, T.sy - kern.basis(T.sx)]);
      }
      return bahn;
    }

    // Der Sprung, durchgerechnet: Hält er, wenn die Kreide jetzt abhebt und
    // hinter bis tief unter der Bahn wieder aufsetzt?
    function probe(S, p, b) {
      const T = kern.klon(S);
      const q = { ...p, sprung: b };
      let z = null;
      for (let n = 0; n < 500; n += 1) {
        if (T.tick % K.EIN === 0) z = zielVon(T, q);
        kern.schritt(T, T.tick % K.EIN === 0 ? z.t : undefined, z.d);
        if (T.aus) return false;
        for (const e of T.ereignis) if (e.art === "landung" && e.vn > 0.8 * K.VN_LAND) return false;
        if (T.auf && T.sx > b.bis + (b.nass ? 5 : 1.5)) return true;
      }
      return false;
    }

    function ziel(S, p) {
      const P = S.pen;
      if (!S.aus && P.x > K.RAMPE_BIS + 3) {
        const b = p.sprung;
        if (b && P.x > (b.fang ? b.fang.x + b.fang.r + 4 : b.bis + 5) && S.auf && S.sx > b.bis) p.sprung = null;
        if (!p.sprung && S.auf && P.unten) {
          const vor = 0.45 + Math.max(0, S.vx) * 0.035;
          // Gleich beginnt die nasse Stelle: Wie fliegt er, und wo hinter ihr
          // ansetzen? Knapp unter dem Flug, gleich steil – das fängt ihn weich.
          const w = kern.nassVor(P.x);
          if (w.k !== p.nassVersucht && w.x0 - P.x < vor) {
            p.nassVersucht = w.k;
            const bahn = flug(S, p, w);
            const i = bahn.findIndex((q) => q[0] >= w.x1 + 0.3);
            if (i > 0) {
              const [xa, ya] = bahn[i - 1], [xb, yb] = bahn[i];
              const m = (yb - ya) / Math.max(1e-6, xb - xa);
              for (const [unter, r] of [[0.15, 4], [0.3, 4], [0.05, 4], [0.15, 2.5], [0.45, 4], [-0.1, 4], [0.15, 6]]) {
                const b2 = { nass: true, bis: w.x1, fang: { ab: w.x1 - 2.5, x: xb, y: yb - unter, m, r } };
                if (probe(S, p, b2)) { p.sprung = b2; break; }
              }
            }
            if (!p.sprung) {
              for (const tief of [0, -0.6, 0.6, 1.2, 2]) {
                const b2 = { nass: true, bis: w.x1, ab: w.x1 - 2.5, tief };
                if (probe(S, p, b2)) { p.sprung = b2; break; }
              }
            }
            if (!p.sprung) p.sprung = { nass: true, bis: w.x1, ab: w.x1, tief: 0 };
          } else if (p.springen) {
            const z = zackenVor(S, P.x);
            const f = z && z[0];
            if (f && f.n !== p.versucht && f.x0 - P.x < vor) {
              p.versucht = f.n;
              const bis = z[z.length - 1].x1 + 0.5;
              for (const tief of [0, 0.5, 1, 1.5, 2]) {
                const b2 = { bis, ab: bis, tief };
                if (probe(S, p, b2)) { p.sprung = b2; break; }
              }
            }
          }
        }
      }
      return zielVon(S, p);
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
  const STURZ_MS = 1500;          // so lange sieht man den Sturz, bevor die Tafel kommt
  const SICHT_B = 15;             // so viel Tafel ist mindestens zu sehen (Meter, quer)
  const UNTEN = 0.9;              // unter dem Tafelboden: die Ablage (Meter)
  const OBEN = 0.8;               // über dem oberen Rand der Bahn
  const RECHTS = 0.5;             // so viel Tafel ist rechts nach dem Rand der Sicht
  // Liegt die Leiste über der Leinwand (Handy), reicht weniger: Was über der
  // Tafel liegt, steht ohnehin unter den Knöpfen.
  const OBEN_KNAPP = 0.3;
  const UNTEN_KNAPP = 0.65;
  // Hochkant: Die Tafel füllt die Breite – hinter dem Schlitten nur ein
  // Stück Linie (HINTEN), vor der Kreide genau die Sicht (K.VOR) und ein Hauch
  // dazu (RECHTS_H). Darunter liegt die Daumenleiste: Der Daumen fährt dort
  // hinauf und hinunter, gestreckt – höchstens DAUMEN_PX CSS-Pixel je Meter
  // Kreide, mindestens DAUMEN_G mal so fein wie die Tafel selbst, oben und
  // unten DAUMEN_RAND Pixel Anschlag.
  const HINTEN = 1.4;
  const RECHTS_H = 0.2;
  const DAUMEN_PX = 44;
  const DAUMEN_G = 1.25;
  const DAUMEN_RAND = 18;
  const TASTE_TEMPO = 7;          // so schnell schieben die Pfeiltasten die Kreide (m/s)
  const STUECK = 6;               // die Linie wird in Stücken zu so vielen Metern gemalt
  const HANG_BILD = 0.12;         // so steil fallen die Hügel hinten (fürs Auge)
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.kreidebahn", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  const KREIDE = "#f4f1e6";
  const GELB = "#f6dc86";
  const ROSA = "#f3a9b9";
  const BLAU = "#a7d0ea";
  const GRUEN = "#a9d6a2";
  const ORANGE = "#f2b783";
  const SCHIEFER = "#1d2628";
  const NASS = "#10181a";         // nass gewischter Schiefer
  const NASS_HELL = "#bfe0ee";    // Wasser im Licht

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
    zielT: 0,               // wohin die Kreide soll (Promille der Höhe)
    drueck: 0,              // ob sie aufliegt (1) oder abgehoben ist (0)
    ziel: { a: 0, b: 0, c: 0 },   // was die Aufzeichnung zuletzt bekam
    vor: null,              // der Schlitten einen Schritt zuvor – fürs Bild dazwischen
    teile: [],              // Kreidestaub, Krümel, Splitter, Tropfen
    stoss: 0,
    verlust: null,          // wie er stürzte, fürs Bild
    luftSeit: -9,           // seit wann er fliegt (Bildzeit)
    landung: -9,
    bogen: null,            // der vorausgerechnete Flug
    bogenBild: 0,
    schild: null,           // wo das Schild «nass in … m» steht (CSS-Pixel), für die Prüfung
    zeigeY: K.RAMPE_Y,      // wo die Kreide vor dem Start schwebt
    gemalt: -1,             // bis zu welchem Punkt die Linie gemalt ist
    neuling: true,
    beruehrung: false,      // Finger (true) oder Maus – für den Hinweis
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
  let klKratzen = null;
  let klFahrt = null;
  // Der Finger (oder die Maus): y in CSS-Pixeln der Leinwand. da: liegt er
  // (Maus: Taste gedrückt), schwebt: die Maus ist im Bild.
  // griff: wo er aufgesetzt wurde – "daumen" (die Leiste unter der Tafel,
  // hochkant) oder "tafel".
  const zeiger = { da: false, schwebt: false, x: 0, y: 0, art: "touch", id: null, griff: "tafel" };
  // Die Tasten: Leertaste (oder Enter) legt die Kreide auf, die Pfeile schieben sie.
  const tasten = { unten: false, hoch: false, runter: false, aktiv: false, rel: K.RAMPE_Y };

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

  // Das Kratzen der Kreide und der Fahrtwind.
  function kulisseAn() {
    kulisseAus();
    klKratzen = klang()?.kulisse?.("kreidebahn.kratzen", { laut: 0 }) || null;
    klFahrt = klang()?.kulisse?.("kreidebahn.fahrt", { laut: 0 }) || null;
  }

  function kulisseAus() {
    klKratzen?.stop();
    klFahrt?.stop();
    klKratzen = null;
    klFahrt = null;
  }

  function klangTakt() {
    if (!klKratzen && !klFahrt) return;
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const v = Math.hypot(S.vx, S.vy);
    const P = S.pen;
    const zeichnet = laeuft && P.unten && !P.fels && !P.nass;
    // Die Kreide kratzt leise; schneller (und steiler) gezogen etwas heller.
    const k = zeichnet ? clamp(0.18 + v / 30 + Math.abs(P.vy) / 40, 0, 0.6) : 0;
    klKratzen?.setze?.(k);
    klKratzen?.laut?.(zeichnet ? 0.5 : 0);
    const f = laeuft ? clamp(v / 14, 0, 1) * (S.auf ? 0.55 : 0.8) : 0;
    klFahrt?.setze?.(f);
    klFahrt?.laut?.(laeuft ? 0.45 : 0);
  }

  // ---------------------------------------------------------------------------
  // Teilchen: Kreidestaub, Krümel, Splitter, Tropfen
  // ---------------------------------------------------------------------------
  // x, y in Metern (y auf der Tafel), v in m/s.
  function teil(art, x, y, vx, vy, leben, r, farbe = KREIDE) {
    if (state.teile.length > 220) state.teile.shift();
    state.teile.push({ art, x, y, vx, vy, leben, max: leben, r, farbe, w: Math.random() * TAU, dw: (Math.random() - 0.5) * 12 });
  }

  function staub(x, y, n, kraft = 1, farbe = KREIDE) {
    for (let i = 0; i < (ruhig() ? Math.ceil(n / 3) : n); i += 1) {
      const w = Math.random() * TAU;
      const v = (0.4 + Math.random() * 1.4) * kraft;
      teil("staub", x, y, Math.cos(w) * v, Math.sin(w) * v * 0.7 + 0.3, 0.5 + Math.random() * 0.7, 0.03 + Math.random() * 0.05, farbe);
    }
  }

  function kruemel(x, y, n, kraft = 1, farbe = KREIDE) {
    for (let i = 0; i < (ruhig() ? Math.ceil(n / 3) : n); i += 1) {
      teil("kruemel", x, y, (Math.random() - 0.3) * 2.4 * kraft, (Math.random() * 1.5 + 0.3) * kraft, 0.7 + Math.random() * 0.5, 0.025 + Math.random() * 0.035, farbe);
    }
  }

  // Wasser: Tropfen, die von der Kreide (oder vom Schlitten) fallen.
  function tropfen(x, y, n, kraft = 1) {
    for (let i = 0; i < (ruhig() ? Math.ceil(n / 3) : n); i += 1) {
      teil("tropfen", x, y, (Math.random() - 0.5) * 1.6 * kraft, (Math.random() * 1.2 + 0.2) * kraft, 0.5 + Math.random() * 0.4, 0.03 + Math.random() * 0.03, NASS_HELL);
    }
  }

  function teileTakt(dt) {
    const T = state.teile;
    for (let i = T.length - 1; i >= 0; i -= 1) {
      const t = T[i];
      t.leben -= dt;
      if (t.leben <= 0) { T.splice(i, 1); continue; }
      if (t.art === "staub") {
        t.vx *= 1 - dt * 2.2;
        t.vy = t.vy * (1 - dt * 2.2) - dt * 0.25;
      } else {
        t.vy -= 9.5 * dt;
      }
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.w += t.dw * dt;
    }
  }

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Ton und Bild
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "absprung") {
        state.luftSeit = state.zeit;
        ton("kreidebahn.sprung", { laut: clamp(Math.hypot(S.vx, S.vy) / 16, 0.25, 0.7) }, 120);
      } else if (e.art === "landung") {
        state.landung = state.zeit;
        const k = clamp(e.vn / K.VN_LAND, 0, 1);
        ton("kreidebahn.landung", { laut: 0.3 + k * 0.55, hoehe: 1.1 - k * 0.25 }, 90);
        staub(e.x, e.y - kern.basis(e.x), 4 + Math.round(k * 10), 0.6 + k);
        if (k > 0.6) kids()?.vibrate?.(12);
      } else if (e.art === "nass") {
        // Die Kreide setzt auf Nasses: Sie hält nicht, es spritzt.
        ton("kreidebahn.nass", { laut: 0.55, hoehe: 0.95 + Math.random() * 0.1 }, 250);
        tropfen(e.x, e.y, 6, 0.8);
      } else if (e.art === "fels") {
        // Die Kreide bricht am Fels ab.
        ton("kreidebahn.broeckeln", { laut: 0.6 }, 160);
        kruemel(e.x, e.y, 7, 1);
      } else if (e.art === "sturz") sturz(e.wie, state.phase === "zuschauen");
    }
  }

  // Er ist gestürzt: am Fels, zu hart gelandet, stehen geblieben, aus der Tafel.
  function sturz(wie, nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    // In der Aufzeichnung steht, dass hier Schluss war (c, Bit 4).
    if (state.phase === "spiel") gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | 4 });
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    const v = S.verlust || { wie, x: S.sx, y: S.sy, vx: S.vx, vy: S.vy, nass: false };
    // Im Flug über eine nasse Stelle aus der Tafel gefallen: nicht hinübergekommen.
    state.grund = v.nass ? "nass" : wie;
    const y = v.y - kern.basis(v.x);
    const w = Math.atan2(S.ty, S.tx);
    // Fahrer und Schlitten trennen sich (fürs Bild).
    state.verlust = {
      wie, t0: state.zeit, x: v.x, y,
      fahrer: { x: v.x, y: y + 0.5, vx: v.vx * 0.55, vy: (v.vy + kern.hangBei(v.x) * v.vx) * 0.3 + 2.4, w, dw: wie === "stehen" ? -2 : -6 - Math.random() * 3 },
      schlitten: { x: v.x, y, vx: v.vx * 0.3, vy: 1.2, w, dw: wie === "stehen" ? -1.6 : 4 + Math.random() * 3 },
    };
    if (wie === "fels") {
      state.stoss = 0.9;
      ton("kreidebahn.fels", { laut: 0.85 }, 0);
      staub(v.x + 0.4, y + 0.5, 22, 2.2);
      kruemel(v.x + 0.4, y + 0.4, 12, 1.6, "#c9d2d4");
      state.verlust.fahrer.vx = -1.5;
      state.verlust.schlitten.vx = -0.8;
    } else if (wie === "tiefe") {
      ton("kreidebahn.fall", { laut: 0.8 }, 0);
      if (v.nass) {
        ton("kreidebahn.nass", { laut: 0.7, hoehe: 0.8 }, 0);
        tropfen(v.x, Math.max(0.2, y), 10, 1.3);
      }
      state.verlust.fahrer = null;
      state.verlust.schlitten.vy = v.vy + kern.hangBei(v.x) * v.vx;
      state.verlust.schlitten.vx = v.vx;
      state.verlust.schlitten.dw = 0.8;
    } else {
      state.stoss = wie === "stehen" ? 0.25 : 0.7;
      ton("kreidebahn.sturz", { laut: wie === "stehen" ? 0.55 : 0.9 }, 0);
      staub(v.x, y + 0.3, wie === "stehen" ? 8 : 20, wie === "stehen" ? 0.8 : 1.8);
    }
    kids()?.vibrate?.([30, 40, 60]);
    if (nurBild) return;
    zeiger.da = false;
    tasten.unten = false;
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Finger – alle drei Schritte gelesen und aufgezeichnet
  // ---------------------------------------------------------------------------
  const promille = (rel) => Math.round(clamp(((rel - K.PEN_MIN) / (K.PEN_MAX - K.PEN_MIN)) * 1000, 0, 1000));
  // Auf der Tafel: eins zu eins – die Kreide steht auf der Höhe des Fingers.
  const relVon = (cssY) => (view.boardY0 - cssY * view.dpr) / view.m;
  // In der Daumenleiste (hochkant): gestreckt, jede Schreiblinie ein Meter.
  const relDaumen = (cssY) => K.PEN_MAX - (cssY - view.daumen.a) / view.daumen.proM;
  const inLeiste = (cssY) => Boolean(view.daumen) && cssY >= view.daumen.y0;
  const relAus = (t) => K.PEN_MIN + ((K.PEN_MAX - K.PEN_MIN) * t) / 1000;

  // Wohin der Spieler die Kreide gerade hält (Promille), und ob sie aufliegt.
  // Wo der Finger aufgesetzt wurde, entscheidet, wie er zählt: in der
  // Daumenleiste gestreckt, auf der Tafel eins zu eins. Aufgezeichnet wird
  // nur die Höhe auf der Tafel – auf jedem Gerät dieselbe Zahl.
  function eingabe() {
    let t = state.zielT;
    if (tasten.aktiv) t = promille(tasten.rel);
    else if (zeiger.da || zeiger.schwebt) t = promille(zeiger.griff === "daumen" && view.daumen ? relDaumen(zeiger.y) : relVon(zeiger.y));
    return { t, d: zeiger.da || tasten.unten ? 1 : 0 };
  }

  // Der Finger zählt alle drei Schritte (33 ms): Dort wird er gelesen und
  // aufgezeichnet – genau zur Spielzeit des Takts. a, b: wo der Schlitten
  // ist (Dezimeter); c: die Höhe der Kreide (Promille) mal 8, dazu 1, solange
  // sie aufliegt.
  function fingerLesen() {
    const S = state.S;
    const z = state.autopilot ? pilot.ziel(S, state.autopilot) : eingabe();
    state.zielT = z.t;
    state.drueck = z.d;
    state.ziel = { a: Math.round(S.sx * 10), b: Math.round((S.sy - kern.basis(S.sx)) * 10), c: z.t * 8 + z.d };
    gegner?.takt(state.punkte, state.ziel);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function merkeVor(S) {
    state.vor = { sx: S.sx, sy: S.sy, tx: S.tx, ty: S.ty, py: S.pen.y };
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
      kern.schritt(S, state.zielT, state.drueck);
      nachSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) fingerLesen();
    }
    if (S.aus) state.rest = 0;
  }

  // Vorausgerechnet: wohin er fliegt, wenn der Finger so bleibt – solange
  // die Kreide abgehoben ist, über Nassem liegt oder er in der Luft ist.
  // BOGEN_N Schritte reichen über die längste nasse Stelle.
  const BOGEN_N = 190;
  function bogenTakt() {
    const S = state.S;
    state.bogen = null;
    if (state.endet || !(state.phase === "spiel" || state.phase === "zuschauen") || S.tick === 0) return;
    if (S.auf && S.pen.unten && !S.pen.nass && !kern.inNass(S.pen.x)) return;
    const T = kern.klon(S);
    const punkte = [];
    let flog = !T.auf;
    let ende = null;
    for (let n = 0; n < BOGEN_N; n += 1) {
      kern.schritt(T, state.zielT, state.drueck);
      if (T.aus) { ende = T.verlust.wie === "tiefe" ? "tief" : "sturz"; break; }
      if (!T.auf) { flog = true; if (n % 3 === 0) punkte.push([T.sx, T.sy - kern.basis(T.sx)]); }
      else if (flog) { ende = "landet"; punkte.push([T.sx, T.sy - kern.basis(T.sx)]); break; }
    }
    if (punkte.length > 1) state.bogen = { punkte, ende };
  }

  function nebenbei(dt) {
    state.stoss = Math.max(0, state.stoss - dt * 2.4);
    teileTakt(dt);
    // Die Pfeiltasten schieben die Kreide.
    if (tasten.hoch || tasten.runter) {
      tasten.rel = clamp(tasten.rel + (tasten.hoch ? 1 : -1) * TASTE_TEMPO * dt, K.PEN_MIN, K.PEN_MAX);
    }
    const S = state.S;
    // Vor dem Start schwebt die Kreide dort, wo der Finger sie hinhält.
    if (state.phase === "bereit") {
      const z = eingabe();
      state.zeigeY += (relAus(z.t) - state.zeigeY) * Math.min(1, dt * 18);
    }
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    if (laeuft) {
      // Kreidestaub an der Spitze, solange sie zeichnet.
      const P = S.pen;
      if (P.unten && !P.fels && !P.nass && Math.random() < dt * 22) {
        teil("staub", P.x, P.y, -0.3 + Math.random() * 0.4, (Math.random() - 0.3) * 0.4, 0.4 + Math.random() * 0.4, 0.02 + Math.random() * 0.03);
      }
      // Über Nassem hält sie nicht: Es tropft von der Spitze.
      if (P.unten && P.nass && Math.random() < dt * 14) tropfen(P.x, P.y, 1, 0.4);
      // Wo die Welt eben gezeichnet wird (VOR vor der Kreide), staubt es
      // an den Felsen, die gerade erscheinen.
      const rand = S.pen.x + K.VOR;
      for (let i = S.W.felsen.length - 1; i >= 0; i -= 1) {
        const f = S.W.felsen[i];
        if (f.x0 > rand) continue;
        if (f.x1 < rand - 1) break;
        if (Math.random() < dt * 40) {
          const h = kern.profil(f, rand);
          const y = f.art === "unten" ? Math.random() * h : h + Math.random() * (K.H - h);
          teil("staub", rand, y, -0.2 - Math.random() * 0.4, (Math.random() - 0.5) * 0.3, 0.5 + Math.random() * 0.4, 0.025 + Math.random() * 0.04, "#d6dde0");
        }
      }
      // Hinter den Kufen stiebt es ein wenig.
      const v = Math.hypot(S.vx, S.vy);
      if (S.auf && v > 4 && Math.random() < dt * v * 1.6) {
        const x = S.sx - 0.7 * S.tx;
        teil("staub", x, S.sy - kern.basis(S.sx) - 0.7 * S.ty + 0.03, -Math.random() * 0.8, Math.random() * 0.6, 0.35 + Math.random() * 0.35, 0.02 + Math.random() * 0.04);
      }
    }
    if (state.verlust) {
      const V = state.verlust;
      for (const k of [V.fahrer, V.schlitten]) {
        if (!k) continue;
        k.vy -= 9.5 * dt;
        k.x += k.vx * dt;
        k.y += k.vy * dt;
        k.w += k.dw * dt;
        k.dw *= 1 - dt * 0.8;
        // Auf der Linie (oder am Boden) bleibt er liegen.
        const h = kern.linieRel(state.S, k.x);
        const boden = h !== null && k.y > h - 0.5 ? h : -UNTEN - 3;
        if (V.wie !== "tiefe" && k.y < boden + 0.12) {
          k.y = boden + 0.12;
          k.vy = Math.abs(k.vy) > 1.5 ? -k.vy * 0.3 : 0;
          k.vx *= 0.7;
          k.dw *= 0.6;
        }
      }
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
      gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | 4 });
    }
    nebenbei(dt);
    state.bogenBild += 1;
    if (state.bogenBild % 2 === 0) bogenTakt();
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
  // In Bildpunkten: m je Meter; boardY0, wo der Tafelboden (Höhe null) liegt;
  // penPx, wo die Kreide steht; ut, wie hoch die Ablage ist (Meter); unten,
  // wo sie aufhört. Hochkant (hoch) liegt darunter die Daumenleiste: daumen
  // sagt in CSS-Pixeln, wo sie beginnt (y0) und welche Höhe der Kreide wo
  // liegt (a: zuoberst, b: zuunterst).
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, sicher: 0, s: 30, m: 30, pw: 0, ph: 0, boardY0: 0, penPx: 0, oben: 0, ut: UNTEN, unten: 0, hoch: false, daumen: null };

  function buildPlatz() {
    const platz = shell.el("div", "kb-platz");
    feld = shell.el("div", "kb-feld");
    canvas = document.createElement("canvas");
    canvas.className = "kb-canvas";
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
    const spanne = K.PEN_MAX - K.PEN_MIN;
    // Hochkant: deutlich höher als breit.
    view.hoch = cssH - frei > cssW * 1.25;
    if (view.hoch) {
      // Der Massstab: Die Breite trägt genau Schlitten, Abstand und Sicht –
      // die Tafel wird so gross, wie die Breite es zulässt. Darunter braucht
      // die Daumenleiste Platz: mindestens DAUMEN_G mal so fein wie die Tafel.
      const ut = UNTEN;
      const s = Math.min(cssW / (HINTEN + K.D + K.VOR + RECHTS_H),
        (cssH - frei - sicher - 2 * DAUMEN_RAND) / (OBEN_KNAPP + K.H + ut + spanne * DAUMEN_G));
      const tafel = (OBEN_KNAPP + K.H + ut) * s;
      const platz = cssH - frei - sicher - tafel;
      // Die Leiste: so fein, wie es der Platz erlaubt, aber nicht feiner als
      // DAUMEN_PX – sonst muss der Daumen zu weit. Was übrig bleibt, geht
      // zu drei Fünfteln über die Tafel (Himmel), der Rest in die Leiste.
      const proM = Math.max(1, Math.min(Math.max(DAUMEN_PX, s * DAUMEN_G), (platz - 2 * DAUMEN_RAND) / spanne));
      const uebrig = Math.max(0, platz - 2 * DAUMEN_RAND - spanne * proM);
      const himmel = Math.round(uebrig * 0.6);
      view.s = s;
      view.m = s * dpr;
      view.ut = ut;
      view.boardY0 = Math.round((frei + himmel + (OBEN_KNAPP + K.H) * s) * dpr);
      view.unten = view.boardY0 + Math.round(ut * view.m);
      const y0 = view.unten / dpr;
      const a = y0 + DAUMEN_RAND + (uebrig - himmel) / 2;
      view.daumen = { y0, a, b: a + spanne * proM, proM };
      view.penPx = Math.round(Math.max((HINTEN + K.D) * view.m, Math.min(view.pw * 0.6, view.pw - (K.VOR + RECHTS_H) * view.m)));
    } else {
      // Quer: Mindestens SICHT_B Meter Tafel in der Breite und die ganze Bahn
      // in der Höhe (mit der Ablage darunter). Die Kreide steht so weit
      // rechts, dass vor ihr die ganze Sicht (VOR) Platz hat, bei gut drei
      // Fünfteln; der Schlitten fährt D dahinter.
      const knapp = frei > 0;
      const ut = knapp ? UNTEN_KNAPP : UNTEN;
      const s = Math.min(cssW / SICHT_B, (cssH - frei) / (K.H + ut + (knapp ? OBEN_KNAPP : OBEN)));
      view.s = s;
      view.m = s * dpr;
      view.ut = ut;
      view.boardY0 = view.ph - Math.round(ut * view.m);
      view.unten = view.ph;
      view.daumen = null;
      view.penPx = Math.round(Math.max((K.D + 2.2) * view.m, Math.min(view.pw * 0.6, view.pw - (K.VOR + RECHTS) * view.m)));
    }
    view.oben = view.boardY0 / view.m;
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    bilder.clear();
    weltBilder.clear();
    stuecke.clear();
    state.gemalt = -1;
    promptSetzen();
  }

  // ---------------------------------------------------------------------------
  // Vorgemaltes: Die Tafel mit Himmel und Ablage, die Berge und Hügel, die
  // Felsen, die Linie in Stücken, der Schlitten. Auf dem iPhone rastert der
  // Prozessor jede Fläche – was sich nicht ändert, wird einmal gemalt und
  // dann nur noch aufgelegt, 1:1.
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

  // Felsen und nasse Stellen: je ein Bild, solange sie zu sehen sind – was
  // hinter der Kamera liegt (bis x1), fällt wieder weg.
  const weltBilder = new Map();
  function weltBild(key, x1, w, h, malen) {
    const e = weltBilder.get(key);
    if (e) return e.b;
    const b = document.createElement("canvas");
    b.width = Math.max(1, Math.ceil(w));
    b.height = Math.max(1, Math.ceil(h));
    malen(b.getContext("2d"), b.width, b.height);
    weltBilder.set(key, { b, x1 });
    return b;
  }

  function weltBilderWeg(links) {
    for (const [key, e] of weltBilder) if (e.x1 < links - 2) weltBilder.delete(key);
  }

  // Körnung: kleine Löcher in der Kreide, damit sie wie Kreide aussieht.
  function koernen(q, w, h, dichte, r, rnd = Math.random) {
    q.save();
    q.globalCompositeOperation = "destination-out";
    const n = Math.round(w * h * dichte);
    for (let i = 0; i < n; i += 1) {
      q.globalAlpha = 0.25 + rnd() * 0.6;
      q.fillRect(rnd() * w, rnd() * h, r * (0.5 + rnd()), r * (0.5 + rnd()));
    }
    q.restore();
  }

  // Ein Kreidestrich durch Punkte (in Bildpunkten): zweimal, leicht versetzt.
  function strich(q, punkte, breite, farbe, alpha = 1, rnd = Math.random) {
    q.strokeStyle = farbe;
    q.lineCap = "round";
    q.lineJoin = "round";
    for (let k = 0; k < 2; k += 1) {
      q.globalAlpha = alpha * (k ? 0.45 : 0.9);
      q.lineWidth = breite * (k ? 0.6 : 1);
      const j = breite * 0.35 * k;
      q.beginPath();
      punkte.forEach(([x, y], i) => {
        const px = x + (rnd() - 0.5) * j, py = y + (rnd() - 0.5) * j;
        if (i) q.lineTo(px, py); else q.moveTo(px, py);
      });
      q.stroke();
    }
    q.globalAlpha = 1;
  }

  // Die Tafel: Schiefer mit Wischspuren und halb gelöschten Formeln, Sterne,
  // Mond, am Rand dunkler; unten die hölzerne Ablage.
  function tafelBild() {
    const { pw, ph, m } = view;
    return bild("tafel", pw, ph, (q, w, h) => {
      const rnd = zufallVon(77);
      q.fillStyle = SCHIEFER;
      q.fillRect(0, 0, w, h);
      // Wolkige Wischspuren: weiche helle und dunkle Flecken.
      for (let i = 0; i < 26; i += 1) {
        const x = rnd() * w, y = rnd() * h, r = (1.5 + rnd() * 4.5) * m;
        const hell = rnd() < 0.6;
        const gr = q.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, hell ? "rgba(200,220,215,0.045)" : "rgba(0,0,0,0.06)");
        gr.addColorStop(1, "rgba(0,0,0,0)");
        q.fillStyle = gr;
        q.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      // Bögen vom Schwamm.
      q.lineCap = "round";
      for (let i = 0; i < 7; i += 1) {
        const x = rnd() * w, y = rnd() * h * 0.8, r = (2 + rnd() * 4) * m;
        q.strokeStyle = "rgba(210,225,220,0.022)";
        q.lineWidth = (0.6 + rnd() * 0.8) * m;
        q.beginPath();
        q.arc(x, y, r, Math.PI * (1.1 + rnd() * 0.3), Math.PI * (1.6 + rnd() * 0.3));
        q.stroke();
      }
      // Halb gelöschte Formeln von der letzten Stunde.
      const formeln = ["v² = 2·g·h", "a = g·sin α − μ·g·cos α", "s = ½·g·t²", "E = m·g·h", "F = μ·N", "y = x·tan α − g·x²/(2v²)", "t = √(2h/g)"];
      q.fillStyle = KREIDE;
      for (let i = 0; i < 5; i += 1) {
        const gross = (0.32 + rnd() * 0.22) * m;
        q.font = `italic 500 ${Math.round(gross)}px Georgia, "Times New Roman", serif`;
        q.globalAlpha = 0.035 + rnd() * 0.03;
        const x = rnd() * w * 0.8, y = h * (0.12 + rnd() * 0.75);
        q.save();
        q.translate(x, y);
        q.rotate((rnd() - 0.5) * 0.12);
        q.fillText(formeln[Math.floor(rnd() * formeln.length)], 0, 0);
        q.restore();
      }
      q.globalAlpha = 1;
      // Der Himmel: Sterne (kleine Kreuze und Punkte) und der Mond.
      const himmelUnten = Math.min(h, view.boardY0 - 3.2 * m);
      for (let i = 0; i < Math.round((w * himmelUnten) / (m * m) * 0.5); i += 1) {
        const x = rnd() * w, y = rnd() * himmelUnten;
        const r = (0.02 + rnd() * 0.04) * m;
        q.globalAlpha = 0.25 + rnd() * 0.55;
        q.fillStyle = rnd() < 0.15 ? GELB : KREIDE;
        if (rnd() < 0.2) {
          q.fillRect(x - r * 2.2, y - r * 0.35, r * 4.4, r * 0.7);
          q.fillRect(x - r * 0.35, y - r * 2.2, r * 0.7, r * 4.4);
        } else q.fillRect(x - r / 2, y - r / 2, r, r);
      }
      q.globalAlpha = 1;
      // Wolken: lange, flache Bänder, mit der Seite der Kreide gewischt,
      // oben ein heller Rand.
      const wolken = clamp(Math.round(himmelUnten / (3.2 * m)), 1, 3);
      for (let i = 0; i < wolken; i += 1) {
        const breit = (5 + rnd() * 5) * m;
        const x0 = ((i + 0.2 + rnd() * 0.5) / wolken) * w - breit / 2;
        const y0 = (0.18 + ((i * 0.618) % 1) * 0.6) * himmelUnten;
        const dick = (0.18 + rnd() * 0.14) * m;
        q.fillStyle = "#dfe6ea";
        for (let k = 0; k < 4; k += 1) {
          q.globalAlpha = 0.035;
          q.beginPath();
          q.ellipse(x0 + breit * (0.3 + rnd() * 0.4), y0 + (rnd() - 0.5) * dick, breit * (0.3 + rnd() * 0.2), dick * (0.8 + rnd() * 0.6), 0, 0, TAU);
          q.fill();
        }
        const pts = [];
        for (let x = 0; x <= breit; x += 0.25 * m) {
          const u = x / breit;
          pts.push([x0 + x, y0 - Math.sin(Math.PI * u) * dick * (1 + 0.3 * Math.sin(u * 17 + i)) ]);
        }
        strich(q, pts, Math.max(1, 0.035 * m), "#e4eaee", 0.3, rnd);
        const unten = [];
        for (let x = breit * 0.1; x <= breit * 0.95; x += 0.3 * m) unten.push([x0 + x, y0 + dick * 0.35 + Math.sin(x / m) * 0.02 * m]);
        strich(q, unten, Math.max(1, 0.025 * m), "#e4eaee", 0.14, rnd);
        q.globalAlpha = 1;
      }
      const mond = mondOrt();
      const mr = mond.r;
      // Ein weicher Schein um den Mond.
      const gr = q.createRadialGradient(mond.x, mond.y, mr * 0.8, mond.x, mond.y, mr * 3.2);
      gr.addColorStop(0, "rgba(246,236,200,0.1)");
      gr.addColorStop(1, "rgba(246,236,200,0)");
      q.fillStyle = gr;
      q.fillRect(mond.x - mr * 3.2, mond.y - mr * 3.2, mr * 6.4, mr * 6.4);
      // Die Sichel: ein Kreis, schraffiert, mit einem Ausschnitt.
      q.save();
      q.beginPath();
      q.arc(mond.x, mond.y, mr, 0, TAU);
      q.clip();
      q.fillStyle = "rgba(246,238,206,0.16)";
      q.fillRect(mond.x - mr, mond.y - mr, 2 * mr, 2 * mr);
      q.strokeStyle = "#f6eecf";
      q.lineWidth = Math.max(1, 0.035 * m);
      for (let i = -12; i <= 12; i += 1) {
        q.globalAlpha = 0.35 + rnd() * 0.3;
        q.beginPath();
        q.moveTo(mond.x + (i / 12) * mr - mr, mond.y + mr);
        q.lineTo(mond.x + (i / 12) * mr + mr * 0.4, mond.y - mr);
        q.stroke();
      }
      q.globalCompositeOperation = "destination-out";
      q.globalAlpha = 1;
      q.beginPath();
      q.arc(mond.x - mr * 0.48, mond.y - mr * 0.22, mr * 0.88, 0, TAU);
      q.fill();
      q.restore();
      q.save();
      q.beginPath();
      q.arc(mond.x - mr * 0.48, mond.y - mr * 0.22, mr * 0.88, 0, TAU);
      q.rect(0, 0, w, h);
      q.clip("evenodd");
      q.strokeStyle = "#f8f1d6";
      q.lineWidth = Math.max(1.2, 0.06 * m);
      q.globalAlpha = 0.9;
      q.beginPath();
      q.arc(mond.x, mond.y, mr, 0, TAU);
      q.stroke();
      q.restore();
      if (view.daumen) { daumenTafel(q, w, h, rnd); kerbenMalen(q); }
      // Die Tafel wird zum Rand hin dunkler.
      const v = q.createRadialGradient(w * 0.5, h * 0.45, Math.min(w, h) * 0.35, w * 0.5, h * 0.45, Math.max(w, h) * 0.8);
      v.addColorStop(0, "rgba(0,0,0,0)");
      v.addColorStop(1, "rgba(0,0,0,0.38)");
      q.fillStyle = v;
      q.fillRect(0, 0, w, h);
      koernen(q, w, h, 0.0016, Math.max(1, 0.03 * m), rnd);
    });
  }

  // Hochkant: Unter der Ablage liegt die Daumenleiste – ein zweites, etwas
  // dunkleres Stück Tafel mit Schreiblinien. Jede Linie steht für einen Meter
  // Höhe der Kreide (links die Zahl), genau wie die Kerben am linken Rand der
  // Tafel darüber.
  function daumenY(rel) {
    const d = view.daumen;
    return d.a + (K.PEN_MAX - rel) * d.proM;
  }

  function daumenTafel(q, w, h, rnd) {
    const { m, dpr } = view;
    const top = view.unten;
    q.save();
    q.globalAlpha = 1;
    q.fillStyle = "#1a2325";
    q.fillRect(0, top, w, h - top);
    for (let i = 0; i < 7; i += 1) {
      const x = rnd() * w, y = top + rnd() * (h - top), r = (1.5 + rnd() * 3) * m;
      const gr = q.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, rnd() < 0.6 ? "rgba(200,220,215,0.04)" : "rgba(0,0,0,0.08)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      q.fillStyle = gr;
      q.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    // Ein Bogen vom Schwamm.
    q.strokeStyle = "rgba(210,225,220,0.025)";
    q.lineWidth = 0.9 * m;
    q.beginPath();
    q.arc(w * 0.62, top + (h - top) * 0.75, 3.2 * m, Math.PI * 1.15, Math.PI * 1.75);
    q.stroke();
    dorfMalen(q, w, h, top, rnd);
    // Der Schatten der Ablage.
    const sch = q.createLinearGradient(0, top, 0, top + 0.6 * m);
    sch.addColorStop(0, "rgba(0,0,0,0.55)");
    sch.addColorStop(1, "rgba(0,0,0,0)");
    q.fillStyle = sch;
    q.fillRect(0, top, w, 0.6 * m);
    // Die Schreiblinien, je Meter eine; dazu die Zahl.
    const gross = Math.round(clamp(0.4 * m, 10 * dpr, 15 * dpr));
    q.font = `italic 600 ${gross}px Georgia, "Times New Roman", serif`;
    q.textAlign = "left";
    q.textBaseline = "middle";
    const links = 0.3 * m;
    for (let k = 1; k <= 8; k += 1) {
      const y = daumenY(k) * dpr;
      const pts = [];
      for (let x = links + gross * 1.3; x < w - links; x += 0.45 * m) pts.push([x, y + (rnd() - 0.5) * 0.025 * m]);
      pts.push([w - links, y]);
      strich(q, pts, Math.max(1, 0.03 * m), KREIDE, 0.1, rnd);
      q.globalAlpha = 0.28;
      q.fillStyle = KREIDE;
      q.fillText(String(k), links, y);
    }
    q.globalAlpha = 1;
    koernen(q, w, h, 0.0012, Math.max(1, 0.03 * m), rnd);
    q.restore();
  }

  // Unten im Tal, wohin die Fahrt geht: ein Dorf in blasser Kreide – Hänge
  // mit Tannen, Häuser mit hellen Fenstern, die Kirche, Rauch aus den
  // Kaminen. Nur Schmuck: Der Daumen verdeckt hier nichts, was zählt.
  function dorfMalen(q, w, h, top, rnd) {
    const { m, dpr } = view;
    const boden = h - view.sicher * dpr - 0.45 * m;
    const Z = boden - top;
    if (Z < 3 * m) return;
    q.save();
    q.lineCap = "round";
    q.lineJoin = "round";
    // Tannen: Zickzack in grüner Kreide.
    const tanne = (x, y, gr, alpha) => {
      const hh = gr * m, bb = gr * 0.4 * m;
      q.strokeStyle = GRUEN;
      q.lineWidth = Math.max(1, 0.03 * m);
      q.globalAlpha = alpha;
      q.beginPath();
      q.moveTo(x, y); q.lineTo(x, y - hh);
      for (let i = 0; i <= 3; i += 1) {
        const t = i / 3, yy = y - hh + t * hh * 0.9, b = bb * (0.2 + t * 0.8);
        q.moveTo(x - b, yy + 0.07 * m); q.lineTo(x, yy - 0.04 * m); q.lineTo(x + b, yy + 0.07 * m);
      }
      q.stroke();
      q.globalAlpha = 1;
    };
    // Schnee: Schraffur unter einem Grat, nach unten auslaufend.
    const schnee = (f, alpha) => {
      const pts = [];
      for (let x = 0; x <= w; x += 0.25 * m) pts.push([x, f(x)]);
      q.beginPath();
      q.moveTo(0, h);
      pts.forEach(([x, y]) => q.lineTo(x, y));
      q.lineTo(w, h);
      q.closePath();
      q.globalAlpha = 1;
      q.fillStyle = `rgba(215,228,232,${0.035 * alpha})`;
      q.fill();
      q.save();
      q.clip();
      q.strokeStyle = KREIDE;
      q.lineWidth = Math.max(1, 0.022 * m);
      for (let x = 0; x < w; x += 0.16 * m) {
        const y0 = f(x), l = (0.25 + rnd() * 0.6) * m;
        q.globalAlpha = (0.05 + rnd() * 0.05) * alpha;
        q.beginPath();
        q.moveTo(x, y0 + 0.06 * m);
        q.lineTo(x - l * 0.4, y0 + l);
        q.stroke();
      }
      q.restore();
      strich(q, pts, Math.max(1, 0.04 * m), KREIDE, 0.3 * alpha, rnd);
    };
    // Ein paar Sterne über dem Tal.
    for (let i = 0; i < Math.round(w / m) * 1.4; i += 1) {
      const x = rnd() * w, y = top + 0.8 * m + rnd() * (Z * 0.42 - 0.8 * m), r = (0.02 + rnd() * 0.035) * m;
      q.globalAlpha = 0.18 + rnd() * 0.35;
      q.fillStyle = rnd() < 0.15 ? GELB : KREIDE;
      q.fillRect(x - r / 2, y - r / 2, r, r);
    }
    q.globalAlpha = 1;
    // Hinten ein ferner, sanfter Grat über dem Tal, mit Tannen.
    const grat = (x) => boden - Z * (0.48 + 0.07 * Math.sin((x / w) * 5.3 + 1) + 0.025 * Math.sin((x / w) * 14));
    schnee(grat, 0.6);
    for (let x = 0.2 * m; x < w; x += (0.4 + rnd() * 0.9) * m) if (rnd() < 0.6) tanne(x, grat(x) + 0.1 * m, 0.3 + rnd() * 0.2, 0.26);
    // Die Hänge links und rechts, dazwischen der breite Talboden.
    const hang = (x) => {
      const u = x / w;
      const l = Math.max(0, 1 - u / 0.36), r = Math.max(0, (u - 0.66) / 0.34);
      return boden - (l ** 1.6 * 0.4 + r ** 1.6 * 0.34) * Z - Math.sin(u * 11) * 0.06 * m;
    };
    schnee(hang, 1);
    for (let x = 0.3 * m; x < w * 0.3; x += (0.45 + rnd() * 0.7) * m) tanne(x, hang(x) + 0.12 * m, 0.55 + rnd() * 0.55, 0.38);
    for (let x = w * 0.72; x < w - 0.3 * m; x += (0.45 + rnd() * 0.7) * m) tanne(x, hang(x) + 0.12 * m, 0.5 + rnd() * 0.55, 0.38);
    // Die Häuser, dazwischen die Kirche.
    const fenster = [];
    const rauch = [];
    const haus = (x, b, hh, dach) => {
      const y = hang(x + b / 2) + 0.05 * m;
      const umriss = [[x, y], [x, y - hh], [x - 0.12 * m, y - hh], [x + b / 2, y - hh - dach], [x + b + 0.12 * m, y - hh], [x + b, y - hh], [x + b, y]];
      q.beginPath();
      umriss.forEach(([px, py], i) => (i ? q.lineTo(px, py) : q.moveTo(px, py)));
      q.closePath();
      q.globalAlpha = 1;
      q.fillStyle = "rgba(20,28,30,0.9)";
      q.fill();
      strich(q, umriss, Math.max(1, 0.035 * m), KREIDE, 0.42, rnd);
      // Schnee auf dem Dach.
      strich(q, [[x - 0.08 * m, y - hh - 0.02 * m], [x + b / 2, y - hh - dach - 0.03 * m], [x + b + 0.08 * m, y - hh - 0.02 * m]], Math.max(1.5, 0.07 * m), KREIDE, 0.5, rnd);
      const n = b > 0.9 * m ? 2 : 1;
      for (let i = 0; i < n; i += 1) if (rnd() < 0.8) fenster.push([x + (b * (i + 0.5)) / n, y - hh * 0.5]);
      if (rnd() < 0.55) rauch.push([x + b * 0.72, y - hh - dach * 0.55]);
      return y;
    };
    let x = w * 0.2;
    const kirche = w * (0.5 + rnd() * 0.08);
    while (x < w * 0.8) {
      if (Math.abs(x - kirche) < 1.2 * m) {
        // Die Kirche: Schiff und Turm mit spitzem Dach und Kreuz.
        const y = haus(x, 1.3 * m, 0.75 * m, 0.45 * m);
        const tx = x + 1.3 * m, tb = 0.48 * m, th = 1.75 * m;
        const turm = [[tx, y], [tx, y - th], [tx + tb / 2, y - th - 0.85 * m], [tx + tb, y - th], [tx + tb, y]];
        q.beginPath();
        turm.forEach(([px, py], i) => (i ? q.lineTo(px, py) : q.moveTo(px, py)));
        q.closePath();
        q.globalAlpha = 1;
        q.fillStyle = "rgba(20,28,30,0.9)";
        q.fill();
        strich(q, turm, Math.max(1, 0.035 * m), KREIDE, 0.45, rnd);
        const kx = tx + tb / 2, ky = y - th - 0.85 * m;
        strich(q, [[kx, ky], [kx, ky - 0.3 * m]], Math.max(1, 0.03 * m), GELB, 0.6, rnd);
        strich(q, [[kx - 0.1 * m, ky - 0.2 * m], [kx + 0.1 * m, ky - 0.2 * m]], Math.max(1, 0.03 * m), GELB, 0.6, rnd);
        fenster.push([kx, y - th * 0.62]);
        x = tx + tb + (0.35 + rnd() * 0.4) * m;
        continue;
      }
      const b = (0.8 + rnd() * 0.45) * m;
      haus(x, b, (0.55 + rnd() * 0.3) * m, (0.32 + rnd() * 0.2) * m);
      x += b + (0.3 + rnd() * 0.5) * m;
    }
    // Helle Fenster: ein warmer Schein und ein gelber Fleck.
    for (const [fx, fy] of fenster) {
      const gr = q.createRadialGradient(fx, fy, 0, fx, fy, 0.45 * m);
      gr.addColorStop(0, "rgba(246,220,134,0.16)");
      gr.addColorStop(1, "rgba(246,220,134,0)");
      q.globalAlpha = 1;
      q.fillStyle = gr;
      q.fillRect(fx - 0.45 * m, fy - 0.45 * m, 0.9 * m, 0.9 * m);
      q.fillStyle = GELB;
      q.globalAlpha = 0.7;
      q.fillRect(fx - 0.07 * m, fy - 0.08 * m, 0.14 * m, 0.16 * m);
    }
    // Rauch aus den Kaminen.
    for (const [rx, ry] of rauch) {
      const p = [];
      for (let t = 0; t <= 1; t += 0.1) p.push([rx + Math.sin(t * 7) * 0.12 * m + t * 0.35 * m, ry - t * 1.1 * m]);
      strich(q, p, Math.max(1, 0.03 * m), KREIDE, 0.16, rnd);
    }
    q.restore();
  }

  // Hochkant: Kerben am linken Rand der Tafel, je Meter eine – dieselben
  // Höhen wie die Schreiblinien der Daumenleiste.
  function kerbenMalen(q) {
    const { m } = view;
    q.save();
    for (let k = 1; k <= 8; k += 1) {
      const y = view.boardY0 - k * m;
      strich(q, [[0, y], [0.3 * m, y]], Math.max(1, 0.04 * m), KREIDE, 0.32, Math.random);
    }
    q.restore();
  }

  function mondOrt() {
    const { pw, m, frei, dpr } = view;
    const oben = frei * dpr;
    const himmel = Math.max(m * 2, view.boardY0 - K.H * 0.55 * m - oben);
    const r = clamp(himmel * 0.1, 0.6 * m, Math.min(pw * 0.12, 1.5 * m));
    return { x: pw * 0.8, y: oben + Math.max(r * 1.6, himmel * 0.32), r };
  }

  // Die Ablage: Holz, mit Kreidestücken und einem Schwamm. Darüber ein
  // Schatten auf der Tafel.
  function ablageBild() {
    const { pw, m } = view;
    const hoch = view.unten - view.boardY0;
    return bild("ablage", pw, hoch + Math.round(0.25 * m), (q, w, h) => {
      const rnd = zufallVon(5);
      const o = Math.round(0.25 * m);
      const sch = q.createLinearGradient(0, 0, 0, o);
      sch.addColorStop(0, "rgba(0,0,0,0)");
      sch.addColorStop(1, "rgba(0,0,0,0.35)");
      q.fillStyle = sch;
      q.fillRect(0, 0, w, o);
      q.fillStyle = "#5b3d27";
      q.fillRect(0, o, w, h - o);
      q.fillStyle = "#7a5436";
      q.fillRect(0, o, w, Math.max(2, 0.14 * m));
      q.fillStyle = "rgba(255,230,190,0.18)";
      q.fillRect(0, o, w, Math.max(1, 0.03 * m));
      // Maserung.
      q.strokeStyle = "rgba(30,15,5,0.35)";
      q.lineWidth = Math.max(1, 0.018 * m);
      for (let i = 0; i < 9; i += 1) {
        const y = o + (0.2 + rnd() * 0.65) * (h - o);
        q.beginPath();
        q.moveTo(0, y);
        for (let x = 0; x <= w; x += 0.8 * m) q.lineTo(x, y + Math.sin(x / m + i) * 0.03 * m);
        q.stroke();
      }
      // Kreidestaub auf dem Holz.
      q.fillStyle = "rgba(240,236,225,0.22)";
      for (let i = 0; i < w / m * 6; i += 1) q.fillRect(rnd() * w, o + rnd() * 0.12 * m, 0.03 * m, 0.02 * m);
      // Ein paar Kreidestücke und der Schwamm.
      const stueck = (x, l, farbe) => {
        q.fillStyle = "rgba(0,0,0,0.3)";
        q.fillRect(x + 0.03 * m, o - 0.02 * m, l * m, 0.09 * m);
        q.fillStyle = farbe;
        q.fillRect(x, o - 0.09 * m, l * m, 0.09 * m);
      };
      stueck(0.06 * w, 0.42, KREIDE);
      stueck(0.06 * w + 0.55 * m, 0.24, ROSA);
      stueck(0.06 * w + 0.92 * m, 0.3, GELB);
      const sx = w - 1.9 * m;
      q.fillStyle = "rgba(0,0,0,0.35)";
      q.fillRect(sx + 0.06 * m, o - 0.2 * m, 1.1 * m, 0.24 * m);
      q.fillStyle = "#c79a45";
      q.fillRect(sx, o - 0.28 * m, 1.1 * m, 0.2 * m);
      q.fillStyle = "#3d3a52";
      q.fillRect(sx, o - 0.1 * m, 1.1 * m, 0.1 * m);
      // Hochkant liegt darunter die Daumenleiste: Die Ablage hat eine Kante.
      if (view.daumen) {
        q.fillStyle = "rgba(20,10,4,0.45)";
        q.fillRect(0, h - Math.max(2, 0.12 * m), w, Math.max(2, 0.12 * m));
        q.fillStyle = "rgba(255,230,190,0.1)";
        q.fillRect(0, h - Math.max(2, 0.12 * m), w, Math.max(1, 0.02 * m));
      }
    });
  }

  // Die Berge hinten: zwei Ketten in Kreide, die hintere blasser, Schnee auf
  // den Gipfeln. Ein Streifen, der sich wiederholt (BERG_B Meter breit).
  const BERG_B = 34;
  function bergBild() {
    const { m } = view;
    const w = Math.round(BERG_B * m), hoch = Math.round(7 * m);
    return bild("berge", w, hoch, (q, W, h) => {
      const rnd = zufallVon(31);
      // Ein Grat durch fortgesetztes Halbieren: Jede Mitte springt zufällig
      // hinauf oder hinab, mit jeder Stufe halb so weit. Anfang und Ende
      // sind derselbe Punkt – der Streifen passt an sich selbst. Dazu ein paar
      // grosse Gipfel.
      const kette = (gipfel, rau) => {
        const N = 128;
        const p = new Array(N + 1).fill(0);
        for (let schritt = N, a = 1; schritt > 1; schritt /= 2, a *= rau) {
          for (let i = 0; i < N; i += schritt) p[i + schritt / 2] = (p[i] + p[i + schritt]) / 2 + (rnd() - 0.5) * a;
        }
        const spitzen = [];
        for (let i = 0; i < gipfel; i += 1) spitzen.push([(i + 0.15 + rnd() * 0.7) / gipfel, 0.3 + rnd() * 0.45, 0.05 + rnd() * 0.06]);
        const roh = (u) => {
          const f = (((u % 1) + 1) % 1) * N;
          const i = Math.floor(f);
          let v = p[i] + (p[Math.min(N, i + 1)] - p[i]) * (f - i);
          for (const [gx, gh, gb] of spitzen) {
            for (const d of [-1, 0, 1]) v += gh * Math.max(0, 1 - Math.abs(u - gx - d) / gb);
          }
          return v;
        };
        let lo = Infinity, hi = -Infinity;
        for (let i = 0; i <= 400; i += 1) { const v = roh(i / 400); lo = Math.min(lo, v); hi = Math.max(hi, v); }
        return (u) => (roh(u) - lo) / (hi - lo);
      };
      const hinten = kette(3, 0.6);
      const vorne = kette(4, 0.62);
      const grat = (f, u, oben, unten) => h - unten * h - f(u) * (oben - unten) * h;
      const malen = (f, oben, unten, alpha, schnee) => {
        const pts = [];
        for (let x = 0; x < W - 0.05 * m; x += 0.2 * m) pts.push([x, grat(f, x / W, oben, unten) + (x > 0 ? (rnd() - 0.5) * 0.04 * m : 0)]);
        // Bis genau an den Rand: Dort setzt das nächste Bild an.
        pts.push([W, grat(f, 1, oben, unten)]);
        q.beginPath();
        q.moveTo(0, h);
        pts.forEach(([x, y]) => q.lineTo(x, y));
        q.lineTo(W, h);
        q.closePath();
        q.globalAlpha = 1;
        q.fillStyle = `rgba(190,205,210,${alpha * 0.07})`;
        q.fill();
        // Schnee: Schraffur unter dem Grat, wo er hoch ist.
        q.save();
        q.clip();
        q.strokeStyle = KREIDE;
        q.lineWidth = Math.max(1, 0.03 * m);
        for (let x = 0; x < W; x += 0.08 * m) {
          const v = f(x / W);
          if (v < schnee) continue;
          const y0 = grat(f, x / W, oben, unten);
          const l = (v - schnee) * 5 * m * (0.5 + rnd() * 0.6);
          q.globalAlpha = (0.16 + rnd() * 0.16) * alpha;
          q.beginPath();
          q.moveTo(x, y0);
          q.lineTo(x - l * 0.3, y0 + l);
          q.stroke();
        }
        q.restore();
        strich(q, pts, Math.max(1.2, 0.05 * m), "#d9e2e4", 0.6 * alpha, rnd);
      };
      malen(hinten, 0.98, 0.3, 0.55, 0.62);
      // Was hinter der vorderen Kette liegt, verschwindet.
      q.save();
      q.globalCompositeOperation = "destination-out";
      q.globalAlpha = 1;
      q.fillStyle = "#000";
      q.beginPath();
      q.moveTo(0, h);
      for (let x = 0; x < W - 0.05 * m; x += 0.2 * m) q.lineTo(x, grat(vorne, x / W, 0.62, 0) + 0.04 * m);
      q.lineTo(W, grat(vorne, 1, 0.62, 0) + 0.04 * m);
      q.lineTo(W, h);
      q.closePath();
      q.fill();
      q.restore();
      malen(vorne, 0.62, 0.0, 0.9, 0.6);
      q.globalAlpha = 1;
      koernen(q, W, h, 0.004, Math.max(1, 0.02 * m), rnd);
    });
  }

  // Die Hügel vorne: verschneite Hänge mit Tannen. Der Grat fällt nach
  // rechts (HANG_BILD), der Streifen wiederholt sich, jeder um so viel tiefer.
  const HUEGEL_B = 26;
  function huegelBild() {
    const { m } = view;
    const w = Math.round(HUEGEL_B * m);
    const fall = HANG_BILD * w;
    const hoch = Math.round(fall + 3.4 * m);
    return bild("huegel", w, hoch, (q, W, h) => {
      const rnd = zufallVon(17);
      const grat = (x) => 1.2 * m + (HANG_BILD * x) + Math.sin((x / W) * TAU * 2) * 0.45 * m + Math.sin((x / W) * TAU * 5 + 1) * 0.18 * m;
      const pts = [];
      for (let x = 0; x < W - 0.05 * m; x += 0.2 * m) pts.push([x, grat(x)]);
      // Bis genau an den Rand: Dort setzt das nächste Bild an.
      pts.push([W, grat(W)]);
      q.beginPath();
      q.moveTo(0, h);
      pts.forEach(([x, y]) => q.lineTo(x, y));
      q.lineTo(W, h);
      q.closePath();
      q.fillStyle = "rgba(215,228,232,0.075)";
      q.fill();
      // Schneeschraffur unter dem Grat, nach unten auslaufend.
      q.save();
      q.clip();
      q.strokeStyle = KREIDE;
      q.lineWidth = Math.max(1, 0.025 * m);
      for (let x = 0; x < W; x += 0.14 * m) {
        const y0 = grat(x);
        const l = (0.3 + rnd() * 0.7) * m;
        q.globalAlpha = 0.08 + rnd() * 0.08;
        q.beginPath();
        q.moveTo(x, y0 + 0.08 * m);
        q.lineTo(x - l * 0.4, y0 + l);
        q.stroke();
      }
      q.restore();
      strich(q, pts, Math.max(1.2, 0.045 * m), KREIDE, 0.5, rnd);
      // Tannen: Zickzack in grüner Kreide, auf dem Grat und etwas darunter.
      const tanne = (x, y, gr) => {
        const hh = gr * m, bb = gr * 0.42 * m;
        q.strokeStyle = GRUEN;
        q.lineWidth = Math.max(1, 0.035 * m);
        q.globalAlpha = 0.55;
        q.beginPath();
        q.moveTo(x, y);
        q.lineTo(x, y - hh);
        q.stroke();
        q.beginPath();
        const stufen = 4;
        for (let i = 0; i <= stufen; i += 1) {
          const t = i / stufen;
          const yy = y - hh + t * hh * 0.92;
          const b = bb * (0.15 + t * 0.85);
          q.moveTo(x - b, yy + 0.08 * m);
          q.lineTo(x, yy - 0.05 * m);
          q.lineTo(x + b, yy + 0.08 * m);
        }
        q.stroke();
        q.globalAlpha = 1;
      };
      for (let x = 0.4 * m; x < W - 0.4 * m; x += (0.5 + rnd() * 1.6) * m) {
        if (rnd() < 0.25) continue;
        const gr = 0.7 + rnd() * 0.9;
        tanne(x, grat(x) + (0.1 + rnd() * 0.6) * m, gr);
      }
      koernen(q, W, h, 0.003, Math.max(1, 0.02 * m), rnd);
    });
  }

  // Ein Fels: gezackter Umriss in grauer Kreide, schraffiert, mit Rissen.
  function felsBild(f) {
    const { m } = view;
    const unten = f.art === "unten";
    const y0 = unten ? -view.ut : f.spitze - 0.15;
    const y1 = unten ? f.spitze + 0.15 : view.oben + 0.2;
    const x0 = f.x0 - 0.15;
    const w = (f.x1 - f.x0 + 0.3) * m, h = (y1 - y0) * m;
    const b = weltBild(`fels${f.n}`, f.x1, w, h, (q, W, H) => {
      const rnd = zufallVon(f.n * 131 + 7);
      const px = (x) => (x - x0) * m;
      const py = (y) => (y1 - y) * m;
      const pts = f.p.map(([x, y]) => [px(x), py(unten ? y : Math.min(y, y1))]);
      // Dazwischen kleine Zacken, damit der Umriss nicht glatt ist.
      const umriss = [];
      for (let i = 0; i < pts.length; i += 1) {
        umriss.push(pts[i]);
        if (i === pts.length - 1) break;
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
        const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / (0.35 * m)));
        for (let k = 1; k < n; k += 1) {
          const t = k / n;
          umriss.push([ax + (bx - ax) * t + (rnd() - 0.5) * 0.08 * m, ay + (by - ay) * t + (rnd() - 0.5) * 0.12 * m]);
        }
      }
      const rand = unten ? py(-view.ut) : py(y1);
      q.beginPath();
      q.moveTo(umriss[0][0], rand);
      umriss.forEach(([x, y]) => q.lineTo(x, y));
      q.lineTo(umriss[umriss.length - 1][0], rand);
      q.closePath();
      q.fillStyle = "#2c3638";
      q.fill();
      q.save();
      q.clip();
      // Schraffur: schräge Striche, dichter zur Schattenseite.
      q.strokeStyle = "#b9c4c7";
      q.lineWidth = Math.max(1, 0.028 * m);
      for (let x = -H; x < W; x += 0.15 * m) {
        q.globalAlpha = 0.22 + rnd() * 0.2;
        q.beginPath();
        const ya = rnd() * 0.2 * H;
        q.moveTo(x + ya * 0.6, ya);
        q.lineTo(x + H * 0.6, H);
        q.stroke();
      }
      q.strokeStyle = "#8f9b9e";
      for (let x = 0; x < W; x += 0.22 * m) {
        if (x < W * 0.55) continue;
        q.globalAlpha = 0.18 + rnd() * 0.15;
        q.beginPath();
        q.moveTo(x, 0);
        q.lineTo(x - H * 0.5, H);
        q.stroke();
      }
      // Risse.
      q.strokeStyle = "#dfe6e7";
      q.lineWidth = Math.max(1, 0.025 * m);
      for (let i = 0; i < 2 + Math.round((W / m) * 0.8); i += 1) {
        let x = rnd() * W, y = unten ? H - rnd() * H * 0.6 : rnd() * H * 0.6;
        q.globalAlpha = 0.3;
        q.beginPath();
        q.moveTo(x, y);
        for (let k = 0; k < 3; k += 1) {
          x += (rnd() - 0.5) * 0.4 * m;
          y += (unten ? -1 : 1) * (0.15 + rnd() * 0.25) * m;
          q.lineTo(x, y);
        }
        q.stroke();
      }
      q.restore();
      strich(q, umriss, Math.max(1.5, 0.06 * m, 2.4 * view.dpr), "#dfe5e6", 0.95, rnd);
      koernen(q, W, H, 0.006, Math.max(1, 0.025 * m), rnd);
    });
    return { b, x0, y1 };
  }

  // Eine nasse Stelle: ein Streifen, mit dem Schwamm nass gewischt, von der
  // Ablage bis oben – was dort gezeichnet war, ist weg. Dunkel und glänzend,
  // mit Wischbögen, Tropfspuren und einer Pfütze auf der Ablage. Der Rand
  // wellt sich nur wenig um die Stelle, ab der die Kreide nicht hält.
  const NASS_R = 0.35;
  function nassBild(w) {
    const { m } = view;
    const x0 = w.x0 - NASS_R, y1 = view.oben + 0.05;
    const breit = (w.lang + 2 * NASS_R) * m, hoch = (y1 + 0.02) * m;
    const b = weltBild(`nass${w.k}`, w.x1 + NASS_R, breit, hoch, (q, W, H) => {
      const rnd = zufallVon(w.k * 977 + 5);
      const f = [0, 0, 0, 0].map(() => rnd() * TAU);
      const welle = (y, a, c) => (0.07 * Math.sin(y / (0.9 * m) + a) + 0.03 * Math.sin(y / (0.27 * m) + c)) * m;
      const links = (y) => NASS_R * m + welle(y, f[0], f[1]);
      const rechts = (y) => (NASS_R + w.lang) * m + welle(y, f[2], f[3]);
      const schritt = 0.15 * m;
      const umriss = () => {
        q.beginPath();
        q.moveTo(links(0), 0);
        for (let y = schritt; y < H; y += schritt) q.lineTo(links(y), y);
        q.lineTo(links(H), H);
        q.lineTo(rechts(H), H);
        for (let y = H - schritt; y > 0; y -= schritt) q.lineTo(rechts(y), y);
        q.lineTo(rechts(0), 0);
        q.closePath();
      };
      const kante = (fx) => {
        const pts = [];
        for (let y = 0; y < H; y += schritt) pts.push([fx(y), y]);
        pts.push([fx(H), H]);
        return pts;
      };
      // Am Rand hat der Schwamm Kreidestaub zusammengeschoben.
      q.lineJoin = "round";
      q.lineCap = "round";
      umriss();
      q.strokeStyle = "rgba(200,214,218,0.08)";
      q.lineWidth = 0.26 * m;
      q.stroke();
      // Der nasse Schiefer.
      q.fillStyle = NASS;
      q.fill();
      q.save();
      q.clip();
      // Glanz: weiche, senkrechte Streifen – drei Lagen, zur Mitte heller.
      q.fillStyle = "rgb(150,190,205)";
      for (let i = 0; i < 2 + w.lang / 2; i += 1) {
        const x = (NASS_R + rnd() * w.lang) * m, b2 = (0.12 + rnd() * 0.3) * m, a = 0.018 + rnd() * 0.017;
        for (const k of [1, 0.6, 0.25]) {
          q.globalAlpha = a;
          q.fillRect(x - b2 * k, 0, 2 * b2 * k, H);
        }
      }
      q.globalAlpha = 1;
      // Die Bögen vom Schwamm, mit hellem Saum.
      for (let i = 0; i < 2 + w.lang / 2.2; i += 1) {
        const r = (1.1 + rnd() * 1.6) * m;
        const cx = (NASS_R + rnd() * w.lang) * m, cy = (0.1 + rnd() * 0.75) * H - r;
        const a0 = Math.PI * (0.12 + rnd() * 0.2), a1 = Math.PI * (0.62 + rnd() * 0.25);
        const d = (0.3 + rnd() * 0.3) * m;
        q.strokeStyle = "rgba(140,182,198,0.05)";
        q.lineWidth = d;
        q.beginPath(); q.arc(cx, cy, r, a0, a1); q.stroke();
        q.strokeStyle = "rgba(205,232,242,0.1)";
        q.lineWidth = Math.max(1, 0.02 * m);
        q.beginPath(); q.arc(cx, cy, r + d / 2, a0, a1); q.stroke();
      }
      // Tropfspuren: von oben herab, am Ende ein Tropfen.
      for (let i = 0; i < 3 + w.lang * 2.2; i += 1) {
        let x = (NASS_R + (0.05 + rnd() * 0.9) * w.lang) * m;
        let y = rnd() * H * 0.8;
        const lang = (0.4 + rnd() * 2.4) * m;
        const d = (0.022 + rnd() * 0.028) * m;
        const pts = [[x, y]];
        for (let t = 0; t < lang; t += 0.2 * m) {
          x += (rnd() - 0.5) * 0.03 * m;
          y = Math.min(H - 0.1 * m, y + 0.2 * m);
          pts.push([x, y]);
        }
        q.strokeStyle = "rgba(185,215,228,0.16)";
        q.lineWidth = Math.max(1, d);
        q.beginPath();
        pts.forEach(([px, py], k) => (k ? q.lineTo(px, py) : q.moveTo(px, py)));
        q.stroke();
        q.fillStyle = "rgba(200,228,240,0.34)";
        q.beginPath();
        q.ellipse(x, y + d, Math.max(1.2, d * 1.4), Math.max(1.6, d * 2), 0, 0, TAU);
        q.fill();
        q.fillStyle = "rgba(255,255,255,0.5)";
        q.fillRect(x - d * 0.5, y + d * 0.2, Math.max(1, d * 0.6), Math.max(1, d * 0.6));
      }
      // Lichtpunkte auf dem Wasser.
      q.fillStyle = "#ffffff";
      for (let i = 0; i < w.lang * 2; i += 1) {
        q.globalAlpha = 0.12 + rnd() * 0.2;
        const r = Math.max(1, (0.02 + rnd() * 0.025) * m);
        q.fillRect((NASS_R + rnd() * w.lang) * m, rnd() * H * 0.95, r, r);
      }
      q.globalAlpha = 1;
      // Unten, auf der Ablage, sammelt es sich zur Pfütze.
      const py = H - 0.02 * m;
      q.fillStyle = "rgba(120,165,182,0.16)";
      q.fillRect(0, py - 0.16 * m, W, 0.16 * m);
      q.restore();
      const pf = [];
      for (let x = links(py) - 0.1 * m; x <= rechts(py) + 0.1 * m; x += 0.3 * m) pf.push([x, py - 0.16 * m + Math.sin(x / (0.4 * m)) * 0.015 * m]);
      strich(q, pf, Math.max(1, 0.025 * m), NASS_HELL, 0.45, rnd);
      // Der Rand: eine feine Wasserlinie.
      strich(q, kante(links), Math.max(1, 0.03 * m), NASS_HELL, 0.28, rnd);
      strich(q, kante(rechts), Math.max(1, 0.03 * m), NASS_HELL, 0.28, rnd);
    });
    return { b, x0, y1 };
  }

  // Das Schild: ein Stück Tafel mit Kreiderahmen, darauf ein Tropfen und
  // «nass · 4,5 m». Die zweite Zeile (wie weit noch) kommt bei jedem Bild dazu.
  function schildBild(oben, gr) {
    const { dpr } = view;
    g.font = `italic 700 ${gr}px Georgia, "Times New Roman", serif`;
    const tw = g.measureText(oben).width;
    const w = Math.ceil(tw + 2.6 * gr), h = Math.ceil(2.7 * gr);
    return bild(`schild${oben}${gr}`, w, h, (q, W, H) => {
      const rnd = zufallVon(41);
      const r = 0.35 * gr;
      q.fillStyle = "rgba(16,24,26,0.88)";
      q.beginPath();
      q.moveTo(r, 1); q.lineTo(W - r, 1); q.quadraticCurveTo(W - 1, 1, W - 1, r);
      q.lineTo(W - 1, H - r); q.quadraticCurveTo(W - 1, H - 1, W - r, H - 1);
      q.lineTo(r, H - 1); q.quadraticCurveTo(1, H - 1, 1, H - r);
      q.lineTo(1, r); q.quadraticCurveTo(1, 1, r, 1);
      q.fill();
      const e = Math.max(2, 0.12 * gr);
      strich(q, [[e, e], [W - e, e + 0.5], [W - e, H - e], [e + 0.5, H - e], [e, e]], Math.max(1, 1.6 * dpr), KREIDE, 0.55, rnd);
      // Ein Tropfen.
      const tx = 0.95 * gr, ty = 1.02 * gr;
      q.fillStyle = BLAU;
      q.beginPath();
      q.moveTo(tx, ty - 0.5 * gr);
      q.quadraticCurveTo(tx + 0.38 * gr, ty + 0.02 * gr, tx + 0.3 * gr, ty + 0.18 * gr);
      q.arc(tx, ty + 0.18 * gr, 0.3 * gr, 0, Math.PI);
      q.quadraticCurveTo(tx - 0.38 * gr, ty + 0.02 * gr, tx, ty - 0.5 * gr);
      q.fill();
      q.fillStyle = "rgba(255,255,255,0.6)";
      q.fillRect(tx - 0.14 * gr, ty + 0.05 * gr, 0.08 * gr, 0.14 * gr);
      q.font = `italic 700 ${gr}px Georgia, "Times New Roman", serif`;
      q.textAlign = "left";
      q.textBaseline = "middle";
      q.fillStyle = NASS_HELL;
      q.fillText(oben, 1.55 * gr, ty + 0.02 * gr);
      koernen(q, W, H, 0.004, Math.max(1, 0.05 * gr), rnd);
    });
  }

  // Der Schlitten und sein Fahrer, je ein Bild: x längs der Kufe, y nach
  // oben, in Metern; der Ursprung liegt auf der Kufe, wo sie die Linie
  // berührt. Im Bild steht er OX/OY Bildpunkte vom Rand.
  const SCHL = { w: 1.9, h: 0.75, ox: 0.95, oy: 0.55 };
  const FAHR = { w: 1.4, h: 1.5, ox: 0.7, oy: 1.38 };
  function schlittenBild(farbe = null) {
    const m = view.m;
    return bild(`schlitten${farbe || ""}`, SCHL.w * m, SCHL.h * m, (q, w, h) => {
      const rnd = zufallVon(11);
      const P = (x, y) => [(SCHL.ox + x) * m, (SCHL.oy - y) * m];
      const holz = farbe || ORANGE;
      // Die Kufe mit dem Bogen vorne.
      strich(q, [P(-0.78, 0.04), P(-0.4, 0.02), P(0.3, 0.02), P(0.62, 0.05), P(0.8, 0.16), P(0.78, 0.29), P(0.66, 0.32)], 0.07 * m, holz, 1, rnd);
      // Streben und Sitz.
      for (const x of [-0.5, -0.05, 0.38]) strich(q, [P(x, 0.04), P(x + 0.02, 0.22)], 0.045 * m, holz, 0.9, rnd);
      strich(q, [P(-0.7, 0.24), P(0.52, 0.24)], 0.085 * m, farbe || KREIDE, 1, rnd);
      if (!farbe) koernen(q, w, h, 0.012, Math.max(1, 0.02 * m), rnd);
    });
  }

  function fahrerBild(farbe = null) {
    const m = view.m;
    return bild(`fahrer${farbe || ""}`, FAHR.w * m, FAHR.h * m, (q, w, h) => {
      const rnd = zufallVon(12);
      const P = (x, y) => [(FAHR.ox + x) * m, (FAHR.oy - y) * m];
      const jacke = farbe || BLAU;
      // Beine: vom Becken nach vorn, Knie hoch.
      strich(q, [P(-0.25, 0.33), P(0.2, 0.55), P(0.48, 0.3)], 0.12 * m, farbe || "#d8d2c4", 1, rnd);
      // Rumpf, nach vorn geneigt.
      strich(q, [P(-0.28, 0.35), P(-0.12, 0.62), P(-0.02, 0.86)], 0.2 * m, jacke, 1, rnd);
      // Arme zur Schnur am Bug.
      strich(q, [P(-0.02, 0.8), P(0.25, 0.62), P(0.5, 0.48)], 0.09 * m, jacke, 1, rnd);
      // Kopf und Mütze mit Bommel.
      q.fillStyle = farbe || KREIDE;
      q.globalAlpha = 0.95;
      q.beginPath();
      q.arc(P(0.04, 1.02)[0], P(0.04, 1.02)[1], 0.15 * m, 0, TAU);
      q.fill();
      strich(q, [P(-0.12, 1.08), P(0.04, 1.2), P(0.19, 1.08)], 0.12 * m, farbe || GELB, 1, rnd);
      q.fillStyle = farbe || GELB;
      q.beginPath();
      q.arc(P(-0.06, 1.24)[0], P(-0.06, 1.24)[1], 0.065 * m, 0, TAU);
      q.fill();
      q.globalAlpha = 1;
      // Die Schnur.
      strich(q, [P(0.5, 0.48), P(0.62, 0.38), P(0.72, 0.3)], 0.025 * m, farbe || KREIDE, 0.7, rnd);
      if (!farbe) koernen(q, w, h, 0.012, Math.max(1, 0.02 * m), rnd);
    });
  }

  // Die Kreide in der Hand.
  const STIFT_L = 1.25;
  const STIFT_D = 0.2;
  function stiftBild() {
    const m = view.m;
    return bild("stift", (STIFT_L + 0.1) * m, (STIFT_D + 0.06) * m, (q, w, h) => {
      const rnd = zufallVon(21);
      const d = STIFT_D * m, y0 = 0.03 * m, x0 = 0.04 * m, l = STIFT_L * m;
      // Der Körper, am Ende abgerundet; vorne die abgeschliffene Spitze.
      q.fillStyle = KREIDE;
      q.beginPath();
      q.moveTo(x0 + 0.06 * m, y0 + d * 0.18);
      q.lineTo(x0 + l - d / 2, y0);
      q.arc(x0 + l - d / 2, y0 + d / 2, d / 2, -Math.PI / 2, Math.PI / 2);
      q.lineTo(x0 + 0.06 * m, y0 + d * 0.82);
      q.quadraticCurveTo(x0 - 0.02 * m, y0 + d / 2, x0 + 0.06 * m, y0 + d * 0.18);
      q.closePath();
      q.fill();
      q.save();
      q.clip();
      q.fillStyle = "rgba(255,255,255,0.75)";
      q.fillRect(0, y0, w, d * 0.3);
      q.fillStyle = "rgba(70,80,82,0.28)";
      q.fillRect(0, y0 + d * 0.66, w, d * 0.34);
      // Die Spitze ist grau vom Schiefer.
      q.fillStyle = "rgba(90,100,102,0.35)";
      q.fillRect(0, y0, 0.12 * m, d);
      q.restore();
      koernen(q, w, h, 0.012, Math.max(1, 0.022 * m), rnd);
    });
  }

  // ---------------------------------------------------------------------------
  // Die Linie: in Stücken zu STUECK Metern vorgemalt – jeder Punkt, sobald
  // die Kreide ihn zieht. Jeder Strich hat seine eigene Körnung (je Punkt
  // derselbe Zufall): Wird ein Stück neu gemalt (andere Grösse), sieht es
  // gleich aus.
  // ---------------------------------------------------------------------------
  const stuecke = new Map();
  const RAMPE_I = Math.round((K.RAMPE_BIS - K.X0) / K.DX);
  const LINIE_PX = 3.6;

  function stueck(k) {
    let st = stuecke.get(k);
    if (st) return st;
    const m = view.m;
    const c = document.createElement("canvas");
    c.width = Math.ceil(STUECK * m + 0.6 * m);
    c.height = Math.ceil((view.oben + view.ut + 0.2) * m);
    st = { c, q: c.getContext("2d"), k, x0: k * STUECK - 0.3, oben: view.oben + 0.2, y0: Infinity, y1: -Infinity };
    stuecke.set(k, st);
    // Was schon gezogen ist, gleich hinein.
    const S = state.S;
    const i0 = Math.max(1, kern.idx(st.x0)), i1 = Math.min(state.gemalt, kern.idx(st.x0 + STUECK + 0.6) + 1);
    for (let i = i0; i <= i1; i += 1) punktMalen(S, st, i);
    return st;
  }

  // Der Strich von Punkt i-1 zu Punkt i in ein Stück.
  function punktMalen(S, st, i) {
    const a = S.L[i - 1], b = S.L[i];
    if (!(a === a && b === b) || a === undefined || b === undefined) return;
    const m = view.m;
    const q = st.q;
    // Auf kleinem Massstab wird der Strich nicht dünner als LINIE_PX
    // CSS-Pixel – dicker nur nach unten: Oben, wo die Kufen fahren, bleibt er,
    // wo er ist.
    const f = Math.max(1, (LINIE_PX * view.dpr) / (0.095 * m));
    const tief = (f - 1) * 0.0475 * m;
    const xa = (K.X0 + (i - 1) * K.DX - st.x0) * m, xb = xa + K.DX * m;
    const ya = (st.oben - a) * m + tief, yb = (st.oben - b) * m + tief;
    const rnd = zufallVon(i * 7919 + 13);
    const rampe = i <= RAMPE_I;
    // Ein leichter Schein.
    q.globalCompositeOperation = "source-over";
    q.lineCap = "butt";
    q.strokeStyle = rampe ? "rgba(246,220,134,0.07)" : "rgba(250,246,232,0.06)";
    q.lineWidth = 0.34 * m * Math.sqrt(f);
    q.beginPath(); q.moveTo(xa, ya); q.lineTo(xb, yb); q.stroke();
    // Der Strich.
    q.lineCap = "round";
    q.strokeStyle = rampe ? GELB : KREIDE;
    q.lineWidth = (0.085 + rnd() * 0.025) * m * f;
    q.beginPath(); q.moveTo(xa, ya); q.lineTo(xb, yb); q.stroke();
    // Körnung: kleine Löcher im Strich.
    q.globalCompositeOperation = "destination-out";
    for (let k = 0; k < 3; k += 1) {
      const t = rnd();
      const r = (0.008 + rnd() * 0.02) * m;
      q.globalAlpha = 0.3 + rnd() * 0.6;
      q.fillRect(xa + (xb - xa) * t - r / 2, ya + (yb - ya) * t + (rnd() - 0.5) * 0.08 * m - r / 2, r, r);
    }
    q.globalAlpha = 1;
    q.globalCompositeOperation = "source-over";
    // Etwas Kreidestaub neben dem Strich.
    q.fillStyle = rampe ? GELB : KREIDE;
    q.globalAlpha = 0.25 + rnd() * 0.35;
    const r = (0.012 + rnd() * 0.02) * m;
    q.fillRect(xa + rnd() * (xb - xa), ya + (rnd() - 0.35) * 0.22 * m, r, r);
    q.globalAlpha = 1;
    st.y0 = Math.min(st.y0, ya - 0.3 * m, yb - 0.3 * m);
    st.y1 = Math.max(st.y1, ya + 0.3 * m, yb + 0.3 * m);
  }

  // Die neuen Punkte der Linie in die Stücke.
  function linieMalen() {
    const S = state.S;
    if (state.gemalt < 0) state.gemalt = 0;
    const bis = S.bis;
    if (bis <= state.gemalt) return;
    const von = state.gemalt + 1;
    state.gemalt = bis;
    for (let i = Math.max(1, von); i <= bis; i += 1) {
      const x = K.X0 + i * K.DX;
      const k0 = Math.floor((x - K.DX - 0.35) / STUECK), k1 = Math.floor((x + 0.35) / STUECK);
      for (let k = k0; k <= k1; k += 1) {
        const st = stuecke.get(k);
        if (st) punktMalen(S, st, i);
      }
    }
  }

  // Wo der Schlitten fährt, verwischt die Kreide ein wenig.
  function wischen(x, rel) {
    const k = Math.floor(x / STUECK);
    const st = stuecke.get(k);
    if (!st) return;
    const m = view.m;
    const q = st.q;
    const px = (x - st.x0) * m, py = (st.oben - rel) * m;
    q.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 3; i += 1) {
      q.globalAlpha = 0.12;
      const r = (0.02 + Math.random() * 0.03) * m;
      q.fillRect(px + (Math.random() - 0.5) * 0.5 * m, py - 0.04 * m - Math.random() * 0.03 * m, r, r);
    }
    q.globalCompositeOperation = "source-over";
    q.fillStyle = KREIDE;
    q.globalAlpha = 0.05;
    q.fillRect(px - 0.4 * m, py + 0.04 * m + Math.random() * 0.08 * m, 0.4 * m, 0.03 * m);
    q.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  let X = (x) => x;
  let Y = (y) => y;

  // Der Schlitten zwischen zwei Schritten: so weit, wie die Zeit schon läuft.
  function schlittenOrt() {
    const S = state.S;
    const v = state.vor;
    const k = state.phase === "spiel" && v && !S.aus ? clamp(state.rest / K.TAKT_MS, 0, 1) : 1;
    const a = v || S;
    const sx = a.sx + (S.sx - a.sx) * k;
    const sy = a.sy + (S.sy - a.sy) * k;
    let tx = a.tx + (S.tx - a.tx) * k, ty = a.ty + (S.ty - a.ty) * k;
    const l = Math.hypot(tx, ty) || 1;
    tx /= l; ty /= l;
    return { sx, rel: sy - kern.basis(sx), tx, ty };
  }

  function zeichneHintergrund(camX) {
    const { pw, m } = view;
    const basis = kern.basis(camX);
    // Die Berge ziehen langsam vorbei.
    const berge = bergBild();
    const by = view.boardY0 - (K.H * 0.55) * m - berge.height - basis * 0.015 * m;
    let bx = -((camX * 0.05 * m) % berge.width);
    for (; bx < pw; bx += berge.width) g.drawImage(berge, Math.round(bx), Math.round(by));
    const unterBerg = Math.round(by) + berge.height;
    if (unterBerg < view.unten) {
      g.fillStyle = "rgba(190,205,210,0.063)";
      g.fillRect(0, unterBerg, pw, view.unten - unterBerg);
    }
    // Die Hügel schneller, und sie steigen, je weiter er hinunterfährt.
    const hu = huegelBild();
    const off = camX * 0.22 * m;
    const n = Math.floor(off / hu.width);
    let hx = -(off - n * hu.width);
    const y0 = view.boardY0 - 4.4 * m;
    for (; hx < pw; hx += hu.width) {
      const hy = Math.round(y0 + HANG_BILD * hx - 1.2 * m);
      // Hochkant nur bis zur Daumenleiste – darunter liegt ihr Bild.
      const hoch = Math.min(hu.height, view.unten - hy);
      if (hoch >= hu.height) g.drawImage(hu, Math.round(hx), hy);
      else if (hoch > 0) g.drawImage(hu, 0, 0, hu.width, hoch, Math.round(hx), hy, hu.width, hoch);
      // Darunter: dieselbe helle Fläche bis zum Rand.
      g.fillStyle = "rgba(215,228,232,0.075)";
      const unter = hy + hu.height;
      if (unter < view.unten) g.fillRect(Math.round(hx), unter, hu.width, view.unten - unter);
    }
  }

  function zeichneFelsen(S, rand) {
    const m = view.m;
    const W = S.W;
    const links = state.camX - view.penPx / m - 1;
    for (const f of W.felsen) {
      if (f.x1 < links) continue;
      if (f.x0 > rand) break;
      const { b, x0, y1 } = felsBild(f);
      const sw = Math.min(b.width, Math.ceil((rand - x0) * m));
      if (sw <= 0) continue;
      g.drawImage(b, 0, 0, sw, b.height, Math.round(X(x0)), Math.round(Y(y1)), sw, b.height);
    }
  }

  // Die nassen Stellen: wie die Felsen bis zum Rand der Sicht.
  function zeichneNass(S, rand) {
    const m = view.m;
    const links = state.camX - view.penPx / m - 1;
    for (let w = kern.nassVor(links); w.x0 - NASS_R < rand; w = kern.nassVor(w.x1)) {
      const { b, x0, y1 } = nassBild(w);
      const sw = Math.min(b.width, Math.ceil((rand - x0) * m));
      if (sw > 0) g.drawImage(b, 0, 0, sw, b.height, Math.round(X(x0)), Math.round(Y(y1)), sw, b.height);
    }
  }

  // Das Schild vor der nächsten nassen Stelle: K.ANSAGE Meter vorher, wie
  // lang sie ist und wie weit die Kreide noch hat, bis sie dort nicht mehr
  // hält. Nur aus dem Lauf gerechnet, in Metern – auf jedem Bildschirm
  // dasselbe, auch hochkant, wo man nur K.VOR Meter weit sieht.
  function schildText(S) {
    if (!S || S.aus || S.tick === 0) return null;
    const w = kern.nassVor(S.pen.x);
    const d = w.x0 - S.pen.x;
    if (d > K.ANSAGE || d < -1.5) return null;
    return { k: w.k, lang: w.lang, d, oben: `nass · ${String(w.lang).replace(".", ",")} m`, unten: `in ${Math.max(0, Math.ceil(d))} m` };
  }

  function zeichneSchild(S) {
    state.schild = null;
    const t = schildText(S);
    if (!t) return;
    // Die nasse Stelle wird schon jetzt vorgemalt – nicht erst, wenn sie
    // am Rand der Sicht erscheint und man die Schanze zeichnet.
    nassBild(kern.nassVor(S.pen.x));
    const { m, dpr, pw } = view;
    const gr = Math.round(clamp(0.42 * m, 13 * dpr, 20 * dpr));
    const b = schildBild(t.oben, gr);
    // Oben auf der Tafel, zwischen Schlitten und Kreide: Dort liegt nichts
    // mehr, was noch kommt.
    const x = Math.round(clamp(X(state.camX - K.D * 0.5) - b.width / 2, 6 * dpr, pw - b.width - 6 * dpr));
    const y = Math.round((view.frei + 8) * dpr);
    g.globalAlpha = clamp((K.ANSAGE - t.d) / 3, 0, 1) * clamp((t.d + 1.5) / 1.5, 0, 1);
    g.drawImage(b, x, y);
    g.fillStyle = KREIDE;
    g.font = `italic 600 ${Math.round(gr * 0.92)}px Georgia, "Times New Roman", serif`;
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.fillText(t.unten, x + 1.55 * gr, y + 2.02 * gr);
    // Für Neue, bei der ersten: was dort zu tun ist.
    if (state.neuling && t.k === 0 && !state.autopilot && state.phase === "spiel") {
      g.font = `italic 500 ${Math.round(gr * 0.8)}px Georgia, "Times New Roman", serif`;
      g.textAlign = "center";
      const mx = clamp(x + b.width / 2, 0.36 * pw, 0.64 * pw);
      g.fillText("Dort hält keine Kreide:", mx, y + b.height + 0.8 * gr);
      g.fillText("Schwung holen, Schanze zeichnen, hinüber!", mx, y + b.height + 1.85 * gr);
    }
    g.globalAlpha = 1;
    state.schild = { x: x / dpr, y: y / dpr, w: b.width / dpr, h: b.height / dpr, text: `${t.oben} ${t.unten}` };
  }

  function zeichneLinie() {
    const m = view.m;
    const links = state.camX - view.penPx / m - 0.5;
    const rechts = state.camX + (view.pw - view.penPx) / m + 0.5;
    for (let k = Math.floor(links / STUECK); k <= Math.floor(rechts / STUECK); k += 1) {
      const st = stueck(k);
      if (!(st.y1 > st.y0)) continue;
      const y0 = Math.max(0, Math.floor(st.y0)), y1 = Math.min(st.c.height, Math.ceil(st.y1));
      if (y1 <= y0) continue;
      g.drawImage(st.c, 0, y0, st.c.width, y1 - y0, Math.round(X(st.x0)), Math.round(Y(st.oben) + y0), st.c.width, y1 - y0);
    }
    // Stücke weit hinten fallen weg, ebenso die Bilder der Felsen und der
    // nassen Stellen.
    for (const k of stuecke.keys()) if (k < Math.floor(links / STUECK) - 1) stuecke.delete(k);
    weltBilderWeg(links);
  }

  // Der Schlitten mit Fahrer an (x, rel), geneigt wie (tx, ty).
  function zeichneSchlitten(x, rel, tx, ty, alpha = 1, farbe = null, ohneFahrer = false) {
    const m = view.m;
    const sb = schlittenBild(farbe);
    g.save();
    g.globalAlpha = alpha;
    g.setTransform(tx, -ty, ty, tx, X(x), Y(rel));
    if (!ohneFahrer) {
      // Der Schal flattert hinterher.
      if (!farbe) {
        const v = Math.hypot(state.S.vx, state.S.vy);
        const fl = Math.sin(state.zeit * (10 + v)) * 0.06;
        g.strokeStyle = ROSA;
        g.lineCap = "round";
        g.lineWidth = 0.08 * m;
        g.globalAlpha = alpha * 0.95;
        g.beginPath();
        g.moveTo(-0.02 * m, -0.86 * m);
        g.quadraticCurveTo(-0.3 * m, (-0.9 - fl) * m, (-0.35 - Math.min(0.35, v * 0.03)) * m, (-0.78 + fl * 2) * m);
        g.stroke();
        g.globalAlpha = alpha;
      }
      const fb = fahrerBild(farbe);
      g.drawImage(fb, -FAHR.ox * m, -FAHR.oy * m);
    }
    g.drawImage(sb, -SCHL.ox * m, -SCHL.oy * m);
    g.restore();
  }

  function zeichneVerlust() {
    const V = state.verlust;
    const m = view.m;
    const s = V.schlitten;
    g.save();
    g.setTransform(Math.cos(s.w), -Math.sin(s.w), Math.sin(s.w), Math.cos(s.w), X(s.x), Y(s.y));
    g.drawImage(schlittenBild(), -SCHL.ox * m, -SCHL.oy * m);
    if (V.wie === "tiefe") g.drawImage(fahrerBild(), -FAHR.ox * m, -FAHR.oy * m);
    g.restore();
    const f = V.fahrer;
    if (f) {
      g.save();
      g.setTransform(Math.cos(f.w), -Math.sin(f.w), Math.sin(f.w), Math.cos(f.w), X(f.x), Y(f.y));
      g.drawImage(fahrerBild(), -FAHR.ox * m, -(FAHR.oy - 0.5) * m - 0.5 * m);
      g.restore();
    }
  }

  // Die Kreide: schräg, die Spitze auf der Linie. Abgehoben schwebt sie ein
  // Stück darüber, ihr Schatten bleibt unten.
  function zeichneStift(x, rel, unten) {
    const m = view.m;
    const b = stiftBild();
    const hoch = unten ? 0 : 0.28;
    const w = -0.95;
    const c = Math.cos(w), s = Math.sin(w);
    const d = STIFT_D * m;
    // Schatten auf der Tafel.
    g.save();
    g.globalAlpha = unten ? 0.28 : 0.16;
    g.setTransform(c, s, -s, c, X(x) + (0.05 + hoch * 0.5) * m, Y(rel) + (0.04 + hoch * 0.3) * m);
    g.fillStyle = "#000";
    g.fillRect(0, -d / 2, STIFT_L * m, d);
    g.restore();
    g.save();
    g.setTransform(c, s, -s, c, X(x), Y(rel + hoch));
    g.drawImage(b, -0.03 * m, -b.height / 2);
    g.restore();
  }

  function zeichneBogen() {
    const B = state.bogen;
    if (!B) return;
    const m = view.m;
    g.fillStyle = KREIDE;
    const n = B.punkte.length;
    // Hochkant endet er an der Daumenleiste (dahinter verschwindet er ohnehin).
    const tief = view.daumen ? 0.15 - view.ut : -Infinity;
    B.punkte.forEach(([x, y], i) => {
      if (y < tief) return;
      g.globalAlpha = 0.75 * (1 - i / (n + 6));
      const r = Math.max(2, 0.07 * m);
      g.fillRect(X(x) - r / 2, Y(y) - r / 2, r, r);
    });
    const [x, y] = B.punkte[n - 1];
    if (y < tief) { g.globalAlpha = 1; return; }
    g.globalAlpha = 0.6;
    g.strokeStyle = B.ende === "landet" ? GRUEN : ROSA;
    g.lineWidth = Math.max(1.5, 0.04 * m);
    g.beginPath();
    if (B.ende === "landet") {
      g.moveTo(X(x) - 0.2 * m, Y(y));
      g.lineTo(X(x) + 0.2 * m, Y(y));
    } else if (B.ende) {
      g.moveTo(X(x) - 0.12 * m, Y(y) - 0.12 * m); g.lineTo(X(x) + 0.12 * m, Y(y) + 0.12 * m);
      g.moveTo(X(x) + 0.12 * m, Y(y) - 0.12 * m); g.lineTo(X(x) - 0.12 * m, Y(y) + 0.12 * m);
    }
    g.stroke();
    g.globalAlpha = 1;
  }

  function zeichneTeile() {
    const m = view.m;
    const tief = view.daumen ? -view.ut : -Infinity;
    for (const t of state.teile) {
      if (t.y < tief) continue;
      const k = t.leben / t.max;
      g.globalAlpha = (t.art === "staub" ? 0.5 : 0.85) * Math.min(1, k * 2);
      g.fillStyle = t.farbe;
      const r = Math.max(1, t.r * m);
      g.fillRect(X(t.x) - r / 2, Y(t.y) - r / 2, r, r);
    }
    g.globalAlpha = 1;
  }

  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    orte.forEach((o) => {
      if (o.ziel) return;
      const x = o.a / 10, y = o.b / 10;
      if (view.daumen && y < -0.4) return;
      const dx = o.da || 1, dy = (o.db || 0) + kern.hangBei(x) * 0;
      const l = Math.hypot(dx, dy) || 1;
      zeichneSchlitten(x, y, dx / l, dy / l, 0.42 * o.blass, o.farbe);
    });
    const dpr = view.dpr, S = state.S;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    window.LernappGeist.namen(g, orte.map((o) => {
      const d = Math.round(o.a / 10 - S.sx);
      return { ...o, sx: X(o.a / 10) / dpr, sy: Y(o.b / 10 + 1.6) / dpr, weit: d ? `${d > 0 ? "+" : ""}${d} m` : "" };
    }), { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  // Für Neue: Wo der Finger hingehört, und was Halten und Loslassen heisst.
  // Hochkant: in der Daumenleiste, auf der Linie der Kreide. Mit der Maus
  // nicht: Sie zeichnet, wo auch immer sie steht – ein Kreis «Maus hier»
  // an einer Stelle führte nur in die Irre (der Satz vor dem ersten Klick
  // sagt, was zu tun ist).
  function zeichneHilfe(stiftRel) {
    if (!state.beruehrung) return;
    const S = state.S;
    const k = state.phase === "bereit" ? 1 : clamp(1 - (S.ms - 4000) / 1500, 0, 1);
    if (!(k > 0) || state.phase === "zuschauen" || state.autopilot) return;
    const m = view.m;
    const d = view.daumen;
    const gross = Math.max(11, Math.round(0.36 * m));
    g.globalAlpha = 0.75 * k;
    g.strokeStyle = KREIDE;
    g.fillStyle = KREIDE;
    g.lineWidth = Math.max(1.2, 0.035 * m);
    g.textAlign = "center";
    g.textBaseline = "top";
    if (d) {
      if (zeiger.da && zeiger.griff === "daumen") { g.globalAlpha = 1; return; }
      const dpr = view.dpr;
      const x = view.pw * 0.5;
      const y = daumenY(stiftRel) * dpr;
      const r = 24 * dpr;
      g.setLineDash([0.12 * m, 0.14 * m]);
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.stroke();
      g.setLineDash([]);
      // Pfeile hinauf und hinunter.
      for (const z of [-1, 1]) {
        const y0 = y + z * (r + 8 * dpr), y1 = y0 + z * 14 * dpr;
        g.beginPath();
        g.moveTo(x, y0); g.lineTo(x, y1);
        g.moveTo(x - 5 * dpr, y1 - z * 5 * dpr); g.lineTo(x, y1); g.lineTo(x + 5 * dpr, y1 - z * 5 * dpr);
        g.stroke();
      }
      const gr = Math.round(clamp(0.5 * m, 13 * dpr, 17 * dpr));
      g.font = `italic 600 ${gr}px Georgia, "Times New Roman", serif`;
      const unten = y + r + 28 * dpr;
      const platz = d.b * dpr - unten > 2.2 * gr;
      const ty = platz ? unten : y - r - 28 * dpr - 2.3 * gr;
      g.fillText("Daumen hier", x, ty);
      g.font = `italic 500 ${Math.round(gr * 0.85)}px Georgia, "Times New Roman", serif`;
      g.fillText("halten: zeichnen · loslassen: springen", x, ty + 1.25 * gr);
      g.globalAlpha = 1;
      return;
    }
    const x = Math.max(0.5 * m, X(S.sx) - 2.2 * m);
    const y = Y(stiftRel);
    g.setLineDash([0.12 * m, 0.14 * m]);
    g.beginPath();
    g.arc(x, y, 0.42 * m, 0, TAU);
    g.stroke();
    g.setLineDash([]);
    g.font = `italic 600 ${gross}px Georgia, "Times New Roman", serif`;
    const wort = "Finger hier";
    g.fillText(wort, Math.max(x + 0.2 * m, g.measureText(wort).width / 2 + 6), y + 0.55 * m);
    g.font = `italic 500 ${Math.round(gross * 0.85)}px Georgia, "Times New Roman", serif`;
    g.fillText("halten: zeichnen · loslassen: springen", Math.max(x + 0.2 * m, Math.min(view.pw / 2, view.pw - 3.4 * m)), Y(Math.min(K.H - 0.6, stiftRel + 2.4)));
    g.globalAlpha = 1;
  }

  // Hochkant: In der Daumenleiste steht, auf welcher Höhe die Kreide ist –
  // gelbe Zungen an beiden Rändern, dazwischen ein Hauch –, und wo der Daumen
  // liegt (ein Ring); von ihm führt eine gepunktete Linie zur Kreide. Spielt
  // der Pilot oder schaut man einen Lauf an, liegt der Daumen dort, wo die
  // Aufzeichnung (der Pilot) die Kreide hinhält: zielT, in Promille der Höhe
  // auf der Tafel – auf jedem Gerät dieselbe Zahl.
  function zeichneDaumen(stiftRel, camX) {
    const d = view.daumen;
    if (!d) return;
    const { m, dpr, pw } = view;
    const matt = state.endet ? 0.4 : 1;
    const l = Math.round(0.6 * m), dick = Math.max(2, Math.round(0.08 * m));
    const y = Math.round(daumenY(stiftRel) * dpr - dick / 2);
    g.fillStyle = GELB;
    g.globalAlpha = 0.85 * matt;
    g.fillRect(0, y, l, dick);
    g.fillRect(pw - l, y, l, dick);
    g.globalAlpha = 0.2 * matt;
    g.fillRect(l, y + Math.floor(dick / 3), pw - 2 * l, Math.max(1, Math.round(dick / 3)));
    g.globalAlpha = 1;
    if (state.endet) return;
    let fx = null, fy = 0, liegt = false;
    if (state.autopilot || state.phase === "zuschauen") {
      if (state.phase !== "bereit") { fx = pw * 0.7; fy = daumenY(relAus(state.zielT)) * dpr; liegt = Boolean(state.drueck); }
    } else if ((zeiger.da || (zeiger.schwebt && zeiger.art === "mouse")) && zeiger.griff === "daumen" && !tasten.aktiv) {
      fx = zeiger.x * dpr; fy = zeiger.y * dpr; liegt = zeiger.da;
    }
    if (fx === null) return;
    fy = clamp(fy, d.y0 * dpr + 4 * dpr, view.ph - 4 * dpr);
    const r = 22 * dpr;
    g.strokeStyle = KREIDE;
    g.lineWidth = Math.max(1.5, 0.05 * m);
    g.globalAlpha = liegt ? 0.55 : 0.35;
    if (!liegt) g.setLineDash([0.1 * m, 0.12 * m]);
    g.beginPath();
    g.arc(fx, fy, r, 0, TAU);
    g.stroke();
    g.setLineDash([]);
    if (liegt) {
      // Vom Daumen zur Kreide.
      const kx = X(camX), ky = Y(stiftRel);
      const lang = Math.hypot(kx - fx, ky - fy);
      if (lang > r + 0.8 * m) {
        g.globalAlpha = 0.24;
        g.fillStyle = KREIDE;
        const p = Math.max(2, Math.round(0.045 * m));
        g.beginPath();
        for (let t = r + 0.25 * m; t < lang - 0.35 * m; t += 0.4 * m) {
          const k = t / lang;
          g.rect(Math.round(fx + (kx - fx) * k - p / 2), Math.round(fy + (ky - fy) * k - p / 2), p, p);
        }
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }

  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    const S = state.S, m = view.m;
    const wackel = ruhig() ? 0 : state.stoss * 0.06 * m;
    const dx = wackel ? Math.round(Math.sin(state.zeit * 71) * wackel) : 0;
    const dy = wackel ? Math.round(Math.cos(state.zeit * 57) * wackel) : 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    const ort = state.verlust ? { sx: state.verlust.x, rel: state.verlust.y, tx: S.tx, ty: S.ty } : schlittenOrt();
    const camX = ort.sx + K.D;
    state.camX = camX;
    X = (x) => view.penPx + (x - camX) * m + dx;
    Y = (y) => view.boardY0 - y * m + dy;
    g.drawImage(tafelBild(), 0, 0);
    // Hochkant liegt unter der Ablage die Daumenleiste: Die Welt bleibt
    // darüber. Was hinunterreichen könnte, wird ohnehin beschnitten (Hügel,
    // Staub, Gegner, Bogen); nur wenn der Schlitten tief fährt oder stürzt,
    // schneidet ein Rahmen alles ab – im Software-Raster kostet er etwas.
    const leiste = Boolean(view.daumen);
    const rahmen = leiste && (Boolean(state.verlust) || ort.rel < 0.4);
    if (rahmen) {
      g.save();
      g.beginPath();
      g.rect(0, 0, view.pw, view.unten);
      g.clip();
    }
    zeichneHintergrund(camX);
    // Was die Kreide vor sich sieht: bis VOR vor ihr ist die Welt gezeichnet.
    const rand = camX + K.VOR;
    zeichneNass(S, rand);
    zeichneFelsen(S, rand);
    linieMalen();
    if (S.auf && !S.aus && (state.phase === "spiel" || state.phase === "zuschauen")) wischen(ort.sx - 0.2, ort.rel);
    zeichneLinie();
    zeichneGeister();
    // Der Schlitten, oder was vom Sturz übrig ist.
    if (state.verlust) zeichneVerlust();
    else zeichneSchlitten(ort.sx, ort.rel, ort.tx, ort.ty);
    // In der Luft zählt jeder Meter doppelt.
    if (!S.auf && !S.aus && state.zeit - state.luftSeit > 0.15) {
      g.globalAlpha = clamp((state.zeit - state.luftSeit - 0.15) * 4, 0, 0.8);
      g.fillStyle = GELB;
      g.font = `italic 700 ${Math.max(12, Math.round(0.5 * m))}px Georgia, "Times New Roman", serif`;
      g.textAlign = "center";
      g.textBaseline = "bottom";
      g.fillText("×2", X(ort.sx), Y(ort.rel + 1.75));
      g.globalAlpha = 1;
    }
    zeichneBogen();
    // Die Kreide.
    const P = S.pen;
    const vorher = state.vor && state.phase === "spiel" ? state.vor.py : P.y;
    const kk = state.phase === "spiel" ? clamp(state.rest / K.TAKT_MS, 0, 1) : 1;
    const stiftRel = state.phase === "bereit" ? (state.drueck ? P.y : state.zeigeY) : vorher + (P.y - vorher) * kk;
    const unten = state.phase === "bereit" ? zeiger.da || tasten.unten : P.unten;
    if (!state.endet) {
      // Vom Finger zur Kreide: eine gepunktete Linie auf gleicher Höhe.
      if (zeiger.da && zeiger.griff !== "daumen" && zeiger.art !== "mouse" && !state.autopilot && state.phase !== "zuschauen") {
        const fx = zeiger.x * view.dpr;
        if (fx < X(camX) - 0.6 * m) {
          g.globalAlpha = 0.28;
          g.fillStyle = KREIDE;
          const r = Math.max(1.5, 0.04 * m);
          for (let x = fx + 0.5 * m; x < X(camX) - 0.3 * m; x += 0.3 * m) g.fillRect(x, Y(stiftRel) - r / 2, r, r);
          g.globalAlpha = 1;
        }
      }
      zeichneStift(camX, stiftRel, unten);
    }
    zeichneTeile();
    zeichneSchild(S);
    if (rahmen) g.restore();
    // Die Ablage vorne – wer hinunterfällt, verschwindet dahinter.
    const ab = ablageBild();
    g.drawImage(ab, 0, view.boardY0 - Math.round(0.25 * m) + (leiste ? 0 : dy));
    zeichneDaumen(stiftRel, camX);
    if (state.neuling) zeichneHilfe(stiftRel);
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf auf seiner eigenen Welt: Der Zufall hält die
  // Saat (geist.js, zuschauer), startRun baut damit dieselbe Welt, und der
  // Schlitten fährt Schritt für Schritt neu – mit genau den Höhen, die die
  // Kreide damals bekam.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    freigeben();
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
          const c = Math.round(o.c) || 0;
          state.zielT = c >> 3;
          state.drueck = c & 1;
          state.ziel = { a: Math.round(o.a), b: Math.round(o.b), c };
        }
        // Damals war hier Schluss (c, Bit 4) – auch wenn der Schlitten hier
        // noch fährt (eine sehr lange Aufzeichnung ist dünner).
        if (state.ziel.c & 4) { verlorenNach(S); break; }
      }
      merkeVor(S);
      kern.schritt(S, state.zielT, state.drueck);
      nachSchritt(S);
      n += 1;
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // Die Aufzeichnung sagt «hier war Schluss», der Lauf selbst noch nicht.
  function verlorenNach(S) {
    if (state.endet) return;
    kern.sturz(S, "tiefe");
    sturz("tiefe", true);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt: mit dem ersten Tipp – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los). Der Finger zählt schon jetzt:
  // Die erste Probe der Aufzeichnung ist seine Höhe zur Spielzeit null.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    fingerLesen();
    gegner?.los();
    kulisseAn();
    ton("kreidebahn.los", { laut: 0.5 }, 0);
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
    state.zielT = promille(K.RAMPE_Y);
    state.drueck = 0;
    state.ziel = { a: 0, b: Math.round(K.RAMPE_Y * 10), c: state.zielT * 8 };
    state.vor = null;
    state.teile = [];
    state.stoss = 0;
    state.verlust = null;
    state.luftSeit = -9;
    state.landung = -9;
    state.bogen = null;
    state.zeigeY = K.RAMPE_Y;
    state.gemalt = -1;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    zeiger.da = false;
    tasten.unten = false;
    tasten.rel = K.RAMPE_Y;
    stuecke.clear();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt kb-prompt", "");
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

  // Der Satz vor dem ersten Tipp – hochkant für den Daumen in der Leiste.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const nass = " Wo die Tafel nass ist, hält keine Kreide: mit Schwung hinüber.";
    const text = (!state.beruehrung
      ? "Maustaste halten und bewegen: Die Kreide zeichnet auf dieser Höhe. Loslassen heisst springen. (Oder Leertaste und Pfeile.)"
      : view.hoch
        ? "Leg den Daumen unten auf die Linien: Er führt die Kreide hinauf und hinunter. Halten zeichnet, Loslassen heisst springen."
        : "Halte den Finger links hinter dem Schlitten: Die Kreide zeichnet auf seiner Höhe. Loslassen heisst springen.") + nass;
    if (promptEl.textContent !== text) promptEl.textContent = text;
    // Hochkant steht er in der Daumenleiste, gleich unter der Ablage – über
    // der Tafel verdeckte er den Schlitten auf der Startrampe.
    const oben = view.daumen ? `${Math.round(view.daumen.y0 + 10)}px` : "";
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

  const GRUND_TEXT = {
    fels: "Gegen den Fels gefahren",
    landung: "Zu hart gelandet",
    wand: "Gegen eine zu steile Linie geprallt",
    stehen: "Stehen geblieben und umgekippt",
    tiefe: "Aus der Tafel gefallen",
    nass: "Nicht über die nasse Stelle gekommen",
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
    // Die Tafel braucht den Zeiger wieder.
    freigeben();
    zeiger.da = false;
    tasten.unten = false;
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Gleich unter der Zahl, wie sie zustande kam – als Rechnung, damit man
    // sieht, dass die Luft doppelt zählt: «87 m am Boden 87 · 22 m in der
    // Luft × 2 + 44 · zusammen 131». Die Meter in der Luft abgerundet, die
    // am Boden so, dass die Rechnung aufgeht (punkte = floor(boden + 2 ·
    // luft), kern) – auch wenn die Punkte einen Takt hinter den Metern
    // liegen: nie mehr Luft als die halben Punkte, nie weniger als 0 m am
    // Boden. Darunter, woran die Fahrt endete, die Sprünge, die nassen Stellen.
    const S = state.S;
    const luft = Math.max(0, Math.min(Math.floor(S.luft + 1e-9), Math.floor(punkte / 2)));
    const boden = punkte - 2 * luft;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${boden} m am Boden`, punkte: boden },
        { was: `${luft} m in der Luft`, mal: "× 2", punkte: 2 * luft },
      ],
      detail: [
        GRUND_TEXT[state.grund] || "",
        `${S.spruenge} ${S.spruenge === 1 ? "Sprung" : "Sprünge"}`,
        S.nassGeschafft ? `${S.nassGeschafft} ${S.nassGeschafft === 1 ? "nasse Stelle" : "nasse Stellen"} überflogen` : "",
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
    title: "Kreidebahn",
    area: "geschwindigkeit",
    accent: "#8FC6A8",
    accentDark: "#4f8a6c",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "chalkTrack", fassung: "k2", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "chalkTrack", host, art: "tempo", fassung: "k2", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Finger, Maus, Stift: Die Höhe zählt, wo auch immer er liegt. Die Maus
  // zeigt die Höhe auch ohne Taste; gezeichnet wird mit gedrückter Taste.
  function zeigerSetzen(event) {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    zeiger.x = event.clientX - r.left;
    zeiger.y = event.clientY - r.top;
    zeiger.art = event.pointerType || "touch";
    tasten.aktiv = false;
  }

  // Am Rechner fängt die Bühne die Maus ein (Pointer Lock), sobald die Taste
  // in der Runde drückt: Der Zeiger verschwindet und kann nicht mehr aus dem
  // Fenster wandern. Wer auf die Kreide schaut statt auf den Zeiger, schob
  // ihn sonst mit der Zeit über den Rand – dort kam keine Bewegung mehr an,
  // und ein Klick traf ein anderes Fenster. Eingefangen zählt nur, wie weit
  // die Maus sich bewegt (movementY), auf derselben Skala wie der Zeiger
  // vorher; die Höhe bleibt an den Rändern der Kreide stehen, und wer
  // zurückfährt, zeichnet sofort wieder. Escape gibt den Zeiger frei (der
  // nächste Klick fängt ihn wieder), nach der Runde kommt er von selbst.
  // skala: CSS-Pixel je Einheit von movementY – bei Zoom nicht eins; gemessen
  // an den freien Bewegungen davor (summiert, bis genug zusammenkommt).
  // seit: wann er eingefangen wurde (performance.now).
  const fang = { an: false, skala: 1, cy: null, sc: 0, sm: 0, seit: 0 };
  const skalaNeu = () => { fang.cy = null; fang.sc = 0; fang.sm = 0; };
  function fangen() {
    if (fang.an || typeof host.requestPointerLock !== "function") return;
    try {
      host.requestPointerLock()?.catch?.(() => {});
    } catch {}
  }
  function freigeben() {
    if (document.pointerLockElement === host) {
      try { document.exitPointerLock?.(); } catch {}
    }
  }
  document.addEventListener("pointerlockchange", () => {
    fang.an = document.pointerLockElement === host;
    fang.seit = performance.now();
    skalaNeu();
    if (fang.an) zeiger.schwebt = true;
  });
  // Wo die Höhe der Kreide aufhört – oben PEN_MAX, unten PEN_MIN – in
  // CSS-Pixeln: auf der Tafel oder in der Daumenleiste, je nach Griff.
  function zeigerSpanne() {
    if (zeiger.griff === "daumen" && view.daumen) {
      return [view.daumen.a, view.daumen.b];
    }
    return [(view.boardY0 - K.PEN_MAX * view.m) / view.dpr, (view.boardY0 - K.PEN_MIN * view.m) / view.dpr];
  }
  function zeigerSchieben(event) {
    const dy = (Number(event.movementY) || 0) * fang.skala;
    // Ohne Weg nichts: Der Browser schickt eingefangen auch leere Bewegungen,
    // und die dürfen den Tasten die Kreide nicht wegnehmen.
    if (!dy) return;
    const [lo, hi] = zeigerSpanne();
    // Gleich nach dem Einfangen und als Satz über fast die halbe Höhe in
    // einem Bild ist es keine Hand, sondern ein Aussetzer: Chromium meldete
    // im Test beim Einfangen einen Sprung bis zum oberen Rand – er zöge eine
    // Wand.
    if (performance.now() - fang.seit < 100 || Math.abs(dy) > Math.max(120, 0.45 * (hi - lo))) return;
    zeiger.y = clamp(zeiger.y + dy, lo, hi);
    zeiger.art = "mouse";
    zeiger.schwebt = true;
    tasten.aktiv = false;
  }
  function skalaMessen(event) {
    // Schon eingefangen, nur noch nicht gemeldet: clientY steht still.
    if (document.pointerLockElement) { skalaNeu(); return; }
    const my = Number(event.movementY) || 0;
    if (fang.cy !== null && my) {
      fang.sc += event.clientY - fang.cy;
      fang.sm += my;
      if (Math.abs(fang.sm) >= 40) {
        const k = fang.sc / fang.sm;
        if (k > 0.25 && k < 4) fang.skala = Math.abs(k - 1) < 0.04 ? 1 : k;
        fang.sc = 0;
        fang.sm = 0;
      }
    }
    fang.cy = event.clientY;
  }

  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    // Eingefangen steht clientY still: Die Höhe bleibt, wo die Maus sie hält.
    if (fang.an && event.pointerType === "mouse") zeiger.art = "mouse";
    else {
      zeigerSetzen(event);
      zeiger.griff = inLeiste(zeiger.y) ? "daumen" : "tafel";
    }
    zeiger.da = true;
    zeiger.id = event.pointerId;
    if (state.phase === "bereit" && !shell.live) losGehts();
    if (event.pointerType === "mouse" && state.phase === "spiel") fangen();
  });
  host.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") {
      if (state.phase === "zuschauen" || state.phase === "ende") return;
      if (fang.an) { zeigerSchieben(event); return; }
      skalaMessen(event);
      zeigerSetzen(event);
      if (!zeiger.da) zeiger.griff = inLeiste(zeiger.y) ? "daumen" : "tafel";
      zeiger.schwebt = true;
      return;
    }
    if (event.pointerId !== zeiger.id || !zeiger.da) return;
    zeigerSetzen(event);
  });
  const fingerWeg = (event) => {
    if (event.pointerId === zeiger.id) zeiger.da = false;
  };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  host.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "mouse" || fang.an) return;
    zeiger.schwebt = false;
    skalaNeu();
  });
  window.addEventListener("blur", () => { zeiger.da = false; tasten.unten = false; tasten.hoch = false; tasten.runter = false; });

  const AUF = new Set([" ", "Enter"]);
  const HOCH = new Set(["ArrowUp", "w", "W"]);
  const RUNTER = new Set(["ArrowDown", "s", "S"]);
  document.addEventListener("keydown", (event) => {
    const k = event.key;
    if (!AUF.has(k) && !HOCH.has(k) && !RUNTER.has(k)) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (!tasten.aktiv) {
      tasten.aktiv = true;
      tasten.rel = state.phase === "bereit" ? state.zeigeY : relAus(state.zielT);
    }
    if (HOCH.has(k)) tasten.hoch = true;
    else if (RUNTER.has(k)) tasten.runter = true;
    else {
      if (event.repeat) return;
      tasten.unten = true;
      if (state.phase === "bereit" && !shell.live) losGehts();
    }
  });
  document.addEventListener("keyup", (event) => {
    const k = event.key;
    if (HOCH.has(k)) tasten.hoch = false;
    else if (RUNTER.has(k)) tasten.runter = false;
    else if (AUF.has(k)) tasten.unten = false;
  });

  window.addEventListener("resize", () => { sicherPx = null; messen(); });
  window.addEventListener("orientationchange", () => { sicherPx = null; messen(); });
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); freigeben(); });

  // Die Welt als Text: die ersten n Abschnitte – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const Wt = state.S.W;
    while (Wt.ab.length < n + 1) kern.weltBis(Wt, Wt.x + 1);
    const z = (v) => Math.round(v * 10) / 10;
    return Wt.ab.slice(0, n + 1).map((a) => [
      a.s, a.art, `${z(a.x0)}-${z(a.x1)}`, `p${z(a.p0)}`,
      a.felsen.map((f) => `${f.art === "unten" ? "Z" : "U"}${z(f.x0)}-${z(f.x1)}/${z(f.spitze)}`).join(","),
      a.nass ? `N${z(a.nass.x0)}-${z(a.nass.x1)}` : "",
    ].filter((t) => t !== "").join(" ")).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappKreidebahn = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, relVon, schildText,
    // Wo ein Punkt der Tafel gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, rel) => ({ x: X(x) / view.dpr, y: Y(rel) / view.dpr }),
    // Wo eine Höhe der Kreide im Bild liegt (CSS-Pixel, von oben).
    yVon: (rel) => (view.boardY0 - rel * view.m) / view.dpr,
    // Hochkant: wo in der Daumenleiste der Daumen für diese Höhe liegt
    // (CSS-Pixel, von oben) – quer null.
    daumenVon: (rel) => (view.daumen ? daumenY(rel) : null),
    // Der eingebaute Pilot spielt (true, oder { springen: true }) oder der Finger (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
