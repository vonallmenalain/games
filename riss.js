/*
 * riss.js – Riss.
 * ---------------------------------------------------------------------------
 * Eine Kurierin auf einem Schwebebrett fährt durch eine Welt, die ihr alles in
 * den Weg stellt. Drücken reisst vor ihr ein Loch hinein: Dahinter liegt eine
 * andere Welt, und dort ist der Weg frei.
 *
 *   kurz      antippen reisst ein kleines Loch, gerade gross genug für eine Wand
 *   halten    solange gedrückt ist, reisst es weiter auf – für alles Breite
 *   zu        am Ende des Risses ist sie wieder draussen, und er wächst hinter
 *             ihr zu. Erst dann geht der nächste auf, und ein grosser braucht
 *             länger. Wer vor dicht stehenden Dingen zu lange hält, kommt zu spät
 *   Tor       das letzte Hindernis einer Welt: Wer es überbrückt, reisst sie
 *             ganz auf und fährt in der nächsten weiter
 *
 * Es ist immer nur eine Welt zu sehen; die andere zeigt sich im Riss, ohne ein
 * einziges Hindernis. Punkte: eins für jedes Hindernis, dazu eins oder zwei,
 * wenn der Riss knapp sitzt – und zwei für jede Kette, die ihren eigenen bekommt.
 *
 * Aufbau dieser Datei:
 *
 *   kern      die Regeln, ohne ein einziges Bild: 120 Schritte je Sekunde,
 *             Drücken und Loslassen hinein (tu), Ereignisse heraus. Gerechnet
 *             wird in Einheiten (so gross wie die Kurierin), nie in
 *             Bildpunkten: Hoch und quer sieht man gleich weit voraus. Dazu
 *             der eingebaute Pilot
 *   BILD      WebGL2. Jede Welt wird für sich in eine eigene Fläche gemalt; ein
 *             letzter Durchgang setzt sie zusammen – oben, im Spiegel des
 *             Bodens und im Riss – und malt die Kante
 *   Ablauf    Start, Ende, Zuschauen, Töne
 */
