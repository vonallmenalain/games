/*
 * Schlafwandler – er schläft, und du bewegst die Welt.
 *
 * Grossvater schlafwandelt über die Dächer und bleibt nie stehen. Tippst du links,
 * klappt ihm der nächste Boden unter die Füsse; tippst du rechts, ist das nächste
 * Hindernis weg. Beides nur für einen Augenblick: Dann klappt es wieder zurück.
 * Mit der Maus sind es die linke und die rechte Taste, mit den Tasten die Pfeile.
 *
 * Aufbau der Datei:
 *   1. kern      Welt und Lauf ohne Bild, in festen Schritten (60 je Sekunde)
 *   2. Bild      WebGL2: Ebenen, Dinge und Grossvater als Netze aus Bilderbogen
 *   3. Ablauf    Hände, Aufzeichnung, Zuschauen, Anfang und Ende
 *
 * Gemessen wird in Schritten von Grossvater: Ein Schritt ist ein Meter und ein
 * Punkt. Auf jedem Bildschirm sieht man gleich viele Schritte voraus (K.SIEHT).
 */
(() => {
  "use strict";

  const ORT = "bilder/schlafwandler/", STAND = "?v=3";

  // KERN-ANFANG (scripts/check-spiele.mjs und die Schwierigkeitsmessung lesen
  // bis KERN-ENDE und rechnen damit ohne Browser)
  const kern = (() => {
    const HZ = 60, DT = 1 / HZ;
    const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
    const mischt = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
    // Der Kern rechnet nur mit + − × ÷ : Ein Lauf ist beim Zuschauen auf jedem
    // Gerät derselbe. Gemessen wird in Schritten: Ein Meter ist ein Schritt.
    const TU = { START: 0, LINKS: 1, RECHTS: 2, SCHLUSS: 3 };
    const K = {
      HZ, TU,
      REICHT: 6,            // so viele Schritte voraus reagiert etwas auf ein Tippen
      SIEHT: 7.5,           // so viele Schritte sieht man voraus, auf jedem Bildschirm
      KULANZ: 0.14,         // so viel darf ein Boden fehlen, bevor er wirklich fehlt (Schritte)
      BRUST: 0.7,           // so lange ist er an einem Hindernis vorbei
      FEDER: 0.45,          // so lange klemmt etwas, nachdem es zurückgeklappt ist
      TEMPO: 1.32, TEMPO_ZU: 2.6, TEMPO_HALB: 215, TEMPO_SPAET: 0.0021,
    };

    /*
     * Die Dinge. hand 0 ist der Boden (links), 1 ein Hindernis (rechts).
     *   vor   so viele Schritte vor der Kante sitzt das Tippen genau
     *   luft  so breit ist das Fenster darum, in Schritten
     *   mehr  so viel länger bleibt es offen (die ersten Dinge verzeihen, wer zu früh tippt)
     *   w     so viele Schritte ist die Lücke breit (Hindernisse: K.BRUST)
     *   zu    so lange dauert das Zurückklappen
     *   haengt  hängt von oben, darf auch über einer Lücke sein
     *   nah   so viele Schritte vor der Mitte des Hindernisses stösst er daran an
     * Daraus folgen Anlauf und Dauer – für jedes Ding immer dieselben.
     */
    const ARTEN = {
      store:   { hand: 0, vor: 1, luft: 1.6, mehr: 0.45, w: 2, zu: 0.4 },
      brett:   { hand: 0, vor: 2, luft: 1.55, mehr: 0.25, w: 2, zu: 0.6 },
      laden:   { hand: 0, vor: 1, luft: 1.35, mehr: 0.25, w: 1, zu: 0.3 },
      kran:    { hand: 0, vor: 3, luft: 1.65, mehr: 0.25, w: 3, zu: 0.8 },
      bruecke: { hand: 0, vor: 4, luft: 1.7, mehr: 0.25, w: 3, zu: 1.0 },
      topf:    { hand: 1, klein: 1, vor: 1, luft: 1.45, mehr: 0.35, zu: 0.35, nah: 0.1 },
      kater:   { hand: 1, klein: 1, vor: 0.5, luft: 1.0, mehr: 0.2, zu: 0.25 },
      waesche: { hand: 1, vor: 2, luft: 1.5, mehr: 0.25, zu: 0.5, haengt: 1, nah: 0.75 },
      hahn:    { hand: 1, vor: 3, luft: 1.5, mehr: 0.25, zu: 0.8, nah: 0.75 },
      // Abendgesellschaft
      tablett: { hand: 0, vor: 1, luft: 1.35, mehr: 0.25, w: 1, zu: 0.3 },
      wagen:   { hand: 0, vor: 2, luft: 1.55, mehr: 0.25, w: 2, zu: 0.6 },
      torte:   { hand: 1, klein: 1, vor: 1, luft: 1.45, mehr: 0.25, zu: 0.35, nah: 0.1 },
      leuchter:{ hand: 1, vor: 2, luft: 1.5, mehr: 0.25, zu: 0.5, haengt: 1, nah: 0.75 },
      // Nachttram
      blech:   { hand: 0, vor: 1, luft: 1.35, mehr: 0.25, w: 1, zu: 0.3 },
      leiter:  { hand: 0, vor: 3, luft: 1.65, mehr: 0.25, w: 3, zu: 0.8 },
      schild:  { hand: 1, klein: 1, vor: 1, luft: 1.45, mehr: 0.25, zu: 0.35, haengt: 1, nah: 0.1 },
      buegel:  { hand: 1, vor: 2, luft: 1.5, mehr: 0.25, zu: 0.5, nah: 0.75 },
      // Kirchturm
      zahn:    { hand: 0, vor: 1, luft: 1.35, mehr: 0.25, w: 1, zu: 0.3 },
      zeiger:  { hand: 0, vor: 2, luft: 1.55, mehr: 0.25, w: 2, zu: 0.6 },
      eule:    { hand: 1, klein: 1, vor: 0.5, luft: 1.0, mehr: 0.2, zu: 0.25 },
      glocke:  { hand: 1, vor: 2, luft: 1.5, mehr: 0.25, zu: 0.6, haengt: 1, nah: 0.75 },
      // Traum
      schaf:   { hand: 0, vor: 1, luft: 1.35, mehr: 0.25, w: 1, zu: 0.3 },
      wolke:   { hand: 0, vor: 2, luft: 1.55, mehr: 0.25, w: 2, zu: 0.6 },
      sichel:  { hand: 0, vor: 3, luft: 1.65, mehr: 0.25, w: 3, zu: 0.8 },
      wecker:  { hand: 1, klein: 1, vor: 1, luft: 1.45, mehr: 0.25, zu: 0.35, nah: 0.1 },
      stern:   { hand: 1, vor: 2, luft: 1.5, mehr: 0.25, zu: 0.5, haengt: 1, nah: 0.7 },
    };
    for (const n in ARTEN) { const a = ARTEN[n]; a.name = n; if (a.hand) a.w = K.BRUST; a.anlauf = a.vor - a.luft / 2; a.dauer = a.luft + (a.mehr || 0) + a.w - 2 * K.KULANZ; a.zurueck = a.anlauf + a.dauer; a.frei = a.zurueck + a.zu + K.FEDER; }

    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }

    // -----------------------------------------------------------------------
    // Die Welt: Ort um Ort, jeder mit eigenem Würfel aus der Saat
    // -----------------------------------------------------------------------
    // Zwischen den Schaustücken liegen immer wieder die Dächer.
    const ORTE = ["dach", "tafel", "dach", "tram", "dach", "turm", "dach", "traum"];
    const LANG = [54, 44, 50, 58, 52, 58, 50, 72], RUNDE = 438;
    const vonO = (o) => { let x = Math.floor(o / 8) * RUNDE; for (let i = 0; i < o % 8; i += 1) x += LANG[i]; return x; };
    const ortBei = (x) => { let o = Math.floor(x / RUNDE) * 8; while (vonO(o + 1) <= x) o += 1; return o; };
    // Wie er geht: ruhig los, dann rasch schneller. Schritte je Sekunde.
    const tempo = (x) => K.TEMPO + K.TEMPO_ZU * x / (x + K.TEMPO_HALB) + x * K.TEMPO_SPAET;

    // Was an einem Ort vorkommt: [Ding, ab Strecke, Gewicht]
    const WAS = {
      dach: [["store", 0, 3], ["topf", 0, 3], ["brett", 26, 3], ["kater", 40, 2], ["laden", 98, 3], ["waesche", 106, 2.5], ["kran", 208, 2.4], ["hahn", 216, 2.2], ["bruecke", 320, 2.6]],
      tafel: [["wagen", 0, 3], ["torte", 0, 3], ["tablett", 0, 3], ["leuchter", 0, 2.5]],
      tram: [["blech", 0, 3], ["schild", 0, 3], ["leiter", 0, 3], ["buegel", 0, 2.5]],
      turm: [["zahn", 0, 3], ["glocke", 0, 3], ["zeiger", 0, 3], ["eule", 0, 2]],
      traum: [["schaf", 0, 3], ["wecker", 0, 3], ["wolke", 0, 3], ["stern", 0, 2.5], ["sichel", 0, 2]],
    };
    /*
     * Zuerst der Weg: Wann eine Hand tippt, steht fest, bevor das Ding dazu gewählt
     * wird. Ein Motiv sind vier Schritte, je Schritt was zu tun ist (. nichts, L, R,
     * B beide zugleich). Es kommt zwei- bis dreimal hintereinander: Das gibt den Groove.
     */
    const MOTIVE = [
      [0, ["L.R.", "R.L."]],
      [22, ["L.RL", "R.LR", "LR.L", "RL.R", "L.LR"]],
      [58, ["LRLR", "RLRL", "LR.B", "B.LR", "RLLR", "LRRL"]],
      [110, ["LRLR", "B.LR", "BRL.", "LLRB", "RLRB", "RRLL"]],
      [180, ["BLRL", "BRLR", "LBRL", "LRBR", "BB.L", "RLBL"]],
      [290, ["BLBR", "BRBL", "BBLR", "LBRB", "BLLR", "BRRL"]],
    ];
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0, orte: [] }; }
    function ort(W, o) {
      if (W.orte[o]) return W.orte[o];
      const z = wuerfel((W.saat ^ Math.imul(o + 1, 0x9e3779b1)) >>> 0); z(); z();
      const art = ORTE[o % 8], von = vonO(o), bis = vonO(o + 1), O = { o, art, von, bis, dinge: [] };
      // letzte Kante je Hand, letzte Hand­bewegung je Hand
      const D = O.dinge, tipp = [von - 9, von - 9]; let bodenEnde = von + (o ? 1.5 : 3), hindernis = von, reihe = 0;
      const steht = (k) => D.some((d) => d.hand === 0 && k > d.k - 0.5 && k < d.k + d.w - 0.2);
      // Setzt ein Ding zu einem Tippen im Schritt t. Gibt es keines, das passt, bleibt die Hand ruhig.
      const passt = (n, t) => {
        const a = ARTEN[n], k = t + a.vor;
        if (k + a.w > bis - 1) return false;
        if (a.hand === 0) { const v = letzter(0), reihe = a.w === 1 && v?.art === n; if (k < bodenEnde + (reihe ? 0 : 1)) return false; if (a.w === 3 && v && ARTEN[v.art].w === 3 && t >= 0 && k > bodenEnde - 9 && z.streng) return false; return !D.some((d) => d.hand === 1 && !ARTEN[d.art].haengt && d.k > k - 0.8 && d.k < k + a.w + 0.1); }
        const v = letzter(1); return (!v || k >= v.k + (a.klein && ARTEN[v.art].klein ? 1 : 1.5)) && (a.haengt || !steht(k));
      };
      const letzter = (h) => { for (let i = D.length - 1; i >= 0; i -= 1) if (D[i].hand === h) return D[i]; return null; };
      const setze = (n, t) => { const a = ARTEN[n], k = t + a.vor; if (a.hand === 0) { reihe = letzter(0)?.art === n ? reihe + 1 : 1; bodenEnde = k + a.w; } else hindernis = k + a.w; D.push({ id: 0, art: n, hand: a.hand, k, w: a.w, tipp: t, neu: 0 }); tipp[a.hand] = t; };
      const waehle = (h, t) => {
        const v = letzter(h), L = []; z.streng = true;
        for (const [n, ab, g] of WAS[art]) { const a = ARTEN[n]; if (a.hand !== h || t < ab || !kennt.has(n) || !passt(n, t)) continue;
          // Abwechslung: selten zweimal dasselbe – ausser kleinen Tritten, die gern eine Reihe bilden.
          const gleich = v && v.art === n; if (gleich && a.w === 1) { if (reihe < 4) L.push([n, 0, g * 2.4]); } else L.push([n, 0, g * (gleich ? 0.4 : 1) * (h === 0 && t + a.vor > bodenEnde + 2 ? 0.55 : 1)]); }
        z.streng = false; if (!L.length) return null;
        let s = 0; for (const e of L) s += e[2]; let r = z() * s; for (const e of L) { r -= e[2]; if (r <= 0) return e[0]; } return L[L.length - 1][0];
      };
      const kennt = new Set(o < 8 ? [] : Object.keys(ARTEN)); if (o < 8) for (let i = 0; i < o; i += 1) if (ORTE[i] === art) for (const [n, ab] of WAS[art]) if (ab < vonO(i + 1)) kennt.add(n);
      const neue = WAS[art].filter(([n]) => !kennt.has(n));
      let t = von + (o ? 0.5 : 3.5);
      // Der Anfang der ersten Runde ist fest: drei Storen, drei Töpfe, dann beides.
      if (o === 0) for (const [n, dt] of [["store", 1], ["store", 4], ["store", 3], ["topf", 3], ["topf", 3], ["store", 2], ["topf", 2], ["store", 2]]) { t += dt; setze(n, t); kennt.add(n); }
      if (o === 0) t += 2; let motiv = null, mal = 0;
      while (t < bis - 2) {
        // Neues kommt einzeln, mit Ruhe davor und danach.
        const N = neue.find(([n, ab]) => !kennt.has(n) && t >= ab);
        if (N) { const a = ARTEN[N[0]], ruhe = o < 3 ? 2 : 1, t0 = Math.max(t + (o < 3 ? 1 : 0), (a.hand ? hindernis : bodenEnde) + 1 - a.vor, bodenEnde - a.vor + 0); let s = Math.ceil(t0 - 0.5) + 0.5; for (let i = 0; i < 8 && !passt(N[0], s); i += 1) s += 1; if (passt(N[0], s)) { setze(N[0], s); D[D.length - 1].neu = 1; t = Math.max(s + 1, s + a.vor + ruhe - 1); } kennt.add(N[0]); mal = 0; continue; }
        if (mal <= 0) { const L = []; for (const [ab, m] of MOTIVE) if (t >= ab) L.push(m); const i = L.length - 1, m = L[z() < 0.62 || i === 0 ? i : i - 1]; motiv = m[Math.floor(z() * m.length)]; mal = z() < 0.35 ? 3 : 2; }
        for (let i = 0; i < 4; i += 1) { const c = motiv[i], s = t + i; if (s > bis - 3) break;
          // Findet die eine Hand nichts, was hier Platz hat, bekommt die andere zu tun.
          const l = c === "L" || c === "B", r = c === "R" || c === "B"; let n = l ? waehle(0, s) : null; if (n) setze(n, s);
          const m = r || (l && !n && s > 60) ? waehle(1, s) : null; if (m) setze(m, s); else if (r && !l && s > 60) { n = waehle(0, s); if (n) setze(n, s); }
        }
        t += 4; mal -= 1;
        // Manchmal ein Schritt Luft: Das hält den Takt lebendig.
        if (mal <= 0 && z() < mischt(0.8, 0.25, t / 400)) t += 1;
      }
      D.sort((a, b) => a.k - b.k || a.hand - b.hand); D.forEach((d, i) => { d.id = o * 100 + i; d.nr = i; });
      O.boden = boeden(O, z); W.orte[o] = O; return O;
    }

    // Die festen Stücke zwischen den Lücken, jedes mit seiner Höhe (in Schritten).
    // Fürs Tippen zählt sie nicht, aber alle sehen dieselben Dächer.
    function boeden(O, z) {
      const L = O.dinge.filter((d) => d.hand === 0), B = [], rauf = O.art === "dach" ? 1 : O.art === "turm" ? 0.8 : O.art === "traum" ? 0.7 : 0; let x = O.von, h = 0;
      const stueck = (bis) => {
        // Lange Stücke sind mehrere Häuser, auf dem Dach mit einer kleinen Stufe dazwischen.
        while (bis - x > 5.5 && rauf) { const n = 2 + Math.floor(z() * 3); B.push({ von: x, bis: x + n, h, bild: Math.floor(z() * 4096) }); x += n; h = clamp(h + (z() < 0.5 ? -0.25 : 0.25), -1, 1); }
        B.push({ von: x, bis, h, bild: Math.floor(z() * 4096) }); x = bis;
      };
      for (const d of L) { if (d.k > x) stueck(d.k); const s = rauf * (d.art === "bruecke" ? 0 : 0.1 + 0.12 * d.w); h = clamp(h + (z() * 2 - 1 - h * 0.6) * s, -1, 1); h = Math.floor(h * 20 + 0.5) / 20; x = d.k + d.w; }
      if (O.bis > x) { stueck(O.bis); } B[B.length - 1].h = 0; return B;
    }

    // -----------------------------------------------------------------------
    // Ein Lauf
    // -----------------------------------------------------------------------
    function neuerLauf(W) { const S = { W, tick: 0, x: 0, aus: false, grund: "", an: null, punkte: 0, dinge: [], geladen: -1, tipps: 0, ereignis: [] }; laden(S); return S; }
    const melde = (S, art, d, w) => { S.ereignis.push({ art, d, ...w }); };
    function laden(S) {
      while (vonO(S.geladen + 1) < S.x + K.SIEHT + 6) { S.geladen += 1; for (const d of ort(S.W, S.geladen).dinge) S.dinge.push({ ...d, auf: -99, mal: 0 }); }
      while (S.dinge.length && S.dinge[0].k + S.dinge[0].w < S.x - 9) S.dinge.shift();
    }
    // Wo ein Ding steht: 0 zu, 1 geht auf, 2 offen, 3 geht zu, 4 klemmt
    const STAND = { ZU: 0, GEHT: 1, OFFEN: 2, ZURUECK: 3, KLEMMT: 4 };
    function stand(d, x) { const a = ARTEN[d.art], u = x - d.auf; return d.auf < -9 || u >= a.frei ? 0 : u < a.anlauf ? 1 : u < a.zurueck ? 2 : u < a.zurueck + a.zu ? 3 : 4; }
    // Wie weit ein Ding offen steht, 0 bis 1
    function offen(d, x) { const a = ARTEN[d.art], u = x - d.auf; if (d.auf < -9 || u >= a.frei) return 0; if (u < a.anlauf) return u > a.anlauf * 0.001 ? u / a.anlauf : 0.001; if (u < a.zurueck) return 1; return u < a.zurueck + a.zu ? 1 - (u - a.zurueck) / a.zu : 0; }
    // Was ein Tippen trifft: das nächste seiner Sorte, das er noch nicht erreicht hat
    // und das nicht schon aufgeht oder offen steht.
    function naechstes(S, hand) { for (const d of S.dinge) { if (d.hand !== hand || d.k + K.KULANZ < S.x) continue; if (d.k - S.x > K.REICHT) return null; const s = stand(d, S.x); if (s === 1 || s === 2) continue; return d; } return null; }
    function tu(S, art) {
      if (S.aus) return false;
      if (art === TU.SCHLUSS) { ende(S, "zeit", null); return true; }
      if (art !== TU.LINKS && art !== TU.RECHTS) return false;
      const hand = art === TU.RECHTS ? 1 : 0, d = naechstes(S, hand); S.tipps += 1;
      if (!d) { melde(S, "leer", null, { hand }); return true; }
      if (stand(d, S.x) !== 0) { melde(S, "klemmt", d); return true; }
      d.auf = S.x; d.mal += 1; melde(S, "auf", d); return true;
    }
    function ende(S, grund, d, meter = S.x) { if (S.aus) return; S.aus = true; S.grund = grund; S.an = d; S.punkte = Math.floor(meter); melde(S, "ende", d, { grund }); }
    // Der erste Ort hinter ziel, an dem er nach einem ganzen Schritt der Rechnung ist
    const hinter = (x, ziel) => { while (x <= ziel) x += tempo(x) * DT; return x; };
    // So weit wäre er noch gekommen: bis unter das Hindernis, oder bis davor ein Boden nachgibt
    const gekommen = (S, da) => { for (let y = S.x; y < da; y += tempo(y) * DT) if (S.dinge.some((b) => !b.hand && y > b.k + K.KULANZ && y < b.k + b.w - K.KULANZ && stand(b, y) !== 2)) return y; return da; };
    // Er steht vor einem Hindernis, und es ist nicht mehr zu schaffen: Er läuft hinein, solange
    // man es noch im Weg sieht – nicht erst mitten darunter, wenn es im Bild schon weg ist.
    // Welches Tippen reicht, ändert das nicht: Es muss offen sein, wenn er darunter durchgeht.
    function imWeg(d, x, da) { const s = stand(d, x); return s !== 2 && !(s === 3 && offen(d, x) > 0.5) && da - (s === 1 ? d.auf : x) < ARTEN[d.art].anlauf; }
    function schritt(S) {
      if (S.aus) return; const vor = S.x; S.tick += 1; S.x += tempo(S.x) * DT; const x = S.x; laden(S);
      for (const d of S.dinge) {
        if (d.k - 0.75 > x) break; const e = d.k + d.w, nah = ARTEN[d.art].nah; if (e < vor) continue;
        if (nah && x > d.k - nah && x <= d.k + K.KULANZ) { const da = hinter(x, d.k + K.KULANZ); if (imWeg(d, x, da)) { ende(S, "stoss", d, gekommen(S, da)); return; } }
        // Solange er darüber geht, muss es offen sein – mit ein wenig Kulanz an beiden Enden.
        if (x > d.k + K.KULANZ && x < e - K.KULANZ && stand(d, x) !== 2) { ende(S, d.hand ? "stoss" : "boden", d); return; }
      }
      S.punkte = Math.floor(S.x);
    }

    // -----------------------------------------------------------------------
    // Der eingebaute Pilot: zwei Hände, die sich verspäten, zu früh kommen,
    // Neues erst lernen müssen und unter Druck ungenauer werden
    // -----------------------------------------------------------------------
    const GUETE = {
      neuling:     { hand: 0.125, sieht: 0.42, druck: 0.9, fehl: 0.03, doppelt: 0.03, lernt: 0.45, seite: 0.012 },
      geuebt:      { hand: 0.078, sieht: 0.3, druck: 0.55, fehl: 0.009, doppelt: 0.008, lernt: 0.22, seite: 0.004 },
      koenner:     { hand: 0.052, sieht: 0.22, druck: 0.3, fehl: 0.0016, doppelt: 0.0016, lernt: 0.08, seite: 0.0007 },
      fast:        { hand: 0.036, sieht: 0.16, druck: 0.15, fehl: 0.0004, doppelt: 0.0002, lernt: 0.02, seite: 0.0001 },
      vorfuehrung: { hand: 0.012, sieht: 0.15, druck: 0, fehl: 0, doppelt: 0, lernt: 0, seite: 0 },
    };
    const glocke = (z) => (z() + z() + z() + z() - 2) * 1.732;
    function pilotNeu({ guete = "geuebt", saat = 1 } = {}) { const G = typeof guete === "string" ? { ...GUETE[guete] } : { ...GUETE.geuebt, ...guete }; return { G, z: wuerfel((saat * 7919 + 13) >>> 0), plan: new Map(), kennt: {}, warte: [] }; }
    // Gibt die Handlungen dieses Schritts zurück
    function pilot(S, P) {
      const raus = [], G = P.G, z = P.z, x = S.x, v = tempo(x); if (S.aus) return raus;
      for (const d of S.dinge) {
        if (d.k - x > K.SIEHT - G.sieht * v || d.k < x) continue; const a = ARTEN[d.art], s = stand(d, x); let p = P.plan.get(d.id);
        if (!p) {
          // Wie viel in der Nähe zugleich zu tun ist, macht die Hand ungenauer.
          let eng = 0; for (const e of S.dinge) if (e !== d && e.tipp > d.tipp - 0.9 && e.tipp < d.tipp + 0.9) eng += 1;
          const mal = P.kennt[d.art] || 0; P.kennt[d.art] = mal + 1;
          const fehler = G.hand * v * (1 + G.druck * eng * mischt(0.4, 1, (v - 1.6) / 1.6)) * glocke(z) + G.lernt * glocke(z) / (1 + mal);
          p = { bei: z() < G.fehl ? d.k - 0.05 : d.k - a.vor + fehler, seite: z() < G.seite, doppelt: z() < G.doppelt }; P.plan.set(d.id, p);
        }
        // Es ist wieder zu, bevor er da ist: nochmals, sobald man es merkt.
        if (p.getan && s === 0 && !p.nochmal && d.k - x > 0) { p.nochmal = 1; p.getan = 0; p.bei = Math.max(x + G.sieht * v * (0.6 + 0.5 * z()), d.k - a.vor + G.hand * 1.5 * v * glocke(z)); }
        if (!p.getan && x >= p.bei) { p.getan = 1; raus.push(d.hand !== (p.seite ? 1 : 0) ? TU.RECHTS : TU.LINKS); if (p.doppelt) P.warte.push({ bei: x + 0.12 * v, tu: d.hand ? TU.RECHTS : TU.LINKS }); if (p.seite) { p.seite = false; p.getan = 0; p.bei = x + 0.25 * v; } }
      }
      for (const w of P.warte) if (!w.weg && x >= w.bei) { w.weg = 1; raus.push(w.tu); }
      if (P.warte.length && P.warte[0].weg) P.warte.shift();
      return raus;
    }

    return { K, TU, HZ, ARTEN, ORTE, LANG, RUNDE, WAS, STAND, GUETE, wuerfel, neueWelt, ort, vonO, ortBei, tempo, neuerLauf, tu, schritt, stand, offen, naechstes, pilotNeu, pilot, clamp, mischt };
  })();
  // KERN-ENDE

  const host = document.getElementById("slw-stage");
  if (document.body.dataset.page !== "schlafwandler" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ, ARTEN, STAND: ST } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("sleepWalker");
  const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const weich = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
  const zufallig = (a, b) => a + Math.random() * (b - a);
  const ruhigFrage = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const ruhig = () => Boolean(ruhigFrage?.matches);
  const TOP_COUNT = 5;

  const cloudApi = window.LernappGameCloud;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.schlafwandler", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : { read: () => ({ runs: 0, scores: [] }), write: (data) => data, update(fn) { return fn(this.read()); }, onChange: () => () => {} };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null, demo: null,    // der Lauf des Kerns; vor dem Start eine Vorführung
    punkte: 0, grund: "", endet: 0, dauer: 0,
    zeit: 0, rest: 0,       // Bildzeit; angesparte Zeit für den nächsten Schritt
    autopilot: null, autopilotArt: null, zugNr: 0, zugVor: [], stumm: false, fahrt: 0, // so weit ist das Tram gefahren
  };
  const lauf = () => (state.demo ? state.demo.S : state.S);
  let shell = null, feld = null, canvas = null, promptEl = null, ladeEl = null, bereit = false, gl = null, G = null, glWeg = false;
  let frame = null, last = 0, stepTimer = null, gegner = null, aufnahme = null, zuschauer = null;
  // U: Bildpunkte (CSS) je Schritt; anker: wo Grossvater steht; boden: wie hoch die Dächer liegen
  const view = { cssW: 0, cssH: 0, dpr: 1, quer: true, U: 80, anker: 160, boden: 280, stufe: 1, klein: false };
  const cam = { x: 0, y: 0, ruck: 0, sink: 0 };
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
  // Wie ein Ding klingt, wenn es sich bewegt, und wie, wenn es aufschlägt
  const KLINGT = {
    store: ["schlafwandler.store"], brett: ["schlafwandler.knarz"], laden: ["schlafwandler.knarz", 1.35], kran: ["schlafwandler.kran"], bruecke: ["schlafwandler.bruecke"], topf: ["schlafwandler.weg"], kater: ["schlafwandler.kater", 1, 0.8], waesche: ["schlafwandler.zug"], hahn: ["schlafwandler.knarz", 1.9],
    tablett: ["schlafwandler.weg", 1.3], wagen: ["schlafwandler.zug", 0.72], torte: ["schlafwandler.weg", 0.8], leuchter: ["schlafwandler.zug", 1.2], blech: ["schlafwandler.knarz", 1.6], leiter: ["schlafwandler.knarz", 0.85], schild: ["schlafwandler.glocke", 2.5, 0.7], buegel: ["schlafwandler.zug", 0.62],
    zahn: ["schlafwandler.knarz", 2.3], zeiger: ["schlafwandler.knarz", 1.15], eule: ["schlafwandler.zug", 1.8], glocke: ["schlafwandler.glocke"], schaf: ["schlafwandler.schaf", 1, 0.8], wolke: ["schlafwandler.zug", 1.6, 0.7], sichel: ["schlafwandler.glocke", 1.5, 0.6], wecker: ["schlafwandler.glocke", 4.2, 0.6], stern: ["schlafwandler.glocke", 3.2, 0.6],
  };
  const AUFSCHLAG = { brett: [1, 0.8], laden: [1.35, 0.5], blech: [1.7, 0.5], leiter: [1.15, 0.7], zeiger: [1.5, 0.6], zahn: [1.9, 0.4], kran: [0.8, 0.7], wagen: [1.3, 0.35] };
  /*
   * Die Spieluhr: das Wiegenlied von Johannes Brahms, ein Schlag je Schritt. Zwei Töne
   * in einem Schlag sind zwei Achtel, eine Null hält den Ton davor.
   */
  const LIED = [[69, 69], [72, 0], [0, 69], [69, 0], [72, 0], [0, 0], [69, 72], [77, 0], [76, 0], [0, 74], [74, 0], [72, 0], [67, 69], [70, 0], [67, 0], [67, 69], [70, 0], [0, 0], [67, 70], [76, 74], [72, 0], [76, 0], [77, 0], [0, 0], [65, 65], [77, 0], [0, 0], [74, 70], [72, 0], [0, 0], [69, 65], [70, 0], [72, 0], [74, 0], [72, 0], [0, 0], [65, 65], [77, 0], [0, 0], [74, 70], [72, 0], [0, 0], [69, 65], [70, 0], [69, 0], [67, 0], [65, 0], [0, 0]];
  const TRITT = { dach: 1, tafel: 0.8, tram: 1.5, turm: 1.12, traum: 0.62 }, NACHT = { dach: 0.9, tafel: 0.12, tram: 0.3, turm: 0.3, traum: 0.15 };
  let nachtKlang = null, schrittNr = -1;
  function kulissenAn() { kulissenAus(); schrittNr = -1; nachtKlang = klang()?.kulisse?.("schlafwandler.nacht", { laut: 0.9 }) || null; }
  function kulissenAus() { nachtKlang?.stop?.(); nachtKlang = null; }
  // Bei jedem Fuss, der aufsetzt: ein Tritt, ein Schlag des Lieds, und ab und zu schnarcht er.
  function schrittKlang(S) {
    const n = Math.floor(cam.x + 0.5); if (n === schrittNr || S.aus) return; const war = schrittNr; schrittNr = n; if (war < 0 || state.demo) return; const art = kern.ORTE[kern.ortBei(max(0, cam.x)) % 8], v = kern.tempo(S.x);
    ton("schlafwandler.schritt", { laut: 0.5, hoehe: TRITT[art] * (n % 2 ? 1.05 : 0.96) }); nachtKlang?.laut?.(NACHT[art]);
    const [a, b] = LIED[n % LIED.length], laut = art === "traum" ? 0.62 : 0.34; if (a) ton("schlafwandler.spieluhr", { note: a + 12, laut }, 0); if (b) ton("schlafwandler.spieluhr", { note: b + 12, laut: laut * 0.9, verzoegerung: 0.5 / v }, 0);
    // Hinter jeder Schwelle schlägt fern eine Turmuhr, auf dem Tram klingelt es.
    const da = kern.ortBei(n), wo = kern.ORTE[da % 8], tram = wo === "tram"; if (n > 0 && kern.vonO(da) === n && (tram || wo === "dach")) for (const w of [0, tram ? 0.16 : 1.1]) ton("schlafwandler.glocke", tram ? { hoehe: 3.6, laut: 0.35, verzoegerung: 0.2 + w } : { hoehe: 0.84, laut: 0.16, verzoegerung: 0.4 + w }, 0);
    if (n % (v > 2.6 ? 12 : 8) === 4) ton("schlafwandler.schnarchen", { laut: 0.32, hoehe: 1 + 0.06 * (v - 1.3) });
  }

  // ---------------------------------------------------------------------------
  // Bilder: gemalte Blätter mit Ausschnitten, dazu die Hintergründe
  // ---------------------------------------------------------------------------
  // Teil: [Blatt, u0, v0, u1, v1, Breite, Höhe, x, y] – Masse und Ort in den Punkten des Rohbilds
  const TEILE = {
    hemd: ["puppe", 0.00977, 0.01042, 0.25684, 0.68021, 912, 2320, 424, 16],
    kopfWach: ["puppe", 0.2666, 0.01042, 0.56934, 0.34896, 960, 1008, 1488, 256],
    kopf: ["puppe", 0.5791, 0.01042, 0.87891, 0.34063, 952, 984, 256, 272],
    zipfel: ["puppe", 0.88867, 0.01042, 0.96191, 0.30208, 75, 280, 0, 0],
    bein: ["puppe", 0.00977, 0.69063, 0.2207, 0.94688, 576, 656, 544, 728],
    arm: ["puppe", 0.23047, 0.69063, 0.71582, 0.875, 1080, 384, 200, 168],
    haus2: ["haeuser1", 0.00488, 0.00651, 0.96094, 0.52865, 2720, 1114, 0, 416],
    haus1: ["haeuser1", 0.00488, 0.53516, 0.92188, 0.97917, 2608, 947, 56, 376],
    turm2: ["haeuser2", 0.00488, 0.00601, 0.18359, 0.50481, 488, 1106, 776, 424],
    turm3: ["haeuser2", 0.18848, 0.00601, 0.36719, 0.50481, 488, 1106, 1456, 424],
    turm1: ["haeuser2", 0.37207, 0.00601, 0.5332, 0.5012, 440, 1098, 128, 432],
    turm4: ["haeuser2", 0.53809, 0.00601, 0.71387, 0.5012, 480, 1098, 2136, 432],
    haus3: ["haeuser2", 0.00488, 0.51082, 0.88818, 0.98137, 2512, 1088, 104, 264],
    hahn: ["dach", 0.00488, 0.00422, 0.19189, 0.2424, 440, 648, 2048, 824],
    dieb: ["dach", 0.19678, 0.00422, 0.35791, 0.20524, 472, 680, 48, 408],
    w1: ["dach", 0.17969, 0.60093, 0.31641, 0.72889, 350, 379, 1001, 941],
    w2: ["dach", 0.10938, 0.74029, 0.22559, 0.84248, 297, 303, 1531, 787],
    w3: ["dach", 0.23047, 0.74029, 0.44043, 0.83615, 538, 284, 1455, 952],
    w4: ["dach", 0.44531, 0.74029, 0.5752, 0.82686, 333, 256, 840, 813],
    l1: ["dach", 0.91504, 0.44257, 0.98438, 0.56672, 149, 310, 1106, 989],
    l2: ["dach", 0.56641, 0.86275, 0.64404, 0.93117, 167, 171, 1604, 895],
    l3: ["dach", 0.85645, 0.74029, 0.9585, 0.81334, 220, 182, 1548, 986],
    l4: ["dach", 0.76465, 0.74029, 0.85156, 0.81546, 187, 187, 907, 846],
    oma: ["dach", 0.36279, 0.00422, 0.50781, 0.19806, 424, 656, 568, 440],
    mann: ["dach", 0.5127, 0.00422, 0.69043, 0.19806, 520, 656, 1568, 432],
    feger: ["dach", 0.69531, 0.00422, 0.85938, 0.19806, 480, 656, 2192, 416],
    dame: ["dach", 0.00488, 0.24662, 0.16895, 0.43834, 480, 648, 1064, 440],
    heu: ["dach", 0.17383, 0.24662, 0.44287, 0.42736, 648, 504, 56, 536],
    kissen: ["dach", 0.44775, 0.24662, 0.70996, 0.42483, 632, 496, 2032, 552],
    brunnen: ["dach", 0.71484, 0.24662, 0.96045, 0.42188, 592, 488, 744, 552],
    hand: ["dach", 0.86426, 0.00422, 0.93457, 0.16005, 400, 1024, 1256, 280],
    hose: ["dach", 0.00488, 0.44257, 0.22998, 0.59671, 768, 608, 976, 856],
    markise: ["dach", 0.23486, 0.44257, 0.47559, 0.59628, 704, 520, 1336, 520],
    laken: ["dach", 0.48047, 0.44257, 0.70312, 0.59459, 760, 600, 72, 848],
    haken: ["dach", 0.70801, 0.44257, 0.76709, 0.58995, 216, 624, 2320, 144],
    topf: ["dach", 0.77197, 0.44257, 0.91016, 0.58953, 488, 600, 208, 104],
    katerSprung: ["dach", 0.00488, 0.60093, 0.1748, 0.73606, 696, 640, 1912, 64],
    bruecke: ["dach", 0.32129, 0.60093, 0.83691, 0.72593, 1056, 296, 1144, 1016],
    euleFlug: ["dach", 0.8418, 0.60093, 0.97852, 0.72086, 560, 568, 2024, 752],
    eule: ["dach", 0.00488, 0.74029, 0.10449, 0.85853, 408, 560, 1472, 768],
    kater: ["dach", 0.58008, 0.74029, 0.75977, 0.82475, 736, 400, 992, 272],
    balken: ["dach", 0.00488, 0.86275, 0.49316, 0.94046, 1000, 184, 1176, 488],
    rolle: ["dach", 0.49805, 0.86275, 0.56152, 0.93412, 288, 376, 2296, 952],
    tuch: ["dach", 0.64893, 0.86275, 0.85889, 0.91681, 430, 128, 1470, 566],
    brett: ["dach", 0.00488, 0.94468, 0.34375, 0.99198, 992, 160, 96, 496],
    laden: ["dach", 0.34863, 0.94468, 0.54395, 0.98395, 1000, 232, 88, 1032],
    mond: ["mond", 0.00488, 0.01202, 0.37891, 0.93269, 1160, 1160, 136, 184],
    mondZwinkert: ["mond", 0.38379, 0.01202, 0.75781, 0.93269, 1160, 1160, 1424, 184],
    tisch: ["tafel", 0.00488, 0.00601, 0.96582, 0.38101, 2624, 832, 48, 496],
    leuchter: ["tafel", 0.00488, 0.38702, 0.22412, 0.70974, 528, 632, 1776, 408],
    g3: ["tafel", 0.229, 0.38702, 0.35547, 0.6863, 370, 712, 982, 424],
    g4: ["tafel", 0.36035, 0.38702, 0.49658, 0.6863, 398, 712, 1356, 432],
    kellner: ["tafel", 0.50146, 0.38702, 0.68262, 0.67248, 562, 720, 64, 408],
    g2: ["tafel", 0.6875, 0.38702, 0.84961, 0.66647, 474, 664, 508, 472],
    wagen: ["tafel", 0.00488, 0.71575, 0.31934, 0.97776, 644, 436, 628, 684],
    g5: ["tafel", 0.32422, 0.71575, 0.46826, 0.97476, 422, 616, 2290, 520],
    kuebel: ["tafel", 0.85449, 0.38702, 0.93164, 0.6262, 264, 664, 2344, 456],
    g1: ["tafel", 0.47314, 0.71575, 0.64404, 0.95493, 500, 568, 8, 488],
    handKellner: ["tafel", 0.64893, 0.71575, 0.72217, 0.9375, 416, 1024, 1744, 272],
    torte: ["tafel", 0.72705, 0.71575, 0.854, 0.92188, 472, 624, 1280, 496],
    tram: ["fahrt", 0.00488, 0.00822, 1.00146, 0.52796, 2584, 800, 96, 448],
    buegel: ["fahrt", 0.00488, 0.53618, 0.20801, 0.99013, 416, 552, 1384, 496],
    schild: ["fahrt", 0.21289, 0.53618, 0.36914, 0.87747, 376, 488, 1872, 488],
    laterne: ["fahrt", 0.37402, 0.53618, 0.45898, 0.85855, 248, 560, 2344, 456],
    leiter: ["fahrt", 0.46387, 0.53618, 0.7998, 0.72697, 688, 232, 96, 656],
    blech: ["fahrt", 0.80469, 0.53618, 0.97754, 0.6102, 472, 120, 848, 720],
    pendel: ["turm", 0.00488, 0.0071, 0.13281, 0.60227, 328, 1048, 2240, 272],
    rad1: ["turm", 0.1377, 0.0071, 0.44238, 0.45028, 624, 624, 88, 456],
    glocke: ["turm", 0.44727, 0.0071, 0.66309, 0.38352, 520, 624, 808, 728],
    rad2: ["turm", 0.66797, 0.0071, 0.85449, 0.28338, 424, 432, 752, 552],
    eiche: ["turm", 0.00488, 0.60938, 0.57129, 0.82528, 1160, 304, 144, 272],
    zahn: ["turm", 0.57617, 0.60938, 0.76758, 0.74432, 576, 280, 144, 912],
    zeiger: ["turm", 0.00488, 0.83239, 0.36816, 0.95241, 1128, 256, 1448, 256],
    stern: ["wolken", 0.00488, 0.00822, 0.15479, 0.39227, 384, 584, 1424, 736],
    wolke1: ["wolken", 0.15967, 0.00822, 0.90186, 0.31086, 1520, 368, 136, 288],
    sichel: ["wolken", 0.00488, 0.40049, 0.3877, 0.68997, 784, 352, 1800, 288],
    wecker: ["wolken", 0.39258, 0.40049, 0.51367, 0.68174, 400, 552, 872, 816],
    wolke2: ["wolken", 0.51855, 0.40049, 0.84668, 0.67681, 672, 336, 1912, 992],
    schaf: ["wolken", 0.00488, 0.69819, 0.19873, 0.94408, 584, 440, 136, 936],
    wandHaus: ["tore", 0.00488, 0.00434, 0.21533, 0.82248, 513, 2244, 0, 0],
    wandTurm: ["tore", 0.2207, 0.00434, 0.42969, 0.82248, 509, 2244, 0, 0],
    fluegel: ["tore", 0.77246, 0.00434, 0.89258, 0.34809, 397, 1278, 0, 0],
    eichentor: ["tore", 0.77246, 0.35243, 0.8999, 0.69618, 421, 1278, 0, 0],
    spitze: ["tore", 0.58301, 0.00434, 0.76758, 0.36632, 630, 1390, 0, 0],
    samt: ["tore", 0.43457, 0.00434, 0.57812, 0.37283, 490, 1415, 0, 0],
    kamin: ["tore", 0.58301, 0.37066, 0.68994, 0.62283, 258, 683, 0, 0],
    lampe: ["tore", 0.00488, 0.82682, 0.22412, 0.98524, 624, 507, 0, 0],
    katzen: ["tore", 0.43457, 0.82205, 0.57373, 0.94922, 475, 488, 0, 0],
    baecker: ["tore", 0.5957, 0.70052, 0.82178, 0.87717, 746, 657, 0, 0],
    tonne: ["tore", 0.82715, 0.70052, 0.93604, 0.8329, 406, 555, 0, 0],
    herr: ["tore", 0.43457, 0.62717, 0.59033, 0.81771, 319, 439, 0, 0],
    schuh: ["tore", 0.94727, 0.00434, 0.9917, 0.05208, 91, 110, 0, 0],
    hund1: ["tore", 0.22949, 0.82682, 0.34375, 0.88108, 234, 125, 0, 0],
    hund2: ["tore", 0.82715, 0.83724, 0.94238, 0.89149, 236, 125, 0, 0],
  };
  // Breite durch Höhe der Hintergründe; sie wiederholen sich gespiegelt (nur das
  // Pflaster reiht sich nahtlos aneinander).
  const MASS = { himmel: 1.778, ferne: 3.821, mitte: 2.33, gasse: 3.857, salon: 2.333, keller: 2.333, estrich: 2.619, neon: 2.333, uhrwerk: 2.333, traum: 2.333, pflaster: 1.508 };
  // Was zuerst da sein muss, und was der Reihe nach folgt
  const ZUERST = ["puppe", "haeuser1", "haeuser2", "dach", "mond", "himmel", "ferne", "mitte", "gasse"];
  const DANACH = ["tore", "pflaster", "tafel", "salon", "keller", "estrich", "fahrt", "neon", "turm", "uhrwerk", "wolken", "traum"];
  const BILDER = new Map();   // Datei → { img, fertig }
  const datei = (n, klein = view.klein) => (klein ? `${n}-k` : n);
  function ladeBild(name) {
    let b = BILDER.get(name); if (b) return b.zusage; b = { img: new Image(), fertig: false }; BILDER.set(name, b);
    b.zusage = new Promise((gut) => {
      let versuch = 0; const los = () => { b.img.src = `${ORT}${name}.webp${STAND}`; };
      b.img.onload = async () => { try { await b.img.decode?.(); } catch { /* trotzdem */ } b.fertig = true; gut(true); };
      b.img.onerror = () => { versuch += 1; if (versuch < 4) window.setTimeout(los, 400 * versuch * versuch); else gut(false); };
      b.img.decoding = "async"; los();
    }); return b.zusage;
  }
  function textur(img, wieder, reihum) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wieder ? (reihum ? gl.REPEAT : gl.MIRRORED_REPEAT) : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wieder ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4); gl.generateMipmap(gl.TEXTURE_2D); texJetzt = null; return t;
  }
  // Höchstens ein Bild je Durchgang hinauf auf die Grafikkarte, sonst ruckelt es.
  function hinauf(alle) { for (const [n, b] of BILDER) if (b.fertig && !G.bilder.has(n)) { const roh = n.replace(/-k$/, ""); G.bilder.set(n, textur(b.img, roh in MASS, roh === "pflaster")); if (!alle) return; } }
  // Das gewünschte Blatt wählen; ist erst die andere Grösse da, tut es auch die.
  function bild(n) { const t = G.bilder.get(datei(n)) || G.bilder.get(datei(n, !view.klein)); if (!t) return false; if (t !== texJetzt) { hinaus(); texJetzt = t; } return true; }
  const hatBild = (n) => Boolean(G.bilder.get(datei(n)) || G.bilder.get(datei(n, !view.klein)));

  // ---------------------------------------------------------------------------
  // Malen: Alles sind Ecken mit Ort, Bildstelle, Farbe und Art
  // ---------------------------------------------------------------------------
  // art: x Sorte (0 Bild, 1 Fläche, 2 Glühen, 3 Kreis, 4 nur der Umriss des Bilds, 5 Grossvater mit
  //      Mondkante), y wie viel es nur Licht dazugibt, z Unschärfe, w Dunst
  const V_MAL = `#version 300 es
precision highp float; layout(location=0) in vec2 aOrt; layout(location=1) in vec2 aUv; layout(location=2) in vec4 aFarbe; layout(location=3) in vec4 aArt;
uniform vec2 uMass; out vec2 uv; out vec4 farbe; out vec4 art;
void main() { uv = aUv; farbe = aFarbe; art = aArt; gl_Position = vec4(aOrt.x / uMass.x * 2. - 1., 1. - aOrt.y / uMass.y * 2., 0., 1.); }`;
  const F_MAL = `#version 300 es
precision highp float; in vec2 uv; in vec4 farbe; in vec4 art; out vec4 o; uniform sampler2D uBild; uniform vec3 uDunst; uniform vec4 uKante; uniform vec3 uKanteF, uWarm;
void main() {
  vec4 c;
  if (art.x < .5) { c = texture(uBild, uv, art.z); c.rgb = mix(c.rgb * farbe.rgb, uDunst * c.a, art.w); c *= farbe.a; }
  else if (art.x < 1.5) c = vec4(mix(farbe.rgb, uDunst, art.w), 1.) * farbe.a;
  else if (art.x < 2.5) { float g = max(0., 1. - length(uv)); g *= g; c = vec4(farbe.rgb, 1.) * farbe.a * g; }
  else if (art.x < 3.5) { float l = length(uv), w = fwidth(l); c = vec4(mix(farbe.rgb, uDunst, art.w), 1.) * farbe.a * smoothstep(1., 1. - w * 1.5, l); }
  else if (art.x < 4.5) { float a = (texture(uBild, uv).a + texture(uBild, uv + uKante.xy * 1.5).a + texture(uBild, uv - uKante.xy * 1.5).a) / 3.; c = vec4(farbe.rgb, 1.) * farbe.a * a; }
  else { c = texture(uBild, uv); float k = c.a * (1. - texture(uBild, uv + uKante.xy).a), u = c.a * (1. - texture(uBild, uv + uKante.zw).a); c.rgb = c.rgb * farbe.rgb + uKanteF * k + uWarm * u; c *= farbe.a; }
  c.a *= 1. - art.y; o = c;
}`;

  function schatten(art, text) { const s = gl.createShader(art); gl.shaderSource(s, text); gl.compileShader(s); return s; }
  function programm(v, f) {
    const p = gl.createProgram(), a = schatten(gl.VERTEX_SHADER, v), b = schatten(gl.FRAGMENT_SHADER, f); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`Shader: ${gl.getShaderInfoLog(a) || gl.getShaderInfoLog(b) || gl.getProgramInfoLog(p)}`);
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i += 1) { const x = gl.getActiveUniform(p, i); u[x.name] = gl.getUniformLocation(p, x.name); } gl.deleteShader(a); gl.deleteShader(b); return { p, u };
  }
  const FL = 12, ECKEN = 12000, F = new Float32Array(ECKEN * FL);
  let nE = 0, texJetzt = null, gebunden = null;
  const masse = [1, 1], DUNST = [0.16, 0.27, 0.42], KANTE = [0, 0, 0, 0], KANTE_F = [0.3, 0.42, 0.55], WARM = [0.1, 0.06, 0.02];
  function grafikBauen() {
    G = { mal: programm(V_MAL, F_MAL), bilder: new Map(), puppe: null };
    G.vao = gl.createVertexArray(); gl.bindVertexArray(G.vao); G.puffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, G.puffer); gl.bufferData(gl.ARRAY_BUFFER, F.byteLength, gl.DYNAMIC_DRAW);
    const teile = [[2, 0], [2, 2], [4, 4], [4, 8]]; teile.forEach(([n, ab], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, FL * 4, ab * 4); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST); texJetzt = null; gebunden = null;
    // Ein weisser Punkt, damit immer etwas gebunden ist
    G.leer = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, G.leer); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])); hinauf(true);
  }
  function hinaus() {
    if (!nE) return; const M = G.mal; gl.useProgram(M.p); gl.uniform2f(M.u.uMass, masse[0], masse[1]); gl.uniform3fv(M.u.uDunst, DUNST); gl.uniform1i(M.u.uBild, 0); gl.uniform4fv(M.u.uKante, KANTE); gl.uniform3fv(M.u.uKanteF, KANTE_F); gl.uniform3fv(M.u.uWarm, WARM);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texJetzt || G.leer);
    gl.bindVertexArray(G.vao); gl.bindBuffer(gl.ARRAY_BUFFER, G.puffer); gl.bufferData(gl.ARRAY_BUFFER, F.byteLength, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, F, 0, nE * FL); gl.drawArrays(gl.TRIANGLES, 0, nE); nE = 0;
  }
  // Die Ebene, in der gerade gemalt wird: Schritte → Bildpunkte
  const T = { x: 0, y: 0, u: 80 };
  function ebene(zug, dy = 0) { T.u = view.U; T.x = view.anker - cam.x * zug * view.U + ruckX(); T.y = view.boden + cam.y * zug * view.U + dy * view.U + ruckY(); }
  function schirm() { T.x = 0; T.y = 0; T.u = 1; }
  const ruckX = () => (cam.ruck > 0 && !ruhig() ? sin(state.zeit * 77) * cam.ruck * cam.ruck * 7 : 0), ruckY = () => (cam.ruck > 0 && !ruhig() ? cos(state.zeit * 91) * cam.ruck * cam.ruck * 7 : 0);
  // Der sichtbare Ausschnitt in der gewählten Ebene
  const links = () => -T.x / T.u, rechts = () => (view.cssW - T.x) / T.u, unten = () => (T.y - view.cssH) / T.u, oben = () => T.y / T.u;
  const EINS = [1, 1, 1];
  function ecke(x, y, u, v, f, al, art, add, rand, dunst) { if (nE >= ECKEN) hinaus(); const i = nE * FL; nE += 1; F[i] = T.x + x * T.u; F[i + 1] = T.y - y * T.u; F[i + 2] = u; F[i + 3] = v; F[i + 4] = f[0]; F[i + 5] = f[1]; F[i + 6] = f[2]; F[i + 7] = al; F[i + 8] = art; F[i + 9] = add; F[i + 10] = rand; F[i + 11] = dunst; }
  function viereck(ax, ay, bx, by, cx, cy, dx, dy, f, al = 1, dunst = 0) { ecke(ax, ay, 0, 0, f, al, 1, 0, 0, dunst); ecke(bx, by, 0, 0, f, al, 1, 0, 0, dunst); ecke(cx, cy, 0, 0, f, al, 1, 0, 0, dunst); ecke(ax, ay, 0, 0, f, al, 1, 0, 0, dunst); ecke(cx, cy, 0, 0, f, al, 1, 0, 0, dunst); ecke(dx, dy, 0, 0, f, al, 1, 0, 0, dunst); }
  const kasten = (x0, y0, x1, y1, f, al, dunst) => viereck(x0, y0, x1, y0, x1, y1, x0, y1, f, al, dunst);
  // Ein Verlauf: Deckkraft je Ecke (links oben, rechts oben, rechts unten, links unten)
  function verlauf(x0, y0, x1, y1, f, lo, ro, ru, lu, add = 0) { ecke(x0, y0, 0, 0, f, lo, 1, add, 0, 0); ecke(x1, y0, 0, 0, f, ro, 1, add, 0, 0); ecke(x1, y1, 0, 0, f, ru, 1, add, 0, 0); ecke(x0, y0, 0, 0, f, lo, 1, add, 0, 0); ecke(x1, y1, 0, 0, f, ru, 1, add, 0, 0); ecke(x0, y1, 0, 0, f, lu, 1, add, 0, 0); }
  function kreis(x, y, rx, ry, f, al = 1, art = 3, add = 0, dunst = 0) { ecke(x - rx, y - ry, -1, -1, f, al, art, add, 0, dunst); ecke(x + rx, y - ry, 1, -1, f, al, art, add, 0, dunst); ecke(x + rx, y + ry, 1, 1, f, al, art, add, 0, dunst); ecke(x - rx, y - ry, -1, -1, f, al, art, add, 0, dunst); ecke(x + rx, y + ry, 1, 1, f, al, art, add, 0, dunst); ecke(x - rx, y + ry, -1, 1, f, al, art, add, 0, dunst); }
  const glanz = (x, y, r, f, al = 1, ry = r) => kreis(x, y, r, ry, f, al, 2, 1);
  const fleckSchatten = (x, y, r, al = 0.4, ry = r * 0.25) => kreis(x, y, r, ry, [0.01, 0.02, 0.05], al, 2, 0);
  function strich(ax, ay, bx, by, d, f, al = 1, dunst = 0) { const x = bx - ax, y = by - ay, l = Math.hypot(x, y) || 1e-6, nx = -y / l * d / 2, ny = x / l * d / 2; viereck(ax - nx, ay - ny, bx - nx, by - ny, bx + nx, by + ny, ax + nx, ay + ny, f, al, dunst); }
  // Vier Ecken eines Teils (r, s: 0…1 im Teil) auf vier Orte
  function fleck(n, r0, s0, r1, s1, ax, ay, bx, by, cx, cy, dx, dy, f = EINS, al = 1, dunst = 0, art = 0, tief = dunst, add = 0, matt = 0) {
    const t = TEILE[n]; if (!bild(t[0])) return false; const u0 = lerp(t[1], t[3], r0), u1 = lerp(t[1], t[3], r1), v0 = lerp(t[2], t[4], s0), v1 = lerp(t[2], t[4], s1);
    ecke(ax, ay, u0, v0, f, al, art, add, matt, dunst); ecke(bx, by, u1, v0, f, al, art, add, matt, dunst); ecke(cx, cy, u1, v1, f, al, art, add, matt, tief); ecke(ax, ay, u0, v0, f, al, art, add, matt, dunst); ecke(cx, cy, u1, v1, f, al, art, add, matt, tief); ecke(dx, dy, u0, v1, f, al, art, add, matt, tief); return true;
  }
  // Ein Stück aus dem Rohbild (Punkte dort) auf ein gerades Feld
  function stueck(n, X0, Y0, X1, Y1, x0, y0, x1, y1, f, al, dunst, tief) { const t = TEILE[n]; return fleck(n, (X0 - t[7]) / t[5], (Y0 - t[8]) / t[6], (X1 - t[7]) / t[5], (Y1 - t[8]) / t[6], x0, y0, x1, y0, x1, y1, x0, y1, f, al, dunst, 0, tief); }
  // Ein ganzes Teil: Ort des Ankers (ax, ay im Teil), Breite in Schritten, gedreht, gestreckt, gespiegelt
  const OHNE = {};
  function teil(n, x, y, b, o = OHNE) {
    const t = TEILE[n], bb = b * (o.sx ?? 1), h = b * t[6] / t[5] * (o.sy ?? 1), ax = o.ax ?? 0.5, ay = o.ay ?? 1, w = o.w || 0, c = cos(w), s = sin(w), x0 = -ax * bb, x1 = (1 - ax) * bb, y0 = ay * h, y1 = (ay - 1) * h, l = o.flip ? 1 : 0, r = o.flip ? 0 : 1;
    return fleck(n, l, 0, r, 1, x + x0 * c - y0 * s, y + x0 * s + y0 * c, x + x1 * c - y0 * s, y + x1 * s + y0 * c, x + x1 * c - y1 * s, y + x1 * s + y1 * c, x + x0 * c - y1 * s, y + x0 * s + y1 * c, o.f, o.al, o.dunst, o.art || 0, undefined, 0, o.matt || 0);
  }
  // Ein Hintergrund über die ganze Breite: x0 ist sein Anfang, yo und yu seine Kanten,
  // auf die Deckkraft an der Oberkante (für ein weiches Auslaufen)
  function grund(n, x0, yo, yu, f = EINS, dunst = 0, matt = 0, al = 1, v0 = 0, v1 = 1, breit = 0, auf = al) {
    if (!bild(n)) return false; const W = breit || (yo - yu) / (v1 - v0) * MASS[n], a = links(), b = rechts(), u0 = (a - x0) / W, u1 = (b - x0) / W;
    ecke(a, yo, u0, v0, f, auf, 0, 0, matt, dunst); ecke(b, yo, u1, v0, f, auf, 0, 0, matt, dunst); ecke(b, yu, u1, v1, f, al, 0, 0, matt, dunst); ecke(a, yo, u0, v0, f, auf, 0, 0, matt, dunst); ecke(b, yu, u1, v1, f, al, 0, 0, matt, dunst); ecke(a, yu, u0, v1, f, al, 0, 0, matt, dunst); return true;
  }
  const nebel = (y0, y1, f, a0, a1) => verlauf(links(), y0, rechts(), y1, f, a0, a0, a1, a1);
  // Ein Seil: dunkel, mit hellen Schlägen
  function seil(ax, ay, bx, by, d = 0.05, f = [0.42, 0.32, 0.2]) {
    const l = Math.hypot(bx - ax, by - ay); strich(ax, ay, bx, by, d * 1.35, [0.1, 0.08, 0.07]); strich(ax, ay, bx, by, d, f); if (l < 0.05) return; const n = min(140, Math.round(l / (d * 1.7))), ex = (bx - ax) / l, ey = (by - ay) / l, h = [f[0] * 1.55, f[1] * 1.55, f[2] * 1.5];
    for (let i = 0; i < n; i += 1) { const t = (i + 0.5) / n, x = lerp(ax, bx, t), y = lerp(ay, by, t); strich(x - ey * d * 0.4 - ex * d * 0.35, y + ex * d * 0.4 - ey * d * 0.35, x + ey * d * 0.4 + ex * d * 0.35, y - ex * d * 0.4 + ey * d * 0.35, d * 0.34, h, 0.8); }
  }
  // Eine weiche Linie durch viele Punkte [x, y]; die Stösse sind auf Gehrung geschnitten.
  function kurve(P, d, f, al = 1) {
    let ox = 0, oy = 0; for (let i = 0; i < P.length; i += 1) { const a = P[max(0, i - 1)], b = P[min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * d / 2, ny = (b[0] - a[0]) / l * d / 2; if (i) { const p = P[i - 1], q = P[i]; viereck(p[0] - ox, p[1] - oy, q[0] - nx, q[1] - ny, q[0] + nx, q[1] + ny, p[0] + ox, p[1] + oy, f, al); } ox = nx; oy = ny; }
  }
  function kette(ax, ay, bx, by, d = 0.05, tief = [0.24, 0.26, 0.3], hell = [0.4, 0.42, 0.47]) { const l = Math.hypot(bx - ax, by - ay), n = min(90, max(1, Math.round(l / (d * 1.8)))); for (let i = 0; i < n; i += 1) { const t = (i + 0.5) / n, x = lerp(ax, bx, t), y = lerp(ay, by, t); if (i % 2) strich(x - (bx - ax) / l * d, y - (by - ay) / l * d, x + (bx - ax) / l * d, y + (by - ay) / l * d, d * 0.42, tief); else { kreis(x, y, d * 0.72, d * 0.95, [0.12, 0.13, 0.16]); kreis(x, y, d * 0.5, d * 0.72, hell); } } }

  // ---------------------------------------------------------------------------
  // Der Boden unter seinen Füssen
  // ---------------------------------------------------------------------------
  const nahe = { dinge: [], boden: [] }, VORHER = { von: -5, bis: 0, h: 0, bild: 3, ort: "dach" };
  function sammeln(S, von, bis) {
    nahe.dinge = S.dinge; nahe.boden.length = 0; if (von < 0) nahe.boden.push(VORHER);
    for (let o = max(0, kern.ortBei(max(0, von))); kern.vonO(o) < bis; o += 1) { const O = kern.ort(S.W, o); for (const b of O.boden) if (b.bis > von && b.von < bis) { b.ort = O.art; nahe.boden.push(b); } }
  }
  // Wie hoch der Boden an der Stelle x liegt (über einer Lücke: die Linie von Dach zu Dach)
  function hoehe(x) { const B = nahe.boden; let v = null; for (const b of B) { if (x < b.von) { if (!v) return b.h; const t = (x - v.bis) / (b.von - v.bis); return lerp(v.h, b.h, t); } if (x <= b.bis) return b.h; v = b; } return v ? v.h : 0; }
  // Geglättet von Schritt zu Schritt, für den Körper; und noch ruhiger, für den Blick
  const gehHoehe = (x) => { const n = Math.floor(x); return lerp(hoehe(n), hoehe(n + 1), weich(x - n)); };
  const blickHoehe = (x) => { let s = 0; for (let i = 0; i < 8; i += 1) s += gehHoehe(x - 1.5 + i * 0.55); return s / 8; };
  const auf = kern.offen;
  // Ein Boden rastet erst ganz am Schluss ein: Solange er nicht trägt, sieht man die Lücke.
  const rastet = (p) => p * p * (1.6 - 0.6 * p);
  // Wie weit es schon seit dem Aufgehen offen steht (für das Nachfedern)
  const seitOffen = (d, x) => { const a = ARTEN[d.art], u = x - d.auf; return d.auf < -9 || u < a.anlauf || u > a.zurueck ? -1 : u - a.anlauf; };
  // Der Kern steht am Ende still, das Ding aber geht weiter zu: Man sieht, woran es lag. Nach
  // einem zu späten Tippen bleibt das Hindernis dort, wo er hineingelaufen ist, und ein Boden
  // stockt – und kommt erst an, wenn er schon fällt. (Was ihn auffängt, sackt unter ihm weg.)
  const amEnde = (d) => (state.endet && lauf()?.an === d ? state.zeit - state.endet : -1);
  const zuSpaet = (d) => amEnde(d) >= 0 && kern.stand(d, lauf().x) === ST.GEHT;
  function offenheit(d) {
    const te = amEnde(d), p = auf(d, cam.x); if (te >= 0 && zuSpaet(d)) { if (state.grund === "stoss") return p; if (!FAENGT[d.art]) return lerp(lerp(p, min(p, HAELT[d.art] ?? 0.6), weich(te / 0.3)), 1, clamp((te - NACH) / KOMMT, 0, 1)); }
    return te < 0 ? p : max(0, p - te / (state.grund === "boden" ? clamp(1.4 * ARTEN[d.art].zu / kern.tempo(cam.x), 0.3, 0.45) : 0.2));
  }
  // Er tritt darauf, bevor es sitzt: Was an einem Seil hängt, schwenkt weg, die Wolke gibt nach.
  // Und so weit offen wartet es, bis er fällt: Die Store rollt ganz ein, sonst stünde er im Bild darauf.
  const SCHWENKT = { kran: 1.25, sichel: 1.25 }, HAELT = { store: 0.03, kran: 0.82, sichel: 0.82 };
  const weicht = (d) => { const te = amEnde(d); return te >= 0 && state.grund === "boden" && zuSpaet(d) ? weich(te / 0.34) * (1 - weich((te - NACH) / KOMMT)) : 0; };
  // Kurz bevor es von selbst zugeht, beginnt es zu zittern.
  const bald = (d) => { const v = ARTEN[d.art].zurueck - (cam.x - d.auf); return d.auf > -9 && v > 0 && v < 0.45 ? 1 - v / 0.45 : 0; };
  const feder = (d, x, k = 0.07) => { const u = seitOffen(d, x); return u < 0 ? 0 : k * sin(u * 16) * Math.exp(-u * 5); };

  // ---------------------------------------------------------------------------
  // Blick
  // ---------------------------------------------------------------------------
  function buildPlatz() {
    const platz = shell.el("div", "slw-platz"); feld = shell.el("div", "slw-feld");
    if (!canvas) {
      canvas = document.createElement("canvas"); canvas.className = "slw-canvas"; canvas.setAttribute("aria-hidden", "true");
      gl = canvas.getContext("webgl2", { antialias: true, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
      canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); glWeg = true; G = null; if (state.phase === "spiel" && !state.endet) { clearStep(); stepTimer = window.setTimeout(() => { if (glWeg && state.phase === "spiel") finish(); }, 6000); } });
      canvas.addEventListener("webglcontextrestored", () => { glWeg = false; if (state.phase === "spiel" && !state.endet) clearStep(); grafikBauen(); view.dpr = 0; messen(); });
    }
    feld.append(canvas); platz.append(feld); return platz;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = max(200, feld.clientWidth), cssH = max(200, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2.5) * view.stufe; if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    // Überall gleich viele Schritte voraus; hochkant bleibt mehr Himmel und mehr Abgrund.
    const quer = cssW >= cssH, anker = cssW * (quer ? 0.2 : 0.135), U = (cssW - anker) / K.SIEHT, klein = U * shellApi.bildpunkte(cssW, cssH, 2.5) < 185;
    Object.assign(view, { cssW, cssH, dpr, quer, U, anker, boden: quer ? cssH * 0.7 : clamp(225 + U * 2.4, cssH * 0.54, cssH * 0.62) });
    const pw = Math.round(cssW * dpr), ph = Math.round(cssH * dpr); if (canvas.width !== pw) canvas.width = pw; if (canvas.height !== ph) canvas.height = ph;
    if (klein !== view.klein) { view.klein = klein; if (bereit) ladeRest(); }
  }
  // Wird es zäh, wird es gröber statt langsamer.
  const guete = { n: 0, summe: 0 };
  function gueteTakt(roh) {
    if (state.phase === "ende" || roh > 0.25 || document.hidden) return; guete.n += 1; guete.summe += roh; if (guete.n < 45) return;
    const m = guete.summe / guete.n; guete.n = guete.summe = 0; if (m > 0.0215 && view.stufe > 0.5) { view.stufe = max(0.5, view.stufe * (m > 0.032 ? 0.72 : 0.85)); guete.n = -20; }
  }

  // ---------------------------------------------------------------------------
  // Die Orte und ihr Licht
  // ---------------------------------------------------------------------------
  // dunst: worin die Ferne versinkt; f: Farbe des Lichts auf Grossvater; kante: das Licht
  // von rechts oben an seinem Rand; warm: das von unten; rand: das Dunkel am Bildrand
  const LICHT = {
    dach: { dunst: [0.16, 0.27, 0.42], f: [0.95, 0.98, 1.05], kante: [0.34, 0.46, 0.58], warm: [0.12, 0.07, 0.02], rand: [0.01, 0.02, 0.05, 0.62] },
    tafel: { dunst: [0.2, 0.11, 0.06], f: [1.05, 0.96, 0.84], kante: [0.5, 0.33, 0.13], warm: [0.2, 0.11, 0.04], rand: [0.01, 0.02, 0.05, 0.62] },
    tram: { dunst: [0.13, 0.14, 0.31], f: [0.96, 0.95, 1.04], kante: [0.34, 0.38, 0.62], warm: [0.3, 0.1, 0.24], rand: [0.01, 0.02, 0.05, 0.62] },
    turm: { dunst: [0.1, 0.14, 0.21], f: [0.92, 0.96, 1.04], kante: [0.42, 0.52, 0.62], warm: [0.1, 0.07, 0.02], rand: [0.01, 0.02, 0.05, 0.62] },
    traum: { dunst: [0.8, 0.68, 0.82], f: [1.03, 1, 1.02], kante: [0.3, 0.22, 0.12], warm: [0.14, 0.08, 0.14], rand: [0.45, 0.32, 0.55, 0.35] },
  };
  const GRUND = -5.4;   // so tief liegt das Pflaster
  function dunstVon(art) { const d = LICHT[art].dunst; if (d[0] !== DUNST[0] || d[1] !== DUNST[1]) { hinaus(); DUNST[0] = d[0]; DUNST[1] = d[1]; DUNST[2] = d[2]; } }
  // Ein fester Zufall je Stelle, damit am selben Ort immer dasselbe steht
  const streu = (i, k = 0) => { const s = sin(i * 127.1 + k * 311.7 + 3.3) * 43758.5453; return s - Math.floor(s); };

  // Der Himmel ist über Dächern, Haus und Tram derselbe, damit er an keiner Grenze springt.
  function himmel() {
    schirm(); const w = view.cssW, h = min(view.cssH, view.boden + view.U * 2.4), W = max(w * 1.05, h * 1.6 * MASS.himmel / 1.778), H = W / MASS.himmel; if (!bild("himmel")) { verlauf(0, 0, w, -h, [0.05, 0.12, 0.28], 1, 1, 1, 1); return; }
    const u = cam.x * 0.0011 + 0.08, v = max(0, 1 - h / H), al = 1; const q = (x, y) => ecke(x, -y, u + x / W, v + y / H, EINS, al, 0, 0, 0, 0);
    q(0, 0); q(w, 0); q(w, h); q(0, 0); q(w, h); q(0, h);
    for (let i = 0; i < 12; i += 1) { const s = 0.5 + 0.5 * sin(state.zeit * (0.8 + streu(i, 2) * 2) + i * 2.1); glanz(((streu(i) * 1.3 * w - cam.x * 0.4) % w + w) % w, -streu(i, 1) * h * 0.5, 2.2 + 2.4 * s, [0.75, 0.85, 1], 0.25 + 0.6 * s * s); }
  }
  function mond() {
    schirm(); const q = view.quer, r = q ? view.cssH * 0.165 : view.cssW * 0.205, x = view.cssW * (q ? 0.6 : 0.67) - cam.x * 0.12, y = -view.cssH * (q ? 0.29 : 0.23) + cam.sink * view.U * 0.32;
    glanz(x, y, r * 4.4, [0.3, 0.5, 0.72], 0.42); glanz(x, y, r * 2.1, [0.55, 0.72, 0.85], 0.6);
    // Ab und zu zwinkert er.
    const t = (state.zeit + 9) % 41, z = weich((t - 30) / 0.5) * weich((33.4 - t) / 0.5); teil("mond", x, y, r * 2, { ay: 0.5 }); if (z > 0) teil("mondZwinkert", x, y, r * 2, { ay: 0.5, al: z * 0.85 });
  }

  // Häuser: je Haus der First, ein Geschoss, das sich nach unten wiederholt, und wo man es
  // zwischen den Fenstern durchschneiden darf (für zwei bis fünf Schritte Breite)
  const PXS = 452;
  const HAUS = [
    { n: "haus1", first: 404, g0: 935, g1: 1322, s: { 2: [[161, 984], [434, 1360], [1360, 2306], [1488, 2306]], 3: [[161, 1488], [434, 1750], [984, 2306], [1360, 2634]], 4: [[434, 2306], [984, 2634]], 5: [[434, 2634], [161, 2306]] } },
    { n: "haus2", first: 450, g0: 917, g1: 1338, s: { 2: [[678, 1681], [1365, 2227], [165, 981], [1681, 2557]], 3: [[678, 2022], [981, 2227], [165, 1365]], 4: [[495, 2227], [165, 2022], [678, 2557]], 5: [[165, 2557], [0, 2227]] } },
    { n: "haus3", first: 291, g0: 770, g1: 1190, s: { 2: [[418, 1490], [1490, 2273], [1915, 2600]], 3: [[104, 1490], [806, 2273]], 4: [[104, 1915], [806, 2616]], 5: [[104, 2273], [418, 2616]] } },
  ];
  // Schmale Häuser für einen einzigen Schritt: x0, x1, First, wiederholtes Stück
  const TURM = [{ n: "turm1", x0: 136, x1: 560, first: 447, a: 520, b: 1500 }, { n: "turm2", x0: 792, x1: 1250, first: 448, a: 1020, b: 1500 }, { n: "turm3", x0: 1470, x1: 1930, first: 448, a: 1130, b: 1500 }, { n: "turm4", x0: 2146, x1: 2606, first: 450, a: 880, b: 1500 }];
  function kanten(x0, x1, h, tief, k) {
    verlauf(x0, h - 0.04, x0 + 0.2, tief, [0.01, 0.02, 0.06], 0.42 * k, 0, 0, 0.55 * k); verlauf(x1 - 0.16, h - 0.04, x1, tief, [0.01, 0.02, 0.06], 0, 0.25 * k, 0.45 * k, 0); verlauf(x1 - 0.022, h - 0.03, x1, tief, [0.6, 0.78, 0.95], 0.5 * k, 0.5 * k, 0, 0);
  }
  // Ein Haus vom First bis hinunter ins Dunkel. Ein offenes Fenster ist ein Stück derselben
  // Fassade: Es liegt genau auf seinem Platz im Rohbild und hat Licht und Dunst der Wand;
  // darüber kommt nur, was drinnen hell ist (licht: Farbe, Dunst).
  function hausbild(H, X0, X1, x0, x1, h, tief, px, f = 1, dunst = 0, offen = 0, licht = null) {
    const t = TEILE[H.n], oben0 = h + (H.first - t[8]) / px, y1 = h - (H.g1 - H.first) / px, D = (y) => clamp(dunst + max(0, h - y - 1.1) * 0.085, 0, 0.8), L = (y) => { const k = f * clamp(1 - max(0, h - y - 1.6) * 0.1, 0.45, 1); return [k, k, k]; };
    if (!stueck(H.n, X0, t[8], X1, H.g1, x0, oben0, x1, y1, L(h), 1, D(h), D(y1))) return false;
    if (offen) for (const [n, c, d] of [[`w${offen}`, L(h), 0], [`l${offen}`, licht.f, licht.dunst]]) {
      const e = TEILE[n], a = (e[8] - t[8]) / (H.g1 - t[8]), b = (e[8] + e[6] - t[8]) / (H.g1 - t[8]), m = (X) => lerp(x0, x1, (X - X0) / (X1 - X0));
      stueck(n, e[7], e[8], e[7] + e[5], e[8] + e[6], m(e[7]), lerp(oben0, y1, a), m(e[7] + e[5]), lerp(oben0, y1, b), c, 1, d || lerp(D(h), D(y1), a), d || lerp(D(h), D(y1), b));
    }
    let y = y1; const g = (H.g1 - H.g0) / px; while (y > tief) { const z = max(tief, y - g); stueck(H.n, X0, H.g0, X1, H.g0 + (y - z) * px, x0, y, x1, z, L((y + z) / 2), 1, D(y), D(z)); y = z; } return true;
  }
  function turmbild(H, x0, x1, h, tief, f = 1, dunst = 0) {
    const t = TEILE[H.n], px = (H.x1 - H.x0) / (x1 - x0) * 0.94, r = (t[5] - (H.x1 - H.x0)) / 2 / px, D = (y) => clamp(dunst + max(0, h - y - 1.1) * 0.085, 0, 0.8), L = (y) => { const k = f * clamp(1 - max(0, h - y - 1.6) * 0.1, 0.45, 1); return [k, k, k]; }; let y = h - (H.b - H.first) / px;
    if (!stueck(H.n, t[7], t[8], t[7] + t[5], H.b, x0 - r, h + (H.first - t[8]) / px, x1 + r, y, L(h), 1, D(h), D(y))) return false;
    const g = (H.b - H.a) / px; let um = true; while (y > tief) { const z = max(tief, y - g), a = um ? H.b : H.a, b = um ? H.b - (y - z) * px : H.a + (y - z) * px; stueck(H.n, t[7], a, t[7] + t[5], b, x0 - r, y, x1 + r, z, L((y + z) / 2), 1, D(y), D(z)); y = z; um = !um; } return true;
  }
  const schnitt = (b, n) => { const L = []; for (const H of HAUS) for (const s of H.s[n]) L.push([H, s]); return L[(b.bild + Math.floor(b.von + 9) * 5) % L.length]; };
  function dachhaus(b) {
    const n = clamp(Math.floor(b.bis - b.von + 0.3), 1, 5), x0 = b.von - 0.03, x1 = b.bis + 0.03, tief = min(GRUND, unten()) < GRUND ? GRUND : max(GRUND, unten() - 0.1);
    let gut; if (n === 1) gut = turmbild(TURM[(b.bild >> 3) % 4], x0, x1, b.h, tief); else { const [H, s] = schnitt(b, n); gut = hausbild(H, s[0], s[1], x0, x1, b.h, tief, PXS); }
    if (!gut) { kasten(x0, b.h - 0.9, x1, b.h, [0.45, 0.24, 0.2]); kasten(x0, tief, x1, b.h - 0.9, [0.3, 0.28, 0.32]); }
    if (n > 1) kanten(x0, x1, b.h, tief, 1);
    if (tief <= GRUND) { verlauf(x0, GRUND + 0.9, x1, GRUND, [0.02, 0.03, 0.07], 0, 0, 0.75, 0.75); fleckSchatten((x0 + x1) / 2, GRUND, (x1 - x0) * 0.72, 0.8, 0.22); }
  }

  // --- Hinter den Dächern: Leute in den Fenstern, Leute auf den Dächern ---------
  // Alles, was hier steht, liegt im Dunst und wandert langsamer – es ist nie im Weg.
  const LEUTE = ["dieb", "dame", "feger", "oma", "mann"];
  // Links und rechts steht die Brandmauer ein wenig über das Dach hinaus, mit einer Deckplatte.
  function brandmauer(x, b, h, tief, f, dunst) {
    const D = (y) => clamp(dunst + max(0, h - y - 1.1) * 0.085, 0, 0.8), q = [0.8 * f, 0.84 * f, 0.96 * f]; let y = h + 0.1, um = false; while (y > tief) { const z = max(tief, y - 1.15); um = !um; if (!stueck("turm2", 830, um ? 1020 : 1495, 940, um ? 1495 : 1020, x - b, y, x + b, z, q, 1, D(y), D(z))) return; y = z; }
    kasten(x - b - 0.04, h + 0.09, x + b + 0.04, h + 0.17, [0.4 * f, 0.45 * f, 0.57 * f], 1, dunst); verlauf(x - b, h + 0.09, x + b, h - 0.12, [0.01, 0.02, 0.06], 0.5, 0.5, 0, 0);
  }
  // Wo ein Fenster offen steht: Haus, Ausschnitt der Fassade und die Mitte des Fensters im Rohbild
  const OFFEN = [[1, 678, 2022, 1180, 1140], [2, 806, 2273, 1687, 980], [0, 984, 2306, 1658, 1077], [2, 104, 1490, 1001, 940]];
  // Reihenfolge: An manchen Häusern kommt er nie draussen vorbei (er ist bei Tisch, auf dem Tram,
  // im Turm). In der ersten Runde sieht man das erste, zweite, fünfte und achte: Paar, Cellist,
  // Badewanne, Schach. NEBEN: das Haus dazwischen, nie dasselbe wie links oder rechts davon.
  const REIHUM = [0, 1, 2, 1, 2, 3, 0, 3], NEBEN = [0, 1, 1, 1, 1, 0, 0, 0];
  function hinterhaeuser() {
    // Das erste Haus steht so, dass man beim Start den ganzen Mond sieht.
    ebene(0.55); const a = links() - 5, b = rechts() + 5, dt = 8.2;
    for (let i = max(0, Math.floor(a / dt)); i * dt < b; i += 1) {
      const X = i ? i * dt + 3.1 + streu(i) * 1.6 : 6.3, nah = X - (cam.x * 0.55 + 0.2);   // so viele Schritte rechts von ihm
      if (i % 2 === 0) {
        const k = REIHUM[(i / 2) % 8], [hn, s0, s1, fx, fy] = OFFEN[k], h = 3.3, x = X - 1.45 + 2.9 * (fx - s0) / (s1 - s0), y = h - (fy - HAUS[hn].first) / (PXS * 1.05);
        // Dem Liebespaar geht das Licht aus, sobald er vorbei ist.
        const an = k === 0 ? 0.34 + 0.66 * weich(nah * 1.6 + 1.4) : 1;
        if (!hausbild(HAUS[hn], s0, s1, X - 1.45, X + 1.45, h, -2.4, PXS * 1.05, 0.62, 0.48, k + 1, { f: [0.8 * an, 0.76 * an, 0.72 * an + 0.04], dunst: 0.24 })) return; for (const q of [-1.45, 1.45]) brandmauer(X + q, 0.12, h, -2.4, 0.62, 0.42);
        glanz(x, y, 0.62, [1, 0.62, 0.25], 0.16 * an);
        if (k === 2) for (let j = 0; j < 6; j += 1) { const u = (state.zeit * (0.16 + streu(j, 4) * 0.1) + streu(j, 5)) % 1, r = 0.016 + 0.018 * streu(j, 7); kreis(x - 0.16 + streu(j, 6) * 0.32 + 0.05 * sin(u * 9 + j), y + u * 1.3, r, r, [0.8, 0.9, 1], 0.45 * min(1, u * 8) * (1 - u)); }
        if (i % 4 === 2) { const s2 = Math.floor(state.zeit / 2.3 + i) % 2; teil("eule", X + 0.95, h - 0.03, 0.4, { f: [0.7, 0.75, 0.9], dunst: 0.2, flip: s2 === 1, sx: 1 - 0.7 * max(0, 1 - ((state.zeit / 2.3 + i) % 1) * 7) }); }
      } else {
        const H = HAUS[NEBEN[(i >> 1) % 8]], s = H.s[4][(i >> 1) % H.s[4].length], h = 1.5, wer = LEUTE[(i >> 1) % 5], t = TEILE[wer], hoch = 1.5, br = hoch * t[5] / t[6], f = [0.68, 0.73, 0.88], D = 0.44; let x = X + 0.6, y = h - 0.02, w = 0, hinten = false;
        if (wer === "dame" || wer === "mann") { const u = clamp((7.5 - nah) / 9, 0, 1); x = X + 1.6 - 3 * u; y += 0.05 * abs(sin(state.zeit * 3.6)); w = 0.05 * sin(state.zeit * 3.6); } else if (wer === "dieb") { const g = weich((2.8 - nah) / 0.9) * weich((nah + 2.2) / 0.9); w = 0.24 * g; x -= 0.1 * g; } else if (wer === "oma") { const g = weich((3.4 - nah) / 0.8); w = 0.09 * g * sin(state.zeit * 11); y += 0.07 * g * abs(sin(state.zeit * 11)); } else { y -= 0.62; w = 0.05 * sin(state.zeit * 0.9); hinten = true; }
        if (!hinten) teil(wer, x, y, br, { f, dunst: D, w }); if (!hausbild(H, s[0], s[1], X - 1.9, X + 1.9, h, -2.6, PXS * 1.05, 0.58, 0.52)) return; for (const q of [-1.9, 1.9]) brandmauer(X + q, 0.12, h, -2.6, 0.58, 0.46); if (hinten) teil(wer, x, y, br, { f, dunst: D, w });
      }
    }
  }
  function gasse(zug = 0.8) {
    if (unten() > -2.2 && !cam.sink) { return; } ebene(zug); const yo = -2.05, yu = GRUND - 0.55, W = (yo - yu) * MASS.gasse; if (unten() > yo) return;
    if (!grund("gasse", 1.5, yo, yu, [0.86, 0.88, 0.98], 0.08)) { nebel(GRUND + 0.2, unten(), [0.07, 0.09, 0.14], 1, 1); return; }
    // Laternen
    const a = links(), b = rechts(); for (let i = Math.floor((a - 1.5) / W) - 1; 1.5 + i * W < b + 2; i += 1) for (const u of [0.058, 0.639, 0.92]) { const x = 1.5 + (i + (i % 2 ? 1 - u : u)) * W; if (x < a - 2 || x > b + 2) continue; glanz(x, yo + (yu - yo) * 0.24, 1.15, [1, 0.68, 0.3], 0.4); glanz(x, GRUND - 0.1, 1.3, [1, 0.62, 0.25], 0.22, 0.28); }
    // Das Nachttram fährt unten durch.
    if (hatBild("fahrt")) { const t = (state.zeit + 6) % 34, x = a + (b - a + 10) * (t / 9) - 4; if (t < 9) { glanz(x + 2.4, GRUND + 0.55, 1.5, [1, 0.85, 0.5], 0.5, 0.5); teil("tram", x, GRUND - 0.16, 5.2, { f: [0.9, 0.9, 0.95], dunst: 0.06 }); } }
  }
  // Das nasse Pflaster davor: nur wo man so tief hinuntersieht, also vor allem hochkant.
  function strasse(yo, h, f, dunst, lauf0, lichter) {
    ebene(1); T.x -= lauf0 * T.u; if (unten() > yo) return false; const W = h * MASS.pflaster, a = links(), b = rechts();
    if (!grund("pflaster", 0, yo, yo - 0.7, f, dunst, 0, 1, 0, 0.7 / h, W, 0)) { nebel(yo, yo - 0.7, [0.05, 0.07, 0.13], 0, 1); nebel(yo - 0.69, unten() - 0.1, [0.05, 0.07, 0.13], 1, 1); return false; }
    grund("pflaster", 0, yo - 0.7, min(yo - h, unten() - 0.1), f, dunst, 0, 1, 0.7 / h, max(h, yo - unten() + 0.1) / h, W);
    // Was oben leuchtet, spiegelt sich in den Pfützen.
    for (let i = Math.floor(a / 3.4) - 1; i * 3.4 < b + 2; i += 1) { const x = i * 3.4 + streu(i, 8) * 1.8, k = lichter[((i % lichter.length) + lichter.length) % lichter.length]; for (const [dy, r] of [[0.9, 0.5], [2.1, 0.75]]) glanz(x + 0.03 * sin(state.zeit * 1.7 + i + dy), yo - dy, r, k, 0.3 + 0.05 * sin(state.zeit * 2.3 + i * 2), r * 1.7); }
    return true;
  }
  // Wer nachts noch unterwegs ist. Alles weit unter dem Weg und nie dort, wo man hinschauen muss.
  function schuhe(x, y, rueck) {
    const S = 0.62, p = x / (2 * S); for (const g of rueck ? [0] : [0.5]) { const u = ((p + g) % 1 + 1) % 1, steht = u < 0.5, r = steht ? S * (0.5 - u * 2) : S * (weich((u - 0.5) * 2) - 0.5), hub = steht ? 0 : 0.09 * sin((u - 0.5) * TAU); teil("schuh", x + r + 0.02, y + hub, 0.35, { f: rueck ? [0.5, 0.52, 0.62] : [0.78, 0.78, 0.86], w: steht ? 0 : -0.25 * sin((u - 0.5) * TAU) }); }
  }
  function spaziergang(x, y) {
    const w = 0.03 * abs(sin(x / 1.24 * TAU)), hx = x + 1.62, tr = Math.floor(state.zeit * 7) % 2, hy = y + 0.05 * abs(sin(state.zeit * 11)), f = [0.84, 0.82, 0.88]; fleckSchatten(x, y, 0.6, 0.5, 0.1); fleckSchatten(hx, y, 0.5, 0.45, 0.08);
    schuhe(x, y, true); schuhe(x, y, false); teil("herr", x, y + 0.24 + w, 1.21, { ax: 0.5, f }); teil(tr ? "hund1" : "hund2", hx, hy, 0.88, { f, flip: false });
    const ax = x + 0.47, ay = y + 1.21 + w, bx = hx + 0.02, by = hy + 0.35, P = []; for (let i = 0; i <= 10; i += 1) { const t = i / 10; P.push([lerp(ax, bx, t), lerp(ay, by, t) - 0.28 * t * (1 - t) * 4 * (0.8 + 0.2 * sin(state.zeit * 5))]); } kurve(P, 0.022, [0.62, 0.1, 0.14]);
  }
  function radfahrer(x, y) {
    fleckSchatten(x, y, 0.95, 0.5, 0.1); const b = 2.3, px = b / 746, wo = 0.012 * sin(state.zeit * 9), f = [0.86, 0.85, 0.92]; teil("baecker", x, y + wo, b, { f });
    for (const mx of [154, 602]) { const cx = x - b / 2 + mx * px, cy = y + 140 * px; for (let i = 0; i < 5; i += 1) { const w = -x / 0.4 + i * TAU / 5; strich(cx, cy, cx + 0.36 * cos(w), cy + 0.36 * sin(w), 0.012, [0.7, 0.75, 0.85], 0.45); } }
    glanz(x + 1.15, y + 0.9, 0.7, [1, 0.85, 0.5], 0.4); glanz(x + 1.6, y + 0.05, 0.9, [1, 0.8, 0.45], 0.3, 0.2);
  }
  // Beim Tram liegt die Strasse höher; an der Grenze führt sie sanft hinauf.
  function strassenhoehe(x) { const o = kern.ortBei(max(0, x)), H = (i) => (kern.ORTE[i % 8] === "tram" ? -5.6 : GRUND - 1.75), v = x - kern.vonO(o), n = kern.vonO(o + 1) - x; return o > 0 && v < 2 ? lerp(H(o - 1), H(o), 0.5 + v / 4) : n < 2 ? lerp(H(o + 1), H(o), 0.5 + n / 4) : H(o); }
  function strassenleute() {
    if (unten() > -4.4 || !hatBild("tore") || (state.endet && state.grund === "boden")) return; const a = links() - 3, b = rechts() + 3;
    const reihe = (d, tempo, los, tu) => { const u = ((state.zeit * tempo + los) % d + d) % d; for (let i = Math.floor((a - u) / d); i * d + u < b; i += 1) if (i * d + u > a) tu(i * d + u, strassenhoehe(i * d + u), i); };
    reihe(31, 0, 9, (x, y, i) => { const w = 0.05 * max(0, sin(state.zeit * 0.9 + i * 2)) ** 8 * sin(state.zeit * 40); fleckSchatten(x, y + 0.75, 0.42, 0.5, 0.08); teil("tonne", x, y + 0.75, 0.8, { f: [0.72, 0.75, 0.86], w }); });
    reihe(37, 0.8, 15, spaziergang); reihe(120, 3.4, 40, (x, y) => radfahrer(x, y + 0.3));
    reihe(43, 0, 27, (x, y) => { fleckSchatten(x, y - 1.05, 0.6, 0.55, 0.1); teil("katzen", x, y - 1.05, 0.86, { f: [0.8, 0.8, 0.9], sy: 1 + 0.012 * sin(state.zeit * 2) }); });
  }
  function hinterDach() {
    himmel(); mond();
    ebene(0.06); grund("ferne", 0, 1.5, -1.25, EINS, 0.16); nebel(0.1, -1.25, DUNST, 0, 0.55);
    ebene(0.2); if (unten() < -1.2) nebel(-1.2, -2.8, DUNST, 0.55, 1); grund("mitte", 2.2, 2.75, -2.75, [0.82, 0.86, 0.96], 0.3); nebel(-0.4, -2.75, DUNST, 0, 0.96); if (unten() < -2.75) verlauf(links(), -2.74, rechts(), unten() - 0.1, [0.13, 0.22, 0.34], 1, 1, 1, 1);
    hinterhaeuser(); ebene(0.55); nebel(-0.7, -2.7, DUNST, 0, 0.75); if (unten() < -2.7) nebel(-2.7, -4.6, DUNST, 0.75, 0.2); gasse();
    strasse(GRUND + 0.12, 4.9, [0.92, 0.95, 1.06], 0.06, 0, [[1, 0.62, 0.25], [0.45, 0.6, 0.85], [1, 0.7, 0.35]]);
  }

  // --- Der Salon, aufgeschnitten wie ein Puppenhaus ------------------------------
  const DIELE = -1.42;
  const GAESTE = ["g1", "g2", "g3", "g4", "g5"];
  function hinterTafel(o) {
    const x0 = kern.vonO(o) * 0.45 - 1, dach = 9.4; ebene(0.45); if (oben() > dach - 2.4) { himmel(); mond(); ebene(0.45); }
    if (oben() > 4.4) grund("estrich", x0 + 2, 9.7, 4.35, [0.9, 0.9, 0.95]);
    if (!grund("salon", x0, 4.4, DIELE - 0.5, [0.92, 0.88, 0.86], 0.03, 0.7)) nebel(4.4, DIELE - 0.5, [0.3, 0.12, 0.1], 1, 1);
    if (unten() < DIELE - 0.5) { if (!grund("keller", x0 + 4, DIELE - 0.49, DIELE - 6.4, [0.92, 0.9, 0.86], 0, 0.3)) nebel(DIELE - 0.49, DIELE - 6.4, [0.14, 0.09, 0.06], 1, 1); if (unten() < DIELE - 6.4) { nebel(DIELE - 5.7, DIELE - 6.39, [0.055, 0.035, 0.03], 0, 1); nebel(DIELE - 6.39, unten() - 0.1, [0.055, 0.035, 0.03], 1, 1); } }
    // Kerzenschein, der ein wenig zittert; auf Höhe der Dinge ist die Wand ruhiger und dunkler
    const W = 5.92 * MASS.salon, zit = 0.9 + 0.1 * sin(state.zeit * 9) * sin(state.zeit * 5.3); for (let i = Math.floor((links() - x0) / W) - 1; x0 + i * W < rechts() + 2; i += 1) for (const u of [0.17, 0.33, 0.5, 0.57, 0.68, 0.91]) { const x = x0 + (i + (((i % 2) + 2) % 2 ? 1 - u : u)) * W; glanz(x, 4.4 - 5.92 * 0.39, 1.7, [1, 0.6, 0.22], 0.11 * zit); } nebel(3.2, 2.1, [0.09, 0.03, 0.02], 0, 0.27); nebel(2.1, -0.5, [0.09, 0.03, 0.02], 0.27, 0.27); nebel(-0.5, DIELE - 0.6, [0.08, 0.03, 0.01], 0.27, 0.48); if (oben() > 4.3) { nebel(4.5, 4.33, [0.2, 0.13, 0.09], 1, 1); nebel(4.5, 4.47, [0.4, 0.3, 0.24], 1, 1); nebel(4.33, 4.1, [0.05, 0.02, 0.02], 0.6, 0); }
  }
  function gaeste(b) {
    if (b.bis - b.von < 1.4) return; const n = Math.floor((b.bis - b.von) / 1.12); for (let i = 0; i < n; i += 1) { const x = b.von + (i + 0.5) * (b.bis - b.von) / n, j = Math.floor(b.von * 3 + i * 2) % 5, g = GAESTE[j], nah = x - cam.x, p = weich((1.7 - abs(nah - 0.3)) / 0.7), t = TEILE[g], hoch = 1.3 * t[6] / 660; teil(g, x, -0.32 + 0.09 * p * abs(sin(state.zeit * 6 + j)) + 0.012 * sin(state.zeit * 1.7 + j * 2), hoch * t[5] / t[6], { f: [0.66, 0.6, 0.56], dunst: 0.14, w: 0.05 * p * sin(state.zeit * 6 + j) + 0.02 * sin(state.zeit * 1.1 + j) }); }
  }
  function tisch(b) {
    const x0 = b.von - 0.02, x1 = b.bis + 0.02, l = x1 - x0, y0 = b.h + 0.03, y1 = DIELE, k = min(0.62, l / 2), f = [1, 0.95, 0.86]; fleckSchatten((x0 + x1) / 2, y1 + 0.03, l * 0.62, 0.6, 0.14);
    // Das Tuch wird vor- und rückwärts aneinandergelegt: Jede Falte trifft auf ihr Spiegelbild, so gibt es
    // keine Naht. Welches Ende des gemalten Tischs links hängt, wechselt.
    const um = Math.floor(b.von) % 2 !== 0, Q = (d) => (um ? 2664 - d : 60 + d), m = l - 2 * k, n = m > 0.01 ? 2 * max(1, Math.round(m / 3.4)) : 0, e = 280 * k / 0.62, g = n ? min(900, m / n * 418) : 0; let x = x0 + k;
    if (!stueck("tisch", Q(0), 498, Q(e), 1320, x0 - 0.05, y0, x, y1, f)) { kasten(x0, y1, x1, y0, [0.85, 0.8, 0.7]); return; }
    for (let i = 0; i < n; i += 1) { stueck("tisch", Q(e + (i % 2 ? g : 0)), 498, Q(e + (i % 2 ? 0 : g)), 1320, x, y0, x + m / n, y1, f); x += m / n; }
    stueck("tisch", Q(e), 498, Q(0), 1320, x1 - k, y0, x1 + 0.05, y1, f);
    verlauf(x0, y0 - 0.02, x1, y0 - 0.3, [0.25, 0.12, 0.05], 0.28, 0.28, 0, 0);
  }

  // --- Auf dem Nachttram ----------------------------------------------------------
  const DRAHT = 3.02;
  function hinterTram(o) {
    const hoch = !view.quer, x0 = kern.vonO(o) * 0.4, yu = hoch ? -4.5 : -3, yo = hoch ? 9.2 : 5.2, W = (yo - yu) * MASS.neon, f = [0.86, 0.85, 0.98], weit = hoch ? 2.6 : 0.6, v = weit / (yo - yu); himmel(); ebene(0.4); T.x -= state.fahrt * view.U;
    // Die Häuser sind nur Kulisse: abgedunkelt und weich, am ruhigsten dort, wo er geht und die Bügel stehen.
    if (!grund("neon", x0, yo, yo - weit, f, 0.14, hoch ? 0.45 : 0.9, 1, 0, v, W, 0)) nebel(yo, yu, [0.1, 0.1, 0.2], 1, 1); grund("neon", x0, yo - weit, yu, f, 0.14, hoch ? 0.45 : 0.9, 1, v, 1, W);
    const still = [0.035, 0.045, 0.12]; nebel(4.3, 2.8, still, 0, 0.55); nebel(2.8, -0.2, still, 0.55, 0.55); nebel(-0.2, -1.5, still, 0.55, 0.12);
    if (unten() < -3.1) { strasse(-3.05, 6.8, [0.8, 0.84, 1.02], 0.05, state.fahrt * 3.1, [[1, 0.65, 0.3], [0.85, 0.25, 0.75], [0.15, 0.75, 0.75], [1, 0.6, 0.25]]); }
    // Laternen fliegen vorbei, weit hinten und blass.
    ebene(0.8); T.x -= state.fahrt * 2.4 * view.U; const a = links() - 2, b = rechts() + 2, mast = [0.1, 0.11, 0.21]; for (let i = Math.floor(a / 6.5); i * 6.5 < b; i += 1) { const x = i * 6.5; strich(x, -1.9, x, 3.9, 0.06, mast, 0.75); strich(x, 3.86, x + 0.5, 4, 0.04, mast, 0.75); glanz(x + 0.5, 3.92, 1.7, [1, 0.75, 0.42], 0.3); glanz(x + 0.5, 3.92, 0.3, [1, 0.95, 0.8], 0.75); glanz(x + 0.4, -2.1, 1.8, [1, 0.7, 0.35], 0.26, 0.3); }
  }
  function wagenTram(b) {
    const x0 = b.von + 0.02, x1 = b.bis - 0.02, l = x1 - x0, px = 325, Y = (p) => b.h - (p - 461) / px, k = min(0.686, l / 2), f = [0.98, 0.97, 1], Y0 = 452, Y1 = 1088, yu = Y(1088); const u = b.von * 1.3 + state.fahrt * 5;
    fleckSchatten((x0 + x1) / 2, Y(1246), l * 0.62, 0.6, 0.14); kasten(x0 + 0.06, Y(1160), x1 - 0.06, yu + 0.05, [0.07, 0.06, 0.07]);
    const dreh = l > 3.4 ? [x0 + 0.85, x1 - 0.85] : [(x0 + x1) / 2]; for (const x of dreh) { const h = min(0.84, l * 0.46); stueck("tram", 575, 1080, 1115, 1236, x - h, Y(1080), x + h, Y(1236), f); }
    if (!stueck("tram", 300, Y0, 525, Y1, x0, Y(Y0), x0 + k, yu, f)) { kasten(x0, Y(1160), x1, b.h, [0.75, 0.55, 0.15]); return; } stueck("tram", 2196, Y0, 2420, Y1, x1 - k, Y(Y0), x1, yu, f);
    const m = l - 2 * k; if (m > 0.01) { const n = max(1, Math.round(m / 0.595)), s = m / n; for (let i = 0; i < n; i += 1) { const j = (Math.floor(b.von) * 3 + i) % 8, X = 584 + j * 193.5; stueck("tram", X, Y0, X + 193.5, Y1, x0 + k + i * s, Y(Y0), x0 + k + (i + 1) * s + 0.004, yu, f); } }
    stueck("tram", 1380, Y0, 1380 + min(520, l * px), 594, x0, Y(Y0), x1, Y(594), f);
    verlauf(x0, b.h, x0 + 0.1, yu, [0.02, 0.02, 0.05], 0.5, 0, 0, 0.5); verlauf(x1 - 0.1, b.h, x1, yu, [0.02, 0.02, 0.05], 0, 0.4, 0.4, 0); glanz((x0 + x1) / 2, Y(700), l * 0.6, [1, 0.62, 0.25], 0.16, 0.7);
    // Funken an den Rädern
    const z = streu(Math.floor(state.zeit * 9), Math.floor(b.von)); if (z > 0.86) glanz(dreh[0] + (z - 0.93) * 6, Y(1225), 0.35, [0.7, 0.85, 1], 0.9);
    if (abs(u) < 0) return;
  }
  function kupplung(a, b) { if (b.von - a.bis < 4) { strich(a.bis - 0.05, a.h - 2.02, b.von + 0.05, b.h - 2.02, 0.07, [0.1, 0.09, 0.1]); } }

  // --- Im Kirchturm ----------------------------------------------------------------
  function rad(n, x, y, r, w, f, dunst = 0, al = 1) { teil(n, x, y, r * 2, { ay: 0.5, w, f, dunst, al }); }
  function hinterTurm(o) {
    const von = kern.vonO(o), hoch = !view.quer, yo = hoch ? 8.6 : 5.4, yu = hoch ? -6.6 : -4, W = (yo - yu) * MASS.uhrwerk, zug = 0.25, x0 = (von + 32) * zug - W / 2 + 0.6; ebene(zug); nebel(oben(), unten(), [0.035, 0.05, 0.085], 1, 1);
    if (!grund("uhrwerk", x0, yo, yu, [0.88, 0.92, 1], 0.17, hoch ? 0.3 : 0.6)) nebel(yo, yu, [0.12, 0.16, 0.24], 1, 1); if (oben() > yo - 2) nebel(yo, yo - 2.4, [0.035, 0.05, 0.085], 1, 0); nebel(yu + 2.6, yu, [0.035, 0.05, 0.085], 0, 1);
    glanz(x0 + W / 2, (yo + yu) / 2 + 0.5, 6, [0.5, 0.68, 0.85], 0.24);
    if (hatBild("turm")) { ebene(0.6); const a = links() - 2, b = rechts() + 2, d = 5.2; for (let i = Math.floor(a / d); i * d < b; i += 1) { const x = i * d + streu(i) * 1.4, f = [0.36, 0.4, 0.5], r = 0.75 + streu(i, 1) * 0.6, y = -1.4 + streu(i, 2) * 1.1, t = state.zeit * 0.5; rad("rad1", x, y, r, t, f, 0.5); rad("rad2", x + r + 0.42, y + 0.55, 0.58, -t * r / 0.55, f, 0.5); if (i % 2 === 0) teil("pendel", x + 2.6, 5.4, 1.05, { ay: 0, w: 0.2 * sin(state.zeit * 1.9 + i), f, dunst: 0.55, matt: 1.2 }); } }
    // Mondstaub
    schirm(); for (let i = 0; i < 26; i += 1) { const x = ((streu(i) * view.cssW * 1.2 - cam.x * (5 + 22 * streu(i, 3)) + state.zeit * 4) % (view.cssW * 1.1) + view.cssW * 1.1) % (view.cssW * 1.1), y = ((streu(i, 1) + state.zeit * 0.012 * (0.5 + streu(i, 2))) % 1) * view.cssH, s = 0.5 + 0.5 * sin(state.zeit * 1.4 + i); glanz(x, -y, 2 + 3 * streu(i, 4), [0.7, 0.82, 1], 0.2 + 0.5 * s); }
  }
  function eiche(b) {
    const x0 = b.von - 0.03, x1 = b.bis + 0.03, l = x1 - x0, px = 300, Y = (p) => b.h - (p - 300) / px, f = [0.94, 0.96, 1.02], m = (x0 + x1) / 2, br = min(0.62, l * 0.5), t = state.zeit * 0.9 * (Math.floor(b.von) % 2 ? 1 : -1);
    if (hatBild("turm") && l > 1.6) { rad("rad2", m + l * 0.22, b.h - 0.62, 0.55, t, [0.8, 0.82, 0.9], 0.06); if (l > 2.6) rad("rad1", m - l * 0.22, b.h - 0.66, 0.72, -t * 0.76, [0.8, 0.82, 0.9], 0.06); }
    // Ein gemauerter Pfeiler trägt ihn.
    let y = b.h - 0.38, um = false; const tief = unten() - 0.1; while (y > tief) { const z = y - 1.05; um = !um; if (!stueck("turm2", 812, um ? 1020 : 1495, 1212, um ? 1495 : 1020, m - br, y, m + br, z, [0.7, 0.72, 0.82], 1, clamp((b.h - y) * 0.13, 0, 0.8), clamp((b.h - z) * 0.13, 0, 0.8))) { kasten(m - br, tief, m + br, y, [0.2, 0.22, 0.28]); break; } y = z; } verlauf(m - br, b.h - 0.38, m - br + 0.25, tief, [0, 0.01, 0.03], 0.55, 0, 0, 0.55); verlauf(m - br, b.h - 0.4, m + br, b.h - 0.9, [0, 0.01, 0.03], 0.6, 0.6, 0, 0);
    // Links das Holz so lang wie nötig, darüber das rechte Ende mit seinem Eisenband: So sieht man keine Naht.
    const want = l * px, R = want > 520 && b.bild % 2 ? 959 : 1134, c = want < 350 ? 240 : min(R, want - 1150 + R), z = l / (c + 1150 - R), xm = x0 + (c - 150) * z;
    if (!stueck("eiche", 150, 278, c, 440, x0, Y(278), xm, Y(440), f)) { kasten(x0, b.h - 0.4, x1, b.h, [0.45, 0.3, 0.2]); return; } stueck("eiche", R, 278, 1300, 440, xm, Y(278), x1, Y(440), f);
  }

  // --- Der Traum ---------------------------------------------------------------------
  function hinterTraum(o) {
    const von = kern.vonO(o), hoch = !view.quer, yo = hoch ? 10.6 : 5.6, yu = hoch ? -9 : -3.6, W = (yo - yu) * MASS.traum; ebene(0.12); nebel(oben(), unten(), [0.72, 0.62, 0.8], 1, 1);
    grund("traum", von * 0.12 - W * (hoch ? 0.2 : 0.08), yo, yu, EINS, 0, 0); if (oben() > yo) nebel(oben(), yo - 0.05, [0.33, 0.32, 0.55], 1, 1);
    if (!hatBild("wolken")) return; for (const [zug, h, al, n] of [[0.35, -2.1, 0.9, 0], [0.6, -3.3, 0.95, 9]]) { ebene(zug); const a = links() - 5, b = rechts() + 5, d = 5.6; for (let i = Math.floor(a / d); i * d < b; i += 1) teil(streu(i, n) > 0.5 ? "wolke1" : "wolke2", i * d + streu(i, n + 1) * 2, h + streu(i, n + 2) * 0.9 + 0.08 * sin(state.zeit * 0.6 + i), 3 + 2 * streu(i, n + 3), { ay: 0.5, al, dunst: 0.62, matt: 1.8, flip: i % 2 === 0 }); }
    schirm(); for (let i = 0; i < 18; i += 1) { const s = 0.5 + 0.5 * sin(state.zeit * 1.6 + i * 1.7); glanz(((streu(i) * view.cssW * 1.2 - cam.x * 6) % view.cssW + view.cssW) % view.cssW, -streu(i, 1) * view.cssH * 0.7, 3 + 5 * s, [1, 0.95, 0.8], 0.4 + 0.5 * s); }
  }
  function wolkenstueck(b) {
    const x0 = b.von - 0.12, x1 = b.bis + 0.12, l = x1 - x0, px = 330, wipp = 0.02 * sin(state.zeit * 1.3 + b.von), Y = (p) => b.h - (p - 304) / px + wipp * (p > 330 ? 1 : 0), f = [1, 0.98, 1];
    if (l < 1.5) { if (!teil("wolke2", (x0 + x1) / 2, b.h + 0.02, l * 1.12, { ay: 0.03, f, dunst: 0.06 })) kasten(x0, b.h - 0.6, x1, b.h, [0.98, 0.9, 0.94]); return; }
    if (l < 3.7 && teil("wolke1", (x0 + x1) / 2, b.h, l * 1.09, { ay: 0.044, sy: clamp(3.4 / l, 1, 1.5), f, dunst: 0.05 })) return;
    const k = min(1, l * 0.42); if (!stueck("wolke1", 140, 292, 500, 652, x0 - 0.1, Y(292), x0 + k, Y(652), f, 1, 0.04)) { kasten(x0, b.h - 0.7, x1, b.h, [0.98, 0.9, 0.94]); return; }
    stueck("wolke1", 500, 292, 500 + clamp((l - 2 * k) * 330, 40, 750), 652, x0 + k, Y(292), x1 - k, Y(652), f, 1, 0.04); stueck("wolke1", 1250, 292, 1650, 652, x1 - k, Y(292), x1 + 0.12, Y(652), f, 1, 0.04);
  }

  const HINTEN = { dach: hinterDach, tafel: hinterTafel, tram: hinterTram, turm: hinterTurm, traum: hinterTraum };
  const BODEN = { dach: dachhaus, tafel: tisch, tram: wagenTram, turm: eiche, traum: wolkenstueck };

  // Zwischen zwei Orten: Ins Haus und in den Kirchturm führt ein Tor in einer dicken Mauer. Zum
  // Tram und in den Traum geht es unter freiem Himmel, dort fliesst ein Hintergrund in den anderen.
  const offen = (o) => { const n = o % 8; return n === 3 || n === 4 || n === 7 || n === 0; };
  const FLIESST = 1.9;   // so viele Schritte links und rechts der Grenze
  function blende(o, x) {
    const d = view.dpr, B = FLIESST * view.U, a = Math.round((x - B) * d), W = Math.ceil(2 * B * d), H = canvas.height; if (x + B <= 0 || x - B >= view.cssW) return; let q = G.blende; hinaus();
    if (!q || q.W !== W || q.H !== H) { if (q) { gl.deleteTexture(q.t); gl.deleteFramebuffer(q.f); } q = G.blende = { W, H, t: gl.createTexture(), f: gl.createFramebuffer() }; gl.bindTexture(gl.TEXTURE_2D, q.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, q.t, 0); }
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.viewport(-a, 0, canvas.width, H); gl.clearColor(0.05, 0.1, 0.2, 1); gl.clear(gl.COLOR_BUFFER_BIT); texJetzt = null; HINTEN[kern.ORTE[o % 8]](o); hinaus();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, H); texJetzt = q.t; schirm(); const N = 8, h = view.cssH; for (let i = 0; i < N; i += 1) { const u = i / N, v = (i + 1) / N, p = a / d + u * W / d, r = a / d + v * W / d, k = weich(u), l = weich(v), e = (X, y, U, V, al) => ecke(X, -y, U, V, EINS, al, 0, 0, 0, 0); e(p, 0, u, 1, k); e(r, 0, v, 1, l); e(r, h, v, 0, l); e(p, 0, u, 1, k); e(r, h, v, 0, l); e(p, h, u, 0, k); } hinaus(); texJetzt = null;
  }
  // Eine gemalte Mauer mit einem Bogen darin; die Schwelle liegt auf der Höhe seiner Füsse. Nach
  // oben und unten geht sie weiter, Stein für Stein gespiegelt, damit nichts reisst.
  function gemaeuer(n, x, b, bis, f) {
    const yo = 5.44, yu = -2.75; if (!fleck(n, 0.004, 0.003, 0.996, 0.997, x - b, yo, x + b, yo, x + b, yu, x - b, yu, f)) { kasten(x - b, unten() - 0.2, x + b, bis, [0.3, 0.32, 0.38]); return; }
    for (let y = yo, um = true; y < min(bis, oben() + 0.1); um = !um) { const z = min(bis, y + 2.1), k = (z - y) / 2.1 * 0.253; fleck(n, 0, um ? 0.003 + k : 0.256 - k, 1, um ? 0.003 : 0.256, x - b, z, x + b, z, x + b, y, x - b, y, f); y = z; }
    for (let y = yu, um = true; y > unten() - 0.1; um = !um) { const z = y - 2.4; fleck(n, 0, um ? 0.997 : 0.707, 1, um ? 0.707 : 0.997, x - b, y, x + b, y, x + b, z, x - b, z, f); y = z; }
  }
  // Ein Vorhang, den der Wind bewegt: oben fest, unten schwingt er aus.
  function vorhang(n, x0, x1, yo, yu, f, al, wind) { const N = 12, X = (r, q) => lerp(x0, x1, r) + wind * q * q * (sin(state.zeit * 1.9 - q * 3.4 + x0) + 0.5 * sin(state.zeit * 3.1 - q * 5)), Y = (q) => lerp(yo, yu, q) + abs(wind) * 0.35 * q * q * sin(state.zeit * 1.9 - 1); for (let i = 0; i < N; i += 1) { const a = i / N, b = (i + 1) / N; fleck(n, 0, a, 1, b, X(0, a), Y(a), X(1, a), Y(a), X(1, b), Y(b), X(0, b), Y(b), f, al); } }
  function laterne(x, y, b, l) { teil("lampe", x, y, b, { ax: 0.02, ay: 0, flip: l < 0, f: [1.05, 1, 0.95], ...(l < 0 ? { ax: 0.98 } : OHNE) }); const lx = x + l * b * 0.795, ly = y - b * 0.55, z = 0.92 + 0.08 * sin(state.zeit * 7) * sin(state.zeit * 4.3); glanz(lx, ly, 1.7, [1, 0.68, 0.32], 0.4 * z); glanz(lx, ly, 0.42, [1, 0.88, 0.6], 0.55 * z); }
  function grenze(o) {
    const x = kern.vonO(o); ebene(1); if (x < links() - 4 || x > rechts() + 4) return; const l = kern.ORTE[o % 8] === "dach" ? 1 : -1, art = kern.ORTE[(l < 0 ? o : o - 1) % 8];   // l: auf welcher Seite man draussen ist
    if (art === "traum") return wolkenbank(x, l); if (art === "tram") return dachkante(x, l);
    const haus = art === "tafel", b = 0.66, i = x - l * b, a = x + l * b;   // i: innere, a: äussere Kante der Mauer
    // Drinnen: Samt und darunter weisse Spitze, vom Nachtwind ins Zimmer geweht
    if (haus) { const f = LICHT.tafel.f; vorhang("spitze", i - l * 1.5 + l * 0.02, i + l * 0.08, 3.02, 0.12, [f[0] * 0.92, f[1] * 0.88, f[2] * 0.86], 0.9, 0.13 * -l); }
    // Draussen steht der Flügel offen, an die Mauer gelehnt.
    const sx = 1 + 0.035 * sin(state.zeit * 0.8 + x); teil(haus ? "fluegel" : "eichentor", a - l * 0.03, 0.02, haus ? 0.84 : 0.9, { ax: l > 0 ? 0 : 1, flip: l > 0, sx: sx * 1.04, f: haus ? [0.78, 0.84, 1] : [0.72, 0.76, 0.9] }); verlauf(min(a, a + l * 0.3), 2.7, max(a, a + l * 0.3), 0.02, [0.01, 0.02, 0.06], l > 0 ? 0.55 : 0, l > 0 ? 0 : 0.55, l > 0 ? 0 : 0.55, l > 0 ? 0.55 : 0);
    gemaeuer(haus ? "wandHaus" : "wandTurm", x, b, haus ? 9.5 : 99, haus ? [0.78, 0.76, 0.8] : [0.8, 0.85, 0.96]);
    // Aussen liegt Mondlicht auf der Kante, innen wird es dunkler oder warm.
    const yo = min(oben() + 0.1, haus ? 9.5 : 99), yu = unten() - 0.1; verlauf(x - b, yo, x - b + 0.34, yu, [0.01, 0.02, 0.05], 0.5, 0, 0, 0.5); verlauf(x + b - 0.34, yo, x + b, yu, [0.01, 0.02, 0.05], 0, 0.42, 0.42, 0); verlauf(x + b - 0.02, yo, x + b, yu, [0.6, 0.78, 0.95], 0.2, 0.2, 0.1, 0.1); nebel1(x, b, yu);
    if (haus) { glanz(x - l * 0.1, 1.35, 1.25, [1, 0.62, 0.26], 0.34); glanz(i, 1.5, 1.3, [1, 0.6, 0.25], 0.16); if (oben() > 9) { kasten(x - b - 0.1, 9.42, x + b + 0.1, 9.62, [0.56, 0.55, 0.6]); kasten(x - b - 0.1, 9.42, x + b + 0.1, 9.46, [0.3, 0.3, 0.36]); teil("kamin", x, 9.6, 0.92, { ay: 1, f: [0.7, 0.72, 0.85] }); rauch(x - 0.12, 12.1); } vorhang("samt", i - l * 0.66, i + l * 0.06, 3.14, 0.02, [0.86, 0.82, 0.74], 1, 0.02 * -l); }
    laterne(a, haus ? 4.05 : 3.98, 1.18, l);
  }
  // Nach unten versinkt die Mauer im Dunkel der Gasse.
  function nebel1(x, b, yu) { if (yu < -3) verlauf(x - b, -2.4, x + b, min(yu, -6), [0.02, 0.03, 0.07], 0, 0, 0.62, 0.62); }
  function rauch(x, y) { for (let i = 0; i < 7; i += 1) { const u = (state.zeit * 0.11 + i / 7) % 1; kreis(x + 0.7 * u + 0.12 * sin(u * 9 + i), y + u * 2.4, 0.12 + 0.4 * u, 0.12 + 0.34 * u, [0.62, 0.7, 0.85], 0.3 * (1 - u) * min(1, u * 6), 2); } }
  // Zum Tram: der letzte Dachrand mit der Feuerleiter, davor eine hohe Strassenlaterne
  function dachkante(x, l) {
    const y1 = max(GRUND, unten() - 0.4), f = [0.72, 0.74, 0.86]; for (let y = -0.12; y > y1; y -= 2.95) teil("leiter", x + l * 0.42, y, 3, { ax: 0, ay: 0.5, w: -Math.PI / 2, sy: 0.62, f });
    strich(x, y1, x, 3.9, 0.1, [0.07, 0.08, 0.11]); strich(x + 0.022, y1, x + 0.022, 3.9, 0.024, [0.42, 0.48, 0.6]); for (const y of [3.9, 2.72, 0.2]) { kreis(x, y, 0.095, 0.05, [0.1, 0.11, 0.15]); kreis(x + 0.02, y + 0.01, 0.05, 0.025, [0.42, 0.48, 0.6]); } kreis(x, 4.0, 0.07, 0.1, [0.16, 0.17, 0.22]); laterne(x + -l * 0.03, 3.86, 1.12, -l);
  }
  // In den Traum: Wolken quellen über den letzten First, je tiefer, desto dichter.
  function wolkenbank(x, l) {
    if (!hatBild("wolken")) { for (let y = unten(); y < 1; y += 0.8) kreis(x, y, 1.3, 1, [0.97, 0.9, 0.97], 0.8, 2); return; }
    // Weicher Dunst über die ganze Höhe, dazwischen langsam ziehende Schwaden
    for (let y = Math.floor(unten()) - 1, i = 0; y < oben() + 1.5; y += 0.9, i += 1) { const k = streu(y, 11), w = 0.3 * sin(state.zeit * 0.3 + y * 1.9), al = y > 0 && y < 2.8 ? 0.16 : 0.34; kreis(x + 2.6 * (k - 0.5) + w, y, 1.9 + 0.8 * streu(y, 12), 1.1 + 0.4 * k, [0.84, 0.72, 0.9], al, 2); }
    // Dahinter und darunter das Wolkenmeer: zum Traum hin dicht, zur Stadt hin dünn und weit gestreut
    for (let i = 21; i >= 0; i -= 1) {
      const y = -0.75 - i * 0.44 - 0.5 * streu(i, 1); if (y < unten() - 1.6) continue; const q = streu(i, 4), aus = 1.3 * q - 3.2 * (1 - q), w = 0.16 * sin(state.zeit * 0.45 + i * 1.3), al = 0.94;
      teil("wolke2", x + l * aus + w, y, 2 + 2.6 * streu(i, 2), { ay: 0.5, al, flip: streu(i, 5) > 0.5, f: [0.96, 0.86 + 0.06 * streu(i, 6), 0.97], dunst: 0.18, matt: 1.2 });
    }
    // Und eine, die sich ganz nah an den Dachrand schmiegt
    teil("wolke2", x + l * 0.62 + 0.05 * sin(state.zeit * 0.7), -0.03, 1.9, { ay: 0.06, f: [0.93, 0.89, 1] }); teil("wolke2", x + l * 1.75, -0.62 + 0.04 * sin(state.zeit * 0.6), 1.5, { ay: 0.3, f: [0.88, 0.85, 0.99], al: 0.94, flip: true }); teil("wolke2", x - l * 0.35, -0.42 + 0.03 * sin(state.zeit * 0.8 + 1), 2.2, { ay: 0.3, f: [1, 0.93, 0.98] });
    for (let i = 0; i < 9; i += 1) { const s = 0.5 + 0.5 * sin(state.zeit * 2 + i * 1.9); glanz(x + 2.6 * (streu(i, 5) - 0.5), 0.4 + 6 * streu(i, 6), 0.07 + 0.08 * s, [1, 0.95, 0.8], 0.8 * s); }
  }

  // ---------------------------------------------------------------------------
  // Die Dinge. Wer klemmt, zittert; wer aufgegangen ist, federt nach.
  // ---------------------------------------------------------------------------
  const wackel = (d) => { const te = amEnde(d); if (te >= 0) { const t = te - (kommtZurueck(lauf()) ? 0.1 : 0); return state.grund === "stoss" && t > 0 ? 0.1 * Math.exp(-t * 3) * sin(t * 24) : 0; } const t = state.zeit - (d.klemmt ?? -9); return t < 0.32 ? sin(state.zeit * 58) * 0.045 * (1 - t / 0.32) : 0.036 * bald(d) * sin(state.zeit * 64); };
  const licht = (d) => LICHT[d.ort].f;
  const HOLZ = [0.42, 0.28, 0.17], EISEN = [0.2, 0.21, 0.25];
  // Der nächste feste Boden links und rechts einer Stelle (für die Stangen der Wäscheleine)
  function festLinks(x) { let v = x; for (const b of nahe.boden) if (b.von < x - 0.2) v = min(x, b.bis - 0.12); return v; }
  function festRechts(x) { for (const b of nahe.boden) if (b.bis > x + 0.2) return max(x, b.von + 0.12); return x; }

  // Hinter den Dächern und Tischen: was von unten heraufkommt oder dorthin verschwindet
  const DAHINTER = {
    topf(d, x, p) { hebt("topf", "hand", 0.74, 0.02, 0.36, x, p, d); },
    torte(d, x, p) { hebt("torte", "handKellner", 0.8, 0.05, 0.36, x, p, d); },
    wecker(d, x, p) {
      const y = hoehe(x), g = weich(p), k = d.auf > -9 && p < 1 ? 1 : 0, w = 0.09 * sin(state.zeit * 47) * k + 0.03 * sin(state.zeit * 3), X = x + 0.02 * sin(state.zeit * 55) * k + wackel(d), Y = y - 0.03 + 0.42 * sin(min(1, p * 1.6) * Math.PI) * (p < 1 ? 1 : 0) - g * 1.5, mx = X - 0.406 * sin(w), my = Y + 0.406 * cos(w);
      fleckSchatten(x, y + 0.01, 0.4, 0.4 * (1 - g)); teil("wecker", X, Y, 0.76, { f: licht(d), w }); for (const [u, l, b] of [[2.6, 0.13, 0.034], [0.55, 0.2, 0.024]]) strich(mx - 0.03 * cos(u + w), my - 0.03 * sin(u + w), mx + l * cos(u + w), my + l * sin(u + w), b, [0.24, 0.15, 0.1]); kreis(mx, my, 0.026, 0.026, [0.5, 0.36, 0.16]);
    },
    // Der Kellner taucht aus einer Luke im Boden auf.
    tablett(d, a, p) {
      const g = rastet(p), x = a + 0.5 + wackel(d), y = hoehe(a + 0.5) - (1 - g) * 0.9 + feder(d, cam.x) + 0.035 * 1.448 - gedrueckt(d), h = 1.448, r = clamp((y - DIELE + 0.02) / h, 0.05, 1), l = x - 0.505 * 1.13;
      kreis(a + 0.5, DIELE - 0.03, 0.62, 0.1, [0.03, 0.015, 0.01]); kreis(a + 0.5, DIELE - 0.05, 0.56, 0.075, [0, 0, 0]); fleck("kellner", 0, 0, 1, r, l, y, l + 1.13, y, l + 1.13, y - h * r, l, y - h * r, licht(d));
    },
    wagen(d, a, p) { let ende = 1e9; for (const b of nahe.boden) if (b.von >= a + 1.9) { ende = b.bis; break; } const x0 = a - 0.06 + (1 - rastet(p)) * 2.02 + feder(d, cam.x, 0.05) + wackel(d), y = hoehe(a) + 0.05, r = clamp((ende - x0) / 2.12, 0.02, 1); fleck("wagen", 0, 0, r, 1, x0, y, x0 + 2.12 * r, y, x0 + 2.12 * r, y - 1.5, x0, y - 1.5, licht(d)); },
    schaf(d, a, p) { const y = hoehe(a + 0.5), g = rastet(p); teil("schaf", a + 0.5 + wackel(d), y - (1 - g) * (0.95 + 0.07 * sin(state.zeit * 2.2 + a)) + (p < 1 ? 0.28 * sin(p * Math.PI) : 0) + feder(d, cam.x) - gedrueckt(d), 1.24, { ay: 0.165, f: licht(d), w: (1 - g) * 0.12 }); },
    zahn(d, a, p) { const y = hoehe(a + 0.5), g = rastet(p); teil("zahn", a + 0.5 + wackel(d), y - (1 - g) * 1.02 + feder(d, cam.x, 0.04) - gedrueckt(d), 1.2, { ay: 0.19, f: licht(d) }); },
  };
  // Eine Hand kommt hervor, packt es und zieht es weg.
  function hebt(n, hand, b, sitz, hb, x, p, d) {
    const y = hoehe(x), g = weich((p - 0.32) / 0.68), h = weich(p / 0.32) * (1 - g); if (p < 1) { fleckSchatten(x, y + 0.02, b * 0.55, 0.45 * (1 - g)); teil(n, x + wackel(d), y - sitz - g * 1.35, b, { f: licht(d), w: 0.12 * h * sin(p * 9) + g * 0.3 - wackel(d) * 2.2 }); if (p > 0) teil(hand, x + b * 0.42, y - 1.0 + 0.82 * weich(p / 0.32) - g * 1.35, hb, { f: licht(d), w: 0.35 * h }); }
  }

  const DAVOR = {
    // Die Store rollt aus: Das Tuch kommt mit seiner Kante voran aus der Rolle.
    store(d, a, p) {
      const b = a + d.w, ya = hoehe(a - 0.01), yb = hoehe(b + 0.01), g = rastet(p), l = d.w * g + 0.12 * (g > 0 ? 1 : 0), f = licht(d), n = 16, q = feder(d, cam.x, 0.08), wind = (s) => 0.014 * sin(state.zeit * 4 + a + s * 2.6), z = amEnde(d) < 0 ? 0.045 * bald(d) : 0, Y = (s) => lerp(ya, yb, s / d.w) - 0.02 + q * sin(s / d.w * Math.PI) - (1 - g) * s * 0.35 + z * sin(state.zeit * 60 - s * 5);
      if (l > 0.03) { strich(a + 0.02, ya - 0.95, a + l * 0.62, Y(l * 0.62) - 0.1, 0.055, EISEN); strich(a + 0.02, ya - 0.95, a + l * 0.62, Y(l * 0.62) - 0.1, 0.02, [0.5, 0.53, 0.6]); for (let i = 0; i < n; i += 1) { const s0 = l * i / n, s1 = l * (i + 1) / n, u = (s) => clamp(1 - (l - s) / (d.w + 0.12), 0, 1); fleck("tuch", u(s0), 0, u(s1), 1, a + s0, Y(s0) + 0.03, a + s1, Y(s1) + 0.03, a + s1, Y(s1) - 0.52 + wind(s1), a + s0, Y(s0) - 0.52 + wind(s0), f); } kreis(a + l - 0.03, Y(l) - 0.02, 0.055, 0.055, EISEN); kreis(a + l - 0.03, Y(l) - 0.02, 0.035, 0.035, [0.66, 0.68, 0.74]); }
      teil("rolle", a + 0.12, ya - 0.13 + wackel(d), 0.4 - 0.1 * g, { ay: 0.5, f });
    },
    brett(d, a, p) { const w = Math.atan2(hoehe(a + d.w + 0.01) - hoehe(a - 0.01), d.w), q = lerp(1.78, w, p * p) + feder(d, cam.x, 0.05) + wackel(d); teil("brett", a - 0.14, hoehe(a - 0.01) + 0.01, 2.36, { ax: 0.03, ay: 0.32, w: q, f: licht(d) }); },
    zeiger(d, a, p) { const w = Math.atan2(hoehe(a + d.w + 0.01) - hoehe(a - 0.01), d.w), q = lerp(1.78, w, p * p) + feder(d, cam.x, 0.05) + wackel(d); teil("zeiger", a - 0.14, hoehe(a - 0.01) - 0.05, 2.78, { ax: 0.189, ay: 0.38, sy: 1.25, w: q, f: [1.75, 1.6, 1.25] }); },
    laden(d, a, p) { const w = Math.atan2(hoehe(a + d.w + 0.01) - hoehe(a - 0.01), d.w); teil("laden", a - 0.03, hoehe(a - 0.01), 1.13, { ax: 0.03, ay: 0.3, w: lerp(-1.42, w, rastet(p)) + feder(d, cam.x) + wackel(d) * 2, f: licht(d) }); },
    blech(d, a, p) { teil("blech", a - 0.05, hoehe(a), 1.14, { ax: 0.03, ay: 0.3, w: lerp(-1.42, 0, rastet(p)) + feder(d, cam.x) + wackel(d) * 2, f: licht(d) }); },
    // Der Balken hängt hoch über der Lücke und schwebt am Haken herunter.
    kran(d, a, p) {
      const b = a + d.w, ya = hoehe(a - 0.01), yb = hoehe(b + 0.01), g = rastet(p), w = Math.atan2(yb - ya, d.w) * g + (1 - g) * 0.07 * sin(state.zeit * 1.3 + a) + 0.1 * sin(g * Math.PI), x = (a + b) / 2 + (1 - g) * 0.5 + 0.03 * sin(state.zeit * 1.3 + a) * (1 - g) + SCHWENKT.kran * weicht(d) + wackel(d), y = (ya + yb) / 2 + (1 - g) * 2.62 + feder(d, cam.x, 0.05), hx = x + (1 - g) * 0.05, hy = y + 1.3, f = licht(d);
      seil(x - 1.03 * cos(w), y - 1.03 * sin(w), hx, hy, 0.045); seil(x + 1.03 * cos(w), y + 1.03 * sin(w), hx, hy, 0.045); teil("balken", x, y, 3.3, { ay: 0.3, w, f }); seil(hx - 0.05, hy + 0.55, hx + 0.12, hy + 9, 0.035); seil(hx + 0.07, hy + 0.55, hx + 0.24, hy + 9, 0.035); teil("haken", hx + 0.03, hy - 0.16, 0.34, { f });
    },
    sichel(d, a, p) {
      const b = a + d.w, g = rastet(p), ya = hoehe(a - 0.01), yb = hoehe(b + 0.01), x = (a + b) / 2 + (1 - g) * 0.4 + SCHWENKT.sichel * weicht(d) + wackel(d), y = (ya + yb) / 2 + (1 - g) * 2.7 + feder(d, cam.x, 0.07) + 0.05 * (1 - g) * sin(state.zeit * 1.5), px = 262, h = 1.34, l = 0.916, m = d.w / 2 - 0.1, yo = y + (428 - 288) / px, f = licht(d);
      glanz(x, y, 2.6, [1, 0.85, 0.5], 0.3, 1.4); stueck("sichel", 1800, 288, 2040, 640, x - m - l, yo, x - m, yo - h, f); stueck("sichel", 2040, 288, 2330, 640, x - m, yo, x + m, yo - h, f); stueck("sichel", 2330, 288, 2584, 640, x + m, yo, x + m + 0.97, yo - h, f);
      strich(x - 0.6, y + 0.1, x - 0.6, y + 13, 0.014, [1, 0.96, 0.85], 0.6); strich(x + 0.6, y + 0.1, x + 0.6, y + 13, 0.014, [1, 0.96, 0.85], 0.6);
    },
    // Hochgezogen steht die Brücke am nächsten Haus; dann senkt sie sich zu ihm hinüber.
    bruecke(d, a, p) {
      const b = a + d.w, ya = hoehe(a - 0.01), yb = hoehe(b + 0.01), zu = 1.5, w = lerp(zu, Math.PI + Math.atan2(yb - ya, d.w), rastet(p)) + feder(d, cam.x, 0.02) * -1 + wackel(d), f = licht(d), tx = b + 0.3, ty = yb + 2.95, ex = b + cos(w) * 2.5, ey = yb + sin(w) * 2.5;
      teil("balken", tx, yb - 0.1, 3.1, { ax: 0, ay: 0.5, w: Math.PI / 2, f: [0.62, 0.62, 0.7], sy: 0.5 }); kette(ex, ey, tx, ty - 0.1, 0.05); fleckBruecke(b, yb, w, 3.28, f); kreis(tx, ty - 0.08, 0.13, 0.13, EISEN); kreis(tx, ty - 0.08, 0.06, 0.06, [0.5, 0.52, 0.58]);
    },
    leiter(d, a, p) { const b = a + d.w, w = lerp(1.62, Math.PI, p * p) + wackel(d); fleckTeil("leiter", b + 0.12, hoehe(b), w, 3.3, 0.62, 0.3, licht(d)); },
    // Der Kater springt über ihn hinweg – und kommt sofort wieder.
    kater(d, x, p) { springt(d, x, "kater", "katerSprung", 0.98, 1.0, 0.03); },
    eule(d, x, p) { springt(d, x, "eule", "euleFlug", 0.62, 0.95, 0.02); },
    waesche(d, x, p) {
      const g = weich(p), xl = festLinks(x - 0.95), xr = festRechts(x + 0.95), yl = hoehe(xl), yr = hoehe(xr), y = hoehe(x), top = y + 2.28 + g * 0.98 + feder(d, cam.x, 0.05), mast = max(yl, yr, y) + 3.5, hoch = max(yl, yr, y) + 2.42 + g * 0.92, q = 0.05 * sin(state.zeit * 2.1 + x) + wackel(d), f = licht(d);
      for (const [sx, sy] of [[xl, yl], [xr, yr]]) { strich(sx, sy - 0.05, sx, mast, 0.06, [0.2, 0.2, 0.25]); strich(sx + 0.017, sy - 0.05, sx + 0.017, mast, 0.018, [0.5, 0.56, 0.66]); kreis(sx, hoch, 0.055, 0.055, [0.3, 0.32, 0.36]); }
      // Die Leine hängt durch, am tiefsten dort, wo die Wäsche zieht.
      const P = []; for (let i = 0; i <= 18; i += 1) { const t = i / 9 - 1, X = t < 0 ? lerp(x, xl, -t) : lerp(x, xr, t); P.push([X, top + (hoch - top) * t * t]); } kurve(P, 0.03, [0.2, 0.2, 0.24], 0.7); kurve(P, 0.019, [0.86, 0.84, 0.78]);
      const [r0, r1, br] = d.k % 2 < 1 ? [0.14, 0.55, 0.86] : [0.03, 0.97, 1.14], n = d.k % 2 < 1 ? "hose" : "laken", h = lerp(1.62, 0.86, g), N = 5; for (let i = 0; i < N; i += 1) { const s0 = i / N, s1 = (i + 1) / N, X = (s) => q * s * s * 2.2 + 0.03 * g * sin(s * 11); fleck(n, r0, s0, r1, s1, x - br / 2 + X(s0), top + 0.05 - h * s0, x + br / 2 + X(s0), top + 0.05 - h * s0, x + br / 2 + X(s1), top + 0.05 - h * s1, x - br / 2 + X(s1), top + 0.05 - h * s1, f); }
    },
    leuchter(d, x, p) { haengt(d, x, p, "leuchter", 1.16, 0.72); const g = weich(p), y = hoehe(x) + 0.72 + g * 1.72; for (const s of [-0.42, 0, 0.42]) glanz(x + s, y + 0.86, 0.42, [1, 0.7, 0.3], 0.5 + 0.12 * sin(state.zeit * 13 + s * 9)); },
    stern(d, x, p) { const y = hoehe(x) + 1.3 + weich(p) * 1.75; glanz(x, y + 0.1, 1.1, [1, 0.85, 0.45], 0.45); haengt(d, x, p, "stern", 0.86, 0.72); },
    schild(d, x, p) { const y = DRAHT, w = 1.38 * weich(p) + feder(d, cam.x, 0.12) + 0.03 * sin(state.zeit * 2.3 + x) + wackel(d), f = licht(d), c = cos(w), s = sin(w); for (const q of [-0.246, 0.246]) kette(x + q * c, y + q * s, x + q * c + 0.96 * s, y + q * s - 0.96 * c, 0.044, EISEN, [0.36, 0.37, 0.42]); teil("schild", x + 0.92 * s, y - 0.92 * c, 0.98, { ay: 0, w, f }); const mx = x + 1.68 * s, my = y - 1.68 * c; kreis(mx, my, 0.24, 0.24, [0.93, 0.92, 0.86]); kreis(mx + 0.1, my + 0.05, 0.2, 0.2, [0.17, 0.26, 0.5]); },
    glocke(d, x, p) { const y = hoehe(x) + 3.35, w = 1.3 * weich(p) + feder(d, cam.x, 0.12) + 0.03 * sin(state.zeit * 1.9 + x) + wackel(d), f = licht(d), s = sin(w), c = cos(w); seil(x, y + 10, x, y, 0.05); seil(x, y, x + 1.12 * s, y - 1.12 * c, 0.05); teil("glocke", x + 1.05 * s, y - 1.05 * c, 1.26, { ay: 0, w, f: [f[0] * 1.32, f[1] * 1.24, f[2] * 1.06] }); },
    hahn(d, x, p) { const y = hoehe(x), t = rastet(p) * Math.PI / 2 + feder(d, cam.x, 0.25) + wackel(d) * 4, s = max(0.07, abs(cos(t))); fleckSchatten(x, y + 0.02, 0.3, 0.4); teil("hahn", x, y - 0.05, 1.36, { ax: 0.465, sx: s, f: licht(d) }); },
    buegel(d, x, p) { const g = weich(p), y = hoehe(x), sy = lerp(1.42, 0.13, g) * (1 + feder(d, cam.x, 0.5)); teil("buegel", x + wackel(d), y - 0.04, 1.52, { sy, f: licht(d) }); if (g < 0.02 && streu(Math.floor(state.zeit * 12), d.k) > 0.8) glanz(x, y + 2.86, 0.5, [0.7, 0.85, 1], 0.9); },
    wolke(d, a, p) { const g = 0.16 + 0.84 * rastet(p), x = a + d.w / 2 + wackel(d), y = (hoehe(a) + hoehe(a + d.w)) / 2; if (g < 1) for (let i = 0; i < 3; i += 1) kreis(x + (i - 1) * 0.3 * g, y - 0.35 + 0.1 * sin(state.zeit * 2 + i), 0.3, 0.24, [1, 0.94, 0.98], 0.8, 2); teil("wolke2", x, y + 0.02 - (1 - g) * 0.8 - 0.7 * weicht(d) + feder(d, cam.x), 2.55 * g, { ay: 0.04, f: licht(d) }); },
  };
  function haengt(d, x, p, n, b, tief) { const g = weich(p), t = TEILE[n], h = b * t[6] / t[5], y = hoehe(x) + tief + g * 1.75 + feder(d, cam.x, 0.07), w = 0.035 * sin(state.zeit * 1.7 + x) + wackel(d); if (d.ort === "tafel") kette(x, y + h - 0.05, x, max(4.36, y + h), 0.034, [0.42, 0.3, 0.12], [0.78, 0.6, 0.3]); else strich(x, y + h - 0.03, x, y + h + 9, 0.013, [0.62, 0.46, 0.36]); teil(n, x, y + h, b, { ay: 0, w, f: licht(d) }); }
  function springt(d, x, n, sprung, b, b2, sitz) {
    const A = ARTEN[d.art], u = d.auf > -9 ? (cam.x - d.auf) / (A.zurueck + A.zu) : 2, y = hoehe(x), f = licht(d), stoss = state.endet && lauf()?.an === d;
    if (u >= 1 && !stoss) { fleckSchatten(x, y + 0.01, b * 0.5, 0.45); teil(n, x + wackel(d), y - sitz, b, { f, sy: 1 + 0.02 * sin(state.zeit * 2.4 + x) }); return; }
    const h = u < 1 ? 2.75 * weich(u * 4.2) * weich((1 - u) * 4.2) + 0.25 * sin(u * Math.PI) : 0;
    if (stoss) { const te = amEnde(d); teil(sprung, x + 0.1, y + max(0.15 + 0.12 * abs(sin(te * 9)) * Math.exp(-te), h * (1 - te / 0.18)), b2, { f }); return; } teil(sprung, x + 0.35 * sin(u * TAU) - 0.1, y + h - 0.05, b2, { f, ay: 0.8, flip: u > 0.55, w: lerp(-0.45, 0.35, u) * (u > 0.55 ? -1 : 1) * -1 });
  }
  // Ein Teil, das an seinem rechten Ende hängt und nach links reicht
  function fleckTeil(n, x, y, w, l, hoch, ay, f) { const t = TEILE[n], h = l * t[6] / t[5] * hoch, c = cos(w), s = sin(w), oben1 = ay * h, unten1 = (ay - 1) * h, P = (r, q) => [x + c * l * r + s * q, y + s * l * r - c * q], A = P(1, oben1), B = P(0, oben1), C = P(0, unten1), D = P(1, unten1); return fleck(n, 0, 0, 1, 1, A[0], A[1], B[0], B[1], C[0], C[1], D[0], D[1], f); }
  const fleckBruecke = (x, y, w, l, f) => fleckTeil("bruecke", x + 0.12, y, w, l, 0.8, 0.3, f);

  // --- Staub, Federn, Stroh, Rahm ----------------------------------------------------
  const FLOCKEN = [];
  function flocken(n, x, y, f, o = OHNE) { if (state.stumm) return; for (let i = 0; i < n && FLOCKEN.length < 160; i += 1) FLOCKEN.push({ x: x + zufallig(-1, 1) * (o.breit ?? 0.2), y: y + zufallig(0, 0.1), vx: zufallig(-1, 1) * (o.vx ?? 0.7) + (o.wind ?? 0), vy: zufallig(0.2, 1) * (o.vy ?? 0.8), g: o.g ?? 0.4, t: 0, l: zufallig(0.6, 1.1) * (o.l ?? 0.7), r: zufallig(0.5, 1) * (o.r ?? 0.09), f, art: o.art ?? 2, w: zufallig(0, 6), al: o.al ?? 0.5 }); }
  function flockenTakt(dt) { for (let i = FLOCKEN.length - 1; i >= 0; i -= 1) { const q = FLOCKEN[i]; q.t += dt; if (q.t > q.l) { FLOCKEN.splice(i, 1); continue; } q.vy -= q.g * dt * 4; q.vx *= 1 - 1.6 * dt; if (q.art === 1) q.vy = max(q.vy, -0.7); q.x += q.vx * dt; q.y += q.vy * dt; } }
  function flockenMalen() { for (const q of FLOCKEN) { const k = 1 - q.t / q.l; if (q.art === 1) { const w = q.w + q.t * 4, c = cos(w) * q.r, s = sin(w) * q.r; strich(q.x - c, q.y - s, q.x + c, q.y + s, q.r * (q.d ?? 0.5), q.f, q.al * min(1, k * 2)); } else if (q.art === 3) kreis(q.x, q.y, q.r, q.r, q.f, q.al * min(1, k * 2)); else kreis(q.x, q.y, q.r * (1.6 - k * 0.8), q.r * (1.5 - k * 0.8), q.f, q.al * k, 2); } }
  // Was geschieht, wenn ein Ding aufschlägt oder da ist
  const STAUB = [0.75, 0.72, 0.68];
  function angekommen(d) {
    const x = d.k + d.w, y = hoehe(x + 0.02); if (d.k - cam.x > K.SIEHT) return; if (AUFSCHLAG[d.art]) ton("schlafwandler.klapp", { hoehe: AUFSCHLAG[d.art][0], laut: AUFSCHLAG[d.art][1] }, 0);
    if (d.art === "brett" || d.art === "leiter" || d.art === "zeiger") { const e = d.art === "leiter" ? d.k : x; flocken(9, e, hoehe(e), STAUB, { r: 0.14, al: 0.42 }); } else if (d.art === "bruecke") { flocken(16, d.k, hoehe(d.k - 0.02), STAUB, { r: 0.2, al: 0.5 }); cam.ruck = max(cam.ruck, 0.45); } else if (d.art === "kran") { flocken(6, d.k, y, STAUB, { r: 0.12, al: 0.4 }); flocken(6, x, y, STAUB, { r: 0.12, al: 0.4 }); } else if (d.art === "wolke" || d.art === "schaf") flocken(9, d.k + d.w / 2, hoehe(d.k + d.w / 2) - 0.2, [1, 0.95, 1], { breit: d.w / 2, r: 0.17, al: 0.6, g: 0.05 }); else if (d.art === "zahn") flocken(5, x, y, STAUB, { r: 0.1, al: 0.35 }); else if (d.art === "topf") flocken(5, d.k + 0.35, y + 0.5, [0.85, 0.16, 0.14], { art: 1, r: 0.05, g: 0.25, l: 1.1, al: 0.95 });
  }

  function malDinge(S, liste, ort) { for (let i = S.dinge.length - 1; i >= 0; i -= 1) { const d = S.dinge[i], f = liste[d.art]; if (!f || d.k > cam.x + 9.5 || d.k + d.w < cam.x - 3.6) continue; d.ort = kern.ORTE[kern.ortBei(d.k) % 8]; if (d.ort !== ort) continue; f(d, d.hand ? d.k + 0.35 : d.k, offenheit(d)); } }

  // ---------------------------------------------------------------------------
  // Grossvater: eine Gliederpuppe aus sechs gemalten Teilen
  // ---------------------------------------------------------------------------
  // Gemalt wird er in ein eigenes kleines Bild. Daraus kommen dann er selbst mit
  // der Mondkante und sein Schatten auf den Ziegeln.
  const PB = { l: 1.55, r: 1.75, o: 3.05, u: 0.75 };
  const zip = { w: -0.2, v: 0, kopf: 0 };
  // Bein: Knie, Knöchel, Neigung des Fusses. Am Knöchel biegt sich das Bild.
  function bein(kx, ky, ax, ay, phi, f) {
    const px = 1 / 1280, w = Math.atan2(kx - ax, ky - ay) * -1 - 0.06, cs = cos(w), ss = sin(w), cf = cos(phi), sf = sin(phi), P = (X, Y) => { const x = (X - 146) * px, y = (442 - Y) * px, k = weich((Y - 372) / 130); return [ax + lerp(x * cs - y * ss, x * cf - y * sf, k), ay + lerp(x * ss + y * cs, x * sf + y * cf, k)]; };
    const Z = [0, 190, 372, 400, 428, 456, 502, 656]; for (let i = 0; i < Z.length - 1; i += 1) { const A = P(0, Z[i]), B = P(576, Z[i]), C = P(576, Z[i + 1]), D = P(0, Z[i + 1]); fleck("bein", 0, Z[i] / 656, 1, Z[i + 1] / 656, A[0], A[1], B[0], B[1], C[0], C[1], D[0], D[1], f); }
  }
  // Das Hemd: ein Netz, dessen Saum den Beinen folgt und im Gehen schwingt
  function hemd(nx, ny, neig, saumL, saumR, lang, wehen, f) {
    const N = 14, P = (r, s) => { const t = s * s * (3 - 2 * s), y = ny - s * 1.34 * lang, breit = 0.527, xl = -0.47 * breit, xr = 0.53 * breit, x = lerp(lerp(xl, saumL, t), lerp(xr, saumR, t), r) + 0.022 * s * sin(s * 5 - wehen) - neig * s; return [nx + x, y - 0.03 * t * sin(r * 5 + wehen)]; };
    for (let i = 0; i < N; i += 1) { const a = i / N, b = (i + 1) / N; for (let j = 0; j < 3; j += 1) { const r0 = j / 3, r1 = (j + 1) / 3, A = P(r0, a), B = P(r1, a), C = P(r1, b), D = P(r0, b); fleck("hemd", r0, a, r1, b, A[0], A[1], B[0], B[1], C[0], C[1], D[0], D[1], f); } }
  }
  function zipfel(x, y, w, l, f) { const N = 7; let px = x, py = y, q = w * 0.4; const t = TEILE.zipfel, b = l * t[5] / t[6] / 2, v = [[px - b * cos(q), py - b * sin(q), px + b * cos(q), py + b * sin(q)]]; for (let i = 1; i <= N; i += 1) { q = lerp(w * 0.4, w * 1.35, i / N); px += sin(q) * l / N; py -= cos(q) * l / N; v.push([px - b * cos(q), py - b * sin(q), px + b * cos(q), py + b * sin(q)]); } for (let i = 0; i < N; i += 1) fleck("zipfel", 0, i / N, 1, (i + 1) / N, v[i][0], v[i][1], v[i][2], v[i][3], v[i + 1][2], v[i + 1][3], v[i + 1][0], v[i + 1][1], f); }

  // Der Fuss, der gerade steht oder schwebt: [x, y, Neigung], alles von seinem Weg her gerechnet.
  function fuss(x, gerade) {
    const n = Math.floor(x + 0.5), steht = (n % 2 === 0) === gerade, s = x + 0.5 - n; let fx, y, phi;
    if (steht) { fx = n; const ferse = weich((s - 0.62) / 0.38); phi = 0.34 * weich(1 - s / 0.14) - 0.75 * ferse; y = hoehe(n); }
    else { const u = weich(s), h0 = hoehe(n - 1), h1 = hoehe(n + 1); fx = n - 1 + 2 * u; y = lerp(h0, h1, weich(s * 1.15)) + 0.2 * sin(s * Math.PI) + max(0, abs(h1 - h0) * 0.7 * sin(s * Math.PI)); phi = lerp(-0.75, 0.34, weich(s * 1.25)); }
    return [fx, y, phi];
  }
  // Wo der Knöchel ist, wenn der Fuss sich über Ferse oder Ballen abrollt
  function knoechel(fx, fy, phi) { const px = 1 / 1280, ax = -0.115, ay = 0.148; if (phi > 0) { const hx = -0.198, c = cos(phi), s = sin(phi), dx = ax - hx; return [fx + hx + dx * c - ay * s, fy + dx * s + ay * c]; } const bx = 0.105 + 0 * px, c = cos(phi), s = sin(phi), dx = ax - bx; return [fx + bx + dx * c - ay * s, fy + dx * s + ay * c]; }

  const kommtZurueck = (S) => S.an.auf > -9 && auf(S.an, S.x) > 0 && !zuSpaet(S.an);
  // Wie weit ihn ein Hindernis zurückwirft: immer an dieselbe Stelle davor, aber nie ins Leere.
  function zurueckgestossen(S) {
    if (S.stoss !== undefined) return S.stoss; const x = S.x, ziel = min(S.an.k - 0.38, x - 0.22), traegt = (v) => nahe.boden.some((b) => v >= b.von + 0.1 && v <= b.bis - 0.1) || S.dinge.some((d) => !d.hand && v >= d.k - 0.1 && v <= d.k + d.w + 0.1 && auf(d, x) >= 1);
    let v = x; while (v > ziel && traegt(v - 0.04)) v -= 0.04; S.stoss = v - x; return S.stoss;
  }
  const opa = { x: 0, y: 0, unten: 0, wach: 0 };
  // Alles in Schritten um (opa.x, opa.y) herum; malt in das kleine Bild.
  function puppe(S) {
    const x = cam.x, te = state.endet ? state.zeit - state.endet : 0, boden = state.endet && state.grund === "boden", stoss = state.endet && state.grund === "stoss", LI = LICHT[kern.ORTE[kern.ortBei(max(0, x)) % 8]], f = [1, 1, 1], hint = [0.7, 0.74, 0.84];
    let y = gehHoehe(x), gang = x, neig = 0, saum = 0, lang = 1, kopfW = 0.03 * sin(x * Math.PI), wach = false, sitz = 0, arme = 0.1 + 0.05 * sin(x * TAU - 0.7), arme2 = 0.13 + 0.05 * sin(x * TAU - 1.3), ox = 0, dreh = 0, luft = 0;
    if (boden) {
      // Erst merkt er nichts und geht in der Luft weiter, dann wacht er auf, schaut hinunter – und fällt.
      const E = schlussOrt(S), t1 = MERKT, t2 = FAELLT, t3 = t2 + E.faellt, vor = E.m - x; ox = vor * (vor > 0 ? weich(te / t1) : weich((te - 0.3) / 0.65)); gang = x + te * 2.6; if (te > t1) gang = x + t1 * 2.6; y = lerp(gehHoehe(x), E.oben, weich(te / 0.25)); luft = 1;
      if (te > t1) { wach = true; const u = te - t1; y += 0.05 * sin(min(1, u * 5) * Math.PI); arme = lerp(0.1, -0.5, weich(u * 6)); arme2 = lerp(0.13, 0.6, weich(u * 6)); kopfW = -0.32 * weich((u - 0.2) * 7); }
      if (te > t2) { const u = min(te, t3) - t2; y = E.oben - (E.oben - E.unten) * (u / E.faellt) ** 2; luft = 2; arme = 1.25 + 0.2 * sin(te * 34); arme2 = 1.5 - 0.2 * sin(te * 31); kopfW = 0.12; saum = 0.22; lang = 0.9; gang = x + te * 5; }
      if (te >= t3) { const u = te - t3, k = Math.exp(-u * 7) * cos(u * 24); y = E.unten - (E.drauf ? druck(E) : E.n ? 0.12 * k : 0); lang = 0.8 - 0.1 * k; sitz = 1; arme = lerp(1.3, 0.02, weich(u * 4)); arme2 = lerp(1.5, 0.12, weich(u * 4)); kopfW = 0.1 * Math.exp(-u * 4) * sin(u * 20); saum = 0.16; }
    } else if (stoss) {
      // Kommt es zurück, während er vorbeigeht, trifft es ihn einen Augenblick später.
      const tr = max(0, te - (kommtZurueck(S) ? 0.1 : 0)), u = min(1.2, tr), k = tr > 0 ? Math.exp(-u * 6) : 0; wach = tr > 0.12; ox = zurueckgestossen(S) * weich(tr * 5); y = lerp(y, gehHoehe(x + ox), weich(tr * 5)) + 0.12 * abs(sin(min(u, 0.5) * TAU)) * k; neig = -0.14 * k; dreh = 0.1 * sin(u * 22) * k; arme = lerp(0.1, -0.75, weich((tr - 0.1) * 6)); arme2 = lerp(0.13, 0.45, weich((tr - 0.1) * 6)); kopfW = 0.16 * sin(u * 17) * k - 0.2 * weich((tr - 0.45) * 5);
    }
    opa.x = x + ox; opa.y = y; opa.wach = wach ? 1 : 0; opa.faellt = luft === 2 && !sitz;
    // Schweben: ganz leicht, der höchste Punkt mitten über dem Standbein
    const wipp = luft ? 0 : 0.045 * cos(x * TAU), nx = 0.02 + neig, ny = 1.64 * (0.4 + 0.6 * lang) + wipp + (lang < 1 ? 0 : 0);
    T.u = view.U; T.x = PB.l * T.u; T.y = PB.o * T.u;
    const hx = 0, hy = 0.98 + wipp; let sl = -0.24, sr = 0.3; const B = [];
    for (const g of [false, true]) {
      let A, phi; if (sitz) { A = [0.42 + (g ? 0.1 : -0.02), 0.34 + (g ? 0.05 : 0)]; phi = 1.25 + 0.1 * sin(te * 9 + (g ? 1 : 0)) * Math.exp(-max(0, te - 1.9) * 3); }
      else if (luft === 2) { A = [0.3 * sin(gang * 4 + (g ? 0 : 3)), 0.2 + 0.1 * cos(gang * 4 + (g ? 0 : 3))]; phi = -0.5; }
      else { const p = fuss(luft ? gang : x, g), fx = p[0] - (luft ? gang : x + ox), fy = luft ? p[1] - hoehe(p[0]) + (p[1] - hoehe(p[0]) > 0 ? 0 : 0) : p[1] - y; phi = p[2]; A = knoechel(fx, luft ? max(0, fy) : fy, phi); }
      const dx = hx - A[0], dy = hy - A[1], l = Math.hypot(dx, dy) || 1, s = 0.35, K2 = sitz ? [A[0] - 0.33, A[1] - 0.06] : [A[0] + dx / l * s + 0.03, A[1] + dy / l * s]; B.push([K2, A, phi, g]);
      const t = clamp((0.36 - A[1]) / (hy - A[1]), 0, 1), sx = lerp(A[0], hx, t); if (!sitz) { sl = min(sl, sx - 0.13); sr = max(sr, sx + 0.12); }
    }
    if (sitz) { sl = -0.4; sr = 0.46; } if (luft === 2) { sl = -0.46; sr = 0.5; }
    const kx = nx - 0.0, ky = ny - 0.055, w = kopfW - neig;
    teil("arm", nx - 0.02, ny - 0.2, 1.0, { ax: 0.093, ay: 0.42, w: arme2, f: hint });
    if (!sitz) { bein(B[0][0][0], B[0][0][1], B[0][1][0], B[0][1][1], B[0][2], [0.8, 0.83, 0.92]); bein(B[1][0][0], B[1][0][1], B[1][1][0], B[1][1][1], B[1][2], f); }
    if (wach) teil("kopfWach", kx + 0.02, ky, 0.66, { ax: 0.47, ay: 0.975, w }); else teil("kopf", kx, ky, 0.64, { ax: 0.521, ay: 0.975, w });
    if (!sitz || true) hemd(nx, ny, neig + dreh, sl, sr, lang, x * TAU, f);
    if (sitz) { bein(B[0][0][0], B[0][0][1], B[0][1][0], B[0][1][1], B[0][2], [0.8, 0.83, 0.92]); bein(B[1][0][0], B[1][0][1], B[1][1][0], B[1][1][1], B[1][2], f); }
    if (!wach) { const c = cos(w), s = sin(w), X = -0.262, Y = 0.47; zipfel(kx + X * c - Y * s, ky + X * s + Y * c, zip.w, 0.52, f); }
    teil("arm", nx - 0.094, ny - 0.216, 1.035, { ax: 0.093, ay: 0.42, w: arme, f }); void LI; void saum;
  }
  // Der Zipfel pendelt nach: mit dem Wippen, im Fall nach oben.
  function zipTakt(dt) { const ziel = opa.faellt ? -2.6 : -0.32 + 0.13 * sin(cam.x * TAU - 0.9) + 0.09 * sin(cam.x * Math.PI); zip.v += ((ziel - zip.w) * 130 - zip.v * 9) * dt; zip.w = clamp(zip.w + zip.v * dt, -3, 1.2); }

  function puppeMalen(S) {
    if (!hatBild("puppe")) return false; const b = PB.l + PB.r, h = PB.o + PB.u, W = Math.ceil(b * view.U * view.dpr), H = Math.ceil(h * view.U * view.dpr); let q = G.puppe;
    if (!q || q.W !== W || q.H !== H) { if (q) { gl.deleteTexture(q.t); gl.deleteFramebuffer(q.f); } q = G.puppe = { W, H, t: gl.createTexture(), f: gl.createFramebuffer() }; gl.bindTexture(gl.TEXTURE_2D, q.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, q.t, 0); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, q.f); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); masse[0] = W / view.dpr; masse[1] = H / view.dpr; const x = T.x, y = T.y, u = T.u; texJetzt = null; puppe(S); hinaus(); T.x = x; T.y = y; T.u = u; gl.bindFramebuffer(gl.FRAMEBUFFER, null); texJetzt = null; return true;
  }
  function opaBild(art, fn, f, al) { hinaus(); texJetzt = G.puppe.t; const A = fn(-PB.l, PB.o), B = fn(PB.r, PB.o), C = fn(PB.r, -PB.u), D = fn(-PB.l, -PB.u), e = (p, u, v) => ecke(p[0], p[1], u, v, f, al, art, 0, 0, 0); e(A, 0, 1); e(B, 1, 1); e(C, 1, 0); e(A, 0, 1); e(C, 1, 0); e(D, 0, 0); hinaus(); texJetzt = null; }

  // ---------------------------------------------------------------------------
  // Das ganze Bild
  // ---------------------------------------------------------------------------
  /*
   * Wo er landet. Nichts davon steht plötzlich da: Was unter ihm weggesackt ist, fängt ihn auf
   * (Tablett, Schaf, Zahnrad); im Salon sitzt er am Boden, der Wagen ist ja weggerollt. Sonst
   * kommt, während er noch in der Luft geht, etwas Weiches von rechts angefahren, hinter den
   * Häusern durch. Brunnen und Kissen auf der Gasse gibt es nur, wo man sie erst im Fallen sieht.
   */
  const FAENGT = { tablett: 0.85, schaf: 0.95, zahn: 1.02 };   // so tief liegt es, wenn es zu ist
  const MERKT = 0.52, FAELLT = 1.02, NACH = 1.3, KOMMT = 0.24; // Sekunden nach dem Ende; ab NACH kommt der verspätete Boden doch noch
  function schlussOrt(S) {
    if (S.schluss) return S.schluss; const alt = { ...T }; ebene(1); const re = rechts(), un = unten(); Object.assign(T, alt); const d = S.an, a = d ? d.k : S.x, w = d ? d.w : 1, art = kern.ORTE[kern.ortBei(a) % 8], rand = min(0.5, w / 2), m = clamp(S.x + 0.3, a + rand, a + w - rand), oben1 = hoehe(m), tief = d ? FAENGT[d.art] : 0;
    const E = { d, m, art, oben: oben1, n: "", breit: 0, vorn: 0, von: 0, drauf: Boolean(tief) };
    if (tief) { E.y0 = oben1 - tief; E.unten = E.y0 - 0.3; } else if (art === "tafel") { E.y0 = DIELE; E.unten = DIELE - 0.27; } else {
      E.y0 = art === "dach" ? GRUND : art === "tram" ? -2.42 : oben1 - (art === "turm" ? 4.6 : 3.6); const L = art === "dach" ? (un < GRUND + 1.2 ? ["heu"] : ["heu", "brunnen", "kissen"]) : [{ tram: "heu", turm: "kissen", traum: "wolke2" }[art]]; E.n = L[Math.floor(S.x) % L.length];
      const [breit, hoch, vorn] = { heu: [2.05, 0.98, 0.36], brunnen: [2.2, 0.66, 0.42], kissen: [2.1, 1.0, 0.45], wolke2: [2.9, 1.2, 0] }[E.n]; E.breit = breit; E.vorn = vorn; E.unten = E.y0 + hoch - 0.3; if (E.n !== "brunnen") E.von = max(5, re - m + breit / 2 + 0.3);
    }
    E.faellt = clamp(Math.sqrt((oben1 - E.y0) / 14), 0.26, 0.62); S.schluss = E; return E;
  }
  // Was ihn auffängt, gibt unter ihm nach.
  const druck = (E) => { const u = state.zeit - state.endet - FAELLT - E.faellt; return E.drauf && u > 0 ? 0.15 * (1 - Math.exp(-u * 7) * cos(u * 22)) : 0; };
  const gedrueckt = (d) => (amEnde(d) >= 0 && state.grund === "boden" ? druck(schlussOrt(lauf())) : 0);
  function weichesMalen(E, vorne) {
    if (!E.n) return; const t = TEILE[E.n], b = E.breit, h = b * t[6] / t[5], f = LICHT[E.art].f, te = state.zeit - state.endet, x = E.m + E.von * (1 - min(1, te / 1.12)) ** 2, y = E.y0 - 0.03 + (te < 1.12 && E.n === "heu" ? 0.03 * abs(sin(te * 31)) : 0);
    if (!vorne) { if (E.art !== "traum") fleckSchatten(x, y + 0.05, b * 0.62, 0.55, 0.16); if (E.art === "turm") stueck("eiche", 150, 278, 1300, 440, x - b * 0.6, y + 0.06, x + b * 0.6, y - 0.3, [0.6, 0.64, 0.74]); teil(E.n, x, y, b, { f }); return; }
    if (!E.vorn) return; const s = 1 - E.vorn; fleck(E.n, 0, s, 1, 1, x - b / 2, y + h * E.vorn, x + b / 2, y + h * E.vorn, x + b / 2, y, x - b / 2, y, f);
  }

  function schere(x0, x1) { hinaus(); const a = Math.round(clamp(x0, 0, view.cssW) * view.dpr), b = Math.round(clamp(x1, 0, view.cssW) * view.dpr); gl.enable(gl.SCISSOR_TEST); gl.scissor(a, 0, max(0, b - a), canvas.height); }
  function schereAuf() { hinaus(); gl.disable(gl.SCISSOR_TEST); }

  function zeichnen() {
    if (!G || !gl || gl.isContextLost()) return; const S = lauf(); if (!S) return; hinauf(false);
    const figur = puppeMalen(S); gl.viewport(0, 0, canvas.width, canvas.height); masse[0] = view.cssW; masse[1] = view.cssH; gl.disable(gl.SCISSOR_TEST); gl.clearColor(0.05, 0.1, 0.2, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    ebene(1); sammeln(S, links() - 1.5, rechts() + 1.5); const a = max(0, kern.ortBei(max(0, links() - 3))), b = kern.ortBei(max(0, rechts() + 3)), jetzt = kern.ORTE[kern.ortBei(max(0, cam.x)) % 8], E = state.endet && state.grund === "boden" ? schlussOrt(S) : null, faellt = E && state.zeit - state.endet > FAELLT;
    // Zuerst alle Hintergründe, Ort neben Ort
    const X = (o) => view.anker + (kern.vonO(o) - cam.x) * view.U + ruckX(), B = FLIESST * view.U;
    for (let o = a; o <= b; o += 1) {
      const weit = o > a && offen(o), x0 = o === a ? 0 : X(o) + (weit ? B : 0), x1 = o === b ? view.cssW : X(o + 1) + (offen(o + 1) ? B : 0); dunstVon(kern.ORTE[o % 8]); if (weit) blende(o, X(o));
      if (x1 > 0 && x0 < view.cssW && x1 > x0) { schere(x0, x1); HINTEN[kern.ORTE[o % 8]](o); schereAuf(); }
    }
    for (let o = a; o <= b; o += 1) {
      const art = kern.ORTE[o % 8]; dunstVon(art); ebene(1);
      if (E && E.art === art) weichesMalen(E, false);
      if (art === "tafel") for (const s of nahe.boden) if (s.ort === art) gaeste(s);
      if (art === "tram") { const l = max(links(), kern.vonO(o)), r = min(rechts(), kern.vonO(o + 1)); if (r > l) strich(l, DRAHT, r, DRAHT, 0.03, [0.3, 0.33, 0.42]); let v = null; for (const s of nahe.boden) if (s.ort === art) { if (v && s.von - v.bis > 0.2) kupplung(v, s); v = s; } }
      malDinge(S, DAHINTER, art); if (E && figur && E.art === art) { if (faellt) figurMalen(); weichesMalen(E, true); }
      for (const s of nahe.boden) if (s.ort === art) BODEN[art](s); malDinge(S, DAVOR, art);
    }
    // Wer unten geht, geht vor den Häusern und der Feuerleiter, aber hinter Mauern und Wolken.
    const gasse = (o) => kern.ORTE[o % 8] === "dach" || kern.ORTE[o % 8] === "tram", frei = (o) => gasse(o - 1) && gasse(o);
    for (let o = a + 1; o <= b; o += 1) if (frei(o)) grenze(o);
    for (let o = a; o <= b; o += 1) if (gasse(o) && X(o) < view.cssW && X(o + 1) > 0) { dunstVon(kern.ORTE[o % 8]); ebene(1); schere(o === a ? 0 : X(o), o === b ? view.cssW : X(o + 1)); strassenleute(); schereAuf(); }
    for (let o = a + 1; o <= b; o += 1) if (!frei(o)) grenze(o); ebene(1); dunstVon(jetzt);
    // Nahe an einer Grenze liegt nur noch ein Fleck unter ihm: Auf Mauer und Wolken fällt kein langer Schatten.
    if (figur && !faellt) { const o = kern.ortBei(max(0, cam.x)), k = jetzt === "dach" ? weich((min(o ? cam.x - kern.vonO(o) : 9, kern.vonO(o + 1) - cam.x) - 0.9) / 1.2) : 0, da = E ? max(0, 1 - (state.zeit - state.endet) / 0.2) : 1; if (k * da > 0) schattenwurf(k * da); if (k < 1 && da > 0) fleckSchatten(opa.x + 0.02, hoehe(opa.x) + 0.01, 0.5, 0.35 * (1 - k) * da, 0.07); figurMalen(); } else if (!figur) opaErsatz();
    ebene(1); flockenMalen(); vordergrund(); fingerZeichen(); hinaus();
  }
  // Das Licht wechselt nicht auf einen Schlag, sondern über zwei Schritte an der Grenze.
  function lichtHier() {
    const x = max(0, cam.x), o = kern.ortBei(x), v = x - kern.vonO(o), n = kern.vonO(o + 1) - x, A = LICHT[kern.ORTE[o % 8]]; let N = A, k = 0; if (o > 0 && v < 1) { N = LICHT[kern.ORTE[(o - 1) % 8]]; k = 0.5 - v / 2; } else if (n < 1) { N = LICHT[kern.ORTE[(o + 1) % 8]]; k = 0.5 - n / 2; }
    for (const q of ["f", "kante", "warm", "rand"]) for (let i = 0; i < 4; i += 1) HIER[q][i] = lerp(A[q][i] ?? 0, N[q][i] ?? 0, k); return HIER;
  }
  const HIER = { f: [1, 1, 1, 1], kante: [0, 0, 0, 0], warm: [0, 0, 0, 0], rand: [0, 0, 0, 0] };
  function figurMalen() { const L = lichtHier(), d = 0.016 * view.U * view.dpr; hinaus(); KANTE[0] = d / G.puppe.W; KANTE[1] = d / G.puppe.H; KANTE[2] = d * 0.4 / G.puppe.W; KANTE[3] = -d / G.puppe.H; for (let i = 0; i < 3; i += 1) { KANTE_F[i] = L.kante[i]; WARM[i] = L.warm[i]; } opaBild(5, (x, y) => [opa.x + x, opa.y + y], L.f, 1); }
  // Der Mond steht hinter ihm: Sein Schatten fällt über die Ziegel nach vorn.
  function schattenwurf(k) { KANTE[0] = 0.01; KANTE[1] = 0.006; const p = opa.y; for (const s of nahe.boden) { if (s.bis < opa.x - 1.6 || s.von > opa.x + 1.2) continue; schere(T.x + s.von * T.u, T.x + s.bis * T.u); const y0 = s.h + 0.02; opaBild(4, (x, y) => [opa.x + x - y * 0.34, y0 - (y + p - s.h) * 0.3], [0.01, 0.03, 0.09], 0.42 * k); } schereAuf(); }
  // Fehlt sein Bild, geht wenigstens ein Nachthemd spazieren.
  function opaErsatz() { ebene(1); const x = cam.x, y = gehHoehe(x), n = Math.floor(x + 0.5), u = weich(x + 0.5 - n); strich(x, y + 0.9, n, y + 0.05, 0.12, [0.95, 0.74, 0.62]); strich(x, y + 0.9, n - 1 + 2 * u, y + 0.05 + 0.2 * sin(u * Math.PI), 0.12, [0.95, 0.74, 0.62]); viereck(x - 0.36, y + 0.45, x + 0.4, y + 0.45, x + 0.2, y + 1.65, x - 0.18, y + 1.65, [0.94, 0.94, 0.9]); strich(x, y + 1.45, x + 0.9, y + 1.45, 0.14, [0.94, 0.94, 0.9]); kreis(x + 0.08, y + 1.92, 0.27, 0.3, [0.95, 0.74, 0.62]); }
  // Ganz vorn: ein Hauch Dunkel an den Rändern
  function vordergrund() { schirm(); const w = view.cssW, h = view.cssH, f = lichtHier().rand, k = f[3] * (view.quer ? 1 : 0.62); verlauf(0, -h * 0.8, w, -h, f, 0, 0, k, k); verlauf(0, 0, w * 0.12, -h, f, k * 0.5, 0, 0, k * 0.5); verlauf(w * 0.9, 0, w, -h, f, 0, k * 0.4, k * 0.4, 0); }

  // In der Vorführung sieht man, welche Hand gerade tippt.
  const TIPPS = [];
  function tippZeichen(hand, x, y) { TIPPS.push({ hand, x, y, t: state.zeit }); if (TIPPS.length > 8) TIPPS.shift(); }
  const mitMaus = () => !window.matchMedia?.("(pointer: coarse)")?.matches;
  // Am Rechner ist es eine kleine Maus, deren Taste aufleuchtet.
  function mausZeichen() {
    const x = view.cssW / 2, y = -(view.cssH - 58), dunkel = [0.05, 0.08, 0.15], hell = [0.95, 0.93, 0.87], gold = [0.91, 0.62, 0.2];
    const oben = (r, h, f) => { kreis(x, y + h - r, r, r, f); kasten(x - r, y, x + r, y + h - r, f); }, unten = (r, h, f) => { kreis(x, y - h + r, r, r, f); kasten(x - r, y - h + r, x + r, y + 2, f); };
    schirm(); oben(19.5, 30.5, dunkel); unten(19.5, 30.5, dunkel); unten(17.5, 28.5, hell); oben(17.5, 28.5, hell);
    for (const p of TIPPS) if (state.zeit - p.t < 0.3) { const l = p.hand === TU.LINKS; schere(l ? 0 : x, l ? x : view.cssW); oben(17.5, 28.5, gold); schereAuf(); }
    kasten(x - 17.5, y - 11, x + 17.5, y + 2, hell); kasten(x - 17.5, y + 1.5, x + 17.5, y + 3.5, dunkel); kasten(x - 1, y + 2, x + 1, y + 28, dunkel);
  }
  function fingerZeichen() { if (state.demo && mitMaus()) { mausZeichen(); return; } schirm(); for (const p of TIPPS) { const t = state.zeit - p.t; if (t > 0.45) continue; const k = 1 - t / 0.45; kreis(p.x, -p.y, 14 + 26 * (1 - k), 14 + 26 * (1 - k), [1, 1, 1], 0.35 * k); } }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "auf") { const [id, hoehe = 1, laut = 1] = KLINGT[e.d.art] || ["schlafwandler.weg"]; ton(id, { hoehe, laut }, 0); } else if (e.art === "klemmt") { e.d.klemmt = state.zeit; ton("schlafwandler.klopf", { hoehe: 1.5, laut: 0.8 }); } else if (e.art === "leer") ton("schlafwandler.klopf", { laut: 0.55 }); else if (e.art === "ende") schluss(S, e);
    }
    S.ereignis.length = 0;
  }
  // Weich gelandet: Federn, Stroh, Wasser, Wolkenflocken oder etwas Staub
  function gelandet(E) {
    const y = E.unten + 0.1, o = { breit: 0.6, vx: 1.6, vy: 2.4, g: 0.7, l: 1.5 }; ton("schlafwandler.plumps"); cam.ruck = max(cam.ruck, 0.5);
    if (E.drauf && E.d.art === "schaf") ton("schlafwandler.schaf", { hoehe: 0.8 }, 0); else if (E.drauf) ton("schlafwandler.klapp", { hoehe: 1.8, laut: 0.6 }, 0);
    if (!E.n) flocken(12, E.m, E.y0 + 0.1, E.drauf && E.d.art === "schaf" ? [1, 0.95, 1] : STAUB, { breit: 0.6, r: 0.15, al: 0.45 }); else if (E.n === "wolke2") flocken(20, E.m, y + 0.2, [1, 0.95, 1], { breit: 0.9, vx: 1.2, vy: 1.4, r: 0.2, al: 0.6, g: 0.05 }); else if (E.n === "kissen") flocken(26, E.m, y, [0.98, 0.98, 1], { ...o, art: 1, r: 0.07, g: 0.3, al: 0.95 }); else if (E.n === "heu") flocken(26, E.m, y, [0.86, 0.72, 0.34], { ...o, art: 1, r: 0.09, al: 0.95 }); else flocken(30, E.m, y, [0.75, 0.88, 1], { ...o, art: 3, r: 0.045, vy: 3.4, g: 1.6, l: 0.9, al: 0.8 });
  }
  const ENDE_S = { boden: 2.35, stoss: 1.6, zeit: 0.06 };
  function schluss(S, e) {
    if (state.demo) { state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick / HZ; state.grund = e.grund; nachtKlang?.laut?.(0.25);
    // Was gerade zugeht, hört man auch.
    const zurueck = Boolean(e.d) && kommtZurueck(S), spaeter = zurueck ? 0.1 : 0; if (zurueck) { const [id, hoehe = 1, laut = 1] = KLINGT[e.d.art] || ["schlafwandler.weg"]; ton(id, { hoehe: hoehe * 0.84, laut }, 0); }
    if (e.grund === "boden") ton("schlafwandler.staunen", { verzoegerung: 0.55, laut: 0.9 }); else if (e.grund === "stoss") { ton("schlafwandler.klapp", { hoehe: 0.75, laut: 0.8, verzoegerung: spaeter }, 0); ton("schlafwandler.staunen", { verzoegerung: 0.16 + spaeter, laut: 0.9 }); }
    if (state.stumm || state.phase === "zuschauen") return; clearStep(); stepTimer = window.setTimeout(finish, 1000 * (ENDE_S[e.grund] || 2));
  }

  // ---------------------------------------------------------------------------
  // Handlungen und ihre Aufzeichnung
  // ---------------------------------------------------------------------------
  /*
   * Aufgezeichnet wird jedes Tippen. Ein Zug ist
   *   a   der Schritt, in dem es wirkt; im Multiplayer dazu 131072 × (Art + 4 ×
   *       Schritte davor) des vorigen Zugs, wenn er höchstens 63 Schritte alt
   *       ist – dort werden Züge, die innert 40 ms kommen, zu einem (live-spiel.js)
   *   b   dasselbe für den vorletzten Zug
   *   c   laufende Nummer × 4 + Art (kern.TU)
   */
  let liveMs = -9; const STELLE = 131072;
  function meldeZug(art) {
    if (state.phase !== "spiel" || state.stumm) return; const Tk = state.S.tick, nr = state.zugNr; state.zugNr += 1; const ort = { a: Tk, b: 0, c: nr * 4 + art }; aufnahme?.zug(state.S.punkte, ort);
    const V = state.zugVor; state.zugVor = [{ a: Tk, art }, V[0]]; const live = window.LernappLiveSpiel; if (!shell?.live || !live?.zug || !live.gestartet?.()) return;
    const mit = (v) => (v && Tk - v.a <= 63 ? 1 + v.art + 4 * (Tk - v.a) : 0), p = state.S.punkte, zug = { a: Tk + STELLE * mit(V[0]), b: mit(V[1]), c: ort.c };
    const ms = performance.now(); if (ms - liveMs < 2) window.setTimeout(() => live.zug(p, zug), 3); else { liveMs = ms; live.zug(p, zug); }
  }
  function nachSchritt(S) { ereignisse(S); if (!state.demo && S.punkte !== state.punkte) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); gegner?.takt(state.punkte); } }
  function handle(art) {
    // Wer einen Wimpernschlag nach dem Ende noch tippt, hat nicht «nicht», sondern zu spät getippt.
    if (state.phase === "spiel" && state.endet && state.zeit - state.endet < 0.6 && state.S.an?.hand === (art === TU.RECHTS ? 1 : 0)) state.S.nachher = true;
    if (state.phase !== "spiel" || state.endet || state.autopilot || !state.S) return false; const ok = kern.tu(state.S, art); if (ok) meldeZug(art); nachSchritt(state.S); return ok;
  }

  // ---------------------------------------------------------------------------
  // Hände: links und rechts, mit Fingern, Maus oder Tasten
  // ---------------------------------------------------------------------------
  // Finger tippen auf die linke oder rechte Bildhälfte. Bei der Maus zählt die
  // Taste, egal wo der Zeiger steht: links der Boden, rechts das Hindernis.
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  let zeigerArt = "";
  function griff(event, taste) {
    if (event.target.closest("button, a, input") || !canvas) return;
    if (state.phase === "bereit") { if (!shell.live && bereit) losGehts(); return; }
    if (state.phase !== "spiel") return; const [x, y] = ortIm(event), laeuft = !state.endet; handle(taste || (x < view.cssW / 2 ? TU.LINKS : TU.RECHTS)); if (laeuft) tippZeichen(0, x, y);
  }
  host.addEventListener("pointerdown", (event) => { zeigerArt = event.pointerType; if (zeigerArt !== "mouse" && !(event.button > 0)) griff(event); });
  // Die zweite Maustaste meldet sich nicht als pointerdown, solange die erste noch
  // unten ist, wohl aber als mousedown. Nach einem Finger ist mousedown nur sein Echo.
  host.addEventListener("mousedown", (event) => { if (zeigerArt === "mouse" && (event.button === 0 || event.button === 2)) griff(event, event.button === 2 ? TU.RECHTS : TU.LINKS); });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const TASTEN = { ArrowLeft: TU.LINKS, KeyA: TU.LINKS, ArrowRight: TU.RECHTS, KeyD: TU.RECHTS };
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return; const tag = document.activeElement?.tagName; if (tag === "INPUT" || tag === "TEXTAREA") return; const art = TASTEN[event.code];
    if (state.phase === "bereit") { if (event.repeat || shell.live || !bereit || !(art || event.code === "Space" || event.code === "Enter")) return; if (!art && (tag === "BUTTON" || tag === "A")) return; event.preventDefault(); losGehts(); return; }
    if (!art || state.phase !== "spiel") return; event.preventDefault(); if (!event.repeat) handle(art);
  });

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S; state.rest = min(state.rest + dt * HZ, 12);
    while (state.rest >= 1 && !S.aus) { state.rest -= 1; if (state.autopilot) for (const e of kern.pilot(S, state.autopilot)) if (kern.tu(S, e)) meldeZug(e); kern.schritt(S); nachSchritt(S); }
    if (S.aus) state.rest = 0;
  }
  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon. Still vorgespult: Zu sehen ist er erst
  // im Tram, dem vierten Ort. Dessen Bilder lädt demoLaden gleich nach den ersten.
  const DEMO_SAATEN = [5, 6, 7], DEMO_VON = 151, DEMO_BIS = 203, DEMO_BILDER = ["fahrt", "neon"]; let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length), demoDa = false;
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(DEMO_SAATEN[demoNr]))), P = kern.pilotNeu({ guete: "vorfuehrung", saat: 1 });
    for (let n = 0; n < 9000 && !S.aus && S.x < DEMO_VON; n += 1) { for (const e of kern.pilot(S, P)) kern.tu(S, e); kern.schritt(S); }
    S.ereignis.length = 0; state.demo = { S, P, rest: 0 }; anfang(S);
  }
  function demoTakt(dt) {
    if (!demoDa) return; if (!state.demo || state.demo.S.x > DEMO_BIS || state.demo.S.aus) demoNeu(); const D = state.demo; D.rest = min(D.rest + dt * HZ, 8);
    while (D.rest >= 1) { D.rest -= 1; for (const e of kern.pilot(D.S, D.P)) { kern.tu(D.S, e); tippZeichen(e, view.cssW * (e === TU.LINKS ? 0.2 : 0.8), view.cssH * 0.86); } kern.schritt(D.S); ereignisse(D.S); if (!state.demo) return; }
  }
  function anfang(S) { sammeln(S, S.x - 6, S.x + 12); cam.x = S.x; cam.y = blickHoehe(S.x); cam.ruck = 0; cam.sink = 0; TIPPS.length = 0; FLOCKEN.length = 0; for (const d of S.dinge) d.fest = auf(d, S.x) >= 1 ? 1 : 0; }
  function takt(dt) {
    state.zeit += dt; state.fahrt += dt * 0.55; if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt); else if (state.phase === "spiel" && !state.endet && !glWeg) spielTakt(dt);
    const S = lauf(); if (!S || !bereit) return; const rest = state.demo ? state.demo.rest : state.rest; cam.x = S.x + (S.aus ? 0 : clamp(rest, 0, 1) * kern.tempo(S.x) / HZ);
    sammeln(S, S.x - 6, S.x + 12); for (const d of S.dinge) { const p = auf(d, cam.x); if (p >= 1 && !d.fest) { d.fest = 1; angekommen(d); } else if (p <= 0) d.fest = 0; }
    // Fällt er, schaut man ihm nach.
    let ziel = 0; if (state.endet && state.grund === "boden") { const E = schlussOrt(S), te = state.zeit - state.endet; if (te > FAELLT) ziel = clamp(E.oben - E.unten - (view.quer ? 1.2 : 1.9), 0, 6) * weich((te - FAELLT) / (E.faellt + 0.12)); if (te > FAELLT + E.faellt && !S.gelandet) { S.gelandet = 1; gelandet(E); } if (te > NACH + KOMMT && !S.da && zuSpaet(S.an) && !E.drauf) { S.da = 1; angekommen(S.an); } } cam.sink = ziel;
    schrittKlang(S); cam.y = blickHoehe(cam.x) - cam.sink; cam.ruck = max(0, cam.ruck - dt * 2.6); zipTakt(min(dt, 0.03)); flockenTakt(dt);
  }
  function loop(now) { frame = window.requestAnimationFrame(loop); const roh = (now - last) / 1000, dt = clamp(roh, 0, 0.1); last = now; gueteTakt(roh); messen(); takt(dt); zeichnen(); }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Aus derselben Saat und denselben Tipps entsteht Schritt für Schritt derselbe Lauf.
  let zugListe = [], zugNaechster = 0, zugAnker = -1, zugErwartet = 0, gesehenBis = -Infinity;
  function zugAuspacken(z) {
    const nr = Math.floor(z.c / 4), art = z.c - nr * 4, a = z.a % STELLE, l = [], vor = (m, n) => { if (m > 0 && n >= zugErwartet) { const k = m - 1; l.push({ nr: n, art: k % 4, a: a - Math.floor(k / 4), t: z.t }); zugErwartet = n + 1; } };
    if (nr > zugErwartet) { vor(z.b || 0, nr - 2); vor(Math.floor(z.a / STELLE), nr - 1); } if (nr >= zugErwartet) { l.push({ nr, art, a, t: z.t }); zugErwartet = nr + 1; } return l;
  }
  function zuegeAnwenden() { const S = state.S; while (zugNaechster < zugListe.length && zugListe[zugNaechster].a <= S.tick) { const e = zugListe[zugNaechster]; zugNaechster += 1; if (e.art) { kern.tu(S, e.art); nachSchritt(S); } } }
  function zuschauSchritt() { zuegeAnwenden(); kern.schritt(state.S); nachSchritt(state.S); }
  function stummBis(f) { state.stumm = true; f(); state.stumm = false; anfang(state.S); state.punkte = state.S.punkte; shell.setCount(state.punkte); }
  function zuschauenTakt() {
    if (!zuschauer?.seit) return; const jetztMs = zuschauer.jetzt(); let spaet = false;
    for (const z of zuschauer.seit(gesehenBis, Infinity)) { gesehenBis = z.t; for (const e of zugAuspacken(z)) { zugListe.push(e); if (e.a < state.S.tick) spaet = true; } }
    // Kam ein Zug zu spät, wird der Lauf von vorn nachgerechnet.
    if (spaet) stummBis(() => { zugListe.sort((x, y) => x.nr - y.nr); const bis = state.S.tick; state.S = kern.neuerLauf(state.S.W); state.endet = 0; zugNaechster = 0; while (state.S.tick < bis && !state.S.aus) zuschauSchritt(); });
    while (zugAnker + 1 < zugListe.length && zugListe[zugAnker + 1].t <= jetztMs) zugAnker += 1;
    // Live gut eine Sekunde hinterher: Kommt ein Zug spät oder geht er verloren, bringt ihn erst der nächste mit –
    // mit weniger Abstand müsste von vorn gerechnet werden, und das Bild spränge.
    const anker = zugListe[zugAnker], verzug = zuschauer.live ? 66 : 2, genau = (anker ? anker.a + (jetztMs - anker.t) * (HZ / 1000) : jetztMs * (HZ / 1000)) - verzug, ziel = Math.floor(genau);
    if (ziel - state.S.tick > 200) stummBis(() => { for (let n = 0; n < 60000 && state.S.tick < ziel - 60 && !state.S.aus; n += 1) zuschauSchritt(); });
    for (let n = 0; n < 200 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt(); if (!state.S.aus) zuegeAnwenden();
    state.rest = clamp(genau - ziel, 0, 1); if (zuschauer.weiter?.() === false && state.S.aus) kulissenAus();
  }
  function zuschauenStarten() {
    if (!zuschauer?.lauf || !zuschauer.seit) return; if (!bereit) { ersteBilder?.then(zuschauenStarten); return; }
    startRun(); state.demo = null; state.phase = "zuschauen"; anfang(state.S); shell.setPhase("play");
    gesehenBis = -Infinity; zugListe = []; zugNaechster = 0; zugAnker = -1; zugErwartet = 0; zuschauer.los?.(); kulissenAn(); zuschauenTakt();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit" || !bereit) return; state.phase = "spiel"; state.demo = null; state.rest = 0; state.zeit = 0; ladeEl?.remove(); ladeEl = null; anfang(state.S);
    shell.setPhase("play"); gegner?.los(); aufnahme?.los(); meldeZug(TU.START); kulissenAn(); kids()?.vibrate?.(8);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro"); state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, zugNr: 0, zugVor: [], stumm: false });
    if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt slw-prompt", `${mitMaus() ? "Linke Maustaste" : "Links tippen"}: Der nächste Boden klappt ihm unter die Füsse. ${mitMaus() ? "Rechte Maustaste" : "Rechts tippen"}: Das nächste Hindernis ist weg. Beides nur kurz.`); shell.play.append(promptEl, buildPlatz()); view.cssW = 0;
    messen(); if (!gl) { feld.append(shell.el("p", "slw-fehlt", "Dieser Browser kann das Bild nicht zeichnen (WebGL 2 fehlt). Auf einem neueren Gerät klappt es.")); return; } if (!G && !glWeg) grafikBauen();
    if (demoDa) demoNeu(); else { ladeEl = shell.el("div", "slw-laden"); ladeEl.append(shell.el("div", "slw-balken")); feld.append(ladeEl); } last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  let ersteBilder = null;
  // Zuerst die Dächer und er; die Schaustücke kommen, während man schon spielt.
  function ladeRest() { ladeKette = [...ZUERST, ...DANACH].reduce((v, n) => v.then(() => ladeBild(datei(n))), ladeKette); return ladeKette; }
  let ladeKette = Promise.resolve();
  async function ladeErstes() {
    const balken = ladeEl?.firstChild; let da = 0; await Promise.all(ZUERST.map((n) => ladeBild(datei(n)).then(() => { da += 1; balken?.style.setProperty("--k", da / (ZUERST.length + DEMO_BILDER.length)); })));
    if (G) hinauf(true); bereit = true; demoLaden();
  }
  // Ab jetzt startet ein Tipp die Runde; die Vorführung wartet noch auf ihren Ort.
  async function demoLaden() {
    await Promise.all(DEMO_BILDER.map((n) => ladeBild(datei(n)))); if (G) hinauf(true); demoDa = true; ladeEl?.remove(); ladeEl = null; if (state.phase === "bereit") demoNeu(); ladeRest();
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Woran die Runde endete, in einer Zeile: welches Ding, und was mit dem Tippen war.
  const HEISST = { store: "Store", brett: "Brett", laden: "Fensterladen", kran: "Kranbalken", bruecke: "Zugbrücke", topf: "Blumentopf", kater: "Kater", waesche: "Wäsche", hahn: "Wetterhahn", tablett: "Kellner", wagen: "Servierwagen", torte: "Torte", leuchter: "Kronleuchter", blech: "Blech", leiter: "Leiter", schild: "Schild", buegel: "Stromabnehmer", zahn: "Zahnrad", zeiger: "Uhrzeiger", eule: "Eule", glocke: "Glocke", schaf: "Schaf", wolke: "Wolke", sichel: "Mondsichel", wecker: "Wecker", stern: "Stern" };
  function warum(S) { const d = S.an; return d ? `${HEISST[d.art]}: ${d.auf < -9 ? (S.nachher ? "zu spät" : "nicht") : kern.stand(d, S.x) === kern.STAND.GEHT ? "zu spät" : "zu früh"} getippt` : ""; }
  function finish() {
    if (state.phase === "zuschauen") return;
    if (state.phase === "ende") return; clearStep(); stopLoop(); kulissenAus();
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (state.phase === "spiel" && !state.S.aus) { kern.tu(state.S, TU.SCHLUSS); meldeZug(TU.SCHLUSS); state.grund = "zeit"; state.dauer = state.S.tick / HZ; }
    state.phase = "ende"; const S = state.S, punkte = S.punkte; state.punkte = punkte; const geist = aufnahme?.ende(gegner?.ende(punkte) || null) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({
      label: "Meter",
      points: punkte,
      detail: `${warum(S) ? `${warum(S)} · ` : ""}${Math.round(state.dauer || S.tick / HZ)} s`,
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Schlafwandler", area: "geschwindigkeit", accent: "#E8B45A", accentDark: "#1c3658", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "sleepWalker", fassung: "z1", zufall, zuege: true, einheit: "Meter", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "sleepWalker", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z1", zufall }) || null; }
  startRun(); ersteBilder = gl ? ladeErstes() : Promise.resolve(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const W = kern.neueWelt(() => 0); W.saat = state.S.W.saat; const l = []; for (let o = 0; l.length < n; o += 1) { const O = kern.ort(W, o); for (const d of O.dinge) l.push(`${d.art} ${d.k}`); for (const b of O.boden) l.push(`boden ${b.von} ${b.bis} ${b.h}`); } return l.slice(0, n).join("\n"); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappSchlafwandler = {
    K, kern, state, view, cam, takt, zeichnen, warum, offenheit, schlussOrt, losGehts, kursText, messen, handle, anfang, guete,
    bereit: () => bereit, lauf, opa, bilder: () => BILDER, warte: () => ladeRest().then(() => hinauf(true)), halte: (saat) => zufall.halte?.(saat), stopLoop,
    // Ein Bildpunkt lesen erzwingt das Zeichnen (für Zeitmessungen).
    fertigMalen: () => { const p = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); return p[0]; }, gl: () => gl,
    // Der eingebaute Pilot spielt (true, ein Name aus kern.GUETE oder { … }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    // Mitten in einen Ort springen (nur für Bilder und Prüfungen, nie im Spiel).
    springe(x) { const S = state.S; S.x = x; S.dinge = []; S.geladen = kern.ortBei(x) - 1; kern.schritt(S); anfang(S); },
  };
})();
