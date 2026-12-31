/*
 * doener.js – Döner.
 * ---------------------------------------------------------------------------
 * Man steht allein hinter der Theke eines Dönerstands und schneidet, röstet
 * und packt ein, was auf den Bons steht. Geht ein einziger Kunde ohne Döner
 * weg, ist Feierabend.
 *
 * Jede Arbeit hat ihre eigene Bewegung, und zwei Finger dürfen zugleich
 * arbeiten:
 *
 *   Fleisch    das Messer am Spiess von oben nach unten ziehen. Nur braunes
 *              Fleisch fällt; der Spiess dreht, und die Schnittstelle braucht
 *              ein paar Sekunden, bis sie wieder braun ist
 *   Salat      viermal quer durch den Kopf, Schnitt neben Schnitt
 *   Tomaten    drei schnelle Schnitte – zu langsam wird sie zerdrückt
 *   Zwiebel    die Schale links und rechts abziehen, dann hacken (tippen)
 *   Mais       einmal rund um den Deckel der Dose
 *   Brot       auf den Grill legen und golden wieder nehmen
 *   Sauce      die Flasche halten, bis genug drauf ist
 *   Einpacken  den Döner zum Kunden hinaufwischen
 *
 * Der Kern des Spiels ist das Vorarbeiten: Wer in ruhigen Sekunden Vorrat
 * macht, übersteht den Ansturm. Jeder Behälter fasst aber nur sechs
 * Portionen, der Warmhalter fürs Fleisch vier, und geschnittenes Fleisch
 * trocknet nach einer halben Minute aus.
 *
 * Punkte: der Umsatz in Franken – der Preis jedes Döners und dazu 0 bis 5
 * Franken Trinkgeld, je nachdem, wie viel Geduld der Kunde noch hatte.
 *
 * Aufbau dieser Datei:
 *
 *   kern      die Regeln, ohne ein einziges Bild: 60 Schritte je Sekunde,
 *             Handlungen hinein (tu), Ereignisse heraus. Wer kommt und was er
 *             will, hängt nur an der Saat und an der Nummer des Kunden
 *             (zufall.js; im Turnier für alle dieselben). Dazu der eingebaute
 *             Pilot und was als Nächstes zu tun wäre (rat)
 *   BILD      die Bildschicht: jedes Teil ein Bild aus doener/ mit Anker und
 *             Grösse in EINER Tabelle. Fehlt eine Datei, malt ein einfacher
 *             Platzhalter an ihrer Stelle
 *   plan      wo auf dem Bildschirm welche Station steht, hoch wie quer
 *   Gesten    je Finger eine eigene; sie liefern dem Kern fertige Handlungen
 *             («Schnitt Fleisch, Länge 13»). Aufgezeichnet werden diese
 *             Handlungen (geist.js, zuege): Beim Zuschauen rechnet derselbe
 *             Kern denselben Lauf, und Messer und Hände zeigen die Bewegung
 */
