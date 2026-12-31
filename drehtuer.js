/*
 * drehtuer.js – Drehtür.
 * ---------------------------------------------------------------------------
 * Ein Palasthotel im Winter, von genau oben. In der Mitte die Drehtür: drei
 * Flügel, zwei Öffnungen. Von der Strasse und aus der Halle kommen Gäste, in
 * stetem Schritt, und keiner bleibt stehen. Links halten dreht linksherum,
 * rechts halten rechtsherum, loslassen – und sie steht. Sofort, ohne Anlauf.
 *
 *   Lücke     wer am Türrand ankommt, braucht dort eine freie Lücke. Ist ein
 *             Flügel im Weg oder das Abteil besetzt, läuft er hinein: Schluss
 *   Abteil    drin fährt er mit. Zeigt sein Abteil auf die andere Seite, steigt
 *             er von selbst aus: ein Gast. Dreht man zurück, fährt er zurück
 *   Anhang    alles, was zu einem Gast gehört, muss durch dieselbe Lücke: der
 *             Dackel an der Leine, die Schleppe der Braut
 *
 * Mit drei Flügeln steht der einen Öffnung ein Flügel gegenüber, wenn die
 * andere frei ist: Die beiden Seiten wollen immer Verschiedenes. Mehr Regeln
 * braucht es nicht. Neues sind nur neue Leute – breite, schnelle, langsame,
 * lange. Punkte: ein Punkt für jeden Gast, der auf der anderen Seite aussteigt.
 *
 * Aufbau dieser Datei:
 *
 *   kern      die Regeln, ohne ein einziges Bild: 60 Schritte je Sekunde, drei
 *             Eingaben (links, rechts, steht), Ereignisse heraus. Gerechnet wird
 *             in Türradien; hoch und quer ist es dieselbe Welt, nur gedreht.
 *             Zuerst läuft eine Tür (der Vorlauf), dann kommen die Gäste in ihre
 *             Lücken: Darum ist jede Runde zu schaffen. Dazu der eingebaute Pilot
 *   BILD      WebGL2. Eine kleine Lichtkarte rechnet, wie das Licht der Halle
 *             durch die Flügel auf den Schnee fällt; Boden, Gäste und Tür
 *             stehen alle in diesem Licht. Die Gäste sind Schichten – Schuhe,
 *             gerechneter Stoff, Schultern, Hut –, die sich zur Kamera hin
 *             verschieben. Am Ende fallen sie übereinander (FALL)
 *   Ablauf    Start, Ende, Zuschauen, Töne, Randszenen
 */
