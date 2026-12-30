/*
 * einhornsalon-logik.js – Einhornsalon: das Spiel ohne Bild.
 * ---------------------------------------------------------------------------
 * Läuft im Browser und in Node (scripts/pruefen.mjs): kein document, kein
 * Zufall ausser dem aus der Saat. Was hier stehen muss: vier.js.
 *
 * Vier Einhörner stehen an vier Stationen (Platz 0 Waschen, 1 Mähne, 2 Hufe,
 * 3 Schmuck). Jede Station ist Handarbeit in Schritten; jeder Schritt hat
 * Zellen (Schlammflecken, Knoten, Steine, Nägel …), die sich mit dem Finger
 * abarbeiten lassen: st.z zählt, was von jeder übrig ist. In einem Schritt
 * braucht es den Wunsch des Einhorns – den sieht nur, wer am anderen Tablet
 * gegenüber sitzt (ansager). Sind alle vier fertig, läutet die Glocke, und
 * jedes Einhorn trabt eine Station weiter. Am Schluss: die Parade.
 *
 * Die Welt w:
 *   ph   0 Arbeit, 1 Glocke, 2 Trab, 3 Parade, 4 Hauruck (nur Etappe 10)
 *   u    Sekunden in dieser Phase     r    der wievielte Besuch (0 …)
 *   k    Sekunden, die die Kerze noch brennt
 *   ti   die Einhörner: a Art, v noch verkleidet, f Fell, m Mähne (drei
 *        Strähnen), h Hufe, d Schmuck an vier Stellen, o was noch offen ist
 *        (schmutzig, verknotet, Steine im Huf, Horn matt)
 *   st   die Stationen: s Schritt (9 fertig), z Zellen, g was die Hand hält,
 *        o Pause nach einem falschen Wunsch, x wie oft falsch, e erfüllte
 *        Teile, p poliert, n das Niesen naht, nt bis dahin, k Schaumspritzer
 *        auf der Scheibe, w der Wunsch ist gerufen (nur bei Robi)
 */
