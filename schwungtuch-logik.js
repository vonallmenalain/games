/*
 * schwungtuch-logik.js – Schwungtuch: das Spiel ohne Bild.
 * ---------------------------------------------------------------------------
 * Vier Kinder halten ein grosses Tuch, jede eine Ecke. Was darauf liegt,
 * kullert dorthin, wo das Tuch tief ist – und das bestimmen immer alle vier
 * zusammen. Ziehen alle gleichzeitig hoch, fliegt alles zu den Sternen
 * («Schwung»).
 *
 * Das Tuch ist hier eine einfache, glatte Fläche: x und y von -1 bis 1, vorne
 * (y = 1) sitzt Tablet a. Die Ecken sind die Plätze: 0 vorne links, 1 vorne
 * rechts, 2 hinten rechts, 3 hinten links – vom Tablet b aus gesehen also
 * vorne links und vorne rechts. Wie es schwingt und Falten wirft, rechnet
 * jedes Tablet für sich (schwungtuch.js).
 *
 * Läuft im Browser und in Node (scripts/pruefen.mjs): kein document, kein
 * Zufall ausser dem aus der Saat. Was hier stehen muss: vier.js.
 */
(() => {
  "use strict";
  const K = window.LernappVierKern;
  const { klemm, misch } = K;

  const EX = [-1, 1, 1, -1];
  const EY = [1, 1, -1, -1];
  const DURCH = 0.08;           // so weit hängt das Tuch in der Mitte durch
  const G = 4.2;                // wie schnell das Gefälle zieht
  const FALL = 7;               // die Schwerkraft in der Luft
  const SCHWUNG = 8.6;          // so schnell fliegt, was alle zusammen werfen

  // Was auf dem Tuch liegen kann. haft: So steil muss es sein, bis es rollt.
  const KUEKEN = 0, FLAMINGO = 1, PINGUIN = 2, PAPAGEI = 3, EI = 4, IGEL = 5, TROPFEN = 6, KUH = 7, DRACHENEI = 8, DRACHE = 9, LICHTER = 10;
  const KULLER = {
    [KUEKEN]: { r: 0.13, bremse: 1.15, zug: 1 },
    [FLAMINGO]: { r: 0.13, bremse: 1.15, zug: 1 },
    [PINGUIN]: { r: 0.13, bremse: 0.95, zug: 1.08 },
    [PAPAGEI]: { r: 0.13, bremse: 1.15, zug: 1 },
    [EI]: { r: 0.14, bremse: 1.3, zug: 0.85 },
    [IGEL]: { r: 0.14, bremse: 0.7, zug: 1.45, haft: 0.13 },
    [TROPFEN]: { r: 0.08, bremse: 1.1, zug: 1 },
    [KUH]: { r: 0.32, bremse: 2, zug: 0.55 },
    [DRACHENEI]: { r: 0.24, bremse: 1.25, zug: 0.8 },
    [DRACHE]: { r: 0.2, bremse: 1.5, zug: 0.75 },
    [LICHTER]: { r: 0.17, bremse: 1.9, zug: 0.9 },
  };
  // Ein Ding: [Nummer, Art, x, y, vx, vy, Höhe über dem Tuch, vz, Zustand, Uhr, Mass]
  const NR = 0, ART = 1, X = 2, Y = 3, VX = 4, VY = 5, A = 6, VZ = 7, ZU = 8, UHR = 9, MASS = 10;
  const DA = 0, FORT = 1, WEG = 2;       // auf dem Tuch · holt der Pelikan · fliegt davon
  const HOLT = 2.5;                      // so lange braucht der Pelikan
  // Ein Nest: [Kante, Versatz, Sorte, Zahl, Sicht] – Kante 0 vorne, 1 rechts,
  // 2 hinten, 3 links; Sicht 0 beide, 1 nur Tablet a, 2 nur Tablet b.
  const LAUB = 5, BLUME = 6;
  const WURFKREIS = 0.48;                // nur von hier aus fliegen die Lichter in den Himmel

  const etappen = [
    { name: "Erste Küken", symbol: "\u{1F423}", satz: "e-kueken", art: "heim", zeit: [38, 80], zugleich: 1 },
    { name: "Vier Mamas", symbol: "\u{1F9A9}", satz: "e-mamas", art: "heim", zeit: [55, 125], zugleich: 2 },
    { name: "Sonnen-Eier", symbol: "\u{1F95A}", satz: "e-eier", art: "eier", zeit: [45, 95], zugleich: 2 },
    { name: "Sterne pflücken", symbol: "\u2B50", satz: "e-sterne", art: "sterne", zeit: [42, 85], zugleich: 1 },
    { name: "Wer sitzt im Busch?", symbol: "\u{1F333}", satz: "e-busch", art: "heim", zeit: [44, 95], zugleich: 1, abend: 0 },
    { name: "Bienen und Igel", symbol: "\u{1F994}", satz: "e-bienen", art: "heim", zeit: [52, 100], zugleich: 2 },
    { name: "Durstige Blumen", symbol: "\u{1F33B}", satz: "e-blumen", art: "blumen", zeit: [55, 120], zugleich: 0 },
    { name: "Überraschung!", symbol: "\u{1F381}", satz: "e-kuh", art: "heim", zeit: [50, 110], zugleich: 2 },
    { name: "Das Riesenei", symbol: "\u{1F409}", satz: "e-drache", art: "drache", zeit: [44, 80], zugleich: 1 },
    { name: "Sternennacht", symbol: "\u{1F30C}", satz: "e-nacht", art: "nacht", zeit: [44, 95], zugleich: 3 },
  ];

  const saetze = {
    "e-kueken": "Haltet jede eine Ecke! Rollt das Küken zu seiner Mama.",
    "e-mamas": "Vier Mamas warten. Jedes Küken will zu seiner eigenen!",
    "e-eier": "Haltet die Eier in der Sonne, bis sie schlüpfen!",
    "e-sterne": "Rollt den Pinguin unter den Stern. Dann alle zusammen: hoch!",
    "e-busch": "Die Mamas verstecken sich. Sagt den anderen, was ihr seht!",
    "e-bienen": "Sitzt eine Biene auf deiner Ecke? Schüttel sie weg!",
    "e-blumen": "Fangt den Regen und giesst die durstige Blume!",
    "e-kuh": "Heute stimmt etwas nicht. Schaut gut nach oben!",
    "e-drache": "Ein Riesenei! Haltet es warm, auch wenn der Wind bläst.",
    "e-nacht": "Werft alle Lichter zurück in den Himmel!",
    "festhalten": "Haltet eure Ecke gut fest!",
    "alle-hoch": "Und jetzt alle zusammen: tief und hoch!",
    "kuh-da": "Huch, eine Kuh! Alle zusammen: hoch!",
    "kuh-weg": "Die Kuh fliegt über den Mond!",
    "drache-da": "Ein Drachenbaby! Es möchte fliegen lernen. Alle hoch!",
    "zelt": "Alle ganz hoch! Und jetzt schnell unter das Tuch!",
  };

  // Die Sonne, die Wolke und der Wind hängen nur an der Zeit – sie müssen
  // nicht über die Leitung.
  const wandert = (p, t, weit = 0.5, tempo = 1) => {
    const s = (t / 1000) * tempo;
    return [Math.sin(s * 0.31 + p.dreh) * weit, Math.sin(s * 0.23 + p.dreh * 2.3 + 1) * weit];
  };
  const WIND_ALLE = 7.5, WIND_VOR = 1.6, WIND_LANG = 2.6;
  function wind(p, t) {
    if (p.art !== "drache") return null;
    const s = t / 1000 - 6;
    if (s < 0) return null;
    const n = Math.floor(s / WIND_ALLE);
    const r = s - n * WIND_ALLE;
    if (r > WIND_VOR + WIND_LANG) return null;
    return { von: p.wind[n % p.wind.length], blaest: r > WIND_VOR, f: r <= WIND_VOR ? r / WIND_VOR : (r - WIND_VOR) / WIND_LANG };
  }

  function plan({ etappe, saat, leute }) {
    const rnd = K.zufall(saat * 31 + etappe * 7 + 5);
    const e = etappen[etappe];
    const p = { etappe, saat, leute, art: e.art, zeit: e.zeit, zugleich: e.zugleich, dreh: Math.round(rnd() * 628) / 100, folge: [], nester: [] };
    const kanten = K.mischen([0, 1, 2, 3], rnd);
    const versatz = () => Math.round((rnd() - 0.5) * 50) / 100;
    // Alle Kanten kommen vor, nie zweimal hintereinander dieselbe.
    const reihum = (n) => { const l = []; while (l.length < n) { const m = K.mischen([0, 1, 2, 3], rnd); if (m[0] === l[l.length - 1]) m.reverse(); l.push(...m); } return l.slice(0, n); };
    const knifflig = leute.reduce((s, l) => s + (l.stufe ? 1 : 0), 0) / 4;
    p.weit = 0.5 - knifflig * 0.12;               // halbe Breite eines Nests
    if (etappe === 0) {
      p.nester = [[1, 0, KUEKEN, 0, 0]];
      p.umzug = [1, 3, ...reihum(6).filter((k, i, l) => i || k !== 3)].slice(0, 7);
      p.folge = [0, 0, 0, 0, 0, 0, 0];
    } else if (etappe === 1) {
      p.nester = kanten.map((k, i) => [k, versatz(), i, 0, 0]);
      p.folge = [...K.mischen([0, 1, 2, 3], rnd), ...K.mischen([0, 1, 2, 3], rnd)];
    } else if (etappe === 2) {
      p.nester = [[kanten[0], versatz(), KUEKEN, 0, 0], [(kanten[0] + 2) % 4, versatz(), KUEKEN, 0, 0]];
      p.folge = [EI, EI, EI, EI, EI];
    } else if (etappe === 3) {
      p.folge = [PINGUIN];
      const w0 = rnd() * 6.28;
      p.sterne = [0, 1, 2, 3, 4].map((i) => {
        const r = i === 0 ? 0.3 : 0.42 + rnd() * 0.12;
        const w = w0 + i * 2.4;
        return [Math.round(Math.cos(w) * r * 100) / 100, Math.round(Math.sin(w) * r * 100) / 100, i === 0 ? 0 : 1 + (i % 2)];
      });
    } else if (etappe === 4) {
      // Je zwei Büsche verraten sich nur dem einen und zwei nur dem anderen Tablet.
      const sicht = K.mischen([1, 1, 2, 2], rnd);
      p.nester = kanten.map((k, i) => [k, versatz(), i, 0, sicht[i]]);
      p.folge = [...K.mischen([0, 1, 2, 3], rnd), ...K.mischen([0, 1, 2, 3], rnd)].slice(0, 7);
      p.tausch = [2, 4, 6].map(() => ({ k: K.mischen([0, 1, 2, 3], rnd), s: K.mischen([1, 1, 2, 2], rnd) }));
    } else if (etappe === 5) {
      p.nester = [[kanten[0], versatz(), LAUB, 0, 0], [kanten[1], versatz(), KUEKEN, 0, 0], [kanten[2], versatz(), LAUB, 0, 0]];
      p.folge = [IGEL, KUEKEN, IGEL, IGEL, KUEKEN, IGEL, KUEKEN, IGEL, KUEKEN];
      p.bienen = [...K.mischen([0, 1, 2, 3], rnd), ...K.mischen([0, 1, 2, 3], rnd), ...K.mischen([0, 1, 2, 3], rnd)];
    } else if (etappe === 6) {
      p.nester = [0, 1, 2, 3].map((k) => [k, versatz(), BLUME, 0, 0]);
      p.durst = reihum(5);
      p.durstSicht = p.durst.map((_, i) => (i === 0 ? 0 : 1 + (i % 2)));
      p.noetig = 4;
    } else if (etappe === 7) {
      p.nester = [[kanten[0], versatz(), KUEKEN, 0, 0], [kanten[1], versatz(), PAPAGEI, 0, 0], [kanten[2], versatz(), FLAMINGO, 0, 0]];
      p.folge = [KUEKEN, PAPAGEI, KUH, FLAMINGO, KUEKEN, PAPAGEI, FLAMINGO];
    } else if (etappe === 8) {
      p.folge = [DRACHENEI];
      p.wind = [0, 2, 2, 0, 2, 0].map((k) => (rnd() < 0.5 ? k : (k + 2) % 4));
    } else {
      p.folge = Array(15).fill(LICHTER);
    }
    p.zahl = { heim: p.folge.filter((k) => k !== KUH).length, eier: p.folge.length, sterne: p.sterne?.length, blumen: p.durst?.length, drache: 6, nacht: p.folge.length }[p.art];
    return p;
  }

  const NIE = -9999;
  function neu(p) {
    return {
      z: p.saat, h: [0.42, 0.42, 0.42, 0.42], hv: [0, 0, 0, 0], los: [1, 1, 1, 1], bu: 0, bv: 0,
      tief: [NIE, NIE, NIE, NIE], auf: [NIE, NIE, NIE, NIE], ruck: 0,
      it: [], id: 0, nx: 0, pause: 1.1, nest: p.nester.map((n) => [...n]), g: 0, ph: 0, pt: 0,
      ...(p.bienen ? { bi: [0, 0, 0, 0], bs: [0, 0, 0, 0], bn: 0, bw: 5 } : {}),
      ...(p.art === "blumen" ? { du: 0, tr: 1.5 } : {}),
    };
  }

  // --- Das Tuch ----------------------------------------------------------------
  function hoehe(h, bu, x, y) {
    return (h[0] * (1 - x) * (1 + y) + h[1] * (1 + x) * (1 + y) + h[2] * (1 + x) * (1 - y) + h[3] * (1 - x) * (1 - y)) / 4 + (bu - DURCH) * (1 - x * x) * (1 - y * y);
  }
  function neigung(h, bu, x, y) {
    const d = -2 * (bu - DURCH);
    return [
      ((h[1] - h[0]) * (1 + y) + (h[2] - h[3]) * (1 - y)) / 4 + d * x * (1 - y * y),
      ((h[0] - h[3]) * (1 - x) + (h[1] - h[2]) * (1 + x)) / 4 + d * y * (1 - x * x),
    ];
  }
  const gewicht = (w) => w.it.reduce((s, d) => s + (d[ZU] === DA && d[A] < 0.1 ? (d[ART] === KUH ? 0.3 : d[ART] === DRACHENEI || d[ART] === DRACHE ? 0.1 : 0) : 0), 0);

  const haelt = (s) => typeof s === "number" && s >= 0;
  // Wohin diese Ecke will – das rechnet auch das Bild, damit die eigene Ecke
  // sofort folgt.
  function eckenZiel(w, i, s) {
    let ziel = haelt(s) ? klemm(s / 100, 0, 1) : 0;
    // Eine Biene kitzelt: Das Tuch zittert, und die Ecke folgt nur halb.
    if (w.bi?.[i]) ziel = 0.45 + (ziel - 0.45) * 0.45 + Math.sin(w.t / 45) * 0.1;
    return ziel - gewicht(w) * 0.55 * (1 - ziel * 0.6);
  }
  function eckenSchritt(p, w, ein, dt) {
    for (let i = 0; i < 4; i += 1) {
      const s = ein[i];
      w.los[i] = haelt(s) ? 0 : 1;
      const ziel = eckenZiel(w, i, s);
      if (w.bi?.[i]) {
        const seite = haelt(s) ? (s > 64 ? 1 : s < 36 ? -1 : 0) : 0;
        if (seite && seite !== w.bs[i]) {
          if (w.bs[i]) { w.bi[i] -= 1; if (!w.bi[i]) { K.effekt(w, "biene-weg", i); w.bw = Math.min(w.bw, 2.4); } }
          w.bs[i] = seite;
        }
      }
      const vor = w.h[i];
      if (haelt(s) || w.bi?.[i]) {
        w.hv[i] += ((ziel - w.h[i]) * 260 - w.hv[i] * 30) * dt;
        w.hv[i] = klemm(w.hv[i], -7, 7);
      } else w.hv[i] = -klemm((w.h[i]) * 5, 0, p.leute[i].stufe ? 1.5 : 0.45);
      w.h[i] = klemm(w.h[i] + w.hv[i] * dt, 0, 1);
      w.hv[i] = (w.h[i] - vor) / dt;
      if (w.h[i] < 0.34) w.tief[i] = Math.round(w.t);
      if (vor < 0.66 && w.h[i] >= 0.66 && w.t - w.tief[i] < 1100) w.auf[i] = Math.round(w.t);
    }
    // Schwung: alle vier waren tief und sind fast zugleich oben. Wer lange
    // daran übt, bekommt etwas mehr Zeit dafür.
    const fenster = 520 + Math.min(500, w.ruck * 40);
    const a = Math.min(...w.auf);
    if (a > 0 && w.t - a <= fenster) { schwung(p, w); w.auf = [NIE, NIE, NIE, NIE]; w.ruck = 0; }
    if (w.auf.some((t) => w.t - t < 40)) w.ruck += 0.25;
    w.bv += (-w.bu * 42 - w.bv * 4.6) * dt;
    w.bu = klemm(w.bu + w.bv * dt, -0.25, 0.6);
  }

  // --- Was auf dem Tuch liegt ------------------------------------------------------
  function hinzu(w, art, { x = 0, y = 0, hoch = 3.4, mass = 0 } = {}) {
    w.id += 1;
    w.it.push([w.id, art, x, y, 0, 0, hoch, hoch > 1 ? -1.5 : 0, DA, 0, mass]);
    return w.id;
  }
  const irgendwo = (w, weit) => [(K.wuerfel(w) - 0.5) * 2 * weit, (K.wuerfel(w) - 0.5) * 2 * weit];
  const passt = (nest, art) => nest[2] === art || (nest[2] === LAUB && art === IGEL);

  // Zurück aufs Tuch, mit einem Hüpfer zur Mitte
  function zurueck(d) {
    d[X] = klemm(d[X], -0.94, 0.94);
    d[Y] = klemm(d[Y], -0.94, 0.94);
    d[VX] = -d[X] * 1.1;
    d[VY] = -d[Y] * 1.1;
    d[A] = 0.02;
    d[VZ] = 3.2;
  }
  function kante(p, w, d) {
    // Vor dem letzten Wurf geht niemand mehr verloren.
    if (w.ph === 1) { zurueck(d); return false; }
    const seite = Math.abs(d[X]) - 1 > Math.abs(d[Y]) - 1 ? (d[X] > 0 ? 1 : 3) : (d[Y] > 0 ? 0 : 2);
    const quer = seite % 2 ? d[Y] : d[X];
    const nr = w.nest.findIndex((n) => n[0] === seite && Math.abs(n[1] - quer) <= p.weit + hilfe(p, w) * 0.2);
    const n = w.nest[nr];
    if (d[ART] === TROPFEN) {
      if (n && p.durst[w.du] === n[0]) {
        n[3] = Math.min(p.noetig, n[3] + d[MASS]);
        K.effekt(w, "giessen", nr, d[MASS]);
        if (n[3] >= p.noetig) { K.effekt(w, "blueht", nr); w.du += 1; w.g += 1; const x = w.nest.find((m) => m[0] === p.durst[w.du]); if (x) x[3] = 0; }
      } else K.effekt(w, "platsch", d[X], d[Y], d[MASS], n ? nr : -1);
      return true;
    }
    if (n && passt(n, d[ART])) {
      n[3] += 1;
      w.g += 1;
      K.effekt(w, "heim", d[NR], d[ART], d[X], d[Y], nr);
      if (p.umzug && w.g < p.umzug.length) { w.nest[0][0] = p.umzug[w.g]; w.nest[0][1] = Math.round((K.wuerfel(w) - 0.5) * 50) / 100; }
      const t = p.tausch?.[w.g / 2 - 1];
      if (t) { w.nest.forEach((m, i) => { m[0] = t.k[i]; m[4] = t.s[i]; }); K.effekt(w, "versteckt"); }
      return true;
    }
    if (n && d[ART] < 4) {
      // Die falsche Mama: Sie wirft es sanft zurück.
      K.effekt(w, "nein", nr, d[ART]);
      zurueck(d);
      return false;
    }
    K.effekt(w, "runter", d[NR], d[ART], d[X], d[Y], d[VX], d[VY]);
    d[ZU] = FORT;
    d[UHR] = HOLT;
    d[VX] = 0;
    d[VY] = 0;
    if (d[ART] === EI) d[MASS] = Math.max(0, d[MASS] - 0.25);
    return false;
  }

  // Dauert es sehr lange, hilft das Tuch immer ein wenig mehr (0 … 1).
  const hilfe = (p, w) => klemm((w.t / 1000 - p.zeit[1]) / 60, 0, 1);
  // Am Ziel sitzt es gern: unter dem Stern und in der Sonne rollt es weniger.
  function ruhe(p, w, d) {
    if (w.ph !== 0) return 0;
    if (p.art === "sterne" && w.g < p.sterne.length) return Math.hypot(d[X] - p.sterne[w.g][0], d[Y] - p.sterne[w.g][1]) < 0.3 ? 2.6 : 0;
    if (d[ART] !== EI && d[ART] !== DRACHENEI) return 0;
    const [sx, sy] = wandert(p, w.t, p.art === "drache" ? 0.42 : 0.5);
    return Math.hypot(d[X] - sx, d[Y] - sy) < 0.3 ? 1.3 : 0;
  }
  function dingSchritt(p, w, d, dt, boe) {
    const liegt = w.h.every((h) => h < 0.36);
    const a = KULLER[d[ART]];
    if (d[ZU] === FORT) {
      d[UHR] -= dt;
      if (d[UHR] <= 0) { d[ZU] = DA; d[UHR] = 0; [d[X], d[Y]] = irgendwo(w, 0.3); d[A] = 1.7; d[VZ] = 0; }
      return true;
    }
    if (d[ZU] === WEG) { d[UHR] -= dt; d[A] += d[VZ] * dt; d[VZ] -= FALL * 0.4 * dt; return d[UHR] > 0; }
    const drin = Math.abs(d[X]) <= 1 && Math.abs(d[Y]) <= 1;
    const hier = hoehe(w.h, w.bu, klemm(d[X], -1, 1), klemm(d[Y], -1, 1));
    const vorher = d[UHR] || hier;
    // So schnell hebt sich das Tuch hier – ein Ruck gibt nur einen kleinen Hüpfer.
    const hebt = klemm((hier - vorher) / dt, -4, 2.1);
    d[UHR] = hier;
    if (d[A] > 0.001 || !drin) {
      d[VZ] -= FALL * dt;
      d[A] += (d[VZ] - (drin ? hebt : 0)) * dt;
      // In der Luft zieht es sacht zur Mitte zurück: Geworfenes landet wieder.
      d[VX] -= d[X] * 0.55 * dt;
      d[VY] -= d[Y] * 0.55 * dt;
      if (d[A] <= 0) {
        if (!drin) { d[A] = 0; if (kante(p, w, d)) return false; return true; }
        const hart = hebt - d[VZ];
        d[A] = 0;
        if (hart > 2.4) { K.effekt(w, "landet", d[NR], d[ART], Math.min(9, hart)); d[A] = 0.002; d[VZ] = Math.min(2.2, hart * 0.24); } else d[VZ] = hebt;
      }
    } else {
      const [nx, ny] = neigung(w.h, w.bu, d[X], d[Y]);
      const steil = Math.hypot(nx, ny);
      const rollt = !a.haft || steil > a.haft || Math.hypot(d[VX], d[VY]) > 0.25;
      if (rollt) {
        d[VX] -= nx * G * a.zug * dt;
        d[VY] -= ny * G * a.zug * dt;
      }
      if (boe) { d[VX] += boe[0] * dt; d[VY] += boe[1] * dt; }
      // Halten alle vier das Tuch tief, liegt es fast am Boden: Da rollt
      // nichts mehr davon, und man kann in Ruhe zusammen Schwung holen.
      const b = Math.exp(-((rollt ? a.bremse : 5) + (liegt ? 5 : 0) + ruhe(p, w, d) + hilfe(p, w)) * dt);
      d[VX] *= b;
      d[VY] *= b;
      // Kurz vor der richtigen Mama zieht es ein wenig dorthin.
      for (const n of w.nest) {
        if (!passt(n, d[ART]) && !(d[ART] === TROPFEN && p.durst?.[w.du] === n[0])) continue;
        const aussen = [d[Y], d[X], -d[Y], -d[X]][n[0]];
        const quer = n[0] % 2 ? d[Y] : d[X];
        if (aussen > 0.45 && Math.abs(quer - n[1]) < 0.75) d[n[0] % 2 ? VY : VX] += (n[1] - quer) * (2.2 + 4 * hilfe(p, w)) * dt;
      }
      // Hebt sich das Tuch und bleibt dann stehen, hüpft es weiter.
      if (d[VZ] - hebt > 0.9) { d[A] = 0.002; d[VX] -= nx * 1.2; d[VY] -= ny * 1.2; } else d[VZ] = Math.max(hebt, d[VZ] - FALL * dt);
    }
    d[X] += d[VX] * dt;
    d[Y] += d[VY] * dt;
    if ((Math.abs(d[X]) > 1 || Math.abs(d[Y]) > 1) && d[A] <= 0.12) return !kante(p, w, d);
    d[X] = klemm(d[X], -1.5, 1.5);
    d[Y] = klemm(d[Y], -1.5, 1.5);
    return true;
  }

  function stupsen(w) {
    for (let i = 0; i < w.it.length; i += 1) {
      const a = w.it[i];
      if (a[ZU] !== DA || a[A] > 0.2) continue;
      for (let j = i + 1; j < w.it.length; j += 1) {
        const b = w.it[j];
        if (b[ZU] !== DA || b[A] > 0.2) continue;
        const dx = b[X] - a[X];
        const dy = b[Y] - a[Y];
        const l = Math.hypot(dx, dy) || 0.001;
        if (a[ART] === TROPFEN && b[ART] === TROPFEN) {
          if (l > 0.2) continue;
          a[VX] = (a[VX] * a[MASS] + b[VX] * b[MASS]) / (a[MASS] + b[MASS]);
          a[VY] = (a[VY] * a[MASS] + b[VY] * b[MASS]) / (a[MASS] + b[MASS]);
          a[MASS] += b[MASS];
          b[ZU] = 9;
          continue;
        }
        const r = KULLER[a[ART]].r + KULLER[b[ART]].r;
        if (l >= r) continue;
        const s = ((r - l) / l) * 0.5;
        const schwer = a[ART] === KUH ? 0 : b[ART] === KUH ? 2 : 1;
        a[X] -= dx * s * schwer; a[Y] -= dy * s * schwer;
        b[X] += dx * s * (2 - schwer); b[Y] += dy * s * (2 - schwer);
        const v = ((b[VX] - a[VX]) * dx + (b[VY] - a[VY]) * dy) / l;
        if (v < 0) { a[VX] += (dx / l) * v * 0.6 * schwer; a[VY] += (dy / l) * v * 0.6 * schwer; b[VX] -= (dx / l) * v * 0.6 * (2 - schwer); b[VY] -= (dy / l) * v * 0.6 * (2 - schwer); }
      }
    }
    if (w.it.some((d) => d[ZU] === 9)) w.it = w.it.filter((d) => d[ZU] !== 9);
  }

  // --- Alle vier zugleich hoch ---------------------------------------------------
  const LERNT = [5.4, 7.4, 12];         // die Kuh und der Drache: jedes Mal höher
  function schwung(p, w) {
    w.bv += 5.2;
    K.effekt(w, "schwung");
    let stern = 0;
    for (const d of w.it) {
      if (d[ZU] !== DA || d[A] > 0.5) continue;
      d[A] = Math.max(d[A], 0.02);
      d[VZ] = SCHWUNG;
      if (p.art === "sterne" && w.g < p.sterne.length) {
        const [sx, sy] = p.sterne[w.g];
        if (Math.hypot(d[X] - sx, d[Y] - sy) < 0.36) stern = d[NR];
      }
      if (d[ART] === KUH || d[ART] === DRACHE) {
        d[VZ] = LERNT[Math.min(2, d[MASS])];
        d[MASS] += 1;
        if (d[ART] === DRACHE) w.g += 1;
        K.effekt(w, d[ART] === KUH ? "kuh-fliegt" : "drache-fliegt", d[NR], d[MASS]);
        if (d[MASS] >= 3) { d[ZU] = WEG; d[UHR] = 3; }
      } else if (d[ART] === LICHTER && w.ph === 0) {
        if (Math.hypot(d[X], d[Y]) < WURFKREIS) { d[ZU] = WEG; d[UHR] = 2; d[VZ] = 9; K.effekt(w, "leuchtet", w.g, d[X], d[Y]); w.g += 1; }
      } else if (w.ph === 1) { d[ZU] = WEG; d[UHR] = 3; d[VZ] = 10 + (d[NR] % 3); }
      // Was wiederkommt, fällt zur Mitte zurück; was davonfliegt, verteilt sich.
      const hin = d[ZU] === WEG ? 0.7 : -0.35;
      d[VX] = d[X] * hin;
      d[VY] = d[Y] * hin;
    }
    if (p.art === "sterne" && w.ph === 0 && w.it.length) {
      if (stern) { K.effekt(w, "stern", w.g, stern); w.g += 1; } else K.effekt(w, "daneben");
    }
    if (w.ph === 1) { w.ph = 2; w.pt = 0; K.effekt(w, "fest"); }
  }

  // --- Was in dieser Etappe geschieht -----------------------------------------------
  function nachschub(p, w, dt) {
    if (p.art === "blumen") {
      w.tr -= dt;
      const nass = w.it.reduce((s, d) => s + d[MASS], 0);
      if (w.tr <= 0 && nass < 7 && w.g < p.zahl) {
        w.tr = 0.75;
        const [x, y] = wandert(p, w.t, 0.62, 1.3);
        hinzu(w, TROPFEN, { x: x + (K.wuerfel(w) - 0.5) * 0.2, y: y + (K.wuerfel(w) - 0.5) * 0.2, hoch: 2.6, mass: 1 });
      }
      return;
    }
    w.pause -= dt;
    if (w.pause > 0 || w.nx >= p.folge.length) return;
    const da = w.it.filter((d) => d[ZU] !== WEG);
    // Solange die Kuh da ist, kommt niemand Neues.
    if (da.some((d) => d[ART] === KUH) || da.length >= p.zugleich) return;
    const art = p.folge[w.nx];
    if (art === KUH && da.length > 1) return;
    const [x, y] = irgendwo(w, art === LICHTER ? 0.85 : 0.35);
    w.nx += 1;
    w.pause = art === LICHTER ? 0.5 : 1.3;
    if (art === KUH) { hinzu(w, KUH, { x: x * 0.4, y: y * 0.4, hoch: 9 }); K.effekt(w, "kuh-kommt"); } else hinzu(w, art, { x, y, hoch: art === DRACHENEI ? 4.5 : 3.4 });
  }
  function waermen(p, w, dt) {
    const [sx, sy] = wandert(p, w.t, p.art === "drache" ? 0.42 : 0.5);
    for (const d of w.it) {
      if (d[ZU] !== DA || d[A] > 0.15 || (d[ART] !== EI && d[ART] !== DRACHENEI)) continue;
      if (Math.hypot(d[X] - sx, d[Y] - sy) > 0.36) continue;
      const vor = d[MASS];
      d[MASS] = Math.min(1, d[MASS] + dt / (d[ART] === EI ? 3.4 : 20));
      if (d[ART] === EI && d[MASS] >= 1) { d[ART] = KUEKEN; d[MASS] = 0; d[A] = 0.02; d[VZ] = 3; K.effekt(w, "schluepft", d[NR], d[X], d[Y]); }
      if (d[ART] === DRACHENEI) {
        for (const g of [0.33, 0.66]) if (vor < g && d[MASS] >= g) { K.effekt(w, "knackt", d[NR], d[X], d[Y]); w.g += 1; }
        if (d[MASS] >= 1) { d[ART] = DRACHE; d[MASS] = 0; d[A] = 0.02; d[VZ] = 3.4; w.g += 1; K.effekt(w, "drache-da", d[NR], d[X], d[Y]); }
      }
    }
  }
  function bienen(p, w, dt) {
    w.bw -= dt;
    const viele = w.bi.filter(Boolean).length;
    if (w.bw > 0 || viele >= (w.g >= 4 ? 2 : 1) || w.g >= p.zahl) return;
    const ecke = p.bienen[w.bn % p.bienen.length];
    w.bn += 1;
    w.bw = 4.2;
    if (w.bi[ecke]) return;
    w.bi[ecke] = p.leute[ecke].stufe ? 5 : 3;
    w.bs[ecke] = 0;
    K.effekt(w, "biene-da", ecke);
  }
  const sterneFuer = (p, t) => (t < p.zeit[0] * 1000 ? 3 : t < p.zeit[1] * 1000 ? 2 : 1);

  function schritt(p, w, ein, dt) {
    eckenSchritt(p, w, ein, dt);
    let boe = null;
    const wi = wind(p, w.t);
    if (wi?.blaest && w.ph === 0) { const f = Math.sin(wi.f * Math.PI) * 1.25; boe = [0, wi.von === 0 ? -f : f]; }
    w.it = w.it.filter((d) => dingSchritt(p, w, d, dt, boe));
    stupsen(w);
    if (w.ph === 0) {
      nachschub(p, w, dt);
      if (p.art === "eier" || p.art === "drache") waermen(p, w, dt);
      if (p.bienen) bienen(p, w, dt);
      if (w.g >= p.zahl && !w.it.some((d) => d[ART] === KUH && d[ZU] === DA)) fertig(p, w);
    } else if (w.ph === 2) {
      w.pt += dt;
      if (w.pt > 2.4 && !w.ende) w.ende = { sterne: w.st, punkte: Math.max(1, 300 - Math.round(w.t / 1000)), warte: 300 };
    } else if (w.ph === 3) {
      // Zum Schluss: alle ganz hoch und oben bleiben – und schon sitzen sie darunter.
      w.pt = w.h.every((h) => h > 0.74) ? w.pt + dt : Math.max(0, w.pt - dt * 2);
      if (w.pt > 1.1 && !w.ende) { K.effekt(w, "zelt"); w.ende = { sterne: w.st, punkte: Math.max(1, 300 - Math.round(w.t / 1000)), warte: 6800 }; }
    }
  }
  function fertig(p, w) {
    w.st = sterneFuer(p, w.t);
    w.pt = 0;
    if (w.bi) w.bi = [0, 0, 0, 0];
    if (p.art === "nacht") { w.ph = 3; K.effekt(w, "alle-hoch", 1); return; }
    // Kuh, Drache und Sterne enden mit ihrem eigenen Wurf.
    if (p.art === "drache" || p.art === "sterne") { w.ph = 2; w.it.forEach((d) => { if (d[ZU] === DA && d[A] > 0.5) { d[ZU] = WEG; d[UHR] = 3; } }); K.effekt(w, "fest"); return; }
    // Sonst hüpfen alle noch einmal aufs Tuch, für den grossen Wurf.
    w.ph = 1;
    w.it = [];
    const wer = p.art === "blumen" ? [TROPFEN, TROPFEN, TROPFEN, TROPFEN, TROPFEN] : p.folge.filter((k) => k !== KUH).map((k) => (k === EI ? KUEKEN : k)).slice(0, 5);
    wer.forEach((art, i) => { const q = (i / wer.length) * 6.28; hinzu(w, art, { x: Math.cos(q) * 0.36, y: Math.sin(q) * 0.36, hoch: 1.2 + i * 0.35, mass: art === TROPFEN ? 2 : 0 }); });
    K.effekt(w, "alle-hoch", 0);
  }

  // --- Robi ------------------------------------------------------------------------
  /*
   * Robi hält eine Ecke wie ein Kind: Er schaut, wohin es soll, neigt seine
   * Ecke passend und reagiert mit etwas Verzug und nicht ganz genau. Die
   * anderen Ecken kennt er nur vom Hinsehen (w.h). Beim Schwung geht er tief,
   * wartet, bis alle tief sind, und zieht hoch, sobald jemand hochzieht.
   */
  function absicht(p, w, platz) {
    if (w.ph === 3) return { art: "oben" };
    if (w.ph === 1) return { art: w.it.every((d) => d[A] < 0.1) ? "schwung" : "ruhe" };
    if (w.ph === 2) return { art: "ruhe" };
    const da = w.it.filter((d) => d[ZU] === DA);
    const kuh = da.find((d) => d[ART] === KUH || d[ART] === DRACHE);
    if (kuh) return kuh[A] < 0.1 ? { art: "schwung" } : { art: "ruhe" };
    const d = da.find((x) => x[A] < 1.2);
    if (!d) return { art: "ruhe" };
    const sicht = platz < 2 ? 1 : 2;
    if (p.art === "sterne") {
      const [x, y, s] = p.sterne[Math.min(w.g, p.sterne.length - 1)];
      const nah = Math.hypot(d[X] - x, d[Y] - y) < 0.2 && Math.hypot(d[VX], d[VY]) < 0.35;
      return { art: nah ? "schwung" : "roll", d, x, y, neu: `s${w.g}`, dunkel: Boolean(s && s !== sicht) };
    }
    if (d[ART] === EI || d[ART] === DRACHENEI) { const [x, y] = wandert(p, w.t + 500, p.art === "drache" ? 0.42 : 0.5); return { art: "roll", d, x, y }; }
    if (d[ART] === LICHTER) {
      const innen = da.filter((q) => Math.hypot(q[X], q[Y]) < WURFKREIS - 0.08 && q[A] < 0.1).length;
      if (innen === da.length && innen >= Math.min(3, p.folge.length - w.g)) return { art: "schwung" };
      const fern = da.reduce((m, q) => (Math.hypot(q[X], q[Y]) > Math.hypot(m[X], m[Y]) ? q : m), da[0]);
      return { art: "roll", d: fern, x: 0, y: 0 };
    }
    let n = null;
    let dick = d;
    if (d[ART] === TROPFEN) {
      dick = da.reduce((m, q) => (q[MASS] > m[MASS] ? q : m), d);
      if (dick[MASS] < 3) return { art: "roll", d: dick, x: 0, y: 0 };
      n = w.nest.find((m) => m[0] === p.durst[w.du]);
    } else n = w.nest.filter((m) => passt(m, d[ART])).sort((m, q) => fernVon(m, d) - fernVon(q, d))[0];
    if (!n) return { art: "ruhe" };
    const quer = n[0] % 2 ? dick[Y] : dick[X];
    const aussen = Math.abs(quer - n[1]) < 0.22 ? 1.5 : 0.3;
    const [x, y] = [[n[1], aussen], [aussen, n[1]], [n[1], -aussen], [-aussen, n[1]]][n[0]];
    const s = d[ART] === TROPFEN ? p.durstSicht[w.du] : n[4];
    return { art: "roll", d: dick, x, y, neu: `${d[NR]}|${w.du ?? ""}`, dunkel: Boolean(s && s !== sicht) };
  }
  const fernVon = (n, d) => { const [x, y] = [[n[1], 1], [1, n[1]], [n[1], -1], [-1, n[1]]][n[0]]; return Math.hypot(x - d[X], y - d[Y]); };

  function computer(p, w, platz, merk, dt) {
    const gut = p.leute[platz].stufe;
    if (!merk.rnd) { merk.rnd = K.zufall(p.saat * 13 + platz * 101 + 3); merk.s = 50; merk.uhr = 0; merk.weiss = {}; merk.zeit = 0; merk.fehl = 0; merk.reihe = []; }
    merk.zeit += dt;
    merk.uhr -= dt;
    if (merk.hoch > 0) { merk.hoch -= dt; return { s: 100 }; }
    if (w.bi?.[platz]) {
      merk.schuettel = (merk.schuettel || 0) - dt;
      if (merk.schuettel <= 0) { merk.schuettel = gut ? 0.2 : 0.3; merk.oben = !merk.oben; }
      return { s: merk.oben ? 88 : 12 };
    }
    if (merk.uhr > 0) return { s: merk.s };
    merk.uhr = 0.066;
    const will = absicht(p, w, platz);
    let s = 50;
    if (will.art === "schwung") {
      const alleTief = w.h.every((h) => h < 0.34);
      merk.tief = alleTief ? (merk.tief || 0) + 0.066 : 0;
      merk.geduld ||= 0.5 + merk.rnd() * 0.7;
      const zieht = w.h.some((h, i) => i !== platz && h > 0.3 && w.hv[i] > 1.2);
      if ((zieht && w.h[platz] < 0.36) || merk.tief > merk.geduld) { merk.hoch = 0.75; merk.tief = 0; merk.geduld = 0; merk.reihe = []; return { s: 100 }; }
      merk.s = 8;
      return { s: 8 };
    }
    merk.tief = 0;
    if (will.art === "oben") s = 96;
    if (will.art === "roll") {
      // Was nur das andere Tablet sieht, muss es erst hören.
      let weiss = true;
      if (will.dunkel) { merk.weiss[will.neu] ??= merk.zeit + (gut ? 1.3 : 1.9); weiss = merk.zeit > merk.weiss[will.neu]; }
      const { d } = will;
      const zx = weiss ? will.x : 0;
      const zy = weiss ? will.y : 0;
      const ax = klemm((zx - d[X]) * 2.3 - d[VX] * 1.9, -1.7, 1.7);
      const ay = klemm((zy - d[Y]) * 2.3 - d[VY] * 1.9, -1.7, 1.7);
      s = 50 - ((ax * EX[platz] + ay * EY[platz]) / G) * 100;
    }
    merk.fehl += (merk.rnd() - 0.5) * (gut ? 7 : 12) - merk.fehl * 0.12;
    merk.reihe.push(klemm(s + merk.fehl, 3, 97));
    if (merk.reihe.length > (gut ? 3 : 5)) merk.s = Math.round(merk.reihe.shift());
    return { s: merk.s };
  }

  // Zwischen zwei Ständen, damit es am Tablet b rund läuft.
  function mische(p, a, b, f) {
    const alt = new Map(a.it.map((d) => [d[NR], d]));
    return {
      ...b, t: misch(a.t, b.t, f), bu: misch(a.bu, b.bu, f), h: b.h.map((x, i) => misch(a.h[i], x, f)),
      it: b.it.map((d) => {
        const v = alt.get(d[NR]);
        if (!v || v[ZU] !== d[ZU] || v[ART] !== d[ART]) return d;
        const r = [...d];
        for (const i of [X, Y, VX, VY, A, UHR]) r[i] = misch(v[i], d[i], f);
        return r;
      }),
    };
  }

  window.LernappVierLogik = {
    id: "schwungtuch", titel: "Schwungtuch", seite: "schwungtuch", etappen, saetze, plan, neu, schritt, computer, mische,
    // Für das Bild (schwungtuch.js)
    hoehe, wandert, wind, eckenZiel, haelt, KULLER, HOLT, DURCH, WURFKREIS, sterneFuer,
    ARTEN: { KUEKEN, FLAMINGO, PINGUIN, PAPAGEI, EI, IGEL, TROPFEN, KUH, DRACHENEI, DRACHE, LICHTER, LAUB, BLUME },
    FELD: { NR, ART, X, Y, VX, VY, A, VZ, ZU, UHR, MASS }, ZUSTAND: { DA, FORT, WEG },
  };
})();
