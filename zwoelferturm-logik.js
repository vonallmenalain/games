/*
 * zwoelferturm-logik.js – Die Regeln von Zwölferturm, ohne Bild.
 * ---------------------------------------------------------------------------
 * Ein Kartenspiel für zwei bis zehn: In der Mitte wachsen vier Türme, Stock
 * um Stock von 1 bis 12. Jede Person hat einen Vorrat, von dem nur die oberste
 * Karte offen liegt – wer ihn zuerst verbaut hat, gewinnt.
 *
 * Alles hängt nur an der Saat und den Zügen: Jedes Gerät am Tisch rechnet
 * daraus denselben Stand (tisch.js).
 *
 * Ein Zug ist ein kurzer Text, davor der Platz (a bis j):
 *
 *   H23   die Karte 2 der Hand (0–4) auf den Turm 3 (0–3)
 *   V3    die oberste Karte des Vorrats auf den Turm 3
 *   A13   die oberste Karte des eigenen Ablagestapels 1 (0–3) auf den Turm 3
 *   E21   die Karte 2 der Hand auf den eigenen Ablagestapel 1 – damit ist der
 *         Zug zu Ende
 *
 * Der Joker (0) ist jeder Stock. Sind alle fünf Handkarten verbaut, gibt es
 * sofort fünf neue; sonst wird die Hand am Ende des Zugs aufgefüllt (so kann
 * man schon überlegen, während die anderen spielen).
 */