(() => {
  "use strict";
  // KERN-ANFANG (scripts/check-spiele.mjs und die Schwierigkeitsmessung lesen
  // bis KERN-ENDE und rechnen damit ohne Browser)
  const kern = (() => {
    const HZ = 60, S_ = (s) => Math.round(s * HZ);
    const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
    // Die Handlungen. Jede ist eine Zahl von 0 bis 255: Art × 16 + Wert.
    const TU = { START: 0, BROT: 1, FLEISCH: 2, BRETT: 3, SCHNITT: 4, ZUTAT: 5, SAUCE_AN: 6, SAUCE_AUS: 7, GEBEN: 8, TEE: 9, WEG: 10, SCHLUSS: 11 };
    // Die fünf Behälter, von links: 0 Fleisch, 1 Salat, 2 Tomaten, 3 Zwiebeln, 4 Mais.
    const FLEISCH = 0, SALAT = 1, TOMATE = 2, ZWIEBEL = 3, MAIS = 4;
    const K = {
      HZ, TU, PLAETZE: 4,
      VOLL: 6, WARM: 4, TROCKEN: S_(30),
      ERTRAG: [0, 4, 3, 5, 6],                 // Portionen je Stück Gemüse
      SPALTEN: 5, SALATSCHNITTE: 4, HACKEN: 5, VIERTEL: 4,
      SEKTOREN: 12, DREHUNG: S_(9.6), BRAUN: S_(8.5), SCHNITTPAUSE: S_(0.22),
      GOLD: S_(2.6), RAUCH: S_(6.8), SCHWARZ: S_(9),
      SAUCE_VOLL: S_(0.7), SAUCE_GENUG: S_(0.42), SAUCE_KLECKS: S_(0.2),
      TEE_ALLE: 6, TEE_MAX: 2, TEE_GEDULD: S_(10),
      ZURUECK: S_(4), HERLAUFEN: S_(0.7), WIE_IMMER: S_(5),
      ANSAGE: S_(5.5), CAR: S_(6.5), LEER: S_(3.6),
      PREIS: 5, PREIS_DOPPELT: 3, TRINKGELD: 5,
      // Wann was neu ist (Nummer des Kunden)
      NEU: { 4: "tomate", 6: "zwiebel", 8: "mais", 10: "sauce", 12: "ohne", 15: "car", 20: "kuh", 21: "doppelt", 24: "wieimmer", 25: "match", 29: "kurier", 31: "zwei" },
      // Abstand zum nächsten Kunden und Geduld (Sekunden), Stützpunkte nach Nummer
      ABSTAND: [[4, 8.8], [9, 7.8], [18, 6.9], [28, 5.6], [40, 3.75], [55, 2.55], [66, 1.8], [76, 1.2]],
      GEDULD: [[1, 48], [3, 36], [4, 31], [9, 25.5], [18, 22], [28, 18], [40, 12.6], [55, 8.8], [66, 6.2], [76, 4]],
    };
    const linie = (P, n) => {
      if (n <= P[0][0]) return P[0][1];
      for (let i = 1; i < P.length; i += 1) if (n <= P[i][0]) { const a = P[i - 1], b = P[i]; return a[1] + (b[1] - a[1]) * (n - a[0]) / (b[0] - a[0]); }
      return P[P.length - 1][1];
    };
    // Die Tageszeit: 0 Mittag, 1 Feierabend, 2 Nacht, 3 drei Uhr früh.
    const zeitVon = (n) => (n < 10 ? 0 : n < 19 ? 1 : n < 29 ? 2 : 3);

    // -----------------------------------------------------------------------
    // Die Kunden
    // -----------------------------------------------------------------------
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    // Eine Welt braucht vom Zufall nur ihre Saat; jeder Kunde hat daraus einen
    // eigenen Würfel. Wie jemand spielt, verändert also nie, wer kommt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0, kunden: [] }; }

    // Was an welcher Stelle kommt – für alle Runden gleich. Ab dem 31. Kunden
    // wiederholt sich eine Folge von dreizehn.
    function platzVon(n) {
      if (n >= 15 && n <= 17) return { art: "car", i: n - 15, von: 3 };
      if (n >= 25 && n <= 27) return { art: "match", i: n - 25, von: 3 };
      if (n === 19) return { art: "stamm", wer: 0, neu: true };
      if (n === 22) return { art: "stamm", wer: 1, neu: true };
      if (n === 24) return { art: "stamm", wer: 0 };
      if (n === 28) return { art: "stamm", wer: 1 };
      if (n === 29) return { art: "kurier" };
      if (n === 20) return { art: "kuh" };
      if (n < 31) return { art: "" };
      const m = (n - 31) % 13, r = Math.floor((n - 31) / 13);
      if (m === 1) return r < 2 ? { art: "stamm", wer: 2 + r, neu: true } : { art: "stamm", wer: r % 4 };
      if (m === 2) return { art: "kuh" };
      if (m >= 3 && m <= 5) return { art: "car", i: m - 3, von: 3 };
      if (m === 6) return { art: "kurier" };
      if (m === 7) return { art: "stamm", wer: r < 2 ? 2 + r : (r + 1) % 4 };
      if (m >= 9) return { art: "match", i: m - 9, von: 4 };
      return { art: "" };
    }
    // Ein Döner: f Portionen Fleisch (die Kuh will keines), g Gemüse (Bits 1 Salat, 2 Tomaten,
    // 4 Zwiebeln, 8 Mais), s Saucen (Bits 1 Cocktail, 2 Kräuter, 4 Scharf).
    function bestellung(n, z, { eigen = false } = {}) {
      if (n <= 3) return { f: 1, g: 1, s: 0 };
      if (n <= 5) return { f: 1, g: 3, s: 0 };
      if (n <= 7) return { f: 1, g: 7, s: 0 };
      if (n <= 9) return { f: 1, g: 15, s: 0 };
      const sauce = () => 1 << Math.floor(z() * 3);
      if (n <= 11) return { f: 1, g: 15, s: sauce() };
      const q = z();
      let ohne = n <= 14 ? 1 : eigen ? (q < 0.6 ? 1 : 2) : q < 0.34 ? 0 : q < 0.76 ? 1 : q < 0.95 ? 2 : 3;
      let g = 15;
      while (ohne > 0) { const b = 1 << Math.floor(z() * 4); if (g & b) { g &= ~b; ohne -= 1; } }
      let s = n > 14 && z() < 0.14 ? 0 : sauce();
      if (n >= 31 && s && z() < 0.4) { let t = s; while (t === s) t = sauce(); s |= t; }
      const f = n >= 21 && z() < (n >= 40 ? 0.3 : 0.26) ? 2 : 1;
      return { f, g, s };
    }
    const preis = (b) => { let p = K.PREIS + (b.f > 1 ? K.PREIS_DOPPELT : 0); for (let i = 0; i < 4; i += 1) if (b.g & (1 << i)) p += 1; for (let i = 0; i < 3; i += 1) if (b.s & (1 << i)) p += 1; return p; };

    function kunde(W, n) {
      if (W.kunden[n]) return W.kunden[n];
      const z = wuerfel((W.saat ^ Math.imul(n, 0x9e3779b1)) >>> 0), P = platzVon(n);
      z(); z();
      const q = { nr: n, art: P.art, i: P.i || 0, von: P.von || 1, wer: P.wer ?? -1, neuGast: Boolean(P.neu), wieImmer: false, bon: null, figur: 0, neu: K.NEU[n] || "", zeit: zeitVon(n) };
      if (P.art === "stamm") {
        // Stammkunden wollen in dieser Runde immer dasselbe. Einer von ihnen
        // nimmt immer doppelt Fleisch.
        const zs = wuerfel((W.saat ^ Math.imul(P.wer + 1, 0x51ed270b)) >>> 0); zs(); zs();
        const b = bestellung(20, zs, { eigen: true }); if (!b.s) b.s = 1 << Math.floor(zs() * 3); if (P.wer === 1) b.f = 2;
        q.bon = [b]; q.wieImmer = !P.neu; q.figur = P.wer;
      } else if (P.art === "car") {
        q.bon = [P.i ? kunde(W, n - P.i).bon[0] : bestellung(n, z)]; q.figur = P.i;
      } else if (P.art === "kurier") {
        const a = bestellung(n, z); let b = a; for (let i = 0; i < 9 && b.f === a.f && b.g === a.g && b.s === a.s; i += 1) b = bestellung(n, z);
        q.bon = [a, b];
      } else if (P.art === "kuh") { const b = bestellung(n, z, { eigen: true }); b.f = 0; q.bon = [b]; }
      else q.bon = [bestellung(n, z)];
      if (P.art === "") {
        // Wer es ist: nie jemand, der eben erst da war. Nachtschwärmer kommen
        // ab der Nacht, Samichlaus und Skifahrerin erst im Schnee.
        const nah = []; for (let k = 1; k <= 4 && k < n; k += 1) { const v = kunde(W, n - k); if (v.art === "") nah.push(v.figur); }
        const viele = [7, 7, 8, 10][q.zeit]; for (let i = 0; i < 12; i += 1) { q.figur = Math.floor(z() * viele); if (!nah.includes(q.figur)) break; }
      }
      if (P.art === "match") q.figur = P.i;
      const streu = 0.94 + 0.12 * z();
      // Wer in einer Gruppe steht, wartet geduldiger – sie sehen ja, dass vor
      // ihnen noch die andern dran sind.
      const mal = P.von > 1 ? 1 + 0.2 * P.i : P.art === "kurier" ? 1.5 : q.wieImmer ? 1.1 : 1;
      q.geduld = Math.round(linie(K.GEDULD, n) * HZ * mal * (n <= 3 ? 1 : streu));
      let ab = linie(K.ABSTAND, n) * (n <= 9 ? 1 : 0.9 + 0.2 * z());
      // Ab dem Feierabend kommen die Leute zu zweit: erst Ruhe, dann gleich
      // zwei. Wer in der Ruhe nichts vorbereitet, steht beim zweiten an.
      if (n >= 11 && P.von <= 1) ab *= n % 2 ? 0.42 : 1.58;
      if (P.von > 1) ab = P.i ? 0.75 : Math.max(ab * 1.3, 8);
      const vorher = n > 1 ? platzVon(n - 1) : null;
      if (vorher && vorher.von > 1 && vorher.i === vorher.von - 1) ab *= vorher.von * 0.72;
      if (vorher && vorher.art === "kurier") ab *= 1.45;
      if (q.neu && P.von <= 1) ab = Math.max(ab, 6.4);
      q.abstand = Math.round(ab * HZ);
      return (W.kunden[n] = q);
    }

    // -----------------------------------------------------------------------
    // Der Lauf
    // -----------------------------------------------------------------------
    function neuerLauf(W) {
      return {
        W, tick: 0, aus: false, grund: "", verlierer: -1,
        kasse: 0, preise: 0, trinkgeld: 0, doener: 0, bedient: 0, zurueck: 0, weg: 0, verdorben: 0, verbrannt: 0,
        platz: [null, null, null, null],
        kommt: { nr: 1, tick: S_(1.6), angesagt: false, car: 0 }, gruppe: null,
        offen: 1 | 2,                                             // welche Behälter schon ohne Deckel sind (Bit je Behälter), 32 = Saucen
        fleisch: [], vorrat: [0, 0, 0, 0, 0],                     // fleisch: bis wann jede Portion saftig ist
        schnitt: new Array(K.SEKTOREN).fill(-1e6), schnittTick: -1e6,
        grill: [-1, -1],                                          // seit wann ein Brot liegt
        brot: null, sauce: [false, false, false],
        brett: null, tee: 0, teeZahl: 0,
        ereignis: [],
      };
    }
    const mel = (S, art, o) => { S.ereignis.push(o ? { art, ...o } : { art }); };

    // Der Spiess: Welcher Zwölftel gerade vorn steht, und wie braun er ist.
    const vorn = (S, tick = S.tick) => Math.floor(tick * K.SEKTOREN / K.DREHUNG) % K.SEKTOREN;
    const braun = (S, i, tick = S.tick) => clamp((tick - S.schnitt[((i % K.SEKTOREN) + K.SEKTOREN) % K.SEKTOREN]) / K.BRAUN, 0, 1);
    // Wie viel ein ganzer Schnitt jetzt gäbe: 0, 1 oder 2 Portionen.
    function lohnt(S, tick = S.tick) { const v = vorn(S, tick), b = (braun(S, v - 1, tick) + 2 * braun(S, v, tick) + braun(S, v + 1, tick)) / 4; return b >= 0.72 ? 2 : b >= 0.4 ? 1 : 0; }
    const brotStand = (S, i) => { const s = S.grill[i]; if (s < 0) return "leer"; const t = S.tick - s; return t < K.GOLD ? "blass" : t < K.SCHWARZ ? "gold" : "schwarz"; };
    const bestand = (S, i) => (i === FLEISCH ? S.fleisch.length : S.vorrat[i]);
    const platzIm = (i) => (i === FLEISCH ? K.WARM : K.VOLL);

    // Passt ein Döner zu einer Bestellung? fehlt/zuviel: Bits 1 Fleisch,
    // 2 … 16 die Gemüse, 32 … 128 die Saucen.
    function vergleich(D, b) {
      let fehlt = 0, zuviel = 0;
      if (D.f < b.f) fehlt |= 1; if (!b.f && D.f) zuviel |= 1;
      for (let i = 0; i < 4; i += 1) { const hat = D.g & (1 << i), will = b.g & (1 << i); if (will && !hat) fehlt |= 2 << i; if (hat && !will) zuviel |= 2 << i; }
      for (let i = 0; i < 3; i += 1) { const will = b.s & (1 << i); if (will && D.s[i] < K.SAUCE_GENUG) fehlt |= 32 << i; if (!will && D.s[i] >= K.SAUCE_KLECKS) zuviel |= 32 << i; }
      return { fehlt, zuviel, passt: !fehlt && !zuviel };
    }
    // Welche der offenen Bestellungen eines Kunden am besten passt.
    function besterBon(D, q) {
      let best = null, wert = 1e9;
      q.offen.forEach((b, i) => { const v = vergleich(D, b); let w = v.zuviel ? 100 : 0; for (let x = v.fehlt; x; x &= x - 1) w += 1; if (w < wert) { wert = w; best = { i, ...v }; } });
      return best;
    }

    // Eine Handlung. Wahr, wenn sie etwas bewirkt – nur dann wird sie
    // aufgezeichnet.
    function tu(S, art, p = 0) {
      if (S.aus) return false;
      const D = S.brot;
      if (art === TU.BROT) {
        if (p > 1) return false;
        const st = brotStand(S, p);
        if (st === "leer") { S.grill[p] = S.tick; mel(S, "brotauf", { i: p }); return true; }
        if (st === "schwarz") { S.grill[p] = -1; S.verbrannt += 1; mel(S, "brotweg", { i: p }); return true; }
        if (st === "blass") { mel(S, "nein", { wo: "grill", i: p }); return false; }
        if (D) { mel(S, "nein", { wo: "voll", i: p }); return false; }
        S.grill[p] = -1; S.brot = { f: 0, g: 0, s: [0, 0, 0], seit: S.tick }; mel(S, "brotab", { i: p }); return true;
      }
      if (art === TU.FLEISCH) {
        if (S.tick - S.schnittTick < K.SCHNITTPAUSE) return false;
        const v = vorn(S), lang = p / 15; let n = lohnt(S);
        if (lang < 0.3) n = 0; else if (lang < 0.6) n = Math.min(n, 1);
        S.schnittTick = S.tick;
        if (!n) { mel(S, "schnittleer", { p }); return true; }
        for (const d of [-1, 0, 1]) S.schnitt[(v + d + K.SEKTOREN) % K.SEKTOREN] = S.tick;
        const vorher = S.fleisch.length;
        for (let i = 0; i < n && S.fleisch.length < K.WARM; i += 1) S.fleisch.push(S.tick + K.TROCKEN);
        mel(S, "fleisch", { n, drin: S.fleisch.length - vorher, p }); return true;
      }
      if (art === TU.BRETT) {
        if (p < 1 || p > 4 || !(S.offen & (1 << p))) return false;
        if (S.brett) { mel(S, "nein", { wo: "brett", i: p }); return false; }
        if (S.vorrat[p] >= K.VOLL) { mel(S, "nein", { wo: "behaelter", i: p }); return false; }
        S.brett = { art: p, n: 0, gut: 0, da: 0, seit: S.tick, letzt: -99 }; mel(S, "aufsbrett", { i: p }); return true;
      }
      if (art === TU.SCHNITT) {
        const B = S.brett; if (!B) return false;
        if (B.art === SALAT) {
          const achse = p >= K.SPALTEN ? K.SPALTEN : 0, x = p - achse; let i = -1;
          if (x < 0 || x >= K.SPALTEN) return false;
          // Knapp neben einem alten Schnitt gilt der freie Platz daneben.
          for (const d of [0, 1, -1]) { const y = x + d; if (y >= 0 && y < K.SPALTEN && !(B.da & (1 << (achse + y)))) { i = y; break; } }
          if (i < 0) { mel(S, "schnitt", { i: SALAT, p, gut: false }); return true; }
          B.da |= 1 << (achse + i); B.n += 1; mel(S, "schnitt", { i: SALAT, p: achse + i, gut: true });
          if (B.n >= K.SALATSCHNITTE) fertig(S, K.ERTRAG[SALAT]);
          return true;
        }
        if (B.art === TOMATE) {
          B.n += 1; if (p & 1) B.gut += 1; mel(S, "schnitt", { i: TOMATE, p, gut: Boolean(p & 1) });
          if (B.n >= 3) fertig(S, Math.max(1, B.gut));
          return true;
        }
        if (B.art === ZWIEBEL) {
          if (B.da !== 3) { if (p > 1 || B.da & (1 << p)) return false; B.da |= 1 << p; mel(S, "schale", { p }); return true; }
          if (p !== 2 || S.tick - B.letzt < 3) return false;
          B.letzt = S.tick; B.n += 1; mel(S, "hacken", { n: B.n });
          if (B.n >= K.HACKEN) fertig(S, K.ERTRAG[ZWIEBEL]);
          return true;
        }
        B.n += 1; mel(S, "dose", { n: B.n });
        if (B.n >= K.VIERTEL) fertig(S, K.ERTRAG[MAIS]);
        return true;
      }
      if (art === TU.ZUTAT) {
        if (p > 4 || !(S.offen & (1 << p))) return false;
        if (!D) { mel(S, "nein", { wo: "keinbrot", i: p }); return false; }
        if (p === FLEISCH ? D.f >= 2 : D.g & (1 << (p - 1))) { mel(S, "nein", { wo: "schondrin", i: p }); return false; }
        if (!bestand(S, p)) { mel(S, "nein", { wo: "leer", i: p }); return false; }
        if (p === FLEISCH) { S.fleisch.shift(); D.f += 1; } else { S.vorrat[p] -= 1; D.g |= 1 << (p - 1); }
        mel(S, "zutat", { i: p }); return true;
      }
      if (art === TU.SAUCE_AN) {
        if (p > 2 || !(S.offen & 32) || S.sauce[p]) return false;
        if (!D) { mel(S, "nein", { wo: "keinbrot", i: 5 + p }); return false; }
        if (D.s[p] >= K.SAUCE_VOLL) { mel(S, "nein", { wo: "schondrin", i: 5 + p }); return false; }
        S.sauce[p] = true; mel(S, "sauce", { i: p }); return true;
      }
      if (art === TU.SAUCE_AUS) {
        if (p > 2 || !S.sauce[p]) return false;
        S.sauce[p] = false; mel(S, "sauceaus", { i: p }); return true;
      }
      if (art === TU.GEBEN) {
        const q = S.platz[p]; if (!q || !D || S.tick - q.da < 0) return false;
        const v = besterBon(D, q);
        saucenZu(S);
        if (!v.passt) {
          q.rest -= K.ZURUECK; q.zurueck += 1; S.zurueck += 1; mel(S, "zurueck", { platz: p, fehlt: v.fehlt, zuviel: v.zuviel });
          return true;
        }
        const b = q.offen.splice(v.i, 1)[0], geld = preis(b), tip = clamp(Math.floor((K.TRINKGELD + 1) * q.rest / q.max), 0, K.TRINKGELD);
        S.brot = null; S.kasse += geld + tip; S.preise += geld; S.trinkgeld += tip; S.doener += 1;
        const fertigMit = !q.offen.length;
        mel(S, "bedient", { platz: p, nr: q.nr, geld, tip, fertig: fertigMit, D });
        if (fertigMit) {
          S.platz[p] = null; S.bedient += 1; S.teeZahl += 1;
          if (S.teeZahl >= K.TEE_ALLE) { S.teeZahl -= K.TEE_ALLE; if (S.tee < K.TEE_MAX) { S.tee += 1; mel(S, "teeda"); } }
          nachRuecken(S);
        } else q.rest = Math.min(q.max, q.rest + S_(4));
        return true;
      }
      if (art === TU.TEE) {
        const q = S.platz[p]; if (!q || !S.tee) return false;
        S.tee -= 1; q.rest = Math.min(q.max, q.rest + K.TEE_GEDULD); q.tee = S.tick; mel(S, "tee", { platz: p }); return true;
      }
      if (art === TU.WEG) {
        if (!D) return false;
        saucenZu(S); S.brot = null; S.weg += 1; mel(S, "weg", { D }); return true;
      }
      if (art === TU.SCHLUSS) { ende(S, "zeit"); return true; }
      return false;
    }
    function saucenZu(S) { for (let i = 0; i < 3; i += 1) if (S.sauce[i]) { S.sauce[i] = false; mel(S, "sauceaus", { i }); } }
    function fertig(S, n) { const i = S.brett.art, vorher = S.vorrat[i]; S.vorrat[i] = Math.min(K.VOLL, vorher + n); S.brett = null; mel(S, "fertig", { i, n, drin: S.vorrat[i] - vorher }); }
    function ende(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund; saucenZu(S); mel(S, "ende", { grund, platz: S.verlierer }); }

    // Steht niemand mehr da, kommt der Nächste früher – die Ansage für Neues
    // behält ihre Zeit.
    const jemand = (S) => S.platz.some(Boolean);
    function nachRuecken(S) {
      const N = S.kommt, q = kunde(S.W, N.nr);
      if (N.nr <= 3) { N.tick = Math.min(N.tick, S.tick + S_(1.5)); return; }
      if (jemand(S)) return;
      const lange = q.neu || (q.von > 1 && !q.i) ? K.ANSAGE + S_(1) : K.LEER;
      N.tick = Math.min(N.tick, Math.max(S.tick + lange, N.angesagt ? N.angesagt + K.ANSAGE : 0, N.car ? N.car + K.CAR : 0));
    }
    const WAHL = [1, 2, 0, 3];
    function ankunft(S) {
      const N = S.kommt, q = kunde(S.W, N.nr);
      // Neues kommt angesagt, bevor es jemand bestellt; der Car und die Leute
      // vom Match sind draussen zu sehen, bevor sie anstehen.
      if (q.neu && !N.angesagt && N.tick - S.tick <= K.ANSAGE) {
        N.angesagt = S.tick || 1;
        const bit = { tomate: 4, zwiebel: 8, mais: 16, sauce: 32 }[q.neu]; if (bit) S.offen |= bit;
        mel(S, "neu", { was: q.neu });
      }
      if (q.von > 1 && !q.i && !N.car && N.tick - S.tick <= K.CAR) { N.car = S.tick || 1; mel(S, "gruppe", { was: q.art, von: q.von }); }
      if (S.tick < N.tick) return;
      const p = WAHL.find((i) => !S.platz[i]); if (p === undefined) return;
      const spaet = S.tick - N.tick;
      S.platz[p] = { nr: q.nr, kunde: q, offen: q.bon.slice(), rest: q.geduld, max: q.geduld, da: S.tick, zeigt: q.wieImmer ? S.tick + K.WIE_IMMER : S.tick, zurueck: 0, tee: -1e6 };
      mel(S, "kunde", { platz: p, nr: q.nr });
      const nn = kunde(S.W, q.nr + 1);
      // Nach den ersten drei kommt jeder erst, wenn der vorige bedient ist.
      S.kommt = { nr: nn.nr, tick: nn.nr <= 3 ? S.tick + S_(60) : S.tick + Math.max(S_(0.5), nn.abstand - Math.min(spaet, S_(4))), angesagt: 0, car: 0 };
    }

    function schritt(S) {
      if (S.aus) return;
      S.tick += 1;
      ankunft(S);
      for (let i = 0; i < 3; i += 1) if (S.sauce[i]) { S.brot.s[i] += 1; if (S.brot.s[i] >= K.SAUCE_VOLL) { S.sauce[i] = false; mel(S, "sauceaus", { i, voll: true }); } }
      if (S.fleisch.length && S.fleisch[0] <= S.tick) { S.fleisch.shift(); S.verdorben += 1; mel(S, "trocken"); }
      for (let i = 0; i < 2; i += 1) if (S.grill[i] >= 0) { const t = S.tick - S.grill[i]; if (t === K.GOLD) mel(S, "gold", { i }); else if (t === K.RAUCH) mel(S, "rauch", { i }); else if (t === K.SCHWARZ) mel(S, "schwarz", { i }); }
      for (let p = 0; p < K.PLAETZE; p += 1) {
        const q = S.platz[p]; if (!q || S.tick - q.da < K.HERLAUFEN) continue;
        q.rest -= 1;
        if (q.rest <= 0) { S.verlierer = p; ende(S, "weg"); return; }
      }
    }

    // -----------------------------------------------------------------------
    // Was wäre als Nächstes zu tun? – für die blasse Hand und den Piloten
    // -----------------------------------------------------------------------
    // Welchen Kunden man bedient: Passt zum angefangenen Döner jemand, dann den
    // mit der wenigsten Geduld unter ihnen; sonst den mit der wenigsten überhaupt.
    function ziel(S, kennt = null) {
      let best = null, wert = 1e9;
      for (let p = 0; p < K.PLAETZE; p += 1) {
        const q = S.platz[p]; if (!q || (S.tick < q.zeigt && !(kennt && kennt(q)))) continue;
        q.offen.forEach((b, i) => {
          const v = S.brot ? vergleich(S.brot, b) : { zuviel: 0, fehlt: 255 }, w = q.rest + (v.zuviel ? 1e7 : 0) + i;
          if (w < wert) { wert = w; best = { p, b, v, q }; }
        });
      }
      return best;
    }

    // Der nächste sinnvolle Handgriff: { was, i }. Dieselbe Reihenfolge, in der
    // man es auch täte – Brot, Vorrat, Füllen, Sauce, Einpacken.
    function rat(S) {
      const Z = ziel(S), D = S.brot, B = S.brett;
      if (!Z) return B ? { was: "brett", i: B.art } : null;
      const her = (i) => (i === FLEISCH ? { was: "fleisch", i } : B ? { was: "brett", i: B.art } : { was: "roh", i });
      const lage = [brotStand(S, 0), brotStand(S, 1)];
      const braucht = []; if ((D ? D.f : 0) < Z.b.f) braucht.push(FLEISCH); for (let i = 0; i < 4; i += 1) if ((Z.b.g & (1 << i)) && !(D && D.g & (1 << i))) braucht.push(i + 1);
      if (!D) {
        const gold = lage.indexOf("gold"); if (gold >= 0) return { was: "brotab", i: gold };
        if (!lage.includes("blass")) { const l = lage.indexOf("leer"); return l >= 0 ? { was: "brotauf", i: l } : { was: "brotweg", i: 0 }; }
        for (const i of braucht) if (!bestand(S, i)) return her(i);
        return null;
      }
      if (Z.v.zuviel) return { was: "weg", i: 0 };
      if (!Z.v.fehlt) return { was: "geben", i: Z.p };
      for (const i of braucht) if (bestand(S, i)) return { was: "zutat", i };
      for (let i = 0; i < 3; i += 1) if ((Z.b.s & (1 << i)) && D.s[i] < K.SAUCE_GENUG) return { was: "sauce", i };
      return braucht.length ? her(braucht[0]) : null;
    }

    // -----------------------------------------------------------------------
    // Der eingebaute Pilot: spielt mit Händen, die Zeit brauchen
    // -----------------------------------------------------------------------
    // tempo   wie lange jeder Handgriff dauert (1 = geübt)
    // denk    Sekunden, bis der nächste beginnt
    // fehler  wie oft einer danebengeht
    // ziel    wie viel Vorrat er in ruhigen Momenten macht (0 = nur auf Bestellung)
    // haende  1 oder 2
    // merken  wie oft er weiss, was ein Stammkunde wollte
    // lern    Sekunden Ratlosigkeit beim ersten Mal je Arbeit
    // alles   packt jedem «mit allem und Cocktail» ein, ohne zu lesen
    const GUETE = {
      neuling: { tempo: 1.55, denk: 0.62, fehler: 0.11, ziel: 0, haende: 1, merken: 0.25, lesen: 0.9, lern: 2.4, brote: 0 },
      geuebt: { tempo: 1.12, denk: 0.26, fehler: 0.05, ziel: 2, haende: 1, merken: 0.6, lesen: 0.45, lern: 0.4, brote: 1 },
      koenner: { tempo: 0.88, denk: 0.11, fehler: 0.025, ziel: 4, haende: 2, merken: 0.9, lesen: 0.22, lern: 0, brote: 2 },
      perfekt: { tempo: 0.72, denk: 0.03, fehler: 0.004, ziel: 6, haende: 2, merken: 1, lesen: 0.08, lern: 0, brote: 2 },
    };
    function pilotNeu(o = {}) {
      const G = typeof o === "string" ? GUETE[o] : { ...GUETE[o.guete || "geuebt"], ...o };
      return { G, z: wuerfel(((o.saat || 1) * 2654435761) >>> 0), hand: Array.from({ length: G.haende }, () => ({ frei: 0, was: "" })), folge: [], kann: new Set(), gelesen: new Set(), kennt: new Map(), liest: 0, irrt: 0 };
    }
    // Ein Schritt des Piloten: gibt die Handlungen zurück, die jetzt geschehen.
    function pilot(S, P) {
      const G = P.G, T = S.tick, raus = [];
      for (let h = 0; h < P.hand.length; h += 1) { const H = P.hand[h]; if (T < H.frei) continue; H.was = ""; pilotGriff(S, P, H, h); }
      for (let i = 0; i < P.folge.length;) { const e = P.folge[i]; if (e.t <= T) { raus.push(e); P.folge.splice(i, 1); } else i += 1; }
      return raus;
    }
    function pilotGriff(S, P, H, h) {
      const G = P.G, z = P.z, T = S.tick;
      const belegt = (w) => P.hand.some((Q) => Q !== H && Q.was === w);
      // Ein Handgriff: dauer in Sekunden (bei Tempo 1), schritte [[Sekunde, art, wert], …]
      const greif = (was, dauer, schritte, name = was) => {
        const m = G.tempo * (0.88 + 0.3 * z()), denk = G.denk * (0.6 + 0.9 * z()) + (P.kann.has(name) ? 0 : G.lern); P.kann.add(name);
        H.was = was; H.frei = T + Math.max(2, S_(denk + dauer * m));
        const daneben = z() < G.fehler;
        schritte.forEach(([s, art, p], i) => { if (daneben && i === schritte.length - 1 && art !== TU.SAUCE_AUS) return; P.folge.push({ t: T + Math.max(1, S_(denk + s * m)), art, p }); });
      };
      const kennt = (q) => { if (!P.kennt.has(q.nr)) P.kennt.set(q.nr, z() < G.merken); return P.kennt.get(q.nr); };
      const Z = ziel(S, kennt), D = S.brot, offen = (i) => S.offen & (1 << i);
      // Wer den Bon zum ersten Mal sieht, liest ihn.
      if (Z && !P.gelesen.has(Z.q.nr)) { P.gelesen.add(Z.q.nr); H.was = "lesen"; H.frei = T + S_(G.lesen * (0.7 + 0.6 * z())); return; }
      // Çay, wenn es eng wird
      if (S.tee && !belegt("tee")) { let p = -1, w = S_(5); S.platz.forEach((q, i) => { if (q && q.rest < w && q.max > S_(4)) { w = q.rest; p = i; } }); if (p >= 0 && !(G.ohneTee)) return greif("tee", 0.4, [[0.3, TU.TEE, p]]); }
      const gemuese = (i) => {
        if (S.brett && S.brett.art !== i) i = S.brett.art;
        const B = S.brett, erst = B ? [] : [[0.26, TU.BRETT, i]], t0 = B ? 0.1 : 0.42, name = `g${i}`;
        if (i === SALAT) { const da = B ? B.da : 0, l = []; for (let c = 0; c < 5 && l.length < 4 - (B ? B.n : 0); c += 1) if (!(da & (1 << c))) l.push(c); return greif("brett", t0 + l.length * 0.24, [...erst, ...l.map((c, k) => [t0 + 0.2 + k * 0.24, TU.SCHNITT, c])], name); }
        if (i === TOMATE) { const n = 3 - (B ? B.n : 0); return greif("brett", t0 + n * 0.23, [...erst, ...Array.from({ length: n }, (_, k) => [t0 + 0.2 + k * 0.23, TU.SCHNITT, z() < G.fehler * 2.5 ? 0 : 1])], name); }
        if (i === ZWIEBEL) {
          const l = [...erst]; let t = t0; const da = B ? B.da : 0;
          for (const s of [0, 1]) if (!(da & (1 << s))) { t += 0.3; l.push([t, TU.SCHNITT, s]); }
          for (let k = B ? B.n : 0; k < K.HACKEN; k += 1) { t += 0.17; l.push([t, TU.SCHNITT, 2]); }
          return greif("brett", t + 0.05, l, name);
        }
        const l = [...erst]; let t = t0; for (let k = B ? B.n : 0; k < K.VIERTEL; k += 1) { t += 0.27; l.push([t, TU.SCHNITT, 0]); } return greif("brett", t, l, name);
      };
      const spiess = () => (lohnt(S, T + S_(0.4)) >= (S.fleisch.length ? 2 : 1) ? (greif("spiess", 0.55, [[0.45, TU.FLEISCH, clamp(Math.round(13 + 3 * z() - G.fehler * 30 * z()), 0, 15)]]), true) : false);
      const lage = [0, 1].map((i) => brotStand(S, i)), gold = lage.indexOf("gold"), leer = lage.indexOf("leer"), wartend = S.platz.reduce((n, q) => n + (q ? q.offen.length : 0), 0);
      // Verbranntes weg
      const sch = lage.indexOf("schwarz"); if (sch >= 0 && !belegt("grill")) return greif("grill", 0.3, [[0.2, TU.BROT, sch]]);
      if (!belegt("grill")) {
        if (!D && gold >= 0) return greif("grill", 0.34, [[0.28, TU.BROT, gold]], "nehmen");
        const da = lage.filter((l) => l === "blass" || l === "gold").length, kommtBald = S.kommt.tick - T < S_(4);
        const soll = G.brote ? Math.min(G.brote, Math.max(0, wartend - (D ? 1 : 0) + (kommtBald && G.brote > 1 ? 1 : 0))) : (!D && wartend ? 1 : 0);
        if (leer >= 0 && da < soll) return greif("grill", 0.3, [[0.24, TU.BROT, leer]], "legen");
      }
      // Den Döner füllen
      if (D && Z && !belegt("pack")) {
        let b = Z.b; if (G.alles && S.kommt.nr > 11) b = { f: 1, g: (S.offen >> 1) & 15, s: S.offen & 32 ? 1 : 0 };
        const v = vergleich(D, b);
        if (v.zuviel) return greif("pack", 0.4, [[0.3, TU.WEG, 0]], "weg");
        if (!v.fehlt) return greif("pack", 0.5, [[0.36, TU.GEBEN, Z.p]], "geben");
        const l = []; if (D.f < b.f) l.push(FLEISCH); for (let i = 0; i < 4; i += 1) if (v.fehlt & (2 << i)) l.push(i + 1);
        for (const i of l) if (bestand(S, i)) {
          let x = i; if (z() < G.fehler * 0.28) { const y = clamp(i + (z() < 0.5 ? -1 : 1), 0, 4); if (offen(y)) x = y; }
          return greif("pack", 0.33, [[0.24, TU.ZUTAT, x]], "zutat");
        }
        // Saucen: Eine Hand hält, die andere arbeitet weiter.
        if (!belegt("sauce")) for (let i = 0; i < 3; i += 1) if ((b.s & (1 << i)) && D.s[i] < K.SAUCE_GENUG && !S.sauce[i]) return greif(P.hand.length > 1 ? "sauce" : "pack", 0.3 + 0.62 / G.tempo, [[0.26, TU.SAUCE_AN, i], [0.26 + 0.56 / G.tempo, TU.SAUCE_AUS, i]], "sauce");
        // Was fehlt, muss her.
        for (const i of l) {
          if (i === FLEISCH) { if (!belegt("spiess") && spiess()) return; } else if (!belegt("brett")) return gemuese(i);
        }
      } else if (Z && !D && G.ziel === 0) {
        // Während das Brot röstet: herrichten, was dieser Kunde braucht.
        if (!bestand(S, FLEISCH) && !belegt("spiess") && spiess()) return;
        for (let i = 0; i < 4; i += 1) if ((Z.b.g & (1 << i)) && !S.vorrat[i + 1] && !belegt("brett") && G.brote === 0 && !G.faul) return gemuese(i + 1);
      }
      if (S.brett && !belegt("brett")) return gemuese(S.brett.art);
      // Vorrat
      if (G.ziel > 0) {
        if (S.fleisch.length <= Math.min(2, G.ziel - 1) && !belegt("spiess") && spiess()) return;
        if (!belegt("brett")) { let best = 0, w = G.ziel; for (let i = 1; i <= 4; i += 1) if (offen(i) && S.vorrat[i] < w && S.vorrat[i] + K.ERTRAG[i] <= K.VOLL + 2) { w = S.vorrat[i]; best = i; } if (best) return gemuese(best); }
      }
      H.frei = T + 4;
    }
    return { GUETE, pilotNeu, pilot, rat, K, TU, HZ, kunde, neueWelt, neuerLauf, tu, schritt, ende, wuerfel, preis, vergleich, besterBon, vorn, braun, lohnt, brotStand, bestand, platzIm, zeitVon, platzVon, ziel, linie, FLEISCH, SALAT, TOMATE, ZWIEBEL, MAIS };
  })();
  // KERN-ENDE

  const host = document.getElementById("dnr-stage");
  if (document.body.dataset.page !== "doener" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("kebabStand");
  const TAU = Math.PI * 2;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const weich = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
  const raus = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
  const naeher = (a, b, k) => a + (b - a) * clamp(k, 0, 1);
  const ruhigFrage = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const ruhig = () => Boolean(ruhigFrage?.matches);
  const ENDE_MS = 3600, NEULING = 3, TOP_COUNT = 5;

  const LADEN_AB = 1.15;    // so lange nach dem Weggehen setzt sich der Rollladen in Bewegung (sein Schlag kommt 1,33 s später)

  const cloudApi = window.LernappGameCloud;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.doener", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : { read: () => ({ runs: 0, scores: [] }), write: (data) => data, update(fn) { return fn(this.read()); }, onChange: () => () => {} };

  // Was in den Behältern liegt und auf den Bons steht.
  const PORTION = ["fleisch", "salat", "tomate", "zwiebel", "mais"];
  const ROH = ["", "salat0", "tomate0", "zwiebel0", "dose0"];
  const SAUCE = [
    { id: "cocktail", ohne: "Ohne Cocktailsauce!", fehlt: "Mehr Cocktailsauce!", farbe: "#f29aae", hell: "#ffd3dc", tief: "#c75c78", bon: "#e76f8e" },
    { id: "kraeuter", ohne: "Ohne Kräutersauce!", fehlt: "Mehr Kräutersauce!", farbe: "#f4f0dc", hell: "#ffffff", tief: "#b9b38f", bon: "#5f9a3a" },
    { id: "scharf", ohne: "Ohne scharf!", fehlt: "Mehr scharf!", farbe: "#d8281c", hell: "#ff7a5c", tief: "#8a120c", bon: "#d3281c" },
  ];
  const OHNE = ["Kein Fleisch!", "Ohne Salat!", "Ohne Tomaten!", "Ohne Zwiebeln!", "Ohne Mais!"];
  const FEHLT = ["Mehr Fleisch!", "Und der Salat?", "Und die Tomaten?", "Und die Zwiebeln?", "Und der Mais?"];

  // Kleine Helfer zum Malen
  const rund = (q, x, y, w, h, r) => { q.beginPath(); if (q.roundRect) q.roundRect(x, y, w, h, r); else q.rect(x, y, w, h); };
  const oval = (q, x, y, rx, ry, w = 0) => { q.beginPath(); q.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), w, 0, TAU); };
  const stufen = (v, f) => { f.forEach((c, i) => v.addColorStop(f.length > 1 ? i / (f.length - 1) : 0, c)); return v; };
  const verlauf = (q, x0, y0, x1, y1, ...f) => stufen(q.createLinearGradient(x0, y0, x1, y1), f);
  const kugel = (q, x, y, r, ...f) => stufen(q.createRadialGradient(x, y, 0, x, y, r), f);
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  // ---------------------------------------------------------------------------
  // Die Bildschicht
  // ---------------------------------------------------------------------------
  /*
   * Jedes Teil ist ein Bild in doener/<name>.webp mit durchsichtigem Grund.
   * Der Anker sagt, welcher Punkt des Bildes dorthin kommt, wo das Spiel das
   * Teil hinstellt ([von links, von oben], 0 bis 1); ohne Eintrag ist es die
   * Mitte. Wer ein Bild austauscht, ändert nur die Datei, hier den Anker und
   * den STAND.
   *
   * Die Leute (k-…) sind je ein Streifen aus fünf gleich breiten Feldern:
   * 0 freundlich, 1 schaut auf die Uhr, 2 verschränkt die Arme, 3 dreht sich
   * um und geht, 4 überglücklich mit Döner.
   */
  const ORT = "bilder/doener/", STAND = "?v=1";
  const U = [0.5, 1];
  const ANKER = {
    brett: U, brotgrill: U, "brot-hell": U, "brot-gold": U, "brot-schwarz": U, tee: U, "tasche-hinten": U, "tasche-vorne": U,
    "flasche-cocktail": U, "flasche-kraeuter": U, "flasche-scharf": U,
    salat0: U, tomate0: U, zwiebel0: U, dose0: U, car: U, car2: U, "samichlaus-toeffli": U, hund: U, "kuh-weide": U, trychler: U, hutjagd: U, rasantin: U, taube: U, putzwagen: U, hundekopf: U,
    "messer-koch": [0.3, 0.92], "messer-lang": [0.34, 0.9], hand: [0.03, 0.03],
  };
  const LEUTE = ["beret", "jeans", "bau", "punk", "anzug", "oma", "pflege", "nacht", "samichlaus", "ski"];
  const STAMM = ["dirigent", "bergsteiger", "lockenwickler", "taucher"];
  const REISE = ["touristin", "tourist", "tourist2"], FANS = ["fan", "fan2"];
  const figurVon = (q) => (q.art === "stamm" ? STAMM[q.wer] : q.art === "car" ? REISE[q.i % 3] : q.art === "match" ? FANS[q.i % 2] : q.art === "kurier" ? "kurier" : q.art === "kuh" ? "kuh" : LEUTE[q.figur % LEUTE.length]);
  // Zuerst, was es für den Anfang braucht (mit Balken), der Rest während man
  // schon spielt.
  const ERST = ["buehne-hoch", "buehne-quer", "strasse-mittag", "brett", "behaelter", "deckel", "brotgrill", "papier", "tasche-hinten", "tasche-vorne", "fleisch-braun", "fleisch-roh", "spiess-licht", "spiess-kappe",
    "brot-hell", "brot-gold", "brot-schwarz", "messer-lang", "messer-koch", "salat0", "salat1", "salat2", "salat3", "p-fleisch1", "p-fleisch2", "p-salat1", "p-salat2", "s-fleisch1", "s-fleisch2", "s-salat", "doener-fertig", "hand", "k-beret", "k-jeans", "k-bau", "k-punk", "k-anzug", "k-oma", "k-pflege"];
  const DANN = ["p-tomate1", "p-tomate2", "p-zwiebel1", "p-zwiebel2", "p-mais1", "p-mais2", "tomate0", "tomate1", "tomate2", "tomate3", "tomate-matsch", "s-tomate", "zwiebel0", "zwiebel1", "zwiebel2", "zwiebel3", "zwiebel4", "schale", "s-schale", "s-zwiebel", "dose0", "dose1", "s-mais", "s-fleisch3", "s-fleisch4", "s-fleisch5",
    "flasche-cocktail", "flasche-kraeuter", "flasche-scharf", "tee", "p-fleisch-trocken", "rollladen", "strasse-abend", "hundekopf", "k-touristin", "k-tourist", "k-tourist2", "car", "car2", "hutjagd", "rasantin", "taube", "hund", "k-dirigent", "k-kuh", "kuh-weide",
    "strasse-nacht", "k-nacht", "k-bergsteiger", "k-fan", "k-fan2", "putzwagen", "strasse-schnee", "k-samichlaus", "k-ski", "k-kurier", "samichlaus-toeffli", "trychler", "k-lockenwickler", "k-taucher"];
  // Davon zuerst, was die Vorführung zeigt (demoNeu).
  const DEMO_BILDER = [
    "p-tomate1", "p-tomate2", "p-zwiebel1", "p-zwiebel2", "p-mais1", "p-mais2", "tomate0", "tomate1", "tomate2", "tomate3", "s-tomate", "zwiebel0", "zwiebel1", "zwiebel2", "zwiebel3", "zwiebel4",
    "schale", "s-schale", "s-zwiebel", "dose0", "s-fleisch3", "s-fleisch4", "s-fleisch5", "flasche-cocktail", "flasche-kraeuter", "flasche-scharf", "tee", "strasse-abend", "k-touristin", "k-tourist",
    "car", "car2", "hutjagd", "rasantin", "taube", "hund", "kuh-weide"
  ];
  const quelle = new Map();
  function ladeListe(liste, zugleich, melde) {
    let i = 0, fertig = 0; melde?.(0);
    const einer = () => {
      if (i >= liste.length) return Promise.resolve();
      const name = liste[i]; i += 1;
      return new Promise((ja) => {
        const b = new Image(); let mal = 0; b.decoding = "async";
        b.onload = () => { quelle.set(name, b); ja(); };
        // Bei schlechtem Netz noch dreimal, mit längeren Pausen; dann geht es ohne.
        b.onerror = () => { mal += 1; if (mal < 4) window.setTimeout(() => { b.src = `${ORT}${name}.webp${STAND}`; }, 500 * mal * mal); else ja(); };
        b.src = `${ORT}${name}.webp${STAND}`;
      }).then(() => { fertig += 1; melde?.(fertig / liste.length); return einer(); });
    };
    return Promise.all(Array.from({ length: zugleich }, einer));
  }
  const da = (name) => quelle.has(name);
  const masse = (name) => { const b = quelle.get(name); return b ? [b.naturalWidth, b.naturalHeight] : [1, 1]; };
  // Höhe durch Breite
  const hoeheVon = (name) => { const [w, h] = masse(name); return h / (name.startsWith("k-") ? w / 5 : w); };

  // Vorgemalt in der Grösse, in der es gebraucht wird, dann nur noch
  // aufgelegt. Am längsten nicht Gebrauchtes fliegt zuerst wieder hinaus.
  const vorrat = new Map(); let vorratPunkte = 0;
  // Leute, Theke und Rohware nehmen das Licht der Strasse an.
  const TOENUNG = ["", "rgba(255,140,70,0.10)", "rgba(20,24,96,0.24)", "rgba(40,70,140,0.16)"];
  function toenen(q, w, h, ton) { if (!ton || !TOENUNG[ton]) return; q.globalCompositeOperation = "source-atop"; q.fillStyle = TOENUNG[ton]; q.fillRect(0, 0, w, h); q.globalCompositeOperation = "source-over"; }
  function merken(key, c) { vorrat.set(key, c); vorratPunkte += c.width * c.height; for (const [k, v] of vorrat) { if (vorratPunkte < 26e6 || k === key) break; vorrat.delete(k); vorratPunkte -= v.width * v.height; } return c; }
  function geholt(key) { const c = vorrat.get(key); if (c) { vorrat.delete(key); vorrat.set(key, c); } return c; }
  function stueck(name, breite, ton = 0, feld = -1) {
    const w = Math.max(2, Math.round(breite * view.dpr)), key = `${name}|${w}|${ton}|${feld}`; const alt = geholt(key); if (alt) return alt;
    const b = quelle.get(name); if (!b) return null;
    const bw = feld < 0 ? b.naturalWidth : b.naturalWidth / 5, h = Math.max(2, Math.round(w * b.naturalHeight / bw)), c = leinwand(w, h), q = c.getContext("2d");
    q.imageSmoothingQuality = "high"; q.drawImage(b, feld < 0 ? 0 : feld * bw, 0, bw, b.naturalHeight, 0, 0, w, h); toenen(q, w, h, ton);
    return merken(key, c);
  }
  // Ein Teil ins Bild: Sein Anker kommt auf (x, y), breite in CSS-Pixeln.
  // o: { a Deckkraft, dreh, sx, sy Streckung, ton, von: vorgemalte Breite }
  function teil(name, x, y, breite, o = null) {
    const c = stueck(name, o?.von || breite, o?.ton || 0, o?.feld ?? -1); if (!c) return; const a = o?.a ?? 1; if (a <= 0.004) return;
    const A = ANKER[name] || (o?.feld >= 0 ? U : null), ax = A ? A[0] : 0.5, ay = A ? A[1] : 0.5, h = breite * c.height / c.width, d = view.dpr;
    if (!o || (!o.dreh && !o.sx && !o.sy)) {
      if (a < 1) g.globalAlpha = a;
      // Auf ganze Bildpunkte: Dann bleibt das Teil scharf und das Auflegen billig.
      const px = Math.round((x - ax * breite) * d) / d, py = Math.round((y - ay * h) * d) / d; if (o?.von) g.drawImage(c, px, py, breite, h); else g.drawImage(c, px, py, c.width / d, c.height / d);
      if (a < 1) g.globalAlpha = 1; return;
    }
    g.save(); g.globalAlpha = a; g.translate(x, y); if (o.dreh) g.rotate(o.dreh); g.scale(o.sx || 1, o.sy || 1); g.drawImage(c, -ax * breite, -ay * h, breite, h); g.restore();
  }
  // Direkt aus der Quelle, für die vorgemalten Ebenen: Anker auf (x, y).
  function setz(q, name, x, y, breite, schatten = 0) {
    const b = quelle.get(name); if (!b) return; const A = ANKER[name] || [0.5, 0.5], h = breite * b.naturalHeight / b.naturalWidth; if (schatten) schattenAuf(q, x, y + (1 - A[1]) * h, breite, schatten);
    q.imageSmoothingQuality = "high"; q.drawImage(b, x - A[0] * breite, y - A[1] * h, breite, h);
  }
  // Weicher Standschatten unter etwas, das auf (x, y) steht.
  function schattenAuf(q, x, y, b, a) { q.save(); q.translate(x + b * 0.03, y - b * 0.03); q.scale(b * 0.56, b * 0.13); q.fillStyle = kugel(q, 0, 0, 1, `rgba(20,8,4,${a})`, `rgba(20,8,4,${a * 0.55})`, "rgba(20,8,4,0)"); q.fillRect(-1, -1, 2, 2); q.restore(); }
  const weichBild = (...f) => { let c = null; return () => { if (!c) { c = leinwand(64, 64); const q = c.getContext("2d"); q.fillStyle = kugel(q, 32, 32, 32, ...f); q.fillRect(0, 0, 64, 64); } return c; }; };
  const bSchatten = weichBild("rgba(20,8,4,1)", "rgba(20,8,4,0.55)", "rgba(20,8,4,0)");
  function schatten(x, y, b, a = 0.4) { g.globalAlpha = a; g.drawImage(bSchatten(), x + b * 0.03 - b * 0.58, y - b * 0.03 - b * 0.14, b * 1.16, b * 0.28); g.globalAlpha = 1; }

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // laden | bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    demo: null,             // vor dem Start führt sich der Stand selbst vor
    punkte: 0, grund: "", endet: 0, dauer: 0,
    zeit: 0, rest: 0,       // Bildzeit; angesparte Zeit für den nächsten Schritt
    neuling: false, gekonnt: new Set(), ratSeit: 0, ratWas: "", tatSeit: 0,
    licht: 0, lichtAlt: 0, lichtSeit: -9,
    ansage: null, dunkel: 0,
    autopilot: null, autopilotArt: null,
    zugNr: 0, zugVerlauf: [], stumm: false,
  };
  const lauf = () => (state.demo ? state.demo.S : state.S);

  let shell = null, feld = null, canvas = null, g = null, promptEl = null, ladeEl = null, bereit = false;
  let frame = null, last = 0, stepTimer = null;
  let gegner = null, aufnahme = null, zuschauer = null;
  const view = { cssW: 0, cssH: 0, dpr: 1, frei: 0 };
  let L = null;             // der Plan: wo welche Station steht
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
  // Die Stimmen der Leute: ungeduldig, verärgert, beim Weggehen, zufrieden.
  // Sie sind zugleich die Warnung, dass jemand bald geht – darum höchstens
  // eine aufs Mal, jede je Gast nur einmal, und die dringenden zuerst.
  const MANN = ["doener.ahem", "doener.knurr", "doener.hallo", "doener.mmh"], FRAU = ["doener.seufz", "doener.empoert", "doener.empoert", "doener.mmhfrau"], KUH = ["doener.kuh", "doener.kuh", "doener.kuh", "doener.kuh"];
  const STIMME = { beret: MANN, bau: MANN, punk: MANN, anzug: MANN, samichlaus: MANN, nacht: MANN, tourist: MANN, tourist2: MANN, fan: MANN, dirigent: MANN, taucher: MANN, kurier: MANN, jeans: FRAU, oma: FRAU, pflege: FRAU, ski: FRAU, touristin: FRAU, fan2: FRAU, bergsteiger: FRAU, lockenwickler: FRAU, kuh: KUH };
  const RANG = [1, 2, 3, 0], PAUSE = [2.6, 1.2, 0.2, 3.5];      // Vorrang und Abstand je Stufe
  let redet = -9, wartet = null;
  function stimme(G, stufe) {
    if (!G || state.stumm || state.demo || (G.laute ||= new Set()).has(stufe)) return; G.laute.add(stufe);
    if (!wartet || RANG[stufe] >= RANG[wartet.stufe]) wartet = { G, stufe, bis: state.zeit + (stufe ? 1.6 : 0.8) };
  }
  function stimmenTakt() {
    if (!wartet) return; const { G, stufe, bis } = wartet; if (state.zeit > bis || (G.geht && stufe < 2)) { wartet = null; return; } if (state.zeit - redet < PAUSE[stufe]) return;
    redet = state.zeit; wartet = null; ton((STIMME[G.name] || MANN)[stufe], { laut: [0.6, 0.85, 0.95, 0.55][stufe], hoehe: 0.96 + 0.02 * (G.nr % 5) }, 0);
  }
  let klGrill = null, klStrasse = null, klSauce = null, klRauch = null;
  function kulissenAn() {
    kulissenAus();
    klGrill = klang()?.kulisse?.("doener.grill", { laut: 0.5 }) || null;
    klStrasse = klang()?.kulisse?.("doener.strasse", { laut: 0.5 }) || null;
    klSauce = klang()?.kulisse?.("doener.sauce", { laut: 0 }) || null;
    klRauch = klang()?.kulisse?.("doener.rauch", { laut: 0 }) || null;
  }
  function kulissenAus() { for (const k of [klGrill, klStrasse, klSauce, klRauch]) k?.stop?.(); klGrill = klStrasse = klSauce = klRauch = null; }
  function kulissenTakt(S) {
    if (!klGrill && !klStrasse) return;
    const offen = !state.endet;
    klSauce?.laut?.(offen && S.sauce.some(Boolean) ? 0.7 : 0);
    let r = 0; for (let i = 0; i < 2; i += 1) if (S.grill[i] >= 0) r = Math.max(r, clamp((S.tick - S.grill[i] - K.RAUCH) / (K.SCHWARZ - K.RAUCH), 0, 1));
    klRauch?.laut?.(offen ? r * 0.8 : 0);
    klGrill?.laut?.(offen ? 0.42 + 0.14 * S.grill.filter((x) => x >= 0).length : 0.12);
    klStrasse?.laut?.(offen ? 0.5 : 0.12);
  }

  // ---------------------------------------------------------------------------
  // Der Plan: wo auf dem Bildschirm was steht (CSS-Pixel)
  // ---------------------------------------------------------------------------
  /*
   * Hoch, von oben nach unten: das Fenster mit Bons und Leuten, links davor
   * der Spiess, rechts das Brett; die fünf Behälter, darunter die Rohware,
   * und unten beim Daumen Brotgrill, Packplatz und Saucen.
   * Quer: links der Spiess, daneben Rohware und Brett, rechts oben die
   * Behälter und darunter Brotgrill, Packplatz und Saucen.
   *
   * Die Bühne (buehne-hoch, buehne-quer) ist ein Bild. Fest bleibt, was eine
   * Form hat – Grill, Tropfblech, Sims –, gestreckt wird nur glatter Stahl.
   */
  const R = (x, y, w, h) => ({ x, y, w, h, mx: x + w / 2, my: y + h / 2, u: y + h });
  const HB = { w: 1200, h: 2150, haube: 150, arm: 184, sims: 822, kante: 1212, stahl: 1290, links: 640, spiess: [348, 262, 330] };
  const QB = { w: 2200, h: 1228, fenster: 22, sims: 524, lippe: 640, stahl: 752, kante: 1196, links: 690, rechts: 1880, spiess: [350, 128, 330] };
  const SPV = 900 / 465;    // Höhe durch Breite der Fleischrolle
  function planen(W, H, oben, unten) {
    const hoch = H > W * 1.02, o = { W, H, hoch, oben };
    if (hoch) {
      const B = W, frei = H - oben, k = clamp((frei / B - 1.5) / 0.5, 0, 1), s = B / 1200 * lerp(0.8, 0.97, k);
      const hB = B / 5 * 0.93, hR = B * lerp(0.118, 0.155, k), hA = (HB.kante - HB.sims) * s, rest = frei - 4 - hA - hB - hR, hP = Math.min(rest * lerp(0.44, 0.48, k), B * 0.76), hF = rest - hP;
      o.B = B; o.s = s; o.yF = oben + 4; o.sims = o.yF + hF; o.o = o.sims - HB.sims * s; o.boden = o.sims + hA;
      const yR = o.boden + hB, yP = yR + hR, uP = H - unten;
      const xl = 512 * s; o.fenster = R(0, o.yF, W, hF); o.platzB = (B - xl) / 4; o.platz = [0, 1, 2, 3].map((i) => xl + o.platzB * (i + 0.5) - 1); o.uebereinander = true;
      o.brett = R(B * 0.455, o.sims + hA * 0.1, B * 0.54, hA * 0.92); o.brettB = Math.min(o.brett.w * 0.97, o.brett.h * 0.98 * 1000 / 534); o.brettU = o.boden - 5 * s;
      o.behaelter = [0, 1, 2, 3, 4].map((i) => R(B * i / 5, o.boden + 2, B / 5, hB)); o.beB = B / 5 * 0.985;
      o.roh = [0, 1, 2, 3, 4].map((i) => (i ? R(B * i / 5, yR, B / 5, hR) : null)); o.rohH = hR * 0.88;
      o.packzone = R(0, yP, B, uP - yP); const pH = uP - yP, base = uP - clamp(pH * 0.05, 6, 22);
      const gw = Math.min(B * 0.315, pH * 0.95); o.grill = { x: B * 0.162, u: base, w: gw };
      o.grillplatz = [0, 1].map((i) => R(B * 0.158 * i + 1, base - gw * 0.72, B * 0.158, gw * 0.72 + uP - base));
      o.tee = R(0, yP, B * 0.3, Math.max(20, base - gw * 0.72 - yP));
      o.doener = Math.min(B * 0.42, pH * 0.86); o.pack = R(B * 0.322, yP, B * 0.385, pH); o.packX = B * 0.51; o.packU = base - o.doener * 0.17;
      const hF2 = Math.min(pH * 0.56, B * 0.29); o.flascheH = hF2; o.saucen = [0, 1, 2].map((i) => R(B * (0.715 + 0.095 * i), base - hF2 * 1.12, B * 0.095, hF2 * 1.12 + uP - base)); o.flascheU = base;
      const mr = clamp(B * 0.045, 15, 34); o.muell = R(B * 0.9 - mr, yP + Math.max(2, (base - hF2 * 1.12 - yP) / 2 - mr), mr * 2, mr * 2);
      o.spiess = R(20 * s, o.o + 200 * s, 600 * s, (HB.kante - 200) * s); const [sx, sy, sw] = HB.spiess; o.rolle = R((sx - sw / 2) * s, o.o + sy * s, sw * s, sw * s * SPV);
      // Die Bons hängen oben im Fenster über ihren Leuten.
      o.bonB = Math.min(o.platzB - 4, 150); o.bonSp = o.bonB > 104 ? 3 : 2; o.bonH = o.bonSp === 3 ? o.bonB * 0.78 : Math.min(o.bonB * 1.42, hF * 0.46); o.bonX = o.platz.map((x) => x); o.bonY = o.yF;
      o.leuteH = Math.min(hF - o.bonH * 0.94, o.platzB * 2.15);
    } else {
      const s = Math.min(H / QB.h, W / 1880); o.B = W; o.s = s; o.o = H - QB.h * s; o.yF = Math.max(oben + 3, o.o + QB.fenster * s); o.sims = o.o + QB.sims * s; o.boden = o.o + QB.stahl * s;
      const hF = o.sims - o.yF; o.fenster = R(0, o.yF, W, o.sims - o.yF + (QB.lippe - QB.sims) * s);
      const xl = 535 * s, xr = W - (QB.w - 1945) * s; o.platzB = (xr - xl) / 4; const mitte = [0, 1, 2, 3].map((i) => xl + o.platzB * (i + 0.5));
      const xA = 672 * s, y0 = o.o + 652 * s, uP = H - Math.max(unten, 30 * s), hh = uP - y0, wA = (W - xA) * 0.27, xB = xA + wA + W * 0.008, wB = W - xB - W * 0.008;
      const hR = Math.min(hh * 0.27, wA * 0.26); o.roh = [0, 1, 2, 3, 4].map((i) => (i ? R(xA + wA * (i - 1) / 4, y0, wA / 4, hR) : null)); o.rohH = hR * 0.92;
      o.brett = R(xA, y0 + hR + 2, wA, hh - hR - 2); o.brettB = Math.min(o.brett.w * 0.99, o.brett.h * 0.98 * 1000 / 534); o.brettU = o.brett.y + o.brett.h / 2 + o.brettB * 0.267;
      const cw = wB / 5, hB = Math.min(cw * 0.93, hh * 0.46); o.beB = hB / 0.93 * 0.985; o.behaelter = [0, 1, 2, 3, 4].map((i) => R(xB + cw * i, y0, cw, hB));
      const yP = y0 + hB + 4, pH = uP - yP, base = uP - 3; o.packzone = R(xB, yP, wB, pH);
      const gw = Math.min(wB * 0.25, pH * 1.5); o.grill = { x: xB + wB * 0.125, u: base, w: gw }; o.grillplatz = [0, 1].map((i) => R(xB + wB * 0.125 * i, yP, wB * 0.125, pH));
      o.doener = Math.min(wB * 0.34, pH * 0.92); o.pack = R(xB + wB * 0.255, yP, wB * 0.35, pH); o.packX = xB + wB * 0.43; o.packU = base - o.doener * 0.14;
      o.flascheH = Math.min(pH * 0.94, wB * 0.24); o.flascheU = base; o.saucen = [0, 1, 2].map((i) => R(xB + wB * (0.61 + 0.09 * i), yP, wB * 0.09, pH));
      const mr = clamp(pH * 0.2, 14, 34); o.muell = R(xB + wB * 0.94 - mr, base - mr * 2, mr * 2, mr * 2); o.tee = R(xB + wB * 0.885, yP, wB * 0.115, pH - mr * 2 - 4);
      o.spiess = R(60 * s, o.o + 60 * s, 590 * s, 1040 * s); const [sx, sy, sw] = QB.spiess; o.rolle = R((sx - sw / 2) * s, o.o + sy * s, sw * s, sw * s * SPV);
      if (o.platzB > hF * 0.95) {
        // Flaches Fenster (Handy quer): Der Bon hängt neben seinem Gast.
        o.uebereinander = false; o.leuteH = Math.min(hF * 1.0, o.platzB * 1.05); o.bonH = Math.min(hF - 2, o.platzB * 0.66); o.bonB = Math.min(o.bonH / 1.32, o.platzB * 0.52); o.bonSp = 2; o.bonY = o.yF; const bk = Math.min(o.platzB - o.bonB, o.leuteH * 0.62);
        o.platz = mitte.map((x) => x - o.bonB / 2); o.bonX = mitte.map((x) => x + bk / 2);
      } else {
        o.uebereinander = true; o.platz = mitte; o.bonX = mitte; o.bonB = Math.min(o.platzB - 10, hF * 0.46, 330); o.bonSp = 3; o.bonH = o.bonB * 0.74; o.bonY = o.yF; o.leuteH = Math.min(hF - o.bonH * 0.9, o.platzB * 1.7);
      }
    }
    const G = o.grill, lb = G.w * 0.394; o.laib = lb; o.laibOrt = [0, 1].map((i) => ({ x: G.x + (i ? 1 : -1) * G.w * 0.197, y: G.u - G.w * 0.215 }));
    o.platzM = [0, 1, 2, 3].map((i) => (o.uebereinander ? o.platz[i] : (o.platz[i] + o.bonX[i]) / 2));
    o.brettMitte = { x: o.brett.mx - o.brettB * 0.06, y: o.brettU - o.brettB * 0.27 }; o.stueck = o.brettB * 0.42;
    o.kopfY = o.sims - o.leuteH * 0.92; o.strasseY = hoch ? o.yF : Math.max(0, o.o);
    return o;
  }

  function buildPlatz() {
    const platz = shell.el("div", "dnr-platz"); feld = shell.el("div", "dnr-feld");
    canvas = document.createElement("canvas"); canvas.className = "dnr-canvas"; canvas.setAttribute("aria-hidden", "true"); g = canvas.getContext("2d", { alpha: false });
    feld.append(canvas); platz.append(feld); return platz;
  }
  // Der Satz vor dem Start: hoch über dem Brot, quer auf dem Sims – nie vor Bon und Gast.
  function satzStellen() {
    if (!promptEl) return; const st = promptEl.style, li = 535 * L.s, re = L.W - 255 * L.s;
    if (L.hoch) { st.top = `${Math.round(L.packU - L.doener * 0.74)}px`; st.transform = "translate(-50%, -100%)"; st.left = st.maxWidth = ""; }
    else { st.top = `${Math.round((L.sims + L.fenster.u) / 2)}px`; st.left = `${Math.round((li + re) / 2)}px`; st.maxWidth = `${Math.round(re - li - 12)}px`; st.transform = "translate(-50%, -50%)"; }
  }
  let sicher = null;
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(200, feld.clientWidth), cssH = Math.max(200, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2.5);
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    if (sicher === null) sicher = parseFloat(getComputedStyle(host).getPropertyValue("--safe-bottom")) || 0;
    Object.assign(view, { cssW, cssH, dpr, frei }); const pw = Math.round(cssW * dpr), ph = Math.round(cssH * dpr);
    if (canvas.width !== pw) canvas.width = pw; if (canvas.height !== ph) canvas.height = ph;
    griffe.clear(); zieht = null;
    // Eine neue Runde auf demselben Bildschirm behält, was schon gemalt ist –
    // sonst ruckelte das Zurückspulen beim Zuschauen.
    const mass = [cssW, cssH, dpr, frei, sicher].join(); if (mass === view.mass) return; view.mass = mass;
    L = planen(cssW, cssH, frei, Math.max(4, sicher * 0.6)); satzStellen();
    vorrat.clear(); vorratPunkte = 0; ebenen.clear(); spiessBild = null; packBild.key = "";
    for (const M1 of [saebel, klinge]) M1.sx = undefined;
    for (const p of TEILE) p.leben = 0; flug = [];
  }

  // ---------------------------------------------------------------------------
  // Vorgemalte Ebenen: Strasse, Bühne, Rollladen
  // ---------------------------------------------------------------------------
  const ebenen = new Map();
  function ebene(name, w, h, m) {
    let c = ebenen.get(name); if (c) return c;
    c = leinwand(w * view.dpr, h * view.dpr); const q = c.getContext("2d"); q.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); q.imageSmoothingQuality = "high"; m(q, w, h); ebenen.set(name, c); return c;
  }
  const ZEITEN = ["mittag", "abend", "nacht", "schnee"];
  const zeitDa = (z) => { for (let i = z; i >= 0; i -= 1) if (da(`strasse-${ZEITEN[i]}`)) return i; return 0; };
  // Wie das Strassenbild im Fenster liegt: x, y, Breite und Höhe.
  function strassenOrt() { const F = L.fenster, v = 1900 / 806; let h = L.hoch ? F.h * 1.2 : F.u * 1.12, w = h * v; if (w < L.W) { w = L.W; h = w / v; } const y = L.hoch ? L.sims - h * 0.93 : clamp(L.kopfY + L.leuteH * 0.12 - h * 0.46, F.u - h, Math.min(0, L.o)); return { x: L.hoch ? L.W * 0.55 - w * 0.55 : (L.W - w) * 0.55, y, w, h }; }
  const ebStrasse = (z) => ebene(`strasse${z}`, L.W, L.fenster.u - L.strasseY, (q, w, h) => { const O = strassenOrt(), b = quelle.get(`strasse-${ZEITEN[z]}`); q.fillStyle = "#1a1512"; q.fillRect(0, 0, w, h); if (b) q.drawImage(b, O.x, O.y - L.strasseY, O.w, O.h); });
  const KUEHL = ["", "rgba(255,120,50,0.07)", "rgba(16,20,80,0.24)", "rgba(24,44,110,0.2)"];
  // Die Bühne mit allem, was fest darauf steht. Das Fenster bleibt frei.
  const ebBuehne = (z) => ebene(`buehne${z}`, L.W, L.H, (q, w, h) => {
    const s = L.s, o = L.o, N = L.hoch ? HB : QB, b = quelle.get(L.hoch ? "buehne-hoch" : "buehne-quer"); if (!b) return;
    // Ein Rechteck der Vorlage in ein Rechteck des Bildschirms
    const auf = (x0, y0, x1, y1, X0, Y0, X1, Y1) => { if (X1 - X0 > 0 && Y1 - Y0 > 0) q.drawImage(b, x0, y0, x1 - x0, y1 - y0, X0, Y0, X1 - X0, Y1 - Y0); };
    // Spalten: links fest, rechts gestreckt (quer: ganz rechts wieder fest)
    const spalten = L.hoch ? [[0, N.links, 0, N.links * s], [N.links, N.w, N.links * s, w]] : [[0, N.links, 0, N.links * s], [N.links, N.rechts, N.links * s, w - (N.w - N.rechts) * s], [N.rechts, N.w, w - (N.w - N.rechts) * s, w]];
    const zeilen = L.hoch
      ? [[0, 2, 0, L.yF - N.haube * s], [0, N.haube, L.yF - N.haube * s, L.yF], [N.haube, N.arm, L.yF, o + N.arm * s], [N.arm, N.stahl, o + N.arm * s, o + N.stahl * s], [N.stahl, N.h, o + N.stahl * s, h]]
      : [[0, 2, 0, o], [0, N.h, o, o + N.h * s]];
    const p = 1 / view.dpr, ganz = (v) => Math.round(v * view.dpr) * p;
    for (const [y0, y1, Y0, Y1] of zeilen) for (const [x0, x1, X0, X1] of spalten) auf(x0, y0, x1, y1, ganz(X0), ganz(Y0), ganz(X1), ganz(Y1));
    // Was auf der Theke steht
    setz(q, "brett", L.brett.mx, L.brettU, L.brettB, 0.42);
    for (let i = 0; i < 5; i += 1) { const V = L.behaelter[i]; schattenAuf(q, V.mx, V.y + L.beB * 0.926, L.beB, 0.3); setz(q, "behaelter", V.mx, V.y + L.beB * 0.463, L.beB); }
    setz(q, "papier", L.packX, L.packU - L.doener * 0.17, L.doener * 1.26, 0.28); setz(q, "brotgrill", L.grill.x, L.grill.u, L.grill.w, 0.5);
    // Der Abwurf: ein Loch im Stahl mit blankem Rand
    const M0 = L.muell, r = M0.w / 2; oval(q, M0.mx, M0.my, r, r * 0.8); q.fillStyle = verlauf(q, M0.x, M0.y, M0.x + M0.w, M0.u, "#f1f3f6", "#8b9198", "#c9ced4"); q.fill(); oval(q, M0.mx, M0.my + r * 0.05, r * 0.8, r * 0.61); q.fillStyle = verlauf(q, 0, M0.y, 0, M0.u, "#0c0d10", "#3c4046"); q.fill();
    if (KUEHL[z]) { q.globalCompositeOperation = "source-atop"; q.fillStyle = KUEHL[z]; q.fillRect(0, 0, w, h); q.globalCompositeOperation = "source-over"; }
  });
  const ebLaden = () => ebene("laden", L.W, L.fenster.h + 8, (q, w, h) => {
    const b = quelle.get("rollladen"); q.fillStyle = "#4a4d55"; q.fillRect(0, 0, w, h); if (b) q.drawImage(b, 0, 0, w, h); q.fillStyle = "#23252b"; q.fillRect(0, h - 7, w, 7); q.fillStyle = "rgba(255,255,255,0.25)"; q.fillRect(0, h - 7, w, 1.4);
    // Ein Karton am Rollladen
    const x = L.hoch ? w * 0.7 : w * 0.56, gr = clamp(h * 0.09, 13, 34); q.save(); q.translate(x, h * 0.52); q.rotate(-0.045); q.font = `800 ${gr}px ${SATZ}`; const bw = q.measureText("Feierabend").width + gr * 1.7, bh = gr * 2.1; q.fillStyle = "rgba(0,0,0,0.35)"; q.fillRect(-bw / 2 + 3, -bh / 2 + 4, bw, bh); q.fillStyle = verlauf(q, 0, -bh / 2, 0, bh / 2, "#d9b27c", "#c59a62"); q.fillRect(-bw / 2, -bh / 2, bw, bh); q.fillStyle = "#3a2412"; q.textAlign = "center"; q.textBaseline = "middle"; q.fillText("Feierabend", 0, gr * 0.06); q.restore();
  });

  // ---------------------------------------------------------------------------
  // Teilchen, Fliegendes, Zahlen
  // ---------------------------------------------------------------------------
  const SATZ = "\"Inter\", system-ui, -apple-system, \"Segoe UI\", sans-serif";
  const DAMPF = 0, FUNKE = 1, SAFT = 2, RAUCH = 3, STUECK = 4;
  const TEILE = Array.from({ length: 170 }, () => ({ leben: 0 })); let teilNr = 0;
  function staub(art, x, y, vx, vy, leben, r, o = null) { if (state.stumm) return; teilNr = (teilNr + 1) % TEILE.length; const p = TEILE[teilNr]; p.art = art; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.leben = p.max = leben; p.r = r; p.farbe = o?.farbe || ""; p.name = o?.name || ""; p.dreh = Math.random() * TAU; p.vd = (Math.random() - 0.5) * 14; p.boden = o?.boden || 1e9; }
  const bDampf = weichBild("rgba(255,255,255,0.42)", "rgba(255,255,255,0.16)", "rgba(255,255,255,0)"), bRauch = weichBild("rgba(40,36,36,0.7)", "rgba(46,42,40,0.3)", "rgba(46,42,40,0)"), bGlut = weichBild("rgba(255,190,90,0.9)", "rgba(255,110,30,0.35)", "rgba(255,80,10,0)");
  function teileTakt(dt) {
    for (const p of TEILE) {
      if (p.leben <= 0) continue; p.leben -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.art === SAFT || p.art === STUECK) { p.vy += L.B * 2.6 * dt; p.dreh += p.vd * dt; if (p.y > p.boden) { p.y = p.boden; p.vy *= -0.2; p.vx *= 0.4; p.vd *= 0.3; } } else if (p.art === FUNKE) { p.vy += 40 * dt; p.vx *= 1 - 1.5 * dt; } else { p.vx += Math.sin(state.zeit * 2 + p.r) * 6 * dt; p.vy *= 1 - 0.5 * dt; }
    }
  }
  function zeichneTeile(vorne) {
    for (const p of TEILE) {
      if (p.leben <= 0) continue; const k = p.leben / p.max, wolke = p.art === DAMPF || p.art === RAUCH; if (wolke === vorne) continue;
      if (wolke) { const r = p.r * (1.9 - 0.9 * k), a = Math.min(1, (1 - k) * 5) * k; g.globalAlpha = a * (p.art === DAMPF ? 0.55 : 0.8); g.drawImage(p.art === DAMPF ? bDampf() : bRauch(), p.x - r, p.y - r, r * 2, r * 2); }
      else if (p.art === FUNKE) { g.globalAlpha = Math.min(1, k * 2); g.fillStyle = k > 0.5 ? "#ffe3a0" : "#ff9a3c"; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); }
      else if (p.art === STUECK) teil(p.name, p.x, p.y, p.r * 2, { dreh: p.dreh, a: Math.min(1, k * 4) });
      else { g.globalAlpha = Math.min(1, k * 3); g.fillStyle = p.farbe; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  }
  // Was von einem Ort zum andern fliegt: Portionen, Rohware, der fertige Döner.
  let flug = [];
  function fliegt(name, x0, y0, x1, y1, b0, b1, dauer, o = {}) { if (state.stumm) { o.nach?.(); return; } flug.push({ name, x0, y0, x1, y1, b0, b1, dauer, t0: state.zeit + (o.spaet || 0), hoch: o.hoch ?? L.B * 0.08, dreh: o.dreh || 0, nach: o.nach || null, mitte: o.mitte || 0 }); }
  function zeichneFlug() {
    if (!flug.length) return; const alt = flug; flug = [];
    for (const f of alt) {
      const k = (state.zeit - f.t0) / f.dauer; if (k < 0) { flug.push(f); continue; } if (k >= 1) { f.nach?.(); continue; }
      const x = lerp(f.x0, f.x1, k), y = lerp(f.y0, f.y1, k) - Math.sin(k * Math.PI) * f.hoch, b = lerp(f.b0, f.b1, k);
      teil(f.name, x, y, b, { von: Math.max(f.b0, f.b1), dreh: f.dreh * k || 0.001 }); flug.push(f);
    }
  }
  let zahlen = [];
  function zahl(text, x, y, gr, farbe, dauer = 1.2, spaet = 0) { if (!state.stumm) zahlen.push({ text, x, y, gr, farbe, dauer, t0: state.zeit + spaet }); }
  function schrift(text, x, y, gr, farbe, rand = "", gewicht = 800) {
    g.font = `${gewicht} ${gr}px ${SATZ}`; g.textAlign = "center"; g.textBaseline = "middle";
    if (rand) { g.lineJoin = "round"; g.lineWidth = gr * 0.26; g.strokeStyle = rand; g.strokeText(text, x, y); } g.fillStyle = farbe; g.fillText(text, x, y);
  }
  function zeichneZahlen() {
    zahlen = zahlen.filter((z) => state.zeit - z.t0 < z.dauer);
    for (const z of zahlen) { const k = (state.zeit - z.t0) / z.dauer; if (k < 0) continue; g.globalAlpha = clamp((1 - k) * 3, 0, 1); schrift(z.text, z.x, z.y - z.gr * 1.5 * raus(k), z.gr * (0.7 + 0.3 * raus(k * 5)), z.farbe, "rgba(34,16,6,0.88)", 900); }
    g.globalAlpha = 1;
  }
  // Etwas schüttelt den Kopf: Behälter leer, Brot noch blass …
  const wackel = new Map();
  const ruettle = (was) => { if (!state.stumm) wackel.set(was, state.zeit); };
  const wackelt = (was) => { const t = state.zeit - (wackel.get(was) ?? -9); return t > 0.34 ? 0 : Math.sin(t * 46) * 4.5 * (1 - t / 0.34); };
  const neuSeit = new Map();

  // ---------------------------------------------------------------------------
  // Der Rand: was auf der Strasse vorbeikommt (reine Schau, hinter den Leuten)
  // ---------------------------------------------------------------------------
  // b Breite und v Höhe der Räder im Strassenbild, t Bildbreiten je Sekunde,
  // z in welchen Tageszeiten, w wie stark es beim Gehen wippt.
  const SCHAU = [
    { n: "rasantin", b: 0.27, v: 0.68, t: 0.34, z: [0, 1], w: 0.004, klang: "" }, { n: "hutjagd", b: 0.34, v: 0.66, t: 0.3, z: [0, 1], w: 0.03, klang: "" },
    { n: "taube", b: 0.075, v: 0, t: 0.05, z: [0, 1], w: 0.05, klang: "" }, { n: "kuh-weide", b: 0.4, v: 0.68, t: 0.1, z: [1], w: 0.02, klang: "" }, { n: "hund", b: 0.22, v: 0.72, t: 0.46, z: [0, 1, 2], w: 0.05, klang: "doener.hund" },
    { n: "putzwagen", b: 0.4, v: 0.68, t: 0.11, z: [2], w: 0.004, klang: "" }, { n: "samichlaus-toeffli", b: 0.34, v: 0.7, t: 0.26, z: [3], w: 0.006, klang: "doener.toeffli" }, { n: "trychler", b: 0.62, v: 0.68, t: 0.07, z: [3], w: 0.022, klang: "doener.trychler" },
  ];
  let schau = null, schauNaechste = 4, schauLetzte = "", schauZahl = 0, car = null;
  function schauTakt(dt, S) {
    if (state.endet) { return; }
    if (car) { const alt = car.t; car.t += dt; if (alt < 2.7 && car.t >= 2.7) ton("doener.cartuer", { laut: 0.6 }, 0); }
    if (schau) { schau.x -= schau.d.t * dt * schau.h; if (schau.x < -schau.d.b * schau.h) schau = null; }
    else if (!car || car.t > 9) {
      schauNaechste -= dt; if (schauNaechste > 0) return;
      const z = kern.wuerfel((S.W.saat ^ Math.imul(schauZahl + 1, 0x2545f491)) >>> 0), O = strassenOrt(), l = SCHAU.filter((d) => d.z.includes(state.licht) && d.n !== schauLetzte && da(d.n)); schauZahl += 1; schauNaechste = 5 + 6 * z(); if (!l.length) return;
      const d = l[Math.floor(z() * l.length)]; schauLetzte = d.n; schau = { d, h: O.h, x: L.W + d.b * O.h * 0.55 }; if (d.klang) ton(d.klang, { laut: 0.5 }, 0);
    }
  }
  function zeichneSchau() {
    const O = strassenOrt();
    if (schau && schau.d.v) { const { d, x } = schau; teil(d.n, x, O.y + O.h * d.v - Math.abs(Math.sin(state.zeit * (d.w > 0.015 ? 9 : 23))) * d.w * O.h * 0.35, d.b * O.h, { ton: state.licht }); }
    // Der Reisecar fährt vor, hält, macht die Tür auf und fährt wieder.
    if (car) { const b = O.h * 0.86, X = L.W * (L.hoch ? 0.66 : 0.6), k = raus(car.t / 2.4), ab = weich((car.t - 9.5) / 3), x = lerp(L.W + b * 0.6, X, k) - ab * (X + b * 0.6); if (ab >= 1) car = null; else teil(car.t > 2.7 && car.t < 9.2 ? "car2" : "car", x, O.y + O.h * 0.66 + (k < 1 || ab ? Math.sin(state.zeit * 26) * 0.5 : 0), b, { ton: state.licht }); }
  }
  // Schnee fällt vor dem Fenster.
  const FLOCKEN = Array.from({ length: 46 }, (_, i) => { const z = kern.wuerfel((i * 7919 + 3) >>> 0); z(); return { x: z(), y: z(), v: 0.10 + 0.14 * z(), r: 0.7 + 1.5 * z(), p: z() * 7 }; });
  function zeichneSchnee(a) { const F = L.fenster; g.fillStyle = "#ffffff"; g.globalAlpha = 0.85 * a; g.beginPath(); for (const f of FLOCKEN) { const y = (f.y + state.zeit * f.v) % 1, x = (f.x + Math.sin(state.zeit * 0.7 + f.p) * 0.02 + 1) % 1; const r = f.r * (0.62 + L.B / 2200), X = x * F.w, Y = F.y + y * F.h; g.moveTo(X + r, Y); g.arc(X, Y, r, 0, TAU); } g.fill(); g.globalAlpha = 1; }

  // ---------------------------------------------------------------------------
  // Die Bons
  // ---------------------------------------------------------------------------
  // Das Zeichen einer Sauce, wie auf der Flasche: Glas, Blatt, Chili.
  function zeichen(q, i, x, y, r) {
    q.save(); q.translate(x, y); q.lineJoin = q.lineCap = "round"; q.fillStyle = q.strokeStyle = "#ffffff";
    if (i === 0) { q.beginPath(); q.moveTo(-r * 0.85, -r * 0.75); q.lineTo(r * 0.85, -r * 0.75); q.lineTo(0, r * 0.2); q.closePath(); q.fill(); q.lineWidth = r * 0.24; q.beginPath(); q.moveTo(0, 0); q.lineTo(0, r * 0.85); q.moveTo(-r * 0.48, r * 0.88); q.lineTo(r * 0.48, r * 0.88); q.stroke(); }
    else if (i === 1) { q.beginPath(); q.moveTo(-r * 0.75, r * 0.8); q.bezierCurveTo(-r * 1.05, -r * 0.7, r * 0.3, -r * 1.05, r * 0.92, -r * 0.88); q.bezierCurveTo(r, r * 0.2, r * 0.3, r * 0.95, -r * 0.75, r * 0.8); q.closePath(); q.fill(); q.strokeStyle = SAUCE[1].bon; q.lineWidth = r * 0.15; q.beginPath(); q.moveTo(-r * 0.7, r * 0.75); q.lineTo(r * 0.45, -r * 0.42); q.stroke(); }
    else { q.beginPath(); q.moveTo(-r * 0.4, -r * 0.62); q.bezierCurveTo(r * 0.95, -r * 0.85, r, r * 0.7, -r * 0.62, r * 0.92); q.bezierCurveTo(r * 0.2, r * 0.42, 0, 0, -r * 0.4, -r * 0.62); q.closePath(); q.fill(); q.lineWidth = r * 0.22; q.beginPath(); q.moveTo(-r * 0.36, -r * 0.62); q.lineTo(-r * 0.72, -r * 0.98); q.stroke(); }
    q.restore();
  }
  // Eine Bestellung: sechs Plätze, immer am selben Ort, in der Reihenfolge der
  // Behälter – Fleisch, Salat, Tomaten, Zwiebeln, Mais, Sauce. Was nicht
  // hineinsoll, ist durchgestrichen; was es noch gar nicht gibt, bleibt leer.
  function bonFelder(q, b, offen, x, y, w, h) {
    const sp = L.bonSp, ze = 6 / sp, fw = w / sp, fh = h / ze;
    const bild = (name, cx, cy, gr) => { const B = quelle.get(name); if (!B) return; const v = B.naturalHeight / B.naturalWidth, bw = Math.min(gr, gr / v); q.drawImage(B, cx - bw / 2, cy - bw * v / 2, bw, bw * v); };
    q.imageSmoothingQuality = "high";
    for (let i = 0; i < 5; i += 1) {
      const cx = x + fw * ((i % sp) + 0.5), cy = y + fh * (Math.floor(i / sp) + 0.5), gr = Math.min(fw, fh * 1.06) * 1.02; if (!(offen & (1 << i))) continue;
      const will = i ? b.g & (1 << (i - 1)) : b.f > 0;
      if (will) {
        if (!i && b.f > 1) { bild("p-fleisch2", cx - fw * 0.1, cy - fh * 0.1, gr * 0.86); bild("p-fleisch1", cx + fw * 0.08, cy + fh * 0.08, gr * 0.86); const r = gr * 0.29, bx = cx + fw * 0.26, by = cy + fh * 0.2; oval(q, bx, by, r, r); q.fillStyle = "#1f1410"; q.fill(); q.font = `900 ${r * 1.2}px ${SATZ}`; q.textAlign = "center"; q.textBaseline = "middle"; q.fillStyle = "#ffffff"; q.fillText("2×", bx, by + r * 0.06); }
        else bild(`p-${PORTION[i]}1`, cx, cy, gr);
      } else {
        q.globalAlpha = 0.34; bild(`p-${PORTION[i]}1`, cx, cy, gr * 0.86); q.globalAlpha = 1; q.lineCap = "round"; const dx = fw * 0.36, dy = Math.min(fh * 0.36, dx);
        for (const [f, l] of [["#fffdf6", 0.2], ["#c41f16", 0.115]]) { q.strokeStyle = f; q.lineWidth = Math.max(2, gr * l); q.beginPath(); q.moveTo(cx - dx, cy + dy); q.lineTo(cx + dx, cy - dy); q.stroke(); }
      }
    }
    if (offen & 32) {
      const l = [0, 1, 2].filter((i) => b.s & (1 << i)), cx = x + fw * (sp - 0.5), cy = y + fh * (ze - 0.5), r = Math.min(fw, fh) * (l.length > 1 ? 0.3 : 0.42);
      if (!l.length) { q.strokeStyle = "rgba(90,70,50,0.45)"; q.lineWidth = 2; q.lineCap = "round"; q.beginPath(); q.moveTo(cx - r * 0.5, cy); q.lineTo(cx + r * 0.5, cy); q.stroke(); }
      l.forEach((i, k) => { const ox = l.length > 1 ? (k ? 1 : -1) * r * 0.76 : 0, oy = l.length > 1 ? (k ? 1 : -1) * r * 0.5 : 0; oval(q, cx + ox, cy + oy, r, r); q.fillStyle = SAUCE[i].bon; q.fill(); zeichen(q, i, cx + ox, cy + oy, r * 0.62); });
    }
  }
  function bonMalen(q0, zeigt, offen) {
    const w = L.bonB, h = L.bonH, key = `bon|${q0.nr}|${zeigt}|${q0.offen.length}|${offen}|${q0.kunde.bon[0].g}${q0.kunde.bon[0].s}`; const alt = geholt(key); if (alt) return alt;
    const zwei = q0.offen.length > 1, c = leinwand((w + 6) * view.dpr, (h + 6) * view.dpr), q = c.getContext("2d"); q.scale(view.dpr, view.dpr);
    const papier = (x, y, f1, f2) => { const n = Math.max(8, Math.round(w / 7)); q.beginPath(); q.moveTo(x, y); q.lineTo(x + w, y); q.lineTo(x + w, y + h - 3); for (let i = n; i >= 0; i -= 1) q.lineTo(x + w * i / n, y + h - (i % 2 ? 0 : 3.5)); q.closePath(); q.fillStyle = verlauf(q, 0, y, 0, y + h, f1, f2); q.fill(); };
    // Der zweite Zettel des Kuriers schaut dahinter hervor.
    if (zwei) papier(5, 5, "#d9cdb4", "#cdbf9f");
    papier(0, 0, "#f3ecdc", "#fffdf7");
    const kopf = Math.max(9, h * 0.12);
    if (!zeigt) { q.font = `900 ${h * 0.5}px ${SATZ}`; q.textAlign = "center"; q.textBaseline = "middle"; q.fillStyle = "rgba(80,50,30,0.4)"; q.fillText("?", w / 2, kopf + (h - kopf) * 0.5); }
    else bonFelder(q, q0.offen[0], offen, 2, kopf, w - 4, h - kopf - 4);
    if (zwei) { const r = Math.max(8, w * 0.12); oval(q, w - r * 0.6, h - r * 0.7, r, r); q.fillStyle = "#1f1410"; q.fill(); q.font = `900 ${r * 1.1}px ${SATZ}`; q.textAlign = "center"; q.textBaseline = "middle"; q.fillStyle = "#fff"; q.fillText("+1", w - r * 0.6, h - r * 0.66); }
    return merken(key, c);
  }
  const geduldFarbe = (k) => (k > 0.62 ? "#3f9b3a" : k > 0.36 ? "#ee9a14" : "#d62a1c");
  let zielt = -1;
  function zeichneBons(S) {
    const y0 = L.bonY, w = L.bonB;
    g.fillStyle = "#3a3e45"; g.fillRect(0, y0 - 3, L.W, 5); g.fillStyle = "rgba(255,255,255,0.4)"; g.fillRect(0, y0 - 3, L.W, 1.2);
    for (let p = 0; p < K.PLAETZE; p += 1) {
      const q = S.platz[p]; if (!q) continue;
      const k = clamp(q.rest / q.max, 0, 1), zeigt = S.tick >= q.zeigt, da1 = raus((S.tick - q.da) / HZ / 0.3), x = L.bonX[p] - w / 2 + wackelt(`bon${p}`), y = y0 - (1 - da1) * L.bonH, eng = k < 0.2 && !state.endet && !ruhig() ? Math.sin(state.zeit * 30) * 0.02 : 0;
      g.save(); g.beginPath(); g.rect(0, y0 - 1, L.W, L.bonH + 14); g.clip(); g.translate(x + w / 2, y); if (eng) g.rotate(eng); g.fillStyle = "rgba(20,8,4,0.28)"; g.fillRect(-w / 2 + 3, 3, w, L.bonH); g.drawImage(bonMalen(q, zeigt, S.offen), -w / 2, 0, w + 6, L.bonH + 6);
      const bh = Math.max(5, L.bonH * 0.07), bw = w - 6; g.fillStyle = "rgba(60,40,24,0.25)"; g.fillRect(-w / 2 + 3, 2.5, bw, bh); g.fillStyle = geduldFarbe(k); g.fillRect(-w / 2 + 3, 2.5, bw * k, bh); g.restore();
      // Wohin der Döner gerade zielt
      if (zielt === p) { g.strokeStyle = "#ffffff"; g.lineWidth = 3.5; rund(g, x - 3, y0 - 1, w + 6, L.bonH + 5, 6); g.stroke(); }
    }
  }

  // ---------------------------------------------------------------------------
  // Die Leute
  // ---------------------------------------------------------------------------
  // Wer im Bild steht – auch wer schon geht: { nr, name, platz, seit, geht, wie }.
  let gaeste = [], blasen = [];
  const leuteB = (name) => L.leuteH / hoeheVon(name);
  // Neue Figuren schon malen, bevor sie kommen: je Bild höchstens eine.
  function vorwaermen(S) {
    if (!S || state.stumm) return; const liste = [];
    const q = kern.kunde(S.W, S.kommt.nr); liste.push([figurVon(q), 0]); for (const G of gaeste) if (!G.geht) { const k = S.platz[G.platz]; liste.push([G.name, 1], [G.name, 4]); if (k && k.rest / k.max < 0.7) liste.push([G.name, 2]); }
    for (const [n0, f] of liste) { const n = `k-${n0}`; if (!da(n)) continue; const b = leuteB(n), w = Math.max(2, Math.round(b * view.dpr)); if (!vorrat.has(`${n}|${w}|${state.licht}|${f}`)) { stueck(n, b, state.licht, f); return; } }
  }
  function blase(text, x, y, gr, unten) {
    g.font = `800 ${gr}px ${SATZ}`; const w = g.measureText(text).width + gr * 1.1, h = gr * 1.75, px = clamp(x, w / 2 + 4, L.W - w / 2 - 4);
    g.fillStyle = "#fffdf6"; rund(g, px - w / 2, y - h / 2, w, h, h * 0.42); g.fill(); const v = unten ? -1 : 1; g.beginPath(); g.moveTo(x - gr * 0.35, y + v * (h / 2 - 1)); g.lineTo(x + gr * 0.35, y + v * (h / 2 - 1)); g.lineTo(x, y + v * (h / 2 + gr * 0.45)); g.fill(); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#2a1a10"; g.fillText(text, px, y + gr * 0.04);
  }
  function zeichneLeute(S) {
    blasen = []; const y0 = L.sims + 3; gaeste = gaeste.filter((G) => !G.geht || state.zeit - G.geht < G.dauer);
    for (const G of gaeste) {
      const q = S.platz[G.platz], da1 = q && q.nr === G.nr ? q : null, k = da1 ? da1.rest / da1.max : 1, name = da(`k-${G.name}`) ? `k-${G.name}` : "k-jeans", w = leuteB(name), rein = raus((state.zeit - G.seit) / 0.6);
      let x = L.platz[G.platz] + (1 - rein) * L.platzB * 1.3 * G.seite, y = y0 + L.leuteH * 0.08 * (1 - rein) + Math.abs(Math.sin((1 - rein) * 9)) * 3, m = k > 0.62 ? 0 : k > 0.36 ? 1 : 2, a = Math.min(1, rein * 1.8);
      if (G.geht) {
        const t = (state.zeit - G.geht) / G.dauer; m = G.wie === "froh" ? 4 : 3;
        // Erst freut er sich (oder schimpft), dann geht er hinaus.
        const u = weich((t - (G.wie === "froh" ? 0.42 : 0.3)) / 0.58); x += G.seite * L.platzB * 1.5 * u; y -= Math.abs(Math.sin(t * (G.wie === "froh" ? 15 : 13))) * (G.wie === "froh" && t < 0.4 ? L.leuteH * 0.035 : 3); a = 1 - weich((u - 0.45) / 0.55);
      }
      if (G.stimmung !== m) { G.vorher = G.stimmung; G.stimmung = m; G.wechsel = state.zeit; if (m === 1 || m === 2) stimme(G, m - 1); }
      const eng = da1 && k < 0.2 && !state.endet; if (eng && !ruhig()) x += Math.sin(state.zeit * 24) * 1.3;
      const atem = ruhig() ? 0 : Math.sin(state.zeit * 2.1 + G.nr) * 0.0055, o = { ton: state.licht, von: w, sy: 1 + atem, sx: 1 - atem * 0.4, a, feld: m }, u = (state.zeit - G.wechsel) / 0.16;
      if (G.vorher !== undefined && u < 1) teil(name, x, y, w, { ...o, feld: G.vorher, a: a * (1 - u * u) }); teil(name, x, y, w, G.vorher !== undefined && u < 1 ? { ...o, a: a * Math.min(1, u * 2) } : o);
      const kopf = L.uebereinander ? L.bonY + L.bonH + 4 : y0 - L.leuteH * 0.96;
      if (da1 && !state.endet) {
        if (S.tick - da1.tee < HZ * 7) teil("tee", x + L.leuteH * 0.24, L.sims + L.leuteH * 0.04, L.leuteH * 0.2);
        if (S.tick < da1.zeigt) blasen.push(["Wie immer!", x, kopf, true]);
        else if (G.sagt && state.zeit - G.sagt.t0 < 2) blasen.push([G.sagt.text, x, kopf]);
        else if (da1.kunde.neuGast && S.tick - da1.da < HZ * 3.4) blasen.push(["Merk dir das!", x, kopf]);
        else if (eng && (state.zeit * 0.55 + G.nr * 0.3) % 1 < 0.62) blasen.push([G.name === "kuh" ? "Muh?!" : "Hallo?!", x, kopf]);
      }
    }
  }
  function zeichneBlasen() { const gr = clamp(L.platzB * 0.16, 12, 21); for (const [t, x, y, amBon] of blasen) {
      // Das Gesicht bleibt frei: hoch steht die Blase vor der Brust (oder, solange der Bon noch ein Fragezeichen ist, an seinem Rand), quer über dem Kopf, wenn dort Platz ist.
      const Y = y + (L.uebereinander ? (amBon ? -gr * 1.1 : gr * 0.7) : 0), unten = L.uebereinander ? !amBon && !state.ansage : Y - gr < L.yF; blase(t, x, unten ? L.sims - L.leuteH * 0.3 : Y, gr, unten);
    }
  }
  // Der Hund wartet hinter der Theke auf trockenes Fleisch.
  let hund = null;
  function zeichneHund() { if (!hund) return; const t = state.zeit - hund, b = L.leuteH * 0.5; if (t > 2.4) { hund = null; return; } const k = raus(t / 0.3) * (1 - weich((t - 1.9) / 0.45)), y = L.sims + b * 0.95 * (1 - k) + 3; teil("hundekopf", hundX(), y - (t > 0.55 && t < 0.75 ? b * 0.06 : 0), b, { ton: state.licht, von: b }); }
  const hundX = () => (L.hoch ? L.W * 0.93 - L.leuteH * 0.1 : L.platz[3] + L.platzB * 0.3);

  // ---------------------------------------------------------------------------
  // Der Spiess
  // ---------------------------------------------------------------------------
  /*
   * fleisch-braun und fleisch-roh sind der abgewickelte Mantel der Rolle. Er
   * wird in schmalen Streifen um den Zylinder gelegt – roh scheint durch, wo
   * geschnitten wurde, und bräunt nach –, dann Zeile für Zeile auf die Form
   * verjüngt, mit dem Licht verrechnet (spiess-licht, zugleich der Umriss)
   * und oben mit der Kappe geschlossen. Das kostet; darum geschieht es auf
   * einer eigenen kleinen Fläche und nur in jedem zweiten Bild.
   */
  const STREIFEN = 36, BAENDER = 44, TIEF = 0.88;
  let spiessBild = null;
  function spiessBauen() {
    const d = Math.min(view.dpr, 2), w = Math.round(L.rolle.w * d), h = Math.round(L.rolle.h * d), auf = (name, bw, bh) => { const c = leinwand(bw, bh), b = quelle.get(name), q = c.getContext("2d"); q.imageSmoothingQuality = "high"; if (b) q.drawImage(b, 0, 0, bw, bh); return c; };
    const mw = Math.round(w * Math.PI);
    // Der Umriss, Band für Band: So breit muss das Fleisch dort sein.
    const licht = auf("spiess-licht", w, h), bild = licht.getContext("2d").getImageData(0, 0, w, h).data, band = [];
    for (let j = 0; j < BAENDER; j += 1) { let a = w, b = 0; for (let y = Math.floor(j * h / BAENDER); y < Math.min(h, Math.ceil((j + 1) * h / BAENDER)); y += 1) for (let x = 0; x < w; x += 1) if (bild[(y * w + x) * 4 + 3] > 12) { if (x < a) a = x; if (x > b) b = x; } band.push(b > a ? [a - 3, b - a + 7] : null); }
    return { w, h, mw, band, braun: auf("fleisch-braun", mw, h), roh: auf("fleisch-roh", mw, h), licht, kappe: auf("spiess-kappe", w, h * 210 / 900), glatt: leinwand(w, h), fertig: leinwand(w, h), tick: -99, lauf: null };
  }
  // Wie braun es an einer Stelle des Mantels ist (in Zwölfteln, weich).
  function braunBei(S, c) { const u = c - 0.5, i = Math.floor(u), k = weich(u - i); return lerp(kern.braun(S, i), kern.braun(S, i + 1), k); }
  const juengster = (S, c) => { const i = Math.floor(c); return S.tick - S.schnitt[((i % K.SEKTOREN) + K.SEKTOREN) % K.SEKTOREN]; };
  function spiessDrehen(S) {
    if (!spiessBild) spiessBild = spiessBauen();
    const B = spiessBild; if (B.lauf === S && S.tick - B.tick < 2 && S.tick >= B.tick) return B; B.tick = S.tick; B.lauf = S;
    const { w, h, mw } = B, q = B.glatt.getContext("2d"), f = B.fertig.getContext("2d"), vorn = S.tick / K.DREHUNG;
    const mal = (bild, sx, sw, X, Y, hoch) => { const w1 = Math.min(sw, mw - sx); q.drawImage(bild, sx, 0, w1, h * hoch, X, 0, Y * w1 / sw, h * hoch); if (w1 < sw - 0.01) q.drawImage(bild, 0, 0, sw - w1, h * hoch, X + Y * w1 / sw, 0, Y * (1 - w1 / sw), h * hoch); };
    for (let i = 0; i < STREIFEN; i += 1) {
      const a0 = Math.asin(-1 + 2 * i / STREIFEN), a1 = Math.asin(-1 + 2 * (i + 1) / STREIFEN), u0 = a0 / TAU + vorn, d = (a1 - a0) / TAU, u = u0 - Math.floor(u0), X = Math.floor(i * w / STREIFEN), Y = Math.ceil(w / STREIFEN) + 1, c = (u + d / 2) * K.SEKTOREN;
      mal(B.braun, u * mw, d * mw, X, Y, 1); const b = braunBei(S, c);
      // Frisch geschnitten: Das Rohe erscheint von oben nach unten, dem Messer nach.
      if (b < 0.985) { q.globalAlpha = 1 - b * b * (1.6 - 0.6 * b); mal(B.roh, u * mw, d * mw, X, Y, TIEF * clamp(juengster(S, c) / 9, 0.12, 1)); q.globalAlpha = 1; }
    }
    f.globalCompositeOperation = "source-over"; f.clearRect(0, 0, w, h); const zh = Math.ceil(h / BAENDER);
    for (let j = 0; j < BAENDER; j += 1) { const y = Math.floor(j * h / BAENDER), q1 = B.band[j]; if (q1) f.drawImage(B.glatt, 0, y, w, zh, q1[0], y, q1[1], zh + 1); }
    f.globalCompositeOperation = "multiply"; f.drawImage(B.licht, 0, 0); f.globalCompositeOperation = "destination-in"; f.drawImage(B.licht, 0, 0); f.globalCompositeOperation = "source-over"; f.drawImage(B.kappe, 0, 0);
    return B;
  }
  let schnittSpur = null;     // der laufende Strich des Messers: { x, y0, y1, los }
  function zeichneSpiess(S) {
    const Q = L.rolle, flacker = ruhig() ? 0.5 : 0.5 + 0.28 * Math.sin(state.zeit * 7.3) * Math.sin(state.zeit * 3.1) + 0.12 * Math.sin(state.zeit * 23), an = state.endet ? 1 - state.dunkel : 1, nacht = [0, 0.1, 0.24, 0.2][state.licht];
    // Die Glut leuchtet auf Grill, Rolle und Blech
    const glut = (x, y, r, a) => { g.globalAlpha = clamp(a * an, 0, 1); g.drawImage(bGlut(), x - r, y - r * 1.25, r * 2, r * 2.5); };
    g.globalCompositeOperation = "lighter"; glut(Q.x - Q.w * 0.02, Q.my + Q.h * 0.05, Q.w * 0.95, 0.1 + 0.16 * flacker + nacht); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    g.drawImage(spiessDrehen(S).fertig, Q.x, Q.y, Q.w, Q.h);
    g.globalCompositeOperation = "lighter"; glut(Q.x + Q.w * 0.1, Q.my, Q.w * 0.42, 0.10 + 0.14 * flacker + nacht * 0.5); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    // Der Strich, den das Messer gerade zieht
    const M1 = schnittSpur; if (M1) { const a = M1.los ? 1 - (state.zeit - M1.los) / 0.2 : 1; if (a <= 0) schnittSpur = null; else { const y0 = clamp(M1.y0, Q.y, Q.u), y1 = clamp(M1.y1, Q.y, Q.u), x = clamp(M1.x, Q.mx - Q.w * 0.2, Q.mx + Q.w * 0.2); if (y1 - y0 > 3) { g.lineCap = "round"; g.globalAlpha = 0.5 * a; g.strokeStyle = "#5a1f10"; g.lineWidth = Q.w * 0.055; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); g.globalAlpha = 0.8 * a; g.strokeStyle = "#f0a58c"; g.lineWidth = Q.w * 0.03; g.beginPath(); g.moveTo(x + 1, y0); g.lineTo(x + 1, y1); g.stroke(); g.globalAlpha = 1; } } }
  }

  // ---------------------------------------------------------------------------
  // Brett, Rohware, Behälter
  // ---------------------------------------------------------------------------
  let nachbild = null;        // das fertige Stück liegt noch einen Augenblick da
  let brettStoss = 0;
  const dreh = { wert: 0 };
  // Die Breite, in der ein Stück auf dem Brett liegt (die Bilder sind
  // verschieden breit, das Gemüse soll gleich gross bleiben).
  const BRETTBREITE = { salat0: 0.92, salat1: 1.12, salat2: 1.2, salat3: 1.2, tomate0: 0.78, tomate1: 1.02, tomate2: 1.12, tomate3: 1.14, "tomate-matsch": 1.05, zwiebel0: 0.8, zwiebel1: 0.8, zwiebel2: 0.8, zwiebel3: 1.05, zwiebel4: 1.1, dose0: 0.66, dose1: 0.66 };
  function brettName(B) {
    if (B.art === kern.SALAT) return `salat${Math.min(3, B.n)}`;
    if (B.art === kern.TOMATE) return B.matsch ? "tomate-matsch" : `tomate${Math.min(3, B.n)}`;
    if (B.art === kern.ZWIEBEL) return B.da !== 3 ? (B.da ? "zwiebel1" : "zwiebel0") : B.n >= 4 ? "zwiebel4" : B.n >= 1 ? "zwiebel3" : "zwiebel2";
    return B.offen ? "dose1" : "dose0";
  }
  const kurzHoch = () => Math.min(L.stueck, L.brett.h * 0.84);
  function zeichneBrettstueck(B, x, y, b0, a = 1) {
    const n = brettName(B), b = b0 * (BRETTBREITE[n] || 1), A = ANKER[n], h = b * hoeheVon(n), yy = A ? y + h / 2 : y;
    if (a >= 1) schatten(x, y + h * 0.42, b * 0.9, 0.42); teil(n, x, yy, b, a < 1 ? { a } : null);
    if (B.art === kern.SALAT && B.n < 3) {
      // Wo schon geschnitten ist
      g.lineCap = "round"; for (let i = 0; i < 10; i += 1) if (B.da & (1 << i)) { const v = ((i % 5) + 0.5) / 5 - 0.5, l = 0.42 * Math.sqrt(Math.max(0.1, 1 - (v * 1.7) ** 2)) * b0; for (const [f, w, d] of [["rgba(28,52,10,0.6)", 0.03, 0], ["rgba(240,255,200,0.75)", 0.012, 0.018]]) { g.strokeStyle = f; g.lineWidth = b0 * w; g.beginPath(); const p = (v * 0.86 + d) * b0; if (i < 5) { g.moveTo(x + p, y - l); g.lineTo(x + p, y + l); } else { g.moveTo(x - l, y + p); g.lineTo(x + l, y + p); } g.stroke(); } }
    }
    if (B.art === kern.MAIS && !B.offen) {
      // So weit ist der Deckel schon auf
      const k = clamp((B.n + dreh.wert) / K.VIERTEL, 0, 1), cy = y - h / 2 + b * 0.235, rx = b * 0.4, ry = b * 0.17; if (k > 0) { g.lineCap = "round"; g.strokeStyle = "rgba(20,14,4,0.8)"; g.lineWidth = b * 0.06; g.beginPath(); g.ellipse(x, cy, rx, ry, 0, -Math.PI / 2, -Math.PI / 2 + TAU * k); g.stroke(); g.strokeStyle = "#ffcf2e"; g.lineWidth = b * 0.026; g.stroke(); }
    }
  }
  function zeichneBrett(S) {
    const { x, y } = L.brettMitte, b = kurzHoch(), B = S.brett; brettStoss *= 0.78;
    if (nachbild) { const k = (state.zeit - nachbild.t0) / 0.26; if (k >= 1) nachbild = null; else zeichneBrettstueck(nachbild.B, x, y, b, 1 - k ** 3); }
    if (B && !fliegtAufs) zeichneBrettstueck(B, x + wackelt("brett"), y + brettStoss, b);
  }
  let fliegtAufs = false;
  function zeichneRoh(S) {
    for (let i = 1; i < 5; i += 1) {
      const Q = L.roh[i]; if (!(S.offen & (1 << i)) || !da(ROH[i])) continue;
      const hv = hoeheVon(ROH[i]), b = Math.min(Q.w * 0.8, L.rohH / Math.max(1, hv)) * (i === 4 ? 0.92 : 1), voll = S.vorrat[i] >= K.VOLL, neu = raus((state.zeit - (neuSeit.get(i) ?? -9)) / 0.5), x = Q.mx + wackelt(`roh${i}`), y = Q.u - Q.h * 0.05 - (1 - neu) * 70;
      schatten(x, Q.u - Q.h * 0.05, b, 0.45); teil(ROH[i], x, y, b, { ton: state.licht, a: voll ? 0.45 : 1 });
    }
  }
  // Die Haufen im Behälter: wo die n-te Portion liegt
  const HAUFEN = [[-0.19, 0.16], [0.19, 0.13], [0, 0.24], [-0.17, -0.04], [0.18, -0.06], [0, 0.03]];
  const unterwegs = [0, 0, 0, 0, 0];
  const beMitte = (i) => { const V = L.behaelter[i]; return { x: V.mx, y: V.y + L.beB * 0.415 }; };
  // Ein Haufen in fester Reihenfolge: hinten zuerst, dann vorn darüber.
  function haufen(i, n, trocken) {
    const b = L.beB, w = Math.max(2, Math.round(b * view.dpr)), key = `haufen|${i}|${n}|${trocken}|${w}|${state.licht}`; const alt = geholt(key); if (alt) return alt;
    const c = leinwand(w, w), q = c.getContext("2d"), pb = w * 0.55; q.imageSmoothingQuality = "high";
    const l = Array.from({ length: n }, (_, k) => k).sort((a, z) => HAUFEN[a][1] - HAUFEN[z][1]);
    for (const k of l) { const name = i === 0 && k < Math.ceil(trocken / 3) ? "p-fleisch-trocken" : `p-${PORTION[i]}${1 + (k % 2)}`, B = quelle.get(name) || quelle.get(`p-${PORTION[i]}1`); if (!B) continue; const ph = pb * B.naturalHeight / B.naturalWidth; q.drawImage(B, w * (0.5 + HAUFEN[k][0] * 0.86) - pb / 2, w * (0.5 + HAUFEN[k][1] * 0.86) - ph * 0.56, pb, ph); }
    toenen(q, w, w, state.licht); return merken(key, c);
  }
  function zeichneBehaelter(S) {
    for (let i = 0; i < 5; i += 1) {
      const V = L.behaelter[i], M1 = beMitte(i), zu = !(S.offen & (1 << i)), auf = zu ? 0 : raus((state.zeit - (neuSeit.get(i) ?? -9)) / 0.6), wk = wackelt(`b${i}`), b = L.beB;
      if (!zu) {
        const n = clamp(kern.bestand(S, i) - unterwegs[i], 0, 6); let tr = 0; if (!i) for (const t of S.fleisch) if (t - S.tick < HZ * 8) tr += 3;
        if (n) g.drawImage(haufen(i, n, tr), M1.x - b / 2 + wk, M1.y - b / 2, b, b);
        else if (wk) { g.globalAlpha = 0.6; oval(g, M1.x + wk, M1.y, b * 0.24, b * 0.17); g.strokeStyle = "#ffffff"; g.lineWidth = 2.5; g.stroke(); g.globalAlpha = 1; }
      }
      // Der Deckel, bis es die Zutat gibt; dann hebt er sich weg.
      if (zu || auf < 1) teil("deckel", V.mx, V.y + b * 0.463 - auf * V.h * 0.8, b, { a: 1 - auf, von: b, dreh: -auf * 0.5 || 0.0001, ton: state.licht });
    }
  }

  // ---------------------------------------------------------------------------
  // Brotgrill, Packplatz, Saucen, Çay
  // ---------------------------------------------------------------------------
  function zeichneGrill(S) {
    for (let i = 0; i < 2; i += 1) {
      const s = S.grill[i]; if (s < 0) continue;
      const O = L.laibOrt[i], t = S.tick - s, auf = raus(t / HZ / 0.16), b = L.laib, x = O.x + wackelt(`grill${i}`), y = O.y - (1 - auf) * 22, gold = weich((t - K.GOLD * 0.35) / (K.GOLD * 0.65)), sch = weich((t - K.RAUCH) / (K.SCHWARZ - K.RAUCH));
      // Fertig: Das Brot bläht sich und hebt sich ein wenig.
      const p = t >= K.GOLD && t < K.RAUCH && !ruhig() ? 1.5 + (Math.sin((t - K.GOLD) / HZ * 5) * 0.5 + 0.5) * 2.6 : 0;
      schatten(x, O.y + 1, b * 0.96, 0.5); if (gold < 1) teil("brot-hell", x, y, b); if (gold > 0 && sch < 1) teil("brot-gold", x, y - p, b * (p ? 1.03 : 1), { a: gold, von: b }); if (sch > 0) teil("brot-schwarz", x, y, b, { a: sch });
    }
  }
  // Wo was in der Tasche liegt (Anteile der Taschenbreite und -höhe)
  const FUELL = [[1, 0, -0.23, 0.10], [4, 0, 0.27, 0.08], [0, 0, -0.06, 0.04], [2, 0, 0.13, 0.14], [3, 0, -0.2, 0.2], [0, 1, 0.05, 0.2]];
  const TV = 459 / 700;
  const packBild = { key: "", c: null };
  const strangPunkt = (i, k, b) => { const u = k * 5 + i * 0.7, v = Math.cos(u * Math.PI); return [(-0.33 + 0.66 * k) * b, (-0.02 + 0.03 * i + 0.055 * v) * b]; };
  // Die Tasche mit allem darin, in eine eigene Fläche gemalt und nur bei
  // Änderung neu. (0, 0) ist Mitte unten.
  function tasche(D, b) {
    const sicht = (i, k) => !(D.kommt && (D.kommt[i * 2 + k] || 0) > state.zeit), F = FUELL.map(([i, k]) => (i ? D.g & (1 << (i - 1)) : D.f > k) && sicht(i, k) ? 1 : 0), key = `${Math.round(b * 4)}|${F.join("")}|${D.s.join(",")}|${view.dpr}`;
    if (packBild.key === key) return packBild.c; packBild.key = key;
    const d = view.dpr, w = Math.ceil(b * 1.06 * d), h = Math.ceil(b * 0.92 * d); let c = packBild.c; if (!c || c.width !== w || c.height !== h) c = packBild.c = leinwand(w, h);
    const q = c.getContext("2d"); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, w, h); q.setTransform(d, 0, 0, d, w / 2, h - 1); q.imageSmoothingQuality = "high"; const th = b * TV, top = -th;
    const bild = (name, x, y, bw) => { const s = stueck(name, bw); if (s) q.drawImage(s, x, y, bw, bw * s.height / s.width); };
    bild("tasche-hinten", -b / 2, top, b);
    FUELL.forEach(([i, k, dx, dy], j) => { if (!F[j]) return; const bw = b * 0.36, n = `p-${PORTION[i]}${1 + (j % 2)}`; bild(n, dx * b - bw / 2, top + dy * th - bw * 0.35, bw); });
    q.lineCap = q.lineJoin = "round";
    for (let i = 0; i < 3; i += 1) if (D.s[i] > 0) { const S1 = SAUCE[i], bis = Math.min(1, D.s[i] / K.SAUCE_VOLL), n = Math.max(2, Math.ceil(40 * bis)); for (const [f, lw, dy] of [["rgba(60,16,6,0.35)", 0.064, 0.018], [S1.tief, 0.058, 0.008], [S1.farbe, 0.05, 0], [S1.hell, 0.013, -0.012]]) { q.strokeStyle = f; q.lineWidth = b * lw; q.beginPath(); for (let j = 0; j <= n; j += 1) { const [x, y] = strangPunkt(i, bis * j / n, b); q.lineTo(x, top + th * 0.1 + y + dy * b); } q.stroke(); } }
    bild("tasche-vorne", -b / 2, top, b); return c;
  }
  function zeichneDoener(D, x, y, b, hebt = 0) { const c = tasche(D, b), w = c.width / view.dpr, h = c.height / view.dpr; if (hebt) schatten(x, y + b * 0.06, b * 0.9, 0.35); g.drawImage(c, x - w / 2, y - h + 1, w, h); }
  let packSeit = -9;
  const packOrt = () => { const z = zieht && zieht.was === "doener" ? zieht : null; return { x: L.packX + (z ? z.dx : 0) + wackelt("pack"), y: L.packU + (z ? z.dy : 0), hebt: z ? 1 : 0 }; };
  function zeichnePack(S) {
    const D = S.brot; if (!D || state.zeit < packSeit || (zieht && zieht.was === "doener")) return; const o = packOrt(); zeichneDoener(D, o.x, o.y, L.doener);
    // Der Abwurf lädt ein, wenn der Döner darüber ist (zeichneZug).
  }
  function zeichneZug(S) {
    if (!zieht) return;
    if (zieht.was === "doener" && S.brot) {
      if (zieht.weg) { g.strokeStyle = "#ffffff"; g.lineWidth = 3; oval(g, L.muell.mx, L.muell.my, L.muell.w * 0.6, L.muell.w * 0.48); g.stroke(); }
      const o = packOrt(); zeichneDoener(S.brot, o.x, o.y, L.doener, 1);
    } else if (zieht.was === "tee" && S.tee) teil("tee", zieht.x, zieht.y + 14, teeB());
  }
  const flB = (i) => L.flascheH / hoeheVon(`flasche-${SAUCE[i].id}`);
  function zeichneSaucen(S) {
    if (!(S.offen & 32)) return; const neu = raus((state.zeit - (neuSeit.get(5) ?? -9)) / 0.6);
    for (let i = 0; i < 3; i += 1) {
      const n = `flasche-${SAUCE[i].id}`, Q = L.saucen[i], b = flB(i); if (!da(n)) continue;
      if (S.sauce[i] && S.brot) {
        // Die Flasche steht kopfüber über dem Brot und legt ihren Strang.
        const [dx, dy] = strangPunkt(i, Math.min(1, S.brot.s[i] / K.SAUCE_VOLL), L.doener), x = L.packX + dx, y = L.packU - L.doener * TV * 0.9 + dy, h = L.flascheH * 0.8, f = L.doener * 0.13;
        g.strokeStyle = SAUCE[i].tief; g.lineWidth = L.doener * 0.042; g.lineCap = "round"; g.beginPath(); g.moveTo(x, y - f); g.lineTo(x, y); g.stroke(); g.strokeStyle = SAUCE[i].farbe; g.lineWidth = L.doener * 0.032; g.stroke();
        const w = Math.PI + 0.34, pump = 1 + 0.025 * Math.sin(state.zeit * 44); teil(n, x - Math.sin(w) * h, y - f + Math.cos(w) * h, b * 0.8, { dreh: w, von: b, sx: pump }); continue;
      }
      schatten(Q.mx, L.flascheU, b * 1.05, 0.45 * neu); teil(n, Q.mx + wackelt(`s${i}`), L.flascheU - (1 - neu) * 130, b, { ton: state.licht });
    }
  }
  const teeB = () => Math.min(L.tee.w * 0.72, L.tee.h * 0.84 / hoeheVon("tee"), L.B * 0.13);
  const teeOrt = (k, n) => { const Q = L.tee, b = teeB(); return L.hoch ? { x: Q.mx + (k - (n - 1) / 2) * b * 1.05, y: Q.u - 3 } : { x: Q.mx, y: Q.u - 2 - (Q.h > b * hoeheVon("tee") * 2 ? k * Q.h * 0.48 : 0) }; };
  function zeichneTee(S) {
    if (!da("tee")) return; const b = teeB(), n = S.tee - (zieht?.was === "tee" ? 1 : 0);
    for (let k = 0; k < n; k += 1) { const o = teeOrt(k, n), auf = k === n - 1 ? raus((state.zeit - (neuSeit.get(6) ?? -9)) / 0.4) : 1; schatten(o.x, o.y, b, 0.45); teil("tee", o.x + wackelt("tee"), o.y - (1 - auf) * 46, b, { ton: state.licht }); }
  }

  // ---------------------------------------------------------------------------
  // Messer und zeigende Hand
  // ---------------------------------------------------------------------------
  const klinge = { x: 0, y: 0, dreh: 0, an: 0, seit: -9 }, saebel = { x: 0, y: 0, dreh: 0, an: 0, seit: -9 };
  function zeichneMesser(S, dt, welches) {
    // Das lange lehnt am Tropfblech, das Kochmesser liegt auf dem Brett – bis
    // eine Hand es nimmt. Beim Schneiden folgt es dem Finger.
    const lang = welches === "lang", M1 = lang ? saebel : klinge, SP = L.spiess, b = lang ? L.rolle.w * 1.12 : L.brettB * 0.42;
    const r = lang ? { x: L.rolle.mx + L.rolle.w * 0.2, y: L.rolle.u + (SP.u - L.rolle.u) * 0.72, dreh: 0.1 } : { x: L.brett.mx + L.brettB * 0.26, y: L.brettU - L.brettB * 0.06, dreh: -0.5 };
    const los = !M1.an && state.zeit - M1.seit > 0.4, z = los ? r : M1, k = M1.sx === undefined ? 1 : 1 - Math.exp(-dt / (los ? 0.08 : 0.02));
    M1.sx = naeher(M1.sx ?? r.x, z.x, k); M1.sy = naeher(M1.sy ?? r.y, z.y, k); M1.sd = naeher(M1.sd ?? r.dreh, z.dreh, los ? k : 1 - Math.exp(-dt / 0.04)); if (dt <= 0 && M1.sx === undefined) M1.sx = r.x;
    if (!lang && S.brett && S.brett.art === kern.MAIS && los) return;
    teil(lang ? "messer-lang" : "messer-koch", M1.sx, M1.sy, b, { dreh: M1.sd || 0.001, von: b });
  }
  let hinweis = null;
  function hinweisTakt(S, dt) {
    if (state.phase !== "spiel" || state.endet || !S) { hinweis = null; return; }
    const r = kern.rat(S), name = !r ? "" : r.was === "brett" ? `brett${r.i}` : r.was, ort = r ? `${name}|${r.was === "geben" ? 0 : r.i}` : "";
    if (ort !== state.ratWas) { state.ratWas = ort; state.ratSeit = state.zeit; }
    // In den ersten Runden sofort, später nur, wenn jemand ratlos dasteht.
    const kann = state.gekonnt.has(name), nach = state.neuling ? (kann ? 8 : 0.7) : (kann ? 1e9 : 7), zeigen = r && !griffe.size && state.zeit - Math.max(state.ratSeit, state.tatSeit) > nach;
    if (zeigen) { if (!hinweis || hinweis.ort !== ort) hinweis = { ort, r, t0: state.zeit, a: hinweis?.a || 0 }; hinweis.a = Math.min(1, hinweis.a + dt * 4); } else if (hinweis) { hinweis.a -= dt * 7; if (hinweis.a <= 0) hinweis = null; }
  }
  function zeichneHinweis(S) {
    if (!hinweis) return; const { r, t0, a } = hinweis, t = state.zeit - t0, gr = clamp(L.B * 0.15, 50, 96), al = 0.92 * a; let x = 0, y = 0, d = 0, b = al;
    const ring = (rx, ry, rr, ra) => { g.globalAlpha = ra; g.strokeStyle = "#ffffff"; g.lineWidth = 3; oval(g, rx, ry, rr, rr); g.stroke(); g.globalAlpha = 1; };
    const spur = (m, ra) => { g.globalAlpha = ra; g.lineCap = "round"; for (const [f, w] of [["rgba(20,8,4,0.35)", 9], ["#ffffff", 5]]) { g.strokeStyle = f; g.lineWidth = w; g.beginPath(); m(); g.stroke(); } g.globalAlpha = 1; };
    const tippen = (mx, my) => { const k = (t * 0.95) % 1; d = k > 0.35 && k < 0.65 ? 1 : 0; x = mx; y = my + (d ? 0 : 10 * Math.abs(k - 0.5) * 2); if (d) ring(mx, my, gr * 0.36 * ((k - 0.35) / 0.3 + 0.4), al * 0.8); };
    const strich = (x0, y0, x1, y1, dauer = 0.95, anteil = 0.62) => { const k = (t / dauer) % 1, u = weich(k / anteil); x = lerp(x0, x1, u); y = lerp(y0, y1, u); d = 1; b = al * (k < 0.1 ? k * 10 : k > 0.82 ? (1 - k) / 0.18 : 1); spur(() => { g.moveTo(x0, y0); g.lineTo(x, y); }, b * 0.75); };
    if (r.was === "fleisch") strich(L.rolle.mx, L.rolle.y + L.rolle.h * 0.1, L.rolle.mx + L.rolle.w * 0.04, L.rolle.y + L.rolle.h * 0.9, 1.25);
    else if (r.was === "brotauf" || r.was === "brotab" || r.was === "brotweg") tippen(L.laibOrt[r.i].x, L.laibOrt[r.i].y - L.laib * 0.4);
    else if (r.was === "roh") tippen(L.roh[r.i].mx, L.roh[r.i].my);
    else if (r.was === "zutat") tippen(beMitte(r.i).x, beMitte(r.i).y);
    else if (r.was === "weg") tippen(L.muell.mx, L.muell.my);
    else if (r.was === "geben") strich(L.packX, L.packU - L.doener * 0.4, lerp(L.packX, L.platz[r.i], 0.95), L.sims - L.leuteH * 0.2, 1.15);
    else if (r.was === "sauce") { const Q = L.saucen[r.i], k = (t % 1.7) / 1.7; d = k > 0.22 && k < 0.8 ? 1 : 0; x = Q.mx; y = L.flascheU - L.flascheH * 0.45 + (d ? 0 : 9); if (d) spur(() => { g.arc(x, y, gr * 0.4, -1.57, -1.57 + TAU * (k - 0.22) / 0.58); }, al); }
    else if (r.was === "brett") {
      const { x: bx, y: by } = L.brettMitte, q0 = kurzHoch(), B = S.brett;
      if (r.i === kern.SALAT) { let c = 0; while (c < 4 && B && B.da & (1 << c)) c += 1; const q = bx + ((c + 0.5) / 5 - 0.5) * q0 * 0.86; strich(q, by - q0 * 0.5, q, by + q0 * 0.48, 0.85); }
      else if (r.i === kern.TOMATE) { const q = bx + ((B?.n || 0) - 1) * q0 * 0.17; strich(q, by - q0 * 0.5, q, by + q0 * 0.48, 0.62, 0.34); }
      else if (r.i === kern.ZWIEBEL) { if (B && B.da !== 3) { const s1 = B.da & 1 ? 1 : -1; strich(bx, by, bx + s1 * q0 * 0.7, by, 0.9); } else { const k = (t * 3.4) % 1; d = k > 0.5 ? 1 : 0; x = bx; y = by + (d ? 0 : -14); } }
      else { const w = t * 3.4, rx = q0 * 0.42, ry = q0 * 0.3; x = bx + Math.cos(w) * rx; y = by + Math.sin(w) * ry; d = 1; spur(() => { g.ellipse(bx, by, rx, ry, 0, w - 2.4, w); }, al * 0.7); }
    }
    teil("hand", x, y, gr, { a: b, von: gr, sx: 1 - 0.07 * d, sy: 1 - 0.07 * d });
  }

  // ---------------------------------------------------------------------------
  // Die Ansagen
  // ---------------------------------------------------------------------------
  const ANSAGEN = {
    tomate: "Neu: Tomaten. Schnell schneiden!", zwiebel: "Neu: Zwiebeln. Schälen, dann hacken.", mais: "Neu: Mais. Die Dose rundherum öffnen.", sauce: "Neu: Saucen. Drücken und halten.",
    ohne: "Durchgestrichen heisst: ohne!", car: "Ein Reisecar! Alle wollen dasselbe.", kuh: "Die Kuh isst kein Fleisch.", doppelt: "Neu: doppelt Fleisch.", wieimmer: "Stammgäste nehmen immer dasselbe.", match: "Das Match ist aus!", kurier: "Der Kurier holt zwei Döner.", zwei: "Neu: zwei Saucen in einem Döner.",
  };
  const ANSAGEBILD = { tomate: "tomate0", zwiebel: "zwiebel0", mais: "dose0", sauce: "flasche-kraeuter", doppelt: "p-fleisch1" };
  function sagen(was, dauer = 4.4) { if (state.demo || state.stumm || !ANSAGEN[was]) return; state.ansage = { was, text: ANSAGEN[was], t0: state.zeit, dauer }; }
  function zeichneAnsage() {
    const A = state.ansage; if (!A || state.endet) return; const t = state.zeit - A.t0; if (t > A.dauer) { state.ansage = null; return; }
    const auf = raus(t / 0.25), zu = weich((t - A.dauer + 0.3) / 0.3); let gr = clamp(L.B * 0.039, 14, 24); g.font = `800 ${gr}px ${SATZ}`; const bild = ANSAGEBILD[A.was] && da(ANSAGEBILD[A.was]) ? ANSAGEBILD[A.was] : "", max = L.W - 20; let w = g.measureText(A.text).width + gr * (bild ? 3.3 : 1.8); if (w > max) { gr *= max / w; w = max; g.font = `800 ${gr}px ${SATZ}`; }
    // Vor den Bäuchen der Leute, quer auf dem Sims: Dort verdeckt es weder Bon noch Gesicht noch Brett.
    const h = gr * 2, x = L.hoch ? L.W / 2 : L.platz[1] + L.platzB / 2, y = (L.hoch ? L.sims - h * 0.42 : L.sims + h * 0.62) + (1 - auf) * 12; g.globalAlpha = auf * (1 - zu); g.fillStyle = "rgba(20,8,4,0.3)"; rund(g, x - w / 2 + 2, y - h / 2 + 3, w, h, h * 0.3); g.fill(); g.fillStyle = "#fffaf0"; rund(g, x - w / 2, y - h / 2, w, h, h * 0.3); g.fill(); g.fillStyle = "#2a160c"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(A.text, x + (bild ? gr * 0.85 : 0), y + gr * 0.05); g.globalAlpha = 1;
    if (bild) { const v = hoeheVon(bild), bw = Math.min(gr * 1.7, gr * 1.7 / v); teil(bild, x - w / 2 + gr * 1.25, y + (ANKER[bild] ? bw * v / 2 : 0), bw, { a: auf * (1 - zu) }); }
  }

  // ---------------------------------------------------------------------------
  // Ein Bild
  // ---------------------------------------------------------------------------
  let bildDt = 0.016;
  function zeichnen() {
    if (!L || !bereit) return; const S = lauf(); if (!S) return; const dt = bildDt, F = L.fenster;
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    const u = (state.zeit - state.lichtSeit) / 3, z1 = zeitDa(state.licht), z0 = zeitDa(state.lichtAlt), blend = u < 1 && z0 !== z1;
    const ganz = (c, y) => g.drawImage(c, 0, Math.round(y * view.dpr) / view.dpr, c.width / view.dpr, c.height / view.dpr);
    ganz(ebStrasse(blend ? z0 : z1), L.strasseY); if (blend) { g.globalAlpha = weich(u); ganz(ebStrasse(z1), L.strasseY); g.globalAlpha = 1; } else if (ebenen.size > 4) for (const k of [...ebenen.keys()]) if (/^(strasse|buehne)\d/.test(k) && !k.endsWith(z1)) ebenen.delete(k);
    zeichneSchau(); if (state.licht === 3) zeichneSchnee(blend ? weich(u) : 1);
    zeichneLeute(S); zeichneHund();
    const zu = state.endet ? weich((state.zeit - state.endet - LADEN_AB - 0.35) / 0.98) : 0; if (zu > 0) { const c = ebLaden(); g.drawImage(c, 0, F.y - (1 - zu) * (F.h + 8), c.width / view.dpr, c.height / view.dpr); }
    ganz(ebBuehne(blend ? z0 : z1), 0); if (blend) { g.globalAlpha = weich(u); ganz(ebBuehne(z1), 0); g.globalAlpha = 1; }
    if (schau && !schau.d.v) { const b = L.fenster.h * 0.15; teil(schau.d.n, schau.x, L.sims + L.s * 40 - Math.abs(Math.sin(state.zeit * 11)) * b * 0.04, b, { ton: state.licht }); }
    if (!state.endet || zu < 1) zeichneBons(S);
    zeichneSpiess(S); zeichneMesser(S, dt, "lang");
    zeichneBrett(S); zeichneMesser(S, dt, "koch"); zeichneBehaelter(S); zeichneRoh(S); zeichneGrill(S); zeichneTee(S); zeichnePack(S);
    zeichneTeile(false); zeichneSaucen(S); zeichneFlug(); zeichneTeile(true); zeichneZug(S);
    if (!state.endet) { zeichneBlasen(); zeichneAnsage(); zeichneHinweis(S); }
    zeichneZahlen();
    // Feierabend: Das Licht geht aus, nur die Glut glimmt noch nach.
    if (state.dunkel > 0.01) { g.fillStyle = `rgba(8,6,16,${0.6 * state.dunkel})`; g.fillRect(0, 0, L.W, L.H); }
  }


  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Ton
  // ---------------------------------------------------------------------------
  let brettBild = { art: 0, n: 0, gut: 0, da: 0 };    // wie das Stück auf dem Brett zuletzt aussah
  const gast = (platz, nr = -1) => { for (let i = gaeste.length - 1; i >= 0; i -= 1) { const G = gaeste[i]; if (G.platz === platz && !G.geht && (nr < 0 || G.nr === nr)) return G; } return null; };
  function gastNeu(S, platz, sofort = false) {
    const q = S.platz[platz]; if (!q) return; const alt = gast(platz); if (alt) alt.geht = state.zeit - 9;
    gaeste.push({ nr: q.nr, kunde: q.kunde, name: figurVon(q.kunde), platz, seit: sofort ? state.zeit - 5 : state.zeit, geht: 0, wie: "", dauer: 1.5, seite: 1, stimmung: undefined, vorher: undefined, wechsel: -9, sagt: null });
  }
  // Nach einem stumm gerechneten Stück: wer jetzt dasteht, wie hell es ist.
  function abgleichen(S) {
    gaeste = []; for (let p = 0; p < K.PLAETZE; p += 1) gastNeu(S, p, true); unterwegs.fill(0); flug = []; zahlen = []; nachbild = null; fliegtAufs = false; packSeit = -9; hund = null; car = null; schau = null; zieht = null;
    const B = S.brett; brettBild = B ? { art: B.art, n: B.n, gut: B.gut, da: B.da } : { art: 0, n: 0, gut: 0, da: 0 };
    let z = 0; for (const q of S.platz) if (q) z = Math.max(z, q.kunde.zeit); state.licht = state.lichtAlt = Math.max(z, kern.zeitVon(Math.max(1, S.kommt.nr - 1))); state.lichtSeit = -9;
  }
  function stuecke(name, x, y, n, v, r, boden) { if (state.stumm || !da(name)) return; for (let i = 0; i < n; i += 1) { const w = -Math.PI / 2 + (Math.random() - 0.5) * 2.4; staub(STUECK, x + (Math.random() - 0.5) * r * 2, y, Math.cos(w) * v * (0.4 + 0.6 * Math.random()), Math.sin(w) * v * (0.4 + 0.6 * Math.random()), 0.5 + 0.3 * Math.random(), r * (0.8 + 0.4 * Math.random()), { name, boden }); } }
  function spritz(x, y, n, farbe, v, r) { for (let i = 0; i < n; i += 1) { const w = -Math.PI / 2 + (Math.random() - 0.5) * 2.6; staub(SAFT, x, y, Math.cos(w) * v * Math.random(), Math.sin(w) * v * (0.3 + 0.7 * Math.random()), 0.45, r * (0.5 + Math.random()), { farbe }); } }
  // Portionen fliegen in ihren Behälter; gezählt wird im Bild erst bei der Landung.
  function inBehaelter(i, n, x, y, spaet) {
    const M1 = beMitte(i); unterwegs[i] += n; for (let k = 0; k < n; k += 1) fliegt(`p-${PORTION[i]}${1 + (k % 2)}`, x + (k - (n - 1) / 2) * L.beB * 0.12, y, M1.x, M1.y, L.beB * 0.34, L.beB * 0.5, 0.24, { spaet: spaet + k * 0.05, nach: () => { unterwegs[i] = Math.max(0, unterwegs[i] - 1); if (!k && i !== kern.MAIS) ton("doener.fuellen", { laut: 0.35, hoehe: 0.8 + 0.08 * Math.random() }, 30); } });
  }
  let salatTon = 0;
  function ereignisse(S) {
    if (!S.ereignis.length) return; const l = S.ereignis; S.ereignis = [];
    if (state.stumm) { for (const e of l) if (e.art === "ende") schluss(S, e, true); return; }
    const selbst = griffe.size > 0, B0 = L.brettMitte, q0 = kurzHoch(), spiel = state.phase === "spiel";
    for (const e of l) {
      if (e.art === "brotauf") { const O = L.laibOrt[e.i]; ton("doener.brot", { laut: 0.6 }, 0); for (let k = 0; k < 4; k += 1) staub(DAMPF, O.x + (Math.random() - 0.5) * L.laib * 0.7, O.y - L.laib * 0.3, 0, -L.B * 0.06, 0.8, L.laib * 0.16); state.gekonnt.add("brotauf"); }
      else if (e.art === "brotab") { const O = L.laibOrt[e.i]; fliegt("brot-gold", O.x, O.y, L.packX, L.packU - L.doener * 0.15, L.laib, L.doener * 0.6, 0.2, {}); packSeit = state.zeit + 0.17; ton("doener.fuellen", { laut: 0.5, hoehe: 0.72 }, 0); state.gekonnt.add("brotab"); }
      else if (e.art === "brotweg") { const O = L.laibOrt[e.i]; fliegt("brot-schwarz", O.x, O.y, L.muell.mx, L.muell.my + 8, L.laib, L.muell.w * 0.7, 0.34, { hoch: L.B * 0.16, dreh: 3, nach: () => ton("doener.muell", { laut: 0.6 }, 0) }); state.gekonnt.add("brotweg"); }
      else if (e.art === "gold") { const O = L.laibOrt[e.i]; for (let k = 0; k < 5; k += 1) staub(DAMPF, O.x + (Math.random() - 0.5) * L.laib * 0.6, O.y - L.laib * 0.4, 0, -L.B * 0.08, 1, L.laib * 0.2); }
      else if (e.art === "schwarz") { const O = L.laibOrt[e.i]; for (let k = 0; k < 9; k += 1) staub(RAUCH, O.x + (Math.random() - 0.5) * L.laib * 0.7, O.y - L.laib * 0.4, (Math.random() - 0.5) * 12, -L.B * (0.08 + 0.1 * Math.random()), 1.5, L.laib * 0.26); }
      else if (e.art === "fleisch") {
        const Q = L.rolle, M1 = beMitte(0), x = schnittSpur && !schnittSpur.los ? schnittSpur.x : Q.mx; ton("doener.saebel", { laut: 0.8, hoehe: 0.96 + 0.08 * Math.random() }, 0);
        if (!selbst) { Object.assign(saebel, { x: Q.mx, y: Q.y + Q.h * 0.85, dreh: -0.5, seit: state.zeit }); schnittSpur = { x: Q.mx, y0: Q.y + Q.h * 0.08, y1: Q.y + Q.h * 0.86, los: state.zeit }; }
        for (let k = 0; k < 6; k += 1) { const y = Q.y + Q.h * (0.25 + 0.11 * k); fliegt(`s-fleisch${1 + (k % 5)}`, x + (Math.random() - 0.5) * Q.w * 0.3, y, M1.x + (Math.random() - 0.5) * L.beB * 0.5, M1.y, L.beB * 0.26, L.beB * 0.24, 0.26 + 0.03 * k, { hoch: -L.B * 0.01, dreh: 3 - 6 * Math.random() }); }
        if (e.drin) inBehaelter(0, e.drin, Q.mx, Q.u - Q.h * 0.12, 0.1);
        for (let k = 0; k < 6; k += 1) staub(DAMPF, x + (Math.random() - 0.5) * Q.w * 0.3, Q.y + Q.h * (0.2 + 0.6 * Math.random()), 8, -L.B * 0.05, 1, Q.w * 0.13); if (spiel) kids()?.vibrate?.(10); state.gekonnt.add("fleisch");
      }
      else if (e.art === "schnittleer") { ton("doener.saebel", { laut: 0.35, hoehe: 1.3 }, 0); if (!selbst) Object.assign(saebel, { x: L.rolle.mx, y: L.rolle.y + L.rolle.h * 0.8, dreh: -0.5, seit: state.zeit }); stuecke("s-fleisch3", L.rolle.mx, L.rolle.y + L.rolle.h * 0.6, 1, 40, L.beB * 0.06, L.boden); }
      else if (e.art === "aufsbrett") {
        const Q = L.roh[e.i]; brettBild = { art: e.i, n: 0, gut: 0, da: 0 }; dreh.wert = 0; const n = ROH[e.i], h = q0 * BRETTBREITE[n] * hoeheVon(n) / 2; fliegtAufs = true;
        fliegt(n, Q.mx, Q.u, B0.x, B0.y + h, Q.w * 0.6, q0 * BRETTBREITE[n], 0.16, { hoch: L.B * 0.05, nach: () => { fliegtAufs = false; brettStoss = 4; ton("doener.aufsbrett", { laut: 0.6, hoehe: [1, 1, 1.15, 1.05, 0.8][e.i] }, 0); } }); state.gekonnt.add("roh");
      }
      else if (e.art === "schnitt") {
        brettBild.n += e.gut || e.i === kern.TOMATE ? 1 : 0; if (e.i === kern.SALAT && e.gut) brettBild.da |= 1 << e.p; if (e.i === kern.TOMATE && e.gut) brettBild.gut += 1; brettStoss = 3;
        const senk = e.i === kern.TOMATE || e.p < 5, v = e.i === kern.TOMATE ? (brettBild.n - 2) * 0.2 : ((e.p % 5) + 0.5) / 5 - 0.5, x = B0.x + (senk ? v * q0 * 0.86 : 0), y = B0.y + (senk ? 0 : v * q0 * 0.86);
        if (!selbst) Object.assign(klinge, { x: x + 2, y: y + q0 * 0.1, dreh: senk ? 1.3 : 0.08, seit: state.zeit });
        if (e.i === kern.SALAT) { salatTon = 1 - salatTon; ton(salatTon ? "doener.salat" : "doener.salatzwei", { laut: 0.7, hoehe: 0.94 + 0.12 * Math.random() }, 0); if (e.gut) stuecke("s-salat", x, y, 3, L.B * 0.34, L.beB * 0.1, L.brettU); }
        else if (e.gut) { ton("doener.tomate", { laut: 0.7, hoehe: 0.95 + 0.1 * Math.random() }, 0); spritz(x, y, 6, "#e8402a", L.B * 0.4, L.B * 0.005); stuecke("s-tomate", x, y, 1, L.B * 0.2, L.beB * 0.11, L.brettU); }
        else { ton("doener.matsch", { laut: 0.8 }, 0); spritz(x, y, 16, "#d1301c", L.B * 0.55, L.B * 0.008); }
        if (spiel) kids()?.vibrate?.(6);
      }
      else if (e.art === "schale") { brettBild.da |= 1 << e.p; ton("doener.schaelen", { laut: 0.7, hoehe: e.p ? 1.08 : 1 }, 0); fliegt("s-schale", B0.x + (e.p ? 1 : -1) * q0 * 0.2, B0.y, B0.x + (e.p ? 1 : -1) * L.brettB * 0.5, L.brettU + L.beB * 0.3, L.beB * 0.4, L.beB * 0.3, 0.42, { hoch: L.B * 0.1, dreh: e.p ? 4 : -4 }); }
      else if (e.art === "hacken") { brettBild.n = e.n; brettStoss = 3; ton("doener.zwiebel", { laut: 0.7, hoehe: 0.94 + 0.03 * e.n }, 0); stuecke("s-zwiebel", B0.x, B0.y, 1, L.B * 0.26, L.beB * 0.08, L.brettU); if (!selbst) Object.assign(klinge, { x: B0.x + (e.n - 3) * q0 * 0.12, y: B0.y + (e.n % 2 ? 0 : -12), dreh: 1.2, seit: state.zeit }); if (spiel) kids()?.vibrate?.(5); }
      else if (e.art === "dose") { brettBild.n = e.n; if (e.n < 4) ton(["doener.dose", "doener.dosezwei", "doener.dosedrei"][e.n - 1], { laut: 0.6 }, 0); }
      else if (e.art === "fertig") {
        const B = { ...brettBild, offen: true, matsch: e.i === kern.TOMATE && brettBild.gut < 2 }; if (e.i === kern.SALAT || e.i === kern.TOMATE) B.n = 3; if (e.i === kern.ZWIEBEL) B.n = 5; nachbild = { B, t0: state.zeit };
        inBehaelter(e.i, e.drin, B0.x, B0.y, 0.12); if (e.i === kern.MAIS) { ton("doener.dosendeckel", { laut: 0.7 }, 0); ton("doener.mais", { laut: 0.6, verzoegerung: 0.18 }, 0); stuecke("s-mais", B0.x, B0.y - q0 * 0.2, 5, L.B * 0.4, L.beB * 0.05, L.brettU + 20); } dreh.wert = 0; state.gekonnt.add(`brett${e.i}`);
      }
      else if (e.art === "zutat") {
        const M1 = beMitte(e.i), D = S.brot, k = e.i === 0 ? D.f - 1 : 0, F = FUELL.find((f) => f[0] === e.i && f[1] === k); (D.kommt ||= {})[e.i * 2 + k] = state.zeit + 0.15;
        fliegt(`p-${PORTION[e.i]}1`, M1.x, M1.y, L.packX + F[2] * L.doener, L.packU - L.doener * TV * 0.9, L.beB * 0.5, L.doener * 0.36, 0.17, { hoch: L.B * 0.03 }); ton("doener.fuellen", { laut: 0.65, hoehe: 0.94 + 0.04 * e.i + 0.04 * Math.random() }, 0); state.gekonnt.add("zutat");
      }
      else if (e.art === "sauceaus") { if (S.brot && S.brot.s[e.i] >= K.SAUCE_GENUG) state.gekonnt.add("sauce"); if (e.voll && spiel) kids()?.vibrate?.(8); }
      else if (e.art === "bedient") {
        const G = gast(e.platz, e.nr), o = packOrt(), x = L.platz[e.platz], y = L.sims - L.leuteH * 0.32, gr = clamp(L.platzB * 0.26, 17, 38); ton("doener.papier", { laut: 0.6 }, 0); ton("doener.kasse", { laut: 0.45, hoehe: 1 + 0.02 * e.tip, verzoegerung: 0.22 }, 0);
        fliegt("doener-fertig", o.x, o.y - L.doener * 0.3, x, y, L.doener * 0.62, L.leuteH * 0.3, 0.2, { hoch: L.B * 0.03, dreh: 0.12, nach: () => { if (G && e.fertig) { G.geht = state.zeit; G.wie = "froh"; stimme(G, 3); } } }); if (zieht?.was === "doener") zieht = null;
        const zx = L.bonX[e.platz], zy = L.bonY + L.bonH * 0.42; zahl(`+${e.geld}`, zx, zy, gr, "#fff3d6", 1.25, 0.12); if (e.tip) zahl(`+${e.tip} Trinkgeld`, zx, zy + gr * 1.02, gr * 0.66, "#ffd04a", 1.45, 0.3); state.gekonnt.add("geben"); if (spiel) kids()?.vibrate?.(14);
      }
      else if (e.art === "zurueck") {
        const G = gast(e.platz); let text = ""; for (let i = 0; i < 5 && !text; i += 1) if (e.zuviel & (1 << i)) text = OHNE[i]; for (let i = 0; i < 3 && !text; i += 1) if (e.zuviel & (32 << i)) text = SAUCE[i].ohne; for (let i = 0; i < 5 && !text; i += 1) if (e.fehlt & (1 << i)) text = FEHLT[i]; for (let i = 0; i < 3 && !text; i += 1) if (e.fehlt & (32 << i)) text = SAUCE[i].fehlt;
        if (G) { G.sagt = { text, t0: state.zeit }; G.laute?.delete(0); stimme(G, 0); } ruettle("pack"); ruettle(`bon${e.platz}`); ton("doener.nein", { laut: 0.6 }, 0); if (spiel) kids()?.vibrate?.([12, 40, 12]);
      }
      else if (e.art === "teeda") { neuSeit.set(6, state.zeit); ton("doener.tee", { laut: 0.6 }, 0); }
      else if (e.art === "tee") { const G = gast(e.platz); if (G) { G.sagt = { text: "Danke!", t0: state.zeit }; stimme(G, 3); G.laute?.delete(0); G.laute?.delete(1); } ton("doener.tee", { laut: 0.6, hoehe: 1.1 }, 0); }
      else if (e.art === "weg") { const o = packOrt(); fliegt("doener-fertig", o.x, o.y - L.doener * 0.3, L.muell.mx, L.muell.my + 6, L.doener * 0.6, L.muell.w * 0.5, 0.26, { hoch: L.B * 0.06, dreh: 2, nach: () => ton("doener.muell", { laut: 0.7 }, 0) }); if (zieht?.was === "doener") zieht = null; }
      else if (e.art === "neu") { const i = { tomate: 2, zwiebel: 3, mais: 4, sauce: 5 }[e.was]; if (i) { neuSeit.set(i, state.zeit); ton(i < 5 ? "doener.deckel" : "doener.aufsbrett", { laut: 0.6 }, 0); } sagen(e.was); }
      else if (e.art === "gruppe") { if (e.was === "car") { car = { t: 0 }; if (schau && schau.d.b > 0.3) schau = null; } else ton("doener.fans", { laut: 0.6 }, 0); if (!state.angesagt.has(e.was)) { state.angesagt.add(e.was); sagen(e.was); } }
      else if (e.art === "kunde") { gastNeu(S, e.platz); const z = S.platz[e.platz].kunde.zeit; if (z > state.licht) { state.lichtAlt = state.licht; state.licht = z; state.lichtSeit = state.zeit; } }
      else if (e.art === "trocken") { const M1 = beMitte(0); hund = state.zeit; fliegt("p-fleisch-trocken", M1.x, M1.y, hundX(), L.sims - L.leuteH * 0.2, L.beB * 0.4, L.beB * 0.22, 0.5, { spaet: 0.2, hoch: L.B * 0.2, dreh: 5, nach: () => ton("doener.hund", { laut: 0.5 }, 0) }); }
      else if (e.art === "nein") {
        if (e.wo === "grill") ruettle(`grill${e.i}`); else if (e.wo === "voll" || e.wo === "schondrin") ruettle("pack"); else if (e.wo === "brett") ruettle("brett"); else if (e.wo === "behaelter") { ruettle(`b${e.i}`); ruettle(`roh${e.i}`); }
        else if (e.wo === "keinbrot") { ruettle(e.i < 5 ? `b${e.i}` : `s${e.i - 5}`); ruettle("grill0"); ruettle("grill1"); } else if (e.wo === "leer") { ruettle(`b${e.i}`); ruettle(`roh${e.i}`); }
        ton("doener.nein", { laut: 0.4 }, 90);
      }
      else if (e.art === "ende") schluss(S, e, false);
    }
  }

  // Einer geht ohne Döner: Er dreht sich um, der Rollladen fällt, das Licht
  // geht aus. Alles andere steht still.
  function schluss(S, e, stumm) {
    if (state.demo) { state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick / HZ; state.grund = e.grund; state.ansage = null; zieht = null; griffe.clear(); hinweis = null; saebel.an = klinge.an = 0;
    if (stumm) return;
    const G = e.platz >= 0 ? gast(e.platz) : null; if (G) { G.geht = state.zeit; G.wie = "boes"; G.dauer = 1.9; wartet = null; stimme(G, 2); }
    if (state.phase === "zuschauen") return;
    kids()?.vibrate?.([30, 40, 60]); clearStep(); stepTimer = window.setTimeout(finish, e.grund === "zeit" ? 60 : ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Handlungen und ihre Aufzeichnung
  // ---------------------------------------------------------------------------
  /*
   * Aufgezeichnet werden die Handlungen, nicht die Finger. Ein Zug ist
   *   a   der Schritt, in dem er wirkt
   *   c   laufende Nummer × 256 + Code; Code = Art × 16 + Wert (kern.TU)
   *   b   im Multiplayer die bis zu drei Züge davor, wenn sie höchstens 255
   *       Schritte zurückliegen: je 1 + 2 × (Code + 256 × Schritte davor), in
   *       Stellen zu 131072 – dort werden Züge, die innert 40 ms kommen, zu
   *       einem (live-spiel.js, zug). In der Hall of Fame ist b null.
   *   p   die Kasse bis dahin
   */
  const ZUG_VORHER = 3, STELLE = 131072; let liveMs = -9;
  function meldeZug(art, p) {
    if (state.phase !== "spiel" || state.stumm) return;
    const T = state.S.tick, code = art * 16 + p; let b = 0, stelle = 1;
    for (let i = 1; i <= ZUG_VORHER; i += 1) { const e = state.zugVerlauf[state.zugVerlauf.length - i]; if (!e || T - e.tick > 255) break; b += (1 + 2 * (e.code + 256 * (T - e.tick))) * stelle; stelle *= STELLE; }
    const ort = { a: T, b, c: state.zugNr * 256 + code }; state.zugVerlauf.push({ tick: T, code }); if (state.zugVerlauf.length > ZUG_VORHER) state.zugVerlauf.shift(); state.zugNr += 1;
    aufnahme?.zug(state.S.kasse, { ...ort, b: 0 });
    const live = window.LernappLiveSpiel; if (!shell?.live || !live?.zug || !live.gestartet?.()) return;
    // Zwei Züge in derselben Millisekunde (zwei Finger): Der zweite kommt einen Augenblick später, sonst gälte er drüben als alt.
    const ms = performance.now(), geld = state.S.kasse; if (ms - liveMs < 2) window.setTimeout(() => live.zug(geld, ort), 3); else { liveMs = ms; live.zug(geld, ort); }
  }
  function nachTat(S) { ereignisse(S); if (S.kasse !== state.punkte && !state.demo) { state.punkte = S.kasse; if (!state.stumm) shell.setCount(state.punkte); gegner?.takt(state.punkte); } }
  function handle(art, p = 0) {
    if (state.phase !== "spiel" || state.endet || state.autopilot || !state.S) return false;
    const ok = kern.tu(state.S, art, p); if (ok) { meldeZug(art, p); state.tatSeit = state.zeit; } nachTat(state.S); return ok;
  }

  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten
  // ---------------------------------------------------------------------------
  const griffe = new Map(); let zieht = null;
  const FANG = 28;          // so weit daneben gilt noch
  function zoneBei(x, y) {
    const S = state.S, l = []; const rein = (was, i, r) => { if (r) l.push([was, i, r]); };
    if (S.brot) { const m = L.muell; rein("muell", 0, R(m.x - 4, m.y - 4, m.w + 8, m.h + 8)); }
    if (S.tee) rein("tee", 0, L.tee);
    for (let i = 0; i < 5; i += 1) if (S.offen & (1 << i)) { rein("behaelter", i, L.behaelter[i]); if (i) rein("roh", i, L.roh[i]); }
    for (let i = 0; i < 2; i += 1) rein("grill", i, L.grillplatz[i]);
    if (S.offen & 32) for (let i = 0; i < 3; i += 1) rein("sauce", i, L.saucen[i]);
    rein("pack", 0, L.pack); rein("brett", 0, L.brett);
    const Q = L.rolle; rein("spiess", 0, R(Q.x - Q.w * 0.25, Q.y - 12, Q.w * 1.3, L.spiess.u - Q.y + 12));
    for (let p = 0; p < 4; p += 1) if (S.platz[p]) rein("platz", p, R(L.platzM[p] - L.platzB / 2, L.yF, L.platzB, L.sims - L.yF));
    let best = null, wert = FANG;
    for (const z of l) { const r = z[2], dx = Math.max(r.x - x, 0, x - r.x - r.w), dy = Math.max(r.y - y, 0, y - r.u), d = Math.hypot(dx, dy); if (d === 0) return { was: z[0], i: z[1] }; if (d < wert) { wert = d; best = z; } }
    return best ? { was: best[0], i: best[1] } : null;
  }
  const strichNeu = (G, x, y, t) => { G.s = { x, y, t }; G.e = { x, y, t }; G.fest = false; };
  function griffAn(id, x, y, t) {
    const z = zoneBei(x, y); if (!z || !state.S) return; const G = { id, was: z.was, i: z.i, x0: x, y0: y, x, y, t0: t, t }; griffe.set(id, G); strichNeu(G, x, y, t); state.tatSeit = state.zeit;
    const S = state.S;
    if (z.was === "behaelter") handle(TU.ZUTAT, z.i);
    else if (z.was === "roh") handle(TU.BRETT, z.i);
    else if (z.was === "grill") handle(TU.BROT, z.i);
    else if (z.was === "sauce") handle(TU.SAUCE_AN, z.i);
    else if (z.was === "platz") { if (S.brot) handle(TU.GEBEN, z.i); }
    else if (z.was === "spiess") { G.oben = y; G.tief = y; G.scharf = true; spiessZug(G); }
    else if (z.was === "brett") brettAn(G);
    else if (z.was === "pack") {
      // Liegt noch kein Brot da, holt der Tipp das fertige vom Grill.
      if (!S.brot) { const i = [0, 1].find((k) => kern.brotStand(S, k) === "gold"); if (i !== undefined) handle(TU.BROT, i); else { ruettle("grill0"); ruettle("grill1"); } }
      else if (!zieht) zieht = { was: "doener", id, dx: 0, dy: 0, x, y, weg: false };
    } else if (z.was === "tee" && !zieht) zieht = { was: "tee", id, dx: 0, dy: 0, x, y, weg: false };
  }
  // Wem ein Wurf gilt: Wer den Finger bis zu jemandem führt, meint ihn; wer
  // nur anwirft, dessen Richtung wird verlängert. Wem der Döner passt, der
  // ist leichter zu treffen.
  function wurfZiel(G, hilfe) {
    const S = state.S, dx = G.x - G.x0, dy = G.y - G.y0, yZ = L.sims - L.leuteH * 0.25; if (dy > -14) return -1;
    const x = G.y < L.sims + 24 ? G.x : G.x + dx / dy * (yZ - G.y) * 0.9; let best = -1, wert = 1e9;
    for (let p = 0; p < 4; p += 1) { const q = S.platz[p]; if (!q) continue; let w = Math.abs(L.platzM[p] - x); if (hilfe && S.brot && kern.besterBon(S.brot, q).passt) w *= 0.55; if (w < wert) { wert = w; best = p; } }
    return best;
  }
  function spiessZug(G) {
    // Ein Strich von oben nach unten schneidet, sobald er lang genug ist. Wer
    // den Finger wieder hochführt, schneidet mit ihm gleich noch einmal.
    const Q = L.rolle, soll = Q.h * 0.62; saebel.an = 1; saebel.x = clamp(G.x, Q.x, Q.x + Q.w); saebel.y = G.y; saebel.dreh = -0.5; saebel.seit = state.zeit;
    if (G.y < G.oben) G.oben = G.y; if (G.y > G.tief) G.tief = G.y;
    if (!G.scharf) { if (G.y < G.tief - Q.h * 0.13) { G.scharf = true; G.oben = G.y; G.tief = G.y; } return; }
    const d = G.y - G.oben; if (d > 6) schnittSpur = { x: G.x, y0: G.oben, y1: G.y, los: 0 };
    if (d >= soll) { handle(TU.FLEISCH, 15); G.scharf = false; G.tief = G.y; if (schnittSpur) schnittSpur.los = state.zeit; }
  }
  function spiessAus(G) { const d = G.y - G.oben, soll = L.rolle.h * 0.62; if (G.scharf && d >= L.rolle.h * 0.2) handle(TU.FLEISCH, clamp(Math.round(15 * d / soll), 5, 15)); if (schnittSpur && !schnittSpur.los) schnittSpur.los = state.zeit; saebel.an = 0; saebel.seit = state.zeit; }
  // --- Das Brett: Striche in beide Richtungen, auch ohne abzusetzen ---------
  function brettAn(G) {
    const B = state.S.brett; strichNeu(G, G.x, G.y, G.t); G.w1 = G.w2 = 0; G.richtung = null; G.p = { x: G.x, y: G.y };
    if (!B) { klinge.an = 0; return; }
    klinge.an = B.art === kern.MAIS ? 0 : 1; klinge.x = G.x; klinge.y = G.y; klinge.dreh = 1.3; klinge.seit = state.zeit;
    if (B.art === kern.ZWIEBEL && B.da === 3) { handle(TU.SCHNITT, 2); G.fest = true; }
  }
  function brettZug(G, x, y, t) {
    const B = state.S.brett, q = kurzHoch(), M1 = L.brettMitte; if (!B) return;
    if (B.art === kern.MAIS) { dosenZug(G, x, y, q, M1); return; }
    klinge.an = 1; klinge.x = x; klinge.y = y; klinge.seit = state.zeit;
    const s = G.s, e = G.e, ds = Math.hypot(x - s.x, y - s.y), de = Math.hypot(e.x - s.x, e.y - s.y);
    if (de < 4 && ds < 4) { G.s = { x, y, t }; G.e = { x, y, t }; return; }
    if (ds >= de) { e.x = x; e.y = y; e.t = t; } else if (Math.hypot(x - e.x, y - e.y) > Math.max(7, q * 0.11)) { G.s = { ...e }; G.e = { x, y, t }; G.fest = false; }
    brettStrich(G, B, q, M1);
  }
  function brettStrich(G, B, q, M1) {
    const s = G.s, e = G.e, dx = e.x - s.x, dy = e.y - s.y, d = Math.hypot(dx, dy); if (d > 8) klinge.dreh = Math.abs(dy) >= Math.abs(dx) ? 1.3 : 0.1; if (G.fest) return;
    if (B.art === kern.SALAT) {
      if (d < q * 0.4) return; G.fest = true; const senk = Math.abs(dy) >= Math.abs(dx), m = senk ? ((s.x + e.x) / 2 - M1.x) / (q * 0.86) : ((s.y + e.y) / 2 - M1.y) / (q * 0.86);
      handle(TU.SCHNITT, (senk ? 0 : 5) + clamp(Math.floor((m + 0.5) * 5), 0, 4));
    } else if (B.art === kern.TOMATE) { if (d < q * 0.4) return; G.fest = true; const v = d / q / Math.max(0.012, (e.t - s.t) / 1000); handle(TU.SCHNITT, v >= 2.6 ? 1 : 0); }
    else if (B.da !== 3) { if (d < q * 0.3) return; G.fest = true; let p = dx >= 0 ? 1 : 0; if (B.da & (1 << p)) p = 1 - p; handle(TU.SCHNITT, p); }
    else { if (d < q * 0.24) return; G.fest = true; handle(TU.SCHNITT, 2); }
  }
  // Die Dose geht auf, wenn der Finger einmal rundherum fährt – um den Deckel
  // oder sonst irgendwo auf dem Brett: Es zählt, was mehr ergibt.
  function dosenZug(G, x, y, q, M1) {
    const norm = (w) => { let v = w; while (v > Math.PI) v -= TAU; while (v < -Math.PI) v += TAU; return v; }, dx = x - G.p.x, dy = y - G.p.y; if (Math.hypot(dx, dy) < Math.max(5, q * 0.07)) return;
    const ri = Math.atan2(dy, dx); if (G.richtung !== null) { const d = norm(ri - G.richtung); if (Math.abs(d) < 2) G.w1 += d; } G.richtung = ri;
    const rad = Math.hypot(x - M1.x, y - M1.y), alt = Math.hypot(G.p.x - M1.x, G.p.y - M1.y); if (rad > 6 && alt > 6) { const d = norm(Math.atan2(y - M1.y, x - M1.x) - Math.atan2(G.p.y - M1.y, G.p.x - M1.x)); if (Math.abs(d) < 1.6) G.w2 += d; }
    G.p = { x, y }; const VIERTEL = 1.38; let w = Math.max(Math.abs(G.w1), Math.abs(G.w2));
    while (w >= VIERTEL) { if (!handle(TU.SCHNITT, 0)) break; G.w1 -= Math.sign(G.w1) * Math.min(Math.abs(G.w1), VIERTEL); G.w2 -= Math.sign(G.w2) * Math.min(Math.abs(G.w2), VIERTEL); w = Math.max(Math.abs(G.w1), Math.abs(G.w2)); if (!state.S.brett) { G.w1 = G.w2 = w = 0; break; } }
    dreh.wert = clamp(w / VIERTEL, 0, 1);
  }
  function griffZug(id, x, y, t) {
    const G = griffe.get(id); if (!G || !state.S) return; G.x = x; G.y = y; G.t = t; state.tatSeit = state.zeit;
    if (zieht && zieht.id === id) {
      zieht.dx = x - G.x0; zieht.dy = y - G.y0; zieht.x = x; zieht.y = y; const m = L.muell; zieht.weg = zieht.was === "doener" && Math.hypot(x - m.mx, y - m.my) < m.w * 0.85;
      zielt = zieht.weg || zieht.dy > -24 ? -1 : wurfZiel(G, zieht.was === "doener"); return;
    }
    if (G.was === "spiess") spiessZug(G);
    else if (G.was === "brett") brettZug(G, x, y, t);
    // Wer die Rohware nimmt, darf gleich aufs Brett weiterfahren und schneiden.
    else if (G.was === "roh" && state.S.brett) { const r = L.brett; if (x > r.x - 6 && x < r.x + r.w + 6 && y > r.y - 6 && y < r.u) { G.was = "brett"; brettAn(G); if (state.S.brett.art === kern.ZWIEBEL) G.fest = false; } }
  }
  function griffAus(id, abbruch = false) {
    const G = griffe.get(id); if (!G) return; griffe.delete(id); state.tatSeit = state.zeit;
    if (G.was === "sauce") handle(TU.SAUCE_AUS, G.i);
    else if (G.was === "spiess") spiessAus(G);
    else if (G.was === "brett") { klinge.an = 0; klinge.seit = state.zeit; }
    else if (G.was === "muell" && !abbruch) handle(TU.WEG);
    if (zieht && zieht.id === id) {
      const z = zieht, kurz = Math.hypot(z.dx, z.dy) < 12, S = state.S; let p = z.weg ? -1 : wurfZiel(G, z.was === "doener"); zielt = -1;
      if (abbruch) { zieht = null; return; }
      if (z.was === "tee") { zieht = null; if (kurz) p = eiligster(S); if (p >= 0) handle(TU.TEE, p); return; }
      if (z.weg) handle(TU.WEG); else if (!kurz && p >= 0 && z.dy < -Math.min(44, L.doener * 0.3)) handle(TU.GEBEN, p);
      zieht = null;
    }
  }
  function eiligster(S) { let w = 1e9, p = -1; S.platz.forEach((q, i) => { if (q && q.rest / q.max < w) { w = q.rest / q.max; p = i; } }); return p; }
  const alleLos = () => { for (const id of [...griffe.keys()]) griffAus(id, true); for (const t of [...tasten]) tasteAus(t); };

  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  const zeitVonE = (event) => (event.timeStamp > 0 ? event.timeStamp : performance.now());
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.button > 0 || !canvas || !L) return;
    if (state.phase === "bereit") { if (!shell.live && bereit) losGehts(); return; }
    if (state.phase !== "spiel" || state.endet) return;
    try { host.setPointerCapture?.(event.pointerId); } catch {}
    griffAn(event.pointerId, ...ortIm(event), zeitVonE(event));
  });
  window.addEventListener("pointermove", (event) => {
    if (!griffe.has(event.pointerId) || state.endet) return;
    // Schnelle Striche liefern mehrere Punkte auf einmal.
    const l = event.getCoalescedEvents?.() || []; if (l.length > 1) for (const e of l) griffZug(event.pointerId, ...ortIm(e), zeitVonE(e)); else griffZug(event.pointerId, ...ortIm(event), zeitVonE(event));
  });
  window.addEventListener("pointerup", (event) => griffAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => griffAus(event.pointerId, true));
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });

  // 1–5 Zutaten, Q W E Saucen (halten), A S die Brote, Leertaste einpacken,
  // T Çay, X wegwerfen. Geschnitten wird mit der Maus.
  const tasten = new Set();
  const TASTEN = { Digit1: [TU.ZUTAT, 0], Digit2: [TU.ZUTAT, 1], Digit3: [TU.ZUTAT, 2], Digit4: [TU.ZUTAT, 3], Digit5: [TU.ZUTAT, 4], KeyQ: [TU.SAUCE_AN, 0], KeyW: [TU.SAUCE_AN, 1], KeyE: [TU.SAUCE_AN, 2], KeyA: [TU.BROT, 0], KeyS: [TU.BROT, 1], KeyX: [TU.WEG, 0], Backspace: [TU.WEG, 0], Space: [TU.GEBEN, -1], KeyT: [TU.TEE, -1] };
  function tasteAus(code) { if (!tasten.delete(code)) return; const w = TASTEN[code]; if (w && w[0] === TU.SAUCE_AN) handle(TU.SAUCE_AUS, w[1]); }
  document.addEventListener("keydown", (event) => {
    const w = TASTEN[event.code]; if (!w || event.ctrlKey || event.metaKey || event.altKey) return; const tag = document.activeElement?.tagName; if (tag === "INPUT" || tag === "BUTTON" || tag === "TEXTAREA") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return; event.preventDefault(); if (event.repeat) return;
    if (state.phase === "bereit") { if (!shell.live && bereit) losGehts(); return; }
    tasten.add(event.code); let p = w[1]; const S = state.S;
    if (p < 0) { if (w[0] === TU.GEBEN) { const Z = S.brot ? kern.ziel(S) : null; p = Z ? Z.p : -1; } else p = eiligster(S); }
    if (p >= 0) handle(w[0], p);
  });
  document.addEventListener("keyup", (event) => tasteAus(event.code));
  window.addEventListener("blur", alleLos);

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S; state.rest = Math.min(state.rest + dt * HZ, 12);
    while (state.rest >= 1 && !S.aus) {
      state.rest -= 1;
      if (state.autopilot) for (const e of kern.pilot(S, state.autopilot)) { if (kern.tu(S, e.art, e.p)) meldeZug(e.art, e.p); nachTat(S); }
      kern.schritt(S); if (S.ereignis.length) nachTat(S);
    }
    if (S.aus) state.rest = 0;
  }
  // Vor dem Start führt sich der Stand selbst vor – nie mit den ersten Kunden, sonst meint man, die eigene
  // Runde laufe schon. Geprüfte Läufe, still vorgespult: Zu sehen ist der Betrieb am Abend.
  const DEMO_SAATEN = [16, 9, 22, 24], DEMO_AB = 12, DEMO_S = 32; let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length), demoDa = false;
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), D = state.demo = { S, P: kern.pilotNeu({ guete: "geuebt", saat, lern: 0, ziel: 2, brote: 1 }), rest: 0, bis: 0 };
    state.stumm = true; for (let n = 0; n < 9000 && !S.aus && S.kommt.nr < DEMO_AB; n += 1) demoSchritt(D); state.stumm = false; D.bis = S.tick + DEMO_S * HZ; abgleichen(S);
  }
  function demoSchritt(D) { for (const e of kern.pilot(D.S, D.P)) kern.tu(D.S, e.art, e.p); kern.schritt(D.S); if (D.S.ereignis.length) ereignisse(D.S); }
  function demoTakt(dt) {
    if (!demoDa || !L) return; if (!state.demo || state.demo.S.aus || state.demo.S.tick > state.demo.bis) demoNeu();
    const D = state.demo; D.rest = Math.min(D.rest + dt * HZ, 8); while (D.rest >= 1) { D.rest -= 1; demoSchritt(D); if (!state.demo) return; }
  }

  let glutRest = 0;
  function nebenbei(dt) {
    const S = lauf(); if (!S || !bereit) return; const Q = L.rolle;
    state.dunkel = state.endet ? weich((state.zeit - state.endet - LADEN_AB - 1.35) / 0.7) : 0;
    if (state.endet && !state.laden && state.zeit - state.endet > LADEN_AB) { state.laden = true; ton("doener.rollladen", { laut: 0.85 }, 0); }
    if (!state.endet || state.dunkel < 0.5) {
      // Funken aus dem Grill, Dampf von Rolle, Fleisch und Broten
      glutRest += dt * (ruhig() ? 1.5 : 5 + 3 * (state.licht > 1)); while (glutRest >= 1) { glutRest -= 1; staub(FUNKE, Q.x - Q.w * (0.05 + 0.2 * Math.random()), Q.y + Q.h * (0.2 + 0.8 * Math.random()), 10 + 26 * Math.random(), -L.B * (0.04 + 0.1 * Math.random()), 0.5 + 0.6 * Math.random(), Math.max(0.7, L.B * 0.0022)); }
      if (Math.random() < dt * 1.6) staub(DAMPF, Q.mx + (Math.random() - 0.5) * Q.w * 0.6, Q.y + Q.h * (0.05 + 0.5 * Math.random()), 5, -L.B * 0.05, 1.6, Q.w * 0.16);
      for (let i = 0; i < 2; i += 1) { const s = S.grill[i]; if (s < 0) continue; const t = S.tick - s, O = L.laibOrt[i]; if (t > K.RAUCH && Math.random() < dt * (t > K.SCHWARZ ? 9 : 14 * (t - K.RAUCH) / (K.SCHWARZ - K.RAUCH) + 3)) staub(RAUCH, O.x + (Math.random() - 0.5) * L.laib * 0.6, O.y - L.laib * 0.5, (Math.random() - 0.5) * 10, -L.B * (0.07 + 0.07 * Math.random()), 1.3, L.laib * 0.22); else if (t > K.GOLD * 0.5 && t <= K.RAUCH && Math.random() < dt * 2.4) staub(DAMPF, O.x + (Math.random() - 0.5) * L.laib * 0.5, O.y - L.laib * 0.5, 0, -L.B * 0.06, 1, L.laib * 0.17); }
      if (S.brot && S.brot.f && Math.random() < dt * 1.8) staub(DAMPF, L.packX + (Math.random() - 0.5) * L.doener * 0.4, L.packU - L.doener * 0.66, 0, -L.B * 0.05, 1.1, L.doener * 0.1);
    }
    schauTakt(dt, S); teileTakt(dt); hinweisTakt(state.S, dt); kulissenTakt(S); stimmenTakt(); vorwaermen(S);
  }
  function takt(dt) {
    state.zeit += dt; bildDt = dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    nebenbei(dt);
  }
  function loop(now) { frame = window.requestAnimationFrame(loop); const dt = clamp((now - last) / 1000, 0, 0.1); last = now; messen(); takt(dt); zeichnen(); }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Welt: Der Zufall hält die Saat
  // (geist.js, zuschauer), und aus denselben Handlungen entsteht derselbe Lauf.
  let zugListe = [], zugNaechster = 0, zugAnker = -1, zugErwartet = 0, gesehenBis = -Infinity;
  function zugAuspacken(z) {
    const nr = Math.floor(z.c / 256), code = z.c - nr * 256, l = [];
    if (nr > zugErwartet) { const vorher = []; let rest = Math.max(0, Math.round(z.b || 0)); for (let i = 1; i <= ZUG_VORHER && rest > 0; i += 1) { const w = rest % STELLE; rest = Math.floor(rest / STELLE); if (!w) break; const v = (w - 1) / 2; vorher.push({ code: v % 256, a: z.a - Math.floor(v / 256) }); } for (let i = Math.min(nr - zugErwartet, vorher.length); i >= 1; i -= 1) l.push({ nr: nr - i, code: vorher[i - 1].code, a: vorher[i - 1].a, t: z.t }); }
    if (nr >= zugErwartet) { l.push({ nr, code, a: z.a, t: z.t }); zugErwartet = nr + 1; } return l;
  }
  function zuegeAnwenden() { const S = state.S; while (zugNaechster < zugListe.length && zugListe[zugNaechster].a <= S.tick) { const e = zugListe[zugNaechster]; zugNaechster += 1; const art = Math.floor(e.code / 16); if (art) { kern.tu(S, art, e.code % 16); nachTat(S); } } }
  function zuschauSchritt() { zuegeAnwenden(); kern.schritt(state.S); if (state.S.ereignis.length) nachTat(state.S); }
  function neuAufbauen() { const bis = state.S.tick; state.stumm = true; state.S = kern.neuerLauf(state.S.W); state.endet = 0; zugNaechster = 0; while (state.S.tick < bis && !state.S.aus) zuschauSchritt(); state.stumm = false; abgleichen(state.S); state.punkte = state.S.kasse; shell.setCount(state.punkte); }
  function zuschauenTakt() {
    if (!zuschauer?.seit) return; const jetztMs = zuschauer.jetzt(); let spaet = false;
    for (const z of zuschauer.seit(gesehenBis, Infinity)) { gesehenBis = z.t; for (const e of zugAuspacken(z)) { zugListe.push(e); if (e.a < state.S.tick) spaet = true; } }
    if (spaet) { zugListe.sort((x, y) => x.nr - y.nr); neuAufbauen(); }
    while (zugAnker + 1 < zugListe.length && zugListe[zugAnker + 1].t <= jetztMs) zugAnker += 1;
    // Live gut eine Sekunde hinterher: Kommt ein Zug spät oder geht er verloren, bringt ihn erst der nächste mit –
    // mit weniger Abstand müsste von vorn gerechnet werden, und das Bild spränge.
    const anker = zugListe[zugAnker], verzug = zuschauer.live ? 66 : 2, ziel = Math.floor(anker ? anker.a + (jetztMs - anker.t) * (HZ / 1000) : jetztMs * (HZ / 1000)) - verzug;
    // Vorgespult: Bis kurz davor wird ohne Bild und Ton gerechnet.
    if (ziel - state.S.tick > 200) { state.stumm = true; for (let n = 0; n < 9000 && state.S.tick < ziel - 60 && !state.S.aus; n += 1) zuschauSchritt(); state.stumm = false; abgleichen(state.S); state.punkte = state.S.kasse; shell.setCount(state.punkte); }
    for (let n = 0; n < 200 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt();
    if (!state.S.aus) zuegeAnwenden();
    if (zuschauer.weiter?.() === false && state.S.aus) kulissenAus();
  }
  function zuschauenStarten() {
    if (!zuschauer?.lauf || !zuschauer.seit) return;
    if (!bereit) { ersteBilder?.then(zuschauenStarten); return; }
    startRun(); state.demo = null; state.phase = "zuschauen"; state.neuling = false; abgleichen(state.S); shell.setPhase("play");
    gesehenBis = -Infinity; zugListe = []; zugNaechster = 0; zugAnker = -1; zugErwartet = 0; zuschauer.los?.(); kulissenAn(); zuschauenTakt();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel"; state.demo = null; state.rest = 0; ladeEl?.remove(); ladeEl = null; state.ansage = null; for (const p of TEILE) p.leben = 0; abgleichen(state.S); state.tatSeit = state.zeit; schauNaechste = 6; schauZahl = 0; schauLetzte = "";
    shell.setPhase("play"); gegner?.los(); aufnahme?.los(); meldeZug(TU.START, 0); kulissenAn(); kids()?.vibrate?.(8); ton("doener.deckel", { laut: 0.6 }, 0);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, gekonnt: new Set(), angesagt: new Set(), ratSeit: 0, ratWas: "", tatSeit: 0, licht: 0, lichtAlt: 0, lichtSeit: -9, ansage: null, dunkel: 0, laden: false, zugNr: 0, zugVerlauf: [], stumm: false });
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {});
    griffe.clear(); tasten.clear(); zieht = null; zielt = -1; schnittSpur = null; hinweis = null; wackel.clear(); neuSeit.clear(); gaeste = []; zahlen = []; schau = null; car = null; hund = null; saebel.an = klinge.an = 0; saebel.seit = klinge.seit = -9; redet = -9; wartet = null;
    shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt dnr-prompt", "Schneide, röste und packe ein, was auf den Bons steht. Geht jemand ohne Döner, ist Feierabend.");
    shell.play.append(promptEl, buildPlatz()); view.cssW = 0; view.cssH = 0;
    if (!demoDa) { ladeEl = shell.el("div", "dnr-laden"); ladeEl.append(shell.el("div", "dnr-balken")); feld.append(ladeEl); ladeStand(ladeAnteil); promptEl.hidden = !bereit; }
    messen(); if (demoDa) demoNeu();
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  let ladeAnteil = 0, alles = false, ersteBilder = null;
  function ladeStand(k) { ladeAnteil = k; const b = ladeEl?.firstChild; if (b) b.style.setProperty("--k", String(k)); }
  function geladen() {
    bereit = true; if (promptEl) promptEl.hidden = false; ebenen.clear(); vorrat.clear(); vorratPunkte = 0; spiessBild = null;
    // Ab jetzt startet ein Tipp die Runde; die Vorführung wartet noch auf ihre Bilder.
    ladeListe(DEMO_BILDER, 6).then(() => { demoDa = true; ladeEl?.remove(); ladeEl = null; if (state.phase === "bereit") demoNeu(); return ladeListe(DANN.filter((n) => !DEMO_BILDER.includes(n)), 3); }).then(() => { alles = true; });
  }

  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return;
    if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); };
    window.requestAnimationFrame(weiter);
  }
  const WER = { kuh: "Die Kuh ging hungrig", kurier: "Der Kurier fuhr leer davon" };
  function grundText() { const S = state.S; if (state.grund !== "weg") return ""; const q = S.platz[S.verlierer]; return (q && WER[q.kunde.art]) || "Jemand ging hungrig"; }
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep(); stopLoop(); kulissenAus(); if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (state.phase === "spiel" && !state.S.aus) { if (kern.tu(state.S, TU.SCHLUSS, 0)) meldeZug(TU.SCHLUSS, 0); state.grund = "zeit"; state.dauer = state.S.tick / HZ; }
    state.phase = "ende"; const S = state.S, punkte = S.kasse; state.punkte = punkte;
    const geist = aufnahme?.ende(gegner?.ende(punkte) || null) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({
      label: "Umsatz in Franken", points: punkte,
      rechnung: S.doener ? [{ was: `${S.doener} Döner`, punkte: S.preise }, S.trinkgeld ? { was: "Trinkgeld", punkte: S.trinkgeld } : null].filter(Boolean) : null,
      detail: [grundText(), `${Math.round(state.dauer || S.tick / HZ)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Döner", area: "geschwindigkeit", accent: "#E8622A", accentDark: "#7a2c10", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "kebabStand", fassung: "z1", zufall, zuege: true, einheit: "Franken", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "kebabStand", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z1", zufall }) || null; }
  startRun();
  ersteBilder = ladeListe(ERST, 6, ladeStand).then(geladen);
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  window.addEventListener("resize", () => { sicher = null; messen(); });
  window.addEventListener("orientationchange", () => { sicher = null; messen(); });
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });

  // Die Welt als Text: die ersten n Kunden – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const W = state.S.W, l = []; for (let i = 1; i <= n; i += 1) { const q = kern.kunde(W, i); l.push(`${i} ${q.art || "-"} ${figurVon(q)} ${q.bon.map((b) => `${b.f}/${b.g}/${b.s}`).join("+")} ${q.abstand} ${q.geduld}`); } return l.join("\n"); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappDoener = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, messen, griffAn, griffZug, griffAus,
    plan: () => L, bereit: () => bereit, alles: () => alles, abgleichen: () => abgleichen(state.S),
    // Ein Bildpunkt lesen erzwingt das Rastern (für Zeitmessungen).
    fertigMalen: () => g.getImageData(0, 0, 1, 1).data[0],
    // Der eingebaute Pilot spielt (true, ein Name aus kern.GUETE oder { … }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
