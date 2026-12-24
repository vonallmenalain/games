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
      NEU: { 4: "tomate", 6: "zwiebel", 8: "mais", 10: "sauce", 12: "ohne", 15: "car", 21: "doppelt", 24: "wieimmer", 25: "match", 29: "kurier", 31: "zwei" },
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
      if (n < 31) return { art: "" };
      const m = (n - 31) % 13, r = Math.floor((n - 31) / 13);
      if (m === 1) return r < 2 ? { art: "stamm", wer: 2 + r, neu: true } : { art: "stamm", wer: r % 4 };
      if (m >= 3 && m <= 5) return { art: "car", i: m - 3, von: 3 };
      if (m === 6) return { art: "kurier" };
      if (m === 7) return { art: "stamm", wer: r < 2 ? 2 + r : (r + 1) % 4 };
      if (m >= 9) return { art: "match", i: m - 9, von: 4 };
      return { art: "" };
    }
    // Ein Döner: f Portionen Fleisch, g Gemüse (Bits 1 Salat, 2 Tomaten,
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
      } else q.bon = [bestellung(n, z)];
      if (P.art === "") { const v = n > 1 ? kunde(W, n - 1).figur : -1; q.figur = Math.floor(z() * 8); if (n > 1 && kunde(W, n - 1).art === "" && q.figur === v) q.figur = (q.figur + 1 + Math.floor(z() * 6)) % 8; }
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
      if (D.f < b.f) fehlt |= 1;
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
  if (document.body?.dataset?.page !== "doener" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall.fuer("kebabStand");
  const TAU = Math.PI * 2, FASSUNG = "z1";
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const weich = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
  const raus = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
  const naeher = (a, b, k) => a + (b - a) * clamp(k, 0, 1);
  const ruhig = () => Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  const ENDE_MS = 3100, NEULING = 3, TOP_COUNT = 5;

  const cloudApi = window.LernappGameCloud;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.doener", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : { read: () => ({ runs: 0, scores: [] }), write: (data) => data, update(fn) { return fn(this.read()); }, onChange: () => () => {} };

  // Was in den Behältern liegt und auf den Bons steht.
  const WARE = ["Fleisch", "Salat", "Tomaten", "Zwiebeln", "Mais"];
  const SAUCE = [
    { id: "cocktail", name: "Cocktail", farbe: "#f08a5e", hell: "#ffc3a0", tief: "#b2502c" },
    { id: "kraeuter", name: "Kräuter", farbe: "#f3f4e2", hell: "#ffffff", tief: "#7d9a4c" },
    { id: "scharf", name: "Scharf", farbe: "#d5281c", hell: "#ff6a4c", tief: "#7d0f0c" },
  ];

  // ---------------------------------------------------------------------------
  // Die Bildschicht
  // ---------------------------------------------------------------------------
  /*
   * Jedes Teil ist ein Bild: doener/<name>.webp mit durchsichtigem Grund. Die
   * Tabelle sagt zu jedem Namen
   *
   *   v    Breite durch Höhe (gilt, solange keine Datei da ist; sonst zählt
   *        die Datei)
   *   a    der Anker im Bild: [von links, von oben], 0 bis 1 – dieser Punkt
   *        kommt dorthin, wo das Spiel das Teil hinstellt
   *   m    der Platzhalter: malt das Teil in ein Feld von w × h
   *   s    Grösse gegen die, die das Spiel verlangt (1 = genau so breit)
   *
   * DATEIEN nennt, was in doener/ wirklich liegt; alles andere malt sein
   * Platzhalter. Wer Bilder austauscht, ändert nur diese beiden Stellen.
   */
  const ORT = "doener/", STAND = "?v=1";
  const DATEIEN = [];

  const P = {};
  // Kleine Helfer für die Platzhalter.
  const rund = (q, x, y, w, h, r) => { q.beginPath(); q.roundRect ? q.roundRect(x, y, w, h, r) : q.rect(x, y, w, h); };
  const oval = (q, x, y, rx, ry, w = 0) => { q.beginPath(); q.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), w, 0, TAU); };
  const verlauf = (q, x0, y0, x1, y1, ...f) => { const v = q.createLinearGradient(x0, y0, x1, y1); f.forEach((c, i) => v.addColorStop(f.length > 1 ? i / (f.length - 1) : 0, c)); return v; };
  const kugel = (q, x, y, r, ...f) => { const v = q.createRadialGradient(x, y, 0, x, y, r); f.forEach((c, i) => v.addColorStop(f.length > 1 ? i / (f.length - 1) : 0, c)); return v; };
  const wuerfel = (n) => kern.wuerfel(n * 2654435761);

  // --- Arbeitsfläche ---------------------------------------------------------
  P.theke = (q, w, h) => {
    q.fillStyle = verlauf(q, 0, 0, w, h, "#c9ced2", "#a7afb5", "#8d969d"); q.fillRect(0, 0, w, h);
    const z = wuerfel(3); q.lineWidth = 1; for (let i = 0; i < h; i += 2) { q.strokeStyle = `rgba(${z() < 0.5 ? "255,255,255" : "40,50,60"},${0.03 + 0.05 * z()})`; q.beginPath(); q.moveTo(0, i + 0.5); q.lineTo(w, i + 0.5); q.stroke(); }
  };
  P.brett = (q, w, h) => {
    rund(q, 0, h * 0.06, w, h * 0.94, w * 0.05); q.fillStyle = "#8a5a30"; q.fill();
    rund(q, 0, 0, w, h * 0.94, w * 0.05); q.fillStyle = verlauf(q, 0, 0, w, h, "#e2b277", "#d09a5c", "#bf8547"); q.fill(); q.save(); q.clip();
    const z = wuerfel(5); for (let i = 0; i < 16; i += 1) { const y = h * z(); q.strokeStyle = `rgba(110,66,28,${0.08 + 0.16 * z()})`; q.lineWidth = 1 + 2 * z(); q.beginPath(); q.moveTo(0, y); q.bezierCurveTo(w * 0.3, y + h * 0.05 * (z() - 0.5), w * 0.6, y - h * 0.05 * (z() - 0.5), w, y + h * 0.03 * (z() - 0.5)); q.stroke(); }
    q.restore(); oval(q, w * 0.94, h * 0.47, w * 0.018, h * 0.06); q.fillStyle = "rgba(70,40,16,0.6)"; q.fill();
  };
  P.behaelter = (q, w, h) => {
    rund(q, 0, 0, w, h, w * 0.1); q.fillStyle = verlauf(q, 0, 0, w, h, "#f2f5f7", "#b9c1c7", "#8f99a1"); q.fill();
    rund(q, w * 0.07, h * 0.07, w * 0.86, h * 0.84, w * 0.08); q.fillStyle = verlauf(q, 0, 0, 0, h, "#4b545b", "#7d868d", "#a2abb1"); q.fill();
    rund(q, w * 0.13, h * 0.24, w * 0.74, h * 0.62, w * 0.06); q.fillStyle = verlauf(q, 0, h * 0.2, 0, h, "#7f888f", "#a4adb3"); q.fill();
  };
  P.deckel = (q, w, h) => {
    rund(q, 0, 0, w, h, w * 0.1); q.fillStyle = verlauf(q, 0, 0, w, h, "#fafcfd", "#c4ccd1", "#98a2a9"); q.fill(); rund(q, w * 0.09, h * 0.09, w * 0.82, h * 0.82, w * 0.07); q.strokeStyle = "rgba(60,72,80,0.35)"; q.lineWidth = w * 0.02; q.stroke();
    oval(q, w * 0.5, h * 0.52, w * 0.13, h * 0.1); q.fillStyle = "rgba(40,50,58,0.4)"; q.fill(); oval(q, w * 0.5, h * 0.47, w * 0.12, h * 0.1); q.fillStyle = kugel(q, w * 0.46, h * 0.43, w * 0.16, "#ffffff", "#8b959c"); q.fill();
  };
  P.grill = (q, w, h) => {
    rund(q, 0, 0, w, h, w * 0.06); q.fillStyle = verlauf(q, 0, 0, w, 0, "#3a3f44", "#5c646a", "#2a2e32"); q.fill();
    rund(q, w * 0.07, h * 0.05, w * 0.86, h * 0.88, w * 0.04); q.fillStyle = "#1a0f0c"; q.fill();
    for (let i = 0; i < 9; i += 1) { const y = h * (0.1 + 0.09 * i); q.lineCap = "round"; q.strokeStyle = "rgba(255,70,10,0.35)"; q.lineWidth = h * 0.045; q.beginPath(); q.moveTo(w * 0.13, y); q.lineTo(w * 0.87, y); q.stroke(); q.strokeStyle = "#ff9a3c"; q.lineWidth = h * 0.016; q.stroke(); }
  };
  P.brotgrill = (q, w, h) => {
    rund(q, 0, 0, w, h, w * 0.08); q.fillStyle = verlauf(q, 0, 0, w, h, "#6b7278", "#41474c"); q.fill();
    for (let k = 0; k < 2; k += 1) { const y = h * (0.035 + 0.485 * k); rund(q, w * 0.06, y, w * 0.88, h * 0.445, w * 0.05); q.fillStyle = verlauf(q, 0, y, 0, y + h * 0.45, "#1d1f21", "#34383b"); q.fill(); q.strokeStyle = "rgba(255,120,50,0.22)"; q.lineWidth = h * 0.012; for (let i = 1; i < 7; i += 1) { q.beginPath(); q.moveTo(w * 0.1, y + h * 0.445 * i / 7); q.lineTo(w * 0.9, y + h * 0.445 * i / 7); q.stroke(); } }
  };
  P.papier = (q, w, h) => {
    q.beginPath(); q.moveTo(w * 0.04, h * 0.1); q.lineTo(w * 0.93, h * 0.02); q.lineTo(w, h * 0.88); q.lineTo(w * 0.1, h); q.closePath(); q.fillStyle = verlauf(q, 0, 0, w, h, "#fffdf6", "#ece5d4"); q.fill(); q.save(); q.clip();
    q.fillStyle = "rgba(196,40,36,0.16)"; for (let i = 0; i < 9; i += 1) for (let j = 0; j < 8; j += 1) if ((i + j) % 2) q.fillRect(w * i / 9, h * j / 8, w / 9, h / 8);
    q.strokeStyle = "rgba(120,100,70,0.2)"; q.lineWidth = 1.2; q.beginPath(); q.moveTo(0, h * 0.4); q.lineTo(w, h * 0.55); q.moveTo(w * 0.4, 0); q.lineTo(w * 0.55, h); q.stroke(); q.restore();
  };

  // --- Fleisch ---------------------------------------------------------------
  function rolle(q, w, h, roh) {
    // Der Umriss: oben breiter, mit wulstigen Lagen.
    const halb = (v) => w * (0.5 - 0.13 * v * v - 0.05 * (1 - Math.min(1, v * 12)) - 0.07 * Math.max(0, (v - 0.94) * 16)) * (1 + 0.012 * Math.sin(v * 70));
    const z = wuerfel(roh ? 9 : 7);
    q.save(); q.beginPath(); for (let i = 0; i <= 60; i += 1) q.lineTo(w / 2 + halb(i / 60), h * i / 60); for (let i = 60; i >= 0; i -= 1) q.lineTo(w / 2 - halb(i / 60), h * i / 60); q.closePath(); q.clip();
    q.fillStyle = roh ? "#c98a74" : "#8a4b22"; q.fillRect(0, 0, w, h);
    const F = roh ? ["#dca48e", "#c07d68", "#e8bca8", "#b06e5c", "#d3947f"] : ["#a35a28", "#6d3616", "#b96f33", "#844219", "#542710", "#c98040"];
    for (let i = 0; i < 260; i += 1) { const y = h * z(), x = w * z(), l = w * (0.08 + 0.2 * z()), d = h * (0.006 + 0.012 * z()); q.fillStyle = F[Math.floor(z() * F.length)]; q.globalAlpha = 0.75; oval(q, x, y, l, d, (z() - 0.5) * 0.18); q.fill(); }
    q.globalAlpha = 1; for (let i = 0; i < 34; i += 1) { const y = h * (i + 0.5) / 34; q.strokeStyle = roh ? "rgba(120,60,48,0.22)" : "rgba(40,16,4,0.38)"; q.lineWidth = h * 0.004; q.beginPath(); q.moveTo(0, y); q.quadraticCurveTo(w / 2, y + h * 0.012, w, y); q.stroke(); }
    for (let i = 0; i < 90; i += 1) { q.fillStyle = `rgba(255,${roh ? 236 : 214},${roh ? 224 : 160},${0.1 + 0.3 * z()})`; oval(q, w * z(), h * z(), w * 0.02 * (0.4 + z()), h * 0.003); q.fill(); }
    q.restore();
  }
  P["spiess-braun"] = (q, w, h) => rolle(q, w, h, false);
  P["spiess-roh"] = (q, w, h) => rolle(q, w, h, true);

  // --- Portionen -------------------------------------------------------------
  const haufen = (n, farben, form, saat) => (q, w, h) => {
    const z = wuerfel(saat); const l = [];
    for (let i = 0; i < n; i += 1) { const a = z() * TAU, r = Math.sqrt(z()), x = w * (0.5 + 0.4 * r * Math.cos(a)), y = h * (0.62 + 0.3 * r * Math.sin(a)) - h * 0.32 * (1 - r) * z(); l.push([x, y]); }
    l.sort((a, b) => a[1] - b[1]);
    for (const [x, y] of l) { const c = farben[Math.floor(z() * farben.length)]; q.save(); q.translate(x, y); q.rotate((z() - 0.5) * 2.4); q.shadowColor = "rgba(30,12,0,0.35)"; q.shadowBlur = w * 0.02; q.shadowOffsetY = w * 0.012; form(q, w, c, z); q.restore(); }
  };
  const FORM = {
    fleisch: (q, w, c, z) => { rund(q, -w * 0.13, -w * 0.035, w * (0.2 + 0.1 * z()), w * 0.07, w * 0.02); q.fillStyle = verlauf(q, 0, -w * 0.035, 0, w * 0.035, c, "#4e240c"); q.fill(); q.fillStyle = "rgba(255,210,150,0.4)"; q.fillRect(-w * 0.1, -w * 0.024, w * 0.12, w * 0.01); },
    salat: (q, w, c, z) => { q.beginPath(); q.moveTo(-w * 0.13, 0); q.bezierCurveTo(-w * 0.06, -w * (0.07 + 0.04 * z()), w * 0.02, w * 0.05, w * 0.13, -w * 0.02); q.lineWidth = w * (0.035 + 0.02 * z()); q.lineCap = "round"; q.strokeStyle = c; q.stroke(); },
    tomate: (q, w, c, z) => { rund(q, -w * 0.055, -w * 0.045, w * 0.12, w * 0.095, w * 0.025); q.fillStyle = c; q.fill(); q.fillStyle = "rgba(255,226,150,0.75)"; oval(q, w * 0.005, 0, w * 0.022, w * 0.012, z() * 3); q.fill(); },
    zwiebel: (q, w, c, z) => { q.beginPath(); q.arc(0, 0, w * (0.07 + 0.05 * z()), 0.3, 0.3 + Math.PI * (0.8 + 0.6 * z())); q.lineWidth = w * 0.026; q.lineCap = "round"; q.strokeStyle = c; q.stroke(); q.lineWidth = w * 0.008; q.strokeStyle = "#8d3f7c"; q.stroke(); },
    mais: (q, w, c) => { rund(q, -w * 0.036, -w * 0.034, w * 0.072, w * 0.07, w * 0.024); q.fillStyle = verlauf(q, 0, -w * 0.03, 0, w * 0.04, "#fff0a0", c); q.fill(); },
  };
  const PORTION = ["fleisch", "salat", "tomate", "zwiebel", "mais"];
  const PFARBE = [["#a95c28", "#8a451b", "#c17a3c"], ["#7cb82f", "#a8d558", "#5d9a22", "#d2ec9a"], ["#e0392a", "#c9281d", "#ee5a42"], ["#fbeef8", "#f0d6ea", "#ffffff"], ["#f2b61c", "#e9a30c", "#ffc933"]];
  const PZAHL = [22, 26, 22, 20, 42];
  PORTION.forEach((n, i) => { for (const k of [1, 2]) P[`p-${n}${k}`] = haufen(PZAHL[i], PFARBE[i], FORM[n], 11 + i * 7 + k); });
  P["p-fleisch-trocken"] = haufen(22, ["#5f4632", "#4d3828", "#745c46"], FORM.fleisch, 12);

  // --- Auf dem Brett ---------------------------------------------------------
  const salat = (n) => (q, w, h) => {
    const z = wuerfel(21), breit = 1 + n * 0.02;
    for (let i = 0; i < 46; i += 1) { const a = z() * TAU, r = w * 0.4 * Math.sqrt(1 - i / 46) * breit; q.fillStyle = verlauf(q, 0, 0, w, h, i % 3 ? "#8cc63f" : "#6aa82a", i > 30 ? "#e2f3a8" : "#4f8a1c"); oval(q, w * 0.5 + Math.cos(a) * r * 0.55, h * 0.52 + Math.sin(a) * r * 0.5, r * 0.62, r * 0.4, a); q.fill(); q.strokeStyle = "rgba(50,90,16,0.35)"; q.lineWidth = w * 0.006; q.stroke(); }
    q.strokeStyle = "rgba(245,255,214,0.8)"; q.lineWidth = w * 0.014; for (let i = 0; i < 6; i += 1) { q.beginPath(); q.moveTo(w * 0.5, h * 0.8); q.quadraticCurveTo(w * (0.5 + (i - 2.5) * 0.05), h * 0.5, w * (0.5 + (i - 2.5) * 0.12), h * 0.24); q.stroke(); }
  };
  for (let n = 0; n < 4; n += 1) P[`salat${n}`] = salat(n);
  const tomate = (n) => (q, w, h) => {
    const r = w * 0.36, teile = n + 1, luft = w * 0.035;
    for (let i = 0; i < teile; i += 1) { const x0 = w * 0.5 - r + 2 * r * i / teile, x1 = w * 0.5 - r + 2 * r * (i + 1) / teile, dx = (i - (teile - 1) / 2) * luft; q.save(); q.translate(dx, 0); q.beginPath(); q.rect(x0, 0, x1 - x0, h); q.clip(); oval(q, w * 0.5, h * 0.53, r, r * 0.94); q.fillStyle = kugel(q, w * 0.4, h * 0.38, r * 1.5, "#ff7a5c", "#e2331f", "#a81a10"); q.fill(); if (i) { q.fillStyle = "rgba(255,190,150,0.9)"; q.fillRect(x0, h * 0.53 - r * 0.8, w * 0.012, r * 1.6); } q.restore(); }
    q.fillStyle = "#4d8a24"; for (let i = 0; i < 5; i += 1) { q.save(); q.translate(w * 0.5, h * 0.3); q.rotate(i / 5 * TAU); oval(q, 0, -r * 0.22, r * 0.07, r * 0.24); q.fill(); q.restore(); }
    q.fillStyle = "rgba(255,255,255,0.45)"; oval(q, w * 0.38, h * 0.4, r * 0.2, r * 0.12, -0.6); q.fill();
  };
  for (let n = 0; n < 4; n += 1) P[`tomate${n}`] = tomate(n);
  P["tomate-matsch"] = (q, w, h) => { const z = wuerfel(31); q.fillStyle = "#c22a1c"; q.beginPath(); for (let i = 0; i < 22; i += 1) { const a = i / 22 * TAU, r = w * (0.3 + 0.14 * z()); q.lineTo(w * 0.5 + Math.cos(a) * r, h * 0.56 + Math.sin(a) * r * 0.7); } q.closePath(); q.fill(); for (let i = 0; i < 16; i += 1) { q.fillStyle = i % 2 ? "#ffd98a" : "#ee5a42"; oval(q, w * (0.3 + 0.4 * z()), h * (0.42 + 0.3 * z()), w * 0.03, w * 0.02, z() * 3); q.fill(); } };
  const zwiebel = (haut) => (q, w, h) => {
    q.beginPath(); q.moveTo(w * 0.5, h * 0.1); q.bezierCurveTo(w * 0.56, h * 0.24, w * 0.9, h * 0.28, w * 0.88, h * 0.58); q.bezierCurveTo(w * 0.86, h * 0.86, w * 0.62, h * 0.9, w * 0.5, h * 0.9); q.bezierCurveTo(w * 0.38, h * 0.9, w * 0.14, h * 0.86, w * 0.12, h * 0.58); q.bezierCurveTo(w * 0.1, h * 0.28, w * 0.44, h * 0.24, w * 0.5, h * 0.1); q.closePath();
    q.fillStyle = haut ? kugel(q, w * 0.4, h * 0.42, w * 0.56, "#e8a35a", "#c0712c", "#8a4716") : kugel(q, w * 0.4, h * 0.42, w * 0.56, "#ffffff", "#f3dcee", "#c495b8"); q.fill(); q.save(); q.clip(); q.strokeStyle = haut ? "rgba(90,40,8,0.4)" : "rgba(150,70,130,0.4)"; q.lineWidth = w * 0.01;
    for (let i = -3; i <= 3; i += 1) { q.beginPath(); q.moveTo(w * 0.5, h * 0.12); q.bezierCurveTo(w * (0.5 + i * 0.13), h * 0.34, w * (0.5 + i * 0.15), h * 0.7, w * 0.5, h * 0.92); q.stroke(); } q.restore();
  };
  P.zwiebel0 = zwiebel(true); P.zwiebel1 = zwiebel(false);
  P.zwiebel2 = (q, w, h) => { zwiebel(false)(q, w, h); q.strokeStyle = "rgba(120,50,100,0.65)"; q.lineWidth = w * 0.014; for (let i = 0; i < 4; i += 1) { q.beginPath(); q.moveTo(w * (0.26 + 0.16 * i), h * 0.26); q.lineTo(w * (0.26 + 0.16 * i), h * 0.86); q.stroke(); } };
  P.zwiebel3 = (q, w, h) => { q.save(); q.translate(0, h * 0.18); haufen(60, PFARBE[3], FORM.zwiebel, 35)(q, w, h * 0.72); q.restore(); };
  const dose = (offen) => (q, w, h) => {
    oval(q, w * 0.5, h * 0.62, w * 0.42, h * 0.34); q.fillStyle = "#8a9299"; q.fill(); q.fillStyle = "#e8b418"; oval(q, w * 0.5, h * 0.57, w * 0.42, h * 0.34); q.fill(); oval(q, w * 0.5, h * 0.48, w * 0.42, h * 0.36); q.fillStyle = verlauf(q, 0, 0, w, h, "#ffffff", "#aab3ba"); q.fill();
    if (offen) { oval(q, w * 0.5, h * 0.48, w * 0.36, h * 0.3); q.fillStyle = "#c9890a"; q.fill(); q.save(); q.clip(); haufen(120, PFARBE[4], FORM.mais, 41)(q, w, h * 0.9); q.restore(); } else { for (const r of [0.36, 0.29]) { oval(q, w * 0.5, h * 0.48, w * r, h * r * 0.84); q.strokeStyle = "rgba(60,70,80,0.4)"; q.lineWidth = w * 0.012; q.stroke(); } }
  };
  P.dose0 = dose(false); P.dose1 = dose(true);

  // --- Brot ------------------------------------------------------------------
  const brot = (a, b, c, strich) => (q, w, h) => {
    oval(q, w * 0.5, h * 0.54, w * 0.49, h * 0.45); q.fillStyle = c; q.fill(); oval(q, w * 0.5, h * 0.49, w * 0.49, h * 0.44); q.fillStyle = kugel(q, w * 0.42, h * 0.36, w * 0.62, a, b, c); q.fill(); q.save(); q.clip();
    if (strich) { q.strokeStyle = strich; q.lineWidth = w * 0.03; for (let i = -3; i < 5; i += 1) { q.beginPath(); q.moveTo(w * (i * 0.2), 0); q.lineTo(w * (i * 0.2 + 0.45), h); q.stroke(); } }
    const z = wuerfel(51); for (let i = 0; i < 26; i += 1) { q.fillStyle = "rgba(255,246,214,0.75)"; oval(q, w * (0.12 + 0.76 * z()), h * (0.14 + 0.68 * z()), w * 0.014, w * 0.007, z() * 3); q.fill(); } q.restore();
  };
  P["brot-hell"] = brot("#fbefd3", "#f1dcb2", "#d9bd88", "");
  P["brot-gold"] = brot("#f6cf83", "#dd9d45", "#a8661f", "rgba(110,54,12,0.55)");
  P["brot-schwarz"] = brot("#4a3a30", "#2a1e18", "#120b08", "rgba(0,0,0,0.6)");
  P["brot-offen"] = (q, w, h) => {
    q.beginPath(); q.moveTo(w * 0.02, h * 0.36); q.bezierCurveTo(w * 0.1, -h * 0.02, w * 0.9, -h * 0.02, w * 0.98, h * 0.36); q.bezierCurveTo(w * 1.0, h * 0.8, w * 0.72, h, w * 0.5, h); q.bezierCurveTo(w * 0.28, h, 0, h * 0.8, w * 0.02, h * 0.36); q.closePath(); q.fillStyle = verlauf(q, 0, 0, 0, h, "#c9893c", "#e8b566"); q.fill();
    oval(q, w * 0.5, h * 0.36, w * 0.43, h * 0.23); q.fillStyle = verlauf(q, 0, h * 0.1, 0, h * 0.6, "#a96a28", "#f6e2b4"); q.fill();
    q.beginPath(); q.moveTo(w * 0.03, h * 0.42); q.bezierCurveTo(w * 0.24, h * 0.66, w * 0.76, h * 0.66, w * 0.97, h * 0.42); q.bezierCurveTo(w * 0.98, h * 0.8, w * 0.72, h, w * 0.5, h); q.bezierCurveTo(w * 0.28, h, w * 0.02, h * 0.8, w * 0.03, h * 0.42); q.closePath(); q.fillStyle = kugel(q, w * 0.42, h * 0.66, w * 0.6, "#f8d48c", "#dd9d45", "#a8661f"); q.fill();
    const z = wuerfel(53); for (let i = 0; i < 18; i += 1) { q.fillStyle = "rgba(255,246,214,0.7)"; oval(q, w * (0.2 + 0.6 * z()), h * (0.68 + 0.24 * z()), w * 0.012, w * 0.006, z() * 3); q.fill(); }
  };
  P["doener-fertig"] = (q, w, h) => {
    q.save(); q.translate(0, 0); haufen(20, ["#a95c28", "#c17a3c", "#7cb82f", "#e0392a", "#f2b61c"], FORM.fleisch, 61)(q, w, h * 0.42); q.restore();
    q.beginPath(); q.moveTo(w * 0.04, h * 0.24); q.quadraticCurveTo(w * 0.5, h * 0.4, w * 0.96, h * 0.22); q.lineTo(w * 0.72, h * 0.98); q.quadraticCurveTo(w * 0.5, h * 1.02, w * 0.28, h * 0.98); q.closePath(); q.fillStyle = verlauf(q, 0, 0, w, 0, "#fffdf4", "#e4dcc8"); q.fill(); q.save(); q.clip(); q.fillStyle = "rgba(200,40,36,0.85)"; for (let i = -2; i < 8; i += 1) { q.beginPath(); q.moveTo(w * i * 0.2, h); q.lineTo(w * (i * 0.2 + 0.08), h); q.lineTo(w * (i * 0.2 + 0.4), 0); q.lineTo(w * (i * 0.2 + 0.32), 0); q.fill(); } q.restore();
  };

  // --- Werkzeug --------------------------------------------------------------
  const flasche = (F, form) => (q, w, h) => {
    q.beginPath(); q.moveTo(w * 0.44, 0); q.lineTo(w * 0.56, 0); q.lineTo(w * 0.64, h * 0.2); q.lineTo(w * 0.36, h * 0.2); q.closePath(); q.fillStyle = F.tief; q.fill(); rund(q, w * 0.28, h * 0.19, w * 0.44, h * 0.06, w * 0.05); q.fill();
    const x = form === 2 ? 0.2 : form === 1 ? 0.1 : 0.05, r = form === 1 ? 0.06 : form === 2 ? 0.2 : 0.3; rund(q, w * x, h * 0.24, w * (1 - 2 * x), h * 0.75, w * r); q.fillStyle = verlauf(q, 0, 0, w, 0, F.tief, F.farbe, F.hell, F.farbe, F.tief); q.fill();
    rund(q, w * (x + 0.06), h * 0.46, w * (0.88 - 2 * x), h * 0.34, w * 0.08); q.fillStyle = "#fffaf0"; q.fill(); zeichen(q, form, w * 0.5, h * 0.63, w * 0.3);
  };
  // Das Zeichen einer Sauce: ein Cocktailglas, ein Blatt, eine Chili. So
  // unterscheidet man sie auch ohne Farbe, auf der Flasche wie auf dem Bon.
  function zeichen(q, i, x, y, r) {
    const F = SAUCE[i]; q.save(); q.translate(x, y); q.lineJoin = q.lineCap = "round";
    if (i === 0) { q.beginPath(); q.moveTo(-r * 0.9, -r * 0.8); q.lineTo(r * 0.9, -r * 0.8); q.lineTo(0, r * 0.2); q.closePath(); q.fillStyle = F.farbe; q.fill(); q.strokeStyle = F.tief; q.lineWidth = r * 0.2; q.stroke(); q.beginPath(); q.moveTo(0, r * 0.2); q.lineTo(0, r * 0.9); q.moveTo(-r * 0.5, r * 0.92); q.lineTo(r * 0.5, r * 0.92); q.stroke(); }
    else if (i === 1) { q.beginPath(); q.moveTo(-r * 0.8, r * 0.85); q.bezierCurveTo(-r * 1.1, -r * 0.7, r * 0.3, -r * 1.1, r * 0.95, -r * 0.9); q.bezierCurveTo(r * 1.05, r * 0.2, r * 0.3, r * 1.0, -r * 0.8, r * 0.85); q.closePath(); q.fillStyle = "#5f9e32"; q.fill(); q.strokeStyle = "#2f5e14"; q.lineWidth = r * 0.16; q.stroke(); q.beginPath(); q.moveTo(-r * 0.8, r * 0.85); q.lineTo(r * 0.5, -r * 0.45); q.stroke(); }
    else { q.beginPath(); q.moveTo(-r * 0.55, -r * 0.75); q.bezierCurveTo(r * 0.9, -r * 0.9, r * 1.0, r * 0.7, -r * 0.55, r * 0.95); q.bezierCurveTo(r * 0.3, r * 0.4, 0, -r * 0.1, -r * 0.55, -r * 0.75); q.closePath(); q.fillStyle = F.farbe; q.fill(); q.strokeStyle = F.tief; q.lineWidth = r * 0.14; q.stroke(); q.strokeStyle = "#3f7a1c"; q.lineWidth = r * 0.24; q.beginPath(); q.moveTo(-r * 0.5, -r * 0.72); q.lineTo(-r * 0.85, -r * 1.0); q.stroke(); }
    q.restore();
  }
  SAUCE.forEach((F, i) => { P[`flasche-${F.id}`] = flasche(F, i); });
  const messer = (lang) => (q, w, h) => {
    const g0 = lang ? 0.74 : 0.68; q.beginPath(); q.moveTo(0, h * 0.3); q.quadraticCurveTo(w * 0.1, h * (lang ? 0.8 : 1), w * 0.24, h * (lang ? 0.86 : 1)); q.lineTo(w * g0, h * (lang ? 0.84 : 0.96)); q.lineTo(w * g0, h * 0.16); q.closePath(); q.fillStyle = verlauf(q, 0, 0, 0, h, "#8f9aa2", "#e8eef2", "#ffffff", "#c2ccd3"); q.fill(); q.strokeStyle = "rgba(255,255,255,0.9)"; q.lineWidth = h * 0.05; q.beginPath(); q.moveTo(w * 0.12, h * 0.8); q.lineTo(w * g0, h * 0.82); q.stroke();
    rund(q, w * g0, h * 0.1, w * (1 - g0), h * 0.62, h * 0.24); q.fillStyle = verlauf(q, 0, 0, 0, h * 0.8, "#4a3426", "#24160e"); q.fill(); q.fillStyle = "#c9ab7a"; for (let i = 0; i < 3; i += 1) { oval(q, w * (g0 + 0.06 + 0.07 * i), h * 0.4, h * 0.06, h * 0.06); q.fill(); }
  };
  P["messer-lang"] = messer(true); P["messer-koch"] = messer(false);
  P.tee = (q, w, h) => { oval(q, w * 0.5, h * 0.88, w * 0.48, h * 0.1); q.fillStyle = "#f4f4f2"; q.fill(); q.strokeStyle = "#b9322c"; q.lineWidth = w * 0.03; q.stroke(); q.beginPath(); q.moveTo(w * 0.2, h * 0.04); q.bezierCurveTo(w * 0.34, h * 0.3, w * 0.34, h * 0.42, w * 0.24, h * 0.62); q.bezierCurveTo(w * 0.24, h * 0.86, w * 0.76, h * 0.86, w * 0.76, h * 0.62); q.bezierCurveTo(w * 0.66, h * 0.42, w * 0.66, h * 0.3, w * 0.8, h * 0.04); q.closePath(); q.fillStyle = "rgba(255,255,255,0.35)"; q.fill(); q.save(); q.clip(); q.fillStyle = verlauf(q, 0, h * 0.2, 0, h * 0.85, "#d8691a", "#9c2f0a"); q.fillRect(0, h * 0.18, w, h); q.fillStyle = "rgba(255,240,200,0.5)"; q.fillRect(w * 0.32, h * 0.2, w * 0.06, h * 0.5); q.restore(); };

  // --- Die Kunden ------------------------------------------------------------
  // Wer an welcher Stelle steht: kern gibt art, figur und wer. Je Figur vier
  // Stimmungen: 1 freundlich, 2 schaut auf die Uhr, 3 verschränkt die Arme,
  // 4 dreht sich um und geht.
  const FIGUR = {
    lauf: ["rentnerin", "velo", "buero", "student", "handwerk", "joggerin", "opa", "musikerin"],
    stamm: ["dirigent", "bergsteiger", "lockenwickler", "taucher"],
    car: ["reise1", "reise2", "reise3"],
    match: ["fan1", "fan2", "fan3"],
    kurier: ["kurier"],
  };
  const figurVon = (q) => { const l = FIGUR[q.art] || FIGUR.lauf; return `k-${l[q.figur % l.length]}`; };
  // Für die Platzhalter: Haut, Haar, Jacke, Kopfbedeckung.
  const AUSSEHEN = {
    rentnerin: ["#f0c8a8", "#dfe3e8", "#8e6bb0", "dutt"], velo: ["#e2ac84", "#4a2e1c", "#2f8f9a", "helm", "#f4f4f2"], buero: ["#f4cfb0", "#7a4a24", "#e8edf2", "kurz"],
    student: ["#a86f48", "#1c1410", "#c8562e", "hoerer"], handwerk: ["#eab890", "#a8662c", "#2f5f9e", "bart"], joggerin: ["#8a5836", "#20140e", "#e6447a", "band", "#ffd23a"],
    opa: ["#f0c4a4", "#c9ccd0", "#6d7b4c", "kappe", "#5a5144"], musikerin: ["#f2cbb0", "#b3431f", "#26324a", "lang"],
    dirigent: ["#f2ccae", "#e6e6e6", "#17171c", "frack"], bergsteiger: ["#d99a70", "#5a3a20", "#d8432c", "helm", "#f2a81c"], lockenwickler: ["#f4d0b4", "#c98a3c", "#f0a6bc", "wickler"], taucher: ["#c88a60", "#2a1a10", "#1c3440", "maske"],
    reise1: ["#f2cba8", "#8a5a2c", "#4aa3d8", "hut", "#f6e4b0"], reise2: ["#b87a50", "#241812", "#58b368", "hut", "#f6e4b0"], reise3: ["#f6d6bc", "#d8b45c", "#e8a03c", "hut", "#f6e4b0"],
    fan1: ["#e6b08a", "#3a2416", "#d8282c", "schal"], fan2: ["#8e5c3a", "#1a120c", "#d8282c", "schal"], fan3: ["#f4ceb0", "#c4602c", "#d8282c", "schal"],
    kurier: ["#d89c74", "#241610", "#ff7a1c", "helm", "#2a2e33"],
  };
  function person(name, stimmung) {
    const [haut, haar, jacke, kopf, extra] = AUSSEHEN[name];
    return (q, w, h) => {
      const x = w / 2, ky = h * 0.27, kr = w * 0.19, um = stimmung === 4, dreh = um ? -1 : 1;
      if (name === "kurier") { rund(q, w * 0.14, h * 0.2, w * 0.72, h * 0.6, w * 0.06); q.fillStyle = "#e0641a"; q.fill(); }
      // Haar hinten, Hals, Rumpf
      if (kopf === "lang") { oval(q, x, ky + kr * 0.7, kr * 1.25, kr * 1.9); q.fillStyle = haar; q.fill(); }
      rund(q, x - kr * 0.42, ky + kr * 0.7, kr * 0.84, kr * 1.1, kr * 0.2); q.fillStyle = haut; q.fill();
      q.beginPath(); q.moveTo(w * 0.06, h); q.bezierCurveTo(w * 0.07, h * 0.62, w * 0.18, h * 0.51, x - kr * 0.55, h * 0.48); q.lineTo(x + kr * 0.55, h * 0.48); q.bezierCurveTo(w * 0.82, h * 0.51, w * 0.93, h * 0.62, w * 0.94, h); q.closePath(); q.fillStyle = verlauf(q, 0, 0, w, 0, jacke, jacke, "rgba(0,0,0,0.25)"); q.fillStyle = jacke; q.fill(); q.fillStyle = verlauf(q, 0, 0, w, 0, "rgba(255,255,255,0.16)", "rgba(0,0,0,0)", "rgba(0,0,0,0.26)"); q.fill();
      if (!um) {
        if (kopf === "frack") { q.beginPath(); q.moveTo(x - kr * 0.6, h * 0.48); q.lineTo(x + kr * 0.6, h * 0.48); q.lineTo(x, h * 0.86); q.closePath(); q.fillStyle = "#ffffff"; q.fill(); q.fillStyle = "#17171c"; q.beginPath(); q.moveTo(x, h * 0.505); q.lineTo(x - kr * 0.4, h * 0.48); q.lineTo(x - kr * 0.4, h * 0.54); q.lineTo(x + kr * 0.4, h * 0.48); q.lineTo(x + kr * 0.4, h * 0.54); q.closePath(); q.fill(); }
        else { q.beginPath(); q.moveTo(x - kr * 0.5, h * 0.48); q.quadraticCurveTo(x, h * 0.58, x + kr * 0.5, h * 0.48); q.fillStyle = haut; q.fill(); q.strokeStyle = "rgba(0,0,0,0.2)"; q.lineWidth = w * 0.01; q.beginPath(); q.moveTo(x, h * 0.55); q.lineTo(x, h); q.stroke(); }
      }
      // Kopf
      oval(q, x, ky, kr, kr * 1.18); q.fillStyle = um ? haar : haut; q.fill();
      if (!um) {
        q.fillStyle = "rgba(210,90,70,0.2)"; for (const s of [-1, 1]) { oval(q, x + s * kr * 0.56, ky + kr * 0.3, kr * 0.2, kr * 0.14); q.fill(); }
        // Haar
        if (kopf !== "maske") { q.beginPath(); q.ellipse(x, ky - kr * 0.16, kr * 1.05, kr * 1.08, 0, Math.PI * 1.02, Math.PI * 1.98); q.quadraticCurveTo(x + kr * 0.4, ky - kr * 0.62, x - kr * 0.2, ky - kr * 0.6); q.quadraticCurveTo(x - kr * 0.8, ky - kr * 0.56, x - kr * 1.05, ky - kr * 0.2); q.closePath(); q.fillStyle = haar; q.fill(); }
        if (kopf === "bart") { q.beginPath(); q.ellipse(x, ky + kr * 0.35, kr * 0.98, kr * 0.92, 0, 0.05 * Math.PI, 0.95 * Math.PI); q.quadraticCurveTo(x, ky + kr * 0.25, x + kr * 0.95, ky + kr * 0.4); q.fillStyle = haar; q.fill(); }
        // Augen, Brauen, Mund je Stimmung
        const bose = stimmung === 3 ? 1 : 0, uhr = stimmung === 2;
        for (const s of [-1, 1]) {
          const ax = x + s * kr * 0.4 + (uhr ? -kr * 0.05 : 0), ay = ky + (uhr ? kr * 0.1 : 0);
          oval(q, ax, ay, kr * 0.17, kr * (bose ? 0.12 : 0.17)); q.fillStyle = "#ffffff"; q.fill(); oval(q, ax + (uhr ? -kr * 0.05 : 0), ay + (uhr ? kr * 0.07 : 0), kr * 0.09, kr * 0.1); q.fillStyle = "#2a1a12"; q.fill();
          q.strokeStyle = haar === "#e6e6e6" || haar === "#dfe3e8" ? "#a9aeb5" : haar; q.lineWidth = kr * 0.1; q.lineCap = "round"; q.beginPath(); q.moveTo(ax - s * kr * 0.22, ay - kr * (bose ? 0.2 : 0.36)); q.lineTo(ax + s * kr * 0.24, ay - kr * (bose ? 0.42 : 0.34)); q.stroke();
        }
        q.strokeStyle = "rgba(120,60,40,0.5)"; q.lineWidth = kr * 0.07; q.beginPath(); q.moveTo(x, ky + kr * 0.1); q.lineTo(x + kr * 0.08, ky + kr * 0.34); q.lineTo(x - kr * 0.04, ky + kr * 0.36); q.stroke();
        q.strokeStyle = "#8a3a2c"; q.lineWidth = kr * 0.1; q.beginPath(); const my = ky + kr * 0.68; q.moveTo(x - kr * 0.3, my); q.quadraticCurveTo(x, my + kr * (bose ? -0.2 : uhr ? 0 : 0.28), x + kr * 0.3, my); q.stroke();
      }
      // Kopfbedeckung und Eigenheiten
      if (kopf === "helm") { q.beginPath(); q.ellipse(x, ky - kr * 0.38, kr * 1.16, kr * 0.95, 0, Math.PI, TAU); q.closePath(); q.fillStyle = extra; q.fill(); q.fillStyle = "rgba(0,0,0,0.25)"; q.fillRect(x - kr * 1.16, ky - kr * 0.46, kr * 2.32, kr * 0.12); }
      if (kopf === "hut") { oval(q, x, ky - kr * 0.52, kr * 1.75, kr * 0.34); q.fillStyle = extra; q.fill(); q.beginPath(); q.ellipse(x, ky - kr * 0.6, kr * 1.0, kr * 0.85, 0, Math.PI, TAU); q.closePath(); q.fill(); q.fillStyle = "#c0392b"; q.fillRect(x - kr, ky - kr * 0.78, kr * 2, kr * 0.2); }
      if (kopf === "kappe") { q.beginPath(); q.ellipse(x, ky - kr * 0.44, kr * 1.12, kr * 0.72, 0, Math.PI, TAU); q.closePath(); q.fillStyle = extra; q.fill(); if (!um) { oval(q, x, ky - kr * 0.42, kr * 1.0, kr * 0.2); q.fill(); } }
      if (kopf === "band") { q.fillStyle = extra; q.fillRect(x - kr * 1.0, ky - kr * 0.66, kr * 2, kr * 0.26); oval(q, x + dreh * kr * 1.05, ky - kr * 0.1, kr * 0.35, kr * 0.7, -0.4 * dreh); q.fillStyle = haar; q.fill(); }
      if (kopf === "hoerer") { q.strokeStyle = "#f4f4f4"; q.lineWidth = kr * 0.18; q.beginPath(); q.ellipse(x, ky - kr * 0.05, kr * 1.12, kr * 1.25, 0, Math.PI, TAU); q.stroke(); for (const s of [-1, 1]) { rund(q, x + s * kr * 1.08 - kr * 0.18, ky - kr * 0.25, kr * 0.36, kr * 0.62, kr * 0.14); q.fillStyle = "#2f3640"; q.fill(); } }
      if (kopf === "dutt") { oval(q, x, ky - kr * 1.3, kr * 0.5, kr * 0.44); q.fillStyle = haar; q.fill(); }
      if (kopf === "wickler") for (let i = 0; i < 5; i += 1) { const a = Math.PI * (1.08 + 0.21 * i); oval(q, x + Math.cos(a) * kr * 1.05, ky + Math.sin(a) * kr * 1.15, kr * 0.3, kr * 0.24, a + 1.57); q.fillStyle = i % 2 ? "#4ab8c8" : "#f06a9a"; q.fill(); q.strokeStyle = "rgba(255,255,255,0.6)"; q.lineWidth = kr * 0.06; q.stroke(); }
      if (kopf === "maske") { q.beginPath(); q.ellipse(x, ky - kr * 0.1, kr * 1.06, kr * 1.2, 0, Math.PI * 0.98, Math.PI * 2.02); q.closePath(); q.fillStyle = "#1c3440"; q.fill(); if (!um) { rund(q, x - kr * 0.8, ky - kr * 0.98, kr * 1.6, kr * 0.56, kr * 0.2); q.fillStyle = "#8fd4e8"; q.fill(); q.strokeStyle = "#f2c81c"; q.lineWidth = kr * 0.12; q.stroke(); } }
      if (kopf === "schal") { rund(q, x - kr * 1.0, h * 0.44, kr * 2, h * 0.075, kr * 0.2); q.fillStyle = "#ffffff"; q.fill(); q.fillStyle = "#d8282c"; for (let i = 0; i < 4; i += 1) q.fillRect(x - kr * (0.9 - i * 0.5), h * 0.44, kr * 0.25, h * 0.075); if (!um) { q.fillStyle = "#ffffff"; q.fillRect(x + kr * 0.3, h * 0.5, kr * 0.5, h * 0.26); q.fillStyle = "#d8282c"; for (let i = 0; i < 3; i += 1) q.fillRect(x + kr * 0.3, h * (0.53 + 0.08 * i), kr * 0.5, h * 0.035); } }
      if (name === "bergsteiger" && !um) { q.strokeStyle = "#ffd23a"; q.lineWidth = w * 0.03; q.beginPath(); q.moveTo(w * 0.26, h * 0.54); q.quadraticCurveTo(w * 0.42, h * 0.84, w * 0.86, h * 0.86); q.stroke(); }
      if (kopf === "hut" && !um) { rund(q, x - w * 0.09, h * 0.68, w * 0.18, h * 0.1, w * 0.02); q.fillStyle = "#22262a"; q.fill(); oval(q, x, h * 0.73, w * 0.045, w * 0.045); q.fillStyle = "#8fb8d8"; q.fill(); }
      // Arme
      q.lineCap = "round"; q.lineJoin = "round";
      if (stimmung === 2) { q.strokeStyle = jacke; q.lineWidth = w * 0.13; q.beginPath(); q.moveTo(w * 0.17, h * 0.7); q.lineTo(w * 0.2, h * 0.86); q.lineTo(w * 0.36, h * 0.66); q.stroke(); q.strokeStyle = "rgba(0,0,0,0.12)"; q.lineWidth = w * 0.01; q.stroke(); oval(q, w * 0.39, h * 0.625, w * 0.055, w * 0.06); q.fillStyle = haut; q.fill(); q.strokeStyle = "#20242a"; q.lineWidth = w * 0.045; q.beginPath(); q.moveTo(w * 0.315, h * 0.655); q.lineTo(w * 0.385, h * 0.705); q.stroke(); oval(q, w * 0.35, h * 0.68, w * 0.042, w * 0.042); q.fillStyle = "#ffffff"; q.fill(); }
      if (stimmung === 3) { q.strokeStyle = "rgba(0,0,0,0.3)"; q.lineWidth = w * 0.155; q.beginPath(); q.moveTo(w * 0.14, h * 0.74); q.lineTo(w * 0.7, h * 0.79); q.moveTo(w * 0.86, h * 0.74); q.lineTo(w * 0.3, h * 0.83); q.stroke(); q.strokeStyle = jacke; q.lineWidth = w * 0.135; q.beginPath(); q.moveTo(w * 0.14, h * 0.74); q.lineTo(w * 0.7, h * 0.78); q.stroke(); q.beginPath(); q.moveTo(w * 0.86, h * 0.74); q.lineTo(w * 0.3, h * 0.82); q.stroke(); for (const [hx, hy] of [[0.73, 0.78], [0.27, 0.82]]) { oval(q, w * hx, h * hy, w * 0.055, w * 0.05); q.fillStyle = haut; q.fill(); } }
      if (name === "dirigent" && !um) { q.strokeStyle = "#ffffff"; q.lineWidth = w * 0.014; q.beginPath(); q.moveTo(w * 0.8, h * 0.62); q.lineTo(w * 0.98, h * 0.4); q.stroke(); }
    };
  }
  for (const name of Object.keys(AUSSEHEN)) for (let i = 1; i <= 4; i += 1) P[`k-${name}-${i}`] = person(name, i);

  // --- Die Strasse -----------------------------------------------------------
  const HIMMEL = [["#7ec3ee", "#cfe9f6"], ["#f08a3c", "#ffd58a"], ["#141a3c", "#3a3560"], ["#1a2238", "#5a6684"]];
  const HAUS = [["#f1d9a8", "#e6b58c", "#cfd8c4", "#e8c9c0"], ["#d99a5c", "#c67a4c", "#b99a72", "#cf8a6c"], ["#2c3050", "#38304e", "#263250", "#3a3448"], ["#4a5570", "#525a72", "#46526c", "#58607a"]];
  const strasse = (z) => (q, w, h) => {
    q.fillStyle = verlauf(q, 0, 0, 0, h * 0.55, ...HIMMEL[z]); q.fillRect(0, 0, w, h);
    const r = wuerfel(71); let x = -w * 0.02, i = 0;
    while (x < w) {
      const b = w * (0.1 + 0.07 * r()), t = h * (0.05 + 0.16 * r()); q.fillStyle = HAUS[z][i % 4]; q.fillRect(x, t, b + 1, h * 0.62 - t); q.fillStyle = z === 3 ? "#e8eef6" : ["#a8523a", "#8a3f2a", "#1c1c34", ""][z]; q.beginPath(); q.moveTo(x - w * 0.006, t); q.lineTo(x + b * 0.5, t - h * 0.09); q.lineTo(x + b + w * 0.006, t); q.closePath(); q.fill();
      for (let a = 0; a < 3; a += 1) for (let c = 0; c < 3; c += 1) { const an = r() < (z >= 2 ? 0.4 : z ? 0.3 : 0); q.fillStyle = an ? "#ffd884" : z >= 2 ? "#1a2036" : "#6d8ba0"; q.fillRect(x + b * (0.14 + 0.28 * a), t + h * (0.05 + 0.13 * c), b * 0.17, h * 0.075); }
      q.fillStyle = z >= 2 ? ["#ff3f7a", "#38d8ff", "#ffd23a", "#7dff9a"][i % 4] : ["#c0392b", "#2f7f6a", "#d89a2c", "#2f5f9e"][i % 4]; q.globalAlpha = z >= 2 ? 0.85 : 1; q.fillRect(x + b * 0.08, h * 0.475, b * 0.84, h * 0.035); q.globalAlpha = 1; x += b; i += 1;
    }
    q.fillStyle = ["#c9c2b4", "#c08e62", "#34344e", "#dfe6f0"][z]; q.fillRect(0, h * 0.62, w, h * 0.05); q.fillStyle = verlauf(q, 0, h * 0.66, 0, h, ...[["#8d9094", "#6f7276"], ["#8a6a54", "#5f4a40"], ["#262a44", "#171a2e"], ["#c4cedd", "#9aa6ba"]][z]); q.fillRect(0, h * 0.66, w, h);
    q.strokeStyle = z === 3 ? "rgba(90,100,120,0.6)" : "rgba(30,30,34,0.5)"; q.lineWidth = h * 0.008; for (const y of [0.74, 0.8]) { q.beginPath(); q.moveTo(0, h * y); q.lineTo(w, h * y); q.stroke(); }
    if (z >= 1) for (let k = 0; k < 5; k += 1) { const lx = w * (0.1 + 0.2 * k); q.fillStyle = "#20242c"; q.fillRect(lx, h * 0.2, w * 0.004, h * 0.45); q.fillStyle = kugel(q, lx, h * 0.2, h * 0.16, "rgba(255,226,150,0.9)", "rgba(255,190,90,0.25)", "rgba(255,190,90,0)"); q.fillRect(lx - h * 0.2, 0, h * 0.4, h * 0.4); }
  };
  ["mittag", "abend", "nacht", "schnee"].forEach((n, z) => { P[`strasse-${n}`] = strasse(z); });

  // --- Schau -----------------------------------------------------------------
  P.tram = (q, w, h) => { rund(q, 0, h * 0.12, w, h * 0.76, h * 0.12); q.fillStyle = "#2f6fc0"; q.fill(); q.fillStyle = "#f4f6f8"; q.fillRect(0, h * 0.6, w, h * 0.07); for (let i = 0; i < 9; i += 1) { rund(q, w * (0.03 + 0.107 * i), h * 0.22, w * 0.085, h * 0.32, h * 0.03); q.fillStyle = i % 3 === 1 ? "#ffe9b0" : "#bfe0f0"; q.fill(); } q.fillStyle = "#1c2026"; for (const x of [0.14, 0.26, 0.74, 0.86]) { oval(q, w * x, h * 0.9, h * 0.09, h * 0.09); q.fill(); } q.strokeStyle = "#30343a"; q.lineWidth = h * 0.02; q.beginPath(); q.moveTo(w * 0.45, h * 0.12); q.lineTo(w * 0.5, 0); q.lineTo(w * 0.55, h * 0.12); q.stroke(); };
  const car = (offen) => (q, w, h) => { rund(q, 0, h * 0.06, w, h * 0.8, h * 0.1); q.fillStyle = verlauf(q, 0, 0, 0, h, "#ffd84a", "#e89a1c"); q.fill(); for (let i = 0; i < 6; i += 1) { rund(q, w * (0.24 + 0.125 * i), h * 0.16, w * 0.11, h * 0.28, h * 0.03); q.fillStyle = "#33475a"; q.fill(); oval(q, w * (0.295 + 0.125 * i), h * 0.37, h * 0.06, h * 0.08); q.fillStyle = ["#f2cba8", "#b87a50", "#f6d6bc"][i % 3]; q.fill(); } rund(q, w * 0.02, h * 0.16, w * 0.07, h * 0.4, h * 0.03); q.fillStyle = "#33475a"; q.fill(); rund(q, w * 0.11, h * 0.18, w * 0.1, h * 0.64, h * 0.02); q.fillStyle = offen ? "#fff0b4" : "#4a6176"; q.fill(); if (!offen) { q.strokeStyle = "#e8edf2"; q.lineWidth = w * 0.006; q.stroke(); } q.fillStyle = "#1c2026"; for (const x of [0.29, 0.8]) { oval(q, w * x, h * 0.87, h * 0.13, h * 0.13); q.fill(); } };
  P.car1 = car(false); P.car2 = car(true);
  P.kuh = (q, w, h) => { q.fillStyle = "#6b4a34"; for (const x of [0.3, 0.38, 0.72, 0.8]) q.fillRect(w * x, h * 0.6, w * 0.05, h * 0.38); oval(q, w * 0.56, h * 0.48, w * 0.32, h * 0.26); q.fillStyle = "#a9825e"; q.fill(); q.fillStyle = "#f4efe6"; oval(q, w * 0.62, h * 0.4, w * 0.12, h * 0.1); q.fill(); oval(q, w * 0.18, h * 0.32, w * 0.11, h * 0.15); q.fillStyle = "#a9825e"; q.fill(); oval(q, w * 0.13, h * 0.4, w * 0.07, h * 0.08); q.fillStyle = "#f0d8c4"; q.fill(); q.strokeStyle = "#e8dcc0"; q.lineWidth = w * 0.014; q.beginPath(); q.moveTo(w * 0.14, h * 0.2); q.quadraticCurveTo(w * 0.12, h * 0.08, w * 0.16, h * 0.05); q.moveTo(w * 0.24, h * 0.2); q.quadraticCurveTo(w * 0.27, h * 0.08, w * 0.24, h * 0.05); q.stroke(); q.fillStyle = "#20140c"; oval(q, w * 0.15, h * 0.29, w * 0.012, w * 0.014); q.fill(); q.fillStyle = "#e0a81c"; rund(q, w * 0.24, h * 0.52, w * 0.08, h * 0.14, w * 0.02); q.fill(); };
  P.samichlaus = (q, w, h) => { q.fillStyle = "#1c2026"; for (const x of [0.2, 0.8]) { oval(q, w * x, h * 0.84, w * 0.13, w * 0.13); q.fill(); oval(q, w * x, h * 0.84, w * 0.06, w * 0.06); q.fillStyle = "#c8ced4"; q.fill(); q.fillStyle = "#1c2026"; } q.fillStyle = "#2f8f5a"; rund(q, w * 0.24, h * 0.62, w * 0.5, h * 0.16, w * 0.05); q.fill(); q.fillStyle = "#c8281c"; q.beginPath(); q.moveTo(w * 0.42, h * 0.28); q.lineTo(w * 0.68, h * 0.3); q.lineTo(w * 0.78, h * 0.72); q.lineTo(w * 0.42, h * 0.72); q.closePath(); q.fill(); oval(q, w * 0.47, h * 0.24, w * 0.09, h * 0.11); q.fillStyle = "#f2ccae"; q.fill(); oval(q, w * 0.43, h * 0.33, w * 0.1, h * 0.12); q.fillStyle = "#ffffff"; q.fill(); q.fillStyle = "#c8281c"; q.beginPath(); q.moveTo(w * 0.36, h * 0.17); q.lineTo(w * 0.5, 0); q.lineTo(w * 0.58, h * 0.2); q.closePath(); q.fill(); oval(q, w * 0.86, h * 0.48, w * 0.12, h * 0.17); q.fillStyle = "#9a6a3a"; q.fill(); q.strokeStyle = "#c8281c"; q.lineWidth = w * 0.06; q.lineCap = "round"; q.beginPath(); q.moveTo(w * 0.46, h * 0.42); q.lineTo(w * 0.26, h * 0.52); q.stroke(); };
  P.trychler = (q, w, h) => { for (let i = 0; i < 3; i += 1) { const x = w * (0.2 + 0.3 * i); q.fillStyle = "#e9e4da"; rund(q, x - w * 0.1, h * 0.3, w * 0.2, h * 0.44, w * 0.04); q.fill(); q.fillStyle = "#3a3f4a"; q.fillRect(x - w * 0.08, h * 0.72, w * 0.06, h * 0.28); q.fillRect(x + w * 0.02, h * 0.72, w * 0.06, h * 0.28); oval(q, x, h * 0.2, w * 0.055, h * 0.09); q.fillStyle = "#eec3a0"; q.fill(); q.fillStyle = "#2a2e38"; q.beginPath(); q.ellipse(x, h * 0.15, w * 0.066, h * 0.08, 0, Math.PI, TAU); q.fill(); oval(q, x - w * 0.02, h * 0.62, w * 0.085, h * 0.15); q.fillStyle = kugel(q, x - w * 0.05, h * 0.56, w * 0.12, "#ffe9a0", "#c98a1c", "#7a4c0c"); q.fill(); } };
  const hund = (auf) => (q, w, h) => { oval(q, w * 0.5, h * 0.56, w * 0.26, h * 0.36); q.fillStyle = "#c98f55"; q.fill(); for (const s of [-1, 1]) { oval(q, w * (0.5 + s * 0.25), h * 0.42, w * 0.08, h * 0.25, s * -0.35); q.fillStyle = "#8a5a2e"; q.fill(); oval(q, w * (0.5 + s * 0.1), h * 0.46, w * 0.04, h * 0.055); q.fillStyle = "#ffffff"; q.fill(); oval(q, w * (0.5 + s * 0.1), h * 0.44, w * 0.026, h * 0.038); q.fillStyle = "#20140c"; q.fill(); oval(q, w * (0.5 + s * 0.3), h * 0.94, w * 0.09, h * 0.08); q.fillStyle = "#c98f55"; q.fill(); } oval(q, w * 0.5, h * 0.7, w * 0.14, h * 0.17); q.fillStyle = "#f2dcbc"; q.fill(); oval(q, w * 0.5, h * 0.61, w * 0.05, h * 0.045); q.fillStyle = "#20140c"; q.fill(); if (auf) { oval(q, w * 0.5, h * 0.8, w * 0.1, h * 0.13); q.fillStyle = "#7a1c1c"; q.fill(); oval(q, w * 0.5, h * 0.87, w * 0.06, h * 0.07); q.fillStyle = "#f08a8a"; q.fill(); } };
  P.hund1 = hund(false); P.hund2 = hund(true);

  // --- Die Tabelle -----------------------------------------------------------
  const M = [0.5, 0.5], U = [0.5, 1];
  const BILDER = {
    "strasse-mittag": { v: 2, a: M }, "strasse-abend": { v: 2, a: M }, "strasse-nacht": { v: 2, a: M }, "strasse-schnee": { v: 2, a: M },
    theke: { v: 2, a: [0, 0] }, brett: { v: 1.25, a: M }, behaelter: { v: 0.95, a: M }, deckel: { v: 1.05, a: M }, grill: { v: 0.59, a: M }, brotgrill: { v: 0.53, a: M }, papier: { v: 1.15, a: M },
    "spiess-braun": { v: 0.57, a: M }, "spiess-roh": { v: 0.57, a: M },
    "p-fleisch-trocken": { v: 1.45, a: [0.5, 0.8] },
    "tomate-matsch": { v: 1, a: M }, dose0: { v: 1, a: M }, dose1: { v: 1, a: M },
    "brot-hell": { v: 1.2, a: M }, "brot-gold": { v: 1.2, a: M }, "brot-schwarz": { v: 1.2, a: M }, "brot-offen": { v: 1.25, a: M }, "doener-fertig": { v: 0.74, a: M },
    "messer-lang": { v: 6, a: [0.4, 0.8] }, "messer-koch": { v: 4.5, a: [0.4, 0.9] }, tee: { v: 0.72, a: U },
    tram: { v: 4, a: U }, car1: { v: 2.6, a: U }, car2: { v: 2.6, a: U }, kuh: { v: 1.5, a: U }, samichlaus: { v: 1.3, a: U }, trychler: { v: 1.5, a: U }, hund1: { v: 1.2, a: U }, hund2: { v: 1.2, a: U },
  };
  for (const n of PORTION) for (const k of [1, 2]) BILDER[`p-${n}${k}`] = { v: 1.45, a: [0.5, 0.8] };
  for (const n of ["salat", "tomate", "zwiebel"]) for (let k = 0; k < 4; k += 1) BILDER[n + k] = { v: 1, a: M };
  for (const F of SAUCE) BILDER[`flasche-${F.id}`] = { v: 0.385, a: U };
  for (const n of Object.keys(AUSSEHEN)) for (let k = 1; k <= 4; k += 1) BILDER[`k-${n}-${k}`] = { v: 0.75, a: U };
  for (const [n, b] of Object.entries(BILDER)) b.m = P[n];

  // Geladen wird vor dem Start, mit einem Balken; was fehlt, malt sein Platzhalter.
  const quelle = new Map();
  function ladeBilder(melde) {
    let fertig = 0; melde(DATEIEN.length ? 0 : 1);
    return Promise.all(DATEIEN.map((name) => new Promise((ja) => {
      const b = new Image(); b.decoding = "async";
      const zu = (gut) => { if (gut && BILDER[name]) { quelle.set(name, b); BILDER[name].v = b.naturalWidth / b.naturalHeight; } fertig += 1; melde(fertig / DATEIEN.length); ja(); };
      b.onload = () => { (b.decode ? b.decode() : Promise.resolve()).then(() => zu(true), () => zu(true)); }; b.onerror = () => zu(false); b.src = `${ORT}${name}.webp${STAND}`;
    })));
  }
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // Ein Teil in genau w × h Bildpunkten malen (Datei oder Platzhalter).
  function malIn(q, name, x, y, w, h) {
    const b = quelle.get(name);
    if (b) { q.imageSmoothingQuality = "high"; q.drawImage(b, x, y, w, h); return; }
    q.save(); q.translate(x, y); BILDER[name].m(q, w, h); q.restore();
  }
  // Vorgemalt in der Grösse, in der es gebraucht wird, dann nur noch aufgelegt.
  const vorrat = new Map(); let vorratPunkte = 0;
  const TOENUNG = ["", "rgba(255,150,60,0.13)", "rgba(24,26,86,0.26)", "rgba(40,66,120,0.2)"];
  function stueck(name, breite, ton = 0) {
    const B = BILDER[name], w = Math.max(2, Math.round(breite * view.dpr)), key = `${name}|${w}|${ton}`; let c = vorrat.get(key);
    if (c) return c;
    if (vorratPunkte > 26e6) { vorrat.clear(); vorratPunkte = 0; }
    const h = Math.max(2, Math.round(w / B.v)); c = leinwand(w, h); const q = c.getContext("2d"); malIn(q, name, 0, 0, w, h);
    if (ton && TOENUNG[ton]) { q.globalCompositeOperation = "source-atop"; q.fillStyle = TOENUNG[ton]; q.fillRect(0, 0, w, h); }
    vorrat.set(key, c); vorratPunkte += w * h; return c;
  }
  // Ein Teil ins Bild: sein Anker kommt auf (x, y), breite in CSS-Pixeln.
  // o: { a Deckkraft, dreh, sx, sy Streckung, ton, von: vorgemalte Breite }
  function teil(name, x, y, breite, o = null) {
    const B = BILDER[name], c = stueck(name, o?.von || breite, o?.ton || 0), h = breite / B.v, a = o?.a ?? 1; if (a <= 0.004) return;
    if (!o || (!o.dreh && !o.sx && !o.sy)) {
      if (a < 1) g.globalAlpha = a;
      const d = view.dpr, px = Math.round((x - B.a[0] * breite) * d) / d, py = Math.round((y - B.a[1] * h) * d) / d; g.drawImage(c, px, py, o?.von ? breite : c.width / d, o?.von ? h : c.height / d);
      if (a < 1) g.globalAlpha = 1; return;
    }
    g.save(); g.globalAlpha = a; g.translate(x, y); if (o.dreh) g.rotate(o.dreh); g.scale(o.sx || 1, o.sy || 1); g.drawImage(c, -B.a[0] * breite, -B.a[1] * h, breite, h); g.restore();
  }

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    demo: null,             // vor dem Start führt sich der Stand selbst vor
    punkte: 0, grund: "", endet: 0, dauer: 0,
    zeit: 0, rest: 0,       // Bildzeit; angesparte Zeit für den nächsten Schritt
    neuling: false, gekonnt: new Set(), ratSeit: 0, ratWas: "",
    licht: 0, lichtAlt: 0, lichtSeit: -9,
    ansage: null, dunkel: 0, stoss: 0,
    autopilot: null, autopilotArt: null,
    zugNr: 0, zugVerlauf: [], stumm: false, geladen: 0,
  };
  const lauf = () => (state.demo ? state.demo.S : state.S);

  let shell = null, feld = null, canvas = null, g = null, promptEl = null, balkenEl = null;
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
    zuletzt.set(id, ms); klang()?.ton?.(`doener.${id}`, o);
  }
  let klGrill = null, klStrasse = null, klSauce = null, klRauch = null;
  function kulissenAn() {
    klGrill = klang()?.kulisse?.("doener.grill", { laut: 0.5 }) || null;
    klStrasse = klang()?.kulisse?.("doener.strasse", { laut: 0.5 }) || null; klStrasse?.setze?.(state.licht / 3);
    klSauce = klang()?.kulisse?.("doener.sauce", { laut: 0 }) || null;
    klRauch = klang()?.kulisse?.("doener.rauch", { laut: 0 }) || null;
  }
  function kulissenAus() { for (const k of [klGrill, klStrasse, klSauce, klRauch]) k?.stop?.(); klGrill = klStrasse = klSauce = klRauch = null; }
  function kulissenTakt(S) {
    if (!klGrill) return;
    const offen = !state.endet;
    klSauce?.laut?.(offen && S.sauce.some(Boolean) ? 0.7 : 0);
    let r = 0; for (let i = 0; i < 2; i += 1) if (S.grill[i] >= 0) r = Math.max(r, clamp((S.tick - S.grill[i] - K.RAUCH) / (K.SCHWARZ - K.RAUCH), 0, 1));
    klRauch?.laut?.(offen ? r * 0.8 : 0);
    klGrill?.laut?.(offen ? 0.42 + 0.12 * S.grill.filter((x) => x >= 0).length : 0.12);
    if (!offen) klStrasse?.laut?.(0.15);
  }

  // ---------------------------------------------------------------------------
  // Der Plan: wo auf dem Bildschirm was steht (CSS-Pixel)
  // ---------------------------------------------------------------------------
  /*
   * Hoch, von oben nach unten: Strasse, Bons, Spiess und Brett, Rohware,
   * Behälter, Packplatz – unten beim Daumen, was man am häufigsten braucht.
   * Quer stehen die Stationen nebeneinander: links Spiess und Brett, in der
   * Mitte Brotgrill und Packplatz, rechts Saucen und Behälter.
   */
  const R = (x, y, w, h) => ({ x, y, w, h, mx: x + w / 2, my: y + h / 2 });
  function planen(W, H, oben, unten) {
    const hoch = H > W * 1.02, frei = H - oben - unten, o = { W, H, hoch, oben };
    let bx, bw;
    if (hoch) {
      const B = Math.min(W, frei * 0.7), x0 = (W - B) / 2;
      const ht = Math.max(frei * 0.118, Math.min(70, frei * 0.14)), hm = frei * 0.24, hr = frei * 0.068, hb = frei * 0.118, hp = frei * 0.208, hk = frei - ht - hm - hr - hb - hp;
      const yB = oben + hk, yA = yB + ht, yR = yA + hm, yV = yR + hr, yP = yV + hb;
      o.B = B; o.bons = R(x0, yB, B, ht);
      o.spiess = R(x0 + B * 0.012, yA - ht * 0.02, B * 0.345, hm + hr);
      o.brett = R(x0 + B * 0.372, yA + 5, B * 0.5, hm - 8);
      o.tee = R(x0 + B * 0.878, yA + 2, B * 0.122, hm - 4);
      o.roh = [0, 1, 2, 3, 4].map((i) => R(x0 + B * i / 5, yR, B / 5, hr));
      o.behaelter = [0, 1, 2, 3, 4].map((i) => R(x0 + B * i / 5, yV, B / 5, hb));
      o.grill = R(x0 + B * 0.012, yP + 4, B * 0.226, hp - 6);
      o.pack = R(x0 + B * 0.246, yP, B * 0.43, hp);
      o.saucen = [0, 1, 2].map((i) => R(x0 + B * (0.688 + 0.104 * i), yP, B * 0.104, hp));
      bx = x0; bw = B;
    } else {
      const hw = Math.min(frei * 0.53, W * 0.31), B = Math.min(W, hw * 5.2), x0 = (W - B) / 2;
      const ht = clamp(frei * 0.17, 66, W * 0.1), hk = frei - hw - ht, yB = oben + hk, yA = yB + ht, u = hw - 6;
      o.B = B; o.spiess = R(x0 + B * 0.004, Math.max(oben * 0.9, yA - ht - hk * 0.45), B * 0.122, 0); o.spiess.h = H - unten - 6 - o.spiess.y; o.spiess.my = o.spiess.y + o.spiess.h / 2;
      bx = o.spiess.x + o.spiess.w + 4; bw = x0 + B - bx - 4; o.bons = R(bx, yB, bw, ht);
      o.brett = R(x0 + B * 0.134, yA + 4, B * 0.178, u - 4);
      o.grill = R(x0 + B * 0.32, yA + 3, B * 0.07, u);
      o.pack = R(x0 + B * 0.394, yA, B * 0.166, u);
      o.tee = R(x0 + B * 0.394 + B * 0.108, yA - 2, B * 0.058, hw * 0.3);
      o.saucen = [0, 1, 2].map((i) => R(x0 + B * (0.566 + 0.0405 * i), yA, B * 0.0405, u));
      const c0 = x0 + B * 0.692, cw = B * 0.306 / 5, hr = hw * 0.35;
      o.roh = [0, 1, 2, 3, 4].map((i) => R(c0 + cw * i, yA, cw, hr));
      o.behaelter = [0, 1, 2, 3, 4].map((i) => R(c0 + cw * i, yA + hr, cw, Math.min(hw - hr - 4, cw * 1.55)));
    }
    // Die Kante der Theke: Dahinter stehen die Kunden.
    o.kante = o.bons.y + o.bons.h * 0.4;
    o.platz = [0, 1, 2, 3].map((i) => bx + bw * (i + 0.5) / 4); o.platzB = bw / 4;
    o.bonB = Math.min(o.platzB - 5, o.bons.h * 1.62); o.bonH = o.bons.h - 5;
    o.fenster = R(0, 0, W, o.kante);
    // Die Leute: so hoch, wie Platz ist, und nie breiter als ihr Platz (ein
    // wenig dürfen sie sich überlappen).
    const kh = o.kante - oben * (hoch ? 0.98 : 0.62); o.leute = Math.min(kh * 0.75, o.platzB * 1.32);
    // Die Fleischrolle im Spiessfeld
    const S0 = o.spiess, rw = Math.min(S0.w * 0.76, S0.h * 0.76 * 0.57), rh = rw / 0.57; o.rolle = R(S0.mx - rw / 2, S0.y + (S0.h - rh) * 0.42, rw, rh);
    o.laib = Math.min(o.grill.w * 0.78, o.grill.h * 0.5 * 0.92 * 1.2);
    o.grillplatz = [0, 1].map((i) => R(o.grill.x, o.grill.y + o.grill.h * i / 2, o.grill.w, o.grill.h / 2));
    o.doener = Math.min(o.pack.w * 0.76, o.pack.h * 0.8 * 1.25); o.doenerY = o.pack.y + o.pack.h * (hoch ? 0.52 : 0.6);
    o.stueck = Math.min(o.brett.w * 0.62, o.brett.h * 0.86);
    const mr = clamp(o.B * (hoch ? 0.048 : 0.02), 15, 30); o.muell = R(o.pack.x + 1, o.pack.y + o.pack.h - mr * 2 - 3, mr * 2, mr * 2);
    o.haufen = o.behaelter[0].w * 0.56;
    return o;
  }

  function buildPlatz() {
    const platz = shell.el("div", "dnr-platz"); feld = shell.el("div", "dnr-feld");
    canvas = document.createElement("canvas"); canvas.className = "dnr-canvas"; canvas.setAttribute("aria-hidden", "true"); g = canvas.getContext("2d", { alpha: false });
    feld.append(canvas); platz.append(feld); return platz;
  }
  let sicher = null;
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(200, feld.clientWidth), cssH = Math.max(200, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    if (sicher === null) sicher = parseFloat(getComputedStyle(host).getPropertyValue("--safe-bottom")) || 0;
    Object.assign(view, { cssW, cssH, dpr, frei }); const pw = Math.round(cssW * dpr), ph = Math.round(cssH * dpr);
    if (canvas.width !== pw) canvas.width = pw; if (canvas.height !== ph) canvas.height = ph;
    // Auf dem Handy beginnt die Fläche unter den Knöpfen; am Computer liegt sie
    // schon darunter.
    L = planen(cssW, cssH, Math.max(frei + 2, 14), Math.max(2, sicher * 0.7));
    vorrat.clear(); vorratPunkte = 0; ebenen.clear(); bonBild.clear(); spiessBild = null;
  }

  // ---------------------------------------------------------------------------
  // Vorgemaltes: Strasse, Theke, Vordach, Rollladen
  // ---------------------------------------------------------------------------
  const ebenen = new Map();
  function ebene(name, w, h, m) {
    let c = ebenen.get(name); if (c) return c;
    c = leinwand(w * view.dpr, h * view.dpr); const q = c.getContext("2d"); q.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); m(q, w, h); ebenen.set(name, c); return c;
  }
  const ZEITEN = ["mittag", "abend", "nacht", "schnee"];
  // Ein Bild so gross, dass es das Feld deckt; x0, y0: welche Stelle zuerst bleibt.
  function decken(q, name, w, h, x0 = 0.5, y0 = 0.5) { const v = BILDER[name].v, bw = Math.max(w, h * v), bh = bw / v; malIn(q, name, (w - bw) * x0, (h - bh) * y0, bw, bh); }
  const ebStrasse = (z) => ebene(`strasse${z}`, L.W, L.kante, (q, w, h) => {
    decken(q, `strasse-${ZEITEN[z]}`, w, h, 0.5, 0.35);
    // Unten dunkler: Davor stehen die Leute im Licht des Standes.
    q.fillStyle = verlauf(q, 0, h * 0.5, 0, h, "rgba(20,10,4,0)", "rgba(20,10,4,0.34)"); q.fillRect(0, 0, w, h);
  });
  const LICHT = ["rgba(255,250,238,0)", "rgba(255,150,50,0.14)", "rgba(30,24,90,0.24)", "rgba(60,90,150,0.2)"];
  function schatten(q, r, x, y, b, h) { q.fillStyle = kugel(q, 0, 0, 1, "rgba(12,16,22,0.5)", "rgba(12,16,22,0.26)", "rgba(12,16,22,0)"); q.save(); q.translate(x, y); q.scale(b, h); q.fillRect(-1, -1, 2, 2); q.restore(); }
  const ebTheke = (z) => ebene(`theke${z}`, L.W, L.H - L.kante, (q, w, h) => {
    q.save(); q.translate(0, -L.kante);
    const y0 = L.kante, yA = L.bons.y + L.bons.h;
    q.save(); q.beginPath(); q.rect(0, y0, w, h); q.clip(); q.translate(0, y0); decken(q, "theke", w, h, 0, 0); q.restore();
    // Die Rückwand hinter den Bons
    q.fillStyle = verlauf(q, 0, y0, 0, yA, "#5a3a24", "#38231a"); q.fillRect(0, y0, w, yA - y0 - 2); q.fillStyle = verlauf(q, 0, y0, 0, y0 + 7, "#f0c48a", "#a86f3c"); q.fillRect(0, y0, w, 6); q.fillStyle = "rgba(0,0,0,0.35)"; q.fillRect(0, yA - 5, w, 3);
    q.fillStyle = verlauf(q, 0, yA - 2, 0, yA + 16, "rgba(10,10,14,0.45)", "rgba(10,10,14,0)"); q.fillRect(0, yA - 2, w, 18);
    // Feste Stationen mit ihren Schatten
    const B = L.brett, bb = Math.min(B.w * 0.98, B.h * 0.98 * BILDER.brett.v), bh = Math.min(B.h * 0.98, bb / BILDER.brett.v * 1.12);
    schatten(q, 0, B.mx + 5, B.my + 9, bb * 0.62, bh * 0.66); malIn(q, "brett", B.mx - bb / 2, B.my - bh / 2, bb, bh);
    const G = L.grill, gw = G.w * 0.98, gh = G.h * 0.985; schatten(q, 0, G.mx + 4, G.my + 7, gw * 0.7, gh * 0.6); malIn(q, "brotgrill", G.mx - gw / 2, G.my - gh / 2, gw, gh);
    const pw = Math.min(L.pack.w * 0.98, L.pack.h * 0.96 * 1.15), pq = L.doenerY; schatten(q, 0, L.pack.mx + 3, pq + 5, pw * 0.58, pw * 0.5); malIn(q, "papier", L.pack.mx - pw / 2, pq - pw / 1.15 / 2, pw, pw / 1.15);
    L.behaelter.forEach((V) => { const vw = V.w * 0.97, vh = Math.min(V.h * 0.98, vw * 1.5); schatten(q, 0, V.mx + 3, V.my + 6, vw * 0.6, vh * 0.6); malIn(q, "behaelter", V.mx - vw / 2, V.my - vh / 2, vw, vh); });
    // Warmes Licht vom Grill
    const S0 = L.spiess; q.fillStyle = kugel(q, S0.mx, S0.my, Math.max(S0.w, S0.h) * 1.5, "rgba(255,140,50,0.34)", "rgba(255,130,40,0.12)", "rgba(255,130,40,0)"); q.fillRect(0, y0, w, h);
    if (z) { q.fillStyle = LICHT[z]; q.fillRect(0, y0, w, h); }
    q.fillStyle = verlauf(q, 0, L.H - 40, 0, L.H, "rgba(10,8,8,0)", "rgba(10,8,8,0.3)"); q.fillRect(0, L.H - 40, w, 40); q.restore();
  });
  // Das Vordach oben: dunkles Holz hinter den Knöpfen, unten der gestreifte Volant.
  const dachH = () => Math.max(10, L.oben * (L.hoch ? 0.86 : 0.5)) + 12;
  const ebDach = () => ebene("dach", L.W, dachH(), (q, w, h) => {
    q.fillStyle = verlauf(q, 0, 0, 0, h, "#1b1210", "#2e1c14"); q.fillRect(0, 0, w, h - 12); const n = Math.max(12, Math.round(w / 32)), b = w / n;
    for (let i = 0; i < n; i += 1) { q.fillStyle = i % 2 ? "#f6efe2" : "#c22f24"; q.beginPath(); q.moveTo(i * b, h - 15); q.lineTo((i + 1) * b + 0.5, h - 15); q.lineTo((i + 1) * b + 0.5, h - 8); q.arc((i + 0.5) * b, h - 8, b / 2, 0, Math.PI); q.closePath(); q.fill(); }
    q.fillStyle = "rgba(0,0,0,0.35)"; q.fillRect(0, h - 16, w, 3);
  });
  const ebLaden = () => ebene("laden", L.W, L.kante, (q, w, h) => {
    const n = Math.max(9, Math.round(h / 15)), d = h / n; for (let i = 0; i < n; i += 1) { q.fillStyle = verlauf(q, 0, i * d, 0, (i + 1) * d, "#dfe4e8", "#9aa4ac", "#69737b"); q.fillRect(0, i * d, w, d + 1); }
    q.fillStyle = "#2b3036"; q.fillRect(0, h - 5, w, 5);
    const gr = Math.min(w * 0.1, h * 0.22); q.font = `900 ${gr}px "Inter", system-ui, sans-serif`; q.textAlign = "center"; q.textBaseline = "middle"; q.fillStyle = "rgba(168,30,22,0.88)"; q.fillText("Feierabend", w / 2, h * 0.62);
  });

  // ---------------------------------------------------------------------------
  // Teilchen, Fliegendes, Zahlen
  // ---------------------------------------------------------------------------
  const DAMPF = 0, FUNKE = 1, SAFT = 2, RAUCH = 3, KRUMEL = 4;
  const TEILE = Array.from({ length: 170 }, () => ({ leben: 0 })); let teilNr = 0;
  function staub(art, x, y, vx, vy, leben, r, farbe = "") { if (ruhig() && art === FUNKE && teilNr % 3) { teilNr += 1; return; } const p = TEILE[teilNr = (teilNr + 1) % TEILE.length]; Object.assign(p, { art, x, y, vx, vy, leben, max: leben, r, farbe }); }
  const weichBild = (name, ...f) => { let c = null; return () => { if (!c) { c = leinwand(64, 64); const q = c.getContext("2d"); q.fillStyle = kugel(q, 32, 32, 32, ...f); q.fillRect(0, 0, 64, 64); } return c; }; };
  const bDampf = weichBild("dampf", "rgba(255,255,255,0.5)", "rgba(255,255,255,0.2)", "rgba(255,255,255,0)"), bRauch = weichBild("rauch", "rgba(46,42,40,0.7)", "rgba(46,42,40,0.3)", "rgba(46,42,40,0)"), bGlut = weichBild("glut", "rgba(255,190,90,0.9)", "rgba(255,110,30,0.35)", "rgba(255,80,10,0)");
  function teileTakt(dt) {
    for (const p of TEILE) {
      if (p.leben <= 0) continue; p.leben -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.art === SAFT || p.art === KRUMEL) p.vy += 900 * dt; else if (p.art === FUNKE) p.vy += 60 * dt; else { p.vx += Math.sin(state.zeit * 2 + p.r) * 6 * dt; p.vy *= 1 - 0.5 * dt; }
    }
  }
  function zeichneTeile(vorne) {
    for (const p of TEILE) {
      if (p.leben <= 0) continue; const k = p.leben / p.max, wolke = p.art === DAMPF || p.art === RAUCH; if (wolke === vorne) continue;
      if (wolke) { const r = p.r * (1.9 - 0.9 * k), a = Math.min(1, (1 - k) * 5) * k; g.globalAlpha = a * (p.art === DAMPF ? 0.5 : 0.8); g.drawImage(p.art === DAMPF ? bDampf() : bRauch(), p.x - r, p.y - r, r * 2, r * 2); }
      else if (p.art === FUNKE) { g.globalAlpha = Math.min(1, k * 2); g.fillStyle = k > 0.5 ? "#ffe3a0" : "#ff9a3c"; g.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); }
      else { g.globalAlpha = Math.min(1, k * 3); g.fillStyle = p.farbe; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  }
  // Was durch die Luft fliegt: Portionen, Rohware, der fertige Döner.
  let flug = [];
  function fliegt(name, x0, y0, x1, y1, b0, b1, dauer, o = {}) { if (state.stumm) { o.nach?.(); return; } flug.push({ name, x0, y0, x1, y1, b0, b1, dauer, t0: state.zeit + (o.spaet || 0), hoch: o.hoch ?? 40, dreh: o.dreh || 0, dreh0: o.dreh0 || 0, nach: o.nach || null, blass: o.blass || 0 }); }
  function zeichneFlug() {
    if (!flug.length) return; const alt = flug, bleibt = []; flug = [];
    for (const f of alt) {
      const k = (state.zeit - f.t0) / f.dauer; if (k < 0) { bleibt.push(f); continue; } if (k >= 1) { f.nach?.(); continue; }
      const e = f.hoch > 0 ? k : k * k, x = lerp(f.x0, f.x1, e), y = lerp(f.y0, f.y1, e) - Math.sin(k * Math.PI) * f.hoch, b = lerp(f.b0, f.b1, k);
      teil(f.name, x, y, b, { von: Math.max(f.b0, f.b1), dreh: f.dreh0 + f.dreh * k, sx: 1, a: f.blass ? 1 - f.blass * k : 1 }); bleibt.push(f);
    }
    flug = bleibt.concat(flug);
  }
  let zahlen = [];
  function zahl(text, x, y, gr, farbe, dauer = 1.1, spaet = 0) { if (!state.stumm) zahlen.push({ text, x, y, gr, farbe, dauer, t0: state.zeit + spaet }); }
  const SATZ = "\"Inter\", system-ui, -apple-system, \"Segoe UI\", sans-serif";
  function schrift(text, x, y, gr, farbe, rand = "", gewicht = 800) {
    g.font = `${gewicht} ${gr}px ${SATZ}`; g.textAlign = "center"; g.textBaseline = "middle";
    if (rand) { g.lineJoin = "round"; g.lineWidth = gr * 0.26; g.strokeStyle = rand; g.strokeText(text, x, y); } g.fillStyle = farbe; g.fillText(text, x, y);
  }
  function zeichneZahlen() {
    zahlen = zahlen.filter((z) => state.zeit - z.t0 < z.dauer);
    for (const z of zahlen) { const k = (state.zeit - z.t0) / z.dauer; if (k < 0) continue; g.globalAlpha = clamp((1 - k) * 3, 0, 1); schrift(z.text, z.x, z.y - 34 * raus(k), z.gr * (0.7 + 0.3 * raus(k * 5)), z.farbe, "rgba(30,14,6,0.85)", 900); }
    g.globalAlpha = 1;
  }
  // Etwas schüttelt den Kopf: Behälter leer, Brot noch blass …
  const wackel = new Map();
  const ruettle = (was) => { if (!state.stumm) wackel.set(was, state.zeit); };
  const wackelt = (was) => { const t = state.zeit - (wackel.get(was) ?? -9); return t > 0.34 ? 0 : Math.sin(t * 46) * 4.5 * (1 - t / 0.34); };


  // ---------------------------------------------------------------------------
  // Die Bons
  // ---------------------------------------------------------------------------
  // Die fünf Zutaten als Zeichen, unterscheidbar an der Form.
  function warenZeichen(q, i, x, y, r) {
    q.save(); q.translate(x, y); q.lineCap = q.lineJoin = "round";
    if (i === 0) { for (let k = -1; k <= 1; k += 1) { q.save(); q.translate(0, k * r * 0.62); q.rotate(-0.12); rund(q, -r * 0.92, -r * 0.27, r * 1.84, r * 0.54, r * 0.2); q.fillStyle = k ? "#8f4a1e" : "#b5672c"; q.fill(); q.fillStyle = "rgba(255,214,150,0.65)"; q.fillRect(-r * 0.66, -r * 0.15, r * 0.9, r * 0.11); q.restore(); } }
    else if (i === 1) { q.beginPath(); for (let k = 0; k <= 26; k += 1) { const a = k / 26 * TAU, w = r * (0.86 + 0.14 * Math.sin(a * 7)); q.lineTo(Math.cos(a) * w, Math.sin(a) * w); } q.closePath(); q.fillStyle = "#6db02a"; q.fill(); q.strokeStyle = "#3f7a14"; q.lineWidth = r * 0.1; q.stroke(); q.strokeStyle = "#dcf2a0"; q.lineWidth = r * 0.15; q.beginPath(); q.moveTo(0, r * 0.7); q.lineTo(0, -r * 0.55); q.moveTo(0, r * 0.2); q.lineTo(r * 0.48, -r * 0.24); q.moveTo(0, r * 0.2); q.lineTo(-r * 0.48, -r * 0.24); q.stroke(); }
    else if (i === 2) { oval(q, 0, 0, r * 0.94, r * 0.94); q.fillStyle = "#dc3021"; q.fill(); oval(q, 0, 0, r * 0.74, r * 0.74); q.fillStyle = "#f4694c"; q.fill(); q.strokeStyle = "#dc3021"; q.lineWidth = r * 0.17; for (let k = 0; k < 3; k += 1) { const a = k / 3 * Math.PI + 0.3; q.beginPath(); q.moveTo(Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74); q.lineTo(-Math.cos(a) * r * 0.74, -Math.sin(a) * r * 0.74); q.stroke(); } }
    else if (i === 3) { for (const [w, f, d] of [[0.88, "#8f3f86", 0.2], [0.55, "#b065a8", 0.17], [0.24, "#8f3f86", 0.15]]) { oval(q, 0, 0, r * w, r * w); if (w > 0.8) { q.fillStyle = "#fbeefa"; q.fill(); } q.strokeStyle = f; q.lineWidth = r * d; q.stroke(); } }
    else { q.save(); q.rotate(0.5); q.fillStyle = "#e39a08"; oval(q, 0, 0, r * 0.62, r * 1.0); q.fill(); q.fillStyle = "#ffd84a"; for (let a = -1; a <= 1; a += 1) for (let b = -2; b <= 2; b += 1) { if (Math.abs(a) + Math.abs(b) > 2) continue; oval(q, a * r * 0.36, b * r * 0.36, r * 0.16, r * 0.17); q.fill(); } q.restore(); q.strokeStyle = "#5f9a24"; q.lineWidth = r * 0.24; q.beginPath(); q.moveTo(-r * 0.78, r * 0.62); q.quadraticCurveTo(-r * 0.4, r * 1.0, r * 0.2, r * 0.9); q.stroke(); }
    q.restore();
  }
  // Eine Bestellung: die fünf Plätze in der Reihenfolge der Behälter. Was
  // nicht hineinsoll, ist durchgestrichen; was es noch gar nicht gibt, fehlt.
  function bonZeile(q, b, offen, x, y, w, h, eng) {
    const tw = w / 5, hz = eng ? h * 0.6 : h * 0.6, r = Math.min(tw * 0.43, hz * 0.43);
    for (let i = 0; i < 5; i += 1) {
      const cx = x + tw * (i + 0.5), cy = y + hz * 0.5, will = i ? b.g & (1 << (i - 1)) : 1;
      if (!(offen & (1 << i))) { oval(q, cx, cy, 1.3, 1.3); q.fillStyle = "rgba(90,70,50,0.35)"; q.fill(); continue; }
      if (will) {
        if (i === 0 && b.f > 1) { rund(q, cx - tw * 0.5, cy - hz * 0.5, tw, hz, 3); q.fillStyle = "#2a1a10"; q.fill(); warenZeichen(q, 0, cx, cy - r * 0.42, r * 0.66); q.font = `900 ${r * 0.98}px ${SATZ}`; q.textAlign = "center"; q.textBaseline = "middle"; q.fillStyle = "#ffd23a"; q.fillText("2×", cx, cy + r * 0.72); }
        else warenZeichen(q, i, cx, cy, r);
      } else { q.globalAlpha = 0.2; warenZeichen(q, i, cx, cy, r * 0.86); q.globalAlpha = 1; q.strokeStyle = "#1d1410"; q.lineWidth = Math.max(2, r * 0.3); q.lineCap = "round"; q.beginPath(); q.moveTo(cx - r * 0.85, cy + r * 0.95); q.lineTo(cx + r * 0.85, cy - r * 0.95); q.stroke(); }
    }
    if (offen & 32) for (let i = 0; i < 3; i += 1) {
      const cx = x + w * (0.5 + (i - 1) * 0.27), cy = y + h * 0.82, sr = Math.min(h * 0.15, w * 0.085), will = b.s & (1 << i);
      if (will) { oval(q, cx, cy, sr * 1.36, sr * 1.36); q.fillStyle = i === 1 ? "#dfeccb" : i ? "#ffd0c4" : "#ffe1cf"; q.fill(); zeichen(q, i, cx, cy, sr * 0.92); } else { oval(q, cx, cy, sr * 0.24, sr * 0.24); q.fillStyle = "rgba(90,70,50,0.4)"; q.fill(); }
    }
  }
  const bonBild = new Map();
  function bonMalen(q0, zeigt, offen) {
    const zwei = q0.kunde.bon.length > 1, w = L.bonB, h = L.bonH, key = `${q0.nr}|${zeigt}|${q0.offen.length}|${offen}`; let c = bonBild.get(key); if (c) return c;
    if (bonBild.size > 24) bonBild.clear();
    c = leinwand(w * view.dpr, h * view.dpr); const q = c.getContext("2d"); q.scale(view.dpr, view.dpr);
    q.beginPath(); q.moveTo(1, 0); q.lineTo(w - 1, 0); q.lineTo(w - 1, h - 4); const n = Math.round(w / 6); for (let i = n; i >= 0; i -= 1) q.lineTo(1 + (w - 2) * i / n, h - (i % 2 ? 1 : 4)); q.closePath(); q.fillStyle = verlauf(q, 0, 0, 0, h, "#efe7d6", "#fffdf6", "#fbf6ea"); q.fill();
    const y0 = h * 0.17, hh = h * 0.8, rand = w * 0.045;
    if (!zeigt) { q.font = `900 ${hh * 0.62}px ${SATZ}`; q.textAlign = "center"; q.textBaseline = "middle"; q.fillStyle = "rgba(80,50,30,0.35)"; q.fillText("?", w / 2, y0 + hh * 0.5); }
    else if (zwei) {
      // Der Kurier: zwei Döner untereinander, der erledigte ist abgehakt.
      q0.kunde.bon.forEach((b, i) => { const y = y0 + hh * 0.5 * i, da = q0.offen.includes(b); q.globalAlpha = da ? 1 : 0.22; kurierZeile(q, b, rand, y, w - 2 * rand, hh * 0.47); q.globalAlpha = 1; if (i) { q.fillStyle = "rgba(90,70,50,0.35)"; q.fillRect(rand, y - 1, w - 2 * rand, 1); } });
    } else bonZeile(q, q0.offen[0], offen, rand, y0, w - 2 * rand, hh, false);
    if (q0.kunde.art === "stamm") { q.fillStyle = "#d8283a"; const x = w - 9, y = h * 0.86, r = 5; q.beginPath(); q.moveTo(x, y + r); q.bezierCurveTo(x - r * 2, y - r * 0.4, x - r, y - r * 1.6, x, y - r * 0.5); q.bezierCurveTo(x + r, y - r * 1.6, x + r * 2, y - r * 0.4, x, y + r); q.fill(); }
    bonBild.set(key, c); return c;
  }
  // Beim Kurier stehen die Saucen in derselben Zeile, rechts neben dem Mais.
  function kurierZeile(q, b, x, y, w, h) {
    const sw = w * 0.26; q.save(); bonZeile(q, b, 31, x, y + h * 0.04, w - sw, h / 0.6 * 0.96, true); q.restore();
    const l = [0, 1, 2].filter((i) => b.s & (1 << i)), r = Math.min(sw * 0.24, h * 0.36); l.forEach((i, k) => zeichen(q, i, x + w - sw * 0.5 + (k - (l.length - 1) / 2) * r * 2.1, y + h * 0.5, l.length > 1 ? r * 0.9 : r * 1.1));
  }
  const FARBEN_GEDULD = (k) => (k > 0.55 ? "#4aa83a" : k > 0.3 ? "#f0a21c" : "#dc2f22");
  function zeichneBons(S) {
    const y0 = L.bons.y;
    // Die Schiene, an der sie hängen
    g.fillStyle = "#7f8a92"; g.fillRect(0, y0 - 3, L.W, 6); g.fillStyle = "rgba(255,255,255,0.6)"; g.fillRect(0, y0 - 2, L.W, 1.5);
    for (let p = 0; p < K.PLAETZE; p += 1) {
      const q = S.platz[p]; if (!q) continue;
      const k = clamp(q.rest / q.max, 0, 1), zeigt = S.tick >= q.zeigt, da = raus((S.tick - q.da) / HZ / 0.3), x = L.platz[p] - L.bonB / 2 + wackelt(`bon${p}`), y = y0 + 1 - (1 - da) * L.bonH, w = L.bonB;
      const eng = k < 0.2 && !state.endet ? Math.sin(state.zeit * 30) * 0.018 : 0;
      g.save(); g.beginPath(); g.rect(0, y0 - 2, L.W, L.bons.h + 8); g.clip(); g.translate(x + w / 2, y); g.rotate(eng); g.fillStyle = "rgba(10,6,2,0.3)"; g.fillRect(-w / 2 + 3, 3, w - 2, L.bonH); g.drawImage(bonMalen(q, zeigt, S.offen), -w / 2, 0, w, L.bonH);
      const bh = Math.max(4, L.bonH * 0.075), bw = w - 8; g.fillStyle = "rgba(60,40,24,0.22)"; g.fillRect(-w / 2 + 4, L.bonH * 0.055, bw, bh); g.fillStyle = FARBEN_GEDULD(k); g.fillRect(-w / 2 + 4, L.bonH * 0.055, bw * k, bh);
      g.restore();
      // Wohin der Döner gerade zielt
      if (zielt === p) { g.strokeStyle = "#ffd23a"; g.lineWidth = 3; rund(g, x - 2, y0 + 1, w + 4, L.bonH + 2, 6); g.stroke(); }
    }
  }
  let zielt = -1;

  // ---------------------------------------------------------------------------
  // Die Leute
  // ---------------------------------------------------------------------------
  // Wer im Bild steht – auch wer schon geht: { q, platz, x, seit, geht, wie }.
  let gaeste = [];
  function blase(text, x, y, rot = false, gr = 14) {
    g.font = `800 ${gr}px ${SATZ}`; const w = g.measureText(text).width + gr * 1.1, h = gr * 1.75, px = clamp(x, w / 2 + 4, L.W - w / 2 - 4);
    g.fillStyle = rot ? "#dc2f22" : "#fffdf6"; rund(g, px - w / 2, y - h / 2, w, h, h * 0.42); g.fill(); g.beginPath(); g.moveTo(x - gr * 0.35, y + h / 2 - 1); g.lineTo(x + gr * 0.35, y + h / 2 - 1); g.lineTo(x, y + h / 2 + gr * 0.45); g.fill(); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = rot ? "#ffffff" : "#2a1a10"; g.fillText(text, px, y + gr * 0.04);
  }
  function zeichneLeute(S) {
    const w0 = L.leute, y0 = L.kante, blasen = [], ton1 = state.licht;
    gaeste = gaeste.filter((G) => !G.geht || state.zeit - G.geht < G.dauer);
    for (const G of gaeste) {
      const q = S.platz[G.platz], da = q && q.nr === G.nr ? q : null, k = da ? da.rest / da.max : 1, name = figurVon(G.kunde), rein = raus((state.zeit - G.seit) / 0.55);
      let x = L.platz[G.platz] + (1 - rein) * w0 * 0.6 * G.seite, y = y0 + Math.abs(Math.sin((1 - rein) * 9)) * 4, m = k > 0.62 ? 1 : k > 0.36 ? 2 : 3, a = Math.min(1, rein * 1.6), dreh = 0;
      const atem = ruhig() ? 0 : Math.sin(state.zeit * 2 + G.nr) * 0.006;
      if (G.geht) {
        const t = (state.zeit - G.geht) / G.dauer; m = G.wie === "froh" ? 1 : 4; x += G.seite * w0 * (G.wie === "froh" ? 1.1 : 1.5) * weich(t); y += Math.abs(Math.sin(t * 14)) * -5; a = 1 - weich((t - 0.45) / 0.55);
        if (G.wie === "froh") teil("doener-fertig", x - w0 * 0.2 * G.seite, y - w0 * 0.3, w0 * 0.24, { a });
      } else if (state.endet && state.grund === "weg") { m = da && k > 0.36 ? 2 : m; dreh = 0; }
      if (G.stimmung !== m) { G.vorher = G.stimmung; G.stimmung = m; G.wechsel = state.zeit; }
      const eng = da && k < 0.2 && !state.endet; if (eng) x += Math.sin(state.zeit * 24) * 1.6;
      const o = { ton: ton1, von: w0, sy: 1 + atem, sx: 1 - atem * 0.4, a, dreh }, u = (state.zeit - G.wechsel) / 0.22;
      if (G.vorher && u < 1) { teil(`${name}-${G.vorher}`, x, y, w0, { ...o, a: a * (1 - u * u) }); teil(`${name}-${m}`, x, y, w0, { ...o, a: a * Math.min(1, u * 1.8) }); } else teil(`${name}-${m}`, x, y, w0, o);
      const kopf = y0 - w0 / 0.75 * 0.96;
      if (da && !state.endet) {
        if (da.tee > 0 && S.tick - da.tee < HZ * 7) teil("tee", x + w0 * 0.3, y0 - 1, w0 * 0.17);
        if (S.tick < da.zeigt) blasen.push(["Wie immer!", x, kopf, false]);
        else if (da.kunde.neuGast && S.tick - da.da < HZ * 3.4) blasen.push(["Merk dir das!", x, kopf, false]);
        else if (G.sagt && state.zeit - G.sagt.t0 < 1.7) blasen.push([G.sagt.text, x, kopf, G.sagt.rot]);
        else if (eng) { if ((state.zeit * 0.55 + G.nr * 0.3) % 1 < 0.62) blasen.push(["Hallo?!", x, kopf, true]); }
      }
    }
    const gr = clamp(L.platzB * 0.13, 11.5, 19); for (const [t, x, y, rot] of blasen) blase(t, x, Math.max(L.oben * (L.hoch ? 0.95 : 0.55) + gr * 1.6, y), rot, gr);
  }
