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
