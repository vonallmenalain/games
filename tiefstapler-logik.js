/*
 * tiefstapler-logik.js – Die Regeln von Tiefstapler, ohne Bild.
 * ---------------------------------------------------------------------------
 * Ein Kartenspiel für zwei bis zehn: Vor jeder Person liegen zwölf Karten,
 * vier Spalten zu drei. Sie zeigen Höhen zwischen −2 (im See) und 12 (auf dem
 * Gipfel), und wer am Schluss am tiefsten liegt, gewinnt.
 *
 * Alles hängt nur an der Saat und den Zügen: Jedes Gerät am Tisch rechnet
 * daraus denselben Stand (tisch.js). Gewürfelt wird nur mit der Saat.
 *
 * Ein Zug ist ein kurzer Text, davor der Platz (a bis j):
 *
 *   O7    am Anfang der Runde: die Karte 7 aufdecken (zweimal je Person)
 *   T7    die oberste Karte der Ablage nehmen und gegen die Karte 7 tauschen
 *   Z     eine Karte vom Stapel ziehen
 *   S7    die gezogene gegen die Karte 7 tauschen
 *   W7    die gezogene ablegen und dafür die verdeckte Karte 7 aufdecken
 *   B     nach der Runde: bereit für die nächste
 *
 * Die Plätze der Karten: 0–3 die obere Reihe, 4–7 die mittlere, 8–11 die
 * untere. Was nicht passt, ändert nichts (zug gibt false zurück).
 */