(() => {
  "use strict";
  const K = window.LernappVierKern;

  const FERTIG = 9;
  const PARADE_S = 8.6;
  const GLOCKE_S = 1.1;
  const TRAB_S = 2.1;
  const NIES_S = 4.2;
  const KOPF = 0;
  const FARBEN = 6;
  const DINGE = 8;

  // n: Strähnen der Mähne; d: Schmuckstücke; besuche: wie oft getrabt wird
  // (plus eins); kerze: Sekunden.
  const etappen = [
    { name: "Vier Dreckspatzen", symbol: "\u{1F9FD}", satz: "e1", besuche: 2, n: 1, d: 1, kerze: 78 },
    { name: "Farbe in die Mähne", symbol: "\u{1F3A8}", satz: "e2", besuche: 3, n: 2, d: 1, kerze: 104, frei: 1 },
    { name: "Hatschi!", symbol: "\u{1F927}", satz: "e3", besuche: 3, n: 1, d: 2, kerze: 108, nies: [0, 2] },
    { name: "Regenbogen", symbol: "\u{1F308}", satz: "e4", besuche: 3, n: 3, d: 2, kerze: 118, frei: 1 },
    { name: "Die Ponybabys", symbol: "\u{1F37C}", satz: "e5", besuche: 3, n: 2, d: 2, kerze: 112, art: [1, 1, 1, 1], nies: [1] },
    { name: "Salon bei Nacht", symbol: "\u{1F319}", satz: "e6", besuche: 3, n: 2, d: 2, kerze: 120, nacht: true, geist: [1] },
    { name: "Wer bist denn du?", symbol: "\u{1F3AD}", satz: "e7", besuche: 3, n: 2, d: 2, kerze: 118, art: [0, 1, 3, 2], verkleidet: [2, 3], frei: 1 },
    { name: "Verkehrte Welt", symbol: "\u{1F643}", satz: "e8", besuche: 3, n: 2, d: 1, kerze: 118, verkehrt: true },
    { name: "Der grosse Ball", symbol: "\u{1F451}", satz: "e9", besuche: 4, n: 3, d: 3, kerze: 160, art: [2, 0, 3, 1], verkleidet: [0], nies: [1, 3], frei: 2 },
    { name: "Das längste Einhorn", symbol: "\u{1F984}", satz: "e10", besuche: 2, n: 3, d: 3, kerze: 104, riese: true, nies: [0] },
  ];

  const saetze = {
    "e1": "Vier schmutzige Einhörner! Oben seht ihr, was sich das Einhorn drüben wünscht. Ruft es laut hinüber!",
    "e2": "Heute wird es bunt! Jede Strähne bekommt ihre eigene Farbe.",
    "e3": "Ein Einhorn hat Schnupfen. Seht ihr oben die Feder, dann ruft schnell: Nase zu!",
    "e4": "Drei Farben für jede Mähne! Ruft sie von oben nach unten.",
    "e5": "Die Ponybabys sind da. Die halten einfach nicht still!",
    "e6": "Licht aus! Euer Finger ist jetzt die Taschenlampe.",
    "e7": "Hier hat sich jemand verkleidet. Wer steckt wohl unter dem Schlamm?",
    "e8": "Verkehrte Welt! Deine Sachen liegen heute bei deiner Nachbarin.",
    "e9": "Heute ist der grosse Ball! Alle müssen ganz besonders schön sein.",
    "e10": "Oh, ist das ein langes Einhorn! Da müssen alle zusammen ran.",
    "drache": "Huch, das ist ja ein Drache!",
    "zebra": "Die Streifen gehen gar nicht weg! Das ist ein Zebra!",
    "geist": "Huhu! Hier spukt ein Einhorn.",
    "parade": "Vorhang auf für unsere Einhörner!",
    "umdrehen": "Und jetzt dreht es sich um!",
    "hauruck": "Alle vier halten das Seil fest. Hauruck!",
    "nase": "Drück ihm schnell auf die Nase!",
    "kerze": "Die Kerze ist gleich unten!",
  };

  const ansager = (p) => (p + 2) % 4;
  const nachbar = (p) => p ^ 1;
  // Das Einhorn, das beim Besuch r an Platz p steht.
  const tierAn = (plan, p, r) => (plan.riese ? 0 : (((p - r) % 4) + 4) % 4);
  // Die Arbeit an Platz p. Beim längsten Einhorn hat jede ihr Stück: hinten
  // der Schweif und der Bauch, vorne Huf und Kopf – dann dreht es sich um.
  const RIESE = [[1, 0, 2, 3], [3, 2, 0, 1]];
  const arbeit = (plan, p, r) => (plan.riese ? RIESE[r % 2][p] : p);

  function plan({ etappe, saat, leute }) {
    const e = etappen[etappe];
    const rnd = K.zufall(saat * 7 + 3);
    const eins = (n) => Math.floor(rnd() * n);
    const wuensche = [];
    const laden = [];
    const niest = [];
    let frei = e.frei || 0;
    const farbenVorher = [];
    for (let r = 0; r < e.besuche; r += 1) {
      wuensche.push([]);
      laden.push([]);
      niest.push([]);
      const freiAn = frei > 0 && r > 0 ? eins(4) : -1;
      if (freiAn >= 0) frei -= 1;
      for (let p = 0; p < 4; p += 1) {
        const job = e.riese ? RIESE[r % 2][p] : p;
        const knifflig = Boolean(leute[p].stufe);
        const wie = knifflig ? 6 : 4;
        const auswahl = K.mischen(Array.from({ length: job === 3 ? DINGE : FARBEN }, (_, i) => i), rnd).slice(0, wie);
        let teile;
        if (job === 0 || job === 2) {
          // Nicht zweimal hintereinander dieselbe Farbe.
          let c = auswahl[eins(wie)];
          if (farbenVorher[p] === c) c = auswahl[(auswahl.indexOf(c) + 1) % wie];
          farbenVorher[p] = c;
          teile = [c];
        } else if (job === 1) {
          const n = knifflig ? e.n : Math.min(e.n, e.n === 3 ? 3 : 2);
          const f = K.mischen(auswahl, rnd);
          teile = Array.from({ length: n }, (_, i) => f[i % f.length]);
        } else {
          const n = knifflig ? e.d : Math.min(e.d, 2);
          const wo = K.mischen([0, 1, 2, 3], rnd).slice(0, n);
          const was = K.mischen(auswahl, rnd);
          teile = wo.map((ort, i) => [ort, was[i]]);
        }
        wuensche[r].push({ job, teile, frei: freiAn === p });
        laden[r].push(auswahl.sort((a, b) => a - b));
        niest[r].push(3.5 + rnd() * 3);
      }
    }
    // Für die Kniffligen brennt die Kerze ein wenig schneller.
    const kerze = Math.round(e.kerze * (1 - 0.05 * leute.reduce((n, l) => n + (l.stufe ? 1 : 0), 0)));
    // Was in dieser Etappe nicht an die Reihe kommt, ist schon schön.
    const schon = Array.from({ length: 4 }, () => ({ f: eins(FARBEN), m: [eins(FARBEN), eins(FARBEN), eins(FARBEN)], h: eins(FARBEN), d: [eins(4), eins(DINGE)] }));
    return {
      etappe, saat, leute, besuche: e.besuche, kerze, wuensche, laden, niest, schon,
      riese: Boolean(e.riese), nacht: Boolean(e.nacht), verkehrt: Boolean(e.verkehrt), nies: e.nies || [], art: e.art || [0, 0, 0, 0], verkleidet: e.verkleidet || [], geist: e.geist || [],
    };
  }

  // Wie viele Zellen ein Schritt hat und wie viel Arbeit in jeder steckt.
  function zellen(pl, p, job, s, teile) {
    const k = pl.leute[p].stufe ? 1 : 0;
    const viel = pl.riese ? 1 : 0;
    const gleich = (n, x) => Array(n).fill(x);
    if (job === 0) return s === 0 ? gleich(8 + k * 2 + viel * 2, 3) : s === 2 ? gleich(8 + k * 2 + viel * 2, 2) : [];
    if (job === 1) return s === 0 ? gleich(6 + k, 4) : gleich(teile.length * 3, teile.length === 1 ? 4 : 2);
    if (job === 2) return s === 0 ? gleich(3 + k * 2, 2) : s === 1 ? gleich(3 + k, 3) : gleich(6, 1);
    return s === 0 ? gleich(4, 6) : [];
  }
  const station = (pl, p, r) => ({ s: 0, z: zellen(pl, p, arbeit(pl, p, r), 0, pl.wuensche[r][p].teile), g: -1, o: 0, x: 0, e: [], p: 0, n: 0, nt: pl.nies.includes(tierAn(pl, p, r)) && (!pl.riese || arbeit(pl, p, r) === 3) ? pl.niest[r][p] : 0, k: 0, w: 0 });

  function neu(pl) {
    const ti = [0, 1, 2, 3].map((i) => {
      const dran = (job) => { if (pl.riese) return true; for (let r = 0; r < pl.besuche; r += 1) if ((i + r) % 4 === job) return true; return false; };
      const s = pl.schon[i];
      const d = [-1, -1, -1, -1];
      if (!dran(3)) d[s.d[0]] = s.d[1];
      return {
        a: pl.art[i], v: pl.verkleidet.includes(i) ? 1 : 0, f: dran(0) ? -1 : s.f, m: dran(1) ? [-1, -1, -1] : [s.m[0], s.m[0], s.m[1]], h: dran(2) ? -1 : s.h, d,
        o: [0, 1, 2, 3].map((job) => (dran(job) ? 1 : 0)),
      };
    });
    return { z: pl.saat >>> 0, ph: 0, u: 0, r: 0, k: pl.kerze, ti: pl.riese ? [ti[0]] : ti, st: [0, 1, 2, 3].map((p) => station(pl, p, 0)), fe: 0, he: 0, gl: 0, zg: 0 };
  }

  const tierVon = (pl, w, p) => w.ti[tierAn(pl, p, w.r)];
  const wunschVon = (pl, w, p) => pl.wuensche[w.r][p];
  const brauchtWahl = (pl, w, p) => { const j = arbeit(pl, p, w.r); const s = w.st[p].s; return (j === 0 && s === 1) || (j === 1 && s === 1) || (j === 2 && s === 2) || (j === 3 && s === 1); };
  // Die Strähnen: Mit einer Farbe ist alles eine, mit zwei gehört die ganze
  // Mähne zusammen und der Schweif für sich.
  const straehnen = (n) => (n === 1 ? [[0, 1, 2]] : n === 2 ? [[0, 1], [2]] : [[0], [1], [2]]);

  function falsch(w, p, was) {
    const st = w.st[p];
    st.x += 1;
    st.o = 1.2;
    st.g = -1;
    K.effekt(w, "falsch", p, was);
  }
  function schrittWeiter(pl, w, p) {
    const st = w.st[p];
    const j = arbeit(pl, p, w.r);
    const t = tierVon(pl, w, p);
    const W = wunschVon(pl, w, p);
    st.s += 1;
    st.g = -1;
    const letzter = { 0: 3, 1: 2, 2: 3, 3: 2 }[j];
    if (j === 1 && st.s === 1) t.o[1] = 0;
    if (j === 2 && st.s === 1) t.o[2] = 0;
    if (j === 3 && st.s === 1) t.o[3] = 0;
    if (st.s >= letzter) {
      st.s = FERTIG;
      st.z = [];
      st.n = 0;
      st.nt = 0;
      if (j === 0) {
        t.o[0] = 0;
        t.f = st.e[0];
        if (t.v) { t.v = 0; if (t.a === 2) w.k = Math.min(pl.kerze, w.k + 8); K.effekt(w, "enthuellt", p, t.a); }
      }
      K.effekt(w, "fertig", p);
      return;
    }
    st.z = zellen(pl, p, j, st.s, W.teile);
    K.effekt(w, "schritt", p, st.s);
  }

  const halbeStraehne = (st) => st.e.findIndex((c, q) => c !== null && c !== undefined && st.z.slice(q * 3, q * 3 + 3).some((x) => x > 0));

  // Wer die Sachen nimmt: sonst jede für sich, in der verkehrten Welt für
  // die Nachbarin auf demselben Tablet.
  const fuerWen = (pl, p) => (pl.verkehrt ? nachbar(p) : p);

  function ereignis(pl, w, p, art, daten) {
    if (w.ph !== 0) return;
    const st = w.st[p];
    const j = arbeit(pl, p, w.r);
    const W = wunschVon(pl, w, p);
    const t = tierVon(pl, w, p);
    if (art === "w") { w.st[ansager(p)].w = 1; return; }
    if (art === "h") {
      if (st.n > 0) { st.n = 0; st.nt = st.s === FERTIG ? 0 : 9; K.effekt(w, "nase", p); }
      return;
    }
    if (art === "k") {
      if (!st.k) return;
      for (const i of daten[0] || []) if (st.k[i] > 0) st.k[i] -= 1;
      if (st.k.every((x) => x <= 0)) st.k = 0;
      return;
    }
    if (art === "g") {
      const q = fuerWen(pl, p);
      const c = daten[0];
      const sq = w.st[q];
      if (sq.o > 0 || !brauchtWahl(pl, w, q) || !pl.laden[w.r][q].includes(c)) return;
      sq.g = c;
      if (arbeit(pl, q, w.r) === 0) {
        const wq = wunschVon(pl, w, q);
        if (!wq.frei && wq.teile[0] !== c) { falsch(w, q, c); return; }
        sq.e = [c];
        schrittWeiter(pl, w, q);
        sq.g = c;
      }
      return;
    }
    if (art === "p") {
      if (st.s !== FERTIG || st.p >= 60) return;
      st.p += 1;
      return;
    }
    if (st.s === FERTIG || st.o > 0) return;
    if (art === "r") {
      let etwas = false;
      for (const i of daten[0] || []) {
        if (!(st.z[i] > 0)) continue;
        if (j === 1 && st.s === 1) {
          // Die erste Berührung mit dem Pinsel entscheidet: richtige Farbe?
          // Solange eine Strähne nur halb gefärbt ist, gilt der Pinsel ihr.
          const teil = Math.floor(i / 3);
          const halb = halbeStraehne(st);
          if (st.g < 0 || (halb >= 0 && halb !== teil)) continue;
          if (st.e[teil] === undefined || st.e[teil] === null) {
            if (!W.frei && W.teile[teil] !== st.g) { falsch(w, p, st.g); return; }
            while (st.e.length <= teil) st.e.push(null);
            st.e[teil] = st.g;
            for (const x of straehnen(W.teile.length)[teil]) t.m[x] = st.g;
            K.effekt(w, "farbe", p, teil);
          }
        } else if (j === 2 && st.s === 2) {
          if (st.g < 0) continue;
          if (!st.e.length) {
            if (!W.frei && W.teile[0] !== st.g) { falsch(w, p, st.g); return; }
            st.e = [st.g];
            K.effekt(w, "farbe", p, 0);
          }
        } else if (j === 2 && st.s === 1) continue;
        st.z[i] -= 1;
        etwas = true;
        // Strähne fertig: Für die nächste braucht es einen neuen Topf.
        if (j === 1 && st.s === 1 && halbeStraehne(st) < 0) { st.g = -1; break; }
        if (j === 2 && st.s === 2 && st.z.every((x) => x <= 0)) t.h = st.e[0];
      }
      if (etwas && st.z.every((x) => x <= 0)) schrittWeiter(pl, w, p);
      return;
    }
    if (art === "n" && j === 2 && st.s === 1) {
      const i = st.z.findIndex((x) => x > 0);
      if (i < 0) return;
      st.z[i] = Math.max(0, st.z[i] - (daten[0] ? 3 : 1));
      if (st.z.every((x) => x <= 0)) schrittWeiter(pl, w, p);
      return;
    }
    if (art === "d" && j === 3 && st.s === 1 && st.g >= 0) {
      const ort = daten[0];
      if (!(ort >= 0 && ort < 4) || t.d[ort] >= 0 && !W.frei) return;
      const teil = W.teile.findIndex(([o, d]) => o === ort && d === st.g);
      if (!W.frei && teil < 0) { falsch(w, p, st.g); return; }
      if (W.frei && t.d[ort] >= 0) { t.d[ort] = st.g; st.g = -1; return; }
      t.d[ort] = st.g;
      st.e.push(ort);
      st.g = -1;
      K.effekt(w, "schmuck", p, ort);
      if (st.e.length >= W.teile.length) schrittWeiter(pl, w, p);
    }
  }

  function wertung(pl, w) {
    const alles = 4 * pl.besuche;
    const ganz = w.fe >= alles;
    // Fertig werden, richtig hinhören, Glanz – und was von der Kerze übrig ist.
    const tempo = ganz ? Math.min(1, w.k / (pl.kerze * 0.33)) : 0;
    const teil = 0.4 * (w.fe / alles) + 0.35 * (w.he / alles) + 0.1 * (w.gl / pl.besuche) + 0.15 * tempo;
    return { sterne: ganz && teil >= 0.93 ? 3 : teil >= 0.64 ? 2 : teil >= 0.26 ? 1 : 0, punkte: Math.round(teil * 1000), warte: PARADE_S * 1000 };
  }
  // Was eine Station für das Team bringt, wenn die Glocke läutet.
  function zaehlen(w) {
    w.st.forEach((st) => { if (st.s === FERTIG) { w.fe += 1; w.he += Math.max(0, 1 - st.x * 0.7); } });
    w.gl += Math.min(1, w.st.reduce((a, st) => a + st.p, 0) / 8);
  }
  function parade(pl, w) {
    w.ph = 3;
    w.u = 0;
    // Niemand geht mit Schaum auf der Nase hinaus – mit Schlamm schon.
    w.ti.forEach((t) => { if (t.v) t.v = 0; });
    w.st.forEach((st) => { st.n = 0; st.k = 0; });
    w.ende = wertung(pl, w);
    K.effekt(w, "parade");
  }

  function schritt(pl, w, ein, dt) {
    w.u += dt;
    if (w.ph === 3) return;
    if (w.ph === 1) {
      if (w.u >= GLOCKE_S) {
        if (w.r + 1 >= pl.besuche) {
          if (pl.riese) { w.ph = 4; w.u = 0; w.zg = 0; K.effekt(w, "hauruck"); } else parade(pl, w);
        } else { w.ph = 2; w.u = 0; K.effekt(w, "trab"); }
      }
      return;
    }
    if (w.ph === 2) {
      if (w.u >= TRAB_S) {
        w.r += 1;
        w.ph = 0;
        w.u = 0;
        w.st = [0, 1, 2, 3].map((p) => station(pl, p, w.r));
        if (pl.riese) { const t = w.ti[0]; t.d = [-1, -1, -1, -1]; t.o = [1, 1, 1, 1]; t.m = [-1, -1, -1]; t.f = -1; t.h = -1; }
        K.effekt(w, "da");
      }
      return;
    }
    w.k = Math.max(0, w.k - dt);
    if (w.ph === 4) {
      const alle = [0, 1, 2, 3].every((p) => ein[p] === 1);
      w.zg = alle ? w.zg + dt / 2.4 : Math.max(0, w.zg - dt / 5);
      if (w.zg >= 1) { w.ti[0].d[KOPF] = 3; K.effekt(w, "krone"); parade(pl, w); } else if (w.k <= 0 || w.u > 30) parade(pl, w);
      return;
    }
    for (let p = 0; p < 4; p += 1) {
      const st = w.st[p];
      if (st.o > 0) st.o = Math.max(0, st.o - dt);
      if (st.n > 0) {
        st.n -= dt;
        if (st.n <= 0) { st.n = 0; st.nt = 10; st.k = [1, 1, 1, 1, 1, 1]; K.effekt(w, "hatschi", p); }
      } else if (st.nt > 0 && st.s !== FERTIG && !st.k) {
        st.nt -= dt;
        if (st.nt <= 0) { st.nt = 0; st.n = NIES_S; K.effekt(w, "kitzel", p); }
      }
    }
    if (w.st.every((st) => st.s === FERTIG)) { zaehlen(w); w.ph = 1; w.u = 0; K.effekt(w, "glocke"); return; }
    if (w.k <= 0) { zaehlen(w); parade(pl, w); }
  }

  // --- Robi ---------------------------------------------------------------------
  // Er arbeitet Zelle um Zelle wie ein Kind, das mit dem Finger reibt, und
  // hört den Wunsch erst, wenn ihn drüben jemand ruft.
  function computer(pl, w, p, merk, dt) {
    if (w.ph === 4) { merk.zieh = (merk.zieh || 0) + dt; return { s: merk.zieh > 0.5 + p * 0.25 ? 1 : 0 }; }
    if (w.ph !== 0) return { s: 0 };
    merk.rnd ||= K.zufall(pl.saat * 13 + p * 101 + 7);
    const k = pl.leute[p].stufe ? 1 : 0;
    const st = w.st[p];
    const j = arbeit(pl, p, w.r);
    if (merk.r !== w.r) { merk.r = w.r; merk.uhr = -0.6 - merk.rnd() * 0.8; merk.ohr = 0; merk.schritt = -1; merk.gib = 0; merk.irrt = merk.rnd() < (k ? 0.06 : 0.12); }
    merk.uhr += dt;
    merk.ohr += dt;
    const e = [];
    // Als Ansager gibt er den Wunsch weiter (das zählt nur, wo Robi arbeitet).
    // In der verkehrten Welt reicht er der Nachbarin, was sie braucht.
    if (pl.verkehrt) {
      const q = nachbar(p);
      const sq = w.st[q];
      const wq = pl.wuensche[w.r][q];
      if (brauchtWahl(pl, w, q) && sq.g < 0 && sq.o <= 0) {
        merk.gib += dt;
        if (merk.gib > (k ? 1.8 : 2.6)) { merk.gib = 0; e.push(["g", naechster(pl, w, q, wq)]); }
      } else merk.gib = 0;
    }
    if (st.k && merk.uhr > 0.35) { merk.uhr = 0; e.push(["k", [st.k.findIndex((x) => x > 0)]]); return { s: 0, e }; }
    if (st.n > 0 && st.n < NIES_S - 1.7) { e.push(["h"]); return { s: 0, e }; }
    if (st.o > 0) return { s: 0, e };
    if (st.s === FERTIG) {
      if (merk.uhr > (k ? 0.9 : 1.2)) { merk.uhr = 0; e.push(["p"]); }
      return { s: 0, e };
    }
    if (merk.schritt !== st.s) { merk.schritt = st.s; merk.uhr = Math.min(merk.uhr, -0.5); }
    const tempo = k ? 0.17 : 0.24;
    if (brauchtWahl(pl, w, p)) {
      const kind = pl.leute[p].art === "kind";
      const robiSagt = pl.leute[ansager(p)].art === "computer";
      const weiss = kind || robiSagt ? merk.ohr > (k ? 5 : 6.5) : st.w || merk.ohr > 16;
      if (!weiss) return { s: 0, e };
      const wu = pl.wuensche[w.r][p];
      const will = naechster(pl, w, p, wu);
      if (st.g < 0) {
        if (pl.verkehrt || merk.uhr < 0.8) return { s: 0, e };
        merk.uhr = 0;
        let nimm = will;
        if (merk.irrt && !wu.frei) { merk.irrt = false; nimm = pl.laden[w.r][p].find((x) => x !== will); }
        e.push(["g", nimm]);
        return { s: 0, e };
      }
      if (j === 3) {
        if (merk.uhr < 0.9) return { s: 0, e };
        merk.uhr = 0;
        const t = tierVon(pl, w, p);
        const teil = wu.teile.find(([o, d]) => d === st.g && t.d[o] < 0) || wu.teile.find(([o]) => t.d[o] < 0) || [0];
        e.push(["d", teil[0]]);
        return { s: 0, e };
      }
      if (merk.uhr < tempo) return { s: 0, e };
      const teil = j === 1 ? naechsterTeil(st, wu) : 0;
      const von = j === 1 ? teil * 3 : 0;
      const bis = j === 1 ? von + 3 : st.z.length;
      let i = -1;
      for (let x = von; x < bis; x += 1) if (st.z[x] > 0) { i = x; break; }
      // Diese Strähne ist fertig: Es braucht die nächste Farbe.
      if (i >= 0) { merk.uhr = 0; e.push(["r", [i]]); }
      return { s: 0, e };
    }
    if (merk.uhr < (j === 2 && st.s === 1 ? 0.75 : tempo)) return { s: 0, e };
    merk.uhr = 0;
    if (j === 2 && st.s === 1) e.push(["n", merk.rnd() < (k ? 0.85 : 0.7) ? 1 : 0]);
    else { const i = st.z.findIndex((x) => x > 0); if (i >= 0) e.push(["r", [i]]); }
    return { s: 0, e };
  }
  // Der erste Teil des Wunsches, der noch fehlt.
  function naechsterTeil(st, wu) {
    for (let i = 0; i < wu.teile.length; i += 1) if (st.z.slice(i * 3, i * 3 + 3).some((x) => x > 0)) return i;
    return 0;
  }
  function naechster(pl, w, p, wu) {
    const j = arbeit(pl, p, w.r);
    const st = w.st[p];
    if (j === 1) return wu.teile[naechsterTeil(st, wu)];
    if (j === 3) { const t = tierVon(pl, w, p); return (wu.teile.find(([o]) => t.d[o] < 0) || wu.teile[0])[1]; }
    return wu.teile[0];
  }

  // Zwischen zwei Ständen laufen nur die Uhren weich, alles andere springt.
  function mische(pl, a, b, f) {
    const w = { ...(f >= 0.5 ? b : a) };
    w.t = K.misch(a.t, b.t, f);
    if (a.ph === b.ph && a.r === b.r) { w.u = K.misch(a.u, b.u, f); w.k = K.misch(a.k, b.k, f); w.zg = K.misch(a.zg, b.zg, f); }
    return w;
  }

  window.LernappVierLogik = {
    id: "einhornsalon", titel: "Einhornsalon", seite: "einhornsalon", etappen, saetze, plan, neu, schritt, ereignis, computer, mische,
    FERTIG, PARADE_S, GLOCKE_S, TRAB_S, NIES_S, ansager, nachbar, tierAn, arbeit, tierVon, wunschVon, brauchtWahl, straehnen, halbeStraehne, fuerWen, zellen,
  };
})();
