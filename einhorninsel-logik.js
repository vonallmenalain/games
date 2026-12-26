/*
 * Einhorninsel – die Regeln, ohne Bild und ohne Ton.
 *
 * Eine Partie ist ein Abend auf der Insel: Stall, Karte, ein Kapitel. Alles,
 * was geschieht, steht in einer Liste von Zügen, und wer dieselben Züge hat,
 * sieht dasselbe – auf beiden Geräten. Ein Zug beginnt mit dem Sitz (a oder
 * b); was danach kommt, liest entweder der Rahmen hier (Stall, Karte,
 * Geschichte) oder das Kapitel.
 *
 * In den Kapiteln zählt nicht der Sitz, sondern die Figur: 0 ist das
 * Eis-Einhorn, 1 das Blumen-Einhorn. Wer welches ist, wählen die beiden im
 * Stall.
 *
 * Niemand kann verlieren: Ein falscher Zug hat eine lustige Folge, dann geht
 * es weiter. Allein kommt aber auch niemand ans Ziel – das prüft
 * scripts/pruefen.mjs für jede Aufgabe.
 */
(() => {
  // --- Der Zufall aus der Saat ----------------------------------------------
  function zufall(saat) {
    let t = (Number(saat) || 1) >>> 0;
    return () => {
      t = (t + 0x6d2b79f5) >>> 0;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  const ganz = (rnd, n) => Math.floor(rnd() * n);
  function mischen(liste, rnd) {
    const l = [...liste];
    for (let i = l.length - 1; i > 0; i -= 1) { const j = ganz(rnd, i + 1); [l[i], l[j]] = [l[j], l[i]]; }
    return l;
  }
  const bis = (n) => Array.from({ length: n }, (_, i) => i);

  // Beide halten zugleich: H1 gedrückt, H0 losgelassen.
  function halten(k, figur, code) {
    const m = /^H([01])$/.exec(code);
    if (!m) return false;
    const neu = m[1] === "1";
    if (k.haelt[figur] === neu) return false;
    k.haelt[figur] = neu;
    if (k.haelt[0] && k.haelt[1]) k.geschafft = true;
    return true;
  }

  // ==========================================================================
  // Kapitel 1: Das verirrte Fohlen – ein Labyrinth mit Zauberei
  // ==========================================================================
  /*
   * . Wiese   # Baum   ~ Fluss (gefriert, solange das Eis-Einhorn auf einem
   * Eisstein steht)   ^ Rosenhecke (öffnet sich, solange das Blumen-Einhorn
   * auf einem Blumenstein steht)   e Eisstein   b Blumenstein
   * w Schattenwolke (geht, wenn beide daneben stehen)   s Sternblume
   * A Eis-Einhorn   B Blumen-Einhorn   F Fohlen   Z Lagerfeuer oder Stall
   */
  const BREIT = 9;
  const HOCH = 7;
  // Je Etappe die Karten zur Auswahl; ab der zweiten spiegelt die Saat sie
  // quer und hoch.
  const LABYRINTHE = [
    // Über den Fluss: erst das Eis, dann die Rosen.
    [[
      "#..~...##",
      "..s~..s.#",
      ".e.~..b..",
      "A..~.....",
      "B..~...Z.",
      "...^..s.#",
      "##.~..###",
    ]],
    // Die erste Schattenwolke: Sie geht nur, wenn beide kommen.
    [[
      "#..~..#..",
      ".A.~..#.Z",
      ".e.~..w..",
      ".B.~..#..",
      "...^.b#s.",
      ".s.~..#..",
      "#..~.s###",
    ], [
      "Z.#...~.#",
      "..#...~.A",
      "s.w...~..",
      "..#...~e.",
      "..#.b.^..",
      "#.#...~.B",
      "###s..~s#",
    ]],
    // Das Fohlen: Wer zu ihm geht, dem läuft es nach.
    [[
      "#..~...#s",
      ".A.~...#b",
      ".e.~.e.~.",
      ".B.~...~Z",
      "s..^.b.^.",
      "...~...#.",
      "#..~F.##s",
    ], [
      "#..~..#.s",
      "A..~F.#..",
      "..e~...s.",
      "B..^..###",
      "...~.b^.b",
      "#..~.e~.Z",
      "##.~s.~.#",
    ]],
    // Hinter der Wolke – und wieder nach Hause.
    [[
      "Z..~..#..",
      "...~..#.F",
      ".e.~..w..",
      "A..~b.#..",
      "B..^..#..",
      "...~..#.s",
      "s..~s.###",
    ], [
      "###s.~..s",
      "F.#..~...",
      "..#..~e.A",
      "..w..^...",
      "..#..~..B",
      "s.#b.~.Z.",
      "###..~..#",
    ]],
    // Vier Gärten: Jede hat ihren eigenen Weg.
    [[
      "..s~...e.",
      ".B.~..A..",
      "...~s....",
      "~~~~^^###",
      "...~..#..",
      ".b.^..w.Z",
      "F..~.e#.s",
    ], [
      "Z.w..~..F",
      "..#..~...",
      "s.#e.^.b.",
      "###^^~~~~",
      "....s~...",
      "..A..~.B.",
      ".e...~s..",
    ]],
    // Der lange Weg zum Stall.
    [[
      "Z.~...~..",
      "..~.b.~.#",
      ".e~...^..",
      "A.^...~e.",
      "B.~...#w#",
      "s.~...#..",
      "#s~.s.#.F",
    ], [
      "F.#.s.~s#",
      "..#...~..",
      "#w#...~.B",
      ".e~...^.A",
      "..^...~e.",
      "#.~.b.~..",
      "s.~...~.Z",
    ]],
  ];
  const spiegeln = (karte, quer, hoch) => {
    let z = karte;
    if (quer) z = z.map((r) => [...r].reverse().join(""));
    if (hoch) z = [...z].reverse();
    return z;
  };
  function karteLesen(zeilen) {
    const f = zeilen.join("");
    const k = { felder: "", start: [0, 0], fohlen: null, ziel: 0, wolken: [], sterne: [] };
    k.felder = [...f].map((z, i) => {
      if (z === "A") { k.start[0] = i; return "."; }
      if (z === "B") { k.start[1] = i; return "."; }
      if (z === "F") { k.fohlen = i; return "."; }
      if (z === "Z") { k.ziel = i; return "Z"; }
      if (z === "w") { k.wolken.push(i); return "."; }
      if (z === "s") { k.sterne.push(i); return "."; }
      return z;
    }).join("");
    return k;
  }
  const nachbarn = (i) => {
    const x = i % BREIT;
    const y = Math.floor(i / BREIT);
    const n = [];
    if (y > 0) n.push(i - BREIT);
    if (x < BREIT - 1) n.push(i + 1);
    if (y < HOCH - 1) n.push(i + BREIT);
    if (x > 0) n.push(i - 1);
    return n;
  };
  // «Ganz nah» heisst: ein Feld daneben, auch schräg.
  const nahe = (i, j) => Math.abs((i % BREIT) - (j % BREIT)) <= 1 && Math.abs(Math.floor(i / BREIT) - Math.floor(j / BREIT)) <= 1;
  const labEis = (k) => k.felder[k.ort[0]] === "e";
  const labBlumen = (k) => k.felder[k.ort[1]] === "b";
  function labOffen(k, i) {
    const f = k.felder[i];
    if (f === "#") return false;
    if (k.wolken.includes(i)) return false;
    if (f === "~") return labEis(k);
    if (f === "^") return labBlumen(k);
    return true;
  }
  // Wohin eine Figur jetzt gehen kann, mit dem Weg dorthin. Wer einen Stein
  // verlässt, nimmt seinen Zauber mit – darum geht es über den Fluss nie
  // mit dem eigenen Eis: Der Weg wird ohne die eigene Zauberei gesucht.
  function labWege(k, figur) {
    const start = k.ort[figur];
    const halt = [...k.ort];
    const probe = { ...k, ort: halt };
    probe.ort[figur] = -1;
    const vor = new Map([[start, -1]]);
    const reihe = [start];
    while (reihe.length) {
      const i = reihe.shift();
      for (const n of nachbarn(i)) {
        if (vor.has(n) || !labOffen(probe, n)) continue;
        vor.set(n, i);
        reihe.push(n);
      }
    }
    return vor;
  }
  function labWeg(k, figur, ziel) {
    const vor = labWege(k, figur);
    if (!vor.has(ziel) || ziel === k.ort[figur]) return null;
    const weg = [ziel];
    while (vor.get(weg[0]) !== -1) weg.unshift(vor.get(weg[0]));
    return weg;
  }
  const kapitel1 = {
    etappen: 6,
    start(e, rnd) {
      const auswahl = LABYRINTHE[e] || LABYRINTHE[0];
      const karte = karteLesen(spiegeln(auswahl[ganz(rnd, auswahl.length)], e > 0 && rnd() < 0.5, e > 0 && rnd() < 0.5));
      return {
        e, felder: karte.felder, ziel: karte.ziel, ort: [...karte.start], wolken: karte.wolken, sterne: karte.sterne,
        fohlen: karte.fohlen === null ? null : { ort: karte.fohlen, folgt: null },
        gesammelt: 0, sterneAlle: karte.sterne.length, weg: null, nr: 0, verweht: null, geschafft: false,
      };
    },
    zug(k, figur, code) {
      const m = /^G(\d{1,2})$/.exec(code);
      if (!m) return false;
      const weg = labWeg(k, figur, Number(m[1]));
      if (!weg) return false;
      const ziel = weg[weg.length - 1];
      k.ort[figur] = ziel;
      k.nr += 1;
      k.weg = { figur, weg, nr: k.nr, fohlen: false };
      k.verweht = null;
      const gepflueckt = k.sterne.filter((s) => weg.includes(s));
      if (gepflueckt.length) { k.gesammelt += gepflueckt.length; k.sterne = k.sterne.filter((s) => !weg.includes(s)); }
      const f = k.fohlen;
      if (f) {
        if (f.folgt === figur) { f.ort = weg.length > 1 ? weg[weg.length - 2] : weg[0]; k.weg.fohlen = true; if (ziel === k.ziel) f.ort = ziel; }
        else if (ziel === f.ort) f.folgt = figur;
      }
      const daneben = (w) => k.ort.every((o) => nahe(o, w));
      const weht = k.wolken.filter(daneben);
      if (weht.length) { k.wolken = k.wolken.filter((w) => !weht.includes(w)); k.verweht = weht; }
      if (k.ort[0] === k.ziel && k.ort[1] === k.ziel && (!f || f.ort === k.ziel)) k.geschafft = true;
      return true;
    },
  };
  // Der kürzeste gemeinsame Weg (Breitensuche über beide Figuren, das Fohlen
  // und die Wolken) – für die Prüfung und fürs Suchen neuer Labyrinthe.
  function labLoesen(k0, { nur = null, grenze = 400000, ziele = null } = {}) {
    const schluessel = (k) => `${k.ort[0]},${k.ort[1]},${k.fohlen ? `${k.fohlen.ort}:${k.fohlen.folgt}` : ""},${k.wolken.join("-")}`;
    const kopie = (k) => ({ ...k, ort: [...k.ort], wolken: [...k.wolken], sterne: [], fohlen: k.fohlen ? { ...k.fohlen } : null });
    const start = kopie(k0);
    const gesehen = new Set([schluessel(start)]);
    let reihe = [{ k: start, zuege: null, tief: 0 }];
    let gezaehlt = 0;
    while (reihe.length) {
      const naechste = [];
      for (const r of reihe) {
        for (const figur of nur === null ? [0, 1] : [nur]) {
          for (const ziel of labWege(r.k, figur).keys()) {
            if (ziel === r.k.ort[figur] || (ziele && !ziele.has(ziel) && ziel !== r.k.fohlen?.ort)) continue;
            const k = kopie(r.k);
            if (!kapitel1.zug(k, figur, `G${ziel}`)) continue;
            const s = schluessel(k);
            if (gesehen.has(s)) continue;
            gesehen.add(s);
            gezaehlt += 1;
            const knoten = { k, vor: r, zug: { figur, ziel }, tief: r.tief + 1 };
            if (k.geschafft) {
              const weg = [];
              for (let n = knoten; n.zug; n = n.vor) weg.unshift(n.zug);
              return { zuege: weg, gezaehlt };
            }
            if (gezaehlt > grenze) return null;
            naechste.push(knoten);
          }
        }
      }
      reihe = naechste;
    }
    return null;
  }

  // ==========================================================================
  // Kapitel 2: Die Klinik im Wald – eine sieht das Kranke, die andere das Buch
  // ==========================================================================
  const FORMEN = ["punkt", "stern", "herz", "streifen", "blitz", "ring"];
  const FARBEN = ["rot", "blau", "gruen", "gelb"];
  const ZUTATEN = 12;
  // Je Patient: wie viele Zeichen, wie viele Seiten hat das Buch, wie viele
  // Zutaten stehen im Regal.
  const PATIENTEN = [
    { zeichen: 1, seiten: 2, regal: 6 },
    { zeichen: 1, seiten: 4, regal: 8 },
    { zeichen: 2, seiten: 4, regal: 8 },
    { zeichen: 2, seiten: 5, regal: 10 },
    { zeichen: 3, seiten: 6, regal: 10 },
    { zeichen: 3, seiten: 6, regal: 12 },
  ];
  const EFFEKTE = 5;
  const kapitel2 = {
    etappen: PATIENTEN.length,
    start(e, rnd) {
      const p = PATIENTEN[e] || PATIENTEN[0];
      const formen = mischen(bis(FORMEN.length), rnd).slice(0, p.seiten).sort((a, b) => a - b);
      // Das Buch: jede Seite eine Form, vier Farben, vier Zutaten.
      const buch = formen.map((form) => ({ form, zutaten: mischen(bis(ZUTATEN), rnd).slice(0, FARBEN.length) }));
      const zeichen = [];
      const braucht = [];
      const seiten = mischen(bis(buch.length), rnd);
      for (const s of seiten) {
        if (zeichen.length >= Math.min(p.zeichen, buch.length)) break;
        const farbe = mischen(bis(FARBEN.length), rnd).find((f) => !braucht.includes(buch[s].zutaten[f]) && !zeichen.some((z) => z.farbe === f));
        if (farbe === undefined) continue;
        zeichen.push({ form: buch[s].form, farbe });
        braucht.push(buch[s].zutaten[farbe]);
      }
      // Im Regal: was es braucht, was daneben im Buch steht, und noch mehr.
      const daneben = zeichen.flatMap((z) => buch.find((b) => b.form === z.form).zutaten).filter((z) => !braucht.includes(z));
      const rest = mischen(bis(ZUTATEN), rnd).filter((z) => !braucht.includes(z) && !daneben.includes(z));
      const regal = [...new Set([...braucht, ...mischen([...new Set(daneben)], rnd), ...rest])].slice(0, p.regal).sort((a, b) => a - b);
      return {
        e, arzt: e % 2, buch, zeichen, braucht, regal, kessel: [], fehler: 0, nr: 0, letztes: null, maehne: 1 + ganz(rnd, 6),
        bereit: false, haelt: [false, false], geschafft: false,
      };
    },
    zug(k, figur, code) {
      if (k.bereit) return halten(k, figur, code);
      if (figur !== k.arzt) return false;
      const m = /^Z(\d{1,2})$/.exec(code);
      if (m) {
        const z = Number(m[1]);
        if (!k.regal.includes(z)) return false;
        if (k.kessel.includes(z)) k.kessel = k.kessel.filter((x) => x !== z);
        else if (k.kessel.length < 4) k.kessel = [...k.kessel, z];
        else return false;
        k.nr += 1;
        k.letztes = null;
        return true;
      }
      if (code !== "R" || !k.kessel.length) return false;
      const falsch = k.kessel.filter((z) => !k.braucht.includes(z));
      const gut = k.kessel.filter((z) => k.braucht.includes(z));
      k.nr += 1;
      k.kessel = gut;
      if (falsch.length) { k.fehler += 1; k.letztes = { art: "falsch", falsch, effekt: (k.fehler + k.e) % EFFEKTE, nr: k.nr }; return true; }
      if (gut.length < k.braucht.length) { k.letztes = { art: "fehlt", falsch: [], effekt: 0, nr: k.nr }; return true; }
      k.letztes = { art: "gut", falsch: [], effekt: 0, nr: k.nr };
      k.bereit = true;
      return true;
    },
  };

  // ==========================================================================
  // Kapitel 3: Das Tal von Tag und Nacht – derselbe Ort, zwei Welten
  // ==========================================================================
  // Woran man einen Platz erkennt; im zweiten Garten stehen manche doppelt.
  const DINGE = ["pilz", "brunnen", "vogelhaus", "bank", "sonnenblume", "stein", "tanne", "busch"];
  const TIERE = 8;
  const STERNFARBEN = 4;
  const TAL = ["samen", "samen", "tor", "pfad", "pfad", "schluss"];
  function pfadNachbar(k, code) {
    const x = k.ort % k.breit;
    const y = Math.floor(k.ort / k.breit);
    if (code === "L") return x > 0 ? k.ort - 1 : -1;
    if (code === "R") return x < k.breit - 1 ? k.ort + 1 : -1;
    if (code === "O") return y > 0 ? k.ort - k.breit : -1;
    if (code === "U") return y < k.hoch - 1 ? k.ort + k.breit : -1;
    return -1;
  }
  function pfadErreichbar(breit, hoch, zu, von) {
    const gesehen = new Map([[von, 0]]);
    const reihe = [von];
    while (reihe.length) {
      const i = reihe.shift();
      for (const c of "LROU") {
        const n = pfadNachbar({ ort: i, breit, hoch }, c);
        if (n < 0 || zu.has(n) || gesehen.has(n)) continue;
        gesehen.set(n, gesehen.get(i) + 1);
        reihe.push(n);
      }
    }
    return gesehen;
  }
  function pfadBauen(breit, hoch, zahl, rnd) {
    for (let versuch = 0; versuch < 400; versuch += 1) {
      const start = breit * (hoch - 1);
      const tor = breit - 1;
      const frei = mischen(bis(breit * hoch).filter((i) => i !== start && i !== tor), rnd);
      const blumen = [{ ort: frei[0], welt: 0 }, { ort: frei[1], welt: 1 }];
      const steine = frei.slice(2, 2 + zahl).map((ort, i) => ({ ort, welt: i % 2 }));
      const zu = new Set(steine.map((s) => s.ort));
      const w = pfadErreichbar(breit, hoch, zu, start);
      if (![tor, ...blumen.map((b) => b.ort)].every((i) => w.has(i))) continue;
      // Es soll etwas im Weg stehen: Der Weg durch die Welt der einen
      // allein wäre kürzer als der wirkliche.
      const lang = (z) => { const a = pfadErreichbar(breit, hoch, z, start); const b = pfadErreichbar(breit, hoch, z, blumen[0].ort); const c = pfadErreichbar(breit, hoch, z, blumen[1].ort); return a.get(blumen[0].ort) + b.get(blumen[1].ort) + c.get(tor); };
      const alles = lang(zu);
      const nur = [0, 1].map((welt) => lang(new Set(steine.filter((s) => s.welt === welt).map((s) => s.ort))));
      if (versuch < 300 && !(alles > nur[0] && alles > nur[1])) continue;
      return { start, tor, blumen, steine };
    }
    const start = breit * (hoch - 1);
    return { start, tor: breit - 1, blumen: [{ ort: 0, welt: 0 }, { ort: breit * hoch - 1, welt: 1 }], steine: [{ ort: breit + 1, welt: 0 }, { ort: breit + 2, welt: 1 }] };
  }
  const kapitel3 = {
    etappen: TAL.length,
    start(e, rnd) {
      const art = TAL[e];
      const k = { e, art, tag: e % 2, nr: 0, letztes: null, haelt: [false, false], geschafft: false };
      if (art === "samen") {
        // Der erste Garten: vier verschiedene Plätze. Der zweite: sechs,
        // zwei davon doppelt – da reicht «beim Pilz» nicht mehr.
        const arten = mischen(bis(DINGE.length), rnd);
        k.plaetze = e === 0 ? arten.slice(0, 4) : mischen([arten[0], arten[0], arten[1], arten[1], arten[2], arten[3]], rnd);
        const orte = mischen(bis(k.plaetze.length), rnd);
        k.ziele = (e === 0 ? orte.slice(0, 2) : [orte.find((o) => k.plaetze[o] === arten[0]), orte.find((o) => k.plaetze[o] === arten[1]), orte.find((o) => k.plaetze[o] === arten[2])]);
        k.runde = 0;
        k.baum = false;
        k.baeume = [];
      } else if (art === "tor") {
        // Abwechselnd: Die Nacht sieht die Reihenfolge der Tiere, der Tag
        // die der Sterne.
        k.runden = [2, 3, 3, 4].map((lang, i) => {
          const menge = i % 2 ? STERNFARBEN : TIERE;
          const folge = [];
          while (folge.length < lang) { const x = ganz(rnd, menge); if (folge[folge.length - 1] !== x && (i % 2 || !folge.includes(x))) folge.push(x); }
          return { art: i % 2 ? "sterne" : "tiere", folge };
        });
        k.runde = 0;
        k.stelle = 0;
      } else if (art === "pfad") {
        k.breit = e === 3 ? 5 : 7;
        k.hoch = e === 3 ? 4 : 5;
        const p = pfadBauen(k.breit, k.hoch, e === 3 ? 6 : 14, rnd);
        Object.assign(k, { ort: p.start, start: p.start, tor: p.tor, blumen: p.blumen, steine: p.steine, bekannt: [], gepflueckt: [] });
      }
      return k;
    },
    zug(k, figur, code) {
      const welt = figur === k.tag ? 0 : 1; // 0 Tag, 1 Nacht
      if (k.art === "schluss") return halten(k, figur, code);
      if (k.art === "samen") {
        const m = /^([PF])(\d)$/.exec(code);
        if (!m) return false;
        const ort = Number(m[2]);
        if (ort >= k.plaetze.length) return false;
        if (m[1] === "P") {
          if (welt !== 0 || k.baum || k.baeume.includes(ort)) return false;
          k.nr += 1;
          const recht = k.ziele[k.runde] === ort;
          k.letztes = { art: recht ? "baum" : "falsch", ort, nr: k.nr };
          if (recht) k.baum = true;
          return true;
        }
        if (welt !== 1 || !k.baum || k.ziele[k.runde] !== ort) return false;
        k.nr += 1;
        k.letztes = { art: "stern", ort, nr: k.nr };
        k.baeume = [...k.baeume, ort];
        k.baum = false;
        k.runde += 1;
        if (k.runde >= k.ziele.length) k.geschafft = true;
        return true;
      }
      if (k.art === "tor") {
        const r = k.runden[k.runde];
        const m = /^T(\d)$/.exec(code);
        if (!m || !r || welt !== (r.art === "tiere" ? 0 : 1)) return false;
        const x = Number(m[1]);
        if (x >= (r.art === "tiere" ? TIERE : STERNFARBEN)) return false;
        k.nr += 1;
        if (r.folge[k.stelle] !== x) { k.letztes = { art: "falsch", was: x, nr: k.nr }; k.stelle = 0; return true; }
        k.stelle += 1;
        k.letztes = { art: "gut", was: x, nr: k.nr };
        if (k.stelle >= r.folge.length) {
          k.stelle = 0;
          k.runde += 1;
          k.letztes = { art: "runde", was: x, nr: k.nr };
          if (k.runde >= k.runden.length) k.geschafft = true;
        }
        return true;
      }
      // Der Traumpfad: Der Tag geht nach links und rechts, die Nacht hinauf
      // und hinunter.
      if (!(welt === 0 ? /^[LR]$/ : /^[OU]$/).test(code)) return false;
      const n = pfadNachbar(k, code);
      if (n < 0) return false;
      k.nr += 1;
      const stein = k.steine.find((s) => s.ort === n);
      if (stein) { if (!k.bekannt.includes(n)) k.bekannt = [...k.bekannt, n]; k.letztes = { art: "stein", ort: n, code, nr: k.nr }; return true; }
      k.ort = n;
      const b = k.blumen.findIndex((x, i) => x.ort === n && !k.gepflueckt.includes(i));
      if (b >= 0) { k.gepflueckt = [...k.gepflueckt, b]; k.letztes = { art: "blume", ort: n, code, nr: k.nr }; }
      else k.letztes = { art: "schritt", ort: n, code, nr: k.nr };
      if (n === k.tor) {
        if (k.gepflueckt.length === k.blumen.length) k.geschafft = true;
        else k.letztes = { art: "zu", ort: n, code, nr: k.nr };
      }
      return true;
    },
  };

  // ==========================================================================
  // Kapitel 4: Der Flug über die Wolken – in Echtzeit
  // ==========================================================================
  /*
   * Beide fliegen vor der Kutsche, jede auf ihrer Höhe (0 unten bis 8 oben).
   * Züge: S (los), T<Tick>_<Höhe> (dorthin will ich), E<Tick> (geschafft). Der
   * Stand folgt aus der Liste: simulieren() rechnet ihn auf jedem Gerät
   * gleich aus. Ein Dorf geht an, wenn beide zugleich auf seiner Höhe
   * vorbeifliegen; ein verpasstes kommt noch einmal. Verlieren kann man
   * nicht, nur ein bisschen durchgeschüttelt werden.
   */
  const HOEHEN = 8;
  const FLUG = [
    { doerfer: 3, ringe: 3, wolken: 0, nebel: false, tempo: 1.35 },
    { doerfer: 3, ringe: 2, wolken: 2, nebel: false, tempo: 1.45 },
    { doerfer: 4, ringe: 1, wolken: 3, nebel: true, tempo: 1.3 },
  ];
  const FLUG_X = [40, 50];      // wo die beiden fliegen (von 0 links bis 100 rechts)
  const DORF_X = 45;
  const FLUG_MAX = 6000;        // zehn Minuten
  function flugStrecke(e, rnd) {
    const f = FLUG[e];
    const dinge = [];
    let d = 120;
    let vorher = 4;
    // Mehr Abschnitte, als es Dörfer braucht: die verpassten kommen wieder.
    for (let i = 0; i < 16; i += 1) {
      for (let r = 0; r < f.ringe; r += 1) {
        const h0 = 1 + ganz(rnd, HOEHEN - 1);
        const h1 = 1 + ganz(rnd, HOEHEN - 1);
        dinge.push({ art: "ring", d, h: h0, fuer: 0 }, { art: "ring", d: d + 14, h: h1, fuer: 1 });
        d += 46;
      }
      for (let w = 0; w < f.wolken; w += 1) {
        // Eine Gewitterwolke kommt immer dort, wo die eine gerade eher ist.
        const fuer = f.nebel ? w % 2 : ganz(rnd, 2);
        dinge.push({ art: "wolke", d, h: 1 + ganz(rnd, HOEHEN - 1), fuer });
        d += f.nebel ? 52 : 40;
      }
      let h = 1 + ganz(rnd, HOEHEN - 1);
      if (Math.abs(h - vorher) < 2) h = vorher > 4 ? vorher - 3 : vorher + 3;
      h = Math.max(1, Math.min(HOEHEN - 1, h));
      vorher = h;
      d += 10;
      dinge.push({ art: "dorf", d, h });
      d += 62;
    }
    return dinge;
  }
  function flugStart(k) {
    return { tick: -1, strecke: 0, y: [5.4, 2.6], soll: [5.4, 2.6], benommen: [0, 0], hell: [], verpasst: [], ringe: [], getroffen: [], ende: null, zuletzt: null, tempo: FLUG[k.e].tempo };
  }
  function flugSchritt(s, k) {
    s.tick += 1;
    for (const f of [0, 1]) {
      if (s.benommen[f] > 0) { s.benommen[f] -= 1; s.y[f] = Math.max(0, s.y[f] - 0.05); continue; }
      const weg = s.soll[f] - s.y[f];
      s.y[f] += Math.sign(weg) * Math.min(Math.abs(weg), 0.42);
    }
    const alt = s.strecke;
    s.strecke += s.tempo;
    // Was in diesem Schritt an einer Linie vorbeikommt.
    const vorbei = (d, x) => d - alt > x && d - s.strecke <= x;
    k.dinge.forEach((t, i) => {
      if (t.d - s.strecke > 60 || t.d - s.strecke < 20) return;
      if (t.art === "ring" && vorbei(t.d, FLUG_X[t.fuer])) {
        if (Math.abs(s.y[t.fuer] - t.h) <= 0.95) { s.ringe.push(i); s.zuletzt = { art: "ring", i, tick: s.tick }; }
      } else if (t.art === "wolke" && vorbei(t.d, FLUG_X[t.fuer])) {
        if (Math.abs(s.y[t.fuer] - t.h) < 1.15) { s.getroffen.push(i); s.benommen[t.fuer] = 9; s.zuletzt = { art: "wolke", i, tick: s.tick, fuer: t.fuer }; }
      } else if (t.art === "dorf" && vorbei(t.d, DORF_X)) {
        // Nach jedem verpassten Dorf zählt es ein bisschen grosszügiger.
        if (s.y.every((y) => Math.abs(y - t.h) <= 1.25 + s.verpasst.length * 0.35)) {
          s.hell.push(i);
          s.zuletzt = { art: "dorf", i, tick: s.tick };
          if (s.hell.length >= FLUG[k.e].doerfer) s.ende = s.tick;
        } else { s.verpasst.push(i); s.zuletzt = { art: "verpasst", i, tick: s.tick }; }
      }
    });
  }
  function flugBis(k, bisTick) {
    const s = flugStart(k);
    const akt = k.aktionen;
    let i = 0;
    for (let t = 0; t <= bisTick && s.ende === null; t += 1) {
      while (i < akt.length && akt[i].tick <= t) { s.soll[akt[i].figur] = akt[i].h; i += 1; }
      flugSchritt(s, k);
    }
    return s;
  }
  const kapitel4 = {
    etappen: FLUG.length,
    start(e, rnd) {
      return { e, dinge: flugStrecke(e, rnd), aktionen: [], letzter: [-1, -1], los: false, ende: null, ringe: 0, nr: 0, geschafft: false };
    },
    zug(k, figur, code) {
      if (code === "S") { if (k.los) return false; k.los = true; return true; }
      if (!k.los) return false;
      const m = /^T(\d{1,4})_(\d)$/.exec(code);
      if (m) {
        const tick = Number(m[1]);
        const h = Number(m[2]);
        if (h > HOEHEN || tick < k.letzter[figur] || tick > FLUG_MAX) return false;
        k.letzter[figur] = tick;
        k.nr += 1;
        k.aktionen.push({ figur, tick, h, nr: k.nr });
        k.aktionen.sort((x, y) => x.tick - y.tick || x.figur - y.figur || x.nr - y.nr);
        return true;
      }
      const e = /^E(\d{1,4})$/.exec(code);
      if (!e) return false;
      const s = flugBis(k, Number(e[1]));
      if (s.ende === null || s.ende !== Number(e[1])) return false;
      k.ende = s.ende;
      k.ringe = s.ringe.length;
      k.aktionen = k.aktionen.filter((a) => a.tick <= s.ende);
      k.geschafft = true;
      return true;
    },
  };

  // ==========================================================================
  // Kapitel 5: Das Schattenschloss – zwei Turmzimmer, jede sieht nur ihres
  // ==========================================================================
  const SCHLOSS = ["laternen", "post", "zahlen", "fenster", "farben", "schluss"];
  const SCHLUESSEL = 4;         // Herz, Stern, Mond, Kleeblatt
  const HEBEL = 4;              // rot, blau, grün, gelb
  // Zum Mischen: 0 rot, 1 gelb, 2 blau → orange, violett, grün
  const MISCHUNG = { "0-1": "orange", "0-2": "violett", "1-2": "gruen" };
  const kapitel5 = {
    etappen: SCHLOSS.length,
    start(e, rnd) {
      const art = SCHLOSS[e];
      const k = { e, art, sieht: e % 2, runde: 0, runden: 1, nr: 0, letztes: null, haelt: [false, false], geschafft: false };
      if (art === "laternen") {
        k.folgen = [3, 4].map((lang) => { const f = []; while (f.length < lang) { const x = ganz(rnd, HEBEL); if (f[f.length - 1] !== x) f.push(x); } return f; });
        k.runden = 2;
        k.stelle = 0;
      } else if (art === "post") {
        // Runde 1: der passende Schlüssel. Danach drei Wünsche der Katze.
        k.schloss = ganz(rnd, SCHLUESSEL);
        k.wuensche = mischen(bis(ZUTATEN), rnd).slice(0, 3);
        k.regal = mischen([...new Set([...k.wuensche, ...mischen(bis(ZUTATEN), rnd)])].slice(0, 8), rnd);
        k.runden = 4;
        k.spiegel = null;
      } else if (art === "zahlen") {
        k.himmel = [1, 2, 3].map(() => 1 + ganz(rnd, 5));
        if (k.himmel[0] === k.himmel[1] && k.himmel[1] === k.himmel[2]) k.himmel[0] = (k.himmel[0] % 5) + 1;
        k.raeder = [0, 0, 0];
      } else if (art === "fenster") {
        k.runden = 2;
        k.bilder = [4, 6].map((n) => {
          const teile = [];
          while (teile.length < n + 2) {
            const t = { form: ganz(rnd, FORMEN.length), farbe: ganz(rnd, FARBEN.length) };
            if (!teile.some((x) => x.form === t.form && x.farbe === t.farbe)) teile.push(t);
          }
          return { teile: mischen(teile, rnd), n };
        });
        for (const b of k.bilder) b.muster = mischen(bis(b.teile.length), rnd).slice(0, b.n);
        k.gelegt = Array(k.bilder[0].n).fill(-1);
      } else if (art === "farben") {
        k.wuensche = mischen(Object.keys(MISCHUNG), rnd);
        k.runden = 3;
        k.gibt = [null, null];
      }
      return k;
    },
    zug(k, figur, code) {
      if (k.art === "schluss") return halten(k, figur, code);
      const seher = k.art === "farben" ? null : (k.sieht + k.runde) % 2;
      const weiter = (art, mehr = {}) => {
        k.runde += 1;
        k.letztes = { art, nr: k.nr, ...mehr };
        if (k.runde >= k.runden) k.geschafft = true;
      };
      if (k.art === "laternen") {
        const m = /^T(\d)$/.exec(code);
        if (!m || figur === seher || Number(m[1]) >= HEBEL) return false;
        const x = Number(m[1]);
        k.nr += 1;
        if (k.folgen[k.runde][k.stelle] !== x) { k.stelle = 0; k.letztes = { art: "falsch", was: x, nr: k.nr }; return true; }
        k.stelle += 1;
        k.letztes = { art: "gut", was: x, nr: k.nr };
        if (k.stelle >= k.folgen[k.runde].length) { k.stelle = 0; weiter("runde", { was: x }); }
        return true;
      }
      if (k.art === "post") {
        // Hier bleibt, wer was hat: Die eine sieht das Schloss und die
        // Katze, die andere hat Schlüssel und Vorräte.
        const empfaengt = k.sieht;
        const m = /^G(\d{1,2})$/.exec(code);
        if (m) {
          const x = Number(m[1]);
          if (figur === empfaengt || k.spiegel !== null) return false;
          if (k.runde === 0 ? x >= SCHLUESSEL : !k.regal.includes(x)) return false;
          k.nr += 1;
          k.spiegel = x;
          k.letztes = { art: "schickt", was: x, nr: k.nr };
          return true;
        }
        if (code !== "N" || figur !== empfaengt || k.spiegel === null) return false;
        const x = k.spiegel;
        k.spiegel = null;
        k.nr += 1;
        if (x === (k.runde === 0 ? k.schloss : k.wuensche[k.runde - 1])) weiter(k.runde === 0 ? "auf" : "schmatz", { was: x });
        else k.letztes = { art: "falsch", was: x, nr: k.nr };
        return true;
      }
      if (k.art === "zahlen") {
        if (figur === seher) return false;
        const m = /^D([0-2])([1-5])$/.exec(code);
        if (m) { const i = Number(m[1]); const z = Number(m[2]); if (k.raeder[i] === z) return false; k.raeder = k.raeder.map((x, j) => (j === i ? z : x)); k.nr += 1; k.letztes = { art: "rad", was: i, nr: k.nr }; return true; }
        if (code !== "O" || k.raeder.includes(0)) return false;
        k.nr += 1;
        if (k.raeder.every((x, i) => x === k.himmel[i])) weiter("auf");
        else k.letztes = { art: "falsch", nr: k.nr };
        return true;
      }
      if (k.art === "fenster") {
        if (figur === seher) return false;
        const m = /^F(\d)_(\d)$/.exec(code);
        if (!m) return false;
        const teil = Number(m[1]);
        const ort = Number(m[2]);
        const b = k.bilder[k.runde];
        if (teil >= b.teile.length || ort >= b.n || k.gelegt[ort] === teil) return false;
        k.nr += 1;
        k.gelegt = k.gelegt.map((x, i) => (i === ort ? teil : x === teil ? -1 : x));
        k.letztes = { art: "legt", was: ort, nr: k.nr };
        if (!k.gelegt.includes(-1)) {
          const falsch = k.gelegt.map((x, i) => (x === b.muster[i] ? -1 : i)).filter((i) => i >= 0);
          if (falsch.length) { k.letztes = { art: "falsch", orte: falsch, nr: k.nr }; k.gelegt = k.gelegt.map((x, i) => (falsch.includes(i) ? -1 : x)); }
          else { weiter("ganz"); if (!k.geschafft) k.gelegt = Array(k.bilder[k.runde].n).fill(-1); }
        }
        return true;
      }
      if (k.art === "farben") {
        const m = /^M([0-2])$/.exec(code);
        if (!m || k.gibt[figur] === Number(m[1])) return false;
        k.gibt = k.gibt.map((x, i) => (i === figur ? Number(m[1]) : x));
        k.nr += 1;
        k.letztes = { art: "gibt", was: figur, nr: k.nr };
        if (k.gibt.includes(null)) return true;
        const paar = [...k.gibt].sort().join("-");
        const gegeben = [...k.gibt];
        k.gibt = [null, null];
        if (paar === k.wuensche[k.runde]) weiter("mischt", { gegeben, farbe: MISCHUNG[paar] });
        else k.letztes = { art: "falsch", gegeben, farbe: MISCHUNG[paar] || null, nr: k.nr };
        return true;
      }
      return false;
    },
  };

  const KAPITEL = [null, kapitel1, kapitel2, kapitel3, kapitel4, kapitel5];

  // ==========================================================================
  // Der Rahmen: Stall, Karte, Geschichte, Kapitel
  // ==========================================================================
  const NAMEN = 8;
  const MAEHNEN = 7;            // 1 bis 7; die Regenbogenmähne (8) gibt es am Schluss
  const REGENBOGEN = 8;
  const seitenVon = (id) => (window.EinhornTexte?.GESCHICHTEN?.[id] || []).length;
  const fertig = (fort, n) => Boolean(fort & (1 << (n - 1)));
  // Offen ist das erste Kapitel und jedes, dessen Vorgänger geschafft ist.
  const offen = (fort, n) => n === 1 || fertig(fort, n) || fertig(fort, n - 1);

  function anfang(saat, stufe) {
    return {
      saat: Number(saat) >>> 0, allein: Boolean(stufe), alles: false,
      phase: "profil", profil: { a: null, b: null },
      figuren: { a: { name: 0, maehne: 0, magie: null }, b: { name: 0, maehne: 0, magie: null } },
      bereit: { a: false, b: false }, fort: 0, lager: [0, 0, 0, 0, 0],
      takt: 0, g: null, seite: 0, kap: 0, e: 0, k: null, ende: null, zahl: 0,
    };
  }
  const figurVon = (s, sitz) => (s.figuren[sitz].magie === 1 ? 1 : 0);
  const sitzVon = (s, figur) => (figurVon(s, "a") === figur ? "a" : "b");
  const andrer = (sitz) => (sitz === "a" ? "b" : "a");
  const ganzeFigur = (f) => f.name > 0 && f.maehne > 0;

  function kapitelStart(s) {
    s.phase = "kapitel";
    s.g = null;
    s.k = KAPITEL[s.kap].start(s.e, zufall((s.saat ^ Math.imul(s.kap * 31 + s.e + 1, 0x9e3779b1)) >>> 0));
  }
  function geschichte(s, id, dann) {
    if (!seitenVon(id)) { dann(); return; }
    s.phase = "geschichte";
    s.g = id;
    s.seite = 0;
  }
  function nachGeschichte(s) {
    const id = s.g;
    s.g = null;
    if (id === "prolog") s.phase = "stall";
    else if (/^k\dnach$/.test(id)) { s.phase = "ende"; s.fort |= 1 << (s.kap - 1); s.lager[s.kap - 1] = 0; s.ende = "g"; }
    else kapitelStart(s);
  }
  function profilFertig(s) {
    const { a, b } = s.profil;
    s.fort = a.fort | b.fort;
    s.lager = s.lager.map((_, i) => Math.max(a.lager[i], b.lager[i]));
    for (const sitz of ["a", "b"]) { const p = s.profil[sitz]; s.figuren[sitz] = { name: p.name, maehne: p.maehne, magie: p.magie }; }
    // Wollen beide dieselbe Magie, behält sie, wer eröffnet hat.
    const fa = s.figuren.a;
    const fb = s.figuren.b;
    if (fa.magie === null && fb.magie !== null) fa.magie = 1 - fb.magie;
    if (fa.magie !== null) fb.magie = 1 - fa.magie;
    if (ganzeFigur(fa) && ganzeFigur(fb) && fa.magie !== null) { s.phase = "karte"; return; }
    if (!s.fort && !ganzeFigur(fa) && !ganzeFigur(fb)) geschichte(s, "prolog", () => { s.phase = "stall"; });
    else s.phase = "stall";
  }

  function anwenden(s, zug) {
    const m = /^([ab])(.+)$/.exec(zug);
    if (!m || s.ende) return false;
    const sitz = m[1];
    const code = m[2];
    const v = /^V(\d)-(\d)-(\d)-(\d{1,2})-(\d{5})$/.exec(code);
    if (v) {
      if (s.phase !== "profil" || s.profil[sitz]) return false;
      const magie = Number(v[3]);
      s.profil[sitz] = {
        name: Math.min(NAMEN, Number(v[1])), maehne: Math.min(REGENBOGEN, Number(v[2])), magie: magie === 2 ? 1 : magie === 1 ? 0 : null,
        fort: Number(v[4]) & 31, lager: [...v[5]].map((x, i) => Math.min(Number(x), KAPITEL[i + 1].etappen - 1)),
      };
      if (s.profil.a && s.profil.b) profilFertig(s);
      return true;
    }
    if (s.phase === "profil") return false;
    if (code === `W${s.takt}`) {
      if (s.phase === "geschichte") {
        s.takt += 1;
        if (s.seite + 1 < seitenVon(s.g)) s.seite += 1;
        else nachGeschichte(s);
        return true;
      }
      if (s.phase === "kapitel" && s.k.geschafft) {
        s.takt += 1;
        if (s.e + 1 < KAPITEL[s.kap].etappen) {
          s.e += 1;
          s.lager[s.kap - 1] = s.e;
          geschichte(s, `k${s.kap}e${s.e}`, () => kapitelStart(s));
        } else geschichte(s, `k${s.kap}nach`, () => { s.phase = "geschichte"; s.g = `k${s.kap}nach`; nachGeschichte(s); });
        return true;
      }
      return false;
    }
    if (s.phase === "stall") {
      const f = s.figuren[sitz];
      let t = /^N(\d)$/.exec(code);
      if (t) { const n = Number(t[1]); if (s.bereit[sitz] || n < 1 || n > NAMEN || n === f.name) return false; f.name = n; return true; }
      t = /^F(\d)$/.exec(code);
      if (t) { const n = Number(t[1]); if (s.bereit[sitz] || n < 1 || n > (fertig(s.fort, 5) ? REGENBOGEN : MAEHNEN) || n === f.maehne) return false; f.maehne = n; return true; }
      t = /^M([01])$/.exec(code);
      if (t) {
        const n = Number(t[1]);
        if (s.bereit[sitz] || s.bereit[andrer(sitz)] || f.magie === n) return false;
        f.magie = n;
        s.figuren[andrer(sitz)].magie = 1 - n;
        return true;
      }
      if (code === "X") {
        if (s.bereit[sitz] || !ganzeFigur(f) || f.magie === null) return false;
        s.bereit[sitz] = true;
        if (s.bereit.a && s.bereit.b) { s.phase = "karte"; s.bereit = { a: false, b: false }; }
        return true;
      }
      if (code === "Y") { if (!s.bereit[sitz]) return false; s.bereit[sitz] = false; return true; }
      return false;
    }
    if (s.phase === "karte") {
      if (code === "T") { s.phase = "stall"; s.bereit = { a: false, b: false }; return true; }
      // Q: Der Adminbereich öffnet zum Ansehen alle Kapitel.
      if (code === "Q") { if (s.alles) return false; s.alles = true; return true; }
      const t = /^K([1-5])-(\d)$/.exec(code);
      if (!t) return false;
      const n = Number(t[1]);
      const e = Number(t[2]);
      if (!s.alles && !offen(s.fort, n)) return false;
      if (e > (s.alles ? KAPITEL[n].etappen - 1 : s.lager[n - 1])) return false;
      s.kap = n;
      s.e = e;
      s.takt += 1;
      if (e === 0) geschichte(s, `k${n}vor`, () => kapitelStart(s));
      else kapitelStart(s);
      return true;
    }
    if (s.phase === "kapitel") {
      if (s.k.geschafft) return false;
      return Boolean(KAPITEL[s.kap].zug(s.k, figurVon(s, sitz), code));
    }
    return false;
  }

  // Der Stand nach allen Zügen. Der letzte wird gemerkt: Kommt ein Zug dazu,
  // rechnet nur er.
  const kopie = (s) => JSON.parse(JSON.stringify(s));
  let merk = [];
  function stand(zuege, { saat = 0, stufe = null } = {}) {
    const kopf = `${saat}|${stufe || ""}|`;
    const treffer = merk.filter((x) => x.kopf === kopf && x.zuege.length <= zuege.length && x.zuege.every((z, i) => z === zuege[i])).sort((x, y) => y.zuege.length - x.zuege.length)[0];
    if (treffer && treffer.zuege.length === zuege.length) return treffer.s;
    const s = treffer ? kopie(treffer.s) : anfang(saat, stufe);
    for (let i = treffer ? treffer.zuege.length : 0; i < zuege.length; i += 1) { anwenden(s, zuege[i]); s.zahl = i + 1; }
    merk = [{ kopf, zuege: [...zuege], s }, ...merk].slice(0, 4);
    return s;
  }
  const geht = (s, zug) => anwenden(kopie(s), zug);

  window.EinhornLogik = {
    zufall, mischen, KAPITEL, LABYRINTHE, FORMEN, FARBEN, DINGE, FLUG, FLUG_X, DORF_X, HOEHEN, FLUG_MAX, SCHLOSS, TAL, PATIENTEN, MISCHUNG, BREIT, HOCH, NAMEN, MAEHNEN, REGENBOGEN, ZUTATEN,
    stand, geht, anwenden, anfang, figurVon, sitzVon, fertig, offen, ganzeFigur, seitenVon,
    lab: { karteLesen, wege: labWege, weg: labWeg, offen: labOffen, eis: labEis, blumen: labBlumen, loesen: labLoesen, nachbarn, nahe, spiegeln },
    flug: { bis: flugBis, start: flugStart, schritt: flugSchritt },
    pfad: { nachbar: pfadNachbar, erreichbar: pfadErreichbar },
  };
})();