(() => {
  "use strict";

  const SPALTEN = 4;
  const REIHEN = 3;
  const KARTEN = SPALTEN * REIHEN;
  const MAX = 10;
  // Die Karten eines Spiels: 150 Stück.
  const SATZ = [[-2, 5], [-1, 10], [0, 15], ...Array.from({ length: 12 }, (_, i) => [i + 1, 10])];
  const MITTEL = SATZ.reduce((s, [w, n]) => s + w * n, 0) / SATZ.reduce((s, [, n]) => s + n, 0);

  // Ein kleiner Zufall aus Zahlen: dieselben Zahlen, dieselbe Folge.
  function zufallAus(...zahlen) {
    let h = 2166136261;
    for (const z of zahlen) {
      let x = Number(z) >>> 0;
      for (let i = 0; i < 4; i += 1) { h = Math.imul(h ^ (x & 255), 16777619); x >>>= 8; }
    }
    let a = h >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function mische(liste, zufall) {
    for (let i = liste.length - 1; i > 0; i -= 1) {
      const j = Math.floor(zufall() * (i + 1));
      [liste[i], liste[j]] = [liste[j], liste[i]];
    }
    return liste;
  }

  function neu({ saat = 0, anzahl = 2, regel = "100" } = {}) {
    const n = Math.max(2, Math.min(MAX, Number(anzahl) || 2));
    const s = {
      spiel: "tiefstapler", n, saat: Number(saat) >>> 0, ziel: Number(regel) || 0,
      runde: 0, punkte: Array(n).fill(0), verlauf: [], phase: "", am: -1, beginnt: -1,
      karten: [], stapel: [], ablage: [], hand: null, schluss: -1, gemischt: 0,
      bereit: [], ende: false, letzter: null, nr: 0,
    };
    geben(s);
    return s;
  }

  function geben(s) {
    s.runde += 1;
    s.gemischt = 0;
    const stapel = [];
    // Ab neun Personen ein zweites Kartenspiel: Eines gäbe die Karten nicht her.
    const saetze = s.n > 8 ? 2 : 1;
    for (let k = 0; k < saetze; k += 1) SATZ.forEach(([w, anzahl]) => { for (let i = 0; i < anzahl; i += 1) stapel.push(w); });
    mische(stapel, zufallAus(s.saat, s.runde, 1));
    s.karten = Array.from({ length: s.n }, () => Array.from({ length: KARTEN }, () => ({ w: stapel.pop(), offen: false, weg: false })));
    s.ablage = [stapel.pop()];
    s.stapel = stapel;
    s.hand = null;
    s.schluss = -1;
    s.bereit = [];
    s.phase = "aufdecken";
    s.am = -1;
  }

  const offene = (reihe) => reihe.filter((k) => k.offen && !k.weg).length;
  const verdeckte = (reihe) => reihe.filter((k) => !k.offen && !k.weg).length;
  const summe = (reihe) => reihe.reduce((t, k) => t + (k.offen && !k.weg ? k.w : 0), 0);

  // Wer gerade etwas tun muss.
  function dran(s) {
    if (s.phase === "aufdecken") return s.karten.map((r, i) => (offene(r) < 2 ? i : -1)).filter((i) => i >= 0);
    if (s.phase === "zug") return [s.am];
    if (s.phase === "runde") return s.karten.map((_, i) => i).filter((i) => !s.bereit.includes(i));
    return [];
  }

  // Ist der Stapel leer, wird die Ablage gemischt – die oberste bleibt liegen.
  function nachlegen(s) {
    if (s.stapel.length) return;
    const oben = s.ablage.pop();
    s.gemischt += 1;
    s.stapel = mische(s.ablage, zufallAus(s.saat, s.runde, 100 + s.gemischt));
    s.ablage = [oben];
  }

  // Drei gleiche offene Karten in einer Spalte sind weg.
  function spaltePruefen(s, sitz, spalte) {
    const reihe = s.karten[sitz];
    const drei = [0, 1, 2].map((r) => reihe[r * SPALTEN + spalte]);
    if (drei.some((k) => k.weg || !k.offen) || drei.some((k) => k.w !== drei[0].w)) return false;
    drei.forEach((k) => { k.weg = true; s.ablage.push(k.w); });
    return true;
  }

  function zug(s, text) {
    const t = /^([a-j])([OTSWZB])(\d{1,2})?$/.exec(String(text || ""));
    if (!t || s.ende) return false;
    const sitz = t[1].charCodeAt(0) - 97;
    const art = t[2];
    const i = t[3] === undefined ? -1 : Number(t[3]);
    if (sitz >= s.n || !dran(s).includes(sitz)) return false;
    const reihe = s.karten[sitz];
    const karte = i >= 0 ? reihe[i] : null;
    if ("OTSW".includes(art) ? !karte || karte.weg : i >= 0) return false;
    const fertig = (mehr = {}) => { s.nr += 1; s.letzter = { sitz, art, i, ...mehr }; return true; };

    if (s.phase === "aufdecken") {
      if (art !== "O" || karte.offen) return false;
      karte.offen = true;
      fertig();
      if (!dran(s).length) {
        // Die erste Runde beginnt, wer am meisten zeigt; danach, wer die
        // letzte beendet hat.
        if (s.beginnt < 0) {
          const summen = s.karten.map(summe);
          s.beginnt = summen.indexOf(Math.max(...summen));
        }
        s.am = s.beginnt;
        s.phase = "zug";
      }
      return true;
    }
    if (s.phase === "runde") {
      if (art !== "B") return false;
      s.bereit.push(sitz);
      fertig();
      if (s.bereit.length >= s.n) geben(s);
      return true;
    }

    if (art === "Z") {
      if (s.hand !== null) return false;
      nachlegen(s);
      s.hand = s.stapel.pop();
      return fertig();
    }
    let raus = null;
    if (art === "T") {
      if (s.hand !== null) return false;
      raus = karte.w;
      karte.w = s.ablage.pop();
      karte.offen = true;
    } else if (art === "S") {
      if (s.hand === null) return false;
      raus = karte.w;
      karte.w = s.hand;
      karte.offen = true;
      s.hand = null;
    } else if (art === "W") {
      if (s.hand === null || karte.offen) return false;
      raus = s.hand;
      s.hand = null;
      karte.offen = true;
    } else return false;
    s.ablage.push(raus);
    const dreier = spaltePruefen(s, sitz, i % SPALTEN);
    fertig({ dreier });
    if (!verdeckte(reihe) && s.schluss < 0) { s.schluss = sitz; s.letzter.schluss = true; }
    s.am = (s.am + 1) % s.n;
    if (s.am === s.schluss) abrechnen(s);
    return true;
  }

  // Die Runde ist um: alles aufdecken, Dreier weg, zählen. Wer sie beendet
  // hat und nicht allein am tiefsten liegt, zählt doppelt.
  function abrechnen(s) {
    s.karten.forEach((reihe, sitz) => {
      reihe.forEach((k) => { if (!k.weg) k.offen = true; });
      for (let c = 0; c < SPALTEN; c += 1) spaltePruefen(s, sitz, c);
    });
    const roh = s.karten.map(summe);
    const mein = roh[s.schluss];
    const doppelt = mein > 0 && roh.some((p, i) => i !== s.schluss && p <= mein);
    const zahl = roh.map((p, i) => (doppelt && i === s.schluss ? p * 2 : p));
    s.verlauf.push({ punkte: zahl, schluss: s.schluss, doppelt });
    s.punkte = s.punkte.map((p, i) => p + zahl[i]);
    s.beginnt = s.schluss;
    s.am = -1;
    s.bereit = [];
    if (!s.ziel || s.punkte.some((p) => p >= s.ziel)) { s.phase = "ende"; s.ende = true; } else s.phase = "runde";
  }

  // Der Schluss: wenig ist gut; gleich viel heisst derselbe Platz.
  function plaetze(s) {
    return s.punkte.map((p, sitz) => ({ sitz, punkte: p, platz: 1 + s.punkte.filter((x) => x < p).length }))
      .sort((x, y) => x.platz - y.platz || x.sitz - y.sitz);
  }

  // ---------------------------------------------------------------------------
  // Der Computer: schaut, wo eine Karte am meisten bringt. Er sieht nur, was
  // alle sehen.
  // ---------------------------------------------------------------------------
  const geschaetzt = (k) => (k.weg ? 0 : k.offen ? k.w : MITTEL);

  // Was es bringt, den Wert w auf den Platz i zu legen (in Punkten).
  function gewinn(reihe, i, w) {
    const k = reihe[i];
    if (k.weg) return -99;
    const c = i % SPALTEN;
    const andere = [0, 1, 2].map((r) => r * SPALTEN + c).filter((j) => j !== i).map((j) => reihe[j]);
    const gleich = andere.filter((a) => a.offen && a.w === w).length;
    if (gleich === 2) return geschaetzt(k) + 2 * w;
    let g = geschaetzt(k) - w;
    // Ein Paar, aus dem ein Dreier werden kann, ist bei hohen Karten viel
    // wert; eines aufzubrechen kostet.
    if (gleich === 1 && w > 2) g += w * 0.45;
    if (k.offen && k.w > 2 && andere.some((a) => a.offen && a.w === k.w)) g -= k.w * 0.45;
    if (!k.offen) g += 0.3;
    return g;
  }

  function computer(s, sitz) {
    const p = String.fromCharCode(97 + sitz);
    const reihe = s.karten[sitz];
    const zufall = zufallAus(s.saat, s.runde, s.nr, sitz, 7);
    const zu = reihe.map((k, i) => (!k.offen && !k.weg ? i : -1)).filter((i) => i >= 0);
    if (s.phase === "aufdecken") return `${p}O${zu[Math.floor(zufall() * zu.length)]}`;
    if (s.phase === "runde") return `${p}B`;
    if (s.phase !== "zug" || s.am !== sitz) return null;

    // Die Runde zu beenden lohnt sich nur, wenn die anderen höher liegen.
    const andere = s.karten.map((r, i) => (i === sitz ? Infinity : r.reduce((t, k) => t + geschaetzt(k), 0)));
    const beste = Math.min(...andere);
    const nachher = (i, w) => reihe.reduce((t, k, j) => t + (j === i ? w : geschaetzt(k)), 0);
    const beendet = (i) => s.schluss < 0 && zu.length === 1 && zu[0] === i;
    const wahl = (w) => {
      let gut = null;
      reihe.forEach((k, i) => {
        if (k.weg) return;
        let g = gewinn(reihe, i, w);
        if (beendet(i)) g += nachher(i, w) < beste - 2 ? 6 : -12;
        if (!gut || g > gut.g) gut = { i, g };
      });
      return gut;
    };
    if (s.hand === null) {
      const oben = s.ablage[s.ablage.length - 1];
      const w = wahl(oben);
      return w.g >= (oben <= 3 ? 1.5 : 4) ? `${p}T${w.i}` : `${p}Z`;
    }
    const w = wahl(s.hand);
    // Die letzte verdeckte nur aufdecken, wenn es passt – sonst lieber eine
    // offene tauschen, die wenig kostet.
    const aufdecken = zu.length === 1 && s.schluss < 0 && nachher(zu[0], MITTEL) >= beste - 2 ? -6 : 0.4;
    if (w.g > aufdecken) return `${p}S${w.i}`;
    return `${p}W${zu[Math.floor(zufall() * zu.length)]}`;
  }

  window.TiefstaplerLogik = { SPALTEN, REIHEN, KARTEN, MAX, SATZ, neu, zug, dran, plaetze, computer, summe, offene, verdeckte, zufallAus, mische };
})();
