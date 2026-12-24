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
      ABSTAND: [[4, 8.8], [9, 7.8], [18, 6.9], [28, 5.6], [40, 3.75], [55, 2.55], [75, 1.7]],
      GEDULD: [[1, 48], [3, 36], [4, 31], [9, 25.5], [18, 22], [28, 18], [40, 12.6], [55, 8.8], [75, 5.5]],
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
    return { GUETE, pilotNeu, pilot, K, TU, HZ, kunde, neueWelt, neuerLauf, tu, schritt, ende, wuerfel, preis, vergleich, besterBon, vorn, braun, lohnt, brotStand, bestand, platzIm, zeitVon, platzVon, ziel, linie, FLEISCH, SALAT, TOMATE, ZWIEBEL, MAIS };
  })();
  // KERN-ENDE