(() => {
  "use strict";
  // KERN-ANFANG (scripts/check-spiele.mjs und die Schwierigkeitsmessung lesen
  // bis KERN-ENDE und rechnen damit ohne Browser)
  const kern = (() => {
    const HZ = 60, S_ = (s) => Math.round(s * HZ);
    const TU = { START: 0, SCHLUSS: 1, LINKS: 2, RECHTS: 3, STEHT: 4 };
    // Winkel stehen in Zehntelgrad, ganze Zahlen, im Uhrzeigersinn; 0 zeigt zur
    // Halle, 1800 zur Strasse. Längen stehen in Türradien.
    const VOLL = 3600, ABTEIL = 1200, HALB = 600;
    const K = {
      HZ, TU, VOLL, ABTEIL,
      DREH: 28,              // so weit dreht die Tür in einem Schritt: 168 Grad je Sekunde, sofort
      OFFEN: 500,            // halbe Öffnung
      KONTAKT: 1.17,         // hier steht die Mitte eines Gastes, wenn seine Nase am Türrand ist
      INNEN: 0.6,            // und hier, wenn er im Abteil steht
      FAECHER: 0.5,          // so stark laufen die Bahnen draussen auseinander
      SICHT: 2.62,           // so weit ab der Türmitte sieht man die Gäste auf jedem Bildschirm
      NACHSICHT: 32,         // so viel schmaler als gemalt ist jeder Gast
      GNADE: 5,              // so viele Schritte darf ein Flügel noch im Weg sein
      REIN: 12, RAUS: 10,    // Schritte über die Schwelle
      AUS: 640,              // so nah muss die Abteilmitte an der Öffnung sein, damit er aussteigt
    };
    // Jede Art hat nur Breite (halb, in Zehntelgrad am Türrand), Tempo (Radien
    // je Sekunde) und was hinter ihr noch durch dieselbe Lücke muss (nach, s).
    const ARTEN = {
      herr: { halb: 165, v: 0.58, r: 0.25 }, dame: { halb: 170, v: 0.58, r: 0.25 }, gruppe: { halb: 155, v: 0.58, r: 0.23 },
      page: { halb: 150, v: 1.08, r: 0.22 }, oma: { halb: 155, v: 0.35, r: 0.23 },
      dick: { halb: 270, v: 0.5, r: 0.36 }, koffer: { halb: 420, v: 0.58, r: 0.46 },
      dackel: { halb: 165, v: 0.54, r: 0.24, nach: S_(0.75) }, braut: { halb: 200, v: 0.46, r: 0.27, nach: S_(1.25) },
    };
    const linie = (P, n) => {
      if (n <= P[0][0]) return P[0][1];
      for (let i = 1; i < P.length; i += 1) if (n <= P[i][0]) { const a = P[i - 1], b = P[i]; return a[1] + (b[1] - a[1]) * (n - a[0]) / (b[0] - a[0]); }
      return P[P.length - 1][1];
    };
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    // Der Kern rechnet nur mit + − × ÷ und Wurzel: Die geben auf jedem Gerät
    // dieselbe Zahl, und ein Lauf muss beim Zuschauen überall derselbe sein.
    const PI = 3.141592653589793;
    function sinus(x) {
      let w = x - 2 * PI * Math.floor(x / (2 * PI) + 0.5); if (w > PI / 2) w = PI - w; else if (w < -PI / 2) w = -PI - w;
      const q = w * w; return w * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q / 362880))));
    }
    const sinZ = (z) => sinus(z * PI / 1800), cosZ = (z) => sinus((z + 900) * PI / 1800);
    const rund = (w) => ((w % VOLL) + VOLL) % VOLL;
    // Der kürzeste Weg von b nach a, mit Vorzeichen
    const diff = (a, b) => { const d = rund(a - b); return d > 1800 ? d - VOLL : d; };

    // -----------------------------------------------------------------------
    // Die Tür: drei Flügel bei th, th + 1200, th + 2400. Abteil k liegt
    // zwischen Flügel k und k + 1.
    // -----------------------------------------------------------------------
    const mitte = (th, k) => th + HALB + k * ABTEIL;
    const abteilBei = (th, w) => Math.floor(rund(w - th) / ABTEIL);
    // Wie weit ein Winkel vom nächsten Flügel weg ist
    const luft = (th, w) => { const r = rund(w - th) % ABTEIL; return r < HALB ? r : ABTEIL - r; };
    const stoss = (art) => ARTEN[art].halb - K.NACHSICHT;

    // Was die Tür in einem Schritt mit ihren Insassen macht – für den Lauf,
    // für die Vorausrechnung der Welt und für den Piloten dasselbe.
    // a: [{ g, seit, frei }], g ein Gast mit ziel (0 Halle, 1800 Strasse)
    const darfRaus = (th, k, a, T) => T - a.seit >= K.REIN + (a.nach || 0) && Math.abs(diff(mitte(th, k), a.ziel)) <= K.AUS;

    // -----------------------------------------------------------------------
    // Die Welt: zuerst läuft eine Tür (der Vorlauf), dann kommen die Gäste in
    // ihre Lücken. Darum ist jede Runde zu schaffen.
    // -----------------------------------------------------------------------
    // Kurven über die Zeit (Sekunden seit dem Start)
    const KURVE = {
      // Mindestabstand zweier Ankünfte
      abstand: [[0, 1.9], [10, 1.7], [20, 1.4], [32, 1.15], [45, 0.95], [60, 0.78], [80, 0.6], [110, 0.44], [150, 0.34], [220, 0.26]],
      // So lange steht die Lücke vorher schon richtig
      reserve: [[0, 0.9], [22, 0.65], [40, 0.45], [60, 0.28], [85, 0.14], [120, 0.06], [180, 0.02]],
      // So viel Luft ist mindestens neben dem Gast (Zehntelgrad)
      spiel: [[0, 260], [24, 220], [42, 170], [66, 120], [100, 70], [150, 40], [220, 20]],
      // Pause nach einem Muster
      pause: [[0, 0.3], [24, 0.45], [45, 0.35], [65, 0.22], [90, 0.1], [130, 0]],
      // Wie sehr das Gedränge zählt, wenn mehrere Fassungen eines Musters gelingen,
      // und wie sehr, dass es blindes Durchdrehen erwischt
      dicht: [[0, 0], [40, 0], [70, 0.8], [100, 2], [150, 3]], tot: [[0, 1], [40, 1], [80, 0.4]],
      // Je später der Abend, desto eiliger haben es alle
      eile: [[0, 0.95], [40, 1], [80, 1.12], [130, 1.32], [200, 1.6], [300, 1.8]],
    };
    const BAHNEN = [[-350, 0, 350], [-350, -180, 0, 180, 350]];

    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }
    const leer = () => [{ g: null, frei: -99 }, { g: null, frei: -99 }, { g: null, frei: -99 }];

    // Der Vorlauf als kleines Werkzeug: dreh, ruhe, gast. Jeder Gast wird nur
    // hineingesetzt, wenn dort mit Spielraum Platz ist.
    function vorlauf(S) {
      const V = {
        T: S_(1.2), th: 0, A: [{}, {}, {}], wege: [], neu: [], letzte: 0, nr: 0, voll: null,
        zeit() { return V.T / HZ; },
      };
      return V;
    }
    const kopieA = (A) => A.map((a) => ({ ...a }));
    function vSchritt(V, dir) {
      V.T += 1; V.th += dir * K.DREH;
      const w = V.wege; if (w.length && w[w.length - 1].dir === dir) w[w.length - 1].n += 1; else w.push({ dir, n: 1 });
      for (let k = 0; k < 3; k += 1) { const a = V.A[k]; if (a.ziel !== undefined && darfRaus(V.th, k, a, V.T)) V.A[k] = { frei: V.T + K.RAUS }; }
      // Eine Leine oder Schleppe, die noch über die Schwelle hängt
      const l = V.voll; if (l) { if (V.T > l.bis) V.voll = null; else if (luft(V.th, l.w) < l.spiel || abteilBei(V.th, l.w) !== l.k) V.riss = true; }
    }
    // Passt ein Gast jetzt? Gibt das Abteil oder -1.
    function passt(V, seite, bahn, art, spiel) {
      const w = seite + bahn, k = abteilBei(V.th, w), a = V.A[k], breit = ARTEN[art].halb;
      if (a.ziel !== undefined || (a.frei ?? -99) > V.T - 4) return -1;
      // Breite Gäste lassen weniger Spielraum übrig, der Rest muss reichen.
      return luft(V.th, w) >= Math.min(breit + spiel, breit + (HALB - breit) * 0.6) ? k : -1;
    }
    // Zwei Gäste derselben Seite dürfen sich draussen nicht durchdringen.
    const tempo = (g) => ARTEN[g.art].v * (g.eile || 1);
    const vonFern = (g, T) => { const s = (g.an - T) / HZ * tempo(g), u = g.seite + g.bahn * K.FAECHER; return [sinZ(g.seite + g.bahn) * K.KONTAKT + sinZ(u) * s, -cosZ(g.seite + g.bahn) * K.KONTAKT - cosZ(u) * s]; };
    function imWeg(liste, g) {
      const A = ARTEN[g.art];
      for (let i = liste.length - 1; i >= 0; i -= 1) {
        const h = liste[i]; if (h.seite !== g.seite) continue; if (h.an < g.an - S_(9)) break; const B = ARTEN[h.art], min = (A.r + B.r) * 0.86, bis = Math.min(g.an, h.an);
        for (let T = bis; T > bis - S_(5.4); T -= 6) {
          const a = vonFern(g, T), b = vonFern(h, T); if (a[0] * a[0] + a[1] * a[1] > 8 || b[0] * b[0] + b[1] * b[1] > 8) break;
          const d = (p, q) => (p[0] - q[0]) * (p[0] - q[0]) + (p[1] - q[1]) * (p[1] - q[1]);
          if (d(a, b) < min * min) return true;
          if (A.nach && d(vonFern(g, T - A.nach / 2), b) < 0.09) return true; if (A.nach && d(vonFern(g, T - A.nach), b) < 0.09) return true;
          if (B.nach && d(a, vonFern(h, T - B.nach / 2)) < 0.09) return true; if (B.nach && d(a, vonFern(h, T - B.nach)) < 0.09) return true;
        }
      }
      return false;
    }
    function setze(S, V, seite, bahn, art, spiel, muster) {
      const k = passt(V, seite, bahn, art, spiel); if (k < 0) return false;
      const g = { nr: 0, an: V.T, seite, bahn, art, muster, eile: Math.round(linie(KURVE.eile, V.T / HZ) * 100) / 100 }; if (imWeg(V.neu, g) || imWeg(S.alle, g)) return false;
      V.neu.push(g); V.A[k] = { ziel: seite ? 0 : 1800, seit: V.T, nach: ARTEN[art].nach || 0 };
      if (ARTEN[art].nach) V.voll = { w: seite + bahn, k, bis: V.T + ARTEN[art].nach, spiel: 60 + Math.min(110, spiel) };
      V.letzte = V.T; return true;
    }

    // --- Muster --------------------------------------------------------------
    // Jedes ist eine kurze Figur: die Tür läuft, die Gäste kommen in die Lücken.
    // z Würfel, d.: abstand, reserve (Schritte), spiel, bahnen, dir (letzte Drehung)
    const wahl = (z, l) => l[Math.floor(z() * l.length)];
    const seiteVon = (z) => (z() < 0.5 ? 0 : 1800);
    // Von Hand gemischt: sort mit einem Würfel vergleicht je Browser verschieden
    // oft, und dann käme überall eine andere Welt.
    const mische = (z, l) => { const m = [...l]; for (let i = m.length - 1; i > 0; i -= 1) { const j = Math.floor(z() * (i + 1)), x = m[i]; m[i] = m[j]; m[j] = x; } return m; };
    // Dreht, bis alle Wünsche zugleich passen, wartet die Reserve und den
    // Abstand ab und lässt sie ankommen. wunsch: [[seite, bahn, art], …]
    function hinstellen(S, V, d, dir, wunsch, muster, { mind = 0, extra = 0 } = {}) {
      const passen = () => wunsch.every(([s, b, a]) => passt(V, s, b, a, d.spiel) >= 0) && new Set(wunsch.map(([s, b]) => abteilBei(V.th, s + b))).size === wunsch.length;
      let n = 0; while ((n < mind || !passen()) && n < 130) { vSchritt(V, dir); n += 1; if (V.riss) return false; }
      if (!passen()) return false;
      // ein Stück weiter in die Mitte der Lücke, damit nicht jeder am Rand steht
      let m = Math.floor(extra); while (m > 0) { vSchritt(V, dir); if (!passen()) { return false; } m -= 1; }
      const bis = Math.max(V.T + d.reserve, V.letzte + d.abstand); while (V.T < bis) vSchritt(V, 0);
      if (V.riss || !passen()) return false;
      for (const [s, b, a] of wunsch) if (!setze(S, V, s, b, a, d.spiel, muster)) return false;
      return true;
    }
    const einer = (z, d) => (z() < 0.5 ? "herr" : "dame");
    const MUSTER = {
      // Einer allein
      einzel(S, V, d, z, o = {}) { const s = o.seite ?? seiteVon(z), n = o.zahl ?? 1; for (let i = 0; i < n; i += 1) if (!hinstellen(S, V, d, wahl(z, [-1, 1]), [[s, wahl(z, o.mitte ? [0] : d.bahnen), o.art || einer(z, d)]], "einzel", { mind: 8 + Math.floor(z() * 14), extra: z() * 6 })) return false; return true; },
      // Hin und her: abwechselnd Strasse und Halle, eine halbe Drehung auseinander
      paar(S, V, d, z) { const s = seiteVon(z); return hinstellen(S, V, d, V.dir, [[s, wahl(z, d.bahnen), einer(z, d)]], "paar") && hinstellen(S, V, d, V.dir, [[1800 - s, wahl(z, d.bahnen), einer(z, d)]], "paar", { mind: 14 }); },
      // Beide Seiten zugleich, auf versetzten Bahnen
      zange(S, V, d, z) { const b = wahl(z, d.bahnen); return hinstellen(S, V, d, wahl(z, [-1, 1]), [[0, b, einer(z, d)], [1800, b === 0 ? wahl(z, [-350, 350]) : wahl(z, [0, -b]), einer(z, d)]], "zange", { mind: 6 }); },
      // Der Reissverschluss: durchdrehen, und alle kommen durch. Takt ist die
      // Drehung zwischen zwei Gästen: 180 Grad (langsam) oder 60 Grad (dicht).
      reiss(S, V, d, z, o = {}) {
        const dir = wahl(z, [-1, 1]), schritt = o.schritt || (d.sek < 60 ? 1800 : d.sek < 85 || z() < 0.35 ? 1800 : 600), n = o.n || (schritt === 1800 ? 5 + Math.floor(z() * 3) : 7 + Math.floor(z() * 5)); let s = seiteVon(z);
        if (!hinstellen(S, V, d, dir, [[s, 0, einer(z, d)]], "reiss", { extra: 9 })) return false;
        for (let i = 1; i < n; i += 1) { s = 1800 - s; for (let k = 0; k < Math.round(schritt / K.DREH); k += 1) vSchritt(V, dir); if (!setze(S, V, s, wahl(z, d.sek > 110 ? [0, -120, 120] : [0]), z() < 0.12 && d.sek > 70 ? "page" : einer(z, d), Math.min(d.spiel, 120), "reiss")) return i > 3; }
        return true;
      },
      // Die Reisegruppe: alle auf einer Bahn, im Takt der Abteile
      gruppe(S, V, d, z, o = {}) {
        const dir = wahl(z, [-1, 1]), s = o.seite ?? seiteVon(z), b = wahl(z, d.bahnen), n = o.n || 4 + Math.floor(z() * 3), weit = d.sek < 75 ? Math.max(43, d.abstand * 0.8) : 43;
        if (!hinstellen(S, V, d, dir, [[s, b, "gruppe"]], "gruppe", { extra: 4 })) return false; V.neu[V.neu.length - 1].schirm = true;
        for (let i = 1; i < n; i += 1) { for (let k = 0; k < Math.floor(weit); k += 1) vSchritt(V, k < 43 ? dir : 0); if (!setze(S, V, s, b, "gruppe", Math.min(d.spiel, 100), "gruppe")) return i > 2; }
        return true;
      },
      // Der Fächer: drei Bahnen der Reihe nach, mit der Drehung oder gegen sie
      faecher(S, V, d, z) {
        const dir = wahl(z, [-1, 1]), mit = z() < 0.5, s = seiteVon(z), l = (dir > 0) === mit ? [-350, 0, 350] : [350, 0, -350], n = Math.round((mit ? 1550 : 850) / K.DREH), warte = Math.max(0, Math.floor(d.abstand * 0.75) - n);
        if (!hinstellen(S, V, d, dir, [[s, l[0], einer(z, d)]], "faecher", { extra: 6 })) return false;
        for (let i = 1; i < 3; i += 1) { for (let k = 0; k < n; k += 1) vSchritt(V, dir); for (let k = 0; k < warte; k += 1) vSchritt(V, 0); if (!setze(S, V, s, l[i], einer(z, d), Math.min(d.spiel, 110), "faecher")) return false; }
        return true;
      },
      // Kehrt! Zwei hintereinander, für die man zurückdrehen muss
      kehrt(S, V, d, z) {
        const dir = wahl(z, [-1, 1]), s = seiteVon(z);
        return hinstellen(S, V, d, dir, [[s, wahl(z, d.bahnen), einer(z, d)]], "kehrt", { mind: 10 }) && hinstellen(S, V, d, -dir, [[z() < 0.5 ? s : 1800 - s, wahl(z, d.bahnen), einer(z, d)]], "kehrt", { mind: 12 }) && hinstellen(S, V, d, dir, [[s, wahl(z, d.bahnen), einer(z, d)]], "kehrt", { mind: 12 });
      },
      // Der Page überholt die alte Dame
      ueberholer(S, V, d, z) {
        const s = seiteVon(z), b = wahl(z, [-350, 350]), dir = wahl(z, [-1, 1]);
        return hinstellen(S, V, d, dir, [[s, wahl(z, [0, -b]), "page"]], "ueberholer") && hinstellen(S, V, d, dir, [[s, b, "oma"]], "ueberholer", { mind: 6 });
      },
      oma: (S, V, d, z) => hinstellen(S, V, d, wahl(z, [-1, 1]), [[seiteVon(z), wahl(z, d.bahnen), "oma"]], "oma"),
      page: (S, V, d, z, o = {}) => { const n = o.n || (d.sek < 60 ? 1 : 1 + Math.floor(z() * 3)); for (let i = 0; i < n; i += 1) if (!hinstellen(S, V, d, wahl(z, [-1, 1]), [[seiteVon(z), wahl(z, d.bahnen), "page"]], "page", { mind: 4 })) return i > 0; return true; },
      dick: (S, V, d, z) => hinstellen(S, V, d, wahl(z, [-1, 1]), [[seiteVon(z), wahl(z, [-250, 0, 250]), "dick"]], "dick"),
      koffer: (S, V, d, z) => hinstellen(S, V, d, wahl(z, [-1, 1]), [[seiteVon(z), wahl(z, d.sek < 100 ? [0] : [-90, 0, 90]), "koffer"]], "koffer"),
      // Stillgestanden: Solange die Leine über der Schwelle liegt, darf kein
      // Flügel hindurch. Später kommt währenddessen von drüben jemand.
      leine(S, V, d, z, o = {}) {
        const s = seiteVon(z), b = wahl(z, d.bahnen), art = o.art || "dackel";
        if (!hinstellen(S, V, d, wahl(z, [-1, 1]), [[s, b, art]], "leine")) return false;
        const rest = () => V.voll && V.T < V.voll.bis;
        if (d.sek > 95 && z() < 0.7) { const dir = wahl(z, [-1, 1]); for (let i = 0; i < 16; i += 1) { if (d.sek > 120 && i < 8) vSchritt(V, dir); else vSchritt(V, 0); if (V.riss) return false; } for (const q of z() < 0.5 ? [0, 350, -350] : [-350, 0, 350]) if (setze0(S, V, d, 1800 - s, q, einer(z, d))) break; }
        while (rest()) { vSchritt(V, 0); if (V.riss) return false; } for (let i = 0; i < 4; i += 1) vSchritt(V, 0);
        return true;
      },
      // Freies Gewühl: Die Tür läuft in kurzen Stücken, und wo gerade eine
      // Lücke ist, kommt jemand.
      gewuehl(S, V, d, z) {
        const n = 5 + Math.floor(z() * 5); let da = 0, dir = wahl(z, [-1, 1]);
        for (let i = 0; i < 30 && da < n; i += 1) {
          if (z() < 0.4) dir = -dir; const lang = 10 + Math.floor(z() * 26); for (let k = 0; k < lang; k += 1) vSchritt(V, dir); for (let k = 0; k < d.reserve; k += 1) vSchritt(V, 0); while (V.T < V.letzte + d.abstand * 0.8) vSchritt(V, 0);
          if (V.riss) return false; const art = z() < 0.15 ? "page" : z() < 0.12 ? "dick" : einer(z, d), s = seiteVon(z), l = mische(z, d.bahnen);
          let ok = false; for (const q of [s, 1800 - s]) { for (const b of l) if (setze(S, V, q, b, art, d.spiel, "gewuehl")) { ok = true; break; } if (ok) break; } if (ok) da += 1;
        }
        return da > 1;
      },
    };
    const setze0 = (S, V, d, s, b, art) => { const voll = V.voll, ok = setze(S, V, s, b, art, d.spiel, "leine"); V.voll = voll; return ok; };
    // Fester Anfang: Neues kommt einzeln und zuerst für sich.
    const ANFANG = [
      ["einzel", { seite: 1800, mitte: true }], ["einzel", { seite: 1800, mitte: true }], ["einzel", { seite: 1800 }], ["einzel", { seite: 1800 }], ["einzel", { seite: 1800 }],
      ["einzel", { seite: 0, mitte: true }], ["einzel", { seite: 0 }], ["einzel", { seite: 1800 }], ["einzel", { seite: 0 }], ["paar"], ["paar"], ["page", { n: 1 }], ["reiss", { schritt: 1800, n: 5 }],
    ];
    const REIHE = [
      { m: "einzel", ab: 0, g: 1, bis: 90 }, { m: "paar", ab: 0, g: 2 }, { m: "zange", ab: 40, g: 2 }, { m: "dick", ab: 45, g: 1.4 }, { m: "gruppe", ab: 50, g: 1.4 }, { m: "ueberholer", ab: 56, g: 1.4 }, { m: "faecher", ab: 60, g: 2 },
      { m: "leine", ab: 66, g: 1.6 }, { m: "kehrt", ab: 74, g: 2 }, { m: "koffer", ab: 80, g: 1.4 }, { m: "reiss", ab: 50, g: 2 }, { m: "leine", o: { art: "braut" }, ab: 90, g: 1.2, neu: "braut" }, { m: "gewuehl", ab: 84, g: 3 }, { m: "page", ab: 45, g: 1.2 }, { m: "oma", ab: 200, g: 0 },
    ];

    function stufe(sek) {
      const l = (k) => linie(KURVE[k], sek);
      return { sek, abstand: Math.round(l("abstand") * HZ), reserve: Math.round(l("reserve") * HZ), spiel: Math.round(l("spiel")), pause: Math.round(l("pause") * HZ), dicht: l("dicht"), tot: l("tot"), bahnen: BAHNEN[sek > 70 ? 1 : 0] };
    }
    // Welche Stellungen einer blind durchgedrehten Tür (120 linksherum, 120
    // rechtsherum, je ein Grad) noch leben, und was ein paar Gäste davon übrig lassen
    const alle240 = () => Array.from({ length: 240 }, () => 1);
    function erschlagen(da, neu) {
      const rest = [...da]; let n = 0;
      for (let i = 0; i < 240; i += 1) { if (!rest[i]) continue; const dir = i < 120 ? -1 : 1, p = (i % 120) * 10; for (const g of neu) if (luft(p + dir * K.DREH * g.an, g.seite + g.bahn) < stoss(g.art)) { rest[i] = 0; n += 1; break; } }
      return { rest, n };
    }
    function nachlegen(S) {
      const V = S.V, z = S.z;
      while (V.T < S.tick + S_(9)) {
        const d = stufe(V.zeit()); let name, o, eintrag = null;
        if (V.nr < ANFANG.length) [name, o] = ANFANG[V.nr];
        else {
          eintrag = REIHE.find((r) => r.g && r.ab > 0 && d.sek >= r.ab && !V.gab.has(r.neu || r.m));
          if (!eintrag) { const l = REIHE.filter((r) => r.g && d.sek >= r.ab && d.sek <= (r.bis || 1e9) && r !== V.alt); let x = z() * l.reduce((s, r) => s + r.g, 0); eintrag = l.find((r) => (x -= r.g) < 0) || l[l.length - 1]; }
          name = eintrag.m; o = eintrag.o;
        }
        const alt = { T: V.T, th: V.th, A: kopieA(V.A), letzte: V.letzte, dir: V.dir, wege: V.wege.length ? V.wege.map((w) => ({ ...w })) : [] };
        const zurueck = () => { V.T = alt.T; V.th = alt.th; V.A = kopieA(alt.A); V.letzte = alt.letzte; V.dir = alt.dir; V.wege = alt.wege.map((w) => ({ ...w })); V.neu = []; V.voll = null; V.riss = false; };
        // Von mehreren gelungenen Fassungen kommt die, an der eine blind
        // durchgedrehte Tür am ehesten scheitert – gleich in welcher Stellung
        // sie zu drehen begann.
        let ok = false, best = null;
        for (let i = 0, da = 0; i < 18 && da < 6; i += 1) {
          zurueck(); V.dir = z() < 0.5 ? -1 : 1; if (!MUSTER[name](S, V, d, z, o) || V.riss || V.voll) continue; da += 1;
          const tote = erschlagen(V.blind, V.neu), wert = tote.n * d.tot - (V.T - alt.T) / V.neu.length * d.dicht; if (!best || wert > best.wert) best = { wert, stand: { T: V.T, th: V.th, A: V.A, letzte: V.letzte, dir: V.dir, wege: V.wege, neu: V.neu } };
          V.wege = []; V.neu = [];
        }
        if (best) { ok = true; Object.assign(V, best.stand); V.voll = null; V.riss = false; }
        if (!ok) { S.ersatz += 1; for (let i = 0; i < 30 && !ok; i += 1) { zurueck(); V.dir = z() < 0.5 ? -1 : 1; name = "einzel"; ok = MUSTER.einzel(S, V, d, z, V.nr < 6 ? { seite: 1800 } : {}); } }
        if (!ok) { zurueck(); for (let i = 0; i < 40; i += 1) vSchritt(V, V.dir || 1); }
        { const t = erschlagen(V.blind, V.neu); V.blind = t.rest.some((x) => x) ? t.rest : alle240(); }
        V.gab.add(eintrag?.neu || name); V.alt = eintrag; V.nr += 1;
        for (const g of V.neu) { S.nr += 1; g.nr = S.nr; S.alle.push(g); } V.neu = []; if (V.voll) V.voll = null;
        for (let i = 0; i < d.pause; i += 1) vSchritt(V, 0);
        // Der Weg des Vorlaufs braucht nur die Prüfung.
        if (S.wege) S.wege.push(...V.wege); V.wege = [];
      }
    }

    // -----------------------------------------------------------------------
    // Der Lauf
    // -----------------------------------------------------------------------
    function neuerLauf(W, o = {}) {
      const S = {
        W, tick: 0, th: 0, dir: 0, punkte: 0, aus: false, grund: "", ereignis: [], z: wuerfel(W.saat ^ 0x51ed270b), nr: 0, ersatz: 0,
        alle: [], i0: 0, abteil: [null, null, null], frei: [-99, -99, -99], gaeste: [], raus: [], wege: o.wege ? [] : null,
      };
      S.V = vorlauf(S); S.V.gab = new Set(); S.V.blind = alle240(); nachlegen(S); holen(S); return S;
    }
    // Wer schon auf dem Weg ist (von weitem genug, dass es auf keinem Schirm fehlt)
    function holen(S) {
      for (const g of S.alle) if (!g.da && g.an - S.tick < S_(3.4 / tempo(g))) { g.da = true; g.phase = "an"; g.warte = 0; S.gaeste.push(g); }
      while (S.alle.length && S.alle[0].da && S.alle[0].an < S.tick - S_(10)) S.alle.shift();
    }
    function tu(S, art) {
      if (S.aus) return false;
      if (art === TU.SCHLUSS) { S.aus = true; S.grund = "zeit"; S.ereignis.push({ art: "aus", grund: "zeit" }); return true; }
      const d = art === TU.LINKS ? -1 : art === TU.RECHTS ? 1 : art === TU.STEHT ? 0 : null; if (d === null || d === S.dir) return false;
      S.dir = d; S.ereignis.push({ art: "dreh", dir: d }); return true;
    }
    function schluss(S, g, grund, k = -1) { S.aus = true; S.grund = grund; S.wer = g; S.ereignis.push({ art: "aus", grund, g, k }); }

    function schritt(S) {
      if (S.aus) return;
      S.tick += 1; const T = S.tick, dreh = S.dir * K.DREH; S.th += dreh;
      // Wer drin ist: geht mit, wird geschoben, steigt aus
      for (let k = 0; k < 3; k += 1) {
        const g = S.abteil[k]; if (!g) continue; const A = ARTEN[g.art], c = mitte(S.th, k), seit = T - g.seit;
        if (g.hinten) {
          // Noch hängt etwas über die Schwelle: Da darf kein Flügel durch.
          const w = g.seite + g.bahn, l = luft(S.th, w);
          if (abteilBei(S.th, w) !== k || (seit >= A.nach && l < 60)) { g.hart = (g.hart || 0) + 1; if (g.hart > K.GNADE) { schluss(S, g, "leine", k); return; } }
          else if (seit >= A.nach) { g.hinten = false; g.nachDa = T; S.ereignis.push({ art: "nach", g }); }
        }
        const zuAus = diff(c, g.ziel);
        let rel = diff(g.w, c); if (seit > 7) { const soll = g.hinten ? diff(g.seite + g.bahn, c) : Math.abs(zuAus) < 1150 ? (zuAus < 0 ? 260 : -260) : 0; rel = diff(g.w + dreh, c); rel += Math.max(-16, Math.min(16, soll - rel)); }
        const grenze = Math.max(20, HALB - A.halb); g.w = c + Math.max(-grenze, Math.min(grenze, rel));
        if (!g.hinten && seit >= K.REIN && Math.abs(zuAus) <= K.AUS) {
          const lo = Math.max(diff(c, g.ziel) - HALB, -K.OFFEN) + A.halb, hi = Math.min(diff(c, g.ziel) + HALB, K.OFFEN) - A.halb, w = diff(g.w, g.ziel);
          g.ew = lo <= hi ? Math.max(lo, Math.min(hi, w)) : (lo + hi) / 2; g.phase = "raus"; g.aus = T; g.von = g.w; S.abteil[k] = null; S.frei[k] = T + K.RAUS; S.raus.push(g); S.punkte += 1; S.ereignis.push({ art: "raus", g });
        }
      }
      // Wer ankommt
      for (let i = 0; i < S.gaeste.length; i += 1) {
        const g = S.gaeste[i]; if (T < g.an) continue; const w = g.seite + g.bahn, k = abteilBei(S.th, w), glas = luft(S.th, w) < stoss(g.art), besetzt = Boolean(S.abteil[k]) || S.frei[k] > T;
        if (glas || besetzt) { g.warte += 1; if (g.warte > K.GNADE) { schluss(S, g, glas ? "glas" : "besetzt", k); return; } continue; }
        g.phase = "drin"; g.seit = T; g.w = w; g.ziel = g.seite ? 0 : 1800; g.hinten = Boolean(ARTEN[g.art].nach); S.abteil[k] = g; S.gaeste.splice(i, 1); i -= 1; S.ereignis.push({ art: "rein", g, k });
      }
      while (S.raus.length && T - S.raus[0].aus > S_(7)) S.raus.shift();
      nachlegen(S); holen(S);
    }

    // -----------------------------------------------------------------------
    // Der eingebaute Pilot: Er sieht, wer im Bild ist, schätzt, wann er da ist,
    // und probiert im Kopf ein paar Drehungen durch.
    // -----------------------------------------------------------------------
    // sieht  Sekunden, bis er einen neuen Gast gelesen hat
    // zeit   Streuung seiner Schätzung (Sekunden), lage: Winkel (Zehntelgrad)
    // takt   Schritte zwischen zwei Entscheiden, verzug: bis die Hand reagiert
    // weit   so weit denkt er voraus (Sekunden), kopf: so viele Möglichkeiten
    // zahl   so viele Gäste behält er im Auge, irrt: wie oft er danebengreift
    const GUETE = {
      neuling: { sieht: 0.75, zeit: 0.15, lage: 90, takt: 15, verzug: 11, weit: 1.0, kopf: 6, zahl: 2, irrt: 0.03 },
      geuebt: { sieht: 0.5, zeit: 0.09, lage: 55, takt: 10, verzug: 8, weit: 1.5, kopf: 14, zahl: 4, irrt: 0.008 },
      koenner: { sieht: 0.34, zeit: 0.05, lage: 30, takt: 7, verzug: 5, weit: 2.0, kopf: 26, zahl: 6, irrt: 0.002 },
      perfekt: { sieht: 0.2, zeit: 0.02, lage: 10, takt: 4, verzug: 2, weit: 2.4, kopf: 44, zahl: 12, irrt: 0 },
    };
    function pilotNeu(o = {}) {
      const G = typeof o === "string" ? { ...GUETE[o] } : { ...GUETE[o.guete || "geuebt"], ...o };
      return { G, z: wuerfel(((o.saat || 1) * 2654435761) >>> 0), kennt: new Map(), naechst: 0, plan: [] };
    }
    const STK = 6;
    function denke(S, P, T0, dir0) {
      const G = P.G, n = Math.ceil(G.weit * HZ / STK), liste = [];
      for (const g of S.gaeste) { const e = P.kennt.get(g.nr); if (!e || S.tick < e.ab) continue; liste.push({ an: Math.max(S.tick + 1, g.an + e.dt), w: g.seite + g.bahn + e.dw, art: g.art, ziel: g.seite ? 0 : 1800 }); }
      liste.sort((a, b) => a.an - b.an); liste.length = Math.min(liste.length, G.zahl);
      let B = [{ th: S.th + S.dir * K.DREH * (T0 - S.tick), dir: dir0, kosten: 0, i: 0, erst: null, A: S.abteil.map((g, k) => (g ? { ziel: g.ziel, seit: g.seit, nach: ARTEN[g.art].nach || 0, w: g.seite + g.bahn } : { frei: S.frei[k] })) }];
      while (liste.length && liste[0].an <= T0) liste.shift();
      for (let q = 0; q < n; q += 1) {
        const N = [], Ta = T0 + q * STK;
        for (const b of B) for (let dir = -1; dir <= 1; dir += 1) {
          const c = { th: b.th, dir, kosten: b.kosten + (dir !== b.dir ? 0.35 : 0) + (dir ? 0.02 : 0), i: b.i, erst: b.erst === null ? dir : b.erst, A: b.A }; let kopiert = false;
          for (let s = 1; s <= STK; s += 1) {
            c.th += dir * K.DREH; const T = Ta + s;
            if (s % 3 === 0) for (let k = 0; k < 3; k += 1) { const a = c.A[k]; if (a.ziel === undefined) continue; if (a.nach && T < a.seit + a.nach + 3 && (abteilBei(c.th, a.w) !== k || luft(c.th, a.w) < 110)) { c.kosten += 12; } if (darfRaus(c.th, k, a, T)) { if (!kopiert) { c.A = [...c.A]; kopiert = true; } c.A[k] = { frei: T + K.RAUS }; } }
            while (c.i < liste.length && liste[c.i].an <= T) {
              const g = liste[c.i]; c.i += 1; const k = abteilBei(c.th, g.w), a = c.A[k], l = luft(c.th, g.w) - stoss(g.art), voll = a.ziel !== undefined || (a.frei ?? -99) > T;
              if (l < 0 || voll) c.kosten += 40 / (1 + (g.an - S.tick) / 60); else if (l < 260) c.kosten += (260 - l) * (260 - l) / 22000;
              if (!kopiert) { c.A = [...c.A]; kopiert = true; } c.A[k] = { ziel: g.ziel, seit: T, nach: ARTEN[g.art].nach || 0, w: g.w };
            }
          }
          N.push(c);
        }
        for (const c of N) { let v = 0; for (let k = 0; k < 3; k += 1) { const a = c.A[k]; if (a.ziel !== undefined) v += 0.3 + Math.abs(diff(mitte(c.th, k), a.ziel)) / 1500; } c.wert = c.kosten + v; }
        N.sort((a, b) => a.wert - b.wert); const gab = new Set(); B = []; for (const c of N) { const m = `${Math.round(c.th / 90)}|${c.erst}|${c.dir}`; if (gab.has(m)) continue; gab.add(m); B.push(c); if (B.length >= G.kopf) break; }
      }
      return B[0].erst ?? 0;
    }
    function pilot(S, P) {
      const G = P.G, z = P.z, T = S.tick, streu = () => (z() + z() + z() - 1.5) * 1.15, l = [];
      for (const g of S.gaeste) if (!P.kennt.has(g.nr) && (g.an - T) / HZ * tempo(g) < K.SICHT - K.KONTAKT) P.kennt.set(g.nr, { ab: T + S_(G.sieht * (0.7 + 0.6 * z())), dt: Math.round(streu() * G.zeit * HZ), dw: Math.round(streu() * G.lage) });
      if (T >= P.naechst) {
        P.naechst = T + G.takt; const v = Math.max(1, Math.round(G.verzug * (0.7 + 0.6 * z()))); let dir = P.soll ?? S.dir; dir = denke(S, P, T + v, dir); // Danebengreifen tut man im Gedränge, nicht in der Ruhe.
        let eng = 0; for (const g of S.gaeste) if (g.an - T < 72) eng += 1; if (eng > 1 && z() < G.irrt * (eng - 1)) dir = Math.floor(z() * 3) - 1;
        if (dir !== (P.soll ?? S.dir)) { P.soll = dir; P.plan.push({ t: T + v, dir }); }
      }
      while (P.plan.length && P.plan[0].t <= T) { const p = P.plan.shift(); l.push({ art: p.dir < 0 ? TU.LINKS : p.dir > 0 ? TU.RECHTS : TU.STEHT }); }
      return l;
    }
    return { K, TU, HZ, ARTEN, GUETE, KURVE, MUSTER, neueWelt, neuerLauf, nachlegen, tu, schritt, pilot, pilotNeu, wuerfel, mitte, abteilBei, luft, stoss, diff, rund, linie, stufe, tempo, vonFern, sinZ, cosZ };
  })();
  // KERN-ENDE

  const host = document.getElementById("dtr-stage");
  if (document.body.dataset.page !== "drehtuer" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ, ARTEN } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("revolvingDoor");
  const TAU = Math.PI * 2, ZG = Math.PI / 1800;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const weich = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
  const raus = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
  // Ein fester Zufall für Kleider und Szenen: dieselbe Zahl gibt denselben Wert.
  const streu = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const ruhigFrage = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const ruhig = () => Boolean(ruhigFrage?.matches);
  const TOP_COUNT = 5, ENDE_MS = 2450;

  const cloudApi = window.LernappGameCloud;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.drehtuer", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : { read: () => ({ runs: 0, scores: [] }), write: (data) => data, update(fn) { return fn(this.read()); }, onChange: () => () => {} };

  // Wo jedes Teil im Bogen liegt: [x, y, Breite, Höhe] in Bruchteilen des
  // Bogens, dann Breite und Höhe in Türradien. Für grosse Schirme gibt es
  // denselben Bogen doppelt so fein.
  const BOGEN = {
    klein: {"herr1":[0.18182,0.83521,0.17208,0.07746,0.53,0.275],"herr2":[0.35877,0.83521,0.17208,0.07746,0.53,0.275],"herr3":[0.70779,0.74789,0.17208,0.07817,0.53,0.278],"page":[0.77435,0.91761,0.1526,0.06901,0.47,0.245],"dame1":[0.24513,0.64155,0.17208,0.09085,0.53,0.323],"dame2":[0.28409,0.74789,0.17208,0.07887,0.53,0.28],"dame3":[0.53571,0.83521,0.17208,0.07746,0.53,0.275],"oma":[0.61364,0.91761,0.15584,0.07324,0.48,0.26],"dick":[0.00487,0.31972,0.24675,0.19507,0.76,0.693],"braut":[0.72078,0.31972,0.17532,0.12887,0.54,0.458],"reise1":[0.62825,0.51901,0.16558,0.10211,0.51,0.362],"reise2":[0.7987,0.51901,0.15584,0.10211,0.48,0.362],"portier":[0.00487,0.51901,0.16883,0.11831,0.52,0.42],"kellner":[0.12013,0.74789,0.15909,0.08169,0.49,0.29],"clown":[0.31981,0.51901,0.17857,0.11268,0.55,0.4],"kind":[0.00487,0.74789,0.11039,0.0831,0.34,0.295],"zylinder":[0.26623,0.91761,0.0763,0.07606,0.235,0.27],"homburg":[0.18182,0.91761,0.07955,0.07676,0.245,0.272],"melone":[0.43344,0.91761,0.0763,0.07394,0.235,0.262],"filz":[0.3474,0.91761,0.08117,0.07606,0.25,0.27],"federhut":[0.17857,0.51901,0.13636,0.11549,0.42,0.41],"glocke":[0.59903,0.64155,0.08766,0.08662,0.27,0.307],"schleifenhut":[0.50325,0.51901,0.12013,0.10986,0.37,0.39],"blumenhut":[0.12662,0.64155,0.11364,0.09859,0.35,0.35],"pagenkappe":[0.93182,0.91761,0.06169,0.05775,0.19,0.205],"veilchenhut":[0.51461,0.91761,0.09416,0.07394,0.29,0.263],"portierkappe":[0.46104,0.74789,0.06494,0.07887,0.2,0.28],"suedwester":[0.69156,0.64155,0.08766,0.08451,0.27,0.3],"koffer":[0.21104,0.00423,0.27273,0.23662,0.84,0.84],"dackel":[0.25649,0.31972,0.05519,0.17535,0.17,0.623],"katze":[0.00487,0.64155,0.11688,0.10211,0.36,0.362],"pinguin":[0.39935,0.31972,0.11688,0.15282,0.36,0.542],"schleppe":[0.48864,0.00423,0.2013,0.22535,0.62,0.8],"schirm":[0.69481,0.00423,0.25974,0.22535,0.8,0.8],"tablett":[0.78409,0.64155,0.0974,0.08451,0.3,0.3],"schneemann":[0.5211,0.31972,0.19481,0.13521,0.6,0.48],"schlitten":[0.31656,0.31972,0.07792,0.15704,0.24,0.557],"karren":[0.00487,0.00423,0.2013,0.31127,0.62,1.105],"herr4":[0.00487,0.83521,0.17208,0.07817,0.53,0.278],"herr5":[0.71266,0.83521,0.17208,0.07746,0.53,0.275],"dame4":[0.53084,0.74789,0.17208,0.07887,0.53,0.28],"dame5":[0.00487,0.91761,0.17208,0.07746,0.53,0.275],"dame6":[0.42208,0.64155,0.17208,0.09085,0.53,0.323]},
    fein: {"herr1":[0.37075,0.81219,0.18027,0.09061,0.53,0.275],"herr2":[0.0034,0.81219,0.18027,0.09102,0.53,0.276],"herr3":[0.61224,0.71376,0.18027,0.09143,0.53,0.278],"page":[0.61395,0.90651,0.15986,0.08072,0.47,0.245],"dame1":[0.12585,0.59555,0.18027,0.10667,0.53,0.324],"dame2":[0.2449,0.71376,0.18027,0.09226,0.53,0.28],"dame3":[0.55442,0.81219,0.18027,0.0902,0.53,0.274],"oma":[0.44728,0.90651,0.16327,0.08567,0.48,0.26],"dick":[0.35034,0.00329,0.24235,0.21376,0.76,0.692],"braut":[0.6301,0.25494,0.18367,0.15115,0.54,0.459],"reise1":[0.7619,0.45675,0.17347,0.11944,0.51,0.362],"reise2":[0.46939,0.45675,0.16327,0.11985,0.48,0.364],"portier":[0.81718,0.25494,0.17687,0.13839,0.52,0.42],"kellner":[0.0034,0.71376,0.16667,0.09514,0.49,0.289],"clown":[0.14966,0.45675,0.18707,0.1318,0.55,0.4],"kind":[0.78912,0.59555,0.11565,0.09679,0.34,0.294],"zylinder":[0.09014,0.90651,0.07993,0.08896,0.235,0.27],"homburg":[0.0034,0.90651,0.08333,0.08979,0.245,0.272],"melone":[0.2619,0.90651,0.07993,0.08649,0.235,0.262],"filz":[0.17347,0.90651,0.08503,0.08896,0.25,0.27],"federhut":[0.0034,0.45675,0.14286,0.1355,0.42,0.411],"glocke":[0.4932,0.59555,0.09184,0.10132,0.27,0.307],"schleifenhut":[0.34014,0.45675,0.12585,0.1285,0.37,0.39],"blumenhut":[0.0034,0.59555,0.11905,0.11491,0.35,0.349],"pagenkappe":[0.77721,0.90651,0.06463,0.06755,0.19,0.205],"veilchenhut":[0.34524,0.90651,0.09864,0.08608,0.29,0.261],"portierkappe":[0.17347,0.71376,0.06803,0.09267,0.2,0.281],"suedwester":[0.58844,0.59555,0.09184,0.09926,0.27,0.301],"koffer":[0.0034,0.25494,0.20493,0.19852,0.84,0.84],"dackel":[0.59609,0.00329,0.05782,0.20511,0.17,0.623],"katze":[0.63605,0.45675,0.12245,0.11985,0.36,0.364],"pinguin":[0.29677,0.25494,0.12245,0.17875,0.36,0.542],"schleppe":[0.15051,0.00329,0.19643,0.24588,0.62,0.801],"schirm":[0.65731,0.00329,0.21003,0.20346,0.8,0.8],"tablett":[0.68367,0.59555,0.10204,0.09926,0.3,0.301],"schneemann":[0.42262,0.25494,0.20408,0.15815,0.6,0.48],"schlitten":[0.21173,0.25494,0.08163,0.1841,0.24,0.559],"karren":[0.0034,0.00329,0.14371,0.24835,0.62,1.106],"herr4":[0.79592,0.71376,0.18027,0.09143,0.53,0.278],"herr5":[0.18707,0.81219,0.18027,0.09102,0.53,0.276],"dame4":[0.42857,0.71376,0.18027,0.09226,0.53,0.28],"dame5":[0.7381,0.81219,0.18027,0.0902,0.53,0.274],"dame6":[0.30952,0.59555,0.18027,0.10667,0.53,0.324]},
  };
  // Was erst am Ende gebraucht wird: Beine, Wäsche und die Katze, die rennt.
  const BOGEN_ENDE = {
    klein: {"hemd":[0.15875,0.6375,0.225,0.2025,0.5,0.45],"lange":[0.0075,0.6375,0.14375,0.21125,0.32,0.47],"herzen":[0.76875,0.85625,0.14875,0.115,0.33,0.255],"socken":[0.725,0.6375,0.1175,0.14875,0.26,0.329],"schachtel":[0.32,0.85625,0.13,0.13,0.29,0.29],"korsett":[0.0075,0.85625,0.14875,0.13375,0.33,0.297],"kofferauf":[0.39125,0.6375,0.1975,0.19625,0.44,0.437],"kofferzu":[0.60875,0.85625,0.1525,0.1225,0.34,0.273],"pyjama":[0.59625,0.6375,0.12125,0.18375,0.27,0.409],"muetze":[0.4575,0.85625,0.14375,0.1275,0.32,0.284],"pluder":[0.16375,0.85625,0.14875,0.1325,0.33,0.294],"rock":[0.775,0.37125,0.21625,0.21875,0.48,0.486],"renner":[0.0075,0.0075,0.14875,0.35625,0.33,0.79],"schreck":[0.64625,0.0075,0.18,0.2625,0.4,0.583],"beine1":[0.0075,0.37125,0.1975,0.25875,0.44,0.576],"beine2":[0.16375,0.0075,0.1975,0.2875,0.44,0.641],"beineD":[0.2125,0.37125,0.1625,0.25625,0.36,0.568],"beineP":[0.3825,0.37125,0.18875,0.24875,0.42,0.554],"beineR":[0.57875,0.37125,0.18875,0.2425,0.42,0.54],"beineB":[0.36875,0.0075,0.27,0.28125,0.6,0.625]},
    fein: {"hemd":[0.1553,0.64086,0.22727,0.20558,0.5,0.45],"lange":[0.00505,0.64086,0.1452,0.21383,0.32,0.469],"herzen":[0.60732,0.85977,0.15025,0.11675,0.33,0.255],"socken":[0.72033,0.64086,0.11806,0.14975,0.26,0.328],"schachtel":[0.16035,0.85977,0.13194,0.13325,0.29,0.291],"korsett":[0.84343,0.64086,0.15025,0.13579,0.33,0.297],"kofferauf":[0.38763,0.64086,0.20013,0.20051,0.44,0.439],"kofferzu":[0.4476,0.85977,0.15467,0.125,0.34,0.273],"pyjama":[0.5928,0.64086,0.12247,0.18591,0.27,0.408],"muetze":[0.29735,0.85977,0.1452,0.13008,0.32,0.285],"pluder":[0.00505,0.85977,0.15025,0.13452,0.33,0.294],"rock":[0.7702,0.37183,0.21843,0.22272,0.48,0.487],"renner":[0.00505,0.00508,0.15025,0.36168,0.33,0.79],"schreck":[0.64331,0.00508,0.18182,0.2665,0.4,0.583],"beine1":[0.00505,0.37183,0.20013,0.26396,0.44,0.577],"beine2":[0.16035,0.00508,0.20013,0.29315,0.44,0.641],"beineD":[0.21023,0.37183,0.16351,0.25888,0.36,0.567],"beineP":[0.37879,0.37183,0.19066,0.25254,0.42,0.554],"beineR":[0.57449,0.37183,0.19066,0.24683,0.42,0.541],"beineB":[0.36553,0.00508,0.27273,0.2849,0.6,0.624]},
  };
  // Der Boden: halbe Breite und Höhe des Bildes in Türradien, die Tür in der
  // Mitte. Die kleine Fassung zeigt nur, was ein Handy braucht.
  const GRUND = { klein: [3.2, 2.12], fein: [4.64, 3.1] };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = { phase: "lade", S: null, demo: null, punkte: 0, zeit: 0, rest: 0, halt: 0, endet: 0, stumm: false, autopilot: null, autopilotArt: null, zugNr: 0, zugVor: null, kick: 0, grund: "" };
  let shell = null, feld = null, canvas = null, promptEl = null, ladeEl = null, gegner = null, aufnahme = null, zuschauer = null;
  let stepTimer = null, frame = null, last = 0, bereit = false;
  const lauf = () => (state.demo ? state.demo.S : state.S);
  const clearStep = () => { if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; } };
  const stopLoop = () => { if (frame) { window.cancelAnimationFrame(frame); frame = null; } };

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o = {}, pause = 40) {
    if (state.stumm || state.demo) return;
    const ms = performance.now(); if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms); klang()?.ton?.(id, o);
  }

  // ---------------------------------------------------------------------------
  // Bilder laden
  // ---------------------------------------------------------------------------
  const ORT = "bilder/drehtuer/", STAND = "?v=1"; // STAND erhöhen, wenn eine Datei unter gleichem Namen neu ist
  const B = { gl: null, tex: new Map(), gross: false, weg: false, max: 4096 };
  function holeBild(name, mal = 0) {
    return fetch(`${ORT}${name}.webp${STAND}`).then((a) => { if (!a.ok) throw new Error(`${name}: ${a.status}`); return a.blob(); }).then((b) => createImageBitmap(b, { premultiplyAlpha: "premultiply" }))
      // Bei schlechtem Netz noch dreimal, mit längeren Pausen
      .catch((f) => { if (mal >= 3) throw f; return new Promise((ja) => window.setTimeout(ja, 500 * (mal + 1) ** 2)).then(() => holeBild(name, mal + 1)); });
  }
  // Für grosse Schirme die feine Fassung (-g); kommt sie nicht, tut es die kleine.
  function lade(name) {
    let fein = B.gross && name !== "stoff";
    return holeBild(fein ? `${name}-g` : name).catch(() => { if (!fein) return null; fein = false; return holeBild(name); })
      .then((b) => { if (!b) return false; if (B.zwei) B.tex.set(name, { bild: b, w: b.width, h: b.height, fein }); else if (B.gl && !B.weg) { B.tex.set(name, { ...textur(b, { spiegel: name === "grund", rundum: name === "stoff" }), fein }); b.close?.(); } return true; }).catch(() => false);
  }

  // ---------------------------------------------------------------------------
  // WebGL2
  // ---------------------------------------------------------------------------
  // Von der Welt (Türradien, Halle oben) zum Bild: im Querformat um 90 Grad
  // im Uhrzeigersinn gedreht – die Strasse liegt links, die Halle rechts.
  const SICHT = "uniform vec4 uS;uniform vec2 uM;vec4 sicht(vec2 p){vec2 q=uS.z>0.5?vec2(-p.y,p.x):p;return vec4(uM.x+q.x*uS.x,uM.y-q.y*uS.y,0.,1.);}";
  const VS_WELT = `#version 300 es
  layout(location=0)in vec4 p;layout(location=1)in vec4 f;layout(location=2)in vec2 z;${SICHT}out vec2 u;out vec4 c;out vec2 k;void main(){gl_Position=sicht(p.xy);u=p.zw;c=f;k=z;}`;
  // z.x: wie sehr etwas von selbst leuchtet, z.y: Anteil «leuchtet dazu»
  const FS_BILD = `#version 300 es
  precision mediump float;in vec2 u;in vec4 c;in vec2 k;uniform sampler2D b,l;uniform vec2 uG;out vec4 o;
  void main(){vec4 t=texture(b,u);vec3 L=texture(l,gl_FragCoord.xy/uG).rgb*2.;L=L*.86+.16;vec3 q=t.rgb*c.rgb*mix(L,vec3(1.),k.x);float mx=max(q.r,max(q.g,q.b));if(mx>.8&&k.y<.5)q*=(.8+.2*(1.-exp(-(mx-.8)/.4)))/mx;o=vec4(q,t.a*(1.-k.y))*c.a;}`;
  const VS_VOLL = `#version 300 es
  uniform vec4 uS;uniform vec2 uM;out vec2 p;void main(){vec2 v=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;gl_Position=vec4(v,0.,1.);vec2 q=vec2((v.x-uM.x)/uS.x,(uM.y-v.y)/uS.y);p=uS.z>.5?vec2(q.y,-q.x):q;}`;
  /*
   * Das Licht. Für jede Stelle wird gerechnet, wie viel der beiden Leuchter in
   * der Halle dort ankommt: durch die eine Öffnung hinein, zwischen den Flügeln
   * durch, an den Gästen vorbei und zur anderen Öffnung hinaus. Von der Stelle
   * aus gesehen ist der Leuchter ein Strich, und jeder Flügel und jeder Gast
   * deckt ein Stück davon zu – daraus werden weiche Schatten. Auf dem Gast
   * selbst kommt der Schatten erst nach und nach (e), sonst teilte ihn ein Strich.
   */
  const FS_LICHT = `#version 300 es
  precision highp float;in vec2 p;out vec4 o;
  uniform float uTh;uniform vec3 uGa[16];uniform int uN;uniform vec3 uStr,uHal,uWarm,uL[2];uniform vec4 uB[4];uniform vec3 uBf[4];
  float deck(vec2 a,vec2 b,vec2 P,vec2 d,vec2 n,float D,float rl){float ta=dot(a-P,d),tb=dot(b-P,d),sa=dot(a-P,n),sb=dot(b-P,n);const float e=.015;if(ta<e&&tb<e)return 0.;
    if(ta<e){float k=(e-ta)/(tb-ta);sa=mix(sa,sb,k);ta=e;}else if(tb<e){float k=(e-tb)/(ta-tb);sb=mix(sb,sa,k);tb=e;}
    if(min(ta,tb)>D)return 0.;float x=sa/ta*D,y=sb/tb*D;return clamp((min(max(x,y),rl)-max(min(x,y),-rl))/(2.*rl),0.,1.);}
  float rahmen(vec2 q){return mix(.26,1.,smoothstep(.585,.70,abs(q.y)/length(q)));}
  void main(){
    float r=length(p),drin=1.-smoothstep(.98,1.04,r),halle=mix(1.-smoothstep(-.15,.15,p.y),1.-smoothstep(-.95,.85,p.y),drin);
    vec3 L=mix(uStr,uHal,halle);
    vec3 W=vec3(0.);
    for(int i=0;i<2;i++){
      vec2 d=uL[i].xy-p;float D=length(d);d/=D;vec2 n=vec2(-d.y,d.x);float rl=uL[i].z,b=dot(p,d),c=r*r-1.04,q=b*b-c,V=1.;
      if(c>0.){if(q<0.||b>0.)V=halle;else{float s=sqrt(q);V=rahmen(p+d*(-b-s))*rahmen(p+d*(-b+s))*smoothstep(0.,.16,q);if(p.y<0.)V=max(V,.55);}}else V=rahmen(p+d*(-b+sqrt(max(q,0.))));
      if(V>.002){
        for(int k=0;k<3;k++){float w=uTh+float(k)*2.0943951;vec2 a=vec2(sin(w),-cos(w));V*=1.-.46*deck(a*.12,a*.97,p,d,n,D,rl);vec2 m=a*.97-p;float t=dot(m,d);if(t>0.){t=max(t,.05);float s=dot(m,n)/t*D,h=.05/t*D;V*=1.-.9*clamp((min(s+h,rl)-max(s-h,-rl))/(2.*rl),0.,1.);}}
        {float t=dot(-p,d);if(t>0.){float e=smoothstep(0.,.16,t);t=max(t,.12);float s=dot(-p,n)/t*D,h=.13/t*D;V*=1.-.95*e*clamp((min(s+h,rl)-max(s-h,-rl))/(2.*rl),0.,1.);}}
        for(int g=0;g<16;g++){if(g>=uN)break;vec2 m=uGa[g].xy-p;float t=dot(m,d);if(t<=0.||t>D)continue;float e=smoothstep(0.,uGa[g].z*1.15,t);t=max(t,.10);float s=dot(m,n)/t*D,h=uGa[g].z/t*D;V*=1.-.9*e*clamp((min(s+h,rl)-max(s-h,-rl))/(2.*rl),0.,1.);}
      }
      W+=uWarm*V*(15.5/(10.+D*D));
    }
    L+=W*mix(mix(vec3(1.3,1.18,.85),vec3(1.),drin),vec3(.04,.045,.06),halle);
    for(int i=0;i<4;i++){if(uB[i].z<=0.)continue;vec2 m=p-uB[i].xy;L+=uBf[i]*uB[i].z*exp(-dot(m,m)/(uB[i].w*uB[i].w));}
    o=vec4(L*.5,1.);
  }`;
  const FS_GRUND = `#version 300 es
  precision highp float;in vec2 p;out vec4 o;uniform sampler2D b,l;uniform vec2 uG,uH;uniform float uZ,uGl;
  float hs(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}
  void main(){
    vec2 u=vec2(.5-p.y/(2.*uH.x),.5+p.x/(2.*uH.y));vec3 c=texture(b,u).rgb,L=texture(l,gl_FragCoord.xy/uG).rgb*2.;float r=length(p);
    // Der Stern im Boden der Tür tritt zurück: Dort zählen die Flügel und die Leute.
    float d=1.-smoothstep(.975,.995,r);vec3 m=vec3(.80,.66,.56)*(.62+.45*dot(c,vec3(.3,.5,.2)));c=mix(c,m,d*.62);c*=1.-d*.20*smoothstep(.45,1.,r)-d*.10;
    // Im warmen Licht verliert der Schnee sein Blau und wird golden.
    float wm=clamp((L.r-L.b)*1.1,0.,1.)*smoothstep(-.12,.12,p.y)*(1.-d);c=mix(c,vec3(dot(c,vec3(.34,.40,.26)))*vec3(1.1,.94,.56),wm*smoothstep(.0,.25,c.b-c.r+.16));
    // Schnee glitzert, wo Licht darauf fällt
    float s=(1.-smoothstep(-.1,.2,-p.y))*(1.-d)*smoothstep(.45,.75,min(c.g,c.b));vec2 z=floor(p*150.);float h=hs(z);float g=step(.9965,h)*(.5+.5*sin(uZ*(1.+2.*hs(z+7.))+h*900.));
    c*=L;
    // Was zu hell wird, wird weisser statt gelber.
    float mx=max(c.r,max(c.g,c.b));if(mx>.84){float z=.84+.16*(1.-exp(-(mx-.84)/.2));c*=z/mx;c=mix(c,vec3(z),.26*smoothstep(1.,2.1,mx));}
    o=vec4(c+s*g*uGl*L*vec3(.9,.8,.7),1.);
  }`;
  /*
   * Die Tür ist gezeichnet, nicht gemalt: So bleibt sie in jeder Stellung und
   * jeder Grösse scharf, und der Glanz auf dem Messing wandert, wenn sie dreht.
   */
  const VS_TUER = `#version 300 es
  ${SICHT}out vec2 p;void main(){vec2 v=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.7-1.35;p=v;gl_Position=sicht(v);}`;
  const FS_TUER = `#version 300 es
  precision highp float;in vec2 p;out vec4 o;uniform sampler2D l;uniform vec2 uG;uniform float uTh,uA,uX;
  void ueber(inout vec4 z,vec3 c,float a){z=vec4(c*a,a)+z*(1.-a);}
  vec3 messing(vec2 n){vec3 N=normalize(vec3(n,.72)),R=reflect(vec3(0.,0.,-1.),N);float w=smoothstep(.55,-.8,R.y),k=smoothstep(-.1,.95,R.y);
    vec3 c=vec3(.23,.14,.055)+vec3(.60,.40,.155)*(.30+.70*w)*(.55+.45*R.z)+vec3(.05,.09,.17)*k;
    return c+vec3(1.,.84,.52)*pow(max(dot(R,normalize(vec3(-.42,-.62,.66))),0.),22.)*.95+vec3(1.,.9,.68)*pow(max(dot(R,normalize(vec3(.72,-.25,.62))),0.),46.)*.7+vec3(.62,.78,1.)*pow(max(dot(R,normalize(vec3(.25,.72,.62))),0.),30.)*.45;}
  float kante(float d){return clamp(.5-d/uA,0.,1.);}
  void main(){
    float r=length(p);if(r>1.33)discard;vec2 e=p/max(r,1e-4);vec4 z=vec4(0.);vec3 L=texture(l,gl_FragCoord.xy/uG).rgb*2.;vec3 lm=L*.55+.52;
    // Schatten der Flügel und des Rings am Boden
    float sch=0.;
    for(int k=0;k<3;k++){float w=uTh+float(k)*2.0943951;vec2 a=vec2(sin(w),-cos(w)),q=vec2(-a.y,a.x);float t=dot(p,a),s=dot(p,q);sch=max(sch,smoothstep(.115,.0,abs(s))*smoothstep(.02,.12,t)*(1.-smoothstep(.93,1.,t)));}
    float neben=abs(e.y);float gh=1.-smoothstep(.6428,.6428+uA/max(r,.2),neben);
    sch=max(sch,gh*smoothstep(.86,.97,r)*(1.-smoothstep(1.0,1.02,r)));sch=max(sch,.8*smoothstep(1.16,1.07,r)*step(1.04,r)*mix(.35,1.,gh));sch=max(sch,smoothstep(.23,.12,r));
    ueber(z,vec3(.05,.03,.05),sch*.42);
    // Die gebogenen Scheiben des Gehäuses, aussen und unten im Messing gefasst
    if(r>.92){float ga=gh*kante(abs(r-.985)-.032);float gl=.5+.5*sin(atan(p.x,-p.y)*9.+1.3);ueber(z,mix(vec3(.42,.52,.58),vec3(.95,.93,.88),gl*gl*.55)*lm,ga*.34);
    ueber(z,messing(e*(r-.956)*60.)*lm*.72,gh*kante(abs(r-.956)-.011));}
    // Die Flügel: Fuss, Glas, Messingrahmen, Griffstange, Bürste an der Kante
    for(int k=0;k<3;k++){float w=uTh+float(k)*2.0943951;vec2 a=vec2(sin(w),-cos(w)),q=vec2(-a.y,a.x);float t=dot(p,a),s=dot(p,q);s+=uX*sin(t*19.)*t*(1.-t);if(t<.05||abs(s)>.08)continue;
      float griff=step(.40,t)*step(t,.84);for(int m=-1;m<=1;m+=2){float g=s-float(m)*.062;ueber(z,messing(q*g*105.)*lm*.92,griff*kante(abs(g)-.0085));float st=min(abs(t-.44),abs(t-.80));ueber(z,messing(a*(t-(abs(t-.44)<abs(t-.80)?.44:.80))*70.)*lm*.75,kante(st-.008)*step(abs(s),.062)*step(0.,s*float(m)));}
      float en=kante(t-.968);
      ueber(z,messing(q*s*40.)*lm,en*kante(abs(s)-.0265));
      ueber(z,vec3(.10,.19,.17)*lm+vec3(.55,.75,.70)*pow(max(0.,1.-abs(fract(t*1.3-w*.6)-.5)*5.),2.)*.45,en*kante(abs(s)-.0115)*step(.13,t));
      ueber(z,messing(q*s*40.+a*(t-.955)*30.)*lm*1.05,kante(abs(s)-.031)*kante(abs(t-.953)-.017));
      ueber(z,vec3(.075,.055,.05)*lm,kante(length(vec2(max(abs(t-.98)-.012,0.),s))-.011));}
    // Der Ring darüber: über den Scheiben breit, über den Öffnungen schmal
    if(r>.98){float br=mix(.019,.034,gh),rm=mix(1.052,1.046,gh);ueber(z,messing(e*(r-rm)/br*1.15)*lm*1.04,kante(abs(r-rm)-br));
    float ril=kante(abs(r-1.046)-.0035)*gh;ueber(z,vec3(.16,.09,.03),ril*.75);
    float kn=1e3;for(int m=0;m<4;m++){float s=(m<2?1.:-1.);vec2 c=vec2((m%2==0?1.:-1.)*.766,s*.6428)*1.046;kn=min(kn,length(p-c));if(length(p-c)<.06)ueber(z,messing((p-c)*24.)*lm*1.08,kante(length(p-c)-.047));}}
    // Die Nabe
    if(r<.15){ueber(z,messing(e*(r-.105)*34.)*lm,kante(r-.128));ueber(z,messing(e*(r<.092?(r-.080)*50.:0.))*lm*.93,kante(r-.092));ueber(z,messing(p*17.)*lm*1.06,kante(r-.056));}
    o=z;
  }`;
  /*
   * Mantel, Rock und Ärmel. Von den Schultern bis zum Saum ist es ein Kegel aus
   * Stoff: Für jeden Punkt wird gesucht, auf welcher Höhe er liegt. Die Falten
   * kommen aus einem Bild von hängendem Stoff (Wolle, Satin, Fell, Regenhaut),
   * rundherum gelegt; wo eine Falte vorsteht, steht auch der Saum vor. Schatten
   * ist nie einfach dunkler, er hat eine eigene Farbe (uK).
   */
  const VS_STOFF = `#version 300 es
  uniform vec4 uQ;${SICHT}out vec2 p;void main(){vec2 v=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;p=uQ.xy+v*uQ.zw;gl_Position=sicht(p);}`;
  // uO, uU: oben und unten je Mitte und Halbachsen; uD: Drehung, Faltenlage,
  // Wellen am Saum; uB: Stoff, Runden, Glanz, ein Bildpunkt; uW: Ärmel an,
  // Deckkraft, Schwung, Takt
  const FS_STOFF = `#version 300 es
  precision highp float;in vec2 p;out vec4 o;uniform sampler2D b,l;uniform vec2 uG,uL;uniform vec4 uO,uU,uD,uB,uW,uA[2];uniform vec3 uF,uK,uN;
  float stoff(float f,float v,float lod){return textureLod(b,vec2(f,(uB.x+.07+.86*v)*.25),lod).r;}
  vec2 in_(vec2 q){return vec2(uD.x*q.x+uD.y*q.y,-uD.y*q.x+uD.x*q.y);}vec2 aus(vec2 q){return vec2(uD.x*q.x-uD.y*q.y,uD.y*q.x+uD.x*q.y);}
  void main(){
    vec4 z=vec4(0.);float rm=(uU.z+uU.w)*.5,lod=clamp(log2(uB.y*1024./(6.2832*rm)*uB.w),0.,6.),fw=uB.w;
    if(uB.y>0.){
      vec2 q=in_(p-uU.xy)/uU.zw;float ph=atan(q.y,q.x),f=(ph/6.2831853+.5)*uB.y+uD.z,h=stoff(f,.93,min(lod+3.,6.)),wel=1.+uD.w*(h-.56)+uW.z*sin(ph*3.+uW.w);
      float u=1.,v=1.,e=0.,e0=1e3,nah=1e3;bool da=false;vec2 r=uO.zw;
      for(int i=0;i<=9;i++){u=1.-float(i)/9.;float k=u*(.55+.45*u);r=mix(uU.zw*wel,uO.zw,k);q=in_(p-mix(uU.xy,uO.xy,u))/r;e=(length(q)-1.)*min(r.x,r.y);if(e<=0.){da=true;break;}nah=min(nah,e);e0=e;v=u;}
      if(da&&u<1.){u=mix(v,u,e0/max(e0-e,1e-5));float k=u*(.55+.45*u);r=mix(uU.zw*wel,uO.zw,k);q=in_(p-mix(uU.xy,uO.xy,u))/r;}
      float a=da?1.:clamp(1.-nah/fw,0.,1.);
      if(a>0.){if(!da)u=0.;f=(atan(q.y,q.x)/6.2831853+.5)*uB.y+uD.z;float t=mix(.58,stoff(f,.12+.84*(1.-u),lod),.42+.58*sqrt(1.-u));vec2 n=normalize(aus(q/r));float d=dot(n,uL);
        float k=.60+(t-.56)*(uB.x<.5?1.75:1.4)+.22*d-.26*smoothstep(.45,0.,u);vec3 c=mix(uK,uF,smoothstep(.02,1.,k));c+=uF*uB.z*pow(clamp(t*(.75+.3*d),0.,1.),5.);
        c*=1.-.42*smoothstep(.62,1.,u);z=vec4(c*a,a);}
    }
    // Die Ärmel: hinten rund, vorn offen, daraus schaut die Manschette
    if(uW.x>.5)for(int i=0;i<2;i++){
      vec4 A=uA[i];vec2 ba=A.zw-A.xy,pa=p-A.xy;float lg=length(ba);if(lg<.02)continue;vec2 g=ba/lg,qn=vec2(-g.y,g.x);float lx=dot(pa,g),qx=dot(pa,qn),h=clamp(lx/lg,0.,1.),r=mix(.072,.050,h)*uW.x,s=qx/r;
      float d=length(vec2(qx,min(lx,0.)))-r;d=max(d,lx-lg-.010*(1.-s*s));if(uB.y>0.)z.rgb*=1.-.4*smoothstep(.05,0.,max(d,0.));
      float rm2=r*.84,sm=qx/rm2,dm=max(abs(qx)-rm2,lx-lg-.020-.012*(1.-sm*sm));dm=max(dm,-lx);float am=clamp(.5-dm/fw,0.,1.);if(am>0.){vec3 c=uN*(.55+.45*(1.-sm*sm*sm*sm))*(1.-.35*smoothstep(lg+.012,lg,lx));z=vec4(c*am,am)+z*(1.-am);}
      float a=clamp(.5-d/fw,0.,1.);if(a<=0.)continue;
      vec2 n=qn*s;float t=stoff(h*lg*2.3+.31*float(i)+.13,.5+.3*s,lod+1.),k=.72+(t-.56)*.5+.26*dot(n,uL)-.45*s*s*s*s-.10*s*s;vec3 c=mix(uK,uF,smoothstep(.02,1.,k));c+=uF*uB.z*.7*pow(clamp(t*(1.-s*s),0.,1.),5.);
      c*=(1.-.3*(1.-smoothstep(0.,.35,h)))*(1.-.22*smoothstep(lg-.012,lg+.006,lx));z=vec4(c*a,a)+z*(1.-a);}
    vec3 L=texture(l,gl_FragCoord.xy/uG).rgb*2.;L=L*.86+.16;z.rgb*=L;float mx=max(z.r,max(z.g,z.b));if(mx>.8)z.rgb*=(.8+.2*(1.-exp(-(mx-.8)/.4)))/mx;o=z*uW.y;
  }`;
  const FS_RAND = `#version 300 es
  precision mediump float;in vec2 p;out vec4 o;uniform vec2 uG;uniform vec3 uO;void main(){vec2 u=gl_FragCoord.xy/uG;vec2 m=(u-.5)*vec2(1.7,1.5);float v=1.-.34*smoothstep(.55,1.45,dot(m,m)*1.25);float ob=(1.-u.y)*uG.y;v*=1.-.42*(1.-smoothstep(uO.x*.35,uO.x*1.35,ob))*uO.y;o=vec4(vec3(v),1.);}`;

  function programm(vs, fs) {
    const gl = B.gl, p = gl.createProgram();
    for (const [art, q] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(art); gl.shaderSource(s, q); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); gl.deleteShader(s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i += 1) { const a = gl.getActiveUniform(p, i); u[a.name.replace("[0]", "")] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function textur(quelle, { spiegel = false, rundum = false } = {}) {
    const gl = B.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, quelle); const rand = spiegel ? gl.MIRRORED_REPEAT : rundum ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, rand], [gl.TEXTURE_WRAP_T, rand], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.generateMipmap(gl.TEXTURE_2D); return { t, w: quelle.width, h: quelle.height };
  }
  function flaeche(w, h) {
    const gl = B.gl, t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, f, w, h };
  }
  // Der kleine Bogen: Punkt, Scheibe, Flocke, Schuh, Hand, Strich, Tritt, Weiss
  const KL = { punkt: 0, scheibe: 1, flocke: 2, schuh: 3, hand: 4, strich: 5, tritt: 6, voll: 7 };
  function kleinBogen() {
    const c = document.createElement("canvas"); c.width = 512; c.height = 64; const q = c.getContext("2d");
    const rg = (x, r, ...f) => { const g = q.createRadialGradient(x, 32, 0, x, 32, r); f.forEach((k, i) => g.addColorStop(i / (f.length - 1), k)); q.fillStyle = g; q.fillRect(x - 32, 0, 64, 64); };
    rg(32, 30, "rgba(255,255,255,1)", "rgba(255,255,255,.62)", "rgba(255,255,255,.2)", "rgba(255,255,255,0)");
    q.fillStyle = "#fff"; q.beginPath(); q.arc(96, 32, 28, 0, TAU); q.fill();
    rg(160, 28, "rgba(255,255,255,1)", "rgba(255,255,255,.9)", "rgba(255,255,255,.35)", "rgba(255,255,255,0)");
    // Schuh von oben, Spitze oben
    q.fillStyle = "#fff"; q.beginPath(); q.moveTo(224, 3); q.bezierCurveTo(241, 5, 240, 26, 235, 36); q.bezierCurveTo(238, 52, 234, 61, 224, 61); q.bezierCurveTo(214, 61, 210, 52, 213, 36); q.bezierCurveTo(208, 26, 207, 5, 224, 3); q.fill();
    let g = q.createRadialGradient(219, 14, 1, 224, 30, 32); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(0,0,0,.6)"); q.globalCompositeOperation = "source-atop"; q.fillStyle = g; q.fillRect(192, 0, 64, 64); q.globalCompositeOperation = "source-over";
    // Hand: Handrücken, vier Finger, Daumen, nach vorn gestreckt
    q.fillStyle = "#fff"; q.strokeStyle = "#fff"; q.lineCap = "round"; q.lineWidth = 8.4; for (const [x, y] of [[275, 14], [283.5, 7], [292, 7], [300, 13]]) { q.beginPath(); q.moveTo(288 + (x - 288) * 0.8, 38); q.lineTo(x, y); q.stroke(); }
    q.beginPath(); q.ellipse(288, 42, 15, 19, 0, 0, TAU); q.fill(); q.lineWidth = 8; q.beginPath(); q.moveTo(299, 42); q.quadraticCurveTo(309, 36, 310, 27); q.stroke();
    q.globalCompositeOperation = "source-atop"; q.strokeStyle = "rgba(70,50,60,.4)"; q.lineWidth = 1.6; for (const [x, y] of [[279, 9], [287.8, 5], [296.2, 8]]) { q.beginPath(); q.moveTo(288 + (x - 288) * 0.8, 31); q.lineTo(x, y); q.stroke(); }
    g = q.createRadialGradient(286, 32, 6, 288, 34, 32); g.addColorStop(0, "rgba(120,110,120,0)"); g.addColorStop(1, "rgba(90,70,90,.5)"); q.fillStyle = g; q.fillRect(256, 0, 64, 64); q.globalCompositeOperation = "source-over";
    g = q.createLinearGradient(322, 0, 382, 0); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.3, "rgba(255,255,255,1)"); g.addColorStop(0.7, "rgba(255,255,255,1)"); g.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = g; q.fillRect(322, 0, 60, 64);
    // Der Tritt im Schnee: Sohle und Absatz, weich
    q.filter = "blur(2px)"; q.fillStyle = "#fff"; q.beginPath(); q.ellipse(416, 22, 10, 16, 0, 0, TAU); q.fill(); q.beginPath(); q.ellipse(416, 50, 8, 8, 0, 0, TAU); q.fill(); q.filter = "none";
    q.fillRect(450, 0, 60, 64); return textur(c);
  }

  // Ein Stapel Vierecke in Türradien, dazu Bildstelle, Farbe und Licht
  const MAXQ = 1500, puffer = new Float32Array(MAXQ * 40); let zahlQ = 0, jetztT = null;
  function leeren() {
    if (!zahlQ) return; const gl = B.gl; gl.bindTexture(gl.TEXTURE_2D, jetztT); gl.bufferSubData(gl.ARRAY_BUFFER, 0, puffer.subarray(0, zahlQ * 40)); gl.drawElements(gl.TRIANGLES, zahlQ * 6, gl.UNSIGNED_SHORT, 0); zahlQ = 0;
  }
  const nimmT = (t) => { if (t !== jetztT) { leeren(); jetztT = t; } };
  const WEISS = [1, 1, 1];
  // Bild mit Mitte (x, y), halber Breite und Höhe, Drehung w (Bogenmass, im
  // Uhrzeigersinn, 0 zeigt zur Halle); licht: leuchtet selbst, dazu: hellt auf
  let matt = 1;          // wer schon draussen ist, tritt etwas ins Dunkle zurück
  function setz(x, y, hb, hh, w, uv, farbe = WEISS, a = 1, licht = 0, dazu = 0) {
    if (a <= 0.003) return; if (zahlQ >= MAXQ) leeren(); const c = Math.cos(w), s = Math.sin(w), i = zahlQ * 40, r = farbe[0] * matt, g = farbe[1] * matt, b = farbe[2] * matt, P = puffer; let o = i;
    for (let e = 0; e < 4; e += 1) { const lx = e === 0 || e === 3 ? -hb : hb, ly = e < 2 ? -hh : hh; P[o] = x + c * lx - s * ly; P[o + 1] = y + s * lx + c * ly; P[o + 2] = e === 0 || e === 3 ? uv[0] : uv[2]; P[o + 3] = e < 2 ? uv[1] : uv[3]; P[o + 4] = r; P[o + 5] = g; P[o + 6] = b; P[o + 7] = a; P[o + 8] = licht; P[o + 9] = dazu; o += 10; }
    zahlQ += 1;
  }
  const klUV = Object.values(KL).map((i) => [(i * 64 + 1) / 512, 0.02, (i * 64 + 63) / 512, 0.98]);
  function klein(i, x, y, hb, hh, w, farbe, a, licht = 0, dazu = 0) { nimmT(B.klein.t); setz(x, y, hb, hh, w, klUV[i], farbe, a, licht, dazu); }
  function strich(x0, y0, x1, y1, d, farbe, a = 1) { const l = Math.hypot(x1 - x0, y1 - y0); if (l < 1e-4) return; klein(KL.strich, (x0 + x1) / 2, (y0 + y1) / 2, d, l / 2, Math.atan2(x1 - x0, y0 - y1), farbe, a); }
  let teilUV = new Map();
  // Die Teile fürs Ende kommen aus einem zweiten Bogen, der nachgeladen wird.
  function teilVon(name) { let t = teilUV.get(name); if (!t) { const im = name in BOGEN.klein ? "gaeste" : "ende", q = B.tex.get(im); if (!q) return null; const e = (im === "ende" ? BOGEN_ENDE : BOGEN)[q.fein ? "fein" : "klein"][name]; t = { uv: [e[0], e[1], e[0] + e[2], e[1] + e[3]], b: e[4], h: e[5], q }; teilUV.set(name, t); } return t; }
  // Ein Teil aus dem Bogen; f vergrössert, sx/sy strecken
  function teil(name, x, y, w, f = 1, farbe = WEISS, a = 1, licht = 0, sx = 1, sy = 1) { const t = teilVon(name); if (!t) return; nimmT(t.q.t); setz(x, y, t.b / 2 * f * sx, t.h / 2 * f * sy, w, t.uv, farbe, a, licht); }

  // ---------------------------------------------------------------------------
  // Der Ausschnitt: Türradien und Bildpunkte
  // ---------------------------------------------------------------------------
  // Auf jedem Bildschirm sieht man die Gäste gleich früh: bis K.SICHT ab der
  // Türmitte, hoch nach oben und unten, quer nach links und rechts.
  const L = { W: 0, H: 0, R: 100, cx: 0, cy: 0, quer: false, dpr: 1, frei: 0, bx: 2, by: 3 };
  const guete = { stufe: 1, mittel: 1 / 60, zaeh: 0, gut: 0 };
  let karte = null;
  function messen(zwingen = false) {
    if (!canvas || !feld) return;
    const W = Math.max(200, feld.clientWidth), H = Math.max(200, feld.clientHeight), roh = shellApi.geraetDpr?.() || window.devicePixelRatio || 1;
    // Höchstens gut acht Millionen Punkte (ein 4K-Schirm), am Handy knapp drei
    const handy = Math.min(W, H) < 620, dpr = Math.round(Math.max(0.5, Math.min(roh, 2.5, Math.sqrt((handy ? 2.8e6 : 8.3e6) / (W * H))) * guete.stufe) * 100) / 100;
    const frei = Math.min(H * 0.25, shell?.frei?.(canvas) || 0);
    if (!zwingen && W === L.W && H === L.H && dpr === L.dpr && frei === L.frei) return;
    // Hochkant liegt die Tür in der Mitte zwischen den Marken oben und dem unteren
    // Rand: Man sieht nach beiden Seiten gleich weit, ohne dass etwas verdeckt ist.
    const quer = W > H * 1.02, R = quer ? Math.min(H * 0.36, W / 2 / K.SICHT) : Math.min(W * 0.375, (H - frei * 0.75) / 2 / K.SICHT);
    Object.assign(L, { W, H, dpr, frei, quer, R, cx: W / 2, cy: quer ? H * 0.52 : frei + (H - frei) / 2 });
    // So weit reicht das Bild ab der Tür, quer zur Laufrichtung und längs
    L.bx = (quer ? H : W) / 2 / R; L.by = (quer ? W : H) / 2 / R;
    const pw = Math.round(W * dpr), ph = Math.round(H * dpr); if (canvas.width !== pw) canvas.width = pw; if (canvas.height !== ph) canvas.height = ph;
    if (B.gl && !B.weg) { const f = Math.min(1, 540 / Math.max(pw, ph)), w = Math.max(64, Math.round(pw * f)), h = Math.max(64, Math.round(ph * f)); if (!karte || karte.w !== w || karte.h !== h) { if (karte) { B.gl.deleteTexture(karte.t); B.gl.deleteFramebuffer(karte.f); } karte = flaeche(w, h); } }
  }

  // ---------------------------------------------------------------------------
  // Wo jeder steht
  // ---------------------------------------------------------------------------
  // Für jeden Gast gibt es ein Bild dazu (g.b): Ort, Blickrichtung, Schrittmass,
  // Kleider. Ankommende stehen genau dort, wo der Kern sie hat.
  const ortAn = (g, T) => { const [x, y] = kern.vonFern(g, Math.min(T, g.an)); return { x, y, h: g.seite + 1800 + g.bahn * 0.5 }; };
  const polar = (w, r) => ({ x: kern.sinZ(w) * r, y: -kern.cosZ(w) * r });
  // Wer aussteigt, geht rasch zur Seite: zuerst schräg hinaus, am Portier vorbei,
  // dann dem Haus entlang, weg aus den Bahnen der andern.
  function ortRaus(g, T) {
    const s = Math.max(0, (T - g.aus) / HZ), k = Math.min(1, s * HZ / K.RAUS), e = g.ew || 0, z = e < 0 ? -1 : 1, p = polar(g.von, K.INNEN), q = polar(g.ziel + e, 1.1), kurve = polar(g.ziel + z * 421, 1.67), dx = kurve.x - q.x, dy = kurve.y - q.y, l = Math.hypot(dx, dy), h1 = Math.atan2(dx, -dy) / ZG;
    if (k < 1) return { x: lerp(p.x, q.x, k), y: lerp(p.y, q.y, k), h: g.ziel + kern.diff(h1, g.ziel) * k };
    const d = (s - K.RAUS / HZ) * clamp(kern.tempo(g) * 1.9, 1, 1.35); if (d < l) return { x: q.x + dx * d / l, y: q.y + dy * d / l, h: h1 };
    const r = polar(g.ziel + z * 880, d - l); return { x: kurve.x + r.x, y: kurve.y + r.y, h: g.ziel + z * 880 };
  }
  function ortDrin(g, T, th, dir) {
    const s = T - g.seit, k = Math.min(1, s / K.REIN), r = lerp(K.KONTAKT, K.INNEN, k), w = g.w + dir * K.DREH * (T - Math.floor(T)), p = polar(w, r);
    // Drin schaut er in Laufrichtung der Tür, und steht sie, zu seinem Ausgang
    const h = dir ? w + dir * 900 : w + 1800 + clamp(kern.diff(g.ziel, w + 1800), -500, 500);
    return { ...p, h: k < 1 ? g.seite + 1800 + g.bahn * 0.5 : h };
  }
  const ortVon = (S, g, T) => (g.phase === "an" ? ortAn(g, T) : g.phase === "drin" ? ortDrin(g, T, S.th, S.aus ? 0 : S.dir) : ortRaus(g, T));

  // --- Kleider ---------------------------------------------------------------
  const HERR = [["herr1", ["zylinder", "melone", "homburg"]], ["herr2", ["melone", "homburg", "filz"]], ["herr3", ["filz", "homburg", ""]], ["herr4", ["melone", "homburg", ""]], ["herr5", ["homburg", "melone", ""]]];
  const DAME = [["dame1", ["federhut", "federhut", ""]], ["dame2", ["glocke", "glocke", ""]], ["dame3", ["schleifenhut", "schleifenhut", ""]], ["dame4", ["glocke", "blumenhut", ""]], ["dame5", ["blumenhut", "schleifenhut", ""]], ["dame6", ["blumenhut", "federhut", ""]]];
  // Mäntel, die von oben ähnlich aussehen, kommen auch nicht direkt nacheinander.
  const TON = { herr4: "gruen", dame2: "gruen", dame4: "gruen", herr5: "rot", dame5: "rot", page: "rot", dame1: "rosa", dame6: "rosa", herr1: "dunkel", herr3: "dunkel" };
  const ROT = [0.94, 0.94, 0.93], HAUT = [0.93, 0.72, 0.6], DUNKEL = [0.13, 0.1, 0.1];
  function kleide(S, g) {
    // selten: Jede Runde hat ihre eigenen Überraschungen, nie alle zugleich.
    // Gemerkt werden die letzten vier überhaupt und die letzten zwei auf derselben Bahn.
    const war = S.kleidWar ||= [], vorn = (S.kleidVorn ||= {})[g.seite] ||= [], getragen = (x) => war.some((e) => e.includes(x)) || vorn.some((e) => e.includes(x));
    const traegt = (a, b) => { war.push([a, b]); vorn.push([a, b]); if (war.length > 4) war.shift(); if (vorn.length > 2) vorn.shift(); };
    const z = (n) => streu((S.W.saat % 9973) * 0.37 + g.nr * 3.7 + n), selten = (n, k) => streu((S.W.saat % 6007) * 0.73 + n * 5.1) < k, aus = (l, n) => l[Math.floor(z(n) * l.length) % l.length], wechsel = (n, q) => (S[`hut_${n}`] = S[`hut_${n}`] === undefined ? z(3) < q : !S[`hut_${n}`]), k = { hut: "", hand: ROT, schuh: DUNKEL, f: 1 };
    if (g.art === "herr" || g.art === "dame" || g.art === "dackel") {
      const herr = g.art === "herr" || (g.art === "dackel" && z(9) < 0.3); const l = herr ? HERR : DAME;
      // Was die letzten Gäste trugen, trägt der nächste nicht: weder Mantel noch Hut.
      const aehnlich = (x) => getragen(x) || [...war.slice(-1), ...vorn.slice(-1)].some((e) => TON[e[0]] && TON[e[0]] === TON[x]); const ab = Math.floor(z(1) * l.length), reihe = l.map((_, n) => (ab + n) % l.length);
      // Lieber ganz anders, sonst wenigstens nicht unter den letzten vier, im Notfall nur nicht wie der Vordermann
      const i = reihe.find((n) => !aehnlich(l[n][0])) ?? reihe.find((n) => !getragen(l[n][0])) ?? reihe.find((n) => vorn.at(-1)?.[0] !== l[n][0]) ?? reihe[0];
      const e = l[i], huete = e[1].filter((x) => !x || !getragen(x)); k.koerper = e[0]; k.hut = huete.length ? aus(huete, 2) : ""; if (!herr) k.schuh = [0.3, 0.1, 0.12];
      if (g.art === "herr" && g.nr > 20 && !S.clown && selten(1, 0.4) && z(5) < 0.08) { S.clown = true; k.koerper = "clown"; k.hut = ""; k.schuh = [0.85, 0.16, 0.1]; k.latschen = 1.7; k.f = 0.96; }
      // Der Filmstar: Federhut und Blitzlicht
      if (g.art === "dame" && g.nr > 14 && !S.star && selten(2, 0.5) && z(6) < 0.13 && !getragen("dame6") && !getragen("federhut")) { S.star = g.nr; k.koerper = "dame6"; k.hut = "federhut"; k.star = true; }
      traegt(k.koerper, k.hut);
    } else if (g.art === "page") {
      k.koerper = "page"; k.hut = wechsel(`page${g.seite}`, 0.8) ? "pagenkappe" : ""; k.hand = HAUT;
      if (g.nr > 24 && !S.pinguin && selten(3, 0.4) && z(7) < 0.25) { S.pinguin = g.nr; k.koerper = "pinguin"; k.hut = ""; k.tier = true; }
      // Einer hat nicht bezahlt, und der Kellner rennt hinterher.
      else if (S.zech && S.zech.seite === g.seite && g.an - S.zech.an < 150) { k.koerper = "kellner"; k.hut = ""; k.tablett = true; S.zech = null; }
      else if (!g.seite && g.nr > 30 && !S.zeche && selten(4, 0.5) && z(8) < 0.5) { S.zeche = true; S.zech = g; k.koerper = "herr3"; k.hut = ""; k.serviette = true; traegt("herr3", ""); }
    } else if (g.art === "gruppe") { k.koerper = g.nr % 2 ? "reise1" : "reise2"; k.hut = !g.schirm && z(3) < 0.4 ? "suedwester" : ""; k.schirm = Boolean(g.schirm); k.hand = HAUT; }
    else if (g.art === "oma") { k.koerper = "oma"; k.hut = wechsel(`oma${g.seite}`, 0.6) ? "veilchenhut" : ""; k.stock = true; k.hand = HAUT; }
    else if (g.art === "dick") { k.koerper = "dick"; k.hut = wechsel(`dick${g.seite}`, 0.7) ? ["zylinder", "melone", "filz"].find((x) => !getragen(x)) || "zylinder" : ""; traegt("dick", k.hut); }
    else if (g.art === "koffer") { k.koerper = "page"; k.hut = "pagenkappe"; k.koffer = true; k.hand = ROT; }
    else { k.koerper = "braut"; k.schuh = ROT; }
    // Uniformen: Auch da sieht keiner genau aus wie sein Vordermann.
    const v = (S.kleidLetzt ||= {})[g.seite]; if (v && v.koerper === k.koerper && v.hut === k.hut) { if (g.art === "gruppe") k.koerper = k.koerper === "reise1" ? "reise2" : "reise1"; else if (k.koerper === "page") k.hut = k.hut ? "" : "pagenkappe"; }
    S.kleidLetzt[g.seite] = k; return k;
  }
  function neuBild(S, g, o) { const kleid = kleide(S, g); kleid.falte = streu(g.nr * 5.9); return { x: o.x, y: o.y, h: o.h, geh: 0, phase: streu(g.nr * 1.7) * TAU, kleid, nx: o.x, ny: o.y, nh: o.h, hutX: 0, hutY: 0, nass: 0, seit: state.zeit, wackel: 0, zu: 1 }; }
  // Der kürzeste Weg im Winkel, für das Umdrehen
  const naeher = (a, b, k) => a + kern.diff(b, a) * k;

  // Wo der Dackel oder das Ende der Schleppe ist: draussen auf demselben Weg,
  // nur später; drin beim Gast; hinaus wieder hinterher.
  function anhangZiel(S, g, T) {
    const A = ARTEN[g.art], n = A.nach, b = g.b;
    if (g.phase === "an") { const [x, y] = kern.vonFern(g, T - n); return { x, y, h: g.seite + 1800 + g.bahn * 0.5 }; }
    if (g.phase === "drin") {
      const s = T - g.seit; if (g.hinten || s < n + 8) { const l = (n - s) / HZ * kern.tempo(g), u = g.seite + g.bahn * 0.5, p = polar(g.seite + g.bahn, K.KONTAKT); if (l > 0) return { x: p.x + kern.sinZ(u) * l, y: p.y - kern.cosZ(u) * l, h: u + 1800 }; const q = polar(g.seite + g.bahn, Math.max(0.72, K.KONTAKT + l * 1.6)); return { ...q, h: u + 1800 }; }
      const d = S.aus ? 0 : S.dir, p = polar(g.w - (d || 1) * 300, 0.74); return { ...p, h: d ? g.w + d * 900 : b.h };
    }
    return ortRaus(g, T - 22);
  }

  function gestellt(S, dt) {
    const T = S.tick + (S.aus ? 0 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1)), still = state.endet > 0;
    for (const l of [S.gaeste, S.abteil, S.raus]) for (const g of l) {
      if (!g) continue;
      const o = ortVon(S, g, T); if (!g.b) { g.b = neuBild(S, g, o); if (g.art === "dackel" || g.art === "braut") { const z = anhangZiel(S, g, T); Object.assign(g.b, { nx: z.x, ny: z.y, nh: z.h }); } } const b = g.b, vx = b.x, vy = b.y;
      if (still) fallBild(S, g, b, dt);
      else if (g.phase === "an") { b.x = o.x; b.y = o.y; b.h = o.h; }
      else { const k = 1 - Math.exp(-dt * (g.phase === "drin" ? 34 : 26)); b.x = lerp(b.x, o.x, k); b.y = lerp(b.y, o.y, k); b.h = naeher(b.h, o.h, 1 - Math.exp(-dt * 11)); }
      const weg = Math.hypot(b.x - vx, b.y - vy); b.v = dt > 0 ? lerp(b.v || 0, weg / dt, 0.3) : 0; b.geh = lerp(b.geh, clamp(b.v / 0.35, 0, 1), 1 - Math.exp(-dt * 12));
      const alt = Math.floor(b.phase / Math.PI); b.phase += weg * (g.art === "page" ? 15 : g.art === "oma" ? 26 : 19); if (Math.floor(b.phase / Math.PI) !== alt && weg > 0.0004) tritt(g, b, Math.floor(b.phase / Math.PI) % 2 ? 1 : -1);
      if (g.art === "dackel" || g.art === "braut") { if (still) { if (g.art === "dackel") dackelRennt(S, g, b); } else { const z = anhangZiel(S, g, T), k = g.phase === "an" ? 1 : 1 - Math.exp(-dt * 16); b.nx = lerp(b.nx, z.x, k); b.ny = lerp(b.ny, z.y, k); b.nh = naeher(b.nh, z.h, 1 - Math.exp(-dt * 10)); } }
      b.wackel *= Math.exp(-dt * 6); b.zu = lerp(b.zu, g.phase === "an" && Math.hypot(b.x, b.y) > 1.62 || g.phase === "raus" && T - g.aus > 40 ? 1 : 0, 1 - Math.exp(-dt * 9));
    }
  }
  // --- Tritte ----------------------------------------------------------------
  const TRITTE = Array.from({ length: 260 }, () => ({ a: 0 })); let trittNr = 0;
  function tritt(g, b, seite) {
    const w = b.h * ZG, q = 0.05 * seite + 0.09 * (streu(g.nr * 2.3) - 0.5), x = b.x * 0.94 + Math.cos(w) * q, y = b.y * 0.94 + Math.sin(w) * q, r = Math.hypot(x, y), draussen = y > 0 && r > 1.05; if (r < 1.02 && r > 0.2) { if (b.nass > 0) b.nass -= 1; } else {
      if (draussen) b.nass = 9;
      if (draussen || b.nass > 0) { const t = TRITTE[trittNr]; trittNr = (trittNr + 1) % TRITTE.length; Object.assign(t, { x, y, w, a: draussen ? 1 : b.nass / 9, schnee: draussen, teppich: draussen && Math.abs(x) < 0.56, t0: state.zeit }); if (!draussen) b.nass -= 1; }
    }
    if (g.phase !== "drin" && !state.endet && r < 2.7) ton(draussen ? "drehtuer.schnee" : "drehtuer.marmor", { laut: (g.art === "page" ? 0.16 : g.art === "dick" ? 0.26 : 0.13) * (1 - 0.25 * Math.max(0, r - 1)), hoehe: 0.85 + 0.35 * streu(g.nr + 0.5) }, 55);
  }
  function maleTritte() {
    for (const t of TRITTE) { if (!t.a) continue; const s = state.zeit - t.t0, a = t.a * (t.schnee ? 1 - weich((s - 9) / 12) : 1 - weich((s - 1.5) / 5)); if (a <= 0) { t.a = 0; continue; }
      if (t.schnee && !t.teppich) { klein(KL.tritt, t.x + 0.006, t.y + 0.008, 0.045, 0.062, t.w, WEISS, a * 0.5, 0); klein(KL.tritt, t.x, t.y, 0.043, 0.06, t.w, [0.24, 0.31, 0.56], a * 0.6, 0); }
      else if (t.schnee) klein(KL.tritt, t.x, t.y, 0.043, 0.06, t.w, [0.8, 0.84, 0.98], a * 0.15, 0); else klein(KL.tritt, t.x, t.y, 0.043, 0.06, t.w, [0.16, 0.08, 0.09], a * 0.3, 0); }
  }

  // --- Eine Figur, in Schichten ----------------------------------------------
  // Die Kamera hängt über der Tür: Was hoch ist, rückt nach aussen, was am Boden
  // ist, nach innen. So sieht man den Leuten am Rand schräg auf den Mantel.
  const hoch = (h) => 1 + h;
  // Woraus die Mäntel sind: Stoff (0 Wolle, 1 Satin, 2 Fell, 3 Regenhaut), Farbe,
  // halbe Breite und Tiefe des Saums, Glanz, Manschette
  const WOLLE = 0, SATIN = 1, FELL = 2, REGEN = 3, WEISSLICH = [0.95, 0.93, 0.9];
  const TUCH = {
    herr1: [WOLLE, [0.22, 0.215, 0.245], 0.232, 0.178, 0.02, WEISSLICH], herr2: [WOLLE, [0.75, 0.53, 0.36], 0.232, 0.178, 0.02, WEISSLICH], herr3: [WOLLE, [0.17, 0.2, 0.39], 0.232, 0.178, 0.02, WEISSLICH],
    herr4: [WOLLE, [0.17, 0.32, 0.24], 0.232, 0.178, 0.02, WEISSLICH], herr5: [WOLLE, [0.49, 0.22, 0.2], 0.232, 0.178, 0.02, WEISSLICH],
    dame1: [SATIN, [0.74, 0.28, 0.44], 0.25, 0.218, 0.16, [0.3, 0.19, 0.16]], dame2: [SATIN, [0.09, 0.4, 0.27], 0.25, 0.218, 0.16, WEISSLICH], dame3: [WOLLE, [0.86, 0.62, 0.17], 0.25, 0.214, 0.03, [0.13, 0.12, 0.13]],
    dame4: [SATIN, [0.1, 0.4, 0.5], 0.25, 0.218, 0.16, WEISSLICH], dame5: [WOLLE, [0.83, 0.21, 0.17], 0.25, 0.214, 0.03, [0.13, 0.12, 0.13]], dame6: [SATIN, [1, 0.88, 0.83], 0.25, 0.218, 0.12, [0.55, 0.54, 0.53]],
    page: [WOLLE, [0.54, 0.12, 0.21], 0.198, 0.15, 0.03, [0.8, 0.62, 0.25]], oma: [WOLLE, [0.7, 0.55, 0.71], 0.232, 0.205, 0.03, [0.93, 0.88, 0.8]], dick: [FELL, [0.5, 0.34, 0.23], 0.392, 0.366, 0, [0.4, 0.27, 0.18]],
    braut: [SATIN, [1, 0.972, 0.93], 0.315, 0.3, 0.1, [0.95, 0.8, 0.7]], reise1: [REGEN, [0.95, 0.76, 0.16], 0.24, 0.205, 0.28, [0.85, 0.66, 0.1]], reise2: [REGEN, [0.95, 0.76, 0.16], 0.24, 0.205, 0.28, [0.85, 0.66, 0.1]],
    portier: [WOLLE, [0.34, 0.16, 0.48], 0.245, 0.225, 0.04, [0.86, 0.67, 0.28]], kellner: [WOLLE, [0.98, 0.96, 0.93], 0.2, 0.15, 0.03, WEISSLICH], clown: [SATIN, [0.12, 0.52, 0.48], 0.255, 0.225, 0.14, [0.86, 0.24, 0.16]], kind: [WOLLE, [0.8, 0.15, 0.16], 0.165, 0.16, 0.03, WEISSLICH],
  };
  // Die Schattenfarbe: bei hellem Stoff ein rosiges Blau, bei dunklem tief und satt
  const schattig = new Map();
  function schattenVon(f) { let x = schattig.get(f); if (!x) { const k = weich((0.3 * f[0] + 0.55 * f[1] + 0.15 * f[2] - 0.34) / 0.42); x = [f[0] * lerp(0.36, 0.8, k), f[1] * lerp(0.33, 0.7, k), f[2] * lerp(0.45, 0.84, k)]; schattig.set(f, x); } return x; }
  const uAr = new Float32Array(8);
  // Ein Kegel aus Stoff von O (oben) bis U (Saum), dazu Ärmel; alles Türradien
  function stoffMal(O, U, w, tuch, arme, dick, o = {}) {
    const gl = B.gl, { p, u } = B.pStoff, [art, farbe, , , glanz, man] = tuch; let x0 = 9, x1 = -9, y0 = 9, y1 = -9; const mit = (x, y, r) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); };
    if (U) { mit(O[0], O[1], Math.max(O[2], O[3])); mit(U[0], U[1], Math.max(U[2], U[3]) * 1.14); } if (arme) for (let i = 0; i < 8; i += 2) mit(arme[i], arme[i + 1], 0.09 * dick);
    leeren(); gl.useProgram(p); gl.bindVertexArray(B.leer); const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, zy = lerp(-2.4, 0, weich((my - 0.7) / 0.6)), ll = Math.hypot(mx, zy - my) || 1;
    gl.uniform4f(u.uQ, mx, my, (x1 - x0) / 2, (y1 - y0) / 2); gl.uniform2f(u.uL, -mx / ll, (zy - my) / ll); if (U) { gl.uniform4f(u.uO, O[0], O[1], O[2], O[3]); gl.uniform4f(u.uU, U[0], U[1], U[2], U[3]); } else { gl.uniform4f(u.uO, 0, 0, 1, 1); gl.uniform4f(u.uU, 0, 0, 0.25, 0.2); }
    gl.uniform4f(u.uD, Math.cos(w), Math.sin(w), o.falte || 0, o.welle ?? 0.1); gl.uniform4f(u.uB, art, U ? 1 : 0, glanz, 1 / (L.R * L.dpr)); gl.uniform4f(u.uW, arme ? dick : 0, o.a ?? 1, o.schwung || 0, o.takt || 0);
    if (arme) { uAr.set(arme); gl.uniform4fv(u.uA, uAr); } const sf = schattenVon(farbe), m = matt; gl.uniform3f(u.uF, farbe[0] * m, farbe[1] * m, farbe[2] * m); gl.uniform3f(u.uK, sf[0] * m, sf[1] * m, sf[2] * m); gl.uniform3f(u.uN, man[0] * m, man[1] * m, man[2] * m); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.useProgram(B.pBild.p); gl.bindVertexArray(B.vao);
  }
  // Wer sitzt, streckt die Beine von sich: welche, steht hier.
  const SEIDE = [0.84, 0.82, 0.85], BEINE = { herr1: "beine1", herr2: "beine2", herr3: "beine1", herr4: "beine2", herr5: "beine2", dick: "beine1", page: "beineP", portier: "beineP", reise1: "beineR", reise2: "beineR", braut: "beineB", oma: "beineD", kellner: "beine1", clown: "beine2" };
  function figur(x, y, h, k, o = {}) {
    const f = (k.f || 1) * (o.f || 1), geh = o.geh || 0, ph = o.phase || 0, wieg = Math.sin(ph) * geh, w = h * ZG + wieg * 0.055 + (o.dreh || 0), c = Math.cos(w), s = Math.sin(w), sx = o.sx || 1, sy = o.sy || 1, a = o.a ?? 1, sitzt = o.sitzt || 0;
    // Stelle im Bild: seitlich lx, nach hinten ly, in der Höhe z
    const an = (lx, ly, z) => { const m = hoch(z * (1 - 0.6 * sitzt)); return [x * m + (c * lx - s * ly) * f, y * m + (s * lx + c * ly) * f]; };
    const T = teilVon(k.koerper), hb = T.b / 2, hh = T.h / 2, tuch = TUCH[k.koerper] || TUCH.herr1, ub = tuch[2] * (1 + 0.1 * sitzt), uh = tuch[3] * (1 + 0.12 * sitzt);
    if (k.tier) {
      // Der Pinguin watschelt: zwei Füsse, ein Frack
      { const [px, py] = an(0, 0.02, -0.1); klein(KL.punkt, px, py, hb * f * 1.28, hh * f * 1.4, w, [0.03, 0.02, 0.06], 0.62 * a); }
      for (const q of [-1, 1]) { const [px, py] = an(q * 0.05, -0.05 - Math.sin(ph) * q * 0.05 * geh, -0.05); klein(KL.schuh, px, py, 0.032, 0.05, w + q * 0.25, [0.93, 0.5, 0.12], a); }
      const [px, py] = an(0, 0, 0); teil(k.koerper, px, py, w + wieg * 0.16, f, WEISS, a, 0, sx, sy); return;
    }
    // Der Schatten am Boden: eng und dunkel unter dem Saum, weich darum herum
    { const [px, py] = an(0, 0.012, -0.05); klein(KL.punkt, px, py, ub * f * 1.85, uh * f * 2, w, [0.05, 0.025, 0.08], 0.62 * a); klein(KL.flocke, px, py, ub * f * 1.3, uh * f * 1.36, w, [0.05, 0.025, 0.08], 0.6 * a); }
    if (sitzt > 0.02) { const n = BEINE[k.koerper] || "beineD", B_ = teilVon(n); if (B_) { const l = B_.h * f, vor = lerp(0.1, uh * 0.55 + B_.h / 2, sitzt), zappel = (o.zappel || 0) * Math.sin(state.zeit * 23) * 0.09, [px, py] = an(0, -vor, -0.01); klein(KL.punkt, px, py, B_.b * f * 0.62, l * 0.6, w, [0.04, 0.025, 0.08], 0.4 * a * sitzt); teil(n, px, py, w + zappel, f, n === "beineB" ? SEIDE : WEISS, a * weich(sitzt * 3), 0, 1, lerp(0.5, 1, sitzt)); } }
    else for (const q of [-1, 1]) { const vor = Math.sin(ph) * q * geh * (0.096 + 0.02 * (k.latschen || 1)), [px, py] = an(q * 0.056, -vor - 0.02, -0.05); klein(KL.schuh, px, py, 0.031 * (k.latschen || 1), 0.062 * (k.latschen || 1), w + q * 0.1, k.schuh, a); }
    // Mantel oder Rock, und die Ärmel: Sie schwingen im Gang, stossen drin den
    // Flügel an und gehen im Schreck über den Kopf.
    const drueck = o.drueck || 0, kopf = o.haende || 0, platt = o.platt || 0, stuetz = sitzt * (1 - kopf), oben = (q) => Math.max(kopf, q > 0 ? o.gruss || 0 : 0), arme = [], hand = [];
    for (const q of [-1, 1]) {
      let lx = q * hb * 0.86, ly = -Math.sin(ph) * q * 0.085 * geh - 0.03; const st = drueck * (o.seite && o.seite !== q ? 0.55 : 1); lx = lerp(lx, q * hb * 0.45, st); ly = lerp(ly, -hh - 0.05, st); lx = lerp(lx, q * hb * 0.78, platt); ly = lerp(ly, -hh * 0.7 - 0.05, platt); lx = lerp(lx, q * hb * 1.16, stuetz); ly = lerp(ly, 0.13, stuetz);
      const weg = o.ohneHand || oben(q) > 0.5 || q > 0 && (k.schirm || k.tablett), [ax, ay] = an(q * hb * 0.66, 0.012, -0.008), [px, py] = weg ? [ax, ay] : an(lx, ly, -0.02 + 0.03 * platt); arme.push(ax, ay, px, py); if (!weg) { const d = Math.hypot(px - ax, py - ay) || 1; hand.push(px + (px - ax) / d * 0.038 * f, py + (py - ay) / d * 0.038 * f, Math.atan2(px - ax, ay - py)); }
    }
    { const [ox, oy] = an(0, 0, -0.002), [ux, uy] = an(-wieg * 0.012, 0.012 + 0.016 * geh + 0.02 * sitzt, -0.04); stoffMal([ox, oy, hb * 0.95 * f * sx, hh * 0.93 * f * sy], [ux, uy, ub * f * sx, uh * f * sy], w - wieg * 0.05, tuch, arme, f, { falte: (k.falte || 0) + wieg * 0.011, welle: tuch[0] === FELL ? 0.05 : tuch[0] === SATIN ? 0.13 : 0.1, a, schwung: 0.022 * geh + 0.008, takt: ph }); }
    for (let i = 0; i < hand.length; i += 3) klein(KL.hand, hand[i], hand[i + 1], 0.034 * f * (i ? -1 : 1), 0.038 * f, hand[i + 2], k.hand, a);
    { const [px, py] = an(0, 0, 0); teil(k.koerper, px, py, w - wieg * 0.05, f, WEISS, a, 0, sx, sy); }
    if (k.serviette) { const [px, py] = an(0, -0.085, 0.004); klein(KL.voll, px, py, 0.045, 0.028, w + 0.5, WEISS, a); }
    if (o.hieb) { const a = Math.sin((state.zeit - state.endet) * 15) * 0.55 * o.hieb, [bx, by] = an(0.13, -0.2, 0.02), [ax, ay] = an(0.13 + Math.sin(a) * 0.36, -0.2 - Math.cos(a) * 0.36, 0.05); strich(bx, by, ax, ay, 0.016, [0.3, 0.17, 0.09], a); klein(KL.hand, bx, by, 0.03, 0.036, w, HAUT, a); }
    else if (k.stock && sitzt < 0.5) { const [ax, ay] = an(0.2, -0.13 - Math.sin(ph) * 0.05 * geh, -0.05), [bx, by] = an(0.19, -0.05, 0); strich(ax, ay, bx, by, 0.013, [0.3, 0.17, 0.09], a); klein(KL.hand, bx, by, 0.026, 0.032, w, HAUT, a); }
    if (k.hut && !o.ohneHut) { const lauf_ = o.hutX || 0, [px, py] = an(lauf_ + wieg * 0.008, 0.008 + (o.hutY || 0), 0.02); klein(KL.punkt, lerp(px, x, 0.3), lerp(py, y, 0.3), teilVon(k.hut).b * 0.56 * f, teilVon(k.hut).b * 0.56 * f, 0, [0.03, 0.02, 0.05], 0.42 * a); teil(k.hut, px, py, w + (o.hutW || 0), f, WEISS, a); }
    // Die Hände über dem Kopf
    if (oben(1) > 0.5 || oben(-1) > 0.5) { const l = [], hd = []; for (const q of [-1, 1]) { const [ax, ay] = an(q * hb * 0.76, 0.01, 0), [px, py] = oben(q) > 0.5 ? an(q * 0.095, -0.03 + (1 - oben(q)) * 0.2, 0.04) : [ax, ay]; l.push(ax, ay, px, py); if (oben(q) > 0.5) hd.push(px, py, q); } stoffMal(null, null, w, tuch, l, f * 0.96, { a }); for (let i = 0; i < hd.length; i += 3) { const [px, py] = [hd[i], hd[i + 1]]; klein(KL.hand, px, py, 0.034 * f, 0.042 * f, w - hd[i + 2] * 0.7, k.hand, a); } }
    if (k.kamera) { const [px, py] = an(0, -0.19, 0.03); klein(KL.voll, px, py, 0.062, 0.04, w, [0.09, 0.08, 0.09], a); const [qx, qy] = an(0, -0.235, 0.03); klein(KL.voll, qx, qy, 0.026, 0.02, w, [0.2, 0.19, 0.2], a); const [bx, by] = an(0.075, -0.2, 0.05); klein(KL.scheibe, bx, by, 0.034, 0.034, 0, [0.85, 0.87, 0.92], a, 0.3); }
    if (k.tablett && !o.ohneTablett) { const [px, py] = an(0.2, -0.13, 0.045); klein(KL.punkt, px * 0.985, py * 0.985, 0.17, 0.17, 0, [0.03, 0.02, 0.05], 0.4 * a); teil("tablett", px, py, w + wieg * 0.2, 0.85, WEISS, a); }
  }

  // --- Ein Gast mit allem, was zu ihm gehört ---------------------------------
  function maleGast(S, g) {
    const b = g.b; if (!b) return; const k = b.kleid, P = state.endet ? b.pose : null; if (P && g.art === "dick") P.haende = 0; const r = Math.hypot(b.x, b.y); if (r > 4.4) return;
    const o = { geh: b.geh * (state.endet ? state.fluss : 1), phase: b.phase, dreh: b.wackel * Math.sin(state.zeit * 26) * 0.12, ohneHut: hutWeg[g.nr], ohneTablett: hutWeg[`t${g.nr}`], a: 1, f: (k.star ? 1.02 : 1) * (b.f || 1) };
    if (P) { const f = o.f; Object.assign(o, P, { f: f * P.f }); } else if (g.phase === "drin") o.drueck = S.dir ? 1 : 0.25;
    if (g.art === "dackel") maleDackel(b);
    if (g.art === "braut") maleSchleppe(g, b);
    if (k.koffer) {
      // Der Kofferberg fährt voraus, dahinter schiebt der Page.
      const w = b.h * ZG, c = Math.cos(w), s = Math.sin(w), at = (ly, z) => [b.x * hoch(z) - s * ly, b.y * hoch(z) + c * ly], sitzt = P?.sitzt || 0, auf = hutWeg[`k${g.nr}`]; { const [px, py] = at(0.36 + 0.2 * sitzt, 0); figur(px, py, b.h, { ...k, f: 0.94 }, { ...o, drueck: 1 - sitzt }); }
      const [ux, uy] = at(-0.02, -0.09); klein(KL.punkt, ux, uy, 0.6, 0.6, w, [0.03, 0.02, 0.06], 0.7); { const [px, py] = at(-0.02, -0.085); teil("karren", px, py, w + Math.PI / 2, 1, [0.6, 0.6, 0.62], 1, 0, 0.98, 0.78); }
      const r2 = Math.sin(b.phase) * 0.012 * b.geh; if (!auf) { for (const [z, d] of [[-0.05, 0.42], [-0.025, 0.66]]) { const [px, py] = at(-0.03, z); teil("koffer", px, py, w, 1.02, [d, d, d], 1); } const [px, py] = at(-0.03, 0.012); teil("koffer", px, py, w + r2, 1, WEISS, 1); }
      else { const [px, py] = at(-0.06, -0.03), kl = 0.05 * Math.sin(state.zeit * 31) * Math.exp(-(state.zeit - FALL.ab) * 3); teil("kofferauf", px, py, w + 0.22 + kl, 1.12); }
      return;
    }
    figur(b.x, b.y, b.h, k, o);
    if (k.schirm && !hutWeg[`s${g.nr}`]) maleSchirm(b, o);
  }
  function maleSchirm(b, o) {
    // Offen, solange es schneit und Platz hat; vor der Tür geht er zu.
    const w = b.h * ZG, z = lerp(0.24, 0.66, b.zu), px = b.x * 1.05 + Math.cos(w) * 0.12, py = b.y * 1.05 + Math.sin(w) * 0.12; if (b.zu < 0.12) { const s = Math.sin(w), c = Math.cos(w); strich(px + s * 0.2, py - c * 0.2, px - s * 0.16, py + c * 0.16, 0.034, [0.86, 0.66, 0.06], 1); return; }
    klein(KL.punkt, b.x, b.y, 0.36 * z / 0.66, 0.36 * z / 0.66, 0, [0.03, 0.02, 0.05], 0.34); teil("schirm", px, py, w + Math.sin(o.phase) * 0.05 + state.zeit * 0.12, z, WEISS, 0.97);
  }
  const LEINE = [0.66, 0.1, 0.13], SPITZE = [1.2, 1.15, 1.11];
  function maleDackel(b) {
    const w = b.nh * ZG, c = Math.cos(w), s = Math.sin(w), l = b.geh, wed = Math.sin(state.zeit * 17) * 0.1, H = state.endet ? b.fall?.hund : null, vor = [b.nx + s * 0.17, b.ny - c * 0.17], hand = [b.x + Math.cos(b.h * ZG) * 0.17, b.y + Math.sin(b.h * ZG) * 0.17];
    if (H) {
      // Nach dem Knall: die Leine in Schlaufen um den, den es trifft
      const n = 34, ende = Math.atan2(vor[1] - H.my, vor[0] - H.mx), w1 = H.a + kern.diff(ende / ZG, H.a / ZG) * ZG; let ax = hand[0], ay = hand[1]; for (let i = 0; i <= n; i += 1) { const t = i / n, a = lerp(H.a0, w1, t), r = lerp(Math.min(0.27, H.r), Math.hypot(vor[0] - H.mx, vor[1] - H.my), t * t), x = H.mx + Math.cos(a) * r, y = H.my + Math.sin(a) * r; strich(ax, ay, x, y, 0.0165, LEINE, 1); ax = x; ay = y; }
    } else {
      // Die Leine hängt durch, wenn er nahe ist, und ist straff, wenn er bleibt.
      const d = Math.hypot(hand[0] - vor[0], hand[1] - vor[1]), lose = clamp(0.36 - d, 0, 0.3), mx = (hand[0] + vor[0]) / 2 + Math.cos(w) * lose * 0.7, my = (hand[1] + vor[1]) / 2 + Math.sin(w) * lose * 0.7; let ax = hand[0], ay = hand[1]; for (let i = 1; i <= 6; i += 1) { const t = i / 6, x = (1 - t) * (1 - t) * hand[0] + 2 * t * (1 - t) * mx + t * t * vor[0], y = (1 - t) * (1 - t) * hand[1] + 2 * t * (1 - t) * my + t * t * vor[1]; strich(ax, ay, x, y, 0.0165, LEINE, 1); ax = x; ay = y; }
    }
    klein(KL.punkt, b.nx, b.ny, 0.13, 0.34, w, [0.03, 0.02, 0.06], 0.6); teil("dackel", b.nx, b.ny, w + wed * (H ? 1.4 * state.fluss : l), 1.12);
  }
  function maleSchleppe(g, b) {
    const T = teilVon("schleppe"), u = state.endet && FALL ? state.zeit - FALL.ab : -1, h = b.h * ZG;
    if (u >= 0 && g === FALL.wer && FALL.grund === "leine") {
      // Gerissen: Das eine Ende klemmt in der Tür und flattert, am Kleid hängt ein Fetzen.
      const a = Math.atan2(b.ny, b.nx), ux = Math.cos(a), uy = Math.sin(a), fl = Math.exp(-u * 1.25), w = Math.atan2(-ux, uy) + Math.sin(u * 19) * 0.34 * fl, br = 0.92 + 0.3 * Math.sin(u * 25 + 1) * fl, d = T.h * (0.78 + 0.1 * Math.sin(u * 15) * fl), px = ux * 1.02 - Math.sin(w) * d * 0.5, py = uy * 1.02 + Math.cos(w) * d * 0.5; klein(KL.punkt, px, py, 0.32, d * 0.6, w, [0.03, 0.03, 0.09], 0.45); teil("schleppe", px, py, w, 1, SPITZE, 1, 0, br, d / T.h);
      const k = Math.sin(u * 21) * 0.4 * fl; teil("schleppe", b.x - Math.sin(h) * 0.24, b.y + Math.cos(h) * 0.24, h + k, 0.42, SPITZE, 1); return;
    }
    // Vom Rücken der Braut bis dorthin, wo ihr Saum gerade ist. Fällt sie, bauscht er sich.
    const ax = b.x - Math.sin(h) * 0.02, ay = b.y + Math.cos(h) * 0.02, dx = b.nx - ax, dy = b.ny - ay, d = Math.max(0.34, Math.hypot(dx, dy)), bausch = u >= 0 ? Math.sin(u * 14) * 0.3 * Math.exp(-u * 1.8) + 0.2 * weich(u / 0.3) : 0, w = Math.atan2(-dx, dy) + Math.sin(b.phase * 0.5) * 0.03 * b.geh + bausch * 0.3, br = 0.86 + 0.16 * Math.sin(b.phase * 0.35 + 1) * b.geh * 0.5 + bausch;
    const ux = Math.hypot(dx, dy) > 0.05 ? dx / Math.hypot(dx, dy) : -Math.sin(h), uy = Math.hypot(dx, dy) > 0.05 ? dy / Math.hypot(dx, dy) : Math.cos(h); klein(KL.punkt, ax + ux * d * 0.55, ay + uy * d * 0.55, 0.3, d * 0.62, w, [0.03, 0.03, 0.09], 0.4); teil("schleppe", ax + ux * d * 0.5, ay + uy * d * 0.5, w, 1, SPITZE, 1, 0, br, d / T.h);
  }

  // --- Was durch die Luft fliegt ---------------------------------------------
  // z: Höhe, g: wie schnell es fällt, luft: wie sehr die Luft bremst, roll: rollt
  // am Boden, kopf: soll auf diesem Kopf landen
  let hutWeg = {}, FLUG = [];
  const wirf = (name, x, y, vx, vy, vz, o = {}) => FLUG.push({ name, x, y, z: 0.1, vx, vy, vz, w: Math.random() * TAU, vw: (Math.random() < 0.5 ? -1 : 1) * (3 + 6 * Math.random()), f: 1, g: 4.4, luft: 0, ...o });
  function hutAb(g, kraft = 1) {
    const b = g.b, k = b?.kleid; if (!k) return; const h = b.h * ZG, z = Math.random, weit = (0.45 + 0.75 * z()) * kraft, quer = (z() - 0.5) * 1.5;
    const flieg = (name, o) => wirf(name, b.x * 1.03, b.y * 1.03, -Math.sin(h) * weit + Math.cos(h) * quer, Math.cos(h) * weit + Math.sin(h) * quer, 0.9 + 1.2 * kraft * (0.7 + 0.5 * z()), { w: h, ...o });
    if (k.hut && !hutWeg[g.nr]) { hutWeg[g.nr] = true; flieg(k.hut); }
    if (k.schirm && !hutWeg[`s${g.nr}`]) { hutWeg[`s${g.nr}`] = true; flieg("schirm", { f: 0.66, g: 1.9, luft: 0.8, vw: 5 }); }
    if (k.tablett && !hutWeg[`t${g.nr}`]) { hutWeg[`t${g.nr}`] = true; flieg("tablett", { f: 0.85, vw: 13 }); }
  }
  function flugTakt(dt) {
    for (const f of FLUG) {
      if (f.liegt) continue;
      if (f.roll) { const k = Math.exp(-dt * 0.75), c = Math.cos(f.kurve * dt), s = Math.sin(f.kurve * dt), vx = f.vx * k, vy = f.vy * k; f.vx = vx * c - vy * s; f.vy = vx * s + vy * c; f.x += f.vx * dt; f.y += f.vy * dt; f.w += Math.hypot(f.vx, f.vy) * 6.5 * dt; continue; }
      const k = Math.exp(-dt * f.luft); f.vx *= k; f.vy *= k; f.vz -= f.g * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.w += f.vw * dt;
      if (f.kopf && f.vz < 0 && f.z < 0.13) { f.liegt = true; continue; }
      if (f.z <= 0) { f.z = 0; if (f.vz < -0.7 && !f.luft) { f.vz *= -0.32; f.vx *= 0.5; f.vy *= 0.5; f.vw *= 0.45; if (!f.dumpf) { f.dumpf = true; ton("drehtuer.rempler", { laut: 0.2, hoehe: 1.5 }, 60); } } else { f.vz = 0; f.vx *= Math.exp(-dt * 5); f.vy *= Math.exp(-dt * 5); f.vw *= Math.exp(-dt * 4); } }
    }
  }
  // Was am Boden liegt, kommt vor den Leuten, was fliegt, über der Tür.
  function maleFlug(boden) {
    for (const f of FLUG) {
      const T = teilVon(f.name); if (!T || boden !== (f.z <= 0.001 && !f.kopf)) continue; if (f.kopf && f.liegt) { const b = f.kopf.b; f.x = b.x; f.y = b.y; }
      const r = Math.max(T.b, T.h) * 0.6 * f.f, k = 1 + f.z * 0.12, flatter = f.luft ? 0.82 + 0.18 * Math.cos(f.w * 1.7) : 1;
      if (!(f.kopf && f.liegt)) klein(KL.punkt, f.x + 0.02, f.y + 0.03 + f.z * 0.1, r, r, 0, [0.03, 0.02, 0.05], 0.5 / (1 + f.z * 2)); teil(f.name, f.x * k, f.y * k, f.w, f.f * (1 + f.z * 0.5), WEISS, 1, 0, 1, flatter);
    }
  }

  // ---------------------------------------------------------------------------
  // Das Ende: ein Knall, und alle fallen übereinander
  // ---------------------------------------------------------------------------
  // Im Augenblick des Knalls wird geplant, wer wann wohin purzelt (b.fall), danach
  // ist alles eine Folge der Zeit. Gut anderthalb Sekunden später steht die Welt
  // still. Der Kern merkt davon nichts.
  //   sitz    prallt zurück und setzt sich auf den Hosenboden
  //   bauch   stolpert über den Vordermann und strampelt
  //   dreher  dreht sich mit den Händen über dem Kopf einmal um sich selbst
  //   hieb    die Grossmutter bleibt stehen und haut mit dem Stock ans Glas
  //   anstoss wer in der Tür steht, stösst an die Scheibe
  //   schreck bleibt stehen, Hände über dem Kopf
  //   schau   ist schon draussen und dreht sich um
  let FALL = null;
  const huepf = (t) => (t > 0 && t < 1 ? 4 * t * (1 - t) : 0);
  function fallPlanen(S, e) {
    const g = e.g, b = g.b, drin = g.phase === "drin", z = (n) => streu(S.tick * 0.37 + n * 3.1), einheit = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
    FALL = { wer: g, grund: e.grund, reihe: [], ab: state.zeit, katze: z(1) < 0.5 ? -1 : 1 };
    // Der Unglückliche: weg vom Glas, oder dorthin, wo es an ihm zieht
    const [hx, hy] = drin ? einheit(b.nx - b.x, b.ny - b.y) : [-Math.sin(b.h * ZG), Math.cos(b.h * ZG)], weit = g.art === "oma" ? 0.1 : g.art === "koffer" ? 0.14 : drin ? 0.12 : 0.36;
    b.fall = { art: g.art === "oma" ? "hieb" : "sitz", t: g.art === "page" ? 0.24 : drin ? 0.03 : 0.1, x: b.x, y: b.y, zx: b.x, zy: b.y, dx: hx, dy: hy, weit, h: drin ? Math.atan2(-hx, hy) / ZG : b.h, dreh: (z(2) - 0.5) * 0.7, platt: !drin, erster: true };
    // Wer hinter ihm kommt, kann nicht mehr bremsen.
    let vor = drin ? null : { x: b.x + hx * weit, y: b.y + hy * weit, r: g.art === "koffer" ? 0.66 : ARTEN[g.art].r, t: 0.26 }; const da = [...S.gaeste].filter((q) => q !== g && q.b && q.phase === "an" && q.seite === g.seite), nah = (q) => (vor ? Math.hypot(q.b.x - vor.x, q.b.y - vor.y) : Math.hypot(q.b.x, q.b.y)), folge = z(3) < 0.5 ? ["bauch", "sitz", "dreher", "sitz"] : ["sitz", "bauch", "sitz", "dreher"];
    while (da.length && FALL.reihe.length < 4) {
      da.sort((x, y) => nah(x) - nah(y)); const q = da.shift(), c = q.b, r = ARTEN[q.art].r; let n, zx, zy;
      if (vor) { n = einheit(c.x - vor.x, c.y - vor.y); const l = (vor.r + r) * 0.84; zx = vor.x + n[0] * l; zy = vor.y + n[1] * l; } else { const o = polar(q.seite + q.bahn, K.KONTAKT); n = einheit(o.x, o.y); zx = o.x; zy = o.y; }
      // Wer schon ausgestiegen ist und dort steht, bekommt niemanden auf den Kopf.
      for (const o of S.raus) { if (!o.b) continue; const ox = o.b.x + Math.sin(o.b.h * ZG) * 0.16, oy = o.b.y - Math.cos(o.b.h * ZG) * 0.16, d = Math.hypot(zx - ox, zy - oy), l = (ARTEN[o.art].r + r) * 0.86; if (d < l) { const m = d > 0.05 ? [(zx - ox) / d, (zy - oy) / d] : n; zx = ox + m[0] * l; zy = oy + m[1] * l; } }
      const t = Math.max(vor ? vor.t + 0.1 : 0.14, Math.hypot(c.x - zx, c.y - zy) / (q.art === "page" ? 3 : 2.4)); if (t > 1.08) break;
      const art = q.art === "oma" ? "dreher" : q.art === "dick" || q.art === "koffer" ? "sitz" : folge[FALL.reihe.length], w = art === "sitz" ? 0.17 : 0;
      c.fall = { art, t, x: c.x, y: c.y, zx, zy, dx: n[0], dy: n[1], weit: w, h: Math.atan2(-n[0], n[1]) / ZG, h0: c.h, dreh: (z(4 + t) - 0.5) * 0.7 }; FALL.reihe.push(q); vor = { x: zx + n[0] * w, y: zy + n[1] * w, r, t };
    }
    const q = e.grund === "besetzt" ? S.abteil[e.k] : null; if (q?.b) { const n = einheit(q.b.x - b.x, q.b.y - b.y); q.b.fall = { art: "sitz", t: 0.02, x: q.b.x, y: q.b.y, zx: q.b.x, zy: q.b.y, dx: n[0], dy: n[1], weit: 0.1, h: Math.atan2(-n[0], n[1]) / ZG, h0: q.b.h, dreh: 0.2 }; }
    for (const l of [S.gaeste, S.abteil, S.raus]) for (const x of l) if (x?.b && !x.b.fall) x.b.fall = { art: x.phase === "an" ? "schreck" : x.phase === "drin" ? "anstoss" : "schau", t: x.phase === "drin" ? 0.02 : 0.1 + 0.28 * z(x.nr), x: x.b.x, y: x.b.y, h: x.b.h, z: z(x.nr + 0.5) };
  }
  // Ort und Haltung eines Gastes nach dem Knall
  function fallBild(S, g, b, dt) {
    const F = b.fall, u = state.zeit - (FALL?.ab ?? 0); if (!F || !FALL) return; const P = b.pose = { f: 1 }, v = u - F.t, h0 = F.h0 ?? F.h;
    if (v >= 0 && !F.da) { F.da = true; fallStoss(S, g, b, F); }
    if (F.art === "schreck") { const k = 1 - weich(u / 0.45), w = b.h * ZG, l = kern.tempo(g) * k * dt; b.x += Math.sin(w) * l; b.y -= Math.cos(w) * l; P.haende = F.z < 0.7 && g.art !== "dick" ? weich(v / 0.14) : 0; P.f = 1 + 0.07 * huepf(v / 0.24); P.dreh = Math.sin(v * 13) * 0.09 * Math.exp(-Math.max(0, v) * 2.5); return; }
    if (F.art === "schau") { const [zx, zy] = [FALL.wer.b.x - b.x, FALL.wer.b.y - b.y], k = 1 - weich(u / 0.3), w = b.h * ZG, l = 1.1 * k * dt; b.x += Math.sin(w) * l; b.y -= Math.cos(w) * l; if (v > 0) b.h = naeher(b.h, Math.atan2(zx, -zy) / ZG, 1 - Math.exp(-dt * 9)); P.haende = F.z < 0.4 ? weich((v - 0.25) / 0.14) : 0; P.f = 1 + 0.06 * huepf(v / 0.24); return; }
    if (F.art === "anstoss") { const d = S.dir || 1, w = Math.atan2(F.x, -F.y) + d * Math.PI / 2, k = weich(u / 0.06) * (1 - 0.55 * weich((u - 0.35) / 0.3)) * 0.075; b.x = F.x + Math.sin(w) * k; b.y = F.y - Math.cos(w) * k; P.platt = weich(u / 0.05) * (1 - weich((u - 0.3) / 0.25)); P.sy = 1 - 0.2 * P.platt; P.dreh = Math.sin(u * 7) * 0.22 * weich((u - 0.3) / 0.2) * Math.exp(-Math.max(0, u - 0.4) * 1.8); return; }
    // Bis zum Zusammenstoss: der letzte Schritt
    if (v < 0) { if (F.platt) { P.platt = weich(u / 0.05); P.sy = 1 - 0.3 * P.platt; P.sx = 1 + 0.1 * P.platt; b.x = F.x; b.y = F.y; } else { const k = Math.pow(clamp(u / F.t, 0, 1), 1.2); b.x = lerp(F.x, F.zx, k); b.y = lerp(F.y, F.zy, k); b.h = naeher(h0, F.h, weich(k)); P.haende = 0; P.drueck = weich((k - 0.6) / 0.4); } return; }
    // Danach: Jeder Nächste schiebt noch einmal nach.
    const n = F.erster ? 0 : FALL.reihe.indexOf(g) + 1, nach = FALL.reihe[n]?.b.fall, schub = nach && nach.t > F.t ? 0.05 * weich((u - nach.t) / 0.08) : 0; let zur = 0; b.h = naeher(b.h, F.h, 1 - Math.exp(-dt * 14));
    if (F.art === "sitz") {
      zur = F.weit * weich(v / 0.26); P.sitzt = weich((v - 0.08) / 0.18); P.f = 1 + 0.1 * huepf(v / 0.28); P.zappel = P.sitzt * (1 - weich((v - 0.3) / 0.55)); P.dreh = F.dreh * weich(v / 0.3) + Math.sin(v * 9) * 0.07 * Math.exp(-v * 1.4); P.haende = F.erster ? weich((v - 0.72) / 0.2) : 0; P.platt = F.platt ? 1 - weich(v / 0.1) : 0;
      if (v > 0.26 && !F.unten) { F.unten = true; plumps(g, b, F); }
    } else if (F.art === "bauch") { const k = weich(v / 0.2); zur = -0.09 * k; P.sy = 1 + 0.34 * k; P.sx = 1 - 0.05 * k; P.drueck = 1; P.f = 1 + 0.09 * huepf(v / 0.26); P.dreh = F.dreh * 0.6 * k; P.geh = 1 - weich((v - 0.35) / 0.6); b.phase += dt * 24 * P.geh; if (v > 0.2 && !F.unten) { F.unten = true; plumps(g, b, F); } }
    else if (F.art === "dreher") { zur = 0.1 * weich(v / 0.3); P.haende = weich(v / 0.1); P.dreh = (F.dreh < 0 ? -1 : 1) * TAU * weich(v / 0.75) + Math.sin(v * 9) * 0.1 * Math.exp(-v * 2); P.geh = 0.7 * (1 - weich((v - 0.5) / 0.3)); b.phase += dt * 20 * P.geh; }
    else { zur = F.weit * weich(v / 0.18); P.platt = 1 - weich(v / 0.1); P.hieb = weich((v - 0.12) / 0.12) * (1 - weich((v - 1.25) / 0.2)); P.dreh = Math.sin(v * 15) * 0.16 * P.hieb; const m = Math.floor((v * 15 + Math.PI / 2) / TAU); if (P.hieb > 0.5 && m !== F.hiebe) { F.hiebe = m; ton("drehtuer.rempler", { laut: 0.45, hoehe: 1.55 }, 60); ruck(0.3); } }
    b.x = F.zx + F.dx * (zur - schub); b.y = F.zy + F.dy * (zur - schub);
  }
  // Der Stoss: Der Hut fliegt, und was einer trägt, auch.
  function fallStoss(S, g, b, F) {
    hutAb(g, F.art === "schreck" || F.art === "schau" ? 0.55 : F.erster ? 1.15 : 0.9); if (F.art === "schreck" || F.art === "schau" || F.art === "anstoss") return;
    if (!F.erster) { ton("drehtuer.rempler", { laut: 0.5, hoehe: 0.8 + 0.4 * streu(g.nr) }, 60); ruck(0.35); if (g.art === "koffer") kofferPlatzt(S, g); }
  }
  function plumps(g, b, F) {
    const dick = g.art === "dick"; ton("drehtuer.plumps", { laut: dick ? 1 : F.erster ? 0.85 : 0.55, hoehe: dick ? 0.7 : 1 }, 90); ruck(dick ? 1 : F.erster ? 0.6 : 0.35);
    // Draussen stiebt der Schnee, drinnen der Staub.
    const n = dick ? 26 : 13, aussen = b.y > 0.9; for (let i = 0; i < n; i += 1) { const w = Math.random() * TAU, v = 0.35 + 0.8 * Math.random(); neuTeil(aussen ? KL.flocke : KL.punkt, b.x + Math.cos(w) * 0.16, b.y + Math.sin(w) * 0.16, Math.cos(w) * v, Math.sin(w) * v, 0.35 + 0.4 * Math.random(), aussen ? 0.018 + 0.03 * Math.random() : 0.05, aussen ? WEISS : [0.93, 0.85, 0.75], { zug: 4.5, a: aussen ? 0.9 : 0.22, waechst: 0.05, licht: 0.1 }); }
  }
  // Der Koffer springt auf: Wäsche in alle Richtungen, eine Unterhose findet einen
  // Kopf, und die Hutschachtel rollt davon.
  const WAESCHE = ["hemd", "lange", "korsett", "pyjama", "pluder", "socken", "muetze", "rock"];
  function kofferPlatzt(S, g) {
    const b = g.b; if (hutWeg[`k${g.nr}`]) return; hutWeg[`k${g.nr}`] = true; const h = b.h * ZG, z = Math.random; ton("drehtuer.kofferfall", { laut: 0.8 }, 0);
    if (!teilVon("hemd")) { for (let i = 0; i < 7; i += 1) { const w = z() * TAU, v = 0.4 + 0.9 * z(); wirf("koffer", b.x + Math.cos(w) * 0.14, b.y + Math.sin(w) * 0.14, Math.cos(w) * v, Math.sin(w) * v, 1.4 + z(), { f: 0.3 + 0.2 * z() }); } return; }
    const auf = z() * TAU; WAESCHE.forEach((name, i) => { const w = auf + i / WAESCHE.length * TAU + (z() - 0.5) * 0.5, v = 0.75 + 0.85 * z(); wirf(name, b.x + Math.cos(w) * 0.12, b.y + Math.sin(w) * 0.12, Math.cos(w) * v, Math.sin(w) * v, 1.3 + 0.9 * z(), { g: 3.4, luft: 0.7, f: 0.82, vw: (z() - 0.5) * 9 }); });
    // Die Unterhose mit den Herzen trifft den Nächsten, sonst den Portier.
    const o = FALL?.reihe.find((q) => q !== g && Math.hypot(q.b.x - b.x, q.b.y - b.y) < 1.6), ziel = o || { b: { x: PORTIER.x, y: PORTIER.y } }, T = 0.86, F = ziel.b.fall, zx = F ? F.zx + F.dx * F.weit : ziel.b.x, zy = F ? F.zy + F.dy * F.weit : ziel.b.y; if (Math.hypot(zx - b.x, zy - b.y) < 2.2) wirf("herzen", b.x, b.y, (zx - b.x) / T, (zy - b.y) / T, 3.4 * T / 2, { g: 3.4, f: 0.86, vw: 7, z: 0.13, kopf: ziel }); else wirf("herzen", b.x, b.y, 0.9 * (z() - 0.5), 0.9 * (z() - 0.5), 1.9, { g: 3.4, luft: 0.7 });
    for (const q of [-1, 1]) wirf("kofferzu", b.x, b.y, Math.cos(h) * q * (0.7 + 0.5 * z()), Math.sin(h) * q * (0.7 + 0.5 * z()), 1.2 + 0.5 * z(), { f: 0.8, w: h });
    { const q = z() < 0.5 ? -1 : 1; wirf("schachtel", b.x + Math.cos(h) * q * 0.3, b.y + Math.sin(h) * q * 0.3, Math.cos(h) * q * 1.3 - Math.sin(h) * 0.7, Math.sin(h) * q * 1.3 + Math.cos(h) * 0.7, 0, { z: 0, roll: true, kurve: -q * 2.1 }); }
  }
  // Der Dackel rennt im Kreis und wickelt seine Leine um seinen Menschen. Klemmt
  // sie in der Tür, trifft es den Nächsten, der angerannt kommt.
  function dackelRennt(S, g, b) {
    if (!b.fall || !FALL) return; const u = state.zeit - FALL.ab, fort = g === FALL.wer && g.phase === "drin", H = b.fall.hund ||= { x: b.nx, y: b.ny, s: streu(g.nr) < 0.5 ? -1 : 1, um: fort ? [...FALL.reihe].sort((p, q) => Math.hypot(p.b.fall.zx - b.nx, p.b.fall.zy - b.ny) - Math.hypot(q.b.fall.zx - b.nx, q.b.fall.zy - b.ny))[0]?.b : b };
    const m = H.um, k = m ? weich((u - (fort ? Math.max(0.1, m.fall.t - 0.25) : 0)) / (fort ? 0.5 : 0.3)) : 0; if (H.a0 === undefined) { H.a0 = fort ? Math.random() * TAU : Math.atan2(H.y - m.y, H.x - m.x); H.r0 = fort ? 0.16 : Math.max(0.3, Math.hypot(H.x - m.x, H.y - m.y)); if (fort) { H.x -= Math.cos(H.a0) * 0.16; H.y -= Math.sin(H.a0) * 0.16; } }
    H.mx = fort ? lerp(H.x, m?.x ?? 0, k) : m.x; H.my = fort ? lerp(H.y, m?.y ?? 0, k) : m.y; H.r = lerp(H.r0, 0.36, k); H.a = H.a0 + H.s * Math.max(0, u - 0.05) * 8.6;
    b.nx = H.mx + Math.cos(H.a) * H.r; b.ny = H.my + Math.sin(H.a) * H.r; b.nh = (H.a + H.s * Math.PI / 2 + Math.PI / 2) / ZG;
  }

  // ---------------------------------------------------------------------------
  // Flocken und Fetzen
  // ---------------------------------------------------------------------------
  const TEILE = Array.from({ length: 240 }, () => ({ leben: 0 })); let teilNr = 0;
  function neuTeil(art, x, y, vx, vy, leben, r, farbe, o = {}) { if (state.stumm) return null; teilNr = (teilNr + 1) % TEILE.length; const p = TEILE[teilNr]; Object.assign(p, { art, x, y, vx, vy, leben, max: leben, r, farbe, a: o.a ?? 1, licht: o.licht || 0, dazu: o.dazu || 0, zug: o.zug || 0, w: Math.random() * TAU, vw: (Math.random() - 0.5) * (o.dreh ?? 6), flach: o.flach || 0, waechst: o.waechst || 0 }); return p; }
  function teileTakt(dt) { for (const p of TEILE) { if (p.leben <= 0) continue; p.leben -= dt; const k = Math.exp(-dt * p.zug); p.vx *= k; p.vy *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.vw * dt; p.r += p.waechst * dt; } }
  function maleTeile() { for (const p of TEILE) { if (p.leben <= 0) continue; const u = p.leben / p.max, a = p.a * Math.min(1, u * 3) * Math.min(1, (1 - u) * 12 + 0.2); klein(p.art, p.x, p.y, p.r, p.r * (p.flach ? 0.25 + 0.75 * Math.abs(Math.sin(p.w * p.flach)) : 1), p.w, p.farbe, a, p.licht, p.dazu); } }
  // Der Schnee fällt der Kamera entgegen nach unten: Nahe Flocken sind gross und
  // ziehen nach aussen. Über der Halle ist ein Dach, dort schneit es nicht.
  const FLOCKEN = Array.from({ length: 150 }, (_, i) => ({ x: streu(i + 0.3) * 2 - 1, y: streu(i * 1.7 + 4), t: streu(i * 2.3 + 8), p: streu(i * 3.1 + 2) * TAU, s: 0.6 + 0.8 * streu(i * 5.3) }));
  function maleSchnee() {
    const n = Math.round(FLOCKEN.length * (0.6 + 0.4 * weich(state.sek / 90)) * (ruhig() ? 0.5 : 1)), b = L.bx + 0.6, h = L.by + 0.3;
    for (let i = 0; i < n; i += 1) { const f = FLOCKEN[i], u = (f.t + state.schnee * 0.16 * f.s) % 1, z = 1 - u, m = 0.94 + 0.34 * z, x = ((f.x * 0.5 + 0.5 + state.schnee * 0.018 + 0.02 * Math.sin(state.schnee * 1.1 + f.p)) % 1 * 2 - 1) * b * m, y = (0.02 + f.y * h) * m, r = Math.hypot(x, y); if (y < 0.06 && Math.abs(x) > 0.9 || r < 1.08) continue; klein(KL.flocke, x, y, (0.009 + 0.017 * z * f.s), (0.009 + 0.017 * z * f.s), 0, [0.96, 0.97, 1], 0.85 * Math.min(1, u * 8) * Math.min(1, z * 5 + 0.15), 0.35); }
  }

  // ---------------------------------------------------------------------------
  // Der Abend: vom Tee über den Ball bis nach Mitternacht
  // ---------------------------------------------------------------------------
  // str: die Strasse im Himmelslicht, hal: die Halle, warm: was aus ihr
  // hinausfällt. Sekunden seit dem Start; kein Text, nur das Licht.
  const ABEND = [
    { t: 0, str: [0.70, 0.77, 0.98], hal: [1.04, 1.02, 1.0], warm: [1.15, 0.88, 0.34] },
    { t: 38, str: [0.52, 0.60, 0.90], hal: [1.05, 1.0, 0.95], warm: [1.6, 1.2, 0.38] },
    { t: 84, str: [0.39, 0.47, 0.82], hal: [1.05, 0.98, 0.9], warm: [1.95, 1.45, 0.4] },
    { t: 125, str: [0.35, 0.42, 0.80], hal: [1.05, 0.97, 0.88], warm: [2.05, 1.52, 0.42] },
  ];
  const jetztLicht = { str: [0, 0, 0], hal: [0, 0, 0], warm: [0, 0, 0] };
  function abend(sek) { let i = 0; while (i < ABEND.length - 2 && sek > ABEND[i + 1].t) i += 1; const a = ABEND[i], b = ABEND[i + 1], k = weich((sek - a.t) / (b.t - a.t)); for (const n of ["str", "hal", "warm"]) for (let j = 0; j < 3; j += 1) jetztLicht[n][j] = lerp(a[n][j], b[n][j], k); return jetztLicht; }
  // Kurze Lichter: Blitz des Fotografen, Scheinwerfer, Feuerwerk
  const LICHTER = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, k: 0, r: 1, f: [1, 1, 1], ab: 4 }));
  function blitz(i, x, y, k, r, f, ab) { if (state.stumm) return; Object.assign(LICHTER[i], { x, y, k: ruhig() ? k * 0.35 : k, r, f, ab }); }

  // ---------------------------------------------------------------------------
  // Randszenen: selten, am Rand, und nie im Weg
  // ---------------------------------------------------------------------------
  // Der Portier steht auf der Seite, wo oben keine Knöpfe über ihm hängen.
  const PORTIER = { y: 0.57, get x() { return L.quer ? 1.16 : -1.16; }, get h() { return L.quer ? 2560 : 1040; } }, ECKE = { y: 0.58, get x() { return L.quer ? -1.19 : 1.19; } };
  let szene = null;
  function szeneNeu(S) {
    const z = (n) => streu((S.W.saat % 7919) * 0.61 + n * 17.3);
    szene = { z, katze: z(1) < 0.4, kind: z(2) < 0.62, gruss: -9, dach: z(6) < 0.45 ? 45 + 45 * z(3) : 1e9, dachT: -99, taxi: 24 + 30 * z(4), kellner: z(7) < 0.5 ? 46 + 40 * z(5) : 1e9, gast: null, foto: null, mitternacht: false, feuer: 0, stock: 0 };
  }
  // Jemand kommt von der Seite, bleibt an seinem Platz und geht wieder.
  const laeufer = (seite, y, platz, dauer, o) => ({ seite, y, platz, dauer, t0: state.zeit, ph: 0, ...o });
  function laeuferOrt(q) {
    const u = state.zeit - q.t0, fern = L.bx + 0.45, weg = fern - q.platz, geht = weg / 0.62; let x, h = q.blick, geh = 0;
    if (u < geht) { x = fern - u * 0.62; h = q.seite < 0 ? 900 : 2700; geh = 1; } else if (u < geht + q.dauer) { x = q.platz; h = q.blick; } else { x = q.platz + (u - geht - q.dauer) * 0.62; h = q.seite < 0 ? 2700 : 900; geh = 1; if (x > fern) return null; }
    q.h = q.h === undefined ? h : naeher(q.h, h, 0.16); return { x: q.seite * x, y: q.y, h: q.h, geh, da: u >= geht && u < geht + q.dauer, u: u - geht };
  }
  const F_FOTO = { koerper: "herr2", hut: "homburg", hand: HAUT, schuh: DUNKEL, f: 0.9, kamera: true }, F_KELLNER = { koerper: "kellner", hut: "", hand: ROT, schuh: DUNKEL, f: 0.92, tablett: true }, F_PORTIER = { koerper: "portier", hut: "portierkappe", hand: ROT, schuh: DUNKEL, f: 0.92 }, F_KIND = { koerper: "kind", hut: "", hand: [0.95, 0.95, 0.96], schuh: [0.3, 0.16, 0.1], f: 0.82 };
  function szenenTakt(S, dt) {
    const Z = szene, s = state.sek; if (!Z || state.endet) return; const spielt = !state.demo;
    if (spielt && s > Z.dach && Z.dachT < 0) { Z.dachT = state.zeit; for (let i = 0; i < 26; i += 1) { const w = Math.random() * TAU, v = 0.2 + 0.9 * Math.random(); neuTeil(KL.flocke, PORTIER.x, PORTIER.y, Math.cos(w) * v, Math.sin(w) * v, 0.5 + 0.6 * Math.random(), 0.02 + 0.05 * Math.random(), WEISS, { zug: 3, licht: 0.2 }); } ton("drehtuer.schnee", { laut: 1.2, hoehe: 0.6 }, 0); }
    if (spielt && s > Z.taxi) { Z.taxiT = state.zeit; Z.taxi = s + 48 + 40 * Z.z(s); }
    if (Z.taxiT !== undefined) { const u = (state.zeit - Z.taxiT) / 2.6; if (u < 1) blitz(3, lerp(-3.4, 3.4, u), 2.75, 0.85 * Math.sin(u * Math.PI), 0.95, [1, 0.92, 0.72], 9); else Z.taxiT = undefined; }
    if (spielt && s > Z.kellner && !Z.gast) { Z.gast = laeufer(1, -0.55, 1.2, 9, { f: F_KELLNER, blick: 2500 }); Z.kellner = s + 60; }
    if (S.star && !Z.foto && spielt) Z.foto = laeufer(-1, -0.55, 1.2, 7, { f: F_FOTO, blick: 1300, blitze: 0 });
    for (const n of ["gast", "foto"]) { const q = Z[n]; if (!q || q.weg) continue; const o = laeuferOrt(q); q.o = o; if (!o) { q.weg = true; if (n === "gast") Z.gast = null; continue; } if (o.geh) q.ph += dt * 11; }
    if (Z.foto?.o?.da) { const f = Z.foto, g = [...S.gaeste, ...S.abteil, ...S.raus].find((x) => x && x.nr === S.star); if (g?.b && f.blitze < 6 && state.zeit - (f.zuletzt || 0) > 0.5 + 0.5 * streu(f.blitze) && Math.hypot(g.b.x, g.b.y) < 2) { f.blitze += 1; f.zuletzt = state.zeit; blitz(2, f.o.x, f.o.y, 1.5, 1.7, [0.95, 0.97, 1.1], 9); ton("drehtuer.blitz", { laut: 0.45 }, 0); } }
    if (spielt && s > 119 && !Z.mitternacht) { Z.mitternacht = true; Z.feuerBis = s + 13; ton("drehtuer.mitternacht", { laut: 0.6 }, 0); }
    if (Z.mitternacht && s < Z.feuerBis) { if (Math.random() < dt * 1.7) blitz(Math.random() < 0.5 ? 0 : 1, (Math.random() - 0.5) * 3, 1.4 + 1.2 * Math.random(), 0.9, 1.5, [[1, 0.35, 0.3], [0.35, 0.8, 1], [1, 0.8, 0.3], [0.5, 1, 0.5], [1, 0.45, 0.95]][Math.floor(Math.random() * 5)], 2.4); if (Math.random() < dt * 34) neuTeil(KL.voll, (Math.random() - 0.5) * 2.8, -0.9 - 2 * Math.random(), 0.1, 0.12, 2.2, 0.017, [[0.95, 0.3, 0.4], [1, 0.8, 0.3], [0.4, 0.75, 0.95], [1, 1, 1]][Math.floor(Math.random() * 4)], { flach: 1, dreh: 9, a: 0.9 }); }
    // Der Atem in der Kälte, und Flocken, die mit durch die Tür kommen
    if (!ruhig()) for (const g of S.gaeste) if (g.b && g.b.y > 0.9 && Math.random() < dt * 0.55) { const h = g.b.h * ZG; neuTeil(KL.punkt, g.b.x + Math.sin(h) * 0.17, g.b.y - Math.cos(h) * 0.17, Math.sin(h) * 0.2, -Math.cos(h) * 0.2, 1.1, 0.045, WEISS, { a: 0.17, zug: 1.6, waechst: 0.09, licht: 0.3 }); }
    if (S.dir) { state.wirbel += dt; for (let k = 0; k < 3; k += 1) { const w = S.th + 600 + k * 1200, d = Math.abs(kern.diff(w, 1800)), h = Math.abs(kern.diff(w, 0)); if (d < 480 && Math.random() < dt * 9) neuTeil(KL.flocke, kern.sinZ(w) * 0.95, -kern.cosZ(w) * 0.95, kern.sinZ(w + S.dir * 900) * 0.6, -kern.cosZ(w + S.dir * 900) * 0.6, 1.2, 0.012 + 0.012 * Math.random(), WEISS, { zug: 1.2, licht: 0.3 }); if (h < 300 && Math.random() < dt * 14) neuTeil(KL.flocke, kern.sinZ(w) * 0.95, -kern.cosZ(w) * 0.95, kern.sinZ(w + S.dir * 500) * 0.7, -kern.cosZ(w + S.dir * 500) * 0.7, 1.6, 0.01 + 0.012 * Math.random(), WEISS, { zug: 1, licht: 0.3 }); } }
  }
  function maleSzenen(S) {
    const Z = szene, s = state.sek; if (!Z) return; const ent = state.endet ? weich((state.zeit - state.endet - 0.12) / 0.22) : 0;
    // Der Schneemann wächst, solange die Runde dauert.
    if (Z.kind) {
      const m = Math.sign(ECKE.x), x = ECKE.x + 0.05 * m, y = ECKE.y, eins = 0.05 + 0.13 * weich(s / 30), fertig = s > 62; klein(KL.punkt, x, y + 0.01, 0.26, 0.26, 0, [0.03, 0.03, 0.1], 0.5);
      if (fertig) { teil("schneemann", x, y, 0.35 + Math.PI, 0.72); if (s > 96) teil("melone", x * 1.02 - 0.02 * m, y * 1.02 + 0.035, 2.9, 0.82); }
      else { const kugel = (a, b, r) => { klein(KL.scheibe, a, b, r * 1.15, r * 1.15, 0, [0.62, 0.7, 0.95], 1); klein(KL.punkt, a - r * 0.15, b - r * 0.2, r * 1.5, r * 1.5, 0, WEISS, 0.95); }; kugel(x, y, eins); if (s > 34) kugel(x - 0.01, y - 0.02, 0.04 + 0.07 * weich((s - 34) / 24)); }
      // Das Kind steht auf der Wandseite: Dort geht niemand durch.
      const huepft = fertig && s < 74 ? Math.abs(Math.sin(s * 7)) * 0.06 : 0, kx = x + m * (fertig ? 0.02 : 0.05 * Math.sin(s * 0.33)), ky = y - (fertig ? 0.29 : 0.19 + eins * 0.6);
      figur(kx, ky, Math.atan2(x - kx, ky - y) / ZG, F_KIND, { geh: fertig ? 0 : 0.7, phase: s * 6, f: 1 + huepft, drueck: fertig ? 0 : 0.8, haende: ent });
    }
    const wach = state.zeit - Z.gruss, dach = state.zeit - Z.dachT; figur(PORTIER.x, PORTIER.y, PORTIER.h, F_PORTIER, { geh: 0.12, phase: state.zeit * 1.3, gruss: weich(wach / 0.12) * (1 - weich((wach - 0.55) / 0.25)), haende: ent, dreh: dach < 1.2 ? Math.sin(dach * 30) * 0.12 * (1 - dach / 1.2) : ent * Math.sin(state.zeit * 9) * 0.05 });
    if (dach < 26) for (let i = 0; i < 9; i += 1) { const w = i * 2.4, r = i < 4 ? 0.035 : 0.17; klein(KL.flocke, PORTIER.x * 1.03 + Math.cos(w) * r, PORTIER.y * 1.03 + Math.sin(w) * r * 0.8, 0.032 + 0.018 * streu(i), 0.028 + 0.016 * streu(i + 4), w, WEISS, 0.95 * (1 - weich((dach - 12 - i) / 6)), 0.08); }
    for (const q of [Z.gast, Z.foto]) if (q?.o) figur(q.o.x, q.o.y, q.o.h, q.f, { geh: q.o.geh, phase: q.ph, haende: q.f.tablett ? 0 : ent, drueck: q === Z.foto && q.o.da ? 1 : 0 });
  }
  function maleKatze(th) {
    if (!szene?.katze) return; const u = state.endet && FALL ? state.zeit - FALL.ab : -1;
    if (u < 0.05 || !teilVon("renner")) { const a = 0.5 + 0.5 * Math.sin(state.zeit * 1.7); klein(KL.punkt, 0.015, 0.02, 0.2, 0.2, 0, [0.03, 0.02, 0.05], 0.5); teil("katze", 0, 0, th * ZG + 0.7, 0.86 + a * 0.012, WEISS, 1); return; }
    // Aufgeschreckt: ein Satz in die Höhe, dann nichts wie weg vom Lärm
    const b = FALL.wer.b.fall, w = Math.atan2(-b.x, b.y) + FALL.katze * 0.42, t = u - 0.34; if (t < 0) { const k = huepf((u - 0.05) / 0.29); klein(KL.punkt, 0.02, 0.03 + 0.08 * k, 0.24, 0.24, 0, [0.03, 0.02, 0.05], 0.5 - 0.25 * k); teil("schreck", 0, 0, w + Math.sin(u * 60) * 0.05, 0.9 + 0.3 * k); return; }
    const r = 2.9 * t + 0.1, x = Math.sin(w) * r, y = -Math.cos(w) * r, g = Math.sin(t * 27), z = r < 1 ? 1.08 : 1; if (r > 4) return; klein(KL.punkt, x + 0.02, y + 0.05, 0.17, 0.27, w, [0.03, 0.02, 0.05], 0.45); teil("renner", x, y, w + 0.07 * Math.sin(t * 13), 0.95 * z, WEISS, 1, 0, 1 - 0.06 * g, 1 + 0.11 * g);
  }
  // Beim Ball dreht sich in der Halle eine Spiegelkugel.
  function maleBall() { const k = weich((state.sek - 84) / 8); if (k <= 0) return; for (let i = 0; i < 34; i += 1) { const r = 0.5 + 3.1 * streu(i * 2.9), w = streu(i * 1.3) * TAU + state.zeit * 0.16, x = Math.cos(w) * r, y = -2.3 + Math.sin(w) * r; if (y > -1.02 || Math.hypot(x, y) < 1.12) continue; klein(KL.punkt, x, y, 0.055, 0.04, w, [1, 0.88, 0.7], 0.2 * k, 1, 1); } }

  // ---------------------------------------------------------------------------
  // Alles zusammen
  // ---------------------------------------------------------------------------
  const uGa = new Float32Array(48), uB = new Float32Array(16), uBf = new Float32Array(12);
  const thJetzt = (S) => { const u = state.endet ? state.zeit - state.endet : 0; return S.th + (S.aus ? 0 : S.dir * K.DREH * clamp(state.demo ? state.demo.rest : state.rest, 0, 1)) + (state.endet ? Math.sin(u * 42) * Math.exp(-u * 6.5) * (ruhig() ? 9 : 34) : 0); };
  function sichtSetzen(u) { const gl = B.gl, k = state.kick * state.kick * 0.03, kx = Math.sin(state.zeit * 91) * k, ky = Math.cos(state.zeit * 77) * k; gl.uniform4f(u.uS, 2 * L.R / L.W, 2 * L.R / L.H, L.quer ? 1 : 0, 0); gl.uniform2f(u.uM, 2 * L.cx / L.W - 1 + kx, 1 - 2 * L.cy / L.H + ky); }
  function zeichnen() {
    const S = lauf(), gl = B.gl; if (!S || !gl || B.weg || !bereit || !karte) return; const th = thJetzt(S), li = abend(state.sek), pw = canvas.width, ph = canvas.height;
    // 1. Die Lichtkarte
    gl.disable(gl.BLEND); gl.bindVertexArray(B.leer); gl.bindFramebuffer(gl.FRAMEBUFFER, karte.f); gl.viewport(0, 0, karte.w, karte.h);
    { const { p, u } = B.pLicht; gl.useProgram(p); sichtSetzen(u); let n = 0; for (const l of [S.abteil, S.gaeste, S.raus]) for (const g of l) { if (!g?.b || n >= 16) continue; const r = Math.hypot(g.b.x, g.b.y); if (r > 3) continue; uGa.set([g.b.x, g.b.y, ARTEN[g.art].r * 0.74], n * 3); n += 1; }
      gl.uniform1f(u.uTh, th * ZG); gl.uniform1i(u.uN, n); gl.uniform3fv(u.uGa, uGa); gl.uniform3fv(u.uStr, li.str); gl.uniform3fv(u.uHal, li.hal); const fl = ruhig() ? 1 : 1 + 0.014 * Math.sin(state.zeit * 7.3) + 0.01 * Math.sin(state.zeit * 11.9); gl.uniform3f(u.uWarm, li.warm[0] * fl, li.warm[1] * fl, li.warm[2] * fl);
      gl.uniform3fv(u.uL, [-0.62, -2.5, 0.2, 0.66, -2.2, 0.17]); LICHTER.forEach((l, i) => { uB.set([l.x, l.y, l.k, l.r], i * 4); uBf.set(l.f, i * 3); }); gl.uniform4fv(u.uB, uB); gl.uniform3fv(u.uBf, uBf); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    // 2. Der Boden in diesem Licht
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, pw, ph); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, karte.t); gl.activeTexture(gl.TEXTURE0);
    { const { p, u } = B.pGrund, q = B.tex.get("grund"); gl.useProgram(p); sichtSetzen(u); gl.bindTexture(gl.TEXTURE_2D, q.t); gl.uniform2f(u.uG, pw, ph); gl.uniform2fv(u.uH, GRUND[q.fein ? "fein" : "klein"]); gl.uniform1f(u.uZ, state.zeit); gl.uniform1f(u.uGl, ruhig() ? 0 : 1.1); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    // 3. Spuren, Leute
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    { const { p, u } = B.pStoff; gl.useProgram(p); sichtSetzen(u); gl.uniform2f(u.uG, pw, ph); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, B.tex.get("stoff").t); gl.activeTexture(gl.TEXTURE0); }
    const bilder = () => { const { p, u } = B.pBild; gl.useProgram(p); gl.bindVertexArray(B.vao); gl.bindBuffer(gl.ARRAY_BUFFER, B.vb); sichtSetzen(u); gl.uniform2f(u.uG, pw, ph); jetztT = null; zahlQ = 0; };
    bilder(); maleBall(); maleTritte(); maleFlug(true); maleSzenen(S); for (const g of S.raus) { if (!g.b) continue; const k = weich((state.zeit - (g.b.rausSeit ??= state.zeit)) / 0.45); matt = 1 - 0.3 * k; g.b.f = 1 - 0.06 * k; maleGast(S, g); } matt = 1; const nah = (a, b) => (b.b ? Math.hypot(b.b.x, b.b.y) : 9) - (a.b ? Math.hypot(a.b.x, a.b.y) : 9), oben = state.endet && FALL ? [FALL.wer, ...FALL.reihe] : [];
    // Wer am Ende übereinander fällt, liegt auch im Bild übereinander.
    for (const l of [[...S.gaeste].sort(nah), S.abteil]) for (const g of l) if (g && !oben.includes(g)) maleGast(S, g); for (const g of oben) maleGast(S, g); leeren();
    // 4. Die Tür darüber
    { const { p, u } = B.pTuer; gl.useProgram(p); gl.bindVertexArray(B.leer); sichtSetzen(u); gl.uniform2f(u.uG, pw, ph); gl.uniform1f(u.uTh, th * ZG); gl.uniform1f(u.uA, 1.25 / (L.R * L.dpr)); { const u_ = state.endet && FALL && !ruhig() ? state.zeit - FALL.ab : 9; gl.uniform1f(u.uX, Math.sin(u_ * 88) * Math.exp(-u_ * 5) * 0.075); } gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    bilder(); maleKatze(th); maleFlug(false); maleTeile(); maleSchnee(); leeren();
    // 5. Der Rand wird dunkler, oben ruhiger für die Knöpfe
    { const { p, u } = B.pRand; gl.useProgram(p); gl.bindVertexArray(B.leer); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); sichtSetzen(u); gl.uniform2f(u.uG, pw, ph); gl.uniform3f(u.uO, Math.max(1, L.frei * L.dpr), L.frei > 0 ? 1 : 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  }

  // ---------------------------------------------------------------------------
  // Ohne WebGL2: dieselbe Szene mit der gewöhnlichen Leinwand, schlichter
  // ---------------------------------------------------------------------------
  function zeichnenZwei() {
    const S = lauf(), q = B.zwei; if (!S || !bereit) return; const d = L.dpr, G = B.tex.get("grund"), F = B.tex.get("gaeste"), H = GRUND[G?.fein ? "fein" : "klein"], th = thJetzt(S);
    q.setTransform(1, 0, 0, 1, 0, 0); q.fillStyle = "#2a2233"; q.fillRect(0, 0, canvas.width, canvas.height); q.setTransform(d * L.R, 0, 0, d * L.R, d * L.cx, d * L.cy); if (L.quer) q.rotate(Math.PI / 2);
    // Wo der Boden zu Ende ist, geht er gespiegelt weiter, wie im grossen Bild.
    if (G) { q.save(); q.rotate(-Math.PI / 2); for (const m of [-1, 1, 0]) { q.save(); if (m) { q.translate(m * H[0] * 2, 0); q.scale(-1, 1); } q.drawImage(G.bild, -H[0], -H[1], H[0] * 2, H[1] * 2); q.restore(); } q.restore(); }
    const T = F && BOGEN[F.fein ? "fein" : "klein"], male = (name, x, y, w, f = 1, sx = 1, sy = 1) => { const e = T?.[name]; if (!e) return; q.save(); q.translate(x, y); q.rotate(w); q.drawImage(F.bild, e[0] * F.w, e[1] * F.h, e[2] * F.w, e[3] * F.h, -e[4] / 2 * f * sx, -e[5] / 2 * f * sy, e[4] * f * sx, e[5] * f * sy); q.restore(); };
    male("portier", PORTIER.x, PORTIER.y, PORTIER.h * ZG, 0.92); male("portierkappe", PORTIER.x * 1.03, PORTIER.y * 1.03, PORTIER.h * ZG, 0.92);
    for (const g of [...S.raus, ...S.gaeste, ...S.abteil]) { if (!g?.b) continue; const b = g.b, k = b.kleid, w = b.h * ZG; if (g.art === "dackel") { q.strokeStyle = "#a02030"; q.lineWidth = 0.018; q.beginPath(); q.moveTo(b.x, b.y); q.lineTo(b.nx, b.ny); q.stroke(); male("dackel", b.nx, b.ny, b.nh * ZG, 1.12); } if (g.art === "braut") { const l = Math.max(0.34, Math.hypot(b.nx - b.x, b.ny - b.y)), a = Math.atan2(b.x - b.nx, b.ny - b.y); male("schleppe", (b.x + b.nx) / 2, (b.y + b.ny) / 2, a, 1, 0.9, l / T.schleppe[5]); } male(k.koerper, b.x, b.y, w, k.f); if (k.hut && !hutWeg[g.nr]) male(k.hut, b.x * 1.03, b.y * 1.03, w); if (k.koffer) male("koffer", b.x, b.y, w); if (k.schirm) male("schirm", b.x, b.y, w, lerp(0.24, 0.66, b.zu)); }
    q.lineCap = "butt"; for (let k = 0; k < 3; k += 1) { const w = (th + k * 1200) * ZG, x = Math.sin(w), y = -Math.cos(w); q.strokeStyle = "#b98a3a"; q.lineWidth = 0.055; q.beginPath(); q.moveTo(0, 0); q.lineTo(x * 0.99, y * 0.99); q.stroke(); q.strokeStyle = "#1c332e"; q.lineWidth = 0.022; q.beginPath(); q.moveTo(x * 0.13, y * 0.13); q.lineTo(x * 0.95, y * 0.95); q.stroke(); }
    q.strokeStyle = "#b98a3a"; q.lineWidth = 0.04; q.beginPath(); q.arc(0, 0, 1.05, 0, TAU); q.stroke(); q.lineWidth = 0.07; for (const m of [0, Math.PI]) { q.beginPath(); q.arc(0, 0, 1.03, m - 0.698, m + 0.698); q.stroke(); } q.fillStyle = "#d6a850"; q.beginPath(); q.arc(0, 0, 0.12, 0, TAU); q.fill();
    if (szene?.katze) male("katze", 0, 0, th * ZG + 0.7, 0.86); for (const f of FLUG) male(f.name, f.x, f.y, f.w, 1 + f.z * 0.5);
  }

  // ---------------------------------------------------------------------------
  // Was im Lauf geschieht, bekommt Bild, Klang und Wucht
  // ---------------------------------------------------------------------------
  const halt = (s) => { if (!ruhig() && !state.stumm && !state.demo) state.halt = Math.max(state.halt, s); };
  const ruck = (n) => { if (!ruhig() && !state.stumm) state.kick = Math.max(state.kick, n); };
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };
  function ereignisse(S) {
    if (!S.ereignis.length) return; const l = S.ereignis.splice(0);
    for (const e of l) {
      if (e.art === "aus") { schluss(S, e); continue; } if (state.stumm) continue; const g = e.g;
      if (e.art === "rein") { if (g.b) g.b.wackel = 0.35; if (g.art === "koffer") ton("drehtuer.koffer", { laut: 0.55 }, 0); else if (g.art === "dackel") ton("drehtuer.dackel", { laut: 0.42 }, 900); }
      else if (e.art === "raus") {
        // Wer hineinwill, den meldet die Glocke am Empfang – aber nicht jeden; wer
        // hinausgeht, den grüsst der Portier.
        ton("drehtuer.gast", { laut: 0.4, hoehe: g.ziel ? 0.88 : 1.05 }, 30);
        if (g.ziel) { if (szene) szene.gruss = state.zeit; } else ton("drehtuer.glocke", { laut: 0.24 }, 2600);
      }
    }
  }
  // Einer läuft hinein: Nase platt, Hut in der Luft, die Nächsten laufen auf,
  // der Portier schlägt die Hände über dem Kopf zusammen – dann steht die Welt.
  function schluss(S, e) {
    if (state.demo || state.endet) return; state.endet = state.zeit || 1e-3; state.echt = 0; state.dauer = S.tick / HZ; state.grund = e.grund; state.finger = null; if (state.stumm) return;
    if (e.grund !== "zeit") {
      const g = e.g; g.b ||= neuBild(S, g, ortVon(S, g, S.tick)); const b = g.b; ruck(1.15); halt(0.07); zittern([35, 30, 70]);
      { const o = ortVon(S, g, S.tick), h = o.h * ZG; if (e.grund !== "leine") { b.x = o.x + Math.sin(h) * 0.03; b.y = o.y - Math.cos(h) * 0.03; b.h = o.h; } b.wackel = 0; fallPlanen(S, e);
        for (let i = 0; i < 12; i += 1) neuTeil(KL.flocke, b.x + Math.sin(h) * 0.15, b.y - Math.cos(h) * 0.15, (Math.random() - 0.5) * 1.5 - Math.sin(h) * 0.6, (Math.random() - 0.5) * 1.5 + Math.cos(h) * 0.6, 0.5, 0.014 + 0.018 * Math.random(), [1, 0.97, 0.92], { zug: 3, licht: 0.4 });
        if (g.art === "koffer") kofferPlatzt(S, g);
        // Reisst die Schleppe, stieben Spitzen; der Clown verliert sein Konfetti.
        if (e.grund === "leine" && g.art === "braut") for (let i = 0; i < 18; i += 1) neuTeil(KL.voll, lerp(b.x, b.nx, 0.5), lerp(b.y, b.ny, 0.5), (Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 2.2, 0.9 + 0.7 * Math.random(), 0.018 + 0.02 * Math.random(), [1, 0.98, 0.95], { zug: 2.4, flach: 1, dreh: 10 });
        if (b.kleid.koerper === "clown") for (let i = 0; i < 60; i += 1) neuTeil(KL.voll, b.x, b.y, (Math.random() - 0.5) * 3.4, (Math.random() - 0.5) * 3.4, 0.9 + 0.7 * Math.random(), 0.02, [[0.95, 0.3, 0.4], [1, 0.8, 0.3], [0.4, 0.75, 0.95], [0.4, 0.85, 0.5]][i % 4], { zug: 2.2, flach: 1, dreh: 11 });
      }
      if (szene?.katze) ton("drehtuer.katze", { laut: 0.5 }, 0);
      if (e.grund === "besetzt") ton("drehtuer.rempler", { laut: 0.8 }, 0); else if (e.grund === "leine") ton(g.art === "braut" ? "drehtuer.schleppe" : "drehtuer.dackel", { laut: 0.75 }, 0); else ton("drehtuer.glas", { laut: 0.95 }, 0);
      if (g.art === "dackel" && e.grund !== "leine") ton("drehtuer.dackel", { laut: 0.5 }, 0);
      window.setTimeout(() => { if (state.endet && !state.stumm && state.phase === "spiel") ton("drehtuer.ooh", { laut: 0.55 }, 0); }, 260);
    }
    if (state.phase === "zuschauen") return;
    clearStep(); stepTimer = window.setTimeout(finish, e.grund === "zeit" ? 60 : ENDE_MS);
  }

  // --- Kulissen ---------------------------------------------------------------
  // Das Orchester spielt in der Halle. Zu hören ist es durch die Tür: Je offener
  // ein Abteil zur Halle steht, desto heller klingt es.
  let kl = null;
  function kulissenAn() { kulissenAus(); const k = klang(); if (!k?.kulisse) return; kl = { musik: k.kulisse("drehtuer.musik", { laut: 0.4 }), halle: k.kulisse("drehtuer.halle", { laut: 0.2 }), strasse: k.kulisse("drehtuer.strasse", { laut: 0.3 }), dreh: k.kulisse("drehtuer.drehen", { laut: 0 }) }; }
  function kulissenAus() { if (kl) for (const k of Object.values(kl)) k?.stop?.(); kl = null; }
  function kulissenTakt(S) {
    if (!kl) return; const offen = clamp(kern.luft(S.th, 0) / 600, 0, 1), still = state.endet ? Math.max(0.12, state.fluss) : 1;
    const auf = state.endet ? 0.1 * still : 0.2 + 0.7 * offen * offen; kl.musik?.setze?.(auf); kl.halle?.setze?.(auf);
    kl.musik?.laut?.((0.55 + 0.15 * weich((state.sek - 80) / 10)) * still); kl.halle?.laut?.((0.2 + 0.16 * offen) * still); kl.strasse?.laut?.(0.36 * still);
    kl.dreh?.laut?.(S.dir && !state.endet ? 0.42 : 0);
  }

  // ---------------------------------------------------------------------------
  // Handlungen und ihre Aufzeichnung
  // ---------------------------------------------------------------------------
  /*
   * Aufgezeichnet wird, was die Tür tut. Ein Zug ist
   *   a   der Schritt, in dem er wirkt
   *   b   was: 0 Start, 1 Schluss, 2 links, 3 rechts, 4 steht; im Multiplayer
   *       dazu, 8-fach, wie viele Schritte vorher der vorige Zug war – dort
   *       werden Züge, die innert 40 ms kommen, zu einem
   *   c   die laufende Nummer (unter 4096), im Multiplayer dazu, 4096-fach,
   *       der vorige Zug
   */
  let liveMs = -9;
  function meldeZug(art) {
    if (state.phase !== "spiel" || state.stumm) return;
    const T = state.S.tick, nr = Math.min(4095, state.zugNr), vor = state.zugVor; state.zugNr += 1; state.zugVor = { tick: T, art };
    aufnahme?.zug(state.S.punkte, { a: T, b: art, c: nr });
    const live = window.LernappLiveSpiel; if (!shell?.live || !live?.zug || !live.gestartet?.()) return;
    const ort = { a: T, b: art + 8 * (vor ? Math.min(65535, T - vor.tick) : 0), c: nr + 4096 * (vor ? vor.art : 0) }, ms = performance.now(), punkte = state.S.punkte; if (ms - liveMs < 2) window.setTimeout(() => live.zug(punkte, ort), 3); else { liveMs = ms; live.zug(punkte, ort); }
  }
  function nachTat(S) { ereignisse(S); if (S.punkte !== state.punkte && !state.demo) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); gegner?.takt(state.punkte); } }
  function handle(art) {
    if (state.phase !== "spiel" || state.endet || state.autopilot || !state.S) return false;
    const ok = kern.tu(state.S, art); if (ok) meldeZug(art); nachTat(state.S); return ok;
  }

  // ---------------------------------------------------------------------------
  // Halten: linke Hälfte linksherum, rechte Hälfte rechtsherum
  // ---------------------------------------------------------------------------
  // Mehrere Finger und Tasten zugleich: Es gilt, was zuletzt dazukam. Wer den
  // Finger über die Mitte zieht, dreht um.
  const gehalten = [];
  function druck(id, art) { const i = gehalten.findIndex((h) => h.id === id); if (i >= 0) { if (gehalten[i].art === art) return; gehalten.splice(i, 1); } gehalten.push({ id, art }); wirken(); }
  function los(id) { const i = gehalten.findIndex((h) => h.id === id); if (i >= 0) { gehalten.splice(i, 1); wirken(); } }
  function loslassen() { if (gehalten.length) { gehalten.length = 0; wirken(); } }
  function wirken() { handle(gehalten.length ? gehalten[gehalten.length - 1].art : TU.STEHT); }
  const seiteIm = (event, alt = 0) => { const r = (feld || host).getBoundingClientRect(), x = event.clientX - r.left - r.width / 2; if (alt && Math.abs(x) < 12) return alt; return x < 0 ? TU.LINKS : TU.RECHTS; };
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return; if (event.button > 0 || !canvas) return;
    if (state.phase === "bereit") { if (shell.live || !bereit) return; losGehts(); } if (state.phase !== "spiel" || state.endet) return;
    try { host.setPointerCapture?.(event.pointerId); } catch {}
    druck(event.pointerId, seiteIm(event));
  });
  window.addEventListener("pointermove", (event) => { const h = gehalten.find((x) => x.id === event.pointerId); if (h) druck(event.pointerId, seiteIm(event, h.art)); });
  window.addEventListener("pointerup", (event) => los(event.pointerId));
  window.addEventListener("pointercancel", (event) => los(event.pointerId));
  window.addEventListener("blur", loslassen);
  document.addEventListener("visibilitychange", () => { if (document.hidden) loslassen(); });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const TASTE = { ArrowLeft: TU.LINKS, KeyA: TU.LINKS, ArrowRight: TU.RECHTS, KeyD: TU.RECHTS };
  document.addEventListener("keydown", (event) => {
    if (event.repeat && TASTE[event.code]) { event.preventDefault(); return; } if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return; const tag = document.activeElement?.tagName, art = TASTE[event.code]; if (tag === "INPUT" || tag === "TEXTAREA") return; if (!art && (tag === "BUTTON" || tag === "A" || event.code !== "Space" && event.code !== "Enter")) return;
    if (state.phase === "bereit" && !shell.live && bereit) { event.preventDefault(); losGehts(); } if (art && state.phase === "spiel") { event.preventDefault(); druck(event.code, art); }
  });
  document.addEventListener("keyup", (event) => { if (TASTE[event.code]) los(event.code); });

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function schritte(S, P) { if (P) for (const e of kern.pilot(S, P)) { if (kern.tu(S, e.art) && !state.demo) meldeZug(e.art); nachTat(S); } kern.schritt(S); if (S.ereignis.length || S.punkte !== state.punkte) nachTat(S); }
  function spielTakt(dt) {
    const S = state.S; state.rest = Math.min(state.rest + dt * HZ, 8);
    while (state.rest >= 1 && !S.aus) { state.rest -= 1; schritte(S, state.autopilot); }
    if (S.aus) state.rest = 0;
  }
  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon. Zu sehen ist der dichte Betrieb kurz vor Mitternacht.
  // Den Piloten so weit vorauszurechnen dauert zu lange. Darum stehen hier seine Züge ([Schritt, Zug]) bis
  // dahin, still nachgespielt; ab dann dreht er wieder selbst. Ändert sich der Kern, müssen sie neu her.
  const DEMO = [
    { saat: 10, zuege: [[194, 2], [378, 3], [394, 4], [410, 3], [614, 2], [730, 3], [938, 2], [1078, 3], [1218, 4], [1330, 3], [1454, 4], [1522, 2], [1622, 4], [1654, 3], [1690, 2], [1987, 4], [2018, 2], [2170, 4], [2238, 3], [2306, 4], [2342, 3], [2510, 2], [2738, 3], [2810, 4], [2847, 2], [2854, 3], [2918, 4], [2942, 3], [3018, 2], [3033, 3], [3074, 4], [3110, 3], [3491, 2], [3554, 3], [3606, 4], [3626, 2], [3674, 4], [3730, 2], [3794, 4], [3882, 3], [4035, 4], [4134, 3], [4147, 2], [4490, 3], [4613, 4], [4657, 3], [4786, 2], [4850, 3], [4854, 4], [4874, 2], [4954, 4], [4958, 2], [4975, 3], [5074, 4], [5078, 2], [5170, 4], [5186, 2], [5338, 4], [5383, 2], [5470, 3], [5474, 2], [5526, 4], [5650, 2], [5674, 4], [5678, 3], [5806, 4], [5862, 2], [5927, 4], [5930, 3]] },
    { saat: 11, zuege: [[194, 2], [378, 3], [450, 4], [578, 3], [638, 2], [834, 3], [1038, 2], [1158, 3], [1214, 4], [1310, 3], [1450, 2], [1466, 4], [1530, 2], [1642, 3], [1970, 4], [2006, 3], [2063, 4], [2082, 2], [2439, 4], [2450, 3], [2662, 4], [2762, 2], [2887, 3], [2946, 2], [3103, 3], [3354, 2], [3470, 3], [3782, 2], [3885, 3], [3970, 4], [4026, 3], [4155, 4], [4162, 2], [4178, 3], [4286, 4], [4354, 3], [4382, 4], [4406, 3], [4465, 4], [4474, 2], [4670, 4], [4746, 2], [4790, 4], [4806, 3], [4838, 4], [4862, 3], [4950, 4], [4978, 2], [5150, 3], [5214, 4], [5234, 3], [5278, 4], [5306, 3], [5358, 2], [5370, 3], [5442, 4], [5567, 3], [5615, 4], [5626, 2], [5634, 4], [5638, 3], [5762, 4], [5858, 3], [5926, 4], [5934, 3]] },
    { saat: 13, zuege: [[194, 2], [378, 3], [502, 4], [606, 2], [722, 3], [847, 2], [1035, 3], [1309, 2], [1486, 3], [2030, 4], [2118, 2], [2202, 4], [2262, 2], [2475, 3], [2662, 4], [2686, 3], [2835, 2], [2982, 3], [3026, 2], [3350, 3], [3426, 2], [3542, 4], [3578, 2], [3773, 4], [3782, 3], [4286, 4], [4342, 2], [4441, 4], [4502, 3], [4742, 2], [4830, 4], [4863, 2], [4959, 4], [4971, 2], [5030, 3], [5050, 2], [5234, 3], [5282, 2], [5290, 4], [5294, 3], [5314, 4], [5338, 3], [5434, 4], [5458, 3], [5482, 2], [5566, 4], [5666, 2], [5735, 4], [5746, 3], [5879, 2]] },
    { saat: 14, zuege: [[194, 2], [493, 3], [734, 4], [774, 3], [906, 2], [1018, 3], [1094, 4], [1226, 3], [1274, 4], [1442, 3], [1498, 2], [1614, 3], [1954, 4], [2078, 3], [2202, 2], [2382, 3], [2394, 4], [2406, 3], [2510, 2], [2803, 4], [2814, 3], [2846, 2], [2937, 3], [3346, 2], [3442, 4], [3462, 3], [3566, 4], [3614, 2], [3882, 4], [3918, 2], [3978, 3], [4030, 4], [4102, 2], [4183, 3], [4338, 2], [4658, 3], [4734, 4], [4774, 2], [4949, 3], [4970, 4], [5002, 3], [5174, 4], [5214, 3], [5290, 4], [5297, 3], [5482, 4], [5610, 3], [5807, 2], [5882, 4], [5938, 2]] }
  ], DEMO_AB = 5940, DEMO_S = 34; let demoNr = Math.floor(Math.random() * DEMO.length);
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO.length; const { saat, zuege } = DEMO[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))); let i = 0;
    while (!S.aus && S.tick < DEMO_AB) { for (; i < zuege.length && zuege[i][0] === S.tick; i += 1) kern.tu(S, zuege[i][1]); kern.schritt(S); }
    S.ereignis.length = 0; state.demo = { S, P: kern.pilotNeu({ guete: "perfekt", saat }), rest: 0, bis: S.tick + DEMO_S * HZ }; bildNeu(S);
  }
  function demoTakt(dt) {
    if (!bereit) return; if (!state.demo || state.demo.S.aus || state.demo.S.tick > state.demo.bis) demoNeu();
    const D = state.demo; D.rest = Math.min(D.rest + dt * HZ, 8); while (D.rest >= 1 && !D.S.aus) { D.rest -= 1; schritte(D.S, D.P); }
  }
  // Alles, was nur zum Bild gehört, auf Anfang
  function bildNeu(S) {
    Object.assign(state, { kick: 0, halt: 0, fluss: 1, echt: 0, sek: S.tick / HZ, schnee: state.schnee || 40, wirbel: 0 }); for (const p of TEILE) p.leben = 0; for (const t of TRITTE) t.a = 0; for (const l of LICHTER) l.k = 0; hutWeg = {}; FLUG = []; FALL = null; szeneNeu(S);
  }
  function nebenbei(dt) {
    const S = lauf(); if (!S || !bereit) return; state.sek = S.tick / HZ; state.kick = Math.max(0, state.kick - dt * 4.5); state.schnee += dt;
    gestellt(S, dt); szenenTakt(S, dt); flugTakt(dt); teileTakt(dt); for (const l of LICHTER) l.k = l.k < 0.004 ? 0 : l.k * Math.exp(-dt * l.ab); kulissenTakt(S);
  }
  // Hat die Grafikkarte ihr Gedächtnis verloren, wartet das Spiel, bis das Bild
  // wieder da ist.
  const blind = () => Boolean(B.gl) && (B.weg || !bereit);
  function takt(dt) {
    if (state.halt > 0) { const h = Math.min(state.halt, dt); state.halt -= h; dt -= h * 0.94; }
    // Nach dem Schreck kommt alles zur Ruhe, auch der Schnee in der Luft.
    if (state.endet) { state.echt += dt; state.fluss = 1 - weich((state.echt - 1.35) / 0.55); dt *= state.fluss; }
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet && !blind()) spielTakt(dt);
    nebenbei(dt);
  }
  // Wird das Bild zäh, wird es gröber gerechnet – nie das Spiel langsamer.
  const STUFEN = [1, 0.85, 0.7, 0.55]; let stufe = 0;
  function gueteTakt(dt) {
    if (document.hidden || dt > 0.09 || dt <= 0) return; guete.mittel += (dt - guete.mittel) * 0.05; if (state.phase === "ende") return;
    if (guete.mittel > 1 / 47) { guete.zaeh += dt; if (guete.zaeh > 1.2 && stufe < STUFEN.length - 1) { stufe += 1; guete.stufe = STUFEN[stufe]; guete.zaeh = 0; guete.mittel = 1 / 60; } } else guete.zaeh = Math.max(0, guete.zaeh - dt);
  }
  function loop(now) { frame = window.requestAnimationFrame(loop); const roh = (now - last) / 1000, dt = clamp(roh, 0, 0.1); last = now; gueteTakt(roh); messen(); takt(dt); malen(); }
  function malen() { if (B.zwei) zeichnenZwei(); else zeichnen(); }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Welt: Der Zufall hält die Saat
  // (geist.js, zuschauer), und aus denselben Griffen entsteht derselbe Lauf.
  let zugListe = [], zugNaechster = 0, zugAnker = -1, zugErwartet = 0, gesehenBis = -Infinity;
  function zugAuspacken(z) {
    const b = Math.max(0, Math.round(z.b || 0)), c = Math.max(0, Math.round(z.c || 0)), nr = c % 4096, art = b % 8, vor = Math.floor(c / 4096), dt = Math.floor(b / 8), l = [];
    if (nr > zugErwartet && nr > 0 && dt > 0) l.push({ nr: nr - 1, art: vor, a: z.a - dt, t: z.t });
    if (nr >= zugErwartet) { l.push({ nr, art, a: z.a, t: z.t }); zugErwartet = nr + 1; } return l;
  }
  function zuegeAnwenden() { const S = state.S; while (zugNaechster < zugListe.length && zugListe[zugNaechster].a <= S.tick) { const e = zugListe[zugNaechster]; zugNaechster += 1; if (e.art) kern.tu(S, e.art); nachTat(S); } }
  function zuschauSchritt() { zuegeAnwenden(); if (!state.S.aus) kern.schritt(state.S); nachTat(state.S); }
  function gerechnet() { state.stumm = false; state.sek = state.S.tick / HZ; if (szene) { szene.dach = Math.max(szene.dach, state.sek + 5); szene.taxi = Math.max(szene.taxi, state.sek + 5); szene.kellner = Math.max(szene.kellner, state.sek + 5); } state.punkte = state.S.punkte; shell.setCount(state.punkte); }
  function neuAufbauen() { const bis = state.S.tick; state.stumm = true; state.S = kern.neuerLauf(state.S.W); state.endet = 0; zugNaechster = 0; bildNeu(state.S); while (state.S.tick < bis && !state.S.aus) zuschauSchritt(); gerechnet(); }
  function zuschauenTakt() {
    if (!zuschauer?.seit) return; const jetztMs = zuschauer.jetzt(); let spaet = false;
    for (const z of zuschauer.seit(gesehenBis, Infinity)) { gesehenBis = z.t; for (const e of zugAuspacken(z)) { zugListe.push(e); if (e.a < state.S.tick) spaet = true; } }
    if (spaet) { zugListe.sort((x, y) => x.nr - y.nr); neuAufbauen(); }
    while (zugAnker + 1 < zugListe.length && zugListe[zugAnker + 1].t <= jetztMs) zugAnker += 1;
    // Live gut eine Sekunde hinterher: Kommt ein Zug spät oder geht er verloren, bringt ihn erst der nächste mit –
    // mit weniger Abstand müsste von vorn gerechnet werden, und das Bild spränge.
    const anker = zugListe[zugAnker], verzug = zuschauer.live ? 66 : 2, ziel = Math.floor(anker ? anker.a + (jetztMs - anker.t) * (HZ / 1000) : jetztMs * (HZ / 1000)) - verzug;
    // Vorgespult: Bis kurz davor wird ohne Bild und Ton gerechnet.
    if (ziel - state.S.tick > 200) { state.stumm = true; for (let n = 0; n < 40000 && state.S.tick < ziel - 60 && !state.S.aus; n += 1) zuschauSchritt(); gerechnet(); }
    for (let n = 0; n < 200 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt();
    if (!state.S.aus) zuegeAnwenden();
    if (zuschauer.weiter?.() === false && state.S.aus) kulissenAus();
  }
  function zuschauenStarten() {
    if (!zuschauer?.lauf || !zuschauer.seit) return;
    if (!bereit) { ersteBilder?.then(zuschauenStarten); return; }
    startRun(); state.demo = null; state.phase = "zuschauen"; bildNeu(state.S); shell.setPhase("play");
    gesehenBis = -Infinity; zugListe = []; zugNaechster = 0; zugAnker = -1; zugErwartet = 0; zuschauer.los?.(); kulissenAn(); zuschauenTakt();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function buildPlatz() {
    const platz = shell.el("div", "dtr-platz"); feld = shell.el("div", "dtr-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "dtr-canvas"; canvas.setAttribute("aria-hidden", "true"); grafikAn(); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  function grafikAn() {
    let gl = null; if (!/[?&]ohnegl\b/.test(window.location.search)) { try { gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" }); } catch { gl = null; } }
    const dpr = window.devicePixelRatio || 1; B.gross = Math.min(window.innerWidth, window.innerHeight) >= 620 && Math.min(window.innerWidth, window.innerHeight) * dpr > 1050; B.gl = gl;
    if (gl) { try { B.max = gl.getParameter(gl.MAX_TEXTURE_SIZE); if (B.max < 4096) B.gross = false; grafikBauen(); } catch (fehler) { console.warn(fehler); B.gl = null; canvas = document.createElement("canvas"); canvas.className = "dtr-canvas"; canvas.setAttribute("aria-hidden", "true"); } }
    if (!B.gl) { B.zwei = canvas.getContext("2d", { alpha: false }); return; }
    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); B.weg = true; karte = null; if (state.phase === "spiel" && !state.endet) { clearStep(); stepTimer = window.setTimeout(() => { if (blind() && state.phase === "spiel") finish(); }, 8000); /* Kommt es nicht wieder, ist Schluss. */ } });
    canvas.addEventListener("webglcontextrestored", () => { B.weg = false; B.tex.clear(); teilUV.clear(); bereit = false; try { grafikBauen(); messen(true); } catch (fehler) { console.warn(fehler); return; } ladeErste().then((da) => { bereit = da; ladeRest(); if (bereit && state.phase === "spiel" && !state.endet) clearStep(); }); });
  }
  function grafikBauen() {
    const gl = B.gl; B.pBild = programm(VS_WELT, FS_BILD); B.pLicht = programm(VS_VOLL, FS_LICHT); B.pGrund = programm(VS_VOLL, FS_GRUND); B.pTuer = programm(VS_TUER, FS_TUER); B.pRand = programm(VS_VOLL, FS_RAND); B.pStoff = programm(VS_STOFF, FS_STOFF); gl.useProgram(B.pStoff.p); gl.uniform1i(B.pStoff.u.b, 2); gl.uniform1i(B.pStoff.u.l, 1);
    for (const p of [B.pBild, B.pGrund, B.pTuer]) { gl.useProgram(p.p); if (p.u.b) gl.uniform1i(p.u.b, 0); gl.uniform1i(p.u.l, 1); }
    B.leer = gl.createVertexArray(); B.vao = gl.createVertexArray(); gl.bindVertexArray(B.vao); B.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, B.vb); gl.bufferData(gl.ARRAY_BUFFER, puffer.byteLength, gl.DYNAMIC_DRAW);
    for (const [i, n, o] of [[0, 4, 0], [1, 4, 16], [2, 2, 32]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); }
    const ib = gl.createBuffer(), ix = new Uint16Array(MAXQ * 6); for (let i = 0; i < MAXQ; i += 1) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); gl.bindVertexArray(null);
    B.klein = kleinBogen();
  }

  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel"; state.demo = null; state.rest = 0; gehalten.length = 0; bildNeu(state.S);
    shell.setPhase("play"); gegner?.los(); aufnahme?.los(); meldeZug(TU.START); kulissenAn(); zittern(8);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, rest: 0, zugNr: 0, zugVor: null, stumm: false }); if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {});
    gehalten.length = 0; bildNeu(state.S); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt dtr-prompt", "Halte links oder rechts und dreh die Tür so, dass jeder Gast eine Lücke trifft.");
    shell.play.append(promptEl, buildPlatz());
    if (!bereit) { ladeEl = shell.el("div", "dtr-laden"); if (fehlt) fehltZeigen(); else ladeEl.append(shell.el("div", "dtr-balken")); feld.append(ladeEl); ladeStand(ladeAnteil); promptEl.hidden = true; }
    messen(true); if (bereit) demoNeu();
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  let ladeAnteil = 0, ersteBilder = null, fehlt = false;
  function ladeStand(k) { ladeAnteil = k; const b = ladeEl?.firstChild; if (b) b.style.setProperty("--k", String(k)); }
  function fehltZeigen() { ladeEl.textContent = ""; const p = shell.el("p", "dtr-fehlt", "Die Bilder laden gerade nicht. Prüf die Verbindung und tipp hier, um es nochmals zu versuchen."); ladeEl.append(p); p.addEventListener("pointerdown", (event) => { event.stopPropagation(); if (!fehlt) return; fehlt = false; ladeEl.textContent = ""; ladeEl.append(shell.el("div", "dtr-balken")); ladeStand(0); ersteBilder = ladeErste().then(geladen); }); }
  // Was erst am Ende vorkommt, lädt nebenher, sobald gespielt werden kann.
  function ladeRest() { if (!B.tex.has("ende")) lade("ende"); }
  function ladeErste() { const l = (B.zwei ? ["grund", "gaeste"] : ["grund", "gaeste", "stoff"]).filter((n) => !B.tex.has(n)).map(lade); let da = 0; l.forEach((p) => p.then(() => { da += 1; ladeStand(da / l.length); })); return Promise.all(l).then((x) => x.every(Boolean)); }
  function geladen(gut) {
    if (!gut) { fehlt = true; if (ladeEl) fehltZeigen(); return; }
    bereit = true; ladeRest(); ladeEl?.remove(); ladeEl = null; if (promptEl) promptEl.hidden = false; messen(true); if (state.phase === "bereit") demoNeu();
  }

  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return;
    if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 9), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); };
    window.requestAnimationFrame(weiter);
  }
  // Woran es lag, mit dem, der es war
  const WER = { herr: "Ein Herr", dame: "Eine Dame", gruppe: "Einer der Reisegruppe", page: "Der Page", oma: "Die alte Dame", dick: "Der dicke Herr", koffer: "Der Kofferberg", dackel: "Die Dame mit dem Dackel", braut: "Die Braut" };
  const KLEID = { clown: "Der Clown", pinguin: "Der Pinguin", kellner: "Der Kellner" };
  function grundText() {
    const S = state.S, g = S.wer; if (!g || state.grund === "zeit") return ""; if (state.grund === "leine") return g.art === "braut" ? "Die Schleppe geriet in den Flügel" : "Die Leine geriet in den Flügel";
    const k = g.b?.kleid, wer = KLEID[k?.koerper] || (g.art === "dackel" && TUCH[k?.koerper] && k.koerper.startsWith("herr") ? "Der Herr mit dem Dackel" : WER[g.art]); return state.grund === "besetzt" ? `${wer} lief in ein besetztes Abteil` : `${wer} lief ins Glas`;
  }
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep(); stopLoop(); kulissenAus(); if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (state.phase === "spiel" && !state.S.aus) { if (kern.tu(state.S, TU.SCHLUSS)) meldeZug(TU.SCHLUSS); state.grund = "zeit"; state.dauer = state.S.tick / HZ; }
    state.phase = "ende"; const S = state.S, punkte = S.punkte; state.punkte = punkte; shell.setCount(punkte);
    const geist = aufnahme?.ende(gegner?.ende(punkte) || null) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({
      label: punkte === 1 ? "Gast" : "Gäste", points: punkte,
      detail: [grundText(), `${Math.round(state.dauer || S.tick / HZ)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Drehtür", area: "geschwindigkeit", accent: "#c98a3c", accentDark: "#5a1a2b", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "revolvingDoor", fassung: "z1", zufall, zuege: true, einheit: "Gäste", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "revolvingDoor", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z1", zufall }) || null; }
  startRun();
  ersteBilder = ladeErste().then(geladen);
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  window.addEventListener("resize", () => messen(true));
  window.addEventListener("orientationchange", () => messen(true));
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });

  // Die Welt als Text: die ersten Gäste – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const S = kern.neuerLauf(state.S.W), l = []; while (l.length < n) { while (S.alle.length && l.length < n) { const g = S.alle.shift(); l.push(`${g.art} ${g.seite} ${g.bahn} ${g.an}`); } S.tick = S.V.T; kern.nachlegen(S); } return l.join("\n"); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappDrehtuer = {
    K, TU, kern, state, L, B, takt, zeichnen: malen, losGehts, kursText, messen, handle, druck, los, gehalten,
    bereit: () => bereit, szene: () => szene, fehlt: () => fehlt, fall: () => FALL, flug: () => FLUG, PORTIER,
    // Ein Bildpunkt lesen erzwingt das Rastern (für Zeitmessungen).
    fertigMalen: () => { const gl = B.gl; if (!gl) return 0; const p = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); return p[0]; },
    // Der eingebaute Pilot spielt (true, ein Name aus kern.GUETE oder { … }) oder die Hand (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