(() => {
  "use strict";
  // KERN-ANFANG (scripts/check-spiele.mjs und die Schwierigkeitsmessung lesen
  // bis KERN-ENDE und rechnen damit ohne Browser)
  const kern = (() => {
    const HZ = 120, DT = 1 / HZ, S_ = (s) => Math.round(s * HZ);
    const TU = { START: 0, AN: 1, AUS: 2, SCHLUSS: 3 };
    const K = {
      HZ, TU,
      VORAUS: 7.4,                     // so weit voraus reicht das Bild, hoch wie quer
      WELTEN: 6, AUFGABEN: 7,          // so viele Aufgaben hat eine Welt, dann kommt die nächste
      LEIB: 0.23,                      // so weit reicht die Kurierin nach vorn und hinten
      KANTE: 0.06, GNADE: 0.035,       // so viel schmaler als gemalt ist ein Hindernis, so wenig darf überlappen
      LOCHRAND: 0.16,
      // Der Riss: So weit reicht er beim Antippen, so viel mal schneller als
      // die Fahrt wächst er beim Halten, und so lange höchstens.
      HINTEN: 0.27, VORN: 1.76, WUCHS: 2.34, KURZ: S_(0.04), LANG: S_(1.15),
      SOG: 1.45,                       // im Riss reisst es sie mit
      ZU: [0.04, 5.5],                 // so lange wächst er zu: fest und je Länge
      MERKT: S_(0.13),                 // zu früh gedrückt, gilt es so lange noch
      WECHSEL: S_(0.65),
      ANLAUF: 9,
      TEMPO: [[0, 3.9], [45, 4.39], [60, 4.63], [130, 5.67], [215, 6.75], [360, 7.32], [600, 7.8], [1200, 8.52], [2400, 9.84]],
      // Wie schwer es ist (0 bis 1 und darüber), nach der Zahl der Aufgaben
      STUFE: [[0, 0], [8.5, 0], [13.5, 0.2], [22, 0.49], [32, 0.72], [47.5, 0.89], [68, 1], [103, 1.1], [154, 1.2], [219, 1.25]],
      // Bei Stufe 0 und bei Stufe 1, in Sekunden: die Pause nach einer Aufgabe,
      // und was nach einem kurzen oder langen Riss bis zum nächsten bleibt
      PAUSE: [1.5, 0.42], FREI_KURZ: [0.55, 0.08], FREI_LANG: [1, 0.2], FREI_KETTE: [0.22, 0.06],
      TIPP: 0.13,                      // so lange gedrückt (Sekunden) passt ein Riss noch zwischen zwei Ketten
      KNAPP: [0.6, 0.27],              // so viel zu weit gerissen (Sekunden Fahrt): dafür 1, 2 Punkte dazu
      LUFT: 0.45,
    };
    const linie = (P, n) => {
      if (n <= P[0][0]) return P[0][1];
      for (let i = 1; i < P.length; i += 1) if (n <= P[i][0]) { const a = P[i - 1], b = P[i]; return a[1] + (b[1] - a[1]) * (n - a[0]) / (b[0] - a[0]); }
      return P[P.length - 1][1];
    };
    const zw = (p, k) => p[0] + (p[1] - p[0]) * k;
    const tempo = (x) => linie(K.TEMPO, x);
    const stufe = (nr) => linie(K.STUFE, nr);
    const wuchs = (v) => K.WUCHS * v;
    const schliesst = (L, v) => K.ZU[0] + L / (K.ZU[1] * v);
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }

    // -----------------------------------------------------------------------
    // Die Strecke
    // -----------------------------------------------------------------------
    // x, w  linke Kante und Breite; bei bewegten dort, wo man ihnen begegnet
    // gr    die Gruppe: was dicht genug steht, dass ein Riss für alles reicht
    // welt  die wievielte Welt; nur die gezeigte ist fest
    // tor   das letzte einer Welt
    // Wo es gerade ist, wenn die Kurierin bei x ist – nur davon hängt es ab.
    // Was entgegenkommt (q: so viel mal so schnell wie sie; unter null weicht es
    // zurück), ist genau bei h.x, wenn sie dort ist.
    function ort(h, x) {
      if (h.q) return h.x + Math.max(0, h.x - x) * h.q;
      if (h.art === "pendel") return h.x + Math.sin((x - h.x) / h.t + h.p) * h.a;
      return h.x;
    }
    // Eine Aufgabe ist eine kurze Figur. Was nacheinander gerissen sein will,
    // steht so weit auseinander, dass es geht (dicht) – je schwerer, desto knapper.
    const FIGUREN = {
      wand: (F) => F.wand(), haenger: (F) => F.setz("haenger", 1.1), loch: (F) => F.setz("loch", 0.55 * F.v), langloch: (F) => F.setz("loch", F.von(0.9, 1.15) * F.v),
      breit: (F) => F.breit(), halde: (F) => F.halde(), renner: (F) => F.renner(), pendel: (F) => F.pendel(),
      eng: (F) => F.eng(),
      zwei: (F) => { F.wand(); F.dicht(); F.wand(); }, drei: (F) => { F.wand(); F.dicht(); F.wand(); F.dicht(); F.wand(); },
      lochwand: (F) => { F.setz("loch", 0.55 * F.v); F.dicht(); F.wand(); }, wandloch: (F) => { F.wand(); F.dicht(); F.setz("loch", 0.7 * F.v); },
      breitwand: (F) => { F.breit(); F.dicht(); F.wand(); }, wandbreit: (F) => { F.wand(); F.dicht(); F.breit(); },
      haldewand: (F) => { F.halde(); F.dicht(1.35); F.wand(); }, wandhalde: (F) => { F.wand(); F.dicht(); F.halde(); }, engwand: (F) => { F.eng(); F.dicht(); F.wand(); },
      kurzlangkurz: (F) => { F.wand(); F.dicht(); F.breit(); F.dicht(1.25); F.wand(); }, vier: (F) => { F.wand(); F.dicht(); F.wand(); F.dicht(); F.wand(); F.dicht(); F.wand(); },
      // Ketten: schmal und Schlag auf Schlag, jede will ihren eigenen kurzen Riss
      kette2: (F) => F.ketten(2), kette3: (F) => F.ketten(3), kette4: (F) => F.ketten(4), kettebreit: (F) => { F.ketten(2); F.dicht(); F.breit(); }, breitkette: (F) => { F.breit(); F.dicht(); F.ketten(2); },
      kettewandkette: (F) => { F.ketten(1); F.dicht(); F.wand(); F.dicht(); F.ketten(1); },
      // Bewegtes: zwei Wände rücken zusammen (ein Riss) oder auseinander (zwei), ein Pendel vor einer Wand, zwei Pendel, zwei Entgegenkommende
      zange: (F) => { F.wand(); F.zurueck(0.5); F.wand({ q: 0.42 }); }, schere: (F) => { F.wand(); F.dicht(); F.wand({ q: -0.26 }); },
      pendelwand: (F) => { F.pendel(); F.dicht(1.3); F.wand(); }, pendelpaar: (F) => { F.pendel(); F.dicht(1.6); F.pendel(); }, rennerpaar: (F) => { F.renner(); F.dicht(); F.renner(); },
    };
    // Die ersten Aufgaben kommen in fester Reihe: Neues immer einzeln.
    const ANFANG = ["wand", "wand", "breit", "loch", "halde", "wand", "zwei", "breit", "eng"];
    // Ab dieser Aufgabe darf eine Figur kommen; beim ersten Mal kommt sie für
    // sich, mit Abstand. g: wie oft
    const REIHE = [
      { f: "wand", ab: 0, g: 2, bis: 60 }, { f: "loch", ab: 0, g: 1.5 }, { f: "breit", ab: 0, g: 2 }, { f: "halde", ab: 0, g: 2 }, { f: "zwei", ab: 0, g: 2 }, { f: "eng", ab: 0, g: 2 },
      { f: "haenger", ab: 9, g: 1, bis: 60 }, { f: "pendel", ab: 9, g: 3 }, { f: "kette2", ab: 9, g: 3 }, { f: "langloch", ab: 10, g: 1.5 }, { f: "renner", ab: 10, g: 3 }, { f: "zange", ab: 11, g: 3 }, { f: "breitwand", ab: 12, g: 2.5 },
      { f: "kette3", ab: 13, g: 4 }, { f: "wandbreit", ab: 14, g: 2.5 }, { f: "drei", ab: 16, g: 2.5 }, { f: "pendelwand", ab: 17, g: 2.5 }, { f: "kettebreit", ab: 19, g: 2.5 }, { f: "schere", ab: 20, g: 3 }, { f: "kette4", ab: 22, g: 4 },
      { f: "lochwand", ab: 23, g: 2 }, { f: "rennerpaar", ab: 24, g: 3 }, { f: "haldewand", ab: 25, g: 2.5 }, { f: "breitkette", ab: 27, g: 2.5 }, { f: "engwand", ab: 28, g: 2.5 }, { f: "pendelpaar", ab: 29, g: 2.5 }, { f: "wandhalde", ab: 31, g: 2.5 },
      { f: "kettewandkette", ab: 32, g: 2.5 }, { f: "wandloch", ab: 33, g: 2 }, { f: "kurzlangkurz", ab: 38, g: 3 }, { f: "vier", ab: 44, g: 3 },
    ];
    // Was eine Welt gern hinstellt, der Reihe nach wie die Welten im Bild: Eis,
    // Dschungel, Meer, Salz, Neon, Morgen. Es kommt dort VORZUG mal so oft.
    const VORZUG = 3, VORLIEBE = [
      ["wand", "zwei", "drei"], ["haenger", "breit", "breitwand", "pendel"], ["loch", "langloch", "lochwand", "wandloch", "wandbreit"],
      ["eng", "renner", "engwand"], ["zwei", "drei", "vier", "engwand"], ["halde", "haldewand", "wandhalde", "kurzlangkurz"],
    ];
    const WAND = [1.2, 1.3, 1.22, 1.5, 1.2, 1.36], KETTE = 0.42;
    // Ein Lauf braucht vom Zufall nur seine Saat: Dieselbe Saat gibt dieselbe
    // Strecke, und dasselbe Drücken denselben Lauf.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    function neuerLauf(W) {
      const S = {
        W, tick: 0, x: 0, v: tempo(0), welt: 0, aus: false, grund: "", warum: "", punkte: 0, durch: 0, bonus: 0, knapp: 0, einzeln: 0,
        dinge: [], nr: 0, gr: 0, bau: 0, seit: 0, bis: K.ANLAUF, nrDing: 0, z: wuerfel(W.saat ^ 0x51ed270b), alt: "", gab: new Set(),
        riss: null, nrRiss: 0, an: false, will: -1, seitZu: -999, stockt: -999, wechsel: 0, ereignis: [],
      };
      nachlegen(S);
      return S;
    }
    function figurWahl(S) {
      if (S.nr < ANFANG.length) return ANFANG[S.nr];
      const neu = REIHE.find((r) => r.ab > 0 && S.nr >= r.ab && !S.gab.has(r.f)); if (neu) return neu.f;
      const mag = VORLIEBE[S.bau % K.WELTEN], g = (r) => (S.nr < r.ab || S.nr > (r.bis || 1e9) || r.f === S.alt ? 0 : mag.includes(r.f) ? r.g * VORZUG : r.g);
      let summe = 0; for (const r of REIHE) summe += g(r);
      let w = S.z() * summe; for (const r of REIHE) { const k = g(r); w -= k; if (k && w <= 0) return r.f; }
      return "wand";
    }
    // Weit genug vor dem Bild legt der Lauf die nächste Aufgabe hin.
    function nachlegen(S) {
      while (S.bis < S.x + 26) {
        const f = figurWahl(S), neu = !S.gab.has(f), v = tempo(S.bis), k = stufe(S.nr), z = S.z, l = []; S.gab.add(f); S.alt = f;
        let weit = neu && S.nr >= ANFANG.length ? 0.4 * v : 0, gruppe = weit;
        const F = {
          v, z, von: (a, b) => a + (b - a) * z(),
          setz(art, w, mehr = null) { l.push({ art, x: S.bis + weit, w, welt: S.bau, gr: S.gr, nr: S.nr, id: (S.nrDing += 1), ...mehr }); weit += w; },
          wand: (mehr) => F.setz("wand", WAND[S.bau % K.WELTEN], mehr), renner: () => F.setz("renner", 1.5, { q: 0.5 }), pendel: () => F.setz("pendel", 0.9, { a: 0.68, t: 0.95, p: z() < 0.5 ? 0 : Math.PI }), breit: () => F.setz("breit", F.von(0.62, 0.8) * v), halde: () => F.setz("halde", Math.min(6.4, F.von(1.05, 1.4) * v)),
          eng() { F.wand(); weit += 0.64; F.wand(); }, zurueck(d) { weit -= d; },
          // Nach einer Gruppe darf die nächste erst so spät kommen, dass eine
          // Hand es schafft: So weit reicht der Riss mindestens, so lange wächst
          // er zu, und dazu kommt Zeit für die Hand. Eine Kette ist schmal, der
          // Riss davor nicht: Hier zählt, wie weit ein Antippen reicht.
          frei(mehr = 1) { const b = weit - gruppe, kurz = K.VORN - 0.35 + 0.06 * wuchs(v), ende = Math.max(b + 0.2, kurz); return gruppe + ende + (schliesst(ende + 0.62, v) + 0.03 + zw(b + 0.2 > kurz ? K.FREI_LANG : K.FREI_KURZ, k) * mehr) * v + 0.35; },
          freiKette() { const e = K.VORN + wuchs(v) * K.TIPP; return gruppe + e + (schliesst(e + K.HINTEN, v) + zw(K.FREI_KETTE, k)) * v; },
          weiter(x) { weit = gruppe = x; S.gr += 1; }, dicht(mehr = 1) { F.weiter(F.frei(mehr)); },
          // Halten über mehrere Ketten hinweg geht auch, zählt aber weniger (werten).
          ketten(n) { for (let i = 0; i < n; i += 1) { if (i) F.weiter(F.freiKette()); F.setz("kette", KETTE); } },
        };
        FIGUREN[f](F); S.gr += 1; S.nr += 1; S.seit += 1; for (const h of l) { h.figur = f; S.dinge.push(h); }
        // Die Pause – nie kürzer, als der letzte Riss braucht, um zuzuwachsen.
        const ende = l[l.length - 1]; S.bis += Math.max(weit + v * zw(K.PAUSE, k), ende.art === "kette" ? F.freiKette() : F.frei()) + (neu ? 0.3 * v : 0);
        // Das letzte einer Welt steht still, damit man das Tor kommen sieht.
        if (S.seit >= K.AUFGABEN && !ende.q && !ende.a) { S.seit = 0; ende.tor = true; S.bau += 1; S.bis += 0.9 * v; }
      }
    }

    // -----------------------------------------------------------------------
    // Eingabe und Schritt
    // -----------------------------------------------------------------------
    function tu(S, art) {
      if (S.aus) return false;
      if (art === TU.SCHLUSS) { S.aus = true; S.grund = "zeit"; S.ereignis.push({ art: "aus", grund: "zeit" }); return true; }
      if (art === TU.AN) { if (S.an) return false; S.an = true; S.will = S.tick + K.MERKT; if (S.riss || S.wechsel) { S.stockt = S.tick; S.ereignis.push({ art: "stockt" }); } return true; }
      if (art === TU.AUS) { if (!S.an) return false; S.an = false; return true; }
      return false;
    }
    const zaehle = (S) => { S.punkte = S.durch + S.bonus; };
    const offen = (S) => Boolean(S.riss) && S.riss.zu < 0;
    function festmachen(S) { const r = S.riss; if (r && r.haelt) { r.haelt = false; S.ereignis.push({ art: "fest", r }); } }
    // Je knapper der Riss sitzt, desto mehr zählt er. Bei Ketten zählt, dass jede
    // ihren eigenen bekommt.
    function werten(S) {
      const r = S.riss, v = tempo(S.x), da = S.dinge.filter((h) => { if (h.durch || h.welt !== S.welt) return false; const l = ort(h, S.x); return l > r.s - 0.1 && l + h.w < Math.max(r.e, S.x) + 0.17; }); if (!da.length) return;
      let l = 1e9, q = -1e9; for (const h of da) { h.durch = true; const a = ort(h, S.x); l = Math.min(l, a); q = Math.max(q, a + h.w); }
      const rest = l - r.s + (r.e - q) - K.LUFT, kette = da.every((h) => h.art === "kette"), plus = kette ? (da.length > 1 ? 0 : 2) : rest < K.KNAPP[1] * v ? 2 : rest < K.KNAPP[0] * v ? 1 : 0;
      r.zaehlt = da[0].gr; S.durch += da.length; S.bonus += plus; if (kette) S.einzeln += plus; else if (plus === 2) S.knapp += 1; zaehle(S); S.ereignis.push({ art: "durch", dinge: da, p: da.length + plus, plus });
    }
    // Was vom Leib nicht im Riss steckt, kann anstossen.
    function stoss(S) {
      const r = S.riss, innen = offen(S), a = innen ? r.hinten : 1e9, e = innen ? r.e + 0.07 : -1e9, x = S.x;
      for (const h of S.dinge) {
        const l = ort(h, x); if (h.welt !== S.welt || l > x + 1 || l + h.w < x - 1) continue;
        if (h.art === "loch") { if (x > l + K.LOCHRAND && x < l + h.w - K.LOCHRAND && !(x > a && x < e)) return h; continue; }
        const p = Math.max(l + K.KANTE, x - K.LEIB), q = Math.min(l + h.w - K.KANTE, x + K.LEIB); if (q <= p) continue;
        if (q - Math.max(p, e) > K.GNADE || Math.min(q, a) - p > K.GNADE) return h;
      }
      return null;
    }
    // Woran es lag: Der Riss war zu kurz, er reichte bis ins nächste, der letzte
    // war noch nicht zu – oder es kam einfach zu spät.
    function warum(S, h) {
      const r = S.riss, l = ort(h, S.x); if (r && r.e > l - 0.05) return r.erst !== undefined && r.erst !== h.gr ? "weit" : "kurz";
      return (r && r.zu >= 0) || (S.stockt > S.seitZu - S_(0.6) && S.tick - S.seitZu < S_(0.12)) ? "zu" : "spaet";
    }

    function schritt(S) {
      if (S.aus) return;
      S.tick += 1; const v = tempo(S.x);
      if (S.wechsel) S.wechsel -= 1;
      if (!S.riss && !S.wechsel && (S.an ? S.will >= 0 : S.tick <= S.will)) {
        // Gleich vor ihr reisst es auf, und sie ist schon halb darin.
        const h = S.dinge.find((d) => d.welt === S.welt && !d.durch && ort(d, S.x) + d.w > S.x);
        S.nrRiss += 1; S.will = -1; S.riss = { s: S.x - K.HINTEN, e: S.x + K.VORN, hinten: S.x - K.HINTEN, haelt: true, t: 0, t0: S.tick, zu: -1, dauer: 0, nr: S.nrRiss, erst: h?.gr }; S.ereignis.push({ art: "riss", r: S.riss });
      }
      const r = S.riss;
      if (r && r.haelt) { r.t += 1; r.e += wuchs(v) * DT; if ((!S.an && r.t >= K.KURZ) || r.t >= K.LANG) festmachen(S); }
      S.v += ((offen(S) ? K.SOG * v : v) - S.v) * 14 * DT; S.x += S.v * DT;
      if (r && r.zu < 0) {
        r.hinten = Math.max(r.hinten, S.x - 0.8 - 0.28 * (r.e - r.s));
        const tor = S.dinge.find((h) => h.tor && h.welt === S.welt && h.x < S.x && h.x + h.w < S.x + (S.x >= r.e ? 0.17 : -0.11));
        if (tor) { werten(S); festmachen(S); S.riss = null; S.will = -1; S.seitZu = S.tick; S.welt += 1; S.wechsel = K.WECHSEL; S.ereignis.push({ art: "kipp", r, tor }); }
        else if (S.x >= r.e) { werten(S); festmachen(S); r.zu = 0; r.dauer = Math.max(1, S_(schliesst(r.e - r.s, v))); S.ereignis.push({ art: "zu", r }); }
      } else if (r) { r.zu += 1; if (r.zu >= r.dauer) { S.riss = null; S.seitZu = S.tick; S.ereignis.push({ art: "heil" }); } }
      const h = stoss(S); if (h) { S.aus = true; S.grund = h.art; S.warum = warum(S, h); S.ereignis.push({ art: "aus", grund: h.art, h }); return; }
      while (S.dinge.length && S.dinge[0].x + S.dinge[0].w < S.x - 9) S.dinge.shift();
      nachlegen(S);
    }

    // -----------------------------------------------------------------------
    // Der eingebaute Pilot: liest, was im Bild ist, und drückt mit einer Hand,
    // die nicht immer trifft
    // -----------------------------------------------------------------------
    // hand   Streuung beim Drücken und beim Loslassen (Sekunden)
    // sieht  Sekunden, bis er etwas Neues im Bild gelesen hat
    // irrt   wie oft er kurz und lang verwechselt oder ein Ding verpasst
    // eile   um so viel wächst die Streuung, wenn es Schlag auf Schlag geht
    const GUETE = {
      neuling: { hand: 0.07, sieht: 0.4, irrt: 0.05, eile: 0.8 },
      geuebt: { hand: 0.048, sieht: 0.3, irrt: 0.014, eile: 0.5 },
      koenner: { hand: 0.034, sieht: 0.24, irrt: 0.004, eile: 0.3 },
      perfekt: { hand: 0.022, sieht: 0.18, irrt: 0.0005, eile: 0.15 },
    };
    function pilotNeu(o = {}) {
      const G = typeof o === "string" ? { ...GUETE[o] } : { ...GUETE[o.guete || "geuebt"], ...o };
      return { G, z: wuerfel(((o.saat || 1) * 2654435761) >>> 0), gesehen: new Map(), gr: -1, plan: null, letzt: -999 };
    }
    // Die nächste Gruppe: von a bis b, und ab c steht schon die übernächste
    function rat(S) {
      const g = S.dinge.find((h) => h.welt === S.welt && !h.durch && ort(h, S.x) + h.w > S.x); if (!g) return null;
      const teil = S.dinge.filter((h) => h.gr === g.gr), n = S.dinge.find((h) => h.gr > g.gr && h.welt === g.welt), aus = (h) => (h.a || 0);
      return { gr: g.gr, h: g, a: Math.min(...teil.map((h) => ort(h, S.x) - (h.a ? h.a * 0.5 : 0))), b: Math.max(...teil.map((h) => h.x + h.w + aus(h))), c: n ? n.x : 1e9, tor: teil.some((h) => h.tor) };
    }
    function pilot(S, P) {
      const G = P.G, z = P.z, v = tempo(S.x), T = S.tick, raus = [], n = () => (z() + z() + z() + z() - 2) * 1.73;
      const R = S.wechsel ? null : rat(S);
      if (!R) { if (S.an) raus.push({ art: TU.AUS }); return raus; }
      for (const h of S.dinge) if (h.welt === S.welt && !P.gesehen.has(h.gr) && ort(h, S.x) < S.x + K.VORAUS) P.gesehen.set(h.gr, T + S_(G.sieht * (0.7 + 0.6 * z())));
      if (P.gr !== R.gr) {
        const eng = Math.max(0, 1 - (T - P.letzt) / S_(1.1)), hand = G.hand * (1 + G.eile * eng); P.gr = R.gr;
        P.plan = { hand, vor: 0.1 + v * (0.04 + Math.max(0, 1.3 * hand + n() * hand)), fehl: z() < G.irrt ? (z() < 0.7 ? -1 : 0.8) * 0.4 : 0, ziel: 0, tipp: 0, t: 0, auf: false, nr: S.nrRiss };
      }
      const p = P.plan; if (T < (P.gesehen.get(R.gr) ?? 1e9)) return raus;
      if (!S.an && !p.auf) {
        if (R.a - S.x - K.LEIB >= p.vor) return raus;
        // Reicht ein Antippen? Das sitzt genauer als jedes Halten. Beim Halten
        // streut die Hand umso mehr, je länger es dauert; wer unsicher ist, hält
        // lieber etwas zu lange – soweit Platz ist.
        const x = S.riss ? Math.max(S.x, S.riss.e + 0.3) : S.x, brauch = R.b + 0.2, w = wuchs(v), t = (brauch - x - K.VORN) / w, streut = p.hand * Math.min(1, 0.3 + 1.4 * Math.max(0, t));
        p.auf = true; P.letzt = T; p.tipp = S_(0.07 + Math.abs(n()) * p.hand * 0.3); p.ziel = t < 0.075 && !p.fehl ? 0 : brauch + Math.min(2.3 * streut * w, Math.max(0.06 * v, (R.c - R.b) * 0.3)) + n() * streut * w + p.fehl * v;
        raus.push({ art: TU.AN }); return raus;
      }
      if (S.an) { p.t += 1; if (S.riss && S.riss.zu < 0 && S.riss.nr > p.nr && S.riss.e >= p.ziel && p.t > p.tipp) { raus.push({ art: TU.AUS }); P.letzt = T; } }
      return raus;
    }
    return { K, TU, HZ, GUETE, FIGUREN, ANFANG, REIHE, neueWelt, neuerLauf, nachlegen, tu, schritt, pilot, pilotNeu, rat, ort, offen, tempo, stufe, wuchs, schliesst, linie, wuerfel };
  })();
  // KERN-ENDE

  const host = document.getElementById("ris-stage");
  if (document.body.dataset.page !== "riss" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("worldRift");
  const TAU = Math.PI * 2;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const weich = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
  const raus = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
  // Ein fester Zufall für die Kulissen: dieselbe Zahl gibt denselben Wert.
  const streu = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const ruhigFrage = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const ruhig = () => Boolean(ruhigFrage?.matches);
  const TOP_COUNT = 5, ENDE_MS = 2300;

  const cloudApi = window.LernappGameCloud;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.riss", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : { read: () => ({ runs: 0, scores: [] }), write: (data) => data, update(fn) { return fn(this.read()); }, onChange: () => () => {} };

  // ---------------------------------------------------------------------------
  // Die Welten
  // ---------------------------------------------------------------------------
  // licht   was durch den Riss aus dieser Welt herüberfällt
  // dunst   der Nebel, der hinter den Hindernissen am Boden liegt
  // figur   wie die Kurierin hier beleuchtet ist
  // boden   [Farbe des Bodenbilds (Faktor), wie viel es deckt, Wellen, Glanz]
  const WELT = [
    { id: "eis", licht: [0.42, 0.74, 1.0], dunst: [0.66, 0.80, 0.98, 0.70], figur: [0.80, 0.90, 1.08], boden: [0.9, 0.30, 0.012, 0.95], wetter: "schnee", staub: [0.88, 0.95, 1] },
    { id: "dschungel", licht: [1.0, 0.66, 0.24], dunst: [1.0, 0.82, 0.50, 0.70], figur: [1.12, 0.98, 0.80], boden: [0.9, 0.26, 0.05, 0.95], wetter: "pollen", staub: [1, 0.9, 0.62] },
    { id: "meer", licht: [0.20, 0.86, 0.84], dunst: [0.26, 0.80, 0.84, 0.66], figur: [0.66, 0.98, 1.06], boden: [0.85, 0.34, 0.03, 0.9], wetter: "blasen", staub: [0.6, 0.95, 0.95] },
    { id: "salz", licht: [1.0, 0.93, 0.76], dunst: [0.90, 0.96, 0.99, 0.50], figur: [1.12, 1.08, 1.0], boden: [0.95, 0.30, 0.008, 0.92], wetter: "sand", staub: [1, 0.97, 0.9] },
    { id: "neon", licht: [1.0, 0.26, 0.78], dunst: [0.74, 0.30, 0.82, 0.66], figur: [1.0, 0.80, 1.12], boden: [0.8, 0.18, 0.03, 0.95], wetter: "regen", staub: [0.95, 0.6, 1] },
    { id: "morgen", licht: [0.66, 1.0, 0.76], dunst: [0.99, 0.96, 0.87, 0.76], figur: [1.0, 1.03, 0.98], boden: [0.9, 0.26, 0.04, 0.95], wetter: "blueten", staub: [1, 0.86, 0.92] },
  ];
  // Ist die nächste Welt beim Wechsel noch nicht geladen, liegt hinter dem Riss
  // noch einmal die eben verlassene (state.statt): Leer ist er nie.
  const weltVon = (n) => WELT[state.statt.get(n) ?? ((n % WELT.length) + WELT.length) % WELT.length];

  // Wo jedes Teil in seinem Bogen liegt: [x, y, Breite, Höhe] in Bruchteilen
  // des Bogens, dann Breite und Höhe in Einheiten.
  const BOGEN = {"eis-dinge":{"schau":[0.00429,0.00467,0.505,0.54751,6.0,5.968,0.00207,0.00224,0.5131,0.55368],"wand":[0.51357,0.00467,0.15714,0.40109,1.16,2.715,0.51724,0.00224,0.16,0.40629],"pendel":[0.675,0.00467,0.15214,0.3053,1.12,2.064,0.67931,0.00224,0.15448,0.30902],"breit":[0.00429,0.55685,0.35286,0.29439,2.6,1.987,0.00207,0.55817,0.35862,0.29742],"haenger":[0.36143,0.55685,0.25786,0.27103,1.9,1.833,0.36276,0.55817,0.26207,0.27422],"strang":[0.62357,0.55685,0.02714,0.21262,0.2,1.438,0.6269,0.55817,0.02759,0.21511],"renner":[0.655,0.55685,0.23714,0.16745,1.75,1.132,0.65655,0.55817,0.24138,0.16947],"niedrig":[0.00429,0.85592,0.18286,0.13785,1.35,0.935,0.00207,0.85784,0.18621,0.13992],"loch":[0.19143,0.85592,0.285,0.12305,2.1,0.831,0.19034,0.85784,0.28966,0.12421]},"dschungel-dinge":{"schau":[0.00429,0.00464,0.505,0.60836,6.0,6.668,0.00207,0.00223,0.5131,0.61418],"breit":[0.51357,0.00464,0.36643,0.34365,2.7,2.336,0.51724,0.00223,0.37241,0.34683],"haenger":[0.00429,0.61765,0.23714,0.24071,1.75,1.64,0.00207,0.61864,0.24138,0.24359],"wand":[0.24571,0.61765,0.20357,0.23142,1.5,1.572,0.24552,0.61864,0.2069,0.23357],"pendel":[0.45357,0.61765,0.15214,0.21207,1.12,1.441,0.45448,0.61864,0.15448,0.21389],"renner":[0.61,0.61765,0.23714,0.15015,1.75,1.02,0.61103,0.61864,0.24138,0.1515],"strang":[0.16429,0.863,0.05429,0.12771,0.4,0.868,0.16276,0.86446,0.05517,0.12885],"loch":[0.22286,0.863,0.285,0.12384,2.1,0.841,0.22,0.86446,0.28966,0.12514],"niedrig":[0.51214,0.863,0.18286,0.10759,1.35,0.734,0.51172,0.86446,0.18621,0.10917]},"meer-dinge":{"schau":[0.00429,0.00464,0.52143,0.58204,6.2,6.388,0.00207,0.00223,0.53034,0.58856],"wand":[0.53,0.00464,0.16286,0.4048,1.2,2.753,0.53448,0.00223,0.16552,0.40884],"haenger":[0.69714,0.00464,0.17643,0.31192,1.3,2.119,0.70207,0.00223,0.17931,0.31489],"breit":[0.00429,0.59133,0.37286,0.26935,2.75,1.831,0.00207,0.59302,0.37931,0.27182],"renner":[0.38143,0.59133,0.23714,0.23684,1.75,1.61,0.38345,0.59302,0.24138,0.23914],"pendel":[0.62286,0.59133,0.15214,0.22214,1.12,1.508,0.6269,0.59302,0.15448,0.22391],"strang":[0.90571,0.59133,0.045,0.15557,0.33,1.055,0.90966,0.59302,0.04552,0.1567],"niedrig":[0.00429,0.86533,0.18286,0.12926,1.35,0.88,0.00207,0.86706,0.18621,0.13071],"loch":[0.19143,0.86533,0.285,0.113,2.1,0.767,0.19034,0.86706,0.28966,0.114]},"salz-dinge":{"schau":[0.00429,0.00429,0.53857,0.635,6.4,7.547,0.00207,0.00206,0.54724,0.64119],"wand":[0.54714,0.00429,0.23071,0.34714,1.7,2.56,0.55138,0.00206,0.23448,0.35093],"haenger":[0.78214,0.00429,0.14929,0.32,1.1,2.356,0.78793,0.00206,0.15172,0.32282],"pendel":[0.00429,0.64357,0.12857,0.24071,0.95,1.78,0.00207,0.64531,0.13103,0.244],"renner":[0.13714,0.64357,0.23071,0.22929,1.7,1.692,0.13517,0.64531,0.23448,0.23201],"breit":[0.37214,0.64357,0.39357,0.21929,2.9,1.616,0.37172,0.64531,0.4,0.22138],"strang":[0.93,0.64357,0.02571,0.11786,0.19,0.872,0.93448,0.64531,0.02621,0.1196],"loch":[0.00429,0.88857,0.285,0.10571,2.1,0.779,0.00207,0.89136,0.28966,0.10658],"niedrig":[0.29357,0.88857,0.20357,0.07786,1.5,0.572,0.29379,0.89136,0.2069,0.07848]},"neon-dinge":{"wand":[0.00429,0.00545,0.15571,0.45636,1.15,2.649,0.00207,0.00262,0.15862,0.46248],"breit":[0.16429,0.00545,0.37286,0.37364,2.75,2.168,0.16276,0.00262,0.37931,0.37827],"schau":[0.00429,0.46727,0.63143,0.29273,7.5,2.728,0.00207,0.46771,0.64138,0.29538],"pendel":[0.64,0.46727,0.13571,0.24455,1.0,1.416,0.64552,0.46771,0.13793,0.24695],"haenger":[0.00429,0.76545,0.23714,0.22909,1.75,1.327,0.00207,0.76571,0.24138,0.23168],"renner":[0.24571,0.76545,0.21,0.22636,1.55,1.314,0.24552,0.76571,0.21379,0.22949],"strang":[0.46,0.76545,0.035,0.15727,0.26,0.916,0.46138,0.76571,0.03586,0.16012],"loch":[0.49929,0.76545,0.285,0.13364,2.1,0.776,0.49931,0.76571,0.28966,0.13525],"niedrig":[0.78857,0.76545,0.18286,0.10273,1.35,0.596,0.79103,0.76571,0.18621,0.10428]},"morgen-dinge":{"schau":[0.00429,0.00408,0.45429,0.59783,5.4,7.469,0.00207,0.00195,0.46172,0.60306],"wand":[0.46286,0.00408,0.19714,0.32065,1.45,2.477,0.46586,0.00195,0.2,0.3227],"breit":[0.00429,0.60598,0.37286,0.24524,2.75,1.903,0.00207,0.60697,0.37931,0.2478],"haenger":[0.38143,0.60598,0.18286,0.22283,1.35,1.731,0.38345,0.60697,0.18621,0.22566],"pendel":[0.56857,0.60598,0.15214,0.19701,1.12,1.526,0.57172,0.60697,0.15448,0.19863],"renner":[0.725,0.60598,0.24429,0.17188,1.8,1.331,0.72828,0.60697,0.24828,0.17323],"loch":[0.17143,0.8553,0.285,0.10054,2.1,0.778,0.16966,0.85672,0.28966,0.10127],"niedrig":[0.46071,0.8553,0.18286,0.09171,1.35,0.714,0.46138,0.85672,0.18621,0.09313],"strang":[0.64786,0.8553,0.06786,0.06793,0.5,0.526,0.64966,0.85672,0.06897,0.06838]},"kurier":{"sturz":[0.006,0.00857,0.383,0.58286,1.664,1.773,0.003,0.00426,0.391,0.59078],"jubel":[0.395,0.00857,0.255,0.47143,1.11,1.438,0.397,0.00426,0.261,0.47943],"fall":[0.656,0.00857,0.303,0.46,1.318,1.399,0.661,0.00426,0.3095,0.46596],"schnitt":[0.006,0.6,0.345,0.39,1.502,1.189,0.003,0.59929,0.353,0.39645],"fahrt":[0.357,0.6,0.303,0.36857,1.317,1.12,0.359,0.59929,0.3095,0.37376],"tief":[0.666,0.6,0.301,0.28286,1.308,0.861,0.6715,0.59929,0.3075,0.28723]},"eis-ebene":{"m1":[0.00586,0.01027,0.11914,0.97774,0.641,3.0,0.00293,0.00495,0.125,0.99009],"m3":[0.13086,0.01027,0.16992,0.87842,0.915,2.7,0.13086,0.00495,0.17871,0.89182],"m4":[0.30664,0.01027,0.12012,0.78425,0.645,2.4,0.3125,0.00495,0.12598,0.79273],"m2":[0.43262,0.01027,0.17969,0.68493,0.967,2.1,0.44141,0.00495,0.18896,0.69447],"nah":[0.61816,0.01027,0.24023,0.21404,3.6,1.836,0.6333,0.00495,0.25293,0.218]},"dschungel-ebene":{"m1":[0.00586,0.00644,0.24805,0.6309,1.338,3.1,0.00293,0.0031,0.26123,0.63965],"m2":[0.25977,0.00644,0.28613,0.53004,1.542,2.6,0.26709,0.0031,0.30127,0.53691],"m3":[0.55176,0.00644,0.22754,0.50966,1.227,2.5,0.57129,0.0031,0.23975,0.51678],"m4":[0.00586,0.64378,0.26367,0.34657,1.421,1.7,0.00293,0.64584,0.27734,0.35106],"nah":[0.27539,0.64378,0.21387,0.14378,3.2,1.952,0.2832,0.64584,0.2251,0.14507]},"meer-ebene":{"m1":[0.00586,0.00617,0.22559,0.607,1.214,3.1,0.00293,0.00297,0.2373,0.61436],"m2":[0.2373,0.00617,0.23242,0.50823,1.252,2.6,0.24316,0.00297,0.24463,0.51535],"m4":[0.47559,0.00617,0.19434,0.39198,1.045,2.0,0.49072,0.00297,0.2041,0.39604],"m3":[0.00586,0.61934,0.34375,0.3714,1.851,1.9,0.00293,0.6203,0.36182,0.37673],"nah":[0.35547,0.61934,0.24023,0.11523,3.6,1.638,0.36768,0.6203,0.25293,0.11683]},"salz-ebene":{"m3":[0.00586,0.00898,0.33398,0.79641,1.799,2.8,0.00293,0.00434,0.35156,0.80983],"m1":[0.3457,0.00898,0.20312,0.73952,1.094,2.6,0.35742,0.00434,0.21387,0.75271],"m2":[0.55469,0.00898,0.34961,0.62575,1.884,2.2,0.57422,0.00434,0.36768,0.63557],"nah":[0.00586,0.81437,0.24023,0.17365,3.6,1.704,0.00293,0.81851,0.25293,0.17715]},"neon-ebene":{"m3":[0.00586,0.00824,0.12109,0.83516,0.653,3.2,0.00293,0.00399,0.12744,0.84983],"m1":[0.13281,0.00824,0.25488,0.80907,1.373,3.1,0.1333,0.00399,0.26807,0.82326],"m2":[0.39355,0.00824,0.23047,0.73077,1.243,2.8,0.4043,0.00399,0.24268,0.74352],"m4":[0.62988,0.00824,0.20898,0.57555,1.125,2.2,0.6499,0.00399,0.21973,0.58472],"nah":[0.00586,0.85165,0.22754,0.13599,3.4,1.445,0.00293,0.85781,0.23926,0.13821]},"morgen-ebene":{"m1":[0.00586,0.0063,0.29492,0.55882,1.591,2.8,0.00293,0.00303,0.31055,0.56601],"m2":[0.30664,0.0063,0.26172,0.53782,1.413,2.7,0.31641,0.00303,0.27588,0.54628],"m3":[0.57422,0.0063,0.17773,0.5,0.956,2.5,0.59521,0.00303,0.18652,0.50531],"m4":[0.00586,0.57143,0.24121,0.41912,1.3,2.1,0.00293,0.57208,0.25391,0.42489],"nah":[0.25293,0.57143,0.22754,0.15441,3.4,2.148,0.25977,0.57208,0.23926,0.1568]}};

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = { phase: "lade", S: null, demo: null, punkte: 0, zeit: 0, rest: 0, halt: 0, endet: 0, stumm: false, autopilot: null, autopilotArt: null, zugNr: 0, zugVor: [], kick: 0, kickX: 0, kickY: 0, blitz: 0, flip: null, pose: 0, poseSeit: -9, poseVor: 0, scherben: null, statt: new Map(), vorn: 0, schau: new Map(), weltAb: new Map(), bauAb: null };
  let shell = null, feld = null, canvas = null, promptEl = null, ladeEl = null, gegner = null, aufnahme = null, zuschauer = null, druckEl = null;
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
  const ORT = "bilder/riss/", STAND = "?v=1"; // STAND erhöhen, wenn eine Datei unter gleichem Namen neu ist
  const B = { gl: null, tex: new Map(), laedt: new Map(), gross: false, fern: false, weg: false, max: 4096 };
  // Die Dateien selbst bleiben alle da (zusammen gut fünf Megabyte): Eine Welt
  // folgt auf die andere, ohne auf das Netz zu warten.
  const DATEI = new Map();
  function datei(name) {
    if (!DATEI.has(name)) DATEI.set(name, fetch(`${ORT}${name}.webp${STAND}`).then((a) => { if (!a.ok) throw new Error(`${name}: ${a.status}`); return a.blob(); }).catch((f) => { DATEI.delete(name); throw f; }));
    return DATEI.get(name);
  }
  function holeBild(name, mal = 0) {
    return datei(name).then((b) => createImageBitmap(b, { premultiplyAlpha: "premultiply" }))
      // Bei schlechtem Netz noch dreimal, mit längeren Pausen
      .catch((f) => { if (mal >= 3) throw f; return new Promise((ja) => window.setTimeout(ja, 500 * (mal + 1) ** 2)).then(() => holeBild(name, mal + 1)); });
  }
  // Während der Fahrt kommt höchstens alle zwei, drei Bilder eines auf die
  // Grafikkarte: Eine ganze Welt auf einmal würde ruckeln.
  let reihe = Promise.resolve();
  const dran = () => { if (state.phase !== "spiel") return null; reihe = reihe.then(() => new Promise((ja) => window.setTimeout(ja, 45))); return reihe; };
  // Für grosse Schirme gibt es jedes Bild doppelt so fein (-g).
  function lade(name, o = {}) {
    if (B.laedt.has(name)) return B.laedt.get(name);
    let fein = B.gross && !o.klein;
    const v = holeBild(fein ? `${name}-g` : name).catch(() => { if (!fein) return null; fein = false; return holeBild(name); }).then(async (b) => { await dran(); if (b && B.gl && !B.weg) { B.tex.set(name, { ...textur(b, o), fein }); b.close?.(); } else if (!b) B.laedt.delete(name); return Boolean(b); }).catch(() => { B.laedt.delete(name); return false; });
    B.laedt.set(name, v); return v;
  }
  const weltBilder = (n) => { const w = weltVon(n).id; return [`${w}-hinten`, `${w}-hintenb`, `${w}-ebene`, `${w}-dinge`, `${w}-boden`]; };
  // Die fernen Bilder sind breit: Die feine Fassung holt nur, wer so viele
  // Bildpunkte auch zeigt.
  const wieLaden = (x) => (x.endsWith("-boden") ? { kachel: true, klein: true } : /-hintenb?$/.test(x) ? { klein: !B.fern } : {});
  const ladeWelt = (n) => Promise.all(weltBilder(n).map((x) => lade(x, wieLaden(x))));
  const weltDa = (n) => weltBilder(n).every((x) => (B.zwei ? x.endsWith("-boden") || Z2.bild.has(x) : B.tex.has(x)));
  // Im Speicher bleiben nur die Welten, die bald drankommen: diese, die hinter
  // dem Riss und die nächste.
  function raeumen(n) { if (!B.gl || B.weg) return; const soll = new Set([n, n + 1, n + 2].flatMap(weltBilder)); for (const [k, t] of B.tex) if (/-(hintenb?|ebene|dinge|boden)$/.test(k) && !soll.has(k)) { B.gl.deleteTexture(t.t); B.tex.delete(k); B.laedt.delete(k); } }

  // ---------------------------------------------------------------------------
  // WebGL2
  // ---------------------------------------------------------------------------
  const TIEF = 1.0;              // so weit unter den Boden reicht die Fläche einer Welt (Löcher, Schatten)
  const VS_BILD = `#version 300 es
layout(location=0) in vec4 a;layout(location=1) in vec4 f;uniform vec4 T;out vec2 t;out vec4 c;void main(){t=a.zw;c=f;gl_Position=vec4(a.xy*T.xy+T.zw,0.,1.);}`;
  const FS_BILD = `#version 300 es
precision mediump float;in vec2 t;in vec4 c;uniform sampler2D b;out vec4 o;void main(){o=texture(b,t)*c;}`;
  const VS_VOLL = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}`;
  /*
   * Der letzte Durchgang. p steht in Einheiten: x ab der Kamera, y ab dem
   * Boden. m ist der Abstand zur Risskante (innen positiv), n ihre Richtung.
   * welt() holt die Farbe einer Welt – über dem Boden aus ihrer Fläche,
   * darunter ihr eigenes Spiegelbild.
   */
  const FS_GANZ = `#version 300 es
