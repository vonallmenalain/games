/*
 * Einhorninsel – die Regeln, ohne Bild und ohne Ton.
 *
 * Eine Partie ist ein Ausflug auf die Insel. Alles, was dabei beide
 * betrifft, steht in einer Liste von Zügen, und wer dieselben Züge hat,
 * sieht dasselbe – auf beiden Geräten. Ein Zug beginnt mit dem Sitz (a oder
 * b); was danach kommt, liest entweder der Rahmen hier (Namen, Magien,
 * Insel, Geschichte) oder die Aufgabe.
 *
 * Das freie Herumlaufen steht nicht in den Zügen: Es geht über den schnellen
 * Weg (LernappZwei.live) und gehört zu einhorninsel-buehne.js. Hier kommt
 * nur an, was dabei herauskam (Zug E…).
 *
 * Die Figur ist der Sitz: 0 ist a, 1 ist b. Jede hat drei der sechs Magien,
 * zusammen haben sie alle.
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

  // Die sechs Magien: 0 Licht, 1 Pflanzen, 2 Eis, 3 Wasser, 4 Feuer, 5 Sturm.
  const MAGIEN = 6;
  /*
   * Die Zauberfolge am Schluss einer Aufgabe: Eine Reihe von Zaubern, die
   * nacheinander gesprochen werden wollen – mal kann ihn die eine, mal die
   * andere. Jede sieht aber nur, was die ANDERE zaubern muss, und muss es
   * ihr sagen. Ein falscher Zauber, und die Reihe beginnt von vorn.
   */
  function folgeBauen(k, lang, rnd, magien) {
    const f = [];
    let wer = ganz(rnd, 2);
    for (let i = 0; i < lang; i += 1) {
      const wahl = magien[wer].filter((m) => m !== f[f.length - 2]);
      f.push(wahl[ganz(rnd, wahl.length)]);
      // Meist abwechselnd, manchmal zweimal dieselbe.
      if (!(i % 3 === 1 && rnd() < 0.5)) wer = 1 - wer;
    }
    k.folge = f;
    k.stelle = 0;
  }
  const kann = (k, figur, m) => k.magien[figur].includes(m);
  function zaubern(k, figur, code) {
    const m = /^Z([0-5])$/.exec(code);
    if (!m || !kann(k, figur, Number(m[1]))) return false;
    const x = Number(m[1]);
    k.nr += 1;
    if (k.folge[k.stelle] !== x) { k.letztes = { art: "verzaubert", was: x, figur, weg: k.stelle, nr: k.nr }; k.stelle = 0; k.fehler += 1; return true; }
    k.stelle += 1;
    k.letztes = { art: "zauber", was: x, figur, nr: k.nr };
    if (k.stelle >= k.folge.length) k.geschafft = true;
    return true;
  }

  // ==========================================================================
  // Die Klinik im Wald – eine sieht das Kranke, die andere das Buch
  // ==========================================================================
  const FORMEN = ["punkt", "stern", "herz", "streifen", "blitz", "ring"];
  const FARBEN = ["rot", "blau", "gruen", "gelb"];
  const ZUTATEN = 12;
  // Je Patient: wie viele Zeichen, wie viele Seiten hat das Buch, wie viele
  // Zutaten stehen im Regal.
  const PATIENTEN = [
    { zeichen: 2, seiten: 4, regal: 8, folge: 3 },
    { zeichen: 2, seiten: 5, regal: 9, folge: 3 },
    { zeichen: 3, seiten: 5, regal: 10, folge: 4 },
    { zeichen: 3, seiten: 6, regal: 10, folge: 4 },
    { zeichen: 4, seiten: 6, regal: 12, folge: 5 },
    { zeichen: 4, seiten: 6, regal: 12, folge: 6 },
  ];
  const EFFEKTE = 5;
  const klinik = {
    etappen: PATIENTEN.length,
    start(e, rnd, { magien, schwer }) {
      const p = schwer ? { zeichen: 4, seiten: 6, regal: 12, folge: PATIENTEN[e].folge + 2 } : PATIENTEN[e];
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
      const k = {
        e, magien, arzt: e % 2, buch, zeichen, braucht, regal, kessel: [], fehler: 0, nr: 0, letztes: null, maehne: 1 + ganz(rnd, 6),
        bereit: false, geschafft: false,
      };
      // Das Heilen am Schluss braucht die Magie von beiden.
      folgeBauen(k, p.folge, rnd, magien);
      return k;
    },
    zug(k, figur, code) {
      if (k.bereit) return zaubern(k, figur, code);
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
  // Das Tal von Tag und Nacht – derselbe Ort, zwei Welten
  // ==========================================================================
  // Woran man einen Platz erkennt; manche stehen doppelt.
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
  function pfadBauen(breit, hoch, zahl, blumenzahl, rnd) {
    const start = breit * (hoch - 1);
    const tor = breit - 1;
    for (let versuch = 0; versuch < 600; versuch += 1) {
      const frei = mischen(bis(breit * hoch).filter((i) => i !== start && i !== tor), rnd);
      const blumen = frei.slice(0, blumenzahl).map((ort, i) => ({ ort, welt: i % 2 }));
      const steine = frei.slice(blumenzahl, blumenzahl + zahl).map((ort, i) => ({ ort, welt: i % 2 }));
      const zu = new Set(steine.map((s) => s.ort));
      const w = pfadErreichbar(breit, hoch, zu, start);
      if (![tor, ...blumen.map((b) => b.ort)].every((i) => w.has(i))) continue;
      // Es soll etwas im Weg stehen: Der Weg durch die Welt der einen
      // allein wäre kürzer als der wirkliche.
      const halte = [start, ...blumen.map((b) => b.ort), tor];
      const lang = (z) => halte.slice(1).reduce((n, o, i) => n + pfadErreichbar(breit, hoch, z, halte[i]).get(o), 0);
      const alles = lang(zu);
      const nur = [0, 1].map((welt) => lang(new Set(steine.filter((s) => s.welt === welt).map((s) => s.ort))));
      if (versuch < 400 && !(alles > nur[0] && alles > nur[1])) continue;
      return { start, tor, blumen, steine };
    }
    return { start, tor, blumen: [{ ort: 0, welt: 0 }, { ort: breit * hoch - 1, welt: 1 }], steine: [{ ort: breit + 1, welt: 0 }, { ort: breit + 2, welt: 1 }] };
  }
  const tal = {
    etappen: TAL.length,
    start(e, rnd, { magien, schwer }) {
      const art = TAL[e];
      const k = { e, art, magien, tag: e % 2, nr: 0, letztes: null, fehler: 0, geschafft: false };
      const mehr = schwer ? 1 : 0;
      if (art === "samen") {
        // Manche Plätze gibt es doppelt – da reicht «beim Pilz» nicht. Der
        // zweite Garten hat acht Plätze und drei solche Paare.
        const arten = mischen(bis(DINGE.length), rnd);
        const paare = e === 0 && !schwer ? 2 : 3;
        k.plaetze = mischen([...arten.slice(0, paare).flatMap((x) => [x, x]), arten[paare], arten[paare + 1]], rnd);
        const orte = mischen(bis(k.plaetze.length), rnd);
        k.ziele = mischen(arten.slice(0, paare + 1).map((x) => orte.find((o) => k.plaetze[o] === x)), rnd);
        k.runde = 0;
        k.baum = false;
        k.baeume = [];
      } else if (art === "tor") {
        // Abwechselnd: Die Nacht sieht die Reihenfolge der Tiere, der Tag
        // die der Sterne.
        k.runden = [3, 4, 4, 5].map((lang0, i) => {
          const lang = lang0 + mehr;
          const menge = i % 2 ? STERNFARBEN : TIERE;
          const folge = [];
          while (folge.length < lang) { const x = ganz(rnd, menge); if (folge[folge.length - 1] !== x && (i % 2 || !folge.includes(x))) folge.push(x); }
          return { art: i % 2 ? "sterne" : "tiere", folge };
        });
        k.runde = 0;
        k.stelle = 0;
      } else if (art === "pfad") {
        const gross = e === 4 || schwer;
        k.breit = gross ? 8 : 7;
        k.hoch = gross ? 6 : 5;
        const p = pfadBauen(k.breit, k.hoch, gross ? 19 : 13, gross ? 3 : 2, rnd);
        Object.assign(k, { ort: p.start, start: p.start, tor: p.tor, blumen: p.blumen, steine: p.steine, bekannt: [], gepflueckt: [] });
      } else folgeBauen(k, schwer ? 9 : 7, rnd, magien);
      return k;
    },
    zug(k, figur, code) {
      const welt = figur === k.tag ? 0 : 1; // 0 Tag, 1 Nacht
      if (k.art === "schluss") return zaubern(k, figur, code);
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
          if (recht) k.baum = true; else k.fehler += 1;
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
        if (r.folge[k.stelle] !== x) { k.letztes = { art: "falsch", was: x, nr: k.nr }; k.stelle = 0; k.fehler += 1; return true; }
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
      if (stein) { if (!k.bekannt.includes(n)) { k.bekannt = [...k.bekannt, n]; k.fehler += 0.5; } k.letztes = { art: "stein", ort: n, code, nr: k.nr }; return true; }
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
  // Der Flug über die Wolken – in Echtzeit
  // ==========================================================================
  /*
   * Beide fliegen vor der Kutsche, jede auf ihrer Höhe (0 unten bis 8 oben).
   * Züge: S (los), T<Tick>_<Höhe> (dorthin will ich), C<Tick>_<Magie> (ein
   * Zauber gegen die nächste Wolkenmauer), E<Tick> (geschafft). Der Stand folgt aus der Liste: simulieren() rechnet ihn auf jedem Gerät
   * gleich aus. Ein Dorf geht an, wenn beide zugleich auf seiner Höhe
   * vorbeifliegen; ein verpasstes kommt noch einmal. Verlieren kann man
   * nicht, nur ein bisschen durchgeschüttelt werden.
   */
  const HOEHEN = 8;
  const FLUG = [
    { doerfer: 4, ringe: 2, wolken: 1, mauern: 1, nebel: false, tempo: 1.5 },
    { doerfer: 5, ringe: 1, wolken: 2, mauern: 1, nebel: false, tempo: 1.7 },
    { doerfer: 5, ringe: 1, wolken: 3, mauern: 1, nebel: true, tempo: 1.45 },
  ];
  const FLUG_X = [40, 50];      // wo die beiden fliegen (von 0 links bis 100 rechts)
  const DORF_X = 45;
  const FLUG_MAX = 6000;        // zehn Minuten
  const MAUER_WEIT = 78;        // ab hier (vor den beiden) trifft ein Zauber die Mauer
  function flugStrecke(e, rnd, magien) {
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
      // Eine Mauer aus Zauberwolken: Nur die richtige Magie öffnet sie, und
      // abwechselnd hat sie die eine oder die andere.
      for (let w = 0; w < f.mauern; w += 1) {
        const fuer = i % 2;
        d += 34;
        dinge.push({ art: "mauer", d, h: HOEHEN / 2, m: magien[fuer][ganz(rnd, magien[fuer].length)], fuer });
        d += 40;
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
    return { tick: -1, strecke: 0, y: [5.4, 2.6], soll: [5.4, 2.6], benommen: [0, 0], hell: [], verpasst: [], ringe: [], getroffen: [], offen: [], ende: null, zuletzt: null, tempo: FLUG[k.e].tempo * (k.schwer ? 1.15 : 1) };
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
      } else if (t.art === "mauer" && vorbei(t.d, DORF_X)) {
        if (!s.offen.includes(i)) { s.getroffen.push(i); s.benommen = [12, 12]; s.zuletzt = { art: "mauer", i, tick: s.tick }; }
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
  // Ein Zug wird wirksam: eine neue Höhe – oder ein Zauber auf die nächste
  // Mauer, die er öffnen kann.
  function flugAktion(s, k, a) {
    if (a.m === undefined) { s.soll[a.figur] = a.h; return; }
    const i = k.dinge.findIndex((t, j) => t.art === "mauer" && !s.offen.includes(j) && t.d - s.strecke > DORF_X && t.d - s.strecke < DORF_X + MAUER_WEIT);
    const recht = i >= 0 && k.dinge[i].m === a.m;
    if (recht) s.offen.push(i);
    s.zuletzt = { art: recht ? "auf" : "puff", i: recht ? i : a.nr, m: a.m, figur: a.figur, tick: s.tick };
  }
  function flugBis(k, bisTick) {
    const s = flugStart(k);
    const akt = k.aktionen;
    let i = 0;
    for (let t = 0; t <= bisTick && s.ende === null; t += 1) {
      while (i < akt.length && akt[i].tick <= t) { flugAktion(s, k, akt[i]); i += 1; }
      flugSchritt(s, k);
    }
    return s;
  }
  const flug = {
    etappen: FLUG.length,
    start(e, rnd, { magien, schwer }) {
      return { e, magien, schwer: Boolean(schwer), fehler: 0, dinge: flugStrecke(e, rnd, magien), aktionen: [], letzter: [-1, -1], los: false, ende: null, ringe: 0, nr: 0, geschafft: false };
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
      const c = /^C(\d{1,4})_([0-5])$/.exec(code);
      if (c) {
        const tick = Number(c[1]);
        if (tick < k.letzter[figur] || tick > FLUG_MAX || !kann(k, figur, Number(c[2]))) return false;
        k.letzter[figur] = tick;
        k.nr += 1;
        k.aktionen.push({ figur, tick, m: Number(c[2]), nr: k.nr });
        k.aktionen.sort((x, y) => x.tick - y.tick || x.figur - y.figur || x.nr - y.nr);
        return true;
      }
      const e = /^E(\d{1,4})$/.exec(code);
      if (!e) return false;
      const s = flugBis(k, Number(e[1]));
      if (s.ende === null || s.ende !== Number(e[1])) return false;
      k.ende = s.ende;
      k.ringe = s.ringe.length;
      k.fehler = s.getroffen.length + s.verpasst.length;
      k.aktionen = k.aktionen.filter((a) => a.tick <= s.ende);
      k.geschafft = true;
      return true;
    },
  };

  // ==========================================================================
  // Das Schattenschloss – zwei Turmzimmer, jede sieht nur ihres
  // ==========================================================================
  const SCHLOSS = ["laternen", "post", "zahlen", "fenster", "farben", "schluss"];
  const SCHLUESSEL = 4;         // Herz, Stern, Mond, Kleeblatt
  const HEBEL = 4;              // rot, blau, grün, gelb
  // Zum Mischen: 0 rot, 1 gelb, 2 blau → orange, violett, grün
  const MISCHUNG = { "0-1": "orange", "0-2": "violett", "1-2": "gruen" };
  const schloss = {
    etappen: SCHLOSS.length,
    start(e, rnd, { magien, schwer }) {
      const art = SCHLOSS[e];
      const k = { e, art, magien, sieht: e % 2, runde: 0, runden: 1, nr: 0, letztes: null, fehler: 0, geschafft: false };
      const mehr = schwer ? 1 : 0;
      if (art === "laternen") {
        k.folgen = [4, 5, 6].map((lang) => { const f = []; while (f.length < lang + mehr) { const x = ganz(rnd, HEBEL); if (f[f.length - 1] !== x) f.push(x); } return f; });
        k.runden = 3;
        k.stelle = 0;
      } else if (art === "post") {
        // Runde 1: der passende Schlüssel. Danach fünf Wünsche der Katze.
        k.schloss = ganz(rnd, SCHLUESSEL);
        k.wuensche = mischen(bis(ZUTATEN), rnd).slice(0, 5 + mehr);
        k.regal = mischen([...new Set([...k.wuensche, ...mischen(bis(ZUTATEN), rnd)])].slice(0, 10 + mehr * 2), rnd);
        k.runden = 6 + mehr;
        k.spiegel = null;
      } else if (art === "zahlen") {
        // Vier Farben am Himmel, höchstens siebzehn Sterne – mehr hat keinen
        // Platz.
        do k.himmel = bis(4).map(() => 1 + ganz(rnd, 6)); while (new Set(k.himmel).size < 3 || k.himmel.reduce((a, b) => a + b, 0) > 17);
        k.raeder = [0, 0, 0, 0];
      } else if (art === "fenster") {
        k.runden = 2;
        k.bilder = [6, 8].map((n) => {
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
        k.wuensche = [...mischen(Object.keys(MISCHUNG), rnd), ...mischen(Object.keys(MISCHUNG), rnd)].slice(0, 5 + mehr);
        k.runden = 5 + mehr;
        k.gibt = [null, null];
      } else if (art === "schluss") folgeBauen(k, schwer ? 10 : 8, rnd, magien);
      return k;
    },
    zug(k, figur, code) {
      if (k.art === "schluss") return zaubern(k, figur, code);
      const vorher = k.nr;
      const ging = this.tun(k, figur, code);
      if (ging && k.nr !== vorher && k.letztes?.art === "falsch") k.fehler += 1;
      return ging;
    },
    tun(k, figur, code) {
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
        const m = /^D([0-3])([1-6])$/.exec(code);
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

  // Die Knobelorte der Geheimen Insel stehen in einhorninsel-geheim.js.
  const geheim = window.EinhornGeheim({ ganz, mischen, bis });

  // ==========================================================================
  // Die zwölf Orte der Insel – und die dreizehn der Geheimen Insel
  // ==========================================================================
  /*
   * welt: frei herumlaufen auf einer Karte (einhorninsel-karten.js).
   * aufgabe: zu zweit knobeln, jede sieht etwas anderes.
   * parcours: springen auf dem Reitplatz.
   * fahrt: zusammen unterwegs, in Echtzeit (einhorninsel-fahrt.js).
   * bruecke: über den Regenbogen auf die andere Insel. Sie zählt keine
   * Sterne, merkt sich aber, ob man schon einmal drüben war.
   * ab: so viele Sterne braucht es, bis der Ort offen ist · nach: diese Orte
   * müssen ganz geschafft sein. scripts/pruefen.mjs rechnet nach, dass man
   * mit einem Stern je Etappe überall hinkommt. Jede Insel zählt für sich:
   * land 1 ist die Einhorninsel, land 2 die Geheime Insel dahinter.
   */
  const WELTEN = [
    null,
    { id: "wald", art: "welt", karten: ["wald1", "wald2", "wald3"], ab: 0, stein: 1 },
    { id: "labyrinth", art: "welt", karten: ["lab1", "lab2", "lab3"], ab: 0 },
    { id: "klinik", art: "aufgabe", regeln: klinik, ab: 3 },
    { id: "frost", art: "welt", karten: ["frost1", "frost2", "frost3"], ab: 7, stein: 2 },
    { id: "tal", art: "aufgabe", regeln: tal, ab: 11 },
    { id: "meer", art: "welt", karten: ["meer1", "meer2", "meer3"], ab: 15, stein: 3 },
    { id: "flug", art: "aufgabe", regeln: flug, ab: 19 },
    { id: "feuer", art: "welt", karten: ["feuer1", "feuer2", "feuer3"], ab: 23, stein: 4 },
    { id: "sturm", art: "welt", karten: ["sturm1", "sturm2", "sturm3"], ab: 27, stein: 5 },
    { id: "schloss", art: "aufgabe", regeln: schloss, ab: 31 },
    { id: "turm", art: "welt", karten: ["turm1", "turm2", "turm3"], ab: 0, nach: [1, 4, 6, 8, 9, 10], stein: 0 },
    { id: "reitplatz", art: "parcours", ab: 4 },
    { id: "bruecke", art: "bruecke", land: 0, ab: 0 },
    { id: "fluester", art: "welt", karten: ["fluester1", "fluester2", "fluester3"], land: 2, ab: 0 },
    { id: "raeuber", art: "welt", karten: ["raeuber1", "raeuber2", "raeuber3", "raeuber4"], land: 2, ab: 3 },
    { id: "baecker", art: "aufgabe", regeln: geheim.baecker, land: 2, ab: 0 },
    { id: "grotte", art: "aufgabe", regeln: geheim.musik, land: 2, ab: 6 },
    { id: "dorf", art: "welt", karten: ["dorf1", "dorf2", "dorf3"], land: 2, ab: 10 },
    { id: "burg", art: "welt", karten: ["burg1", "burg2", "burg3", "burg4"], land: 2, ab: 14 },
    { id: "mine", art: "fahrt", zahl: 3, land: 2, ab: 18 },
    { id: "zucker", art: "welt", karten: ["zucker1", "zucker2", "zucker3"], land: 2, ab: 22 },
    { id: "palast", art: "aufgabe", regeln: geheim.spiegel, land: 2, ab: 26 },
    { id: "garten", art: "welt", karten: ["garten1", "garten2", "garten3"], land: 2, ab: 30 },
    { id: "bucht", art: "fahrt", zahl: 4, land: 2, ab: 34 },
    { id: "drachen", art: "fahrt", zahl: 3, land: 2, ab: 38 },
    { id: "sternschloss", art: "welt", karten: ["stern1", "stern2", "stern3", "stern4"], land: 2, ab: 40, nach: [14, 15, 18, 19, 21, 23] },
  ];
  WELTEN.forEach((w, n) => { if (w && w.land === undefined) w.land = 1; if (w) w.n = n; });
  const ANZAHL = WELTEN.length - 1;
  const ALT = 12;               // die Orte der ersten Insel, so wie sie im Zug V… stehen
  const BRUECKE = 13;
  const STERNSCHLOSS = 26;
  const RAEUBER = 15;           // dort lernen beide die siebte Magie
  const etappen = (n) => (n === BRUECKE ? 1 : WELTEN[n].karten?.length || WELTEN[n].regeln?.etappen || WELTEN[n].zahl || 3);
  const TURM = 11;
  const REITPLATZ = 12;
  const nummer = (id) => WELTEN.findIndex((w) => w?.id === id);

  // --- Der Fortschritt: je Etappe die besten Sterne, dazu das Mondzeichen ---
  const leerFort = () => WELTEN.map((w, n) => (w ? Array(etappen(n)).fill(0) : []));
  const leerMond = () => WELTEN.map(() => 0);
  const sterneVon = (fort, n) => fort[n].reduce((a, b) => a + b, 0);
  const orte = (land) => bis(ANZAHL).map((i) => i + 1).filter((n) => WELTEN[n].land === land);
  const alleSterne = (fort, land = 1) => orte(land).reduce((s, n) => s + sterneVon(fort, n), 0);
  const sterneGesamt = (fort) => alleSterne(fort, 1) + alleSterne(fort, 2);
  const sterneMoeglich = (land = 1) => orte(land).reduce((s, n) => s + etappen(n) * 3, 0);
  const fertig = (fort, n) => fort[n].every((x) => x > 0);
  const voll = (fort, n) => fort[n].every((x) => x === 3);
  // Über den Regenbogen kommt, wer auf der ersten Insel in jeder Etappe
  // mindestens zwei der drei Sterne hat – und wer schon einmal drüben war.
  // Nur die letzte im Murrturm ist so schwer, dass dort einer reicht.
  // Gezählt werden darum je Etappe höchstens so viele, wie es braucht: Was
  // dann noch fehlt, ist genau das, was noch zu holen ist.
  const sterneNoetig = (n, e) => (n === TURM && e === 2 ? 1 : 2);
  const genug = (fort, n) => fort[n].every((x, e) => x >= sterneNoetig(n, e));
  const bogenSterne = (fort, n) => fort[n].reduce((s, x, e) => s + Math.min(x, sterneNoetig(n, e)), 0);
  const bogenBraucht = (n) => bis(etappen(n)).reduce((s, e) => s + sterneNoetig(n, e), 0);
  const drueben = (fort) => fort[BRUECKE][0] > 0;
  function offen(fort, n) {
    const w = WELTEN[n];
    if (n === BRUECKE) return drueben(fort) || orte(1).every((x) => genug(fort, x));
    return (w.land === 1 || drueben(fort)) && (w.nach || []).every((x) => fertig(fort, x)) && alleSterne(fort, w.land) >= w.ab;
  }
  const etappeOffen = (fort, n, e) => offen(fort, n) && (e === 0 || fort[n][e - 1] > 0 || fort[n][e] > 0);
  // Wie sehr die Einhörner schon leuchten: mit jedem ganz geschafften Ort.
  const GLANZ = [1, 3, 5, 8, 11];
  const GLANZ2 = [3, 8, 13];    // die Stufen sechs bis acht: Orte der Geheimen Insel
  const zahlFertig = (fort, land) => orte(land).filter((n) => fertig(fort, n)).length;
  const glanz = (fort) => { const a = zahlFertig(fort, 1); const b = zahlFertig(fort, 2); return GLANZ.filter((x) => a >= x).length + GLANZ2.filter((x) => b >= x).length; };
  // Die siebte Magie, der Regenbogen: Beide können sie, sobald der
  // Räuberwald geschafft ist – auf beiden Inseln.
  const siebte = (fort) => fertig(fort, RAEUBER);
  // Wohin es als Nächstes geht: ein offener Ort, der noch nicht geschafft
  // ist, dann einer, dem noch Sterne für den Regenbogen fehlen, dann der
  // Regenbogen selbst, und wer schon drüben war, holt noch die übrigen
  // Sterne. 0 = nichts.
  function naechster(fort, land = 1) {
    const l = orte(land);
    const haupt = l.filter((n) => n !== REITPLATZ);
    const zumBogen = land === 1 && !drueben(fort);
    return haupt.find((n) => offen(fort, n) && !fertig(fort, n))
      || (zumBogen ? l.find((n) => offen(fort, n) && !genug(fort, n)) || (offen(fort, BRUECKE) ? BRUECKE : 0) : l.find((n) => offen(fort, n) && !voll(fort, n)) || 0);
  }

  // --- Was ein Einhorn trägt: zehn Zeichen, dazu Begleiter und Horn -----------
  const TRACHT = ["fell", "muster", "sattel", "decke", "kopf", "fluegel", "band", "zaum", "schweif", "spur", "begleiter", "horn"];
  const TRACHT_BIS = [16, 10, 12, 11, 22, 11, 10, 8, 4, 11, 13, 7];
  const TRACHT_ALT = 10;        // so viele stehen im Zug A… und im Spielstand V…
  const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const zahlVon = (z) => ALPHABET.indexOf(z);
  const zeichenFuer = (aus, i) => ALPHABET[Math.min(TRACHT_BIS[i], Math.max(0, Number(aus?.[i]) || 0))];
  const ausText = (aus = []) => bis(TRACHT_ALT).map((i) => zeichenFuer(aus, i)).join("");
  const ausLesen = (text) => { const l = [...text].map(zahlVon); return l.length === TRACHT_ALT && l.every((x, i) => x >= 0 && x <= TRACHT_BIS[i]) ? l : null; };
  const mehrText = (aus = []) => bis(TRACHT.length - TRACHT_ALT).map((i) => zeichenFuer(aus, TRACHT_ALT + i)).join("");
  const mehrLesen = (text) => { const l = [...text].map(zahlVon); return l.length === TRACHT.length - TRACHT_ALT && l.every((x, i) => x >= 0 && x <= TRACHT_BIS[TRACHT_ALT + i]) ? l : null; };
  const leerAus = () => Array(TRACHT.length).fill(0);

  /*
   * Der Spielstand eines Geräts in einem Zug: Name, Mähne, Magien, je Ort
   * zwei Zeichen (sechs Etappen zu je zwei Bit), das Mondzeichen und das
   * Aussehen – 43 Zeichen, sechzig dürfen es sein.
   */
  function profilText({ name = 0, maehne = 0, magien = [], fort = leerFort(), mond = leerMond(), aus = [] }) {
    let t = ALPHABET[name] + ALPHABET[maehne] + ALPHABET[magien.reduce((x, m) => x | (1 << m), 0)];
    for (let n = 1; n <= ALT; n += 1) t += sterneText(fort[n]);
    for (let n = 1; n <= ALT; n += 1) t += ALPHABET[mond[n] & 63];
    return `V${t}${ausText(aus)}`;
  }
  const sterneText = (liste) => { const x = liste.reduce((a, v, e) => a | ((v & 3) << (e * 2)), 0); return ALPHABET[x & 63] + ALPHABET[x >> 6]; };
  const sterneLesen = (liste, zwei) => { const x = zahlVon(zwei[0]) | (zahlVon(zwei[1]) << 6); return liste.map((_, e) => (x >> (e * 2)) & 3); };
  const PROFIL_LANG = 3 + ALT * 3 + 10;
  function profilLesen(code) {
    const t = code.slice(1);
    if (code[0] !== "V" || t.length !== PROFIL_LANG || [...t].some((z) => zahlVon(z) < 0)) return null;
    const maske = zahlVon(t[2]);
    const p = { name: Math.min(NAMEN, zahlVon(t[0])), maehne: Math.min(MAEHNE_BIS, zahlVon(t[1])), magien: bis(MAGIEN).filter((m) => maske & (1 << m)), fort: leerFort(), mond: leerMond(), aus: ausLesen(t.slice(-10)) || Array(TRACHT_ALT).fill(0) };
    if (p.magien.length !== 3) p.magien = [];
    for (let n = 1; n <= ALT; n += 1) {
      p.fort[n] = sterneLesen(p.fort[n], t.slice(1 + n * 2, 3 + n * 2));
      p.mond[n] = zahlVon(t[2 + ALT * 2 + n]) & ((1 << etappen(n)) - 1);
    }
    return p;
  }
  /*
   * Was die Geheime Insel dazu bringt, steht in einem eigenen Zug (O…), der
   * vor dem Spielstand V… auf den Tisch kommt: wo man zuletzt war und ob
   * die Brücke schon steht, je Ort zwei Zeichen Sterne und eines für den
   * Mond, dazu Begleiter und Horn. Ein Gerät mit einer älteren Fassung
   * versteht ihn nicht und spielt einfach auf der ersten Insel weiter.
   */
  const NEU = orte(2);
  function insel2Text({ land = 1, fort = leerFort(), mond = leerMond(), aus = [] }) {
    return `O${ALPHABET[(land === 2 ? 1 : 0) | (drueben(fort) ? 2 : 0)]}${NEU.map((n) => sterneText(fort[n]) + ALPHABET[mond[n] & 63]).join("")}${mehrText(aus)}`;
  }
  const INSEL2_LANG = 1 + NEU.length * 3 + TRACHT.length - TRACHT_ALT;
  function insel2Lesen(code) {
    const t = code.slice(1);
    if (code[0] !== "O" || t.length !== INSEL2_LANG || [...t].some((z) => zahlVon(z) < 0)) return null;
    const p = { land: zahlVon(t[0]) & 1 ? 2 : 1, fort: leerFort(), mond: leerMond(), aus: mehrLesen(t.slice(1 + NEU.length * 3)) || Array(TRACHT.length - TRACHT_ALT).fill(0) };
    if (zahlVon(t[0]) & 2) p.fort[BRUECKE][0] = 3;
    NEU.forEach((n, i) => {
      p.fort[n] = sterneLesen(p.fort[n], t.slice(1 + i * 3, 3 + i * 3));
      p.mond[n] = zahlVon(t[3 + i * 3]) & ((1 << etappen(n)) - 1);
    });
    return p;
  }

  // ==========================================================================
  // Der Rahmen: Namen, Magien, Insel, Geschichte, Etappe
  // ==========================================================================
  /*
   * V… Spielstand · W<takt> weiter · I<takt> auf die Insel · U<takt>
   * abbrechen · N/F Name und Mähne · T/G Magiestein nehmen, zurückgeben ·
   * X/Y fertig, doch nicht · K ohne die andere weiter, solange sie fehlt ·
   * R<ort>-<etappe>-<mond> rufen, J ja, C nein ·
   * P Magien neu verteilen · A… Aussehen · Q alles offen (Adminbereich) ·
   * E<etappe>-<sterne>-<hufeisen> eine Karte ist geschafft ·
   * S<etappe>-<fehler>-<hufeisen> über den Parcours (jede für sich) ·
   * O… Spielstand der Geheimen Insel · B… Begleiter und Horn ·
   * L<takt> über den Regenbogen gelaufen
   *
   * Niemand bleibt hängen, weil die andere fehlt: Wo sonst beide fertig sein
   * müssen (Spielstand, Name und Mähne, Magien), geht es mit K auch allein
   * weiter. Die andere gilt dann als vertreten (ersatz) – kommt sie, legt ihr
   * Gerät seinen Spielstand nach (V… noch einmal), und sie ist wieder sie.
   */
  const NAMEN = 12;
  const MAEHNEN = 7;            // 1 bis 7; die Regenbogenmähne (8) gibt es nach dem Schloss
  const REGENBOGEN = 8;
  // Die Mähnen der Geheimen Insel: jede gehört zu einem Ort, der geschafft ist.
  const MAEHNE_ORT = { 8: 10, 9: 14, 10: 16, 11: 15, 12: 22, 13: 25, 14: STERNSCHLOSS };
  const MAEHNE_BIS = 14;
  const maehneDa = (fort, n) => n >= 1 && n <= MAEHNE_BIS && (n <= MAEHNEN || fertig(fort, MAEHNE_ORT[n]));
  const NEU_AB = 5000;          // Zeichen: Dann beginnt auf der Insel eine frische Partie.
  const seitenVon = (id) => (window.EinhornTexte?.GESCHICHTEN?.[id] || []).length;
  const andrer = (sitz) => (sitz === "a" ? "b" : "a");
  const figurVon = (s, sitz) => (sitz === "b" ? 1 : 0);
  const sitzVon = (s, figur) => (figur ? "b" : "a");
  const ganzeFigur = (f) => f.name > 0 && f.maehne > 0;
  const magienVon = (s) => [s.magien.a, s.magien.b];

  function anfang(saat, stufe) {
    return {
      saat: Number(saat) >>> 0, allein: Boolean(stufe), alles: false, land: 1,
      phase: "profil", profil: { a: null, b: null }, insel2: { a: null, b: null },
      figuren: { a: { name: 0, maehne: 0, aus: leerAus() }, b: { name: 0, maehne: 0, aus: leerAus() } },
      magien: { a: [], b: [] }, bereit: { a: false, b: false }, fort: leerFort(), mond: leerMond(),
      ersatz: { a: false, b: false }, vorMagien: null,
      takt: 0, g: null, seite: 0, w: 0, e: 0, m: 0, k: null, ergebnis: null, ruft: null, ende: null, zahl: 0, lang: 0,
    };
  }
  // Wer vertreten wird, hält niemanden auf.
  const nichtBereit = (s) => ({ a: s.ersatz.a, b: s.ersatz.b });
  const figurDa = (s, sitz) => s.ersatz[sitz] || ganzeFigur(s.figuren[sitz]);

  function geschichte(s, id, dann) {
    if (!seitenVon(id)) { dann(); return; }
    s.phase = "geschichte";
    s.g = id;
    s.seite = 0;
  }
  function etappeStart(s) {
    const w = WELTEN[s.w];
    const saat = (s.saat ^ Math.imul(s.w * 31 + s.e + 1 + s.takt * 101, 0x9e3779b1)) >>> 0;
    const o = { magien: magienVon(s).map((l) => [...l]), schwer: s.m === 1, siebte: siebte(s.fort) || s.alles };
    s.phase = "kapitel";
    s.g = null;
    s.ergebnis = null;
    if (w.art === "aufgabe") s.k = w.regeln.start(s.e, zufall(saat), o);
    else s.k = { e: s.e, karte: w.karten?.[s.e] || null, saat, ...o, nr: 0, ritt: [null, null], geschafft: false };
  }
  // Auf die Insel – oder, wenn die Liste lang geworden ist, erst in eine
  // neue Partie und dann auf die Insel.
  function zurInsel(s) {
    s.k = null;
    s.g = null;
    s.ergebnis = null;
    s.ruft = null;
    if (s.lang > NEU_AB) { s.phase = "ende"; s.ende = "g"; } else s.phase = "insel";
  }
  function nachGeschichte(s) {
    const id = s.g;
    s.g = null;
    if (id === "prolog") zurWahl(s);
    else if (/nach$/.test(id)) zurInsel(s);
    else etappeStart(s);
  }
  function zurWahl(s) {
    s.phase = "wahl";
    s.bereit = { a: figurDa(s, "a"), b: figurDa(s, "b") };
  }
  function zuDenMagien(s) {
    s.phase = "magie";
    s.ruft = null;
    s.bereit = nichtBereit(s);
  }
  function nachWahl(s) {
    if (s.magien.a.length === 3) { s.bereit = { a: false, b: false }; s.phase = "insel"; } else zuDenMagien(s);
  }
  // Drei hat, wer gewählt hat; wer vertreten wird, bekommt, was übrig ist.
  function magienFertig(s) {
    for (const sitz of ["a", "b"]) for (const m of bis(MAGIEN)) if (s.magien[sitz].length < 3 && !s.magien.a.includes(m) && !s.magien.b.includes(m)) s.magien[sitz] = [...s.magien[sitz], m].sort();
    s.phase = "insel";
    s.vorMagien = null;
    s.bereit = { a: false, b: false };
  }
  // Was ein Spielstand mitbringt, kommt zu dem, was hier schon da ist.
  function dazulegen(s, p) {
    s.fort = s.fort.map((l, n) => l.map((x, e) => Math.max(x, p.fort[n][e])));
    s.mond = s.mond.map((x, n) => x | p.mond[n]);
  }
  const bringtMehr = (s, p) => s.fort.some((l, n) => l.some((x, e) => p.fort[n][e] > x)) || s.mond.some((x, n) => p.mond[n] & ~x);
  function profilFertig(s) {
    const { a, b } = s.profil;
    dazulegen(s, a);
    dazulegen(s, b);
    for (const sitz of ["a", "b"]) { const p = s.profil[sitz]; s.figuren[sitz] = { name: p.name, maehne: p.maehne, aus: [...p.aus, ...s.figuren[sitz].aus.slice(TRACHT_ALT)] }; }
    // Wo es weitergeht: dort, wo man zuletzt war.
    s.land = drueben(s.fort) ? s.insel2.a || s.insel2.b || 1 : 1;
    // Wer eröffnet hat, behält seine drei Magien, die andere nimmt den Rest.
    const vor = a.magien.length === 3 ? a.magien : b.magien.length === 3 ? bis(MAGIEN).filter((m) => !b.magien.includes(m)) : null;
    if (vor) s.magien = { a: vor, b: bis(MAGIEN).filter((m) => !vor.includes(m)) };
    if (!ganzeFigur(s.figuren.a) && !ganzeFigur(s.figuren.b)) { geschichte(s, "prolog", () => zurWahl(s)); return; }
    if (!figurDa(s, "a") || !figurDa(s, "b")) { zurWahl(s); return; }
    if (vor) s.phase = "insel"; else zuDenMagien(s);
  }
  // Der Spielstand noch einmal: von einer, die vertreten wurde und jetzt da
  // ist – oder die unterdessen allein weitergekommen ist.
  function nachgelegt(s, sitz, p) {
    if (!s.ersatz[sitz] && !(s.phase === "insel" && bringtMehr(s, p))) return false;
    dazulegen(s, p);
    if (!s.ersatz[sitz]) return true;
    s.ersatz[sitz] = false;
    const f = s.figuren[sitz];
    if (p.name) f.name = p.name;
    if (p.maehne) f.maehne = p.maehne;
    f.aus = [...p.aus, ...f.aus.slice(TRACHT_ALT)];
    if (s.phase === "wahl") s.bereit[sitz] = ganzeFigur(f);
    if (s.phase === "magie") s.bereit[sitz] = false;
    return true;
  }
  // Der Spielstand der Geheimen Insel: einmal je Gerät, und noch einmal, wenn
  // es unterdessen allein weitergekommen ist.
  function insel2Legen(s, sitz, p) {
    const erst = s.insel2[sitz] === null;
    if (!erst && !(s.phase === "insel" && bringtMehr(s, p))) return false;
    dazulegen(s, p);
    if (!erst) return true;
    s.insel2[sitz] = p.land;
    s.figuren[sitz].aus = [...s.figuren[sitz].aus.slice(0, TRACHT_ALT), ...p.aus];
    return true;
  }
  const sterneNach = (fehler, drei, zwei) => (fehler <= drei ? 3 : fehler <= zwei ? 2 : 1);

  // Eine Etappe ist geschafft: Sterne, Hufeisen und was dadurch neu ist.
  function gewertet(s, sterne, gefunden) {
    const { w: n, e } = s;
    const vorher = s.fort.map((l) => [...l]);
    const erst = !s.fort[n][e];
    const mondNeu = s.m === 1 && !(s.mond[n] & (1 << e));
    s.fort[n][e] = Math.max(s.fort[n][e], sterne);
    if (s.m) s.mond[n] |= 1 << e;
    const lohn = Math.round((gefunden + sterne * 4) * (s.m ? 1.5 : 1)) + (erst ? 10 : 0) + (mondNeu ? 10 : 0);
    s.ergebnis = {
      sterne, gefunden, hufeisen: lohn, erst, mondNeu,
      neu: bis(ANZAHL).map((i) => i + 1).filter((x) => offen(s.fort, x) && !offen(vorher, x)),
      ganz: fertig(s.fort, n) && !fertig(vorher, n), glanz: glanz(s.fort) > glanz(vorher) ? glanz(s.fort) : 0,
    };
  }
  function werten(s) {
    const k = s.k;
    const art = WELTEN[s.w].id;
    const sterne = art === "flug" ? sterneNach(k.fehler, 2, 6) : sterneNach(k.fehler, ...(k.grenzen || [1, 4]));
    gewertet(s, sterne, 6 + (art === "flug" ? Math.min(12, k.ringe) : 0));
  }

  function start(s, n, e, m) {
    s.w = n;
    s.e = e;
    s.m = m;
    s.ruft = null;
    s.takt += 1;
    if (e === 0 && !s.fort[n][0]) geschichte(s, `w${n}vor`, () => etappeStart(s));
    else etappeStart(s);
  }
  // Nach dem Ergebnis: die nächste Etappe – oder heim, beim ersten Mal mit
  // dem Schluss der Geschichte.
  function nachErgebnis(s, heim) {
    const ganz = s.ergebnis.ganz;
    s.takt += 1;
    if (ganz) { s.k = null; s.ergebnis = null; geschichte(s, `w${s.w}nach`, () => zurInsel(s)); return; }
    if (heim || s.e + 1 >= etappen(s.w)) { zurInsel(s); return; }
    s.e += 1;
    if (s.m && !s.fort[s.w][s.e]) s.m = 0;
    etappeStart(s);
  }

  // Über den Regenbogen: Man ist auf der anderen Insel.
  function hinueber(s) {
    const erst = !drueben(s.fort);
    s.fort[BRUECKE][0] = 3;
    s.land = s.land === 2 ? 1 : 2;
    s.takt += 1;
    s.k = null;
    if (erst) geschichte(s, `w${BRUECKE}nach`, () => zurInsel(s)); else zurInsel(s);
  }

  function anwenden(s, zug) {
    const treffer = /^([ab])(.+)$/.exec(zug);
    if (!treffer || s.ende) return false;
    const sitz = treffer[1];
    const code = treffer[2];
    const f = s.figuren[sitz];
    let t;
    if (code[0] === "O" && code.length > 1) { const p = insel2Lesen(code); return Boolean(p) && insel2Legen(s, sitz, p); }
    if (s.phase === "profil") {
      const dort = andrer(sitz);
      if (code === "K") {
        if (!s.profil[sitz] || s.profil[dort]) return false;
        s.profil[dort] = profilLesen(profilText({}));
        s.ersatz[dort] = true;
        profilFertig(s);
        return true;
      }
      const p = s.profil[sitz] ? null : profilLesen(code);
      if (!p) return false;
      s.profil[sitz] = p;
      if (s.profil.a && s.profil.b) profilFertig(s);
      return true;
    }
    if (code[0] === "V") { const p = profilLesen(code); return Boolean(p) && nachgelegt(s, sitz, p); }
    // Ohne die andere weiter: Man selbst ist fertig, und sie fehlt.
    if (code === "K") {
      const dort = andrer(sitz);
      if (s.allein || !["wahl", "magie"].includes(s.phase) || !s.bereit[sitz] || s.bereit[dort]) return false;
      if (!ganzeFigur(s.figuren[dort])) s.ersatz[dort] = true;
      if (s.phase === "magie") magienFertig(s); else nachWahl(s);
      return true;
    }
    t = /^A(.{10})$/.exec(code);
    if (t) { const aus = ausLesen(t[1]); if (!aus || ausText(f.aus) === t[1]) return false; f.aus = [...aus, ...f.aus.slice(TRACHT_ALT)]; return true; }
    t = /^B(.{2})$/.exec(code);
    if (t) { const aus = mehrLesen(t[1]); if (!aus || mehrText(f.aus) === t[1]) return false; f.aus = [...f.aus.slice(0, TRACHT_ALT), ...aus]; return true; }
    if (code === `W${s.takt}`) {
      if (s.phase === "geschichte") {
        s.takt += 1;
        if (s.seite + 1 < seitenVon(s.g)) s.seite += 1;
        else nachGeschichte(s);
        return true;
      }
      if (s.phase === "kapitel" && s.ergebnis) { nachErgebnis(s, false); return true; }
      return false;
    }
    if (code === `I${s.takt}`) { if (s.phase !== "kapitel" || !s.ergebnis) return false; nachErgebnis(s, true); return true; }
    if (code === `U${s.takt}`) {
      // Vom Verteilen der Magien zurück: Jede hat wieder ihre drei von vorher.
      if (s.phase === "magie" && s.vorMagien) { s.magien = s.vorMagien; s.vorMagien = null; s.bereit = { a: false, b: false }; s.takt += 1; zurInsel(s); return true; }
      if (s.phase !== "kapitel" || s.ergebnis) return false;
      s.takt += 1;
      zurInsel(s);
      return true;
    }
    if (s.phase === "wahl" || s.phase === "insel") {
      const frei = s.phase === "insel" || !s.bereit[sitz];
      t = /^N(\d{1,2})$/.exec(code);
      if (t) { const n = Number(t[1]); if (!frei || n < 1 || n > NAMEN || n === f.name) return false; f.name = n; return true; }
      t = /^F(\d{1,2})$/.exec(code);
      if (t) { const n = Number(t[1]); if (!frei || !maehneDa(s.fort, n) || n === f.maehne) return false; f.maehne = n; return true; }
    }
    if (s.phase === "wahl") {
      if (code === "X") {
        if (s.bereit[sitz] || !ganzeFigur(f)) return false;
        s.bereit[sitz] = true;
        if (s.bereit.a && s.bereit.b) nachWahl(s);
        return true;
      }
      if (code === "Y") { if (!s.bereit[sitz]) return false; s.bereit[sitz] = false; return true; }
      return false;
    }
    if (s.phase === "magie") {
      const meine = s.magien[sitz];
      t = /^([TG])([0-5])$/.exec(code);
      if (t) {
        const m = Number(t[2]);
        if (s.bereit[sitz]) return false;
        if (t[1] === "T") { if (meine.length >= 3 || s.magien.a.includes(m) || s.magien.b.includes(m)) return false; s.magien[sitz] = [...meine, m].sort(); } else { if (!meine.includes(m)) return false; s.magien[sitz] = meine.filter((x) => x !== m); }
        return true;
      }
      if (code === "X") {
        if (s.bereit[sitz] || meine.length !== 3) return false;
        s.bereit[sitz] = true;
        if (s.bereit.a && s.bereit.b) magienFertig(s);
        return true;
      }
      if (code === "Y") { if (!s.bereit[sitz]) return false; s.bereit[sitz] = false; return true; }
      return false;
    }
    if (s.phase === "insel") {
      if (code === "Q") { if (s.alles) return false; s.alles = true; return true; }
      if (code === "P") { s.vorMagien = { a: [...s.magien.a], b: [...s.magien.b] }; s.takt += 1; zuDenMagien(s); return true; }
      if (code === "C") { if (!s.ruft) return false; s.ruft = null; return true; }
      if (code === "J") { if (!s.ruft || s.ruft.von === sitz) return false; start(s, s.ruft.n, s.ruft.e, s.ruft.m); return true; }
      t = /^R(\d{1,2})-(\d)-([01])$/.exec(code);
      if (!t) return false;
      const [n, e, m] = t.slice(1).map(Number);
      if (!WELTEN[n] || e >= etappen(n)) return false;
      // Jeder Ort steht auf seiner Insel; der Regenbogen verbindet beide.
      if (n === BRUECKE ? m : WELTEN[n].land !== s.land) return false;
      if (!s.alles && !etappeOffen(s.fort, n, e)) return false;
      if (m && !s.alles && !s.fort[n][e]) return false;
      // Rufen beide dasselbe, ist man sich einig.
      const gleich = s.ruft && s.ruft.von !== sitz && s.ruft.n === n && s.ruft.e === e && s.ruft.m === m;
      if (s.allein || gleich) { start(s, n, e, m); return true; }
      if (s.ruft && s.ruft.von === sitz && s.ruft.n === n && s.ruft.e === e && s.ruft.m === m) return false;
      s.ruft = { von: sitz, n, e, m };
      return true;
    }
    if (s.phase === "kapitel") {
      const w = WELTEN[s.w];
      if (s.ergebnis) return false;
      if (w.art === "bruecke") { if (code !== `L${s.takt}`) return false; hinueber(s); return true; }
      if (w.art === "aufgabe") {
        if (!w.regeln.zug(s.k, figurVon(s, sitz), code)) return false;
        if (s.k.geschafft) werten(s);
        return true;
      }
      t = /^([ES])(\d)-(\d{1,2})-(\d{1,3})$/.exec(code);
      if (!t || Number(t[2]) !== s.e) return false;
      const wert = Number(t[3]);
      const eisen = Math.min(150, Number(t[4]));
      if (w.art !== "parcours") {
        if (t[1] !== "E" || wert < 1 || wert > 3) return false;
        s.k.geschafft = true;
        gewertet(s, wert, eisen);
        return true;
      }
      // Der Parcours: Jede reitet für sich, gewertet wird zusammen.
      const figur = figurVon(s, sitz);
      if (t[1] !== "S" || s.k.ritt[figur]) return false;
      s.k.ritt[figur] = { fehler: wert, hufeisen: eisen };
      if (s.k.ritt.includes(null)) return true;
      s.k.geschafft = true;
      gewertet(s, sterneNach(s.k.ritt[0].fehler + s.k.ritt[1].fehler, 2, 7), Math.round((s.k.ritt[0].hufeisen + s.k.ritt[1].hufeisen) / 2));
      return true;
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
    for (let i = treffer ? treffer.zuege.length : 0; i < zuege.length; i += 1) { s.zahl = i + 1; s.lang += zuege[i].length + 1; anwenden(s, zuege[i]); }
    merk = [{ kopf, zuege: [...zuege], s }, ...merk].slice(0, 4);
    return s;
  }
  const geht = (s, zug) => anwenden(kopie(s), zug);

  window.EinhornLogik = {
    zufall, mischen, MAGIEN, WELTEN, ANZAHL, TURM, REITPLATZ, nummer, etappen, FORMEN, FARBEN, DINGE, FLUG, FLUG_X, DORF_X, MAUER_WEIT, HOEHEN, FLUG_MAX, SCHLOSS, TAL, PATIENTEN, MISCHUNG, NAMEN, MAEHNEN, MAEHNE_BIS, MAEHNE_ORT, maehneDa, REGENBOGEN, ZUTATEN,
    BRUECKE, STERNSCHLOSS, RAEUBER, orte, naechster, drueben, siebte, geheim,
    TRACHT, TRACHT_BIS, TRACHT_ALT, leerAus, ausText, ausLesen, mehrText, profilText, profilLesen, insel2Text, insel2Lesen, leerFort, leerMond, sterneVon, alleSterne, sterneGesamt, sterneMoeglich, sterneNoetig, genug, bogenSterne, bogenBraucht, fertig, voll, offen, etappeOffen, glanz, GLANZ, GLANZ2,
    stand, geht, anwenden, anfang, figurVon, sitzVon, ganzeFigur, seitenVon, magienVon,
    flug: { bis: flugBis, start: flugStart, schritt: flugSchritt, aktion: flugAktion },
    pfad: { nachbar: pfadNachbar, erreichbar: pfadErreichbar },
  };
})();
