/*
 * klavierzuegler.js – Klavierzügler.
 * ---------------------------------------------------------------------------
 * Ein Puppenhaus in echtem 3D: Hinter jedem Fenster liegt ein Zimmer, in dem
 * jemand wohnt. Davor hängt ein Balken an zwei Seilen, darauf steht ein
 * Konzertflügel auf Rollen – und zwei Zügelmänner ziehen ihn hinauf, immer
 * weiter, durch sechs Häuser, die übereinander stehen.
 *
 * Der Balken steigt von selbst (tempo(), je höher, desto schneller). Links
 * halten hebt das linke Ende, rechts halten das rechte (K.ZUG); beide Seiten
 * zusammen: Es geht schneller hinauf (K.BEIDE). Eine Neigung bleibt, bis man
 * gegenhält – und auf der Schräge rollt das Stück mit seiner ganzen Trägheit
 * zur tiefen Seite. Rollt es über das Ende hinaus (K.RAND), fällt es.
 *
 * Offene Fenster sind Löcher: Steht das Stück davor, fällt es in die falsche
 * Wohnung. In jedem fünften Stockwerk (K.GOLD_ALLE) winkt im goldenen Fenster
 * die Kundschaft: Wer das Stück davor bringt, liefert ab, bekommt ein
 * Trinkgeld – umso mehr, je rascher es ging – und das nächste Stück. Fass,
 * Badewanne, Standuhr und Käselaib rollen jedes auf seine Art (STUECKE).
 *
 * Punkte: jeder Meter einer, dazu die Trinkgelder.
 *
 * Alles kommt einzeln und an fester Stelle dazu (FEST, TERRASSE): offene
 * Fenster im 2. Stock, das goldene im 5., Rollläden im Takt im 8., die Tauben
 * im 11., die Böe im 16., das Seil, das nachgibt, im 21. Danach mischt die
 * Saat; stockBauen sucht dabei immer zuerst den Weg, den man rollen kann,
 * und stellt die offenen Fenster darum herum.
 *
 * Gerechnet wird in festen Schritten (K.TAKT_MS), nur mit Grundrechenarten
 * und Wurzeln: Dieselbe Saat (zufall.js) und dieselben Züge geben auf jedem
 * Gerät denselben Lauf. Gezogen wird auf den Schritt genau; die Aufzeichnung
 * (geist.js) fasst je drei Schritte (33 ms) in eine Probe: c hält für jeden
 * davon links und rechts als Bits, dazu 64, wenn hier Schluss war. a und b
 * sagen, wo das Stück ist (in Zentimetern). Wer einen Lauf anschaut, sieht
 * ihn daraus Schritt für Schritt neu entstehen.
 *
 * Das Bild (WebGL 2): Jedes Stockwerk ist ein einziges Netz, im Voraus
 * gebaut (stockSchritte, je Bild ein Fenster); die Muster und Papierfiguren
 * werden beim Laden einmal gemalt (musterMalen). Das Auge steht auf der Höhe
 * des Balkens: Dort decken sich Stück und Fenster genau, und in die Zimmer
 * darüber schaut man von unten hinein. Ohne WebGL zeichnet maleFlach ein
 * einfacheres Bild derselben Welt.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "klavierzuegler") return;

  const host = document.querySelector("#klz-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur das Haus – welche Fenster offen stehen und was am Balken
  // rüttelt. Funken, Staub und Schnee nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("pianoHoist") || {
    fest: false, neu() {}, zahl: Math.random, halte() {},
  };

  // --- Kern: Anfang ---
  // Der Kern: das Haus, der Balken, das Stück darauf und was sonst noch
  // daran rüttelt – ohne Bild und ohne Ton. Längen in Metern, Zeiten in
  // Sekunden; y wächst nach oben, x nach rechts, 0 ist die Mitte des Hauses.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt dauert 11 ms; die Aufzeichnung fasst EIN Schritte (33 ms)
      // in eine Probe – gezogen wird trotzdem auf den Schritt genau.
      TAKT_MS: 11, EIN: 3,
      // Der Balken: halb so lang ist er LH (Seil zu Seil 2 · LH). Rollt die
      // Mitte des Stücks weiter als RAND, fällt es herunter.
      LH: 3.6, RAND: 3.3, Y0: 1.35,
      // Die Seile: Von selbst steigt der Balken mit tempo(); das gezogene
      // Ende um ZUG schneller, das andere bleibt derweil zurück (RUHE mal
      // so schnell). Beide zusammen: BEIDE schneller.
      ZUG: 2.35, RUHE: 0.3, BEIDE: 1.7, SEIL_T: 0.045,
      // Schräger als NEIG (Höhe durch Länge) wird er nicht. Beim Gegenhalten
      // rastet er waagrecht kurz ein (RAST Sekunden) – sonst liesse er sich
      // kaum gerade stellen.
      NEIG: 0.4, RAST: 0.07,
      // Wie stark die Neigung das Stück zieht.
      G: 15.5,
      // Die Stockwerke: unten der Laden (EG hoch), dann jedes H hoch, das Sims
      // der Fenster SIMS über dem Boden, das Fenster FH hoch und 2 · FB breit.
      EG: 5.0, H: 3.6, SIMS: 0.85, FH: 2.0, FB: 0.76,
      // Vor einem offenen Fenster fällt das Stück hinein, solange seine Räder
      // zwischen Sims und BAND darüber sind und seine Mitte mindestens LUFT
      // innerhalb des Rahmens steht. Beim goldenen Fenster darf sie GOLD
      // ausserhalb sein.
      BAND: 1.1, LUFT: 0.1, GOLD: 0.06,
      // Jedes GOLD_ALLE-te Stockwerk wartet die Kundschaft; jedes TERR-te
      // beginnt mit einer Terrasse ohne Fenster ein neues Haus.
      GOLD_ALLE: 5, TERR: 10,
      // Die Lieferung: so lange (s) steht der Balken still, bis das nächste
      // Stück darauf steht.
      LIEFER_T: 1.25,
      // Das Trinkgeld: TG_MIN, dazu TG_ZEIT, das mit jeder Sekunde TG_WEG
      // kleiner wird, und TG_PLUS je Lieferung davor (bis TG_BIS).
      TG_MIN: 10, TG_ZEIT: 20, TG_WEG: 1.25, TG_PLUS: 2, TG_BIS: 10,
      // Die Tauben: AN Sekunden im Anflug, dann sitzen sie SITZ Sekunden und
      // ziehen ihr Ende mit TAUBEN m/s hinunter. Rollt das Stück näher als
      // SCHEU, fliegen sie auf.
      T_AN: 1.5, T_SITZ: 2.6, TAUBEN: 1.0, SCHEU: 1.5,
      // Die Böe: AN Sekunden Ansage, dann WEHT Sekunden mit BOEE m/s².
      B_AN: 1.4, B_WEHT: 1.9, BOEE: 1.25,
      // Das Seil: AN Sekunden knarrt es, dann gibt es um RUCK Meter nach.
      R_AN: 1.2, RUCK: 0.85, R_T: 0.14,
      // Die Fensterläden: eine Runde dauert LADEN0 … LADEN1 Sekunden, halb
      // offen, halb zu; so lange (s) klappern sie, bevor sie aufgehen.
      LADEN0: 3.4, LADEN1: 2.1, KLAPPERN: 0.55, SCHWING: 0.22,
      // Über D_BIS Stockwerke wird es schwerer.
      D_BIS: 46,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, t) => a + (b - a) * t;

    // Die Stücke. zug: wie leicht es ins Rollen kommt; brems: wie rasch es
    // ausrollt (je Sekunde); haft: was es braucht, bis es überhaupt rollt
    // (m/s²).
    const STUECKE = {
      fluegel: { zug: 1, brems: 0.85, haft: 0.26 },
      fass: { zug: 1.12, brems: 0.6, haft: 0.16 },
      wanne: { zug: 0.95, brems: 0.8, haft: 0.2, wasser: true },
      uhr: { zug: 0.9, brems: 0.95, haft: 0.3, kippt: true },
      kaese: { zug: 1.05, brems: 0.1, haft: 0.04 },
      ...(Z.STUECKE || {}),
    };
    // In dieser Folge kommen sie zuerst; danach würfelt die Welt.
    const FOLGE = ["fluegel", "fass", "wanne", "uhr", "kaese"];
    // Das Wasser in der Wanne: ein Pendel, das gegen die Wanne schwappt.
    const WASSER = { w2: 24, d: 1.1, k: 0.62 };
    // Die Standuhr: Steht der Balken schräger als AB, neigt sie sich; zurück
    // geht es von selbst. Bei 1 kippt sie um.
    const UHR = { ab: 0.17, auf: 9, zu: 3 };

    // -------------------------------------------------------------------------
    // Schwierigkeit
    // -------------------------------------------------------------------------
    // Wie schwer ein Stockwerk ist: 0 unten, 1 nach D_BIS.
    const schwere = (k) => clamp((k - 2) / (K.D_BIS - 2), 0, 1);
    // Wie schnell der Balken von selbst steigt (m/s), in der Höhe y.
    const TEMPO = Z.TEMPO || [[0, 0.95], [20, 1.12], [60, 1.45], [130, 2.0], [200, 2.8], [300, 4.8], [400, 8], [520, 14]];
    function tempo(y) {
      const h = Math.max(0, y - K.Y0);
      for (let i = 1; i < TEMPO.length; i += 1) {
        if (h < TEMPO[i][0]) return lerp(TEMPO[i - 1][1], TEMPO[i][1], (h - TEMPO[i - 1][0]) / (TEMPO[i][0] - TEMPO[i - 1][0]));
      }
      return TEMPO[TEMPO.length - 1][1];
    }

    // -------------------------------------------------------------------------
    // Die Welt
    // -------------------------------------------------------------------------
    // Drei Arten, wie die Fenster eines Stockwerks stehen. Zusammen decken sie
    // jede Stelle des Balkens: Wer stehen bleibt, steht bald vor einem.
    const ACHSEN = {
      drei: [-2.25, 0, 2.25],
      vier: [-2.88, -0.96, 0.96, 2.88],
      zwei: [-1.6, 1.6],
      keine: [],
    };
    const boden = (k) => (k <= 0 ? 0 : K.EG + (k - 1) * K.H);
    const stockBei = (y) => (y < K.EG ? 0 : 1 + Math.floor((y - K.EG) / K.H));

    // Was zuerst und allein kommt, an fester Stelle (Stockwerk → was).
    const FEST = {
      1: { achsen: "drei", offen: [] },
      2: { achsen: "drei", offen: [1] },
      3: { achsen: "vier", offen: [] },
      4: { achsen: "drei", offen: [0] },
      5: { achsen: "drei", gold: 1, offen: [] },
      6: { achsen: "vier", offen: [] },
      7: { achsen: "drei", offen: [1] },
      8: { achsen: "drei", offen: [], laden: [1] },
      9: { achsen: "vier", offen: [1, 2] },
      12: { achsen: "vier", offen: [0, 3] },
      16: { achsen: "vier", offen: [], ereignis: "boee" },
    };
    // Die Terrassen: 11 bringt die Tauben, 21 das Seil, das nachgibt.
    const TERRASSE = { 11: "taube", 21: "ruck" };

    function neueWelt(rnd) {
      const W = { rnd, st: [], p: 0, stuecke: [...FOLGE], ruhe: 0, lang: new Array(13).fill(0) };
      weltBis(W, 12);
      return W;
    }

    // Wo die Mitte eines Stücks im Stockwerk sicher ist: die Lücken zwischen
    // den offenen Fenstern (und denen mit Läden).
    function luecken(xs) {
      const l = [...xs].sort((a, b) => a - b);
      const weit = K.FB - K.LUFT;
      const aus = [];
      let a = -K.RAND + 0.25;
      for (const x of l) {
        if (x - weit > a) aus.push([a, x - weit]);
        a = Math.max(a, x + weit);
      }
      if (K.RAND - 0.25 > a) aus.push([a, K.RAND - 0.25]);
      return aus;
    }

    // Aus einer Auswahl offener Fenster: die nächste brauchbare Lücke vom Weg
    // aus – [Ziel, Strecke, Breite] oder null.
    function wegDurch(p, xs, breite) {
      let best = null;
      for (const [a, b] of luecken(xs)) {
        const w = b - a;
        if (w < breite) continue;
        const rand = Math.min(w / 2, breite * 0.5);
        const z = clamp(p, a + rand, b - rand);
        const d = Math.abs(z - p);
        if (!best || d < best[1]) best = [z, d, w];
      }
      return best;
    }

    // Das nächste Stockwerk: zuerst der Weg (wo man durchkommt und wie weit
    // man dafür rollen muss), dann die Fenster darum herum.
    function stockBauen(W, k) {
      const z = W.rnd;
      const d = schwere(k);
      const y0 = boden(k);
      const S = { k, y0, d, art: "ruhe", achsen: "drei", fenster: [], ereignis: null, eSeite: 0, p: W.p, saat: Math.floor(z() * 1e9) };
      const f = FEST[k];
      const terrasse = k > 1 && k % K.TERR === 1;
      const seite = z() < 0.5 ? -1 : 1;
      let offen = [], laden = [], goldNr = -1;
      if (k === 0) { S.art = "eg"; S.achsen = "keine"; W.st.push(S); return S; }

      // Wie weit das Stück bis zum nächsten Stockwerk rollen kann (m), und wie
      // breit eine Lücke mindestens ist.
      const t = K.H / (tempo(y0) + 0.55);
      const reich = clamp(0.42 * t * t, 0.62, 2.6) * lerp(0.78, 1, d);
      const breite = lerp(1.25, 0.56, d);

      if (terrasse) {
        S.art = "terrasse";
        S.achsen = "keine";
        W.ruhe = 0;
      } else if (f) {
        S.achsen = f.achsen;
        const xs = ACHSEN[f.achsen];
        offen = seite < 0 ? f.offen.map((i) => xs.length - 1 - i) : [...f.offen];
        if (f.laden) laden = [...f.laden];
        if (f.gold !== undefined) goldNr = f.gold;
        S.art = goldNr >= 0 ? "gold" : laden.length ? "laeden" : offen.length ? "offen" : "ruhe";
      } else if (k % K.GOLD_ALLE === 0) {
        // Das goldene Fenster: zu erreichen, aber nicht immer dort, wo man
        // schon steht. Später stehen daneben offene.
        S.art = "gold";
        S.achsen = z() < 0.6 ? "drei" : "vier";
        const xs = ACHSEN[S.achsen];
        const alle = xs.map((x, i) => i);
        const l = alle.filter((i) => Math.abs(xs[i] - W.p) <= Math.max(reich * 1.15, 1.3));
        const w = l.length ? l : alle.sort((a, b) => Math.abs(xs[a] - W.p) - Math.abs(xs[b] - W.p)).slice(0, 1);
        goldNr = w[Math.floor(z() * w.length)];
        for (let i = 0; i < xs.length; i += 1) if (Math.abs(i - goldNr) === 1 && z() < lerp(-0.1, 0.8, d)) offen.push(i);
        // Wer nicht liefert, kommt auch vorbei.
        while (offen.length && !wegDurch(W.p, offen.map((i) => xs[i]), breite * 0.9)) offen.pop();
      } else {
        // Sonst: aus allen Mustern die brauchbaren, und davon eines – meist
        // eines, das zum Rollen zwingt.
        const wurf = z();
        const ruhe = W.ruhe > 0 || wurf < lerp(0.24, 0.06, d);
        W.ruhe = Math.max(0, W.ruhe - 1);
        S.achsen = ["drei", "vier", "drei", "vier", "zwei"][Math.floor(z() * 5)];
        const xs = ACHSEN[S.achsen];
        const moeglich = [];
        for (let m = 1; m < 1 << xs.length; m += 1) {
          const sind = xs.filter((x, i) => m & (1 << i));
          const w = wegDurch(W.p, sind, breite);
          if (!w || w[1] > reich) continue;
          // Wie gern: Es soll zwingen, und später sollen mehr offen sein.
          const n = sind.length;
          // Und wo lange keines mehr offen war, eher: Sitzenbleiben lohnt nie.
          let alt = 0;
          for (let j = 0; j < 13; j += 1) if (sind.some((x) => Math.abs(x - (j - 6) * 0.5) < K.FB - K.LUFT)) alt += Math.max(0, W.lang[j] - 2);
          const gern = (1 + 0.3 * alt) * (w[1] > 0.12 ? lerp(2.2, 3.4, d) : 0.45) * (n === 1 ? lerp(1.2, 0.35, d) : n === 2 ? 1 : lerp(0.15, 1.5, d)) * (0.5 + w[1] / reich);
          moeglich.push([m, gern]);
        }
        let r = z() * moeglich.reduce((s, m) => s + m[1], 0);
        if (!ruhe && moeglich.length) {
          let m = moeglich[moeglich.length - 1][0];
          for (const [mm, g] of moeglich) { r -= g; if (r <= 0) { m = mm; break; } }
          offen = xs.map((x, i) => i).filter((i) => m & (1 << i));
          S.art = "offen";
          // Ein Teil davon hat Läden, die im Takt auf- und zugehen.
          if (k > 12) for (const i of [...offen]) if (z() < lerp(0.22, 0.4, d)) { laden.push(i); offen = offen.filter((j) => j !== i); S.art = "laeden"; }
        }
      }
      // Was am Balken rüttelt: Tauben, Böen, ein Seil, das nachgibt.
      if (f?.ereignis) S.ereignis = f.ereignis;
      else if (TERRASSE[k]) S.ereignis = TERRASSE[k];
      else if (k > 11 && !f && k % K.GOLD_ALLE !== 1) {
        const l = ["taube"];
        if (k > 16) l.push("boee");
        if (k > 21) l.push("ruck");
        if (z() < lerp(0.16, 0.5, d)) S.ereignis = l[Math.floor(z() * l.length)];
      }
      if (S.ereignis) S.eSeite = z() < 0.5 ? -1 : 1;

      const xs = ACHSEN[S.achsen];
      const runde = lerp(K.LADEN0, K.LADEN1, d);
      S.fenster = xs.map((x, i) => {
        const art = i === goldNr ? "gold" : offen.includes(i) ? "offen" : laden.includes(i) ? "laden" : "zu";
        const F = { x, y0: y0 + K.SIMS, art, nr: i, k, leben: Math.floor(z() * 1e6), runde: 0, phase: 0 };
        if (art === "laden") { F.runde = runde * (0.92 + 0.16 * z()); F.phase = z(); }
        return F;
      });
      for (let j = 0; j < 13; j += 1) W.lang[j] = S.fenster.some((F) => (F.art === "offen" || F.art === "laden") && Math.abs(F.x - (j - 6) * 0.5) < K.FB - K.LUFT) ? 0 : W.lang[j] + 1;
      // Wo man danach steht: in der Lücke – oder vor dem goldenen Fenster.
      if (goldNr >= 0) W.p = xs[goldNr];
      else {
        const w = wegDurch(W.p, S.fenster.filter((F) => F.art === "offen" || F.art === "laden").map((F) => F.x), Math.min(breite, 0.5));
        if (w) W.p = w[0];
      }
      S.p = W.p;
      // Nach einer Lieferung steht das neue Stück in der Mitte: Das nächste
      // Stockwerk ist ruhig.
      if (goldNr >= 0) { W.ruhe = 1; W.p = lerp(W.p, 0, 0.5); }
      W.st.push(S);
      return S;
    }
    function weltBis(W, k) { while (W.st.length <= k) stockBauen(W, W.st.length); }
    // Welches Stück als n-tes auf den Balken kommt: aus einer eigenen, festen
    // Folge – nicht aus dem Zufall der Stockwerke. Sonst sähe, wer öfter
    // liefert, ein anderes Haus.
    function stueckNr(W, n) {
      while (W.stuecke.length <= n) {
        const i = W.stuecke.length;
        const l = FOLGE.filter((s) => s !== W.stuecke[i - 1]);
        W.stuecke.push(l[(i * 7 + Math.floor(i / 3)) % l.length]);
      }
      return W.stuecke[n];
    }

    // Wie weit ein Laden offen ist (0 zu, 1 offen) – und ob er gerade
    // klappert, weil er gleich aufgeht.
    function ladenOffen(F, ms) {
      let u = ms / 1000 / F.runde + F.phase;
      u -= Math.floor(u);
      const s = K.SCHWING / F.runde;
      if (u < 0.5) return Math.min(1, u / s);
      return Math.max(0, 1 - (u - 0.5) / s);
    }
    function ladenKlappert(F, ms) {
      let u = ms / 1000 / F.runde + F.phase;
      u -= Math.floor(u);
      return u > 1 - K.KLAPPERN / F.runde;
    }
    // Fällt etwas in dieses Fenster?
    const istLoch = (F, ms) => F.art === "offen" || (F.art === "laden" && ladenOffen(F, ms) > 0.6);

    // -------------------------------------------------------------------------
    // Der Lauf
    // -------------------------------------------------------------------------
    function neuerLauf(W) {
      return {
        W, tick: 0, ms: 0, aus: false, verlust: null, ereignis: [], kopie: false,
        // Der Balken: die beiden Enden und wie schnell sie steigen.
        yl: K.Y0, yr: K.Y0, vl: 0, vr: 0, rast: 0, l: false, r: false,
        // Das Stück: wo seine Mitte steht (x), wie schnell es rollt; das Wasser
        // in der Wanne (wq, wv); wie schräg die Standuhr steht (kipp).
        stueck: "fluegel", nr: 0, x: 0, v: 0, wq: 0, wv: 0, kipp: 0,
        // Unterwegs zur Kundschaft (Sekunden, die noch fehlen).
        liefert: 0, lieferung: null, goldK: -1,
        // Was am Balken rüttelt.
        taube: null, boee: null, ruck: null, kE: 0, wind: 0,
        lieferungen: 0, trinkgeld: 0, seit: 0,
        hoch: K.Y0, punkte: 0,
      };
    }
    const mitte = (S) => (S.yl + S.yr) / 2;
    const neigung = (S) => (S.yr - S.yl) / (2 * K.LH);
    // Wie hoch der Balken an der Stelle x ist.
    const hoeheBei = (S, x) => mitte(S) + neigung(S) * x;
    // Was die nächste Lieferung jetzt brächte.
    const trinkgeld = (S) => Math.floor(K.TG_MIN + Math.max(0, K.TG_ZEIT - K.TG_WEG * S.seit) + K.TG_PLUS * Math.min(S.lieferungen, K.TG_BIS));

    function sturz(S, wie, F = null) {
      if (S.aus) return;
      S.aus = true;
      S.verlust = { wie, x: S.x, y: hoeheBei(S, S.x), v: S.v, n: neigung(S), F };
      S.ereignis.push({ art: "sturz", wie, F });
    }

    function liefern(S, F) {
      const tg = trinkgeld(S);
      const alt = S.stueck;
      S.goldK = F.k;
      S.lieferungen += 1;
      S.trinkgeld += tg;
      S.liefert = K.LIEFER_T;
      S.nr += 1;
      S.stueck = stueckNr(S.W, S.nr);
      S.lieferung = { F, alt, x: S.x, y: hoeheBei(S, S.x), v: S.v, neu: S.stueck };
      S.ereignis.push({ art: "lieferung", F, tg, alt, neu: S.stueck });
      S.x = 0; S.v = 0; S.wq = 0; S.wv = 0; S.kipp = 0; S.seit = 0;
      S.taube = null; S.boee = null; S.ruck = null; S.wind = 0;
    }

    // Was mit dem Stockwerk kommt, in dem der Balken eben ankommt.
    function rauf(S) {
      const k = stockBei(mitte(S));
      while (S.kE < k) {
        S.kE += 1;
        weltBis(S.W, S.kE + 8);
        const st = S.W.st[S.kE];
        S.ereignis.push({ art: "stock", k: S.kE });
        const e = st.ereignis;
        if (!e || S[e] || S.liefert > 0) continue;
        S[e] = { t: 0, s: st.eSeite, da: false };
        S.ereignis.push({ art: `${e}An`, s: st.eSeite });
      }
    }

    // Ein Schritt; l, r: ob links, ob rechts gezogen wird.
    function schritt(S, l, r) {
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      if (S.ereignis.length) S.ereignis = [];
      if (S.aus) return;
      if (l !== S.l) { S.l = l; S.ereignis.push({ art: l ? "zieht" : "laesst", s: -1 }); }
      if (r !== S.r) { S.r = r; S.ereignis.push({ art: r ? "zieht" : "laesst", s: 1 }); }
      const nVor = neigung(S);
      if (S.liefert > 0) {
        // Der Balken steht, legt sich waagrecht, und das nächste Stück kommt
        // am Haken herunter.
        S.liefert -= DT;
        const m = mitte(S), n = nVor * (1 - Math.min(1, DT * 7));
        S.yl = m - n * K.LH; S.yr = m + n * K.LH;
        S.vl *= 0.8; S.vr *= 0.8;
        if (S.liefert <= 0) { S.liefert = 0; S.yl = m; S.yr = m; S.lieferung = null; S.ereignis.push({ art: "aufgesetzt", stueck: S.stueck }); }
        return;
      }
      S.seit += DT;

      // --- Was am Balken rüttelt ---
      let zl = 0, zr = 0;
      if (S.taube) {
        const T = S.taube;
        T.t += DT;
        if (!T.da && T.t >= K.T_AN) { T.da = true; S.ereignis.push({ art: "taubeDa", s: T.s }); }
        if (T.da) {
          if (T.t >= K.T_AN + K.T_SITZ || S.x * T.s > K.LH - K.SCHEU) { S.ereignis.push({ art: "taubeWeg", s: T.s }); S.taube = null; }
          else if (T.s < 0) zl -= K.TAUBEN; else zr -= K.TAUBEN;
        }
      }
      S.wind = 0;
      if (S.boee) {
        const B = S.boee;
        B.t += DT;
        if (!B.da && B.t >= K.B_AN) { B.da = true; S.ereignis.push({ art: "boeeDa", s: B.s }); }
        if (B.da) {
          const u = B.t - K.B_AN;
          if (u >= K.B_WEHT) S.boee = null;
          else S.wind = B.s * K.BOEE * Math.min(1, u / 0.25, (K.B_WEHT - u) / 0.35);
        }
      }
      if (S.ruck) {
        const R = S.ruck;
        R.t += DT;
        if (R.t >= K.R_AN) {
          if (!R.da) { R.da = true; S.ereignis.push({ art: "ruckDa", s: R.s }); }
          if (R.t >= K.R_AN + K.R_T) S.ruck = null;
          else if (R.s < 0) zl -= K.RUCK / K.R_T; else zr -= K.RUCK / K.R_T;
        }
      }

      // --- Die Seile ---
      const u = tempo(mitte(S));
      let sl = u, sr = u;
      if (l && r) { sl += K.BEIDE; sr += K.BEIDE; } else if (l) { sl += K.ZUG; sr *= K.RUHE; } else if (r) { sr += K.ZUG; sl *= K.RUHE; }
      const a = Math.min(1, DT / K.SEIL_T);
      S.vl += (sl - S.vl) * a;
      S.vr += (sr - S.vr) * a;
      let dl = (S.vl + zl) * DT, dr = (S.vr + zr) * DT;
      if (S.rast > 0) { S.rast -= DT; const m = (dl + dr) / 2; dl = m; dr = m; }
      S.yl += dl;
      S.yr += dr;
      let n = neigung(S);
      // Gegenhalten über die Waagrechte: Sie rastet kurz ein.
      if (l !== r && ((r && nVor < -0.004 && n >= 0) || (l && nVor > 0.004 && n <= 0))) {
        const m = mitte(S);
        S.yl = m; S.yr = m; n = 0;
        S.rast = K.RAST;
        S.ereignis.push({ art: "waagrecht" });
      }
      if (n > K.NEIG || n < -K.NEIG) {
        n = clamp(n, -K.NEIG, K.NEIG);
        const m = mitte(S);
        S.yl = m - n * K.LH; S.yr = m + n * K.LH;
      }

      // --- Das Stück rollt ---
      const P = STUECKE[S.stueck];
      let kraft = (-K.G * P.zug * n) / Math.sqrt(1 + n * n) + S.wind;
      if (P.wasser) {
        // Das Wasser schwappt gegen die Fahrt und schiebt die Wanne nach.
        S.wv += (-WASSER.w2 * S.wq - WASSER.d * S.wv - kraft * 0.8) * DT;
        S.wq += S.wv * DT;
        kraft += WASSER.k * WASSER.w2 * S.wq;
      }
      if (P.kippt) {
        const zu = Math.abs(n) - UHR.ab;
        if (zu > 0) S.kipp += (n < 0 ? 1 : -1) * zu * UHR.auf * DT;
        else S.kipp -= S.kipp * Math.min(1, UHR.zu * DT);
        if (Math.abs(S.kipp) >= 1) { sturz(S, "uhr"); return; }
      }
      if (S.v === 0) {
        if (Math.abs(kraft) > P.haft) S.v = (kraft - (kraft > 0 ? P.haft : -P.haft)) * DT;
      } else {
        const v0 = S.v;
        S.v += (kraft - P.brems * S.v - (S.v > 0 ? P.haft : -P.haft)) * DT;
        if (v0 * S.v < 0 && Math.abs(kraft) <= P.haft) S.v = 0;
      }
      S.x += S.v * DT;
      if (Math.abs(S.x) > K.RAND) { sturz(S, S.x < 0 ? "links" : "rechts"); return; }

      rauf(S);
      // --- Die Fenster ---
      const y = hoeheBei(S, S.x);
      const k = stockBei(y);
      if (k >= 1) {
        weltBis(S.W, k + 6);
        const h = y - boden(k) - K.SIMS;
        if (h >= 0 && h <= K.BAND) {
          for (const F of S.W.st[k].fenster) {
            if (F.art === "zu") continue;
            const dx = Math.abs(S.x - F.x);
            if (F.art === "gold") {
              if (dx < K.FB + K.GOLD && S.goldK !== k) { liefern(S, F); break; }
            } else if (dx < K.FB - K.LUFT && istLoch(F, S.ms)) { sturz(S, F.art, F); return; }
          }
        }
      }
      const m = mitte(S);
      if (m > S.hoch) S.hoch = m;
      S.punkte = Math.floor(S.hoch - K.Y0 + 1e-9) + S.trinkgeld;
    }

    // Eine Kopie des Laufs, um vorauszurechnen. Das Haus teilen sich beide.
    function klon(S) {
      return { ...S, ereignis: [], taube: S.taube ? { ...S.taube } : null, boee: S.boee ? { ...S.boee } : null, ruck: S.ruck ? { ...S.ruck } : null };
    }

    return {
      K, DT, STUECKE, FOLGE, ACHSEN, UHR, clamp, lerp, schwere, tempo, boden, stockBei, neueWelt, weltBis, stueckNr, luecken,
      ladenOffen, ladenKlappert, istLoch, neuerLauf, mitte, neigung, hoeheBei, trinkgeld, sturz, schritt, klon,
    };
  }
  // --- Kern: Ende ---

  // --- Pilot: Anfang ---
  // Der eingebaute Pilot (Vorführung, Prüfskripte): Er sucht sich über die
  // nächsten Stockwerke den Weg mit dem wenigsten Rollen, will dort ein
  // Tempo, für das Tempo eine Neigung und zieht am Seil, bis sie stimmt. Mit
  // verzug, vor und streu spielt er wie ein Mensch: Er sieht alles zu spät,
  // rechnet es nur halb voraus und greift daneben.
  function pilotBauen(kern) {
    const { K, DT } = kern;
    const N = 25;
    const ORT = Array.from({ length: N }, (_, j) => -3 + j * 0.25);
    const wuerfel = (saat) => { let a = saat >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
    const pilotNeu = (o = {}) => {
      const { saat = 1, ...rest } = o;
      return {
        r: wuerfel(saat * 31 + 7), spur: [], naechste: 0, soll: [false, false], k: -1, fehl: 0, lesen: 0, kennt: new Set(), ziel: 0, plan: 0,
        // verzug: so spät sieht er (s); vor: wie gut er das ausgleicht (0 … 1);
        // takt: so oft entscheidet er; k1, k2: wie forsch; tot: so genau stellt
        // er die Neigung; streu…: wie ungenau er schätzt (Ort, Tempo, Dauer);
        // weit: so viele Stockwerke schaut er voraus; neu: so lange (s) liest er
        // etwas, was er zum ersten Mal sieht; gold: will er liefern; eile: wie
        // gern er mit beiden Händen zieht.
        verzug: 0, vor: 1, takt: 0.03, k1: 2.2, k2: 0.18, vMax: 3.2, nMax: 0.36, tot: 0.02, streuX: 0, streuV: 0, streuT: 0, streuN: 0, weit: 4, neu: 0, gold: true, eile: 0,
        ...rest,
      };
    };
    const gauss = (P) => { let s = 0; for (let i = 0; i < 6; i += 1) s += P.r(); return (s - 3) / 0.7071; };

    // Wohin: auf einem Raster von 25 cm die Folge über die nächsten P.weit
    // Stockwerke, die am wenigsten kostet.
    function wohin(S, P, k, x, y) {
      const vy = kern.tempo(y) + 0.5;
      let kost = null;
      for (let i = P.weit - 1; i >= 0; i -= 1) {
        const st = S.W.st[k + i];
        const loch = st.fenster.filter((F) => F.art === "offen" || F.art === "laden");
        const g = P.gold && S.goldK !== st.k ? st.fenster.find((F) => F.art === "gold") : null;
        const c = new Array(N).fill(0);
        for (let j = 0; j < N; j += 1) {
          let m = 9;
          for (const F of loch) m = Math.min(m, Math.abs(ORT[j] - F.x) - K.FB);
          c[j] = m < 0 ? 60 - 20 * m : m < 0.4 ? 14 * (0.4 - m) * (0.4 - m) : 0;
          if (Math.abs(ORT[j]) > 2.6) c[j] += 2 * (Math.abs(ORT[j]) - 2.6);
          if (g) c[j] += Math.min(1.2, 2.2 * Math.abs(ORT[j] - g.x));
          if (kost && !(g && Math.abs(ORT[j] - g.x) < 0.5)) {
            let b = 1e9;
            for (let q = 0; q < N; q += 1) b = Math.min(b, kost[q] + (4 * (ORT[q] - ORT[j]) * (ORT[q] - ORT[j]) * vy) / K.H);
            c[j] += b;
          }
        }
        kost = c;
      }
      const T0 = Math.max(0.35, (kern.boden(k) + K.SIMS - y) / vy);
      let best = x, bk = 1e9;
      for (let j = 0; j < N; j += 1) {
        // Beim gefassten Vorsatz bleibt er lieber.
        const c = kost[j] + ((ORT[j] - x) * (ORT[j] - x)) / T0 + 0.5 * Math.min(1, Math.abs(ORT[j] - P.plan));
        if (c < bk) { bk = c; best = ORT[j]; }
      }
      P.plan = best;
      return best;
    }

    // Was er in diesem Schritt zieht: [links, rechts].
    function ziel(S, P) {
      const t = S.tick * DT;
      const n1 = kern.neigung(S);
      if (S.liefert > 0) { P.spur.length = 0; P.plan = 0; P.soll = [false, false]; P.naechste = 0; return P.soll; }
      P.spur.push([S.x, S.v, n1, kern.hoeheBei(S, S.x)]);
      const nV = Math.round(P.verzug / DT);
      if (P.spur.length > nV + 2) P.spur.shift();
      if (t < P.naechste) return P.soll;
      const [x0, v0, n0, y] = P.spur[Math.max(0, P.spur.length - 1 - nV)];
      const st0 = kern.STUECKE[S.stueck];
      const G = K.G * st0.zug;
      const nn = n0 + (n1 - n0) * P.vor;
      let v = v0 + ((-G * (n0 + nn)) / 2 - v0 * st0.brems) * P.verzug * P.vor;
      v += gauss(P) * P.streuV * (0.3 + Math.abs(v));
      const x = x0 + ((v0 + v) / 2) * P.verzug * P.vor + gauss(P) * P.streuX * 0.5;
      let k = Math.max(1, kern.stockBei(y));
      if (y - kern.boden(k) - K.SIMS > K.BAND) k += 1;
      kern.weltBis(S.W, k + P.weit + 1);
      if (k !== P.k) {
        P.k = k;
        P.fehl = gauss(P) * P.streuX;
        for (const F of S.W.st[Math.min(k + 1, S.W.st.length - 1)].fenster) if (F.art !== "zu" && !P.kennt.has(F.art)) { P.kennt.add(F.art); P.lesen = t + P.neu; }
      }
      P.ziel = t < P.lesen ? x : wohin(S, P, k, x, y) + P.fehl * 0.5;
      const vd = kern.clamp(P.k1 * (P.ziel - x), -P.vMax, P.vMax);
      const lim = st0.kippt ? Math.min(P.nMax, 0.165) : P.nMax;
      const nd = kern.clamp(-P.k2 * (vd - v) + (S.wind / G) * (P.vor > 0.7 ? 1 : 0.6), -lim, lim);
      const f = nd - (nn + gauss(P) * P.streuN);
      let s = f > P.tot ? [false, true] : f < -P.tot ? [true, false] : [false, false];
      if (s[0] === s[1] && P.eile && Math.abs(P.ziel - x) < 0.35 && Math.abs(v) < 0.4 && P.r() < P.eile) s = [true, true];
      // So lange zieht er, bis die Neigung stimmen müsste.
      const rate = (K.ZUG + kern.tempo(y) * (1 - K.RUHE)) / (2 * K.LH);
      P.naechste = t + (s[0] !== s[1] ? Math.min(0.45, Math.max(0.03, Math.abs(f) / rate + gauss(P) * P.streuT)) : P.takt * (0.7 + 0.6 * P.r()));
      if (P.verzug === 0) P.naechste = Math.min(P.naechste, t + P.takt);
      P.soll = s;
      return s;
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
  const STURZ_MS = 1250;          // so lange sieht man den Sturz, bevor die Tafel kommt
  const AUS = 64;                 // in der Aufzeichnung: hier war Schluss
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.klavierzuegler", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    endet: 0,               // die Bildzeit, zu der es endete
    dauer: 0,               // die Spielzeit (ms), zu der es endete
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    probe: 0,               // die Bits der laufenden Probe
    vor: { yl: 0, yr: 0, x: 0, kipp: 0 },             // einen Schritt zuvor – fürs Bild dazwischen
    orte: { y: K.Y0, n: 0, x: 0, kipp: 0 },           // was das Bild gerade zeigt
    roll: 0,                // wie weit sich ein rundes Stück gedreht hat
    mann: [{ zug: 0, angst: 0, hub: 0 }, { zug: 0, angst: 0, hub: 0 }],
    schilder: [],           // «+24», das aufsteigt
    stoss: 0,               // Rütteln
    feder: 0, federV: 0,    // der Balken federt nach (nur im Bild)
    verlust: null,          // wie es endete, fürs Bild
    taubeWeg: null,         // Tauben auf und davon
    hakenWeg: 0,
    krach: 0, krachX: 0, krachY: 0,
    schwenkX: 0, schwenkY: 0,
    blitz: 0, blitzT: 4,
    windBild: 0,
    geister: [],
    einflug: 0,             // beim ersten Laden: Das Bild gleitet am Haus herunter (s)
    neuling: true,
    beruehrung: false,      // Finger (true) oder Tasten – für den Satz vor dem Start
    fuge: 0,                // über welche Fuge des Balkens es zuletzt rollte
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
    autopilotArt: {},
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let hud = null;
  let gl = null;
  let g = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klWind = null;
  let klRollen = null;
  let ersteRunde = true;

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }
  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // ---------------------------------------------------------------------------
  // Steuerung: zwei Seiten, beliebig viele Finger, dazu die Tasten
  // ---------------------------------------------------------------------------
  const finger = new Map();
  const tasten = { links: false, rechts: false };
  // Ein kurzer Tipp, der zwischen zwei Schritten beginnt und endet, zählt
  // trotzdem einen Schritt lang.
  const tipp = { links: false, rechts: false };
  const haelt = (seite) => {
    if (tasten[seite]) return true;
    for (const s of finger.values()) if (s === seite) return true;
    return false;
  };
  function druecken(seite, kennung = "taste") {
    if (state.phase === "zuschauen" || state.phase === "ende" || state.endet) return;
    if (kennung === "taste") tasten[seite] = true; else finger.set(kennung, seite);
    tipp[seite] = true;
    if (state.phase === "bereit" && !shell.live) losGehts();
  }
  function loslassen(seite, kennung = "taste") {
    if (kennung !== "taste") finger.delete(kennung);
    else if (seite) tasten[seite] = false;
    else { tasten.links = false; tasten.rechts = false; }
  }
  function allesLos() {
    finger.clear();
    tasten.links = false; tasten.rechts = false; tipp.links = false; tipp.rechts = false;
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o, pause = 60) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }
  // Der Balken ist die Klaviatur: links tief, rechts hoch, fünf Töne je
  // Oktave – so klingt auch wildes Rollen wie ein Lauf.
  const LEITER = [0, 2, 4, 7, 9];
  function noteBei(x) {
    const i = clamp(Math.round((x / K.LH) * 7) + 7, 0, 14);
    return 50 + LEITER[i % 5] + 12 * Math.floor(i / 5);
  }
  // Was ein Ruck aus dem Stück holt.
  function klimpern(S, laut) {
    const h = 1 + 0.35 * (S.x / K.LH);
    if (S.stueck === "fluegel") ton("klavierzuegler.klimpern", { laut: laut * 1.2, note: noteBei(S.x) }, 55);
    else if (S.stueck === "wanne") ton("klavierzuegler.schwappen", { laut: laut * 0.8, hoehe: 0.8 + 0.2 * h }, 120);
    else if (S.stueck === "uhr") ton("klavierzuegler.glocke", { laut: laut * 0.7, hoehe: h }, 90);
    else ton("klavierzuegler.poltern", { laut: laut * 0.9, hoehe: S.stueck === "fass" ? 0.6 * h : 1.1 * h }, 70);
  }
  // Der Absturz: Krach – und beim Flügel alle Saiten auf einmal, tief unten
  // zuerst, dann nachklingend nach oben.
  const AKKORD = [36, 43, 48, 55, 60, 63, 67, 74, 75, 86];
  function schlussakkord(art) {
    const K1 = klang();
    ton("klavierzuegler.krach", { laut: 1 }, 0);
    if (art === "wanne") ton("klavierzuegler.schwappen", { laut: 1, hoehe: 0.8 }, 0);
    AKKORD.forEach((h, i) => { if (art === "fluegel" || i % 3 === 0) window.setTimeout(() => K1?.ton?.("klavierzuegler.klimpern", { laut: 1 - i * 0.05, note: h }), i * 24 + (i > 5 ? i * 22 : 0)); });
  }
  function kulisseAn() {
    kulisseAus();
    klWind = klang()?.kulisse?.("klavierzuegler.wind", { laut: 0 }) || null;
    klRollen = klang()?.kulisse?.("klavierzuegler.rollen", { laut: 0 }) || null;
  }
  function kulisseAus() {
    klWind?.stop(); klRollen?.stop();
    klWind = null; klRollen = null;
  }
  function klangTakt() {
    if (!klWind && !klRollen) return;
    const S = state.S, laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const w = clamp(0.2 + S.hoch / 260 + Math.abs(state.windBild) * 0.7, 0, 1);
    klWind?.setze?.(laeuft ? w : 0); klWind?.laut?.(laeuft ? 0.14 + 0.4 * w : 0);
    const v = laeuft && !S.lieferung ? clamp(Math.abs(S.v) / 3, 0, 1) : 0;
    klRollen?.setze?.(v); klRollen?.laut?.(v < 0.04 ? 0 : 0.15 + 0.6 * v);
  }

  // ---------------------------------------------------------------------------
  // Was es zu sehen gibt, wenn etwas geschieht
  // ---------------------------------------------------------------------------
  const wenige = (n) => (ruhig() ? Math.ceil(n / 3) : n);
  const NOTE = ["#ffe08a", "#ffffff", "#ffc3a0", "#c6f1ff"];
  function staub(x, y, z, n, kraft = 1, c = "#e8d8c0") { for (let i = 0; i < wenige(n); i += 1) teil(2, x + streu(0.3 * kraft), y + Math.random() * 0.15, z + streu(0.2), streu(1.4 * kraft), 0.3 + Math.random() * 0.9 * kraft, streu(0.4) + 0.2, 0.5 + Math.random() * 0.6, 0.12 + 0.12 * kraft * Math.random(), c, { luft: 2.4, dreh: streu(1.5), a: 0.55 }); }
  function noten(x, y, n, kraft = 1) { for (let i = 0; i < wenige(n); i += 1) teil(Math.random() < 0.6 ? 4 : 13, x + streu(0.5), y + 0.8 + Math.random() * 0.5, 1.2, streu(1.1 * kraft), 1.2 + Math.random() * 1.6 * kraft, 0.2, 0.7 + Math.random() * 0.5, 0.13 + Math.random() * 0.07, NOTE[Math.floor(Math.random() * 4)], { luft: 1, fest: streu(0.4), dreh: streu(1) }); }
  function konfetti(x, y, z, n) { for (let i = 0; i < wenige(n); i += 1) teil(10, x + streu(0.8), y + streu(0.6), z, streu(3.6), 2 + Math.random() * 4, 0.4 + Math.random() * 1.4, 1 + Math.random() * 0.8, 0.045 + Math.random() * 0.04, ["#e63946", "#ffd23f", "#2a9d8f", "#ff9ec4", "#6fb7ff"][i % 5], { fall: 6, luft: 1.6, dreh: streu(9) }); }
  function funkeln(x, y, z, n, c = "#ffe49a", kraft = 1) { for (let i = 0; i < wenige(n); i += 1) teil(1, x + streu(0.7 * kraft), y + streu(0.7 * kraft), z, streu(1.2 * kraft), streu(1.2 * kraft) + 0.4, 0.2, 0.3 + Math.random() * 0.6, 0.1 + Math.random() * 0.16, c, { luft: 1.4, add: 1, dreh: streu(3) }); }
  const TRUEMMER = { fluegel: ["#fffdf4", "#15121c", "#e0a63a"], fass: ["#a8683a", "#7a4526", "#565262"], wanne: ["#fbfbff", "#cfe6f4", "#e2b04a"], uhr: ["#7a3f1e", "#5a2c14", "#e2b04a"], kaese: ["#ffd447", "#eab22c", "#ffe27a"] };
  // Der Krach: Trümmer, Tasten und Noten, Staub, ein Lichtblitz.
  function zerschellen(art, x, y, z, vor) {
    const c = TRUEMMER[art];
    for (let i = 0; i < wenige(26); i += 1) teil(art === "fluegel" && i % 3 === 0 ? 11 : 12, x + streu(0.5), y + Math.random() * 0.4, z, streu(3.6) + (vor ? 0 : x > 0 ? -1.5 : 1.5), 4 + Math.random() * 7, vor ? 1.5 + Math.random() * 3 : 0.4 + Math.random(), 1.2 + Math.random() * 0.5, 0.1 + Math.random() * 0.15, c[i % 3], { fall: 12, dreh: streu(12) });
    if (art === "wanne") for (let i = 0; i < wenige(18); i += 1) teil(14, x + streu(0.5), y, z, streu(4), 3 + Math.random() * 6, 1, 0.9 + Math.random() * 0.4, 0.09 + Math.random() * 0.08, "#8fe3ff", { fall: 12, fest: 0 });
    noten(x, y, art === "fluegel" ? 14 : 4, 2.4);
    staub(x, y, z, 14, 2.6);
    state.krach = ruhig() ? 0.3 : 0.72; state.krachX = x; state.krachY = y;
    state.stoss = 1;
  }

  function ereignisse(S) {
    for (let i = 0; i < S.ereignis.length; i += 1) {
      const e = S.ereignis[i];
      if (e.art === "zieht") {
        // Jeder Zug gibt dem Balken einen Ruck, und das Stück klimpert.
        state.mann[e.s < 0 ? 0 : 1].hub = 1;
        handTakt(e.s < 0 ? "links" : "rechts");
        klimpern(S, 0.34);
      } else if (e.art === "waagrecht") {
        ton("klavierzuegler.poltern", { laut: 0.22, hoehe: 1.5 }, 60);
      } else if (e.art === "stock") {
        if (e.k > 1 && e.k % K.TERR === 1) { ton("klavierzuegler.glocke", { laut: 0.6 }, 0); funkeln(0, kern.mitte(S) + 2.5, 0.8, 10, "#ffe9b0", 3); }
      } else if (e.art === "taubeAn") ton("klavierzuegler.tauben", { laut: 0.5 }, 0);
      else if (e.art === "taubeDa") { ton("klavierzuegler.tauben", { laut: 0.35, hoehe: 0.8 }, 0); state.federV -= 0.6; state.feder += 0; }
      else if (e.art === "taubeWeg") {
        state.taubeWeg = { s: e.s, weg: 0 };
        ton("klavierzuegler.tauben", { laut: 0.6, hoehe: 1.15 }, 0);
        const x = e.s * 3, y = kern.hoeheBei(S, x);
        for (let n = 0; n < wenige(9); n += 1) teil(3, x + streu(0.4), y + 0.3, BZ + 0.4, streu(1.2), 0.8 + Math.random(), 0.3, 1 + Math.random() * 0.7, 0.09 + Math.random() * 0.05, "#e6ebf5", { fall: 1.4, luft: 1.6, dreh: streu(3) });
      } else if (e.art === "boeeAn") ton("klavierzuegler.boee", { laut: 0.65 }, 0);
      else if (e.art === "ruckAn") ton("klavierzuegler.knarren", { laut: 0.75 }, 0);
      else if (e.art === "ruckDa") {
        ton("klavierzuegler.aufsetzen", { laut: 0.8, hoehe: 0.8 }, 0); klimpern(S, 0.7);
        state.stoss = Math.max(state.stoss, 0.45); kids()?.vibrate?.(20);
        const x = e.s * 3.86, y = kern.hoeheBei(S, x) + 1.6;
        for (let n = 0; n < wenige(12); n += 1) teil(9, x, y + streu(0.5), BZ + 0.25, streu(1.8), streu(1.8), 0.4, 0.4 + Math.random() * 0.4, 0.12, "#e9cf9a", { luft: 2, dreh: streu(9) });
      } else if (e.art === "lieferung") {
        const L = S.lieferung;
        state.schilder.push({ text: `+${e.tg}`, x: e.F.x, y: e.F.y0 + 1.7, l: 1.5, max: 1.5 });
        ton("klavierzuegler.lieferung", { laut: 0.85 }, 0);
        konfetti(e.F.x, e.F.y0 + 1.1, 0.3, 34); funkeln(e.F.x, e.F.y0 + 1, 0.5, 14, "#ffe08a", 1.4); noten(L.x, L.y, 5);
        state.krach = ruhig() ? 0.15 : 0.4; state.krachX = e.F.x; state.krachY = e.F.y0 + 1;
        kids()?.vibrate?.([12, 30, 18]);
        state.roll = 0;
      } else if (e.art === "aufgesetzt") {
        state.hakenWeg = 0.7; state.federV = -1.5; state.roll = 0;
        ton("klavierzuegler.aufsetzen", { laut: 0.7 }, 0); klimpern(S, 0.6);
        staub(0, kern.mitte(S), BZ + 0.3, 8, 1.1);
        kids()?.vibrate?.(16);
      } else if (e.art === "sturz") sturz(e.wie, e.F);
    }
  }

  // Beim Rollen: an jeder Fuge ein Ton, beim Umkehren ein Ruck.
  function rollenHoeren(S, vVor) {
    if (S.lieferung) return;
    const f = Math.round(S.x / 0.45);
    if (f !== state.fuge) { state.fuge = f; if (Math.abs(S.v) > 0.25) klimpern(S, clamp(0.1 + Math.abs(S.v) * 0.16, 0, 0.6)); }
    const d = S.v - vVor;
    if (vVor * S.v < 0 && Math.abs(d) > 0.02) state.fuge = f;
    const R = S.stueck === "fass" ? FASS_R : KAESE_R;
    state.roll += (S.v * kern.DT) / R;
    // Funken aus den Rollen, wenn es schnell geht.
    if (Math.abs(S.v) > 2.1 && !ruhig() && Math.random() < 0.3) teil(9, S.x - Math.sign(S.v) * 0.6, kern.hoeheBei(S, S.x) + 0.04, BZ + 0.38, -S.v * 0.5 + streu(0.5), 0.6 + Math.random(), 0.2, 0.2 + Math.random() * 0.2, 0.08, "#ffcf70", { add: 1, fall: 6, fest: 0 });
    if (S.stueck === "wanne" && Math.abs(S.wq) > 0.075 && Math.random() < 0.25) teil(14, S.x + Math.sign(S.wq) * 0.7, kern.hoeheBei(S, S.x) + 0.85, BZ + streu(0.2), Math.sign(S.wq) * (0.6 + Math.random()), 1.4 + Math.random(), 0.2, 0.6, 0.05 + Math.random() * 0.04, "#a8ecff", { fall: 8, fest: 0 });
  }

  // Es ist aus: über das Ende hinaus, in ein offenes Fenster – oder die
  // Standuhr ist gekippt.
  function sturz(wie, F) {
    if (state.endet) return;
    const S = state.S;
    // In der Aufzeichnung steht, dass hier Schluss war.
    if (state.phase === "spiel") gegner?.takt(state.punkte, { ...ortVon(S), c: state.probe | AUS });
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = wie;
    const o = S.verlust || { x: S.x, y: kern.hoeheBei(S, S.x), v: S.v, n: kern.neigung(S) };
    const fenster = wie === "offen" || wie === "laden";
    state.verlust = { wie: fenster ? "fenster" : wie === "uhr" ? "uhr" : "rand", F, t: 0, weg: fenster ? 0.42 : 9, x: o.x, y: o.y, z: BZ, vx: o.v, vy: fenster ? 0 : wie === "uhr" ? 1.2 : 0.4, vz: wie === "uhr" ? 1.4 : 0, rz: Math.atan(o.n) - S.kipp * 0.5, rx: 0, dz: 0, geknallt: false };
    ton("klavierzuegler.fall", { laut: 0.7 }, 0); klimpern(S, 0.8);
    kids()?.vibrate?.([20, 60, 90]);
    if (fenster && bild.ok) {
      // Das Licht geht an, und der Schläfer steht im Bett.
      if (bild.zimmer) weg(bild.zimmer.B);
      const N = netzNeu(700), Z = ZIMMER[F.wer ?? 0];
      raum(N, F.x, K.SIMS, 1, Z.wand, F.leben >> 4, 0.015); MOEBEL.lampe(N, F.x + 0.3, K.SIMS, Z);
      papier(N, 9, F.x > 0 ? F.x - 0.28 : F.x + 0.28, K.SIMS + 0.12, -1.35, 1.5, 1, 0.9);
      bild.zimmer = { k: F.k, B: hoch(N) };
    }
    if (state.phase === "zuschauen") return;
    allesLos();
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }

  function verlustTakt(dt) {
    const V = state.verlust, S = state.S;
    if (!V) return;
    V.t += dt;
    if (V.wie === "fenster") {
      // Es kippt über das Sims nach hinten hinein.
      const u = clamp(V.t / 0.4, 0, 1), w = u * u;
      V.x += (V.F.x - V.x) * Math.min(1, dt * 14); V.z = BZ - 1.75 * w; V.rx = -1.5 * w; V.rz *= 1 - Math.min(1, dt * 8); V.y += dt * (u < 0.35 ? 0.9 : -0.6);
      if (!V.geknallt && V.t > 0.36) { V.geknallt = true; schlussakkord(S.stueck); zerschellen(S.stueck, V.F.x, V.F.y0 + 0.5, 0.25, true); kids()?.vibrate?.(60); }
      return;
    }
    const auf = V.wie === "uhr" && V.t < 0.3;
    if (auf) { V.rz += (V.rz >= 0 ? 1 : -1) * dt * 4; V.x += V.vx * dt; return; }
    // Dicht am Ende hinunter, damit es im Bild bleibt.
    V.vx *= Math.exp(-dt * 3.5); if (V.wie === "rand" && Math.abs(V.x) > 3.75) V.x += (Math.sign(V.x) * 3.75 - V.x) * Math.min(1, dt * 6);
    V.vy -= 21 * dt; V.x += V.vx * dt; V.y += V.vy * dt; V.z += (0.8 + V.vz) * dt;
    V.rz -= Math.sign(V.vx || 1) * dt * 3.4; V.rx += dt * 1.6;
    // Unten – auf der Strasse oder unter dem Bildrand – kracht es.
    const boden = Math.max(cam.unten + state.schwenkY - 0.3, 0);
    if (!V.geknallt && V.y < boden) { V.geknallt = true; V.weg = 0; schlussakkord(S.stueck); zerschellen(S.stueck, clamp(V.x, cam.wx - cam.breit / 2 + 0.6, cam.wx + cam.breit / 2 - 0.6), boden + 0.3, 1.4, false); kids()?.vibrate?.(80); }
  }

  // ---------------------------------------------------------------------------
  // Das Bild: ein Puppenhaus in echtem 3D (WebGL 2)
  // ---------------------------------------------------------------------------
  // Eine einzige Sorte Ecken für alles: Ort, Normale (dazu: leuchtet selbst),
  // Farbe (dazu: Deckung), Lage im Muster, und vier kleine Zahlen: welches
  // Muster, wie sehr es flattert (Vorhänge), wie sehr es wiegt (Leute), wie
  // sehr es glänzt. Jedes Stockwerk ist ein einziges Netz, das einmal gebaut
  // und dann nur noch gezeichnet wird – ein Aufruf je Stockwerk.
  const M = { putz: 0, ziegel: 1, holz: 2, schindel: 3, streifen: 4, damast: 5, punkte: 6, fliesen: 7, parkett: 8, quader: 9, leute: 10, dinge: 14, zeichen: 15, funken: 16, laub: 17, stadt: 18, wolke: 19, pflaster: 20, schild: 21, sterne: 22, tiere: 23 };
  const MUSTER_N = 24, MUSTER_PX = 512;

  // --- Rechnen mit 4×4-Tafeln (spaltenweise, wie WebGL sie will) ---
  const eins = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  function mal(o, a, b) {
    for (let c = 0; c < 4; c += 1) {
      const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      for (let r = 0; r < 4; r += 1) o[c * 4 + r] = a[r] * b0 + a[r + 4] * b1 + a[r + 8] * b2 + a[r + 12] * b3;
    }
    return o;
  }
  // Ort, dann gedreht um z (und y, x), dann vergrössert.
  function lage(o, x, y, z, rz = 0, s = 1, ry = 0, rx = 0) {
    const cz = Math.cos(rz), sz = Math.sin(rz), cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
    o[0] = s * cz * cy; o[1] = s * sz * cy; o[2] = -s * sy; o[3] = 0;
    o[4] = s * (cz * sy * sx - sz * cx); o[5] = s * (sz * sy * sx + cz * cx); o[6] = s * cy * sx; o[7] = 0;
    o[8] = s * (cz * sy * cx + sz * sx); o[9] = s * (sz * sy * cx - cz * sx); o[10] = s * cy * cx; o[11] = 0;
    o[12] = x; o[13] = y; o[14] = z; o[15] = 1;
    return o;
  }

  const hexe = new Map();
  function farbe(h) {
    if (typeof h !== "string") return h;
    let c = hexe.get(h);
    if (!c) { c = [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; hexe.set(h, c); }
    return c;
  }
  const misch = (a, b, t) => { const p = farbe(a), q = farbe(b); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]; };
  const dunkler = (a, f) => { const p = farbe(a); return [p[0] * f, p[1] * f, p[2] * f]; };

  // --- Der Baukasten: sammelt Ecken und Dreiecke ---
  const ECKE = 28;
  function netzNeu(cap = 6000) {
    let buf = new ArrayBuffer(cap * ECKE);
    let f = new Float32Array(buf), i8 = new Int8Array(buf), u8 = new Uint8Array(buf), i16 = new Int16Array(buf);
    const idx = [], glas = [];
    const N = {
      n: 0, idx, glas,
      c: [1, 1, 1], a: 1, e: 0, m: 0, fl: 0, wi: 0, gl: 0, uv: 1, t: null, durch: false,
      // Wie das Nächste aussieht: Farbe, Muster, leuchtet, glänzt.
      stil(c, m = 0, e = 0, gl = 0, uv = 1) { N.c = farbe(c); N.m = m; N.e = e; N.gl = gl; N.uv = uv; N.a = 1; N.fl = 0; N.wi = 0; N.durch = false; return N; },
      ecke(x, y, z, nx, ny, nz, u, v, h = 1, fl = N.fl) {
        if (N.n >= cap) {
          cap *= 2;
          const b2 = new ArrayBuffer(cap * ECKE);
          new Uint8Array(b2).set(u8);
          buf = b2; f = new Float32Array(buf); i8 = new Int8Array(buf); u8 = new Uint8Array(buf); i16 = new Int16Array(buf);
        }
        const T = N.t;
        if (T) {
          const X = T[0] * x + T[4] * y + T[8] * z + T[12], Y = T[1] * x + T[5] * y + T[9] * z + T[13], Zz = T[2] * x + T[6] * y + T[10] * z + T[14];
          const q = 1 / (Math.hypot(T[0], T[1], T[2]) || 1);
          const a = (T[0] * nx + T[4] * ny + T[8] * nz) * q, b = (T[1] * nx + T[5] * ny + T[9] * nz) * q, c = (T[2] * nx + T[6] * ny + T[10] * nz) * q;
          x = X; y = Y; z = Zz; nx = a; ny = b; nz = c;
        }
        const i = N.n, o = i * 7, k = i * ECKE;
        f[o] = x; f[o + 1] = y; f[o + 2] = z;
        i8[k + 12] = nx * 127; i8[k + 13] = ny * 127; i8[k + 14] = nz * 127; i8[k + 15] = N.e * 127;
        u8[k + 16] = Math.min(255, N.c[0] * h * 255); u8[k + 17] = Math.min(255, N.c[1] * h * 255); u8[k + 18] = Math.min(255, N.c[2] * h * 255); u8[k + 19] = N.a * 255;
        i16[i * 14 + 10] = u * 1024; i16[i * 14 + 11] = v * 1024;
        u8[k + 24] = N.m; u8[k + 25] = fl * 255; u8[k + 26] = N.wi * 255; u8[k + 27] = N.gl * 255;
        N.n += 1;
        return i;
      },
      drei(a, b, c) { (N.durch ? glas : idx).push(a, b, c); },
      // Vier Ecken (gegen den Uhrzeiger, von vorn gesehen): a unten links, b
      // unten rechts, c oben rechts, d oben links. h: Helligkeit je Ecke.
      vier(a, b, c, d, u0 = 0, v0 = 0, u1 = 1, v1 = 1, h = null) {
        let nx = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]);
        let ny = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]);
        let nz = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
        const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        const p = N.ecke(a[0], a[1], a[2], nx, ny, nz, u0, v0, h ? h[0] : 1);
        N.ecke(b[0], b[1], b[2], nx, ny, nz, u1, v0, h ? h[1] : 1);
        N.ecke(c[0], c[1], c[2], nx, ny, nz, u1, v1, h ? h[2] : 1);
        N.ecke(d[0], d[1], d[2], nx, ny, nz, u0, v1, h ? h[3] : 1);
        N.drei(p, p + 1, p + 2); N.drei(p, p + 2, p + 3);
        return N;
      },
      // Eine Fläche nach vorn (z), mit dem Muster im Massstab der Welt.
      wand(x0, y0, x1, y1, z, h = null) {
        if (x1 <= x0 || y1 <= y0) return N;
        const s = 1 / N.uv;
        return N.vier([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], x0 * s, y0 * s, x1 * s, y1 * s, h);
      },
      // Ein Kasten; ohne: Seiten, die niemand sieht (v h l r o u).
      kasten(x0, y0, z0, x1, y1, z1, ohne = "h", h0 = 1, h1 = 1) {
        const s = 1 / N.uv;
        const H = [h0, h0, h1, h1];
        if (!ohne.includes("v")) N.vier([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], x0 * s, y0 * s, x1 * s, y1 * s, H);
        if (!ohne.includes("h")) N.vier([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], x0 * s, y0 * s, x1 * s, y1 * s, H);
        if (!ohne.includes("l")) N.vier([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], z0 * s, y0 * s, z1 * s, y1 * s, H);
        if (!ohne.includes("r")) N.vier([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], z0 * s, y0 * s, z1 * s, y1 * s, H);
        if (!ohne.includes("o")) N.vier([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], x0 * s, z0 * s, x1 * s, z1 * s, [h1, h1, h1, h1]);
        if (!ohne.includes("u")) N.vier([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], x0 * s, z0 * s, x1 * s, z1 * s, [h0, h0, h0, h0]);
        return N;
      },
      // Gedrechselt um die Achse y: prof = [[r, y], …] von unten nach oben;
      // von … bis in Umdrehungen (0 zeigt nach vorn).
      dreh(cx, cy, cz, prof, n = 12, von = 0, bis = 1) {
        const p0 = N.n;
        for (let i = 0; i <= n; i += 1) {
          const w = (von + ((bis - von) * i) / n) * TAU;
          const s = Math.sin(w), c = Math.cos(w);
          for (let j = 0; j < prof.length; j += 1) {
            const a = prof[Math.max(0, j - 1)], b = prof[Math.min(prof.length - 1, j + 1)];
            const dy = b[1] - a[1], dr = b[0] - a[0], l = Math.hypot(dy, dr) || 1;
            N.ecke(cx + s * prof[j][0], cy + prof[j][1], cz + c * prof[j][0], (s * dy) / l, -dr / l, (c * dy) / l, (i / n) * 2, prof[j][1] / N.uv, prof[j][2] ?? 1);
          }
        }
        const m = prof.length;
        for (let i = 0; i < n; i += 1) for (let j = 0; j < m - 1; j += 1) { const a = p0 + i * m + j, b = a + m; N.drei(a, b, b + 1); N.drei(a, b + 1, a + 1); }
        return N;
      },
      kugel(cx, cy, cz, r, n = 10, sy = 1) {
        const p = [];
        const m = Math.max(4, Math.round(n * 0.6));
        for (let j = 0; j <= m; j += 1) { const w = (j / m) * Math.PI; p.push([Math.max(1e-4, Math.sin(w) * r), -Math.cos(w) * r * sy]); }
        return N.dreh(cx, cy, cz, p, n);
      },
      // Eine runde Scheibe nach vorn (z), Muster von (u0, v0) bis (u1, v1).
      scheibe(cx, cy, z, r, n = 20, u0 = 0, v0 = 0, u1 = 1, v1 = 1, h = 1, hr = h) {
        const m = N.ecke(cx, cy, z, 0, 0, 1, (u0 + u1) / 2, (v0 + v1) / 2, h);
        for (let i = 0; i <= n; i += 1) {
          const w = (i / n) * TAU, c = Math.cos(w), s = Math.sin(w);
          N.ecke(cx + c * r, cy + s * r, z, 0, 0, 1, (u0 + u1) / 2 + (c * (u1 - u0)) / 2, (v0 + v1) / 2 + (s * (v1 - v0)) / 2, hr);
          if (i) N.drei(m, m + i, m + i + 1);
        }
        return N;
      },
      // Eine Platte mit krummem Umriss (von oben gesehen, [[x, z], …] gegen den
      // Uhrzeiger), von y0 bis y1; die Mitte (mx, mz) sieht jede Ecke.
      platte(um, y0, y1, mx, mz, unten = true) {
        const n = um.length;
        for (let i = 0; i < n; i += 1) {
          const a = um[i], b = um[(i + 1) % n];
          N.vier([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]);
        }
        for (const [y, o] of unten ? [[y1, 1], [y0, -1]] : [[y1, 1]]) {
          const m = N.ecke(mx, y, mz, 0, o, 0, 0.5, 0.5);
          for (let i = 0; i <= n; i += 1) { const a = um[i % n]; N.ecke(a[0], y, a[1], 0, o, 0, a[0] / N.uv, a[1] / N.uv); if (i) { if (o > 0) N.drei(m, m + i, m + i + 1); else N.drei(m, m + i + 1, m + i); } }
        }
        return N;
      },
      daten: () => new Uint8Array(buf, 0, N.n * ECKE),
    };
    return N;
  }

  // --- Die Schattierer ---
  const VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 a_pos; layout(location=1) in vec4 a_nor; layout(location=2) in vec4 a_col; layout(location=3) in vec2 a_uv; layout(location=4) in vec4 a_ext;
  uniform mat4 u_vp, u_mod; uniform float u_zeit, u_wind;
  out vec3 v_pos, v_nor; out vec4 v_col; out vec2 v_uv; out vec2 v_le; flat out float v_m;
  void main() {
    vec3 p = a_pos;
    float f = a_ext.y / 255.0;
    if (f > 0.0) {
      float w = p.x * 4.0 + p.y * 3.1 - u_zeit * 5.5;
      p.z += f * (0.18 * sin(w) + 0.1 * sin(w * 1.9 + 1.0));
      p.x += f * (0.1 * sin(w * 0.8 + 2.0) + 0.5 * u_wind);
      p.y += f * 0.07 * sin(w * 1.3);
    }
    float g = a_ext.z / 255.0;
    float gz = a_ext.w / 255.0;
    if (g > 0.0) { p.x += g * 0.09 * sin(u_zeit * 5.0 + gz * 40.0); p.y += g * 0.1 * abs(sin(u_zeit * 5.0 + gz * 23.0)); gz = 0.0; }
    vec4 q = u_mod * vec4(p, 1.0);
    v_pos = q.xyz; v_nor = mat3(u_mod) * a_nor.xyz; v_col = a_col; v_uv = a_uv / 1024.0; v_le = vec2(a_nor.w, gz); v_m = a_ext.x;
    gl_Position = u_vp * q;
  }`;
  const FS = `#version 300 es
  precision highp float; precision mediump sampler2DArray;
  in vec3 v_pos, v_nor; in vec4 v_col; in vec2 v_uv; in vec2 v_le; flat in float v_m;
  uniform sampler2DArray u_bild; uniform vec3 u_auge, u_sonne, u_sonneF, u_oben, u_unten, u_lampe, u_lampeF, u_dunst, u_glut; uniform float u_dunstK, u_blitz; uniform vec4 u_ton;
  out vec4 o;
  void main() {
    vec4 t = texture(u_bild, vec3(v_uv, v_m));
    //AUS
    vec3 b = v_col.rgb * t.rgb; b *= b;
    vec3 n = normalize(v_nor);
    vec3 l = u_lampe - v_pos; float d2 = dot(l, l);
    vec3 licht = mix(u_unten, u_oben, n.y * 0.5 + 0.5) + u_sonneF * max(dot(n, u_sonne), 0.0) + vec3(0.8, 0.9, 1.2) * u_blitz * (0.6 + 0.4 * n.z);
    licht += u_lampeF * (max(dot(n, l) * inversesqrt(d2) * 0.75 + 0.25, 0.0) / (1.0 + d2 * 0.2));
    vec3 c = b * mix(licht, u_glut, v_le.x);
    if (v_le.y > 0.0) {
      vec3 s = normalize(u_auge - v_pos), r = reflect(-s, n);
      float fr = 0.25 + 0.75 * pow(1.0 - max(dot(n, s), 0.0), 3.0);
      vec3 h = mix(u_unten, u_oben * 1.6 + u_sonneF * 0.15, smoothstep(-0.3, 0.5, r.y));
      c += v_le.y * (h * fr * 0.55 + u_sonneF * pow(max(dot(r, u_sonne), 0.0), 22.0) * 1.4 + u_lampeF * pow(max(dot(r, normalize(l)), 0.0), 18.0) * 0.5);
    }
    c = mix(c, u_dunst, clamp(-v_pos.z * u_dunstK, 0.0, 0.92));
    c = mix(c, u_ton.rgb, u_ton.a);
    c = c * (2.3 * c + 0.05) / (c * (2.2 * c + 0.62) + 0.16);
    o = vec4(sqrt(max(c, 0.0)) * v_col.a, v_col.a);
  }`;
  // Dasselbe mit Löchern (Papierfiguren, Vorhänge, Laub) und durchsichtig.
  const FS_D = FS.replace("//AUS", "if (t.a < 0.4) discard;");
  // Und mit weichen Rändern (Wolken).
  const FS_W = FS.replace("//AUS", "if (t.a < 0.02) discard;").replace("* v_col.a, v_col.a);", "* v_col.a * t.a, v_col.a * t.a);");
  // Der Schatten auf der Fassade: dieselben Netze, flachgedrückt.
  const VS_S = `#version 300 es
  precision highp float; layout(location=0) in vec3 a_pos; uniform mat4 u_vp, u_mod; uniform vec3 u_l;
  void main() { vec4 q = u_mod * vec4(a_pos, 1.0); q.xyz -= u_l * ((q.z - 0.04) / u_l.z); gl_Position = u_vp * q; }`;
  const FS_S = `#version 300 es
  precision mediump float; uniform vec4 u_f; out vec4 o; void main() { o = u_f; }`;
  // Funken, Schilder, Lichthöfe: fertige Farben, addiert (a_nor.w = 1) oder darübergelegt.
  const VS_F = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 a_pos; layout(location=1) in vec4 a_nor; layout(location=2) in vec4 a_col; layout(location=3) in vec2 a_uv; layout(location=4) in vec4 a_ext;
  uniform mat4 u_vp; out vec4 v_col; out vec2 v_uv; out float v_add; flat out float v_m;
  void main() { v_col = a_col; v_uv = a_uv / 1024.0; v_add = a_nor.w; v_m = a_ext.x; gl_Position = u_vp * vec4(a_pos, 1.0); }`;
  const FS_F = `#version 300 es
  precision mediump float; precision mediump sampler2DArray; in vec4 v_col; in vec2 v_uv; in float v_add; flat in float v_m; uniform sampler2DArray u_bild; out vec4 o;
  void main() { vec4 t = texture(u_bild, vec3(v_uv, v_m)); float a = t.a * v_col.a; o = vec4(t.rgb * v_col.rgb * a, a * (1.0 - v_add)); }`;
  // Der Himmel: Verlauf, Gestirn mit Hof, Sterne, Wolkenbänder, Polarlicht.
  const VS_H = `#version 300 es
  precision highp float; const vec2 P[3] = vec2[3](vec2(-1., -1.), vec2(3., -1.), vec2(-1., 3.)); out vec2 v_p; void main() { v_p = P[gl_VertexID]; gl_Position = vec4(v_p, 0.99999, 1.0); }`;
  const FS_H = `#version 300 es
  precision highp float; in vec2 v_p; uniform vec3 u_h0, u_h1, u_h2, u_gF; uniform vec4 u_g; uniform vec3 u_was; uniform vec2 u_ort; uniform float u_zeit, u_blitz, u_seite; out vec4 o;
  float z(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
  float r(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(z(i), z(i + vec2(1, 0)), f.x), mix(z(i + vec2(0, 1)), z(i + vec2(1, 1)), f.x), f.y); }
  void main() {
    float y = v_p.y * 0.5 + 0.5;
    vec3 c = y < 0.45 ? mix(u_h2, u_h1, smoothstep(0.0, 0.45, y)) : mix(u_h1, u_h0, smoothstep(0.45, 1.0, y));
    vec2 p = vec2(v_p.x * u_seite, v_p.y);
    vec2 d = p - u_g.xy; float l = length(d);
    c += u_gF * (smoothstep(u_g.z, u_g.z * 0.94, l) * u_g.w + 0.35 * exp(-l * 2.6) + 0.18 * exp(-l * 9.0));
    if (u_was.x > 0.01) {
      vec2 q = (p * 13.0 + vec2(0.0, u_ort.y * 0.16)); vec2 i = floor(q); float s = z(i);
      if (s > 0.8) { vec2 m = fract(q) - 0.2 - 0.6 * vec2(fract(s * 91.7), fract(s * 47.3)); c += u_was.x * smoothstep(0.07, 0.0, length(m)) * (0.6 + 0.4 * sin(u_zeit * (1.0 + s * 3.0) + s * 40.0)) * smoothstep(0.2, 0.7, y) * vec3(0.9, 0.95, 1.1); }
    }
    if (u_was.y > 0.01) {
      float w = r(vec2(p.x * 1.3 + u_zeit * 0.05, (v_p.y + u_ort.y * 0.02) * 3.2)) * 0.65 + r(vec2(p.x * 3.1 - u_zeit * 0.03, (v_p.y + u_ort.y * 0.02) * 7.0)) * 0.35;
      c = mix(c, mix(u_h2, vec3(1.0), 0.12) + vec3(0.5, 0.6, 0.9) * u_blitz * w, smoothstep(0.45, 0.8, w) * u_was.y);
    }
    if (u_was.z > 0.01) {
      float a = 0.0; float k = p.x * 1.6 + sin(p.x * 2.1 + u_zeit * 0.25) * 0.5;
      float b = 0.35 + 0.22 * sin(k + u_zeit * 0.18); a += exp(-max(0.0, v_p.y - b) * 2.4) * smoothstep(b - 0.2, b + 0.07, v_p.y) * (0.4 + 0.6 * r(vec2(k * 9.0, u_zeit * 0.5)));
      float e = -0.15 + 0.2 * sin(k * 0.8 + 2.0 - u_zeit * 0.14); a += 0.6 * exp(-max(0.0, v_p.y - e) * 3.0) * smoothstep(e - 0.22, e + 0.08, v_p.y) * (0.5 + 0.5 * r(vec2(k * 7.0 + 5.0, u_zeit * 0.4)));
      c += u_was.z * a * mix(vec3(0.05, 0.75, 0.45), vec3(0.45, 0.15, 0.75), clamp(v_p.y * 0.7 + 0.1, 0.0, 1.0));
    }
    c += vec3(0.35, 0.4, 0.55) * u_blitz * 0.5;
    c = c * (2.3 * c + 0.05) / (c * (2.2 * c + 0.62) + 0.16);
    o = vec4(sqrt(max(c, 0.0)), 1.0);
  }`;

  const bild = { ok: false, verloren: false, prog: {}, netz: {}, stock: new Map(), tex: null, funkenVbo: null };
  function programm(vs, fs) {
    const p = gl.createProgram();
    for (const [art, q] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(art);
      gl.shaderSource(s, q.replace(/^\s+/gm, "")); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Klavierzügler, Schattierer: ${gl.getShaderInfoLog(s)}`);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Klavierzügler, Programm: ${gl.getProgramInfoLog(p)}`);
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i += 1) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function eckenLesen() {
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, ECKE, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, ECKE, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, ECKE, 16);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.SHORT, false, ECKE, 20);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, false, ECKE, 24);
  }
  function hoch(N) {
    const vao = gl.createVertexArray(), vbo = gl.createBuffer(), ibo = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, N.daten(), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    const gross = N.n > 65535;
    const l = new (gross ? Uint32Array : Uint16Array)(N.idx.length + N.glas.length);
    l.set(N.idx); l.set(N.glas, N.idx.length);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, l, gl.STATIC_DRAW);
    eckenLesen();
    gl.bindVertexArray(null);
    return { vao, vbo, ibo, n: N.idx.length, g: N.glas.length, typ: gross ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, breit: gross ? 4 : 2 };
  }
  function weg(B) { gl.deleteVertexArray(B.vao); gl.deleteBuffer(B.vbo); gl.deleteBuffer(B.ibo); }

  // ---------------------------------------------------------------------------
  // Die Muster: alles, was auf Wänden, Möbeln und Papierfiguren zu sehen ist,
  // wird beim Laden einmal gemalt (MUSTER_N Tafeln zu 512 × 512).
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
  const grau = (v, a = 1) => `rgba(${Math.round(v)},${Math.round(v)},${Math.round(v)},${a})`;

  // Eine Papierfigur (Feet bei y = 250, gut 200 hoch, Mitte x = 128): zuerst
  // ganz in Papierweiss und etwas dicker – der ausgeschnittene Rand –, dann in
  // Farbe.
  function figur(q, ox, oy, malen) {
    for (const rand of [true, false]) {
      q.save();
      q.beginPath(); q.rect(ox, oy, 256, 256); q.clip();
      q.translate(ox, oy);
      q.lineJoin = "round"; q.lineCap = "round";
      const P = "#fff6e2";
      const H = {
        form(f, pfad) { q.beginPath(); pfad(q); q.closePath(); q.fillStyle = rand ? P : f; q.fill(); if (rand) { q.strokeStyle = P; q.lineWidth = 7; q.stroke(); } },
        kreis(f, x, y, r, r2 = r) { q.beginPath(); q.ellipse(x, y, r, r2, 0, 0, TAU); q.fillStyle = rand ? P : f; q.fill(); if (rand) { q.strokeStyle = P; q.lineWidth = 7; q.stroke(); } },
        zug(f, b, ...pt) { q.beginPath(); q.moveTo(pt[0], pt[1]); for (let i = 2; i < pt.length; i += 2) q.lineTo(pt[i], pt[i + 1]); q.strokeStyle = rand ? P : f; q.lineWidth = b + (rand ? 7 : 0); q.stroke(); },
        fein(f, b, ...pt) { if (rand) return; q.beginPath(); q.moveTo(pt[0], pt[1]); for (let i = 2; i < pt.length; i += 2) q.lineTo(pt[i], pt[i + 1]); q.strokeStyle = f; q.lineWidth = b; q.stroke(); },
        punkt(f, x, y, r) { if (rand) return; q.beginPath(); q.arc(x, y, r, 0, TAU); q.fillStyle = f; q.fill(); },
      };
      malen(H, rand);
      q.restore();
    }
  }
  // Der Baukasten für Leute. o: haut, haar, frisur, kleid (oben), hose (unten),
  // rock, arme [links, rechts] als Punkte (Ellbogen, Hand), auge, bart …
  function mensch(q, ox, oy, o) {
    figur(q, ox, oy, (H) => {
      const { haut = "#f0b98d", haar = "#4a2a1a", kleid = "#c8553d", hose = "#2c3560", x = 128 } = o;
      const y0 = o.y ?? 0;
      if (o.vor) o.vor(H);
      if (o.rock) H.form(o.rock, (p) => { p.moveTo(x - 22, y0 + 130); p.lineTo(x + 22, y0 + 130); p.quadraticCurveTo(x + 34, y0 + 190, x + 50, y0 + 222); p.quadraticCurveTo(x, y0 + 236, x - 50, y0 + 222); p.quadraticCurveTo(x - 34, y0 + 190, x - 22, y0 + 130); });
      if (!o.ohneBeine) { H.zug(o.rock ? haut : hose, o.rock ? 11 : 19, x - 12, y0 + (o.rock ? 218 : 160), x - 13, y0 + 240); H.zug(o.rock ? haut : hose, o.rock ? 11 : 19, x + 12, y0 + (o.rock ? 218 : 160), x + 13, y0 + 240); H.zug("#2a1c22", 12, x - 14, y0 + 244, x - 22, y0 + 245); H.zug("#2a1c22", 12, x + 14, y0 + 244, x + 22, y0 + 245); }
      const arm = (s, a) => { if (!a) return; H.zug(o.aermel || kleid, 17, x + s * 26, y0 + 100, x + a[0], y0 + a[1], x + a[2], y0 + a[3]); H.kreis(haut, x + a[2], y0 + a[3], 10); };
      if (o.armeHinten) { arm(-1, o.arme?.[0]); arm(1, o.arme?.[1]); }
      const b = o.bauch ?? 30;
      H.form(kleid, (p) => { p.moveTo(x - 24, y0 + 88); p.quadraticCurveTo(x, y0 + 80, x + 24, y0 + 88); p.quadraticCurveTo(x + b + 6, y0 + 130, x + b - 4, y0 + 168); p.quadraticCurveTo(x, y0 + 176, x - b + 4, y0 + 168); p.quadraticCurveTo(x - b - 6, y0 + 130, x - 24, y0 + 88); });
      if (o.brust) o.brust(H);
      H.zug(haut, 15, x, y0 + 74, x, y0 + 88);
      if (o.haarHinten) o.haarHinten(H);
      H.kreis(haut, x, y0 + 52, 25, 27);
      H.kreis(haut, x + (o.schaut ?? 1) * 24, y0 + 56, 5);
      if (o.frisur) o.frisur(H, haar);
      const s = o.schaut ?? 0;
      if (o.schlaeft) { H.fein("#4a2a22", 3, x - 14, y0 + 53, x - 5, y0 + 53); H.fein("#4a2a22", 3, x + 5, y0 + 53, x + 14, y0 + 53); } else { H.punkt("#2a1a22", x - 9 + s * 5, y0 + 51, 3.4); H.punkt("#2a1a22", x + 9 + s * 5, y0 + 51, 3.4); }
      H.punkt("rgba(230,90,80,0.35)", x - 14, y0 + 62, 5.5); H.punkt("rgba(230,90,80,0.35)", x + 14, y0 + 62, 5.5);
      if (o.mund === "o") H.punkt("#7a1f2a", x + s * 4, y0 + 66, 6); else H.fein("#8a3a2e", 3, x - 7 + s * 4, y0 + 65, x + s * 4, y0 + 68, x + 7 + s * 4, y0 + 65);
      if (o.gesicht) o.gesicht(H);
      if (!o.armeHinten) { arm(-1, o.arme?.[0]); arm(1, o.arme?.[1]); }
      if (o.nach) o.nach(H);
    });
  }

  const FRISUR = {
    kurz: (H, f) => H.form(f, (p) => { p.moveTo(101, 52); p.quadraticCurveTo(100, 22, 128, 21); p.quadraticCurveTo(156, 22, 155, 52); p.quadraticCurveTo(146, 36, 128, 38); p.quadraticCurveTo(110, 36, 101, 52); }),
    dutt: (H, f) => { H.kreis(f, 128, 16, 12); FRISUR.kurz(H, f); },
    lang: (H, f) => { H.zug(f, 13, 104, 40, 99, 78); H.zug(f, 13, 152, 40, 157, 78); FRISUR.kurz(H, f); },
    glatze: (H, f) => { H.zug(f, 9, 103, 44, 102, 58); H.zug(f, 9, 153, 44, 154, 58); },
  };

  function musterMalen(q, i) {
    const r = zufallVon(1000 + i * 77);
    const S = MUSTER_PX;
    const fuell = (v) => { q.fillStyle = grau(v); q.fillRect(0, 0, S, S); };
    const korn = (n, a, gr = 3) => { for (let k = 0; k < n; k += 1) { q.fillStyle = grau(r() < 0.5 ? 0 : 255, r() * a); q.fillRect(r() * S, r() * S, 1 + r() * gr, 1 + r() * gr); } };
    q.clearRect(0, 0, S, S);
    if (i === M.putz) { fuell(248); for (let k = 0; k < 60; k += 1) { const g2 = q.createRadialGradient(0, 0, 0, 0, 0, 1); g2.addColorStop(0, grau(r() < 0.5 ? 200 : 255, 0.12)); g2.addColorStop(1, grau(255, 0)); q.save(); q.translate(r() * S, r() * S); q.scale(30 + r() * 60, 20 + r() * 40); q.fillStyle = g2; q.fillRect(-1, -1, 2, 2); q.restore(); } korn(2600, 0.06); }
    if (i === M.ziegel) {
      fuell(176);
      const hoch2 = 32, breit2 = 64;
      for (let z = 0; z < 16; z += 1) for (let k = -1; k < 8; k += 1) { const x = k * breit2 + (z % 2) * 32, v = 215 + Math.floor(zufallVon(z * 31 + ((k + 8) % 8))() * 40); for (const dx of [0, S]) { q.fillStyle = grau(v); q.fillRect(x + dx + 2, z * hoch2 + 2, breit2 - 4, hoch2 - 4); q.fillStyle = grau(255, 0.35); q.fillRect(x + dx + 2, z * hoch2 + 2, breit2 - 4, 3); q.fillStyle = grau(60, 0.22); q.fillRect(x + dx + 2, z * hoch2 + hoch2 - 6, breit2 - 4, 4); } }
      korn(2000, 0.08);
    }
    if (i === M.holz) {
      fuell(235);
      for (let b = 0; b < 4; b += 1) { q.fillStyle = grau(215 + r() * 40); q.fillRect(0, b * 128, S, 128); for (let k = 0; k < 26; k += 1) { const y = b * 128 + r() * 124; q.strokeStyle = grau(120, 0.1 + r() * 0.16); q.lineWidth = 1 + r() * 2.5; q.beginPath(); q.moveTo(0, y); q.bezierCurveTo(170, y + (r() - 0.5) * 14, 340, y + (r() - 0.5) * 14, S, y); q.stroke(); } q.fillStyle = grau(40, 0.5); q.fillRect(0, b * 128, S, 4); q.fillStyle = grau(255, 0.3); q.fillRect(0, b * 128 + 4, S, 3); }
    }
    if (i === M.schindel) {
      fuell(120);
      for (let z = 8; z >= -1; z -= 1) for (let k = -1; k < 8; k += 1) { const x = k * 64 + (z % 2 ? 32 : 0), y = z * 64, v = 190 + Math.floor(zufallVon(((z + 8) % 8) * 17 + ((k + 8) % 8) * 3)() * 60); for (const dx of [0, S]) { const g2 = q.createLinearGradient(0, y, 0, y + 74); g2.addColorStop(0, grau(v - 55)); g2.addColorStop(0.5, grau(v)); g2.addColorStop(1, grau(v - 12)); q.fillStyle = g2; q.beginPath(); q.moveTo(x + dx + 2, y); q.lineTo(x + dx + 62, y); q.lineTo(x + dx + 62, y + 42); q.quadraticCurveTo(x + dx + 60, y + 72, x + dx + 32, y + 73); q.quadraticCurveTo(x + dx + 4, y + 72, x + dx + 2, y + 42); q.fill(); q.strokeStyle = grau(60, 0.35); q.lineWidth = 2; q.stroke(); } }
    }
    if (i === M.streifen) { fuell(236); for (let k = 0; k < 8; k += 1) { q.fillStyle = grau(k % 2 ? 255 : 205); q.fillRect(k * 64, 0, 64, S); q.fillStyle = grau(170, 0.5); q.fillRect(k * 64 + 29, 0, 6, S); } }
    if (i === M.damast) { fuell(222); for (let z = 0; z < 5; z += 1) for (let k = 0; k < 5; k += 1) { const x = k * 128 + (z % 2) * 64, y = z * 128; for (const dx of [0, -S]) { q.save(); q.translate(x + dx, y); q.fillStyle = grau(255, 0.75); for (let b = 0; b < 4; b += 1) { q.rotate(Math.PI / 2); q.beginPath(); q.moveTo(0, 6); q.quadraticCurveTo(26, 26, 0, 58); q.quadraticCurveTo(-26, 26, 0, 6); q.fill(); } q.fillStyle = grau(150, 0.6); q.beginPath(); q.arc(0, 0, 9, 0, TAU); q.fill(); q.restore(); } } }
    if (i === M.punkte) { fuell(228); for (let z = 0; z < 8; z += 1) for (let k = 0; k < 8; k += 1) { q.fillStyle = grau((z + k) % 2 ? 255 : 190); q.beginPath(); q.arc(k * 64 + 32, z * 64 + 32, 13, 0, TAU); q.fill(); } }
    if (i === M.fliesen) { fuell(150); for (let z = 0; z < 8; z += 1) for (let k = 0; k < 8; k += 1) { const v = 205 + r() * 50; q.fillStyle = grau(v); q.fillRect(k * 64 + 3, z * 64 + 3, 58, 58); q.fillStyle = grau(255, 0.4); q.beginPath(); q.moveTo(k * 64 + 3, z * 64 + 3); q.lineTo(k * 64 + 61, z * 64 + 3); q.lineTo(k * 64 + 3, z * 64 + 40); q.fill(); q.strokeStyle = grau(120, 0.4); q.lineWidth = 3; q.beginPath(); q.arc(k * 64 + ((z + k) % 2 ? 3 : 61), z * 64 + 61, 34, ((z + k) % 2 ? -0.5 : -1) * Math.PI, ((z + k) % 2 ? 0 : -0.5) * Math.PI); q.stroke(); } }
    if (i === M.parkett) { fuell(200); for (let z = 0; z < 8; z += 1) for (let k = 0; k < 8; k += 1) for (let b = 0; b < 4; b += 1) { q.fillStyle = grau(195 + r() * 60); if ((z + k) % 2) q.fillRect(k * 64, z * 64 + b * 16 + 1, 64, 14); else q.fillRect(k * 64 + b * 16 + 1, z * 64, 14, 64); } }
    if (i === M.quader) {
      fuell(190);
      for (let z = 0; z < 4; z += 1) for (let k = -1; k < 3; k += 1) { const x = k * 256 + (z % 2) * 128, v = 226 + Math.floor(zufallVon(z * 13 + ((k + 2) % 2) * 5 + 3)() * 28); for (const dx of [0, S]) { q.fillStyle = grau(v); q.fillRect(x + dx + 4, z * 128 + 4, 248, 120); q.fillStyle = grau(255, 0.5); q.fillRect(x + dx + 4, z * 128 + 4, 248, 5); q.fillRect(x + dx + 4, z * 128 + 4, 5, 120); q.fillStyle = grau(80, 0.25); q.fillRect(x + dx + 4, z * 128 + 118, 248, 6); q.fillRect(x + dx + 246, z * 128 + 4, 6, 120); } }
      korn(3000, 0.07);
    }
    if (i >= M.leute && i < M.leute + 4) leuteMalen(q, i - M.leute);
    if (i === M.dinge) dingeMalen(q, r);
    if (i === M.zeichen) {
      q.textAlign = "center"; q.textBaseline = "middle"; q.font = "900 116px Georgia, 'Times New Roman', serif"; q.fillStyle = "#fff";
      [..."0123456789+m"].forEach((c, k) => q.fillText(c, (k % 4) * 128 + 64, Math.floor(k / 4) * 128 + 68));
      q.fillRect(0, 384, 128, 128);
    }
    if (i === M.funken) funkenMalen(q);
    if (i === M.laub) { for (let k = 0; k < 420; k += 1) { const x = r() * S, y = r() * S, w = r() * TAU, g2 = 13 + r() * 13; for (const dx of [0, S, -S]) for (const dy of [0, S, -S]) { if (x + dx < -30 || x + dx > S + 30 || y + dy < -30 || y + dy > S + 30) continue; q.save(); q.translate(x + dx, y + dy); q.rotate(w); q.fillStyle = grau(130 + ((k * 37) % 125)); q.beginPath(); q.moveTo(0, -g2); q.quadraticCurveTo(g2, -g2 * 0.4, g2 * 0.5, g2 * 0.6); q.lineTo(0, g2); q.lineTo(-g2 * 0.5, g2 * 0.6); q.quadraticCurveTo(-g2, -g2 * 0.4, 0, -g2); q.fill(); q.restore(); } } }
    if (i === M.stadt) {
      // Die Dächer der Stadt, hinten hell, vorne dunkel, mit Fensterchen.
      for (const [b, v, h] of [[14, 200, 250], [10, 150, 190], [7, 100, 130]]) for (let k = 0; k < b; k += 1) {
        const w = S / b, x = k * w, hh = h * (0.6 + r() * 0.5), y = S - hh; q.fillStyle = grau(v); q.fillRect(x, y, w + 1, hh);
        const a = r(); q.beginPath();
        if (a < 0.45) { q.moveTo(x, y + 1); q.lineTo(x + w / 2, y - w * 0.6); q.lineTo(x + w, y + 1); } else if (a < 0.6) { q.moveTo(x + w * 0.3, y + 1); q.lineTo(x + w * 0.3, y - w * 0.5); q.lineTo(x + w * 0.5, y - w * 1.5); q.lineTo(x + w * 0.7, y - w * 0.5); q.lineTo(x + w * 0.7, y + 1); } else { q.ellipse(x + w / 2, y + 1, w * 0.4, w * 0.4, 0, Math.PI, 0); } q.fill();
        for (let n = 0; n < 10; n += 1) if (r() < 0.6) { q.fillStyle = "rgba(255,214,130,0.95)"; q.fillRect(x + 5 + r() * (w - 14), y + 8 + r() * (hh - 20), 5, 7); }
      }
    }
    if (i === M.wolke) { for (let k = 0; k < 46; k += 1) { const x = S / 2 + (r() - 0.5) * 330, y = 290 + (r() - 0.5) * 90 - 60 * Math.cos((x - S / 2) / 160), R = 34 + r() * 62; const g2 = q.createRadialGradient(x, y, 0, x, y, R); g2.addColorStop(0, "rgba(255,255,255,0.55)"); g2.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = g2; q.fillRect(x - R, y - R, 2 * R, 2 * R); } }
    if (i === M.pflaster) { fuell(110); for (let z = 0; z < 8; z += 1) for (let k = 0; k < 8; k += 1) { const x = k * 64 + (z % 2) * 32, v = 175 + r() * 70; for (const dx of [0, -S]) { q.fillStyle = grau(v); q.beginPath(); q.ellipse(x + dx + 32, z * 64 + 32, 29, 28, 0, 0, TAU); q.fill(); q.fillStyle = grau(255, 0.22); q.beginPath(); q.ellipse(x + dx + 26, z * 64 + 24, 15, 12, 0, 0, TAU); q.fill(); } } }
    if (i === M.schild) {
      const z = (n, t, bg, fg, font = "700 58px Georgia, serif", sp = "6px") => { q.fillStyle = bg; q.fillRect(0, n * 85.33, S, 85.33); q.strokeStyle = fg; q.lineWidth = 3; q.strokeRect(8, n * 85.33 + 8, S - 16, 69); q.fillStyle = fg; q.font = font; q.textAlign = "center"; q.textBaseline = "middle"; if ("letterSpacing" in q) q.letterSpacing = sp; q.fillText(t, S / 2, n * 85.33 + 46, S - 40); };
      z(0, "MUSIKHAUS", "#3a1520", "#f3d38a"); z(1, "KLAVIERZÜGLER", "#234a5a", "#fbe7b8", "700 50px Georgia, serif", "3px"); z(2, "HIER!", "#fff3cf", "#b3201e", "900 66px Georgia, serif", "10px"); z(3, "BÄCKEREI", "#5a2f1c", "#ffe2ab"); z(4, "DACHCAFÉ", "#1f4a44", "#ffe9b8"); z(5, "STERNWARTE", "#141a44", "#f3d38a");
      if ("letterSpacing" in q) q.letterSpacing = "0px";
    }
    if (i === M.tiere) tiereMalen(q);
    if (i === M.sterne) { fuell(205); for (let k = 0; k < 26; k += 1) { stern(q, r() * S, r() * S, 6 + r() * 14, grau(255)); } for (let k = 0; k < 60; k += 1) { q.fillStyle = grau(255); q.fillRect(r() * S, r() * S, 3, 3); } }
  }
  function stern(q, x, y, r, f, n = 5, innen = 0.42) {
    q.fillStyle = f; q.beginPath();
    for (let k = 0; k < n * 2; k += 1) { const w = (k / (n * 2)) * TAU - Math.PI / 2, R = k % 2 ? r * innen : r; q[k ? "lineTo" : "moveTo"](x + Math.cos(w) * R, y + Math.sin(w) * R); }
    q.closePath(); q.fill();
  }

  // Sechzehn Papierleute (je Tafel vier): was hinter den Fenstern lebt.
  // Nummer: 0 Oma winkt, 1 Zeitungsleser, 2 Geigerin, 3 Koch, 4 Ballerina, 5 Kind
  // mit Ballon, 6 Malerin, 7 Tanzpaar, 8 im Bett (schläft), 9 aufgeschreckt,
  // 10–12 Kundschaft (jubelt), 13 Opernsänger, 14 Katze, 15 Leserin.
  function leuteMalen(q, blatt) {
    const F = FRISUR;
    const alle = [
      { haar: "#e8e4e0", frisur: F.dutt, kleid: "#7d5aa6", rock: "#5d3f86", arme: [[-44, 128, -34, 158], [52, 78, 58, 30]], nach: (H) => { H.form("#fff", (p) => { p.moveTo(182, 24); p.lineTo(214, 8); p.lineTo(220, 38); p.lineTo(192, 40); }); H.fein("#7a5a3a", 2.5, 110, 51, 146, 51); H.punkt("rgba(255,255,255,.4)", 119, 51, 8); H.punkt("rgba(255,255,255,.4)", 137, 51, 8); } },
      { haar: "#6b4a2e", frisur: F.glatze, kleid: "#355c7d", bauch: 36, hose: "#6b4a3a", armeHinten: false, arme: [[-46, 126, -36, 112], [46, 126, 36, 112]], gesicht: (H) => H.zug("#6b4a2e", 8, 115, 63, 141, 63), nach: (H) => { H.form("#f4efe2", (p) => { p.moveTo(76, 92); p.lineTo(128, 100); p.lineTo(180, 92); p.lineTo(180, 150); p.lineTo(128, 158); p.lineTo(76, 150); }); H.fein("#555", 5, 86, 106, 120, 110); for (let k = 0; k < 4; k += 1) { H.fein("#999", 2, 86, 118 + k * 8, 120, 122 + k * 8); H.fein("#999", 2, 136, 122 + k * 8, 170, 118 + k * 8); } H.fein("#bbb", 2, 128, 100, 128, 158); } },
      { haar: "#2a1a22", frisur: F.lang, kleid: "#b3202e", rock: "#b3202e", arme: [[-50, 104, -38, 74], [54, 110, 30, 92]], schaut: -1, nach: (H) => { H.form("#a8582a", (p) => { p.ellipse(98, 82, 26, 13, -0.35, 0, TAU); }); H.zug("#3a1c12", 5, 78, 88, 48, 100); H.zug("#e8d8b0", 3, 62, 50, 168, 104); H.fein("#3a1c12", 2, 82, 86, 118, 74); } },
      { haar: "#3a2a20", kleid: "#fbf6ea", bauch: 38, hose: "#4a4f66", arme: [[-46, 130, -20, 142], [56, 112, 72, 96]], frisur: (H) => { H.form("#ffffff", (p) => { p.moveTo(104, 40); p.lineTo(102, 14); p.quadraticCurveTo(92, -4, 112, -2); p.quadraticCurveTo(128, -14, 144, -2); p.quadraticCurveTo(166, -4, 154, 14); p.lineTo(152, 40); }); }, y: 8, gesicht: (H) => { H.zug("#3a2a20", 6, 114, 70, 124, 66); H.zug("#3a2a20", 6, 132, 66, 142, 70); }, nach: (H) => { H.zug("#33363f", 7, 200, 104, 226, 86); H.kreis("#33363f", 214, 84, 24, 9); H.kreis("#f3c04a", 214, 78, 15, 6); } },
      { haar: "#5a3420", frisur: F.dutt, kleid: "#f29bb4", rock: null, haut: "#e9ac84", aermel: "#e9ac84", bauch: 24, ohneBeine: true, arme: [[-40, 60, -12, 8], [40, 60, 12, 8]], armeHinten: true, vor: (H) => { H.zug("#f7c6b4", 13, 128, 170, 126, 244); H.zug("#f7c6b4", 13, 132, 172, 176, 200, 212, 182); H.form("#ffd3df", (p) => { p.ellipse(128, 166, 62, 17, 0, 0, TAU); }); H.zug("#e0698c", 11, 126, 240, 127, 249); } },
      { haar: "#c98a3a", frisur: F.kurz, kleid: "#f2c14e", hose: "#3d7ea6", y: 60, bauch: 25, ohneBeine: true, arme: [[-40, 120, -44, 140], [44, 82, 52, 60]], nach: (H) => { H.fein("#8a6a5a", 2.5, 180, 120, 190, 74); H.kreis("#e63946", 192, 42, 27, 32); H.punkt("rgba(255,255,255,.5)", 183, 30, 7); H.zug("#3d7ea6", 18, 118, 226, 117, 246); H.zug("#3d7ea6", 18, 138, 226, 139, 246); } },
      { haar: "#a63d2f", frisur: F.lang, kleid: "#2a9d8f", hose: "#264653", schaut: 1, arme: [[-44, 128, -30, 144], [54, 104, 66, 84]], nach: (H) => { H.zug("#8a5a2a", 5, 192, 84, 214, 66); H.zug("#e9c46a", 8, 212, 68, 220, 60); H.kreis("#d9a066", 96, 148, 20, 14); H.punkt("#e63946", 88, 146, 4); H.punkt("#457b9d", 98, 142, 4); H.punkt("#f4d35e", 106, 150, 4); } },
      null,
      null,
      { haar: "#c9c4c0", kleid: "#dfe8f4", hose: "#dfe8f4", mund: "o", arme: [[-58, 80, -66, 28], [58, 80, 66, 28]], frisur: (H) => { H.form("#5b8dc9", (p) => { p.moveTo(98, 44); p.quadraticCurveTo(110, 0, 176, 8); p.quadraticCurveTo(162, 24, 158, 44); }); H.kreis("#fff", 180, 12, 9); H.zug("#fff", 9, 100, 44, 156, 44); }, gesicht: (H) => { H.fein("#3a2a22", 4, 110, 42, 124, 47); H.fein("#3a2a22", 4, 146, 42, 132, 47); } },
      { haar: "#e9c46a", frisur: F.lang, kleid: "#e76f51", rock: "#e76f51", mund: "o", arme: [[-54, 76, -60, 26], [54, 76, 60, 26]] },
      { haar: "#3a2418", frisur: F.kurz, haut: "#c98a5e", kleid: "#457b9d", hose: "#1d3557", bauch: 33, mund: "o", arme: [[-54, 76, -52, 24], [54, 76, 68, 34]], gesicht: (H) => H.zug("#3a2418", 7, 115, 61, 141, 61) },
      { haar: "#8a4b2a", frisur: F.dutt, haut: "#f3c9a5", kleid: "#6a994e", rock: "#386641", mund: "o", arme: [[-52, 76, -64, 34], [54, 76, 50, 22]] },
      { haar: "#1f1a22", frisur: F.kurz, kleid: "#20222e", hose: "#20222e", bauch: 46, mund: "o", arme: [[-60, 120, -74, 100], [60, 118, 78, 92]], brust: (H) => { H.form("#fff", (p) => { p.moveTo(114, 86); p.lineTo(142, 86); p.lineTo(136, 150); p.lineTo(120, 150); }); H.form("#c1121f", (p) => { p.moveTo(128, 92); p.lineTo(114, 84); p.lineTo(114, 100); p.lineTo(142, 84); p.lineTo(142, 100); }); }, gesicht: (H) => H.form("#1f1a22", (p) => { p.moveTo(112, 74); p.quadraticCurveTo(128, 96, 144, 74); p.quadraticCurveTo(128, 80, 112, 74); }) },
      null,
      { haar: "#20202a", frisur: F.lang, kleid: "#f4a259", rock: "#5b8e7d", arme: [[-40, 124, -14, 116], [40, 124, 14, 116]], gesicht: (H) => { H.fein("#333", 2.5, 108, 51, 148, 51); }, nach: (H) => { H.form("#8c1c13", (p) => { p.moveTo(98, 98); p.lineTo(128, 106); p.lineTo(158, 98); p.lineTo(158, 134); p.lineTo(128, 142); p.lineTo(98, 134); }); H.fein("#f4e4c0", 3, 128, 106, 128, 142); } },
    ];
    for (let k = 0; k < 4; k += 1) {
      const nr = blatt * 4 + k, ox = (k % 2) * 256, oy = Math.floor(k / 2) * 256, o = alle[nr];
      if (o) { mensch(q, ox, oy, o); continue; }
      if (nr === 7) {
        // Ein Paar, das tanzt.
        q.save(); mensch(q, ox, oy, { x: 100, haar: "#1f1a22", frisur: (H, f) => H.form(f, (p) => { p.moveTo(73, 52); p.quadraticCurveTo(72, 22, 100, 21); p.quadraticCurveTo(128, 22, 127, 52); p.quadraticCurveTo(116, 36, 100, 38); p.quadraticCurveTo(84, 36, 73, 52); }), kleid: "#22304f", hose: "#22304f", schaut: 1, arme: [[-44, 122, 22, 124], [58, 88, 106, 70]] }); q.restore();
        const alt = q.globalCompositeOperation; mensch(q, ox, oy, { x: 160, haar: "#b5651d", frisur: (H, f) => { H.kreis(f, 176, 30, 12); H.form(f, (p) => { p.moveTo(133, 52); p.quadraticCurveTo(132, 22, 160, 21); p.quadraticCurveTo(188, 22, 187, 52); p.quadraticCurveTo(176, 36, 160, 38); p.quadraticCurveTo(144, 36, 133, 52); }); }, kleid: "#d62246", rock: "#d62246", schaut: -1, arme: [[-46, 96, -58, 102], [44, 88, 46, 70]] }); q.globalCompositeOperation = alt;
      }
      if (nr === 8) figur(q, ox, oy, (H) => {
        // Im Bett, von der Seite: Kopf auf dem Kissen, Decke darüber.
        H.form("#f6f2ea", (p) => { p.ellipse(56, 196, 44, 20, -0.1, 0, TAU); });
        H.kreis("#f0b98d", 72, 176, 24, 22); H.form("#5b8dc9", (p) => { p.moveTo(52, 164); p.quadraticCurveTo(70, 134, 26, 150); p.quadraticCurveTo(24, 176, 52, 190); }); H.kreis("#fff", 24, 154, 8);
        H.fein("#4a2a22", 3, 78, 174, 88, 176); H.fein("#8a3a2e", 3, 80, 187, 90, 186); H.punkt("rgba(230,90,80,.4)", 76, 184, 5);
        H.form("#8f5bb0", (p) => { p.moveTo(90, 196); p.quadraticCurveTo(130, 150, 200, 172); p.quadraticCurveTo(250, 178, 250, 214); p.lineTo(20, 214); p.quadraticCurveTo(60, 204, 90, 196); });
        for (let k2 = 0; k2 < 4; k2 += 1) H.fein("#b583d2", 6, 118 + k2 * 34, 172, 110 + k2 * 36, 212);
      });
      if (nr === 14) figur(q, ox, oy, (H) => {
        H.zug("#2b2430", 13, 176, 240, 214, 226, 210, 184, 222, 168);
        H.form("#2b2430", (p) => { p.moveTo(92, 248); p.quadraticCurveTo(84, 170, 122, 156); p.quadraticCurveTo(178, 168, 184, 248); });
        H.kreis("#2b2430", 118, 142, 31, 27); H.form("#2b2430", (p) => { p.moveTo(90, 132); p.lineTo(92, 98); p.lineTo(114, 120); }); H.form("#2b2430", (p) => { p.moveTo(146, 132); p.lineTo(146, 98); p.lineTo(122, 120); });
        H.punkt("#ffd23f", 107, 142, 6); H.punkt("#ffd23f", 130, 142, 6); H.punkt("#111", 108, 142, 2.6); H.punkt("#111", 131, 142, 2.6); H.punkt("#f29bb4", 119, 151, 3);
      });
    }
  }

  // Bilder, Zifferblatt, Bücher, Tasten, Fassboden und Käse.
  function dingeMalen(q, r) {
    const z = (x, y, w, h, f) => { q.save(); q.beginPath(); q.rect(x, y, w, h); q.clip(); q.translate(x, y); f(); q.restore(); };
    // Der Fassboden (0, 0, 256): Dauben, Eisenring, ein Zapfen, eine Traube.
    z(0, 0, 256, 256, () => {
      q.fillStyle = "#8a5228"; q.fillRect(0, 0, 256, 256);
      for (let k = 0; k < 8; k += 1) { q.fillStyle = ["#a8683a", "#96592e", "#b0703f", "#9c5f33"][k % 4]; q.fillRect(k * 32, 0, 30, 256); }
      q.strokeStyle = "#4a4650"; q.lineWidth = 20; q.beginPath(); q.arc(128, 128, 114, 0, TAU); q.stroke(); q.strokeStyle = "#8d8896"; q.lineWidth = 5; q.beginPath(); q.arc(128, 128, 119, 0, TAU); q.stroke();
      q.fillStyle = "#6b2c5e"; for (const [a, b] of [[104, 84], [128, 80], [152, 84], [112, 106], [142, 106], [128, 126]]) { q.beginPath(); q.arc(a, b, 14, 0, TAU); q.fill(); } q.fillStyle = "#c98ab8"; for (const [a, b] of [[100, 80], [124, 76], [148, 80], [108, 102], [138, 102], [124, 122]]) { q.beginPath(); q.arc(a, b, 4, 0, TAU); q.fill(); }
      q.strokeStyle = "#4f772d"; q.lineWidth = 6; q.beginPath(); q.moveTo(128, 72); q.quadraticCurveTo(126, 56, 140, 48); q.stroke();
      q.fillStyle = "#3a2418"; q.beginPath(); q.arc(128, 190, 13, 0, TAU); q.fill(); q.fillStyle = "#d9b38c"; q.beginPath(); q.arc(128, 190, 8, 0, TAU); q.fill();
    });
    // Der Käse (256, 0, 256): gelb, Löcher, Rinde.
    z(256, 0, 256, 256, () => {
      q.fillStyle = "#ffd447"; q.fillRect(0, 0, 256, 256);
      q.strokeStyle = "#e09f1f"; q.lineWidth = 16; q.beginPath(); q.arc(128, 128, 120, 0, TAU); q.stroke();
      for (const [a, b, c] of [[80, 74, 24], [160, 60, 15], [186, 126, 27], [128, 146, 17], [70, 160, 19], [150, 200, 22], [104, 214, 10], [120, 98, 10], [48, 116, 9]]) { q.fillStyle = "#c98612"; q.beginPath(); q.arc(a, b, c, 0, TAU); q.fill(); q.fillStyle = "#eab22c"; q.beginPath(); q.arc(a + c * 0.18, b + c * 0.22, c * 0.78, 0, TAU); q.fill(); }
    });
    // Acht kleine (128): Zifferblatt, Berge, Bildnis, Abstraktes, Bücher, Tasten, Ornament, Post.
    z(0, 256, 128, 128, () => { q.fillStyle = "#c99a3c"; q.beginPath(); q.arc(64, 64, 63, 0, TAU); q.fill(); q.fillStyle = "#fffaf0"; q.beginPath(); q.arc(64, 64, 53, 0, TAU); q.fill(); q.fillStyle = "#2a1a22"; for (let k = 0; k < 12; k += 1) { q.save(); q.translate(64, 64); q.rotate((k / 12) * TAU); q.fillRect(-2.5, -50, 5, k % 3 ? 8 : 14); q.restore(); } q.lineCap = "round"; q.strokeStyle = "#2a1a22"; q.lineWidth = 7; q.beginPath(); q.moveTo(64, 64); q.lineTo(44, 46); q.stroke(); q.lineWidth = 5; q.beginPath(); q.moveTo(64, 64); q.lineTo(88, 34); q.stroke(); });
    z(128, 256, 128, 128, () => { q.fillStyle = "#f7c59f"; q.fillRect(0, 0, 128, 128); q.fillStyle = "#fff3b0"; q.beginPath(); q.arc(92, 34, 14, 0, TAU); q.fill(); q.fillStyle = "#6d6875"; q.beginPath(); q.moveTo(0, 96); q.lineTo(40, 26); q.lineTo(74, 80); q.lineTo(96, 50); q.lineTo(128, 96); q.lineTo(128, 128); q.lineTo(0, 128); q.fill(); q.fillStyle = "#fff"; q.beginPath(); q.moveTo(28, 48); q.lineTo(40, 26); q.lineTo(52, 46); q.lineTo(40, 42); q.fill(); q.fillStyle = "#588157"; q.fillRect(0, 100, 128, 28); });
    z(256, 256, 128, 128, () => { q.fillStyle = "#4a5759"; q.fillRect(0, 0, 128, 128); q.fillStyle = "#1f1a22"; q.beginPath(); q.ellipse(64, 126, 46, 40, 0, 0, TAU); q.fill(); q.fillStyle = "#e8b98e"; q.beginPath(); q.ellipse(64, 58, 22, 27, 0, 0, TAU); q.fill(); q.fillStyle = "#e8e4e0"; q.beginPath(); q.ellipse(64, 34, 28, 16, 0, 0, TAU); q.fill(); q.fillRect(36, 34, 10, 34); q.fillRect(82, 34, 10, 34); q.fillStyle = "#1f1a22"; q.fillRect(54, 54, 5, 5); q.fillRect(69, 54, 5, 5); });
    z(384, 256, 128, 128, () => { q.fillStyle = "#fefae0"; q.fillRect(0, 0, 128, 128); q.fillStyle = "#d62828"; q.fillRect(14, 16, 50, 60); q.fillStyle = "#003049"; q.beginPath(); q.arc(84, 78, 30, 0, TAU); q.fill(); q.fillStyle = "#fcbf49"; q.beginPath(); q.moveTo(30, 116); q.lineTo(74, 50); q.lineTo(98, 116); q.fill(); });
    z(0, 384, 256, 128, () => { q.fillStyle = "#2a1a14"; q.fillRect(0, 0, 256, 128); for (const y of [0, 64]) { let x = 3; while (x < 248) { const w = 9 + r() * 13, h = 38 + r() * 18; q.fillStyle = ["#9b2226", "#005f73", "#ca6702", "#386641", "#6a4c93", "#e9d8a6", "#bb3e03", "#1d3557"][Math.floor(r() * 8)]; q.fillRect(x, y + 60 - h, w, h); q.fillStyle = "rgba(255,230,160,.7)"; q.fillRect(x + 2, y + 60 - h + 8, w - 4, 3); x += w + 1.5; } q.fillStyle = "#6b4226"; q.fillRect(0, y + 60, 256, 5); } });
    z(256, 384, 256, 64, () => { q.fillStyle = "#fffdf4"; q.fillRect(0, 0, 256, 64); q.fillStyle = "#9a9388"; for (let k = 1; k < 21; k += 1) q.fillRect(k * 12.2, 0, 2, 64); q.fillStyle = "#17141c"; for (let k = 0; k < 21; k += 1) if (![2, 6].includes(k % 7)) q.fillRect(k * 12.2 + 8, 0, 8, 38); });
    z(256, 448, 256, 64, () => { q.fillStyle = "#e9c46a"; q.fillRect(0, 0, 256, 64); q.strokeStyle = "#8a5a1a"; q.lineWidth = 4; for (let k = 0; k < 8; k += 1) { q.beginPath(); q.arc(k * 32 + 16, 34, 13, 0, TAU); q.stroke(); q.beginPath(); q.moveTo(k * 32 + 16, 21); q.lineTo(k * 32 + 16, 5); q.stroke(); } });
  }

  // 4 × 4 kleine Bilder zu 128: 0 Lichthof, 1 Funkeln, 2 Staub, 3 Feder, 4 Note, 5 Blatt, 6 Flocke,
  // 7 Strahlen, 8 Ring, 9 Strich, 10 Papier, 11 Taste, 12 Splitter, 13 Doppelnote, 14 Tropfen, 15 Pfeil.
  function funkenMalen(q) {
    const z = (n, f) => { q.save(); q.beginPath(); q.rect((n % 4) * 128, Math.floor(n / 4) * 128, 128, 128); q.clip(); q.translate((n % 4) * 128 + 64, Math.floor(n / 4) * 128 + 64); f(); q.restore(); };
    const hof = (r, st) => { const g2 = q.createRadialGradient(0, 0, 0, 0, 0, r); st.forEach(([p, a]) => g2.addColorStop(p, `rgba(255,255,255,${a})`)); q.fillStyle = g2; q.fillRect(-64, -64, 128, 128); };
    z(0, () => hof(63, [[0, 1], [0.12, 0.72], [0.35, 0.28], [0.65, 0.08], [1, 0]]));
    z(1, () => { hof(40, [[0, 0.9], [0.3, 0.25], [1, 0]]); stern(q, 0, 0, 60, "#fff", 4, 0.09); });
    z(2, () => { for (let k = 0; k < 9; k += 1) { const x = Math.cos(k * 2.4) * k * 3, y = Math.sin(k * 2.4) * k * 3; const g2 = q.createRadialGradient(x, y, 0, x, y, 34); g2.addColorStop(0, "rgba(255,255,255,0.5)"); g2.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = g2; q.fillRect(-64, -64, 128, 128); } });
    z(3, () => { q.rotate(-0.7); q.fillStyle = "#fff"; q.beginPath(); q.moveTo(-54, 0); q.quadraticCurveTo(-10, -26, 50, -4); q.quadraticCurveTo(0, 24, -54, 0); q.fill(); q.strokeStyle = "#b9bccb"; q.lineWidth = 3; q.beginPath(); q.moveTo(-60, 2); q.lineTo(46, -2); q.stroke(); });
    const note = (x) => { q.beginPath(); q.ellipse(x, 34, 17, 13, -0.4, 0, TAU); q.fill(); q.fillRect(x + 10, -44, 7, 78); };
    z(4, () => { q.fillStyle = "#fff"; note(-8); q.beginPath(); q.moveTo(9, -44); q.quadraticCurveTo(40, -22, 26, 6); q.quadraticCurveTo(28, -14, 9, -20); q.fill(); });
    z(5, () => { q.rotate(0.6); q.fillStyle = "#fff"; q.beginPath(); q.moveTo(0, -52); q.quadraticCurveTo(38, -10, 0, 46); q.quadraticCurveTo(-38, -10, 0, -52); q.fill(); q.strokeStyle = "#999"; q.lineWidth = 4; q.beginPath(); q.moveTo(0, -40); q.lineTo(0, 58); q.stroke(); });
    z(6, () => { q.strokeStyle = "#fff"; q.lineWidth = 7; q.lineCap = "round"; for (let k = 0; k < 6; k += 1) { q.rotate(TAU / 6); q.beginPath(); q.moveTo(0, 0); q.lineTo(0, -46); q.moveTo(-13, -40); q.lineTo(0, -26); q.lineTo(13, -40); q.stroke(); } });
    z(7, () => { for (let k = 0; k < 12; k += 1) { q.rotate(TAU / 12); const g2 = q.createLinearGradient(0, 0, 0, -62); g2.addColorStop(0, "rgba(255,255,255,0.75)"); g2.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = g2; q.beginPath(); q.moveTo(0, 0); q.lineTo(-7, -62); q.lineTo(7, -62); q.fill(); } });
    z(8, () => { q.strokeStyle = "#fff"; q.lineWidth = 8; q.beginPath(); q.arc(0, 0, 54, 0, TAU); q.stroke(); });
    z(9, () => { const g2 = q.createLinearGradient(-62, 0, 62, 0); g2.addColorStop(0, "rgba(255,255,255,0)"); g2.addColorStop(0.7, "rgba(255,255,255,0.8)"); g2.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = g2; q.fillRect(-62, -7, 124, 14); });
    z(10, () => { q.fillStyle = "#fff"; q.fillRect(-50, -50, 100, 100); });
    z(11, () => { q.fillStyle = "#fffdf4"; q.fillRect(-13, -58, 26, 116); q.fillStyle = "#cfc6b4"; q.fillRect(-13, 48, 26, 10); });
    z(12, () => { q.fillStyle = "#fff"; q.beginPath(); q.moveTo(-50, -12); q.lineTo(40, -20); q.lineTo(54, 6); q.lineTo(-20, 22); q.fill(); });
    z(13, () => { q.fillStyle = "#fff"; note(-34); note(18); q.fillRect(-24, -44, 59, 16); });
    z(14, () => { q.fillStyle = "#fff"; q.beginPath(); q.moveTo(0, -46); q.quadraticCurveTo(34, 8, 0, 34); q.quadraticCurveTo(-34, 8, 0, -46); q.fill(); });
    z(15, () => { q.fillStyle = "#fff"; q.beginPath(); q.moveTo(0, -52); q.lineTo(46, 2); q.lineTo(18, 2); q.lineTo(18, 50); q.lineTo(-18, 50); q.lineTo(-18, 2); q.lineTo(-46, 2); q.fill(); });
  }

  // Tiere und Luftfahrt, 4 × 4 zu 128: Taube 0 sitzt, 1 Flügel oben, 2 Flügel
  // unten; 3 Ente; 4 Vogel oben, 5 Vogel unten; 6 und 10: Heissluftballon
  // (zwei Felder hoch); 7 Eule; 8 Schwinge; 9 Hut; 11 Schal; 12 Blumen; 13 Brot.
  function tiereMalen(q) {
    const z = (n, f, hoch2 = 1) => { q.save(); q.beginPath(); q.rect((n % 4) * 128, Math.floor(n / 4) * 128, 128, 128 * hoch2); q.clip(); q.translate((n % 4) * 128, Math.floor(n / 4) * 128); q.lineJoin = "round"; q.lineCap = "round"; f(); q.restore(); };
    const form = (f, pfad, rand = "#fff6e2") => { q.beginPath(); pfad(); q.closePath(); if (rand) { q.strokeStyle = rand; q.lineWidth = 7; q.stroke(); } q.fillStyle = f; q.fill(); };
    const leib = () => { form("#8d99ae", () => { q.moveTo(18, 84); q.lineTo(4, 100); q.lineTo(34, 104); q.quadraticCurveTo(76, 116, 92, 78); q.quadraticCurveTo(94, 60, 104, 50); q.quadraticCurveTo(98, 28, 80, 36); q.quadraticCurveTo(70, 44, 68, 62); q.quadraticCurveTo(44, 64, 18, 84); }); q.fillStyle = "#5e8c7a"; q.beginPath(); q.ellipse(80, 60, 12, 8, -0.8, 0, TAU); q.fill(); q.fillStyle = "#f4a259"; q.beginPath(); q.moveTo(102, 42); q.lineTo(116, 50); q.lineTo(101, 52); q.fill(); q.fillStyle = "#fff"; q.beginPath(); q.arc(90, 43, 5, 0, TAU); q.fill(); q.fillStyle = "#c1121f"; q.beginPath(); q.arc(91, 43, 3, 0, TAU); q.fill(); };
    z(0, () => { q.strokeStyle = "#e76f51"; q.lineWidth = 5; q.beginPath(); q.moveTo(56, 104); q.lineTo(56, 122); q.moveTo(70, 102); q.lineTo(70, 122); q.stroke(); leib(); form("#6b7690", () => { q.moveTo(24, 86); q.quadraticCurveTo(50, 64, 74, 72); q.quadraticCurveTo(66, 98, 24, 92); }, null); });
    z(1, () => { leib(); form("#aab4c8", () => { q.moveTo(46, 74); q.quadraticCurveTo(14, 40, 22, 4); q.quadraticCurveTo(58, 20, 74, 70); }); });
    z(2, () => { leib(); form("#6b7690", () => { q.moveTo(46, 74); q.quadraticCurveTo(28, 100, 40, 126); q.quadraticCurveTo(66, 112, 74, 72); }); });
    z(3, () => { form("#ffd23f", () => { q.moveTo(14, 78); q.quadraticCurveTo(8, 60, 18, 56); q.quadraticCurveTo(36, 72, 56, 66); q.quadraticCurveTo(44, 28, 78, 24); q.quadraticCurveTo(108, 26, 100, 60); q.quadraticCurveTo(118, 82, 96, 104); q.lineTo(34, 104); q.quadraticCurveTo(16, 98, 14, 78); }, null); q.fillStyle = "#f77f00"; q.beginPath(); q.ellipse(108, 52, 15, 7, 0.1, 0, TAU); q.fill(); q.fillStyle = "#1a1a22"; q.beginPath(); q.arc(84, 42, 5, 0, TAU); q.fill(); q.fillStyle = "#e9b52c"; q.beginPath(); q.ellipse(54, 82, 22, 12, -0.2, 0, TAU); q.fill(); });
    z(4, () => { q.strokeStyle = "#fff"; q.lineWidth = 9; q.beginPath(); q.moveTo(8, 40); q.quadraticCurveTo(42, 34, 64, 72); q.quadraticCurveTo(86, 34, 120, 40); q.stroke(); });
    z(5, () => { q.strokeStyle = "#fff"; q.lineWidth = 9; q.beginPath(); q.moveTo(12, 86); q.quadraticCurveTo(40, 52, 64, 62); q.quadraticCurveTo(88, 52, 116, 86); q.stroke(); });
    z(6, () => {
      const f = ["#e63946", "#fff3cf", "#e63946", "#fff3cf", "#e63946"];
      for (let k = 0; k < 5; k += 1) { const a = -1 + (k * 2) / 5, b = -1 + ((k + 1) * 2) / 5; q.fillStyle = f[k]; q.beginPath(); q.moveTo(64 + a * 12, 176); q.bezierCurveTo(64 + a * 40, 140, 64 + a * 62, 110, 64 + a * 56, 66); q.bezierCurveTo(64 + a * 50, 24, 64 + a * 20, 8, 64, 8); q.bezierCurveTo(64 + b * 20, 8, 64 + b * 50, 24, 64 + b * 56, 66); q.bezierCurveTo(64 + b * 62, 110, 64 + b * 40, 140, 64 + b * 12, 176); q.fill(); }
      q.fillStyle = "rgba(80,10,30,0.18)"; q.beginPath(); q.ellipse(84, 90, 34, 70, 0, 0, TAU); q.fill();
      q.strokeStyle = "#6b4226"; q.lineWidth = 3; q.beginPath(); q.moveTo(53, 176); q.lineTo(52, 208); q.moveTo(75, 176); q.lineTo(76, 208); q.stroke(); q.fillStyle = "#8a5228"; q.fillRect(48, 206, 32, 26); q.fillStyle = "#c98a4b"; q.fillRect(48, 206, 32, 6);
    }, 2);
    z(12, () => { for (let k = 0; k < 16; k += 1) { const x = 10 + ((k * 37) % 108), y = 34 + ((k * 53) % 62); q.fillStyle = k % 3 ? "#4f8a4a" : "#6aa84f"; q.beginPath(); q.ellipse(x, y + 16, 13, 17, k, 0, TAU); q.fill(); } for (let k = 0; k < 13; k += 1) { const x = 12 + ((k * 29) % 104), y = 26 + ((k * 47) % 58); q.fillStyle = "#fff"; for (let b = 0; b < 5; b += 1) { const w = (b / 5) * TAU; q.beginPath(); q.arc(x + Math.cos(w) * 7, y + Math.sin(w) * 7, 6.5, 0, TAU); q.fill(); } q.fillStyle = "#ffcf40"; q.beginPath(); q.arc(x, y, 4.5, 0, TAU); q.fill(); } });
    z(13, () => { form("#c98a4b", () => { q.ellipse(64, 74, 48, 26, 0, 0, TAU); }, null); q.strokeStyle = "#f4d3a0"; q.lineWidth = 6; for (const x of [40, 64, 88]) { q.beginPath(); q.moveTo(x - 8, 62); q.lineTo(x + 6, 86); q.stroke(); } });
  }

  function musterHoch() {
    const c = document.createElement("canvas");
    c.width = MUSTER_PX; c.height = MUSTER_PX;
    const q = c.getContext("2d", { willReadFrequently: true });
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 8, gl.RGBA8, MUSTER_PX, MUSTER_PX, MUSTER_N);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    for (let i = 0; i < MUSTER_N; i += 1) {
      q.setTransform(1, 0, 0, 1, 0, 0);
      musterMalen(q, i);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, MUSTER_PX, MUSTER_PX, 1, gl.RGBA, gl.UNSIGNED_BYTE, c);
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    bild.tex = t;
    schraegScharf(true);
  }
  // Schräge Flächen (Böden, Seitenwände) schärfer abtasten – kostet, darum
  // nur, solange die Bilder rasch genug kommen.
  function schraegScharf(an) {
    const af = gl?.getExtension("EXT_texture_filter_anisotropic");
    if (!af || !bild.tex) return;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, bild.tex);
    gl.texParameterf(gl.TEXTURE_2D_ARRAY, af.TEXTURE_MAX_ANISOTROPY_EXT, an ? Math.min(2, gl.getParameter(af.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1);
  }
  // Wo ein Feld einer Tafel liegt (n × n Felder, von oben links gezählt): u0, v0, u1, v1.
  const feldUV = (k, n) => { const w = 1 / n, x = k % n, y = Math.floor(k / n); return [x * w + 0.002, 1 - (y + 1) * w + 0.002, (x + 1) * w - 0.002, 1 - y * w - 0.002]; };

  // ---------------------------------------------------------------------------
  // Das Haus: sechs Häuser übereinander, jedes zehn Stockwerke hoch
  // ---------------------------------------------------------------------------
  // Farben und Licht je Haus. himmel: oben, Mitte, unten; gestirn: Ort im Bild
  // (−1 … 1, quer mal Seitenverhältnis), Radius, wie hell die Scheibe ist.
  const HB = 4.1;                 // halbe Breite des Hauses (m)
  const TIEF = -2.3;              // so tief sind die Zimmer
  const KAP = [
    { name: "Sandstein", wand: ["#eebf86", M.quader, 1.8], zier: "#fff0d2", sims: "#f3cf9e", band: "#c4562f", holz: "#7a3b22", akzent: "#2f8f86", h0: "#2b2a63", h1: "#d8627a", h2: "#ffc47a", g: [0.55, -0.12, 0.2, 1.5], gF: "#ffd49a", was: [0.15, 0.55, 0], sonne: [0.62, 0.42, 0.66], sF: [0.72, 0.4, 0.22], oben: [0.24, 0.2, 0.36], unten: [0.24, 0.13, 0.14], lampe: [1.9, 1.0, 0.4], glut: [1.45, 1.05, 0.72], dunst: "#e98f7c" },
    { name: "Backstein", wand: ["#b9492f", M.ziegel, 1.2], zier: "#f2e2c4", sims: "#e4cfa6", band: "#23475f", holz: "#5a2a1c", akzent: "#e0b04a", h0: "#0c1a4a", h1: "#4467b5", h2: "#f0a08a", g: [-0.6, -0.5, 0.0, 0], gF: "#ff9d7a", was: [0.6, 0.35, 0], sonne: [-0.5, 0.5, 0.7], sF: [0.22, 0.26, 0.46], oben: [0.15, 0.2, 0.42], unten: [0.18, 0.12, 0.16], lampe: [2.6, 1.4, 0.55], glut: [1.5, 1.05, 0.68], dunst: "#5f7ac0" },
    { name: "Jugendstil", wand: ["#4f9d92", M.putz, 1.8], zier: "#f4e2b0", sims: "#e8c66e", band: "#7b2d5a", holz: "#e8c66e", akzent: "#d98cab", h0: "#050a26", h1: "#142463", h2: "#4a62b8", g: [0.5, 0.52, 0.17, 2.2], gF: "#e8edff", was: [1, 0.3, 0], sonne: [0.45, 0.6, 0.66], sF: [0.22, 0.3, 0.54], oben: [0.1, 0.14, 0.34], unten: [0.08, 0.08, 0.2], lampe: [2.8, 1.5, 0.6], glut: [1.5, 1.04, 0.66], dunst: "#2a3f8a" },
    { name: "Fachwerk", wand: ["#efdcb4", M.putz, 1.8], zier: "#6b3a22", sims: "#4d2818", band: "#8f2f22", holz: "#3a1d12", akzent: "#c9a03c", h0: "#0d1220", h1: "#2c3850", h2: "#66718a", g: [0, 0.3, 0.0, 0], gF: "#5a6a8a", was: [0, 1, 0], sonne: [-0.3, 0.6, 0.74], sF: [0.14, 0.18, 0.27], oben: [0.12, 0.15, 0.25], unten: [0.08, 0.08, 0.13], lampe: [2.6, 1.4, 0.55], glut: [1.45, 1.0, 0.64], dunst: "#3e4a66" },
    { name: "Schiefer", wand: ["#6f8fc0", M.schindel, 1.8], zier: "#fdfdff", sims: "#ffffff", band: "#c8415a", holz: "#7a4a34", akzent: "#c8415a", h0: "#2a5cb8", h1: "#8fc0f4", h2: "#ffe0d8", g: [-0.5, 0.1, 0.15, 1.6], gF: "#fff0cc", was: [0, 0.35, 0], sonne: [-0.55, 0.45, 0.7], sF: [0.72, 0.54, 0.42], oben: [0.34, 0.42, 0.66], unten: [0.3, 0.28, 0.42], lampe: [1.4, 0.85, 0.4], glut: [1.45, 1.1, 0.78], dunst: "#cfe0f8" },
    { name: "Sternwarte", wand: ["#3a4796", M.sterne, 1.8], zier: "#c4dcec", sims: "#f0c860", band: "#8f5bd0", holz: "#f0c860", akzent: "#4fd0b0", h0: "#02040f", h1: "#071233", h2: "#123a5a", g: [-0.55, 0.62, 0.07, 1.6], gF: "#cfe8ff", was: [1.3, 0, 1], sonne: [-0.4, 0.62, 0.67], sF: [0.12, 0.4, 0.38], oben: [0.1, 0.18, 0.34], unten: [0.09, 0.06, 0.24], lampe: [2.7, 1.5, 0.65], glut: [1.5, 1.06, 0.7], dunst: "#12305a" },
  ];
  const kapVon = (k) => Math.min(KAP.length - 1, Math.max(0, Math.floor((k - 1) / K.TERR)));

  // Wer in den Zimmern wohnt: Figur, Tapete (Farbe, Muster), Möbel.
  const ZIMMER = [
    { wer: 0, wand: ["#a97cc8", M.damast], moebel: ["sessel", "bild", "lampe"], fbM: "#c8553d" },
    { wer: 1, wand: ["#7fae7a", M.streifen], moebel: ["sofa", "stehlampe", "bild"], fbM: "#355c7d" },
    { wer: 2, wand: ["#d0574a", M.damast], moebel: ["notenpult", "bild", "luester"], fbM: "#6b2c3a", wiegt: 0.5 },
    { wer: 3, wand: ["#f2ead2", M.fliesen], moebel: ["herd", "bord", "lampe"], fbM: "#4a7a8c" },
    { wer: 4, wand: ["#f3a9bd", M.streifen], moebel: ["spiegel", "luester"], fbM: "#e8c66e", wiegt: 0.7 },
    { wer: 5, wand: ["#7fb8e0", M.punkte], moebel: ["kiste", "bild", "lampe"], fbM: "#e76f51", wiegt: 0.35 },
    { wer: 6, wand: ["#f0c75e", M.putz], moebel: ["staffelei", "bild"], fbM: "#8a5a2a" },
    { wer: 7, wand: ["#e08a4a", M.damast], moebel: ["luester", "grammo"], fbM: "#c9a03c", wiegt: 0.9 },
    { wer: 13, wand: ["#b03a48", M.damast], moebel: ["buehne", "luester"], fbM: "#7a1626", wiegt: 0.4 },
    { wer: 14, wand: ["#5fa8a0", M.streifen], moebel: ["buecher", "stehlampe"], fbM: "#c98a4b" },
    { wer: 15, wand: ["#d8a45e", M.damast], moebel: ["buecher", "sessel", "lampe"], fbM: "#386641" },
  ];

  // Eine Papierfigur aus dem Bogen: x, y die Füsse, gross die Höhe der Figur.
  function papier(N, nr, x, y, z, gross, wiegt = 0, e = 0.7, spiegeln = false, c = "#ffffff") {
    const [u0, v0, u1, v1] = feldUV(nr % 4, 2);
    const w = gross * 0.64, h = gross * 1.28;
    N.stil(c, M.leute + Math.floor(nr / 4), e, wiegt ? ((nr * 0.37 + Math.abs(x) * 0.7 + y * 0.13) % 1) : 0);
    N.durch = true; N.wi = wiegt;
    N.vier([x - w, y - gross * 0.03, z], [x + w, y - gross * 0.03, z], [x + w, y + h, z], [x - w, y + h, z], spiegeln ? u1 : u0, v0, spiegeln ? u0 : u1, v1);
    N.durch = false; N.wi = 0;
  }
  // Ein kleines Bild aus den «Dingen» (Feld k von 4 × 4).
  function ding(N, k, x0, y0, x1, y1, z, e = 0.5, breit = 1) {
    const [u0, v0, , v1] = feldUV(k, 4);
    N.stil("#ffffff", M.dinge, e);
    N.vier([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], u0, v0, u0 + breit * 0.25 - 0.004, v1);
  }

  const MOEBEL = {
    sessel(N, x, y, R) { const c = R.fbM; N.stil(c, M.putz, 0.5, 0.05); N.kasten(x - 0.9, y, -1.5, x - 0.3, y + 0.34, -0.95, "hu", 0.7, 1); N.kasten(x - 0.9, y + 0.34, -1.55, x - 0.3, y + 0.95, -1.38, "hu", 0.75, 1.1); N.kasten(x - 0.98, y, -1.5, x - 0.86, y + 0.55, -0.92, "hu", 0.7, 1.05); N.kasten(x - 0.34, y, -1.5, x - 0.22, y + 0.55, -0.92, "hu", 0.7, 1.05); },
    sofa(N, x, y, R) { N.stil(R.fbM, M.putz, 0.5, 0.05); N.kasten(x - 0.85, y, -1.6, x + 0.75, y + 0.36, -1, "hu", 0.7, 1); N.kasten(x - 0.85, y + 0.36, -1.65, x + 0.75, y + 0.88, -1.45, "hu", 0.75, 1.1); N.stil("#f2c14e", M.punkte, 0.5); N.kasten(x - 0.7, y + 0.36, -1.44, x - 0.4, y + 0.68, -1.3, "hu"); },
    bild(N, x, y, R, z) { const n = 5 + (z % 3), o = ((z >> 3) % 5) * 0.1 - 0.2; N.stil("#c99a3c", M.putz, 0.4, 0.3); N.kasten(x + o + 0.12, y + 1.05, TIEF + 0.02, x + o + 0.78, y + 1.75, TIEF + 0.07, "h"); ding(N, 8 + (n - 4), x + o + 0.18, y + 1.11, x + o + 0.72, y + 1.69, TIEF + 0.075, 0.6); },
    lampe(N, x, y) { N.stil("#3a2a22", M.putz, 0.2); N.kasten(x - 0.012, y + 1.95, -1.21, x + 0.012, y + 2.4, -1.19, "h"); N.stil("#ffe0a0", M.streifen, 1); N.uv = 0.4; N.dreh(x, y + 1.66, -1.2, [[0.3, 0, 1.15], [0.12, 0.3, 0.85]], 10); },
    stehlampe(N, x, y) { N.stil("#5a3a22", M.putz, 0.3); N.kasten(x + 0.68, y, -1.5, x + 0.72, y + 1.3, -1.46, "h"); N.stil("#ffdf9a", M.streifen, 1); N.uv = 0.4; N.dreh(x + 0.7, y + 1.22, -1.48, [[0.24, 0, 1.15], [0.13, 0.36, 0.9]], 10); },
    luester(N, x, y) { N.stil("#e8b84a", M.putz, 0.6, 0.6); N.kasten(x - 0.012, y + 1.92, -1.21, x + 0.012, y + 2.4, -1.19, "h"); N.dreh(x, y + 1.8, -1.2, [[0.34, 0], [0.38, 0.04], [0.02, 0.16]], 12); for (let k = 0; k < 6; k += 1) { const w = (k / 6) * TAU; N.stil("#fff3c4", M.putz, 1); N.kasten(x + Math.cos(w) * 0.34 - 0.025, y + 1.84, -1.2 + Math.sin(w) * 0.34 - 0.025, x + Math.cos(w) * 0.34 + 0.025, y + 1.98, -1.2 + Math.sin(w) * 0.34 + 0.025, "hu"); } },
    notenpult(N, x, y) { N.stil("#3a2418", M.putz, 0.4); N.kasten(x + 0.56, y, -0.82, x + 0.59, y + 0.85, -0.79, "h"); N.stil("#fffaf0", M.putz, 0.8); N.vier([x + 0.36, y + 0.82, -0.78], [x + 0.8, y + 0.82, -0.78], [x + 0.8, y + 1.14, -0.88], [x + 0.36, y + 1.14, -0.88]); },
    herd(N, x, y) { N.stil("#39404f", M.putz, 0.35, 0.3); N.kasten(x + 0.1, y, -1.9, x + 0.88, y + 0.72, -1.2, "hu", 0.8, 1); N.stil("#ff9a3c", M.putz, 1); N.wand(x + 0.24, y + 0.16, x + 0.74, y + 0.42, -1.195); N.stil("#c1121f", M.putz, 0.5, 0.4); N.dreh(x + 0.5, y + 0.72, -1.5, [[0.2, 0], [0.22, 0.26], [0.0, 0.3]], 10); },
    bord(N, x, y) { N.stil("#8a5a34", M.holz, 0.5, 0, 1); N.kasten(x - 0.88, y + 1.32, TIEF, x - 0.1, y + 1.37, TIEF + 0.28, "h"); for (const [dx, c, h] of [[-0.8, "#e9c46a", 0.2], [-0.62, "#2a9d8f", 0.28], [-0.42, "#e76f51", 0.18], [-0.24, "#f4f1de", 0.24]]) { N.stil(c, M.putz, 0.5, 0.3); N.dreh(x + dx, y + 1.37, TIEF + 0.14, [[0.07, 0], [0.08, h * 0.6], [0.04, h]], 8); } },
    spiegel(N, x, y) { N.stil("#e8b84a", M.putz, 0.5, 0.5); N.kasten(x - 0.85, y + 0.2, TIEF + 0.01, x - 0.25, y + 1.75, TIEF + 0.06, "h"); N.stil("#dff1ff", M.putz, 0.7, 0.8); N.vier([x - 0.78, y + 0.27, TIEF + 0.07], [x - 0.32, y + 0.27, TIEF + 0.07], [x - 0.32, y + 1.68, TIEF + 0.07], [x - 0.78, y + 1.68, TIEF + 0.07], 0, 0, 1, 1, [0.7, 0.9, 1.1, 0.85]); N.stil("#c98a4b", M.holz, 0.5); N.kasten(x - 0.95, y + 0.78, -1.6, x + 0.95, y + 0.83, -1.55, "h"); },
    kiste(N, x, y) { N.stil("#c1443c", M.holz, 0.55, 0, 1); N.kasten(x - 0.9, y, -1.5, x - 0.36, y + 0.36, -1.1, "hu"); for (const [dx, c, dy] of [[0.55, "#e63946", 0], [0.78, "#ffd23f", 0], [0.66, "#2a9d8f", 0.22]]) { N.stil(c, M.punkte, 0.6, 0, 0.8); N.kasten(x + dx - 0.1, y + dy, -1.1, x + dx + 0.1, y + dy + 0.21, -0.9, "hu"); } },
    staffelei(N, x, y) { N.stil("#8a5a34", M.putz, 0.5); N.vier([x + 0.36, y, -0.9], [x + 0.41, y, -0.9], [x + 0.62, y + 1.6, -1.02], [x + 0.57, y + 1.6, -1.02]); N.vier([x + 0.86, y, -0.9], [x + 0.91, y, -0.9], [x + 0.67, y + 1.6, -1.02], [x + 0.62, y + 1.6, -1.02]); ding(N, 11, x + 0.3, y + 0.62, x + 0.94, y + 1.3, -0.92, 0.75); },
    grammo(N, x, y) { N.stil("#7a4a2a", M.holz, 0.5); N.kasten(x + 0.45, y, -1.7, x + 0.85, y + 0.62, -1.3, "hu"); N.stil("#f0b83c", M.putz, 0.6, 0.8); N.t = lage(eins(), x + 0.62, y + 0.72, -1.4, 0.5, 1, 0, 0.5); N.dreh(0, 0, 0, [[0.03, 0], [0.06, 0.2], [0.12, 0.34], [0.28, 0.46]], 12); N.t = null; },
    buecher(N, x, y) { N.stil("#6b4226", M.holz, 0.5); N.kasten(x - 0.92, y, TIEF, x + 0.12, y + 1.95, TIEF + 0.24, "h", 0.8, 1); for (let k = 0; k < 4; k += 1) { N.stil("#ffffff", M.dinge, 0.55); N.vier([x - 0.86, y + 0.05 + k * 0.47, TIEF + 0.245], [x + 0.06, y + 0.05 + k * 0.47, TIEF + 0.245], [x + 0.06, y + 0.48 + k * 0.47, TIEF + 0.245], [x - 0.86, y + 0.48 + k * 0.47, TIEF + 0.245], 0.003 + (k % 2) * 0.1, k % 2 ? 0.127 : 0.003, 0.39 + (k % 2) * 0.1, k % 2 ? 0.247 : 0.123); } },
    buehne(N, x, y) { N.stil("#a01c2c", M.streifen, 0.5, 0.1, 0.7); N.vier([x - 0.95, y, -1.4], [x - 0.45, y, -1.5], [x - 0.3, y + 2.3, -1.5], [x - 0.95, y + 2.3, -1.4], 0, 0, 1, 3, [0.7, 1, 1, 0.8]); N.vier([x + 0.45, y, -1.5], [x + 0.95, y, -1.4], [x + 0.95, y + 2.3, -1.4], [x + 0.3, y + 2.3, -1.5], 0, 0, 1, 3, [1, 0.7, 0.8, 1]); N.stil("#c98a4b", M.parkett, 0.6, 0, 1); N.kasten(x - 0.94, y, -2, x + 0.94, y + 0.1, -0.7, "hu"); },
  };

  // Der Raum hinter einem Fenster. hell: 0 dunkel (offenes Fenster), 1 bewohnt,
  // 2 golden (Kundschaft).
  function raum(N, x, y0, hell, wand, zahl, wenig = 0) {
    const b = 0.95 - wenig, u = y0 - 0.02 + wenig, o = y0 + 2.36 - wenig, z0 = -0.24, z1 = TIEF + wenig;
    const e = hell === 0 ? 0.42 : hell === 2 ? 0.9 : 0.78;
    const dunkel = hell === 0;
    const c = dunkel ? "#142460" : hell === 2 ? "#ffa62e" : wand[0];
    const m = wand[1];
    const s = 0.9;
    N.stil(c, m, e, 0, s);
    N.vier([x - b, u, z1], [x + b, u, z1], [x + b, o, z1], [x - b, o, z1], 0, 0, (2 * b) / s, (o - u) / s, dunkel ? [0.5, 0.62, 0.36, 0.3] : [0.72, 0.72, 0.98, 0.98]);
    N.stil(dunkler(c, dunkel ? 0.75 : 0.86), m, e, 0, s);
    N.vier([x - b, u, z0], [x - b, u, z1], [x - b, o, z1], [x - b, o, z0], 0, 0, 2 / s, (o - u) / s, dunkel ? [0.3, 0.5, 0.35, 0.2] : [0.5, 0.75, 1, 0.62]);
    N.vier([x + b, u, z1], [x + b, u, z0], [x + b, o, z0], [x + b, o, z1], 0, 0, 2 / s, (o - u) / s, dunkel ? [0.65, 0.3, 0.2, 0.4] : [0.75, 0.5, 0.62, 1]);
    N.stil(dunkel ? "#151c3a" : "#b9773e", M.parkett, e, 0, 1.2);
    N.vier([x - b, u, z0], [x + b, u, z0], [x + b, u, z1], [x - b, u, z1], 0, 0, 1.6, 1.7, dunkel ? [0.5, 0.5, 0.8, 0.8] : [0.8, 0.8, 1, 1]);
    N.stil(dunkel ? "#0c1230" : hell === 2 ? "#ffe39a" : "#e8c79a", M.putz, e * 0.85);
    N.vier([x - b, o, z1], [x + b, o, z1], [x + b, o, z0], [x - b, o, z0], 0, 0, 1, 1, dunkel ? [0.8, 0.8, 0.5, 0.5] : [0.9, 0.9, 0.5, 0.5]);
    if (dunkel) return;
    // Teppich
    N.stil(["#c1443c", "#2a6f77", "#7a3b7a", "#d99a2b"][zahl % 4], M.damast, e * 0.9, 0, 0.7);
    N.vier([x - 0.6, u + 0.012, -0.6], [x + 0.6, u + 0.012, -0.6], [x + 0.6, u + 0.012, -1.7], [x - 0.6, u + 0.012, -1.7], 0, 0, 1.6, 1.4);
  }

  // Ein Vorhang, der seitlich gerafft ist – oder (weht) aus dem Fenster fliegt.
  function vorhang(N, x, y0, s, c, weht) {
    const n = weht ? 7 : 3, oben = y0 + K.FH - 0.02;
    N.stil(c, M.streifen, weht ? 0.62 : 0.55, 0, 0.5);
    N.durch = true;
    const p0 = N.n, sp = 4;
    for (let j = 0; j <= n; j += 1) {
      const t = j / n, y = oben - t * (weht ? 1.62 : 1.9);
      const br = weht ? 0.27 + 0.16 * Math.sin(t * 2.6) : 0.4 * (1 - 0.55 * Math.sin(Math.min(1, t * 1.5) * Math.PI) * (t < 0.67 ? 1 : 0.3)) - 0.06;
      for (let i = 0; i <= sp; i += 1) {
        const u = i / sp;
        N.ecke(x + s * (K.FB - 0.01 - br * u), y, weht ? -0.04 + 0.26 * t * (0.4 + u * 0.6) : -0.2 - 0.03 * (i % 2), 0.2 * (i % 2 ? 1 : -1), 0, 1, u * 1.6 + (s > 0 ? 0 : 0.5), t, (i % 2 ? 0.86 : 1.05) * (weht ? 1 : 1 - 0.25 * t), weht ? t * (0.3 + 0.7 * u) : 0);
      }
    }
    for (let j = 0; j < n; j += 1) for (let i = 0; i < sp; i += 1) { const a = p0 + j * (sp + 1) + i; N.drei(a, a + 1, a + sp + 2); N.drei(a, a + sp + 2, a + sp + 1); }
    N.durch = false;
  }

  // Ein Fenster mit allem, was dazu gehört. y0: Sims, im Netz des Stockwerks.
  function fensterBauen(N, F, kap, k) {
    const P = KAP[kap], x = F.x, y0 = K.SIMS, y1 = K.SIMS + K.FH, b = K.FB, l = F.leben;
    const gold = F.art === "gold", loch = F.art === "offen" || F.art === "laden";
    const zier = gold ? "#ffd25a" : loch ? misch(P.zier, "#7f8aa8", 0.35) : P.zier;
    // Die Leibung.
    N.stil(dunkler(zier, 0.8), M.putz, loch ? 0 : 0.18);
    N.vier([x - b, y0, 0], [x - b, y0, -0.25], [x - b, y1, -0.25], [x - b, y1, 0], 0, 0, 0.2, 1, [0.9, 0.7, 0.6, 0.8]);
    N.vier([x + b, y0, -0.25], [x + b, y0, 0], [x + b, y1, 0], [x + b, y1, -0.25], 0, 0, 0.2, 1, [0.7, 0.9, 0.8, 0.6]);
    N.vier([x - b, y1, -0.25], [x + b, y1, -0.25], [x + b, y1, 0], [x - b, y1, 0], 0, 0, 1, 0.2, [0.5, 0.5, 0.7, 0.7]);
    N.vier([x - b, y0, 0], [x + b, y0, 0], [x + b, y0, -0.25], [x - b, y0, -0.25], 0, 0, 1, 0.2);
    // Der Rahmen auf der Wand und das Sims.
    N.stil(zier, M.putz, gold ? 0.35 : 0, gold ? 0.6 : 0.04);
    N.kasten(x - b - 0.13, y0, 0, x - b, y1 + 0.13, 0.07, "hu", 0.92, 1.05);
    N.kasten(x + b, y0, 0, x + b + 0.13, y1 + 0.13, 0.07, "hu", 0.92, 1.05);
    N.kasten(x - b, y1, 0, x + b, y1 + 0.13, 0.07, "hlr", 1, 1.05);
    N.stil(gold ? "#ffe08a" : P.sims, M.putz, gold ? 0.3 : 0, 0.05);
    N.kasten(x - b - 0.18, y0 - 0.12, 0, x + b + 0.18, y0, 0.19, "h", 0.72, 1.08);
    // Was darüber sitzt – je Haus anders.
    N.stil(gold ? "#ffd25a" : P.sims, M.putz, gold ? 0.35 : 0, 0.05);
    if (kap === 0 || kap === 4) { N.kasten(x - b - 0.16, y1 + 0.13, 0, x + b + 0.16, y1 + 0.22, 0.15, "h", 0.8, 1.1); const q = y1 + 0.22; N.vier([x - b - 0.16, q, 0.09], [x + b + 0.16, q, 0.09], [x + 0.02, q + 0.24, 0.09], [x - 0.02, q + 0.24, 0.09]); if (kap === 4) { N.stil("#ffffff", M.putz, 0.12); N.vier([x - b - 0.2, q, 0.16], [x + 0.02, q + 0.26, 0.12], [x + 0.02, q + 0.36, 0.1], [x - b - 0.2, q + 0.09, 0.14]); N.vier([x - 0.02, q + 0.26, 0.12], [x + b + 0.2, q, 0.16], [x + b + 0.2, q + 0.09, 0.14], [x - 0.02, q + 0.36, 0.1]); } }
    else if (kap === 1) { for (let i = 0; i < 9; i += 1) { N.stil(i % 2 ? P.zier : "#8f3524", M.putz, 0); const a = x - b - 0.13 + (i * (2 * b + 0.26)) / 9, w = (2 * b + 0.26) / 9; const h = 0.2 + (i === 4 ? 0.12 : 0); N.kasten(a, y1 + 0.13, 0, a + w, y1 + 0.13 + h, 0.05 + (i === 4 ? 0.05 : 0), "hu"); } }
    else if (kap === 2) { const cx = x, cy = y1 + 0.06, n = 9; for (let i = 0; i < n; i += 1) { const a = Math.PI * (i / n), c = Math.PI * ((i + 1) / n), R = b + 0.13, H = 0.4; N.vier([cx + Math.cos(a) * R, cy + Math.sin(a) * H, 0.06], [cx + Math.cos(a) * R, cy + Math.sin(a) * H + 0.09, 0.08], [cx + Math.cos(c) * R, cy + Math.sin(c) * H + 0.09, 0.08], [cx + Math.cos(c) * R, cy + Math.sin(c) * H, 0.06]); } N.stil(P.akzent, M.laub, 0.1); N.vier([x - b, y1 + 0.13, 0.03], [x + b, y1 + 0.13, 0.03], [x + b * 0.5, y1 + 0.4, 0.03], [x - b * 0.5, y1 + 0.4, 0.03], 0, 0, 1.2, 0.3); }
    else if (kap === 5) { N.kasten(x - b - 0.13, y1 + 0.13, 0, x + b + 0.13, y1 + 0.19, 0.12, "h"); N.stil("#4fd0b0", M.putz, 0.8); N.scheibe(x, y1 + 0.34, 0.05, 0.1, 10); }
    // Schnee auf dem Sims.
    if (kap === 4) { N.stil("#ffffff", M.putz, 0.14); N.kasten(x - b - 0.18, y0, 0.02, x + b + 0.18, y0 + 0.05, 0.18, "hu"); }

    if (loch) {
      raum(N, x, y0, 0, ["#1a2550", M.streifen], l);
      // Ein Bett, in dem einer schläft; der Mond scheint auf den Boden.
      N.stil("#2a2440", M.holz, 0.3); N.kasten(x - 0.9, y0, -1.75, x + 0.9, y0 + 0.34, -1.05, "hu", 0.6, 1); N.kasten(x - 0.92, y0, -1.75, x - 0.82, y0 + 0.8, -1.05, "hu", 0.6, 1);
      papier(N, 8, x + 0.02, y0 + 0.12, -1.2, 1.36, 0, 0.42, false, "#7a86c8");
      N.stil("#6f8ae0", M.putz, 0.5); N.a = 0.35; N.durch = true; N.vier([x - 0.55, y0 + 0.01, -0.3], [x + 0.1, y0 + 0.01, -0.3], [x + 0.35, y0 + 0.01, -1], [x - 0.2, y0 + 0.01, -1]); N.durch = false; N.a = 1;
      if (F.art === "offen") {
        // Die Flügel, nach innen aufgeschlagen, und die wehenden Vorhänge.
        for (const s of [-1, 1]) {
          const ax = x + s * (b - 0.02), bx = x + s * (b - 0.16), z0 = -0.25, z1 = -0.92;
          N.stil(dunkler(P.zier, 0.62), M.putz, 0.12);
          const L = (t0, t1, q0, q1) => { const A = [ax + (bx - ax) * t0, y0 + q0, z0 + (z1 - z0) * t0], B = [ax + (bx - ax) * t1, y0 + q0, z0 + (z1 - z0) * t1]; const C = [B[0], y0 + q1, B[2]], D = [A[0], y0 + q1, A[2]]; if (s < 0) N.vier(A, B, C, D); else N.vier(B, A, D, C); };
          L(0, 1, 0, 0.09); L(0, 1, 1.87, 1.96); L(0, 0.12, 0.09, 1.87); L(0.88, 1, 0.09, 1.87); L(0.12, 0.88, 1.2, 1.26);
          vorhang(N, x, y0, s, "#c3d3ff", true);
        }
      } else {
        // Der Kasten für den Rollladen.
        N.stil("#d8d2c4", M.putz, 0.05, 0.1); N.kasten(x - b - 0.02, y1 - 0.02, -0.02, x + b + 0.02, y1 + 0.13, 0.13, "h", 0.8, 1.1);
        N.stil("#d8342c", M.putz, 0.2); N.wand(x - b, y1 + 0.03, x + b, y1 + 0.08, 0.135);
      }
      return;
    }
    if (gold) {
      raum(N, x, y0, 2, ["#ffa62e", M.damast], l);
      const w = 10 + ((k / K.GOLD_ALLE) % 3), w2 = 10 + ((k / K.GOLD_ALLE + 1) % 3);
      papier(N, w, x - 0.28, y0 + 0.05, -0.42, 1.5, 0.9, 0.95);
      papier(N, w2, x + 0.38, y0 + 0.05, -0.75, 1.45, 0.8, 0.9, true);
      MOEBEL.luester(N, x, y0, { fbM: "#e8b84a" });
      // Das Schild und die Wimpel.
      const v = 1 - 3 / 6;
      N.stil("#ffffff", M.schild, 0.75); N.vier([x - 0.72, y0 - 0.56, 0.12], [x + 0.72, y0 - 0.56, 0.12], [x + 0.72, y0 - 0.16, 0.12], [x - 0.72, y0 - 0.16, 0.12], 0.0, v + 0.004, 1, v + 0.162);
      for (let i = 0; i < 9; i += 1) { const t = i / 8, xx = x + (t - 0.5) * 2 * (b + 0.08), yy = y1 + 0.1 - 0.3 * 4 * t * (1 - t); N.stil(["#e63946", "#ffd23f", "#2a9d8f", "#457b9d"][i % 4], M.putz, 0.6); N.durch = true; N.fl = 0.18; const p = N.ecke(xx - 0.09, yy, 0.16, 0, 0, 1, 0, 0, 1, 0.02); N.ecke(xx, yy - 0.2, 0.16, 0, 0, 1, 0, 0, 0.9, 0.2); N.ecke(xx + 0.09, yy, 0.16, 0, 0, 1, 0, 0, 1, 0.02); N.drei(p, p + 1, p + 2); N.durch = false; N.fl = 0; }
      return;
    }
    // Bewohnt und zu: warmes Licht, jemand lebt darin.
    const Z = ZIMMER[F.wer];
    raum(N, x, y0, 1, Z.wand, l >> 4);
    for (const m of Z.moebel) MOEBEL[m](N, x, y0, Z, l >> 5);
    if (Z.wer === 14) papier(N, 14, x + ((l >> 6) % 2 ? 0.2 : -0.2), y0 - 0.02, -0.34, 1.2, 0, 0.62, Boolean((l >> 7) % 2));
    else papier(N, Z.wer, x + (((l >> 6) % 5) - 2) * 0.05 - (Z.moebel.includes("notenpult") || Z.moebel.includes("staffelei") ? 0.12 : 0), y0, -0.62, Z.wer === 5 ? 1.55 : 1.5, Z.wiegt || 0, 0.8);
    const vf = ["#c8455a", "#2f7f8f", "#e0a63a", "#7a5aa0", "#fff2d8"][(l >> 8) % 5];
    vorhang(N, x, y0, -1, vf, false); vorhang(N, x, y0, 1, vf, false);
    // Glas und Kreuz.
    N.stil("#bfe0ff", M.putz, 0, 0.7); N.a = 0.07; N.durch = true; N.wand(x - b, y0, x + b, y1, -0.13); N.stil("#ffffff", M.putz, 0.9); N.a = 0.07; N.durch = true;
    N.vier([x - b + 0.1, y0 + 0.5, -0.12], [x - b + 0.42, y0 + 0.5, -0.12], [x + 0.1, y1 - 0.1, -0.12], [x - 0.22, y1 - 0.1, -0.12]); N.durch = false; N.a = 1;
    N.stil(P.zier, M.putz, 0.12);
    N.kasten(x - 0.03, y0, -0.16, x + 0.03, y1, -0.09, "hou"); N.kasten(x - b, y0 + 1.36, -0.16, x + b, y0 + 1.41, -0.09, "hlr");
    N.kasten(x - b, y0, -0.16, x - b + 0.06, y1, -0.09, "hlou"); N.kasten(x + b - 0.06, y0, -0.16, x + b, y1, -0.09, "hrou"); N.kasten(x - b, y0, -0.16, x + b, y0 + 0.07, -0.09, "hlru"); N.kasten(x - b, y1 - 0.06, -0.16, x + b, y1, -0.09, "hlro");
    // Ein Blumenkasten – oder nichts.
    if ((l >> 9) % 5 < 3 && kap !== 5) {
      N.stil(P.band, M.holz, 0.05, 0, 1); N.kasten(x - 0.62, y0, 0.02, x + 0.62, y0 + 0.16, 0.17, "hu");
      const [u0, v0, u1, v1] = feldUV(12, 4);
      const bl = kap === 4 ? "#ffffff" : ["#ff8fa3", "#ffd166", "#ffffff", "#f28482"][(l >> 11) % 4];
      N.stil(bl, M.tiere, 0.18); N.durch = true;
      for (let i = 0; i < 3; i += 1) N.vier([x - 0.66 + i * 0.44, y0 + 0.08, 0.13], [x - 0.22 + i * 0.44, y0 + 0.08, 0.13], [x - 0.22 + i * 0.44, y0 + 0.46, 0.16], [x - 0.66 + i * 0.44, y0 + 0.46, 0.16], u0, v0, u1, v1);
      N.durch = false;
    }
  }

  // Die Wand eines Stockwerks um seine Fenster herum, mit Gesims und Zierat.
  function wandBauen(N, S, kap) {
    const P = KAP[kap], H = K.H, y0 = K.SIMS, y1 = K.SIMS + K.FH, b = K.FB;
    const [c, m, uv] = P.wand;
    const xs = S.fenster.map((F) => F.x).sort((p, q) => p - q);
    N.stil(c, m, 0, 0.02, uv);
    // Unten, oben, dazwischen: unter dem Gesims ist es dunkler.
    N.wand(-HB, 0, HB, y0, 0, [0.95, 0.95, 1, 1]);
    N.wand(-HB, y1, HB, H, 0, [1, 1, 0.66, 0.66]);
    let a = -HB;
    for (const x of [...xs, null]) { const bis = x === null ? HB : x - b; N.wand(a, y0, bis, y1, 0); if (x !== null) a = x + b; }
    // Die Seiten des Turms.
    N.vier([-HB, 0, -3], [-HB, 0, 0], [-HB, H, 0], [-HB, H, -3], 0, 0, 1.6, 2, [0.5, 0.8, 0.8, 0.5]);
    N.vier([HB, 0, 0], [HB, 0, -3], [HB, H, -3], [HB, H, 0], 0, 0, 1.6, 2, [0.8, 0.5, 0.5, 0.8]);
    // Das Gesims zwischen den Stockwerken.
    N.stil(P.sims, M.putz, 0, 0.05);
    N.kasten(-HB - 0.06, -0.09, 0, HB + 0.06, 0.03, 0.17, "h", 0.68, 1.06);
    N.stil(P.zier, M.putz, 0, 0.03);
    N.kasten(-HB, 0.03, 0, HB, 0.11, 0.09, "hlr", 0.9, 1);
    if (kap === 0) {
      for (const s of [-1, 1]) for (let i = 0; i < 5; i += 1) N.kasten(s < 0 ? -HB - 0.03 : HB - (i % 2 ? 0.36 : 0.52), 0.14 + i * 0.69, 0, s < 0 ? -HB + (i % 2 ? 0.36 : 0.52) : HB + 0.03, 0.14 + i * 0.69 + 0.62, 0.06, "h", 0.94, 1.02);
    } else if (kap === 1) {
      for (const s of [-1, 1]) N.kasten(s < 0 ? -HB - 0.02 : HB - 0.22, 0.11, 0, s < 0 ? -HB + 0.22 : HB + 0.02, H - 0.09, 0.08, "hou", 1, 0.8);
      N.stil("#7a2c1c", M.ziegel, 0, 0, 1.2); N.wand(-HB, H - 0.36, HB, H - 0.2, 0.02);
      for (let i = 0; i < 20; i += 1) { N.stil(P.sims, M.putz, 0); const x = -HB + 0.1 + i * 0.415; N.kasten(x, H - 0.22, 0, x + 0.16, H - 0.09, 0.1, "ho", 0.7, 0.9); }
    } else if (kap === 2) {
      N.stil("#ffffff", M.dinge, 0.12, 0.35); for (let i = 0; i < 8; i += 1) N.vier([-HB + i * 1.025, H - 0.44, 0.02], [-HB + (i + 1) * 1.025, H - 0.44, 0.02], [-HB + (i + 1) * 1.025, H - 0.12, 0.05], [-HB + i * 1.025, H - 0.12, 0.05], 0.502, 0.003, 0.998, 0.122);
      for (const s of [-1, 1]) { N.stil(P.sims, M.putz, 0, 0.4); N.dreh(s * (HB - 0.12), 0.1, 0, [[0.1, 0], [0.1, H - 0.3], [0.15, H - 0.2]], 8, -0.25, 0.25); N.stil("#2f6f55", M.laub, 0.05); N.durch = true; N.vier([s * (HB - 0.3) - 0.22, 0.1, 0.05], [s * (HB - 0.3) + 0.22, 0.1, 0.05], [s * (HB - 0.3) + 0.16, H - 0.4, 0.07], [s * (HB - 0.3) - 0.16, H - 0.4, 0.07], 0, 0, 0.5, 3.2); N.durch = false; }
    } else if (kap === 3) {
      N.stil(P.zier, M.holz, 0, 0, 1);
      N.kasten(-HB, 0.1, 0, HB, 0.3, 0.05, "hlr"); N.kasten(-HB, H - 0.3, 0, HB, H - 0.12, 0.05, "hlr", 0.8, 0.7);
      for (const x of [-HB, HB - 0.2, ...xs.slice(1).map((x, i) => (x + xs[i]) / 2 - 0.09)]) N.kasten(x, 0.3, 0, x + 0.2, H - 0.3, 0.05, "hou");
      const sch = (xa, xb, ya, yb) => N.vier([xa, ya, 0.035], [xa + 0.17, ya, 0.035], [xb + 0.17, yb, 0.035], [xb, yb, 0.035]);
      for (const x of xs) { sch(x - b - 0.05, x - 0.5, 0.3, y0 - 0.12); sch(x + 0.4, x + b - 0.1, 0.3, y0 - 0.12); sch(x + b - 0.12, x + 0.38, 0.3, y0 - 0.12); sch(x - 0.52, x - b - 0.02, 0.3, y0 - 0.12); }
    } else if (kap === 4) {
      N.stil("#ffffff", M.putz, 0.14); N.kasten(-HB - 0.08, 0.03, 0.02, HB + 0.08, 0.13, 0.16, "h", 0.9, 1.05);
      for (let i = 0; i < 17; i += 1) { const x = -HB + 0.2 + i * 0.49 + ((S.saat >> i) % 3) * 0.05, l = 0.12 + ((S.saat >> (i + 3)) % 5) * 0.05; N.stil("#e4f3ff", M.putz, 0.2, 0.9); const p = N.ecke(x - 0.035, -0.09, 0.16, 0, 0, 1, 0, 0); N.ecke(x, -0.09 - l, 0.16, 0, 0, 1, 0, 0); N.ecke(x + 0.035, -0.09, 0.16, 0, 0, 1, 0, 0); N.drei(p, p + 1, p + 2); }
    } else {
      for (const s of [-1, 1]) { N.stil(P.zier, M.putz, 0.1, 0.8); N.dreh(s * (HB - 0.12), 0.1, 0, [[0.14, 0], [0.09, 0.12], [0.09, H - 0.4], [0.16, H - 0.22]], 8, -0.25, 0.25); }
      for (let i = 0; i < 13; i += 1) { N.stil("#fff1b8", M.putz, 1); N.scheibe(-3.7 + i * 0.617, H - 0.22, 0.02, 0.045, 7); }
    }
  }

  // Die Terrasse: Dach des alten Hauses, Säulen, dahinter nur Himmel.
  function terrasseBauen(N, S, kap) {
    const P = KAP[kap], V = KAP[kap - 1] || P, H = K.H;
    N.stil(V.sims, M.putz, 0, 0.06);
    N.kasten(-HB - 0.16, -0.2, -3, HB + 0.16, 0.04, 0.2, "h", 0.66, 1.05);
    N.stil("#d9b48a", M.fliesen, 0.1, 0.2, 1.4); N.vier([-HB, 0.045, 0.1], [HB, 0.045, 0.1], [HB, 0.045, -3.2], [-HB, 0.045, -3.2], 0, 0, 6, 2.4, [1, 1, 0.7, 0.7]);
    // Geländer hinten, Säulen, Balken darüber.
    N.stil(P.zier, M.putz, 0, 0.08);
    N.kasten(-HB, 0.92, -3.1, HB, 1.0, -2.98, "h"); for (let i = 0; i < 22; i += 1) N.dreh(-HB + 0.2 + i * 0.37, 0.04, -3.04, [[0.05, 0], [0.085, 0.25], [0.035, 0.6], [0.06, 0.88]], 6, -0.25, 0.25);
    for (const x of [-HB + 0.28, -1.35, 1.35, HB - 0.28]) for (const z of [-0.25, -2.7]) { N.stil(P.zier, M.putz, 0, 0.12); N.dreh(x, 0.04, z, [[0.28, 0], [0.28, 0.12], [0.19, 0.2], [0.17, H - 0.75], [0.27, H - 0.6], [0.29, H - 0.5]], 12); if (kap === 2 || kap === 1) { N.stil("#3f7f4a", M.laub, 0.05); N.durch = true; N.dreh(x, 0.04, z, [[0.23, 0], [0.2, 1], [0.21, 2.2], [0.27, H - 0.6]], 9); N.durch = false; } }
    N.stil(P.zier, M.putz, 0, 0.05); N.kasten(-HB - 0.05, H - 0.48, -3, HB + 0.05, H, 0.04, "h", 0.86, 0.95);
    N.stil(dunkler(P.zier, 0.7), M.holz, 0.08, 0, 1); N.vier([-HB, H - 0.48, -3], [HB, H - 0.48, -3], [HB, H - 0.48, 0], [-HB, H - 0.48, 0], 0, 0, 4, 1.4);
    // Tischchen, Bäumchen, jemand liest.
    const w = S.saat % 11, w2 = [0, 15, 7, 2, 5][kap % 5];
    N.stil(P.band, M.putz, 0, 0.3); N.dreh(0, 0.04, -1.7, [[0.26, 0], [0.04, 0.06], [0.04, 0.72], [0.48, 0.74], [0.48, 0.78], [0.0, 0.79]], 14);
    papier(N, ZIMMER[w].wer, -0.72, 0.05, -1.9, 1.55, ZIMMER[w].wiegt || 0, 0.45); papier(N, w2 === ZIMMER[w].wer ? 3 : w2, 0.8, 0.05, -1.8, 1.5, 0.3, 0.45, true);
    for (const x of [-2.7, 2.7]) { N.stil("#b5532f", M.putz, 0, 0.1); N.dreh(x, 0.04, -1.2, [[0.22, 0], [0.32, 0.45], [0.35, 0.5], [0.0, 0.48]], 12); N.stil("#5b3a22", M.putz); N.kasten(x - 0.03, 0.5, -1.23, x + 0.03, 1.2, -1.17, "h"); N.stil(kap >= 4 ? "#e8f3ff" : "#4f9450", M.laub, 0.06); N.durch = true; N.uv = 0.8; N.kugel(x, 1.62, -1.2, 0.52, 12); N.durch = false; }
    // Lichterkette und Wirtshausschild.
    for (let j = 0; j < 3; j += 1) for (let i = 1; i < 10; i += 1) { const t = i / 10, a = [-HB + 0.28, -1.35, 1.35][j], e = [-1.35, 1.35, HB - 0.28][j]; N.stil(["#ffe08a", "#ff9e7a", "#a8e6ff"][i % 3], M.putz, 1); N.kugel(a + (e - a) * t, H - 0.66 - 1.4 * t * (1 - t), 0.02, 0.05, 6); }
    const nr = kap === 5 ? 5 : 4, v = 1 - (nr + 1) / 6;
    N.stil("#ffffff", M.schild, 0.35); N.vier([-1.1, H - 0.44, 0.06], [1.1, H - 0.44, 0.06], [1.1, H - 0.06, 0.06], [-1.1, H - 0.06, 0.06], 0, v + 0.004, 1, v + 0.162);
  }

  // Unten das Musikhaus: Schaufenster, Markise, Tür.
  function ladenBauen(N) {
    const P = KAP[0], H = K.EG;
    N.stil(P.wand[0], P.wand[1], 0, 0.02, P.wand[2]);
    N.wand(-HB, 3.55, HB, H, 0, [0.85, 0.85, 0.66, 0.66]);
    N.stil("#6b1f2c", M.putz, 0, 0.35);
    N.wand(-HB, 0, HB, 0.55, 0.02); N.wand(-HB, 3.2, HB, 3.55, 0.02);
    for (const x of [-HB, -1.02, 0.86, HB - 0.18]) { N.stil("#7d2636", M.putz, 0, 0.35); N.kasten(x, 0, 0, x + 0.18, 3.55, 0.08, "hou"); }
    N.stil("#e8c66e", M.putz, 0.05, 0.6); N.kasten(-HB, 0.55, 0, HB, 0.61, 0.1, "h"); N.kasten(-HB, 3.17, 0, HB, 3.22, 0.09, "h");
    // Zwei Schaufenster und in der Mitte die Tür.
    for (const [a, b, wand] of [[-HB + 0.18, -1.02, "#d9a441"], [1.04, HB - 0.18, "#c8604a"]]) {
      const u = 0.55, o = 3.2, z = -2.6;
      N.stil(wand, M.damast, 0.8, 0, 1); N.vier([a, u, z], [b, u, z], [b, o, z], [a, o, z], 0, 0, 3, 2.6, [0.75, 0.75, 1, 1]);
      N.stil(dunkler(wand, 0.8), M.damast, 0.75, 0, 1); N.vier([a, u, 0], [a, u, z], [a, o, z], [a, o, 0], 0, 0, 2.6, 2.6, [0.6, 0.8, 1, 0.7]); N.vier([b, u, z], [b, u, 0], [b, o, 0], [b, o, z], 0, 0, 2.6, 2.6, [0.8, 0.6, 0.7, 1]);
      N.stil("#b9773e", M.parkett, 0.75, 0, 1); N.vier([a, u, 0], [b, u, 0], [b, u, z], [a, u, z], 0, 0, 3, 2.6);
      N.stil("#fff0d4", M.putz, 0.75); N.vier([a, o, z], [b, o, z], [b, o, 0], [a, o, 0]);
      N.stil("#cfe6ff", M.putz, 0, 1); N.a = 0.12; N.durch = true; N.wand(a, u, b, o, -0.02); N.stil("#ffffff", M.putz, 0.9); N.a = 0.09; N.durch = true; N.vier([a + 0.3, u + 0.2, -0.01], [a + 0.9, u + 0.2, -0.01], [a + 1.9, o - 0.1, -0.01], [a + 1.3, o - 0.1, -0.01]); N.durch = false; N.a = 1;
    }
    // Links steht ein Flügel im Schaufenster, daneben die Geigerin; rechts Geigen und das Grammophon.
    N.t = lage(eins(), -2.75, 0.56, -1.35, 0, 0.95); fluegelBauen(N, 0.35); N.t = null;
    papier(N, 2, -1.5, 0.56, -0.7, 1.55, 0.5, 0.75);
    N.t = lage(eins(), 1.55, 0.56, -0.5, 0, 1.15); MOEBEL.grammo(N, 0, 0); N.t = null;
    papier(N, 13, 1.75, 0.56, -0.9, 1.6, 0.4, 0.75);
    for (let i = 0; i < 4; i += 1) { const x = 1.75 + i * 0.6; N.stil(["#b5622a", "#8a3f1c", "#c98a3a", "#a04a20"][i], M.putz, 0.5, 0.6); N.t = lage(eins(), x, 1.95, -2.4, 0.12 * (i % 2 ? 1 : -1), 1); N.dreh(0, 0, 0, [[0.02, 0], [0.19, 0.08], [0.2, 0.2], [0.12, 0.32], [0.16, 0.44], [0.13, 0.56], [0.02, 0.6]], 8, -0.25, 0.25); N.stil("#2a1a14", M.putz, 0.3); N.kasten(-0.025, 0.1, 0.18, 0.025, 1.0, 0.24, "h"); N.t = null; }
    MOEBEL.luester(N, -2.5, 0.62); MOEBEL.luester(N, 2.5, 0.62);
    // Die Tür.
    N.stil("#7a2434", M.holz, 0.05, 0.3, 1); N.wand(-0.84, 0, 0.86, 3.2, -0.14, [0.7, 0.7, 1, 1]);
    for (const x of [-0.7, 0.08]) { N.stil("#ffd98a", M.damast, 0.85, 0, 0.6); N.wand(x, 1.15, x + 0.62, 2.9, -0.13); N.stil("#8f3042", M.putz, 0, 0.3); N.kasten(x, 0.3, -0.14, x + 0.62, 0.95, -0.08, "h"); }
    N.stil("#e8c66e", M.putz, 0.2, 0.9); N.kugel(0.0, 1.05, -0.06, 0.05, 8);
    N.stil("#c9b69a", M.putz); N.kasten(-1.1, 0, -0.1, 1.1, 0.12, 0.25, "h");
    // Das Schild und die Markise.
    N.stil("#ffffff", M.schild, 0.3); N.vier([-2.4, 3.7, 0.1], [2.4, 3.7, 0.1], [2.4, 4.42, 0.1], [-2.4, 4.42, 0.1], 0, 5 / 6 + 0.004, 1, 1 - 0.004);
    N.stil("#e8c66e", M.putz, 0.1, 0.5); N.kasten(-2.47, 3.63, 0, 2.47, 3.7, 0.14, "h"); N.kasten(-2.47, 4.42, 0, 2.47, 4.49, 0.14, "h");
    for (let i = 0; i < 16; i += 1) { N.stil(i % 2 ? "#fff3dc" : "#c1352e", M.putz, 0.14); const a = -HB + (i * 2 * HB) / 16, b = a + (2 * HB) / 16; N.vier([a, 3.2, 0.2], [b, 3.2, 0.2], [b, 3.52, 0.03], [a, 3.52, 0.03]); N.vier([a, 3.06, 0.2], [b, 3.06, 0.2], [b, 3.2, 0.2], [a, 3.2, 0.2], 0, 0, 1, 1, [0.9, 0.9, 1, 1]); }
    for (let i = 0; i < 9; i += 1) { N.stil("#ffe6a8", M.putz, 1); N.kugel(-2.4 + i * 0.6, 4.6, 0.12, 0.06, 6); }
    N.stil(P.zier, M.putz); for (const s of [-1, 1]) for (let i = 0; i < 2; i += 1) N.kasten(s < 0 ? -HB : HB - 0.5, 3.6 + i * 0.68, 0, s < 0 ? -HB + 0.5 : HB, 4.2 + i * 0.68, 0.06, "h");
  }

  // Alles eines Stockwerks, Stück für Stück gebaut (je Bild ein Schritt).
  function stockSchritte(S) {
    const N = netzNeu(9000), kap = kapVon(S.k);
    const l = [];
    if (S.k === 0) l.push(() => ladenBauen(N));
    else if (S.art === "terrasse") l.push(() => terrasseBauen(N, S, kap));
    else {
      l.push(() => wandBauen(N, S, kap));
      // Nebeneinander wohnt nie zweimal derselbe.
      S.fenster.forEach((F) => { F.wer = (S.saat + F.nr * 4 + (F.leben % 3)) % ZIMMER.length; });
      for (const F of S.fenster) l.push(() => fensterBauen(N, F, kap, S.k));
    }
    return { N, l, k: S.k };
  }

  // ---------------------------------------------------------------------------
  // Die Stücke (Ursprung: Mitte unten, wo sie aufstehen), der Balken, die Leute
  // ---------------------------------------------------------------------------
  const LACK = "#15121c";
  // Räder unter einem Stück.
  function rollen(N, xs, zs, r = 0.075) {
    for (const x of xs) for (const z of zs) {
      N.stil("#e2b04a", M.putz, 0.05, 0.8); N.kasten(x - 0.05, r, z - 0.05, x + 0.05, r * 2.1, z + 0.05, "u");
      N.stil("#33303c", M.putz, 0, 0.4); const T = N.t; const L = lage(eins(), x, r, z + 0.05, 0, 1, 0, Math.PI / 2); N.t = T ? mal(new Float32Array(16), T, L) : L; N.dreh(0, 0, 0, [[0.0, 0], [r, 0], [r, 0.08], [0.0, 0.08]].map(([a, b]) => [Math.max(a, 1e-4), b]), 9); N.t = T;
    }
  }
  // Ein Konzertflügel, der Deckel offen – innen Gold.
  function fluegelBauen(N, e = 0.06) {
    const T0 = N.t, dreh = lage(eins(), 0, 0, 0, 0, 1, -0.34);
    N.t = T0 ? mal(new Float32Array(16), T0, dreh) : dreh;
    const um = [[-0.8, 0.44], [-0.3, 0.44], [0.0, 0.41], [0.2, 0.3], [0.36, 0.14], [0.56, 0.05], [0.74, 0.0], [0.82, -0.12], [0.82, -0.3], [0.74, -0.42], [0.4, -0.44], [-0.8, -0.44]];
    N.stil(LACK, M.putz, e, 1); N.platte(um, 0.5, 0.79, 0, -0.1);
    // Ein goldener Strich um den Bauch, innen der Resonanzboden mit Saiten.
    N.stil("#d9a441", M.putz, 0.12, 0.7); for (let i = 0; i < um.length - 1; i += 1) { const a = um[i], b = um[i + 1]; const q = 1.008; N.vier([a[0] * q, 0.52, a[1] * q], [b[0] * q, 0.52, b[1] * q], [b[0] * q, 0.54, b[1] * q], [a[0] * q, 0.54, a[1] * q]); }
    N.stil("#e0a63a", M.streifen, 0.35, 0.6, 0.25); const m = N.ecke(0, 0.795, -0.1, 0, 1, 0, 0, 0); um.forEach((p, i) => { N.ecke(p[0] * 0.94, 0.795, p[1] * 0.9, 0, 1, 0, p[0] * 4, p[1] * 4); if (i) N.drei(m, m + i, m + i + 1); });
    // Tasten.
    N.stil(LACK, M.putz, e, 0.9); N.kasten(-0.98, 0.5, -0.44, -0.8, 0.6, 0.44, "");
    N.stil("#ffffff", M.dinge, 0.3, 0.3); N.vier([-0.985, 0.6, -0.4], [-0.985, 0.6, 0.4], [-0.82, 0.66, 0.4], [-0.82, 0.66, -0.4], 0.502, 0.128, 0.998, 0.248);
    N.stil(LACK, M.putz, e, 0.9); N.kasten(-0.84, 0.6, -0.44, -0.8, 0.79, 0.44, "");
    // Notenständer mit einem Blatt.
    N.stil(LACK, M.putz, e, 0.8); N.vier([-0.62, 0.8, 0.26], [-0.62, 0.8, -0.26], [-0.52, 1.04, -0.26], [-0.52, 1.04, 0.26]); N.stil("#fffaf0", M.putz, 0.4); N.vier([-0.635, 0.82, 0.18], [-0.635, 0.82, -0.12], [-0.54, 1.03, -0.12], [-0.54, 1.03, 0.18]);
    // Der Deckel: hinten angeschlagen, schräg offen, gestützt.
    const w = 1.0, dy = Math.sin(w), dz = Math.cos(w);
    const auf = (p, d) => { const t = p[1] + 0.44; return [p[0], 0.8 + t * dy + d * dz, -0.44 + t * dz - d * dy]; };
    const d = um.filter((p) => p[0] >= -0.45 || p === um[0] || p === um[11]).map((p) => [Math.max(-0.52, p[0]), p[1]]);
    const fl = (h, c, gl, le, umk) => { N.stil(c, M.putz, le, gl); const n0 = umk ? [0, -dz, dy] : [0, dz, -dy]; const p0 = auf([0.05, -0.1], h); const k = N.ecke(p0[0], p0[1], p0[2], ...n0, 0, 0, 1.15); d.concat([d[0]]).forEach((q, i) => { const r = auf(q, h); N.ecke(r[0], r[1], r[2], ...n0, 0, 0, 0.72 + 0.42 * clamp(1 - (q[1] + 0.44), 0, 1)); if (i) N.drei(k, k + i, k + i + 1); }); };
    fl(0, "#dd8f2e", 0.9, 0.4, true); fl(0.035, LACK, 1, e, false);
    N.stil(LACK, M.putz, e, 0.8); d.forEach((q, i) => { const r = d[(i + 1) % d.length]; N.vier(auf(q, 0), auf(r, 0), auf(r, 0.035), auf(q, 0.035)); });
    N.stil("#d9a441", M.putz, 0.2, 0.6); N.vier([0.16, 0.8, 0.28], [0.185, 0.8, 0.28], [0.185, 1.38, -0.07], [0.16, 1.38, -0.07]);
    // Drei gedrechselte Beine auf Rollen und die Lyra mit den Pedalen.
    for (const [x, z] of [[-0.66, 0.32], [-0.66, -0.32], [0.62, -0.2]]) { N.stil(LACK, M.putz, e, 0.9); N.dreh(x, 0.13, z, [[0.045, 0], [0.05, 0.06], [0.035, 0.1], [0.07, 0.26], [0.085, 0.38]], 8); }
    rollen(N, [-0.66], [0.32, -0.32], 0.07); rollen(N, [0.62], [-0.2], 0.07);
    N.stil("#d9a441", M.putz, 0.1, 0.8); N.kasten(-0.42, 0.16, -0.02, -0.38, 0.5, 0.02, ""); N.kasten(-0.3, 0.16, -0.02, -0.26, 0.5, 0.02, ""); N.kasten(-0.46, 0.13, -0.06, -0.22, 0.17, 0.06, "");
    N.t = T0;
  }
  // Fass und Käse: runde Dinge, die wirklich rollen (Ursprung: ihre Achse).
  const FASS_R = 0.62, KAESE_R = 0.6;
  function fassBauen(N) {
    N.t = lage(eins(), 0, 0, 0, 0, 1, 0, Math.PI / 2);
    N.stil("#a8683a", M.holz, 0.03, 0.12, 1); N.dreh(0, -0.4, 0, [[0.52, 0, 0.75], [0.58, 0.16], [0.62, 0.4, 1.1], [0.58, 0.64], [0.52, 0.8, 0.85]], 22);
    N.stil("#565262", M.putz, 0, 0.7); for (const [y, r] of [[0.02, 0.545], [0.16, 0.595], [0.6, 0.6], [0.74, 0.55]]) N.dreh(0, -0.4 + y, 0, [[r, 0], [r + 0.012, 0.035], [r, 0.07]], 22);
    N.t = null;
    N.stil("#ffffff", M.dinge, 0.06, 0.05); N.scheibe(0, 0, 0.37, 0.5, 22, 0.002, 0.502, 0.498, 0.998, 1.05, 0.85); N.stil("#8a5228", M.holz); N.t = lage(eins(), 0, 0, -0.37, 0, 1, Math.PI); N.scheibe(0, 0, 0, 0.5, 16); N.t = null;
  }
  function kaeseBauen(N) {
    // Ein Achtel fehlt schon.
    N.t = lage(eins(), 0, 0, 0, 0, 1, 0, Math.PI / 2);
    N.stil("#e2a02a", M.putz, 0.05, 0.25); N.dreh(0, -0.26, 0, [[0.53, 0, 0.8], [0.6, 0.06], [0.6, 0.46], [0.53, 0.52, 1.1]], 24, 0.07, 0.93);
    N.t = null;
    N.stil("#ffffff", M.dinge, 0.14, 0.12);
    const m = N.ecke(0, 0, 0.26, 0, 0, 1, 0.75, 0.75);
    for (let i = 0; i <= 24; i += 1) { const w = -Math.PI / 2 + (0.07 + (0.86 * i) / 24) * TAU, c = Math.cos(w), s = Math.sin(w); N.ecke(c * 0.535, s * 0.535, 0.26, 0, 0, 1, 0.75 + c * 0.245, 0.75 + s * 0.245); if (i) N.drei(m, m + i, m + i + 1); }
    N.stil("#ffe27a", M.punkte, 0.2, 0, 1.4); for (const [w, o] of [[-Math.PI / 2 + 0.07 * TAU, 1], [-Math.PI / 2 - 0.07 * TAU, -1]]) { const c = Math.cos(w) * 0.6, s = Math.sin(w) * 0.6; if (o > 0) N.vier([0, 0, 0.26], [0, 0, -0.26], [c, s, -0.26], [c, s, 0.26], 0, 0, 0.4, 0.5); else N.vier([0, 0, -0.26], [0, 0, 0.26], [c, s, 0.26], [c, s, -0.26], 0, 0, 0.4, 0.5); }
  }
  // Die Badewanne: Email, Löwenfüsse, ein Hahn; das Wasser ist ein eigenes Netz.
  function wanneBauen(N) {
    const n = 26, prof = [[0.52, 0.0, 0.7], [0.72, 0.1, 0.85], [0.84, 0.32], [0.86, 0.5], [0.92, 0.55, 1.1], [0.92, 0.6, 1.1], [0.84, 0.58, 1.05], [0.8, 0.45, 0.8], [0.7, 0.15, 0.6]];
    N.stil("#fbfbff", M.putz, 0.08, 0.8);
    const p0 = N.n, m = prof.length;
    for (let i = 0; i <= n; i += 1) {
      const w = (i / n) * TAU, s = Math.sin(w), c = Math.cos(w);
      prof.forEach(([r, y, h = 1], j) => { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(m - 1, j + 1)]; const dy = b[1] - a[1], dr = b[0] - a[0], l = Math.hypot(dy, dr) || 1; const sp = r - 0.92 + 0.42; N.ecke(s * r * 0.92, 0.2 + y + (y > 0.45 ? 0.07 * s * s * s * s * (s > 0 ? 1 : 0.2) : 0), c * sp, (s * dy) / l, -dr / l, (c * dy) / l, 0, 0, h); });
    }
    for (let i = 0; i < n; i += 1) for (let j = 0; j < m - 1; j += 1) { const a = p0 + i * m + j, b = a + m; N.drei(a, b, b + 1); N.drei(a, b + 1, a + 1); }
    N.stil("#e2b04a", M.putz, 0.08, 0.9);
    for (const x of [-0.46, 0.46]) for (const z of [-0.2, 0.2]) N.dreh(x, 0.08, z, [[0.05, 0], [0.09, 0.05], [0.05, 0.1], [0.1, 0.2]], 8);
    rollen(N, [-0.46, 0.46], [-0.2, 0.2], 0.05);
    N.kasten(-0.8, 0.78, -0.03, -0.76, 1.08, 0.03, ""); N.kasten(-0.8, 1.04, -0.03, -0.56, 1.09, 0.03, ""); N.kugel(-0.78, 1.13, 0, 0.05, 8);
  }
  function wasserBauen(N) {
    N.stil("#4cc4e8", M.putz, 0.25, 1); const n = 24, m = N.ecke(0, 0, 0, 0, 1, 0, 0, 0, 1.1);
    for (let i = 0; i <= n; i += 1) { const w = (i / n) * TAU; N.ecke(Math.cos(w) * 0.77, 0, -Math.sin(w) * 0.32, 0, 1, 0, 0, 0, 0.9); if (i) N.drei(m, m + i, m + i + 1); }
    N.stil("#7fdcf5", M.putz, 0.3, 0.8); for (let i = 0; i < 12; i += 1) { const a = Math.PI + (i / 12) * Math.PI, b = Math.PI + ((i + 1) / 12) * Math.PI; const A = [Math.cos(a) * 0.77, -Math.sin(a) * 0.32], B = [Math.cos(b) * 0.77, -Math.sin(b) * 0.32]; N.vier([A[0], -0.1, A[1]], [B[0], -0.1, B[1]], [B[0], 0, B[1]], [A[0], 0, A[1]]); }
    N.stil("#ffffff", M.putz, 0.4); for (const [x, z, r] of [[-0.45, 0.12, 0.1], [-0.33, 0.2, 0.08], [0.5, 0.05, 0.09], [0.38, 0.17, 0.11], [0.52, 0.18, 0.06], [-0.55, 0.02, 0.07]]) N.kugel(x, 0.02, z, r, 8);
    const [u0, v0, u1, v1] = feldUV(3, 4); N.stil("#ffffff", M.tiere, 0.35); N.durch = true; N.vier([-0.16, -0.05, 0.06], [0.24, -0.05, 0.06], [0.24, 0.35, 0.06], [-0.16, 0.35, 0.06], u0, v0, u1, v1); N.durch = false;
  }
  // Die Standuhr auf ihrem Rollbrett; das Pendel ist ein eigenes Netz.
  function uhrBauen(N) {
    const h = "#7a3f1e";
    N.stil("#8a6a48", M.holz, 0, 0.05, 1); N.kasten(-0.46, 0.13, -0.3, 0.46, 0.2, 0.3, ""); rollen(N, [-0.34, 0.34], [-0.2, 0.2], 0.06);
    N.stil(h, M.holz, 0.04, 0.35, 1); N.kasten(-0.36, 0.2, -0.24, 0.36, 0.56, 0.24, "u"); N.kasten(-0.27, 0.56, -0.2, -0.2, 1.3, 0.18, "u"); N.kasten(0.2, 0.56, -0.2, 0.27, 1.3, 0.18, "u"); N.stil("#3a1c10", M.holz, 0.1, 0, 1); N.wand(-0.2, 0.56, 0.2, 1.3, -0.12, [0.7, 0.7, 1, 1]);
    N.stil(h, M.holz, 0.04, 0.35, 1); N.kasten(-0.36, 1.3, -0.24, 0.36, 1.92, 0.24, "u"); N.stil("#5a2c14", M.holz, 0, 0.3, 1); N.kasten(-0.42, 1.9, -0.28, 0.42, 1.98, 0.28, ""); N.vier([-0.36, 1.98, 0.2], [0.36, 1.98, 0.2], [0.05, 2.18, 0.2], [-0.05, 2.18, 0.2]); N.stil("#e2b04a", M.putz, 0.1, 0.9); N.kugel(0, 2.22, 0.1, 0.07, 9); for (const x of [-0.36, 0.36]) N.kugel(x, 2.04, 0.18, 0.05, 8);
    N.kasten(-0.3, 0.3, 0.24, 0.3, 0.33, 0.255, "h"); N.kasten(-0.3, 0.44, 0.24, 0.3, 0.47, 0.255, "h");
    const [u0, v0, u1, v1] = feldUV(8, 4); N.stil("#ffffff", M.dinge, 0.4, 0.2); N.scheibe(0, 1.6, 0.25, 0.27, 22, u0, v0, u1, v1);
  }
  function pendelBauen(N) { N.stil("#e8b84a", M.putz, 0.25, 0.9); N.kasten(-0.012, -0.5, -0.01, 0.012, 0, 0.01, "h"); N.scheibe(0, -0.55, 0.02, 0.1, 14); }

  // Der Balken: ein Gerüstbrett mit Stahlrand, die Enden rot-weiss: Wer
  // darüber hinausrollt, fällt.
  const BZ = 0.66, BT = 0.42;     // wo der Balken vor der Wand hängt, halbe Tiefe
  function balkenBauen(N) {
    N.stil("#c98d4e", M.holz, 0.05, 0.08, 1.2); N.kasten(-3.02, -0.13, -BT, 3.02, 0, BT, "lr", 0.85, 1.08);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i += 1) { const a = 3.02 + i * 0.215, b = a + 0.215; N.stil(i % 2 ? "#fff6e6" : "#e0382c", M.putz, 0.16, 0.1); N.kasten(s < 0 ? -b : a, -0.13, -BT, s < 0 ? -a : b, 0, BT, i === 3 ? (s < 0 ? "r" : "l") : "lr", 0.85, 1.08); }
    N.stil("#4b4a58", M.putz, 0, 0.6); N.kasten(-3.9, -0.21, -BT + 0.06, 3.9, -0.13, BT - 0.06, "o", 0.7, 0.9); N.kasten(-3.02, -0.13, BT, 3.02, -0.085, BT + 0.015, "h");
    for (let i = 0; i < 9; i += 1) { N.stil("#e2b04a", M.putz, 0.1, 0.9); N.kugel(-2.8 + i * 0.7, -0.05, BT + 0.005, 0.028, 6); }
    // In der Mitte eine Wasserwaage; ihre Blase malt stapelFuellen.
    N.stil("#e2b04a", M.putz, 0.1, 0.8); N.kasten(-0.36, -0.15, BT, 0.36, 0.0, BT + 0.03, "h"); N.stil("#9be05a", M.putz, 0.7, 0.6); N.wand(-0.3, -0.122, 0.3, -0.028, BT + 0.035); N.stil("#28401c", M.putz, 0.2); for (const x of [-0.09, 0.08]) N.wand(x, -0.122, x + 0.012, -0.028, BT + 0.037);
    // Unter den Enden zwei Laternen.
    for (const s of [-1, 1]) { const x = s * 3.35; N.stil("#3a3644", M.putz, 0, 0.6); N.kasten(x - 0.012, -0.42, -0.01, x + 0.012, -0.2, 0.01, ""); N.dreh(x, -0.52, 0, [[0.14, 0], [0.02, 0.12]], 8); N.dreh(x, -0.86, 0, [[0.06, -0.03], [0.11, 0], [0.11, 0.03]], 8); N.stil("#ffd27a", M.putz, 1); N.dreh(x, -0.83, 0, [[0.09, 0, 1.2], [0.115, 0.16, 1.3], [0.1, 0.31, 1]], 8); }
  }
  // Der goldene Haken mit dem Gurt, an dem das nächste Stück kommt.
  function hakenBauen(N) {
    N.stil("#e2b04a", M.putz, 0.1, 0.9); N.kasten(-0.13, 0, -0.08, 0.13, 0.3, 0.08, ""); N.kugel(0, -0.06, 0, 0.09, 8); N.stil("#4b4a58", M.putz, 0, 0.5); N.kasten(-0.02, 0.3, -0.02, 0.02, 26, 0.02, "");
    N.stil("#c1352e", M.putz, 0.12); for (const s of [-1, 1]) N.vier(s < 0 ? [-0.8, -0.95, 0.3] : [0.74, -0.95, 0.3], s < 0 ? [-0.74, -0.95, 0.3] : [0.8, -0.95, 0.3], [s * 0.02 + 0.03, -0.05, 0.04], [s * 0.02 - 0.03, -0.05, 0.04]);
  }

  // Zwei Zügelmänner aus Holz, auf den Balkenenden, je an ihrem Seil. Links
  // der runde mit dem Schnauz, rechts der lange mit dem roten Schal. Das
  // Seil läuft bei x = 0, z = 0.2 vorbei; sie schauen zur Mitte.
  function mannBauen(N, wer) {
    const l = wer > 0, haut = "#f0b98d", kleid = l ? "#3f7f5a" : "#355c9a", hemd = l ? "#f2ead8" : "#e8dcc0", hose = l ? "#6b4a30" : "#355c9a";
    const b = l ? 0.72 : 1.18, h = l ? 1.16 : 0.94;
    // Beine und Schuhe
    N.stil(hose, M.putz, 0.08); for (const x of [-0.11, 0.11]) N.dreh(x * b, 0.06, 0, [[0.085 * b, 0], [0.095 * b, 0.4 * h]], 9);
    N.stil("#3a241a", M.putz, 0.03, 0.4); for (const x of [-0.11, 0.11]) N.kasten(x * b - 0.09, 0, -0.1, x * b + 0.09, 0.09, 0.17, "u");
    // Bauch
    N.stil(kleid, M.putz, 0.08); N.dreh(0, 0.4 * h, 0, [[0.16 * b, 0, 0.8], [0.25 * b, 0.1], [0.27 * b, 0.22], [0.22 * b, 0.4]], 13);
    N.stil(hemd, l ? M.putz : M.streifen, 0.08, 0, 0.12); N.dreh(0, 0.4 * h + 0.3, 0, [[0.255 * b, 0], [0.23 * b, 0.14], [0.1, 0.26, 1.05]], 13);
    N.stil(kleid, M.putz, 0.08); for (const x of [-0.1, 0.1]) N.kasten(x * b - 0.03, 0.4 * h + 0.24, 0.14 * b, x * b + 0.03, 0.4 * h + 0.5, 0.26 * b, "h"); N.stil("#e2b04a", M.putz, 0.1, 0.9); for (const x of [-0.1, 0.1]) N.kugel(x * b, 0.4 * h + 0.3, 0.262 * b, 0.022, 6);
    if (l) { N.stil("#d62839", M.putz, 0.1); N.dreh(0, 0.4 * h + 0.5, 0, [[0.13, 0], [0.16, 0.05], [0.12, 0.11]], 12); }
  }
  function kopfBauen(N, wer) {
    const l = wer > 0, haut = "#f3bd92";
    N.stil(haut, M.putz, 0.12); N.kugel(0, 0.17, 0, 0.17, 14, l ? 1.2 : 1.02); N.kugel(0, 0.15, 0.17, l ? 0.05 : 0.055, 8);
    N.stil("#1f1620", M.putz, 0, 0.8); for (const x of [-0.065, 0.065]) N.kugel(x, 0.21, 0.152, 0.022, 7);
    N.stil("#e8806a", M.putz, 0.1); for (const x of [-0.1, 0.1]) N.scheibe(x, 0.13, 0.142, 0.03, 8);
    if (!l) { N.stil("#5a3018", M.putz, 0.03); for (const s of [-1, 1]) N.dreh(s * 0.06, 0.06, 0.165, [[0.01, 0], [0.045, 0.03], [0.01, 0.06]], 7); N.kasten(-0.12, 0.075, 0.13, 0.12, 0.11, 0.185, "h"); }
    else { N.stil("#7a3f1e", M.putz); N.kasten(-0.035, 0.07, 0.15, 0.035, 0.08, 0.175, "h"); }
    // Mütze
    // Die Melone – zwei wie im Stummfilm.
    N.stil(l ? "#4a3226" : "#23202c", M.putz, 0.05, 0.35); N.dreh(0, 0.285, -0.01, [[0.16, 0], [0.25, 0.0], [0.27, 0.03], [0.17, 0.02], [0.175, 0.1], [0.13, 0.19], [0.0, 0.215]].map(([a, c]) => [Math.max(1e-4, a), c]), 14); N.stil(l ? "#d62839" : "#c9a03c", M.putz, 0.08); N.dreh(0, 0.305, -0.01, [[0.176, 0], [0.18, 0.045]], 14);
  }
  function armBauen(N, wer) { const l = wer > 0; N.stil(l ? "#f2ead8" : "#e8dcc0", l ? M.putz : M.streifen, 0.08, 0, 0.12); N.dreh(0, 0, 0, [[0.055, -0.02], [0.05, 0.38]], 8); N.stil("#f3bd92", M.putz, 0.12); N.kugel(0, 0.42, 0, 0.062, 9); }
  function seilBauen(N) {
    // Zehn Meter Seil, gedreht; steht still in der Welt, der Balken klettert.
    for (let i = 0; i < 40; i += 1) { N.stil(i % 2 ? "#e9cf9a" : "#c9a566", M.putz, 0.12); const y = i * 0.25; N.kasten(-0.025, y, -0.025, 0.025, y + 0.25, 0.025, "ou", 0.8, 1.05); }
  }
  // Der Rollladen: so breit wie das Fenster, rot-weiss, mit Leisten.
  function ladenNetz(N) {
    const b = K.FB - 0.01;
    for (let i = 0; i < 16; i += 1) { const y = i * 0.125; N.stil(i % 4 < 2 ? "#e0382c" : "#fff1dc", M.putz, 0.16, 0.12); N.vier([-b, y, 0.012], [b, y, 0.012], [b, y + 0.09, 0.035], [-b, y + 0.09, 0.035], 0, 0, 1, 1, [0.72, 0.72, 1, 1]); N.vier([-b, y + 0.09, 0.035], [b, y + 0.09, 0.035], [b, y + 0.125, 0.012], [-b, y + 0.125, 0.012], 0, 0, 1, 1, [1.05, 1.05, 0.9, 0.9]); }
    N.stil("#57535f", M.putz, 0, 0.7); N.kasten(-b, -0.03, 0, b, 0.03, 0.06, "h");
  }

  // Was um das Haus herum steht: Platz, Nachbarhäuser, Kirchturm, die Stadt
  // in Schichten, Berge – alles in echten Abständen.
  function umgebungBauen(N) {
    N.stil("#c9a98e", M.pflaster, 0, 0.12, 3); N.vier([-60, 0, 7], [60, 0, 7], [60, 0, -30], [-60, 0, -30], 0, 0, 31, 14, [1, 1, 0.8, 0.8]);
    N.stil("#e2c39a", M.fliesen, 0, 0.1, 1.2); N.kasten(-6, 0, -0.1, 6, 0.06, 1.5, "h");
    const r = zufallVon(41);
    const haus = (x, b, z, h, c, m, dach) => {
      N.stil(c, m, 0, 0, 1.8); N.wand(x, 0, x + b, h, z, [0.8, 0.8, 1, 1]); N.vier([x + (x > 0 ? 0 : b), 0, z - (x > 0 ? 6 : 0)], [x + (x > 0 ? 0 : b), 0, z - (x > 0 ? 0 : 6)], [x + (x > 0 ? 0 : b), h, z - (x > 0 ? 0 : 6)], [x + (x > 0 ? 0 : b), h, z - (x > 0 ? 6 : 0)], 0, 0, 3, h / 1.8, [0.55, 0.7, 0.85, 0.6]);
      N.stil(dach, M.schindel, 0, 0.05, 2); N.vier([x - 0.4, h, z + 0.4], [x + b + 0.4, h, z + 0.4], [x + b - 0.6, h + b * 0.42, z - 3], [x + 0.6, h + b * 0.42, z - 3], 0, 0, b / 2, 2);
      N.stil("#fff0d2", M.putz); N.kasten(x - 0.2, h - 0.25, z, x + b + 0.2, h, z + 0.3, "h");
      const n = Math.max(2, Math.floor(b / 1.9));
      for (let y = 1.2; y < h - 2.2; y += 3.1) for (let i = 0; i < n; i += 1) {
        const fx = x + ((i + 0.5) * b) / n, an = r() < 0.68;
        N.stil("#fff0d2", M.putz, 0.05); N.kasten(fx - 0.58, y - 0.1, z, fx + 0.58, y + 1.85, z + 0.05, "h"); N.kasten(fx - 0.68, y - 0.2, z, fx + 0.68, y - 0.08, z + 0.2, "h");
        N.stil(an ? ["#f0a040", "#e58f38", "#f2b660"][Math.floor(r() * 3)] : "#4a5a86", M.damast, an ? 0.8 : 0.1, an ? 0 : 0.8, 0.8); N.wand(fx - 0.47, y, fx + 0.47, y + 1.75, z + 0.06, an ? [0.8, 0.8, 1.05, 1.05] : null);
        N.stil("#fff0d2", M.putz, 0.05); N.wand(fx - 0.03, y, fx + 0.03, y + 1.75, z + 0.07); N.wand(fx - 0.47, y + 1.1, fx + 0.47, y + 1.15, z + 0.07);
        if (an && r() < 0.4) { N.stil("#5a2c1c", M.putz, 0.1); N.kasten(fx - 0.6, y - 0.08, z, fx + 0.6, y + 0.16, z + 0.3, "h"); const [u0, v0, u1, v1] = feldUV(12, 4); N.stil(["#ff8fa3", "#ffd166", "#f28482"][Math.floor(r() * 3)], M.tiere, 0.12); N.durch = true; N.vier([fx - 0.6, y, z + 0.32], [fx + 0.6, y, z + 0.32], [fx + 0.6, y + 0.7, z + 0.32], [fx - 0.6, y + 0.7, z + 0.32], u0, v0, u1, v1); N.durch = false; }
      }
      N.stil("#8f4a34", M.ziegel, 0, 0, 1); N.kasten(x + b * 0.7, h + 0.6, z - 2.4, x + b * 0.7 + 0.8, h + b * 0.42 + 1.4, z - 1.6, "hu");
    };
    haus(-10.6, 5.7, -1.6, 9.2, "#d98a6a", M.putz, "#8f3f34"); haus(5.0, 5.4, -1.8, 7.0, "#8fb0a0", M.putz, "#5a4a62");
    haus(-17.6, 6.6, -2.6, 6.8, "#e6c27a", M.quader, "#8a4a3a"); haus(10.8, 6.4, -2.2, 10.2, "#d9a0a0", M.ziegel, "#5f4a6a");
    haus(-26, 8, -4, 9.6, "#9aa6c8", M.putz, "#6a3a44"); haus(17.6, 8, -4, 7.4, "#e8b87a", M.putz, "#8f3f34");
    // Der Kirchturm.
    N.stil("#d9c2a0", M.quader, 0, 0, 1.8); N.kasten(-15.4, 0, -14, -11.4, 26, -10, "hu", 0.7, 1); N.stil("#3f8f80", M.schindel, 0.02, 0.3, 2); N.t = lage(eins(), -13.4, 26, -12, 0, 1, Math.PI / 4); N.dreh(0, 0, 0, [[3.2, 0], [2.2, 1.6], [1.2, 2.4], [0.9, 5], [0.05, 13]], 4); N.t = null; const [cu0, cv0, cu1, cv1] = feldUV(8, 4); N.stil("#fff3d0", M.dinge, 0.8); N.scheibe(-13.4, 22, -9.95, 1.5, 20, cu0, cv0, cu1, cv1);
    // Die Stadt in Schichten, dahinter Hügel und Berge.
    for (const [z, h, c, e, u] of [[-26, 17, "#8a5f7a", 0.25, 0], [-46, 27, "#a3758a", 0.4, 0.37]]) { N.stil(c, M.stadt, e); N.durch = true; const w = -z * 1.9; for (let i = -1; i < 2; i += 1) N.vier([i * w - w / 2, 0, z], [i * w + w / 2, 0, z], [i * w + w / 2, h, z], [i * w - w / 2, h, z], u, 0.003, u + 1.6, 0.8); N.durch = false; }
    for (const [z, h, c, n, s] of [[-75, 26, "#9a7fa8", 14, 5], [-105, 52, "#b8a0c4", 11, 9]]) { N.stil(c, M.putz, 0.35); for (let i = 0; i < n; i += 1) { const x0 = (i / n - 0.5) * 320, x1 = ((i + 1) / n - 0.5) * 320, a = h * (0.55 + 0.45 * Math.sin(i * 2.3 + s)), b = h * (0.55 + 0.45 * Math.sin((i + 1) * 2.3 + s)); N.vier([x0, 0, z], [x1, 0, z], [x1, b, z], [x0, a, z], 0, 0, 1, 1, [0.8, 0.8, 1.1, 1.1]); } }
    // Strassenlaternen.
    for (const x of [-8.2, -4.9, 4.9, 8.2]) { N.stil("#2c2a38", M.putz, 0, 0.5); N.dreh(x, 0, 2.2, [[0.16, 0], [0.05, 0.3], [0.045, 3.1], [0.1, 3.2]], 8); N.stil("#ffe2a0", M.putz, 1); N.dreh(x, 3.2, 2.2, [[0.13, 0], [0.2, 0.42], [0.04, 0.55]], 8); }
  }
  // Wolken in echten Abständen, auf allen Höhen; ganz oben liegt ein Meer davon.
  function wolkenBauen(N) {
    const r = zufallVon(9);
    N.stil("#ffffff", M.wolke, 0.55); N.durch = true;
    const w = (x, y, z, g2, a) => { N.a = a; N.vier([x - g2, y - g2 * 0.5, z], [x + g2, y - g2 * 0.5, z], [x + g2, y + g2 * 0.5, z], [x - g2, y + g2 * 0.5, z], 0, 0.15, 1, 0.75); };
    const l = [];
    for (let i = 0; i < 70; i += 1) { const s = r() < 0.5 ? -1 : 1; l.push([s * (7 + r() * 34), 34 + i * 7 + r() * 9, -9 - r() * 38, 7 + r() * 9, 0.35 + r() * 0.4]); }
    for (let i = 0; i < 26; i += 1) { const s = i % 2 ? -1 : 1; l.push([s * (3 + r() * 40), 146 + r() * 9, -8 - r() * 40, 12 + r() * 10, 0.7 + r() * 0.25]); }
    l.sort((a, b) => a[2] - b[2]);
    for (const e of l) w(...e);
    // Heissluftballone und Vogelzüge.
    N.stil("#ffffff", M.tiere, 0.5);
    for (const [x, y, z, g2] of [[7.5, 27, -8, 2.6], [-11, 52, -14, 3.4], [9.5, 78, -12, 3.0], [-8.5, 168, -10, 3.0], [10, 196, -13, 3.6], [-9, 240, -10, 2.8]]) { N.a = 1; N.vier([x - g2, y - 2 * g2, z], [x + g2, y - 2 * g2, z], [x + g2, y + 2 * g2, z], [x - g2, y + 2 * g2, z], 0.502, 0.252, 0.748, 0.748); }
    N.durch = false; N.a = 1;
  }

  // ---------------------------------------------------------------------------
  // Teilchen und Schilder: ein Vorrat, der nie wächst
  // ---------------------------------------------------------------------------
  const TEILE_N = 240;
  const teile = Array.from({ length: TEILE_N }, () => ({ da: false, nr: 0, m: M.funken, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, l: 0, max: 1, g: 0.1, w: 0, dw: 0, r: 1, gr: 1, b: 1, a: 1, add: 0, fall: 0, luft: 0 }));
  let teilNr = 0;
  // Ein Teilchen: Bild nr, Ort, Tempo, Leben (s), Grösse (m), Farbe; o: dreh,
  // add (leuchtet), fall (Schwerkraft), luft (Widerstand), a (Deckung).
  function teil(nr, x, y, z, vx, vy, vz, leben, gross, c, o = null) {
    const t = teile[teilNr]; teilNr = (teilNr + 1) % TEILE_N;
    const f = farbe(c);
    t.da = true; t.nr = nr; t.x = x; t.y = y; t.z = z; t.vx = vx; t.vy = vy; t.vz = vz; t.l = leben; t.max = leben; t.g = gross;
    t.r = f[0]; t.gr = f[1]; t.b = f[2];
    t.w = Math.random() * 6.28; t.dw = o?.dreh ?? 0; t.add = o?.add ?? 0; t.fall = o?.fall ?? 0; t.luft = o?.luft ?? 0; t.a = o?.a ?? 1; if (o?.fest !== undefined) t.w = o.fest;
    t.m = o?.m ?? M.funken;
    return t;
  }
  const streu = (a) => (Math.random() - 0.5) * 2 * a;
  function teileTakt(dt) {
    for (let i = 0; i < TEILE_N; i += 1) {
      const t = teile[i];
      if (!t.da) continue;
      t.l -= dt;
      if (t.l <= 0) { t.da = false; continue; }
      t.vy -= t.fall * dt;
      if (t.luft) { const q = Math.max(0, 1 - t.luft * dt); t.vx *= q; t.vy *= q; t.vz *= q; }
      t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt; t.w += t.dw * dt;
    }
  }

  // Der Stapel fürs Bild: Vierecke, je Bild neu geschrieben, ein Aufruf.
  const STAPEL_N = 420;
  const stapel = { n: 0, buf: new ArrayBuffer(STAPEL_N * 4 * ECKE), f: null, i8: null, u8: null, i16: null, vao: null, vbo: null };
  stapel.f = new Float32Array(stapel.buf); stapel.i8 = new Int8Array(stapel.buf); stapel.u8 = new Uint8Array(stapel.buf); stapel.i16 = new Int16Array(stapel.buf);
  // Ein Bildchen: Mitte, halbe Breite und Höhe, gedreht um w, Feld u0 … v1.
  function blatt(x, y, z, hx, hy, w, r, gr, b, a, add, m, u0, v0, u1, v1) {
    if (stapel.n >= STAPEL_N) return;
    const c = Math.cos(w), s = Math.sin(w), { f, i8, u8, i16 } = stapel;
    let i = stapel.n * 4; stapel.n += 1;
    for (let k = 0; k < 4; k += 1, i += 1) {
      const px = k === 0 || k === 3 ? -hx : hx, py = k < 2 ? -hy : hy, o = i * 7, q = i * ECKE;
      f[o] = x + px * c - py * s; f[o + 1] = y + px * s + py * c; f[o + 2] = z;
      i8[q + 15] = add * 127;
      u8[q + 16] = Math.min(255, r * 255); u8[q + 17] = Math.min(255, gr * 255); u8[q + 18] = Math.min(255, b * 255); u8[q + 19] = clamp(a, 0, 1) * 255;
      i16[i * 14 + 10] = (k === 0 || k === 3 ? u0 : u1) * 1024; i16[i * 14 + 11] = (k < 2 ? v0 : v1) * 1024;
      u8[q + 24] = m;
    }
  }
  const F16 = Array.from({ length: 16 }, (_, k) => feldUV(k, 4));
  function sprite(nr, x, y, z, g2, w, r, gr, b, a, add, m = M.funken, hx = 1) { const u = F16[nr]; blatt(x, y, z, g2 * hx, g2, w, r, gr, b, a, add, m, u[0], u[1], u[2], u[3]); }
  // Eine Zahl aus dem Setzkasten, mittig bei x.
  const ZEICHEN = "0123456789+m";
  function schrift(text, x, y, z, g2, r, gr, b, a) {
    const n = text.length;
    for (let i = 0; i < n; i += 1) { const k = ZEICHEN.indexOf(text[i]); if (k >= 0) sprite(k, x + (i - (n - 1) / 2) * g2 * 1.12, y, z, g2, 0, r, gr, b, a, 0, M.zeichen); }
  }

  // ---------------------------------------------------------------------------
  // Die Grafikkarte
  // ---------------------------------------------------------------------------
  function netzHoch(name, bauen, wer, cap = 2500) { const N = netzNeu(cap); bauen(N, wer); bild.netz[name] = hoch(N); }
  function grafikBauen() {
    bild.prog.welt = programm(VS, FS);
    bild.prog.loch = programm(VS, FS_D);
    bild.prog.wolke = programm(VS, FS_W);
    bild.prog.schatten = programm(VS_S, FS_S);
    bild.prog.funken = programm(VS_F, FS_F);
    bild.prog.himmel = programm(VS_H, FS_H);
    musterHoch();
    netzHoch("fluegel", fluegelBauen); netzHoch("fass", fassBauen); netzHoch("kaese", kaeseBauen); netzHoch("wanne", wanneBauen); netzHoch("wasser", wasserBauen);
    netzHoch("uhr", uhrBauen); netzHoch("pendel", pendelBauen, 0, 200); netzHoch("balken", balkenBauen); netzHoch("haken", hakenBauen, 0, 600);
    for (const w of [-1, 1]) { netzHoch(`mann${w}`, mannBauen, w); netzHoch(`kopf${w}`, kopfBauen, w); netzHoch(`arm${w}`, armBauen, w, 400); }
    netzHoch("seil", seilBauen, 0, 1200); netzHoch("laden", ladenNetz, 0, 300);
    netzHoch("umgebung", umgebungBauen, 0, 9000); netzHoch("wolken", wolkenBauen, 0, 900);
    // Der Stapel der Bildchen.
    stapel.vao = gl.createVertexArray(); stapel.vbo = gl.createBuffer();
    const ibo = gl.createBuffer(), l = new Uint16Array(STAPEL_N * 6);
    for (let i = 0; i < STAPEL_N; i += 1) l.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    gl.bindVertexArray(stapel.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, stapel.vbo); gl.bufferData(gl.ARRAY_BUFFER, stapel.buf.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, l, gl.STATIC_DRAW);
    eckenLesen(); gl.bindVertexArray(null);
    bild.leer = gl.createVertexArray();
    bild.ok = true;
  }
  function grafikStarten() {
    canvas = document.createElement("canvas");
    canvas.className = "klz-canvas";
    canvas.setAttribute("aria-hidden", "true");
    hud = document.createElement("canvas");
    hud.className = "klz-hud";
    hud.setAttribute("aria-hidden", "true");
    g = hud.getContext("2d");
    try {
      gl = /[?&]ohnegl\b/.test(window.location.search) ? null : canvas.getContext("webgl2", { antialias: true, alpha: false, depth: true, stencil: true, powerPreference: "high-performance" });
      if (gl) grafikBauen();
    } catch (fehler) {
      console.warn(fehler);
      bild.ok = false;
    }
    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); bild.ok = false; });
    canvas.addEventListener("webglcontextrestored", () => {
      bild.prog = {}; bild.netz = {}; bild.stock.clear(); bild.bau = null; bild.zimmer = null;
      try { grafikBauen(); } catch (fehler) { console.warn(fehler); }
    });
  }

  // Die Stockwerke entstehen im Voraus, je Bild ein Fenster; was weit unten
  // liegt, wird weggeräumt. Das Musikhaus unten bleibt über alle Runden.
  const VORAUS = 3;
  function stockwerkeLeeren() {
    bild.bau = null;
    if (bild.zimmer) { weg(bild.zimmer.B); bild.zimmer = null; }
    for (const [k, B] of bild.stock) if (k > 0) { weg(B); bild.stock.delete(k); }
  }
  function stockFertig(b) { bild.stock.set(b.k, hoch(b.N)); if (bild.bau === b) bild.bau = null; }
  function stockwerkeBauen(W, kA, kB, sofort) {
    kern.weltBis(W, kB + VORAUS + 1);
    for (const [k, B] of bild.stock) if (k > 0 && (k < kA - 1 || k > kB + VORAUS + 6)) { weg(B); bild.stock.delete(k); }
    // Was schon zu sehen ist, sofort; sonst ein Schritt je Bild.
    for (let k = kA; k <= kB; k += 1) {
      if (bild.stock.has(k)) continue;
      const b = bild.bau?.k === k ? bild.bau : stockSchritte(W.st[k]);
      while (b.l.length) b.l.shift()();
      stockFertig(b);
    }
    for (let n = 0; n < (sofort ? 99 : 1); n += 1) {
      if (!bild.bau) { for (let k = kB + 1; k <= kB + VORAUS; k += 1) if (!bild.stock.has(k)) { bild.bau = stockSchritte(W.st[k]); break; } }
      const b = bild.bau;
      if (!b) return;
      if (b.l.length) b.l.shift()(); else stockFertig(b);
    }
  }

  // ---------------------------------------------------------------------------
  // Das Licht: gemischt aus den beiden Häusern, zwischen denen man gerade ist
  // ---------------------------------------------------------------------------
  const quad = (h) => farbe(h).map((v) => v * v);
  const KLICHT = KAP.map((P) => ({ h0: quad(P.h0), h1: quad(P.h1), h2: quad(P.h2), g: P.g, gF: quad(P.gF), was: P.was, sonne: P.sonne, sF: P.sF, oben: P.oben, unten: P.unten, lampe: P.lampe, glut: P.glut, dunst: quad(P.dunst) }));
  const licht = { h0: [0, 0, 0], h1: [0, 0, 0], h2: [0, 0, 0], g: [0, 0, 0, 0], gF: [0, 0, 0], was: [0, 0, 0], sonne: [0, 0, 1], sF: [0, 0, 0], oben: [0, 0, 0], unten: [0, 0, 0], lampe: [0, 0, 0], glut: [0, 0, 0], dunst: [0, 0, 0] };
  const LICHT_NAMEN = Object.keys(licht);
  // Bei welchem Haus die Höhe y ist, als Kommazahl.
  function kapBei(y) {
    const l = K.TERR * K.H, u = (y - K.EG + 5) / l, i = Math.floor(u), f = u - i;
    return clamp(i - 1 + clamp((f * l) / 9, 0, 1), 0, KAP.length - 1);
  }
  function lichtMischen(y) {
    const q = kapBei(y), i = Math.min(KAP.length - 1, Math.floor(q)), j = Math.min(KAP.length - 1, i + 1), t0 = q - i, t = t0 * t0 * (3 - 2 * t0);
    const A = KLICHT[i], B = KLICHT[j];
    for (const n of LICHT_NAMEN) { const a = A[n], b = B[n], o = licht[n]; for (let k = 0; k < o.length; k += 1) o[k] = a[k] + (b[k] - a[k]) * t; }
    return q;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: ein Bild der Welt
  // ---------------------------------------------------------------------------
  const AUGE_Z = 9.5;              // so weit steht das Auge vor dem Balken (m)
  const cam = { y: K.Y0, x: 0, unten: -1.2, hoch: 18, breit: 8.8, wx: 0, wy: 0 };
  const VP = new Float32Array(16), mod = new Float32Array(16), mod2 = new Float32Array(16), mod3 = new Float32Array(16), EINS = eins();
  let prog = null;
  function nimm(p) { if (prog !== p) { gl.useProgram(p.p); prog = p; } return p.u; }
  function rahmen() {
    const s = view.s, W = view.cssW / s, H = view.cssH / s, n = 2.5, f = 170, D = AUGE_Z;
    const ex = cam.x, ey = cam.y + 0.55, ez = BZ + D;
    const l = ((-W / 2 + cam.wx - ex) * n) / D, r = ((W / 2 + cam.wx - ex) * n) / D, u = ((cam.unten + cam.wy - ey) * n) / D, o = ((cam.unten + cam.wy + H - ey) * n) / D;
    const a = (2 * n) / (r - l), b = (2 * n) / (o - u), c = (r + l) / (r - l), d = (o + u) / (o - u), e = -(f + n) / (f - n), h = (-2 * f * n) / (f - n);
    VP.fill(0);
    VP[0] = a; VP[5] = b; VP[8] = c; VP[9] = d; VP[10] = e; VP[11] = -1;
    VP[12] = -a * ex - c * ez; VP[13] = -b * ey - d * ez; VP[14] = -e * ez + h; VP[15] = ez;
    cam.hoch = H; cam.breit = W; cam.ex = ex; cam.ey = ey; cam.ez = ez;
  }
  // Wo ein Punkt der Welt im Bild steht (CSS-Pixel).
  const punkt = { x: 0, y: 0 };
  function bildVon(x, y, z = BZ) {
    const w = VP[11] * z + VP[15], px = (VP[0] * x + VP[8] * z + VP[12]) / w, py = (VP[5] * y + VP[9] * z + VP[13]) / w;
    punkt.x = ((px + 1) / 2) * view.cssW; punkt.y = ((1 - py) / 2) * view.cssH;
    return punkt;
  }
  // Welche Höhen in der Tiefe z zu sehen sind.
  const sichtUnten = (z) => cam.ey + ((cam.unten - cam.ey) * (cam.ez - z)) / AUGE_Z;
  const sichtOben = (z) => cam.ey + ((cam.unten + cam.hoch - cam.ey) * (cam.ez - z)) / AUGE_Z;

  function weltUniforms(p, blitz) {
    const u = nimm(p);
    gl.uniformMatrix4fv(u.u_vp, false, VP);
    gl.uniform1f(u.u_zeit, state.zeit % 1000); gl.uniform1f(u.u_wind, state.windBild);
    gl.uniform3f(u.u_auge, cam.ex, cam.ey, cam.ez);
    gl.uniform3fv(u.u_sonne, licht.sonne); gl.uniform3fv(u.u_sonneF, licht.sF); gl.uniform3fv(u.u_oben, licht.oben); gl.uniform3fv(u.u_unten, licht.unten);
    gl.uniform3f(u.u_lampe, cam.x * 0.6, cam.y + 0.7, 2.7); gl.uniform3fv(u.u_lampeF, licht.lampe);
    gl.uniform3fv(u.u_dunst, licht.dunst); gl.uniform3fv(u.u_glut, licht.glut); gl.uniform1f(u.u_dunstK, 0.0078); gl.uniform1f(u.u_blitz, blitz);
    gl.uniform4f(u.u_ton, 0, 0, 0, 0); gl.uniform1i(u.u_bild, 0);
  }
  // Ein Netz zeichnen: was 0 = das Feste, 1 = das mit Löchern.
  function male(B, m, was = 0) {
    const n = was ? B.g : B.n;
    if (!n) return;
    gl.uniformMatrix4fv(prog.u.u_mod, false, m);
    gl.bindVertexArray(B.vao);
    gl.drawElements(gl.TRIANGLES, n, B.typ, was ? B.n * B.breit : 0);
  }
  const ton4 = (r, gr, b, a) => gl.uniform4f(prog.u.u_ton, r, gr, b, a);

  // Von a nach b zeigen (ein Arm): die Achse y des Netzes läuft dorthin.
  function lageNach(o, ax, ay, az, bx, by, bz, laenge) {
    let dx = bx - ax, dy = by - ay, dz = bz - az; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    let sx = dy, sy = -dx; const q = Math.hypot(sx, sy) || 1; sx /= q; sy /= q;
    const tx = -sy * dz, ty = sx * dz, tz = sy * dx - sx * dy, s = l / laenge;
    o[0] = sx; o[1] = sy; o[2] = 0; o[3] = 0; o[4] = dx * s; o[5] = dy * s; o[6] = dz * s; o[7] = 0; o[8] = -tx; o[9] = -ty; o[10] = -tz; o[11] = 0; o[12] = ax; o[13] = ay; o[14] = az; o[15] = 1;
    return o;
  }

  // Ein Stück an seinem Platz (schatten: nur die Form).
  function maleStueck(art, x, y, z, rz, rx, ry, s, S, schatten) {
    if (art === "fass" || art === "kaese") {
      const R = art === "fass" ? FASS_R : KAESE_R;
      // Es liegt mit dem Rand auf und dreht sich beim Rollen.
      lage(mod, x - Math.sin(rz) * R * s, y + Math.cos(rz) * R * s, z, rz - (S ? state.roll : 0), s, ry, rx);
      male(bild.netz[art], mod);
      return;
    }
    lage(mod, x, y, z, rz, s, ry, rx);
    male(bild.netz[art], mod);
    if (schatten) return;
    if (art === "wanne") {
      // Das Wasser stellt sich waagrecht und schwappt.
      const q = S ? clamp(S.wq * 2.6, -0.32, 0.32) : 0;
      lage(mod2, 0, 0.68, 0, -rz + q, 1); mal(mod3, mod, mod2); male(bild.netz.wasser, mod3);
      nimm(bild.prog.loch); gl.enable(gl.BLEND); lage(mod2, clamp(-q * 1.2, -0.4, 0.4), 0.68 + 0.02 * Math.sin(state.zeit * 3), 0.02, -rz + q, 1); mal(mod3, mod, mod2); male(bild.netz.wasser, mod3, 1); gl.disable(gl.BLEND); nimm(bild.prog.welt);
    } else if (art === "uhr") { lage(mod2, 0, 1.24, 0, Math.sin(state.zeit * 5) * 0.2 - (S ? S.v * 0.12 : 0), 1); mal(mod3, mod, mod2); male(bild.netz.pendel, mod3); }
  }

  // Die beiden Zügelmänner; wer: −1 links, 1 rechts.
  function maleMann(wer, ox, oy, n, schatten) {
    const S = state.S, B = state.mann[wer < 0 ? 0 : 1];
    const x = ox + wer * 3.66, y = oy + n * wer * 3.66;
    // Kommt das Stück gefahren, biegt er sich hinaus; zieht er, geht er in die Knie.
    const bieg = -wer * B.angst * 0.55 + -wer * B.zug * 0.12, hock = B.hub * 0.06;
    const ry = wer < 0 ? 0.75 : -0.75;
    lage(mod, x + wer * B.angst * 0.12, y - hock, BZ - 0.04, bieg + n * 0.6, 1, ry);
    male(bild.netz[wer < 0 ? "mann-1" : "mann1"], mod);
    const hoch2 = wer > 0 ? 1.0 : 0.84, sx = x + wer * B.angst * 0.12 - Math.sin(bieg) * hoch2, sy = y - hock + Math.cos(bieg) * hoch2;
    if (schatten) return;
    // Der Kopf schaut zum Stück – oder nach oben, wenn das Seil knarrt.
    const schau = clamp((S.x - x) * 0.3, -1, 1), auf = S.ruck && S.ruck.s === wer ? -0.6 : 0;
    lage(mod2, sx, sy + 0.02, BZ - 0.02, bieg * 0.6 + Math.sin(state.zeit * 9) * 0.05 * B.angst, 1, schau * 0.9, auf);
    male(bild.netz[wer < 0 ? "kopf-1" : "kopf1"], mod2);
    // Hand über Hand am Seil.
    const seilX = ox + wer * 3.86, ph = (wer < 0 ? S.yl : S.yr) * 5.2;
    for (const h of [0, 1]) {
      const w = ph + h * Math.PI, hy = sy + 0.2 - (((w / (2 * Math.PI)) % 1 + 1) % 1) * 0.4 + 0.2, vor = h ? 0.13 : -0.13;
      const a = B.angst > 0.6 && h ? 1 : 0;
      lageNach(mod2, sx + vor * 0.7, sy - 0.1, BZ + 0.14 - vor * 0.6, a ? sx - wer * 0.35 : seilX, a ? sy + 0.35 + Math.sin(state.zeit * 22) * 0.06 : hy, BZ + 0.16, 0.42);
      male(bild.netz[wer < 0 ? "arm-1" : "arm1"], mod2);
    }
  }

  function maleBalken(ox, oy, n) {
    lage(mod, ox, oy, BZ, Math.atan(n), 1);
    const q = Math.sqrt(1 + n * n);
    mod[0] *= q; mod[1] *= q;
    male(bild.netz.balken, mod);
  }

  // Was sich vor dem Haus bewegt. schatten: nur die Formen, flachgedrückt.
  function maleGeraet(schatten) {
    const o = state.orte, S = state.S;
    maleBalken(0, o.y, o.n);
    maleMann(-1, 0, o.y, o.n, schatten); maleMann(1, 0, o.y, o.n, schatten);
    if (!schatten) for (const wer of [-1, 1]) {
      // Das Seil hängt still in der Welt; knarrt es, zittert es und wird rot.
      const r = S.ruck && S.ruck.s === wer && !S.ruck.da ? S.ruck.t : 0;
      const w = r && !ruhig() ? Math.sin(state.zeit * 90) * 0.03 : 0, yE = wer < 0 ? S.yl : S.yr;
      if (r) ton4(1, 0.1, 0.02, 0.35 + 0.35 * Math.sin(state.zeit * 24));
      const y0 = Math.floor((sichtUnten(BZ) - 1) / 0.5) * 0.5;
      for (let y = y0; y < sichtOben(BZ) + 1; y += 10) { lage(mod, wer * 3.86 + (y < yE - 9 ? 0 : w), y, BZ + 0.16); male(bild.netz.seil, mod); }
      if (r) ton4(0, 0, 0, 0);
    }
    const V = state.verlust;
    if (V) { if (V.t < V.weg) maleStueck(S.stueck, V.x, V.y, V.z, V.rz, V.rx, 0, 1, S, schatten); return; }
    const L = S.lieferung;
    if (L) {
      // Das alte Stück schwebt durchs goldene Fenster, das neue kommt am Haken.
      const t = K.LIEFER_T - S.liefert, a = clamp(t / 0.5, 0, 1), w = a * a * (3 - 2 * a), F = L.F;
      if (t < 0.62 && !(schatten && a > 0.3)) maleStueck(L.alt, L.x + (F.x - L.x) * w, L.y + (F.y0 + 0.05 - L.y) * w + 0.35 * Math.sin(Math.PI * a), BZ + (-1.15 - BZ) * w, o.n * (1 - w), 0, 0, 1 - 0.12 * w, null, schatten);
      const b = clamp((t - 0.3) / (K.LIEFER_T - 0.3), 0, 1), h = 9.5 * (1 - b) * (1 - b) * (1 - b);
      if (t > 0.3) { const pend = Math.sin(state.zeit * 6) * 0.07 * (1 - b), dx = Math.sin(pend) * 2; maleStueck(L.neu, dx, o.y + h, BZ, pend, 0, 0, 1, null, schatten); if (!schatten) { const hh = STUECK_H[L.neu]; lage(mod, dx, o.y + h + hh + 0.75, BZ, 0, 1); male(bild.netz.haken, mod); } }
      return;
    }
    if (state.hakenWeg > 0 && !schatten) { lage(mod, 0, o.y + STUECK_H[S.stueck] + 0.75 + (0.7 - state.hakenWeg) * 14, BZ, 0, 1); male(bild.netz.haken, mod); }
    maleStueck(S.stueck, o.x, kern.lerp(o.y, o.y, 0) + o.n * o.x, BZ, Math.atan(o.n) - o.kipp * 0.5, 0, 0, 1, S, schatten);
  }
  const STUECK_H = { fluegel: 0.95, fass: 1.24, wanne: 0.85, uhr: 2.1, kaese: 1.2 };

  function maleHimmel(blitz) {
    const u = nimm(bild.prog.himmel);
    gl.uniform3fv(u.u_h0, licht.h0); gl.uniform3fv(u.u_h1, licht.h1); gl.uniform3fv(u.u_h2, licht.h2); gl.uniform3fv(u.u_gF, licht.gF);
    const q = view.cssW / view.cssH;
    gl.uniform4f(u.u_g, licht.g[0] * Math.max(q, 0.75), licht.g[1], licht.g[2] * (q < 1 ? 0.7 : 1), licht.g[3]); gl.uniform3fv(u.u_was, licht.was); gl.uniform2f(u.u_ort, cam.ex, cam.y % 400);
    gl.uniform1f(u.u_zeit, state.zeit % 1000); gl.uniform1f(u.u_blitz, blitz); gl.uniform1f(u.u_seite, q);
    gl.bindVertexArray(bild.leer); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function maleWelt() {
    const S = state.S, W = S.W, blitz = state.blitz;
    rahmen();
    const q = lichtMischen(cam.y);
    // Welche Stockwerke zu sehen sind: hinten im Zimmer reicht der Blick weiter.
    const kA = Math.max(0, kern.stockBei(Math.max(0, sichtUnten(TIEF)))), kB = kern.stockBei(sichtOben(0.2) + 0.3);
    stockwerkeBauen(W, kA, kB, false);
    gl.viewport(0, 0, view.pw, view.ph);
    gl.disable(gl.BLEND); gl.disable(gl.STENCIL_TEST); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.stencilMask(255);
    gl.clearColor(0, 0, 0, 1); gl.clearDepth(1); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, bild.tex);
    prog = null;
    weltUniforms(bild.prog.loch, blitz); weltUniforms(bild.prog.welt, blitz);
    // Von vorn nach hinten: zuerst das Gerät, dann die Stockwerke, dann die Stadt.
    maleGeraet(false);
    const ms = S.ms;
    for (let k = kA; k <= kB; k += 1) {
      for (const F of W.st[k].fenster) {
        if (F.art !== "laden") continue;
        const auf = kern.ladenOffen(F, ms), kl = kern.ladenKlappert(F, ms) && !ruhig() ? Math.sin(state.zeit * 80 + F.nr) * 0.018 : 0;
        lage(mod, F.x + kl, F.y0 + 0.02 + auf * (K.FH - 0.14) + Math.abs(kl) * 1.5, -0.13); male(bild.netz.laden, mod);
      }
      const Z = bild.zimmer;
      if (Z && Z.k === k) { lage(mod, 0, W.st[k].y0, 0); male(Z.B, mod); }
    }
    for (let k = kA; k <= kB; k += 1) { const B = bild.stock.get(k); if (B) { lage(mod, 0, W.st[k].y0, 0); male(B, mod); } }
    if (cam.y < 160) { gl.uniform1f(prog.u.u_dunstK, 0.0095); male(bild.netz.umgebung, EINS); }
    maleHimmel(blitz);
    // Der Schatten des Geräts auf der Fassade.
    const s = nimm(bild.prog.schatten);
    gl.uniformMatrix4fv(s.u_vp, false, VP); gl.uniform3fv(s.u_l, licht.sonne); gl.uniform4f(s.u_f, 0, 0, 0.02, 0.34);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    if (!state.verlust || state.verlust.wie !== "fenster") maleGeraet(true);
    gl.disable(gl.STENCIL_TEST);
    // Was Löcher hat oder durchscheint: hinten zuerst.
    if (cam.y > 8 || view.cssW > view.cssH) { weltUniforms(bild.prog.wolke, blitz); gl.uniform1f(prog.u.u_dunstK, 0.006); male(bild.netz.wolken, EINS, 1); }
    nimm(bild.prog.loch);
    gl.depthMask(true);
    if (cam.y < 160) { gl.uniform1f(prog.u.u_dunstK, 0.0095); male(bild.netz.umgebung, EINS, 1); gl.uniform1f(prog.u.u_dunstK, 0.0078); }
    for (let k = kA; k <= kB; k += 1) {
      const B = bild.stock.get(k), Z = bild.zimmer; lage(mod, 0, W.st[k].y0, 0);
      if (Z && Z.k === k) { gl.depthFunc(gl.ALWAYS); male(Z.B, mod, 1); gl.depthFunc(gl.LEQUAL); }
      if (B) male(B, mod, 1);
    }
    maleGeister();
    stapelFuellen(kA, kB, q);
    if (stapel.n) {
      const f = nimm(bild.prog.funken);
      gl.uniformMatrix4fv(f.u_vp, false, VP); gl.uniform1i(f.u_bild, 0);
      gl.depthMask(false);
      gl.bindVertexArray(stapel.vao); gl.bindBuffer(gl.ARRAY_BUFFER, stapel.vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, stapel.u8, 0, stapel.n * 4 * ECKE);
      gl.drawElements(gl.TRIANGLES, stapel.n * 6, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
    }
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }

  // Die anderen Läufe: ihr Stück als blasser Umriss.
  function maleGeister() {
    const l = state.geister;
    if (!l.length) return;
    nimm(bild.prog.welt);
    for (const o of l) {
      const y = o.b / 100;
      if (y < cam.unten - 2 || y > cam.unten + cam.hoch + 2) continue;
      const f = farbe(/^#[0-9a-f]{6}$/i.test(o.farbe || "") ? o.farbe : "#cfe6ff");
      // Nur die Hälfte der Bildpunkte: ein Schleier statt einer Fläche.
      gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 0.4 * (o.blass ?? 1)); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
      ton4(f[0] * f[0], f[1] * f[1], f[2] * f[2], 0.6);
      lage(mod, o.a / 100, y, BZ - 0.1, 0, 1); male(bild.netz.fluegel, mod);
      ton4(0, 0, 0, 0);
    }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  // Alles Leuchtende und Fliegende.
  function stapelFuellen(kA, kB, q) {
    stapel.n = 0;
    const S = state.S, W = S.W, t = state.zeit, o = state.orte;
    // Lichthöfe der Laternen, je dunkler, desto grösser.
    const nacht = q > 3.4 && q < 4.6 ? 0.35 : 0.75;
    for (const s of [-1, 1]) sprite(0, s * 3.35 * 1, o.y + o.n * s * 3.35 - 0.68, BZ + 0.14, 1.25 + 0.05 * Math.sin(t * 7 + s), 0, 1, 0.72, 0.34, nacht, 1);
    // Die Blase der Wasserwaage wandert zum höheren Ende.
    const eben = Math.abs(o.n) < 0.006, bx = clamp(o.n * 1.3, -0.22, 0.22);
    sprite(0, bx, o.y + o.n * bx - 0.075, BZ + BT + 0.05, eben ? 0.13 : 0.085, 0, 1, 1, 0.85, 1, 0); if (eben) sprite(0, 0, o.y - 0.075, BZ + BT + 0.05, 0.42, 0, 0.6, 1, 0.3, 0.7, 1);
    if (cam.y < 30) for (const x of [-8.2, -4.9, 4.9, 8.2]) sprite(0, x, 3.42, 2.45, 1.7, 0, 1, 0.75, 0.4, 0.7, 1);
    for (let k = kA; k <= kB; k += 1) {
      const st = W.st[k];
      if (st.art !== "gold") continue;
      for (const F of st.fenster) {
        if (F.art !== "gold" || S.goldK === k) continue;
        // Das goldene Fenster strahlt; darüber steht, was es gerade bringt.
        const y = F.y0 + 1.0, p = 0.85 + 0.15 * Math.sin(t * 3.4);
        sprite(7, F.x, y, -0.3, 2.6, t * 0.25, 1, 0.7, 0.25, 0.3 * p, 1); sprite(7, F.x, y, 0.04, 2.2, -t * 0.18, 1, 0.75, 0.3, 0.15, 1); sprite(0, F.x, y, 0.03, 2.5, 0, 1, 0.6, 0.16, 0.34 * p, 1);
        if (!S.aus && !S.lieferung) { const tg = `+${kern.trinkgeld(S)}`, g2 = 0.27 * (1 + 0.05 * Math.sin(t * 6)); schrift(tg, F.x + 0.03, F.y0 + K.FH + 0.52, 0.3, g2, 0.25, 0.05, 0.02, 0.9); schrift(tg, F.x, F.y0 + K.FH + 0.56, 0.32, g2, 1, 0.9, 0.45, 1); }
      }
    }
    // Tauben: im Anflug, dann auf dem Balkenende, dann auf und davon.
    const T = S.taube || state.taubeWeg;
    if (T) for (let i = 0; i < 3; i += 1) {
      const s = T.s, sitzX = s * (2.75 + i * 0.24), sitzY = o.y + o.n * sitzX + 0.2;
      let x, y, z = BZ + 0.3 - i * 0.18, nr = 0;
      if (T.weg !== undefined) { const u = T.weg; x = sitzX + s * u * (2.2 + i); y = sitzY + u * (3.5 + i * 0.8); nr = Math.floor(t * 14 + i) % 2 ? 1 : 2; if (u > 1.4) continue; } else {
        const u = clamp(T.t / K.T_AN + 0.02 * i, 0, 1), w = 1 - (1 - u) * (1 - u);
        x = sitzX + s * 5 * (1 - w) + Math.sin(u * 7 + i) * 0.4 * (1 - u); y = sitzY + 4.4 * (1 - w) + Math.sin(u * 5 + i * 2) * 0.5 * (1 - u); z += 1.2 * (1 - u); nr = u < 0.97 ? (Math.floor(t * 13 + i) % 2 ? 1 : 2) : 0; if (nr === 0) y += 0.03 * Math.abs(Math.sin(t * 8 + i * 2));
      }
      sprite(nr, x, y, z, 0.27, 0, 1, 1, 1, 1, 0, M.tiere, -s);
    }
    // Teilchen.
    for (let i = 0; i < TEILE_N; i += 1) {
      const p = teile[i];
      if (!p.da) continue;
      const u = p.l / p.max, a = p.a * Math.min(1, u * 3) * Math.min(1, (1 - u) * 12 + 0.25);
      const wachs = p.nr === 2 && p.m === M.funken ? 1 + (1 - u) * 1.6 : 1;
      sprite(p.nr, p.x, p.y, p.z, p.g * wachs, p.w, p.r, p.gr, p.b, a, p.add, p.m, p.nr === 11 ? 1 : 1);
    }
    // «+24», das aufsteigt.
    for (const s of state.schilder) { const u = s.l / s.max, g2 = 0.36 * (1 + 0.5 * Math.max(0, u - 0.8) * 5); schrift(s.text, s.x + 0.04, s.y + (1 - u) * 1.6 - 0.04, 1.3, g2, 0.3, 0.05, 0.02, Math.min(1, u * 3)); schrift(s.text, s.x, s.y + (1 - u) * 1.6, 1.32, g2, 1, 0.92, 0.5, Math.min(1, u * 3)); }
    if (state.krach > 0) sprite(0, state.krachX, state.krachY, 1.4, 6, 0, 1, 0.85, 0.6, state.krach * 0.9, 1);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  const ziel = { a: 0, b: 0, c: 0 };
  function ortVon(S) { ziel.a = Math.round(S.x * 100); ziel.b = Math.round(kern.hoeheBei(S, S.x) * 100); return ziel; }
  function merkeVor(S) { const v = state.vor; v.yl = S.yl; v.yr = S.yr; v.x = S.x; v.kipp = S.kipp; }

  // Ein Schritt des Kerns mit allem, was daran hängt.
  function schrittTun(S, l, r) {
    merkeVor(S);
    const v0 = S.v, nr = S.nr;
    kern.schritt(S, l, r);
    if (S.nr !== nr) { state.vor.x = 0; state.vor.kipp = 0; }
    if (!S.aus) rollenHoeren(S, v0);
    if (S.ereignis.length) ereignisse(S);
    if (S.punkte !== state.punkte) { state.punkte = S.punkte; shell.setCount(state.punkte); }
  }

  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      let l, r;
      if (state.autopilot) { const z = pilot.ziel(S, state.autopilot); l = z[0]; r = z[1]; } else {
        l = haelt("links") || tipp.links; r = haelt("rechts") || tipp.rechts;
        tipp.links = false; tipp.rechts = false;
      }
      // Die Probe: für jeden ihrer Schritte links (1) und rechts (2).
      const i = S.tick % K.EIN;
      if (i === 0) state.probe = 0;
      state.probe |= ((l ? 1 : 0) | (r ? 2 : 0)) << (2 * i);
      schrittTun(S, l, r);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) { const o = ortVon(S); o.c = state.probe; gegner?.takt(state.punkte, o); }
    }
    if (S.aus) state.rest = 0;
  }

  function nebenbei(dt) {
    const S = state.S, laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    state.stoss = Math.max(0, state.stoss - dt * 2.6);
    state.krach = Math.max(0, state.krach - dt * 3.2);
    state.hakenWeg = Math.max(0, state.hakenWeg - dt);
    // Der Balken federt.
    state.federV += (-state.feder * 240 - state.federV * 13) * dt; state.feder += state.federV * dt;
    for (let i = state.schilder.length - 1; i >= 0; i -= 1) { state.schilder[i].l -= dt; if (state.schilder[i].l <= 0) state.schilder.splice(i, 1); }
    if (state.taubeWeg) { state.taubeWeg.weg += dt; if (state.taubeWeg.weg > 1.6) state.taubeWeg = null; }
    // Die Zügelmänner.
    const auto = state.autopilot && laeuft ? state.autopilot.soll : null;
    for (const wer of [-1, 1]) {
      const m = state.mann[wer < 0 ? 0 : 1], z = laeuft && (wer < 0 ? S.l : S.r) && (auto || true);
      m.zug += ((z ? 1 : 0) - m.zug) * Math.min(1, dt * 14);
      m.hub = Math.max(0, m.hub - dt * 6);
      const nah = clamp((S.x * wer - 1.55) / 1.2, 0, 1) + (S.taube?.da && S.taube.s === wer ? 0.35 : 0);
      m.angst += (Math.min(1, nah) - m.angst) * Math.min(1, dt * 9);
    }
    // Wind und Wetter.
    const wind = S.boee ? (S.boee.da ? S.wind / K.BOEE : 0.25 * S.boee.s * clamp(S.boee.t / K.B_AN, 0, 1)) : 0;
    state.windBild += (wind - state.windBild) * Math.min(1, dt * 6);
    if (S.boee && laeuft) {
      const st = S.boee.s, n = S.boee.da ? 2 : 1;
      for (let i = 0; i < n; i += 1) if (Math.random() < dt * (ruhig() ? 12 : 42)) {
        const y = cam.unten + Math.random() * cam.hoch, x = -st * (cam.breit / 2 + 0.5);
        if (Math.random() < 0.6) teil(9, x, y, 1.5, st * (11 + Math.random() * 6), streu(0.4), 0, 0.9, 0.5 + Math.random() * 0.5, "#ffffff", { a: 0.5, fest: st < 0 ? Math.PI : 0 });
        else teil(5, x, y, 1.3 + Math.random(), st * (6 + Math.random() * 5), streu(1.5), 0, 1.6, 0.09 + Math.random() * 0.07, ["#e07a3f", "#d9a441", "#7fa35a"][i % 3], { dreh: 4 + Math.random() * 6 });
      }
    }
    stimmung(dt);
    teileTakt(dt);
    verlustTakt(dt);
  }

  // Was in der Luft liegt: je Haus etwas anderes.
  function stimmung(dt) {
    if (!bild.ok) return;
    const q = kapBei(cam.y), kap = Math.round(q), wo = () => streu(cam.breit / 2), S = state.S;
    const mal2 = ruhig() ? 0.3 : 1;
    if (kap === 0) {
      if (Math.random() < dt * 5 * mal2) teil(0, wo(), cam.unten + Math.random() * cam.hoch, 0.6 + Math.random() * 2.4, streu(0.15), 0.1 + Math.random() * 0.2, 0, 2.5, 0.03 + Math.random() * 0.04, "#ffdca0", { add: 1, a: 0.8 });
      if (cam.y < 14 && Math.random() < dt * 1.6 * mal2) teil(4, -1.5 + streu(0.4), 2.6, 0.5, streu(0.4), 0.7, 0.1, 2, 0.13, "#ffe9b8", { a: 0.9, fest: streu(0.3), luft: 0.1 });
    } else if (kap === 1) { if (Math.random() < dt * 3.5 * mal2) teil(5, wo(), cam.unten + cam.hoch * (0.4 + Math.random() * 0.6), 0.9 + Math.random() * 1.6, streu(0.6), -0.7 - Math.random() * 0.5, 0, 4.5, 0.07 + Math.random() * 0.05, ["#d9763f", "#e0a63a", "#b5533a"][Math.floor(Math.random() * 3)], { dreh: streu(3) }); }
    else if (kap === 2) { if (Math.random() < dt * 6 * mal2) teil(0, wo(), cam.unten + Math.random() * cam.hoch, 0.5 + Math.random() * 2.2, streu(0.5), streu(0.4), 0, 1.8, 0.05 + Math.random() * 0.05, "#c8ff9a", { add: 1 }); }
    else if (kap === 3) {
      for (let i = 0; i < 3; i += 1) if (Math.random() < dt * 34 * mal2) teil(9, wo() * 1.2 + 1, cam.unten + cam.hoch * (0.55 + Math.random() * 0.5), 1 + Math.random() * 2, -3.2, -17, 0, 0.7, 0.28 + Math.random() * 0.2, "#bcd2ff", { a: 0.42, fest: -1.76 });
      state.blitzT -= dt;
      if (state.blitzT < 0) { state.blitzT = 4.5 + Math.random() * 5; if (!ruhig()) state.blitz = 1; if (state.phase === "spiel" || state.phase === "zuschauen") ton("klavierzuegler.donner", { laut: 0.4 }, 0); }
    } else if (kap === 4) { for (let i = 0; i < 2; i += 1) if (Math.random() < dt * 16 * mal2) teil(Math.random() < 0.3 ? 6 : 0, wo() * 1.1, cam.unten + cam.hoch * (0.3 + Math.random() * 0.75), 0.7 + Math.random() * 2.6, streu(0.5), -1.1 - Math.random(), 0, 5, 0.05 + Math.random() * 0.06, "#ffffff", { dreh: streu(1), a: 0.95 }); }
    else if (Math.random() < dt * 7 * mal2) teil(1, wo(), cam.unten + Math.random() * cam.hoch, 0.4 + Math.random() * 2, 0, 0.15, 0, 1.2, 0.08 + Math.random() * 0.1, ["#8ff0d0", "#ffe9a0", "#c9a8ff"][Math.floor(Math.random() * 3)], { add: 1 });
    state.blitz = Math.max(0, state.blitz - dt * 2.8);
    // Am Seil, das gleich nachgibt, stieben Fasern.
    if (S.ruck && !S.ruck.da && Math.random() < dt * 24 * mal2) { const x = S.ruck.s * 3.86; teil(9, x, kern.hoeheBei(S, x) + 1.7, BZ + 0.25, streu(1), 0.4 + streu(0.6), 0.2, 0.4, 0.09, "#e9cf9a", { fall: 3, dreh: streu(6) }); }
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist es aus, läuft die Uhr weiter, und die Aufzeichnung hält den letzten
    // Ort fest: So sieht man das Ende beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      ziel.c = state.probe | AUS;
      gegner?.takt(state.punkte, ziel);
    }
    nebenbei(dt);
    klangTakt();
  }

  // Wo alles im Bild steht: zwischen den beiden letzten Schritten.
  function orteSetzen(dt) {
    const S = state.S, o = state.orte, v = state.vor;
    const f = (state.phase === "spiel" || state.phase === "zuschauen") && !S.aus ? clamp(state.rest / K.TAKT_MS, 0, 1) : 1;
    const yl = v.yl + (S.yl - v.yl) * f, yr = v.yr + (S.yr - v.yr) * f;
    o.y = (yl + yr) / 2 + state.feder; o.n = (yr - yl) / (2 * K.LH); o.x = v.x + (S.x - v.x) * f; o.kipp = v.kipp + (S.kipp - v.kipp) * f;
    // Die Kamera: weich hinterher, das Auge halb dem Stück nach.
    const m = (yl + yr) / 2, a = dt === null ? 1 : 1 - Math.exp(-dt * 9);
    if (state.einflug > 0) {
      state.einflug = Math.max(0, state.einflug - (dt || 0) * (state.phase === "bereit" ? 1 : 4));
      const u = state.einflug / 2.1, w = u * u * (3 - 2 * u);
      cam.y = m + 11.5 * w;
    } else cam.y += (m - cam.y) * a;
    const zx = state.verlust?.F ? state.verlust.F.x * 0.7 : o.x * 0.62;
    cam.x += (zx + (state.phase === "bereit" ? Math.sin(state.zeit * 0.55) * 0.9 : 0) - cam.x) * (dt === null ? 1 : 1 - Math.exp(-dt * 3.6));
    cam.unten = Math.max(-1.25, cam.y - view.anteil * (view.cssH / view.s));
    const st = ruhig() ? 0 : state.stoss * state.stoss * 0.16;
    // Fällt es über das Ende, schwenkt der Blick ihm nach – sonst fiele es auf
    // schmalen Schirmen aus dem Bild.
    const V = state.verlust, nach = V && !V.F ? 1 : 0, b = dt === null ? 1 : 1 - Math.exp(-dt * 7);
    state.schwenkX += ((nach && cam.breit < 12 ? clamp(V.x * 0.5, -1.8, 1.8) : 0) - state.schwenkX) * b;
    state.schwenkY += ((nach && cam.unten > 0 ? -1.3 : 0) - state.schwenkY) * b;
    cam.wx = st * Math.sin(state.zeit * 71) + state.schwenkX; cam.wy = st * Math.cos(state.zeit * 57) + state.schwenkY;
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const echt = Math.max(0, (now - last) / 1000), dt = Math.min(echt, 0.05);
    last = now;
    messen();
    takt(dt);
    bildDt = dt;
    zeichnen();
    if (state.phase === "spiel" || state.phase === "zuschauen") gueteTakt(echt);
  }
  let bildDt = 0;

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  const view = { dpr: 1, cssW: 0, cssH: 0, pw: 0, ph: 0, s: 44, anteil: 0.36, guete: 1, decke: 1, mittel: 0.016, vorher: null, fest: false, langsam: 0, schnell: 0 };

  function buildPlatz() {
    const platz = shell.el("div", "klz-platz");
    feld = shell.el("div", "klz-feld");
    if (!canvas) grafikStarten();
    feld.append(canvas, hud);
    platz.append(feld);
    return platz;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr;
    // Hochkant füllt das Haus die Breite; quer steht es in der Mitte, und
    // links und rechts liegt die Stadt.
    view.s = Math.min(cssW / 8.7, cssH / 13.2);
    view.anteil = cssW > cssH ? 0.3 : 0.35;
    view.pw = Math.max(2, Math.round(cssW * dpr * view.guete)); view.ph = Math.max(2, Math.round(cssH * dpr * view.guete));
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    const hw = Math.round(cssW * dpr), hh = Math.round(cssH * dpr);
    if (hud.width !== hw) hud.width = hw;
    if (hud.height !== hh) hud.height = hh;
    hudLeer = false;
  }
  // Flüssig geht vor scharf: Kommen die Bilder zu langsam, wird die Welt mit
  // weniger Bildpunkten gezeichnet – und wieder mit mehr, wenn lange Luft war.
  function gueteTakt(sekunden) {
    if (view.fest || !bild.ok) return;
    if (sekunden < 0.2) view.mittel += (sekunden - view.mittel) * 0.08;
    if (view.vorher && view.mittel < view.vorher.mittel * 0.85) view.vorher = null;
    if (sekunden > 0.027) view.langsam += Math.min(sekunden, 0.1); else view.langsam = Math.max(0, view.langsam - sekunden * 0.5);
    if (sekunden < 0.0185) view.schnell += sekunden; else view.schnell = 0;
    let neu = view.guete;
    if (view.langsam > 1.2) {
      if (view.vorher && view.mittel > view.vorher.mittel * 0.92) {
        // Kleiner half nichts: Etwas anderes hält die Bilder auf (etwa der
        // Stromsparmodus mit 30 Bildern je Sekunde). Dann lieber scharf.
        neu = view.vorher.guete; view.fest = true;
      } else {
        view.vorher = { guete: view.guete, mittel: view.mittel };
        neu = Math.max(0.42, view.guete - (view.mittel > 0.045 ? 0.25 : 0.15));
        // Was sich eben als zu viel erwies, wird nicht noch einmal versucht.
        view.decke = Math.min(view.decke, view.guete - 0.05);
      }
    } else if (view.schnell > 8) neu = Math.min(1, view.guete + 0.1);
    if (neu > view.decke && !view.fest) neu = view.guete;
    if (neu === view.guete) { if (view.langsam > 1.2) view.langsam = 0; return; }
    view.guete = neu; view.langsam = 0; view.schnell = 0; view.cssW = 0;
    schraegScharf(neu > 0.9);
  }
  let hudLeer = false;

  // ---------------------------------------------------------------------------
  // Ohne WebGL: dieselbe Welt, flach gemalt
  // ---------------------------------------------------------------------------
  const FLACH_BILD = new Map();
  function flachMuster(m) { let c = FLACH_BILD.get(m); if (!c) { c = document.createElement("canvas"); c.width = MUSTER_PX; c.height = MUSTER_PX; musterMalen(c.getContext("2d"), m); FLACH_BILD.set(m, c); } return c; }
  function flachFigur(nr, x, y, h) { const c = flachMuster(M.leute + Math.floor(nr / 4)), k = nr % 4, w = h * 1.28; g.drawImage(c, (k % 2) * 256, Math.floor(k / 2) * 256, 256, 256, x - w / 2, y - w, w, w); }
  function maleFlach() {
    const S = state.S, o = state.orte, s = view.s, dpr = view.dpr, W = view.cssW, H = view.cssH;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const X = (x) => W / 2 + (x - cam.wx) * s, Y = (y) => H - (y - cam.unten - cam.wy) * s;
    const kap = Math.round(kapBei(cam.y)), P = KAP[kap];
    const v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, P.h0); v.addColorStop(0.55, P.h1); v.addColorStop(1, P.h2);
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    cam.hoch = H / s; cam.breit = W / s;
    const kA = Math.max(0, kern.stockBei(Math.max(0, cam.unten))), kB = kern.stockBei(cam.unten + cam.hoch);
    kern.weltBis(S.W, kB + 2);
    for (let k = kA; k <= kB; k += 1) {
      const st = S.W.st[k], p = KAP[kapVon(k)], y0 = Y(st.y0), h = (k ? K.H : K.EG) * s;
      if (st.art === "terrasse") { g.fillStyle = p.zier; for (const x of [-3.9, -1.5, 1.2, 3.6]) g.fillRect(X(x), y0 - h, 0.3 * s, h); g.fillRect(X(-HB), y0 - 0.2 * s, 2 * HB * s, 0.25 * s); g.fillRect(X(-HB), y0 - h, 2 * HB * s, 0.4 * s); continue; }
      g.fillStyle = p.wand[0]; g.fillRect(X(-HB), y0 - h, 2 * HB * s, h + 1);
      g.fillStyle = p.sims; g.fillRect(X(-HB) - 3, y0 - 3, 2 * HB * s + 6, 6);
      if (!k) { g.fillStyle = "#6b1f2c"; g.fillRect(X(-HB), y0 - 3.55 * s, 2 * HB * s, 3.55 * s); g.fillStyle = "#ffd27a"; g.fillRect(X(-3.9), y0 - 3.1 * s, 2.85 * s, 2.5 * s); g.fillRect(X(1.05), y0 - 3.1 * s, 2.85 * s, 2.5 * s); g.fillStyle = "#f3d38a"; g.font = `700 ${0.6 * s}px Georgia, serif`; g.textAlign = "center"; g.fillText("MUSIKHAUS", W / 2, y0 - 3.9 * s); }
      for (const F of st.fenster) {
        const x = X(F.x - K.FB), y = Y(F.y0 + K.FH), b = 2 * K.FB * s, hh = K.FH * s;
        g.fillStyle = F.art === "gold" ? "#ffd25a" : p.zier; g.fillRect(x - 0.12 * s, y - 0.12 * s, b + 0.24 * s, hh + 0.24 * s);
        const loch = F.art === "offen" || F.art === "laden";
        g.fillStyle = loch ? "#0b1030" : F.art === "gold" ? "#ffc13a" : ZIMMER[F.leben % ZIMMER.length].wand[0]; g.fillRect(x, y, b, hh);
        g.save(); g.beginPath(); g.rect(x, y, b, hh); g.clip();
        if (F.art === "gold") flachFigur(10 + ((k / 5) % 3), X(F.x), Y(F.y0), 1.7 * s); else if (!loch) { flachFigur(ZIMMER[F.leben % ZIMMER.length].wer, X(F.x), Y(F.y0), 1.5 * s); g.fillStyle = p.zier; g.fillRect(X(F.x) - 2, y, 4, hh); }
        if (F.art === "offen") { g.fillStyle = "rgba(240,245,255,.8)"; for (const q of [-1, 1]) { const w = Math.sin(state.zeit * 4 + q) * 0.1 * s; g.beginPath(); g.moveTo(X(F.x + q * K.FB), y); g.lineTo(X(F.x + q * 0.42), y); g.quadraticCurveTo(X(F.x + q * 0.5) + w, y + hh * 0.5, X(F.x + q * 0.55) + w, y + hh * 0.85); g.lineTo(X(F.x + q * K.FB), y + hh * 0.8); g.fill(); } }
        if (F.art === "laden") { const a = kern.ladenOffen(F, S.ms), n = 8; for (let i = 0; i < n; i += 1) { g.fillStyle = i % 2 ? "#fff1dc" : "#e0382c"; g.fillRect(x, y - a * hh + (i * hh) / n, b, hh / n + 1); } }
        g.restore();
        if (F.art === "gold" && S.goldK !== k && !S.aus) { g.fillStyle = "#fff3b0"; g.font = `800 ${0.5 * s}px Georgia, serif`; g.textAlign = "center"; g.fillText(`+${kern.trinkgeld(S)}`, X(F.x), y - 0.25 * s); }
      }
    }
    // Seile, Balken, Stück.
    g.strokeStyle = "#c9a566"; g.lineWidth = 3; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(X(q * 3.8), 0); g.lineTo(X(q * 3.8), H); g.stroke(); }
    g.save(); g.translate(X(0), Y(o.y)); g.rotate(-Math.atan(o.n)); g.fillStyle = "#c98d4e"; g.fillRect(-3.9 * s, 0, 7.8 * s, 0.18 * s); g.fillStyle = "#e0382c"; for (const q of [-3.9, 3.05]) g.fillRect(q * s, 0, 0.85 * s, 0.18 * s);
    if (S.taube?.da) { g.fillStyle = "#8d99ae"; for (let i = 0; i < 3; i += 1) { g.beginPath(); g.arc(S.taube.s * (2.7 + i * 0.3) * s, -0.15 * s, 0.13 * s, 0, TAU); g.fill(); } }
    g.restore();
    const V = state.verlust, stueck = (art, x, y, w) => { g.save(); g.translate(X(x), Y(y)); g.rotate(-w); flachStueck(art, s); g.restore(); };
    const L = S.lieferung;
    if (V) { if (V.t < V.weg) stueck(S.stueck, V.x, V.y, V.rz); } else if (L) { const t = K.LIEFER_T - S.liefert, a = clamp(t / 0.5, 0, 1), b = clamp((t - 0.3) / 0.95, 0, 1); if (a < 1) stueck(L.alt, L.x + (L.F.x - L.x) * a, L.y + (L.F.y0 - L.y) * a, 0); stueck(L.neu, 0, o.y + 9 * (1 - b) ** 3, 0); } else stueck(S.stueck, o.x, o.y + o.n * o.x, Math.atan(o.n) - o.kipp * 0.5);
    for (const p of teile) { if (!p.da) continue; g.globalAlpha = clamp((p.l / p.max) * 2, 0, 1) * p.a; g.fillStyle = `rgb(${(p.r * 255) | 0},${(p.gr * 255) | 0},${(p.b * 255) | 0})`; g.save(); g.translate(X(p.x), Y(p.y)); g.rotate(-p.w); g.fillRect(-p.g * s * 0.5, -p.g * s * 0.35, p.g * s, p.g * s * 0.7); g.restore(); }
    g.globalAlpha = 1; g.font = `800 ${0.7 * s}px Georgia, serif`; g.textAlign = "center"; g.fillStyle = "#fff3b0"; for (const q of state.schilder) { g.globalAlpha = clamp((q.l / q.max) * 3, 0, 1); g.fillText(q.text, X(q.x), Y(q.y + (1 - q.l / q.max) * 1.6)); } g.globalAlpha = 1;
  }
  function flachStueck(art, s) {
    const c = TRUEMMER[art];
    if (art === "fass" || art === "kaese") { const R = 0.6 * s; g.translate(0, -R); g.rotate(state.roll); const m = flachMuster(M.dinge); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.clip(); g.drawImage(m, art === "fass" ? 0 : 256, 0, 256, 256, -R, -R, 2 * R, 2 * R); return; }
    if (art === "fluegel") { g.fillStyle = c[1]; g.beginPath(); g.moveTo(-0.8 * s, -0.5 * s); g.lineTo(-0.8 * s, -0.8 * s); g.lineTo(0.8 * s, -0.8 * s); g.quadraticCurveTo(0.8 * s, -0.5 * s, 0.4 * s, -0.5 * s); g.fill(); g.fillRect(-0.7 * s, -0.5 * s, 0.08 * s, 0.5 * s); g.fillRect(0.55 * s, -0.5 * s, 0.08 * s, 0.5 * s); g.fillStyle = c[2]; g.beginPath(); g.moveTo(-0.5 * s, -0.82 * s); g.lineTo(0.6 * s, -1.55 * s); g.lineTo(0.8 * s, -0.82 * s); g.fill(); g.fillStyle = "#fff"; g.fillRect(-0.95 * s, -0.68 * s, 0.2 * s, 0.08 * s); return; }
    if (art === "wanne") { g.fillStyle = c[0]; g.beginPath(); g.moveTo(-0.85 * s, -0.8 * s); g.quadraticCurveTo(-0.7 * s, -0.1 * s, -0.4 * s, -0.12 * s); g.lineTo(0.4 * s, -0.12 * s); g.quadraticCurveTo(0.7 * s, -0.1 * s, 0.85 * s, -0.8 * s); g.fill(); g.fillStyle = "#4cc4e8"; g.fillRect(-0.75 * s, -0.84 * s, 1.5 * s, 0.1 * s); g.fillStyle = c[2]; g.fillRect(-0.5 * s, -0.14 * s, 0.1 * s, 0.14 * s); g.fillRect(0.4 * s, -0.14 * s, 0.1 * s, 0.14 * s); return; }
    g.fillStyle = c[0]; g.fillRect(-0.36 * s, -2 * s, 0.72 * s, 2 * s); g.drawImage(flachMuster(M.dinge), 0, 256, 128, 128, -0.28 * s, -1.9 * s, 0.56 * s, 0.56 * s);
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  function zeichnen() {
    if (!state.S || !view.pw) return;
    orteSetzen(bildDt);
    // Die anderen Läufe. Wem gerade zugeschaut wird, der ist kein Geist.
    state.geister.length = 0;
    if (gegner && state.phase !== "bereit") (window.LernappGeist?.orte?.(gegner) || []).forEach((geist) => { if (geist.ziel) return; state.geister.push(geist); });
    if (bild.ok && gl && !gl.isContextLost()) maleWelt();
    const namen = state.geister.length > 0;
    if (!bild.ok) { maleFlach(); hudLeer = false; } else if (!hudLeer) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, hud.width, hud.height); hudLeer = true; }
    if (namen) {
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      const S = state.S, m = kern.mitte(S);
      window.LernappGeist.namen(g, state.geister.map((o) => { const p = bild.ok ? bildVon(o.a / 100, o.b / 100 + 1.6) : { x: view.cssW / 2 + (o.a / 100) * view.s, y: view.cssH - (o.b / 100 + 1.6 - cam.unten) * view.s }; const d = Math.round(o.b / 100 - m); return { ...o, sx: p.x, sy: p.y, weit: d ? `${d > 0 ? "+" : ""}${d} m` : "" }; }), { breit: view.cssW, hoch: view.cssH });
      hudLeer = false;
    }
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seinem eigenen Haus: Der Zufall hält die Saat
  // (geist.js, zuschauer), startRun baut damit dasselbe Haus, und der Balken
  // steigt Schritt für Schritt neu – mit genau den Zügen von damals.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }

  function zuschauenTakt() {
    const lauf = zuschauer?.lauf, S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer), P = K.EIN * K.TAKT_MS;
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      // Die Züge dieses Schritts stehen in der Probe am Ende seiner 33 ms.
      const i = S.tick % K.EIN, bis = (S.tick - i) / K.EIN + 1;
      if (i === 0 || state.probe < 0) { const o = lauf.ort(Math.min(bis * P, lauf.dauer)); state.probe = o ? Math.round(o.c) || 0 : 0; }
      const c = state.probe >> (2 * i);
      schrittTun(S, Boolean(c & 1), Boolean(c & 2));
      n += 1;
      // Damals war hier Schluss – auch wenn das Stück hier noch steht (eine
      // sehr lange Aufzeichnung ist dünner).
      if (!S.aus && i === K.EIN - 1 && state.probe & AUS) { kern.sturz(S, S.x < 0 ? "links" : "rechts"); ereignisse(S); }
    }
    state.rest = clamp(t - S.ms, 0, K.TAKT_MS);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Druck – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los). Der Druck zählt schon.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    gegner?.los();
    kulisseAn();
    klimpern(state.S, 0.5);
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
    state.rest = 0;
    state.probe = 0;
    merkeVor(state.S);
    state.roll = 0; state.fuge = 0;
    state.schilder.length = 0;
    state.stoss = 0; state.feder = 0; state.federV = 0; state.krach = 0; state.blitz = 0;
    state.verlust = null; state.taubeWeg = null; state.hakenWeg = 0; state.windBild = 0;
    state.geister = [];
    for (const m of state.mann) { m.zug = 0; m.angst = 0; m.hub = 0; }
    for (const t of teile) t.da = false;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    allesLos();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt klz-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    if (bild.ok) stockwerkeLeeren();
    if (state.neuling) handZeigen();
    view.cssW = 0;
    messen();
    promptSetzen();
    // Beim ersten Mal gleitet der Blick am Haus herunter bis zum Balken.
    state.einflug = ersteRunde && !ruhig() && !shell.live && !zuschauer?.lauf ? 2.1 : 0;
    ersteRunde = false;
    cam.y = K.Y0; cam.x = 0;
    orteSetzen(null);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem ersten Druck.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const wie = state.beruehrung ? "Halte links oder rechts" : "Halte ← oder → (oder die Maus)";
    const text = `${wie}: Dieses Ende steigt, das Stück rollt zum anderen. Offene Fenster meiden, im goldenen abliefern!`;
    if (promptEl.textContent !== text) promptEl.textContent = text;
  }
  // Für Neue: links und rechts ein Feld mit einem Pfeil, bis sie beide Seiten
  // einmal gehalten haben.
  let handEl = null;
  function handZeigen() {
    handEl = shell.el("div", "klz-haende");
    for (const s of ["links", "rechts"]) handEl.append(shell.el("span", `klz-hand klz-hand-${s}`, state.beruehrung ? "halten" : s === "links" ? "←" : "→"));
    feld.append(handEl);
  }
  function handTakt(seite) {
    const h = handEl?.querySelector(`.klz-hand-${seite}`);
    if (h) h.classList.add("klz-hand-fertig");
  }

  function zaehleHoch(zielZahl) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || zielZahl <= 1) { zahl.textContent = String(zielZahl); return; }
    const dauer = Math.min(900, 200 + zielZahl * 2), start = performance.now();
    zahl.textContent = "0";
    const lauf = (now) => {
      if (!zahl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahl.textContent = String(Math.round(zielZahl * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(lauf);
    };
    window.requestAnimationFrame(lauf);
  }

  const NAME = { fluegel: "Der Flügel", fass: "Das Weinfass", wanne: "Die Badewanne", uhr: "Die Standuhr", kaese: "Der Käselaib" };
  function grundText() {
    const n = NAME[state.S.stueck];
    if (state.grund === "links" || state.grund === "rechts") return `${n} ist ${state.grund} hinuntergefallen`;
    if (state.grund === "offen") return `${n} fiel in die falsche Wohnung`;
    if (state.grund === "laden") return `${n} fiel hinein, als der Rollladen aufging`;
    if (state.grund === "uhr") return "Die Standuhr ist umgekippt";
    return "";
  }
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    allesLos();
    const S = state.S, punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Gleich unter der Zahl, wie sie zustande kam: die Meter und die
    // Trinkgelder. Darunter, woran es endete, und wie lange es ging.
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${punkte - S.trinkgeld} m hoch`, punkte: punkte - S.trinkgeld },
        { was: `${S.lieferungen} ${S.lieferungen === 1 ? "Lieferung" : "Lieferungen"}`, mal: "Trinkgeld", punkte: S.trinkgeld },
      ],
      detail: [grundText(), `${Math.round((state.dauer || S.ms) / 1000)} Sekunden`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Klavierzügler",
    area: "geschwindigkeit",
    accent: "#E0873A",
    accentDark: "#8f4a14",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "pianoHoist", fassung: "k1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "pianoHoist", host, art: "tempo", fassung: "k1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Finger und Maus: Es zählt, in welcher Hälfte gedrückt wurde – auch
  // mehrere Finger zugleich.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (state.phase === "ende") return;
    const r = (feld || host).getBoundingClientRect();
    const seite = event.clientX < r.left + r.width / 2 ? "links" : "rechts";
    druecken(seite, event.pointerId);
    handTakt(seite);
  });
  const fingerWeg = (event) => loslassen(null, event.pointerId);
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  window.addEventListener("blur", allesLos);
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });

  // Tasten: ← → oder A und L (auch D); beide Seiten zugleich: ↑, W, Leertaste.
  const TASTE_SEITE = { a: "links", A: "links", ArrowLeft: "links", l: "rechts", L: "rechts", ArrowRight: "rechts", d: "rechts", D: "rechts" };
  const BEIDE = new Set([" ", "ArrowUp", "w", "W"]);
  document.addEventListener("keydown", (event) => {
    const seite = TASTE_SEITE[event.key];
    if (!seite && !BEIDE.has(event.key)) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.activeElement?.tagName === "INPUT" || (event.key === " " && document.activeElement?.tagName === "BUTTON")) return;
    if (state.phase !== "bereit" && state.phase !== "spiel") return;
    event.preventDefault();
    if (event.repeat) return;
    if (seite) { druecken(seite); handTakt(seite); } else { druecken("links"); druecken("rechts"); }
  });
  document.addEventListener("keyup", (event) => {
    const seite = TASTE_SEITE[event.key];
    if (seite) loslassen(seite); else if (BEIDE.has(event.key)) loslassen(null);
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Das Haus als Text: die ersten n Stockwerke – für die Prüfung «dasselbe Haus».
  function kursText(n = 24) {
    const W = state.S.W;
    kern.weltBis(W, n);
    return W.st.slice(1, n + 1).map((s) => `${s.k} ${s.fenster.map((F) => ({ zu: ".", offen: "O", gold: "G", laden: `L${Math.round(F.runde * 100)}/${Math.round(F.phase * 100)}` })[F.art]).join("") || "="} ${s.ereignis || ""}${s.ereignis ? s.eSeite : ""}`.trim()).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappKlavierzuegler = {
    K, kern, state, view, bild, cam, takt, zeichnen, losGehts, kursText, pilot, druecken, loslassen, allesLos, bildVon,
    // Der eingebaute Pilot spielt (true, oder seine Art) oder der Finger (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
    guete(wert) { view.fest = wert !== null && wert !== undefined; view.guete = view.fest ? wert : 1; view.cssW = 0; messen(); },
  };
})();