precision highp float;precision highp sampler2D;
uniform sampler2D uA,uB,bA,bB,uN;
uniform vec4 uG;       // Breite, Höhe, linker Rand, oberer Rand in Einheiten
uniform vec2 uF;       // Fläche: Höhe über dem Boden, Tiefe
uniform vec2 uP;       // Bildpunkte
uniform float uZ,uCam;
uniform vec4 uL,uM;    // Riss: von, bis, offen, Wuchs; Mitte, nach oben, nach unten, Saat
uniform vec4 uR,uS;    // Haarriss an seiner Spitze: Enden; offen, Saat, Bauch
uniform vec3 uLA,uLB,uDA,uDB;uniform vec4 uMA,uMB;uniform vec4 uBl;
out vec4 o;
vec4 ra(vec2 p){return textureLod(uN,p,0.);}
float gM=-9.;vec2 gN=vec2(0.);float gU=0.,gB=1.,gW=-9.;
float zacken(float u,float r){return (ra(vec2(u*.10,r)).g-.5)*.42+(ra(vec2(u*.33,r+.21)).g-.5)*.27+(ra(vec2(u*1.3,r+.6)).g-.5)*.08;}
// Der Riss: ein längliches Loch. Oben und unten hängen seine Zacken an der
// Strecke – so reisst er wirklich weiter und wandert nicht. An den Enden sind
// sie klein: Dort zählt jede Handbreit.
void loch(vec2 p){
  if(uL.z<=0.||uL.y-uL.x<.02)return;
  float b=(uL.y-uL.x)*.5,ob=uM.y*uL.z,un=uM.z*uL.z,hh=(ob+un)*.5;vec2 z=p-vec2((uL.x+uL.y)*.5,uM.x+(ob-un)*.5);
  float r=min(min(b,hh)*.96,1.45);vec2 q=abs(z)-vec2(b,hh)+r,k=max(q,0.);float l=length(k),s=r-l-min(max(q.x,q.y),0.);
  vec2 n=(l>1e-4?k/l:(q.x>q.y?vec2(1.,0.):vec2(0.,1.)))*vec2(z.x<0.?-1.:1.,z.y<0.?-1.:1.);
  float za=mix(zacken(p.y*1.7+uM.w*31.,z.x<0.?.13:.57)*.42,zacken(p.x+uCam,z.y<0.?0.:.43),smoothstep(.35,.85,abs(n.y)))*min(1.,min(b,hh)*1.2);
  gB=max(min(b,hh),.05);gW=s+uL.w;s+=za*(1.+.5*min(uL.w,3.))+uL.w*(1.+.26*(ra(vec2(p.x*.09+uM.w,p.y*.09)).r-.5));
  gM=s;gN=n;gU=p.x+uCam+p.y*1.3;
}
void haar(vec2 p){
  if(uS.x<=0.)return;vec2 ab=uR.zw-uR.xy;float L=max(length(ab),.001);vec2 e=ab/L,n=vec2(-e.y,e.x),q=p-uR.xy;float t=dot(q,e)/L,d=dot(q,n)+zacken(p.x*2.+uCam*2.,.3)*.55*smoothstep(0.,.3,t);
  if(t<0.||t>1.||abs(d)>1.)return;float s=uS.z*uS.x*(1.-t)-abs(d);if(s>gM){gM=s;gN=n*sign(d);gU=t*L;gB=.05;gW=s;}
}
vec2 fl(vec2 p){return vec2((p.x-uG.z)/uG.x,(p.y+uF.y)/(uF.x+uF.y));}
vec2 gx,gy,bk;
vec3 welt(float w,vec2 p,float d){
  if(p.y>=0.)return(w<.5?textureLod(uA,fl(p),0.):textureLod(uB,fl(p),0.)).rgb;
  vec4 M=w<.5?uMA:uMB;d=-p.y;
  vec3 b=(w<.5?textureGrad(bA,bk,gx,gy):textureGrad(bB,bk,gx,gy)).rgb;
  float w1=ra(vec2(p.x*.045+uCam*.045,d*.16-uZ*.03)).r-.5,w2=ra(vec2(p.x*.02+uCam*.02+uZ*.013,d*.45+uZ*.05)).b-.5;
  vec2 ve=vec2(w1*1.6+w2,w2*.9)*M.z*(1.+d*.9)+(b.rg-b.gb)*M.z*.6;
  vec2 q=vec2(p.x+ve.x,d+ve.y*2.);q.y=clamp(q.y,.004,uF.x-.02);q.x=clamp(q.x,uG.z+.01,uG.z+uG.x-.01);
  vec3 s=(w<.5?textureLod(uA,fl(q),0.):textureLod(uB,fl(q),0.)).rgb;
  float nah=smoothstep(0.,6.5,d);
  vec3 grund=b*M.x*(w<.5?uDA:uDB);
  // Das Spiegelbild bleibt hinter dem Bild zurück: nah am Boden klar, weiter weg ruhiger.
  s=mix(s,vec3(dot(s,vec3(.3,.5,.2))),.10+.22*nah);s*=mix(vec3(.80),vec3(.52)+.14*(w<.5?uDA:uDB),nah);
  float deck=M.y*(.35+.9*nah);float hell=dot(b,vec3(.33));
  vec3 c=mix(s,grund,deck*(.55+.45*hell));c+=grund*hell*hell*.18*(1.-nah);
  c*=1.-.28*exp(-d*7.);
  if(d<uF.y){vec4 ue=w<.5?textureLod(uA,fl(p),0.):textureLod(uB,fl(p),0.);c=c*(1.-ue.a)+ue.rgb;}
  return c;
}
void main(){
  vec2 p=vec2(gl_FragCoord.x/uP.x*uG.x+uG.z,uG.w-(1.-gl_FragCoord.y/uP.y)*uG.y);
  float d0=max(-p.y,0.),k=1./(1.+d0*.42);bk=vec2((p.x-(uG.z+uG.x*.5))*k+uCam,(1.-k)*7.)*.30;gx=dFdx(bk);gy=dFdy(bk);
  loch(p);haar(p);
  float m=gM,aus=max(-m,0.),inn=max(m,0.);vec3 c;
  if(m<0.){
    c=welt(0.,p-gN*exp(-aus*7.)*.055*step(-3.,m),d0);
    if(m>-3.){
      // Papier: Der Rand dieser Welt ist aufgeworfen, hell und faserig.
      float fa=ra(vec2(gU*.9,.77)).g,br=.035+.075*fa;
      float pa=smoothstep(br+.012,br-.012,aus);
      vec3 papier=mix(c*1.25+.12,vec3(1.,.97,.92),.45+.35*fa)*(.80+.35*clamp(-gN.y*.6+gN.x*.3+.3,0.,1.));
      c=mix(c,papier,pa*.82);c*=1.-.30*smoothstep(br+.10,br,aus)*(1.-pa);
      float st=.55+.75*ra(vec2(gU*.35,uZ*.05+.1)).r;
      c+=uLB*(exp(-aus*2.4)*.30*st+exp(-aus*11.)*.55);
    }
  }else{
    float t=exp(-inn*5.);
    c=welt(1.,p+gN*.05*t,d0);
    // Der aufgerissene Rand wirft einen Schatten in die andere Welt.
    float s=smoothstep(-.02,min(.22+.40*max(gN.y,0.),gB*.9+.02),min(inn*2.2,mix(inn,max(gW,0.),.85)));
    c*=mix(.45,1.,s);c+=uLA*exp(-inn*16.)*.10;
    c*=1.+.10*exp(-abs(inn-.5)*3.);
  }
  c+=vec3(1.,.93,.80)*exp(-abs(m)*46.)*1.25+uLB*exp(-abs(m)*13.)*.42;
  vec2 v=gl_FragCoord.xy/uP-.5;c*=1.-dot(v,v)*.34;
  c=mix(c,uBl.rgb,uBl.a);
  o=vec4(c,1.);
}`;
  function programm(vs, fs) {
    const gl = B.gl, p = gl.createProgram();
    for (const [art, q] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(art); gl.shaderSource(s, q); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); gl.deleteShader(s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i += 1) { const a = gl.getActiveUniform(p, i); u[a.name.replace("[0]", "")] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function textur(quelle, { kachel = false, w = 0, h = 0, daten = null, scharf = false } = {}) {
    const gl = B.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !daten); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (daten) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, daten); else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, quelle); w = quelle.width; h = quelle.height; }
    const rand = kachel ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, rand); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, kachel ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, scharf ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR); if (!scharf) gl.generateMipmap(gl.TEXTURE_2D);
    return { t, w, h };
  }
  function flaeche(w, h) {
    const gl = B.gl, t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, f, w, h };
  }
  // Rauschen: weich (r), gezackt wie gerissenes Papier (g), grob (b)
  function rauschen() {
    const N = 256, d = new Uint8Array(N * N * 4), z = kern.wuerfel(77);
    const weiches = (n) => { const g = Array.from({ length: n * n }, z); return (x, y) => { const u = x / N * n, v = y / N * n, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, f = a * a * (3 - 2 * a), h = b * b * (3 - 2 * b), q = (p, r) => g[(p % n) + (r % n) * n]; return lerp(lerp(q(i, j), q(i + 1, j), f), lerp(q(i, j + 1), q(i + 1, j + 1), f), h); }; };
    const a = weiches(16), a2 = weiches(48), c = weiches(8), c2 = weiches(24);
    for (let y = 0; y < N; y += 1) {
      // Zacken: gerade Stücke zwischen zufälligen Knicken, mal steil, mal flach
      const kn = []; let x = 0; while (x < N) { kn.push([x, z()]); x += 3 + Math.floor(z() * 13); } kn.push([N, kn[0][1]]); let i = 0;
      for (x = 0; x < N; x += 1) { while (kn[i + 1][0] <= x) i += 1; const k = (x - kn[i][0]) / (kn[i + 1][0] - kn[i][0]), o = (x + y * N) * 4; d[o] = 255 * (0.68 * a(x, y) + 0.32 * a2(x, y)); d[o + 1] = 255 * lerp(kn[i][1], kn[i + 1][1], k); d[o + 2] = 255 * (0.65 * c(x, y) + 0.35 * c2(x, y)); d[o + 3] = 255; }
    }
    return textur(null, { daten: d, w: N, h: N, kachel: true, scharf: true });
  }
  // Der kleine Bogen: Punkt, Ring, Strich, Blütenblatt, Verlauf, Weiss, Schatten, Funke
  const KL = { punkt: 0, ring: 1, strich: 2, blatt: 3, verlauf: 4, voll: 5, stern: 6, strahl: 7 };
  function kleinBogen() {
    const c = document.createElement("canvas"); c.width = 512; c.height = 64; const q = c.getContext("2d");
    const rg = (x, r, ...f) => { const g = q.createRadialGradient(x, 32, 0, x, 32, r); f.forEach((k, i) => g.addColorStop(i / (f.length - 1), k)); q.fillStyle = g; q.fillRect(x - 32, 0, 64, 64); };
    rg(32, 30, "rgba(255,255,255,1)", "rgba(255,255,255,.45)", "rgba(255,255,255,.12)", "rgba(255,255,255,0)");
    q.strokeStyle = "rgba(255,255,255,.75)"; q.lineWidth = 3; q.beginPath(); q.arc(96, 32, 24, 0, TAU); q.stroke(); q.fillStyle = "rgba(255,255,255,.10)"; q.fill(); q.fillStyle = "#fff"; q.beginPath(); q.arc(88, 23, 4.5, 0, TAU); q.fill();
    let g = q.createLinearGradient(130, 0, 190, 0); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.7, "rgba(255,255,255,.9)"); g.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = g; q.beginPath(); q.ellipse(160, 32, 29, 5, 0, 0, TAU); q.fill();
    q.fillStyle = "#fff"; q.beginPath(); q.moveTo(224, 8); q.quadraticCurveTo(250, 26, 226, 56); q.quadraticCurveTo(200, 30, 224, 8); q.fill();
    g = q.createLinearGradient(0, 2, 0, 62); for (let i = 0; i <= 8; i += 1) g.addColorStop(i / 8, `rgba(255,255,255,${weich(i / 8)})`); q.fillStyle = g; q.fillRect(258, 0, 60, 64);
    q.fillStyle = "#fff"; q.fillRect(320, 0, 64, 64);
    rg(416, 30, "rgba(255,255,255,1)", "rgba(255,255,255,.2)", "rgba(255,255,255,.04)", "rgba(255,255,255,0)"); q.fillStyle = "#fff"; q.beginPath(); q.moveTo(416, 2); q.lineTo(419, 32); q.lineTo(416, 62); q.lineTo(413, 32); q.fill(); q.beginPath(); q.moveTo(386, 32); q.lineTo(416, 29); q.lineTo(446, 32); q.lineTo(416, 35); q.fill();
    g = q.createLinearGradient(0, 2, 0, 62); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(255,255,255,1)"); q.fillStyle = g; q.beginPath(); q.moveTo(478, 2); q.lineTo(482, 2); q.lineTo(500, 62); q.lineTo(460, 62); q.fill();
    const t = textur(c); return t;
  }

  // Ein Stapel Vierecke: x, y in Einheiten, dazu Bildstelle und Farbe
  // (vormultipliziert). Deckkraft 0 bei Farbe > 0 heisst: leuchtet dazu.
  const MAXQ = 1400, puffer = new Float32Array(MAXQ * 32); let zahlQ = 0, jetztT = null;
  const T4 = [1, 1, 0, 0];
  function leeren() {
    if (!zahlQ) return; const gl = B.gl; gl.bindTexture(gl.TEXTURE_2D, jetztT); gl.bindBuffer(gl.ARRAY_BUFFER, B.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, puffer, 0, zahlQ * 32); gl.drawElements(gl.TRIANGLES, zahlQ * 6, gl.UNSIGNED_SHORT, 0); zahlQ = 0;
  }
  const nimmT = (t) => { if (t !== jetztT) { leeren(); jetztT = t; } };
  function viereck(x0, y0, x1, y1, x2, y2, x3, y3, u0, v0, u1, v1, r, g, b, a, a2 = null) {
    if (zahlQ >= MAXQ) leeren(); let i = zahlQ * 32; const p = puffer;
    const ecke = (x, y, u, v, k) => { p[i] = x; p[i + 1] = y; p[i + 2] = u; p[i + 3] = v; p[i + 4] = r * k; p[i + 5] = g * k; p[i + 6] = b * k; p[i + 7] = a * k; i += 8; };
    const k2 = a2 === null ? 1 : a2; ecke(x0, y0, u0, v0, 1); ecke(x1, y1, u1, v0, 1); ecke(x2, y2, u1, v1, k2); ecke(x3, y3, u0, v1, k2); zahlQ += 1;
  }
  // Bild mit Mitte (x, y), halber Breite und Höhe, Drehung; farbe [r, g, b], a Deckkraft, l Anteil «leuchtet dazu»
  const WEISS = [1, 1, 1];
  function setz(x, y, hb, hh, w, uv, farbe = WEISS, a = 1, l = 0) {
    const c = w ? Math.cos(w) : 1, s = w ? Math.sin(w) : 0, ax = hb * c, ay = hb * s, bx = -hh * s, by = hh * c;
    viereck(x - ax + bx, y - ay + by, x + ax + bx, y + ay + by, x + ax - bx, y + ay - by, x - ax - bx, y - ay - by, uv[0], uv[1], uv[2], uv[3], farbe[0] * a, farbe[1] * a, farbe[2] * a, a * (1 - l));
  }
  const klUV = Object.values(KL).map((i) => [(i * 64 + 1) / 512, 0.02, (i * 64 + 63) / 512, 0.98]);
  function klein(i, x, y, hb, hh, w, farbe, a, l = 0) { nimmT(B.klein.t); setz(x, y, hb, hh, w, klUV[i], farbe, a, l); }
  const teilUV = new Map();
  function teilVon(bogen, name) {
    const b = BOGEN[bogen]?.[name], T = B.tex.get(bogen); if (!b || !T) return null; const k = `${bogen}|${name}|${T.fein}`; let t = teilUV.get(k);
    if (!t) { const i = T.fein ? 6 : 0; t = { uv: [b[i], b[i + 1], b[i] + b[i + 2], b[i + 1] + b[i + 3]], uvS: [b[i] + b[i + 2], b[i + 1], b[i], b[i + 1] + b[i + 3]], b: b[4], h: b[5] }; teilUV.set(k, t); }
    return t;
  }
  // Ein Teil aus einem Bogen, unten in der Mitte verankert
  function teil(bogen, name, x, y, f = 1, o = null) {
    const t = teilVon(bogen, name); if (!t) return null; nimmT(B.tex.get(bogen).t);
    const b = t.b * f * (o?.sx || 1), h = t.h * f * (o?.sy || 1), w = o?.w || 0, my = o?.mitte ? 0 : h / 2;
    setz(x - Math.sin(w) * my, y + Math.cos(w) * my, b / 2, h / 2, w, o?.kehrt ? t.uvS : t.uv, o?.farbe || WEISS, o?.a ?? 1, o?.l || 0); return t;
  }

  // ---------------------------------------------------------------------------
  // Der Ausschnitt: Einheiten und Bildpunkte
  // ---------------------------------------------------------------------------
  // Rechts der Kurierin sind immer genau K.VORAUS Einheiten zu sehen, auf
  // jedem Bildschirm; links, oben und unten so viel, wie Platz hat.
  const L = { W: 0, H: 0, s: 50, kx: 60, boden: 300, breit: 8, hoch: 10, links: 1.1, oben: 6, unten: 4, fo: 6, hochkant: true, dpr: 1, frei: 0 };
  const guete = { stufe: 1, mittel: 1 / 60, zaeh: 0, gut: 0 };
  let ziele = null;
  function messen(zwingen = false) {
    if (!canvas || !feld) return;
    const W = Math.max(200, feld.clientWidth), H = Math.max(200, feld.clientHeight), roh = shellApi.geraetDpr?.() || window.devicePixelRatio || 1;
    // Höchstens gut vier Millionen Punkte (ein 4K-Schirm hat acht: dort zählt die Grösse)
    const flaecheN = W * H, handy = Math.min(W, H) < 620, dpr = Math.round(Math.max(0.5, Math.min(roh, 2.5, Math.sqrt((handy ? 2.6e6 : 8.3e6) / flaecheN)) * guete.stufe) * 100) / 100;
    const frei = Math.min(H * 0.25, shell?.frei?.(canvas) || 0);
    if (!zwingen && W === L.W && H === L.H && dpr === L.dpr && frei === L.frei) return;
    const s = Math.min(W / 8.9, H / 4.7), hochkant = H > W * 1.05;
    Object.assign(L, { W, H, dpr, frei, s, hochkant, kx: W - K.VORAUS * s, boden: H * (hochkant ? 0.60 : 0.685) });
    L.breit = W / s; L.hoch = H / s; L.links = L.kx / s; L.oben = L.boden / s; L.unten = L.hoch - L.oben; L.fo = Math.max(L.oben, L.unten) + 0.35;
    const pw = Math.round(W * dpr), ph = Math.round(H * dpr); if (canvas.width !== pw) canvas.width = pw; if (canvas.height !== ph) canvas.height = ph;
    if (B.gl && !B.weg) zieleBauen(pw, Math.round((L.fo + TIEF) * s * dpr));
    satzStellen();
  }
  function zieleBauen(w, h) {
    const gl = B.gl; h = Math.min(h, B.max); if (ziele && ziele[0].w === w && ziele[0].h === h) return;
    if (ziele) for (const z of ziele) { gl.deleteTexture(z.t); gl.deleteFramebuffer(z.f); } ziele = [flaeche(w, h), flaeche(w, h)];
  }
  function satzStellen() {
    if (!promptEl) return; promptEl.style.top = `${Math.round(L.hochkant ? Math.max(L.frei + 10, L.boden - L.s * 7.6) : L.frei + 8)}px`;
    if (druckEl) druckEl.style.top = `${promptEl.offsetTop + promptEl.offsetHeight + 8}px`;
  }

  // ---------------------------------------------------------------------------
  // Eine Welt malen (in ihre Fläche): Einheiten ab der Kamera, y nach oben
  // ---------------------------------------------------------------------------
  // Im Riss reisst es die Kurierin mit: Sie eilt der Kamera ein Stück voraus
  // (state.vorn).
  const fahrtX = () => { const S = lauf(); return S ? S.x + (state.endet ? 0 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1) * S.v / HZ) : 0; };
  const kameraX = () => fahrtX() - state.vorn;
  // Ein Stück Seil von (x0, y0) nach (x1, y1)
  function seil(x0, y0, x1, y1, d, f, a = 1) { nimmT(B.klein.t); const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * d, ny = (x1 - x0) / l * d, u = klUV[KL.voll]; viereck(x0 - nx, y0 - ny, x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, u[0], u[1], u[2], u[3], f[0] * a, f[1] * a, f[2] * a, a); }
  // Ein gemalter Strang (Kette, Liane, Tau, Kabel) von unten nach oben; er wiederholt
  // sich und taucht weit oben in den Dunst der Welt.
  function strang(W, x0, y0, x1, y1, f = 1) {
    const bg = `${W.id}-dinge`, q = teilVon(bg, "strang"); if (!q) return; nimmT(B.tex.get(bg).t);
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, ex = (x1 - x0) / l, ey = (y1 - y0) / l, b = q.b * f / 2, stueck = q.h * f / 1.16, [u0, vo, u1, vu] = q.uv, dv = (vu - vo) / 1.16, v1 = vu - dv * 0.08;
    for (let d = 0; d < l; d += stueck) {
      const e = Math.min(l, d + stueck), a = (e - d) / stueck, ax = x0 + ex * d, ay = y0 + ey * d, bx = x0 + ex * e, by = y0 + ey * e, c = 1 - 0.32 * clamp((ay - 1.6) / 3.4, 0, 1);
      viereck(bx - ey * b, by + ex * b, bx + ey * b, by - ex * b, ax + ey * b, ay - ex * b, ax - ey * b, ay + ex * b, u0, v1 - dv * a, u1, v1, c, c, c, 1);
    }
  }
  // Wo der Strang am hängenden Ding ansetzt (Anteil der Breite) und wie dick er ist
  const ANSATZ = { eis: [[-0.34, 0.34], 1], dschungel: [[-0.3, 0.22], 1], meer: [[0.22], 1], salz: [[-0.13, 0.15], 0.5], neon: [[-0.3, 0.36], 0.8], morgen: [[-0.45, 0.45], 0.8] };
  // Wie viel breiter als das Hindernis sein Bild ist: Manches hängt in dünnen Ketten.
  const HAENGT = { eis: 1.35, dschungel: 1.75, meer: 1.2, salz: 1.12, neon: 1.25, morgen: 1.6 };
  function schattenUnter(x, b, a = 0.5) { klein(KL.punkt, x, -0.05, b * 0.78, 0.17, 0, SCHWARZ, a); }
  const SCHWARZ = [0, 0, 0];
  // Wie breit ein hängendes Ding gemalt ist, richtet sich nach seinem Bild.
  // Eines aus dem Bogen, so breit wie es rechnet (unten in der Mitte verankert)
  function breitWie(bg, name, x, b, o = {}) { const t = teilVon(bg, name); if (t) teil(bg, name, x, o.y ?? -0.09, b / t.b, o); }
  function maleDing(W, h, cam) {
    const bg = `${W.id}-dinge`, r = streu(h.id * 3.1), px = kern.ort(h, fahrtX()) - cam, mx = px + h.w / 2;
    if (px > K.VORAUS + 4 || px + h.w < -L.links - 3) return;
    if (h.art === "loch") {
      // Links und rechts der Rand, dazwischen der Abgrund: So wird ein langes Loch nicht gedehnt.
      const t = teilVon(bg, "loch"); if (!t) return; const b = h.w + 0.42, y = -0.62 + 0.47, hh = t.h * 1.12 / 2, k = Math.min(b, 2.6) / 2, u = (q) => lerp(t.uv[0], t.uv[2], q), stueck = (x0, x1, u0, u1) => setz((x0 + x1) / 2, y, (x1 - x0) / 2, hh, 0, [u(u0), t.uv[1], u(u1), t.uv[3]]);
      nimmT(B.tex.get(bg).t); if (b <= 2.6) { stueck(mx - b / 2, mx + b / 2, 0, 1); return; }
      const c = k * 0.72, mitte = b - 2 * c, n = Math.max(1, Math.round(mitte / 1.1)); stueck(mx - b / 2, mx - b / 2 + c, 0, 0.36); stueck(mx + b / 2 - c, mx + b / 2, 0.64, 1);
      for (let i = 0; i < n; i += 1) { const x0 = mx - mitte / 2 + mitte * i / n, x1 = x0 + mitte / n; if (i % 2) stueck(x0, x1, 0.64, 0.36); else stueck(x0, x1, 0.36, 0.64); } return;
    }
    if (h.art === "halde") {
      // Aufgetürmt, was es in dieser Welt gibt, und es endet, wo es rechnet.
      schattenUnter(mx, h.w * 0.95);
      for (let z = 0; z < 3; z += 1) { const nz = Math.round(h.w / [1.5, 1.25, 1.45][z]); for (let i = 0; i < nz; i += 1) { const n = [["breit", "wand"], ["wand", "breit"], ["niedrig", "renner", "breit"]][z], art = n[(i + h.nr) % n.length], f = [1.42, 1.12, 0.92][z] * (0.92 + 0.16 * streu(i + z * 5 + h.nr)), b = (teilVon(bg, art)?.b || 1) * f / 2, q = clamp(lerp(0.2, h.w - 0.2, (i + 0.5) / nz) + (streu(i * 9 + z + h.nr) - 0.5) * 0.4, b * 0.94, h.w - b * 0.94); teil(bg, art, px + q, -0.05 + [0.5, 0.1, -0.03][z], f, { kehrt: W.id !== "salz" && streu(i * 3 + z + h.nr) > 0.5 }); } }
      return;
    }
    // Eine Kette, Liane, ein Tau oder Kabel: vom Boden bis weit hinauf
    if (h.art === "kette") { schattenUnter(mx, 0.75, 0.55); strang(W, mx, -0.06, mx + 0.02, L.fo + 0.4, 2.25); return; }
    if (h.art === "wand" && h.q && !state.endet && h.x > fahrtX()) staubwolke(W, mx + (h.q > 0 ? h.w / 2 : -h.w / 2), 0.05, 0.5);
    if (h.art === "wand") { schattenUnter(mx, h.w); breitWie(bg, "wand", mx, h.w * (W.id === "dschungel" ? 1.4 : 1.07), { sy: 0.96 + 0.1 * r, kehrt: W.id !== "salz" && r > 0.5 }); return; }
    if (h.art === "breit") {
      // Was sehr breit ist, sind drei dicht beieinander, eines dahinter: Es darf
      // nicht aussehen wie zwei mit einer Lücke.
      const n = h.w > 3.9 ? 2 : 1, b = h.w / n; schattenUnter(mx, h.w * 0.95); if (n > 1) breitWie(bg, "breit", mx, b * 1.12, { y: 0.1, sy: 1.15, kehrt: r > 0.5, farbe: [0.82, 0.82, 0.86] }); for (let i = 0; i < n; i += 1) breitWie(bg, "breit", px + b * (i + 0.5), b * 1.08, { y: -0.10, kehrt: (r > 0.5) !== (i === 1), sy: n > 1 ? 1.1 - 0.14 * i : 1 }); return;
    }
    if (h.art === "haenger") {
      const t = teilVon(bg, "haenger"); if (!t) return; const f = h.w * HAENGT[W.id] / t.b, w = Math.sin(state.zeit * 1.3 + r * 9) * 0.02, unten = 0.42, oben = unten + t.h * f, [wo, dick] = ANSATZ[W.id];
      for (const q of wo) strang(W, mx + q * t.b * f, oben - 0.12, mx + q * t.b * f, L.fo + 0.3, dick);
      schattenUnter(mx, h.w * 0.8, 0.3); teil(bg, "haenger", mx, unten, f, { w }); return;
    }
    if (h.art === "pendel") {
      const t = teilVon(bg, "pendel"); if (!t) return; const ruhe = h.x + h.w / 2 - cam, hoch = 5.2, w = Math.atan2(ruhe - mx, hoch), ky = 0.5, ax = Math.sin(-w), ay = Math.cos(w);
      { const sx = mx - ax * (t.h - 0.62), sy = ky + ay * (t.h - 0.62), gy = ky + hoch, z = (L.fo + 0.4 - sy) / Math.max(0.1, gy - sy); strang(W, sx, sy, sx + (ruhe - sx) * z, L.fo + 0.4); }
      schattenUnter(mx, 0.7, 0.25); teil(bg, "pendel", mx + Math.sin(w) * 0.5, ky - Math.cos(w) * 0.5, 1, { w }); return;
    }
    if (h.art === "renner") { const hopp = Math.abs(Math.sin(state.zeit * 11 + r * 5)) * 0.05; schattenUnter(mx, 1.5, 0.45); breitWie(bg, "renner", mx, h.w * 1.1, { y: -0.08 + hopp, w: Math.sin(state.zeit * 11 + r * 5) * 0.022 }); if (!state.endet && h.x > fahrtX()) staubwolke(W, mx + 0.8, 0.05, 0.5); }
  }

  // --- Wetter: jede Welt ihr eigenes ---
  const FLOCKEN = Array.from({ length: 84 }, (_, i) => ({ x: streu(i + 0.3), y: streu(i * 1.7 + 4), t: streu(i * 2.3 + 8), p: streu(i * 3.1 + 2) * TAU }));
  function wetter(W, cam, vorne) {
    const Z = state.zeit, b = L.breit + 2, H = L.fo + 0.6, n = L.hochkant ? 84 : 66;
    for (let i = 0; i < n; i += 1) {
      const f = FLOCKEN[i]; if ((f.t > 0.72) !== vorne) continue; const tiefe = 0.35 + 0.9 * f.t; let vx = 0, vy = 0, x, y;
      const platz = (wx, wy) => { x = (((f.x * b + wx - cam * tiefe) % b) + b) % b - L.links - 1; y = (((f.y * H + wy) % H) + H) % H - 0.3; };
      if (W.wetter === "schnee") { platz(-Z * 0.7 * tiefe + Math.sin(Z * 0.9 + f.p) * 0.18, -Z * 0.75 * tiefe); const r = 0.03 + 0.05 * f.t * f.t + (vorne ? 0.03 : 0); klein(KL.punkt, x, y, r, r, 0, W.staub, 0.35 + 0.5 * f.t, 0.4); }
      else if (W.wetter === "pollen") { platz(Math.sin(Z * 0.4 + f.p) * 0.5 - Z * 0.12, Z * 0.14 * tiefe + Math.sin(Z * 0.7 + f.p * 2) * 0.2); const r = 0.035 + 0.05 * f.t; klein(KL.punkt, x, y, r, r, 0, [1, 0.82, 0.36], 0.35 + 0.5 * Math.abs(Math.sin(Z * 1.3 + f.p)), 1); }
      else if (W.wetter === "blasen") { if (i % 2) { platz(Math.sin(Z * 1.4 + f.p) * 0.12, Z * (0.5 + 0.5 * f.t)); const r = 0.03 + 0.07 * f.t * f.t; klein(KL.ring, x, y, r, r, 0, W.staub, 0.55, 0.5); } else { platz(-Z * 0.5 - Math.sin(Z + f.p) * 0.2, Math.sin(Z * 0.6 + f.p) * 0.3); vx = -1; klein(KL.strich, x, y + (i % 7) * 0.02, 0.09, 0.045, Math.sin(Z * 5 + f.p) * 0.2, [0.75, 1, 1], 0.6, 0.35); } }
      else if (W.wetter === "sand") { platz(-Z * (2.4 + 2 * f.t), Math.sin(Z * 0.8 + f.p) * 0.1); y = f.y * f.y * (vorne ? 1.4 : 3); klein(KL.strich, x, y, 0.22 + 0.25 * f.t, 0.012, 0.03, [1, 0.98, 0.92], 0.55, 0); }
      else if (W.wetter === "regen") { platz(-Z * 1.6, -Z * (7 + 4 * f.t)); klein(KL.strich, x, y, 0.20 + 0.16 * f.t, 0.010, 1.36, [0.9, 0.7, 1], 0.42 + 0.2 * f.t, 0.6); }
      else { platz(-Z * 0.8 * tiefe + Math.sin(Z * 1.1 + f.p) * 0.3, -Z * 0.42 * tiefe); const r = 0.035 + 0.04 * f.t; klein(KL.blatt, x, y, r, r * (0.5 + 0.5 * Math.abs(Math.sin(Z * 2 + f.p))), Z * 1.5 + f.p, i % 3 ? [1, 0.70, 0.82] : [1, 0.88, 0.93], 0.9, 0); }
    }
  }

  // --- Schaustücke ---
  // Je Welt eines, weit hinten und langsam.
  const schauOrt = (n, cam) => { const s = state.schau.get(n); return s ? s.x - cam * 0.34 - s.v * (state.zeit - s.t0) : null; };
  function maleSchau(W, n, cam) {
    const s = state.schau.get(n); if (!s) return; const bg = `${W.id}-dinge`, Z = state.zeit, x = schauOrt(n, cam), t = teilVon(bg, "schau"); if (!t || x < -L.links - 5) return;
    const g = L.hochkant ? 1.12 : 0.62, dunst = (k) => [lerp(1, W.dunst[0], k), lerp(1, W.dunst[1], k), lerp(1, W.dunst[2], k)], f = dunst(0.35);
    if (W.id === "eis") {      // Der Wal springt aus dem Eis, ein hoher Bogen
      const u = clamp((K.VORAUS + 1.5 - x) / (L.breit * 0.95), 0, 1.2); if (u <= 0) return; const y = Math.sin(clamp(u, 0, 1) * Math.PI) * (L.hochkant ? 3.4 : 1.7) - t.h * g * 0.62; teil(bg, "schau", x, y, g, { w: lerp(0.35, -0.9, u) * 1, kehrt: true, farbe: f });
    } else if (W.id === "meer") teil(bg, "schau", x, (L.hochkant ? 3.6 : 0.7) + Math.sin(Z * 0.7) * 0.25, g * 0.95, { w: Math.sin(Z * 0.7 + 1) * 0.05, farbe: f });
    else if (W.id === "neon") teil(bg, "schau", x, (L.hochkant ? 4.4 : 1.35) + Math.sin(Z * 1.1) * 0.22, g, { w: Math.sin(Z * 1.1 + 1.2) * 0.05 });
    else { const sch = Z * (W.id === "salz" ? 5 : 2.6); teil(bg, "schau", x, -0.12 + Math.abs(Math.sin(sch)) * 0.05, g, { w: Math.sin(sch) * 0.012, farbe: f }); }
  }

  // --- Die Kurierin ---
  const POSE = ["fahrt", "schnitt", "tief", "jubel", "sturz", "fall"];
  function maleKurierin(W) {
    const S = lauf(); if (!S) return; const Z = state.zeit, seit = Z - state.poseSeit, k = weich(seit / 0.08), f = W.figur, fallend = state.pose >= 4;
    let y = 0.10 + Math.sin(Z * 3.1) * 0.022, w = Math.sin(Z * 2.2) * 0.018 - 0.02, x = state.vorn;
    if (state.pose === 1) w -= 0.05 * (1 - k); if (state.pose === 3) y += 0.20 * Math.sin(clamp(seit / 0.7, 0, 1) * Math.PI);
    if (state.endet && state.pose === 4) { const u = Math.min(state.sturzZeit, 0.45); x -= 0.75 * raus(u / 0.45); y = 0.1 + 0.55 * Math.sin(Math.min(1, u / 0.45) * 2.0); w = 0.25 * u / 0.45; }
    if (state.endet && state.pose === 5) { const u = Math.min(state.sturzZeit, 0.5); y = 0.1 - 3.2 * u * u - 0.3 * u; x += 0.6 * u; w = -0.5 * u; }
    if (!fallend) { klein(KL.punkt, x, -0.08, 0.72, 0.15, 0, SCHWARZ, 0.42); klein(KL.punkt, x - 0.05, 0.03, 0.62, 0.13, 0, [0.30, 0.92, 1], 0.55 + 0.1 * Math.sin(Z * 23), 1); }
    const eins = (p, a, zurueck = 0) => { const o = { farbe: f, a, w }; teil("kurier", p, x - zurueck + (p === "schnitt" ? 0.10 : p === "fahrt" ? -0.02 : p === "jubel" ? 0.08 : 0), y, 1.12, o); };
    // Der Sog im Riss: Sie zieht sich selbst nach.
    if (!fallend && kern.offen(S) && !ruhig()) for (let n = 2; n > 0; n -= 1) eins(POSE[state.pose], 0.16 * Math.min(1, state.vorn * 4), n * 0.36);
    if (k < 1) eins(POSE[state.poseVor], 1); eins(POSE[state.pose], k);
    if (!fallend) klein(KL.strich, x - 0.96 - 0.05 * Math.sin(Z * 31), y + 0.075, 0.34 + 0.06 * Math.sin(Z * 47), 0.055, Math.PI, [0.35, 0.9, 1], 0.9, 1);
  }

  // --- Die Ebenen hinter dem Weg ---
  // Wie viel der Strecke jede mitmacht: Daran sieht man, dass man fährt.
  const ZUG = { ferne: 0.14, mitte: 0.36, vorn: 0.55 };
  // Jede der beiden Reihen hat ihre eigenen Dinge: So steht nie zweimal
  // dasselbe nebeneinander.
  const EBENEN = Object.fromEntries(WELT.map((w) => { const l = Object.keys(BOGEN[`${w.id}-ebene`]).filter((k) => k !== "nah").sort(); return [w.id, [l.filter((k, i) => i % 2 === 0), l.filter((k, i) => i % 2 === 1)]]; }));
  const rund = (a, n) => ((a % n) + n) % n;
  // Die Ferne ist ein Ring aus zwei Hälften: Am Ende des Bilds fängt es wieder
  // an, ohne Naht und ohne Spiegelung. An jeder Seite steht ein Streifen der
  // Nachbarin (8 Punkte), damit auch beim Verkleinern nichts klafft.
  function ferneMass(b, h) { const bh = L.fo * (L.hochkant ? 1 : 1.18); return { bh, halb: bh * (b - 16) / h, rand: 8 / b }; }
  function ferneAb(n, cam, ring) { return rund((0.04 + 0.37 * Math.floor(n / WELT.length)) * ring + (cam - (state.weltAb.get(n) ?? 0)) * ZUG.ferne * (L.hochkant ? 1.2 : 1), ring); }
  function maleFerne(W, n, cam) {
    const a = B.tex.get(`${W.id}-hinten`), b = B.tex.get(`${W.id}-hintenb`) || a; if (!a) return;
    const { bh, halb, rand } = ferneMass(a.w, a.h), vo = 1 - L.fo / bh; let x = -L.links - ferneAb(n, cam, 2 * halb);
    for (let i = 0; x < K.VORAUS; i += 1, x += halb) if (x + halb > -L.links) { nimmT((i % 2 ? b : a).t); viereck(x, L.fo, x + halb, L.fo, x + halb, 0, x, 0, rand, vo, 1 - rand, 1, 1, 1, 1, 1); }
  }
  // Freigestellte Dinge zwischen der Ferne und dem Weg, schon im Bild in Dunst
  // getaucht: Was ein Hindernis ist, steht klar davor.
  function ebene(W, n, cam, zug, abstand, saat, mach) {
    const namen = EBENEN[W.id][zug > 0.5 ? 1 : 0], s = cam * zug;
    for (let i = Math.floor((s - L.links - 2.6) / abstand); (i + 0.2) * abstand - s < K.VORAUS + 2.6; i += 1) {
      const z = streu(i * 1.37 + saat + n * 5.1); if (z < 0.1) continue;
      mach(namen[rund(i + n, namen.length)], (i + 0.5 + (streu(i * 2.11 + saat) - 0.5) * 0.55) * abstand - s, 0.84 + 0.42 * z, streu(i * 3.3 + saat) < 0.5);
    }
  }
  function maleEbene(W, n, cam, zug, abstand, g, saat, bau) {
    const bg = `${W.id}-ebene`; if (!B.tex.has(bg)) return; const f = g * (L.hochkant ? 1.55 : 0.94), ws = zug > 0.5 ? schauOrt(n, cam) : null;
    // Vor dem Schaustück wird die vordere Reihe durchsichtig
    ebene(W, n, cam, zug, abstand * (L.hochkant ? 0.86 : 1), saat, (name, x, k, kehrt) => { const a = bau * (ws === null ? 1 : clamp((Math.abs(x - ws) - 2.2) / 1.6, 0, 1)); if (a > 0.01) teil(bg, name, x, 0, f * k, { kehrt, a }); });
  }
  // Die Welt, in der sie fährt, zeigt sich ganz (bau 1). Hinter dem Riss steht
  // nur die Weite der nächsten, ohne alles, was wie ein Hindernis aussieht; was
  // in ihr herumsteht, taucht erst auf, wenn man ankommt.
  function maleWelt(ziel, n, bau) {
    const gl = B.gl, W = weltVon(n), S = lauf(), cam = kameraX();
    gl.bindFramebuffer(gl.FRAMEBUFFER, ziel.f); gl.viewport(0, 0, ziel.w, ziel.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const hh = L.fo + TIEF; T4[0] = 2 / L.breit; T4[1] = 2 / hh; T4[2] = L.links * T4[0] - 1; T4[3] = TIEF * T4[1] - 1; gl.uniform4fv(B.pBild.u.T, T4);
    // Hintergrund
    const x0 = -L.links, x1 = K.VORAUS; maleFerne(W, n, cam); if (bau > 0.01) maleEbene(W, n, cam, ZUG.mitte, 5.4, 0.92, 3.1, bau);
    if (state.schau.has(n)) { leeren(); const hy = Math.round(TIEF / hh * ziel.h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, hy, ziel.w, ziel.h - hy); maleSchau(W, n, cam); leeren(); gl.disable(gl.SCISSOR_TEST); }
    if (bau > 0.01) maleEbene(W, n, cam, ZUG.vorn, 7.6, 0.98, 8.6, bau);
    // Dunst: Vor ihm stehen die Hindernisse frei.
    const dunst = (h, a) => { const d = W.dunst, u = klUV[KL.verlauf], um = (u[0] + u[2]) / 2; nimmT(B.klein.t); viereck(x0, h, x1, h, x1, 0, x0, 0, um, u[1], um, u[3], d[0] * a, d[1] * a, d[2] * a, a); }, dy = L.hochkant ? 2.9 : 2.2;
    dunst(dy * 1.35, W.dunst[3] * 0.72); dunst(dy * 0.42, W.dunst[3] * 0.62);
    wetter(W, cam, false);
    if (S) { for (const h of S.dinge) if (h.welt === n && h.art === "loch") maleLoch(W, h, cam); for (const h of S.dinge) if (h.welt === n && h.art !== "loch") maleDing(W, h, cam); }
    maleTeilchen(n === S?.welt ? 0 : 1, W); if (S) maleKurierin(W); wetter(W, cam, true);
    leeren();
  }
  // Ein Loch verrät auch der Dampf, der daraus steigt.
  function maleLoch(W, h, cam) {
    maleDing(W, h, cam); const mx = h.x - cam + h.w / 2, Z = state.zeit, l = W.licht;
    for (let i = 0; i < 5; i += 1) { const u = (Z * 0.45 + i / 5 + streu(h.id + i)) % 1, q = (streu(h.id * 1.3 + i * 2.7) - 0.5) * h.w * 0.7; klein(KL.punkt, mx + q * (1 + u * 0.4), 0.1 + u * 1.25, 0.20 + 0.34 * u, 0.16 + 0.4 * u, 0, [lerp(1, l[0], 0.3), lerp(1, l[1], 0.3), lerp(1, l[2], 0.3)], 0.16 * Math.sin(u * Math.PI), 0.2); }
  }

  // ---------------------------------------------------------------------------
  // Teilchen und Splitter
  // ---------------------------------------------------------------------------
  // welt 0: diese, 1: die andere, 2: vor allem (nach dem letzten Durchgang)
  const TEILE = Array.from({ length: 220 }, () => ({ leben: 0, max: 1, x: 0, y: 0, vx: 0, vy: 0, r: 0, art: 0, w: 0, vw: 0, welt: 0, farbe: WEISS, l: 0, g: 0, uv: null, form: null })); let teilNr = 0;
  const Zf = Math.random;
  function neuTeil(welt, art, x, y, vx, vy, leben, r, farbe, l = 0, g = 0) { if (state.stumm) return null; teilNr = (teilNr + 1) % TEILE.length; const p = TEILE[teilNr]; Object.assign(p, { welt, art, x: x + kameraX(), y, vx, vy, leben, max: leben, r, farbe, l, g, w: Zf() * TAU, vw: (Zf() - 0.5) * 8, uv: null, form: null }); return p; }
  function staubwolke(W, x, y, a) { if (Zf() < 0.35) neuTeil(-2, KL.punkt, x, y, 0.6 + Zf(), 0.4 + 0.5 * Zf(), 0.5, 0.12 + 0.1 * Zf(), W.staub, 0.2, 0); }
  function teileTakt(dt) { for (const p of TEILE) { if (p.leben <= 0) continue; p.leben -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.vw * dt; if (p.g && p.y < 0.02 && p.vy < 0 && !p.form) { p.y = 0.02; p.vy *= -0.3; p.vx *= 0.6; } } }
  function maleTeilchen(welt) {
    const cam = kameraX();
    for (const p of TEILE) {
      if (p.leben <= 0 || (p.welt !== welt && !(p.welt === -2 && welt < 2))) continue; const k = p.leben / p.max, x = p.x - cam; if (x < -L.links - 1.5 || x > K.VORAUS + 1.5) continue;
      if (p.form) maleSplitter(p, x, k); else if (p.art === KL.strich) klein(p.art, x, p.y, p.r * 3.2, p.r * 0.7, Math.atan2(p.vy, p.vx), p.farbe, Math.min(1, k * 1.6), p.l);
      else { const r = p.r * (p.art === KL.punkt ? 1.5 - 0.5 * k : 1); klein(p.art, x, p.y, r, r, p.w, p.farbe, Math.min(1, k * 1.5) * (p.art === KL.punkt && !p.l ? 0.5 : 0.8), p.l); }
    }
  }
  // Ein Splitter ist ein Dreieck aus dem Bild selbst (Stelle im Bild der Welt)
  function maleSplitter(p, x, k) {
    const c = Math.cos(p.w), s = Math.sin(p.w), q = Math.cos(p.w * 1.7), F = p.form, U = p.uv, hell = 0.75 + 0.6 * Math.abs(q), a = Math.min(1, k * 3); nimmT(ziele[p.quelle].t);
    const ex = (i) => x + (F[i] * q) * c - F[i + 1] * s, ey = (i) => p.y + (F[i] * q) * s + F[i + 1] * c;
    if (zahlQ >= MAXQ) leeren(); let i = zahlQ * 32; for (const e of [0, 2, 4, 4]) { puffer[i] = ex(e); puffer[i + 1] = ey(e); puffer[i + 2] = U[e]; puffer[i + 3] = U[e + 1]; puffer[i + 4] = puffer[i + 5] = puffer[i + 6] = hell * a; puffer[i + 7] = a; i += 8; } zahlQ += 1;
  }
  function splitter(quelle, x, y, vx, vy, gr, leben = 0.8, g = 7) {
    const p = neuTeil(2, 0, x, y, vx, vy, leben, gr, WEISS, 0, g); if (!p) return; const a = Zf() * TAU, f = [], u = []; for (let i = 0; i < 3; i += 1) { const w = a + i * 2.1 + (Zf() - 0.5) * 0.9, r = gr * (0.6 + 0.8 * Zf()), fx = Math.cos(w) * r, fy = Math.sin(w) * r; f.push(fx, fy); u.push(clamp((x + fx + L.links) / L.breit, 0, 1), clamp((Math.abs(y + fy) + TIEF) / (L.fo + TIEF), 0, 1)); }
    p.form = f; p.uv = u; p.quelle = quelle; p.w = 0; p.vw = (Zf() - 0.5) * 16;
  }

  // ---------------------------------------------------------------------------
  // Alles zusammen
  // ---------------------------------------------------------------------------
  // Wo der Riss gerade klafft: [von, bis] auf der Strecke und wie weit offen.
  // Beim Zuwachsen zieht er sich nach vorn zusammen.
  const RISS = { mitte: 1.2, unten: 2.05 }, rissOben = () => (L.hochkant ? 3.2 : 2.1);
  function rissForm(S) {
    const F = state.flip; if (F) return [F.a, F.e, 1]; const r = S.riss; if (!r) return null; const fein = clamp(state.demo ? state.demo.rest : state.rest, 0, 1);
    if (r.zu >= 0) { const q = clamp((r.zu + fein) / r.dauer, 0, 1) ** 0.9; return [lerp(r.hinten, r.e, q * 0.85), r.e, 1 - q]; }
    const t = (S.tick - r.t0 + fein) / HZ, feder = ruhig() ? 0 : Math.exp(-t * 9) * Math.sin(t * 34) * 0.12; return [r.hinten, r.e + (r.haelt ? fein * kern.wuchs(kern.tempo(S.x)) / HZ : 0), Math.min(1, (t + 0.02) / 0.06) * (1 + feder)];
  }
  function zeichnen() {
    const gl = B.gl, S = lauf(); if (!gl || B.weg || !ziele || !S || !bereit) return;
    if (state.scherben) { maleScherben(); return; }
    // Beim Weltwechsel ist die alte Welt noch draussen, die neue schon im Riss.
    const Z = state.zeit, n = S.welt, F = state.flip, vorn = F ? n - 1 : n, hint = F ? n : n + 1, form = rissForm(S);
    gl.useProgram(B.pBild.p); gl.bindVertexArray(B.vao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.activeTexture(gl.TEXTURE0); jetztT = null; zahlQ = 0;
    maleWelt(ziele[0], vorn, F ? 1 : bauStand(Z)); if (form) maleWelt(ziele[1], hint, F ? bauStand(Z) : 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND);
    const p = B.pGanz, WA = weltVon(vorn), WB = weltVon(hint), cam = kameraX(); gl.useProgram(p.p);
    const tx = [ziele[0].t, ziele[1].t, B.tex.get(`${WA.id}-boden`)?.t || B.klein.t, B.tex.get(`${WB.id}-boden`)?.t || B.klein.t, B.rausch.t]; tx.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    const sx = state.kickX, sy = state.kickY;
    gl.uniform4f(p.u.uG, L.breit, L.hoch, -L.links + sx, L.oben + sy); gl.uniform2f(p.u.uF, L.fo, TIEF); gl.uniform2f(p.u.uP, canvas.width, canvas.height); gl.uniform1f(p.u.uZ, Z % 600); gl.uniform1f(p.u.uCam, cam % 400);
    if (form) gl.uniform4f(p.u.uL, form[0] - cam, form[1] - cam, form[2], F ? F.wuchs : 0); else gl.uniform4f(p.u.uL, 0, 0, 0, 0);
    gl.uniform4f(p.u.uM, RISS.mitte, rissOben(), RISS.unten, ((S.riss || F)?.nr * 0.137 || 0) % 1);
    // Solange gehalten wird, läuft ihm ein Haarriss voraus.
    const reisst = form && S.riss?.haelt && !F; if (reisst) { const e = form[1] - cam, u = streu(Math.floor(Z * 24)), y = 0.75 + 0.9 * streu(S.riss.nr * 3.3); gl.uniform4f(p.u.uR, e - 0.12, y, e + 0.65 + 0.55 * u, y + (u - 0.5) * 0.5); gl.uniform4f(p.u.uS, 1, 0, 0.075, 0); } else gl.uniform4f(p.u.uS, 0, 0, 0, 0);
    gl.uniform3fv(p.u.uLA, WA.licht); gl.uniform3fv(p.u.uLB, WB.licht); gl.uniform3f(p.u.uDA, ...WA.figur); gl.uniform3f(p.u.uDB, ...WB.figur);
    gl.uniform4f(p.u.uMA, WA.boden[0], WA.boden[1], WA.boden[2] * (ruhig() ? 0.4 : 1), WA.boden[3]); gl.uniform4f(p.u.uMB, WB.boden[0], WB.boden[1], WB.boden[2] * (ruhig() ? 0.4 : 1), WB.boden[3]);
    gl.uniform4f(p.u.uBl, 1, 0.97, 0.92, state.blitz);
    gl.bindVertexArray(B.leer); gl.drawArrays(gl.TRIANGLES, 0, 3);
    // Vor allem: Splitter, Funken, Zahlen
    gl.useProgram(B.pBild.p); gl.bindVertexArray(B.vao); gl.enable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); jetztT = null;
    T4[0] = 2 / L.breit; T4[1] = 2 / L.hoch; T4[2] = (L.links - sx) * T4[0] - 1; T4[3] = (L.unten - sy) * T4[1] - 1; gl.uniform4fv(B.pBild.u.T, T4);
    maleTeilchen(2); maleZahlen(); leeren();
  }
  // Wie weit die Dinge einer neuen Welt schon aufgetaucht sind
  const bauStand = (Z) => (state.bauAb === null ? 1 : weich((Z - state.bauAb) / 0.9));

  // --- Zahlen, wie aus dem Bild gerissen ---
  let zahlen = [];
  function schriftBild(text) {
    const k = `!${text}`; let t = B.tex.get(k); if (t) return t; const c = document.createElement("canvas"), gr = 120; let q = c.getContext("2d"); const F = `900 ${gr}px "Avenir Next Condensed","Arial Narrow","Roboto Condensed",Impact,sans-serif`; q.font = F; const b = Math.ceil(q.measureText(text).width) + 60; c.width = b; c.height = 170; q = c.getContext("2d");
    q.font = F; q.textBaseline = "middle"; q.textAlign = "center"; q.lineJoin = "round";
    // Ein Riss geht quer durch die Ziffern; die obere Hälfte ist verrutscht.
    const z = []; for (let x = 0; x <= b; x += 12) z.push([x, 96 - x / b * 22 + (streu(x + text.length) - 0.5) * 13]);
    for (const [oben, dx, dy, farbe] of [[true, 4, -4, "#fff"], [false, -3, 3, "#ffe9c9"]]) { q.save(); q.beginPath(); z.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.lineTo(b, oben ? 0 : 170); q.lineTo(0, oben ? 0 : 170); q.closePath(); q.clip(); q.shadowColor = "rgba(20,8,30,.75)"; q.shadowBlur = 14; q.shadowOffsetY = 3; q.fillStyle = farbe; q.fillText(text, b / 2 + dx, 88 + dy); q.restore(); }
    t = textur(c); B.tex.set(k, t); return t;
  }
  function zahl(text, x, y, gr, dauer = 0.9, farbe = WEISS) { if (!state.stumm) zahlen.push({ text, x: x + kameraX(), y, gr, dauer, farbe, t0: state.zeit }); }
  function maleZahlen() {
    const cam = kameraX(); zahlen = zahlen.filter((z) => state.zeit - z.t0 < z.dauer);
    for (const z of zahlen) { const t = state.zeit - z.t0, k = t / z.dauer, a = 1 - weich((k - 0.6) / 0.4), s = 1 + 0.5 * Math.exp(-t * 16), T = schriftBild(z.text), h = z.gr * s; nimmT(T.t); setz(clamp(z.x - cam, -L.links + 0.5, K.VORAUS - 0.6), Math.min(z.y + 0.5 * raus(k), L.oben - z.gr * 0.6 - (L.frei + 6) / L.s), h * T.w / T.h / 2, h / 2, 0.06, [0, 0, 1, 1], z.farbe, a); }
  }

  // --- Das Ende: Die Welt zerspringt wie Glas und steht still ---
  // Einmal wird das letzte Bild festgehalten; die Scherben sind Stücke davon.
  function scherbenBauen(mx, my) {
    const gl = B.gl, w = canvas.width, h = canvas.height, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGB, 0, 0, w, h, 0);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    // Strahlen und Ringe um den Aufprall, unregelmässig wie in einer Scheibe
    const N = 15, R = Math.hypot(L.breit, L.hoch) * 1.05, ringe = [0, 0.045, 0.11, 0.21, 0.36, 0.6, 1.05], z = kern.wuerfel(Math.floor(mx * 991) + 7), w0 = z() * TAU, wi = Array.from({ length: N }, (_, i) => w0 + (i + (z() - 0.5) * 0.62) / N * TAU), P = ringe.map((r, j) => wi.map((v) => { const q = r * R * (j && j < 6 ? 0.78 + 0.44 * z() : 1), u = v + (j > 1 ? (z() - 0.5) * 0.09 : 0); return [mx + Math.cos(u) * q, my + Math.sin(u) * q]; }));
    const l = []; for (let j = 0; j < ringe.length - 1; j += 1) for (let i = 0; i < N; i += 1) { const k = (i + 1) % N, e = [P[j][i], P[j][k], P[j + 1][k], P[j + 1][i]], cx = (e[0][0] + e[1][0] + e[2][0] + e[3][0]) / 4, cy = (e[0][1] + e[1][1] + e[2][1] + e[3][1]) / 4, d = Math.hypot(cx - mx, cy - my) || 1; l.push({ e, cx, cy, d, dx: (cx - mx) / d, dy: (cy - my) / d, w: (z() - 0.5) * 0.20, hell: 0.72 + 0.5 * z(), v: 0.10 + 0.22 * z(), kipp: 0.93 + 0.07 * z(), fall: z() < 0.12 && j < 4 }); }
    state.scherben = { t, l, t0: state.zeit, mx, my };
  }
  function maleScherben() {
    const gl = B.gl, Q = state.scherben, t = state.zeit - Q.t0, S = lauf(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    const li = weltVon(S.welt + 1).licht; gl.clearColor(li[0] * 0.16, li[1] * 0.16, li[2] * 0.2, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(B.pBild.p); gl.bindVertexArray(B.vao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.activeTexture(gl.TEXTURE0); jetztT = null; zahlQ = 0;
    T4[0] = 2 / L.breit; T4[1] = 2 / L.hoch; T4[2] = L.links * T4[0] - 1; T4[3] = L.unten * T4[1] - 1; gl.uniform4fv(B.pBild.u.T, T4);
    // Licht hinter der Scheibe
    klein(KL.punkt, Q.mx, Q.my, 5.5, 5.5, 0, li, 0.75, 1); nimmT(Q.t);
    const uvx = (x) => (x + L.links) / L.breit, uvy = (y) => (y + L.unten) / L.hoch, ecken = [];
    for (const s of Q.l) {
      const k = raus((t - s.d * 0.018) / 0.34) * (ruhig() ? 0.4 : 1), weit = k * s.v * (1.15 - 0.6 * Math.min(1, s.d / 9)), fall = s.fall ? Math.min(1.2, Math.max(0, t - 0.1)) ** 2 * 2.6 : 0, w = s.w * k * 0.5 + (s.fall ? fall * 0.3 : 0), c = Math.cos(w), n = Math.sin(w), g = 1 - 0.022 * k, x = s.cx + s.dx * weit, y = s.cy + s.dy * weit - fall, hell = lerp(1, s.hell, k); s.p = s.e.map(([ex, ey]) => { const a = (ex - s.cx) * g, b = (ey - s.cy) * g * lerp(1, s.kipp, k); return [x + a * c - b * n, y + a * n + b * c]; });
      if (zahlQ >= MAXQ) leeren(); let i = zahlQ * 32; s.p.forEach(([px, py], j) => { puffer[i] = px; puffer[i + 1] = py; puffer[i + 2] = uvx(s.e[j][0]); puffer[i + 3] = uvy(s.e[j][1]); puffer[i + 4] = puffer[i + 5] = puffer[i + 6] = hell; puffer[i + 7] = 1; i += 8; }); zahlQ += 1; ecken.push(s);
    }
    for (const s of ecken) for (let j = 0; j < 4; j += 1) { const a = s.p[j], b = s.p[(j + 1) % 4], o = (a[0] + b[0]) / 2 > s.cx ? 0.75 : 0.35; seil(a[0], a[1], b[0], b[1], j % 2 ? 0.013 : 0.009, WEISS, o * Math.min(1, t * 14)); }
    if (state.blitz > 0) { const u = klUV[KL.voll]; nimmT(B.klein.t); viereck(-L.links, L.oben, K.VORAUS, L.oben, K.VORAUS, -L.unten, -L.links, -L.unten, u[0], u[1], u[2], u[3], state.blitz, state.blitz, state.blitz, state.blitz); }
    leeren();
  }

  // ---------------------------------------------------------------------------
  // Ohne WebGL2: dieselbe Szene mit der gewöhnlichen Leinwand, schlichter
  // ---------------------------------------------------------------------------
  const Z2 = { bild: new Map() };
  function ladeZwei(stand) {
    const l = ["kurier", ...WELT.flatMap((w) => [`${w.id}-hinten`, `${w.id}-hintenb`, `${w.id}-ebene`, `${w.id}-dinge`])]; let da = 0;
    const eins = (n) => holeBild(n).then((b) => Z2.bild.set(n, b)).catch(() => null).then(() => { da += 1; stand(Math.min(1, da / 9)); });
    const erst = Promise.all(l.slice(0, 9).map(eins)); erst.then(() => l.slice(9).reduce((p, n) => p.then(() => eins(n)), Promise.resolve())); return erst;
  }
  function zeichnenZwei() {
    const q = B.zwei, S = lauf(); if (!S || !bereit || !L.W) return; const d = L.dpr, s = L.s; if (state.scherben) return;
    if (state.endet && state.bruchSoll) { state.bruchSoll = false; state.scherben = { zwei: true }; q.strokeStyle = "rgba(255,255,255,.8)"; q.lineWidth = 1.4; const mx = L.kx + 0.4 * s, my = L.boden - 0.7 * s; for (let i = 0; i < 17; i += 1) { const w = i / 17 * TAU + streu(i); q.beginPath(); q.moveTo(mx, my); let r = 0; for (let k = 0; k < 6; k += 1) { r += L.H * 0.2; q.lineTo(mx + Math.cos(w + (streu(i * 7 + k) - 0.5) * 0.2) * r, my + Math.sin(w + (streu(i * 7 + k) - 0.5) * 0.2) * r); } q.stroke(); } return; }
    const cam = kameraX(), px = (x) => L.kx + x * s, F = state.flip, n = S.welt;
    const teil2 = (bogen, name, x, y, f = 1, sx = 1) => { const b = BOGEN[bogen]?.[name], im = Z2.bild.get(bogen); if (!b || !im) return; const w = b[4] * f * sx * s, h = b[5] * f * s; q.drawImage(im, b[0] * im.width, b[1] * im.height, b[2] * im.width, b[3] * im.height, px(x) - w / 2, -y * s - h, w, h); };
    const welt2 = (m, bau) => {     // Boden bei y = 0, Himmel nach oben (negativ)
      const W = weltVon(m), im = Z2.bild.get(`${W.id}-hinten`), h = L.fo * s, b = `${W.id}-dinge`; q.fillStyle = `rgb(${W.dunst.slice(0, 3).map((v) => Math.round(v * 200)).join(",")})`; q.fillRect(0, -h, L.W, h);
      const im2 = Z2.bild.get(`${W.id}-hintenb`) || im;
      if (im) { const { bh, halb } = ferneMass(im.width, im.height); let x = -ferneAb(m, cam, 2 * halb); for (let i = 0; x < L.breit; i += 1, x += halb) if (x + halb > 0) q.drawImage(i % 2 ? im2 : im, 8, 0, im.width - 16, im.height, x * s, -bh * s, halb * s + 1, bh * s); }
      if (bau && BOGEN[`${W.id}-ebene`]) ebene(W, m, cam, ZUG.mitte, 5.4, 3.1, (name, x, k) => teil2(`${W.id}-ebene`, name, x, -0.12, k * (L.hochkant ? 1.5 : 0.9)));
      for (const g of S.dinge) {
        if (g.welt !== m) continue; const x = kern.ort(g, fahrtX()) - cam, mx = x + g.w / 2; if (x > K.VORAUS + 3 || x + g.w < -L.links - 3) continue; const eins = (art, qx, w, y = 0) => { const t = BOGEN[b]?.[art]; if (t) teil2(b, art, qx, y, w / t[4]); };
        if (g.art === "halde") for (let i = 0; i < 5; i += 1) eins(i % 2 ? "wand" : "breit", x + g.w * (i + 0.5) / 5, i % 2 ? 1.3 : 2.4); else if (g.art === "loch") teil2(b, "loch", mx, -0.35, 1, (g.w + 0.4) / 2.1); else if (g.art === "kette") { const z = BOGEN[b]?.strang; if (z) for (let y = -0.06; y < L.fo; y += z[5] * 2.25 / 1.16) teil2(b, "strang", mx, y, 2.25); } else if (g.art === "breit" && g.w > 3.9) { eins("breit", x + g.w * 0.25, g.w * 0.54); eins("breit", x + g.w * 0.75, g.w * 0.54); }
        else { const t = BOGEN[b]?.[g.art], z = BOGEN[b]?.strang, hoch = g.art === "haenger" ? 0.5 : 0; if (t && z && (g.art === "haenger" || g.art === "pendel")) for (const o of g.art === "pendel" ? [0] : ANSATZ[W.id][0]) for (let y = hoch + t[5] * g.w * 1.1 / t[4] - 0.15; y < L.fo; y += z[5] / 1.16) teil2(b, "strang", mx + o * g.w * 1.1, y); eins(g.art, mx, g.w * 1.1, hoch); }
      }
      teil2("kurier", POSE[state.pose], state.vorn, 0.1);
    };
    const beide = (m, bau) => {   // oben die Welt, unten ihr Spiegelbild
      q.save(); q.beginPath(); q.rect(0, 0, L.W, L.boden); q.clip(); q.translate(0, L.boden); welt2(m, bau); q.restore();
      q.save(); q.beginPath(); q.rect(0, L.boden, L.W, L.H); q.clip(); q.translate(0, L.boden); q.scale(1, -1); welt2(m, bau); q.restore(); q.fillStyle = "rgba(10,20,40,.22)"; q.fillRect(0, L.boden, L.W, L.H - L.boden);
    };
    q.setTransform(d, 0, 0, d, 0, 0); q.imageSmoothingQuality = "medium"; beide(F ? n - 1 : n, true); const form = rissForm(S); if (!form) return;
    const w = F ? F.wuchs : 0, a = form[0] - w, e = form[1] + w, mitte = RISS.mitte, oben = rissOben() * form[2] + w, unten = RISS.unten * form[2] + w, rand = Math.min((e - a) / 2.2, 1.2); if (e - a < 0.05) return;
    const kante = (x, art) => { const t = clamp(Math.min(x - a, e - x) / rand, 0, 1), k = Math.sqrt(1 - (1 - t) ** 2); return L.boden - (mitte + (art ? oben : -unten) * k + (streu(Math.round(x / 0.27) + art * 77) - 0.5) * 0.35 * k * form[2]) * s; }, xs = [a]; for (let x = Math.ceil(a / 0.27) * 0.27; x < e; x += 0.27) xs.push(x); xs.push(e);
    q.beginPath(); xs.forEach((x, i) => (i ? q.lineTo(px(x - cam), kante(x, 1)) : q.moveTo(px(x - cam), kante(x, 1)))); for (let i = xs.length - 1; i >= 0; i -= 1) q.lineTo(px(xs[i] - cam), kante(xs[i], 0)); q.closePath();
    q.save(); q.strokeStyle = "#fff4dc"; q.lineWidth = 7; q.lineJoin = "round"; q.stroke(); q.clip(); beide(F ? n : n + 1, Boolean(F)); q.restore();
  }

  // ---------------------------------------------------------------------------
  // Was im Lauf geschieht, bekommt Bild, Klang und Wucht
  // ---------------------------------------------------------------------------
  const halt = (s) => { if (!ruhig() && !state.stumm && !state.demo) state.halt = Math.max(state.halt, s); };
  const ruck = (n) => { if (!ruhig() && !state.stumm) state.kick = Math.max(state.kick, n); };
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };
  function pose(n) { if (state.pose === n && n !== 1) return; state.poseVor = state.pose; state.pose = n; state.poseSeit = state.zeit; }
  // Funken und Fetzen am Rand des Risses: rundherum (vorn 0) oder an seiner Spitze
  function kantenFunken(r, n, licht, wild, vorn = false) {
    const cam = kameraX(), b = (r.e - r.hinten) / 2, mx = (r.e + r.hinten) / 2 - cam;
    for (let i = 0; i < n; i += 1) {
      const w = Zf() * TAU, x = vorn ? r.e - cam : mx + Math.cos(w) * b, y = vorn ? 0.1 + Zf() * 2.6 : RISS.mitte + Math.sin(w) * 1.9, v = (1.2 + 3 * Zf()) * wild, vx = vorn ? -0.4 + 1.6 * Zf() : Math.cos(w) * v, vy = vorn ? (Zf() - 0.35) * 2.4 * wild : Math.sin(w) * v; if (y < 0) continue;
      if (i % 3) neuTeil(2, KL.strich, x, y, vx + 2, vy + 0.8, 0.3 + 0.3 * Zf(), 0.035 + 0.03 * Zf(), [1, 0.93, 0.8], 1, 5); else neuTeil(2, KL.punkt, x, y, vx * 0.4, vy * 0.4 + 0.4, 0.5 + 0.5 * Zf(), 0.05 + 0.06 * Zf(), licht, 1, 0);
    }
  }
  const GOLD = [1, 0.85, 0.5];
  function ereignisse(S) {
    const l = S.ereignis; if (!l.length) return; S.ereignis = []; const drueben = weltVon(S.welt + 1);
    for (const e of l) {
      if (e.art === "riss") { pose(1); kantenFunken(e.r, ruhig() ? 5 : 12, drueben.licht, 1); ruck(0.35); zittern(8); ton("riss.schnitt", { laut: 0.7 }, 0); }
      else if (e.art === "fest") { if (S.riss) kantenFunken(e.r, ruhig() ? 4 : 10, [1, 0.9, 0.7], 1.2, true); ton("riss.knapp", { laut: 0.35, hoehe: 0.6 }, 0); }
      else if (e.art === "zu") { pose(0); ton("riss.hinein", { laut: 0.25, hoehe: 0.8 }, 60); }
      // Leise, aber genau dann, wenn der nächste aufgehen kann
      else if (e.art === "heil") ton("riss.zu", { laut: 0.35 }, 60);
      else if (e.art === "durch") {
        const viel = e.plus > 1; zahl(`+${e.p}`, state.vorn + 0.1, 1.95, viel ? 0.74 : 0.58, 0.85, viel ? GOLD : WEISS); if (viel) zittern(12);
      } else if (e.art === "kipp") kippBild(S, e);
      else if (e.art === "aus") schluss(S, e);
    }
  }

  // Das Tor: Der Riss wächst über das ganze Bild, und sie ist in der nächsten
  // Welt. Was dort herumsteht, taucht erst nach und nach auf.
  const KIPP_DAUER = 0.62;
  function kippBild(S, e) {
    const n = S.welt, neu = weltVon(n); state.weltAb.set(n + 1, S.x);
    if (state.stumm) { state.flip = null; state.bauAb = null; return; }
    if (!weltDa(n + 1)) state.statt.set(n + 1, WELT.indexOf(weltVon(n - 1)));
    ladeWelt(n + 1).then(() => { if (!state.demo && lauf() === S) ladeWelt(S.welt + 2); });
    state.flip = { a: e.r.hinten, e: e.r.e, nr: e.r.nr, t0: state.zeit, wuchs: 0 }; state.bauAb = state.zeit + 0.15; state.schau.clear(); planen(n, S.x);
    kantenFunken(e.r, ruhig() ? 10 : 34, neu.licht, 1.8); pose(3); halt(0.06); ruck(1.1); zittern([16, 24, 36]);
    if (!ruhig()) for (let i = 0; i < 20; i += 1) splitter(0, -L.links + Zf() * L.breit, 0.4 + Zf() * L.oben, (Zf() - 0.5) * 7, 1.5 + Zf() * 5, 0.14 + 0.22 * Zf(), 0.8);
    ton("riss.kippen", { laut: 0.8 }, 0);
  }
  const RUF = { eis: "riss.eis", dschungel: "riss.dschungel", meer: "riss.meer", salz: "riss.salz", neon: "riss.neon", morgen: "riss.morgen" };
  const LUFT = { eis: "riss.lufteis", dschungel: "riss.luftdschungel", meer: "riss.luftmeer", salz: "riss.luftsalz", neon: "riss.luftneon", morgen: "riss.luftmorgen" };
  // Was eine Welt unterwegs zu zeigen hat: das Schaustück
  function planen(n, x) { state.plan = { n, schau: x + (n ? 5 : 20) }; }
  function planTakt(S) {
    const P = state.plan; if (!P || state.demo && P.n !== S.welt) { planen(S.welt, S.x); return; } const cam = S.x, W = weltVon(P.n);
    if (P.schau && cam >= P.schau) { const g = L.hochkant ? 1.12 : 0.62; P.schau = 0; state.schau.set(P.n, { x: K.VORAUS + 3.5 * g + 0.3 + cam * 0.34, v: { eis: 0.75, meer: 0.55, neon: 0.7 }[W.id] || 0.28, t0: state.zeit }); ton(RUF[W.id], { laut: 0.6 }, 0); }
  }

  // Zusammenstoss oder Sturz: Die Welt zerspringt und steht still.
  function schluss(S, e) {
    if (state.demo) return; if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick / HZ; state.grund = e.grund; reissen(0);
    if (state.stumm) return;
    if (e.grund !== "zeit") {
      const fall = e.grund === "loch"; pose(fall ? 5 : 4); halt(fall ? 0 : 0.08); ruck(fall ? 0.4 : 1.8); state.sturzZeit = 0; state.bruch = fall ? 0.42 : 0.13; state.bruchOrt = fall ? [0.5 + state.vorn, -0.4] : [0.42 + state.vorn, 0.7];
      if (!fall) for (let i = 0; i < 14; i += 1) neuTeil(2, KL.strich, 0.4 + state.vorn, 0.4 + Zf() * 0.8, -3 - 4 * Zf(), (Zf() - 0.3) * 5, 0.4, 0.05, [1, 0.93, 0.8], 1, 6);
      ton(fall ? "riss.sturz" : "riss.aufprall", { laut: 0.9 }, 0); zittern([40, 30, 80]);
    }
    if (state.phase === "zuschauen") return;
    clearStep(); stepTimer = window.setTimeout(finish, e.grund === "zeit" ? 60 : ENDE_MS + (e.grund === "loch" ? 300 : 0));
  }

  // --- Kulissen: Man hört, wo man ist – und durch den Riss, was drüben ist ---
  let klBrett = null, klReisst = null, klWelt = new Map();
  function kulissenAn() { kulissenAus(); klBrett = klang()?.kulisse?.("riss.brett", { laut: 0.3 }) || null; klReisst = klang()?.kulisse?.("riss.reisst", { laut: 0 }) || null; }
  // Solange gehalten wird, reisst es hörbar: Je länger, desto höher.
  function reissen(k) { klReisst?.laut?.(k > 0 ? 1 : 0); if (k > 0) klReisst?.setze?.(k); }
  function kulissenAus() { klBrett?.stop?.(); klReisst?.stop?.(); klBrett = klReisst = null; for (const k of klWelt.values()) k.stop?.(); klWelt = new Map(); }
  function weltKlang(id, laut) { let k = klWelt.get(id); if (!k) { if (laut <= 0) return; k = klang()?.kulisse?.(LUFT[id], { laut: 0 }); if (!k) return; klWelt.set(id, k); } k.laut?.(laut); }
  function kulissenTakt(S) {
    if (!klBrett) return; const offen = kern.offen(S) && !state.endet, r = S.riss; reissen(offen && r.haelt ? r.t / K.LANG + 0.01 : 0); const still = state.endet ? 0.12 : 1, hier = weltVon(S.welt).id, dort = weltVon(S.welt + 1).id;
    klBrett.laut?.(state.endet ? 0 : 0.26 + 0.02 * S.v);
    const d = offen ? 1 : 0; for (const w of WELT) weltKlang(w.id, (w.id === hier ? 0.62 * (1 - 0.65 * d) : w.id === dort ? 0.75 * d : 0) * still);
  }

  // ---------------------------------------------------------------------------
  // Handlungen und ihre Aufzeichnung
  // ---------------------------------------------------------------------------
  /*
   * Aufgezeichnet wird, wann gedrückt und wann losgelassen wurde. Ein Zug ist
   *   a   der Schritt, in dem er wirkt (120 je Sekunde)
   *   b   was: 0 Start, 1 Drücken, 2 Loslassen, 3 Schluss; im Multiplayer
   *       dazu, 4- und 262144-fach, wie viele Schritte (plus eins) die beiden
   *       vorigen Züge zurückliegen – dort werden Züge, die innert 40 ms
   *       kommen, zu einem, und einer kann verloren gehen
   *   c   die laufende Nummer (unter 4096), im Multiplayer dazu, 4096- und
   *       16384-fach, was die beiden vorigen waren
   */
  let liveMs = -9;
  function meldeZug(art) {
    if (state.phase !== "spiel" || state.stumm) return;
    const T = state.S.tick, nr = Math.min(4095, state.zugNr), [v1, v2] = state.zugVor; state.zugNr += 1; state.zugVor = [{ T, art }, v1];
    aufnahme?.zug(state.S.punkte, { a: T, b: art, c: nr });
    const live = window.LernappLiveSpiel; if (!shell?.live || !live?.zug || !live.gestartet?.()) return;
    const her = (v, von) => (v ? Math.min(65535, von - v.T + 1) : 0), ort = { a: T, b: art + 4 * (her(v1, T) + 65536 * (v2 ? her(v2, v1.T) : 0)), c: nr + 4096 * ((v1?.art || 0) + 4 * (v2?.art || 0)) }, ms = performance.now(), punkte = state.S.punkte;
    if (ms - liveMs < 2) window.setTimeout(() => live.zug(punkte, ort), 3); else { liveMs = ms; live.zug(punkte, ort); }
  }
  function nachTat(S) { ereignisse(S); if (S.punkte !== state.punkte && !state.demo) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); gegner?.takt(state.punkte); } }
  function handle(art) {
    if (state.phase !== "spiel" || state.endet || state.autopilot || !state.S) return false;
    const ok = kern.tu(state.S, art); if (ok) meldeZug(art); nachTat(state.S); return ok;
  }

  // ---------------------------------------------------------------------------
  // Drücken und Loslassen: Finger, Maus oder Leertaste, irgendwo im Bild
  // ---------------------------------------------------------------------------
  // Es zählt, was zuletzt gedrückt hat: Wer mit zwei Daumen abwechselt, muss
  // den ersten nicht vorher heben.
  let haelt = null;
  function druck(wer) { if (haelt !== null) handle(TU.AUS); haelt = wer; handle(TU.AN); }
  function los(wer = haelt) { if (haelt === null || wer !== haelt) return; haelt = null; handle(TU.AUS); }

  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.button > 0 || !canvas) return;
    if (state.phase === "bereit") { if (!shell.live && bereit) losGehts(); return; }
    if (state.phase !== "spiel" || state.endet) return;
    try { host.setPointerCapture?.(event.pointerId); } catch {}
    druck(event.pointerId);
  });
  window.addEventListener("pointerup", (event) => los(event.pointerId));
  window.addEventListener("pointercancel", (event) => los(event.pointerId));
  window.addEventListener("blur", () => los());
  document.addEventListener("visibilitychange", () => { if (document.hidden) los(); });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const TASTEN = new Set(["Space", "Enter", "ArrowUp", "ArrowDown", "ArrowRight", "KeyW"]);
  document.addEventListener("keydown", (event) => {
    if (!TASTEN.has(event.code) || event.ctrlKey || event.metaKey || event.altKey) return; const tag = document.activeElement?.tagName; if (tag === "INPUT" || tag === "BUTTON" || tag === "TEXTAREA" || tag === "A") return;
    if (state.phase === "spiel" && !state.endet) { event.preventDefault(); if (!event.repeat) druck(event.code); return; }
    if (!event.repeat && (event.code === "Space" || event.code === "Enter") && state.phase === "bereit" && !shell.live && bereit) { event.preventDefault(); losGehts(); }
  });
  document.addEventListener("keyup", (event) => los(event.code));

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function schritte(S, P) { if (P) for (const e of kern.pilot(S, P)) { if (kern.tu(S, e.art) && !state.demo) meldeZug(e.art); nachTat(S); } kern.schritt(S); if (S.ereignis.length || S.punkte !== state.punkte) nachTat(S); }
  function spielTakt(dt) {
    const S = state.S; state.rest = Math.min(state.rest + dt * HZ, 16);
    while (state.rest >= 1 && !S.aus) { state.rest -= 1; schritte(S, state.autopilot); }
    if (S.aus) state.rest = 0;
  }
  // Vor dem Start führt sich das Spiel selbst vor und zeigt, wann es drückt – nie vom Anfang an, sonst meint
  // man, die eigene Runde laufe schon. Geprüfte Läufe, still vorgespult: Zu sehen ist er erst in der
  // zweiten Welt, mit der dritten hinter dem Riss.
  const DEMO_SAATEN = [5, 6, 7], DEMO_S = 26, demoDa = () => demoOhne || (weltDa(1) && weltDa(2)); let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length), demoOhne = false;
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))); state.demo = { S, P: kern.pilotNeu({ guete: "perfekt", saat }), rest: 0, an: 0, aus: -9, bis: 0 };
    bildNeu(S); state.stumm = true; let da = 0; for (let n = 0; n < 6000 && !S.aus && da < 70; n += 1) { schritte(S, state.demo.P); if (S.welt) da += 1; } state.stumm = false;
    state.demo.bis = S.tick + DEMO_S * HZ; planen(S.welt, S.x); ladeEl?.remove(); ladeEl = null;
  }
  function demoTakt(dt) {
    if (!bereit || (!state.demo && !demoDa())) return; if (!state.demo || state.demo.S.aus || state.demo.S.tick > state.demo.bis) demoNeu();
    const D = state.demo; D.rest = Math.min(D.rest + dt * HZ, 16); while (D.rest >= 1 && !D.S.aus) { D.rest -= 1; const vor = D.S.an; schritte(D.S, D.P); if (D.S.an && !vor) { D.an = state.zeit; satzStellen(); } if (!D.S.an && vor) D.aus = state.zeit; }
    const an = D.S.an, lang = (an ? state.zeit : D.aus) - D.an > 0.17; if (!druckEl) return; druckEl.classList.toggle("ist-an", an); druckEl.classList.toggle("ist-da", an || state.zeit - D.aus < 0.45); druckEl.lastChild.textContent = lang ? "halten" : "kurz";
  }
  // Alles, was nur zum Bild gehört, auf Anfang
  function bildNeu(S) {
    Object.assign(state, { kick: 0, kickX: 0, kickY: 0, blitz: 0, flip: null, bauAb: null, pose: 0, poseVor: 0, poseSeit: -9, halt: 0, vorn: 0, sturzZeit: 0, bruch: 0, weltAb: new Map([[0, 0], [1, 0]]), schau: new Map(), plan: null, statt: new Map() });
    if (state.scherben) { B.gl?.deleteTexture(state.scherben.t); state.scherben = null; } for (const p of TEILE) p.leben = 0; zahlen = []; haelt = null; planen(S.welt, S.x);
  }

  function nebenbei(dt) {
    const S = lauf(); if (!S || !bereit) return; const n = S.welt, innen = kern.offen(S);
    state.kick = Math.max(0, state.kick - dt * 5.5); const k = state.kick * state.kick * 0.055; state.kickX = Math.sin(state.zeit * 91) * k; state.kickY = Math.cos(state.zeit * 77) * k;
    if (state.flip) { const F = state.flip, u = (state.zeit - F.t0) / KIPP_DAUER; F.wuchs = u <= 0 ? 0 : (0.25 * u + 0.75 * u * u * u) * (Math.max(L.breit, L.hoch) + 3); if (u >= 1) { state.flip = null; if (!state.demo) raeumen(n); } }
    if (state.endet) { state.sturzZeit += dt; if (state.bruch && state.sturzZeit >= state.bruch && !state.scherben) state.bruchSoll = true; }
    else {
      state.vorn += ((innen ? 0.55 : 0) - state.vorn) * Math.min(1, dt * (innen ? 7 : 3.5));
      planTakt(S); if (state.pose === 3 && state.zeit - state.poseSeit > 0.7) pose(0);
      // Erst wenn der Arm zu sehen war, duckt sie sich.
      if (state.pose === 1 && !S.riss?.haelt && state.zeit - state.poseSeit > 0.2) pose(2);
      // Fahrtwind, Funken an der Spitze, solange es reisst, und was aus dem
      // offenen Riss herüberweht
      if (Zf() < dt * 14) neuTeil(-2, KL.punkt, state.vorn - 0.7, 0.03, -S.v * 0.35, 0.3 + 0.4 * Zf(), 0.5, 0.07 + 0.07 * Zf(), weltVon(n).staub, 0.3, 0);
      const r = S.riss; if (innen && r.haelt && Zf() < dt * (ruhig() ? 12 : 55)) kantenFunken(r, 1 + Math.floor(Zf() * 2), weltVon(n + 1).licht, 1.1, true);
      if (innen && !ruhig() && Zf() < dt * 26) { const x = lerp(r.hinten, r.e, 0.1 + 0.8 * Zf()); neuTeil(0, KL.punkt, x - kameraX(), RISS.mitte + rissOben() * 0.9, Zf() - 0.5, 0.5 + 0.6 * Zf(), 0.7 + 0.5 * Zf(), 0.035 + 0.05 * Zf(), weltVon(n + 1).licht, 1, 0); }
    }
    if (!state.scherben) teileTakt(dt); kulissenTakt(S);
  }
  function takt(dt) {
    if (state.halt > 0) { const h = Math.min(state.halt, dt); state.halt -= h; dt -= h * 0.94; }
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    nebenbei(dt);
  }
  // Wird das Bild zäh, wird es gröber gerechnet – nie das Spiel langsamer.
  const STUFEN = [1, 0.85, 0.7, 0.55]; let stufe = 0;
  function gueteTakt(dt) {
    if (document.hidden || dt > 0.09 || dt <= 0) return; guete.mittel += (dt - guete.mittel) * 0.05; if (state.phase === "ende") return;
    if (guete.mittel > 1 / 47) { guete.zaeh += dt; guete.gut = 0; if (guete.zaeh > 1.2 && stufe < STUFEN.length - 1) { stufe += 1; guete.stufe = STUFEN[stufe]; guete.zaeh = 0; guete.mittel = 1 / 60; guete.war = true; } } else guete.zaeh = Math.max(0, guete.zaeh - dt);
  }
  function loop(now) { frame = window.requestAnimationFrame(loop); const roh = (now - last) / 1000, dt = clamp(roh, 0, 0.1); last = now; gueteTakt(roh); messen(); takt(dt); malen(); }
  function malen() {
    if (B.zwei) { zeichnenZwei(); return; } zeichnen();
    if (state.bruchSoll) { state.bruchSoll = false; if (B.gl && !B.weg) { scherbenBauen(...state.bruchOrt); state.blitz = ruhig() ? 0 : 0.55; ruck(1.2); if (state.grund === "loch") ton("riss.aufprall", { laut: 0.75 }, 0); zeichnen(); raeumen(0); ladeWelt(0); ladeWelt(1); } }
    state.blitz = Math.max(0, state.blitz - 0.07);
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Welt: Der Zufall hält die Saat
  // (geist.js, zuschauer), und aus demselben Drücken entsteht derselbe Lauf.
  let zugListe = [], zugNaechster = 0, zugAnker = -1, zugErwartet = 0, gesehenBis = -Infinity;
  function zugAuspacken(z) {
    const b = Math.max(0, Math.round(z.b || 0)), c = Math.max(0, Math.round(z.c || 0)), nr = c % 4096, alt = Math.floor(c / 4096), her = Math.floor(b / 4), d1 = her % 65536, d2 = Math.floor(her / 65536), l = [];
    if (d1 && d2 && nr > zugErwartet + 1) l.push({ nr: nr - 2, art: Math.floor(alt / 4), a: z.a - d1 - d2 + 2, t: z.t });
    if (d1 && nr > zugErwartet) l.push({ nr: nr - 1, art: alt % 4, a: z.a - d1 + 1, t: z.t });
    if (nr >= zugErwartet) { l.push({ nr, art: b % 4, a: z.a, t: z.t }); zugErwartet = nr + 1; } return l;
  }
  function zuegeAnwenden() { const S = state.S; while (zugNaechster < zugListe.length && zugListe[zugNaechster].a <= S.tick) { const e = zugListe[zugNaechster]; zugNaechster += 1; if (e.art) kern.tu(S, e.art); nachTat(S); } }
  function zuschauSchritt() { zuegeAnwenden(); if (!state.S.aus) kern.schritt(state.S); nachTat(state.S); }
  function gerechnet() { state.stumm = false; state.flip = null; state.bauAb = null; state.statt.clear(); raeumen(state.S.welt); ladeWelt(state.S.welt); ladeWelt(state.S.welt + 1); planen(state.S.welt, state.S.x); state.punkte = state.S.punkte; shell.setCount(state.punkte); }
  function neuAufbauen() { const bis = state.S.tick; state.stumm = true; state.S = kern.neuerLauf(state.S.W); state.endet = 0; zugNaechster = 0; bildNeu(state.S); while (state.S.tick < bis && !state.S.aus) zuschauSchritt(); gerechnet(); }
  function zuschauenTakt() {
    if (!zuschauer?.seit) return; const jetztMs = zuschauer.jetzt(); let spaet = false;
    for (const z of zuschauer.seit(gesehenBis, Infinity)) { gesehenBis = z.t; for (const e of zugAuspacken(z)) { zugListe.push(e); if (e.a < state.S.tick) spaet = true; } }
    if (spaet) { zugListe.sort((x, y) => x.nr - y.nr); neuAufbauen(); }
    while (zugAnker + 1 < zugListe.length && zugListe[zugAnker + 1].t <= jetztMs) zugAnker += 1;
    // Live gut eine Sekunde hinterher: Kommt ein Zug spät oder geht er verloren, bringt ihn erst der nächste mit –
    // mit weniger Abstand müsste von vorn gerechnet werden, und das Bild spränge.
    const anker = zugListe[zugAnker], verzug = zuschauer.live ? HZ * 1.1 : 3, ziel = Math.floor(anker ? anker.a + (jetztMs - anker.t) * (HZ / 1000) : jetztMs * (HZ / 1000)) - verzug;
    // Vorgespult: Bis kurz davor wird ohne Bild und Ton gerechnet.
    if (ziel - state.S.tick > HZ * 3) { state.stumm = true; for (let n = 0; n < 60000 && state.S.tick < ziel - HZ && !state.S.aus; n += 1) zuschauSchritt(); gerechnet(); }
    for (let n = 0; n < HZ * 3 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt();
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
    const platz = shell.el("div", "ris-platz"); feld = shell.el("div", "ris-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "ris-canvas"; canvas.setAttribute("aria-hidden", "true"); grafikAn(); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  function grafikAn() {
    let gl = null; if (!/[?&]ohnegl\b/.test(window.location.search)) { try { gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" }); } catch { gl = null; } }
    B.gl = gl; const gross = Math.max(window.screen?.width || 0, window.screen?.height || 0, window.innerWidth) * (window.devicePixelRatio || 1); B.gross = Boolean(gl) && Math.min(window.innerWidth, window.innerHeight) >= 700 && gross >= 1500 && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096;
    B.fern = B.gross && Math.min(window.screen?.width || window.innerWidth, window.screen?.height || window.innerHeight) * (window.devicePixelRatio || 1) > 1390;
    if (!gl) { B.zwei = canvas.getContext("2d", { alpha: false }); return; }
    B.max = gl.getParameter(gl.MAX_TEXTURE_SIZE); grafikBauen();
    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); B.weg = true; ziele = null; state.scherben = null; });
    canvas.addEventListener("webglcontextrestored", () => { B.weg = false; B.tex.clear(); B.laedt.clear(); teilUV.clear(); try { grafikBauen(); messen(true); } catch (fehler) { console.warn(fehler); return; } lade("kurier"); const n = lauf()?.welt || 0; ladeWelt(n); ladeWelt(n + 1); ladeWelt(n + 2); });
  }
  function grafikBauen() {
    const gl = B.gl; gl.getExtension("EXT_color_buffer_float"); B.pBild = programm(VS_BILD, FS_BILD); B.pGanz = programm(VS_VOLL, FS_GANZ);
    gl.useProgram(B.pBild.p); gl.uniform1i(B.pBild.u.b, 0); gl.useProgram(B.pGanz.p); ["uA", "uB", "bA", "bB", "uN"].forEach((n, i) => gl.uniform1i(B.pGanz.u[n], i));
    B.leer = gl.createVertexArray(); B.vao = gl.createVertexArray(); gl.bindVertexArray(B.vao); B.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, B.vb); gl.bufferData(gl.ARRAY_BUFFER, puffer.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
    const ib = gl.createBuffer(), ix = new Uint16Array(MAXQ * 6); for (let i = 0; i < MAXQ; i += 1) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); gl.bindVertexArray(null);
    B.klein = kleinBogen(); B.rausch = rauschen();
  }

  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel"; state.demo = null; state.rest = 0; ladeEl?.remove(); ladeEl = null; bildNeu(state.S); ladeWelt(0); ladeWelt(1); ladeWelt(2);
    shell.setPhase("play"); gegner?.los(); aufnahme?.los(); meldeZug(TU.START); kulissenAn(); zittern(8); ton("riss.hinein", { laut: 0.5 }, 0);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, zugNr: 0, zugVor: [], stumm: false }); if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {});
    bildNeu(state.S); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt ris-prompt", "Kurz drücken reisst ein kleines Loch auf, halten ein grosses. Erst wenn es zu ist, geht das nächste auf.");
    druckEl = shell.el("p", "ris-druck"); druckEl.setAttribute("aria-hidden", "true"); druckEl.append(shell.el("i"), shell.el("span", "", "kurz"));
    shell.play.append(promptEl, druckEl, buildPlatz());
    if (!bereit || !demoDa()) { ladeEl = shell.el("div", "ris-laden"); ladeEl.append(shell.el("div", "ris-balken")); feld.append(ladeEl); ladeStand(ladeAnteil); promptEl.hidden = !bereit; }
    messen(true); if (bereit) { ladeWelt(0); ladeWelt(1); ladeWelt(2); if (demoDa()) demoNeu(); }
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  let ladeAnteil = 0, alles = false, ersteBilder = null;
  function ladeStand(k) { ladeAnteil = k; const b = ladeEl?.firstChild; if (b) b.style.setProperty("--k", String(k)); }
  function ladeErste() {
    if (B.zwei) return ladeZwei(ladeStand);
    const l = [lade("kurier"), ...[0, 1].flatMap((n) => { const p = ladeWelt(n); void p; return weltBilder(n).map((x) => B.laedt.get(x)); })]; let da = 0; l.forEach((p) => p.then(() => { da += 1; ladeStand(da / l.length); })); return Promise.all(l);
  }
  const vorholen = (n) => Promise.all(weltBilder(n).map((x) => datei(B.gross && !wieLaden(x).klein ? `${x}-g` : x).catch(() => null)));
  function geladen() {
    // Ab jetzt startet ein Tipp die Runde; die Vorführung (demoTakt) beginnt, sobald die dritte Welt da ist.
    bereit = true; if (promptEl) promptEl.hidden = false;
    // Der Rest im Hintergrund, eine Welt nach der anderen. Von den späteren werden nur die
    // Dateien geholt; Speicher brauchen sie erst, wenn sie drankommen.
    if (!B.zwei) ladeWelt(2).then(() => { demoOhne = !weltDa(2); }).then(() => vorholen(3)).then(() => vorholen(4)).then(() => vorholen(5)).then(() => { alles = true; }); else alles = true;
  }

  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return;
    if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); };
    window.requestAnimationFrame(weiter);
  }
  // Woran es lag, mit dem Namen des Dings in seiner Welt
  const NAME = {
    eis: { wand: "in den Eisblock", breit: "in die eingefrorene Strassenbahn", loch: "ins Eisloch", haenger: "ins Fallgitter", pendel: "in die Eiskugel", renner: "in den Schneepflug", halde: "in den Haufen", kette: "in die Kette" },
    dschungel: { wand: "in den Baumgeist", breit: "in den Felsen", loch: "in den Wasserfall", haenger: "in die Fangblüte", pendel: "in die Stachelfrucht", renner: "in den Käfer", halde: "in den Haufen", kette: "in die Liane" },
    meer: { wand: "in die Säule", breit: "in den Marmorkopf", loch: "in den Tiefseegraben", haenger: "in den Anker", pendel: "in die Mine", renner: "in den Krebs", halde: "in den Haufen", kette: "in die Kette" },
    salz: { wand: "in den Schiffsbug", breit: "in die Container", loch: "ins Salzloch", haenger: "in die Kiste am Haken", pendel: "in die Schiffsglocke", renner: "ins Segelboot auf Rädern", halde: "in den Haufen", kette: "ins Tau" },
    neon: { wand: "in den Automaten", breit: "in den Imbisswagen", loch: "in den Schacht", haenger: "in den Leuchtfisch", pendel: "in den Lampion", renner: "in den Putzroboter", halde: "in den Haufen", kette: "ins Kabel" },
    morgen: { wand: "in den Bus", breit: "in den steinernen Löwen", loch: "in den Brunnen", haenger: "in die Ampel", pendel: "in den Reifen", renner: "ins Wildschwein", halde: "in den Haufen", kette: "in den Efeu" },
  };
  const WARUM = { spaet: "zu spät gedrückt", kurz: "der Riss war zu kurz", zu: "der letzte Riss war noch nicht zu", weit: "der Riss reichte bis ins nächste Hindernis" };
  function grundText() { const S = state.S, t = NAME[weltVon(S.welt).id][state.grund]; if (!t) return ""; return `${t[0].toUpperCase()}${t.slice(1)} ${state.grund === "loch" ? "gestürzt" : "gefahren"}: ${WARUM[S.warum] || WARUM.spaet}`; }
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep(); stopLoop(); kulissenAus(); if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (state.phase === "spiel" && !state.S.aus) { if (kern.tu(state.S, TU.SCHLUSS)) meldeZug(TU.SCHLUSS); state.grund = "zeit"; state.dauer = state.S.tick / HZ; }
    state.phase = "ende"; const S = state.S, punkte = S.punkte; state.punkte = punkte; shell.setCount(punkte);
    const geist = aufnahme?.ende(gegner?.ende(punkte) || null) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({
      label: "Punkte", points: punkte,
      rechnung: S.bonus ? [{ was: S.durch === 1 ? "1 Hindernis" : `${S.durch} Hindernisse`, punkte: S.durch }, { was: "Knapp gerissen", punkte: S.bonus - S.einzeln }, { was: "Ketten einzeln", punkte: S.einzeln }].filter((z) => z.punkte) : null,
      detail: [grundText(), `${Math.round(state.dauer || S.tick / HZ)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Riss", area: "geschwindigkeit", accent: "#2fb7c9", accentDark: "#134a5c", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "worldRift", fassung: "z4", zufall, zuege: true, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "worldRift", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z4", zufall }) || null; }
  startRun();
  ersteBilder = ladeErste().then(geladen);
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  window.addEventListener("resize", () => messen(true));
  window.addEventListener("orientationchange", () => messen(true));
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });

  // Die Welt als Text: die ersten Hindernisse – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const S = kern.neuerLauf(state.S.W), l = []; while (l.length < n) { for (const h of S.dinge) if (l.length < n) l.push(`${h.art} ${h.welt} ${h.x.toFixed(3)} ${h.w.toFixed(3)}`); S.dinge = []; S.x = S.bis; kern.nachlegen(S); } return l.join("\n"); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappRiss = {
    K, kern, state, L, B, takt, zeichnen: malen, losGehts, kursText, messen, druck, los, handle, kameraX,
    bereit: () => bereit, alles: () => alles, ladeWelt, weltDa, bildVon: (n) => weltVon(n).id, welten: () => WELT.map((w) => w.id), haelt: () => haelt,
    // Ein Bildpunkt lesen erzwingt das Rastern (für Zeitmessungen).
    fertigMalen: () => { const gl = B.gl; if (!gl) return 0; const p = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); return p[0]; },
    // Der eingebaute Pilot spielt (true, ein Name aus kern.GUETE oder { … }) oder die Hand (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