(() => {
  "use strict";

  const TUERME = 4;
  const ABLAGEN = 4;
  const HAND = 5;
  const HOCH = 12;
  const MAX = 10;
  const SATZ = 162; // zwölfmal 1 bis 12, achtzehn Joker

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

  // Ein Kartenspiel dazu. u ist die Nummer der Karte: So erkennt das Bild sie
  // wieder, wenn sie wandert.
  function satzDazu(s) {
    const neu = [];
    for (let w = 1; w <= HOCH; w += 1) for (let i = 0; i < 12; i += 1) neu.push({ u: (s.u += 1), w });
    for (let i = 0; i < 18; i += 1) neu.push({ u: (s.u += 1), w: 0 });
    s.saetze += 1;
    return neu;
  }

  function neu({ saat = 0, anzahl = 2, regel = "15" } = {}) {
    const n = Math.max(2, Math.min(MAX, Number(anzahl) || 2));
    const vorrat = Math.max(3, Math.min(30, Number(regel) || 15));
    const s = {
      spiel: "zwoelferturm", n, saat: Number(saat) >>> 0, gross: vorrat, u: 0, saetze: 0,
      vorrat: [], hand: [], ablagen: [], tuerme: Array.from({ length: TUERME }, () => []),
      stapel: [], fertig: [], gemischt: 0, am: 0, phase: "zug", ende: false, sieger: -1, letzter: null, nr: 0,
    };
    // So viele Kartenspiele, dass nach dem Geben noch gut gezogen werden kann.
    const noetig = Math.max(1, Math.ceil((n * (vorrat + HAND) + 40) / SATZ));
    let karten = [];
    for (let k = 0; k < noetig; k += 1) karten = karten.concat(satzDazu(s));
    const zufall = zufallAus(s.saat, 1);
    mische(karten, zufall);
    s.stapel = karten;
    for (let i = 0; i < n; i += 1) {
      s.vorrat.push(s.stapel.splice(-vorrat));
      s.hand.push([]);
      s.ablagen.push(Array.from({ length: ABLAGEN }, () => []));
    }
    for (let i = 0; i < n; i += 1) auffuellen(s, i);
    s.am = Math.floor(zufall() * n);
    return s;
  }

  function ziehen(s) {
    if (!s.stapel.length) {
      // Die fertigen Türme werden neu gemischt; gibt es keine, kommt ein
      // frisches Kartenspiel dazu – stecken bleibt niemand.
      s.gemischt += 1;
      const neue = s.fertig.length ? s.fertig.map(({ u, w }) => ({ u, w })) : satzDazu(s);
      s.fertig = [];
      s.stapel = mische(neue, zufallAus(s.saat, 100 + s.gemischt));
    }
    return s.stapel.pop();
  }
  function auffuellen(s, sitz) {
    let neue = 0;
    while (s.hand[sitz].length < HAND) { s.hand[sitz].push(ziehen(s)); neue += 1; }
    return neue;
  }

  const dran = (s) => (s.ende ? [] : [s.am]);
  // Welchen Stock der Turm als Nächstes braucht.
  const braucht = (s, t) => s.tuerme[t].length + 1;
  const passt = (s, karte, t) => Boolean(karte) && (karte.w === 0 || karte.w === braucht(s, t));
  const oben = (liste) => liste[liste.length - 1] || null;

  function zug(s, text) {
    const t = /^([a-j])(?:V([0-3])|([HE])([0-4])([0-3])|A([0-3])([0-3]))$/.exec(String(text || ""));
    if (!t || s.ende) return false;
    const sitz = t[1].charCodeAt(0) - 97;
    if (sitz !== s.am) return false;
    const hand = s.hand[sitz];
    const melde = (mehr) => { s.nr += 1; s.letzter = { sitz, ...mehr }; };

    if (t[3] === "E") {
      const i = Number(t[4]);
      const j = Number(t[5]);
      if (!hand[i]) return false;
      const [karte] = hand.splice(i, 1);
      s.ablagen[sitz][j].push(karte);
      auffuellen(s, sitz);
      melde({ art: "E", karte, i, j });
      s.am = (s.am + 1) % s.n;
      return true;
    }
    let karte = null;
    let turm = -1;
    let art = "";
    let von = 0;
    if (t[3] === "H") {
      art = "H"; von = Number(t[4]); turm = Number(t[5]);
      if (!passt(s, hand[von], turm)) return false;
      [karte] = hand.splice(von, 1);
    } else if (t[2] !== undefined) {
      art = "V"; turm = Number(t[2]);
      if (!passt(s, oben(s.vorrat[sitz]), turm)) return false;
      karte = s.vorrat[sitz].pop();
    } else {
      art = "A"; von = Number(t[6]); turm = Number(t[7]);
      const ab = s.ablagen[sitz][von];
      if (!passt(s, oben(ab), turm)) return false;
      karte = ab.pop();
    }
    const stock = braucht(s, turm);
    s.tuerme[turm].push({ ...karte, als: stock });
    let voll = null;
    if (stock === HOCH) {
      voll = s.tuerme[turm];
      s.fertig.push(...voll);
      s.tuerme[turm] = [];
    }
    melde({ art, karte, von, turm, stock, voll: Boolean(voll) });
    if (art === "V" && !s.vorrat[sitz].length) {
      s.ende = true; s.phase = "ende"; s.sieger = sitz; s.am = -1;
      return true;
    }
    if (!hand.length) { auffuellen(s, sitz); s.letzter.fuenf = true; }
    return true;
  }

  // Der Schluss: wer den Vorrat verbaut hat, vor denen mit den wenigsten
  // Karten; gleich viele heisst derselbe Platz.
  function plaetze(s) {
    const rest = s.vorrat.map((v) => v.length);
    return rest.map((p, sitz) => ({ sitz, punkte: p, platz: 1 + rest.filter((x) => x < p).length }))
      .sort((x, y) => x.platz - y.platz || x.sitz - y.sitz);
  }

  // ---------------------------------------------------------------------------
  // Der Computer: zuerst der Vorrat, dann alles, was ihm den Weg dorthin baut.
  // Er sieht nur, was alle sehen, und seine eigene Hand.
  // ---------------------------------------------------------------------------
  function computer(s, sitz) {
    if (s.ende || s.am !== sitz) return null;
    const p = String.fromCharCode(97 + sitz);
    const hand = s.hand[sitz];
    const ab = s.ablagen[sitz];
    const spitze = oben(s.vorrat[sitz]);
    const TS = [0, 1, 2, 3];
    // 1. Der Vorrat geht, wenn er geht.
    for (const t of TS) if (spitze && passt(s, spitze, t) && spitze.w !== 0) return `${p}V${t}`;
    if (spitze?.w === 0) {
      // Der Joker im Vorrat: auf den höchsten Turm.
      const t = [...TS].sort((x, y) => s.tuerme[y].length - s.tuerme[x].length)[0];
      return `${p}V${t}`;
    }
    // 2. Der Weg zum Vorrat: ein Turm, dem nur Stöcke fehlen, die ich habe.
    const quellen = (w) => {
      for (let j = 0; j < ABLAGEN; j += 1) if (oben(ab[j])?.w === w) return `A${j}`;
      const i = hand.findIndex((k) => k.w === w);
      return i >= 0 ? `H${i}` : "";
    };
    let weg = null;
    if (spitze) {
      for (const t of TS) {
        let joker = hand.filter((k) => k.w === 0).length;
        let jokerNoetig = 0;
        let geht = braucht(s, t) < spitze.w;
        for (let w = braucht(s, t); w < spitze.w && geht; w += 1) {
          if (quellen(w)) continue;
          if (joker > 0) { joker -= 1; jokerNoetig += 1; } else geht = false;
        }
        if (geht && (!weg || jokerNoetig < weg.jokerNoetig)) weg = { t, jokerNoetig };
      }
    }
    if (weg) {
      const q = quellen(braucht(s, weg.t)) || `H${hand.findIndex((k) => k.w === 0)}`;
      return `${p}${q}${weg.t}`;
    }
    // 3. Sonst bauen, was passt – ausser es dient vor allem der Nächsten.
    const naechste = oben(s.vorrat[(sitz + 1) % s.n]);
    const gefaehrlich = (t) => naechste && naechste.w !== 0 && braucht(s, t) + 1 === naechste.w;
    for (let j = 0; j < ABLAGEN; j += 1) for (const t of TS) {
      const k = oben(ab[j]);
      if (k && k.w !== 0 && passt(s, k, t) && !gefaehrlich(t)) return `${p}A${j}${t}`;
    }
    for (let i = 0; i < hand.length; i += 1) for (const t of TS) {
      if (hand[i].w !== 0 && passt(s, hand[i], t) && !gefaehrlich(t)) return `${p}H${i}${t}`;
    }
    // 4. Ablegen: auf dieselbe Zahl, sonst eine tiefere auf eine höhere,
    // sonst auf einen leeren Stapel, sonst auf den kleinsten Schaden.
    let gut = null;
    hand.forEach((k, i) => {
      if (k.w === 0) return;
      for (let j = 0; j < ABLAGEN; j += 1) {
        const o = oben(ab[j]);
        let wert;
        if (!o) wert = 4 + k.w * 0.1;
        else if (o.w === k.w) wert = 9;
        else if (o.w === k.w + 1) wert = 8;
        else if (o.w > k.w) wert = 3 - (o.w - k.w) * 0.2;
        else wert = -ab[j].length - (k.w - o.w) * 0.1;
        if (!gut || wert > gut.wert) gut = { i, j, wert };
      }
    });
    if (!gut) gut = { i: 0, j: 0 };
    return `${p}E${gut.i}${gut.j}`;
  }

  window.ZwoelferturmLogik = { TUERME, ABLAGEN, HAND, HOCH, MAX, SATZ, neu, zug, dran, plaetze, computer, braucht, passt, oben, zufallAus, mische };
})();
